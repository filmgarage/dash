"""Screens (contract 11.0): one list for Fully Kiosk, DASH and manual screens, and the groups of screens.

A screen is identified by `id` everywhere. For Fully Kiosk and DASH screens `id` is the Home Assistant device id.
A manual screen gets its `id` when it is created. Renaming changes `name` only.

Every screen has its own token (contract 9.0). There is no master token: a request without a screen token is refused.
"""
import json
import os
import re
import secrets
from pathlib import Path

TOKEN_PREFIX = "autotoken_"
NAME_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 _.-]{0,39}$")
TYPES = ("fully", "dash", "manual")
# What the App supports, by name. api/status lists them; the editor switches its fallbacks off accordingly.
FEATURES = ["screens_all", "groups", "start_layout", "start_clear", "group_layout", "group_move",
            "group_no_manual", "group_unique_names", "group_join_show"]
DEVICE_TYPES = ("fully", "dash")


def new_token():
    return TOKEN_PREFIX + secrets.token_urlsafe(24)


def new_id():
    return secrets.token_hex(8)


def check_name(name):
    if not isinstance(name, str) or not NAME_RE.match(name):
        raise ValueError("screen name: letters, digits, space, dot, dash or underscore, up to 40 characters")
    return name


def _write_private(path, data):
    """Writes a JSON file that holds tokens or groups. Only the owner can read it (P11)."""
    path = Path(path)
    tmp = path.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(data, indent=2))
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)


class ScreenStore:
    def __init__(self, path):
        self.path = Path(path)
        self.screens = self._load()

    def _load(self):
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return []
        items = raw.get("screens") if isinstance(raw, dict) else None
        screens = []
        for s in items or []:
            if not (isinstance(s, dict) and isinstance(s.get("name"), str) and isinstance(s.get("token"), str)):
                continue
            # Records from earlier releases have no id, type or start state.
            device_id = s.get("device_id")
            screens.append({
                "id": s.get("id") or device_id or new_id(),
                "name": s["name"],
                "type": s.get("type") or ("fully" if device_id else "manual"),
                "device_id": device_id,
                "layout": s.get("layout") if isinstance(s.get("layout"), str) else "",
                "skin": s.get("skin") if isinstance(s.get("skin"), str) else "",
                "start_layout": s.get("start_layout") if isinstance(s.get("start_layout"), str) else "",
                "start": s.get("start") is True,
                "placeholder_pending": s.get("placeholder_pending") is True,
                "token": s["token"],
            })
        return screens

    def _save(self):
        _write_private(self.path, {"screens": self.screens})

    def list(self):
        return [dict(s) for s in self.screens]

    def get(self, name):
        """A screen by its name. Used only where the name is what the caller has (rotation, sensors)."""
        for s in self.screens:
            if s["name"] == name:
                return dict(s)
        return None

    def get_by_id(self, screen_id):
        for s in self.screens:
            if s["id"] == screen_id:
                return dict(s)
        return None

    def find_by_token(self, given):
        """The screen that owns the token, or None. Compares every token in constant time."""
        found = None
        for s in self.screens:
            if secrets.compare_digest(given.encode(), s["token"].encode()):
                found = s
        return dict(found) if found else None

    def save(self, screen_id=None, *, name=None, type=None, device_id=None, layout=None, skin=None, start=None,
             start_layout=None):
        """Creates a screen (screen_id None) or changes one. Returns the record.
        ValueError: a field is not allowed. LookupError: unknown id. FileExistsError: the name is taken."""
        if screen_id is None:
            if type not in TYPES:
                raise ValueError("type is required: fully, dash or manual")
            if type in DEVICE_TYPES and not (isinstance(device_id, str) and device_id):
                raise ValueError("device_id is required for fully and dash screens")
            if type == "manual" and device_id:
                raise ValueError("device_id is not allowed for manual screens")
            check_name(name)
            if any(s["name"] == name for s in self.screens):
                raise FileExistsError(name)
            if type in DEVICE_TYPES and any(s["device_id"] == device_id for s in self.screens):
                raise FileExistsError(device_id)
            screen = {"id": device_id if type in DEVICE_TYPES else new_id(), "name": name, "type": type,
                      "device_id": device_id if type in DEVICE_TYPES else None, "layout": "", "skin": "",
                      "start_layout": "", "start": False, "placeholder_pending": False, "token": new_token()}
            self.screens.append(screen)
        else:
            screen = next((s for s in self.screens if s["id"] == screen_id), None)
            if screen is None:
                raise LookupError(screen_id)
            if name is not None and name != screen["name"]:
                check_name(name)
                if any(s["name"] == name for s in self.screens):
                    raise FileExistsError(name)
                screen["name"] = name
            if device_id is not None and device_id != screen["device_id"]:
                raise ValueError("device_id cannot be changed")
            if type is not None and type != screen["type"]:
                raise ValueError("type cannot be changed")
        if layout is not None:
            screen["layout"] = layout
        if skin is not None:
            screen["skin"] = skin
        if start is not None:
            screen["start"] = bool(start)
        if start_layout is not None:
            screen["start_layout"] = start_layout
        self._save()
        return dict(screen)

    def update(self, screen_id, **fields):
        """Changes fields of an existing screen without the checks of save(). Used by the publish logic."""
        screen = next((s for s in self.screens if s["id"] == screen_id), None)
        if screen is None:
            raise LookupError(screen_id)
        screen.update(fields)
        self._save()
        return dict(screen)

    def rotate(self, name):
        for s in self.screens:
            if s["name"] == name:
                s["token"] = new_token()
                self._save()
                return dict(s)
        return None

    def delete(self, screen_id):
        before = len(self.screens)
        self.screens = [s for s in self.screens if s["id"] != screen_id]
        if len(self.screens) != before:
            self._save()
            return True
        return False


class GroupStore:
    """Named selections of screens (groups.json). A screen can be in more than one group."""

    def __init__(self, path):
        self.path = Path(path)
        self.groups = self._load()

    def _load(self):
        try:
            raw = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return []
        items = raw.get("groups") if isinstance(raw, dict) else None
        groups = []
        for g in items or []:
            if not (isinstance(g, dict) and isinstance(g.get("id"), str) and isinstance(g.get("name"), str)
                    and isinstance(g.get("screens"), list)):
                continue
            groups.append({"id": g["id"], "name": g["name"], "screens": [x for x in g["screens"] if isinstance(x, str)],
                           "layout": g["layout"] if isinstance(g.get("layout"), str) else "",
                           "skin": g["skin"] if isinstance(g.get("skin"), str) else "",
                           "start_layout": g["start_layout"] if isinstance(g.get("start_layout"), str) else ""})
        return groups

    def _save(self):
        _write_private(self.path, {"groups": self.groups})

    def list(self):
        return [dict(g, screens=list(g["screens"])) for g in self.groups]

    def get(self, group_id):
        for g in self.groups:
            if g["id"] == group_id:
                return dict(g, screens=list(g["screens"]))
        return None

    def save(self, group_id, name, screens):
        """Creates a group (group_id None) or overwrites one. A screen that is in another group moves here.
        Returns (record, moved). FileExistsError: another group has this name."""
        check_name(name)
        if not isinstance(screens, list) or not all(isinstance(x, str) for x in screens):
            raise ValueError("screens must be a list of screen ids")
        if any(g["name"] == name and g["id"] != group_id for g in self.groups):
            raise FileExistsError(name)
        screens = list(dict.fromkeys(screens))
        if group_id is None:
            group_id = new_id()
        current = next((g for g in self.groups if g["id"] == group_id), None)
        moved = []
        for other in self.groups:
            if other["id"] == group_id:
                continue
            taken = [sid for sid in screens if sid in other["screens"]]
            for sid in taken:
                moved.append({"id": sid, "from": other["id"]})
            other["screens"] = [x for x in other["screens"] if x not in taken]
        record = {"id": group_id, "name": name, "screens": screens,
                  "layout": current["layout"] if current else "", "skin": current["skin"] if current else "",
                  "start_layout": current["start_layout"] if current else ""}
        self.groups = [g for g in self.groups if g["id"] != group_id] + [record]
        self._save()
        return dict(record, screens=list(screens)), moved

    def set_page(self, group_id, layout=None, skin=None, start_layout=None):
        """The layout, skin and start layout that the group was last sent (group_layout)."""
        group = next((g for g in self.groups if g["id"] == group_id), None)
        if group is None:
            return None
        if layout is not None:
            group["layout"] = layout
        if skin is not None:
            group["skin"] = skin
        if start_layout is not None:
            group["start_layout"] = start_layout
        self._save()
        return dict(group, screens=list(group["screens"]))

    def delete(self, group_id):
        before = len(self.groups)
        self.groups = [g for g in self.groups if g["id"] != group_id]
        if len(self.groups) != before:
            self._save()
            return True
        return False

    def remove_screen(self, screen_id):
        """A deleted screen leaves every group."""
        changed = False
        for g in self.groups:
            if screen_id in g["screens"]:
                g["screens"] = [x for x in g["screens"] if x != screen_id]
                changed = True
        if changed:
            self._save()

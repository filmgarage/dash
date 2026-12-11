"""Publishing screens (SCREENS-spec sections 4 to 6): Play, Start Page, unlink and the placeholder.

Presses are never queued. A screen that is offline gets no push: Play and Start Page report `not_sent`, and an unlink
sets `placeholder_pending`, so the placeholder is sent as soon as the screen is online again.
"""
import asyncio
import logging
from urllib.parse import quote

import aiohttp

import page_sensors
from app_keys import GROUPS, HA, HUB, SCREENS
from errors import ApiError
from settings import PUBLISH_URL, SCREEN_PORT

log = logging.getLogger(__name__)

FULLY_DOMAIN = "fully_kiosk"
DASH_DOMAIN = "dash"
FULLY_ADMIN_PORT = 2323
DEFAULT_SKIN = "_default"
PUSH_ERRORS = (ApiError, OSError, aiohttp.ClientError, asyncio.TimeoutError)


def screen_host(app):
    return page_sensors.app_host(app)


def viewer_url(host, screen, layout, skin):
    url = f"http://{host}:{SCREEN_PORT}{PUBLISH_URL}/viewer.html?layout={quote(layout, safe='/')}"
    if skin:
        url += f"&skin={quote(skin, safe='')}"
    return url + f"#token={screen['token']}"


def placeholder(host):
    return page_sensors.placeholder_url(host)


def result(screen, status, url, error=None):
    return {"id": screen["id"], "name": screen["name"], "type": screen["type"], "status": status,
            "ok": status in ("sent", "ready"), "error": error, "url": url}


async def device_inventory(app, domain):
    """The devices of one integration in Home Assistant, each with its online state (a device is online when
    one of its entities is not unavailable)."""
    ha = app[HA]
    ha.require_token()
    devices, entities, entries = await ha.ws_calls([
        {"type": "config/device_registry/list"},
        {"type": "config/entity_registry/list"},
        {"type": "config_entries/get", "domain": domain},
    ])
    states = {s["entity_id"]: s for s in await ha.states()}
    entry_by_id = {e["entry_id"]: e for e in entries or [] if e.get("domain") == domain}
    entities_of = {}
    for entity in entities or []:
        if entity.get("device_id"):
            entities_of.setdefault(entity["device_id"], []).append(entity["entity_id"])
    found = []
    for device in devices or []:
        if not entry_by_id.keys() & set(device.get("config_entries") or []):
            continue
        ids = entities_of.get(device["id"], [])
        online = any(states.get(eid) and states[eid].get("state") != "unavailable" for eid in ids)
        host = None
        for entry_id in device.get("config_entries") or []:
            if entry_id in entry_by_id:
                host = (entry_by_id[entry_id].get("data") or {}).get("host")
        found.append({
            "device_id": device["id"],
            "name": device.get("name_by_user") or device.get("name") or device["id"],
            "online": online,
            "admin_url": f"http://{host}:{FULLY_ADMIN_PORT}" if host and domain == FULLY_DOMAIN else None,
        })
    return found


async def online_devices(app):
    """device_id -> online, for Fully Kiosk and DASH devices together. Home Assistant unreachable: every device is offline."""
    online = {}
    try:
        for domain in (FULLY_DOMAIN, DASH_DOMAIN):
            for device in await device_inventory(app, domain):
                online[device["device_id"]] = device["online"]
    except PUSH_ERRORS as exc:
        log.warning("Home Assistant devices not read: %s", exc)
    return online


async def _push_url(app, screen, url, start):
    """Loads a page on a device, and sets it as the start page when `start` is true."""
    ha, device = app[HA], screen["device_id"]
    if screen["type"] == "fully":
        await ha.call_action(FULLY_DOMAIN, "load_url", {"device_id": device, "url": url})
        if start:
            await ha.call_action(FULLY_DOMAIN, "set_config", {"device_id": device, "key": "startURL", "value": url})
    else:
        await ha.call_action(DASH_DOMAIN, "load_page", {"device_id": device, "url": url})
        if start:
            await ha.call_action(DASH_DOMAIN, "set_config", {"device_id": device, "path": "url", "body": {"url": url}})


async def _write_sensor(app, screen):
    try:
        await page_sensors.write_screen(app, screen)
    except PUSH_ERRORS as exc:
        log.warning("Could not write the sensor of %s: %s", screen["name"], exc)


async def _close_old_channels(app, old, new):
    """A changed layout changes what the screen may see: its open push channels reconnect (contract 9.0)."""
    if old["layout"] != new["layout"]:
        await app[HUB].close_for_token(old["token"])


async def show(app, targets, layout, skin, start):
    """Play (start false) or Start Page (start true): the layout is sent now and replaces what the screen shows."""
    host = screen_host(app)
    if not host:
        raise ApiError("no screen address: set it in the App panel first", 400)
    online = await online_devices(app)
    results = []
    for screen in targets:
        new_skin = skin or screen["skin"] or DEFAULT_SKIN
        fields = {"layout": layout, "skin": new_skin}
        if start:
            fields["start"] = True
            fields["start_layout"] = layout
        updated = _update(app, screen["id"], fields)
        await _close_old_channels(app, screen, updated)
        await _write_sensor(app, updated)
        url = viewer_url(host, updated, layout, new_skin)
        if screen["type"] == "manual":
            results.append(result(updated, "ready", url))
            continue
        if not online.get(screen["device_id"]):
            results.append(result(updated, "not_sent", url, "screen is offline"))
            continue
        try:
            await _push_url(app, updated, url, bool(start))
            results.append(result(updated, "sent", url))
        except PUSH_ERRORS as exc:
            results.append(result(updated, "error", url, str(exc) or exc.__class__.__name__))
    return results


async def _push_placeholder(app, screen, host):
    await _push_url(app, screen, placeholder(host), screen["start"])


async def unlink(app, targets):
    """Removes the link of each screen. Online device: the placeholder is sent now. Offline device: it is sent
    when the device is online again (placeholder_pending)."""
    host = screen_host(app)
    if not host:
        raise ApiError("no screen address: set it in the App panel first", 400)
    online = await online_devices(app)
    results = []
    for screen in targets:
        if screen["type"] == "manual":
            updated = _update(app, screen["id"], {"layout": "", "skin": "", "start": False, "start_layout": ""})
            await _close_old_channels(app, screen, updated)
            await _write_sensor(app, updated)
            results.append(result(updated, "ready", placeholder(host)))
            continue
        if not online.get(screen["device_id"]):
            updated = _update(app, screen["id"], {"layout": "", "skin": "", "placeholder_pending": True})
            await _close_old_channels(app, screen, updated)
            await _write_sensor(app, updated)
            results.append(result(updated, "not_sent", placeholder(host), "screen is offline"))
            continue
        try:
            await _push_placeholder(app, screen, host)
            updated = _update(app, screen["id"], {"layout": "", "skin": "", "start": False, "start_layout": "",
                                                  "placeholder_pending": False})
            results.append(result(updated, "sent", placeholder(host)))
        except PUSH_ERRORS as exc:
            updated = _update(app, screen["id"], {"layout": "", "skin": "", "placeholder_pending": True})
            results.append(result(updated, "error", placeholder(host), str(exc) or exc.__class__.__name__))
        await _close_old_channels(app, screen, updated)
        await _write_sensor(app, updated)
    return results


async def send_pending(app, online=None):
    """Sends the placeholder to every unlinked screen that is online again. Called each time the list is read.
    `online` is the result of online_devices() when the caller already has it: reading it costs several requests."""
    host = screen_host(app)
    pending = [s for s in app[SCREENS].list() if s["placeholder_pending"] and s["type"] != "manual"]
    if not host or not pending:
        return
    if online is None:
        online = await online_devices(app)
    for screen in pending:
        if not online.get(screen["device_id"]):
            continue
        try:
            await _push_placeholder(app, screen, host)
        except PUSH_ERRORS as exc:
            log.warning("Placeholder for %s not sent yet: %s", screen["name"], exc)
            continue
        updated = _update(app, screen["id"], {"start": False, "start_layout": "", "placeholder_pending": False})
        await _write_sensor(app, updated)


async def start_clear(app, targets):
    """Clears only the start page: the screen keeps showing what it shows now (screen_start_clear).
    An online device gets the placeholder as its start page. An offline device keeps its start page, so nothing
    is half done: the editor can try again."""
    host = screen_host(app)
    if not host:
        raise ApiError("no screen address: set it in the App panel first", 400)
    online = await online_devices(app)
    results = []
    for screen in targets:
        if screen["type"] == "manual":
            updated = _update(app, screen["id"], {"start": False, "start_layout": ""})
            await _write_sensor(app, updated)
            results.append(result(updated, "ready", placeholder(host)))
            continue
        if not online.get(screen["device_id"]):
            results.append(result(screen, "not_sent", placeholder(host), "screen is offline"))
            continue
        try:
            await _push_start_placeholder(app, screen, host)
            updated = _update(app, screen["id"], {"start": False, "start_layout": ""})
            results.append(result(updated, "sent", placeholder(host)))
        except PUSH_ERRORS as exc:
            results.append(result(screen, "error", placeholder(host), str(exc) or exc.__class__.__name__))
    return results


async def _push_start_placeholder(app, screen, host):
    ha, device = app[HA], screen["device_id"]
    if screen["type"] == "fully":
        await ha.call_action(FULLY_DOMAIN, "set_config", {"device_id": device, "key": "startURL",
                                                          "value": placeholder(host)})
    else:
        await ha.call_action(DASH_DOMAIN, "set_config", {"device_id": device, "path": "url",
                                                         "body": {"url": placeholder(host)}})


def group_targets(app, group_id):
    group = app[GROUPS].get(group_id)
    if group is None:
        raise ApiError("no such group", 404)
    by_id = {s["id"]: s for s in app[SCREENS].list()}
    return [by_id[sid] for sid in group["screens"] if sid in by_id]


def _update(app, screen_id, fields):
    return app[SCREENS].update(screen_id, **fields)

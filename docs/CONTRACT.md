# Contract: DASH

**Version:** 11.0 (screen publishing: one list of screens, Play and Start Page, unlink with placeholder, groups; see 0n. The routes `api/fully_show`, `api/screen_rename` and `api/screens` are removed; 10.0 is the last version with them). 0.12.1 adds to 0m: `camera` in the default allowed domains, and media player and camera attributes in the states of a screen; 0.12.0 adds 0m: `api/screen_rename` and `sun` in the default allowed domains; 0.11.0 adds 0l: Fully Kiosk tablets in the publish window, with `api/fully_devices` and `api/fully_show`; 0.10.0 adds 0k: history and camera endpoints for the viewer; 0.9.1 adds 0j: the skin format is stored as it is, and version 3 skins are accepted until 0.10.0; 0.9.0 extends `api/settings` in 3.5 with the App panel fields; adds 0i; 0h, 0g, 0f, 3.7 and 4.3 from 8.7 to 8.9; changes 4 and 4.1 for screen tokens; section 0e and 3.6 remain from 8.6)

This contract describes how the designer (the editor front end) works with the DASH HA App. The HA App serves the
editor through Home Assistant Ingress and serves the screens on port 8092 of the Home Assistant host.

Everything not mentioned here is unchanged from version 7.1: the layout format (sections 3 and 3a), layout paths
(4.8), skins (11), default icons (13), image naming and limits (14, 8) and the error table (5).

## 0o. Features (no version number)

From this section on, the front end does not check a contract number. `api/status` returns `features`: the names of
what the App supports. A feature name is added in the pull request that adds the feature. Names:

| Name | Meaning |
|---|---|
| `screens_all` | `api/screens_all` (section 0n) |
| `groups` | `api/groups`, `api/group_save`, `api/group_delete` |
| `start_layout` | every screen has `start_layout`: the layout of its start page. `screen_show` with `start: true` sets it; `start: false` leaves it |
| `start_clear` | `POST api/screen_start_clear` with `{id}` or `{group}`: clears only the start page. The shown layout stays. Online device: the placeholder becomes the start page. Offline: `not_sent`, nothing changes |
| `group_layout` | a group has `layout`, `skin` and `start_layout`; `screen_show`, `screen_unlink` and `screen_start_clear` with `{group}` set them; `api/groups` returns them |
| `group_move` | `group_save` moves a screen from its old group (one group per screen). The answer has `moved: [{id, from}]` |
| `group_no_manual` | `group_save` refuses a manual screen: `400` with `{"error": "manual screens cannot be in a group"}` |
| `group_unique_names` | `group_save` refuses a name another group has: `409` |
| `group_join_show` | a screen that joins a group gets the group's page at once (`group_save` answers `results`, with the rules of `screen_show`). Start page and shown layout are sent when they differ |

`screen_delete` keeps its `409` for a screen with `placeholder_pending`: the editor asks again and then sends `confirm: true`.

## 0p. Draft: tile icons, emoji, icon frame, placement and show (not implemented)

Status: draft for the App developer and the designer. Nothing in this section is implemented yet. The feature name
`tile_icons` is added to `features` when it is implemented. The viewer versions named by the designer (43, 44) are not
on main yet; main is at viewer 42.

Principles: every setting the editor can show is stored under one key, in one unit system; nothing is applied from a
hidden key that has no field in the editor. A value is a string with `px` or `%`. A bare number is read as `px` and
written back as `px`. Alignment words follow CSS: `left`, `center`, `right` horizontally; `top`, `center`, `bottom` vertically.

The format is general. Named variants such as the `squares`, `circles`, `classic` and `modernist` skins are combinations
of these keys. They are stored in skins and layouts, not as keys of the format.

### Icon values per state

- `icon` is the default icon. `icons` is a map from Home Assistant state to icon value. Both are under `options` of a
  tile and both are optional.
- Lookup order in the viewer: `icons[state]`, then `icon`, then the existing on/off icon (`states.on.icon`, and the
  off icon), then the Home Assistant default for the entity.
- A value is an MDI icon when it is `mdi:` followed by a name from the icon set (`app/ui/assets/mdi-icons.txt`).
- Any other value is text or emoji. It is stored and shown in full, with as many characters as it needs. A
  multi-character emoji (for example one with a skin-tone modifier) counts as one unit and is never cut.
- The prefix `mdi:` is reserved for the icon set. A value that starts with `mdi:` but names no icon in the set is
  shown as text, with the `mdi:` prefix removed. The rest of the value is shown as written. The validator warns.
- Text may not start with `mdi:`. The editor removes the prefix when the user types it.
- Colour applies to MDI icons only. Text and emoji keep their own colour. Size applies to both.
- The editor offers only names from the icon set, so a value chosen from the picker is always a valid MDI icon.
- `icons` is the file key for the per-state map. The designer's internal names (`icons.size`, `icons.fit`,
  `icons.position`, `icons.shape`, `icons.badge`) are not file keys and must not be written to the file.

### Show

One block, `show`, holds every on/off switch of a tile's elements. All values are bool.

| Key | Default | Notes |
|---|---|---|
| `show.icon` | `true` | Icon on or off. |
| `show.text` | `true` | Name and state text on or off. The square size class of some skins sets it to off. |
| `show.state` | `true` | State text on or off. |
| `show.title` | `true` | Media tiles only. |
| `show.frame` | `false` | Frame around the icon on or off. Independent of `show.icon`. |
| `show.switch` | `true` | Switch button on or off. |
| `show.extras` | `true` | Extra information on or off. |

- The App's base defaults are the table above. Defaults per tile type and per skin are set once the format is complete.
- Old files with `show` values keep working; the keys are the same names. Old `icon.frame.show` is read as `show.frame` for one release.

### Icon

| Key | Values | Default | Notes |
|---|---|---|---|
| `icon.align.x` | `left` \| `center` \| `right` | per size class (see Placement) | Horizontal position of the icon. |
| `icon.align.y` | `top` \| `center` \| `bottom` | per size class (see Placement) | Vertical position of the icon. |
| `icon.size` | `<n>px` \| `<n>%` | `24px` | `px`: fixed size, used literally. `%`: percentage of the free space in the tile (see Size of the icon). |

- The nine positions are the combinations of `icon.align.x` and `icon.align.y`.
- Icon size and position are stored separately.
- `em` is no longer a unit. Old values in `em` are converted at 1em = 16px when read.

### Placement: icon and text

- Position is a setting of the tile. `auto` is not stored.
- The default position per size class is built into the App (table below). Skins do not store these defaults.
- Size classes: `square` (width equals height), `landscape` (width greater than height), `portrait` (height greater than width).

| Size class | Icon (x, y) | Text (x, y) |
|---|---|---|
| square | center, top | center, bottom |
| landscape | left, top | left, (follows icon) |
| portrait | center, top | center, bottom |

- The icon position has priority. The text goes to the opposite side of the icon: icon at `top`, text below; icon at
  `bottom`, text above; icon at `left`, text right; icon at `right`, text left.
- Text above or below the icon: `text.align.x` aligns it horizontally, `text.align.y` aligns it vertically in the space below or above the icon.
- Text beside the icon (same row): `text.align.x` aligns it inside the free space beside the icon. Icon at `left` with text `left` puts the text against the left edge of that free space; the same goes for `right`. Vertically the icon wins: the text follows `icon.align.y`, and `text.align.y` does not apply.
- The icon and the text never share a position.
- Whether the text is shown is `show.text`.
- The state text sits with the name and uses the same alignment. It does not change per state.

### Size of the icon

- `px`: a fixed size, used literally. Example: a 160px tile with an 80px icon fills half of its height.
- `%`: a percentage of the free space left in the tile after the text has taken its share:
  - Text above or below the icon: the free space is the tile height minus the text height.
  - Text beside the icon: the free space is the tile width minus the text width.
  - Without text: the whole tile.
- The text is measured at its own used height or width. When the text is switched on or off, a `%` icon scales with the free space.
- Icon and frame are clipped at the edges of the tile. Values larger than the free space are allowed and clipped, not rejected.

### Frame

The frame belongs to the icon, so its settings are under `icon.frame.*`. Whether it is shown is the switch `show.frame`.

| Key | Values | Default | Notes |
|---|---|---|---|
| `icon.frame.shape` | `square` \| `round` \| `custom` | `square` | Derived from `corners`: `0%` or `0px` is `square`, `50%` is `round`, anything else is `custom`. |
| `icon.frame.corners` | `<n>px` \| `<n>%`, range `0%` to `50%` | `0%` | `square` writes `0%`, `round` writes `50%`. |
| `icon.frame.background-color` | colour | transparent | |

Corner rules:

- Negative values are not valid: warning, the value is replaced by `0%` (`square`).
- Values above 50% (or above half the smaller side in `px`) are clamped to 50%: warning. The browser would show the same result, so no value above the limit is written by the editor.
- Star and flower shapes are not part of `corners`. If they are added, they are a separate `shape` value with a `clip-path`, in a later version.

`none` is removed. Turning the frame off is `show.frame: false`.

### Text alignment

| Key | Values | Default |
|---|---|---|
| `text.align.x` | `left` \| `center` \| `right` | per size class (see Placement) |
| `text.align.y` | `top` \| `center` \| `bottom` | per size class (see Placement) |

- Alignment applies to the free space in the tile: the tile minus the icon area, if an icon is shown. Without an icon it applies to the whole tile.
- `text.align.y` does not apply to text beside the icon (see Placement).
- `text-align` is read as `text.align.x` when the new key is missing.

### Size classes and stored variants

- The base values apply to all size classes. A size-class entry only overrides the keys it sets.
- A skin or a layout stores only the values that differ from the App defaults, per size class. The App defaults are the table in Placement.
- The format does not store variant names. A skin called `squares` is a set of values in the skin, the same as any other skin.
- Skins store no `width` or `height` for icons, and no implicit position.

### Migration and compatibility

- Old skins are converted when they are loaded, not only on save. The converter writes the new keys.
- Old keys are read for one release, so skins from viewer 42 to 44 keep working: `icon.shape`, `icon.radius`,
  `icon.border-radius`, `icon.size-mode`, `icon.width`, `icon.height`, `icon.font-size`, `icon.fit`, `iconSize`,
  `icon.background-color`, `icon.position` and `icon.frame.show`. The fallback is named in the changelog and removed in the next release.
- If both new and old keys are set: warning, the new key wins.

### Other points

- Translated state names: no format change. The file keeps the Home Assistant state name.
- Brightness bar: no format change. It follows the light entity.
- Tile `border-radius` may be a px or % value. The validator accepts `%`. Padding stays px only.
- Media player title: `show.title` (default `true`, media tiles only). `title` is added to `SHOW_KEYS` in the viewer before the designer writes it.

### Validation

- A state key that is not valid for the entity's domain: warning, the key is ignored.
- A value starting with `mdi:` that is not in the icon set: warning, shown as text without the prefix.
- `icon` or `icons` on a tile without an entity: warning, the value is ignored.
- Unknown value for `icon.align.x`, `icon.align.y`, `text.align.x` or `text.align.y`: warning, the default is used.
- Unknown keys and values never stop a layout from loading.

### Valid state keys per domain

| Domain | Valid state keys |
|---|---|
| light, switch, input_boolean, fan | on, off, unavailable |
| cover | open, closed, opening, closing, stopped, unavailable |
| media_player | playing, paused, idle, off, standby, buffering, unavailable |
| climate | heat, cool, heat_cool, auto, dry, fan_only, off, unavailable |
| lock | locked, unlocked, locking, unlocking, jammed, unavailable |
| alarm_control_panel | disarmed, armed_home, armed_away, armed_night, arming, pending, triggered, unavailable |
| binary_sensor | on, off, unavailable |

### Decisions

1. Icon and text position are two keys each (`icon.align.x`/`y`, `text.align.x`/`y`), with CSS words. `auto` is not stored.
2. Default positions per size class are built into the App. Skins and layouts store only deviations.
3. Text beside the icon follows `text.align.x` horizontally and `icon.align.y` vertically.
4. Element visibility is in one `show` block, including the frame (`show.frame`). An icon centred on both axes no longer hides the text by itself.
5. Icon size `%` is a percentage of the free space next to the text.
6. `none` is removed; the frame is switched with `show.frame`. Frame settings stay under `icon.frame.*`.
7. The format is general; named skin variants are not keys of the format.
8. Old skins are converted on load.
9. `em` is converted at 1em = 16px.
10. Text and emoji are stored in full. There is no length limit and no truncation.
12. The prefix `mdi:` is reserved for the icon set. It is removed from text.
10. The App's base defaults for `show.switch` and `show.extras` are `true`.

### Open for the App developer

1. The icon set `app/ui/assets/mdi-icons.txt` is the one source for both the picker and the validator.
2. Defaults per tile type and per skin for the `show` block. To be set once the format is complete.


## 0n. Changes in version 11.0 (screen publishing)

Breaking: `api/fully_show`, `api/screen_rename` and `api/screens` are removed. Use the routes below. Every screen is
identified by `id`: the Home Assistant device id for Fully Kiosk and DASH screens, a generated id for manual screens.

- `GET api/screens_all`: `{"screens": [{id, name, type, device_id, online, layout, skin, start, placeholder_pending, url}]}`.
  `type` is `fully`, `dash` or `manual`. `online` is `null` for manual screens. Reading the list sends the placeholder to
  unlinked screens that are online again.
- `POST api/screen_save`: body `{id, name, type, device_id, layout, skin}`. Without `id` a screen is created: `type` is
  required, `device_id` is required for `fully` and `dash` and not allowed for `manual`. `layout` `""` removes the link.
  Sends nothing to the screen.
- `GET api/fully_devices` and `GET api/dash_devices`: the tablets and frames in Home Assistant, with `online` and
  `in_list` (dash). If Home Assistant cannot be read, every device is reported as offline.
- `POST api/screen_show`: body `{id, layout, skin, start}` or `{group, layout, skin, start}`. `start: false` is Play,
  `start: true` is Start Page. The layout must be published (`400`). The only publish route.
- `POST api/screen_unlink`: body `{id}` or `{group}`. Removes the layout and skin. An online device gets the placeholder
  (`/dash/placeholder.html`); an offline one gets it when it is online again (`placeholder_pending`).
- `POST api/screen_delete`: body `{id, confirm}`. A screen with `placeholder_pending` needs `confirm: true` (`409`
  otherwise). It is removed from every group.
- `GET api/groups`, `POST api/group_save` (`{id, name, screens}`, `404` for an unknown screen), `POST api/group_delete` (`{id}`).
- Results of `screen_show`, `screen_unlink` and `screen_delete`: `{"results": [{id, name, type, status, ok, error, url}]}`.
  `status` is `sent`, `ready` (manual), `not_sent` (offline) or `error` (the device refused). Delete reports `ready` with `url: null`.
- Dash frames: `dash.load_page` (`device_id`, `url`) and, for a start page, `dash.set_config` (`device_id`, `path: "url"`, `body`).
  These services are in the `ha-dash` integration; not yet tested on a real Home Assistant.
- Storage: `screens.json` holds `id`, `name`, `type`, `device_id`, `layout`, `skin`, `start`, `placeholder_pending`, `token`.
  `groups.json` holds the groups. Both are owner-only files.
- `POST api/screen_rotate` is unchanged (by `name`) and is not part of this version.

## 0m. Changes in version 10.0 (screen rename, HA App 0.12.0)

### `POST api/screen_rename?from=<name>&to=<name>` (Ingress)

- Renames a screen. Its token, layout and device link stay the same. Its open push channels stay connected.
- The new name follows the rules of `screen_save` (section 0i). The screen sensor moves to the new name.
- `404` no screen called `from`. `409` the name `to` is already used. `400` the name `to` is not allowed.
- Answer: `{"screen": {...}}` with the renamed screen.

### Allowed domains

- `sun` is in the default `allowed_domains`, so dark mode in skins can follow `sun.sun`. An install that has the old default
  list in its options adds `sun` by hand. An install with its own list is not changed.

### Media players and cameras (HA App 0.12.1)

- `camera` is in the default allowed domains, so camera entities are listed and can be used.
- A `media_player` sends `volume_level`, `is_volume_muted`, `media_title`, `media_artist`, `media_album_name`, `app_name`,
  `media_position`, `media_duration`, `media_position_updated_at`, `source`, `shuffle`, `repeat` and `sound_mode`.
- The viewer's assets are served on the screen port under `/dash/assets/` (fonts and the icon set), and on Ingress
  under `assets/`. Fonts: `fonts/Roboto-Variable.woff2` and `fonts/Archivo-Variable.woff2` (variable, weights 100 to 900).
- A `media_player` or `camera` does not send its `entity_picture` (the URL holds a token). It sends a marker
  `art-<hash>` instead, which changes with the picture. The picture is loaded through `image` (section 0i).

## 0l. Changes in version 10.0 (Fully Kiosk tablets, HA App 0.11.0)

The editor's publish window lists the Fully Kiosk tablets of Home Assistant and sends a published layout to one of them.
Both endpoints are on Ingress only (`api/...`). Errors are JSON `{"error": "<message>"}`.

### `GET api/fully_devices`

```json
{"devices": [
  {"device_id": "a674c90eca95eca91f6020415de07713", "name": "Kitchen tablet", "online": true,
   "screen": "Kitchen tablet", "layout": "kitchen/morning", "start": true,
   "admin_url": "http://192.168.1.40:2323"}
]}
```

- The devices of the integration `fully_kiosk` in the device registry. `name` is the name the user set, or the default.
- `online` is true when one of the device's entities is not `unavailable`.
- `screen` and `layout` are those of the DASH screen that belongs to the device (`device_id` on the screen), or `null`.
- `admin_url` is `http://<host>:2323`, with the host of the integration's config entry, or `null`.
- `start` is always `false` in this version: the start URL of a tablet is not read yet.
- No Fully Kiosk integration: `{"devices": []}`.

### `POST api/fully_show`

Body: `{"device_id": "...", "layout": "kitchen/morning", "start": true|false}`.

1. The layout must be published: `400 layout is not published`. An unknown device: `404 device not found`.
2. The screen of the device is created the first time, named after the device (letters, digits, space, dot, dash and
   underscore, at most 40 characters), and linked by `device_id`. Otherwise its layout changes. The token stays the same.
   A name that is already used by another screen gives `400`.
3. The URL is `http://<screen host>:8092/dash/viewer.html?layout=<layout>#token=<token>`, with `&skin=<name>` when the
   published layout names a skin.
4. The App calls `fully_kiosk.load_url` with `device_id` and `url`.
5. With `"start": true` it also calls `fully_kiosk.set_config` with `key: startURL` and `value: <url>`.
6. Answer: `{"screen": "Kitchen tablet", "url": "http://..."}`. A failed Home Assistant action: `502` with its message.

The App reads the registries with the Home Assistant websocket API (`config/device_registry/list`,
`config/entity_registry/list`, `config_entries/get`) and calls the actions through the REST services API.

## 0k. Changes in version 10.0 (history and camera)

HA App 0.10.0. Two endpoints for the viewer. Both use the rules of `states`: the screen token on port 8092 (`/history`,
`/camera`), or Ingress for the editor (`api/history`, `api/camera`). On a screen only entities of the screen's published
layout are allowed (`403`); in the editor only entities the HA App options allow (`403`). Errors are JSON
`{"error": "<message>"}`: `400` for a wrong parameter, `404` for an unknown entity, `503` for a camera that is off or
unavailable, `502` when Home Assistant does not answer.

| Endpoint | Parameters | Answer |
|---|---|---|
| `GET history` | `entity` (required); `hours` 1 to 168, default 24; `points` 10 to 500, default 120 | `{entity, unit, start, end, points: [{t, v}]}`, times in UTC. `v` is the time-weighted average of the numeric states in each bucket, or `null` when the bucket has no numeric state (text, `unavailable`, `unknown`). Source: the Home Assistant recorder (`history/period`, without attributes). |
| `GET camera` | `entity` (must be `camera.*`, required); `width` 64 to 1920, optional, checked but not used for scaling; `v` ignored | The current still image (`image/jpeg`, `image/png` or the type from Home Assistant) with `Cache-Control: no-store`. |

- The forecast (`forecast_daily`, `forecast_hourly`) is already in the `states` answer of each `weather.*` entity since
  HA App 0.8.4 (section 12.2). Nothing is added in 0.10.0. The App refreshes it at most every 30 minutes.
- A skin saved in version 3 (the old model) is refused with `400` that names the skin. The conversion of old skins is
  removed from the App.
- The history and the still image are not cached: the viewer asks for the history every 5 minutes and for a still every
  10 seconds.

## 0j. Changes in version 9.1 (skin format)

HA App 0.9.1. No change in behaviour. The App stores layouts and skins as they are; it does not check their content.

- The layout and skin format is in `DASH-FILE-FORMAT.md` (format-version 1). It adds the skin `background`, `show.switch` and `show.extras`, and `dark-mode` with
  `source: always`, `source: time` and `until`. Dark mode is light or dark; the words day and night are not used.
- Skins saved in the old model (`version: 3`) are still accepted by the App until 0.10.0. The designer converts them once
  when it loads them. From App 0.10.0 on, the App refuses version 3 skins with a message that names them.

## 0i. Changes in version 9.0 (one token per screen)

HA App 0.8.0. The designer must adopt this to manage screens. There is no master token and no `read_token` option.
In this contract, "read token" means the **screen token** of that screen from this section, everywhere it appears.

- **Screen tokens.** Each screen has a name, one published layout and its own token, which starts with `autotoken_`.
  A screen token gives access only to that layout:
  - `layout_load` only for that layout (`403` for another layout);
  - `states`, `image`, `imagedata` and the push channel only for the entities on that layout;
  - `service` only for those entities, and the `layout` parameter (if given) must be that layout. Otherwise `403`.
  The read_services and the other rules of 7.1 and 12.3 still apply.
- **No master token.** The `read_token` option is removed, and `api/status` no longer returns a token. A request
  without a screen token gets `401`. Every screen token is created in the editor (below).
- **Editor endpoints (Ingress only, no token):**

  | Method | Path | Query | Purpose |
  |---|---|---|---|
  | GET | `api/screens` | - | removed in 11.0 (`api/screens_all`, section 0n) |
  | POST | `api/screen_save` | `name`, `layout` | create a screen, or change its layout (its token stays). The layout must be published (`400`). Names: letters, digits, space, dot, dash, underscore; up to 40 characters |
  | POST | `api/screen_rotate` | `name` | a new token. The old token stops at once, and open push channels of that screen are closed with `4401` |
  | POST | `api/screen_delete` | `name` | removes the screen and closes its push channels |

- **Screen URL with a screen token:** `http://<host>:8092/dash/viewer.html?layout=<layout>#token=<screen token>`. Use
  the fragment form (8.9, 0h). The `layout` parameter must be the screen's own layout.
- **Push channel with a screen token:** the snapshot and the updates hold only the entities of the screen's layout.
  A subscription can only narrow that set. The set is fixed when the screen connects: after a layout changes, the screen
  reconnects to get the new entities.
- **Pictures and services:** a picture or a service call for an entity that is not on the screen's layout gets `403`.
- **Errors:** a token that is not known gets `401`.

## 0h. Changes in version 8.9 (POST, token in a message, internal URL)

HA App 0.7.7. The designer must adopt these in its next version. GET keeps working for now and will be removed in a later contract.

- **Service calls by POST.** `service` (screen server) and `api/service` (editor) accept `POST` only (GET is refused since 0.8.7). The parameters come from
  the query string, or from a JSON object body (`Content-Type: application/json`). A body that is not a JSON object gets `400`.
  Send the token as `Authorization: Bearer <screen token>` on the screen server, not in the URL. The same rules as
  section 12.3 and 0g apply to both ways of calling.
- **Token in a message on the push channel.** A screen may connect to `ws` **without** a token in the URL. The first message
  must then be `{"type": "auth", "token": "<screen token>"}`, within 10 seconds. A wrong, missing or late first message closes
  the connection with code `4401`. A token in the URL or the `Authorization` header still works as before (4.1).
- **`internal_url` in `api/status`** (3.1, Ingress only): the `internal_url` of the Home Assistant configuration, or `null`
  when the user has not set it. The designer may show it as the address of Home Assistant.
- **Screen address order** (3.1): the option `screen_ip`, then the address saved by the designer, then the IPv4 address in
  `internal_url`, then the state of `sensor.local_ip` (Local IP Address integration). A host name in `internal_url` is not
  used for screen URLs. The HA App no longer asks the Supervisor for network information (`hassio_api` is removed).

## 0g. Changes in version 8.8 (service data, limits, headers, screen address)

HA App 0.7.6 (contract 8.8). The designer needs no change, except for the service data rule, which the editor preview already follows:

- **Service data (12.3 and 11.4):** a service call may send only the data keys of its service. Other services take no
  data. Numbers must be numbers (not `true`, `nan` or `inf`); text values are at most 64 characters.

  | Service | Data keys |
  |---|---|
  | `set_temperature` | `temperature`, `target_temp_low`, `target_temp_high` |
  | `set_hvac_mode` | `hvac_mode` |
  | `set_preset_mode` | `preset_mode` |
  | `set_fan_mode` | `fan_mode` |
  | `set_value` | `value` |
  | `set_cover_position` | `position` |
  | `set_percentage` | `percentage` |
  | `select_option` | `option` |
  | `turn_on` | `brightness_pct` |

  Any other data key gets `400`.
- **Limits:** `states` and a subscription take at most 100 entities (more are ignored). A screen beyond 20 open push
  channels is closed with code `1013`. A message from a screen may be at most 64 KB.
- **Headers:** every answer on both servers has `Referrer-Policy: no-referrer` and `X-Content-Type-Options: nosniff`.
- **Screen address:** the HA App reads `sensor.local_ip` (Local IP Address integration) at start, not the Supervisor.
  A value that is not an IPv4 address, or a Docker address, is ignored. Without it, the designer asks for the address.


## 0f. Changes in version 8.7 (polling, ETag and pictures)
- Every state answer carries an `ETag`. A poll that finds nothing new gets `304` without a body (section 4.3).
- New editor endpoint `api/image` (section 3.7): the picture of an allowed image entity as binary data, for `<img src>`.
- Polling is reduced: the screen polls `states` every 5 minutes while the push channel is open (was 60 seconds),
  and every 2 seconds only while it is closed.
- Pictures are not polled any more. A picture is loaded once with `v=<last_changed>` and loaded again only when the
  `last_changed` of its entity changes (section 4.3). The 10-second picture poll is removed.
- `api/states` returns the live state table with the same fields as `states` (section 12.4), not one Home Assistant
  request per entity.
- **For the designer and the viewer:** the requirements are in section 4.3, marked **Required**.

## 0e. Changes in version 8.6 (skin in the layout)

- A layout may name the skin it uses (section 3.6). The editor shows that skin, uses it when it publishes the layout,
  and adds it to the screen URL.
- The built-in layouts are `dash`, `minimal` and `empty`; the editor creates missing ones on first connect (section 12.5).

## 0d. Changes in version 8.5 (screen address, options, thermostat and weather in the HA App)

- The screen address is known to the HA App. `api/status` returns `screen_host` (section 3.1). The designer uses it
  for screen URLs instead of `location.hostname` when `screen_address_mode` is `ip`. The HA App detects the address
  when it starts, or the designer asks for it once and saves it with `api/settings` (section 3.5).
- New HA App options: `screen_address_mode`, `screen_ip`, and the allow and exclude lists (section 7). Locks and alarm
  panels are excluded by default (section 7.2).
- The HA App used the Supervisor for the network address. From 8.8 it reads `sensor.local_ip` instead (section 0g).
- The HA App sends the attributes of section 12.1 for climate and weather entities. The unit of both is the temperature unit.
- The HA App fetches the forecast with `weather.get_forecasts` (section 12.2). It refreshes every 30 minutes and after a
  state change, and sends the result as a `state` push message.
- The thermostat services of section 12.3 are in the default `read_services`, together with `set_preset_mode`.
- Publishing a page with an entity that the options do not allow is refused with `400` (section 7.2).

## 0c. Changes in version 8.4 (thermostat, weather, text sensors, built-in files)

- `states`, `api/states` and push messages carry more attributes for `climate` and `weather` (section 12.1).
- The HA App fetches the weather forecast with `weather.get_forecasts` and sends it as attributes (section 12.2).
- `set_temperature`, `set_hvac_mode` and `set_preset_mode` and their data keys are allowed; the first two are in the
  default `read_services` (section 12.3).
- Tiles change only after the HA App reports the new state. The HA App sends it without delay (section 12.4).
- The editor creates the built-in layout `dash` and the built-in skins `dash` and `minimal` when they are missing
  (section 12.5).

## 0. Changes in version 8.2 (location of published files, security)

- Published pages, the viewer, skins and images are served by the HA App itself, on the screen port `8092`, under the
  prefix `/dash/`. Home Assistant's `www` folder and the `/local/` path are no longer used.
- Published files are therefore not reachable through Home Assistant's web server, and Home Assistant's login is not
  involved. They are reachable only on the network where port 8092 is reachable (section 11).
- `api/status` returns the real version and `publish_url_prefix: "/dash/"`. The screen URL is built from the screen
  host, the `screen_port` and the prefix (section 3.1).
- New editor endpoint `api/file` to preview published files, for example layout images (section 3.3).
- The viewer and its API share one origin. The CORS headers from 8.1 are removed (section 4.2).
- The HA App no longer maps Home Assistant's configuration folder (section 7.1).
- Pages published before 8.2 are not served. Publish every layout again.

Sections of 8.1 that conflict with this section are superseded by it.

## 0b. Changes in version 8.3 (viewer)

- The viewer is no longer part of the editor. It is a separate page, `app/ui/viewer.html`, delivered with the HA App.
  The editor does not publish it, does not embed it and does not check its version.
- The same file is served in two places: on the screen server for Fully Kiosk and the wall tablets (section 6.1), and
  on Ingress for a preview that the designer opens in a separate tab (section 6.2).
- New editor endpoint `api/published_layout` (section 3.4). The Ingress viewer loads the published copy of a layout with
  it, never the draft.
- The editor never embeds the viewer in an `<iframe>` (section 4.2).

## 0a. Changes from version 7.1

- The designer API is part of the HA App. The AppDaemon endpoints (`/api/appdaemon/...`) are retired.
- The editor runs through Home Assistant Ingress. It needs **no token**. All API paths are **relative**
  (`api/layouts`, not `/api/appdaemon/layouts`), because Ingress adds a path prefix.
- The main token and the write token are removed. Only the **read token** remains, for the screens.
- Entities are **selected automatically**: the HA App monitors exactly the entities used by published layouts (section 5).
- Layouts are stored in the HA App's data folder.
- The screens use the HA App's own API on port 8092, with push updates instead of polling.
- Allowed domains and services are set in the HA App options.
- `layout_delete` and `layout_move` of a published layout are refused (`409 layout is published`).

## 1. Architecture

| Surface | Where | Who uses it | Auth |
|---|---|---|---|
| Editor | Home Assistant Ingress (the DASH panel) | the designer in the browser | none; Ingress only lets logged-in Home Assistant users in |
| Screen server | port `8092` on the Home Assistant host, local network only | viewer, Fully Kiosk | none for the pages under `/dash/`; read token for all data |
| Viewer preview | Home Assistant Ingress (`viewer`), opened in a separate tab | the designer, to see a layout | Ingress only; no token |

The editor does not need to know the port of the HA App. Its requests are relative to the page it is loaded from.
The editor URL must end with `/`. The editor needs the screen host and port from `api/status` to build screen URLs.

## 2. Folder structure

```text
/data/layouts/                    drafts, inside the HA App, not public
  kitchen/
    morning.json                  layout kitchen/morning
  test.json                       layout test

/data/published/                  the published version of each layout, not public
  kitchen/
    morning.json                  copy of layout kitchen/morning at its last publish

/data/www/dash/                   published files, served on port 8092 at /dash/
  kitchen/
    morning.html                  published page of kitchen/morning
    morning/
      photo-garden.jpg            images of layout kitchen/morning
  skins/
    _default.json                 pointer to the default skin (section 11.3 of 7.1)
    night.json                    skin night
    night/
      stars.jpg                   background images of skin night

/data/settings.json               the screen address saved by the designer (section 3.5), if any
/data/active.json                 monitored entities and the layouts that use them
```

- `/data` is kept across updates and included in backups.
- `skins` is reserved: no layout or folder path may start with it (section 4.8 of 7.1).
- The editor reads the URL prefix from `api/status` (`publish_url_prefix`). `dash` is the only supported name.

## 3. Editor endpoints (Ingress)

All paths are relative to the editor page. No token. Same parameters and response formats as 7.1, except where stated.

| Method | Path | Query | Body | Purpose |
|---|---|---|---|---|
| GET | `api/status` | - | - | version, state and the values the editor needs for screen URLs (3.1) |
| GET | `api/entities` | - | - | allowed entities with names, icons and attributes (7.1 section 2.2a) |
| GET | `api/states` | `ids` | - | current states of **any allowed entity**, not only monitored ones, from the live state table (12.4); `ETag` and `304` (4.3) |
| GET | `api/image` | `entity` | - | picture of **any allowed** image entity as binary data, for `<img src>` (3.7) |
| GET | `api/imagedata` | `entity`, `hash` (optional) | - | picture of **any allowed** image entity as base64, for the editor preview (7.1 section 2.3) |
| POST | `api/service` | `entity_id`, `service` (query string and JSON body) | - | run an action for the editor preview (7.1 section 2.4, 0h) |
| GET | `api/file` | `path` | - | a published file, for previews (3.3) |
| GET | `api/layouts` | - | - | tree of layouts and folders (7.1 section 4.1) |
| GET | `api/layout_load` | `path` | - | load a draft layout (7.1 section 4.2) |
| POST | `api/layout_save` | `path`, `if_saved` (optional) | layout | save a draft layout (7.1 section 4.3) |
| POST | `api/layout_move` | `from`, `to` | - | move an unpublished layout (7.1 section 4.4) |
| POST | `api/layout_delete` | `path` | - | delete an unpublished layout (7.1 section 4.5) |
| POST | `api/folder_create` | `path` | - | create a folder (7.1 section 4.6) |
| POST | `api/folder_delete` | `path` | - | delete an empty folder (7.1 section 4.7) |
| POST | `api/publish_save` | `path`, `type` (optional) | `{"html": "..."}` or `{"json": {...}}` | publish a page or skin (sections 5 and 6); `400` for a refused entity (7.2) |
| POST | `api/publish_delete` | `path`, `type` (optional) | - | unpublish a page or delete a skin (section 5) |
| GET | `api/publish_list` | - | - | all published pages and skins (7.1 section 6.3) |
| POST | `api/image_upload` | `layout` or `skin`, `name` | `{"data_url": "..."}` | store an image (7.1 section 14.1) |
| GET | `api/image_list` | `layout` or `skin` | - | images (7.1 section 14.2) |
| POST | `api/image_delete` | `layout` or `skin`, `name` | `{}` | delete an image (7.1 section 14.3) |
| GET | `api/active` | - | - | entities currently monitored, with the layouts that use them (section 5) |
| POST | `api/settings` | - | `{"allow_domains": [...], "language": "en", ...}` | save the App panel settings, or the screen address when the HA App does not know it (3.5) |
| GET | `api/published_layout` | `path` | - | the published copy of a layout, for the Ingress viewer (3.4) |

### 3.1 `api/status`

```json
{"version": "0.7.1", "state": "running", "screen_port": 8092,
 "publish_url_prefix": "/dash/", "ha_connected": true, "active_entities": 3,
 "allowed_domains": ["light", "sensor", "switch"], "excluded_domains": ["alarm_control_panel", "lock"],
 "screen_address_mode": "ip", "screen_host": "192.168.69.248", "screen_host_source": "detected"}
```

- ~~`read_token`~~: removed in 9.0 (section 0i). The editor gets the token of each screen from `api/screens`. It uses it to build viewer
  URLs. This is safe: Ingress only lets logged-in Home Assistant users reach `api/status`.
- `screen_port`: the port of the screen server (section 4).
- `screen_address_mode`: `ip` or `url` (option `screen_address_mode`).
- `screen_host`: the address screens use, or `null` when the HA App does not know it. `screen_host_source` is `option`
  (the option `screen_ip`), `saved` (section 3.5), `detected` (found at start), or `null`.
- `allowed_domains`: the domains the HA App allows, minus the excluded ones. The designer must use this list to show
  which entities can be picked. It must not keep its own list.
- `excluded_domains`: the domains that are never used, even when allowed by `allow_domains`.
- `publish_url_prefix`: where published files are served on the screen port. A screen URL is
  `http://<host>:<screen_port><publish_url_prefix><path>`, where `<host>` is `screen_host` when `screen_address_mode`
  is `ip`, and the host name the editor is loaded from (`location.hostname`) when it is `url`.
- The editor uses a successful `api/status` to detect that it runs inside the HA App.

### 3.2 `api/publish_save`

```json
{"ok": true, "path": "kitchen/morning", "url": "/dash/kitchen/morning.html",
 "entities": ["light.kitchen", "sensor.temp"],
 "added": ["sensor.temp"], "removed": []}
```

- `url`: the path on the screen server. Prefix it with `http://<host>:<screen_port>` to get the full URL.
- `entities`: every entity used by the published version of this layout.
- `added` / `removed`: the change in the monitored set caused by this publish.
- Publishing stores a copy of the layout as it is at that moment. Screens show that copy (section 5).
- `400 not allowed by the HA App options: <entity ids>` when a layout uses an entity that the options do not allow (7.2).

### 3.3 `api/file`

`GET api/file?path=kitchen/morning/photo-garden.jpg` returns the published file with its content type.

- The editor uses it to preview images of a layout, so the browser never has to load them from the screen port.
- Only files inside the publish folder. A path with `..`, a leading `/` or a backslash: `400 invalid path`.
  A missing file: `404 file not found`.

### 3.4 `api/published_layout`

`GET api/published_layout?path=kitchen/morning` returns the **published** copy of a layout, the same JSON that
`layout_load` returns on port 8092. It is used by the Ingress viewer (section 6.2).

- `404 layout is not published` if the layout has no published copy.
- The draft is never returned here.

### 3.5 `api/settings`

`POST api/settings` saves the App panel settings. Every key is optional. Unknown keys are refused. The body is a JSON object:

| Key | Value | Rule |
|---|---|---|
| `screen_ip` | IPv4 address | The screen address the designer asks for. Used only when the option `screen_ip` is empty, and only after the address found at start (section 3.1, order: option, saved, detected). |
| `allow_domains`, `exclude_domains` | list of domain names | Lowercase letters and `_`. Replaces the list from the options. |
| `allow_entities`, `exclude_entities` | list of entity ids | `domain.object`, lowercase. At most 500 items. Replaces the list from the options. |
| `language` | `en` | The only value for now. |
| `date_format` | `YYYY-MM-DD`, `DD-MM-YYYY`, `MM/DD/YYYY`, `D MMM YYYY` | |
| `time_format` | `24h`, `12h` | |
| `default_skin` | name of a skin: letters, digits, `_` and `-`, at most 64 characters | Saved as the default skin, as `skins/_default`. |
| `warnings` | object | Known flags only: `tile-override-seen` (true or false). |

- The changes apply at once. Saved values are kept in `settings.json` and override the options for the lists.
- The answer is the status fields of 3.1 plus `allow_domains`, `allow_entities`, `exclude_domains`, `exclude_entities`,
  `language`, `date_format`, `time_format` and `warnings`.
- `400` with the name of the key and the reason, for example `screen_ip must be an IPv4 address such as 192.168.1.10`,
  when a value is not valid. Nothing is saved when any value is refused.
- The designer asks only when `screen_host` is `null` and `screen_address_mode` is `ip`.

### 3.6 Layout field `skin`

`skin` (optional): de naam van de skin die de editor bij deze layout toont en bij publiceren gebruikt

- The HA App stores the field as part of the layout. It does not check the value; the editor checks that it names an
  existing skin.
- The viewer does not read the field: a screen gets its skin from the `skin` parameter of its URL (section 6.1).
- The screen URL that the editor builds (sections 3.1 and 6.1) carries the layout's skin as `&skin=<name>`. A layout
  without `skin` gets a URL without the parameter, and the viewer then uses the default skin (section 12.5).
- Example: `http://192.168.69.248:8092/dash/viewer.html?layout=kitchen/morning&skin=night&token=<read token>`.

### 3.7 `api/image`

- Query: `entity`, an `image.` entity that is allowed (section 7.2). No token. Not limited to monitored entities.
- Response: the picture bytes with their content type (`image/png`, `image/jpeg`, `image/webp` or `image/gif`).
- Headers: `ETag` (a hash of the bytes), `Cache-Control: no-cache`, `X-Content-Type-Options: nosniff`.
- With `If-None-Match` equal to the current `ETag`: `304` without a body.
- Errors: `403` for an entity that is not an allowed image; `502` when Home Assistant cannot be reached (section 8).
- Use it as `api/image?entity=image.qr` in `<img src>`. Add `v=<last_changed>` as described in section 4.3.

## 4. Screen server (port 8092)

Two kinds of access:

| Method | Path | Query | Auth | Purpose |
|---|---|---|---|---|
| GET | `/dash/<path>` | - | none | published pages, `viewer.html`, skins and images (section 2). No directory listing: `403` or `404` for a folder. |
| GET | `states` | `ids`, `token` | read token | states of **monitored** entities only (others are left out, not an error); `ETag` and `304` (4.3) |
| GET | `layout_load` | `path`, `token` | read token | the **published version** of a layout (`404` if not published) |
| POST | `service` | `entity_id`, `service`, `layout` (query string and JSON body) | read or screen token | run an action; the entity must be on the named published layout (7.1 section 1.2, 0h, 0i) |
| GET | `image` | `entity`, `token` | read token | picture of a monitored image entity as binary data, with `ETag` and `304` (4.3) |
| GET | `imagedata` | `entity`, `hash` (optional), `token` | read token | picture of a monitored image entity as base64 (7.1 section 2.3); not used for pictures on a screen in 8.7 |
| WS | `ws` | `token` | read token | push updates (section 4.1) |

The read token is given as `?token=<read token>` or as `Authorization: Bearer <read token>`.
Without a token or with a wrong one: `401`. No token configured in the HA App: `503`.
Editor endpoints (`api/...`) are not available on port 8092: `404`.

### 4.1 Push channel (`ws`)

- Connect to `ws://<host>:8092/ws?token=<read token>`. A wrong or missing token closes the connection with code `4401`.
- The server sends a ping every 30 seconds. The client may close and reconnect at any time.

**Client → server** (optional; may be sent again at any time, for example after the layout changed):

```json
{"type": "subscribe", "entities": ["light.kitchen", "sensor.temp"]}
```

Without `subscribe` the client receives all monitored entities. Entities that are not monitored are ignored.

**Server → client**, one JSON object per message:

1. Snapshot, right after connecting and after every `subscribe`:
   ```json
   {"type": "states", "states": {"light.kitchen": {"state": "on", "unit": "", "name": "Kitchen", "icon": "", "device_class": "", "last_changed": 1794521264123, "attributes": {"brightness": 204}}}}
   ```
   Each value has the same fields as `states` (7.1 section 2.1a).
2. A change of one entity, including a change of the forecast (section 12.2):
   ```json
   {"type": "state", "entity_id": "light.kitchen", "state": {"state": "off", "unit": "", "name": "Kitchen", "icon": "", "device_class": "", "last_changed": 1794521300000, "attributes": {}}}
   ```
   `state` is the **complete** new state, not a difference.
3. An entity that is no longer monitored, or no longer exists:
   ```json
   {"type": "removed", "entity_id": "light.kitchen"}
   ```
4. The published layout changed (publish or unpublish):
   ```json
   {"type": "layout", "path": "kitchen/morning", "saved": 1794521300123}
   ```
   The viewer then reloads the layout with `layout_load`. On unpublish, `saved` is `null`.

- `attributes` holds the keys of section 12.1 that apply to the entity. The viewer uses `brightness` for the light bar.
- The viewer uses `states` once at start, then the push channel. It polls `states` every 2 seconds only while
  the push channel is closed, and every 5 minutes as a safety check while it is open (section 4.3).

### 4.2 Same origin

The viewer is served on the same origin as the API (`http://<host>:8092`). The browser therefore needs no CORS
headers, and **8.2 sends none**. A web page on another origin, open in a browser on the network, cannot read the
responses. Scripts and tools that call the API directly still need the token (section 11).

**Rules for the editor (designer):**

- The editor requests data only from the editor API (`api/...`) on its own Ingress address. It never sends a request
  to port `8092`: not with `fetch`, `XMLHttpRequest`, a WebSocket, `EventSource` or an image or script URL.
  Use `api/imagedata`, `api/file` and `api/service` instead of the screen endpoints.
- The port is never written into the code. The editor takes `screen_port` from `api/status` (section 3.1). A fallback
  value such as `|| 8092` is not allowed.
- A **link** to a published page is allowed (section 3.2). The editor may show the screen URL as text, and may give a
  link (`<a href="http://<host>:<screen_port>/dash/...?token=..." target="_blank">`) that opens the page in a new tab.
  Opening a link is a navigation made by the user, not a request made by the editor, so it is not blocked by the
  browser and is not a violation of this rule. The `http://` text in such a link is allowed.
- If Home Assistant is opened over `https://`, the browser blocks any request from the editor to `http://<host>:8092`
  as mixed content. The rule above avoids this problem. A link that the user clicks is not blocked.
- The editor never embeds a page in an `<iframe>`. The viewer (section 6) is not part of the editor. The designer
  opens it in a new tab, either the Ingress viewer (section 6.2) or a screen URL (section 3.1).
- The editor never uses a read token for its own requests. The token appears only in the screen URL that the editor
  builds for a link.

### 4.3 Polling, ETag and pictures

**Required** for the designer (editor and Ingress viewer) and for the viewer on the screen server.

**ETag on state answers.** `states` (screen server) and `api/states` (Ingress) send an `ETag`. Send the last `ETag` back
as `If-None-Match`. When nothing has changed, the answer is `304` without a body. A browser does this by itself when
the request uses the default cache mode. Do **not** use `cache: "no-store"` for these requests, because that removes
the `ETag` check.

**Polling intervals.**

| Place | Push channel | Request | Interval |
|---|---|---|---|
| Screen server | open | `states` | every 5 minutes (safety check only; changes come from push) |
| Screen server | closed | `states` | every 2 seconds |
| Ingress | none (no push across origins, section 4.2) | `api/states` | every 2 seconds, with `If-None-Match` |

**Pictures are loaded once.** A picture is not polled. The `src` of an image tile carries the `last_changed` of its
entity as `v`:

- Screen server: `/image?entity=image.qr&token=<read token>&v=<last_changed>`
- Ingress: `api/image?entity=image.qr&v=<last_changed>`

- The picture loads when the tile is shown.
- It loads again **only when the `last_changed` of that entity changes**. The new value comes from the push channel
  (a `state` message) on the screen server, or from the next `api/states` answer when push is closed or on Ingress.
- Do not reload pictures on a timer. The 10-second picture poll of 8.6 is removed.
- The state of a Home Assistant image entity is the time of its last picture update, so `last_changed` changes when the
  picture changes.
- `imagedata` (base64, with `hash`) is not needed for tiles in 8.7. The editor may still use it for its own previews.

## 5. Monitored entities (automatic selection)

- **Monitored set** = all entities used by the **published version** of each layout that has a published page,
  minus the entities that the options do not allow (section 7.2).
- `publish_save` of a page stores a copy of the layout as it is at that moment. The screens show that copy.
- Saving a draft changes neither the set nor what screens show. Publishing again does both.
  A screen never shows a tile whose entity is not monitored.
- `layout_move` and `layout_delete` of a published layout: `409 layout is published`. Unpublish first.
- `publish_save` adds the entities of the new page. Unpublishing (`publish_delete` of a page) removes the entities that
  no other published layout uses.
- An entity that does not exist in Home Assistant stays in the set and is reported with `"missing": true` in `api/active`.
- `api/active` returns the set and where each entity comes from:

```json
{"active": [
  {"entity_id": "light.kitchen", "layouts": ["kitchen/morning"], "missing": false},
  {"entity_id": "sensor.temp", "layouts": ["kitchen/morning", "test"], "missing": false}
]}
```

- The HA App keeps the set and its reasons in `/data`, so it survives restarts.

## 6. Viewer

### 6.1 One file, two places

- The viewer is one file: `app/ui/viewer.html`, part of the HA App. It is not published by the editor and it is not
  part of `app/ui/index.html`.
- It is served in two places, and it picks its transport from the place it is loaded from:

| Place | URL | Transport | Token | Used for |
|---|---|---|---|---|
| Screen server | `http://<host>:8092/dash/viewer.html?layout=kitchen/morning&skin=night&token=<read token>` | push (`ws`), `layout_load`, `states`, `service`, `image` on port 8092 | read token in the URL | Fully Kiosk and wall tablets |
| Ingress | `<ingress URL>/viewer?layout=kitchen/morning&skin=night` | polling of the editor API (section 6.2) | none | the designer, in a separate tab |

- The screen server serves the file at `/dash/viewer.html`. Ingress serves it at `viewer`. Both are routes of the HA App.
- The viewer contains **no token**. On a screen the token is in the URL, so anyone who can read the URL can read the
  token. Keep `read_services` short (section 7).
- Tiles not on the layout cannot be switched (7.1 section 1.2).
- Image entities: loaded once per `last_changed` with `image` (screen server) or `api/image` (Ingress), not polled
  (section 4.3).

### 6.2 The Ingress viewer

- Loads the **published** copy: `api/published_layout`, not the draft (section 3.4).
- Loads the skin from `api/file?path=skins/<name>.json`, and images through `api/file` and `api/image`.
- Uses `api/states` for the states of the layout, polled every 2 seconds with `If-None-Match` (section 4.3). It does
  not use the push channel: a WebSocket to port 8092 from the Ingress origin is not allowed by section 4.2.
- Loads pictures with `api/image` and reloads them only when the `last_changed` of the entity changes (section 4.3).
- Switching a tile uses `api/service` with the same rules as the editor preview (7.1 section 1.2).
- Has no `api` parameter and no token. The base is the relative `api/` path of the page it is loaded from.

### 6.3 Both places

- The viewer loads the layout with `layout_load` (screen server) or `api/published_layout` (Ingress), the skin from
  `/dash/skins/` (screen server) or `api/file` (Ingress), then uses `states` and the push channel (screen server) or
  polling (Ingress).
- After a layout is published again, a screen gets a `layout` message on the push channel and reloads it. Without push
  it notices the new `saved` within 30 seconds. The Ingress viewer notices it on its next poll.
- Everything on the screen server is plain `http` on one host and port. Browsers do not block the connection as mixed
  content.

## 7. Configuration (HA App options)

```yaml
# no read_token: each screen has its own token (section 0i)
log_level: info
screen_address_mode: ip            # ip (screen_host from api/status) or url (the host the editor was opened with)
screen_ip: ""                      # empty: detected at start, or asked by the designer (3.5)
allow_domains: [...]               # empty: built-in list (section 7.2)
allow_entities: []
exclude_domains: [lock, alarm_control_panel]
exclude_entities: []
services: [...]                    # services the editor may call (7.1 section 2.4)
allow_services: []
exclude_services: [lock, unlock, open, alarm_*]   # see 7.2
read_services: [...]               # services the read token may call (7.1 section 2.4); default includes
                                   # set_temperature, set_hvac_mode and set_preset_mode (section 12.3)
allow_read_services: []
exclude_read_services: [lock, unlock, open, alarm_*]
```

The HA App uses the Supervisor token that Home Assistant provides. Nothing is entered for Home Assistant itself.

### 7.1 HA App `config.yaml` (relevant parts)

```yaml
ingress: true
ingress_port: 8099            # editor, only reachable through Ingress
ports:
  8092/tcp: 8092              # screen server, local network
homeassistant_api: true       # Supervisor token for states, services and forecasts
                              # hassio_api is no longer used from 8.8; the screen address comes from sensor.local_ip (0g)
```

- The HA App has no folder mapping. Everything it writes is in `/data`.
- Published files are in `/data/www/dash/` and served on port 8092 at `/dash/`. Home Assistant's `www` folder is not used.
- Port 8099 (the editor) is not exposed to the network. Only Ingress reaches it.

### 7.2 Allow and exclude rules

- An entity is allowed when its domain is in `allow_domains` or it is in `allow_entities`, and it is not excluded.
  Exclusion (`exclude_domains`, `exclude_entities`) always wins.
- A missing option uses its default. An empty exclude list excludes nothing.
- `publish_save` of an html page with a refused entity: `400 not allowed by the HA App options: <entity ids>`.
- A screen may call a service only if it is in `read_services` and not in `exclude_read_services`. The editor preview
  uses `services` and `exclude_services` in the same way.
- By default `lock` and `alarm_control_panel` are excluded, with their services (`lock`, `unlock`, `open` and the
  `alarm_*` services). A lock or alarm tile cannot be published, and no screen can unlock or disarm.
- Changes take effect after the HA App restarts.

## 8. Errors

Same as 7.1 section 5, with these changes:

| Code | Meaning in 8.5 |
|---|---|
| 400 | `invalid path`; `screen_ip must be an IPv4 address`; `not allowed by the HA App options: <entity ids>` (publishing) |
| 401 | screen server: missing or wrong read token. On the WebSocket, the connection is closed with code `4401`. |
| 403 | service or entity not allowed; for the screen server also: entity not on the named published layout |
| 404 | not found; `layout is not published` for `layout_load` and `service` on the screen server |
| 409 | `layout is published` (`layout_delete` or `layout_move` of a published layout); `already exists` |
| 503 | screen server: `read token not configured` |

## 9. Unchanged from 7.1

- Layout format and tile properties (3, 3a)
- Path and name rules (4.8, 14.1)
- Skins: format, default pointer, editor rules, background images (11)
- Default icons and offline icons (13)
- Images per layout and per skin: naming, duplicates, types, limits, deletion (14)
- Limits (8)

## 10. Required before the editor works with the HA App

| Item | Without it |
|---|---|
| `api/publish_save` with `type=json` (skins and the default pointer) | skins cannot be saved; the default skin cannot be set |
| `viewer.html` served by the HA App (6.1) | no viewer on the screen server, so no screen works |
| `api/published_layout` (3.4) | the Ingress viewer cannot show a layout |
| `api/image` (editor) and `image` (screen server) | image entity tiles stay empty |
| `api/file` (editor) | layout images do not show in the editor preview |
| Screen URLs built from `screen_host` (or the host name in mode `url`), `publish_url_prefix` and `screen_port` (3.1) | screen URLs point to the wrong place |
| the screen token of a screen (`api/screens`, 0i) | the owner copies the screen URL from the designer |
| `api/settings` (3.5) and `screen_host` in `api/status` (3.1) | the designer cannot find the screen address when the HA App does not know it |
| Image folder moves and deletes with layouts (7.1 sections 4.4, 4.5) | orphaned or broken images after a move or delete |
| `layout` push message (4.1) | republished layouts reach the screen only after up to 30 seconds |

## 11. Security

### 11.1 Why 8.2 changed the location of the pages

In 8.1 the published pages were stored in Home Assistant's `www` folder. Home Assistant serves that folder under
`/local/` **without a login**. Every published page, the viewer and every skin was therefore readable by anyone who
could reach the Home Assistant web server, including from the internet if the Home Assistant address is exposed
through a reverse proxy or a port forward. A page could also be used to show or operate a dashboard to anyone who found it.

In 8.2 the pages are served only by the HA App, on port 8092. That port is for the local network. Home Assistant's
login, its web server and any reverse proxy in front of it are no longer part of the path to the pages.

### 11.2 Who can reach what

| What | Where | Needs |
|---|---|---|
| Editor: drafts, layouts, publishing, screens (`api/screens`), `screen_host` in `api/status`, service preview | Home Assistant Ingress | a logged-in Home Assistant user |
| Published pages, viewer, skins, images under `/dash/` | port 8092 | nothing (local network only) |
| Data: states, `layout_load`, `service`, `image`, push updates | port 8092 | the read token |

The pages under `/dash/` contain no data and no token. Without the read token a visitor sees the empty layout only.

### 11.3 The read token

- Holds access to the monitored states of the published layouts, and to the services in `read_services` on the
  entities of those layouts. It cannot change layouts, publish, delete or read the editor.
- It is in the screen URL, so it is visible in the browser history and in the screen settings.
- To rotate it: use `api/screen_rotate` in the designer (section 0i), then update the URL of that screen.
- Use a long random value that is used nowhere else.

### 11.4 Other protections

- **No CORS headers** (4.2): a web page from another origin cannot read the API responses in the browser.
- **Published copy** (5): screens show the published version, so a draft that is not yet published never reaches a screen.
- **Paths**: every path is checked. `..`, absolute paths and folders outside the publish folder are refused, and
  directory listing is off.
- **Limits**: HTML 2 MB, skins 256 KB, images 700 KB. Images may be PNG, JPEG, WebP or GIF. SVG is refused, because
  an SVG file can contain scripts.
- **Service calls**: only domains in `allow_domains` and services in the options (7.2). Locks and alarm panels are
  excluded by default. Service data keys must consist of lowercase letters and underscores, and are checked
  against the list in section 12.3 and 7.1 section 2.4.
- **Editor**: only through Ingress, so only logged-in Home Assistant users reach it.

### 11.5 What is not protected

- Anyone on the local network who can reach port 8092 can open the published pages and the skins. These files contain
  no states and no token, but a title, a label or a skin name is visible to them. Do not put private information in those.
- The read token is in the URL. A proxy log, a browser history or a shared screen can reveal it.
- The HTML of a published page is not checked. It runs in the browser of anyone who opens it on the local network.
  Publish only content you trust.
- Traffic on port 8092 is plain `http`. Use it only on a network you trust. A visitor on that network who reads the
  URL can use the read token, including for the services in `read_services`.

### 11.6 Recommendations

- Do not forward port 8092 on the router. Do not publish `/dash/` or port 8092 through a reverse proxy.
- Keep the editor only in Home Assistant. Keep Home Assistant itself behind a login and up to date.
- Keep `read_services` short. Leave out `lock`, `unlock` and the alarm services if a screen is in a shared place.
- Change the read token if a screen is lost, sold or if its URL was seen by someone who should not have it.
- Keep the HA App updated.

## 12. Entity data, thermostat and weather (8.4, implemented in 8.5)

### 12.1. Attributes in `states`, `api/states` and push messages

Send these keys when the entity has them (leave a key out, or send `null`, when it does not apply):

| Domain | Attributes |
|---|---|
| `light` | `brightness` |
| `cover` | `current_position` |
| `climate` | `temperature`, `target_temp_low`, `target_temp_high`, `current_temperature`, `hvac_action`, `hvac_modes`, `min_temp`, `max_temp`, `target_temp_step`, `preset_mode`, `preset_modes`, `temperature_unit` |
| `weather` | `temperature`, `temperature_unit`, `humidity`, `wind_speed`, `wind_speed_unit`, `precipitation_unit`, `forecast_daily`, `forecast_hourly` (section 12.2) |
| `sensor` | none; `device_class` (already in 7.1 section 2.1a) tells the viewer how to show the state |

- `state` of a `climate` entity is the HVAC mode (`heat`, `cool`, `heat_cool`, `auto`, `dry`, `fan_only`, `off`).
- `state` of a `weather` entity is the condition (`sunny`, `partlycloudy`, `rainy`, …).
- `unit` of `climate` and `weather` entities: Home Assistant's temperature unit (`°C` or `°F`), taken from
  `temperature_unit` when the entity has no `unit_of_measurement`.
- `state` is always sent **as text, unchanged**. A sensor whose state is not a number (for example `Washing`,
  `2026-11-15T08:00:00+00:00` or `on`) is shown as text by the viewer. Do not convert or drop it.

### 12.2. Weather forecast

Home Assistant no longer puts the forecast in the weather attributes. The HA App fetches it:

- For every monitored `weather` entity, call `weather.get_forecasts` with `type: daily` and `type: hourly`
  (only the types the entity supports, from its `supported_features`) when the entity is added, every 30 minutes, and
  2 seconds after each state change of the entity.
- Put the result in the attributes as `forecast_daily` (max 7 entries) and `forecast_hourly` (max 24 entries).
- Each entry: `{"datetime": "2026-11-16T12:00:00+00:00", "condition": "rainy", "temperature": 9, "templow": 4, "precipitation_probability": 70}`.
  `templow` and `precipitation_probability` may be missing.
- A changed forecast is sent as a `state` push message, like any other change.
- A failed forecast call is logged and leaves the other forecast in place.

### 12.3. Services for the thermostat

Both the editor (`api/service`) and the screens (`service`) send these. The data-key check (section 11.4) must allow them:

| Service | Data keys |
|---|---|
| `set_temperature` | `temperature`, or `target_temp_low` + `target_temp_high` (for `heat_cool`) |
| `set_hvac_mode` | `hvac_mode` |
| `set_preset_mode` | `preset_mode` |

- `set_temperature`, `set_hvac_mode` and `set_preset_mode` are in the default `read_services` and the default `services`,
  so a thermostat works on a screen. An option `read_services` replaces that default.
- Numbers are sent as text in the query (`temperature=21.5`) and converted by the HA App (7.1 section 2.4).

### 12.4. Confirmed state after a service call

A tap does not change the state of a tile. The HA App's state is the only source of the tile's value:

- The viewer and the editor preview show a **pending** indicator after a tap: the tile is dimmed (opacity 0.5) and,
  for a thermostat, the new target temperature or mode is shown while dimmed. The pending indicator clears when the
  new state arrives, or after 8 seconds if it does not.
- The HA App sends the `state` push message as soon as Home Assistant reports the change, and `api/states` and
  `states` return the new state at once, from the live state table, without a cache. An unchanged answer comes back
  as `304` when the request sends the last `ETag` (section 4.3).
- A failed service call clears the pending indicator at once and shows the error (section 8).

### 12.5. Built-in files

- The editor has three built-in layouts: `dash`, `minimal` and `empty`. The layout `empty` has no tiles; it has the
  same canvas as `dash`.
- The editor has two built-in skins: `dash` (default) and `minimal`.
- When it connects and a built-in file is missing, the editor creates it: `layout_save` for each missing layout
  and `publish_save` with `type=json` for each missing skin. When no default skin is set, it sets `dash` as the default.
- The editor never changes, renames or deletes a built-in file afterwards. The HA App needs no special handling, and it
  does not refuse these names.
- The viewer falls back to skin `dash` when `skins/_default.json` is missing.

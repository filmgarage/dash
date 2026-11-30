# DASH changelog

## 2026.11.30.1

Changes since 0.12.5: the screen list, groups, publishing and the new editor (editor 37, viewer 41).

### New
- One list of screens for Fully Kiosk tablets, DASH frames and manual screens. Play is *Show now*; Start page is *Set*.
- Groups: a layout, skin and start page per group. A screen that joins a group gets the group's page at once.
- Clear only the start page (`api/screen_start_clear`). The screen keeps what it shows.
- Screens and groups keep a start layout, so the start page is known apart from what is shown now.
- A screen removed from its page while offline gets the placeholder as soon as it is online again.
- `api/dash_devices` lists DASH frames in Home Assistant.
- `api/status` lists the features of the App (`features`).

### Changed
- Screens are identified by `id` (the device id for Fully Kiosk and DASH). Renaming changes the name only.
- Publishing goes through `api/screen_show` only. Its results list each screen as `sent`, `ready`, `not_sent` or `error`.
- A screen without a skin uses the default skin.
- A screen that is in another group moves to the new group.
- `screens.json` has new fields; older records are read and converted. Groups are stored in `groups.json`.
- Editor 37 and viewer 41 carry their label on the first line (`DASH editor 37`, `DASH viewer 41`).
- Contract changes are described in `docs/CONTRACT.md`, sections 0n and 0o.

### Fixed
- None

### Breaking
- `api/fully_show`, `api/screen_rename` and `api/screens` are removed. Use the routes in `docs/CONTRACT.md`, section 0n.
- The editor of this release needs these routes. An older editor will not work with this App.

### Note
- The DASH frame services (`dash.load_page`, `dash.set_config`) are not yet tested on a real Home Assistant.

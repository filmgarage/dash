# DASH changelog

## 2026.12.11.1

### Fixed
- Editor port: only Home Assistant's Ingress proxy (172.30.32.2) is accepted. Before, any App on the internal network
  could reach the editor by sending the Ingress header itself.
- Screens and pages whose names give the same Home Assistant sensor (for example "Living Room" and "living-room", or
  `a/b_c` and `a_b/c`) are refused with a clear message, instead of overwriting each other's sensor.
- Renaming a screen marks its old sensor "removed". Before, the old sensor kept the URL with the screen token.
- A sensor URL longer than Home Assistant's limit of 255 characters is no longer lost: the state says so and the URL
  is in the `url` attribute.
- Allow and exclude lists saved in the App panel now apply at once to published pages: an excluded entity stops
  reaching screens without a restart or a new publish.
- The screens list reads the Home Assistant device registries once per request instead of twice.
- Push channels that have not sent their auth message yet are limited, like authenticated ones.
- A group with screen ids that are not text gives 400 instead of an internal error.
- Viewer: the image fit setting only accepts the valid CSS values.

### Changed
- Page sensors: the state is the page URL with the token of a screen that shows that layout after `#`. Intended: the
  token lets a display start on the page. Anyone who can read Home Assistant states can see the token.

### New
- Watchdog: the Supervisor restarts DASH when `/health` on port 8092 stops answering.
- Option names and descriptions on the Configuration tab (`translations/en.yaml`).
- The documentation is on the App's Documentation tab (`DOCS.md`).
- CI: the Home Assistant App linter, ruff and the tests run on every pull request.

### Breaking
- None

## 2026.11.30.4

Changes since 2026.11.30.3: the editor from the designer's handover (editor 38) is now in the App. Release 2026.11.30.3 shipped an older editor file.

### New
- Editor: tile setting "Shadow" (none, sm, md, lg) in the TILE section.

### Changed
- Editor: "DASH, found in Home Assistant" and "Fully Kiosk, found in Home Assistant" tooltips.
- Editor: link dialog title reads "Link for “name”"; text above the URL field.
- Editor: groups without screens can show a page and start page; empty page settings show "Not set".
- Editor: "New screen" and "New group" on the right of the toolbar; the publish text is centred and in upper case.

### Fixed
- Release 2026.11.30.3 contained an older editor file without the handover wording. The editor from the designer's handover (editor 38) is now in place.

### Breaking
- None

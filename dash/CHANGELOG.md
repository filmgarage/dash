# DASH changelog

## 2026.12.20.1 (alpha)

Editor 44, viewer 50.

### Changed
- Editor: the Round icon shadow is stored as `frame-shape: square` with `frame-corners: 100%`. The Round button
  stays in the interface; a square with 100% corners shows as Round. `round` in existing files is still read and
  drawn as a circle.
- Format 2 system skin: the icon shadow default is square with 100% corners (was round with 12px).
- Editor: the corners field of the icon shadow in the skin editor accepts 0 to 100%.
- Editor: inherited colours are shown in light grey; colours set on the level itself keep the normal text colour.
- Editor: fields without a value of their own show the value of the format 2 system skin. The icon shadow colour
  and size defaults are #0000001a and 120%, as in the system skin.
- Viewer 50 embeds the updated format 2 module.

### Fixed
- Editor: clicking Round on the icon shadow wrote nothing when Round was already the inherited value, so no shadow
  was drawn.
- Editor: in the Default column, colour fields showed the base colour while the preview showed a state colour (for
  example the yellow On icon). They now show the colour the preview uses.

### Breaking
- None.

## 2026.12.18.1 (alpha)

Editor 43, viewer 49.

### Changed
- Editor: a new layout is saved as format 2 straight away.

### Fixed
- Editor: opening a layout no longer carries settings over from the layout that was open before (layout style,
  name, columns, rows, grid size). Every layout starts from the editor defaults; only the editor's own Snap and
  grid overlay switches stay as they were.
- Editor: a layout that names no skin opens with the default skin instead of the skin of the previous layout.

### Breaking
- None.

## 2026.12.17.1 (alpha)

Editor 42, viewer 49.

### Changed
- Editor: the layout settings no longer show the sections Actions, Tile, Icon, Name and State; editing all
  tiles of a layout at once is switched off for now.
- Editor: new icons for some tiles in the element list and the properties header (Thermostat, Weather forecast).

## 2026.12.16.2 (alpha)

Editor 41, viewer 49. Editor 41 is the same editor as editor 40 in 2026.12.16.1; only its number changed.

## 2026.12.16.1 (alpha)

DASH file format 2. The spec is `docs/FILE-FORMAT.md` (decisions up to 146). Editor 40, viewer 49.

### New
- Editor 40 works in format 2 only: it saves layouts and skins as format 2 (`general` and `tile-skins`), with
  the editor settings in a block `editor`, the icon name in `icon-name` and icons per state in `state-icons`. Special
  tile fields are written in kebab-case in `special`.
- Editor: a Light/Dark button above the properties column chooses the mode that is edited; the preview starts in
  the mode that the design gives at that moment.
- Viewer 49 reads format 2 and shows what the skin and the layout set; its system defaults apply only where no skin or layout level sets a value: zones with `order` and `assigned` lists, show flags, the slider under `controls`
  (`place` off, tile or zone, and `drag`), actions (`activate`, `popup`, `enable`, feedback), dark mode from the skin or
  the layout, corner radius in px or %, icons per state, and the special tiles climate, media, camera, weather, image,
  gauge, history, clock, text and picture.
- Format 2 module (`app/ui/dash-format-2.js`): skin and layout loading with reports, the system skin, the cascade,
  value checks, YAML with line numbers and the skin helpers. The editor and the viewer use the same module.
- Tile background picture (`tile.background-image`, `tile.background-fit`); editor settings in a block `editor`
  (lock, hidden, group, grid).
- `tools/embed_viewer.py` copies the format 2 modules into the viewer, which stays one file. A test checks the copies.

### Changed
- App configuration follows the current App linter: options with default values are removed, and the
  obsolete `watchdog` is replaced by a Docker health check on `/health`.
- Editor: built-in skins converted to format 2; the variants `classic_large` and `circles` are removed.
- Editor: the Size section holds width, height, x, y, lock position and Show tile; the Visibility section is gone.
- The system skin has a tile skin per special type, so `skin: clock` or `skin: climate` works with every skin.
- The store reads the entities of a format 2 layout from its tile blocks, so a screen may use them.
- A format 2 layout is checked on save with the format 2 rules: tile blocks, entity ids, whole px values.
- Tile sizes: in a layout up to the canvas, in a skin up to 1920 × 1080 px.

### Fixed
- The format 2 module read skins in a shape that the spec does not have; it now reads `general` and `tile-skins`.
- The format 2 module dropped the section values, states, dark values and background of a skin after checking them.

### Breaking
- The App is no longer built for armv7; Home Assistant ended support for it in 2025.12.
- Format 1 is legacy. The viewer does not show a layout or skin that is not format 2, and does not convert it.
  Save each layout again in the editor in format 2.
- The editor no longer imports or opens files that are not format 2. Capitals and text alignment are removed
  from the editor.
- Removed keys: zone `hidden`, `order` and `zone` per element, the `sliders` section, `show.controls`, `tap-action`,
  camera `view-mode`, haimage `bg` and the tile types `sensor` and `binary`.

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

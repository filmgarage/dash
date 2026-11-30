# DASH changelog

## 2026.11.30.3

Changes since 2026.11.30.2: camera and history tiles on screens, editor and viewer changes.

### New
- Editor: tile setting "Shadow" (none, sm, md, lg) in the TILE section.

### Changed
- Editor: groups without screens can show a page and start page; empty page settings show "Not set".
- Editor: "New screen" is on the right of the toolbar; the publish text is centred and in upper case.
- Viewer: the brightness bar on a light tile and in its popup only shows when the light is dimmable (`supported_color_modes` has a mode other than `onoff`).
- Viewer: `box-shadow` is a valid tile property in the shared format (none, sm, md, lg).

### Fixed
- The camera and history tiles on a screen showed "needs App 0.10.0". The viewer never got the App version from the screen server, because it asked for `/status` there. The screen server now answers `/version` without a token.

### Breaking
- None

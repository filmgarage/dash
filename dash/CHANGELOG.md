# DASH changelog

## 2026.11.30.2

Changes since 2026.11.30.1: one fix.

### New
- None

### Changed
- None

### Fixed
- The start page of a DASH frame failed with `status: error`: `dash.set_config` received text where it expects an object. It now sends `{"url": ...}`. The same goes for the placeholder of a DASH frame.

### Breaking
- None

### Note
- The DASH frame services are still not tested on a real Home Assistant.

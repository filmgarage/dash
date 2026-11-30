# DASH roadmap

Planned work, in no fixed order. Items move to the changelog when they are released.

## Home Assistant integration (planned, not started)

A custom integration next to the App. The App stays the source of truth for layouts, pages and screens.

- Entities for published pages and screens, owned by the integration. Deleting a page or screen removes its entities
  from the entity registry. When the App is offline or fails to start, the entities become `unavailable`.
- The screen token is kept in the config entry, not in the state of a sensor, so it is not written to the recorder.
- Resource sensors: CPU and memory of the App (from the Supervisor statistics), storage used in the App data folder,
  number of published pages, number of connected screens, number of entities the App monitors.
- Services: publish a layout to a screen (with an optional start URL), unpublish a page, set the layout of a screen,
  and rotate a screen token (with confirmation).
- Events on screen connect and disconnect, for automations.
- Diagnostics download without tokens.
- Repair issue when the App cannot write its entities, or when the App and integration versions do not match.
- Open questions: distribution (HACS or repository only) and the App API the integration reads.

## Platforms other than Home Assistant (planned, not started)

- Run DASH with platforms other than Home Assistant. The App's Home Assistant client becomes one backend behind a
  common interface (states, single state, history, pictures, actions, state changes). Home Assistant stays the default.
- A standalone runtime without Ingress, with its own sign-in for the editor and configuration through environment
  variables.
- The Home Assistant sensors and services are optional per platform.

## Live camera streams (planned, not started)

- Live video for camera tiles on screens, next to the snapshot that refreshes every 10 seconds today.
- Options: HLS, with the App fetching the stream URL from Home Assistant and the viewer playing it; or WebRTC through
  the Home Assistant websocket. HLS is the simpler start.
- Needs a camera with a stream source and a Home Assistant version with go2rtc. The viewer change also needs the designer.
- Open questions: which option, and the load on the tablet.

## Other items

- Screen status sensor per screen.
- Custom tiles.
- Dropdowns in the designer for the common settings.
- Settings saved in the App panel are not overwritten by App updates.
- Offline screens: layouts stored on the screen, so a screen keeps showing when the App is not reachable. Not in the next release; the App publishes online only.
- Offline pages and button actions from screens. Not in the next release.

# DASH format 2: handover for the designer

Status: 14 December. This is the state after decisions 97 to 125. Where this file and
`docs/FILE-FORMAT.md` differ, the spec wins. The spec is the source of truth.

Related: the designer's change list (Claude Doc, in Dutch) at
https://claude.ai/artifact/LaRA7YT8zuKxA6LFXjdvps

## 1. Cascade

From the lowest layer to the highest. The highest layer that sets a value wins.

1. System skin: built in, cannot be deleted, holds every setting (82, 105).
2. General skin of the chosen skin, for all tiles (73).
3. Tile skin, one per tile, also for special tiles (80).
4. Layout layer (`layout` block), for all tiles of one layout, no per-tile overrides (106).
5. Instance: the tile as placed, with x, y and its own overrides (74, 112).

Inside each layer: base value, then states, then dark. Dark has the same four states as
light: `on`, `off`, `unavailable`, `pressed_down` (109). Inside one layer the order is:
dark state, dark base, light state, light base.

Rule: a higher layer overrides what a lower layer sets. This holds for icons and for
backgrounds too.

## 2. Skin file

- `format: 2`
- `general`: sections, `states`, `dark`, `background`, `icons`, `actions`, and the
  screen trigger `dark-mode` (110).
- `tile-skins`: one block per tile skin (`std_btn`, `std_ld`, `std_pt` and custom ones).
  Zones are stored per tile skin (75). The `type` and the fields of a special tile are
  stored in its tile skin (100, 113).

## 3. Layout file

- `format: 2`, `skin`, `canvas`.
- `layout`: the layout layer. It holds sections, `states`, `dark`, `background`,
  `icons`, `actions`, and `dark-mode` at the same level as `tile` (106, 110, 111, 114).
- `tiles`: a list of nested instances, `- tile: {skin, x, y, width, height, name, entity, ...}` (108).
- Overrides on an instance are direct keys, as in the layout layer (112).
- Field values of a special tile sit in the block `special` on the instance or the tile skin (113).
- Icon names sit in the key `icon-name` on the tile (134). The SVG paths sit in `icons` of the skin or
  the layout layer (96, 111). Fallback: the entity icon, then `mdi:lightbulb`.

## 4. What the editor must write

- Tiles in the nested form with the wrapper `tile:`. No flat `tile-skin` form (108).
- `x` and `y`. No `position` (74).
- No `style` in a layout. `dark-mode` and `background` only inside the `layout` block (106).
- No icon data in the layout save. Icon paths belong in the skin or the layout layer (96, 111).
- Special tile fields inside `special`, not as flat keys. No `content` block on special tiles (113).
- Tap behaviour as `actions`, with the lists `activate` and `popup` and `feedback` (114, 123). Not `tap-action`.
- Zones are `primary` and `secondary` only (115). Each zone has two lists (120, 121):
  - `order`: all four elements, `icon`, `text`, `state` and `slider`, in their order in that
    zone. Always complete.
  - `assigned`: the elements last assigned to that zone, shown or not. Together the two
    `assigned` lists hold every element exactly once.
- Whether an element is shown is decided by its show flag (`show.icon`, `show.text`,
  `show.state`, ...), not by its zone (115). The slider has no show flag: its place is
  `controls.slider.place`, one of `off`, `tile` or `zone` (122). An element with its flag
  off stays in its list and keeps its place, but is not built.
- An element in neither `assigned` list is placed in `primary` (121).
- Do not write `zone` or `order` on an element. The lists in the zone are the only place (117).

## 5. Behaviour

- An element (`icon`, `name`, `state`) in neither `activate` nor `popup` does what `tile` does on a tap (126).

### Actions (decisions 69, 114, 123)

The section `actions` holds what a tap does and what feedback the system gives.

```yaml
actions:
  enable: true          # false: the tile does nothing on a tap, and gives no feedback (124)
  activate: [icon]      # tile, icon, name or state: activates the entity in Home Assistant
  popup: [name]         # tile, icon, name or state: opens the popup
  feedback:
    haptic: true        # true: on, false: off and overrides the layer above
    audio: true
    visual:
      enable: true
      pressed: "#RRGGBBAA"   # highlight colour with alpha; only in the general skin or the layout layer (125)
```

- `enable` is the main switch. `false` turns off the tap, the popup and the feedback (124).
- Elements are `tile`, `icon`, `name` and `state`. Each element is in one list only.
- A list may be empty. An element in neither list follows the tile; an element in a list wins for its own area (126).
- Defaults: `activate: [icon]` and `popup: [name]`. In the system skin all feedback is `true`.
- The section sits in the same layers as the other sections: general skin, tile skin, layout
  layer and instance. A lower layer is overridden by a higher one.
- Withdrawn: the keys `icon` and `name` with the values `toggle`, `popup` and `none`.

- A basic tile takes its popup from the domain of its entity. A light with `brightness`
  gets the dimmer popup, otherwise the on/off popup (103).
- The slider is operated by tap and by drag (104). The bar under `controls` is display only (102).
- `show.tile: false` hides the whole tile. It is not built and takes no space (98).
- Defaults: zones and order from decisions 16 to 18 and 95, read with decision 120. Button: icon only in `primary`.
  Landscape: `secondary` holds name 1, state 2, slider 3. Portrait: `secondary` holds name 1, state 2.
  The `order` of each zone always holds all four elements. A missing element is added in the order icon, text, state, slider.

## 6. Decisions 126 to 133 (15 December)

- An element (`icon`, `name`, `state`) in neither `activate` nor `popup` follows the tile (126).
- `tile.border-radius` in px or %. 100% rounds to the middle of the shortest side (127).
- `controls.slider.drag` true/false: drag on the bar, the fill or the whole tile sets brightness
  or position (128). This changes decision 102.
- Special tiles: `special.text-styles.<part>` and `special.icons.<condition>` (129); kebab-case
  field names, climate `focus` is `current` or `target` (130); history `chart` and `time-axis`,
  gauge `warning-from` and `critical-from`, clock `format`, `date`, `seconds` (131); camera
  `view-mode`, history refresh, the text template and haimage `bg` are removed (132).
- A file that is not format 2 is legacy. The editor and the viewer do not open or convert it (133).
- The icon name is stored in `icon-name`. `icon` is always the icon section (134).
- Text tile: `special.content` and `special.align`. Image tile: `special.image`, `fit`, `grayscale`, `alt` (135).
- Dark mode: a skin that sets light colours must also set dark colours. The cascade does not mix them.

## 6b. Decisions 136 to 139 (16 December)

- The `state` section has no system values. Unset state values follow the name: same font, line
  height, letter spacing and colour, 0.9 times the name size, weight 400 (136).
- `controls.color` also colours the filled part with `kind: fill` (137).
- No sensor tile: types `sensor` and `binary` are reported. A sensor goes in a basic tile, a gauge or a
  history tile. A sensor without a value shows "—" (138).
- `dark.background` is allowed wherever `dark` is (139).
- Cascade order is unchanged: a tile skin value wins over a skin value in every state (76). A skin
  without `assigned` lists uses the standard zone assignment.
- Stored layouts: `layout_save` stores the body as sent and checks a format 2 body with the format 2
  rules. The editor can save format 2 directly; `skinData` is not needed, because the viewer loads the
  skin by name.

## 7. Format 2 functions for the editor

`dash/app/ui/dash-format-2.js` (window.DashFormat2) now has what the editor took from format 1:

| Need | Function |
|---|---|
| Sections and keys with types | `SECTIONS`, `SEC_KEYS`, `STATES`, `SHOW_KEYS`, `ELEMENTS` |
| Check and convert a value | `valueOk(section, key, value)`, `coerce(section, key, value)` |
| Cascade with the level of each value | `cascade({skin, layout, instance, tileSkin, state, dark})` |
| Resolved tile (sections, zones, show, slider, actions, icons, special) | `resolve(...)`, `zoneElements(r)`, `tapOf(r, element)`, `iconName(r, entityIcon)` |
| Dark mode | `trigger(general, layoutLayer)`, `darkActive(block, states, now)`, `hiddenStates(lower, higher)` |
| Shape from width and height | `shapeOf(w, h)`: `button`, `landscape` or `portrait` |
| YAML with line numbers | `parse`, `stringify`, `lineOf`, `loadText(text, file, options)` |
| Skin files | `loadSkin(doc)` (general and tile-skins), `skinFile`, `skinBody`, `copyName`, `equal` |
| System skin | `SYSTEM` (general and the standard tile skins) |

The editor loads `dash-special-2.js` before `dash-format-2.js`. The values in `SYSTEM` that the spec
does not set are placeholders until the owner's skin replaces them (decision 105).

## 8. Viewer

Viewer 49 on alpha reads format 2 only. It adds no styling of its own: every value comes from the layout, the skin or, where they set nothing, the system skin. It embeds `dash-special-2.js` and `dash-format-2.js`
(`python3 dash/tools/embed_viewer.py` after a change; a test checks the copies). The store reads the
entities of a format 2 layout from the tile blocks, so a screen may use them.

## 9. Open

- O13: a fallback icon per Home Assistant domain, before `mdi:lightbulb`.
- Visibility per state: not defined. The viewer builds nothing for it (98).
- Climate HVAC modes and media show-controls: meaning to confirm.
- The store still accepts the App's older layout shape next to format 2, until the editor saves format 2 only.

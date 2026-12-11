# DASH file format (format 2)

Status: proposal for the developer. Not yet merged into the code. This document replaces the partial format proposals
and covers the whole format: skins, layouts, tiles, zones, standard tiles and validation. Section 0p of
`docs/CONTRACT.md` points here.

## 0. How to read this document

Each section gives the rule first, then a short explanation (toelichting) of why it exists. Where a question is still open, it is marked **Open**.

Decisions that shape this format:
- Existing layouts and skins do not need to be preserved. Old values may become invalid.
- Invalid values must not stop the viewer from loading. The viewer reports them.
- Tile kinds are fixed per element. Shape may change freely; zones do not.
- Zone settings (split, alignment and background) are set in the tile, not in the skin. The user adjusts the split per tile.
- Standard tiles replace the old per-domain tile types.
- Popups stay. Each popup is linked to the domain of the tile's entity.

## 1. Documents

Three kinds of document exist. All use the same property syntax.

| Document | Purpose | Lives in |
|---|---|---|
| Skin | Visual style for all tiles: colours, borders, text, icon, zones, dark mode | `skins/<name>/` |
| Layout | Which tiles are on which screen, where, and which entity each one shows | `layouts/<name>/` |
| Tile | One element in a layout, with its own kind, entity and overrides | Inside a layout |

**Explanation.** A skin says how things look. A layout says what is shown and where. A tile is the unit the user places. Keeping style out of the layout means one layout can be shown with many skins.

Every document carries a format marker:

```
format: 2
```

Documents without the marker are legacy. The viewer reports them as "legacy format, re-save in the editor" and does not try to render them with the new rules.

**Explanation.** The marker lets the viewer tell old from new files without guessing, and gives the developer a clear point for a future change.

## 2. Cascade (where a value comes from)

Values resolve from the lowest level to the highest. A higher level wins.

| Level | Source |
|---|---|
| 1 | System defaults (built into the viewer) |
| 2 | Size preset (`small`, `medium`, `large`) |
| 3 | Layout |
| 4 | Skin default (and the shape-specific skin block) |
| 5 | Skin, per state (`on`, `off`, `unavailable`, `pressed_down`) |
| 6 | Tile default |
| 7 | Tile, per state |

Dark mode is applied on top of levels 4 and 5 when the active mode is dark.

**Explanation.** The cascade lets the skin set the look for every tile, a layout set the exceptions for one screen, and a single tile override one property. The order is the same as before; only the set of properties changes.

## 3. Tile kinds and shape

Every tile element has a `kind`:

| `kind` | Dimensions | Zones |
|---|---|---|
| `button` | width and height equal (ratio 1:1) | one zone: primary |
| `landscape` | width at least 1.5 times height | two zones: primary (left), secondary (right) |
| `portrait` | height at least 1.5 times width | two zones: primary (top), secondary (bottom) |

Rules:
- `kind` is set when the element is created and stored in the file.
- Resizing may change the shape. It does not change the `kind`, and it does not change the zones.
- Zones follow `kind`. The default split is 50/50. The tile sets a different split.
- The user can change the split per tile in this version.

**Name.** The name `button` describes the aspect ratio only. A button tile may have rounded corners through the corner radius.

**Explanation.** Storing the kind keeps the layout stable. A user who resizes a tile will not see its zones jump. Shape is still computed from dimensions for the purpose of selecting the skin block (`button`, `landscape`, `portrait`).

## 4. Standard tiles

The palette has two kinds of tile. **Basic tiles** (`button`, `landscape`, `portrait`) are the standard tiles. **Special tiles** (`climate`, `media`, `camera`, `weather`, `haimage`, `text`, `image`, `clock`) keep their own look and are bound to a domain (section 4.2).

| Standard tile | `kind` | Default entity | Default size |
|---|---|---|---|
| `std_btn` (Button) | `button` | `light.living_room_placeholder` | 160 × 160 |
| `std_ld` (Landscape) | `landscape` | `switch.coffee_machine_placeholder` | 420 × 160 |
| `std_pt` (Portrait) | `portrait` | `sensor.outdoor_temperature_placeholder` | 160 × 320 |

The user always places a basic tile first, then chooses an entity. A basic tile is not tied to a domain. Every entity of every domain can be placed in a basic tile. The tile shows the state, name and icon of the entity.

The viewer chooses the visual for a standard tile from the entity's domain:

| Domain | Visual (old type name) | Popup available |
|---|---|---|
| `light` | light | yes |
| `switch`, `input_boolean` | switch | yes |
| `button` | button | yes |
| `fan` | fan | yes |
| `scene` | scene | yes |
| `script` | script | yes |
| `input_number` | slider | yes |
| `sensor` | sensor | yes |
| `gauge` (type) | gauge | yes |
| `history` (type) | history | yes |
| `binary_sensor` | binary | yes |
| `climate` | climate | yes |
| `cover` | cover | yes |
| `lock` | lock | yes |
| `alarm_control_panel` | alarm | yes |
| `media_player` | media | yes |
| `camera` | camera | yes |
| `weather` | weather | yes |
| `image` | haimage | yes |

**Explanation.** The palette no longer has one tile per domain. One standard tile can show any entity; the domain only decides which visual and which popup it uses. Gauge and history are separate tile types that take a sensor entity (decision 56).

**Decision.** An entity whose domain is not in the table uses the generic visual `domain`.

**Decision.** Gauge and history tiles have a popup, like the other domain tiles. The popup is the tile itself, enlarged (decision 31).

**Open.** The mapping above uses the old type names internally during the transition. The developer decides whether the viewer keeps those names internally or switches to domain-only names. The file format stores only the domain, never the old type name.

### 4.1 Popups

Each standard tile may open a popup. The popup list is chosen from the domain of the tile's entity. The tile stores only the chosen popup name, not its content.

**Explanation.** Popups depend on the entity type (for example, a light has brightness and colour; a lock has a code). Linking them to the domain keeps the choice valid for the entity the user placed.

### 4.2 Removed tile types

The following types are removed from the palette and from the skin's per-type list. Their code is removed in a later step, after standard tiles render without them.

Removed: `light`, `switch`, `button`, `fan`, `scene`, `script`, `slider`, `sensor`, `binary`, `cover`, `lock`, `alarm`, `shape`.

Kept (as static or domain tiles that still have their own look): `climate`, `media`, `camera`, `weather`, `haimage`, `text`, `image`, `clock`.

**Decision.** Special tiles are chosen by the user as a type, after the basic tile. Each special tile is bound to a domain: the user picks a `climate` tile and then a `climate.*` entity. `text`, `image` and `clock` have no entity domain.

**Decision.** The special tiles and their domains: `climate` is `climate.*`, `media` is `media_player.*`, `camera` is `camera.*`, `weather` is `weather.*` and `haimage` is `image.*`. `text`, `image` and `clock` are static tiles that do not come from Home Assistant. They have no domain. A static text tile has no popup. A static text tile and a clock tile have no background.

## 5. Sections of a tile

Each element has these property sections:

| Section | Purpose |
|---|---|
| `tile` | Box: background, border, corner radius, shadow, opacity, padding (spacing inside) |
| `text` | Name: font, size, weight, colour, line spacing, letter spacing |
| `state` | State text: font, size, weight, colour, line spacing, letter spacing |
| `icon` | Icon: size, colour, background, shadow (frame-shape) |
| `content` | Extras: show switch, percentage bars, cover buttons |
| `controls` | Controls: switch, bar, buttons |

### 5.1 Tile section

| Property | Type | Values | Note |
|---|---|---|---|
| `background-color` | colour | including alpha | |
| `border-width` | length | px | |
| `border-color` | colour | including alpha | |
| `border-radius` | length | px | corner radius |
| `padding` | length (one to four values, separated by spaces) | px, whole numbers 0 to 100 | **spacing inside**: the only spacing that keeps elements away from the tile edge. Example: `8px 12px`. |
| `opacity` | number 0 to 1 | | for the tile as a whole |
| `overflow` | enum | `visible`, `hidden` | |
| `box-shadow` | enum | `none`, `sm`, `md`, `lg` | |

**Explanation.** `padding` is the single source of spacing inside a tile. No other property adds margin or padding, so spacing is always predictable.

### 5.2 Icon section

| Property | Type | Values | Note |
|---|---|---|---|
| `size` | length | `<number>px` only | Percentage, em, rem and auto are invalid. |
| `color` | colour | | |
| `background-color` | colour | | |
| `frame-show` | boolean | | shows the shadow or frame |
| `frame-shape` | enum | `none`, `square`, `round`, `icon` | `icon` is a soft shadow in the shape of the glyph |
| `frame-corners` | length | px or % | used for `square` and `round` only |
| `zone` | enum | `primary`, `secondary`, `disabled` | |
| `order` | integer | | order within the zone |

**Explanation.** The icon size is fixed in pixels so the same tile looks the same on every screen size. The shadow frame is 120% of the icon size by default. The key `icon.frame-size` changes it, and `icon.frame-color` sets its colour (decision 57).

Removed from the icon section: `padding`, `align-x`, `align-y`, `margin`. Alignment is taken from the zone (section 6).

### 5.3 Name and state sections

| Property | Type | Values | Note |
|---|---|---|---|
| `font-family` | font | | |
| `font-size` | length | px | |
| `font-weight` | enum | | |
| `color` | colour | | |
| `line-height` | number | | |
| `letter-spacing` | length | | |
| `zone` | enum | `primary`, `secondary`, `disabled` | |
| `order` | integer | | |

Removed from name and state: `text-align` (Alignment), `text-transform` (Capitals), `align-x`, `align-y`. Alignment is taken from the zone.

### 5.4 Content and controls

Content and controls use the same zone and order keys as the icon, name and state. `content` no longer contains the show switch and percentage bars as separate options; those now live in the zone the element is placed in.

**Decision.** For a sensor, the controls element has no meaning. A `controls` entry is ignored for tiles without controls: it is not shown, not reported, and kept in the file (decision 39).

## 6. Zones

A `zones` block on each basic tile (`button`, `landscape`, `portrait`), with exactly two keys:

```
zones:
  primary:
    background-color: rgba(...)
    align-x: left | center | right
    align-y: top | center | bottom
  secondary:
    background-color: rgba(...)
    align-x: left | center | right
    align-y: top | center | bottom
```

`split` is a key of the primary zone only: a percentage (decision 58, limits in decision 64). Special, static and sensor tiles have no `zones` block (decision 30).

Rules:
- A zone's `background-color` carries its opacity in the alpha channel. There is no separate opacity key for a zone.
- Every element in a zone (icon, name, state, controls) is aligned by that zone's `align-x` and `align-y`.
- The zone's alpha does not change the opacity of the elements inside it.
- `disabled` is not a zone with settings. An element placed in `disabled` is not shown.
- All zone settings are set in the tile. A skin does not set zones. The content of a zone (icon, name, state and controls) may be set in both the skin and the tile. A tile may also set its element `zone` and `order`.

**Explanation.** Alignment per zone replaces per-element alignment. It means all elements in the same zone line up, and the user changes one setting instead of several. Transparency is part of the colour, so the file needs one value per zone, not a second opacity property.

**Decision.** The zone settings are in the tile, so a skin never changes where the elements of a portrait tile are placed (decision 41).

## 7. Colour

Colours accept:
- Named colours (existing list)
- Hex: `#rgb`, `#rrggbb`, and 8-digit `#rrggbbaa`
- `rgb()` and `rgba()`

**Explanation.** Alpha is a property of the colour itself, so a zone colour, a tile colour and a border colour all use the same rule.

## 8. Dark mode and states

### 8.1 Skin document

A skin holds the style of all tiles at the top level, using the sections of section 5, and optional blocks for states,
dark mode and background:

```
format: 2
tile:  { background-color: "#ffffff", border-radius: 12px, padding: 8px 12px }
text:  { font-size: 16px, color: "#212121" }
icon:  { size: 48px, color: "#ff9800" }
states:
  on:          { icon: { color: "#ffc107" } }
  off:         { tile: { background-color: "#fafafa" } }
  unavailable: { text: { color: "#9e9e9e" } }
  pressed_down: { tile: { opacity: 0.8 } }
dark:          { tile: { background-color: "#1c1c1e" } }
background:    { color: "#fafafa", fit: cover, opacity: 1 }
```

Rules:
- Only the section names of section 5 are allowed at the top level, in `states` and in `dark`. Any other name is reported.
- `states` keys are `on`, `off`, `unavailable` and `pressed_down`. Any other key is reported.
- `background` has `color` (a colour), `image` (a file name), `fit` (`cover`, `contain`, `fill`) and `opacity` (a number from 0 to 1). Any other key is reported; `opacity` outside 0 to 1 is reported.
- The property rules of section 5 apply everywhere: `icon.size` in px only, `padding` as in section 5.1, colours as in section 7, `zone` as in section 5.3.

**Explanation.** One skin document covers the whole look; states and dark mode only override what changes, so the same
rules check every level.

- States: `on`, `off`, `unavailable`, `pressed_down`.
- Dark mode: a skin may set `dark` values. They replace the light values at level 4 and 5 when dark mode is active.
- Dark mode trigger: a `dark-mode` block, allowed in a skin and in a layout, with this shape:
  - `mode`: `auto`, `dark` or `light`.
  - With `mode: auto`: `source` is `sun`, `time` or `entity`.
    - `sun`: `offset` in minutes after (+) or before (−) sunset and sunrise.
    - `time`: `from` (dark from, HH:MM) and `until` (light from, HH:MM).
    - `entity`: `entity`, an entity id that is dark while its state is on.
- Precedence: a layout's `dark-mode` wins over the skin's. The skin sets the default. A layout that has no `dark-mode` block uses the skin's.

**Explanation.** These parts are unchanged except that the new colour rule applies to them as well.

## 9. Show flags

`show` is a map of `icon`, `text`, `state`, `switch`, `extras`, `frame`. Flags decide whether an element is part of the tile at all, before zones apply.

**Explanation.** A flag turns an element off for the whole tile. A zone set to `disabled` does the same for one element. Keeping both avoids a second meaning for `disabled`.

## 10. Validation and reporting

- The viewer never stops loading a document because of an invalid value.
- Each invalid value is ignored, and the property falls back to its default in the cascade.
- Each invalid value is reported once, with:
  - file name
  - section
  - property
  - value
  - a short fix, for example: `icon.size: "1.5em" is not valid. Use px.`
- Reports appear in the same place the viewer already shows other errors.
- A document without `format: 2` is reported as legacy and is not rendered with the new rules.

**Explanation.** A broken value should not blank a whole screen. A report tells the user what to change, and the fallback keeps the screen usable until they do.

## 11. Removed keys (summary)

| Key | Where | Replaced by |
|---|---|---|
| `icon.padding` | icon | `tile.padding` |
| `icon.align-x`, `icon.align-y` | icon | zone `align-x`, `align-y` |
| `text.align-x`, `text.align-y` | name | zone `align-x`, `align-y` |
| `state.align-x`, `state.align-y` | state | zone `align-x`, `align-y` |
| `text-align` | name, state | zone `align-x` |
| `text-transform` | name, state | removed (Capitals) |
| `content.show-switch` | content | element zone placement |
| `content.percentage-bars`, `content.cover-buttons` | content | element zone placement |
| `icon.margin` | icon | removed |

Removed tile types: see section 4.2.

## 12. Open items

1. The domain mapping for `climate`, `media`, `camera`, `weather` and `haimage` (section 4.2).
2. Whether the viewer keeps old type names internally during the transition (section 4).
3. Behaviour of `controls` for tiles that have no controls (section 5.4).
6. Migration: not required. Old files become legacy (section 1).

## 13. Files to change

- `dash-format.js`: the section tables, the `zones` block, colour validation, the `format` marker check, and the reporting.
- Viewer: standard tile rendering from the domain table, zone alignment and zone colour, icon size, the 120% shadow, invalid value reporting.
- Editor: the matching UI changes. Tracked separately.

## 14. Decisions and open points (layers, 11 December)

This section supersedes earlier sections where they differ. Sections 2, 4, 5 and 6 are updated when the open points
below are decided.

### 14.1 Decided

1. **Three documents.** The basic skin is the default skin. It is present in the app and has a value for every setting. Decision 79 changes its status: it can be edited and deleted.
   The skin is one file, with its base values, its states, its `dark` values and one block per standard tile under
   `types` (`std_btn`, `std_ld`, `std_pt`). The layout is a file of tile instances: where each tile is, its kind, its
   entity, its popup and its differences from the skin. The layout refers to the skin by name. It does not hold a copy.
2. **Standard tiles are the only types.** `types` has the keys `std_btn`, `std_ld` and `std_pt`. The old type names are not
   keys of the format.
3. **Values come in three kinds:** base values, state values (`on`, `off`, `unavailable`, `pressed_down`) and dark values.
   Per setting, a state value wins over a base value, at any layer. A base value is resolved from the highest layer that
   sets it. The Home Assistant standard colour for a domain and state is a state value of the default skin.
4. **Layers, lowest to highest:** system defaults, default skin (including default sizes), general skin, tile skin (decision 73), instance (decision 74). Decision 76 gives the layer order in full.
   Dark values are set per layer, following the same layers.
5. **Alignment is per zone** (`zones.<zone>.align-x` and `align-y`). Per-element alignment is removed.
6. **Zones** use nested keys, `zones.primary.background-color` and `zones.secondary.background-color`. The alpha is part of
   the colour. There is no separate zone opacity.
7. **Icon shadow is adjustable:** `icon.frame-size` (default 120%) and `icon.frame-color`. `icon.frame-show` stays a boolean.
8. **Content fields** (decimals, hours to show, min, max, target, sparkline hours) live in the `content` block of a tile.
9. **Default name:** superseded by decision 81. The default skin is the basic skin; `modernist` is a built-in skin, not the default.
10. **Preview source:** the skin in the file. A layout never holds a copy of the skin.
11. **Default skin must be complete** before the renderer and the preview are built.
12. **Zone properties** on a tile that is not a standard tile are reported and kept in the file.
13. **Zone fills and fill directions** (primary and secondary) are set in the tile (decision 41).
14. **Sizes:** the size presets `small`, `medium` and `large` are removed. The default size of a tile is set in the default skin: button 160 × 160, landscape 420 × 160, portrait 160 × 320. Custom tiles (for example weather and climate) get default sizes too; the designer proposes them.
15. **Tile gap, ratio and text scale** default to `0px`, `true` and `1`.
16. **Button tile defaults (O4):** one zone, `primary`, aligned `center` and `center`. Only the icon is shown. Name, state and controls are placed in zone `disabled`, so they are not shown.
17. **Portrait tile defaults (O4):** primary zone (top) holds the icon, aligned `center` and `center`. Secondary zone (bottom) holds name and state, aligned `center` horizontally and `bottom` vertically. Controls are placed in zone `disabled`.
18. **Landscape tile defaults (O4):** primary zone (left) holds the icon, aligned `center` and `center`. Secondary zone (right) holds name and state, aligned `left` horizontally and `center` vertically. Controls are placed in zone `disabled`.
19. **Zone split:** `zones.primary.split` is the share of the primary zone in the whole tile: the width for a landscape tile, the height for a portrait tile. The value is a percentage. The secondary zone takes the rest. The split is set per standard tile. Default for landscape: 38.1%, which is 160 px of 420 px. Default for portrait: 50%.
20. **Dark wins over state (O7):** in dark mode, a dark value of a setting wins over a state value of that setting. A state value applies in light mode, and for settings that have no dark value.
21. **Skin zones (O9):** superseded by decision 41. Zone split and zone alignment are not set in the skin.
22. **Controls on tiles without controls (O10):** a `controls` block on a tile that has no controls is ignored. It is not shown and not reported. The file keeps the block.
23. **Sensor visual (O11), superseded by decision 56:** a sensor tile has the key `visual` with the values `sensor`, `gauge` or `history`. The user picks it in the layout. It is stored on the layout tile, not in the skin. Gauge and history are different tile types, with a popup (decision in section 4).
24. **Shape blocks (O12):** the shape blocks of a skin (`button`, `landscape`, `portrait`) hold no zone values. Zone split and zone alignment are set per standard tile only (decision 41).
25. **Light template shadow (O8):** closed. The button shadow belonged to the old `light` tile type, which is removed with the standard tiles. The shadow of a standard tile follows the default skin.
26. **Basic tile choice (question 1):** the user always chooses a basic tile (`button`, `landscape` or `portrait`) first, then an entity. The basic tile does not depend on a domain.
27. **Special tile choice (question 1b):** the user chooses a special tile type (`climate`, `media`, `camera`, `weather`, `haimage`), and then an entity of the bound domain. The type is stored in the layout tile.
28. **Special tile size (question 2):** each special tile type has a fixed default size in pixels. The designer proposes the sizes. The size is not derived from the basic tile the user chose.
29. **Special tile resize (question 3):** the user may resize a special tile between a minimum and a maximum size. The designer proposes the limits per type.
30. **Special tile zones (question 4):** special tiles have no zones. The zone settings (split and alignment) have no effect on special tiles. Those settings are ignored for domain-specific tiles.
31. **Special tile popup (question 5):** the popup of a special tile is the tile itself, enlarged. It may grow to at most twice its normal size. It is never larger than 80% of the screen, in height or in width. Gauge and history are sensor visuals and have a popup, like the other special tiles (decision 23 and section 4).
32. **Special tile domains (question 6):** the domains are `climate.*`, `media_player.*`, `camera.*`, `weather.*` and `image.*` (for haimage). `text`, `image` and `clock` are static and have no domain. A static text tile has no popup.
33. **Special tile attributes (question 7):** the designer decides which attributes and states each special tile reads, and what the tile shows when one is missing.
34. **Content fields (questions 8 and 9):** the designer decides which content fields each special tile has (for example decimals, hours of history, minimum, maximum, target and sparkline hours), their default values and the allowed values. This extends the open point O6.
35. **Content field storage (question 10):** the content field values of a special tile are stored in the layout, on the tile. They are not stored in the skin. The type and the entity are stored there too.
36. **Gauge and history input (question on visual), superseded by decision 56:** gauge and history take a sensor entity. The layout key `visual` on the tile chooses `sensor`, `gauge` or `history`. The value is only valid for sensor entities; another value, or `visual` on another domain, is reported. The visual settings of a gauge or history tile (for example min and max) are defined by the designer.
37. **Static tiles have no background (question 12):** a static text tile and a clock tile have no background, in the same way as the skin's background is not used for them.
38. **Basic tile content (O6):** a basic tile (`button`, `landscape`, `portrait`) shows an icon, a name and a state. Its controls section has properties per entity type: a light entity has brightness, a cover entity has position. More properties may follow later; that is not part of this version.
39. **Controls (question on controls):** controls are disabled by default. A `controls` entry is ignored for every domain except light and cover, and also when a light or cover entity gives no usable control property. Ignored controls are not rendered, so they do not change the tile's layout.
40. **Control properties (decision 39):** the control property is a Home Assistant state attribute. A light entity has `brightness` (0 to 255). A cover entity has `current_position` (0 to 100). A control is usable when the entity carries that attribute, and the attribute's value is not `none` and not `unavailable`. The check runs in the viewer, which holds the entity states; the file format only names the attribute.
41. **Zone settings in the tile (question 8):** all zone settings (split, alignment and background) are set in the tile. A skin does not set them. The content of a zone (icon, name, state and controls) may be set in the skin and in the tile. This supersedes decisions 13, 21 and 24 for zone settings. A zone background is optional (decision 43).
42. **Tile background (question 8, follow-up):** a tile has its own background colour. The skin sets it for all tiles, and a tile may set its own background to override the skin.
43. **Zone background (question 8, follow-up):** the tile background covers the whole surface of the tile. A zone background is optional. When it is set, it is shown above the tile background, inside its zone.
44. **Special tile sizes (designer answer, questions 1 and 2):** default sizes in px are climate 280 × 280, media 480 × 140, camera 480 × 280, weather 400 × 280 and haimage 200 × 200. Minimum 80 × 80 and maximum 960 × 960 for every special tile. These defaults are the current editor values and are preliminary.
45. **Basic tile sizes (designer answer, question 3):** default sizes stay 160 × 160 (button), 420 × 160 (landscape) and 160 × 320 (portrait). Minimum 20 × 20 and maximum 640 × 640 for every basic tile.
46. **Camera aspect (designer answer):** the aspect ratio of a camera tile follows from the tile size. It is not a content field.
47. **Special tile fields (designer answer, question 4):** the fields per type and their Home Assistant attributes are confirmed. climate: target (`temperature`), current (`current_temperature`), hvac (`hvac_mode`), step (`target_temp_step`), minTemp and maxTemp (`min_temp`, `max_temp`). media: on (`state`, on or off), volume (`volume_level`, 0 to 1, shown as 0 to 100) and artwork (`entity_picture`). camera: image (`entity_picture`). weather: humidity (`humidity`) and forecast, which comes from a service, not an attribute, in newer versions of Home Assistant. haimage: image (`entity_picture`). If an attribute is missing, the tile hides that field and stays fully visible. The aspect ratio of a camera tile follows from its size (decision 46).
48. **Special tile content values (designer answer, question 5):** climate target 21.5 °C, range 7 to 30 °C, adjustable; climate current 20.8 °C, from the entity and not adjustable; climate step 0.5 or 1.0, adjustable; climate minTemp and maxTemp from the entity, with 7 and 30 as fallback; media volume from the entity, not adjustable; camera refreshSec 10 s, choice of 5, 10, 30 or 60 s; weather days 5, range 1 to 5; haimage has no own pad and uses the skin padding (decision 50). Decimals and sparkline are removed. The tile always shows the value Home Assistant delivers.
49. **Popup content (designer answer, question 7):** the popup is the tile itself, enlarged (decision 31). Text and icon keep their size. Only the layout grows. The aspect ratio of the popup stays the same as the tile's.
50. **Haimage padding (designer answer, conflict):** haimage uses the tile padding of the skin. It has no own pad value. The pad field of the designer's list is removed.
51. **Zone settings in the tile (designer answer, conflict):** this confirms decision 41. Split, alignment and zone background are set in the tile. The skin sets only the content of a zone.
52. **History hours (designer answer):** the history tile has a field for the hours of history. Default 24 hours, range 1 to 72 hours. Only the history tile has this field.
53. **Gauge range (designer answer):** the minimum and maximum of a gauge come from the entity. If a limit is missing, the user enters a fallback on the tile. A gauge has no default value. Decision 65 adds that the tile keeps a copy of the entity range.
54. **Default state colours (O5):** the default skin uses the Home Assistant 2026.12 standard colours in section 14.4, per domain and state. This basis is not changed.
55. **File keys for special tiles (names by Home Assistant convention):** a tile names its special type with `type` (`climate`, `media`, `camera`, `weather`, `haimage`, `text`, `image` or `clock`). A special tile has no `kind`. Its size is `size: 280px 280px`, checked against the limits in decisions 44 and 45. Its fields are flat keys on the tile, in kebab-case, for example `target`, `step`, `min-temp`, `refresh`, `days`, `show-volume`. A field that reads a Home Assistant attribute cannot be set in the file. The history visual takes `hours`. The reason for flat keys: Home Assistant cards also use flat options on the card.
56. **Gauge and history are tile types (question 1, handover):** gauge and history are two tile types, `type: gauge` and `type: history`. Both take a sensor entity. The key `visual` is removed; a `visual` key is reported. Gauge has the fallback fields `fallback-min` and `fallback-max`, used when the entity gives no range (decision 53). History has `hours` (decision 52). Decisions 23 and 36 are superseded.
57. **Icon shadow (question 2):** the shadow of the icon is adjustable. `icon.frame-size` is a whole percentage, default 120%. `icon.frame-color` is a colour. The allowed range of `frame-size` is not yet decided.
58. **Zone split per tile (question 3):** the user adjusts the zone split per tile in this version, with a slider in the tile settings. The default split stays 38.1% for landscape and 50% for portrait (decision 19).
59. **Alpha slider (question 4):** the editor gets an alpha slider next to the colour field for zone colours and tile colours. The file format does not change: the alpha stays part of the colour value (section 7).
60. **Skin layer for special tiles (question 5):** the skin sets the look of special tiles: background, border, shadow and the other tile settings. A setting in the tile overrides the skin only when the tile sets it. Special tiles have no zones (decision 30), so zone settings do not apply to them.
61. **Target module (question 6):** format 2 is validated in `dash/app/ui/dash-format-2.js`, with the special tile data in `dash/app/ui/dash-special-2.js`. `dash-format.js` stays the format 1 module and is not changed for format 2.
62. **Gauge without range (question 7):** when the entity gives no range and no fallback is set, the viewer shows an empty scale. It shows no message.
63. **Zones per tile (handover, developer item 1):** the `zones` block is read per basic tile, not from the skin. A `zones` block in the skin is reported. `split` is valid on the primary zone only, from 0 to 100. A `zones` block on a special, static or sensor tile is ignored and reported (decision 30).
64. **Split limits:** the split slider runs from 0 to 100, and a `split` value is accepted in that range. The split that is used is held between 5 and 95, so a zone never disappears.
65. **Gauge range stored on the tile (question 2, handover):** the gauge tile stores the minimum and maximum of its entity as well as the fallback values, `fallback-min` and `fallback-max`. This changes decision 53: a copy of the entity range is kept on the tile.
66. **Size and position are set on the tile (question 3):** the size of a tile is set on the tile in the layout, not in the skin. The skin cannot change the size of tiles globally. The position is set on the tile in the layout, as x and y in px from the top left of the canvas.
67. **Ratio lock (question 3):** a tile has a boolean `ratio-lock`. When it is true, width and height change together while the user resizes the tile. The key name follows the file's kebab-case, the lock is a boolean.
68. **Size keys (question 3):** the key `size` of decision 55 is replaced by the flat keys `width` and `height` (px, whole numbers, checked against the limits of decisions 44 and 45) and `x` and `y` (px from 0). A `size` key is reported as removed.
69. **Tap actions (question 4):** a tile has a `name` (the text shown for the tile) and a `tap-action` with two parts. `icon` is the action on tapping the icon: `toggle` switches the entity directly, the default. `name` is the action on tapping the name: `popup` opens the popup, the default. The values are `toggle`, `popup` and `none`. This matches the previous format.
70. **Canvas and layout skin (question 5):** the canvas of a layout is the size of the screen in whole px: `canvas: {width: 1920, height: 1080}`. A layout names its skin with `skin: <name>` and does not contain a copy of the skin (decision 10).
71. **Style and dark mode in the skin only (question 6):** `style` and `dark-mode` belong to the skin. A layout does not contain them, and the editor does not write them into a layout. One layout can be shown with many skins.
72. **Domain tiles become basic tiles (question on the handover):** an entity from any domain is placed on a basic tile (`button`, `landscape` or `portrait`), chosen first (decision 26). The old per-domain kinds, such as `light`, are not kept. The editor writes them as `button` with their entity.
73. **Two levels in a skin (designer and owner, 11 December):** a skin has a general skin and tile skins. The general skin holds the settings for all tiles: colours, dark-mode values and the look of special tiles. A tile skin is the set of differences from the general skin for one tile. A tile skin is named and belongs to the skin file. It replaces the standard-tile layer `types` of decision 4 as the layer of one tile.
74. **Instances (owner, 11 December):** a layout is a list of instances. An instance is a stamp of one tile skin: it refers to the tile skin by name. When a tile is placed, the instance takes the size of its tile skin (`width` and `height`) and stores its own position (`x`, `y`). Afterwards the instance keeps its own size and position. The user may move and resize an instance without limit (within the limits of decisions 44 and 45). Every other setting of a tile skin can be overridden on the instance. A later change to a tile skin does not change the size of instances that already exist. Decision 66 is changed in this part: size and position are stored on the instance, and the tile skin supplies only the size at placement.
75. **One tile skin per tile (owner, 11 December):** a tile skin is linked to one tile when the user makes it. Zone settings (split, alignment and zone background) may be stored in the tile skin. They then apply to that tile only, so they cannot change globally through the skin. This supersedes decisions 41 and 51 for tile skins: a skin may now set zone settings, per tile.
76. **Layer order (owner, 11 December):** system defaults, default skin (including default sizes per type, decision 14), general skin, tile skin, instance. The highest layer that sets a value wins. The state and dark rules of decisions 3 and 20 apply within every layer.
77. **Standard tile skins are the keys (owner, 11 December):** the keys `std_btn`, `std_ld` and `std_pt` are the tile skins of the three basic tiles (button, landscape, portrait). Every skin has them, so every layout can use them. They replace the `types` block of decision 1. Each one holds the default size of its basic tile, as decision 14 sets. A user makes further tile skins by name, for example from a copy of a standard tile skin. Decision 2 is changed accordingly: the three standard keys are tile skins, not types.
78. **Skin switch (owner, 11 December):** a layout is linked to one skin. Switching the skin changes every instance that does not override that setting. Overrides on instances are kept.
79. **Fallback chain (owner, 11 December):** a setting that a tile skin does not set falls back to the skin, and then to the system skin. The system skin is the ultimate fallback and is always present in the app. The basic skin is not a fallback layer.
80. **Tile skin for every tile (owner, 11 December):** every tile has its own tile skin, including the special tiles. A tile skin stores only the differences from the skin that are not already in the skin. Every setting that can be set globally in a skin can be overridden in the tile skin.
81. **Creating a skin (owner, 11 December):** a new skin starts from one of the built-in skins (modernist, classic, squares, circles and others), from the basic skin, or from the system skin. Decision 9 is superseded in this part.
82. **System skin (owner, 11 December):** the system skin is built into the app and cannot be deleted. It holds every setting, and a tile skin spec for every tile. It is the source for a new empty skin. It replaces the system defaults of decision 4 as the lowest layer.
83. **Basic skin (owner, 11 December):** the basic skin is a copy of the system skin that the user can edit and delete. It is an ordinary skin, not a fallback layer.
84. **Built-in skins are editable (owner, 11 December):** the built-in skins (modernist, classic, squares, circles and others) may be edited and changed, like any skin. This restores an earlier agreement that had been lost.
85. **Repair from the system skin (owner, 11 December):** when a tile skin is corrupt, the corrupt part is taken from the system skin where the system skin has that tile skin, as far as possible. A tile skin name that the system skin does not hold (a tile skin the user made) cannot be repaired this way, and the viewer reports it. This answers O9 in part: a missing tile skin is repaired from the system skin under the same rule.
86. **Unknown items are reported and skipped (owner, 11 December):** a skin or tile skin that the app does not recognise is reported and skipped when the skin is built. A layout that uses such a skin is reported and skipped too. The owner's answer covers both cases in one sentence; open point O11 asks whether a layout is skipped as a whole or only the instances that use the unknown tile skin.

### 14.2 Open points

- **O4. Default zone alignment** per standard tile. Decided: button (16), portrait (17), landscape (18) and zone splits (19). Nothing open.
- **O5. Home Assistant standard colours** per domain and state, for the default skin. Closed: version 2026.12, see 14.4 and decision 54.
- **O6. Content field defaults** per standard tile, and the fields per domain. Basic tiles: decided, icon, name and state, plus the controls properties of light (brightness) and cover (position) (decision 38). Special tiles: decisions 34 and 35.

### 14.3 Verification (not a format decision)

- The viewer and the editor preview are not verified in a browser yet.
- Layout export and the skin-change notice are postponed until the project is finished.

### 14.4 Home Assistant standard colours (O5, verified)

Source: the Home Assistant frontend colour file (`colorStyles`, uploaded by Rob on 11 December), Home Assistant version 2026.12. This is the basis for the default skin and is not changed. The file names colours by domain and state: `--state-<domain>-<state>-color`. The state `active` is the on state, and the format's `on` maps to it.

Generic states:

| State | Colour | Variable |
|---|---|---|
| on (active) | `#ffc107` amber | `--state-active-color` |
| off (inactive) | `#9e9e9e` grey | `--state-inactive-color` |
| unavailable | `#bdbdbd` light grey | `--state-unavailable-color` |
| any domain without its own colour | `#44739e` blue-grey | `--state-icon-color` |
| error | `#db4437` | `--state-icon-error-color` |

Per domain (only states that differ from the generic colours are listed):

| Domain | State | Colour |
|---|---|---|
| alarm_control_panel | armed_* | `#4caf50` green |
| alarm_control_panel | arming, disarming, pending | `#ff9800` orange |
| alarm_control_panel | triggered | `#f44336` red |
| alert | off / on | `#ff9800` orange / `#f44336` red |
| binary_sensor | active | `#ffc107` amber |
| binary_sensor | on for battery, carbon_monoxide, gas, glass_break, heat, lock, moisture, problem, safety, smoke, sound, tamper | `#f44336` red |
| climate | auto | `#4caf50` green |
| climate | cool | `#2196f3` blue |
| climate | dry | `#ff9800` orange |
| climate | fan_only | `#00bcd4` cyan |
| climate | heat | `#ff6f22` deep orange |
| climate | heat_cool | `#ffc107` amber |
| cover | active (open) | `#2196f3` blue |
| device_tracker | active / home | `#2196f3` blue / `#4caf50` green |
| fan | active | `#00bcd4` cyan |
| humidifier | on | `#2196f3` blue |
| lawn_mower | active / error | `#009688` teal / `#f44336` red |
| light | active (on) | `#ffc107` amber |
| lock | locked | `#4caf50` green |
| lock | unlocked, jammed, open | `#f44336` red |
| lock | locking, unlocking, opening | `#ff9800` orange |
| media_player | active | `#03a9f4` light blue |
| person | active / home | `#2196f3` blue / `#4caf50` green |
| plant | active | `#f44336` red |
| siren | active | `#f44336` red |
| sun | above_horizon / below_horizon | `#ffc107` amber / `#3f51b5` indigo |
| switch | active (on) | `#ffc107` amber |
| update | active | `#ff9800` orange |
| vacuum | active / error | `#009688` teal / `#f44336` red |
| valve | active | `#2196f3` blue |
| sensor (battery) | high / medium / low | `#4caf50` green / `#ff9800` orange / `#f44336` red |
| water_heater | eco | `#4caf50` green |
| water_heater | electric, gas, heat_pump | `#ff9800` orange |
| water_heater | high_demand, performance | `#ff6f22` deep orange |
| weather | clear_night | `#6e41ab` deep purple |
| weather | cloudy | `#bdbdbd` light grey |
| weather | exceptional, lightning (yellow) | `#f44336` red / `#ffeb3b` yellow |
| weather | fog, sunny | `#9e9e9e` grey / `#ffc107` amber |
| weather | hail | `#00bcd4` cyan |
| weather | lightning_rainy | `#cddc39` lime |
| weather | partlycloudy | `#607d8b` blue-grey |
| weather | pouring | `#3f51b5` indigo |
| weather | rainy | `#2196f3` blue |
| weather | snowy_rainy | `#03a9f4` light blue |
| weather | snowy | `#c0e0ff` |
| weather | windy, windy_variant | `#4caf50` green |

Not in the file: `climate idle`, and the colours of domains such as scene, script and camera. Those use the generic colours above.

Corrections against the earlier draft: cover is blue (`#2196f3`), not purple; media_player active is light blue (`#03a9f4`), not indigo; climate heat is `#ff6f22`, not `#FF5722`; the climate idle colour is not in the file.

**Decision.** The default skin uses these colours for the matching domain and state (decision 54).

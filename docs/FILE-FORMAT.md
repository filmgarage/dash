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

Documents without the marker are legacy. The editor and the viewer report them as legacy and do not open, render or convert them (decision 133).

**Explanation.** The marker lets the viewer tell old from new files without guessing, and gives the developer a clear point for a future change.

## 2. Cascade (where a value comes from)

Values resolve from the lowest level to the highest. A higher level wins.

| Level | Source | Decision |
|---|---|---|
| 1 | System skin: built into the app, cannot be deleted. Holds every setting and a tile skin for every tile. | 82 |
| 2 | General skin of the skin the layout uses. Holds the settings for all tiles. | 73 |
| 3 | Tile skin: the named tile skin an instance refers to. The standard tile skins `std_btn`, `std_ld` and `std_pt` are tile skins too. | 73, 77 |
| 4 | Layout layer: the settings that apply to all tiles of one layout. Same keys as the skin, plus `dark-mode` and `background`. It never writes into the skin. | 106 |
| 5 | Instance: the tile as placed in the layout, with its position, its size and any setting it overrides. | 74 |

**Fallback.** A value that a level does not set comes from the level below. A tile skin that is corrupt is repaired from the system skin where the system skin has that tile skin (85). A tile skin or skin that the app does not know is reported and skipped (86). The basic skin is a copy of the system skin that the user may edit. It is an ordinary skin, not a level (83).

**Within every level** there are three kinds of value:

- A base value.
- A state value (`on`, `off`, `unavailable`, `pressed_down`). A state value wins over the base value (decision 3).
- A dark value. It wins over the light value while dark mode is active (decision 20), and it has the same four states (decision 109). Dark values exist in a skin and in the layout layer (decisions 71 and 106).

**Explanation.** The skin gives the look for every tile, the tile skin gives the exceptions for one tile, and the instance gives the placement and the last overrides. A layout never holds a copy of the skin; it names one (decision 70). Its layout layer is not a copy either: it holds only the settings the layout changes for all its tiles (decision 106).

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
- Zones follow `kind`. The default split is 38.1% for `landscape` (160 px of 420 px) and 50% for `portrait` (decision 19). The tile sets a different split (section 6).
- The user can change the split per tile in this version.

**Name.** The name `button` describes the aspect ratio only. A button tile may have rounded corners through the corner radius.

**Explanation.** Storing the kind keeps the layout stable. A user who resizes a tile will not see its zones jump. Shape is still computed from dimensions for the purpose of selecting the skin block (`button`, `landscape`, `portrait`).

## 4. Tiles

The palette has two kinds of tile. **Basic tiles** (`button`, `landscape`, `portrait`) take any entity from any domain. **Special tiles** (`climate`, `media`, `camera`, `weather`, `haimage`, `gauge`, `history`, `text`, `image`, `clock`) have their own look, and most are bound to a domain.

### 4.1 Basic tiles

Every skin holds three standard tile skins, one per basic tile. They are the first tile skins of every skin (decision 77).

| Standard tile skin | `kind` | Default size | Limits |
|---|---|---|---|
| `std_btn` | `button` | 160 × 160 px | 20 × 20 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 |
| `std_ld` | `landscape` | 420 × 160 px | 20 × 20 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 |
| `std_pt` | `portrait` | 160 × 320 px | 20 × 20 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 |

The default sizes live in the system skin (decisions 14 and 45). The user places a basic tile first and then chooses an entity (decision 26). A basic tile shows the icon, the name and the state of its entity (decision 38). It has sliders only for the properties listed in section 5.4.

The default zone content is (decisions 16 to 18 and 93):

- `button`: zone `primary` holds the icon. Name and state are switched off with their show flags (decision 115), and the slider is off (`controls.slider.place: off`, decision 122), so they are not shown.
- `landscape`: zone `primary` (left) holds the icon. Zone `secondary` (right) holds name, state and the slider.
- `portrait`: zone `primary` (top) holds the icon. Zone `secondary` (bottom) holds name and state. The slider is off (`controls.slider.place: off`, decision 122).

**Explanation.** The palette has no tile per domain (decision 72). The domain only decides which visual the viewer draws and which sliders it offers.

The viewer chooses the visual of a basic tile from the domain of its entity:

| Domain | Visual |
|---|---|
| `light` | light |
| `switch`, `input_boolean` | switch |
| `button` | button |
| `fan` | fan |
| `scene` | scene |
| `script` | script |
| `input_number` | slider |
| `sensor` | sensor |
| `binary_sensor` | binary |
| `climate` | climate |
| `cover` | cover |
| `lock` | lock |
| `alarm_control_panel` | alarm |
| `media_player` | media |
| `camera` | camera |
| `weather` | weather |
| `image` | haimage |

**Decision.** An entity whose domain is not in the table uses the generic visual `domain`.

### 4.2 Special tiles

A special tile is chosen by the user as a type, after the basic tile or in its place (decision 27). The type is stored in the file with the key `type` (decision 55).

| Type | Domain | Default size | Limits | Background |
|---|---|---|---|---|
| `climate` | `climate.*` | 280 × 280 px | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `media` | `media_player.*` | 480 × 140 px | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `camera` | `camera.*` | 480 × 280 px | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `weather` | `weather.*` | 400 × 280 px | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `haimage` | `image.*` | 200 × 200 px | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `gauge` | `sensor.*` | the size is set by the user | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `history` | `sensor.*` | the size is set by the user | 80 × 80 px to the canvas (layout) or 1920 × 1080 px (skin), decision 145 | yes |
| `text` | none (static) | the size is set by the user | none | no |
| `image` | none (static) | the size is set by the user | none | yes |
| `clock` | none (static) | the size is set by the user | none | no |

The special sizes are the current editor values and are preliminary (decision 44). Gauge and history take a sensor entity (decision 56). Static tiles do not come from Home Assistant, and a static tile has no popup (decision 32).

**Decision.** Gauge and history are tile types. They are not a `visual` key (decision 56), and the key `visual` is reported as removed.

**Decision.** Special tiles have no zones. A `zones` block on a special or static tile is ignored and reported (decision 30 and 63).

**Decision.** The fields of each special type, their attributes and their values are in section 5.4 and decisions 47 and 48.

### 4.3 Popups

The popup of a tile is the tile itself, enlarged (decision 31). It may grow to at most twice its normal size, and it is never more than 80% of the screen in height or width. Text and icon keep their size, and only the layout grows. The aspect ratio of the popup stays the same as the tile's (decision 49). Gauge and history have a popup, like the other special tiles (decision 31). A static text tile has no popup.

### 4.4 Names and actions

A tile has a `name`, which is the text shown on the tile. It has an `actions` section (decisions 69, 114 and 123) with three keys:

- `activate`: a list of the elements that activate the entity in Home Assistant when tapped.
- `popup`: a list of the elements that open the popup when tapped.
- `enable`: `true` or `false`, the main switch of `actions` (decision 124).
- `feedback`: what the system gives back on a tap: `haptic` and `audio`, each `true` or `false`, and `visual`, a block with `enable` (`true` or `false`) and `pressed` (a colour with alpha, decision 125).

The elements are `tile`, `icon`, `name` and `state`. Each element is in one list only, and a list may be empty. An element (`icon`, `name`, `state`) in neither list does what `tile` does when tapped. An element in a list wins for its own area; the tile acts on an element's area only when the element is in no list (decision 126). The format 1 tap behaviour (`tapAction` with `more-info` or `none`) is not part of format 2. The default is `activate: [icon]` and `popup: [name]` (decision 69).

### 4.5 Removed tile types and keys

The following types are removed from the palette: `light`, `switch`, `button`, `fan`, `scene`, `script`, `slider`, `sensor`, `binary`, `cover`, `lock`, `alarm` and `shape`. An entity of any of these domains is placed on a basic tile (decision 72). The old per-domain kinds are written as `button` with their entity.

The following keys are removed: `visual` (decision 56), `size` on a tile (decision 68), `kind` on special and static tiles (decision 55), and `dark-mode` and `style` in a layout (decision 71).

## 5. Sections of a tile

Each element has these property sections:

| Section | Purpose |
|---|---|
| `tile` | Box: background, border, corner radius, shadow, opacity, padding (spacing inside) |
| `text` | Name: font, size, weight, colour, line spacing, letter spacing |
| `state` | State text: font, size, weight, colour, line spacing, letter spacing |
| `icon` | Icon: size, colour, background, shadow frame |
| `sliders` | Sliders of a basic tile: brightness and position (section 5.4) |

The special tile types keep their own fields in the block `special` on the tile (decision 113). The `content` block is removed.

### 5.1 Tile section

| Property | Type | Values | Note |
|---|---|---|---|
| `background-color` | colour | including alpha | The tile background covers the whole tile. The skin sets it for all tiles, and a tile skin may override it (decision 42). |
| `border-width` | length | px | |
| `border-color` | colour | including alpha | |
| `border-radius` | length | px or % | corner radius. A number without unit is px. 100% rounds to the middle of the shortest side: radius = percentage / 100 × (shortest side / 2). Values above 100% count as 100% (decision 127). |
| `padding` | length (one to four values, separated by spaces) | px, whole numbers 0 to 100 | **spacing inside**: the only spacing inside a tile. Example: `8px 12px`. |
| `opacity` | number 0 to 1 | | for the tile as a whole |
| `overflow` | enum | `visible`, `hidden` | |
| `box-shadow` | enum | `none`, `sm`, `md`, `lg` | |
| `background-image` | picture | file name or `/dash/` path (png, jpg, gif, webp, svg) | a picture on the tile background colour (decision 140) |
| `background-fit` | enum | `cover`, `contain`, `fill` | default `cover` (decision 140) |

**Explanation.** `padding` is the single source of spacing inside a tile. A zone background is drawn above the tile background, inside its zone (decision 43).

### 5.2 Icon section

| Property | Type | Values | Note |
|---|---|---|---|
| `size` | length | `<number>px` only | Percentage, em, rem and auto are invalid. |
| `color` | colour | | |
| `background-color` | colour | | |
| `frame-show` | boolean | | shows the frame (decision 7) |
| `frame-size` | whole percentage | default `120%` | size of the shadow frame relative to the icon (decision 57). The allowed range is open. |
| `frame-color` | colour | | colour of the shadow frame (decision 57) |
| `frame-shape` | enum | `none`, `square`, `round`, `icon` | No decision in this version. Unchanged. |
| `frame-corners` | length | px or % | used for `square` and `round` only. No decision in this version. |

**Explanation.** The icon size is fixed in pixels, so the same tile looks the same on every screen size.

**Decision.** Per-element alignment and padding are removed from the icon. The icon's alignment is taken from its zone (decision 5 and section 6).

### 5.3 Name and state sections

| Property | Type | Values | Note |
|---|---|---|---|
| `font-family` | font | | |
| `font-size` | length | px | |
| `font-weight` | enum | | |
| `color` | colour | | |
| `line-height` | number | | |
| `letter-spacing` | length | | |

**Decision.** The alignment of name and state is taken from the zone (decision 5). The keys `text-align`, `text-transform`, `align-x` and `align-y` are removed from name and state.

### 5.4 Content and sliders

**Basic tile content.** A basic tile shows an icon, a name and a state (decision 38).

**Sliders on a basic tile.** Sliders are disabled by default (decision 39). A slider is a Home Assistant state attribute, and only two are defined (decision 40):

| Entity domain | Control | Attribute | Range |
|---|---|---|---|
| `light` | brightness | `brightness` | 0 to 255 |
| `cover` | position | `current_position` | 0 to 100 |

A slider is usable when the entity carries that attribute, and the attribute's value is not `none` and not `unavailable`. The slider is shown only when the entity carries that attribute (decision 122). The viewer checks the attribute, because it holds the entity states.

**Special tile content.** The fields of each special type are grouped in the block `special` on the tile (decision 113). Their Home Assistant attributes and their values are in decisions 47 and 48. A field that reads an attribute the entity does not carry is hidden, and the rest of the tile stays visible (decision 47). Field names are kebab-case (decision 130).

| Type | Fields set in the file (decisions 129 to 132) |
|---|---|
| `climate` | `target` 7 to 30, `step` 0.5 or 1.0, `show-modes` true/false, `focus` `current` or `target` (default `current`), `text-styles` with parts `mode` and `small` |
| `media` | `show-artwork`, `show-controls`, `show-volume` true/false, `text-styles` with part `artist`. The volume is display only. |
| `camera` | `refresh` 5, 10, 30 or 60 s (default 10), `text-styles` with part `badge`. There is no `view-mode`: the App passes no stream. |
| `weather` | `days` 1 to 5 (default 5), `forecast-type`, `show-forecast`, `secondary-info`, `text-styles` with part `cond`, `icons` per condition |
| `haimage` | `fit`, `grayscale`, `dark-invert`, `alt`. There is no `bg`: the tile uses the background of the tile section. |
| `gauge` | `fallback-min`, `fallback-max`, `warning-from`, `critical-from` (numbers) |
| `history` | `hours` 1 to 72 (default 24), `chart` `line` or `bar` (default `line`), `time-axis` true/false. There is no refresh: the App refreshes every 5 minutes. |
| `clock` | `format` `24h` or `12h` (default `24h`), `date`, `seconds` true/false, `align` `left`, `center` or `right` (default `center`), `text-styles` with part `date` |
| `text` | `content` (the text, at most 2000 characters; without it the tile shows its `name`), `align` `left`, `center` or `right` (default `left`). No template field: Jinja templates are not built. |
| `image` | `image` (the file name of a picture, png, jpg, gif, webp or svg, or a `/dash/` path), `fit` `cover`, `contain` or `fill` (default `cover`), `grayscale` and `dark-invert` true/false, `alt` (text) |

`text-styles` is a block per part: `{<part>: {font-size, font-weight, color}}`. It styles a text of a special tile that is neither Name nor State. `icons` is a block of condition to icon name, for the weather conditions `sunny`, `clear-night`, `partlycloudy`, `cloudy`, `fog`, `rainy`, `pouring`, `snowy`, `snowy-rainy`, `hail`, `lightning`, `lightning-rainy`, `windy`, `windy-variant` and `exceptional` (decision 129).

**Name and State on special tiles.** The name of a special tile follows the section `text`, and its main value follows the section `state`. Only values that a layer sets itself are used. Per type: climate (name / large number), media (name / title), camera (name / time), weather (location / temperature), gauge and history (label / value), clock (none / time) (decision 129).


### 5.5 Controls element

The controls element draws a line or a fill whose length is the brightness of the entity, in percent (decisions 89 to 92). It is stored under `controls` in the skin. The slider is nested under it, as `controls.slider.place` (decision 122), and the bar is drawn where the slider is placed. The slider is an element of the zone lists (section 6).

| Key | Values | Default | Meaning |
|---|---|---|---|
| `kind` | `tool`, `fill` | `tool` | `tool` draws a line. `fill` fills the zone or the tile. |
| `slider` | mapping with `place` and `drag` | `place: off`, `drag: false` | the slider's place: `off`, `tile` or `zone` (decision 122). `tile`: the bar runs along the edge of the whole tile. `zone`: the bar sits inside the zone where the slider is assigned. `drag: true` ("Use as slider"): dragging the bar, the fill or the whole tile sets the brightness (light, `turn_on` with `brightness_pct`) or the position (cover, `set_cover_position`) (decision 128). |
| `edge` | `top`, `bottom`, `left`, `right` | `bottom` | Only with `kind: tool` and slider `place: tile`. The side the line runs along. |
| `direction` | `up`, `right`, `down`, `left` | `right` | Growth direction. Valid values depend on `edge` (below). |
| `size` | integer, px, 1 to 4000 | 100 | Maximum length of the line. Ignored with slider `place: tile`. This is the controls element's own key, not the tile size of decision 68. |
| `width` | integer, px, 1 to 200 | 4 | Thickness of the line. |
| `autoscale` | `true`, `false` | `true` | `true`: the line may use the full available length. |
| `color` | colour | `#44739e` | Colour of the line. Not used with `kind: fill`. |
| `align-x` | `left`, `center`, `right` | `center` | Position across the zone with `place: zone` and a vertical line. |
| `align-y` | `top`, `center`, `bottom` | `center` | Position across the zone with `place: zone` and a horizontal line. |

**Lengths.** The value is the brightness of the entity (0 to 100). With no brightness, nothing is drawn (decision 91).

- `place: zone`: the available length is the full inner side of the zone when `autoscale` is `true`, otherwise `min(size, inner side)`. The inner side is the zone size minus the tile padding on both sides.
- `place: tile`: the line runs along `edge` over the full inner side at 100%, starting at the corner that matches `direction`, inside the spacing of the tile. `size` is ignored and `width` gives the thickness.
- `kind: fill`: the zone (or the whole tile with slider `place: tile`) fills from its edge in `direction`, to the brightness. The filled part takes `controls.color`; the rest keeps the zone or tile colour (decision 137).

**Valid combinations.**

- `place: tile` with `kind: tool`: `edge` `top` or `bottom` allows `direction` `left` or `right`. `edge` `left` or `right` allows `direction` `up` or `down`.
- `place: zone` and `kind: fill`: all four directions.
- An invalid combination is reported. The viewer uses the first valid direction for that edge (`left` for top and bottom, `up` for left and right).

**Drawing order.**

- The line and a tile fill are drawn above the zone backgrounds and fills.
- A line with `place: zone` is drawn below the element content (icon, name, state).
- A line with `place: tile` is drawn above the content.

**Validator.** Unknown values for `kind`, `place`, `edge`, `direction`, `zone`, `align-x` and `align-y` are rejected. An invalid combination is reported. `size` with `place: tile` and `color` with `kind: fill` are ignored with a warning.

**Open for the developer.** The drawing order against the content, and the fallback for an invalid combination, are to be confirmed by the developer. The defaults of the table above are the values from the developer's document.

## 6. Zones

Zones belong to basic tiles. A basic tile has two zones, `primary` and `secondary`, and the element placement and the zone settings are stored per tile. The zone settings of a tile are stored in its tile skin (decision 75), and an instance may override them (decision 74).

### 6.1 What is stored per zone

For each of `primary` and `secondary`:

| Key | Type | Values | Decision |
|---|---|---|---|
| `background-color` | colour | including alpha | 6, 43 |
| `align-x` | enum | `left`, `center`, `right` | 5 |
| `align-y` | enum | `top`, `center`, `bottom` | 5 |
| `order` | list | `icon`, `text`, `state`, `slider` | all four elements, in their order in this zone; always complete (decision 120) |
| `assigned` | list | `icon`, `text`, `state`, `slider` | the elements last assigned to this zone, shown or not; together with the other zone all four, each once (decisions 120, 121) |

Only the `primary` zone has a `split`:

| Key | Type | Values | Decision |
|---|---|---|---|
| `split` | percentage | 0 to 100 (allowed), 5 to 95 (used) | 19, 58, 64 |

- `split` is the share of the primary zone in the whole tile: the width of a `landscape` tile or the height of a `portrait` tile. The secondary zone takes the rest.
- The default is 38.1% for `landscape` (160 px of 420 px) and 50% for `portrait` (decision 19).
- The user adjusts the split per tile with a slider. The slider runs from 0 to 100, and the value that is used is held between 5 and 95, so a zone never disappears (decisions 58 and 64).

### 6.2 Which element is in which zone

Each zone has two lists (decisions 120 and 121):

- `order`: all four elements, `icon`, `text`, `state` and `slider`, in their order in this zone. This list is always complete.
- `assigned`: the elements last assigned to this zone, shown or not. Together, the `assigned` lists of `primary` and `secondary` hold every element exactly once.

- An element is in exactly one `assigned` list. An element named in both lists is reported and kept in its first zone. An element in neither list is reported and placed in `primary`.
- The show flags decide whether an element is shown (decision 115). An element whose show flag is `false` stays in its `assigned` list and keeps its place in `order`, but it is not shown and not built.
- The alignment of an element comes from the zone it is in. Elements in the same zone line up.
- A list is a full list. A higher layer that sets `order` or `assigned` replaces the whole list of the layer below.
- The `order` of each zone always holds all four elements, also the elements that are assigned to the other zone. When an element moves to the other zone, its place in each `order` is kept. Moving it back puts it in its former place (120).

### 6.3 Rules

- A zone's `background-color` carries its opacity in the alpha channel. There is no separate opacity key for a zone (decision 6).
- A zone background is optional. When it is set, it is drawn above the tile background, inside its zone (decision 43).
- The alpha of a zone does not change the opacity of the elements inside it.
- The editor has an alpha slider next to every colour field, for zone and tile colours. The alpha stays part of the colour value (decision 59).
- Zone settings are not set at the general skin level. A `zones` block at the general skin level is reported (decision 63).
- Special tiles, static tiles and sensor tiles have no zones. A `zones` block on them is ignored and reported (decisions 30 and 63).

### 6.4 Where the zone settings are stored

| Where | What is stored | Decision |
|---|---|---|
| Tile skin of the tile (`std_btn`, `std_ld`, `std_pt` or a named tile skin) | `zones`: background, alignment, split and the `order` list per zone; any other tile setting that differs from the general skin | 75, 80, 117 |
| Instance in the layout | Only the overrides the user makes on that tile | 74 |

**Consequence.** A change to the zones of one tile skin changes only the tiles that use that tile skin. Changing the zones of `std_btn` changes every button tile that uses `std_btn` and does not override the zone. To change one tile only, the user makes a named tile skin, for example from a copy of `std_btn`.

**Explanation.** The zones live with the tile, so one tile can have another zone layout without changing the other tiles of its type. Putting them in the tile skin keeps them out of the general skin (decision 63), and the layout only stores its placement and overrides.

## 7. Colour

Colours accept:
- Named colours (existing list)
- Hex: `#rgb`, `#rrggbb`, and 8-digit `#rrggbbaa`
- `rgb()` and `rgba()`

**Explanation.** Alpha is a property of the colour itself, so a zone colour, a tile colour and a border colour all use the same rule.

## 8. Skins, dark mode and states

### 8.1 Skin file

A skin file holds one general skin and any number of tile skins.

```
format: 2
general:
  tile:  { background-color: "#ffffff", border-radius: 12px, padding: 8px 12px }
  text:  { font-size: 16px, color: "#212121" }
  icon:  { size: 48px, color: "#ff9800" }
  states:
    on:           { icon: { color: "#ffc107" } }
    off:          { tile: { background-color: "#fafafa" } }
    unavailable:  { text: { color: "#9e9e9e" } }
    pressed_down: { tile: { opacity: 0.8 } }
  dark:           { tile: { background-color: "#1c1c1e" } }
  background:     { color: "#fafafa", fit: cover, opacity: 1 }
tile-skins:
  std_btn: { zones: { primary: { align-x: center, align-y: center } } }
  std_ld:  { zones: { primary: { split: 38.1 }, secondary: { align-x: left, align-y: center } } }
  std_pt:  { zones: { primary: { split: 50 } } }
```

Rules:

- The **general skin** holds the settings for all tiles: the sections of section 5 at the top level, `states`, `dark`, and `background`. It also holds the look of special tiles (decision 60) and the default state colours (decision 54). It holds no `zones` (decision 63).
- The **tile skins** are named blocks. `std_btn`, `std_ld` and `std_pt` are always present in a skin (decision 77). A user adds more by name. A tile skin stores only what differs from the general skin (decision 80). It holds the `zones` of that tile (section 6), with the `order` list of each zone.
- Every special tile has a tile skin too, and stores its differences from the general skin there (decision 80).
- The instance in the layout refers to its tile skin by name. Its size and position are its own (decision 74).
- A skin never stores a copy of the system skin. A missing value falls back to the general skin, and then to the system skin (decisions 79 and 82).

The only allowed names at the top level of `general`, in `states` and in `dark` are the section names of section 5. Any other name is reported.

### 8.2 States and dark mode

- States are `on`, `off`, `unavailable` and `pressed_down`. Any other state key is reported.
- A state value wins over a base value at the same level (decision 3).
- A dark value wins over a light value while dark mode is active (decision 20). Inside one level the order is: dark state, dark base, light state, light base (decision 109).
- Dark mode has the same four states as light mode: `on`, `off`, `unavailable` and `pressed_down`, each with a dark value (decision 109).
- Dark values are set per level, following the same levels as section 2 (decision 4).
- `background` has `color` (a colour), `image` (a file name), `fit` (`cover`, `contain`, `fill`) and `opacity` (a number from 0 to 1). Any other key is reported, and an `opacity` outside 0 to 1 is reported.

### 8.3 Dark-mode trigger

The `dark-mode` block belongs to the screen: the general skin, or the layout layer of a layout (decisions 106 and 110). It is not a tile setting, so a tile skin and an instance never hold it. It has this shape:

- `mode`: `auto`, `dark` or `light`.
- With `mode: auto`, `source` is `sun`, `time` or `entity`.
  - `sun`: `offset` in minutes after (+) or before (−) sunset and sunrise.
  - `time`: `from` (dark from, HH:MM) and `until` (light from, HH:MM).
  - `entity`: `entity`, an entity id that is dark while its state is on.

**Explanation.** A layout names a skin (decision 70), and the skin sets the dark mode, so one layout can be shown with many skins (decision 71).

### 8.4 Layout

A layout names its skin and its canvas. It holds the instances of its tiles. It does not hold a copy of the skin (decision 70). It may hold a layout layer for all its tiles (decision 106). That layer holds sections, states, dark values, `background`, `dark-mode` and `icons` (decisions 109 to 111).

```
format: 2
skin: modernist
canvas: { width: 1920, height: 1080 }
layout:
  tile: { background-color: "#2d2b2b", radius: 12px }
  text: { color: "#f8f4f4" }
tiles:
  - tile:
      skin: std_btn
      x: 40
      y: 80
      width: 160
      height: 160
      entity: light.woonkamer
      name: Woonkamer
      actions: { icon: toggle, name: popup }
```

Rules:

- `width` and `height` are written on the instance when it is created, taken from its tile skin (decision 88). After that, any change is written on the instance. A change to the tile skin later does not change existing instances (decision 74).
- `x` and `y` are the position in whole px from the top left of the canvas.
- An instance without `skin` is reported. An instance with a skin the app does not know is skipped and reported (decision 86).
- A layout holds no `style`. Its `dark-mode` is allowed only inside the layout layer (decisions 71 and 106).

## 9. Show flags

`show` is a map of `icon`, `text`, `state`, `switch`, `extras`, `frame`, `tile`. Flags decide whether an element is part of the tile at all, before zones apply.

**Explanation.** A flag turns an element off for the whole tile. The flags are the only source for on and off (decision 115). The zone value says where an element is, not whether it is shown.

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
3. Behaviour of `sliders` for tiles that have no sliders (section 5.4).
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
11. **Default skin must be complete** before the renderer and the preview are built. Closed by decision 105: the system skin is built from the defaults and holds a value for every setting.
12. **Zone properties** on a tile that is not a standard tile are reported and kept in the file.
13. **Zone fills and fill directions** (primary and secondary) are set in the tile (decision 41).
14. **Sizes:** the size presets `small`, `medium` and `large` are removed. The default size of a tile is set in the default skin: button 160 × 160, landscape 420 × 160, portrait 160 × 320. Custom tiles (for example weather and climate) get default sizes too; the designer proposes them.
15. **Tile gap, ratio and text scale** default to `0px`, `true` and `1`.
16. **Button tile defaults (O4):** one zone, `primary`, holds the icon only. Name, state and the controls element are switched off (decision 115), so they are not shown. Decision 16 is changed in this part: the controls element is off on a button tile (owner, 12 December).
17. **Portrait tile defaults (O4):** zone `primary` (top) holds the icon, aligned `center` and `center`. Zone `secondary` (bottom) holds name and state, aligned `center` horizontally and `bottom` vertically. The controls element is switched off (decision 115). The zones are named `primary` (top) and `secondary` (bottom) (owner, 12 December).
18. **Landscape tile defaults (O4):** zone `primary` (left) holds the icon, aligned `center` and `center`. Zone `secondary` (right) holds name, state and the controls element, aligned `left` horizontally and `center` vertically (owner, 12 December: the controls element is in `secondary`, not off).
93. **Default zones per tile kind (owner, 12 December):** the defaults of decisions 16 to 18 are the zone content of each basic tile kind, as listed in section 4.1. The controls element is off on `button` and `portrait`, and in `secondary` on `landscape`.
94. **Order inside a zone (owner, 12 December):** the `order` of the elements inside a zone is a sort order the user can change. Defaults set only the zone of each element, not its order. The default order of the elements in each zone is set by decision 95.
95. **Default order and alignment (owner, 12 December):** the default `order` values are: landscape `secondary`: name 1, state 2, controls 3; portrait `secondary`: name 1, state 2. On `button` the icon is the only element in `primary`. Every element keeps its place in `order` (decision 120). The default alignment of decisions 16 to 18 is confirmed: button `primary` `center` and `center`; landscape `primary` `center` and `center`, `secondary` `left` and `center`; portrait `primary` `center` and `center`, `secondary` `center` and `bottom`. Open point O12 is closed.
96. **Icons in the skin (owner, 12 December):** the general skin has a block `icons` that maps an icon name to its SVG path, for example `mdi:lightbulb`. A tile skin can override an icon. The system skin holds the full MDI set. Any other skin holds only the icons it adds or overrides. A tile names its icon with the key `icon` (changed by decision 134: `icon-name`). If `icon` is empty, the viewer uses the icon attribute of the entity. If that is empty too, it uses `mdi:lightbulb`. The lookup follows the layers of decision 76 and the fallback of decision 79. Open point O13.
99. **Sliders are set in the tile skin (owner, 12 December):** a slider (decision 39) is set in the tile skin and may be overridden on the instance (decision 74). The validator accepts `sliders` on the tile skin and on the instance.
100. **Type and fields of a special tile are in its tile skin (owner, 12 December):** the key `type` and the flat fields of a special tile (decision 55) are stored in the tile skin, because each special tile has its own tile skin (decision 80). The instance refers to the tile skin by name and may override a field (decision 74). Section 4.2 is read this way.
101. **Icon name and icon look are different (owner, 12 December):** the key `icon` on a tile is the name of the icon (decision 96). The section `icon` in a skin (section 5.2) is the look of the icon: size, colour, background and frame. The two do not clash, because one is a tile key and the other a skin section.
102. **The controls element is display only (owner, 12 December), changed by decision 128:** the controls element (decisions 89 to 92) draws the brightness of the entity. A tap on it does not change the brightness. Changing brightness is done with a slider (decision 39).
103. **Popup of a basic tile per domain (owner, 12 December, closes O14):** a basic tile (`button`, `landscape`, `portrait`) takes its popup from the domain of its entity: light, switch (and input_boolean), cover, lock, alarm_control_panel, climate, weather and image (haimage). A light with a `brightness` attribute gets the dimmer popup. A light without that attribute gets the on/off popup, as a switch does. Other domains have no popup. A special tile keeps its own popup (decision 31).
104. **Slider operation (owner, 12 December, closes O15):** a slider (decision 39) is operated by tap and by drag.
105. **System skin from the defaults (owner, 12 December):** the system skin is built from every default value in this document. Every setting has a value in it (decision 11). The skin the owner builds in the app is the basis for the next revision.
106. **Layout layer (owner, 12 December; changes decision 71 for `dark-mode` and `background`):** a layer between the tile skin and the instance, with the same keys as the skin for all tiles in one layout: `tile`, `text`, `state`, `icon`, `content`, `controls`, `actions`, `states` and `dark`. Two keys are added: `dark-mode` and `background`. `style` stays out of the layout, and `size` presets are not used (decision 14). The cascade is system skin, general skin, tile skin, layout layer, instance. The instance wins over the layout layer, and the layout layer wins over the tile skin. The layout layer applies to all tiles of the layout and creates no overrides on single tiles. The key name is `layout`, and `dark-mode` and `background` sit at the same level as `tile` in it (confirmed by the owner, open points O16 and O17).
107. **Writing rules for the layout layer (owner, 12 December):** the layout editor writes only to the layout layer. It never writes to the skin file, and it never writes an override on each tile for a layout-wide change. A change to a tile skin or to a skin does not change the layout layer, and a change to the layout layer does not change the skin.
108. **Shape of the tiles in a layout (owner, 13 December):** every instance is nested: `tiles` is a list of `- tile: {skin, x, y, width, height, ...}` (decision 88, section 8.4). A flat form with a key `tile-skin` on the item is not part of this format. The editor writes the nested form, and the validator and loader read only that form.
109. **Dark mode has the same states as light mode (owner, 14 December):** a dark block has the same sections and the same four states as the light level: `on`, `off`, `unavailable` and `pressed_down`. Inside one level the order is: dark state, dark base, light state, light base. A dark block may hold `states`, and a state holds sections, as in the light level.
110. **Where the screen settings and the tile settings are (owner, 14 December):** the `dark-mode` block (mode, source) is set once per screen, in the general skin or in the layout layer. It is never in a tile skin or an instance. The dark values of a setting (colours, states) may be set in every level, including a tile skin. `background` may be set in the general skin, a tile skin, the layout layer and an instance (decisions 42 and 43).
111. **Icons per level (owner, 14 December):** `icons` (icon name to SVG path) may be set in the general skin, in a tile skin and in the layout layer. An icon that a layout changes is kept in the layout layer, not in each tile. An instance holds only the icon name in the key `icon-name` (decisions 96 and 134), never SVG data. The rule is the same at every level: a layer above can override what a layer below sets, and an icon is no exception.
112. **Overrides are direct keys (owner, 14 December):** every setting that a layer stores is an override of the layer below. That is the principle of the cascade. An instance writes its overrides as direct keys, the same as the layout layer (`tile`, `text`, `state`, `icon`, `content`, `controls`, `states`, `dark`, `background`, `icons`). There is no `overrides` block. Closes O18.
113. **Fields of special tiles are grouped in `special` (owner, 14 December):** the fields of a special tile (climate, media, camera, weather, haimage, text, image, clock, gauge and history) are grouped in one block `special` on the tile, not as flat keys. The key `type` stays a flat key on the tile (decisions 55 and 100). Inside `special` the keys are the field names of decisions 47, 48, 52 and 53, in kebab-case. This supersedes the flat-key rule of decision 55 and the wording of decision 100. A text tile names its text in `special`, so the key `text` does not clash with the section `text` (5.3). Gauge min and max are kept in `special` too (decision 53).
115. **Show is the only source for on and off (owner, 14 December):** the flags of `show` (`icon`, `text`, `state`, `switch`, `extras`, `frame`, `tile`) decide whether an element is part of the tile. The zone value is `primary` or `secondary` only; the value `hidden` is removed from every zone key (sections 4.1, 5.2, 5.3, 5.5, 6.2 and 9). The zone of an element is kept when it is switched off, so a list of elements (in the editor) shows the active elements in their zone, and the zone a switched-off element last had. Decisions 16 to 18, 93 and 95 keep their zone content, read with this rule: a `hidden` placement there is a switched-off element. The slider has no show flag; its place is set by `controls.slider.place` (decision 122).
117. **Zone order lists (owner, 14 December):** the element keys `zone` and `order` are removed. The order of an element is its place in the `order` list of its zone (section 6.2). The zone of an element is set by the `assigned` lists, which decision 120 adds. This decision is changed by decision 120 for the zone of an element. Decisions 94 and 95 are read with this: the default order is the default list of each zone. Decision 118 is withdrawn.
146. **System tile skins for special types (16 December):** the system skin has a tile skin per special type, named after the type and holding only `type`: `climate`, `media`, `camera`, `weather`, `haimage`, `gauge`, `history`, `text`, `image` and `clock`. An instance with `skin: clock` works with every skin; a skin may set its own tile skin of that name. A skin file may carry the App's save stamp `saved`; it is not a setting.
145. **Tile sizes (owner, 16 December):** in a layout a tile is at least 20 × 20 px (a special tile 80 × 80) and at most the canvas of that layout. In a skin a tile skin size is at least the same minimum and at most 1920 × 1080 px. This replaces the maximums of decisions 44 (960 × 960) and 45 (640 × 640); the minimums and default sizes stay.
144. **Special fields kept and dropped (owner, 16 December):** the clock tile gets `align` (`left`, `center`, `right`, default `center`) and the image tile gets `dark-invert` (true/false). Not part of format 2: climate min and max temperature and media on and volume (these are entity attributes), camera view mode, haimage `bg`, history refresh (decision 132), text tile font size, weight, line height (section `text`), capitals (decision 141) and template (decision 132), clock font size (section `state`).
143. **Icon per state (owner, 16 December):** a tile skin or an instance may hold `state-icons`, a mapping of Home Assistant state name to icon name, for example `state-icons: {on: mdi:lightbulb-on, off: mdi:lightbulb-off, open: mdi:door-open}`. The icon of the current state wins over `icon-name`; without one, `icon-name`, then the entity icon, then `mdi:lightbulb` (decisions 96 and 134). A higher level replaces a state's icon per state name.
142. **Editor settings (owner, 16 December):** settings that only the editor uses are in a block `editor`. On an instance: `editor: {lock, hidden, group}` (lock position and hidden in the editor are true/false, group is a name of at most 60 characters). On a layout: `editor: {grid: {columns, rows, size, squares, module}}` (whole numbers above 0, `squares` true/false). The viewer ignores the block. With these keys the editor stores layouts as format 2.
141. **No capitals key (owner, 16 December):** format 2 has no key for capitals (`text-transform`) in `text` or `state`. Text is shown as written.
140. **Tile background picture (owner, 16 December):** section `tile` has `background-image` (a picture file name or a `/dash/` path) and `background-fit` (`cover`, `contain`, `fill`, default `cover`). The picture lies on `background-color`. Like other tile values it may be set on every level and in states and dark.
139. **Dark page background (owner, 16 December):** `dark.background` is allowed on every level that has `dark`, with the same keys as `background` (`color`, `image`, `fit`, `opacity`). It is used while dark mode is on (decisions 42, 43 and 110).
138. **No sensor tile (owner, 16 December):** there is no tile type `sensor` or `binary`. A sensor or binary sensor is placed in a basic tile (`std_btn`, `std_ld`, `std_pt` or a named tile skin of those kinds), or a sensor in a `gauge` or `history` tile. The types `sensor` and `binary` are reported. A sensor without a value shows "—" as its state text.
137. **Fill colour (owner, 15 December):** `controls.color` also applies with `kind: fill`. The filled part of the zone or tile takes this colour; the rest keeps the zone or tile colour. Section 5.5 is read with this. An empty colour field is stored as `transparent`.
136. **State follows the name (owner, 16 December):** the system skin has no values for the `state` section. A state value that no level sets follows section `text`: the same font family, line height, letter spacing and colour, at 0.9 times the name size and normal weight (400). The cascade order is not changed: a tile skin value wins over a skin value in every state, because the tile skin is a higher level (decision 76). A skin without `assigned` lists uses the standard zone assignment of the system skin (decisions 16 to 18 and 121).
135. **Text and image tile keys (owner, 15 December):** a text tile has `special.content` (at most 2000 characters; the name `text` is the text section) and `special.align` (`left`, `center`, `right`). An image tile has `special.image` (a picture file name or a `/dash/` path), `special.fit` (`cover`, `contain`, `fill`), `special.grayscale` and `special.alt`. The text style comes from section `text`.
134. **Icon name key (owner, 15 December):** the icon name is stored in `icon-name`, on a tile skin or an instance, for example `icon-name: mdi:fan`. The key `icon` is always the icon section (size, colour, frame). A text under `icon` is reported. Decisions 96 and 111 are read with this. Climate `focus` is confirmed as `current` or `target` (decision 130).
133. **Legacy files (owner, 15 December):** a document that is not format 2 is reported as legacy. The editor and the viewer do not open, render or convert it. Decision 90 and item 6 of section 12 are read with this: there is no migration.
132. **Removed special fields (owner, 15 December):** camera `view-mode` (no live stream), history refresh (the App refreshes every 5 minutes), the text tile Jinja template (not built) and haimage `bg` (the tile background is used). Weather `days` is 1 to 5.
131. **New special fields (owner, 15 December):** history `chart` (`line`, `bar`, default `line`) and `time-axis` (true/false); gauge `warning-from` and `critical-from` (numbers, no default); clock `format` (`24h`, `12h`, default `24h`), `date` and `seconds` (true/false).
130. **Kebab-case field names (owner, 15 December):** the fields in `special` are kebab-case (`refresh`, `forecast-type`, `show-forecast`, `secondary-info`, `show-modes`, `dark-invert`). The editor's camelCase names are not part of the format. Climate `focus` is `current` or `target` (default `current`).
129. **Text styles, icons per state, Name and State on special tiles (owner, 15 December):** `special.text-styles.<part>` with `font-size`, `font-weight` and `color` styles a text that is neither Name nor State. Parts: `mode` and `small` (climate), `cond` (weather), `artist` (media), `date` (clock), `badge` (camera). `special.icons.<condition>` holds an icon name per weather condition. The name of a special tile follows section `text` and its main value follows section `state` (section 5.4).
128. **Slider drag (owner, 15 December):** `controls.slider.drag` is true or false (default false). With `true`, dragging the bar, the fill or the whole tile sets the brightness of a light (`turn_on` with `brightness_pct`) or the position of a cover (`set_cover_position`). This changes decision 102: the bar is display only unless `drag` is true.
127. **Corner radius in px or % (owner, 15 December):** `tile.border-radius` is px or %. A number without unit is px. 100% rounds to the middle of the shortest side: radius = percentage / 100 × (shortest side / 2). Above 100% counts as 100%.
126. **An element without an action list follows the tile (owner, 15 December):** an element (`icon`, `name`, `state`) in neither `activate` nor `popup` does what `tile` does when tapped. An element in a list wins for its own area. This changes decision 123, which said such an element does nothing. The format 1 tap behaviour (`tapAction` with `more-info` or `none`) is withdrawn.
125. **Visual feedback is a block (owner, 14 December):** `actions.feedback.visual` is a block with two keys. `enable` is `true` or `false`, the same as `haptic` and `audio`. `pressed` is one colour value with alpha (`#RRGGBBAA`, `rgba()` or a named colour), the same kind of value as the other colour keys in the properties column. There is no separate opacity key. `pressed` is the highlight colour shown while the tile is pressed. `pressed` may be set only in the general skin and in the layout layer; a tile skin or an instance that sets it is reported (owner, 14 December). The other keys of `visual` and of `feedback` may be set on every layer. Decision 123 is read with this: `visual` is no longer a plain boolean.
124. **Main switch for actions (owner, 14 December):** `actions.enable` is `true` or `false`. With `false` the tile does nothing on a tap: no activation, no popup and no feedback. It overrides the layer above, the same as the other keys of `actions`. Feedback is part of `actions`, so `false` also turns the feedback off (owner, 14 December). The feedback stays three booleans (`haptic`, `audio`, `visual`), not a list, because booleans inherit better between layers (owner, 14 December). Decision 123 is read with this.
123. **Actions: two lists and feedback (owner, 14 December):** the section `actions` has the keys `activate` and `popup`, each a list of one or more of `tile`, `icon`, `name` and `state`, and `feedback`. An element is in at most one of the two lists. A list may be empty. An element in neither list does nothing when tapped (changed by decision 126: it follows the tile). The keys `icon` and `name` with the values `toggle`, `popup` and `none` are withdrawn, and so is the value `none` (decisions 69, 97 and 114 are read with this). `feedback` is part of `actions` and holds `haptic`, `audio` and `visual`, each `true` or `false`. `true` is on. `false` is off, and it overrides the layer above. In the system skin all three are `true`. The defaults are `activate: [icon]` and `popup: [name]`.
122. **The slider replaces the sliders section (owner, 14 December):** the element `slider` is nested under `controls`, as `controls.slider.place`. Its place is `off`, `tile` or `zone` (default `off`, decision 39). `slider` is an element of the zone lists (`icon`, `text`, `state`, `slider`), and it has no show flag. `slider` is shown in its zone when it is assigned there and its place is `zone`. `icon`, `text` and `state` are shown when their show flag is `true`. The bar is drawn where the slider is placed, so it has no place of its own. The bar keeps `kind` (`tool` or `fill`), `width` for `tool`, and the other keys of section 5.5. The `sliders` section is withdrawn: its settings are the attribute table of section 5.4. The `controls` show flag of decision 116 is withdrawn. Decisions 89, 99 and 116 are read with this decision.
121. **Every element is in one zone (owner, 14 December):** the `assigned` lists of both zones together hold every element exactly once, shown or not. The show flag alone decides whether an element is shown. A switched-off element keeps its zone and its place in `order`. This keeps decisions 118 and 120 for `order` and replaces the placement rule of decision 119. An element in neither `assigned` list is reported and placed in `primary`.
120. **Zone order and assigned lists (owner, 14 December):** each zone has an `order` list with all four elements, and an `assigned` list with the elements last assigned to that zone. The `order` is always complete. The `assigned` lists do not overlap. The show flags decide whether an element is shown. This replaces the single-list model of decision 117 and the placement rule of decision 119, which are read as: an element outside the `assigned` lists is shown in `primary`, at its place in the `order` of `primary`.
119. **Element without a list (owner, 14 December), withdrawn by decision 121:** an element in neither `assigned` list is now reported and placed in `primary`, as decision 121 says.
118. **Withdrawn (owner, 14 December):** the `order` list keeps the place of every element, shown or not. A switched-off element keeps its place in the `order` list and is not sorted by a fixed preference. The validator checks that an element is in at most one `assigned` list (120, 121).
116. **The controls element has a show flag (owner, 14 December), withdrawn by decision 122:** the controls flag is no longer a show flag. Its on and off state is the slider's place (decision 122).
114. **Actions are a section, also at layout level (owner, 14 December):** the tap actions of decision 69 are the section `actions`, with the keys `icon` and `name` (values `toggle`, `popup` or `none`). The section replaces the key `tap-action` in every place. It can be set in the general skin, in a tile skin, in the layout layer (`layout`) and on an instance. A value in a layer is the default for all tiles below it, and a tile overrides it (decisions 106 and 112). The default when no layer sets it is `icon: toggle` and `name: popup` (decision 69). Decision 97 is read with this name: `actions.name: none`.
105. **System skin from the defaults (owner, 12 December):** the system skin is built from every default value in this document: the sizes (decisions 14, 44, 45 and 93), the zone defaults (decisions 16 to 18, 93 and 95), the Home Assistant state colours (section 14.4, decision 54), the icon set (decision 96) and the tile skins of the standard tiles. Every setting has a value in it (decision 11). The owner builds a skin in the app. That skin is the basis for the next revision of the system skin, and it is checked against these defaults before the revision is published.
97. **Tap to open the popup (owner, 12 December):** there is no `popup` key on the instance. To stop a tap from opening the popup, the editor writes `actions.name: none` (decision 69). The editor shows the switch "Popup on tap" for every entity tile, the basic and the special tiles included. The same rule applies to every tile.
98. **Hide the whole tile (owner, 12 December):** the flag `show.tile` on an instance is `true` or `false`, default `true`. With `false` the tile is not built and takes no space, the same as switching off all its elements. Any other value is reported and ignored (decision 10). The editor writes it from the switch "Hide tile", which is stored inverted: switch on means `show.tile: false`. A visibility per state is not part of this decision and stays open as an open point.
19. **Zone split:** `zones.primary.split` is the share of the primary zone in the whole tile: the width for a landscape tile, the height for a portrait tile. The value is a percentage. The secondary zone takes the rest. The split is set per standard tile. Default for landscape: 38.1%, which is 160 px of 420 px. Default for portrait: 50%.
20. **Dark wins over state (O7):** in dark mode, a dark value of a setting wins over a state value of that setting. A state value applies in light mode, and for settings that have no dark value.
21. **Skin zones (O9):** superseded by decision 41. Zone split and zone alignment are not set in the skin.
22. **Sliders on tiles without sliders (O10):** a `sliders` block on a tile that has no sliders is ignored. It is not shown and not reported. The file keeps the block.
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
38. **Basic tile content (O6):** a basic tile (`button`, `landscape`, `portrait`) shows an icon, a name and a state. Its sliders section has properties per entity type: a light entity has brightness, a cover entity has position. More properties may follow later; that is not part of this version.
39. **Sliders (question on controls):** sliders are disabled by default. A `sliders` entry is ignored for every domain except light and cover, and also when a light or cover entity gives no usable control property. Ignored sliders are not rendered, so they do not change the tile's layout.
40. **Slider properties (decision 39):** the slider property is a Home Assistant state attribute. A light entity has `brightness` (0 to 255). A cover entity has `current_position` (0 to 100). A slider is usable when the entity carries that attribute, and the attribute's value is not `none` and not `unavailable`. The check runs in the viewer, which holds the entity states; the file format only names the attribute.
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
69. **Tap actions (question 4):** a tile has a `name` (the text shown for the tile) and a `actions` with two parts. `icon` is the action on tapping the icon: `toggle` switches the entity directly, the default. `name` is the action on tapping the name: `popup` opens the popup, the default. The values are `toggle`, `popup` and `none`. This matches the previous format.
70. **Canvas and layout skin (question 5):** the canvas of a layout is the size of the screen in whole px: `canvas: {width: 1920, height: 1080}`. A layout names its skin with `skin: <name>` and does not contain a copy of the skin (decision 10).
71. **Style and dark mode in the skin only (question 6):** `style` and `dark-mode` belong to the skin. A layout does not contain them, and the editor does not write them into a layout. One layout can be shown with many skins. Changed by decision 106 for `dark-mode` and `background`.
72. **Domain tiles become basic tiles (question on the handover):** an entity from any domain is placed on a basic tile (`button`, `landscape` or `portrait`), chosen first (decision 26). The old per-domain kinds, such as `light`, are not kept. The editor writes them as `button` with their entity.
73. **Two levels in a skin (designer and owner, 11 December):** a skin has a general skin and tile skins. The general skin holds the settings for all tiles: colours, dark-mode values and the look of special tiles. A tile skin is the set of differences from the general skin for one tile. A tile skin is named and belongs to the skin file. It replaces the standard-tile layer `types` of decision 4 as the layer of one tile.
74. **Instances (owner, 11 December):** a layout is a list of instances. An instance is a stamp of one tile skin: it refers to the tile skin by name. When a tile is placed, the instance takes the size of its tile skin (`width` and `height`) and stores its own position (`x`, `y`). Afterwards the instance keeps its own size and position. The user may move and resize an instance without limit (within the limits of decisions 44 and 45). Every other setting of a tile skin can be overridden on the instance. A later change to a tile skin does not change the size of instances that already exist. Decision 66 is changed in this part: size and position are stored on the instance, and the tile skin supplies only the size at placement.
75. **One tile skin per tile (owner, 11 December):** a tile skin is linked to one tile when the user makes it. Zone settings (split, alignment and zone background) may be stored in the tile skin. They then apply to that tile only, so they cannot change globally through the skin. This supersedes decisions 41 and 51 for tile skins: a skin may now set zone settings, per tile.
76. **Layer order (owner, 11 December):** system defaults, default skin (including default sizes per type, decision 14), general skin, tile skin, instance. The highest layer that sets a value wins. The state and dark rules of decisions 3 and 20 apply within every layer. The layout layer sits between the tile skin and the instance (decision 106).
77. **Standard tile skins are the keys (owner, 11 December):** the keys `std_btn`, `std_ld` and `std_pt` are the tile skins of the three basic tiles (button, landscape, portrait). Every skin has them, so every layout can use them. They replace the `types` block of decision 1. Each one holds the default size of its basic tile, as decision 14 sets. A user makes further tile skins by name, for example from a copy of a standard tile skin. Decision 2 is changed accordingly: the three standard keys are tile skins, not types.
78. **Skin switch (owner, 11 December):** a layout is linked to one skin. Switching the skin changes every instance that does not override that setting. Overrides on instances are kept.
79. **Fallback chain (owner, 11 December):** a setting that a tile skin does not set falls back to the skin, and then to the system skin. The system skin is the ultimate fallback and is always present in the app. The basic skin is not a fallback layer.
80. **Tile skin for every tile (owner, 11 December):** every tile has its own tile skin, including the special tiles. A tile skin stores only the differences from the skin that are not already in the skin. Every setting that can be set globally in a skin can be overridden in the tile skin.
81. **Creating a skin (owner, 11 December):** a new skin starts from one of the built-in skins (modernist, classic, squares, circles and others), from the basic skin, or from the system skin. Decision 9 is superseded in this part.
82. **System skin (owner, 11 December):** the system skin is built into the app and cannot be deleted. It holds every setting, and a tile skin spec for every tile. It is the source for a new empty skin. It replaces the system defaults of decision 4 as the lowest layer.
83. **Basic skin (owner, 11 December):** the basic skin is a copy of the system skin that the user can edit and delete. It is an ordinary skin, not a fallback layer.
84. **Built-in skins are editable (owner, 11 December):** the built-in skins (modernist, classic, squares, circles and others) may be edited and changed, like any skin. This restores an earlier agreement that had been lost.
85. **Repair from the system skin (owner, 11 December):** when a tile skin is corrupt, the corrupt part is taken from the system skin where the system skin has that tile skin, as far as possible. A tile skin name that the system skin does not hold (a tile skin the user made) cannot be repaired this way, and the viewer reports it. This answers O9 in part: a missing tile skin is repaired from the system skin under the same rule.
86. **Unknown items are reported and skipped (owner, 11 December):** a skin or tile skin that the app does not recognise is reported and skipped when the skin is built. An instance that uses an unknown tile skin is skipped; the rest of the layout loads. On (auto)save, the layout offers to remove the unknown instances.
87. **File shape of a skin (owner, 12 December):** a skin file has a `general` block for the settings of all tiles, a `tile-skins` block with one named block per tile skin, and a `format: 2` marker. The split of a zone is written as a number in percent (`split: 38.1`, `split: 50`), without a unit. Decision 19 is definitive. Section 8.1 gives the example.
88. **Shape of an instance (owner, 12 December):** when an instance is created, the only values written on it are `width` and `height`, taken from its tile skin. Its position `x` and `y` is placed with it. Every change made afterwards is written into the instance. Section 8.4 gives the example.
89. **Controls element (owner, 12 December):** the element that draws a bar or fill from the entity's brightness is named `controls`. The interactive sliders of decisions 39 and 40 are named `sliders`. For now the `controls` element has the bar only; more visuals may follow.
90. **No legacy `type` key (owner, 12 December):** the key `type` (`tool`, `tile`, `zone`) is not part of format 2. Files in format 1 are converted at migration, not kept in the format.
91. **No brightness, nothing drawn (owner, 12 December):** when an entity has no brightness, the controls element is not drawn. The editor's fallback of 50% is removed.
92. **Controls element belongs to format 2 (owner, 12 December):** the controls element is part of the format 2 skin (`format: 2`), not of format 1.

### 14.2 Open points

- **O4. Default zone alignment** per standard tile. Decided: button (16), portrait (17), landscape (18) and zone splits (19). Nothing open.
- **O5. Home Assistant standard colours** per domain and state, for the default skin. Closed: version 2026.12, see 14.4 and decision 54.
- **O6. Content field defaults** per standard tile, and the fields per domain. Basic tiles: decided, icon, name and state, plus the controls properties of light (brightness) and cover (position) (decision 38). Special tiles: decisions 34 and 35.

- ~~**O12. Default order inside zones.**~~ Closed by decision 95.
- **O13. Fallback icon per Home Assistant domain.** Decision 96 falls back to `mdi:lightbulb` for every entity. Open: choose a fallback icon per domain (for example `light`, `switch`, `climate`) to use before `mdi:lightbulb`.
- ~~**O14. Popups for basic tiles.**~~ Closed by decision 103.
- ~~**O15. Slider operation.**~~ Closed by decision 104.
- ~~**O16. Key name of the layout layer.**~~ Closed by decision 106: the key is `layout`.
- ~~**O17. Placement of `dark-mode` and `background` in the layout layer.**~~ Closed by decision 106: both sit at the same level as `tile`.
- ~~**O18. Shape of the overrides on an instance.**~~ Closed by decision 112: the sections are written directly on the instance.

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

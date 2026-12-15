# DASH format 2: zones, order and state

Status: 14 December. Agreed with the owner. The spec is `docs/FILE-FORMAT.md` (decisions 115 to 122).
Where this file and the spec differ, the spec wins. The editor is not built on this structure yet.

## Principle

Per tile or tile skin there are two things that are kept apart:

- **Zone layout:** in which zone each element is assigned, and its order inside the zone.
- **State:** whether an element is on or off, and where the slider is placed (`off`, `tile` or `zone`).

The state says nothing about the zone. A switched-off element stays in the zone layout.

## Zones

There are two zones, `primary` and `secondary`. Each zone has two lists (decisions 120 and 121):

- `order`: all four elements, always, in their order inside that zone.
- `assigned`: the elements last assigned to this zone, shown or not. It is only the memory of the
  last zone. Together, the two `assigned` lists hold every element exactly once.

```yaml
zones:
  primary:
    order: [icon, text, state, slider]
    assigned: [icon]
  secondary:
    order: [icon, text, state, slider]
    assigned: [text, state, slider]
```

- An element never leaves `order`, also when it is switched off.
- An element moved to the other zone keeps its place in both `order` lists. Moving it back puts it in its former place.
- An element in neither `assigned` list is placed in `primary` (decision 121).

## Elements

| Element | State | Where the state is stored |
|---|---|---|
| `icon` | on or off (show flag) | `show.icon` |
| `text` (the name) | on or off (show flag) | `show.text` |
| `state` | on or off (show flag) | `show.state` |
| `slider` | `off`, `tile` or `zone` | `controls.slider.place` |

- `slider` replaces the old `controls` element as the interactive element (decision 122).
- `controls` is the layer around the slider. It holds the bar (`kind`, `width` for `tool`, `edge`,
  `direction`, `size`, `autoscale`, `color`, `align-x`, `align-y`). The bar has no place of its own:
  it is drawn where the slider is placed.
- The `sliders` section is withdrawn. Its attribute ranges (`brightness` 0 to 255, `current_position`
  0 to 100) are fixed in section 5.4 of the spec.
- The slider has no show flag. Its default place is `off` (decision 39).

## When an element is shown

- `icon`, `text`, `state`: shown in its zone when it is assigned there and its show flag is `true`.
- `slider`: shown in its zone when it is assigned there and its place is `zone`.
- `slider` with place `tile`: the bar runs along the edge of the whole tile, outside the zones.
- An element that is not shown is not built. It stays in `assigned` and `order`.

## Editor behaviour

Chips in the drawers:

- A chip in its own drawer switches the state: the show flag for `icon`, `text` and `state`;
  `slider` goes to place `off`.
- A chip in the other drawer moves the element: `assigned` moves to that zone, and the show flag is
  set to `true` (`icon`, `text`, `state`) or the place becomes `zone` (`slider`).

Dragging:

- Inside a drawer, only the `order` of that zone changes.
- To the other drawer, only `assigned` changes. The positions in both `order` lists stay.
- Dropped outside the tile: the state goes off. The zone and the place are kept. For `slider` the
  place becomes `off`.

ZONES section:

- It can set the same states as the chips: show flags for `icon`, `text` and `state`, and the place
  for `slider`.
- It does not change the order.

The chip for the controls element is renamed `slider`. The drawers show `icon`, `text`, `state` and `slider`.

## Differences from the old structure

- `zone: hidden` no longer exists. Off is a state, not a zone.
- The `order` key per element is removed. The order is in `order` per zone.
- The `zone` key per element is removed. The zone is in `assigned`.
- The `sliders` section (plural, with zone values Off, Primary, Secondary, Hidden) is removed. The element is `slider`, and its state is `place`.
- The show flag `controls` (decision 116) is removed.

## Open for the developer

- The editor still reads and writes `zone` and `order` per element, and the `orders` key per zone
  (for example `icon.orders.primary`). It must move to `order` and `assigned` per zone.
- The drawers, drag and drop and the canvas order must follow the two lists.
- The SLIDERS section of the right column is created but not added to the section list.
- The viewer reads format 2 (viewer 43), with `controls.slider.place`, `drag` and the bar placement.

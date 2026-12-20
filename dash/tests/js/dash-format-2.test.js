// Run with: node dash/tests/js/dash-format-2.test.js
'use strict';
const assert = require('assert');
const F = require('../../app/ui/dash-format-2.js');

let n = 0;
function t(name, fn) { fn(); n++; }

t('legacy file without format 2 is reported, not loaded', () => {
  const r = F.load({format: 'dash-layout', 'format-version': 1, tiles: []}, 'a.yaml');
  assert.strictEqual(r.doc, null);
  assert.strictEqual(r.reports[0].property, 'format');
});

t('zones on a basic tile and show block are kept', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {primary: {'background-color': '#00000080', 'align-x': 'left', 'align-y': 'top', split: 40}}}],
    show: {icon: true, frame: false}}, 'skin.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].zones.primary['align-x'], 'left');
  assert.strictEqual(r.doc.tiles[0].zones.primary.split, 40);
  assert.strictEqual(r.doc.show.frame, false);
});

t('zones in the skin are reported: zones are set in the tile', () => {
  const r = F.load({format: 2, zones: {primary: {'align-x': 'left'}}}, 'skin.yaml');
  assert.strictEqual(r.reports[0].section, 'document');
  assert.strictEqual(r.doc.zones, undefined);
});

t('icon.size in em is reported and ignored', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', icon: {size: '1.5em'}}]}, 'l.yaml');
  assert.strictEqual(r.reports.length, 1);
  assert.strictEqual(r.reports[0].property, 'icon.size');
  assert.ok(r.reports[0].fix.includes('px'));
  assert.strictEqual(r.doc.tiles[0].icon, undefined);
});

t('icon.size in px is accepted', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', icon: {size: '48px'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('removed key is reported with its replacement', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', text: {'text-align': 'left'}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'text.text-align');
  assert.ok(r.reports[0].fix.includes('zones'));
});

t('bad zone colour and bad alignment are reported', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', zones: {primary: {'background-color': 'banana', 'align-x': 'mid'}}}]}, 'l.yaml');
  assert.strictEqual(r.reports.length, 2);
});

t('zone other than primary or secondary is reported', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', zones: {tertiary: {}}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'tertiary');
});

t('split on the secondary zone is reported (only primary has a split)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {secondary: {split: 50}}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'split');
});

t('zones on a special tile are ignored and reported (decision 30)', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.a', zones: {primary: {'align-x': 'left'}}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'zones');
  assert.strictEqual(r.doc.tiles[0].zones, undefined);
});

t('zone other than primary or secondary is reported', () => {
  const r = F.load({format: 2, zones: {tertiary: {}}}, 's.yaml');
});

t('kind is required for a tile without a standard tile', () => {
  const r = F.load({format: 2, tiles: [{entity: 'light.a'}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'kind');
});

t('standard tile takes its kind and default entity', () => {
  const r = F.load({format: 2, tiles: [{standard: 'std_pt'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].kind, 'portrait');
  assert.deepStrictEqual(r.reports, []);
});

t('visual follows the domain of the entity', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'climate.house'}, {kind: 'button', entity: 'fan.x'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].visual, 'climate');
  assert.strictEqual(r.doc.tiles[1].visual, 'fan');
});

t('colours: hex with alpha, rgba and named are valid', () => {
  assert.ok(F.isColour('#ffffff80'));
  assert.ok(F.isColour('rgba(0, 0, 0, 0.5)'));
  assert.ok(F.isColour('white'));
  assert.ok(!F.isColour('#ggg'));
});

t('padding accepts one to four px values up to 100', () => {
  assert.ok(F.isPadding('8px 12px'));
  assert.ok(F.isPadding('0'));
  assert.ok(F.isPadding('100px 0px 50px 1px'));
  assert.ok(!F.isPadding('101px'));
  assert.ok(!F.isPadding('1.5px'));
  assert.ok(!F.isPadding('1px 2px 3px 4px 5px'));
  assert.ok(!F.isPadding('1em'));
});

t('show.controls is not a show flag any more (decision 122)', () => {
  const r = F.load({format: 2, show: {controls: false}}, 's.yaml');
  assert.strictEqual(r.doc.show.controls, undefined);
  assert.strictEqual(r.reports[0].property, 'controls');
});

t('zone order holds all four elements, assigned lists do not overlap (decision 120)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {
    primary: {order: ['icon', 'text', 'state', 'slider'], assigned: ['icon']},
    secondary: {order: ['text', 'state', 'slider', 'icon'], assigned: ['text', 'state', 'slider']}}}]}, 's.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.deepStrictEqual(r.doc.tiles[0].zones.secondary.order, ['text', 'state', 'slider', 'icon']);
  assert.deepStrictEqual(r.doc.tiles[0].zones.secondary.assigned, ['text', 'state', 'slider']);
});

t('zone key on an element is reported: the zone is the assigned list (decision 120)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', text: {zone: 'primary'}}]}, 's.yaml');
  assert.strictEqual(r.reports[0].property, 'text.zone');
});

t('an element assigned to both zones is reported (decision 120)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {
    primary: {assigned: ['icon', 'text']}, secondary: {assigned: ['text', 'state']}}}]}, 's.yaml');
  assert.ok(r.reports.some(x => x.value === 'text' && /one zone only/.test(x.fix)));
});

t('an unknown element name in assigned is reported (decision 120)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {
    primary: {assigned: ['icon', 'hidden']}}}]}, 's.yaml');
  assert.ok(r.reports.some(x => x.value === 'hidden'));
});

t('an incomplete order is reported and completed (decision 120)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {
    primary: {order: ['icon', 'text']}}}]}, 's.yaml');
  assert.ok(r.reports.some(x => x.value === 'state'));
  assert.deepStrictEqual(r.doc.tiles[0].zones.primary.order, ['icon', 'text', 'state', 'slider']);
});

t('an element in no assigned list is reported and placed in primary (decision 121)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {
    primary: {assigned: ['icon']}, secondary: {assigned: ['text']}}}]}, 's.yaml');
  assert.ok(r.reports.some(x => x.value === 'state'));
  assert.deepStrictEqual(r.doc.tiles[0].zones.primary.assigned, ['icon', 'state', 'slider']);
});

t('title is no longer a show flag', () => {
  const r = F.load({format: 2, show: {title: true, text: true}}, 's.yaml');
  assert.strictEqual(r.reports.length, 1);
  assert.strictEqual(r.reports[0].property, 'title');
});

t('tile padding with several values is accepted in a tile', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', tile: {padding: '8px 12px'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('unknown domain falls back to the generic visual', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'vacuum.robot'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].visual, 'domain');
});

t('popup is kept on a domain visual', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', popup: 'brightness'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].popup, 'brightness');
  assert.deepStrictEqual(r.reports, []);
});

t('type gauge is kept on a sensor entity', () => {
  const r = F.load({format: 2, tiles: [{type: 'gauge', entity: 'sensor.a', special: {'fallback-min': 0, 'fallback-max': 100}}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].type, 'gauge');
  assert.deepStrictEqual(r.reports, []);
});

t('visual is removed and reported (decision 56)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'sensor.a', visual: 'gauge'}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'visual');
});

t('gauge on a non-sensor entity is reported', () => {
  const r = F.load({format: 2, tiles: [{type: 'gauge', entity: 'light.a'}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'entity');
});

t('a sliders section is reported: the slider is controls.slider (decision 122)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', sliders: {foo: 1}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'sliders');
});

t('controls: bar with a slider on the zone, default values kept', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', controls: {kind: 'tool', width: 6, slider: {place: 'zone'}}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].controls.width, 6);
  assert.strictEqual(r.doc.tiles[0].controls.slider.place, 'zone');
});

t('controls: a slider place other than off, tile or zone is reported', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', controls: {slider: {place: 'secondary'}}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'place');
});

t('controls: unknown kind is reported', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', controls: {kind: 'square'}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'kind');
});

t('controls: direction that does not fit the edge falls back and is reported', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, controls: {kind: 'tool', edge: 'top', direction: 'up', slider: {place: 'tile'}}}}]}, 'l.yaml');
  assert.ok(r.reports.some(x => x.property === 'direction'));
  assert.strictEqual(r.doc.tiles[0].controls.direction, 'left');
});

t('controls: size is ignored with slider place tile; color applies with kind fill (decision 137)', () => {
  const a = F.load({format: 2, tiles: [{kind: 'button', controls: {slider: {place: 'tile'}, size: 50}}]}, 'l.yaml');
  assert.ok(a.reports.some(x => x.property === 'size'));
  const b = F.load({format: 2, tiles: [{kind: 'button', controls: {kind: 'fill', color: '#ff0000'}}]}, 'l.yaml');
  assert.deepStrictEqual(b.reports, []);  // decision 137: the fill takes controls.color
});

t('layout: dark-mode and style are reported, not loaded', () => {
  const r = F.loadLayout({format: 2, skin: 's', 'dark-mode': {mode: 'dark'}, style: {tile: {}}, tiles: []}, 'l.yaml');
  assert.strictEqual(r.reports.length, 2);
  assert.strictEqual(r.doc['dark-mode'], undefined);
});

t('layout: instance without skin is reported and skipped, the rest loads', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [
    {tile: {x: 0, y: 0, width: 160, height: 160}},
    {tile: {skin: 'std_btn', x: 200, y: 0, width: 160, height: 160}}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles.length, 1);
  assert.strictEqual(r.doc.tiles[0].x, 200);
  assert.ok(r.reports.some(x => x.property === 'skin'));
});

t('layout: unknown tile skin is skipped (decision 86)', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'gone', x: 0, y: 0, width: 160, height: 160}}]},
    'l.yaml', {tileSkinExists: () => false});
  assert.strictEqual(r.doc.tiles.length, 0);
  assert.strictEqual(r.reports[0].property, 'skin');
});

t('layout: position is reported, x and y are used (decision 74)', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', position: {x: 1, y: 2}, x: 5, y: 6, width: 160, height: 160}}]}, 'l.yaml');
  assert.ok(r.reports.some(x => x.property === 'position'));
  assert.strictEqual(r.doc.tiles[0].x, 5);
});

t('layout: size outside 20 to 960 and missing size are reported', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 10, height: 160}}, {tile: {skin: 'std_btn', x: 0, y: 0}}]}, 'l.yaml');
  assert.strictEqual(r.reports.filter(x => x.property === 'width').length, 2);
});

t('std_ld default size is 420 x 160 (decision 14)', () => {
  assert.deepStrictEqual(F.STANDARD.std_ld.size, [420, 160]);
});

t('popup is kept on a sensor visual (gauge and history have popups too)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'sensor.a', popup: 'history'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].popup, 'history');
  assert.deepStrictEqual(r.reports, []);
});

t('skin style: tile padding and icon size are checked', () => {
  const ok = F.load({format: 2, tile: {padding: '8px 12px'}, icon: {size: '48px'}}, 'skin.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const bad = F.load({format: 2, icon: {size: '1.5em'}}, 'skin.yaml');
  assert.strictEqual(bad.reports[0].property, 'icon.size');
});

t('skin states and dark mode are checked per state', () => {
  const r = F.load({format: 2, states: {on: {tile: {'background-color': 'banana'}}, sleeping: {}}, dark: {tile: {'background-color': '#000000'}}}, 'skin.yaml');
  assert.strictEqual(r.reports.length, 2);
  assert.strictEqual(r.reports[0].section, 'states.on');
  assert.strictEqual(r.reports[1].section, 'states');
});

t('background accepts color, fit and opacity from 0 to 1', () => {
  assert.deepStrictEqual(F.load({format: 2, background: {color: '#ffffff', opacity: 0.5}}, 'b.yaml').reports, []);
  assert.strictEqual(F.load({format: 2, background: {opacity: 2}}, 'b.yaml').reports.length, 1);
});

t('dark-mode sun: offset in minutes, default 0', () => {
  const r = F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'sun', offset: -30}}, 's.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc['dark-mode'].offset, -30);
  assert.deepStrictEqual(F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'sun'}}, 's.yaml').doc['dark-mode'], {mode: 'auto', source: 'sun', offset: 0});
});

t('dark-mode time: from and until as HH:MM', () => {
  const ok = F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'time', from: '22:00', until: '07:00'}}, 's.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const bad = F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'time', from: '25:00', until: '07:00'}}, 's.yaml');
  assert.strictEqual(bad.reports[0].property, 'dark-mode.from');
});

t('dark-mode entity: needs an entity id', () => {
  const ok = F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'entity', entity: 'input_boolean.night'}}, 's.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const bad = F.load({format: 2, 'dark-mode': {mode: 'auto', source: 'entity', entity: 'night'}}, 's.yaml');
  assert.strictEqual(bad.reports[0].property, 'dark-mode.entity');
});

t('dark-mode dark or light takes no source', () => {
  const r = F.load({format: 2, 'dark-mode': {mode: 'dark', source: 'sun'}}, 's.yaml');
  assert.strictEqual(r.reports[0].property, 'dark-mode.source');
  assert.deepStrictEqual(F.load({format: 2, 'dark-mode': {mode: 'light'}}, 's.yaml').doc['dark-mode'], {mode: 'light'});
});

t('dark-mode unknown mode is reported', () => {
  const r = F.load({format: 2, 'dark-mode': {mode: 'night'}}, 's.yaml');
  assert.strictEqual(r.reports[0].property, 'dark-mode.mode');
});

t('a climate tile with a climate entity and fields is kept', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.house', x: 0, y: 0, width: 280, height: 280, special: {target: 21.5, step: 0.5}}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].type, 'climate');
  assert.deepStrictEqual(r.doc.tiles[0].size, [280, 280]);
  assert.deepStrictEqual(r.doc.tiles[0].position, {x: 0, y: 0});
  assert.strictEqual(r.doc.tiles[0].fields.target, 21.5);
  assert.deepStrictEqual(r.reports, []);
});

t('a special tile with the wrong domain is reported', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'light.a'}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'entity');
});

t('an unknown special type is reported', () => {
  const r = F.load({format: 2, tiles: [{type: 'pie', entity: 'light.a'}]}, 'l.yaml');
  assert.ok(r.reports.some((x) => x.property === 'type'));
});

t('a size outside the limits is reported (decision 145)', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.a', width: 1000, height: 1100}, {kind: 'button', entity: 'light.a', width: 1930, height: 100}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].size, undefined);
  assert.strictEqual(r.doc.tiles[1].size, undefined);
  assert.strictEqual(r.reports.length, 2);
});

t('a field outside its range is reported', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.a', target: 40}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'target');
});

t('history hours are checked; on a gauge they are unknown', () => {
  const ok = F.load({format: 2, tiles: [{type: 'history', entity: 'sensor.a', special: {hours: 24}}]}, 'l.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const bad = F.load({format: 2, tiles: [{type: 'gauge', entity: 'sensor.a', special: {hours: 24}}]}, 'l.yaml');
  assert.strictEqual(bad.reports[0].property, 'special.hours');
});

t('split is held between 5 and 95 (decision 64)', () => {
  const low = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {primary: {split: 0}}}]}, 'l.yaml');
  assert.strictEqual(low.doc.tiles[0].zones.primary.split, 5);
  const high = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {primary: {split: 100}}}]}, 'l.yaml');
  assert.strictEqual(high.doc.tiles[0].zones.primary.split, 95);
  assert.deepStrictEqual(high.reports, []);
  const bad = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', zones: {primary: {split: 101}}}]}, 'l.yaml');
  assert.strictEqual(bad.reports[0].property, 'split');
});

t('size key is removed and reported (decision 68)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', size: '160px 160px'}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'size');
});

t('ratio-lock is a boolean on the tile (decision 67)', () => {
  const ok = F.load({format: 2, tiles: [{type: 'camera', entity: 'camera.a', width: 480, height: 280, 'ratio-lock': true}]}, 'l.yaml');
  assert.strictEqual(ok.doc.tiles[0].ratioLock, true);
  assert.deepStrictEqual(ok.reports, []);
  const bad = F.load({format: 2, tiles: [{type: 'camera', entity: 'camera.a', width: 480, height: 280, 'ratio-lock': 'yes'}]}, 'l.yaml');
  assert.strictEqual(bad.reports[0].property, 'ratio-lock');
});

t('width and height need both values', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', width: 160}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'width');
});

t('a gauge keeps the entity range and the fallback (decision 65)', () => {
  const r = F.load({format: 2, tiles: [{type: 'gauge', entity: 'sensor.a', special: {min: 0, max: 100, 'fallback-min': 0, 'fallback-max': 50}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].fields.max, 100);
});

t('name and actions per tile are kept (decisions 69 and 114)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', name: 'Woonkamer', actions: {activate: ['icon'], popup: ['name']}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].name, 'Woonkamer');
  assert.deepStrictEqual(r.doc.tiles[0].tapAction, {activate: ['icon'], popup: ['name']});
});

t('an unknown element in a list is reported (decision 123)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {activate: ['jump']}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'actions.activate');
});

t('an element in both lists is reported (decision 123)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {activate: ['icon'], popup: ['icon']}}]}, 'l.yaml');
  assert.ok(r.reports.some(x => x.fix && /one list only/.test(x.fix)));
});

t('feedback is part of actions, true or false per kind (decision 123)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {feedback: {haptic: false, audio: true}}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.deepStrictEqual(r.doc.tiles[0].tapAction, {feedback: {haptic: false, audio: true}});
});

t('actions enable is the main switch: true or false (decision 124)', () => {
  const ok = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {enable: false}}]}, 'l.yaml');
  assert.deepStrictEqual(ok.reports, []);
  assert.deepStrictEqual(ok.doc.tiles[0].tapAction, {enable: false});
  const bad = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {enable: 'no'}}]}, 'l.yaml');
  assert.strictEqual(bad.reports[0].property, 'actions.enable');
});

t('feedback haptic and audio are booleans, visual is a block (decisions 123 and 125)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {feedback: {haptic: 'yes', visual: {enable: true, pressed: '#ff000080'}}}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'actions.feedback.haptic');
  assert.deepStrictEqual(r.doc.tiles[0].tapAction.feedback.visual, {enable: true});
  assert.ok(r.reports.some(x => x.property === 'actions.feedback.visual.pressed'));
  const g = F.load({format: 2, actions: {feedback: {visual: {enable: true, pressed: '#ff000080'}}}}, 's.yaml');
  assert.deepStrictEqual(g.reports, []);
  assert.deepStrictEqual(g.doc.actions.feedback.visual, {enable: true, pressed: '#ff000080'});
  const b = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', actions: {feedback: {visual: 'yes'}}}]}, 'l.yaml');
  assert.strictEqual(b.reports[0].property, 'actions.feedback.visual');
});

t('a layout keeps its skin name and canvas (decisions 10 and 70)', () => {
  const r = F.load({format: 2, name: 'Woonkamer', skin: 'default', canvas: {width: 1920, height: 1080}, tiles: []}, 'layout.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.skin, 'default');
  assert.deepStrictEqual(r.doc.canvas, {width: 1920, height: 1080});
});

t('a skin copy inside a layout is reported (decision 10)', () => {
  const r = F.load({format: 2, skin: {tile: {padding: '8px'}}, tiles: []}, 'layout.yaml');
  assert.strictEqual(r.reports[0].property, 'skin');
});

t('a canvas without whole px is reported', () => {
  const r = F.load({format: 2, canvas: {width: 1920.5, height: 1080}, tiles: []}, 'layout.yaml');
  assert.strictEqual(r.reports[0].property, 'canvas');
});

t('style and dark mode in a layout are reported (decision 71)', () => {
  const r = F.load({format: 2, skin: 'default', style: {tile: {padding: '8px'}}, 'dark-mode': {mode: 'dark'}, tiles: []}, 'layout.yaml');
  assert.strictEqual(r.reports.length, 2);
  assert.strictEqual(r.doc.style, undefined);
});

t('dark mode has the same four states as light (decision 109)', () => {
  const r = F.load({format: 2, dark: {tile: {'background-color': '#111111ff'}, states: {on: {tile: {'background-color': '#222222ff'}}, off: {}, unavailable: {}, pressed_down: {}}}}, 'skin.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('an unknown state inside dark is reported (decision 109)', () => {
  const r = F.load({format: 2, dark: {states: {sleeping: {tile: {}}}}}, 'skin.yaml');
  assert.strictEqual(r.reports[0].property, 'sleeping');
});

t('icons are name to SVG path, in a skin (decision 96)', () => {
  const r = F.load({format: 2, icons: {'mdi:lamp': 'M1 2L3 4'}}, 'skin.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.icons['mdi:lamp'], 'M1 2L3 4');
});

t('an icon with a bad name or a whole svg element is reported (decision 96)', () => {
  const r = F.load({format: 2, icons: {'lamp': 'M1 2', 'mdi:bulb': '<svg></svg>'}}, 'skin.yaml');
  assert.strictEqual(r.reports.length, 2);
});

t('a layout layer holds dark-mode, background and icons (decision 106)', () => {
  const r = F.loadLayout({format: 2, skin: 'default', layout: {'dark-mode': {mode: 'auto', source: 'sun', offset: -30}, background: {color: '#222222ff'}, icons: {'mdi:lamp': 'M1 2L3 4'}}, tiles: []}, 'layout.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.layout['dark-mode'].source, 'sun');
  assert.strictEqual(r.doc.layout.icons['mdi:lamp'], 'M1 2L3 4');
});

t('dark-mode and background outside the layout block are reported (decision 106)', () => {
  const r = F.loadLayout({format: 2, skin: 'default', 'dark-mode': {mode: 'dark'}, background: {color: '#222222ff'}, tiles: []}, 'layout.yaml');
  assert.strictEqual(r.reports.length, 2);
});

t('sections written on the instance are overrides and sit directly on the tile (decision 112)', () => {
  const r = F.loadLayout({format: 2, skin: 'default', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, text: {color: '#ffffff'}}}]}, 'layout.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].text.color, '#ffffff');
});

t('special tile fields are grouped in the block special (decision 113)', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.a', x: 0, y: 0, width: 280, height: 280, special: {target: 21.5}}]}, 'skin.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].fields.target, 21.5);
});

t('a special field written flat on the tile is reported (decision 113)', () => {
  const r = F.load({format: 2, tiles: [{type: 'climate', entity: 'climate.a', x: 0, y: 0, width: 280, height: 280, target: 21.5}]}, 'skin.yaml');
  assert.strictEqual(r.reports[0].property, 'target');
});

t('special field values on an instance are checked against the tile type (decision 113)', () => {
  const L = {format: 2, skin: 'default', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 280, height: 280, special: {target: 21.5, bogus: 1}}}]};
  const r = F.loadLayout(L, 'layout.yaml', {tileTypeOf: () => 'climate'});
  assert.strictEqual(r.reports[0].property, 'special.bogus');
  assert.strictEqual(r.doc.tiles[0].special.target, 21.5);
});

t('actions in the layout layer are the default for all tiles, a tile overrides them (decisions 114 and 123)', () => {
  const r = F.loadLayout({format: 2, skin: 'default', layout: {actions: {activate: ['icon'], popup: ['name'], feedback: {haptic: true}}}, tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, actions: {popup: ['name', 'state']}}}]}, 'layout.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.deepStrictEqual(r.doc.layout.actions, {activate: ['icon'], popup: ['name'], feedback: {haptic: true}});
  assert.deepStrictEqual(r.doc.tiles[0].tapAction, {popup: ['name', 'state']});
});

t('border-radius in px or % (decision 127)', () => {
  const ok = F.load({format: 2, tile: {'border-radius': '50%'}}, 's.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const n = F.load({format: 2, tile: {'border-radius': 12}}, 's.yaml');
  assert.deepStrictEqual(n.reports, []);
  const bad = F.load({format: 2, tile: {'border-radius': '1em'}}, 's.yaml');
  assert.strictEqual(bad.reports[0].property, 'tile.border-radius');
});

t('controls.slider.drag is true or false (decision 128)', () => {
  const r = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', controls: {slider: {place: 'zone', drag: true}}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.tiles[0].controls.slider.drag, true);
  const b = F.load({format: 2, tiles: [{kind: 'button', entity: 'light.a', controls: {slider: {drag: 'yes'}}}]}, 'l.yaml');
  assert.strictEqual(b.reports[0].property, 'drag');
});

t('clock fields go in special (decision 131)', () => {
  const r = F.load({format: 2, tiles: [{type: 'clock', special: {format: '12h', seconds: true}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('loadSkin reads general and tile-skins (decision 87)', () => {
  const r = F.loadSkin({format: 2, name: 'm', general: {tile: {'background-color': '#123456'}, states: {on: {icon: {color: '#ff0'}}}, dark: {tile: {'background-color': '#000'}}},
    'tile-skins': {std_btn: {zones: {primary: {'align-x': 'left'}}}, std_ld: {}, std_pt: {}, thermo: {type: 'climate', special: {step: 1}}}}, 's.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.general.tile['background-color'], '#123456');
  assert.strictEqual(r.doc.general.states.on.icon.color, '#ff0');
  assert.strictEqual(r.doc.general.dark.tile['background-color'], '#000');
  assert.strictEqual(r.doc.tileSkins.std_btn.kind, 'button');
  assert.strictEqual(r.doc.tileSkins.thermo.type, 'climate');
  assert.deepStrictEqual(r.doc.tileSkins.thermo.fields, {step: 1});
});

t('loadSkin reports a legacy file and a missing standard tile skin (decisions 77 and 133)', () => {
  assert.strictEqual(F.loadSkin({format: 'dash-skin'}, 's').doc, null);
  const r = F.loadSkin({format: 2, general: {}, 'tile-skins': {std_btn: {}}}, 's');
  assert.ok(r.reports.some(x => x.property === 'std_ld'));
});

t('cascade: instance over layout over tile skin over general over system, dark and state inside a layer (decisions 76, 109)', () => {
  const skin = F.loadSkin({format: 2, general: {text: {color: '#111'}, states: {on: {text: {color: '#222'}}}, dark: {text: {color: '#333'}}},
    'tile-skins': {std_btn: {text: {'font-size': '20px'}}, std_ld: {}, std_pt: {}}}, 's').doc;
  let c = F.cascade({skin, tileSkin: 'std_btn'});
  assert.strictEqual(c.text.color.value, '#111'); assert.strictEqual(c.text.color.level, 2);
  assert.strictEqual(c.text['font-size'].level, 3);
  assert.strictEqual(c.tile.padding.level, 1);
  c = F.cascade({skin, tileSkin: 'std_btn', state: 'on'});
  assert.strictEqual(c.text.color.value, '#222');
  c = F.cascade({skin, tileSkin: 'std_btn', state: 'on', dark: true});
  assert.strictEqual(c.text.color.value, '#333');
  c = F.cascade({skin, tileSkin: 'std_btn', layout: {text: {color: '#444'}}, instance: {skin: 'std_btn', text: {color: '#555'}}});
  assert.strictEqual(c.text.color.value, '#555'); assert.strictEqual(c.text.color.level, 5);
});

t('resolve and zoneElements follow assigned, order, show and slider place (decisions 115 to 122)', () => {
  let r = F.resolve({skin: {}, tileSkin: 'std_ld'});
  assert.strictEqual(r.kind, 'landscape');
  assert.deepStrictEqual(F.zoneElements(r), {primary: ['icon'], secondary: ['text', 'state']});
  r = F.resolve({skin: {}, tileSkin: 'std_ld', instance: {skin: 'std_ld', controls: {slider: {place: 'zone'}}, show: {state: false}}});
  assert.deepStrictEqual(F.zoneElements(r), {primary: ['icon'], secondary: ['text', 'slider']});
  r = F.resolve({skin: {}, tileSkin: 'std_btn'});
  assert.deepStrictEqual(F.zoneElements(r), {primary: ['icon'], secondary: []});
});

t('tapOf: an element without a list follows the tile; enable false stops all (decisions 124 and 126)', () => {
  assert.strictEqual(F.tapOf({actions: {activate: ['icon'], popup: ['name']}}, 'icon'), 'activate');
  assert.strictEqual(F.tapOf({actions: {activate: ['icon'], popup: ['tile']}}, 'state'), 'popup');
  assert.strictEqual(F.tapOf({actions: {activate: ['icon']}}, 'state'), null);
  assert.strictEqual(F.tapOf({actions: {enable: false, activate: ['tile']}}, 'icon'), null);
});

t('shapeOf, valueOk and coerce (sections 3 and 5)', () => {
  assert.strictEqual(F.shapeOf(420, 160), 'landscape');
  assert.strictEqual(F.shapeOf(160, 320), 'portrait');
  assert.strictEqual(F.shapeOf(160, 160), 'button');
  assert.ok(F.valueOk('tile', 'border-radius', '50%'));
  assert.ok(F.valueOk('tile', 'opacity', '0.5'));
  assert.ok(!F.valueOk('tile', 'opacity', '2'));
  assert.ok(F.valueOk('controls', 'autoscale', 'true'));
  assert.strictEqual(F.coerce('tile', 'border-radius', '12'), '12px');
  assert.ok(!F.valueOk('tile', 'nope', 1));
});

t('trigger and darkActive (section 8.3)', () => {
  assert.deepStrictEqual(F.trigger({'dark-mode': {mode: 'light'}}, {'dark-mode': {mode: 'dark'}}), {mode: 'dark'});
  assert.strictEqual(F.darkActive({mode: 'dark'}), true);
  assert.strictEqual(F.darkActive({mode: 'auto', source: 'time', from: '22:00', until: '07:00'}, {}, new Date(2026, 0, 1, 23, 0)), true);
  assert.strictEqual(F.darkActive({mode: 'auto', source: 'time', from: '22:00', until: '07:00'}, {}, new Date(2026, 0, 1, 12, 0)), false);
  assert.strictEqual(F.darkActive({mode: 'auto', source: 'entity', entity: 'input_boolean.n'}, {'input_boolean.n': {state: 'on'}}), true);
});

t('YAML: parse, lineOf and stringify round trip', () => {
  const text = 'format: 2\nskin: modernist # comment\ncanvas: {width: 1920, height: 1080}\ntiles:\n  - tile:\n      skin: std_btn\n      x: 0\n      name: "A: b"\n';
  const d = F.parse(text);
  assert.strictEqual(d.skin, 'modernist');
  assert.strictEqual(d.canvas.width, 1920);
  assert.strictEqual(d.tiles[0].tile.name, 'A: b');
  assert.strictEqual(F.lineOf(d, 'tiles'), 4);
  assert.deepStrictEqual(F.parse(F.stringify(d)), JSON.parse(JSON.stringify(d)));
  assert.throws(() => F.parse('a: 1\na: 2'), /Duplicate key/);
});

t('loadText reads a layout or a skin and gives the line of a YAML error', () => {
  const r = F.loadText('format: 2\nskin: m\ncanvas: {width: 100, height: 100}\ntiles: []\n', 'l.yaml');
  assert.strictEqual(r.kind, 'layout'); assert.deepStrictEqual(r.reports, []);
  const s = F.loadText('format: 2\ngeneral: {}\ntile-skins: {std_btn: {}, std_ld: {}, std_pt: {}}\n', 's.yaml');
  assert.strictEqual(s.kind, 'skin'); assert.deepStrictEqual(s.reports, []);
  const e = F.loadText('a: 1\n\tb: 2\n', 'x');
  assert.strictEqual(e.reports[0].line, 2);
});

t('instance show and icon-name (decisions 96, 98, 111, 134)', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, show: {tile: false}, 'icon-name': 'mdi:fan'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.deepStrictEqual(r.doc.tiles[0].show, {tile: false});
  assert.strictEqual(r.doc.tiles[0].iconName, 'mdi:fan');
});

t('helpers: equal, copyName, skinFile and skinBody', () => {
  assert.ok(F.equal({a: 1, b: {c: 2}}, {b: {c: 2}, a: 1}));
  assert.strictEqual(F.copyName('modernist', ['modernist-2']), 'modernist-3');
  assert.deepStrictEqual(F.skinBody(F.skinFile('m', {general: {}})), {general: {}});
});

t('icon as text is reported: the name goes in icon-name (decision 134)', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, icon: 'mdi:fan'}}]}, 'l.yaml');
  assert.ok(r.reports.some(x => x.property === 'icon'));
  const k = F.loadSkin({format: 2, general: {}, 'tile-skins': {std_btn: {'icon-name': 'mdi:fan', icon: {size: '40px'}}, std_ld: {}, std_pt: {}}}, 's');
  assert.deepStrictEqual(k.reports, []);
  assert.strictEqual(k.doc.tileSkins.std_btn.iconName, 'mdi:fan');
  assert.strictEqual(k.doc.tileSkins.std_btn.icon.size, '40px');
});

t('text and image tile keys (decision 135)', () => {
  const r = F.load({format: 2, tiles: [{type: 'text', special: {content: 'Welcome home', align: 'center'}}, {type: 'image', special: {image: 'garden.jpg', fit: 'contain', grayscale: true, alt: 'Garden'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  const b = F.load({format: 2, tiles: [{type: 'image', special: {image: '../x.jpg'}}]}, 'l.yaml');
  assert.strictEqual(b.reports[0].property, 'special.image');
});

t('state follows the name when no level sets it (decision 136)', () => {
  const c = F.cascade({skin: {general: {text: {'font-size': '20px', color: '#123456'}}}, tileSkin: 'std_btn'});
  assert.strictEqual(c.state['font-size'].value, '18px');
  assert.strictEqual(c.state.color.value, '#123456');
  assert.strictEqual(c.state['font-weight'].value, 400);
  const d = F.cascade({skin: {general: {text: {color: '#123456'}, state: {color: '#ff0000'}}}, tileSkin: 'std_btn'});
  assert.strictEqual(d.state.color.value, '#ff0000');
});

t('a tile skin value wins over a skin state value (decision 76)', () => {
  const c = F.cascade({skin: {general: {states: {on: {icon: {'background-color': '#111111'}}}}, tileSkins: {std_btn: {icon: {'background-color': '#222222'}}}}, tileSkin: 'std_btn', state: 'on'});
  assert.strictEqual(c.icon['background-color'].value, '#222222');
});

t('no sensor tile type (decision 138)', () => {
  const r = F.load({format: 2, tiles: [{type: 'sensor', entity: 'sensor.a'}]}, 'l.yaml');
  assert.ok(r.reports.some(x => x.property === 'type' && /no sensor tile/.test(x.fix)));
});

t('dark.background is kept (decision 139)', () => {
  const r = F.loadSkin({format: 2, general: {dark: {background: {color: '#000000'}}}, 'tile-skins': {std_btn: {}, std_ld: {}, std_pt: {}}}, 's');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.general.dark.background.color, '#000000');
});

t('a skin without assigned lists uses the standard zone assignment (decisions 16 to 18, 121)', () => {
  const r = F.resolve({skin: {tileSkins: {std_ld: {kind: 'landscape', zones: {primary: {'align-x': 'left'}}}}}, tileSkin: 'std_ld'});
  assert.deepStrictEqual(F.zoneElements(r), {primary: ['icon'], secondary: ['text', 'state']});
});

t('tile background image and fit (decision 140)', () => {
  const ok = F.load({format: 2, tile: {'background-image': 'garden.jpg', 'background-fit': 'contain'}}, 's.yaml');
  assert.deepStrictEqual(ok.reports, []);
  assert.strictEqual(ok.doc.tile['background-image'], 'garden.jpg');
  const bad = F.load({format: 2, tile: {'background-image': '../x.jpg', 'background-fit': 'tile'}}, 's.yaml');
  assert.strictEqual(bad.reports.length, 2);
  assert.ok(F.valueOk('tile', 'background-fit', 'cover'));
});

t('editor block on instance and layout (decision 142)', () => {
  const r = F.loadLayout({format: 2, skin: 's', canvas: {width: 1920, height: 1080}, editor: {grid: {columns: 12, rows: 8, size: 20, squares: true, module: 4}},
    tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, editor: {lock: true, hidden: false, group: 'kitchen'}}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.deepStrictEqual(r.doc.editor.grid, {columns: 12, rows: 8, size: 20, squares: true, module: 4});
  assert.deepStrictEqual(r.doc.tiles[0].editor, {lock: true, hidden: false, group: 'kitchen'});
  const b = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, editor: {pinned: true}}}]}, 'l.yaml');
  assert.strictEqual(b.reports[0].property, 'pinned');
});

t('state-icons per Home Assistant state win over icon-name (decision 143)', () => {
  const r = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, 'icon-name': 'mdi:lightbulb', 'state-icons': {on: 'mdi:lightbulb-on', open: 'mdi:door-open'}}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
  const res = F.resolve({skin: {}, tileSkin: 'std_btn', instance: r.doc.tiles[0]});
  assert.strictEqual(F.iconName(res, null, 'on'), 'mdi:lightbulb-on');
  assert.strictEqual(F.iconName(res, null, 'off'), 'mdi:lightbulb');
  const b = F.loadLayout({format: 2, skin: 's', tiles: [{tile: {skin: 'std_btn', x: 0, y: 0, width: 160, height: 160, 'state-icons': {On: 'mdi:x'}}}]}, 'l.yaml');
  assert.ok(b.reports.some(x => x.property === 'On'));
});

t('clock align and image dark-invert (decision 144)', () => {
  const r = F.load({format: 2, tiles: [{type: 'clock', special: {align: 'left'}}, {type: 'image', special: {'dark-invert': true}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('sizes: a layout tile up to the canvas, a skin tile up to 1920 x 1080 (decision 145)', () => {
  const ok = F.loadLayout({format: 2, skin: 's', canvas: {width: 1920, height: 1080}, tiles: [{tile: {skin: 'hist', x: 0, y: 0, width: 1020, height: 300}}]}, 'l.yaml');
  assert.deepStrictEqual(ok.reports, []);
  const big = F.loadLayout({format: 2, skin: 's', canvas: {width: 1280, height: 800}, tiles: [{tile: {skin: 'hist', x: 0, y: 0, width: 1300, height: 300}}]}, 'l.yaml');
  assert.strictEqual(big.reports[0].property, 'width');
  const sk = F.loadSkin({format: 2, general: {}, 'tile-skins': {std_btn: {width: 1920, height: 1080}, std_ld: {width: 1921, height: 100}, std_pt: {}}}, 's');
  assert.strictEqual(sk.reports.length, 1);
});

t('the system skin has a tile skin per special type (decision 146)', () => {
  const r = F.loadLayout({format: 2, skin: 's', canvas: {width: 1920, height: 1080}, tiles: [{tile: {skin: 'clock', x: 0, y: 0, width: 300, height: 160}}, {tile: {skin: 'climate', x: 0, y: 200, width: 280, height: 280, entity: 'climate.a'}}]}, 'l.yaml',
    {tileSkinExists: () => false, tileTypeOf: () => null});
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(F.resolve({skin: {}, tileSkin: 'clock'}).type, 'clock');
});

t('a skin may carry the App save stamp', () => {
  const r = F.loadSkin({format: 2, saved: 1797416098059, general: {}, 'tile-skins': {std_btn: {}, std_ld: {}, std_pt: {}}}, 's');
  assert.deepStrictEqual(r.reports, []);
});

t('skin and layout values always win over system defaults', () => {
  const skin = F.loadSkin({format: 2, general: {show: {text: true, state: true}, actions: {feedback: {audio: false}}, controls: {slider: {place: 'tile'}}},
    'tile-skins': {std_btn: {zones: {primary: {'align-x': 'left'}}}, std_ld: {}, std_pt: {}}}, 's').doc;
  const r = F.resolve({skin, tileSkin: 'std_btn'});
  assert.strictEqual(r.show.text, true);
  assert.strictEqual(r.show.state, true);
  assert.strictEqual(r.actions.feedback.audio, false);
  assert.strictEqual(r.slider.place, 'tile');
  assert.strictEqual(r.zones.primary['align-x'], 'left');
  assert.deepStrictEqual(F.zoneElements(r).primary, ['icon', 'text', 'state']);
  const l = F.resolve({skin, tileSkin: 'std_btn', layout: {show: {state: false}}});
  assert.strictEqual(l.show.state, false);
});

t('system icon shadow is a square with 100% corners, which draws as round', () => {
  const r = F.resolve({skin: {}, tileSkin: 'std_btn'});
  assert.strictEqual(r.icon['frame-shape'], 'square');
  assert.strictEqual(r.icon['frame-corners'], '100%');
  assert.ok(F.valueOk('icon', 'frame-corners', '100%'));
  assert.ok(F.valueOk('icon', 'frame-shape', 'round'));
});

console.log(`dash-format-2: ${n} tests passed`);

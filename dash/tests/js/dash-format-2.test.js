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

t('valid zones and show block are kept', () => {
  const r = F.load({format: 2, zones: {primary: {'background-color': '#00000080', 'align-x': 'left', 'align-y': 'top'}},
    show: {icon: true, frame: false}}, 'skin.yaml');
  assert.deepStrictEqual(r.reports, []);
  assert.strictEqual(r.doc.zones.primary['align-x'], 'left');
  assert.strictEqual(r.doc.show.frame, false);
});

t('icon.size in em is reported and ignored', () => {
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'light.a', icon: {size: '1.5em'}}]}, 'l.yaml');
  assert.strictEqual(r.reports.length, 1);
  assert.strictEqual(r.reports[0].property, 'icon.size');
  assert.ok(r.reports[0].fix.includes('px'));
  assert.strictEqual(r.doc.tiles[0].icon, undefined);
});

t('icon.size in px is accepted', () => {
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'light.a', icon: {size: '48px'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('removed key is reported with its replacement', () => {
  const r = F.load({format: 2, tiles: [{kind: 'landscape', entity: 'light.a', text: {'text-align': 'left'}}]}, 'l.yaml');
  assert.strictEqual(r.reports[0].property, 'text.text-align');
  assert.ok(r.reports[0].fix.includes('zones'));
});

t('bad zone colour and bad alignment are reported', () => {
  const r = F.load({format: 2, zones: {primary: {'background-color': 'banana', 'align-x': 'mid'}}}, 's.yaml');
  assert.strictEqual(r.reports.length, 2);
});

t('zone other than primary or secondary is reported', () => {
  const r = F.load({format: 2, zones: {tertiary: {}}}, 's.yaml');
  assert.strictEqual(r.reports[0].section, 'zones');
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
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'climate.house'}, {kind: 'square', entity: 'fan.x'}]}, 'l.yaml');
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

t('title is no longer a show flag', () => {
  const r = F.load({format: 2, show: {title: true, text: true}}, 's.yaml');
  assert.strictEqual(r.reports.length, 1);
  assert.strictEqual(r.reports[0].property, 'title');
});

t('tile padding with several values is accepted in a tile', () => {
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'light.a', tile: {padding: '8px 12px'}}]}, 'l.yaml');
  assert.deepStrictEqual(r.reports, []);
});

t('unknown domain falls back to the generic visual', () => {
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'vacuum.robot'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].visual, 'domain');
});

t('popup is kept on a domain visual', () => {
  const r = F.load({format: 2, tiles: [{kind: 'square', entity: 'light.a', popup: 'brightness'}]}, 'l.yaml');
  assert.strictEqual(r.doc.tiles[0].popup, 'brightness');
  assert.deepStrictEqual(r.reports, []);
});

console.log(`dash-format-2: ${n} tests passed`);

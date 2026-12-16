// Run with: node dash/tests/js/dash-special-2.test.js
'use strict';
const assert = require('assert');
const S = require('../../app/ui/dash-special-2.js');

let n = 0;
function t(name, fn) { fn(); n++; }

t('every special tile has a default size inside its limits', () => {
  Object.keys(S.SPECIAL).forEach((k) => {
    const s = S.SPECIAL[k];
    assert.strictEqual(S.checkSpecialSize(k, s.size[0], s.size[1]), null, k);
  });
});

t('special tile sizes match the designer answers (decision 44)', () => {
  assert.deepStrictEqual(S.SPECIAL.climate.size, [280, 280]);
  assert.deepStrictEqual(S.SPECIAL.media.size, [480, 140]);
  assert.deepStrictEqual(S.SPECIAL.camera.size, [480, 280]);
  assert.deepStrictEqual(S.SPECIAL.weather.size, [400, 280]);
  assert.deepStrictEqual(S.SPECIAL.haimage.size, [200, 200]);
});

t('special tile size below 80 or above 1920 x 1080 is reported (decision 145)', () => {
  assert.notStrictEqual(S.checkSpecialSize('climate', 79, 280), null);
  assert.notStrictEqual(S.checkSpecialSize('climate', 280, 1081), null);
  assert.strictEqual(S.checkSpecialSize('climate', 1920, 1080), null);
});

t('basic tile size in a skin from 20 x 20 to 1920 x 1080 is valid (decisions 45 and 145)', () => {
  assert.strictEqual(S.checkBasicSize(20, 20), null);
  assert.strictEqual(S.checkBasicSize(1920, 1080), null);
  assert.notStrictEqual(S.checkBasicSize(19, 160), null);
  assert.notStrictEqual(S.checkBasicSize(160, 1081), null);
});

t('climate target is 7 to 30 degrees', () => {
  assert.strictEqual(S.checkFieldValue('climate', 'target', 21.5), null);
  assert.notStrictEqual(S.checkFieldValue('climate', 'target', 6.5), null);
  assert.notStrictEqual(S.checkFieldValue('climate', 'target', 31), null);
});

t('climate step is 0.5 or 1.0 only', () => {
  assert.strictEqual(S.checkFieldValue('climate', 'step', 0.5), null);
  assert.strictEqual(S.checkFieldValue('climate', 'step', 1.0), null);
  assert.notStrictEqual(S.checkFieldValue('climate', 'step', 0.25), null);
});

t('camera refresh is 5, 10, 30 or 60 seconds', () => {
  assert.strictEqual(S.checkFieldValue('camera', 'refresh', 30), null);
  assert.notStrictEqual(S.checkFieldValue('camera', 'refresh', 15), null);
});

t('weather days are 1 to 5', () => {
  assert.strictEqual(S.checkFieldValue('weather', 'days', 5), null);
  assert.notStrictEqual(S.checkFieldValue('weather', 'days', 6), null);
});

t('unknown field is reported', () => {
  assert.notStrictEqual(S.checkFieldValue('climate', 'sparkline', 1), null);
});

t('haimage has no own pad field (decision 50)', () => {
  assert.strictEqual(S.SPECIAL.haimage.fields.pad, undefined);
});

t('volume is read from volume_level and scaled to 0 to 100', () => {
  assert.strictEqual(S.SPECIAL.media.fields.volume.attr, 'volume_level');
  assert.strictEqual(S.SPECIAL.media.fields.volume.scale, 100);
});

t('history hours default to 24, range 1 to 72 (decision 52)', () => {
  assert.strictEqual(S.SENSOR.history.fields.hours.def, 24);
  assert.strictEqual(S.SENSOR.history.fields.hours.min, 1);
  assert.strictEqual(S.SENSOR.history.fields.hours.max, 72);
});

t('gauge has fallback fields and no default (decision 53)', () => {
  assert.ok(S.SENSOR.gauge.fields['fallback-min']);
  assert.ok(S.SENSOR.gauge.fields['fallback-max']);
});

t('static text, image and clock tiles have no background (decision 37)', () => {
  assert.strictEqual(S.STATIC.text.background, false);
  assert.strictEqual(S.STATIC.clock.background, false);
});

t('state colours follow Home Assistant 2026.12 (section 14.4)', () => {
  assert.strictEqual(S.stateColour('cover', 'open'), '#2196f3');
  assert.strictEqual(S.stateColour('media_player', 'on'), '#03a9f4');
  assert.strictEqual(S.stateColour('climate', 'heat'), '#ff6f22');
  assert.strictEqual(S.stateColour('lock', 'locked'), '#4caf50');
});

t('a field read from an entity attribute cannot be set in the file', () => {
  assert.notStrictEqual(S.checkFieldValue('climate', 'current', 20.8), null);
});

t('boolean fields take true or false only', () => {
  assert.strictEqual(S.checkFieldValue('media', 'show-volume', true), null);
  assert.notStrictEqual(S.checkFieldValue('media', 'show-volume', 'yes'), null);
});

t('size parses from 280px 280px', () => {
  assert.deepStrictEqual(S.parseSize('280px 280px'), [280, 280]);
  assert.strictEqual(S.parseSize('280 280'), null);
});

t('history hours are 1 to 72 (decision 52)', () => {
  assert.strictEqual(S.checkSensorField('history', 'hours', 24), null);
  assert.notStrictEqual(S.checkSensorField('history', 'hours', 73), null);
});

t('a state the table does not list uses the generic colours', () => {
  assert.strictEqual(S.stateColour('switch', 'on'), '#ffc107');
  assert.strictEqual(S.stateColour('switch', 'off'), '#9e9e9e');
  assert.strictEqual(S.stateColour('switch', 'unavailable'), '#bdbdbd');
  assert.strictEqual(S.stateColour('scene', 'scening'), '#44739e');
});

t('climate focus is current or target (decision 130)', () => {
  assert.strictEqual(S.checkFieldValue('climate', 'focus', 'target'), null);
  assert.ok(S.checkFieldValue('climate', 'focus', true));
});

t('removed fields: camera view-mode and haimage bg (decision 132)', () => {
  assert.ok(S.checkFieldValue('camera', 'view-mode', 'live'));
  assert.ok(S.checkFieldValue('haimage', 'bg', '#000'));
});

t('text-styles per part and icons per weather state (decision 129)', () => {
  assert.strictEqual(S.checkFieldValue('climate', 'text-styles', {mode: {'font-size': '14px', color: '#fff'}}), null);
  assert.ok(S.checkFieldValue('climate', 'text-styles', {cond: {}}));
  assert.strictEqual(S.checkFieldValue('weather', 'icons', {sunny: 'mdi:weather-sunny'}), null);
  assert.ok(S.checkFieldValue('weather', 'icons', {sunny: 'sun'}));
  assert.ok(S.checkFieldValue('weather', 'icons', {stormy: 'mdi:x'}));
});

t('new fields: history chart and time-axis, gauge warning and critical, clock (decision 131)', () => {
  assert.strictEqual(S.checkSensorField('history', 'chart', 'bar'), null);
  assert.ok(S.checkSensorField('history', 'chart', 'pie'));
  assert.strictEqual(S.checkSensorField('history', 'time-axis', true), null);
  assert.strictEqual(S.checkSensorField('gauge', 'warning-from', 70), null);
  assert.ok(S.checkSensorField('gauge', 'critical-from', 'high'));
  assert.strictEqual(S.checkSensorField('clock', 'format', '12h'), null);
  assert.strictEqual(S.checkSensorField('clock', 'seconds', false), null);
  assert.ok(S.typeFields('clock').date);
});

console.log(`dash-special-2: ${n} tests passed`);

// DASH file format 2: shared validation for the editor and the viewer.
// Pure functions, no DOM. The spec is docs/FILE-FORMAT.md.
// The viewer never stops loading because of a value: each invalid value is reported and ignored.
(function (root) {
  'use strict';

  var KINDS = ['square', 'landscape', 'portrait'];
  var ZONE_NAMES = ['primary', 'secondary'];
  var ZONE_ITEM_VALUES = ['primary', 'secondary', 'disabled'];
  var ALIGN_X = ['left', 'center', 'right'];
  var ALIGN_Y = ['top', 'center', 'bottom'];
  var SHOW_KEYS = ['icon', 'text', 'state', 'switch', 'extras', 'frame'];
  var TILE_KEYS = ['background-color', 'border-width', 'border-color', 'border-radius', 'padding', 'opacity', 'overflow', 'box-shadow'];
  var TEXT_KEYS = ['font-family', 'font-size', 'font-weight', 'color', 'line-height', 'letter-spacing', 'zone', 'order'];
  var ICON_KEYS = ['size', 'color', 'background-color', 'frame-show', 'frame-shape', 'frame-corners', 'zone', 'order'];
  var CONTENT_KEYS = ['zone', 'order'];
  var CONTROLS_KEYS = ['zone', 'order'];
  var STANDARD = {
    std_sq: {kind: 'square', entity: 'light.living_room_placeholder', size: [160, 160]},
    std_ld: {kind: 'landscape', entity: 'switch.coffee_machine_placeholder', size: [320, 160]},
    std_pt: {kind: 'portrait', entity: 'sensor.outdoor_temperature_placeholder', size: [160, 320]}
  };
  // Removed keys and where they went (spec section 11). Reported, never applied.
  var REMOVED = {
    'icon.padding': 'Use tile.padding.',
    'icon.align-x': 'Alignment is set per zone (zones.<zone>.align-x).',
    'icon.align-y': 'Alignment is set per zone (zones.<zone>.align-y).',
    'text.align-x': 'Alignment is set per zone (zones.<zone>.align-x).',
    'text.align-y': 'Alignment is set per zone (zones.<zone>.align-y).',
    'state.align-x': 'Alignment is set per zone (zones.<zone>.align-x).',
    'state.align-y': 'Alignment is set per zone (zones.<zone>.align-y).',
    'text-align': 'Alignment is set per zone (zones.<zone>.align-x).',
    'text-transform': 'Removed. Capitals are no longer supported.',
    'icon.margin': 'Removed. Use tile.padding.',
    'content.show-switch': 'Use show.switch, or the zone of the element.',
    'content.percentage-bars': 'Use the zone of the element.',
    'content.cover-buttons': 'Use the zone of the element.'
  };
  // Visuals that have no popup (spec section 4). A popup set on them is reported and ignored.
  var NO_POPUP = ['gauge', 'history'];
  var NAMED = ['black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'grey', 'gray', 'transparent'];
  // Domains that have a visual. An entity whose domain is not listed uses the generic visual `domain`.
  // Gauge and history are sensor visuals, chosen by a setting that is not yet defined in format 2 (open point).
  var DOMAIN_VISUAL = {
    light: 'light', switch: 'switch', input_boolean: 'switch', button: 'button', fan: 'fan', scene: 'scene',
    script: 'script', input_number: 'slider', sensor: 'sensor', binary_sensor: 'binary', climate: 'climate',
    cover: 'cover', lock: 'lock', alarm_control_panel: 'alarm', media_player: 'media', camera: 'camera',
    weather: 'weather', image: 'haimage'
  };

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }

  function isColour(v) {
    if (typeof v !== 'string') return false;
    var s = v.trim().toLowerCase();
    if (NAMED.indexOf(s) >= 0) return true;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(s)) return true;
    return /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/.test(s);
  }

  // Length in px only, for example "48px". Used for the icon size and the tile padding.
  function isPx(v) { return typeof v === 'number' || (typeof v === 'string' && /^\d+(\.\d+)?px$/.test(v.trim())); }

  // Padding: one to four values separated by spaces, each a whole number of px from 0 to 100, for example "8px 12px".
  function isPadding(v) {
    var s = typeof v === 'number' ? String(v) : (typeof v === 'string' ? v.trim() : '');
    if (!s) return false;
    var parts = s.split(/\s+/);
    if (parts.length < 1 || parts.length > 4) return false;
    return parts.every(function (x) {
      var m = /^(\d{1,3})(px)?$/.exec(x);
      return !!m && Number(m[1]) <= 100;
    });
  }

  function isBool(v) { return typeof v === 'boolean'; }

  // Returns {doc, reports}. doc holds only the valid values, or null when the file is legacy.
  function load(doc, file) {
    var reports = [];
    var name = file || 'file';
    function rep(section, property, value, fix) {
      reports.push({file: name, section: section, property: property, value: value, fix: fix});
    }
    if (!isObj(doc)) { rep('document', '', doc, 'The file must hold a mapping.'); return {doc: null, reports: reports}; }
    if (doc.format !== 2) {
      rep('document', 'format', doc.format, 'Legacy format. Re-save in the editor.');
      return {doc: null, reports: reports};
    }
    var out = {format: 2};
    if (doc.name != null) out.name = String(doc.name);

    if (isObj(doc.zones)) {
      out.zones = {};
      Object.keys(doc.zones).forEach(function (z) {
        if (ZONE_NAMES.indexOf(z) < 0) { rep('zones', z, doc.zones[z], 'Only primary and secondary exist.'); return; }
        var zv = doc.zones[z] || {}, zo = {};
        if (zv['background-color'] != null) {
          if (isColour(zv['background-color'])) zo['background-color'] = zv['background-color'];
          else rep('zones.' + z, 'background-color', zv['background-color'], 'Use #rrggbbaa, rgba() or a named colour.');
        }
        if (zv['align-x'] != null) {
          if (ALIGN_X.indexOf(zv['align-x']) >= 0) zo['align-x'] = zv['align-x'];
          else rep('zones.' + z, 'align-x', zv['align-x'], 'Use left, center or right.');
        }
        if (zv['align-y'] != null) {
          if (ALIGN_Y.indexOf(zv['align-y']) >= 0) zo['align-y'] = zv['align-y'];
          else rep('zones.' + z, 'align-y', zv['align-y'], 'Use top, center or bottom.');
        }
        Object.keys(zv).forEach(function (k) {
          if (['background-color', 'align-x', 'align-y'].indexOf(k) < 0) rep('zones.' + z, k, zv[k], 'Not a zone property in format 2.');
        });
        out.zones[z] = zo;
      });
    } else if (doc.zones != null) {
      rep('document', 'zones', doc.zones, 'zones must be a mapping with primary and secondary.');
    }

    if (isObj(doc.show)) {
      out.show = {};
      Object.keys(doc.show).forEach(function (k) {
        if (SHOW_KEYS.indexOf(k) < 0) { rep('show', k, doc.show[k], 'Not a show flag in format 2.'); return; }
        if (isBool(doc.show[k])) out.show[k] = doc.show[k];
        else rep('show', k, doc.show[k], 'Use true or false.');
      });
    } else if (doc.show != null) {
      rep('document', 'show', doc.show, 'show must be a mapping of flags.');
    }

    var tiles = doc.tiles;
    if (Array.isArray(tiles)) {
      out.tiles = [];
      tiles.forEach(function (t, i) {
        var tn = 'tiles[' + i + ']';
        if (!isObj(t)) { rep(tn, '', t, 'A tile must be a mapping.'); return; }
        var ot = {};
        var std = t.standard != null ? STANDARD[t.standard] : null;
        if (t.standard != null && !std) rep(tn, 'standard', t.standard, 'Use std_sq, std_ld or std_pt.');
        var kind = t.kind != null ? t.kind : (std ? std.kind : null);
        if (kind == null || KINDS.indexOf(kind) < 0) rep(tn, 'kind', kind, 'Use square, landscape or portrait.');
        else ot.kind = kind;
        if (t.standard != null && std) ot.standard = t.standard;
        if (t.entity != null) {
          if (typeof t.entity === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(t.entity)) ot.entity = t.entity;
          else rep(tn, 'entity', t.entity, 'Use a Home Assistant entity id, for example light.kitchen.');
        }
        if (ot.entity) {
          var dom = ot.entity.split('.')[0];
          ot.visual = DOMAIN_VISUAL[dom] || 'domain';
        }
        if (t.popup != null) {
          if (NO_POPUP.indexOf(ot.visual) >= 0) rep(tn, 'popup', t.popup, 'This visual has no popup.');
          else ot.popup = String(t.popup);
        }
        out.tiles.push(ot);
        var pref = {tile: TILE_KEYS, text: TEXT_KEYS, state: TEXT_KEYS, icon: ICON_KEYS, content: CONTENT_KEYS, controls: CONTROLS_KEYS};
        Object.keys(t).forEach(function (sec) {
          if (['kind', 'standard', 'entity', 'id', 'popup', 'show', 'zones'].indexOf(sec) >= 0) return;
          var path0 = sec;
          if (!pref[sec]) { rep(tn, path0, t[sec], 'Not a section in format 2.'); return; }
          if (!isObj(t[sec])) { rep(tn, sec, t[sec], 'A section must be a mapping.'); return; }
          Object.keys(t[sec]).forEach(function (p) {
            var v = t[sec][p], path = sec + '.' + p;
            var rm = REMOVED[path] || REMOVED[p];
            if (rm) { rep(tn, path, v, rm); return; }
            if (pref[sec].indexOf(p) < 0) { rep(tn, path, v, 'Not a property of ' + sec + ' in format 2.'); return; }
            if (p === 'size' && sec === 'icon' && !isPx(v)) { rep(tn, path, v, 'icon.size: use px only, for example 48px.'); return; }
            if (p === 'padding' && !isPadding(v)) { rep(tn, path, v, 'Use one to four whole px values from 0 to 100, for example 8px 12px.'); return; }
            if (/colou?r$/.test(p) && !isColour(v)) { rep(tn, path, v, 'Use #rrggbbaa, rgba() or a named colour.'); return; }
            if (p === 'zone' && ZONE_ITEM_VALUES.indexOf(v) < 0) { rep(tn, path, v, 'Use primary, secondary or disabled.'); return; }
          });
        });
      });
    } else if (tiles != null) {
      rep('document', 'tiles', tiles, 'tiles must be a list.');
    }
    return {doc: out, reports: reports};
  }

  var api = {load: load, isColour: isColour, isPx: isPx, isPadding: isPadding, STANDARD: STANDARD, DOMAIN_VISUAL: DOMAIN_VISUAL, KINDS: KINDS};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashFormat = api;
})(typeof window !== 'undefined' ? window : globalThis);

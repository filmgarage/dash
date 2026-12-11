// DASH file format 2: shared validation for the editor and the viewer.
// Pure functions, no DOM. The spec is docs/FILE-FORMAT.md.
// Exported as window.DashFormat2 in the browser. window.DashFormat is the format 1 module and must not be replaced.
// The viewer never stops loading because of a value: each invalid value is reported and ignored.
(function (root) {
  'use strict';
  // Special tiles, sensor visuals and state colours (spec decisions 44 to 54).
  var SP = typeof require === 'function' ? require('./dash-special-2.js') : root.DashSpecial2;

  var KINDS = ['button', 'landscape', 'portrait'];
  var ZONE_NAMES = ['primary', 'secondary'];
  var ZONE_ITEM_VALUES = ['primary', 'secondary', 'disabled'];
  var ALIGN_X = ['left', 'center', 'right'];
  var ALIGN_Y = ['top', 'center', 'bottom'];
  var SHOW_KEYS = ['icon', 'text', 'state', 'switch', 'extras', 'frame'];
  var TILE_KEYS = ['background-color', 'border-width', 'border-color', 'border-radius', 'padding', 'opacity', 'overflow', 'box-shadow'];
  var TEXT_KEYS = ['font-family', 'font-size', 'font-weight', 'color', 'line-height', 'letter-spacing', 'zone', 'order'];
  var ICON_KEYS = ['size', 'color', 'background-color', 'frame-show', 'frame-shape', 'frame-corners', 'frame-size', 'frame-color', 'zone', 'order'];
  var CONTENT_KEYS = ['zone', 'order'];
  var CONTROLS_KEYS = ['zone', 'order'];
  var STANDARD = {
    std_btn: {kind: 'button', entity: 'light.living_room_placeholder', size: [160, 160]},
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
  // Visuals a sensor entity can take. Chosen in the layout with the key `visual` (spec decision 23).
  // Entity domains that take a controls section (spec decision 39).
  var CONTROL_DOMAINS = ['light', 'cover'];
  // The control property of each domain: the Home Assistant state attribute that the control reads (spec decision 40).
  var CONTROL_PROPERTIES = {light: 'brightness', cover: 'current_position'};
  var NAMED = ['black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'grey', 'gray', 'transparent'];
  // Domains that have a visual. An entity whose domain is not listed uses the generic visual `domain`.
  // Gauge and history are sensor visuals, chosen by the layout key `visual` (spec decision 23).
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

  var DARK_KEYS = ['mode', 'source', 'offset', 'from', 'until', 'entity'];
  var HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  var ENTITY_ID = /^[a-z_]+\.[a-z0-9_]+$/;

  // dark-mode block (spec section 8). Returns {value, reports}; value is null when the block is not usable.
  function checkDarkMode(where, block, rep) {
    if (!isObj(block)) { rep(where, 'dark-mode', block, 'dark-mode must be a mapping.'); return null; }
    Object.keys(block).forEach(function (k) {
      if (DARK_KEYS.indexOf(k) < 0) rep(where, 'dark-mode.' + k, block[k], 'Not a dark-mode property in format 2.');
    });
    var mode = block.mode;
    if (['auto', 'dark', 'light'].indexOf(mode) < 0) { rep(where, 'dark-mode.mode', mode, 'Use auto, dark or light.'); return null; }
    var out = {mode: mode};
    var auto = mode === 'auto';
    if (!auto) {
      ['source', 'offset', 'from', 'until', 'entity'].forEach(function (k) {
        if (block[k] != null) rep(where, 'dark-mode.' + k, block[k], 'Only used with mode auto.');
      });
      return out;
    }
    var src = block.source;
    if (['sun', 'time', 'entity'].indexOf(src) < 0) { rep(where, 'dark-mode.source', src, 'Use sun, time or entity.'); return null; }
    out.source = src;
    if (src === 'sun') {
      if (block.from != null || block.until != null || block.entity != null) rep(where, 'dark-mode', block, 'sun takes only offset.');
      var off = block.offset == null ? 0 : block.offset;
      if (typeof off === 'number' && Math.floor(off) === off) out.offset = off;
      else rep(where, 'dark-mode.offset', off, 'Use a whole number of minutes, for example -30 or 15.');
    } else if (src === 'time') {
      if (block.offset != null || block.entity != null) rep(where, 'dark-mode', block, 'time takes only from and until.');
      if (typeof block.from === 'string' && HHMM.test(block.from) && typeof block.until === 'string' && HHMM.test(block.until)) {
        out.from = block.from; out.until = block.until;
      } else rep(where, 'dark-mode.from', block.from, 'from and until are both needed as HH:MM, for example 22:00 and 07:00.');
    } else {
      if (block.offset != null || block.from != null || block.until != null) rep(where, 'dark-mode', block, 'entity takes only entity.');
      if (typeof block.entity === 'string' && ENTITY_ID.test(block.entity)) out.entity = block.entity;
      else rep(where, 'dark-mode.entity', block.entity, 'Use an entity id, for example input_boolean.night.');
    }
    return out;
  }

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
    // A layout names its skin and has a canvas, the size of the screen in px (decisions 10 and 70).
    if (doc.skin != null) {
      if (typeof doc.skin === 'string') out.skin = doc.skin;
      else rep('document', 'skin', doc.skin, 'A layout refers to its skin by name.');
    }
    // Style and dark mode belong to the skin only, so one layout can be shown with many skins (decision 71).
    if (doc.skin != null) {
      if (doc.style != null) rep('document', 'style', doc.style, 'Style is set in the skin, not in the layout.');
      if (doc['dark-mode'] != null) rep('document', 'dark-mode', doc['dark-mode'], 'Dark mode is set in the skin, not in the layout.');
    }
    if (doc.canvas != null) {
      var cv = doc.canvas;
      if (!isObj(cv) || !isWhole(cv.width) || !isWhole(cv.height) || cv.width <= 0 || cv.height <= 0) rep('document', 'canvas', cv, 'Use width and height in whole px, for example 1920 and 1080.');
      else out.canvas = {width: cv.width, height: cv.height};
    }

    // Zones are set in the tile, not in the skin (decision 41).
    if (doc.zones != null) rep('document', 'zones', doc.zones, 'Zones are set in the tile, not in the skin.');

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

    // Shared rules for a section of a tile, a skin, a state or dark mode.
    function checkProp(where, sec, p, v) {
      var path = sec + '.' + p, rm = REMOVED[path] || REMOVED[p];
      if (rm) { rep(where, path, v, rm); return; }
      if (STYLE[sec].indexOf(p) < 0) { rep(where, path, v, 'Not a property of ' + sec + ' in format 2.'); return; }
      if (p === 'size' && sec === 'icon' && !isPx(v)) { rep(where, path, v, 'icon.size: use px only, for example 48px.'); return; }
      if (p === 'frame-size' && !(/^\d{1,3}%$/.test(String(v)))) { rep(where, path, v, 'Use a whole percentage, for example 120%.'); return; }
      if (p === 'padding' && !isPadding(v)) { rep(where, path, v, 'Use one to four whole px values from 0 to 100, for example 8px 12px.'); return; }
      if (/colou?r$/.test(p) && !isColour(v)) { rep(where, path, v, 'Use #rrggbbaa, rgba() or a named colour.'); return; }
      if (p === 'zone' && ZONE_ITEM_VALUES.indexOf(v) < 0) { rep(where, path, v, 'Use primary, secondary or disabled.'); return; }
    }
    function checkSection(where, sec, block) {
      if (!isObj(block)) { rep(where, sec, block, 'A section must be a mapping.'); return; }
      Object.keys(block).forEach(function (p) { checkProp(where, sec, p, block[p]); });
    }
    // A skin's style: sections at the top, per state, and in dark mode.
    function checkStyle(where, block) {
      if (!isObj(block)) { rep(where, '', block, 'A style block must be a mapping.'); return; }
      Object.keys(block).forEach(function (sec) {
        if (!STYLE[sec]) { rep(where, sec, block[sec], 'Not a section in format 2.'); return; }
        checkSection(where, sec, block[sec]);
      });
    }
    var STYLE = {tile: TILE_KEYS, text: TEXT_KEYS, state: TEXT_KEYS, icon: ICON_KEYS, content: CONTENT_KEYS, controls: CONTROLS_KEYS};
    var STATE_NAMES = ['on', 'off', 'unavailable', 'pressed_down'];
    var BG_KEYS = ['color', 'image', 'fit', 'opacity'];
    var base = {};
    Object.keys(STYLE).forEach(function (sec) { if (doc[sec] != null) base[sec] = doc[sec]; });
    if (Object.keys(base).length) checkStyle('skin', base);
    if (doc.states != null) {
      if (!isObj(doc.states)) rep('document', 'states', doc.states, 'states must be a mapping.');
      else Object.keys(doc.states).forEach(function (st) {
        if (STATE_NAMES.indexOf(st) < 0) { rep('states', st, doc.states[st], 'Use on, off, unavailable or pressed_down.'); return; }
        checkStyle('states.' + st, doc.states[st]);
      });
    }
    if (doc.dark != null) checkStyle('dark', doc.dark);
    if (doc['dark-mode'] != null) {
      var dm = checkDarkMode('document', doc['dark-mode'], rep);
      if (dm) out['dark-mode'] = dm;
    }
    if (doc.background != null) {
      if (!isObj(doc.background)) rep('document', 'background', doc.background, 'background must be a mapping.');
      else Object.keys(doc.background).forEach(function (k) {
        var v = doc.background[k];
        if (BG_KEYS.indexOf(k) < 0) { rep('background', k, v, 'Use color, image, fit or opacity.'); return; }
        if (k === 'color' && !isColour(v)) rep('background', k, v, 'Use #rrggbbaa, rgba() or a named colour.');
        if (k === 'opacity' && !(typeof v === 'number' && v >= 0 && v <= 1)) rep('background', k, v, 'Use a number from 0 to 1.');
      });
    }

    // Zone settings of one tile (decisions 19, 30, 41, 58). Returns the checked block.
    function checkZones(where, block) {
      var zo = {};
      if (!isObj(block)) { rep(where, 'zones', block, 'zones must be a mapping with primary and secondary.'); return zo; }
      Object.keys(block).forEach(function (z) {
        if (ZONE_NAMES.indexOf(z) < 0) { rep(where, z, block[z], 'Only primary and secondary exist.'); return; }
        var zv = block[z] || {}, out_z = {}, zw = where + '.' + z;
        if (!isObj(zv)) { rep(zw, '', zv, 'A zone must be a mapping.'); return; }
        if (zv['background-color'] != null) {
          if (isColour(zv['background-color'])) out_z['background-color'] = zv['background-color'];
          else rep(zw, 'background-color', zv['background-color'], 'Use #rrggbbaa, rgba() or a named colour.');
        }
        if (zv['align-x'] != null) {
          if (ALIGN_X.indexOf(zv['align-x']) >= 0) out_z['align-x'] = zv['align-x'];
          else rep(zw, 'align-x', zv['align-x'], 'Use left, center or right.');
        }
        if (zv['align-y'] != null) {
          if (ALIGN_Y.indexOf(zv['align-y']) >= 0) out_z['align-y'] = zv['align-y'];
          else rep(zw, 'align-y', zv['align-y'], 'Use top, center or bottom.');
        }
        if (zv['split'] != null) {
          if (z !== 'primary') rep(zw, 'split', zv['split'], 'Only the primary zone has a split.');
          else if (typeof zv['split'] === 'number' && zv['split'] >= 0 && zv['split'] <= 100) {
            // The slider runs from 0 to 100. The split used is held between 5 and 95, so a zone never disappears (decision 64).
            out_z['split'] = Math.min(95, Math.max(5, zv['split']));
          }
          else rep(zw, 'split', zv['split'], 'Use a percentage from 0 to 100. The split is held between 5 and 95.');
        }
        Object.keys(zv).forEach(function (k) {
          if (['background-color', 'align-x', 'align-y', 'split'].indexOf(k) < 0) rep(zw, k, zv[k], 'Not a zone property in format 2.');
        });
        zo[z] = out_z;
      });
      return zo;
    }

    function isWhole(v) { return typeof v === 'number' && v % 1 === 0; }
    var tiles = doc.tiles;
    if (Array.isArray(tiles)) {
      out.tiles = [];
      tiles.forEach(function (t, i) {
        var tn = 'tiles[' + i + ']';
        if (!isObj(t)) { rep(tn, '', t, 'A tile must be a mapping.'); return; }
        var ot = {};
        var std = t.standard != null ? STANDARD[t.standard] : null;
        if (t.standard != null && !std) rep(tn, 'standard', t.standard, 'Use std_btn, std_ld or std_pt.');
        // Special and static tiles have no kind: the kind is for basic tiles (button, landscape, portrait).
        var isSpecial = t.type != null && (SP.SPECIAL[t.type] != null || SP.SENSOR[t.type] != null || SP.STATIC[t.type] != null);
        if (isSpecial) {
          if (t.kind != null) rep(tn, 'kind', t.kind, 'A ' + t.type + ' tile has no kind.');
        } else {
          var kind = t.kind != null ? t.kind : (std ? std.kind : null);
          if (kind == null || KINDS.indexOf(kind) < 0) rep(tn, 'kind', kind, 'Use button, landscape or portrait.');
          else ot.kind = kind;
        }
        if (t.standard != null && std) ot.standard = t.standard;
        if (t.entity != null) {
          if (typeof t.entity === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(t.entity)) ot.entity = t.entity;
          else rep(tn, 'entity', t.entity, 'Use a Home Assistant entity id, for example light.kitchen.');
        }
        if (ot.entity) {
          var dom = ot.entity.split('.')[0];
          ot.visual = DOMAIN_VISUAL[dom] || 'domain';
          if (t.visual != null) rep(tn, 'visual', t.visual, 'Removed. Use type gauge or history (decision 56).');
        }
        if (t.popup != null) {
          ot.popup = String(t.popup);
        }
        if (t.name != null) {
          if (typeof t.name === 'string') ot.name = t.name;
          else rep(tn, 'name', t.name, 'Use a text.');
        }
        if (t['tap-action'] != null) {
          // Tap on the icon and tap on the name are separate. Defaults: icon toggles, name opens the popup (decision 69).
          var ta = t['tap-action'], tao = {};
          if (!isObj(ta)) rep(tn, 'tap-action', ta, 'Use icon and name, each with toggle, popup or none.');
          else Object.keys(ta).forEach(function (k) {
            if (['icon', 'name'].indexOf(k) < 0) rep(tn, 'tap-action.' + k, ta[k], 'Use icon or name.');
            else if (['toggle', 'popup', 'none'].indexOf(ta[k]) < 0) rep(tn, 'tap-action.' + k, ta[k], 'Use toggle, popup or none.');
            else tao[k] = ta[k];
          });
          ot.tapAction = tao;
        }
        if (t.zones != null) {
          if (ot.kind && !ot.type) ot.zones = checkZones(tn, t.zones);
          else rep(tn, 'zones', t.zones, 'This tile type has no zones (decision 30).');
        }
        if (t.type != null) {
          if (SP.SPECIAL[t.type] || SP.SENSOR[t.type]) {
            var need = (SP.SPECIAL[t.type] || SP.SENSOR[t.type]).domain;
            ot.type = t.type;
            if (!ot.entity) rep(tn, 'entity', null, 'A ' + t.type + ' tile needs an entity of domain ' + need + '.');
            else if (ot.entity.split('.')[0] !== need) rep(tn, 'entity', ot.entity, 'A ' + t.type + ' tile needs a ' + need + ' entity.');
          } else if (SP.STATIC[t.type]) {
            ot.type = t.type;
            if (ot.entity) rep(tn, 'entity', ot.entity, 'A ' + t.type + ' tile is static and takes no entity.');
          } else {
            rep(tn, 'type', t.type, 'Use climate, media, camera, weather, haimage, text, image or clock.');
          }
        }
        // Size and position are set on the tile, not in the skin (decision 66).
        if (t.size != null) rep(tn, 'size', t.size, 'Removed. Use width and height (decision 68).');
        if (t.width != null || t.height != null) {
          var w = t.width, h = t.height;
          if (t.width == null || t.height == null) rep(tn, 'width', w, 'Set both width and height in px.');
          else if (!isWhole(w) || !isWhole(h)) rep(tn, 'width', w, 'Use whole px values for width and height.');
          else if (ot.type && (SP.STATIC[ot.type] || SP.SENSOR[ot.type])) ot.size = [w, h];
          else {
            var why = ot.type ? SP.checkSpecialSize(ot.type, w, h) : SP.checkBasicSize(w, h);
            if (why) rep(tn, 'width', w, why);
            else ot.size = [w, h];
          }
        }
        if (t.x != null || t.y != null) {
          if (!isWhole(t.x) || !isWhole(t.y) || t.x < 0 || t.y < 0) rep(tn, 'x', t.x, 'Use whole px values from 0 for x and y.');
          else ot.position = {x: t.x, y: t.y};
        }
        if (t['ratio-lock'] != null) {
          if (typeof t['ratio-lock'] === 'boolean') ot.ratioLock = t['ratio-lock'];
          else rep(tn, 'ratio-lock', t['ratio-lock'], 'Use true or false.');
        }
        out.tiles.push(ot);
        var pref = {tile: TILE_KEYS, text: TEXT_KEYS, state: TEXT_KEYS, icon: ICON_KEYS, content: CONTENT_KEYS, controls: CONTROLS_KEYS};
        Object.keys(t).forEach(function (sec) {
          if (['kind', 'standard', 'entity', 'id', 'popup', 'show', 'zones', 'visual', 'type', 'size', 'width', 'height', 'x', 'y', 'ratio-lock', 'name', 'tap-action'].indexOf(sec) >= 0) return;
          // Fields of a special tile type, and hours of a history visual, are flat keys on the tile (decision 55).
          var tf = ot.type ? SP.typeFields(ot.type) : null;
          if (tf && tf[sec] !== undefined) {
            var fr = SP.SPECIAL[ot.type] ? SP.checkFieldValue(ot.type, sec, t[sec]) : SP.checkSensorField(ot.type, sec, t[sec]);
            if (fr) rep(tn, sec, t[sec], fr);
            else { ot.fields = ot.fields || {}; ot.fields[sec] = t[sec]; }
            return;
          }

          // Controls only apply to light and cover entities (spec decision 39). Other tiles ignore them silently.
          if (sec === 'controls' && CONTROL_DOMAINS.indexOf(ot.entity ? ot.entity.split('.')[0] : '') < 0) return;
          if (!STYLE[sec]) { rep(tn, sec, t[sec], 'Not a section in format 2.'); return; }
          checkSection(tn, sec, t[sec]);
        });
      });
    } else if (tiles != null) {
      rep('document', 'tiles', tiles, 'tiles must be a list.');
    }
    return {doc: out, reports: reports};
  }

  var api = {CONTROL_PROPERTIES: CONTROL_PROPERTIES, checkDarkMode: checkDarkMode, load: load, isColour: isColour, isPx: isPx, isPadding: isPadding, STANDARD: STANDARD, DOMAIN_VISUAL: DOMAIN_VISUAL, KINDS: KINDS};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashFormat2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

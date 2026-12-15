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
  var ALIGN_X = ['left', 'center', 'right'];
  var ALIGN_Y = ['top', 'center', 'bottom'];
  var SHOW_KEYS = ['icon', 'text', 'state', 'switch', 'extras', 'frame'];
  var TILE_KEYS = ['background-color', 'border-width', 'border-color', 'border-radius', 'padding', 'opacity', 'overflow', 'box-shadow'];
  var TEXT_KEYS = ['font-family', 'font-size', 'font-weight', 'color', 'line-height', 'letter-spacing'];
  var ICON_KEYS = ['size', 'color', 'background-color', 'frame-show', 'frame-shape', 'frame-corners', 'frame-size', 'frame-color'];
  var ELEMENTS = ['icon', 'text', 'state', 'slider'];
  var CONTENT_KEYS = [];
  // The controls element draws a bar or fill from the brightness of the entity (spec section 5.5, decisions 89 to 92).
  var CONTROLS_EL_KEYS = ['kind', 'slider', 'edge', 'direction', 'size', 'width', 'autoscale', 'color', 'align-x', 'align-y'];
  var SLIDER_PLACES = ['off', 'tile', 'zone'];
  var CONTROLS_KINDS = ['tool', 'fill'];
  var CONTROLS_EDGES = ['top', 'bottom', 'left', 'right'];
  var CONTROLS_DIRECTIONS = ['up', 'right', 'down', 'left'];
  var CONTROLS_DEFAULTS = {kind: 'tool', sliderPlace: 'off', edge: 'bottom', direction: 'right', size: 100, width: 4, autoscale: true, color: '#44739e', 'align-x': 'center', 'align-y': 'center'};
  var STANDARD = {
    std_btn: {kind: 'button', entity: 'light.living_room_placeholder', size: [160, 160]},
    std_ld: {kind: 'landscape', entity: 'switch.coffee_machine_placeholder', size: [420, 160]},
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
    'zone': 'Put the element in the order list of its zone (zones.<zone>.order, decision 117).',
    'order': 'Put the element in the order list of its zone (zones.<zone>.order, decision 117).',
    'text-transform': 'Removed. Capitals are no longer supported.',
    'icon.margin': 'Removed. Use tile.padding.',
    'content.show-switch': 'Use show.switch, or the zone of the element.',
    'content.percentage-bars': 'Use the zone of the element.',
    'content.cover-buttons': 'Use the zone of the element.'
  };
  // The slider property of each domain: the Home Assistant state attribute that the slider reads (spec decision 40).
  var SLIDER_PROPERTIES = {light: 'brightness', cover: 'current_position'};
  var NAMED = ['black', 'white', 'red', 'green', 'blue', 'yellow', 'orange', 'purple', 'grey', 'gray', 'transparent'];
  // Domains that have a visual. An entity whose domain is not listed uses the generic visual `domain`.
  // Gauge and history are tile types that take a sensor entity (spec decision 56).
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
  // A corner radius in px or % (decision 127). A number without unit is px.
  function isRadius(v) { return typeof v === 'number' && v >= 0 || (typeof v === 'string' && /^\d+(\.\d+)?(px|%)$/.test(v.trim())); }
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
  function isWhole(v) { return typeof v === 'number' && v % 1 === 0; }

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

  // The controls element (spec section 5.5). Invalid values fall back to the default and are reported.
  // A combination of edge and direction that does not fit is reported and set to the first valid direction for that edge.
  function checkControls(where, block, rep) {
    var out = {};
    Object.keys(block).forEach(function (k) {
      var v = block[k], cw = where + '.controls';
      if (CONTROLS_EL_KEYS.indexOf(k) < 0) { rep(cw, k, v, 'Not a controls property in format 2.'); return; }
      if (k === 'slider') {
        // The slider has only its place (decision 122). Its place decides where the bar is drawn.
        if (!isObj(v)) { rep(cw, k, v, 'slider is a mapping with place: off, tile or zone.'); return; }
        var sl = {};
        Object.keys(v).forEach(function (p) {
          if (p === 'drag') { if (isBool(v[p])) sl.drag = v[p]; else rep(cw + '.slider', p, v[p], 'Use true or false (decision 128).'); return; }
          if (p !== 'place') { rep(cw + '.slider', p, v[p], 'The slider has place and drag (decisions 122 and 128).'); return; }
          if (SLIDER_PLACES.indexOf(v[p]) < 0) { rep(cw + '.slider', p, v[p], 'Use off, tile or zone.'); return; }
          sl.place = v[p];
        });
        out.slider = sl;
        return;
      }
      if (k === 'kind' && CONTROLS_KINDS.indexOf(v) < 0) { rep(cw, k, v, 'Use tool or fill.'); return; }
      if (k === 'edge' && CONTROLS_EDGES.indexOf(v) < 0) { rep(cw, k, v, 'Use top, bottom, left or right.'); return; }
      if (k === 'direction' && CONTROLS_DIRECTIONS.indexOf(v) < 0) { rep(cw, k, v, 'Use up, right, down or left.'); return; }
      if (k === 'size' && !(Number.isInteger(v) && v >= 1 && v <= 4000)) { rep(cw, k, v, 'Use a whole px value from 1 to 4000.'); return; }
      if (k === 'width' && !(Number.isInteger(v) && v >= 1 && v <= 200)) { rep(cw, k, v, 'Use a whole px value from 1 to 200.'); return; }
      if (k === 'autoscale' && !isBool(v)) { rep(cw, k, v, 'Use true or false.'); return; }
      if (k === 'color' && !isColour(v)) { rep(cw, k, v, 'Use #rrggbbaa, rgba() or a named colour.'); return; }
      if (k === 'align-x' && ALIGN_X.indexOf(v) < 0) { rep(cw, k, v, 'Use left, center or right.'); return; }
      if (k === 'align-y' && ALIGN_Y.indexOf(v) < 0) { rep(cw, k, v, 'Use top, center or bottom.'); return; }
      out[k] = v;
    });
    var kind = out.kind != null ? out.kind : CONTROLS_DEFAULTS.kind;
    var sliderPlace = out.slider && out.slider.place != null ? out.slider.place : CONTROLS_DEFAULTS.sliderPlace;
    var edge = out.edge != null ? out.edge : CONTROLS_DEFAULTS.edge;
    var dir = out.direction != null ? out.direction : CONTROLS_DEFAULTS.direction;
    if (sliderPlace === 'tile' && kind === 'tool') {
      var horizontal = edge === 'top' || edge === 'bottom';
      var ok = horizontal ? (dir === 'left' || dir === 'right') : (dir === 'up' || dir === 'down');
      if (!ok && out.direction != null) rep(where + '.controls', 'direction', dir, 'Not valid for edge ' + edge + '. Use ' + (horizontal ? 'left or right' : 'up or down') + '.');
      if (!ok) out.direction = horizontal ? 'left' : 'up';
    }
    if (sliderPlace === 'tile' && out.size != null) rep(where + '.controls', 'size', out.size, 'Ignored with slider place tile: the line runs over the full side.');
    if (kind === 'fill' && out.color != null) rep(where + '.controls', 'color', out.color, 'Ignored with kind fill.');
    return out;
  }

  // Returns {doc, reports}. doc holds only the valid values, or null when the file is legacy.
  // The actions section: which elements activate or open a popup, and the feedback (decisions 69, 97, 114 and 123).
  var ACTION_KEYS = ['enable', 'activate', 'popup', 'feedback'];
  var ACTION_ELEMENTS = ['tile', 'icon', 'name', 'state'];
  var FEEDBACK_KEYS = ['haptic', 'audio', 'visual'];
  // It can be set in the general skin, a tile skin, the layout layer and on an instance.
  // docLevel is true for the general skin and the layout layer. Only there may the colour `pressed` be set (decision 125).
  function checkActions(where, ta, rep, docLevel) {
    if (!isObj(ta)) { rep(where, 'actions', ta, 'Use activate, popup and feedback.'); return null; }
    var kept = {}, seen = {};
    Object.keys(ta).forEach(function (k) {
      var v = ta[k];
      if (ACTION_KEYS.indexOf(k) < 0) { rep(where, 'actions.' + k, v, 'Use activate, popup or feedback.'); return; }
      if (k === 'enable') {
        // The main switch of actions (decision 124). false: the tile does nothing on a tap, and gives no feedback.
        if (!isBool(v)) rep(where, 'actions.enable', v, 'Use true or false.');
        else kept.enable = v;
        return;
      }
      if (k === 'feedback') {
        // Feedback is part of actions (decision 123). true is on, false is off and overrides the layer above.
        if (!isObj(v)) { rep(where, 'actions.feedback', v, 'feedback is a mapping with haptic, audio and visual.'); return; }
        var fb = {};
        Object.keys(v).forEach(function (f) {
          if (FEEDBACK_KEYS.indexOf(f) < 0) { rep(where, 'actions.feedback.' + f, v[f], 'Use haptic, audio or visual.'); return; }
          if (f === 'visual') {
            // visual is a block: enable (true or false) and pressed (one colour with alpha, decision 125).
            if (!isObj(v.visual)) { rep(where, 'actions.feedback.visual', v.visual, 'visual is a block with enable and pressed.'); return; }
            var vb = {};
            Object.keys(v.visual).forEach(function (vk) {
              if (vk === 'enable') { if (isBool(v.visual.enable)) vb.enable = v.visual.enable; else rep(where, 'actions.feedback.visual.enable', v.visual.enable, 'Use true or false.'); }
              else if (vk === 'pressed') {
                if (!docLevel) rep(where, 'actions.feedback.visual.pressed', v.visual.pressed, 'pressed is set in the general skin or the layout layer only (decision 125).');
                else if (isColour(v.visual.pressed)) vb.pressed = v.visual.pressed;
                else rep(where, 'actions.feedback.visual.pressed', v.visual.pressed, 'Use #RRGGBBAA, rgba() or a named colour.');
              }
              else rep(where, 'actions.feedback.visual.' + vk, v.visual[vk], 'Use enable or pressed.');
            });
            fb.visual = vb;
            return;
          }
          if (!isBool(v[f])) rep(where, 'actions.feedback.' + f, v[f], 'Use true or false.');
          else fb[f] = v[f];
        });
        kept.feedback = fb;
        return;
      }
      // activate and popup are lists of elements. An element is in one list only, and a list may be empty (decision 123).
      if (!Array.isArray(v)) { rep(where, 'actions.' + k, v, 'Use a list of tile, icon, name or state.'); return; }
      kept[k] = [];
      v.forEach(function (el) {
        if (ACTION_ELEMENTS.indexOf(el) < 0) rep(where, 'actions.' + k, el, 'Use tile, icon, name or state.');
        else if (seen[el]) rep(where, 'actions.' + k, el, 'An element is in one list only (decision 123).');
        else { seen[el] = true; kept[k].push(el); }
      });
    });
    return kept;
  }

  // An icon name like mdi:lightbulb, with its SVG path as text (decision 96).
  var ICON_NAME = /^[a-z0-9-]+:[a-z0-9-]+$/;
  function checkIcons(where, block, rep) {
    if (!isObj(block)) { rep(where, 'icons', block, 'icons must be a mapping of icon name to SVG path.'); return null; }
    var kept = {};
    Object.keys(block).forEach(function (name) {
      var v = block[name];
      if (!ICON_NAME.test(name)) rep(where + '.icons', name, v, 'Use a name like mdi:lightbulb.');
      else if (typeof v !== 'string' || !v || /[<>]/.test(v)) rep(where + '.icons', name, v, 'Use the SVG path as text, not a whole SVG element.');
      else kept[name] = v;
    });
    return kept;
  }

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
      if (doc['dark-mode'] != null) rep('document', 'dark-mode', doc['dark-mode'], 'Put dark-mode inside the layout block (decision 106).');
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
      if (p === 'border-radius' && sec === 'tile' && !isRadius(v)) { rep(where, path, v, 'Use px or %, for example 12px or 50% (decision 127).'); return; }
      if (p === 'padding' && !isPadding(v)) { rep(where, path, v, 'Use one to four whole px values from 0 to 100, for example 8px 12px.'); return; }
      if (/colou?r$/.test(p) && !isColour(v)) { rep(where, path, v, 'Use #rrggbbaa, rgba() or a named colour.'); return; }
    }
    // Returns the values that passed the check. Invalid values are reported and left out.
    function checkSection(where, sec, block) {
      if (!isObj(block)) { rep(where, sec, block, 'A section must be a mapping.'); return {}; }
      if (sec === 'controls') return checkControls(where, block, rep);
      var kept = {};
      Object.keys(block).forEach(function (p) {
        var n0 = reports.length;
        checkProp(where, sec, p, block[p]);
        if (reports.length === n0) kept[p] = block[p];
      });
      return kept;
    }
    // A skin's style: sections at the top, per state, and in dark mode.
    function checkStyle(where, block) {
      if (!isObj(block)) { rep(where, '', block, 'A style block must be a mapping.'); return; }
      Object.keys(block).forEach(function (sec) {
        if (!STYLE[sec]) { rep(where, sec, block[sec], 'Not a section in format 2.'); return; }
        checkSection(where, sec, block[sec]);
      });
    }
    var STYLE = {tile: TILE_KEYS, text: TEXT_KEYS, state: TEXT_KEYS, icon: ICON_KEYS, content: CONTENT_KEYS, controls: CONTROLS_EL_KEYS};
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
    // A dark block has the same sections and the same four states as the light level (decision 109).
    function checkStateBlock(where, block) {
      if (!isObj(block)) { rep(where, '', block, 'A dark block must be a mapping.'); return; }
      Object.keys(block).forEach(function (k) {
        if (k === 'states') {
          if (!isObj(block.states)) { rep(where, 'states', block.states, 'states must be a mapping.'); return; }
          Object.keys(block.states).forEach(function (st) {
            if (STATE_NAMES.indexOf(st) < 0) { rep(where + '.states', st, block.states[st], 'Use on, off, unavailable or pressed_down.'); return; }
            checkStyle(where + '.states.' + st, block.states[st]);
          });
        } else if (STYLE[k]) checkSection(where, k, block[k]);
        else rep(where, k, block[k], 'Not a section in format 2.');
      });
    }
    if (doc.dark != null) checkStateBlock('dark', doc.dark);
    // Icons: name to SVG path, in the general skin, a tile skin or the layout layer (decisions 96 and 111).
    if (doc.actions != null) { var acx = checkActions('document', doc.actions, rep, true); if (acx) out.actions = acx; }
    if (doc.icons != null) {
      var icx = checkIcons('document', doc.icons, rep);
      if (icx) out.icons = icx;
    }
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
      var zo = {}, seen = {};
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
        if (zv.order != null) {
          // Each zone holds all four elements in its order (decision 120).
          if (!Array.isArray(zv.order)) rep(zw, 'order', zv.order, 'Use a list of all four elements: icon, text, state, slider.');
          else {
            var ordSeen = {};
            out_z.order = [];
            zv.order.forEach(function (name) {
              if (ELEMENTS.indexOf(name) < 0) rep(zw, 'order', name, 'Use icon, text, state or slider.');
              else if (ordSeen[name]) rep(zw, 'order', name, 'Each element is in the order once (decision 120).');
              else { ordSeen[name] = true; out_z.order.push(name); }
            });
            ELEMENTS.forEach(function (name) {
              if (!ordSeen[name]) { rep(zw, 'order', name, 'The order must hold all four elements (decision 120).'); out_z.order.push(name); }
            });
          }
        }
        if (zv.assigned != null) {
          // The elements assigned to this zone, shown or not (decisions 120, 121).
          if (!Array.isArray(zv.assigned)) rep(zw, 'assigned', zv.assigned, 'Use a list of the elements assigned to this zone.');
          else {
            out_z.assigned = [];
            zv.assigned.forEach(function (name) {
              if (ELEMENTS.indexOf(name) < 0) rep(zw, 'assigned', name, 'Use icon, text, state or slider.');
              else if (seen[name]) rep(zw, 'assigned', name, 'An element is in one zone only (decision 121).');
              else { seen[name] = true; out_z.assigned.push(name); }
            });
          }
        }
        Object.keys(zv).forEach(function (k) {
          if (['background-color', 'align-x', 'align-y', 'split', 'order', 'assigned'].indexOf(k) < 0) rep(zw, k, zv[k], 'Not a zone property in format 2.');
        });
        zo[z] = out_z;
      });
      // When both zones give an assigned list, the two lists together hold every element once (decision 121).
      if (zo.primary && zo.secondary && zo.primary.assigned && zo.secondary.assigned) {
        ELEMENTS.forEach(function (name) {
          if (!seen[name]) {
            rep(where + '.zones', 'assigned', name, 'Missing from both assigned lists. It is placed in primary (decision 121).');
            zo.primary.assigned.push(name);
          }
        });
      }
      return zo;
    }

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
        if (t.actions != null) ot.tapAction = checkActions(tn, t.actions, rep);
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
                Object.keys(t).forEach(function (sec) {
          if (['kind', 'standard', 'entity', 'id', 'popup', 'show', 'zones', 'visual', 'type', 'size', 'width', 'height', 'x', 'y', 'ratio-lock', 'name', 'actions'].indexOf(sec) >= 0) return;
          // The fields of a special or sensor tile are grouped in the block special (decision 113).
          var tf = ot.type ? SP.typeFields(ot.type) : null;
          if (tf && tf[sec] !== undefined) { rep(tn, sec, t[sec], 'Put this field in the block special (decision 113).'); return; }
          if (sec === 'special') {
            if (!isObj(t.special)) { rep(tn, 'special', t.special, 'special is a block of the fields of a special tile.'); return; }
            Object.keys(t.special).forEach(function (f) {
              var ftf = ot.type ? SP.typeFields(ot.type) : null;
              if (!ftf || ftf[f] === undefined) { rep(tn, 'special.' + f, t.special[f], 'Not a field of this tile type.'); return; }
              var fr = SP.SPECIAL[ot.type] ? SP.checkFieldValue(ot.type, f, t.special[f]) : SP.checkSensorField(ot.type, f, t.special[f]);
              if (fr) rep(tn, 'special.' + f, t.special[f], fr);
              else { ot.fields = ot.fields || {}; ot.fields[f] = t.special[f]; }
            });
            return;
          }

          if (sec === 'sliders') { rep(tn, sec, t[sec], 'No longer a section. Put the slider in controls: controls.slider.place (decision 122).'); return; }
          if (!STYLE[sec]) { rep(tn, sec, t[sec], 'Not a section in format 2.'); return; }
          var kept = checkSection(tn, sec, t[sec]);
          if (Object.keys(kept).length) ot[sec] = kept;
        });
      });
    } else if (tiles != null) {
      rep('document', 'tiles', tiles, 'tiles must be a list.');
    }
    return {doc: out, reports: reports};
  }

  // A layout file (spec section 8.4, decisions 70, 71, 74, 86 and 88). Returns {doc, reports}.
  // options.skinExists(name) and options.tileSkinExists(skin, name) report unknown skins (decision 86).
  // An instance with no skin, or with an unknown tile skin, is reported and skipped; the rest of the layout loads.
  var LAYOUT_KEYS = ['format', 'name', 'skin', 'canvas', 'tiles', 'layout'];
  var INSTANCE_KEYS = ['skin', 'x', 'y', 'width', 'height', 'name', 'entity', 'actions', 'ratio-lock'];
  var OVERRIDE_SECTIONS = ['tile', 'text', 'state', 'icon', 'zones', 'controls'];
  var INSTANCE_FORBIDDEN = {kind: 'Set in the tile skin, not on the instance (decision 88).', standard: 'Set in the tile skin, not on the instance (decision 88).', type: 'Set in the tile skin, not on the instance (decision 88).', visual: 'Removed (decision 56).', size: 'Use width and height (decision 68).', position: 'Use x and y (decision 74).'};

  function loadLayout(doc, file, options) {
    options = options || {};
    var reports = [];
    var name = file || 'layout';
    function rep(section, property, value, fix) {
      reports.push({file: name, section: section, property: property, value: value, fix: fix});
    }
    if (!isObj(doc)) { rep('document', '', doc, 'The file must hold a mapping.'); return {doc: null, reports: reports}; }
    if (doc.format !== 2) { rep('document', 'format', doc.format, 'Legacy format. Re-save in the editor.'); return {doc: null, reports: reports}; }
    var out = {format: 2, tiles: []};
    if (doc.name != null) out.name = String(doc.name);
    Object.keys(doc).forEach(function (k) {
      if (LAYOUT_KEYS.indexOf(k) >= 0) return;
      if (k === 'style') rep('document', k, doc[k], 'Style is set in the skin, not in the layout (decision 71).');
      else if (k === 'dark-mode' || k === 'background') rep('document', k, doc[k], 'Put ' + k + ' inside the layout block (decision 106).');
      else rep('document', k, doc[k], 'Not a layout key in format 2.');
    });
    if (typeof doc.skin === 'string' && doc.skin) {
      out.skin = doc.skin;
      if (options.skinExists && !options.skinExists(doc.skin)) rep('document', 'skin', doc.skin, 'Unknown skin. The layout is shown without its skin values (decision 86).');
    } else {
      rep('document', 'skin', doc.skin, 'A layout names its skin by name (decision 70).');
    }
    if (doc.canvas != null) {
      var cv = doc.canvas;
      if (!isObj(cv) || !isWhole(cv.width) || !isWhole(cv.height) || cv.width <= 0 || cv.height <= 0) rep('document', 'canvas', cv, 'Use width and height in whole px, for example 1920 and 1080.');
      else out.canvas = {width: cv.width, height: cv.height};
    }
    // The layout layer: the settings for all tiles of this layout (decision 106). It uses the same rules as a skin.
    if (doc.layout != null) {
      if (!isObj(doc.layout)) rep('document', 'layout', doc.layout, 'layout must be a mapping of settings for all tiles.');
      else {
        var lay = load(Object.assign({format: 2}, doc.layout), name);
        lay.reports.forEach(function (r) { reports.push(r); });
        if (lay.doc) {
          var L = {};
          Object.keys(lay.doc).forEach(function (k) { if (k !== 'format' && k !== 'tiles') L[k] = lay.doc[k]; });
          out.layout = L;
        }
      }
    }
    if (!Array.isArray(doc.tiles)) {
      if (doc.tiles != null) rep('document', 'tiles', doc.tiles, 'tiles must be a list of tile blocks.');
      return {doc: out, reports: reports};
    }
    doc.tiles.forEach(function (item, i) {
      var path = 'tiles[' + i + '].tile';
      if (!isObj(item) || !isObj(item.tile)) { rep('tiles[' + i + ']', '', item, 'Each instance is a tile block: tile: {skin, x, y, width, height}.'); return; }
      var t = item.tile;
      Object.keys(item).forEach(function (k) { if (k !== 'tile') rep('tiles[' + i + ']', k, item[k], 'Only tile is allowed in a list item.'); });
      Object.keys(t).forEach(function (k) {
        if (k === 'special') return;
        if (INSTANCE_FORBIDDEN[k]) rep(path, k, t[k], INSTANCE_FORBIDDEN[k]);
        else if (INSTANCE_KEYS.indexOf(k) < 0 && OVERRIDE_SECTIONS.indexOf(k) < 0 && k !== 'skin') rep(path, k, t[k], 'Not an instance property in format 2.');
      });
      if (typeof t.skin !== 'string' || !t.skin) { rep(path, 'skin', t.skin, 'An instance names its tile skin. It is skipped (decision 86).'); return; }
      if (options.tileSkinExists && !options.tileSkinExists(out.skin, t.skin)) { rep(path, 'skin', t.skin, 'Unknown tile skin. This instance is skipped (decision 86). On save the layout offers to remove it.'); return; }
      var inst = {skin: t.skin};
      // The field values of a special tile on the instance (decision 113). Checked against the type of the tile skin when the caller gives it.
      if (t.special != null) {
        if (!isObj(t.special)) rep(path, 'special', t.special, 'special is a block of field values.');
        else {
          var ty = options.tileTypeOf ? options.tileTypeOf(out.skin, t.skin) : null;
          var spKept = {};
          Object.keys(t.special).forEach(function (f) {
            if (ty) {
              var tfs = SP.typeFields(ty);
              if (!tfs || tfs[f] === undefined) { rep(path, 'special.' + f, t.special[f], 'Not a field of this tile type.'); return; }
              var fr = SP.SPECIAL[ty] ? SP.checkFieldValue(ty, f, t.special[f]) : SP.checkSensorField(ty, f, t.special[f]);
              if (fr) { rep(path, 'special.' + f, t.special[f], fr); return; }
            }
            spKept[f] = t.special[f];
          });
          if (Object.keys(spKept).length) inst.special = spKept;
        }
      }
      if (!isWhole(t.x) || !isWhole(t.y) || t.x < 0 || t.y < 0) rep(path, 'x', t.x, 'Use whole px values from 0 for x and y.');
      else { inst.x = t.x; inst.y = t.y; }
      if (t.width == null || t.height == null) rep(path, 'width', t.width, 'width and height are written when the tile is placed (decision 88).');
      else if (!isWhole(t.width) || !isWhole(t.height) || t.width < 20 || t.height < 20 || t.width > 960 || t.height > 960) rep(path, 'width', t.width, 'Use whole px values from 20 to 960 for width and height.');
      else { inst.width = t.width; inst.height = t.height; }
      if (t.name != null) { if (typeof t.name === 'string') inst.name = t.name; else rep(path, 'name', t.name, 'Use a text.'); }
      if (t.entity != null) { if (typeof t.entity === 'string' && ENTITY_ID.test(t.entity)) inst.entity = t.entity; else rep(path, 'entity', t.entity, 'Use a Home Assistant entity id, for example light.kitchen.'); }
      if (t['ratio-lock'] != null) { if (isBool(t['ratio-lock'])) inst['ratio-lock'] = t['ratio-lock']; else rep(path, 'ratio-lock', t['ratio-lock'], 'Use true or false.'); }
      if (t.actions != null) inst.tapAction = checkActions(path, t.actions, rep);
      // Overrides of the tile skin are checked with the rules of a tile in a skin.
      var probe = {format: 2, tiles: [{kind: 'button'}]};
      OVERRIDE_SECTIONS.forEach(function (sec) { if (t[sec] != null) probe.tiles[0][sec] = t[sec]; });
      var checked = load(probe, name);
      checked.reports.forEach(function (r) { r.section = r.section.replace('tiles[0]', path); reports.push(r); });
      if (checked.doc && checked.doc.tiles && checked.doc.tiles[0]) {
        var ov = checked.doc.tiles[0];
        // Overrides are the sections written directly on the instance, as in the layout layer (decision 112).
        OVERRIDE_SECTIONS.forEach(function (sec) { if (ov[sec] !== undefined) inst[sec] = ov[sec]; });
      }
      out.tiles.push(inst);
    });
    return {doc: out, reports: reports};
  }

  var api = {SLIDER_PROPERTIES: SLIDER_PROPERTIES, checkDarkMode: checkDarkMode, load: load, loadLayout: loadLayout, isColour: isColour, isPx: isPx, isRadius: isRadius, isPadding: isPadding, STANDARD: STANDARD, DOMAIN_VISUAL: DOMAIN_VISUAL, KINDS: KINDS};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashFormat2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

// DASH file format 2: shared validation for the editor and the viewer.
// Pure functions, no DOM. The spec is docs/FILE-FORMAT.md.
// Exported as window.DashFormat2 in the browser. Format 1 is legacy and is not read (decision 133).
// The viewer never stops loading because of a value: each invalid value is reported and ignored.
(function (root) {
  'use strict';
  // Special tiles, sensor visuals and state colours (spec decisions 44 to 54).
  var SP = typeof require === 'function' ? require('./dash-special-2.js') : root.DashSpecial2;

  var KINDS = ['button', 'landscape', 'portrait'];
  var ZONE_NAMES = ['primary', 'secondary'];
  var ALIGN_X = ['left', 'center', 'right'];
  var ALIGN_Y = ['top', 'center', 'bottom'];
  var SHOW_KEYS = ['icon', 'text', 'state', 'switch', 'extras', 'frame', 'tile'];
  var TILE_KEYS = ['background-color', 'background-image', 'background-fit', 'border-width', 'border-color', 'border-radius', 'padding', 'opacity', 'overflow', 'box-shadow'];
  // A picture: a file name or a /dash/ path, never .. (decisions 135 and 140).
  function isPicture(v) { return typeof v === 'string' && /^(\/dash\/)?(?!.*\.\.)[\w\-. \/]{1,200}\.(png|jpe?g|gif|webp|svg)$/i.test(v); }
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
    // With kind fill the filled part takes this colour (decision 137).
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
  // An icon per Home Assistant state, for example {on: mdi:lightbulb-on, off: mdi:lightbulb-off} (decision 143).
  function checkStateIcons(where, block, rep) {
    if (!isObj(block)) { rep(where, 'state-icons', block, 'state-icons is a mapping of state to icon name.'); return null; }
    var kept = {};
    Object.keys(block).forEach(function (st) {
      if (!/^[a-z0-9_]{1,40}$/.test(st)) { rep(where + '.state-icons', st, block[st], 'Use the Home Assistant state name, for example on, off, open or locked.'); return; }
      if (typeof block[st] !== 'string' || !ICON_NAME.test(block[st])) { rep(where + '.state-icons', st, block[st], 'Use an icon name such as mdi:lightbulb-on.'); return; }
      kept[st] = block[st];
    });
    return kept;
  }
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

  // opts.tileSkin: the tiles are tile skins, so an entity is not needed (the instance names it).
  function load(doc, file, opts) {
    opts = opts || {};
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
      if (p === 'background-image' && sec === 'tile' && !isPicture(v)) { rep(where, path, v, 'Use the file name of a picture (png, jpg, gif, webp or svg) (decision 140).'); return; }
      if (p === 'background-fit' && sec === 'tile' && ['cover', 'contain', 'fill'].indexOf(v) < 0) { rep(where, path, v, 'Use cover, contain or fill (decision 140).'); return; }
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
    // Returns the sections that passed the check.
    function checkStyle(where, block) {
      var kept = {};
      if (!isObj(block)) { rep(where, '', block, 'A style block must be a mapping.'); return kept; }
      Object.keys(block).forEach(function (sec) {
        if (!STYLE[sec]) { rep(where, sec, block[sec], 'Not a section in format 2.'); return; }
        var k = checkSection(where, sec, block[sec]);
        if (Object.keys(k).length) kept[sec] = k;
      });
      return kept;
    }
    // Show flags of a level (section 9, decisions 98 and 115). Returns the kept flags.
    function checkShow(where, block) {
      var kept = {};
      if (!isObj(block)) { rep(where, 'show', block, 'show must be a mapping of flags.'); return kept; }
      Object.keys(block).forEach(function (k) {
        if (SHOW_KEYS.indexOf(k) < 0) rep(where + '.show', k, block[k], 'Not a show flag in format 2.');
        else if (!isBool(block[k])) rep(where + '.show', k, block[k], 'Use true or false.');
        else kept[k] = block[k];
      });
      return kept;
    }
    var STYLE = {tile: TILE_KEYS, text: TEXT_KEYS, state: TEXT_KEYS, icon: ICON_KEYS, content: CONTENT_KEYS, controls: CONTROLS_EL_KEYS};
    var STATE_NAMES = ['on', 'off', 'unavailable', 'pressed_down'];
    var BG_KEYS = ['color', 'image', 'fit', 'opacity'];
    var base = {};
    Object.keys(STYLE).forEach(function (sec) { if (doc[sec] != null) base[sec] = doc[sec]; });
    if (Object.keys(base).length) { var kb = checkStyle('skin', base); Object.keys(kb).forEach(function (sec) { out[sec] = kb[sec]; }); }
    if (doc.states != null) {
      if (!isObj(doc.states)) rep('document', 'states', doc.states, 'states must be a mapping.');
      else {
        out.states = {};
        Object.keys(doc.states).forEach(function (st) {
          if (STATE_NAMES.indexOf(st) < 0) { rep('states', st, doc.states[st], 'Use on, off, unavailable or pressed_down.'); return; }
          out.states[st] = checkStyle('states.' + st, doc.states[st]);
        });
      }
    }
    // A dark block has the same sections and the same four states as the light level (decision 109).
    // The page background of a level, also inside dark (decisions 42, 43 and 139).
    function checkBackground(where, block) {
      var kept = {};
      if (!isObj(block)) { rep(where, '', block, 'background must be a mapping.'); return kept; }
      Object.keys(block).forEach(function (k) {
        var v = block[k];
        if (BG_KEYS.indexOf(k) < 0) { rep(where, k, v, 'Use color, image, fit or opacity.'); return; }
        if (k === 'color' && !isColour(v)) { rep(where, k, v, 'Use #rrggbbaa, rgba() or a named colour.'); return; }
        if (k === 'opacity' && !(typeof v === 'number' && v >= 0 && v <= 1)) { rep(where, k, v, 'Use a number from 0 to 1.'); return; }
        if (k === 'fit' && ['cover', 'contain', 'fill'].indexOf(v) < 0) { rep(where, k, v, 'Use cover, contain or fill.'); return; }
        kept[k] = v;
      });
      return kept;
    }
    function checkStateBlock(where, block) {
      var kept = {};
      if (!isObj(block)) { rep(where, '', block, 'A dark block must be a mapping.'); return kept; }
      Object.keys(block).forEach(function (k) {
        if (k === 'states') {
          if (!isObj(block.states)) { rep(where, 'states', block.states, 'states must be a mapping.'); return; }
          kept.states = {};
          Object.keys(block.states).forEach(function (st) {
            if (STATE_NAMES.indexOf(st) < 0) { rep(where + '.states', st, block.states[st], 'Use on, off, unavailable or pressed_down.'); return; }
            kept.states[st] = checkStyle(where + '.states.' + st, block.states[st]);
          });
        } else if (k === 'background') kept.background = checkBackground(where + '.background', block.background);
        else if (STYLE[k]) { var ks = checkSection(where, k, block[k]); if (Object.keys(ks).length) kept[k] = ks; }
        else rep(where, k, block[k], 'Not a section in format 2.');
      });
      return kept;
    }
    if (doc.dark != null) out.dark = checkStateBlock('dark', doc.dark);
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
      else out.background = checkBackground('background', doc.background);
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
        // The icon name (decisions 96 and 134). The section icon holds the look of the icon.
        if (t['icon-name'] != null) { if (typeof t['icon-name'] === 'string' && ICON_NAME.test(t['icon-name'])) ot.iconName = t['icon-name']; else rep(tn, 'icon-name', t['icon-name'], 'Use an icon name such as mdi:lightbulb.'); }
        if (t['state-icons'] != null) { var sti = checkStateIcons(tn, t['state-icons'], rep); if (sti) ot.stateIcons = sti; }
        if (t.zones != null) {
          if (ot.kind && !ot.type) ot.zones = checkZones(tn, t.zones);
          else rep(tn, 'zones', t.zones, 'This tile type has no zones (decision 30).');
        }
        if (t.type != null) {
          if (SP.SPECIAL[t.type] || SP.SENSOR[t.type]) {
            var need = (SP.SPECIAL[t.type] || SP.SENSOR[t.type]).domain;
            ot.type = t.type;
            if (!ot.entity) { if (!opts.tileSkin) rep(tn, 'entity', null, 'A ' + t.type + ' tile needs an entity of domain ' + need + '.'); }
            else if (ot.entity.split('.')[0] !== need) rep(tn, 'entity', ot.entity, 'A ' + t.type + ' tile needs a ' + need + ' entity.');
          } else if (SP.STATIC[t.type]) {
            ot.type = t.type;
            if (ot.entity) rep(tn, 'entity', ot.entity, 'A ' + t.type + ' tile is static and takes no entity.');
          } else {
            if (t.type === 'sensor' || t.type === 'binary') rep(tn, 'type', t.type, 'There is no sensor tile. Use std_btn, std_ld or std_pt, or gauge or history for a sensor (decision 138).');
            else rep(tn, 'type', t.type, 'Use climate, media, camera, weather, haimage, gauge, history, text, image or clock.');
          }
        }
        // Size and position are set on the tile, not in the skin (decision 66).
        if (t.size != null) rep(tn, 'size', t.size, 'Removed. Use width and height (decision 68).');
        if (t.width != null || t.height != null) {
          var w = t.width, h = t.height;
          if (t.width == null || t.height == null) rep(tn, 'width', w, 'Set both width and height in px.');
          else if (!isWhole(w) || !isWhole(h)) rep(tn, 'width', w, 'Use whole px values for width and height.');
          else if (ot.type && (SP.STATIC[ot.type] || SP.SENSOR[ot.type])) { var wy = SP.checkBasicSize(w, h); if (wy) rep(tn, 'width', w, wy); else ot.size = [w, h]; }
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
          if (['kind', 'standard', 'entity', 'id', 'popup', 'zones', 'visual', 'type', 'size', 'width', 'height', 'x', 'y', 'ratio-lock', 'name', 'actions', 'icon-name', 'state-icons'].indexOf(sec) >= 0) return;
          if (sec === 'show') { ot.show = checkShow(tn, t.show); return; }
          if (sec === 'icon' && typeof t.icon === 'string') { rep(tn, 'icon', t.icon, 'The icon name goes in icon-name; icon is the icon section (decision 134).'); return; }
          if (sec === 'states') {
            if (!isObj(t.states)) { rep(tn, 'states', t.states, 'states must be a mapping.'); return; }
            ot.states = {};
            Object.keys(t.states).forEach(function (st) {
              if (STATE_NAMES.indexOf(st) < 0) { rep(tn + '.states', st, t.states[st], 'Use on, off, unavailable or pressed_down.'); return; }
              ot.states[st] = checkStyle(tn + '.states.' + st, t.states[st]);
            });
            return;
          }
          if (sec === 'dark') { ot.dark = checkStateBlock(tn + '.dark', t.dark); return; }
          if (sec === 'icons') { var ic = checkIcons(tn, t.icons, rep); if (ic) ot.icons = ic; return; }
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
  var LAYOUT_KEYS = ['format', 'name', 'skin', 'canvas', 'tiles', 'layout', 'editor'];
  // Settings that only the editor uses (decision 142). The viewer ignores them.
  var GRID_KEYS = ['columns', 'rows', 'size', 'squares', 'module'];
  var EDITOR_TILE_KEYS = ['lock', 'hidden', 'group'];
  var INSTANCE_KEYS = ['skin', 'x', 'y', 'width', 'height', 'name', 'entity', 'actions', 'ratio-lock', 'show', 'icon-name', 'state-icons', 'editor'];
  var OVERRIDE_SECTIONS = ['tile', 'text', 'state', 'icon', 'zones', 'controls'];
  var INSTANCE_FORBIDDEN = {kind: 'Set in the tile skin, not on the instance (decision 88).', standard: 'Set in the tile skin, not on the instance (decision 88).', type: 'Set in the tile skin, not on the instance (decision 88).', visual: 'Removed (decision 56).', size: 'Use width and height (decision 68).', position: 'Use x and y (decision 74).'};

  function loadLayout(doc, file, options) {
    options = options || {};
    // The system skin has the standard tile skins and one per special type (decisions 77 and 146).
    var ownExists = options.tileSkinExists, ownType = options.tileTypeOf;
    if (ownExists) options = Object.assign({}, options, {tileSkinExists: function (sk, n) { return !!SYSTEM.tileSkins[n] || ownExists(sk, n); }});
    options = Object.assign({}, options, {tileTypeOf: function (sk, n) { var t = ownType ? ownType(sk, n) : null; return t || (SYSTEM.tileSkins[n] && SYSTEM.tileSkins[n].type) || null; }});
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
    if (doc.editor != null) {
      if (!isObj(doc.editor)) rep('document', 'editor', doc.editor, 'editor is a mapping with grid (decision 142).');
      else {
        out.editor = {};
        Object.keys(doc.editor).forEach(function (k) {
          var v = doc.editor[k];
          if (k !== 'grid') { rep('editor', k, v, 'Use grid (decision 142).'); return; }
          if (!isObj(v)) { rep('editor', 'grid', v, 'grid is a mapping with columns, rows, size, squares and module.'); return; }
          var g = {};
          Object.keys(v).forEach(function (gk) {
            var gv = v[gk];
            if (GRID_KEYS.indexOf(gk) < 0) rep('editor.grid', gk, gv, 'Use columns, rows, size, squares or module.');
            else if (gk === 'squares') { if (isBool(gv)) g.squares = gv; else rep('editor.grid', gk, gv, 'Use true or false.'); }
            else if (isWhole(gv) && gv > 0) g[gk] = gv;
            else rep('editor.grid', gk, gv, 'Use a whole number above 0.');
          });
          out.editor.grid = g;
        });
      }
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
      var tType = t.skin && options.tileTypeOf ? options.tileTypeOf(out.skin, t.skin) : null;
      var minSize = tType && (SP.SPECIAL[tType] || SP.SENSOR[tType]) ? 80 : 20, maxW = out.canvas ? out.canvas.width : 1920, maxH = out.canvas ? out.canvas.height : 1080;
      if (!isWhole(t.x) || !isWhole(t.y) || t.x < 0 || t.y < 0) rep(path, 'x', t.x, 'Use whole px values from 0 for x and y.');
      else { inst.x = t.x; inst.y = t.y; }
      if (t.width == null || t.height == null) rep(path, 'width', t.width, 'width and height are written when the tile is placed (decision 88).');
      // A tile is at least 20 px (a special tile 80 px) and at most the canvas (decision 145).
      else if (!isWhole(t.width) || !isWhole(t.height) || t.width < minSize || t.height < minSize || t.width > maxW || t.height > maxH) rep(path, 'width', t.width, 'Use whole px values from ' + minSize + ' up to the canvas, ' + maxW + ' x ' + maxH + ', for width and height (decision 145).');
      else { inst.width = t.width; inst.height = t.height; }
      if (t.name != null) { if (typeof t.name === 'string') inst.name = t.name; else rep(path, 'name', t.name, 'Use a text.'); }
      if (t['state-icons'] != null) { var si = checkStateIcons(path, t['state-icons'], rep); if (si) inst.stateIcons = si; }
      if (t.editor != null) {
        if (!isObj(t.editor)) rep(path, 'editor', t.editor, 'editor is a mapping with lock, hidden and group (decision 142).');
        else {
          var ed = {};
          Object.keys(t.editor).forEach(function (k) {
            var v = t.editor[k];
            if (EDITOR_TILE_KEYS.indexOf(k) < 0) rep(path + '.editor', k, v, 'Use lock, hidden or group (decision 142).');
            else if (k === 'group') { if (typeof v === 'string' && v.length <= 60) ed.group = v; else rep(path + '.editor', k, v, 'Use a group name of at most 60 characters.'); }
            else if (!isBool(v)) rep(path + '.editor', k, v, 'Use true or false.');
            else ed[k] = v;
          });
          inst.editor = ed;
        }
      }
      if (t.entity != null) { if (typeof t.entity === 'string' && ENTITY_ID.test(t.entity)) inst.entity = t.entity; else rep(path, 'entity', t.entity, 'Use a Home Assistant entity id, for example light.kitchen.'); }
      if (t['ratio-lock'] != null) { if (isBool(t['ratio-lock'])) inst['ratio-lock'] = t['ratio-lock']; else rep(path, 'ratio-lock', t['ratio-lock'], 'Use true or false.'); }
      if (t.actions != null) inst.tapAction = checkActions(path, t.actions, rep);
      // Show flags on the instance, including show.tile (decisions 98 and 115).
      if (t.show != null) {
        if (!isObj(t.show)) rep(path, 'show', t.show, 'show must be a mapping of flags.');
        else {
          var sh = {};
          Object.keys(t.show).forEach(function (k) {
            if (SHOW_KEYS.indexOf(k) < 0) rep(path + '.show', k, t.show[k], 'Not a show flag in format 2.');
            else if (!isBool(t.show[k])) rep(path + '.show', k, t.show[k], 'Use true or false. It is ignored (decision 98).');
            else sh[k] = t.show[k];
          });
          inst.show = sh;
        }
      }
      // An instance holds only the icon name, never SVG data (decision 111).
      if (t['icon-name'] != null) {
        if (typeof t['icon-name'] === 'string' && ICON_NAME.test(t['icon-name'])) inst.iconName = t['icon-name']; else rep(path, 'icon-name', t['icon-name'], 'Use an icon name such as mdi:lightbulb.');
      }
      if (typeof t.icon === 'string') rep(path, 'icon', t.icon, 'The icon name goes in icon-name; icon is the icon section (decision 134).');
      // Overrides of the tile skin are checked with the rules of a tile in a skin.
      var probe = {format: 2, tiles: [{kind: 'button'}]};
      OVERRIDE_SECTIONS.forEach(function (sec) { if (t[sec] != null && !(sec === 'icon' && typeof t[sec] === 'string')) probe.tiles[0][sec] = t[sec]; });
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


  // ---------- Skin file (spec section 8.1, decision 87) ----------
  // A skin file has `general` (the settings for all tiles) and `tile-skins` (a block per tile skin).
  // Returns {doc: {format, name, general, tileSkins}, reports}.
  function loadSkin(doc, file) {
    var name = file || 'skin', reports = [];
    function rep(section, property, value, fix) { reports.push({file: name, section: section, property: property, value: value, fix: fix}); }
    if (!isObj(doc)) { rep('document', '', doc, 'The file must hold a mapping.'); return {doc: null, reports: reports}; }
    if (doc.format !== 2) { rep('document', 'format', doc.format, 'Legacy format. It is not opened or converted (decision 133).'); return {doc: null, reports: reports}; }
    var out = {format: 2, general: {}, tileSkins: {}};
    if (doc.name != null) out.name = String(doc.name);
    Object.keys(doc).forEach(function (k) {
      // saved is the App's save stamp, not a skin setting.
      if (['format', 'name', 'saved', 'general', 'tile-skins'].indexOf(k) < 0) rep('document', k, doc[k], 'A skin holds general and tile-skins (decision 87).');
    });
    if (doc.general != null) {
      if (!isObj(doc.general)) rep('document', 'general', doc.general, 'general must be a mapping.');
      else {
        if (doc.general.tiles != null) rep('general', 'tiles', doc.general.tiles, 'Tile skins go in tile-skins.');
        var g = {}; Object.keys(doc.general).forEach(function (k) { if (k !== 'tiles') g[k] = doc.general[k]; });
        g.format = 2;
        var gr = load(g, name);
        gr.reports.forEach(function (r) { r.section = 'general.' + r.section; reports.push(r); });
        if (gr.doc) Object.keys(gr.doc).forEach(function (k) { if (k !== 'format') out.general[k] = gr.doc[k]; });
      }
    }
    var ts = doc['tile-skins'];
    if (ts != null && !isObj(ts)) rep('document', 'tile-skins', ts, 'tile-skins must be a mapping of name to tile skin.');
    else if (ts != null) Object.keys(ts).forEach(function (n) {
      var b = ts[n], where = 'tile-skins.' + n;
      if (!/^[A-Za-z0-9_\-]{1,60}$/.test(n)) { rep('tile-skins', n, b, 'Use letters, digits, - and _ in a tile skin name.'); return; }
      if (!isObj(b)) { rep(where, '', b, 'A tile skin must be a mapping.'); return; }
      var probe = {};
      Object.keys(b).forEach(function (k) { probe[k] = b[k]; });
      if (STANDARD[n]) {
        if (probe.kind != null && probe.kind !== STANDARD[n].kind) rep(where, 'kind', probe.kind, n + ' is always ' + STANDARD[n].kind + '.');
        delete probe.kind; probe.standard = n;
      }
      var r = load({format: 2, tiles: [probe]}, name, {tileSkin: true});
      r.reports.forEach(function (x) { x.section = x.section.replace('tiles[0]', where); reports.push(x); });
      if (r.doc && r.doc.tiles && r.doc.tiles[0]) {
        var t = r.doc.tiles[0];
        if (STANDARD[n]) { t.kind = STANDARD[n].kind; delete t.standard; }
        delete t.visual;
        out.tileSkins[n] = t;
      }
    });
    // The standard tile skins are always in a skin (decision 77). A missing one falls back to the system skin.
    Object.keys(STANDARD).forEach(function (n) { if (!out.tileSkins[n]) rep('tile-skins', n, null, 'Missing. The system skin is used for ' + n + ' (decision 77).'); });
    return {doc: out, reports: reports};
  }

  // ---------- System skin (level 1, decisions 82 and 105) ----------
  // Holds a value for every setting. Values that the spec sets are marked with their decision.
  // The other values are placeholders until the owner's own skin replaces them (decision 105).
  var SYSTEM = {
    general: {
      tile: {'background-color': '#ffffff', 'border-width': '0px', 'border-color': 'transparent', 'border-radius': '12px', padding: '12px', opacity: 1, overflow: 'hidden', 'box-shadow': 'none'},
      text: {'font-family': 'Roboto', 'font-size': '16px', 'font-weight': 500, color: '#212121', 'line-height': 1.2, 'letter-spacing': '0px'},
      // No state section: a state value that no level sets follows the name (decision 136).
      icon: {size: '48px', color: '#44739e', 'background-color': 'transparent', 'frame-show': false, 'frame-shape': 'square', 'frame-size': '120%', 'frame-color': '#0000001a', 'frame-corners': '100%'},
      // Decisions 39, 89 to 92, 122 and 128.
      controls: {kind: 'tool', slider: {place: 'off', drag: false}, edge: 'bottom', direction: 'right', size: 100, width: 4, autoscale: true, color: '#44739e', 'align-x': 'center', 'align-y': 'center'},
      states: {on: {icon: {color: '#ffc107'}}, unavailable: {text: {color: '#9e9e9e'}, icon: {color: '#bdbdbd'}}},
      dark: {tile: {'background-color': '#1c1c1e'}, text: {color: '#f5f5f5'}, icon: {color: '#90a4ae'}},
      background: {color: '#fafafa'},
      show: {icon: true, text: true, state: true, 'switch': false, extras: true, frame: false, tile: true},
      // Decisions 69, 123 to 125.
      actions: {enable: true, activate: ['icon'], popup: ['name'], feedback: {haptic: true, audio: true, visual: {enable: true, pressed: '#80808050'}}},
      'dark-mode': {mode: 'light'}
    },
    // Decisions 16 to 18, 93, 95, 120 and 121.
    tileSkins: {
      std_btn: {kind: 'button', show: {text: false, state: false},
        zones: {primary: {'align-x': 'center', 'align-y': 'center', order: ['icon', 'text', 'state', 'slider'], assigned: ['icon', 'text', 'state', 'slider']}}},
      std_ld: {kind: 'landscape',
        zones: {primary: {split: 38.1, 'align-x': 'center', 'align-y': 'center', order: ['icon', 'text', 'state', 'slider'], assigned: ['icon']},
          secondary: {'align-x': 'left', 'align-y': 'center', order: ['text', 'state', 'slider', 'icon'], assigned: ['text', 'state', 'slider']}}},
      std_pt: {kind: 'portrait', show: {},
        zones: {primary: {split: 50, 'align-x': 'center', 'align-y': 'center', order: ['icon', 'text', 'state', 'slider'], assigned: ['icon']},
          secondary: {'align-x': 'center', 'align-y': 'bottom', order: ['text', 'state', 'slider', 'icon'], assigned: ['text', 'state', 'slider']}}}
    }
  };
  // A tile skin per special type, named after the type (decision 146). A skin may set its own; this one is the fallback.
  ['climate', 'media', 'camera', 'weather', 'haimage', 'gauge', 'history', 'text', 'image', 'clock'].forEach(function (t) { SYSTEM.tileSkins[t] = {type: t}; });
  // The tile skin a special type falls back to: a special tile has no zones (decision 30).
  var KIND_STANDARD = {button: 'std_btn', landscape: 'std_ld', portrait: 'std_pt'};

  // ---------- Shape (section 3) ----------
  // The kind that fits a width and height: landscape from 1.5 times as wide, portrait from 1.5 times as high.
  function shapeOf(w, h) {
    w = +w || 0; h = +h || 0;
    if (w > 0 && h > 0 && w >= h * 1.5) return 'landscape';
    if (w > 0 && h > 0 && h >= w * 1.5) return 'portrait';
    return 'button';
  }

  // ---------- Sections and values (section 5) ----------
  var T_COLOUR = 'colour', T_PX = 'px', T_RADIUS = 'radius', T_PAD = 'padding', T_OPACITY = 'opacity', T_BOOL = 'boolean', T_NUM = 'number', T_INT = 'int', T_FONT = 'font', T_WEIGHT = 'weight', T_PCT = 'percent';
  var TEXT_TYPES = {'font-family': T_FONT, 'font-size': T_PX, 'font-weight': T_WEIGHT, color: T_COLOUR, 'line-height': T_NUM, 'letter-spacing': T_PX};
  var SECTIONS = {
    tile: {'background-color': T_COLOUR, 'background-image': 'picture', 'background-fit': ['cover', 'contain', 'fill'], 'border-width': T_PX, 'border-color': T_COLOUR, 'border-radius': T_RADIUS, padding: T_PAD, opacity: T_OPACITY, overflow: ['visible', 'hidden'], 'box-shadow': ['none', 'sm', 'md', 'lg']},
    text: TEXT_TYPES,
    state: TEXT_TYPES,
    icon: {size: T_PX, color: T_COLOUR, 'background-color': T_COLOUR, 'frame-show': T_BOOL, 'frame-shape': ['none', 'square', 'round', 'icon'], 'frame-size': T_PCT, 'frame-color': T_COLOUR, 'frame-corners': T_RADIUS},
    controls: {kind: CONTROLS_KINDS, edge: CONTROLS_EDGES, direction: CONTROLS_DIRECTIONS, size: T_INT, width: T_INT, autoscale: T_BOOL, color: T_COLOUR, 'align-x': ALIGN_X, 'align-y': ALIGN_Y}
  };
  var SEC_KEYS = ['tile', 'text', 'state', 'icon', 'controls'];
  var STATES = ['on', 'off', 'unavailable', 'pressed_down'];

  // Turns text from an input field into the value the file stores (a number, a boolean or trimmed text).
  function coerce(sec, p, v) {
    if (typeof v !== 'string') return v;
    var t = SECTIONS[sec] && SECTIONS[sec][p], s = v.trim();
    if ((t === T_OPACITY || t === T_NUM) && /^-?\d*\.?\d+$/.test(s)) return +s;
    if (t === T_INT && /^-?\d+$/.test(s)) return parseInt(s, 10);
    if (t === T_WEIGHT && /^[1-9]00$/.test(s)) return +s;
    if (t === T_BOOL && (s === 'true' || s === 'false')) return s === 'true';
    if (t === T_RADIUS && /^\d+(\.\d+)?$/.test(s)) return s + 'px';
    return s;
  }
  // True when a value fits its property (section 5). The value is coerced first.
  function valueOk(sec, p, v) {
    var t = SECTIONS[sec] && SECTIONS[sec][p];
    if (!t) return false;
    v = coerce(sec, p, v);
    if (Array.isArray(t)) return t.indexOf(v) >= 0;
    switch (t) {
      case T_COLOUR: return isColour(v);
      case T_PX: return isPx(v);
      case T_RADIUS: return isRadius(v);
      case T_PAD: return isPadding(v);
      case T_OPACITY: return typeof v === 'number' && v >= 0 && v <= 1;
      case T_BOOL: return isBool(v);
      case T_NUM: return typeof v === 'number' && v >= 0;
      case T_INT: return isWhole(v) && v > 0;
      case T_FONT: return typeof v === 'string' && /^[A-Za-z0-9 ,'"\-]{1,120}$/.test(v);
      case T_WEIGHT: return v === 'normal' || v === 'bold' || (isWhole(v) && v >= 100 && v <= 900 && v % 100 === 0);
      case T_PCT: return typeof v === 'string' && /^\d{1,3}%$/.test(v);
      case 'picture': return isPicture(v);
    }
    return false;
  }

  // ---------- Cascade (section 2, decisions 76, 79, 109, 112) ----------
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function mergeInto(dst, src) {
    if (!isObj(src)) return dst;
    Object.keys(src).forEach(function (k) {
      var v = src[k];
      if (isObj(v) && isObj(dst[k])) mergeInto(dst[k], v);
      else dst[k] = clone(v);
    });
    return dst;
  }
  // The layers of one tile, lowest first: system general, system tile skin, general skin, tile skin, layout layer, instance.
  // o = {skin: loadSkin doc, layout: layout layer, instance, tileSkin: name}
  function layersOf(o) {
    var sk = o.skin || {}, tsName = o.tileSkin || (o.instance && o.instance.skin) || 'std_btn';
    var own = sk.tileSkins && sk.tileSkins[tsName];
    var kind = (own && own.kind) || (SYSTEM.tileSkins[tsName] && SYSTEM.tileSkins[tsName].kind) || null;
    var sysTs = SYSTEM.tileSkins[tsName] || (kind && SYSTEM.tileSkins[KIND_STANDARD[kind]]) || null;
    return [
      {level: 1, from: 'system', body: SYSTEM.general},
      {level: 1, from: 'system', body: sysTs},
      {level: 2, from: 'general', body: sk.general},
      {level: 3, from: 'tile-skin', body: own},
      {level: 4, from: 'layout', body: o.layout},
      {level: 5, from: 'instance', body: o.instance}
    ].filter(function (l) { return isObj(l.body); });
  }
  // The section values of one tile with the layer each value comes from: {tile: {prop: {value, level, from}}, ...}.
  // Inside a layer: light base, light state, dark base, dark state (decision 109).
  function cascade(o) {
    var out = {}, st = STATES.indexOf(o.state) >= 0 ? o.state : null;
    SEC_KEYS.forEach(function (s) { out[s] = {}; });
    function put(b, level, from) {
      if (!isObj(b)) return;
      SEC_KEYS.forEach(function (s) {
        if (!isObj(b[s])) return;
        Object.keys(b[s]).forEach(function (p) {
          if (s === 'controls' && p === 'slider') return;
          out[s][p] = {value: b[s][p], level: level, from: from};
        });
      });
    }
    layersOf(o).forEach(function (l) {
      var b = l.body;
      put(b, l.level, l.from);
      if (st && isObj(b.states)) put(b.states[st], l.level, l.from + ':' + st);
      if (o.dark && isObj(b.dark)) {
        put(b.dark, l.level, l.from + ':dark');
        if (st && isObj(b.dark.states)) put(b.dark.states[st], l.level, l.from + ':dark:' + st);
      }
    });
    // A state value that no level sets follows the name: the same font, line height, letter spacing and colour,
    // at 0.9 times the name size and normal weight (decision 136).
    var tx = out.text;
    ['font-family', 'line-height', 'letter-spacing', 'color'].forEach(function (p) {
      if (!out.state[p] && tx[p]) out.state[p] = {value: tx[p].value, level: tx[p].level, from: tx[p].from + ':text'};
    });
    if (!out.state['font-size'] && tx['font-size']) {
      var fs = parseFloat(tx['font-size'].value);
      if (!isNaN(fs)) out.state['font-size'] = {value: (Math.round(fs * 0.9 * 10) / 10) + 'px', level: tx['font-size'].level, from: tx['font-size'].from + ':text'};
    }
    if (!out.state['font-weight']) out.state['font-weight'] = {value: 400, level: 1, from: 'system'};
    return out;
  }
  // The resolved tile: plain section values plus zones, show flags, the slider, actions, the icon and the special fields.
  function resolve(o) {
    var c = cascade(o), r = {}, layers = layersOf(o);
    SEC_KEYS.forEach(function (s) { r[s] = {}; Object.keys(c[s]).forEach(function (p) { r[s][p] = c[s][p].value; }); });
    r.zones = {}; r.show = {}; r.slider = {}; r.actions = {}; r.icons = {}; r.special = {};
    layers.forEach(function (l) {
      var b = l.body;
      if (b.kind) r.kind = b.kind;
      if (b.type) r.type = b.type;
      if (isObj(b.zones)) Object.keys(b.zones).forEach(function (z) {
        r.zones[z] = r.zones[z] || {};
        Object.keys(b.zones[z]).forEach(function (k) { r.zones[z][k] = clone(b.zones[z][k]); });
      });
      if (isObj(b.show)) mergeInto(r.show, b.show);
      if (isObj(b.controls) && isObj(b.controls.slider)) mergeInto(r.slider, b.controls.slider);
      var ac = b.actions || b.tapAction;
      if (isObj(ac)) mergeInto(r.actions, ac);
      if (isObj(b.icons)) mergeInto(r.icons, b.icons);
      if (b.iconName) r.iconName = b.iconName;
      if (isObj(b.stateIcons)) mergeInto(r.stateIcons = r.stateIcons || {}, b.stateIcons);
      if (isObj(b.fields)) mergeInto(r.special, b.fields);
      if (isObj(b.special)) mergeInto(r.special, b.special);
      if (isObj(b['dark-mode'])) r['dark-mode'] = clone(b['dark-mode']);
      if (isObj(b.background)) mergeInto(r.background = r.background || {}, b.background);
    });
    if (o.dark) layers.forEach(function (l) { if (isObj(l.body.dark) && isObj(l.body.dark.background)) mergeInto(r.background = r.background || {}, l.body.dark.background); });
    return r;
  }
  // The elements shown per zone, in order (decisions 115, 120, 121, 122). A button has one zone.
  function zoneElements(r) {
    var z = r.zones || {}, kind = r.kind || 'button', shown = {primary: [], secondary: []}, where = {};
    ['primary', 'secondary'].forEach(function (n) { ((z[n] && z[n].assigned) || []).forEach(function (e) { if (!where[e]) where[e] = n; }); });
    ELEMENTS.forEach(function (e) { if (!where[e]) where[e] = 'primary'; });
    if (kind === 'button') ELEMENTS.forEach(function (e) { where[e] = 'primary'; });
    function on(e) {
      if (e === 'slider') return (r.slider && r.slider.place) === 'zone';
      return !r.show || r.show[e] !== false;
    }
    ['primary', 'secondary'].forEach(function (n) {
      var order = (z[n] && z[n].order) || ELEMENTS;
      var list = order.filter(function (e) { return ELEMENTS.indexOf(e) >= 0; });
      ELEMENTS.forEach(function (e) { if (list.indexOf(e) < 0) list.push(e); });
      shown[n] = list.filter(function (e) { return where[e] === n && on(e); });
    });
    return shown;
  }
  // The icon of a tile: its own name, then the entity icon, then mdi:lightbulb (decision 96).
  // state is the Home Assistant state, for example on or open. state-icons wins over icon-name (decision 143).
  function iconName(r, entityIcon, state) {
    if (state != null && r.stateIcons && r.stateIcons[String(state)]) return r.stateIcons[String(state)];
    return r.iconName || (typeof entityIcon === 'string' && ICON_NAME.test(entityIcon) ? entityIcon : 'mdi:lightbulb');
  }
  // What a tap on an element does (decisions 123, 124 and 126): 'activate', 'popup' or null.
  function tapOf(r, element) {
    var a = r.actions || {};
    if (a.enable === false) return null;
    function inList(e) { return (a.activate || []).indexOf(e) >= 0 ? 'activate' : (a.popup || []).indexOf(e) >= 0 ? 'popup' : null; }
    var own = element === 'tile' ? null : inList(element);
    return own || inList('tile');
  }

  // ---------- Dark mode (section 8.3) ----------
  // The dark-mode block that applies: the layout layer wins over the general skin (decisions 106 and 110).
  function trigger(general, layoutLayer) {
    var m = (isObj(layoutLayer) && isObj(layoutLayer['dark-mode']) && layoutLayer['dark-mode']) || (isObj(general) && isObj(general['dark-mode']) && general['dark-mode']) || null;
    return m ? clone(m) : null;
  }
  // True when dark mode is on. states holds the Home Assistant states (sun.sun or the trigger entity); now is a Date.
  function darkActive(m, states, now) {
    if (!m || m.mode === 'light') return false;
    if (m.mode === 'dark') return true;
    states = states || {}; now = now || new Date();
    if (m.source === 'entity') { var e = states[m.entity]; return !!e && /^(on|true|home|open|below_horizon|dark)$/i.test(String(e.state)); }
    var mins = now.getHours() * 60 + now.getMinutes();
    if (m.source === 'time') {
      var hm = function (x) { var a = String(x).split(':'); return (+a[0]) * 60 + (+a[1]); }, f = hm(m.from), u = hm(m.until);
      return u < f ? (mins >= f || mins < u) : (mins >= f && mins < u);
    }
    var s = states['sun.sun']; if (!s) return false;
    var a = s.attributes || {}, off = (+m.offset || 0) * 60000, t = now.getTime();
    if (s.state === 'below_horizon') { var nr = Date.parse(a.next_rising); return !(nr && t >= nr - off); }
    var ns = Date.parse(a.next_setting); return !!ns && t >= ns + off;
  }
  // State values of a lower block that a higher body hides, because the higher level sets the base value.
  function hiddenStates(lower, higher) {
    var out = [];
    if (!isObj(lower) || !isObj(lower.states) || !isObj(higher)) return out;
    Object.keys(lower.states).forEach(function (st) {
      SEC_KEYS.forEach(function (s) {
        var a = lower.states[st] && lower.states[st][s];
        if (!isObj(a) || !isObj(higher[s])) return;
        Object.keys(a).forEach(function (p) { if (higher[s][p] != null) out.push({state: st, section: s, property: p}); });
      });
    });
    return out;
  }

  // ---------- YAML subset (block and flow mappings and lists, scalars, comments) ----------
  var LINES = typeof Symbol === 'function' ? Symbol('lines') : '__lines';
  function setLines(o, m) { try { Object.defineProperty(o, LINES, {value: m, enumerable: false}); } catch (e) {} return o; }
  function lineOf(o, k) { return (o && o[LINES] && o[LINES][k]) || 0; }
  function yamlError(msg, line) { var e = new Error(msg + (line ? ' (line ' + line + ')' : '')); e.detail = msg; e.line = line || 0; return e; }
  function cut(s) {
    var q = null;
    for (var i = 0; i < s.length; i++) {
      var c = s[i];
      if (q) { if (c === '\\' && q === '"') { i++; continue; } if (c === q) q = null; continue; }
      if (c === '"' || c === "'") q = c;
      else if (c === '#' && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i);
    }
    return s;
  }
  function scalar(s, ln) {
    s = s.trim();
    if (s === '' || s === '~' || s === 'null') return null;
    if (/^[&*!]/.test(s)) throw yamlError('Anchors, aliases and tags are not supported', ln);
    if (/^[|>][+-]?$/.test(s)) throw yamlError('Multi-line strings are not supported', ln);
    if (s[0] === '"') { if (s.length < 2 || s[s.length - 1] !== '"') throw yamlError('Unclosed quote', ln); return s.slice(1, -1).replace(/\\(["\\nt\/])/g, function (m, c) { return c === 'n' ? '\n' : c === 't' ? '\t' : c; }); }
    if (s[0] === "'") { if (s.length < 2 || s[s.length - 1] !== "'") throw yamlError('Unclosed quote', ln); return s.slice(1, -1).replace(/''/g, "'"); }
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+$/.test(s)) return parseInt(s, 10);
    if (/^-?\d*\.\d+$/.test(s)) return parseFloat(s);
    return s;
  }
  function flow(s, ln) {
    var i = 0;
    function ws() { while (i < s.length && /\s/.test(s[i])) i++; }
    function token(stops) {
      ws(); var st = i;
      if (s[i] === '"' || s[i] === "'") { var q = s[i++]; while (i < s.length && s[i] !== q) { if (s[i] === '\\' && q === '"') i++; i++; } if (i >= s.length) throw yamlError('Unclosed quote', ln); i++; return s.slice(st, i); }
      while (i < s.length && stops.indexOf(s[i]) < 0) i++;
      return s.slice(st, i);
    }
    function val() { ws(); if (s[i] === '{') return map(); if (s[i] === '[') return seq(); return scalar(token(',}]'), ln); }
    function map() {
      var o = {}, m = {}; i++; ws();
      if (s[i] === '}') { i++; return setLines(o, m); }
      for (;;) {
        var k = scalar(token(':,}'), ln); ws();
        if (s[i] !== ':') throw yamlError('Expected "key: value"', ln);
        i++;
        if (Object.prototype.hasOwnProperty.call(o, k)) throw yamlError('Duplicate key "' + k + '"', ln);
        o[k] = val(); m[k] = ln; ws();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === '}') { i++; return setLines(o, m); }
        throw yamlError('Unclosed "{"', ln);
      }
    }
    function seq() {
      var a = [], m = {}; i++; ws();
      if (s[i] === ']') { i++; return setLines(a, m); }
      for (;;) {
        m[a.length] = ln; a.push(val()); ws();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ']') { i++; return setLines(a, m); }
        throw yamlError('Unclosed "["', ln);
      }
    }
    var r = val(); ws();
    if (i < s.length) throw yamlError('Expected "key: value"', ln);
    return r;
  }
  // Splits "key: value" at the first colon outside quotes that is followed by a space or the end.
  function splitKey(t) {
    var q = null;
    for (var i = 0; i < t.length; i++) {
      var c = t[i];
      if (q) { if (c === q) q = null; continue; }
      if ((c === '"' || c === "'") && i === 0) { q = c; continue; }
      if (c === ':' && (i === t.length - 1 || t[i + 1] === ' ')) return [t.slice(0, i), t.slice(i + 1)];
    }
    return null;
  }
  function parse(text) {
    var raw = String(text).replace(/\r\n?/g, '\n').split('\n'), lines = [];
    raw.forEach(function (r, n) {
      var lead = /^[ \t]*/.exec(r)[0], body = cut(r).replace(/\s+$/, '');
      if (lead.indexOf('\t') >= 0 && body.trim()) throw yamlError('Tabs are not allowed for indentation', n + 1);
      if (!body.trim() || body.trim() === '---') return;
      lines.push({ind: lead.length, t: body.slice(lead.length), ln: n + 1});
    });
    var p = 0;
    function isItem(t) { return t === '-' || t.indexOf('- ') === 0; }
    function value(t, ln, ind) {
      t = t.trim();
      if (t === '') {
        if (p < lines.length && lines[p].ind > ind) return block(lines[p].ind);
        if (p < lines.length && lines[p].ind === ind && isItem(lines[p].t)) return block(ind);
        return null;
      }
      if (t[0] === '{' || t[0] === '[') return flow(t, ln);
      return scalar(t, ln);
    }
    function block(ind) {
      var seq = isItem(lines[p].t), o = seq ? [] : {}, m = {};
      while (p < lines.length) {
        var c = lines[p];
        if (c.ind < ind) break;
        if (c.ind > ind) throw yamlError('Unexpected indentation', c.ln);
        if (seq) {
          if (!isItem(c.t)) break;
          var rest = c.t === '-' ? '' : c.t.slice(2), off = c.t.length - c.t.replace(/^-\s*/, '').length;
          m[o.length] = c.ln;
          var rt = rest.trim();
          if (rt === '') { p++; o.push(p < lines.length && lines[p].ind > ind ? block(lines[p].ind) : null); }
          else if (splitKey(rt) && rt[0] !== '{' && rt[0] !== '[' && rt[0] !== '"' && rt[0] !== "'") { lines[p] = {ind: ind + off, t: rt, ln: c.ln}; o.push(block(ind + off)); }
          else { p++; o.push(value(rest, c.ln, ind)); }
        } else {
          if (isItem(c.t)) throw yamlError('Unexpected list item', c.ln);
          var kv = splitKey(c.t);
          if (!kv) throw yamlError('Expected "key: value"', c.ln);
          var k = scalar(kv[0], c.ln); k = k == null ? 'null' : String(k);
          if (Object.prototype.hasOwnProperty.call(o, k)) throw yamlError('Duplicate key "' + k + '"', c.ln);
          p++; m[k] = c.ln; o[k] = value(kv[1], c.ln, ind);
        }
      }
      return setLines(o, m);
    }
    if (!lines.length) return {};
    var out = block(lines[0].ind);
    if (p < lines.length) throw yamlError('Unexpected indentation', lines[p].ln);
    return out;
  }
  function quote(s) {
    s = String(s);
    if (s === '' || /^\s|\s$/.test(s) || /^[-?:,\[\]{}#&*!|>'"%@`~]/.test(s) || /: |\s#|[\n\t]/.test(s) || /^(true|false|null|~|-?[\d.]+)$/.test(s) || /:$/.test(s))
      return '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\t/g, '\\t') + '"';
    return s;
  }
  function stringify(v, ind) {
    ind = ind || 0;
    var pad = new Array(ind + 1).join(' '), out = [];
    function sc(x) { return x == null ? 'null' : typeof x === 'string' ? quote(x) : String(x); }
    function inline(x) { return isObj(x) ? '{}' : Array.isArray(x) ? '[]' : sc(x); }
    if (Array.isArray(v)) {
      if (!v.length) return pad + '[]\n';
      v.forEach(function (x) {
        if (isObj(x) && Object.keys(x).length) { var s2 = stringify(x, ind + 2); out.push(pad + '- ' + s2.slice(ind + 2)); }
        else if (Array.isArray(x) && x.length) out.push(pad + '-\n' + stringify(x, ind + 2));
        else out.push(pad + '- ' + inline(x) + '\n');
      });
      return out.join('');
    }
    Object.keys(v || {}).forEach(function (k) {
      var x = v[k];
      if (x === undefined) return;
      if ((isObj(x) && Object.keys(x).length) || (Array.isArray(x) && x.length)) {
        // Short lists of plain values stay on one line, for example order: [icon, text, state, slider].
        if (Array.isArray(x) && x.every(function (y) { return !isObj(y) && !Array.isArray(y); })) out.push(pad + quote(k) + ': [' + x.map(sc).join(', ') + ']\n');
        else out.push(pad + quote(k) + ':\n' + stringify(x, ind + 2));
      } else out.push(pad + quote(k) + ': ' + inline(x) + '\n');
    });
    return out.join('');
  }
  function plain(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  // Reads a skin or layout from YAML text. A layout names its skin; a skin has general or tile-skins.
  // Returns {doc, reports, kind}. A YAML error is one report with its line.
  function loadText(text, file, options) {
    var doc;
    try { doc = parse(text); } catch (e) { return {doc: null, kind: null, reports: [{file: file || 'file', section: 'document', property: '', value: null, fix: e.detail || e.message, line: e.line}]}; }
    var kind = isObj(doc) && (doc.general != null || doc['tile-skins'] != null) ? 'skin' : 'layout';
    var r = kind === 'skin' ? loadSkin(plain(doc), file) : loadLayout(plain(doc), file, options);
    r.reports.forEach(function (x) { if (!x.line) x.line = lineOf(doc, String(x.property).split('.')[0]) || lineOf(doc, String(x.section).split(/[.\[]/)[0]); });
    r.kind = kind;
    return r;
  }

  // ---------- Skin helpers ----------
  function sortKeys(v) {
    if (Array.isArray(v)) return v.map(sortKeys);
    if (isObj(v)) { var o = {}; Object.keys(v).sort().forEach(function (k) { o[k] = sortKeys(v[k]); }); return o; }
    return v;
  }
  function equal(a, b) { return JSON.stringify(sortKeys(a)) === JSON.stringify(sortKeys(b)); }
  // The body of a skin file: everything but format and name.
  function skinBody(file) { var o = {}; Object.keys(file || {}).forEach(function (k) { if (k !== 'format' && k !== 'name') o[k] = file[k]; }); return o; }
  // A skin file from a name and a body.
  function skinFile(name, body) { var o = {format: 2, name: name}; Object.keys(body || {}).forEach(function (k) { if (k !== 'format' && k !== 'name') o[k] = body[k]; }); return o; }
  // A free copy name: modernist, then modernist-2, modernist-3 ...
  function copyName(name, taken) {
    var b = String(name).replace(/[^A-Za-z0-9_\-\/]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'skin', n = 2;
    while ((taken || []).indexOf(b + '-' + n) >= 0) n++;
    return b + '-' + n;
  }

  var api = {SLIDER_PROPERTIES: SLIDER_PROPERTIES, checkDarkMode: checkDarkMode, load: load, loadLayout: loadLayout, loadSkin: loadSkin, loadText: loadText,
    isColour: isColour, isPx: isPx, isRadius: isRadius, isPadding: isPadding, STANDARD: STANDARD, DOMAIN_VISUAL: DOMAIN_VISUAL, KINDS: KINDS,
    ELEMENTS: ELEMENTS, SYSTEM: SYSTEM, SECTIONS: SECTIONS, SEC_KEYS: SEC_KEYS, STATES: STATES, SHOW_KEYS: SHOW_KEYS, coerce: coerce, valueOk: valueOk,
    shapeOf: shapeOf, cascade: cascade, resolve: resolve, zoneElements: zoneElements, iconName: iconName, tapOf: tapOf,
    trigger: trigger, darkActive: darkActive, hiddenStates: hiddenStates,
    parse: parse, stringify: stringify, lineOf: lineOf, equal: equal, skinBody: skinBody, skinFile: skinFile, copyName: copyName};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashFormat2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

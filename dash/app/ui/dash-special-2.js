// DASH file format 2: special tiles, sensor visuals and the default state colours (Home Assistant 2026.12).
// Pure data and helpers, no DOM. The spec is docs/FILE-FORMAT.md (decisions 27 to 54 and section 14.4).
// Exported as window.DashSpecial2 in the browser.
(function (root) {
  'use strict';

  // Special tiles (decisions 27, 28, 29, 31, 32, 44, 47, 48, 55). The file names a special tile with `type`,
  // its size with `size` ("280px 280px"), and its fields as flat keys on the tile, in kebab-case.
  // A field with `attr` is read from that Home Assistant attribute and cannot be set in the file.
  // A field with `options`, `min` and `max` takes a value from the file within that range.
  // Weather conditions that may have their own icon (decision 129).
  var WEATHER_STATES = ['sunny', 'clear-night', 'partlycloudy', 'cloudy', 'fog', 'rainy', 'pouring', 'snowy', 'snowy-rainy',
    'hail', 'lightning', 'lightning-rainy', 'windy', 'windy-variant', 'exceptional'];

  var SPECIAL = {
    climate: {
      domain: 'climate', size: [280, 280], min: [80, 80], max: [960, 960],
      fields: {
        target: {min: 7, max: 30, def: 21.5, attr: null},
        current: {attr: 'current_temperature'},
        hvac: {attr: 'hvac_mode'},
        step: {options: [0.5, 1.0], def: 0.5},
        'min-temp': {attr: 'min_temp', fallback: 7},
        'max-temp': {attr: 'max_temp', fallback: 30},
        'show-modes': {type: 'boolean'},
        focus: {options: ['current', 'target'], def: 'current'},
        'text-styles': {type: 'text-styles', parts: ['mode', 'small']}
      }
    },
    media: {
      domain: 'media_player', size: [480, 140], min: [80, 80], max: [960, 960],
      fields: {
        on: {attr: 'state'},
        volume: {attr: 'volume_level', scale: 100},
        artwork: {attr: 'entity_picture'},
        'show-artwork': {type: 'boolean'},
        'show-controls': {type: 'boolean'},
        'show-volume': {type: 'boolean'},
        'text-styles': {type: 'text-styles', parts: ['artist']}
      }
    },
    camera: {
      domain: 'camera', size: [480, 280], min: [80, 80], max: [960, 960],
      fields: {
        refresh: {options: [5, 10, 30, 60], def: 10},
        image: {attr: 'entity_picture'},
        'text-styles': {type: 'text-styles', parts: ['badge']}
      }
    },
    weather: {
      domain: 'weather', size: [400, 280], min: [80, 80], max: [960, 960],
      fields: {
        days: {min: 1, max: 5, def: 5},
        humidity: {attr: 'humidity'},
        'forecast-type': {},
        'show-forecast': {type: 'boolean'},
        'secondary-info': {},
        'text-styles': {type: 'text-styles', parts: ['cond']},
        icons: {type: 'icons', states: WEATHER_STATES}
      }
    },
    haimage: {
      domain: 'image', size: [200, 200], min: [80, 80], max: [960, 960],
      // haimage has no own pad: it uses the tile padding of the skin (decision 50).
      fields: {
        image: {attr: 'entity_picture'},
        fit: {},
        grayscale: {type: 'boolean'},
        'dark-invert': {type: 'boolean'},
        alt: {}
      }
    }
  };

  // Static tiles: no domain and no background (decisions 32, 37).
  // Text and image tiles (decision 135). The image is a file name or a /dash/ path of an uploaded picture.
  var STATIC = {
    text: {background: false, popup: false, fields: {content: {type: 'text', max: 2000}, align: {options: ['left', 'center', 'right'], def: 'left'}}},
    image: {background: false, fields: {image: {type: 'image'}, fit: {options: ['cover', 'contain', 'fill'], def: 'cover'}, grayscale: {type: 'boolean'}, 'dark-invert': {type: 'boolean'}, alt: {type: 'text', max: 200}}},
    clock: {background: false, fields: {format: {options: ['24h', '12h'], def: '24h'}, date: {type: 'boolean'}, seconds: {type: 'boolean'}, align: {options: ['left', 'center', 'right'], def: 'center'},
      'text-styles': {type: 'text-styles', parts: ['date']}}}};

  // Sensor tile types (decisions 23 and 36 are superseded: gauge and history are two tile types, 56).
  // They take a sensor entity. Their fields are flat keys on the tile, as for special tiles.
  var SENSOR = {
    gauge: {domain: 'sensor', fields: {min: {}, max: {}, 'fallback-min': {}, 'fallback-max': {}, 'warning-from': {type: 'number'}, 'critical-from': {type: 'number'}}},
    history: {domain: 'sensor', fields: {hours: {def: 24, min: 1, max: 72}, chart: {options: ['line', 'bar'], def: 'line'}, 'time-axis': {type: 'boolean'}}}
  };

  // Default state colours, Home Assistant 2026.12 (section 14.4). 'on' is the state 'active' in Home Assistant.
  var GENERIC = {on: '#ffc107', off: '#9e9e9e', unavailable: '#bdbdbd', fallback: '#44739e', error: '#db4437'};
  var RED = '#f44336', GREEN = '#4caf50', ORANGE = '#ff9800', BLUE = '#2196f3', AMBER = '#ffc107', CYAN = '#00bcd4';
  var DOMAIN_STATE = {
    alarm_control_panel: {armed_away: GREEN, armed_custom_bypass: GREEN, armed_home: GREEN, armed_night: GREEN,
      armed_vacation: GREEN, arming: ORANGE, disarming: ORANGE, pending: ORANGE, triggered: RED},
    alert: {off: ORANGE, on: RED},
    binary_sensor: {on: AMBER, battery: RED, carbon_monoxide: RED, gas: RED, glass_break: RED, heat: RED, lock: RED,
      moisture: RED, problem: RED, safety: RED, smoke: RED, sound: RED, tamper: RED},
    climate: {auto: GREEN, cool: BLUE, dry: ORANGE, fan_only: CYAN, heat: '#ff6f22', heat_cool: AMBER},
    cover: {on: BLUE, open: BLUE},
    device_tracker: {on: BLUE, home: GREEN},
    fan: {on: CYAN},
    humidifier: {on: BLUE},
    lawn_mower: {on: '#009688', error: RED},
    light: {on: AMBER},
    lock: {locked: GREEN, unlocked: RED, jammed: RED, open: RED, locking: ORANGE, unlocking: ORANGE, opening: ORANGE},
    media_player: {on: '#03a9f4'},
    person: {on: BLUE, home: GREEN},
    plant: {on: RED},
    siren: {on: RED},
    sun: {above_horizon: AMBER, below_horizon: '#3f51b5'},
    switch: {on: AMBER},
    update: {on: ORANGE},
    vacuum: {on: '#009688', error: RED},
    valve: {on: BLUE},
    sensor: {high: GREEN, medium: ORANGE, low: RED},
    water_heater: {eco: GREEN, electric: ORANGE, gas: ORANGE, heat_pump: ORANGE, high_demand: '#ff6f22', performance: '#ff6f22'},
    weather: {clear_night: '#6e41ab', cloudy: '#bdbdbd', exceptional: RED, lightning: '#ffeb3b', fog: '#9e9e9e',
      sunny: AMBER, hail: CYAN, lightning_rainy: '#cddc39', partlycloudy: '#607d8b', pouring: '#3f51b5', rainy: BLUE,
      snowy_rainy: '#03a9f4', snowy: '#c0e0ff', windy: GREEN, windy_variant: GREEN}
  };

  // The colour of a domain and state. A state the table does not list falls back to the generic colours.
  function stateColour(domain, state) {
    var d = DOMAIN_STATE[domain];
    if (d && d[state]) return d[state];
    if (state === 'on') return GENERIC.on;
    if (state === 'off') return GENERIC.off;
    if (state === 'unavailable') return GENERIC.unavailable;
    return GENERIC.fallback;
  }

  // Parses a size such as "280px 280px" into [280, 280]. Returns null when it does not match.
  function parseSize(v) {
    var m = typeof v === 'string' && /^(\d{1,4})px\s+(\d{1,4})px$/.exec(v.trim());
    return m ? [Number(m[1]), Number(m[2])] : null;
  }

  // A field value is valid when it fits the field's type, range or options. Returns null when valid, else a reason.
  function checkField(spec, value) {
    if (spec.attr) return 'Comes from the entity. Do not set it in the file.';
    if (spec.type === 'boolean') return typeof value === 'boolean' ? null : 'Use true or false.';
    if (spec.type === 'number') return typeof value === 'number' ? null : 'Use a number.';
    if (spec.type === 'text') return typeof value === 'string' && value.length <= spec.max ? null : 'Use a text of at most ' + spec.max + ' characters.';
    if (spec.type === 'image') return typeof value === 'string' && /^(\/dash\/)?(?!.*\.\.)[\w\-. \/]{1,200}\.(png|jpe?g|gif|webp|svg)$/i.test(value) ? null : 'Use the file name of a picture (png, jpg, gif, webp or svg).';
    if (spec.type === 'text-styles') {
      // Text style of a text that is not Name or State: {<part>: {font-size, font-weight, color}} (decision 129).
      if (!value || typeof value !== 'object' || Array.isArray(value)) return 'Use a block per part: ' + spec.parts.join(', ') + '.';
      for (var part in value) {
        if (spec.parts.indexOf(part) < 0) return 'Not a text part of this tile. Use ' + spec.parts.join(', ') + '.';
        var st = value[part];
        if (!st || typeof st !== 'object') return 'Each part is a block with font-size, font-weight and color.';
        for (var k in st) if (['font-size', 'font-weight', 'color'].indexOf(k) < 0) return 'Use font-size, font-weight or color.';
      }
      return null;
    }
    if (spec.type === 'icons') {
      // An icon per state, as an icon name (decision 129).
      if (!value || typeof value !== 'object' || Array.isArray(value)) return 'Use a block of state: icon name.';
      for (var stt in value) {
        if (spec.states.indexOf(stt) < 0) return 'Not a state of this tile: ' + stt + '.';
        if (!/^[a-z0-9-]+:[a-z0-9-]+$/.test(String(value[stt]))) return 'Use an icon name such as mdi:weather-sunny.';
      }
      return null;
    }
    if (spec.options) return spec.options.indexOf(value) < 0 ? 'Use one of ' + spec.options.join(', ') + '.' : null;
    if (spec.min != null || spec.max != null) {
      if (typeof value !== 'number') return 'Use a number.';
      if (spec.min != null && value < spec.min) return 'Use a number from ' + spec.min + '.';
      if (spec.max != null && value > spec.max) return 'Use a number up to ' + spec.max + '.';
    }
    return null;
  }

  // Checks a field of a special tile type, for example checkFieldValue('climate', 'target', 21.5).
  function checkFieldValue(tile, field, value) {
    var s = SPECIAL[tile];
    if (!s) return 'Not a special tile.';
    var spec = s.fields[field];
    if (!spec) return 'Not a field of ' + tile + '.';
    return checkField(spec, value);
  }

  // The fields of a special or sensor tile type, or null when the type is neither.
  function typeFields(type) {
    if (SPECIAL[type]) return SPECIAL[type].fields;
    if (SENSOR[type]) return SENSOR[type].fields;
    if (STATIC[type] && STATIC[type].fields) return STATIC[type].fields;
    return null;
  }

  // Checks a field of a sensor tile type, for example checkSensorField('history', 'hours', 24).
  function checkSensorField(type, field, value) {
    var s = SENSOR[type] || (STATIC[type] && STATIC[type].fields ? STATIC[type] : null);
    if (!s) return 'Not a sensor tile.';
    if (!s.fields[field]) return 'Not a field of ' + type + '.';
    return checkField(s.fields[field], value);
  }

  // A size is valid when both sides are within the special tile's limits (decision 44).
  function checkSpecialSize(tile, w, h) {
    var s = SPECIAL[tile];
    if (!s) return 'Not a special tile.';
    if (w < s.min[0] || h < s.min[1]) return 'Smaller than the minimum of ' + s.min.join(' x ') + ' px.';
    // In a skin every tile is at most 1920 x 1080 px; in a layout the canvas is the limit (decision 145).
    if (w > 1920 || h > 1080) return 'Larger than the maximum of 1920 x 1080 px (decision 145).';
    return null;
  }

  // A basic tile size in a skin is valid from 20 x 20 to 1920 x 1080 px (decisions 45 and 145).
  function checkBasicSize(w, h) {
    if (w < 20 || h < 20) return 'Smaller than the minimum of 20 x 20 px.';
    if (w > 1920 || h > 1080) return 'Larger than the maximum of 1920 x 1080 px (decision 145).';
    return null;
  }

  var api = {WEATHER_STATES: WEATHER_STATES, SPECIAL: SPECIAL, STATIC: STATIC, SENSOR: SENSOR, GENERIC: GENERIC, DOMAIN_STATE: DOMAIN_STATE,
    stateColour: stateColour, parseSize: parseSize, checkFieldValue: checkFieldValue, checkSensorField: checkSensorField, typeFields: typeFields,
    checkSpecialSize: checkSpecialSize, checkBasicSize: checkBasicSize};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashSpecial2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

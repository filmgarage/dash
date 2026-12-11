// DASH file format 2: special tiles, sensor visuals and the default state colours (Home Assistant 2026.12).
// Pure data and helpers, no DOM. The spec is docs/FILE-FORMAT.md (decisions 27 to 54 and section 14.4).
// Exported as window.DashSpecial2 in the browser.
(function (root) {
  'use strict';

  // Special tiles (decisions 27, 28, 29, 31, 32, 44, 47, 48).
  // size is the default in px; min and max are the limits. fields: value ranges and defaults, or
  // the Home Assistant attribute the field reads (decision 47).
  var SPECIAL = {
    climate: {
      domain: 'climate', size: [280, 280], min: [80, 80], max: [960, 960],
      fields: {
        target: {attr: 'temperature', editable: true, def: 21.5, min: 7, max: 30},
        current: {attr: 'current_temperature', editable: false},
        hvac: {attr: 'hvac_mode'},
        step: {attr: 'target_temp_step', editable: true, def: 0.5, options: [0.5, 1.0]},
        minTemp: {attr: 'min_temp', fallback: 7},
        maxTemp: {attr: 'max_temp', fallback: 30},
        showModes: {}, focus: {}
      }
    },
    media: {
      domain: 'media_player', size: [480, 140], min: [80, 80], max: [960, 960],
      fields: {
        on: {attr: 'state'},
        volume: {attr: 'volume_level', scale: 100, editable: false},
        artwork: {attr: 'entity_picture'},
        showArtwork: {}, showControls: {}, showVolume: {}
      }
    },
    camera: {
      domain: 'camera', size: [480, 280], min: [80, 80], max: [960, 960],
      fields: {
        refreshSec: {editable: true, def: 10, options: [5, 10, 30, 60]},
        image: {attr: 'entity_picture'},
        viewMode: {}
      }
    },
    weather: {
      domain: 'weather', size: [400, 280], min: [80, 80], max: [960, 960],
      fields: {
        days: {editable: true, def: 5, min: 1, max: 5},
        humidity: {attr: 'humidity'},
        forecastType: {}, showForecast: {}, secondaryInfo: {},
        forecast: {service: true}
      }
    },
    haimage: {
      domain: 'image', size: [200, 200], min: [80, 80], max: [960, 960],
      // haimage has no own pad: it uses the tile padding of the skin (decision 50).
      fields: {
        image: {attr: 'entity_picture'},
        fit: {}, grayscale: {}, darkInvert: {}, alt: {}, bg: {}
      }
    }
  };

  // Static tiles: no domain and no background (decisions 32, 37).
  var STATIC = {text: {background: false, popup: false}, image: {background: false}, clock: {background: false}};

  // Sensor visuals (decisions 23, 36, 52, 53). A sensor entity takes one of these with the layout key `visual`.
  var SENSOR = {
    sensor: {},
    gauge: {min: {source: 'entity', fallback: 'tile'}, max: {source: 'entity', fallback: 'tile'}, defaultValue: null},
    history: {hours: {editable: true, def: 24, min: 1, max: 72}}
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

  // A field value is valid when it fits the field's range or options. Returns null when valid, else a reason.
  function checkFieldValue(tile, field, value) {
    var spec = SPECIAL[tile] && SPECIAL[tile].fields[field];
    if (!spec) return 'Not a field of ' + tile + '.';
    if (spec.options && spec.options.indexOf(value) < 0) return 'Use one of ' + spec.options.join(', ') + '.';
    if (spec.min != null && (typeof value !== 'number' || value < spec.min)) return 'Use a number from ' + spec.min + '.';
    if (spec.max != null && (typeof value !== 'number' || value > spec.max)) return 'Use a number up to ' + spec.max + '.';
    return null;
  }

  // A size is valid when both sides are within the special tile's limits (decision 44).
  function checkSpecialSize(tile, w, h) {
    var s = SPECIAL[tile];
    if (!s) return 'Not a special tile.';
    if (w < s.min[0] || h < s.min[1]) return 'Smaller than the minimum of ' + s.min.join(' x ') + ' px.';
    if (w > s.max[0] || h > s.max[1]) return 'Larger than the maximum of ' + s.max.join(' x ') + ' px.';
    return null;
  }

  // A basic tile size is valid between 20 x 20 and 640 x 640 px (decision 45).
  function checkBasicSize(w, h) {
    if (w < 20 || h < 20) return 'Smaller than the minimum of 20 x 20 px.';
    if (w > 640 || h > 640) return 'Larger than the maximum of 640 x 640 px.';
    return null;
  }

  var api = {SPECIAL: SPECIAL, STATIC: STATIC, SENSOR: SENSOR, GENERIC: GENERIC, DOMAIN_STATE: DOMAIN_STATE,
    stateColour: stateColour, checkFieldValue: checkFieldValue, checkSpecialSize: checkSpecialSize, checkBasicSize: checkBasicSize};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DashSpecial2 = api;
})(typeof window !== 'undefined' ? window : globalThis);

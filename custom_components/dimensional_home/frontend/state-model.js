import { areaContains, floorHeightAt, MAX_HILLS, surfaceLevel, validHill } from './area-data.js';
import { binarySensorLabel } from './entity-types.js';
import { MAX_EXTRA_ROOFS, mountRoof, roofHeight } from './roof-data.js';
const rectangleFor = ([x, z, w, d]) => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
];
export const COLORS = {
  mint: '#a9bfff',
  blue: '#65b8ff',
  amber: '#ffc56c',
  pink: '#fa8cbd',
  purple: '#b69aff',
  red: '#ff7f8c',
  muted: '#8d9bac',
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// Height of furniture or a device above what it stands on (a table, a shelf).
// Weather stations have their own station height and mount offset instead.
export const itemElevation = (item) =>
  item?.kind !== 'weather' && Number.isFinite(item?.elevation) ? item.elevation : 0;
export function normalizeBearing(degrees) {
  const remainder = degrees % 360;
  return remainder < 0 ? (remainder + 360) % 360 : Math.abs(remainder);
}
export const planSunBearing = (azimuth, northAngle = 0) => normalizeBearing(azimuth + northAngle);
export function openingCovers(opening) {
  return [
    ...(opening.cover ? [{ entity: opening.cover, offset: 0, width: opening.width }] : []),
    ...(opening.cover_segments || []),
  ];
}
const numeric = (value) =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : null;
export function daylightState(states = {}, now = new Date(), settings = { mode: 'auto' }) {
  const usable = states['sun.sun'] && !['unknown', 'unavailable'].includes(states['sun.sun'].state),
    sun = usable ? states['sun.sun'] : null;
  let elevation = numeric(sun?.attributes?.elevation),
    azimuth = numeric(sun?.attributes?.azimuth),
    source = 'Sun position';
  const clockHour = now.getHours() + now.getMinutes() / 60;
  if (['day', 'twilight', 'night'].includes(settings.mode)) {
    elevation = { day: 35, twilight: 0, night: -20 }[settings.mode];
    source = 'Manual';
  }
  if (settings.mode === 'time') {
    const hour = clamp(Number(settings.hour) || 0, 0, 24);
    elevation = 48 * Math.sin(((hour - 6) / 12) * Math.PI);
    azimuth = hour * 15;
    source = 'Selected time';
  }
  if (!Number.isFinite(elevation)) {
    if (sun?.state === 'above_horizon') elevation = 25;
    else if (sun?.state === 'below_horizon') elevation = -15;
    else {
      elevation = 48 * Math.sin(((clockHour - 6) / 12) * Math.PI);
      source = 'Time';
    }
  }
  const amount = clamp((elevation + 7) / 22, 0, 1);
  const defaultAzimuth =
    settings.mode === 'auto' && settings.northAngle !== undefined ? clockHour * 15 : 160;
  return {
    amount,
    elevation,
    source,
    mode: settings.mode || 'auto',
    azimuth: normalizeBearing(azimuth ?? defaultAzimuth),
    label: amount < 0.06 ? 'Night' : amount < 0.75 ? 'Twilight' : 'Day',
  };
}
export function contactState(state) {
  const value = state?.state;
  if (value === 'on') return { known: true, open: true, label: 'Open', color: COLORS.red };
  if (value === 'off') return { known: true, open: false, label: 'Closed', color: COLORS.mint };
  return {
    known: false,
    open: null,
    label: value === 'unavailable' ? 'Unavailable' : 'Unknown',
    color: COLORS.amber,
  };
}
export function coverState(state) {
  const value = state?.state;
  if (!state || !['open', 'closed', 'opening', 'closing'].includes(value))
    return {
      known: false,
      position: null,
      label: value === 'unavailable' ? 'Unavailable' : 'Unknown',
      color: COLORS.amber,
    };
  const position = numeric(state.attributes?.current_position);
  const measured = position !== null;
  const labels = { open: 'Open', closed: 'Closed', opening: 'Opening', closing: 'Closing' };
  return {
    known: true,
    position: measured
      ? clamp(position, 0, 100)
      : value === 'closed'
        ? 0
        : value === 'open'
          ? 100
          : null,
    measuredPosition: measured,
    label: measured ? `${labels[value]} · ${Math.round(clamp(position, 0, 100))} %` : labels[value],
    color: COLORS.blue,
  };
}
export const FURNITURE = {
  sofa: ['Sofa', 2.1, 0.9],
  table: ['Table', 1.6, 0.9],
  bed: ['Bed', 1.6, 2],
  cabinet: ['Cabinet', 1.2, 0.5],
  chair: ['Chair', 0.5, 0.5],
  stool: ['Bar stool', 0.44, 0.44],
  kitchen: ['Kitchen unit', 0.65, 2],
  toilet: ['Toilet', 0.42, 0.68],
  bathtub: ['Bathtub', 0.78, 1.7],
  shower: ['Shower', 0.9, 0.9],
  sink: ['Sink', 0.65, 0.5],
  car: ['Car', 1.8, 4.25],
  tv: ['Television', 1.15, 0.28],
  desk: ['Desk', 1.3, 0.65],
  washer: ['Washing machine', 0.6, 0.65],
};
const rgbHex = (rgb) =>
  '#' +
  rgb
    .map((n) =>
      Math.round(clamp(n, 0, 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const validColor = (value, n) =>
  Array.isArray(value) && value.length >= n && value.slice(0, n).every(Number.isFinite);
function kelvinRGB(k) {
  const t = clamp(k, 1000, 40000) / 100;
  return [
    t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592),
    t <= 66
      ? 99.4708025861 * Math.log(t) - 161.1195681661
      : 288.1221695283 * Math.pow(t - 60, -0.0755148492),
    t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307,
  ];
}
export function lightState(state) {
  if (!state || !['on', 'off'].includes(state.state))
    return {
      known: false,
      on: null,
      brightness: null,
      color: COLORS.amber,
      label: state?.state === 'unavailable' ? 'Unavailable' : 'Unknown',
    };
  const attrs = state.attributes || {};
  const brightness =
    numeric(attrs.brightness) !== null ? clamp(numeric(attrs.brightness) / 255, 0, 1) : 1;
  let rgb = attrs.rgb_color;
  const mode = attrs.color_mode;
  if (
    mode === 'color_temp' ||
    (!validColor(rgb, 3) &&
      !attrs.hs_color &&
      !attrs.xy_color &&
      (attrs.color_temp_kelvin || attrs.color_temp))
  )
    rgb = kelvinRGB(
      numeric(attrs.color_temp_kelvin) || 1000000 / (numeric(attrs.color_temp) || 370),
    );
  else if (!validColor(rgb, 3) && validColor(attrs.hs_color, 2)) {
    const h = (((attrs.hs_color[0] % 360) + 360) % 360) / 60,
      s = clamp(attrs.hs_color[1] / 100, 0, 1),
      c = s,
      x = c * (1 - Math.abs((h % 2) - 1)),
      m = 1 - c;
    rgb = [
      [c, x, 0],
      [x, c, 0],
      [0, c, x],
      [0, x, c],
      [x, 0, c],
      [c, 0, x],
    ][Math.floor(h)].map((v) => (v + m) * 255);
  } else if (!validColor(rgb, 3) && validColor(attrs.xy_color, 2)) {
    const [x, y] = attrs.xy_color,
      X = y > 0 ? x / y : 0,
      Z = y > 0 ? (1 - x - y) / y : 0;
    let linear = [
      1.656492 * X - 0.354851 - 0.255038 * Z,
      -0.707196 * X + 1.655397 + 0.036152 * Z,
      0.051713 * X - 0.121364 + 1.01153 * Z,
    ].map((n) => Math.max(0, n));
    const max = Math.max(1, ...linear);
    rgb = linear.map((n) => {
      const v = n / max;
      return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
    });
  } else if (!validColor(rgb, 3) && validColor(attrs.rgbw_color, 4)) {
    const c = attrs.rgbw_color;
    rgb = c.slice(0, 3).map((n) => n + c[3]);
  } else if (!validColor(rgb, 3) && validColor(attrs.rgbww_color, 5)) {
    const c = attrs.rgbww_color,
      warm = kelvinRGB(2700),
      cold = kelvinRGB(6500);
    rgb = c.slice(0, 3).map((n, i) => n + (c[3] * cold[i]) / 255 + (c[4] * warm[i]) / 255);
  }
  const color = validColor(rgb, 3) ? rgbHex(rgb) : '#ffe4b5';
  return {
    known: true,
    on: state.state === 'on',
    brightness: state.state === 'on' ? brightness : 0,
    color,
    label: state.state === 'on' ? 'On' : 'Off',
  };
}
// Readable Home Assistant weather conditions.
const WEATHER_CONDITIONS = {
  'clear-night': 'Clear night',
  cloudy: 'Cloudy',
  exceptional: 'Exceptional weather',
  fog: 'Fog',
  hail: 'Hail',
  lightning: 'Thunderstorms',
  'lightning-rainy': 'Thunderstorms with rain',
  partlycloudy: 'Partly cloudy',
  pouring: 'Heavy rain',
  rainy: 'Rain',
  snowy: 'Snow',
  'snowy-rainy': 'Sleet',
  sunny: 'Sunny',
  windy: 'Windy',
  'windy-variant': 'Windy and cloudy',
};
export function entityLabel(entity, state, deviceClass, numberFormat = 'en-GB') {
  if (entity.startsWith('binary_sensor.')) return binarySensorLabel(state, deviceClass);
  if (entity.startsWith('cover.')) return coverState(state).label;
  if (entity.startsWith('light.')) return lightState(state).label;
  if (!state || ['unknown', 'unavailable'].includes(state.state))
    return state?.state === 'unavailable' ? 'Unavailable' : 'Unknown';
  if (entity.startsWith('weather.'))
    return WEATHER_CONDITIONS[state.state] || state.state;
  const dictionary = {
    on: 'On',
    off: 'Off',
    home: 'Home',
    not_home: 'Away',
    disarmed: 'Disabled',
    armed_home: 'Armed at home',
    armed_away: 'Armed away',
    armed_night: 'Armed at night',
    idle: 'Ready',
    playing: 'Playing',
    paused: 'Paused',
    heat: 'Heating',
    auto: 'Auto',
    cool: 'Cooling',
    heat_cool: 'Heat and cool',
    dry: 'Drying',
    fan_only: 'Fan only',
    locked: 'Locked',
    unlocked: 'Unlocked',
    locking: 'Locking',
    unlocking: 'Unlocking',
    jammed: 'Jammed',
    open: 'Open',
    closed: 'Closed',
    docked: 'Docked',
    cleaning: 'Cleaning',
    returning: 'Returning',
    error: 'Error',
  };
  if (entity.startsWith('climate.')) {
    const t = state.attributes?.current_temperature;
    return Number.isFinite(t)
      ? `${t.toLocaleString(numberFormat)} °C`
      : dictionary[state.state] || state.state;
  }
  if (entity.startsWith('sensor.') && state?.attributes?.unit_of_measurement) {
    const n = Number(state.state);
    return `${Number.isFinite(n) ? n.toLocaleString(numberFormat) : state.state} ${state.attributes.unit_of_measurement}`;
  }
  return dictionary[state.state] || state.state;
}
export function entityIds(model) {
  const result = new Set();
  for (const floor of model.floors) {
    for (const opening of floor.openings)
      for (const id of [opening.entity, ...openingCovers(opening).map((c) => c.entity)])
        if (id) result.add(id);
    for (const marker of floor.markers)
      for (const id of [
        marker.entity,
        marker.sensor,
        ...(marker.related_entities || []),
        ...Object.values(marker.weather_entities || {}),
      ])
        if (id) result.add(id);
    for (const panel of floor.site?.panels || []) if (panel.entity) result.add(panel.entity);
  }
  for (const floor of model.floors)
    for (const item of floor.furniture) if (item.entity) result.add(item.entity);
  for (const [key, value] of Object.entries(model.effects || {}))
    if (key.endsWith('_entity') && typeof value === 'string' && value) result.add(value);
  result.add('sun.sun');
  return [...result];
}
export function validateModel(model) {
  if (
    model?.schema !== 1 ||
    typeof model.id !== 'string' ||
    !Array.isArray(model.floors) ||
    !model.floors.length
  )
    throw Error('Invalid house file.');
  if (
    Object.hasOwn(model, 'north_angle') &&
    (!Number.isFinite(model.north_angle) || model.north_angle < 0 || model.north_angle >= 360)
  )
    throw Error('Invalid north bearing.');
  const floorIds = new Set();
  for (const floor of model.floors) {
    if (!/^[a-z0-9_-]+$/.test(floor.id) || floorIds.has(floor.id))
      throw Error('Invalid or duplicate floor ID.');
    floorIds.add(floor.id);
    for (const key of ['rooms', 'walls', 'openings', 'markers', 'furniture', 'stairs'])
      if (!Array.isArray(floor[key])) throw Error(`Floor ${floor.id}: ${key} is missing.`);
    for (const area of [...(floor.areas || []), ...(floor.site?.surfaces || [])]) {
      if (
        !Array.isArray(area.polygon) ||
        area.polygon.length < 3 ||
        area.polygon.length > 500 ||
        !area.polygon.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            p.every((n) => Number.isFinite(n) && Math.abs(n) <= 500),
        ) ||
        (area.level !== undefined && (!Number.isFinite(area.level) || Math.abs(area.level) > 100)) ||
        (area.incline !== undefined &&
          (!Number.isFinite(area.incline) || area.incline < 0 || area.incline > 30)) ||
        (area.incline_toward !== undefined &&
          (!Number.isFinite(area.incline_toward) || Math.abs(area.incline_toward) > 360)) ||
        (area.hills !== undefined &&
          (!Array.isArray(area.hills) ||
            area.hills.length > MAX_HILLS ||
            !area.hills.every(validHill)))
      )
        throw Error('Invalid area geometry.');
    }
    const walls = new Map(floor.walls.map((w) => [w.id, w]));
    const point = (p) =>
      Array.isArray(p) &&
      p.length === 2 &&
      p.every((n) => Number.isFinite(n) && Math.abs(n) <= 500);
    const entity = (id, domain) =>
      id == null ||
      id === '' ||
      (typeof id === 'string' &&
        /^[a-z_]+\.[a-z0-9_]+$/.test(id) &&
        (!domain || id.startsWith(domain + '.')));
    const panels = floor.site?.panels ?? [];
    if (
      !Array.isArray(panels) ||
      panels.length > 200 ||
      panels.some(
        (p) =>
          !p ||
          !['pv', 'thermal'].includes(p.kind) ||
          !point(p.position) ||
          !entity(p.entity, 'sensor') ||
          (p.mount != null && !['surface', 'roof'].includes(p.mount)) ||
          [
            ['width', 0.1, 20],
            ['length', 0.1, 20],
            ['tilt', 0, 85],
            ['rotation', -360, 360],
            ['level', -200, 200],
          ].some(
            ([key, min, max]) =>
              p[key] != null && (!Number.isFinite(p[key]) || p[key] < min || p[key] > max),
          ),
      )
    )
      throw Error('Invalid solar panel geometry or entity.');
    // Optional label placement set in the editor.
    const offset = (value) =>
      value === undefined ||
      (Array.isArray(value) &&
        value.length === 2 &&
        value.every((n) => Number.isFinite(n) && Math.abs(n) <= 500));
    if (
      !offset(floor.label_offset) ||
      (floor.short_name !== undefined &&
        (typeof floor.short_name !== 'string' || floor.short_name.length > 12))
    )
      throw Error('Invalid floor shortcut.');
    for (const item of [...floor.rooms, ...(floor.areas || []), ...(floor.site?.surfaces || [])])
      if (
        !offset(item.label_offset) ||
        (item.hide_label !== undefined && typeof item.hide_label !== 'boolean')
      )
        throw Error('Invalid name position.');
    const outside = (value, low, high) =>
      value !== undefined && (!Number.isFinite(value) || value < low || value > high);
    for (const room of floor.rooms)
      if (outside(room.elevation, -1.5, 3)) throw Error('Invalid room floor height.');
    if (
      floor.builtins !== undefined &&
      floor.builtins !== null &&
      (!Array.isArray(floor.builtins) ||
        floor.builtins.some((item) => !item || outside(item.elevation, -3, 10)))
    )
      throw Error('Invalid built-in height.');
    // Optional: left out of this floor's inside view on the dashboard.
    for (const item of [...floor.rooms, ...(floor.areas || []), ...(floor.site?.surfaces || [])])
      if (item.hide_in_floor_view !== undefined && typeof item.hide_in_floor_view !== 'boolean')
        throw Error('Invalid floor view setting.');
    if (walls.size !== floor.walls.length) throw Error('Duplicate wall ID.');
    for (const wall of floor.walls) {
      const a = wall.from_ || wall.from;
      if (
        !Array.isArray(a) ||
        a.length !== 2 ||
        !a.every(Number.isFinite) ||
        !Array.isArray(wall.to) ||
        wall.to.length !== 2 ||
        !wall.to.every(Number.isFinite) ||
        Math.hypot(wall.to[0] - a[0], wall.to[1] - a[1]) < 0.05
      )
        throw Error('Invalid wall.');
      if (
        wall.full_height !== undefined &&
        (!Number.isFinite(wall.full_height) || wall.full_height < 0.2 || wall.full_height > 12)
      )
        throw Error('Invalid wall height.');
    }
    // The main roof and the additional roofs share one shape check.
    const roofOk = (roof) =>
      roof &&
      typeof roof === 'object' &&
      point(roof.center) &&
      [
        ['width', 0.25, 200],
        ['depth', 0.25, 200],
        ['north_height', 0.6, 12],
        ['slope', -0.75, 0.75],
      ].every(([key, min, max]) => Number.isFinite(roof[key]) && roof[key] >= min && roof[key] <= max) &&
      ['flat', 'slope', 'gable'].includes(roof.type ?? 'slope') &&
      (roof.type !== 'gable' || roof.slope > 0) &&
      (roof.edge_height === undefined || typeof roof.edge_height === 'boolean');
    if (floor.roof != null && !roofOk(floor.roof)) throw Error('Invalid roof geometry.');
    if (floor.roofs !== undefined) {
      if (!Array.isArray(floor.roofs) || floor.roofs.length > MAX_EXTRA_ROOFS)
        throw Error('Invalid roof list.');
      const roofIds = new Set();
      for (const roof of floor.roofs) {
        if (!roofOk(roof)) throw Error('Invalid roof geometry.');
        if (
          typeof roof.id !== 'string' ||
          !/^[a-zA-Z0-9_-]{1,120}$/.test(roof.id) ||
          roof.id === 'roof' ||
          roofIds.has(roof.id)
        )
          throw Error('Invalid or duplicate roof ID.');
        roofIds.add(roof.id);
      }
    }
    const ids = new Set();
    for (const opening of floor.openings) {
      const wall = walls.get(opening.wall);
      if (!wall) throw Error('Opening has no wall: ' + opening.id);
      const a = wall.from_ || wall.from;
      const length = Math.hypot(wall.to[0] - a[0], wall.to[1] - a[1]);
      if (
        !Number.isFinite(opening.offset) ||
        !Number.isFinite(opening.width) ||
        opening.width <= 0.12 ||
        opening.offset - opening.width / 2 < -0.03 ||
        opening.offset + opening.width / 2 > length + 0.03
      )
        throw Error('Opening is outside its wall: ' + opening.id);
      if (
        !['window', 'door', 'sliding', 'garage'].includes(opening.kind) ||
        !entity(opening.entity, 'binary_sensor')
      )
        throw Error('Invalid opening or contact link.');
      if (
        (opening.sill !== undefined &&
          (!Number.isFinite(opening.sill) || opening.sill < 0 || opening.sill > 6)) ||
        (opening.height !== undefined &&
          (!Number.isFinite(opening.height) || opening.height < 0.15 || opening.height > 6))
      )
        throw Error('Invalid opening height or sill: ' + opening.id);
      if (
        floor.openings.some(
          (o) =>
            o !== opening &&
            o.wall === opening.wall &&
            Math.abs(o.offset - opening.offset) < (o.width + opening.width) / 2 - 0.002,
        )
      )
        throw Error('Openings overlap on wall ' + opening.wall + '.');
      if (ids.has(opening.id)) throw Error('Duplicate opening: ' + opening.id);
      ids.add(opening.id);
      for (const segment of openingCovers(opening))
        if (
          typeof segment.entity !== 'string' ||
          !segment.entity.startsWith('cover.') ||
          !Number.isFinite(segment.offset) ||
          !Number.isFinite(segment.width) ||
          segment.width <= 0 ||
          segment.offset < 0 ||
          segment.offset + segment.width > opening.width + 0.001
        )
          throw Error('Invalid cover: ' + opening.id);
    }
    for (const collection of [floor.furniture, floor.markers]) {
      const keys = new Set();
      for (const item of collection) {
        if (typeof item.id !== 'string' || keys.has(item.id))
          throw Error('Duplicate or missing object ID.');
        keys.add(item.id);
        if (
          !Array.isArray(item.position) ||
          item.position.length !== 2 ||
          !item.position.every((n) => Number.isFinite(n) && Math.abs(n) < 500)
        )
          throw Error('Invalid object position.');
        if (
          item.elevation !== undefined &&
          (!Number.isFinite(item.elevation) || item.elevation < -10 || item.elevation > 50)
        )
          throw Error('Invalid height above the floor.');
      }
    }
    for (const marker of floor.markers)
      if (
        !entity(marker.entity) ||
        !marker.entity ||
        (marker.height !== undefined &&
          (!Number.isFinite(marker.height) || marker.height < 0 || marker.height > 20)) ||
        (marker.range !== undefined &&
          (!Number.isFinite(marker.range) || marker.range < 0.5 || marker.range > 30)) ||
        (marker.power !== undefined &&
          (!Number.isFinite(marker.power) || marker.power < 0 || marker.power > 500))
      )
        throw Error('Invalid device, light output, or mounting height.');
    for (const marker of floor.markers) {
      if (
        marker.fixture != null &&
        !['none', 'strip', 'pendant', 'ceiling', 'floor'].includes(marker.fixture)
      )
        throw Error('Invalid light fixture.');
      const weather = marker.weather_entities,
        domains = {
          weather_entity: 'weather',
          rain_entity: 'binary_sensor',
          wind_speed_entity: 'sensor',
          wind_direction_entity: 'sensor',
          temperature_entity: 'sensor',
          humidity_entity: 'sensor',
        };
      if (
        weather != null &&
        (marker.kind !== 'weather' ||
          typeof weather !== 'object' ||
          Array.isArray(weather) ||
          Object.entries(weather).some(
            ([key, id]) => !Object.hasOwn(domains, key) || !id || !entity(id, domains[key]),
          ))
      )
        throw Error('Invalid weather station entity.');
    }
    for (const item of floor.furniture)
      if (
        !FURNITURE[item.kind] ||
        !Array.isArray(item.size) ||
        item.size.length !== 2 ||
        item.size.some((n) => !Number.isFinite(n) || n <= 0 || n > 20) ||
        (item.rotation !== undefined && !Number.isFinite(item.rotation)) ||
        // Rugs and mats are only a centimetre or two thick.
        (item.height !== undefined &&
          (!Number.isFinite(item.height) || item.height < 0.005 || item.height > 5)) ||
        (item.color && !/^#[a-f0-9]{6}$/i.test(item.color))
      )
        throw Error('Invalid furniture object.');
  }
  return model;
}

// Alarmo documents open_sensors as the cause of the current triggered state.

export function locateModelEntity(model, entity, floorId) {
  for (const floor of model.floors) {
    if (floorId && floor.id !== floorId) continue;
    const opening = floor.openings.find(
      (o) => o.entity === entity || openingCovers(o).some((cover) => cover.entity === entity),
    );
    const marker = floor.markers.find(
      (m) =>
        m.entity === entity ||
        m.sensor === entity ||
        m.related_entities?.includes(entity) ||
        Object.values(m.weather_entities || {}).includes(entity),
    );
    const furniture = floor.furniture.find((item) => item.entity === entity),
      panel = floor.site?.panels?.find((item) => item.entity === entity);
    const item = opening || marker || furniture || panel;
    if (!item) continue;
    let position = item.position;
    if (opening) {
      const wall = floor.walls.find((w) => w.id === opening.wall),
        from = wall.from_ || wall.from,
        length = Math.hypot(wall.to[0] - from[0], wall.to[1] - from[1]);
      const segment = openingCovers(opening).find((cover) => cover.entity === entity);
      const offset = segment
        ? opening.offset - opening.width / 2 + segment.offset + segment.width / 2
        : opening.offset;
      position = from.map(
        (coordinate, i) => coordinate + ((wall.to[i] - coordinate) * offset) / length,
      );
    }
    const room =
      floor.rooms.find((r) => r.id === item.room) ||
      floor.rooms.find((r) =>
        areaContains({ polygon: r.polygon || rectangleFor(r.rect) }, position),
      );
    const outdoor = !!panel || marker?.kind === 'weather' || Number.isFinite(item.base_height);
    const ground = panel ? surfaceLevel(floor, position) : 0;
    const lift = opening || panel ? 0 : itemElevation(item);
    const y =
      marker?.kind === 'weather'
        ? (item.base_height || 0) + (item.mount_height || 0) + (item.height || 2.7)
        : panel
          ? (panel.mount === 'roof' && mountRoof(floor, position)
              ? roofHeight(mountRoof(floor, position), position[1])
              : Number.isFinite(ground)
                ? ground
                : 0) +
            (panel.level || 0) +
            0.65
          : (item.base_height || 0) + lift + 0.42;
    return {
      floorId: floor.id,
      floorName: floor.name,
      roomId: room?.id || null,
      roomName: room?.name || floor.name,
      position,
      worldY:
        floor.elevation + (outdoor ? y : 1.15 + lift + (opening ? 0 : floorHeightAt(floor, position))),
      outdoor,
      itemElevation: lift,
    };
  }
  return null;
}
export function alarmSources(model, states) {
  const result = [],
    seen = new Set();
  for (const marker of model.floors.flatMap((f) => f.markers).filter((m) => m.kind === 'alarm')) {
    const alarm = states[marker.entity];
    if (alarm?.state !== 'triggered') continue;
    const value = alarm.attributes?.open_sensors,
      ids = Array.isArray(value)
        ? value.map((v) => (typeof v === 'string' ? v : v?.entity_id))
        : value && typeof value === 'object'
          ? Object.keys(value)
          : [];
    for (const entity of ids) {
      if (typeof entity !== 'string' || !entity.includes('.') || seen.has(entity)) continue;
      seen.add(entity);
      result.push({
        entity,
        name: states[entity]?.attributes?.friendly_name || entity,
        ...locateModelEntity(model, entity),
      });
    }
  }
  return result;
}

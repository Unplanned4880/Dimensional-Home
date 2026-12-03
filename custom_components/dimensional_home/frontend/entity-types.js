const BINARY_SENSORS = {
  battery: ['battery', 'Battery sensor', 'Low battery', 'Battery OK'],
  battery_charging: ['battery', 'Battery charging sensor', 'Charging', 'Not charging'],
  carbon_monoxide: ['hazard', 'Carbon monoxide sensor', 'Detected', 'Clear'],
  cold: ['temperature', 'Cold sensor', 'Cold', 'Normal'],
  connectivity: ['sensor', 'Connectivity sensor', 'Connected', 'Disconnected'],
  door: ['door', 'Door contact', 'Open', 'Closed'],
  garage_door: ['garage', 'Garage door contact', 'Open', 'Closed'],
  gas: ['hazard', 'Gas sensor', 'Detected', 'Clear'],
  heat: ['temperature', 'Heat sensor', 'Hot', 'Normal'],
  light: ['sensor', 'Light sensor', 'Detected', 'Clear'],
  lock: ['lock', 'Lock sensor', 'Unlocked', 'Locked'],
  moisture: ['moisture', 'Moisture sensor', 'Wet', 'Dry'],
  motion: ['motion', 'Motion sensor', 'Motion detected', 'Clear'],
  moving: ['motion', 'Movement sensor', 'Moving', 'Stopped'],
  occupancy: ['occupancy', 'Occupancy sensor', 'Occupied', 'Clear'],
  opening: ['contact', 'Opening contact', 'Open', 'Closed'],
  plug: ['plug', 'Plug sensor', 'Plugged in', 'Unplugged'],
  power: ['power', 'Power sensor', 'Power detected', 'No power'],
  presence: ['occupancy', 'Presence sensor', 'Home', 'Away'],
  problem: ['hazard', 'Problem sensor', 'Problem detected', 'OK'],
  running: ['motion', 'Running sensor', 'Running', 'Stopped'],
  safety: ['hazard', 'Safety sensor', 'Unsafe', 'Safe'],
  smoke: ['smoke', 'Smoke sensor', 'Smoke detected', 'Clear'],
  sound: ['speaker', 'Sound sensor', 'Detected', 'Clear'],
  tamper: ['hazard', 'Tamper sensor', 'Tampering detected', 'Clear'],
  update: ['update', 'Update sensor', 'Update available', 'Up to date'],
  vibration: ['motion', 'Vibration sensor', 'Detected', 'Clear'],
  window: ['window', 'Window contact', 'Open', 'Closed'],
};

const COVERS = {
  awning: ['cover', 'Awning'],
  blind: ['cover', 'Blind'],
  curtain: ['cover', 'Curtain'],
  damper: ['cover', 'Damper'],
  door: ['door', 'Motorized door'],
  garage: ['garage', 'Garage door opener'],
  gate: ['door', 'Gate'],
  shade: ['cover', 'Shade'],
  shutter: ['cover', 'Shutter'],
  window: ['window', 'Motorized window'],
};

const DOMAINS = {
  alarm_control_panel: ['alarm', 'Alarm panel'],
  button: ['button', 'Button'],
  camera: ['camera', 'Camera'],
  climate: ['climate', 'Thermostat'],
  cover: ['cover', 'Cover'],
  device_tracker: ['occupancy', 'Device tracker'],
  fan: ['fan', 'Fan'],
  humidifier: ['humidifier', 'Humidifier'],
  input_boolean: ['helper', 'Toggle helper'],
  input_button: ['button', 'Button helper'],
  lawn_mower: ['lawn_mower', 'Lawn mower'],
  light: ['light', 'Light'],
  lock: ['lock', 'Lock'],
  media_player: ['media', 'Media player'],
  person: ['occupancy', 'Person'],
  remote: ['remote', 'Remote control'],
  sensor: ['sensor', 'Sensor'],
  switch: ['switch', 'Switch'],
  update: ['update', 'Update'],
  vacuum: ['vacuum', 'Vacuum'],
  valve: ['valve', 'Valve'],
  water_heater: ['water_heater', 'Water heater'],
  weather: ['weather', 'Weather'],
};

const SENSOR_KINDS = {
  battery: 'battery',
  carbon_monoxide: 'hazard',
  current: 'power',
  energy: 'power',
  energy_storage: 'power',
  gas: 'hazard',
  humidity: 'moisture',
  moisture: 'moisture',
  power: 'power',
  temperature: 'temperature',
  voltage: 'power',
  water: 'moisture',
};

const LIGHT_FIXTURES = {
  'mdi:floor-lamp': 'floor',
  'mdi:floor-lamp-outline': 'floor',
  'mdi:floor-lamp-torchiere': 'floor',
  'mdi:floor-lamp-torchiere-variant': 'floor',
  'mdi:led-strip': 'strip',
  'mdi:led-strip-variant': 'strip',
  'mdi:led-strip-variant-off': 'strip',
  'mdi:ceiling-light': 'ceiling',
  'mdi:ceiling-light-outline': 'ceiling',
  'mdi:ceiling-light-multiple': 'ceiling',
};

const lookup = (map, key) => (Object.hasOwn(map, key) ? map[key] : undefined);
const humanize = (value) => value.charAt(0).toUpperCase() + value.slice(1).replaceAll('_', ' ');

export function validEntityId(value) {
  return typeof value === 'string' && /^[a-z_]+\.[a-z0-9_]+$/.test(value);
}

export function classifyEntity(id, state, entity) {
  const domain = id.split('.')[0];
  const attributes = state?.attributes;
  const classValue =
    attributes?.device_class || entity?.device_class || entity?.original_device_class;
  const deviceClass = typeof classValue === 'string' ? classValue : undefined;
  let [kind, label] = lookup(DOMAINS, domain) || ['entity', humanize(domain)];
  if (domain === 'binary_sensor') {
    [kind, label] = lookup(BINARY_SENSORS, deviceClass) || ['sensor', 'Binary sensor'];
  } else if (domain === 'cover') {
    [kind, label] = lookup(COVERS, deviceClass) || [kind, label];
  } else if (domain === 'sensor' && deviceClass) {
    kind = lookup(SENSOR_KINDS, deviceClass) || kind;
    label = humanize(deviceClass) + ' sensor';
  } else if (domain === 'switch' && deviceClass === 'outlet') {
    [kind, label] = ['plug', 'Smart plug'];
  } else if (domain === 'media_player' && deviceClass === 'speaker') {
    [kind, label] = ['speaker', 'Speaker'];
  } else if (domain === 'media_player' && deviceClass === 'tv') {
    label = 'Television';
  } else if (domain === 'media_player' && deviceClass === 'receiver') {
    label = 'Receiver';
  } else if (domain === 'humidifier' && deviceClass === 'dehumidifier') {
    label = 'Dehumidifier';
  } else if (domain === 'event' && deviceClass === 'doorbell') {
    [kind, label] = ['doorbell', 'Doorbell'];
  }
  const result = { kind, label };
  if (deviceClass) result.deviceClass = deviceClass;
  if (domain === 'light')
    result.fixture = lookup(LIGHT_FIXTURES, attributes?.icon || entity?.icon) || 'ceiling';
  return result;
}

export function binarySensorLabel(state, deviceClass) {
  if (state?.state === 'unavailable') return 'Unavailable';
  if (!['on', 'off'].includes(state?.state)) return 'Unknown';
  const labels = lookup(BINARY_SENSORS, state.attributes?.device_class || deviceClass);
  return labels ? labels[state.state === 'on' ? 2 : 3] : state.state === 'on' ? 'On' : 'Off';
}

export function isContactKind(kind) {
  return ['contact', 'door', 'window', 'garage'].includes(kind);
}

export function entityPresentation(id, state, marker) {
  const domain = id.split('.')[0];
  const { kind: detected, deviceClass } = classifyEntity(id, state, marker);
  const legacyContact = domain === 'binary_sensor' && !deviceClass && isContactKind(marker?.kind);
  const icon = (legacyContact || (domain === 'switch' && marker?.kind === 'garage'))
    ? marker.kind
    : detected;
  const kind = domain === 'light'
    ? 'light'
    : domain === 'cover'
      ? 'cover'
      : domain === 'binary_sensor' && isContactKind(icon)
        ? 'contact'
        : 'other';
  return { icon, kind, deviceClass: legacyContact ? 'opening' : deviceClass };
}

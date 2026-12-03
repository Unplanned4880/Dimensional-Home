import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import { EditorSession, addRoom, blankModel, moveItem, placeItem } from '../custom_components/dimensional_home/frontend/editor-model.js';
import { deviceReview } from '../custom_components/dimensional_home/frontend/device-review.js';
import { entityPresentation } from '../custom_components/dimensional_home/frontend/entity-types.js';
import { inspectHouse } from '../custom_components/dimensional_home/frontend/house-check.js';
import { entityLabel, validateModel } from '../custom_components/dimensional_home/frontend/state-model.js';
import { ROOM_SETS, placeFurnishing, placeRoomSet, roomSetDimensions, roomSetModels } from '../custom_components/dimensional_home/frontend/furnishing-data.js';
import { applySetup, setupChoices, setupFloorGroups } from '../custom_components/dimensional_home/frontend/setup-model.js';

const assets = new URL('../custom_components/dimensional_home/frontend/assets/', import.meta.url);
const catalog = JSON.parse(await readFile(new URL('catalog.json', assets), 'utf8'));
assert.equal(catalog.length, 140);
for (const set of ROOM_SETS) {
  const pieces = roomSetModels(set, catalog);
  assert.ok(pieces.every((piece) => piece.item));
  assert.ok(roomSetDimensions(pieces).every((size) => Number.isFinite(size) && size > 0 && size < 5));
  for (const { item } of pieces) await access(new URL(item.asset + '.glb', assets));
}

const session = new EditorSession(blankModel());
const livingRoom = roomSetModels(ROOM_SETS.find((set) => set.id === 'living-room'), catalog);
session.change((model) => placeRoomSet(model.floors[0], [5, 5], livingRoom));
assert.equal(session.model.floors[0].furniture.length, 3);
const original = session.model.floors[0].furniture.map((piece) => [...piece.position]);
session.change(({ floors: [floor] }) => moveItem(floor, 'furniture', floor.furniture[1], [6, 5]));
assert.deepEqual(session.model.floors[0].furniture[0].position, original[0]);
assert.deepEqual(session.model.floors[0].furniture[1].position, [6, 5]);
session.undo();
assert.deepEqual(session.model.floors[0].furniture.map((piece) => piece.position), original);
session.undo();
assert.equal(session.model.floors[0].furniture.length, 0);
session.change(({ floors: [floor] }) =>
  placeFurnishing(floor, [5, 5], catalog.find((item) => item.id === 'kenney-chair'), 'metal'));
assert.equal(session.model.floors[0].furniture[0].material, 'metal');

const haRegistry = {
  floor: [
    { floor_id: 'loft', name: 'Loft', level: 1 },
    { floor_id: 'storey', name: 'Ground floor', level: 0 },
  ],
  area: [{ area_id: 'reading', name: 'Reading room', floor_id: 'storey' }],
  device: [{ id: 'reading_switches', area_id: 'reading' }],
  entity: [
    { entity_id: 'light.reading_lamp', device_id: 'reading_switches' },
    { entity_id: 'switch.reading_fan', area_id: 'reading' },
    { entity_id: 'light.hidden_lamp', area_id: 'reading', hidden_by: 'user' },
  ],
};
const haStates = {
  'light.reading_lamp': { state: 'on', attributes: { friendly_name: 'Reading lamp' } },
  'switch.reading_fan': { state: 'off' },
  'light.hidden_lamp': { state: 'off' },
};
const imported = blankModel();
const choices = setupChoices(imported, haRegistry, haStates);
const floors = setupFloorGroups(haRegistry, choices);
assert.deepEqual(floors.map(({ floorId, rooms }) => [floorId, rooms.length]), [['storey', 1], ['loft', 0]]);
applySetup(imported, choices, new Set(['light.reading_lamp']), floors);
assert.equal(imported.floors[1].rooms.length, 0);
assert.equal(imported.floors[0].rooms[0].ha_area, 'reading');
assert.equal(imported.floors[0].markers.length, 1);
assert.equal(imported.floors[0].markers[0].kind, 'light');
assert.equal(imported.floors[0].markers[0].fixture, 'ceiling');
const first = deviceReview(imported, haRegistry, haStates);
assert.deepEqual(first.counts, { linked: 1, unplaced: 1, unavailable: 0 });
const reading = first.groups.find((group) => group.name === 'Reading room');
assert.equal(reading.linked[0].name, 'Reading lamp');
assert.equal(reading.unplaced[0].id, 'switch.reading_fan');
haStates['light.reading_lamp'].state = 'unavailable';
assert.equal(deviceReview(imported, haRegistry, haStates).groups[0].unavailable[0].isLinked, true);

const emptyRegistry = { floor: [], area: [], device: [], entity: [] };
const handmade = blankModel();
assert.deepEqual(setupChoices(handmade, emptyRegistry), []);
assert.deepEqual(setupFloorGroups(emptyRegistry, []), []);
const guestRoom = addRoom(handmade.floors[0], [1, 1], [5, 4]);
guestRoom.name = 'Guest room';
placeItem(handmade.floors[0], [3, 2], 'device', 'light.guest_lamp');
const second = deviceReview(handmade, emptyRegistry, {
  'light.guest_lamp': { state: 'off' },
  'switch.workbench': { state: 'off' },
  'sensor.workshop_temperature': { state: 'unknown' },
});
assert.deepEqual(second.counts, { linked: 1, unplaced: 1, unavailable: 1 });
assert.equal(second.groups[0].name, 'Guest room');
assert.equal(second.groups[0].linked[0].id, 'light.guest_lamp');
assert.equal(second.groups[1].unplaced[0].id, 'switch.workbench');

const entityCases = [
  // Entity ID, expected kind, expected type label, and Home Assistant state attributes.
  ['light.dh143_fixture_strip', 'light', 'Light', { icon: 'mdi:led-strip-variant', supported_color_modes: ['rgb'] }],
  ['light.dh143_fixture_lamp', 'light', 'Light', { icon: 'mdi:floor-lamp', supported_color_modes: ['onoff'] }],
  ['switch.dh143_fixture_lamp', 'switch', 'Switch'],
  ['switch.dh143_fixture_socket', 'plug', 'Smart plug', { device_class: 'outlet' }],
  ['cover.dh143_fixture_window', 'window', 'Motorized window', { device_class: 'window', supported_features: 15 }],
  ['cover.dh143_fixture_blind', 'cover', 'Blind', { device_class: 'blind' }],
  ['cover.dh143_fixture_gate', 'door', 'Gate', { device_class: 'gate' }],
  ['binary_sensor.dh143_fixture_door', 'door', 'Door contact', { device_class: 'door' }],
  ['binary_sensor.dh143_fixture_window', 'window', 'Window contact', { device_class: 'window' }],
  ['binary_sensor.dh143_fixture_motion', 'motion', 'Motion sensor', { device_class: 'motion' }],
  ['binary_sensor.dh143_fixture_presence', 'occupancy', 'Presence sensor', { device_class: 'presence' }],
  ['binary_sensor.dh143_fixture_leak', 'moisture', 'Moisture sensor', { device_class: 'moisture' }],
  ['binary_sensor.dh143_fixture_smoke', 'smoke', 'Smoke sensor', { device_class: 'smoke' }],
  ['binary_sensor.dh143_fixture_general', 'sensor', 'Binary sensor'],
  ['sensor.dh143_fixture_temperature', 'temperature', 'Temperature sensor', { device_class: 'temperature', unit_of_measurement: '°C' }],
  ['sensor.dh143_fixture_humidity', 'moisture', 'Humidity sensor', { device_class: 'humidity' }],
  ['sensor.dh143_fixture_energy', 'power', 'Energy sensor', { device_class: 'energy' }],
  ['climate.dh143_fixture_thermostat', 'climate', 'Thermostat', { hvac_action: 'heating' }],
  ['alarm_control_panel.dh143_fixture_home', 'alarm', 'Alarm panel'],
  ['weather.dh143_fixture_local', 'weather', 'Weather'],
  ['lock.dh143_fixture_entry', 'lock', 'Lock'],
  ['fan.dh143_fixture_office', 'fan', 'Fan'],
  ['vacuum.dh143_fixture_robot', 'vacuum', 'Vacuum'],
  ['camera.dh143_fixture_entry', 'camera', 'Camera'],
  ['media_player.dh143_fixture_tv', 'media', 'Television', { device_class: 'tv' }],
  ['media_player.dh143_fixture_audio', 'speaker', 'Speaker', { device_class: 'speaker' }],
  ['humidifier.dh143_fixture_room', 'humidifier', 'Dehumidifier', { device_class: 'dehumidifier' }],
  ['valve.dh143_fixture_water', 'valve', 'Valve'],
  ['water_heater.dh143_fixture_boiler', 'water_heater', 'Water heater'],
  ['lawn_mower.dh143_fixture_robot', 'lawn_mower', 'Lawn mower'],
  ['button.dh143_fixture_doorbell', 'button', 'Button'],
  ['event.dh143_fixture_doorbell', 'doorbell', 'Doorbell', { device_class: 'doorbell' }],
  ['input_boolean.dh143_fixture_away_mode', 'helper', 'Toggle helper'],
  ['custom_domain.dh143_fixture_val', 'entity', 'Custom domain'],
];
const typedRegistry = {
  ...haRegistry,
  entity: [
    ...entityCases.map(([entity_id]) => ({ entity_id, device_id: 'reading_switches' })),
    { entity_id: 'binary_sensor.dh143_fixture_garage', area_id: 'reading', original_device_class: 'garage_door' },
    { entity_id: 'cover.dh143_fixture_garage', area_id: 'reading', device_class: 'garage' },
    { entity_id: 'switch.dh143_fixture_diagnostic', area_id: 'reading', entity_category: 'diagnostic' },
    { entity_id: 'switch.dh143_fixture_disabled', area_id: 'reading', disabled_by: 'user' },
  ],
};
const typedStates = {
  ...Object.fromEntries(entityCases.map(([id, , , attributes]) => [id, { state: 'on', attributes }])),
  'climate.dh143_fixture_thermostat': { state: 'heat', attributes: { hvac_action: 'heating' } },
  'cover.dh143_fixture_window': { state: 'open', attributes: entityCases[4][3] },
  'cover.dh143_fixture_garage': { state: 'closing' },
  'binary_sensor.dh143_fixture_garage': { state: 'on' },
  'switch.dh143_fixture_diagnostic': { state: 'on' },
  'switch.dh143_fixture_disabled': { state: 'on' },
};
const typedModel = blankModel();
const typedChoices = setupChoices(typedModel, typedRegistry, typedStates);
const byId = new Map(typedChoices[0].entities.map((entity) => [entity.id, entity]));
assert.equal(byId.size, entityCases.length + 2);
for (const [id, kind, label] of entityCases) {
  assert.equal(byId.get(id).kind, kind, id);
  assert.equal(byId.get(id).label, label, id);
}
assert.equal(byId.get('binary_sensor.dh143_fixture_garage').label, 'Garage door contact');
assert.equal(byId.get('cover.dh143_fixture_garage').label, 'Garage door opener');
applySetup(typedModel, typedChoices, new Set(byId.keys()));
applySetup(typedModel, typedChoices, new Set(byId.keys()));
validateModel(JSON.parse(JSON.stringify(typedModel)));
const [typedFloor] = typedModel.floors;
assert.equal(typedFloor.markers.length, byId.size);
assert.equal(typedFloor.openings.length, 0);
assert.ok(typedFloor.markers.every((marker) => marker.room === typedFloor.rooms[0].id));
assert.equal(new Set(typedFloor.markers.map((marker) => marker.position.join(','))).size, byId.size);
const markers = new Map(typedFloor.markers.map((marker) => [marker.entity, marker]));
for (const [id, kind] of entityCases) assert.equal(markers.get(id).kind, kind, id);
assert.equal(markers.get('light.dh143_fixture_strip').fixture, 'strip');
assert.equal(markers.get('light.dh143_fixture_lamp').fixture, 'floor');
assert.equal(markers.get('switch.dh143_fixture_lamp').fixture, undefined);
assert.equal(entityPresentation('cover.dh143_fixture_garage', typedStates['cover.dh143_fixture_garage'], markers.get('cover.dh143_fixture_garage')).kind, 'cover');
assert.equal(entityPresentation('binary_sensor.dh143_fixture_garage', typedStates['binary_sensor.dh143_fixture_garage'], markers.get('binary_sensor.dh143_fixture_garage')).kind, 'contact');
assert.equal(entityLabel('binary_sensor.dh143_fixture_garage', typedStates['binary_sensor.dh143_fixture_garage'], markers.get('binary_sensor.dh143_fixture_garage').device_class), 'Open');
assert.equal(entityLabel('binary_sensor.dh143_fixture_motion', typedStates['binary_sensor.dh143_fixture_motion']), 'Motion detected');
assert.equal(entityLabel('binary_sensor.dh143_fixture_leak', typedStates['binary_sensor.dh143_fixture_leak']), 'Wet');
assert.equal(entityLabel('binary_sensor.dh143_fixture_general', typedStates['binary_sensor.dh143_fixture_general']), 'On');
const report = inspectHouse(typedModel, typedStates);
assert.deepEqual(report.open.map(({ entity }) => entity), ['binary_sensor.dh143_fixture_door', 'binary_sensor.dh143_fixture_window', 'binary_sensor.dh143_fixture_garage']);
assert.equal(report.rows.find(({ entity }) => entity === 'cover.dh143_fixture_garage').signal, 'closing');
assert.equal(report.ventilation[0].entity, 'climate.dh143_fixture_thermostat');

console.log('PASS: bundled room sets, finish, independent edits and undo, floor-only setup, and typed Home Assistant import and review.');

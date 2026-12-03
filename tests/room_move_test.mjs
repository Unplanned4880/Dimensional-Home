import assert from 'node:assert/strict';
import {
  EditorSession,
  addPolygonRoom,
  addRoom,
  addWall,
  blankModel,
  moveRoom,
  openingPoint,
  placeItem,
  saveWallOpening,
  startOf,
} from '../custom_components/dimensional_home/frontend/editor-model.js';
import { applySetup } from '../custom_components/dimensional_home/frontend/setup-model.js';

const draft = blankModel();
applySetup(draft, [
  { id: 'study', name: 'Study', floorName: 'Ground floor', entities: [{ id: 'light.dh143_fixture_study' }] },
  { id: 'lounge', name: 'Lounge', floorName: 'Ground floor', entities: [{ id: 'switch.dh143_fixture_lounge' }] },
], new Set(['light.dh143_fixture_study', 'switch.dh143_fixture_lounge']));
const [original] = draft.floors;
const [study, lounge] = original.rooms;
const [, desk] = placeItem(original, [3, 2], 'furniture', { kind: 'desk' });
const [, stair] = placeItem(original, [3, 3], 'stair');
stair.enclosed_max_x = 4;
const partition = addWall(original, [2, 3], [4, 3]);
const opening = saveWallOpening(original, original.walls[0], {
  kind: 'window', offset: 2, width: 1, height: 1, sill: 0.85,
});
opening.entity = 'binary_sensor.dh143_fixture_study_window';
opening.cover = 'cover.dh143_fixture_study_blind';
const session = new EditorSession(draft);
session.change(({ floors: [floor] }) => moveRoom(floor, floor.rooms[0], [-2, 6]));
const [moved] = session.model.floors;
assert.deepEqual(moved.rooms[0], { ...study, rect: [-1, 7, 4, 4] });
assert.deepEqual(moved.rooms[1], lounge);
assert.deepEqual(moved.markers[0], {
  ...original.markers[0], position: [original.markers[0].position[0] - 2, original.markers[0].position[1] + 6],
});
assert.deepEqual(moved.markers[1], original.markers[1]);
assert.deepEqual(moved.furniture[0], { ...desk, position: [1, 8] });
assert.deepEqual(moved.stairs[0], { ...stair, rect: [0, 7.5, 2, 3], enclosed_max_x: 2 });
assert.deepEqual(startOf(moved.walls.find(({ id }) => id === partition.id)), [0, 9]);
assert.deepEqual(moved.openings[0], opening);
assert.deepEqual(openingPoint(moved, moved.openings[0]), [1, 7]);
assert.deepEqual(moved.footprint, [[-1, 1], [10, 1], [10, 11], [-1, 11]]);
assert.throws(() => session.change(({ floors: [floor] }) => moveRoom(floor, floor.rooms[0], [500, 0])),
  /allowed coordinates/);
assert.throws(() => session.change(({ floors: [floor] }) => moveRoom(floor, floor.rooms[0], [-200, 0])),
  /allowed dimensions/);
assert.equal(session.model.floors[0], moved);
session.undo();
assert.deepEqual(session.model.floors[0], original);
session.redo();
assert.deepEqual(session.model.floors[0], moved);

const shared = blankModel().floors[0];
const movingRoom = addRoom(shared, [0, 0], [4, 4]);
const fixedRoom = addRoom(shared, [4, 1], [8, 3]);
const commonWall = shared.walls.find((wall) => startOf(wall)[0] === 4 && wall.to[0] === 4);
const unassigned = saveWallOpening(shared, commonWall, {
  kind: 'door', offset: 1.5, width: 0.7, height: 2,
});
const assigned = saveWallOpening(shared, commonWall, {
  kind: 'window', offset: 3, width: 0.7, height: 1, sill: 1,
});
assigned.room = movingRoom.id;
assigned.entity = 'binary_sensor.dh143_fixture_shared_window';
shared.exterior_walls = [commonWall.id];
moveRoom(shared, movingRoom, [-5, 0]);
assert.deepEqual(fixedRoom.rect, [4, 1, 4, 2]);
assert.deepEqual(openingPoint(shared, unassigned), [4, 1.5]);
assert.notEqual(assigned.wall, commonWall.id);
assert.equal(assigned.entity, 'binary_sensor.dh143_fixture_shared_window');
assert.deepEqual(openingPoint(shared, assigned), [-1, 3]);
assert.deepEqual(shared.exterior_walls, [commonWall.id, assigned.wall]);

const docking = blankModel().floors[0];
addRoom(docking, [0, 0], [4, 4]);
const another = addRoom(docking, [5, 0], [9, 4]);
moveRoom(docking, another, [-1, 0]);
assert.equal(docking.walls.length, 7);
moveRoom(docking, another, [1, 0]);
assert.equal(docking.walls.length, 8);

const imported = blankModel().floors[0];
const corners = [[-5, -2], [1, -2], [1, 1], [-2, 1], [-2, 3], [-5, 3]];
const freeform = addPolygonRoom(imported, corners);
delete imported.editor_generated;
delete freeform.editor_generated;
imported.footprint.reverse();
const oldFootprint = structuredClone(imported.footprint);
moveRoom(imported, freeform, [-0.5, 2.5]);
assert.deepEqual(freeform.polygon, corners.map(([x, z]) => [x - 0.5, z + 2.5]));
assert.deepEqual(freeform.rect, [-5.5, 0.5, 6, 5]);
assert.deepEqual(imported.footprint, oldFootprint.map(([x, z]) => [x - 0.5, z + 2.5]));

console.log('PASS: room movement, linked contents and openings, shared walls, docking, and undo');

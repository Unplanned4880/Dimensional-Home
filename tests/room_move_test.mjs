import assert from 'node:assert/strict';
import {
  EditorSession,
  addPolygonRoom,
  addRoom,
  addWall,
  blankModel,
  moveRoom,
  openingPoint,
  addFloor,
  footprintContains,
  furnitureTop,
  placeItem,
  removeFloor,
  reshapeRoom,
  saveWallOpening,
  setElevation,
  stackElevation,
  startOf,
} from '../custom_components/dimensional_home/frontend/editor-model.js';
import {
  floorBadgePoint,
  roomNamePoint,
} from '../custom_components/dimensional_home/frontend/area-data.js';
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

const ends = (floor) => floor.walls.map((wall) => [startOf(wall), wall.to]);

// Resizing a room moves its own walls; doors keep their place.
const single = blankModel().floors[0];
const resized = addRoom(single, [0, 0], [4, 4]);
const frontDoor = saveWallOpening(single, single.walls[0], { kind: 'door', offset: 1, width: 0.9, height: 2 });
const sideWindow = saveWallOpening(single, single.walls[1], {
  kind: 'window', offset: 2, width: 1, height: 1, sill: 1,
});
reshapeRoom(single, resized, [[0, 0], [6, 0], [6, 4], [0, 4]]);
assert.deepEqual(resized.rect, [0, 0, 6, 4]);
assert.equal(resized.polygon, undefined);
assert.deepEqual(ends(single), [[[0, 0], [6, 0]], [[6, 0], [6, 4]], [[6, 4], [0, 4]], [[0, 4], [0, 0]]]);
assert.deepEqual(openingPoint(single, frontDoor), [1, 0]);
assert.deepEqual(openingPoint(single, sideWindow), [6, 2]);
assert.deepEqual([single.width, single.depth], [6, 4]);
reshapeRoom(single, resized, [[0, 0], [5, 0], [5, 3], [0, 3]]);
assert.deepEqual(ends(single), [[[0, 0], [5, 0]], [[5, 0], [5, 3]], [[5, 3], [0, 3]], [[0, 3], [0, 0]]]);
assert.deepEqual(openingPoint(single, frontDoor), [1, 0]);
assert.throws(() => reshapeRoom(single, resized, [[0, 0], [0.2, 0], [0.2, 3], [0, 3]]), /0.5 m/);
assert.throws(() => reshapeRoom(single, resized, [[0, 0], [0.8, 0], [0.8, 3], [0, 3]]), /fit in its wall/);

// A neighbor keeps its outline and its walls when a room grows into it.
const pair = blankModel().floors[0];
const growing = addRoom(pair, [0, 0], [4, 4]);
const neighbor = addRoom(pair, [4, 0], [8, 4]);
reshapeRoom(pair, growing, [[0, 0], [5, 0], [5, 4], [0, 4]]);
assert.deepEqual(neighbor.rect, [4, 0, 4, 4]);
assert.ok(ends(pair).some(([a, b]) => a[0] === 4 && b[0] === 4), 'the shared wall stays');
assert.ok(ends(pair).some(([a, b]) => a[0] === 5 && b[0] === 5), 'the grown room has its own wall');

// Moving one side out past a shared corner adds the missing wall piece.
const corner = blankModel().floors[0];
const upper = addRoom(corner, [0, 0], [4, 4]);
addRoom(corner, [4, 0], [8, 4]);
reshapeRoom(corner, upper, [[0, -1], [4, -1], [4, 4], [0, 4]]);
assert.ok(ends(corner).some(([a, b]) => String([a, b]) === String([[4, 0], [4, -1]])));
assert.ok(ends(corner).some(([a, b]) => String([a, b]) === String([[0, 4], [0, -1]])));

// Freeform rooms move single corners; imported rooms without walls just change outline.
const shaped = blankModel().floors[0];
const pentagon = addPolygonRoom(shaped, [[0, 0], [4, 0], [4, 3], [2, 5], [0, 3]]);
reshapeRoom(shaped, pentagon, [[0, 0], [4, 0], [4, 3], [2, 6], [0, 3]]);
assert.deepEqual(pentagon.polygon[3], [2, 6]);
assert.ok(ends(shaped).some(([a, b]) => String([a, b]) === String([[4, 3], [2, 6]])));
const plain = blankModel().floors[0];
plain.rooms.push({ id: 'plain', name: 'Plain', rect: [0, 0, 3, 3] });
reshapeRoom(plain, plain.rooms[0], [[0, 0], [5, 0], [5, 3], [0, 3]]);
assert.deepEqual(plain.rooms[0].rect, [0, 0, 5, 3]);

// Names follow their room through moves and resizes.
plain.rooms[0].label_offset = [1, -0.5];
assert.deepEqual(roomNamePoint(plain.rooms[0]), [3.5, 1]);
assert.deepEqual(roomNamePoint(plain.rooms[0], true), [2.5, 1.5]);
plain.label_offset = [-1, 0];
assert.deepEqual(floorBadgePoint(plain), [plain.width * 0.96 - 1, plain.depth * 0.78]);

// Floors can be deleted, never the last one, and the default floor moves on.
const floors = new EditorSession(blankModel());
assert.throws(() => floors.change((draft) => removeFloor(draft, draft.floors[0].id)), /at least one floor/);
floors.change((draft) => addFloor(draft));
const [ground, upstairs] = floors.model.floors.map(({ id }) => id);
floors.change((draft) => removeFloor(draft, ground));
assert.deepEqual(floors.model.floors.map(({ id }) => id), [upstairs]);
assert.equal(floors.model.default_floor, upstairs);
floors.undo();
assert.deepEqual(floors.model.floors.map(({ id }) => id), [ground, upstairs]);
assert.equal(floors.model.default_floor, ground);

// Objects can be put on the furniture below them (rotated footprints, the highest piece wins).
const kitchen = new EditorSession(blankModel());
kitchen.change((draft) => {
  const f = draft.floors[0];
  addRoom(f, [0, 0], [6, 5]);
  f.furniture.push(
    { id: 'table', kind: 'table', position: [2, 2], size: [1.6, 0.8], rotation: 90 },
    { id: 'tray', kind: 'cabinet', position: [2, 2.5], size: [0.4, 0.4], height: 0.05, elevation: 0.765 },
    { id: 'books', kind: 'cabinet', asset: 'kenney-books', position: [2, 2.6], size: [0.3, 0.19], height: 0.21 },
    { id: 'lamp', kind: 'stool', position: [4.5, 1], size: [0.3, 0.3] },
    { id: 'desk', kind: 'desk', position: [4, 3.5], size: [1.2, 0.6], rotation: 30, height: 1.06 },
  );
  f.markers.push({ id: 'radio', kind: 'switch', entity: 'switch.radio', position: [2, 1.3] });
});
const kitchenFloor = kitchen.model.floors[0];
const piece = (id) => kitchenFloor.furniture.find((item) => item.id === id);
// Turned by 90°, the 1.6 m wide table reaches 0.8 m along Z and only 0.4 m along X.
assert.ok(footprintContains(piece('table'), [2, 2.75]));
assert.ok(!footprintContains(piece('table'), [2.5, 2]));
assert.ok(footprintContains({ position: [0, 0], size: [1.6, 0.8] }, [0.75, 0]));
// A 30° turn tells the two rotation directions apart: plan rotate(-30), three.js rotation.y.
const turned = { position: [0, 0], size: [2, 0.2], rotation: 30 };
assert.ok(footprintContains(turned, [0.8 * Math.cos(Math.PI / 6), -0.8 * Math.sin(Math.PI / 6)]));
assert.ok(!footprintContains(turned, [0.8 * Math.cos(Math.PI / 6), 0.8 * Math.sin(Math.PI / 6)]));
assert.equal(furnitureTop(piece('table')), 0.765);
assert.equal(furnitureTop(piece('books')), 0.21);
assert.equal(furnitureTop({ kind: 'table', size: [1, 1], height: 1.53 }), 1.53);
assert.equal(Math.round(furnitureTop(piece('desk')) * 1000) / 1000, 0.765);
// The books stand on the tray, which lies on the table: the highest piece wins.
assert.equal(stackElevation(kitchenFloor, piece('books')), 0.815);
// The device is on the table but not on the small tray.
assert.equal(stackElevation(kitchenFloor, kitchenFloor.markers[0]), 0.765);
// Outside every footprint there is nothing to stand on.
assert.equal(stackElevation(kitchenFloor, piece('lamp')), null);
// A piece never climbs onto what stands on top of it.
assert.equal(stackElevation(kitchenFloor, piece('table')), null);
kitchen.change((draft) => setElevation(draft.floors[0].furniture[2], 0.815));
assert.equal(kitchen.model.floors[0].furniture[2].elevation, 0.815);
kitchen.change((draft) => setElevation(draft.floors[0].furniture[2], 0));
assert.ok(!('elevation' in kitchen.model.floors[0].furniture[2]));
assert.throws(() => setElevation({}, 51), /between -10 m and 50 m/);
assert.throws(
  () => kitchen.change((draft) => { draft.floors[0].markers[0].elevation = -11; }),
  /Invalid height above the floor/,
);
kitchen.undo();
assert.equal(kitchen.model.floors[0].furniture[2].elevation, 0.815);

console.log('PASS: room movement, linked contents and openings, shared walls, docking, undo, room resizing, name placement, floor deletion, and stacking objects on furniture');

// A corner added on a room side changes no wall; dragging it out cuts the wall
// there and the door keeps its relative place on its piece.
{
  const em = await import('../custom_components/dimensional_home/frontend/editor-model.js');
  const { insertCorner, removeCorner } = await import('../custom_components/dimensional_home/frontend/area-data.js');
  const plan = em.blankModel(),
    level = plan.floors[0],
    office = em.addRoom(level, [0, 0], [6, 4]);
  const front = level.walls.find((wall) => em.startOf(wall)[1] === 4 && wall.to[1] === 4);
  em.placeOpening(level, [1.5, 4], 'door');
  const walls = JSON.stringify(level.walls),
    outline = office.polygon || em.rectangle(office.rect),
    side = outline.findIndex((p, i) => p[1] === 4 && outline[(i + 1) % outline.length][1] === 4);
  office.polygon = insertCorner(outline, side, [4, 4]);
  assert.equal(JSON.stringify(level.walls), walls, 'adding a corner changes no wall');
  assert.deepEqual(removeCorner(office.polygon, side + 1), outline);
  const moved = office.polygon.map((p) => (p[0] === 4 && p[1] === 4 ? [4, 5] : [...p]));
  em.reshapeRoom(level, office, moved);
  assert.equal(level.walls.length, 5, 'the front wall is cut at the new corner');
  assert.ok(level.walls.every((wall) => wall.id !== front.id || em.startOf(wall)[1] === 4));
  const door = em.openingPoint(level, level.openings[0]);
  assert.ok(Math.hypot(door[0] - 1.5, door[1] - 4.375) < 0.01, 'door keeps its place: ' + door);
}
console.log('PASS: room corners added on a side');

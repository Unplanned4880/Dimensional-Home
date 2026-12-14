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

// Objects resting on furniture: they go along when the piece moves or turns,
// stay on its top when it changes height, drop when it goes away, and a moved
// object lands on whatever is under its new spot.
{
  const em = await import('../custom_components/dimensional_home/frontend/editor-model.js');
  const kitchen = new em.EditorSession(em.blankModel());
  kitchen.change(({ floors: [level] }) => {
    em.addRoom(level, [0, 0], [6, 4]);
    level.furniture.push(
      { id: 'table', kind: 'table', position: [2, 2], size: [1.6, 0.8], rotation: 0 },
      { id: 'box', kind: 'cabinet', position: [1.6, 1.9], size: [0.3, 0.3], height: 0.2, rotation: 0, elevation: 0.765 },
      { id: 'cabinet', kind: 'cabinet', position: [5, 3], size: [0.6, 0.6], rotation: 0 },
      { id: 'shelf', kind: 'cabinet', position: [5, 1], size: [0.8, 0.3], height: 0.3, rotation: 0, elevation: 1.5 },
    );
    const [, lamp] = em.placeItem(level, [2.5, 2.1], 'device', 'light.kitchen_lamp');
    em.setElevation(lamp, 0.765);
    const [, radio] = em.placeItem(level, [1.6, 1.9], 'device', 'switch.kitchen_radio');
    em.setElevation(radio, 0.965);
  });
  const level = () => kitchen.model.floors[0],
    get = (id) => [...level().furniture, ...level().markers].find((item) => item.id === id),
    lamp = () => level().markers[0],
    radio = () => level().markers[1],
    edit = (change) => {
      const depth = kitchen.undoStack.length;
      kitchen.change(({ floors: [floor] }) => change(floor, (id) =>
        [...floor.furniture, ...floor.markers].find((item) => item.id === id) ||
        floor.markers.find((item) => item.entity === id)));
      assert.equal(kitchen.undoStack.length, depth + 1, 'one undo step');
    },
    // A point in the piece's own axes, the same way footprintContains turns it.
    local = (piece, [px, pz]) => {
      const angle = ((piece.rotation || 0) * Math.PI) / 180,
        dx = px - piece.position[0],
        dz = pz - piece.position[1];
      return [dx * Math.cos(angle) - dz * Math.sin(angle), dx * Math.sin(angle) + dz * Math.cos(angle)]
        .map((n) => Math.round(n * 1000) / 1000 || 0);
    };
  assert.ok(em.restsOn(lamp(), get('table')));
  assert.ok(em.restsOn(get('box'), get('table')));
  assert.ok(em.restsOn(radio(), get('box')), 'the radio stands on the box on the table');
  assert.ok(!em.restsOn(get('shelf'), get('table')));
  assert.deepEqual(em.restingOn(level(), get('table')).map(({ id, entity }) => entity || id), ['box', 'light.kitchen_lamp']);

  // Moving the table carries the lamp, the box and the radio on the box.
  edit((floor, find) => em.moveResting(floor, 'furniture', find('table'), [3, 3]));
  assert.deepEqual(lamp().position, [3.5, 3.1]);
  assert.deepEqual(get('box').position, [2.6, 2.9]);
  assert.deepEqual(radio().position, [2.6, 2.9]);
  assert.deepEqual([lamp().elevation, get('box').elevation, radio().elevation], [0.765, 0.765, 0.965]);
  kitchen.undo();
  assert.deepEqual(lamp().position, [2.5, 2.1]);

  // Turning the table turns its load around the table's centre.
  const before = local(get('table'), lamp().position);
  edit((floor, find) => {
    const table = find('table'),
      follow = em.keepResting(floor, table);
    table.rotation = 90;
    follow();
  });
  assert.deepEqual(lamp().position, [2.1, 1.5]);
  assert.deepEqual(local(get('table'), lamp().position), before, 'the lamp keeps its spot on the table');
  assert.deepEqual(local(get('table'), get('box').position), [-0.4, -0.1]);
  assert.equal(get('box').rotation, 90);
  assert.ok(em.footprintContains(get('table'), lamp().position));
  kitchen.undo();

  // A taller table lifts its load; a smaller one drops what is no longer on it.
  edit((floor, find) => {
    const table = find('table'),
      follow = em.keepResting(floor, table);
    table.height = 1;
    follow();
  });
  assert.deepEqual([lamp().elevation, get('box').elevation, radio().elevation], [1, 1, 1.2]);
  edit((floor, find) => {
    const table = find('table'),
      follow = em.keepResting(floor, table);
    table.size = [0.6, 0.8];
    follow();
  });
  assert.ok(!('elevation' in lamp()), 'the lamp is off the smaller table');
  assert.ok(!('elevation' in get('box')));
  assert.equal(radio().elevation, 0.2, 'the radio stays on the box');
  kitchen.undo();
  kitchen.undo();

  // Moving a resting object: onto the cabinet, then onto the floor.
  edit((floor, find) => em.moveResting(floor, 'markers', find('light.kitchen_lamp'), [5, 3]));
  assert.equal(lamp().elevation, 1, 'the lamp lands on the cabinet');
  edit((floor, find) => em.moveResting(floor, 'markers', find('light.kitchen_lamp'), [5.5, 0.5]));
  assert.ok(!('elevation' in lamp()), 'the lamp is back on the floor');
  // On the floor it is no longer resting, so moving it under the table keeps it there.
  edit((floor, find) => em.moveResting(floor, 'markers', find('light.kitchen_lamp'), [2.5, 2.1]));
  assert.ok(!('elevation' in lamp()));
  kitchen.undo();
  kitchen.undo();
  kitchen.undo();
  // A shelf raised by hand keeps its height when it moves, even over the table.
  edit((floor, find) => em.moveResting(floor, 'furniture', find('shelf'), [2, 2]));
  assert.equal(get('shelf').elevation, 1.5);
  kitchen.undo();
  // The box moves off the table and the radio stays on it.
  edit((floor, find) => em.moveResting(floor, 'furniture', find('box'), [4, 3]));
  assert.ok(!('elevation' in get('box')));
  assert.deepEqual([radio().position, radio().elevation], [[4, 3], 0.2]);
  kitchen.undo();

  // Moving the room moves the table and the lamp once each.
  edit((floor) => em.moveRoom(floor, floor.rooms[0], [1, 0]));
  assert.deepEqual(get('table').position, [3, 2]);
  assert.deepEqual(lamp().position, [3.5, 2.1]);
  assert.deepEqual(radio().position, [2.6, 1.9]);
  assert.equal(lamp().elevation, 0.765);
  kitchen.undo();
  // Even an object linked to another room goes along with the furniture it rests on.
  edit((floor) => {
    const office = em.addRoom(floor, [10, 0], [14, 4]);
    floor.markers[1].room = office.id;
  });
  edit((floor) => em.moveRoom(floor, floor.rooms[0], [1, 0]));
  assert.deepEqual(radio().position, [2.6, 1.9], 'the radio rides on the box');
  assert.deepEqual(get('box').position, [2.6, 1.9]);
  kitchen.undo();
  kitchen.undo();

  // Deleting the box puts the radio on the table; deleting the table puts
  // everything on the floor.
  edit((floor, find) => em.removeFurniture(floor, find('box')));
  assert.equal(radio().elevation, 0.765);
  kitchen.undo();
  edit((floor, find) => em.removeFurniture(floor, find('table')));
  assert.ok(!get('table'));
  assert.ok(!('elevation' in lamp()));
  assert.ok(!('elevation' in get('box')));
  assert.equal(radio().elevation, 0.2);
  kitchen.undo();
  assert.equal(get('box').elevation, 0.765);
}
console.log('PASS: objects resting on furniture move, turn, rise and drop with it');

// When a hill under an outdoor table changes, the lamp on the table stays on
// its top, even though the ground under each moves by a different amount.
{
  const em = await import('../custom_components/dimensional_home/frontend/editor-model.js');
  const garden = em.blankModel().floors[0];
  garden.areas = [
    {
      id: 'area-lawn',
      name: 'Lawn',
      outdoor: true,
      material: 'grass',
      polygon: [[0, 0], [10, 0], [10, 10], [0, 10]],
      hills: [{ position: [5, 5], height: 1, size: 6 }],
    },
  ];
  const table = { id: 'furniture-table', kind: 'table', position: [4.6, 5], size: [1.6, 0.9], rotation: 0 };
  const lamp = { id: 'marker-lamp', kind: 'light', entity: 'light.garden', position: [5.1, 5], height: 0 };
  garden.furniture.push(table);
  garden.markers.push(lamp);
  em.setSurface(garden, table);
  em.setSurface(garden, lamp);
  em.setElevation(lamp, em.stackElevation(garden, lamp));
  assert.ok(em.restsOn(lamp, table), 'the lamp starts on the table');
  garden.areas[0].hills[0].height = 2;
  const follow = garden.furniture.map((piece) => em.keepResting(garden, piece));
  for (const object of [...garden.furniture, ...garden.markers]) em.setSurface(garden, object);
  for (const done of follow) done();
  assert.ok(em.restsOn(lamp, table), 'the lamp is still on the table: ' + JSON.stringify({ lamp, table }));
}
console.log('PASS: objects on outdoor furniture follow the ground');

// Raised and sunken room floors: everything in the room stands on its floor,
// heights above the floor stay relative to it, and moving the room carries it.
{
  const em = await import('../custom_components/dimensional_home/frontend/editor-model.js');
  const { floorHeightAt, groundHeight } = await import('../custom_components/dimensional_home/frontend/area-data.js');
  const house = new em.EditorSession(em.blankModel());
  house.change(({ floors: [level] }) => {
    em.addRoom(level, [0, 0], [4, 4]); // Office
    em.addRoom(level, [4, 0], [8, 4]); // Kitchen
    em.addPolygonRoom(level, [[0, 4], [8, 4], [8, 8], [0, 8]]); // Garage
    level.furniture.push(
      { id: 'desk', kind: 'desk', position: [2, 2], size: [1.2, 0.6], rotation: 0 },
      // The bench stands in the kitchen and reaches over the office side.
      { id: 'bench', kind: 'table', position: [4.3, 2], size: [1.4, 0.6], rotation: 0 },
    );
    const [, lamp] = em.placeItem(level, [2.2, 2], 'device', 'light.office_lamp');
    em.setElevation(lamp, em.stackElevation(level, lamp));
    const [, radio] = em.placeItem(level, [3.8, 2], 'device', 'switch.bench_radio');
    em.setElevation(radio, em.stackElevation(level, radio));
  });
  const level = () => house.model.floors[0],
    [office, kitchen, garage] = level().rooms.map(({ id }) => id),
    room = (id) => level().rooms.find((r) => r.id === id),
    get = (id) => [...level().furniture, ...level().markers].find((item) => item.id === id || item.entity === id);
  assert.equal(floorHeightAt(level(), [2, 2]), 0, 'no room is raised yet');
  house.change(({ floors: [floor] }) =>
    em.setRoomElevation(floor, floor.rooms.find((r) => r.id === office), 0.45));
  assert.equal(room(office).elevation, 0.45);
  assert.equal(floorHeightAt(level(), [2, 2]), 0.45, 'inside the raised office');
  assert.equal(floorHeightAt(level(), [6, 2]), 0, 'inside the plain kitchen');
  assert.equal(floorHeightAt(level(), [20, 20]), 0, 'outside every room');
  assert.equal(floorHeightAt(level(), [4, 2]), 0.45, 'on the step edge the higher floor wins');
  assert.equal(groundHeight(level(), { position: [2, 2], base_height: 0.2 }), 0.2, 'an outdoor surface wins');
  // The lamp stays on the desk, both raised with the office floor.
  assert.equal(get('light.office_lamp').elevation, 0.765);
  assert.ok(em.restsOn(get('light.office_lamp'), get('desk'), level()));
  // The radio stands in the raised office but rests on the kitchen bench, so
  // its height above its own floor drops by the step.
  assert.equal(get('switch.bench_radio').elevation, 0.315);
  assert.ok(em.restsOn(get('switch.bench_radio'), get('bench'), level()));
  // "Put on the furniture below" agrees with the raised floor.
  assert.equal(em.stackElevation(level(), get('light.office_lamp')), 0.765);

  // A sunken garage.
  house.change(({ floors: [floor] }) =>
    em.setRoomElevation(floor, floor.rooms.find((r) => r.id === garage), -0.3));
  assert.equal(floorHeightAt(level(), [6, 6]), -0.3, 'inside the sunken garage');
  assert.equal(floorHeightAt(level(), [2, 4]), 0.45, 'office and garage share a side');
  assert.throws(() => em.setRoomElevation(level(), room(kitchen), 3.5), /from -1.5 to 3 m/);
  assert.throws(() => house.change(({ floors: [floor] }) => { floor.rooms[1].elevation = -2; }),
    /Invalid room floor height/);
  // Floor height 0 leaves no field behind.
  house.change(({ floors: [floor] }) =>
    em.setRoomElevation(floor, floor.rooms.find((r) => r.id === garage), 0));
  assert.ok(!('elevation' in room(garage)));

  // Moving the raised office carries the desk and the lamp; they stay on its floor.
  house.change(({ floors: [floor] }) => em.moveRoom(floor, floor.rooms.find((r) => r.id === office), [0, 10]));
  assert.deepEqual(get('desk').position, [2, 12]);
  assert.deepEqual(get('light.office_lamp').position, [2.2, 12]);
  assert.equal(get('light.office_lamp').elevation, 0.765);
  assert.equal(floorHeightAt(level(), get('desk').position), 0.45);
  assert.equal(room(office).elevation, 0.45);
  for (let i = 0; i < 4; i++) house.undo();
  assert.ok(!('elevation' in room(office)), 'undo lowers the office again');
  assert.equal(get('switch.bench_radio').elevation, 0.765);
}
console.log('PASS: raised and sunken room floors carry what stands in them');

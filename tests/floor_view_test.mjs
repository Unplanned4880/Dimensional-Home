import assert from 'node:assert/strict';
import {
  cleanOverrides,
  containment,
  floorRoomsList,
  floorViewItems,
  floorViewState,
  isFloorViewRegion,
  setOverride,
  wallSides,
} from '../custom_components/dimensional_home/frontend/floor-view.js';
import { validateModel } from '../custom_components/dimensional_home/frontend/state-model.js';
import { HomeScene } from '../custom_components/dimensional_home/frontend/home-scene.js';
import { Box3, Group, MeshBasicMaterial } from '../custom_components/dimensional_home/frontend/vendor/three.module.js';
import { readFileSync } from 'node:fs';

// A made-up floor: Kitchen and Office side by side, a Garage behind the
// Office, a reading corner inside the Office and a terrace in front.
const floor = {
  id: 'ground',
  rooms: [
    { id: 'kitchen', name: 'Kitchen', rect: [0, 0, 4, 4] },
    { id: 'office', name: 'Office', rect: [4, 0, 4, 4] },
    {
      id: 'garage',
      name: 'Garage',
      rect: [4, 4, 4, 3],
      polygon: [
        [4, 4],
        [8, 4],
        [8, 7],
        [4, 7],
      ],
    },
    { id: 'steps', name: 'Stairs', rect: [0, 4, 1, 1], material: 'stairs' },
  ],
  areas: [
    {
      id: 'corner',
      name: 'Reading corner',
      polygon: [
        [6, 0],
        [8, 0],
        [8, 2],
        [6, 2],
      ],
    },
    {
      id: 'terrace',
      name: 'Terrace',
      outdoor: true,
      polygon: [
        [0, -3],
        [8, -3],
        [8, 0],
        [0, 0],
      ],
    },
  ],
  site: {
    surfaces: [
      {
        id: 'lawn',
        polygon: [
          [-5, -8],
          [12, -8],
          [12, -3],
          [-5, -3],
        ],
      },
    ],
  },
  walls: [
    { id: 'kitchen-front', from: [0, 0], to: [4, 0] },
    { id: 'kitchen-left', from: [0, 0], to: [0, 4], thickness: 0.2 },
    { id: 'kitchen-office', from: [4, 0], to: [4, 4] },
    { id: 'office-garage', from: [4, 4], to: [8, 4] },
    { id: 'garage-back', from: [4, 7], to: [8, 7] },
    { id: 'free-standing', from: [20, 20], to: [22, 20] },
    { from_: [0, 4], to: [4, 4], id: 'kitchen-back' },
  ],
};

// The list: rooms without stair rooms, then indoor areas, outdoor areas and surfaces.
const items = floorViewItems(floor);
assert.deepEqual(
  items.filter((item) => item.polygon).map((item) => item.key),
  ['room:kitchen', 'room:office', 'room:garage', 'area:corner', 'area:terrace', 'area:lawn'],
);
assert.deepEqual(
  items.filter((item) => item.kind === 'area').map((item) => [item.id, item.outdoor]),
  [
    ['corner', false],
    ['terrace', true],
    ['lawn', true],
  ],
);
assert.equal(items.find((item) => item.id === 'lawn').name, 'Outdoor area');
assert.ok(items.every((item) => item.saved));

assert.deepEqual(items.filter((item) => item.kind === 'wall').map((item) => item.id),
  floor.walls.map((wall) => wall.id));
const singleWall = floorViewState(floor, { 'wall:free-standing': false });
assert.deepEqual([...singleWall.walls], ['free-standing']);
assert.equal(singleWall.hiddenAt([20, 20]), false);

// Point in polygon: inside, on the outline, outside.
const square = [
  [0, 0],
  [4, 0],
  [4, 4],
  [0, 4],
];
assert.equal(containment(square, [2, 2]), 2);
assert.equal(containment(square, [4, 2]), 1);
assert.equal(containment(square, [4.01, 2]), 1);
assert.equal(containment(square, [4.1, 2]), 0);

// Wall sides: ten points, both sides, just beyond half the thickness.
const sides = wallSides(floor.walls[1]);
assert.equal(sides.length, 10);
assert.deepEqual(
  sides.slice(0, 2).map((p) => p.map((n) => Math.round(n * 1000) / 1000)),
  [
    [-0.18, 0.4],
    [0.18, 0.4],
  ],
);
assert.deepEqual(wallSides({ from: [1, 1], to: [1, 1] }), []);

// Nothing hidden: an old project hides nothing and costs nothing.
const plain = floorViewState(floor);
assert.equal(plain.hidden.size, 0);
assert.equal(plain.walls.size, 0);
assert.equal(plain.hiddenAt([2, 2]), false);

// Hidden Kitchen: what stands in it, and its walls to the outside, go.
floor.rooms[0].hide_in_floor_view = true;
const kitchen = floorViewState(floor);
assert.deepEqual([...kitchen.hidden], ['room:kitchen']);
assert.equal(kitchen.isHidden('room:kitchen'), true);
assert.equal(kitchen.hiddenAt([2, 2]), true);
assert.equal(kitchen.hiddenAt([6, 2]), false, 'Office');
assert.equal(kitchen.hiddenAt([2, -1]), false, 'Terrace stays');
assert.equal(kitchen.hiddenAt([4, 2]), false, 'On the shared wall the shown Office wins');
assert.equal(kitchen.hiddenAt([30, 30]), false, 'Nowhere');
assert.equal(kitchen.hiddenAt(['2', 2]), false);
assert.deepEqual(
  [...kitchen.walls].sort(),
  ['kitchen-back', 'kitchen-front', 'kitchen-left'],
  'Walls between the Kitchen and the outside go; the wall to the Office and a free-standing wall stay.',
);

// The smallest area wins: a hidden corner inside a shown Office.
floor.rooms[0].hide_in_floor_view = false;
floor.areas[0].hide_in_floor_view = true;
const corner = floorViewState(floor);
assert.equal(corner.hiddenAt([7, 1]), true);
assert.equal(corner.hiddenAt([5, 1]), false);
assert.equal(corner.walls.size, 0, 'Areas never hide walls');
delete floor.areas[0].hide_in_floor_view;

// Hidden Office and Garage: the wall between them goes, the one to the Kitchen stays.
const both = floorViewState(floor, { 'room:office': false, 'room:garage': false });
assert.deepEqual([...both.walls].sort(), ['garage-back', 'office-garage']);
assert.equal(both.hiddenAt([6, 5]), true);

// A hidden outdoor area hides what stands on it.
const terrace = floorViewState(floor, { 'area:terrace': false });
assert.equal(terrace.hiddenAt([2, -1]), true);
assert.equal(terrace.hiddenAt([2, -5]), false, 'Lawn');
assert.equal(terrace.walls.size, 0);

// Overrides: a viewer's choice wins over the saved setting.
floor.rooms[1].hide_in_floor_view = true;
assert.equal(floorViewState(floor).hiddenAt([6, 1]), true);
assert.equal(floorViewState(floor, { 'room:office': true }).hiddenAt([6, 1]), false);
assert.equal(floorViewState(floor, { 'room:office': 'yes' }).hiddenAt([6, 1]), true);
// Only differences from the saved setting are kept.
let overrides = setOverride(floor, {}, 'room:office', true);
assert.deepEqual(overrides, { 'room:office': true });
overrides = setOverride(floor, overrides, 'room:kitchen', false);
assert.deepEqual(overrides, { 'room:office': true, 'room:kitchen': false });
overrides = setOverride(floor, overrides, 'room:office', false);
assert.deepEqual(overrides, { 'room:kitchen': false });
assert.deepEqual(setOverride(floor, {}, 'room:missing', false), {});
assert.deepEqual(
  cleanOverrides(floor, {
    'room:kitchen': false,
    'room:office': false,
    'room:gone': false,
    'area:lawn': 'no',
  }),
  { 'room:kitchen': false },
);
assert.deepEqual(cleanOverrides(floor, null), {});
delete floor.rooms[1].hide_in_floor_view;

// The demo house: hiding its Kitchen hides the fridge but not the dining table.
const demo = validateModel(
  JSON.parse(
    readFileSync(
      new URL('../custom_components/dimensional_home/frontend/demo-model.json', import.meta.url),
      'utf8',
    ),
  ),
);
const ground = demo.floors.find((f) => f.id === 'ground');
const state = floorViewState(ground, { 'room:kitchen': false });
const at = (id) => ground.furniture.find((item) => item.id === id).position;
assert.equal(state.hiddenAt(at('kitchen-fridge')), true);
assert.equal(state.hiddenAt(at('kitchen-island-a')), true);
assert.equal(state.hiddenAt(at('dining-table')), false);
assert.equal(state.hiddenAt(at('hall-coat-rack')), false);
assert.equal(state.walls.size, 0, 'Every Kitchen wall also borders a shown room.');
// Upstairs without the front rooms: their walls and the landing rails go.
const upper = demo.floors.find((f) => f.id === 'upper');
assert.deepEqual(
  [
    ...floorViewState(upper, {
      'room:bathroom': false,
      'room:landing': false,
      'room:office': false,
    }).walls,
  ].sort(),
  ['u-bath-east', 'u-north', 'u-office-west', 'u-rail-north', 'u-rail-south', 'u-rail-west'],
);
// Individual choices neither hide neighbouring objects nor change room ownership.
for (const [collection, kind] of [['stairs', 'stair'], ['furniture', 'furniture'], ['walls', 'wall']]) {
  const item = ground[collection][0], key = kind + ':' + item.id;
  item.hide_in_floor_view = true;
  validateModel(structuredClone(demo));
  const choice = floorViewState(ground);
  assert.deepEqual([...choice.hidden], [key]);
  assert.equal(choice.hiddenAt(at('kitchen-fridge')), false);
  const local = setOverride(ground, {}, key, true);
  assert.deepEqual(cleanOverrides(ground, local), { [key]: true });
  assert.equal(floorViewState(ground, local).hidden.size, 0);
  item.hide_in_floor_view = 1;
  assert.throws(() => validateModel(structuredClone(demo)), /Invalid floor view setting/);
  delete item.hide_in_floor_view;
}
// Exercise the scene without a renderer. The cutaway and the full wall share a base.
{
  const storey = structuredClone(ground);
  const wall = storey.walls[0], stair = storey.stairs[0], chair = storey.furniture[0];
  storey.openings = [];
  wall.elevation = -1;
  wall.full_height = 1.5;
  wall.height = 1;
  const group = new Group(), interior = new Group(), steps = new Group(), piece = new Group();
  interior.name = 'interior_' + storey.id;
  steps.name = 'stair_' + storey.id + '_' + stair.id;
  group.add(interior, steps, piece);
  const scene = Object.assign(Object.create(HomeScene.prototype), {
    model: { floors: [storey] },
    floorId: storey.id,
    materials: { wall: new MeshBasicMaterial() },
    floorGroups: new Map([[storey.id, group]]),
    furnitureGroups: new Map([[storey.id + ':' + chair.id, piece]]),
  });
  scene.buildWall(storey, wall, interior);
  scene.buildWall(storey, wall, group, false, true);
  const cut = interior.children[0], full = group.children.at(-1);
  assert.equal(new Box3().setFromObject(cut).min.y, -1);
  assert.equal(new Box3().setFromObject(cut).max.y, 0);
  assert.equal(new Box3().setFromObject(full).max.y, 0.5);
  for (const item of [wall, stair, chair]) item.hide_in_floor_view = true;
  scene.applyFloorView();
  assert.deepEqual([cut.visible, steps.visible, piece.visible, full.visible], [false, false, false, true]);
  scene.floorView = 'outside';
  scene.applyFloorView();
  assert.ok(cut.visible && steps.visible && piece.visible);
}

// The dashboard's Rooms list keeps every room and area, but lists furniture,
// stairs and walls only when the editor leaves them out or this device changed them.
{
  const storey = {
    id: 'upper',
    rooms: [{ id: 'office', name: 'Office', rect: [0, 0, 4, 4] }],
    areas: [{ id: 'nook', name: 'Reading corner', polygon: [[0, 0], [1, 0], [1, 1], [0, 1]] }],
    walls: [
      { id: 'w1', from: [0, 0], to: [4, 0] },
      { id: 'w2', from: [4, 0], to: [4, 4], hide_in_floor_view: true },
    ],
    stairs: [{ id: 's1', rect: [3, 3, 1, 1] }],
    furniture: [
      { id: 'desk', kind: 'desk', position: [1, 1], rotation: 0 },
      { id: 'chair', kind: 'chair', position: [2, 1], rotation: 0 },
    ],
  };
  const items = floorViewItems(storey);
  assert.deepEqual(items.filter(isFloorViewRegion).map((item) => item.key), ['room:office', 'area:nook']);
  const listed = (overrides) => {
    const list = floorRoomsList(floorViewState(storey, overrides), overrides);
    return [list.regions.map((item) => item.key), list.objects.map((item) => item.key)];
  };
  assert.deepEqual(listed({}), [['room:office', 'area:nook'], ['wall:w2']]);
  // Shown again on this device: still listed, so it can be hidden again.
  assert.deepEqual(listed({ 'wall:w2': true }), [['room:office', 'area:nook'], ['wall:w2']]);
  // Hidden on this device by an earlier version of the list: listed too.
  assert.deepEqual(listed({ 'furniture:chair': false }), [
    ['room:office', 'area:nook'],
    ['furniture:chair', 'wall:w2'],
  ]);
  assert.deepEqual(floorRoomsList(null), { regions: [], objects: [] });
}

// Old projects stay valid, and the key must be a boolean.
ground.rooms[0].hide_in_floor_view = true;
validateModel(structuredClone(demo));
ground.rooms[0].hide_in_floor_view = 'yes';
assert.throws(() => validateModel(structuredClone(demo)), /Invalid floor view setting/);

console.log('PASS: floor view lists, the short Rooms list, containment, wall sides, hidden points and walls, overrides.');

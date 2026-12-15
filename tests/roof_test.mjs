import assert from 'node:assert/strict';
import {
  addExtraRoof,
  addRoom,
  blankModel,
  readModel,
  removeRoof,
  roofById,
} from '../custom_components/dimensional_home/frontend/editor-model.js';
import {
  anchorRoofEdge,
  floorRoofs,
  mountRoof,
  profileMin,
  profileSlice,
  reshapeRoof,
  roofAt,
  roofHeight,
  wallTopProfile,
} from '../custom_components/dimensional_home/frontend/roof-data.js';
import { floorCeiling, modelBounds } from '../custom_components/dimensional_home/frontend/geometry-data.js';
import { validateModel } from '../custom_components/dimensional_home/frontend/state-model.js';
import {
  downpipeSpots,
  plinthSpans,
  roofEdges,
} from '../custom_components/dimensional_home/frontend/scene-details.js';

const near = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message}: ${a} != ${b}`);
const wall = (id, from, to, extra = {}) => ({ id, from, to, thickness: 0.14, height: 1.2, ...extra });

// A fictional one-storey house (Kitchen, Office) at 0..10 x 0..8, with a Shed beside it.
function house() {
  const model = blankModel(),
    floor = model.floors[0];
  floor.walls = [];
  addRoom(floor, [0, 0], [10, 8]);
  floor.roof = {
    type: 'gable',
    center: [5, 4],
    width: 11,
    depth: 9,
    north_height: 2.6,
    slope: 0.5,
    edge_height: true,
  };
  return { model, floor };
}

// roofAt: the rectangle includes its overhang and extensions, and the highest roof wins.
{
  const { floor } = house();
  assert.equal(roofAt(floor, [5, 4]), floor.roof);
  assert.equal(roofAt(floor, [-0.5, -0.5]), floor.roof, 'the edge of the overhang is covered');
  assert.equal(roofAt(floor, [12, 4]), null);
  const shed = addExtraRoof(floor, [13, 4], 4, 3);
  assert.match(shed.id, /^roof-/);
  assert.equal(shed.edge_height, true);
  assert.equal(roofAt(floor, [13, 4]), shed);
  assert.equal(roofById(floor, shed.id), shed);
  assert.equal(roofById(floor, 'roof'), floor.roof);
  assert.deepEqual(floorRoofs(floor), [floor.roof, shed]);
  // A low shed roof reaching under the main roof's overhang does not win there.
  shed.center = [10.5, 4];
  assert.equal(roofAt(floor, [10.2, 4]), floor.roof);
  floor.roof.extensions = [{ rect: [20, 0, 2, 2] }];
  assert.equal(roofAt(floor, [21, 1]), floor.roof, 'extensions belong to the main roof');
  assert.equal(mountRoof(floor, [30, 30]), floor.roof, 'without a roof there, the main roof carries');
  removeRoof(floor, shed.id);
  assert.equal(floor.roofs, undefined);
  removeRoof(floor, 'roof');
  assert.equal(floor.roof, undefined);
  assert.equal(mountRoof(floor, [5, 4]), null);
}

// edge_height: old shed roofs keep their z = 0 anchor; converting keeps the shape.
{
  const old = { type: 'slope', center: [3, 20], width: 4, depth: 4, north_height: 1, slope: 0.1 };
  near(roofHeight(old, 18), 1 + 18 * 0.1, 'an old shed roof is measured from z = 0');
  const before = [18, 20, 22].map((z) => roofHeight(old, z));
  anchorRoofEdge(old);
  assert.equal(old.edge_height, true);
  near(old.north_height, 2.8, 'the height moves to the north edge');
  [18, 20, 22].forEach((z, i) => near(roofHeight(old, z), before[i], 'the converted roof keeps its shape'));
  // Moving it now keeps its height at the north edge.
  old.center = [3, 40];
  near(roofHeight(old, 38), 2.8, 'a moved roof keeps its north edge height');
  const gable = { type: 'gable', center: [0, 30], width: 4, depth: 4, north_height: 2, slope: 0.5 };
  anchorRoofEdge(gable);
  assert.equal(gable.north_height, 2, 'gable roofs are already centred');
  // An absurd old height is brought into range instead of failing.
  const far = { type: 'slope', center: [0, 100], width: 4, depth: 4, north_height: 3, slope: 0.5 };
  anchorRoofEdge(far);
  assert.equal(far.north_height, 12);
}

// The wall top rule.
{
  const { model, floor } = house();
  const north = floor.walls.find((w) => (w.from_ || w.from)[1] === 0 && w.to[1] === 0);
  // Under the main roof the top follows it, as before.
  assert.deepEqual(wallTopProfile(model, floor, north).map((p) => p[1]), [2.71, 2.71]);
  // A shed roof drawn beside the house leaves the house walls alone.
  const shed = addExtraRoof(floor, [13, 4], 4, 4);
  shed.north_height = 2.2;
  floor.walls.push(wall('shed-north', [11.5, 2], [14.5, 2]), wall('shed-east', [14.5, 2], [14.5, 6]));
  assert.deepEqual(wallTopProfile(model, floor, north).map((p) => p[1]), [2.71, 2.71]);
  near(wallTopProfile(model, floor, floor.walls.at(-2))[0][1], 2.06, 'the shed wall follows the shed roof');
  // A shed roof that slopes down to the south.
  shed.type = 'slope';
  shed.slope = -0.1;
  const east = wallTopProfile(model, floor, floor.walls.at(-1));
  near(east[0][1], 2.2 - 0.1 * 0 - 0.14, 'north end of the east shed wall');
  near(east.at(-1)[1], 2.2 - 0.1 * 4 - 0.14, 'south end of the east shed wall');
  // Outside every roof the wall is a storey high.
  const garden = wall('garden', [20, 0], [24, 0]);
  floor.walls.push(garden);
  assert.deepEqual(wallTopProfile(model, floor, garden), [
    [0, 3.1],
    [4, 3.1],
  ]);
  // A wall that leaves the shed roof steps at the roof edge.
  const long = wall('long', [13, 3], [18, 3]);
  const steps = wallTopProfile(model, floor, long);
  assert.deepEqual(
    steps.map(([s, y]) => [Math.round(s * 1000) / 1000, Math.round(y * 1000) / 1000]),
    [
      [0, 1.96],
      [2, 1.96],
      [2, 3.1],
      [5, 3.1],
    ],
  );
  assert.deepEqual(profileSlice(steps, 0, 2).map((p) => p[1]), [1.96, 1.96]);
  assert.deepEqual(profileSlice(steps, 2, 5).map((p) => p[1]), [3.1, 3.1]);
  near(profileMin(steps, 1, 3), 1.96, 'an opening across the step stays under the lower part');
  // Wall height: used as it is in the open, never above the roof over it.
  garden.full_height = 1.2;
  assert.deepEqual(wallTopProfile(model, floor, garden).map((p) => p[1]), [1.2, 1.2]);
  long.full_height = 2.5;
  assert.deepEqual(
    wallTopProfile(model, floor, long).map((p) => Math.round(p[1] * 1000) / 1000),
    [1.96, 1.96, 2.5, 2.5],
  );
}

// A gable keeps its ridge point; a lean-to under the floor above keeps the house wall full.
{
  const { model, floor } = house();
  const west = floor.walls.find((w) => (w.from_ || w.from)[0] === 0 && w.to[0] === 0);
  const ridge = wallTopProfile(model, floor, west);
  assert.equal(ridge.length, 3);
  near(ridge[1][0], 4, 'ridge offset');
  near(ridge[1][1], 2.6 + 4.5 * 0.5 - 0.14, 'ridge height');
  // Make it two storeys: the ground floor gets a low lean-to roof against the east side.
  const upper = structuredClone(floor);
  upper.id = 'upper';
  upper.elevation = 3;
  model.floors.push(upper);
  delete floor.roof;
  const lean = addExtraRoof(floor, [11.5, 4], 3.2, 5);
  lean.north_height = 2.4;
  const houseEast = floor.walls.find((w) => (w.from_ || w.from)[0] === 10 && w.to[0] === 10);
  const top = wallTopProfile(model, floor, houseEast);
  assert.ok(top.every(([, y]) => Math.abs(y - 2.82) < 1e-6), 'the house wall still meets the slab: ' + JSON.stringify(top));
  floor.walls.push(wall('lean-east', [13, 1.5], [13, 6.5]));
  assert.ok(wallTopProfile(model, floor, floor.walls.at(-1)).every(([, y]) => Math.abs(y - 2.26) < 1e-6));
  // A lean-to roof higher than the slab lifts the house wall to it.
  lean.north_height = 3.2;
  assert.ok(wallTopProfile(model, floor, houseEast).some(([, y]) => Math.abs(y - 3.06) < 1e-6));
  // Bounds and ceiling include the additional roofs.
  assert.ok(modelBounds(model).maxX >= 13.1);
  near(floorCeiling(floor), 3.2, 'ceiling of a floor with only an additional roof');
}

// Profiles are measured from the wall base, while the roof stays in place.
{
  const { model, floor } = house();
  const edge = floor.walls[0];
  const initial = wallTopProfile(model, floor, edge);
  edge.elevation = -1;
  const lowered = wallTopProfile(model, floor, edge);
  lowered.forEach(([, y], i) => near(y - 1, initial[i][1], 'unchanged roof'));
  edge.full_height = 1.5;
  for (const [, y] of wallTopProfile(model, floor, edge)) near(y, 1.5, 'fixed height');
  assert.equal(readModel(model).floors[0].walls[0].elevation, -1);
  for (const value of [-1.51, 3.01, '0', null, true]) {
    edge.elevation = value;
    assert.throws(() => validateModel(structuredClone(model)), /Invalid wall elevation/);
  }
}

// Validation of roofs, edge_height and full_height.
{
  const { model, floor } = house();
  addExtraRoof(floor, [13, 4], 4, 4);
  floor.walls[0].full_height = 1.5;
  validateModel(structuredClone(model));
  readModel(structuredClone(model));
  const broken = (change, message) => {
    const copy = structuredClone(model);
    change(copy.floors[0]);
    assert.throws(() => validateModel(copy), message);
  };
  broken((f) => (f.roofs[0].id = 'roof'), /roof ID/);
  broken((f) => f.roofs.push(structuredClone(f.roofs[0])), /roof ID/);
  broken((f) => (f.roofs = Array.from({ length: 13 }, (_, i) => ({ ...f.roofs[0], id: 'r' + i }))), /roof list/);
  broken((f) => (f.roofs[0].width = 0.1), /roof geometry/);
  broken((f) => (f.roofs[0].edge_height = 'yes'), /roof geometry/);
  broken((f) => (f.roof.type = 'dome'), /roof geometry/);
  broken((f) => (f.walls[0].full_height = 0.1), /wall height/);
  broken((f) => (f.walls[0].full_height = 13), /wall height/);
  assert.throws(() => addExtraRoof({ roofs: Array.from({ length: 12 }, () => ({})) }, [0, 0], 2, 2), /12 more roofs/);
}

// Review fixes: a roof drawn a little short of a wall line still covers it, a roof
// drawn to the face of a neighbouring wall does not, and resizing keeps a shed plane.
{
  const model = blankModel(),
    floor = model.floors[0];
  floor.walls = [];
  addRoom(floor, [0, 0], [8, 6]);
  // An older shed roof whose footprint ends 1 cm inside the south wall line.
  floor.roof = { type: 'slope', center: [4, 2.99], width: 8, depth: 5.98, north_height: 2.6, slope: -0.1 };
  const south = floor.walls.find((w) => Math.abs((w.from_ || w.from)[1] - 6) < 1e-9 && Math.abs(w.to[1] - 6) < 1e-9);
  assert.ok(south, 'south wall');
  const tops = wallTopProfile(model, floor, south).map(([, y]) => y);
  near(Math.max(...tops), roofHeight(floor.roof, 6) - 0.14, 'a roof 1 cm short still covers the wall');
  // A shed roof drawn to the outer face of the house wall (half a 0.14 m wall away).
  floor.roof = null;
  floor.roofs = [{ id: 'shed', type: 'flat', center: [4, 7.57], width: 8, depth: 3, north_height: 2, slope: 0, edge_height: true }];
  for (const [, y] of wallTopProfile(model, floor, south)) near(y, 3.1, 'the house wall beside a shed keeps the storey height');

  const shed = { type: 'slope', center: [4, 3], width: 8, depth: 6, north_height: 3, slope: -0.2, edge_height: true };
  const plane = (z) => roofHeight({ ...shed, center: [...shed.center] }, z);
  for (const change of [
    (roof) => (roof.depth = 7),
    (roof) => Object.assign(roof, { width: 9, depth: 7, overhang: 0.5 }),
    (roof) => Object.assign(roof, { center: [4.5, 3.5], depth: 5 }),
  ]) {
    const roof = reshapeRoof({ ...shed, center: [...shed.center] }, change);
    for (const z of [1, 3, 5]) near(roofHeight(roof, z), plane(z), 'resizing keeps the shed plane');
  }
  // An older roof (no edge anchor) keeps its plane through a resize as well.
  const old = reshapeRoof({ type: 'slope', center: [4, 3], width: 8, depth: 6, north_height: 3, slope: -0.2 }, (roof) => (roof.depth = 8));
  assert.equal(old.edge_height, true);
  for (const z of [1, 3, 5]) near(roofHeight(old, z), 3 - 0.2 * z, 'an older roof keeps its plane');
}

// Gutters, downpipes and the plinth band of the 3D house.
{
  const gable = { type: 'gable', center: [5, 4], width: 11, depth: 9, north_height: 2.4, slope: 0.6, overhang: 0.5 };
  const edges = roofEdges(gable);
  assert.equal(edges.flat, false);
  assert.equal(edges.ridge, 4);
  assert.deepEqual(edges.eaves, [
    { z: -0.5, out: -1 },
    { z: 8.5, out: 1 },
  ]);
  // A shed roof drains at its low edge, whichever way it falls.
  const shed = { type: 'slope', edge_height: true, center: [2, 3], width: 4, depth: 2, north_height: 2.6, slope: -0.2 };
  assert.deepEqual(roofEdges(shed).eaves, [{ z: 4, out: 1 }]);
  assert.deepEqual(roofEdges(shed).tops, [{ z: 2, out: -1 }]);
  assert.deepEqual(roofEdges({ ...shed, slope: 0.2 }).eaves, [{ z: 2, out: -1 }]);
  const flat = roofEdges({ ...shed, type: 'flat', slope: 0 });
  assert.equal(flat.flat, true);
  assert.deepEqual(flat.eaves, []);
  // Pipes sit near both ends and bend back under the overhang to the wall.
  const spots = downpipeSpots(gable, edges.eaves[0]);
  near(spots.x[0], -0.5 + 0.8, 'left pipe');
  near(spots.x[1], 10.5 - 0.8, 'right pipe');
  near(spots.gutterZ, -0.575, 'gutter in front of the eave');
  near(spots.wallZ, -0.16, 'pipe beside the north wall');
  // Without an overhang the pipe drops straight; a narrow roof has one pipe.
  const narrow = downpipeSpots({ ...shed, width: 1.2 }, { z: 4, out: 1 });
  assert.equal(narrow.x.length, 1);
  near(narrow.wallZ, narrow.gutterZ, 'straight drop');
  // The plinth leaves doors and low windows open, never high windows.
  assert.deepEqual(
    plinthSpans(
      10,
      [
        { a: 1, b: 2, sill: 0.85 },
        { a: 3, b: 4, sill: 0 },
        { a: 3.5, b: 5, sill: 0.1 },
        { a: 9.5, b: 11, sill: 0 },
      ],
      0.3,
    ),
    [
      [0, 3],
      [5, 9.5],
    ],
  );
  assert.deepEqual(plinthSpans(4, [], 0.3), [[0, 4]]);
  assert.deepEqual(plinthSpans(2, [{ a: -1, b: 3, sill: 0 }], 0.3), []);
}

console.log('PASS: roofs shape only the walls under them, north edge anchors, several roofs and wall heights.');

import assert from 'node:assert/strict';
import { blankModel, addRoom, splitWall } from '../custom_components/dimensional_home/frontend/editor-model.js';
import { exteriorWallIds, floorBounds, floorCeiling, modelBounds, terrainBottom, wallOutsideSign } from '../custom_components/dimensional_home/frontend/geometry-data.js';
import { roofExtensions } from '../custom_components/dimensional_home/frontend/roof-data.js';
import {
  daylightState,
  planSunBearing,
  validateModel,
} from '../custom_components/dimensional_home/frontend/state-model.js';

// Fictional, offset layouts catch accidental assumptions about IDs or the origin.
const model = blankModel();
const floor = model.floors[0];
addRoom(floor, [-22, 31], [-18, 35]);
assert.deepEqual(floorBounds(floor), [-22, 31, -18, 35]);
assert.equal(exteriorWallIds(floor).size, 4);
const outerWall = floor.walls[0];
const sign = wallOutsideSign(floor, outerWall, 2);
assert.equal(sign, -1);
const reversed = {...outerWall, from_: outerWall.to, to: outerWall.from_};
assert.equal(wallOutsideSign(floor, reversed, 2), 1);
addRoom(floor, [-18, 31], [-14, 35]);
assert.equal(exteriorWallIds(floor).size, 6);
floor.exterior_walls = [outerWall.id];
const second = splitWall(floor, outerWall, 2);
assert.deepEqual([...exteriorWallIds(floor)], [outerWall.id, second.id]);
delete floor.exterior_walls;
delete floor.editor_generated;
assert.equal(exteriorWallIds(floor).size, 7, 'Imported walls need no special names');

floor.elevation = 9;
floor.site = {surfaces: [{id: 'fictional-courtyard', material: 'grass', level: -1,
  polygon: [[-28, 31], [-22, 31], [-22, 35], [-28, 35]]}]};
model.floors.push({...structuredClone(floor), id: 'fictional-lower-floor', elevation: -2, site: undefined});
assert.equal(terrainBottom(model, floor), -11.2);
floor.site.base_level = -14;
assert.equal(terrainBottom(model, floor), -14);
floor.roof = {center: [-18, 33], width: 10, depth: 6, north_height: 3, slope: 0,
  type: 'flat', extensions: [{rect: [-13, 32, 2, 2]}, {rect: [-21, 28, 2, 2]}]};
assert.equal(floorCeiling(floor), 12);
const bounds = modelBounds(model);
assert.deepEqual(bounds, {minX: -28, maxX: -11, minZ: 28, maxZ: 36, bottom: -2, top: 12});
assert.equal(roofExtensions(floor.roof).length, 2);
const oldRoof = {bathroom_extension: {rect: [1, 2, 3, 4]}};
assert.deepEqual(roofExtensions(oldRoof), [oldRoof.bathroom_extension]);
assert.deepEqual(roofExtensions({...oldRoof, extensions: []}), []);
const segments = [
  [[1, 1], [5, 1]],
  [[5, 1], [5, 4]],
];
assert.deepEqual(geometrySnap([5.08, 1.04], segments, 0.2), [5, 1]);
assert.deepEqual(geometrySnap([3, 1.07], segments, 0.2), [3, 1]);
assert.deepEqual(geometrySnap([5.05, 7], segments, 0.2), [5, 7]);
assert.deepEqual(geometrySnap([7, 3.94], [], 0.2, [2, 4]), [7, 4]);
assert.equal(geometrySnap([2, 3], segments, 0.2), null);

const reference = {
  src: 'data:image/jpeg;base64,/9j/2Q==',
  origin: [1, 3],
  width: 10,
  depth: 6,
  rotation: 90,
  opacity: 0.55,
  locked: false,
};
assert.deepEqual(referenceCorners(reference)[1].map(Math.round), [1, 13]);
const scaled = calibrateReference(reference, [1, 4], [1, 6], 4);
assert.deepEqual(scaled.origin, [1, 2]);
assert.equal(scaled.width, 20);
assert.equal(scaled.depth, 12);
assert.throws(() => calibrateReference({ ...reference, locked: true }, [1, 4], [1, 6], 4));

const morning = new Date(2026, 10, 17, 8);
const sunStates = {
  'sun.sun': { state: 'above_horizon', attributes: { azimuth: '350', elevation: '22' } },
};
const liveSun = daylightState(sunStates, morning, { mode: 'auto', northAngle: 30 });
assert.equal(liveSun.elevation, 22);
assert.equal(planSunBearing(liveSun.azimuth, 30), 20);
assert.equal(daylightState({}, morning).azimuth, 160, 'Fallback sun direction');
assert.equal(daylightState({}, morning, { mode: 'auto', northAngle: 30 }).azimuth, 120);
const morningSun = daylightState(sunStates, morning, { mode: 'time', hour: 8 });
const afternoonSun = daylightState(sunStates, morning, { mode: 'time', hour: 16 });
assert.equal(morningSun.azimuth, 120);
assert.equal(afternoonSun.azimuth, 240);
assert.ok(Math.abs(morningSun.elevation - afternoonSun.elevation) < 0.001);
assert.equal(validateModel({ ...blankModel(), north_angle: 359.5 }).north_angle, 359.5);
for (const north_angle of [-1, 360, '90', null, Infinity])
  assert.throws(() => validateModel({ ...blankModel(), north_angle }), /Invalid north bearing/);

console.log('PASS: generic geometry, offset coordinates, named-wall independence, reference calibration and geometry snapping.');
import {
  calibrateReference,
  geometrySnap,
  referenceCorners,
} from '../custom_components/dimensional_home/frontend/floor-reference.js';
import {
  addPolygonArea,
  insertCorner,
  outdoorSurfaces,
  outlineTarget,
  removeCorner,
  roundOutline,
  surfaceHeight,
  surfaceLevel,
  surfaceMiddle,
} from '../custom_components/dimensional_home/frontend/area-data.js';

// Sloped outdoor surfaces: a flat incline from the low side (level) up by `incline`.
{
  const street = { polygon: [[0, 0], [10, 0], [10, 4], [0, 4]], level: 0.5, incline: 2, outdoor: true };
  assert.equal(surfaceHeight(street, [0, 2]), 0.5);
  assert.equal(surfaceHeight(street, [10, 2]), 2.5);
  assert.equal(surfaceHeight(street, [5, 1]), 1.5);
  assert.equal(surfaceHeight(street, [-3, 1]), 0.5, 'outside the low side it stays low');
  assert.equal(surfaceMiddle(street), 1.5);
  const down = { ...street, incline_toward: 90 };
  assert.equal(surfaceHeight(down, [5, 0]), 0.5);
  assert.equal(surfaceHeight(down, [5, 4]), 2.5);
  assert.equal(surfaceHeight({ ...street, incline: 0 }, [10, 2]), 0.5, 'no rise is flat');
  const slopeModel = blankModel(),
    slopeFloor = slopeModel.floors[0];
  slopeFloor.areas = [{ ...street, id: 'area-street', name: 'Road', material: 'asphalt' }];
  assert.equal(surfaceLevel(slopeFloor, [7.5, 2]), 2);
  const flatCopy = { ...street, id: 'area-flat', name: 'Road', material: 'asphalt', incline: 0 };
  slopeFloor.areas.push(flatCopy);
  assert.equal(outdoorSurfaces(slopeFloor).length, 2, 'a slope is not merged with a flat copy');
  assert.equal(validateModel(slopeModel).floors[0].areas[0].incline, 2);
  for (const incline of [-1, 31, '2'])
    assert.throws(() => validateModel({ ...slopeModel, floors: [{ ...slopeFloor, areas: [{ ...street, incline }] }] }), /Invalid area geometry/);

  // A new outdoor area takes the chosen surface and name.
  const lawn = addPolygonArea(slopeFloor, [[20, 0], [24, 0], [24, 3]], true, false, { material: 'grass', name: 'Lawn' });
  assert.equal(lawn.material, 'grass');
  assert.equal(lawn.name, 'Lawn');
  assert.equal(lawn.outdoor, true);

  // Corners: round, add on a side, remove.
  const square = [[0, 0], [4, 0], [4, 4], [0, 4]];
  const round = roundOutline(square);
  assert.equal(round.length, 8);
  assert.deepEqual(round.slice(0, 2), [[1, 0], [3, 0]]);
  let outline = square;
  for (let i = 0; i < 4; i++) outline = roundOutline(outline);
  assert.equal(outline.length, 64);
  assert.equal(roundOutline(outline), null, 'more than 100 corners is refused');
  assert.equal(outlineTarget(square, [3.95, 0.04], 0.2).corner, 1);
  const side = outlineTarget(square, [2, 0.1], 0.2);
  assert.equal(side.side, 0);
  assert.deepEqual(side.at, [2, 0]);
  assert.equal(outlineTarget(square, [2, 2], 0.2), null);
  const five = insertCorner(square, side.side, side.at);
  assert.deepEqual(five, [[0, 0], [2, 0], [4, 0], [4, 4], [0, 4]]);
  assert.deepEqual(removeCorner(five, 1), square);
  assert.throws(() => removeCorner([[0, 0], [1, 0], [0, 1]], 0), /at least 3 corners/);
  assert.throws(() => insertCorner(square, 0, [0.01, 0]), /5 cm/);
}
console.log('PASS: sloped outdoor surfaces, surface choice and corner editing.');

// Hills, mesh refinement and bent sides.
{
  const {
    bendSide,
    hillDetail,
    hillLift,
    outdoorSurfaces,
    refineTriangles,
    surfaceHeight,
    surfaceLevel,
    surfaceShaped,
    validHill,
  } = await import('../custom_components/dimensional_home/frontend/area-data.js');
  const { validateModel } = await import('../custom_components/dimensional_home/frontend/state-model.js');
  const lawn = {
    id: 'area-lawn',
    name: 'Lawn',
    outdoor: true,
    material: 'grass',
    level: 0.2,
    polygon: [[0, 0], [10, 0], [10, 8], [0, 8]],
    hills: [{ position: [4, 4], height: 1.5, size: 4 }],
  };
  // Full height in the middle, half way at a quarter of the size, nothing at the edge.
  assert.equal(surfaceHeight(lawn, [4, 4]), 1.7);
  assert.equal(surfaceHeight(lawn, [5, 4]), 0.95);
  assert.equal(surfaceHeight(lawn, [6, 4]), 0.2);
  assert.equal(surfaceHeight(lawn, [9, 7]), 0.2);
  assert.equal(hillLift({ hills: [{ position: [0, 0], height: -0.5, size: 2 }] }, [0, 0]), -0.5);
  assert.equal(surfaceShaped(lawn), true);
  assert.equal(surfaceShaped({ ...lawn, hills: [] }), false);
  // Hills add to a slope.
  assert.equal(surfaceHeight({ ...lawn, incline: 1, incline_toward: 0 }, [4, 4]), 2.1);
  // Furniture on the lawn follows the hill.
  const garden = { areas: [lawn], furniture: [], markers: [] };
  assert.equal(surfaceLevel(garden, [4, 4]), 1.7);
  // Two lawns differing only in their hills both stay.
  assert.equal(outdoorSurfaces({ areas: [lawn, { ...lawn, id: 'b', hills: [] }] }).length, 2);
  assert.equal(validHill({ position: [1, 2], height: 1, size: 3 }), true);
  for (const hill of [
    { position: [1, 2], height: 11, size: 3 },
    { position: [1, 2], height: 1, size: 0.1 },
    { position: [1], height: 1, size: 3 },
    { position: [1, 2], height: 1, size: 3, extra: 1 },
    null,
  ])
    assert.equal(validHill(hill), false, JSON.stringify(hill));
  const house = blankModel();
  house.floors[0].areas = [lawn];
  validateModel(house);
  house.floors[0].areas = [{ ...lawn, hills: [{ position: [4, 4], height: 20, size: 4 }] }];
  assert.throws(() => validateModel(house), /Invalid area geometry/);
  house.floors[0].areas = [{ ...lawn, hills: Array(13).fill(lawn.hills[0]) }];
  assert.throws(() => validateModel(house), /Invalid area geometry/);

  // Refinement: a closed mesh that only gets finer near the hill.
  const square = [[0, 0], [10, 0], [10, 8], [0, 8]];
  const { points, triangles } = refineTriangles(square, [[0, 1, 2], [0, 2, 3]], hillDetail(lawn));
  const turn = ([a, b, c]) =>
    (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) -
    (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]);
  const side = Math.sign(turn(triangles[0]));
  assert.ok(triangles.every((face) => Math.sign(turn(face)) === side), 'all faces turn the same way');
  const area = triangles.reduce((sum, face) => sum + Math.abs(turn(face)) / 2, 0);
  assert.ok(Math.abs(area - 80) < 1e-6, 'the refined mesh covers the square: ' + area);
  const edges = new Map();
  for (const face of triangles)
    for (let k = 0; k < 3; k++) {
      const a = face[k],
        b = face[(k + 1) % 3],
        id = a < b ? a + ',' + b : b + ',' + a;
      edges.set(id, (edges.get(id) || 0) + 1);
    }
  const onBoundary = ([x, z]) => x === 0 || x === 10 || z === 0 || z === 8;
  for (const [id, count] of edges) {
    const [a, b] = id.split(',').map((i) => points[Number(i)]);
    if (onBoundary(a) && onBoundary(b) && (a[0] === b[0] || a[1] === b[1]))
      assert.ok(count <= 2, 'boundary edge ' + id);
    else assert.equal(count, 2, 'inner edge ' + id + ' is shared by two faces');
  }
  assert.ok(triangles.length > 100, 'the hill area is split: ' + triangles.length);
  const near = (p) => Math.hypot(p[0] - 4, p[1] - 4) < 2;
  for (const face of triangles)
    for (let k = 0; k < 3; k++) {
      const a = points[face[k]],
        b = points[face[(k + 1) % 3]];
      if (near(a) && near(b)) assert.ok(Math.hypot(b[0] - a[0], b[1] - a[1]) <= 4 / 12 + 1e-9);
    }
  const capped = refineTriangles(square, [[0, 1, 2], [0, 2, 3]], () => 0.01, 500);
  assert.ok(capped.triangles.length <= 500, 'the triangle limit holds: ' + capped.triangles.length);
  const flat = refineTriangles(square, [[0, 1, 2], [0, 2, 3]], hillDetail({ hills: [] }));
  assert.equal(flat.triangles.length, 2, 'no hills, no split');

  // A bent side: an arc through the dragged point, ends unchanged.
  const bent = bendSide(square, 0, [5, -2]);
  assert.deepEqual(bent[0], [0, 0]);
  assert.deepEqual(bent.at(-3), [10, 0]);
  assert.ok(bent.length > 8 && bent.length <= 100, 'arc points: ' + bent.length);
  const arc = bent.slice(1, -3),
    radius = (25 + 4) / 4,
    centre = [5, -2 + radius];
  for (const [x, z] of arc)
    assert.ok(Math.abs(Math.hypot(x - centre[0], z - centre[1]) - radius) < 0.002, 'on the circle: ' + [x, z]);
  assert.ok(arc.every(([, z]) => z < 0), 'the arc bulges outward');
  assert.ok(arc.some(([x, z]) => Math.hypot(x - 5, z + 2) < 0.2), 'the arc passes the dragged point');
  // Inward works too; a point on the side keeps it straight.
  assert.ok(bendSide(square, 2, [5, 6.5]).slice(3, -1).every(([, z]) => z < 8 && z >= 6.5 - 0.01));
  assert.deepEqual(bendSide(square, 1, [10.01, 4]), square);
  // The last side (back to the first corner) bends as well.
  const closing = bendSide(square, 3, [-1.5, 4]);
  assert.deepEqual(closing.slice(0, 4), square);
  assert.ok(closing.slice(4).every(([x]) => x < 0));
  // A bend that makes the outline cross itself is refused.
  assert.throws(() => bendSide(square, 0, [5, 9]), /cross or touch/);
}
console.log('PASS: hills, refined surface meshes and bent sides.');

// The Path tool widens a centre line into an outdoor area.
{
  const { pathOutline, PATH_PRESETS, validateAreaPolygon } = await import(
    '../custom_components/dimensional_home/frontend/area-data.js'
  );
  assert.deepEqual(pathOutline([[0, 0], [4, 0]], 1), [[0, 0.5], [4, 0.5], [4, -0.5], [0, -0.5]]);
  // An L: both sides meet in a mitred corner, so 6 corners.
  assert.deepEqual(pathOutline([[0, 0], [4, 0], [4, 4]], 1), [
    [0, 0.5], [3.5, 0.5], [3.5, 4], [4.5, 4], [4.5, -0.5], [0, -0.5],
  ]);
  // A sharp turn: a mitre would reach 2.8 m out, so the outer corner is cut flat.
  const sharp = pathOutline([[0, 0], [10, 0], [2, 3]], 1);
  assert.equal(sharp.length, 7);
  assert.ok(Math.max(...sharp.map(([x]) => x)) < 10.2, 'no long spike: ' + JSON.stringify(sharp));
  assert.deepEqual(sharp[1], [7.243, 0.5], 'the inner side keeps its mitre');
  validateAreaPolygon(sharp);
  // Repeated clicks on one point count once.
  assert.deepEqual(pathOutline([[0, 0], [0, 0], [4, 0]], 1), pathOutline([[0, 0], [4, 0]], 1));
  // A path that crosses itself, turns straight back or turns too tightly: no outline.
  assert.equal(pathOutline([[0, 0], [6, 0], [6, 4], [3, 4], [3, -3]], 1), null);
  assert.equal(pathOutline([[0, 0], [4, 0], [1, 0]], 1), null);
  assert.equal(pathOutline([[0, 0], [4, 0], [3.5, 0.3]], 1), null);
  assert.throws(() => pathOutline([[1, 1]], 1), /at least two points/);
  assert.throws(() => pathOutline([[0, 0], [4, 0]], 0), /width/);
  assert.deepEqual(
    Object.values(PATH_PRESETS).map(({ width, material }) => [width, material]),
    [[1, 'stone'], [1, 'gravel'], [1.5, 'concrete'], [3, 'asphalt'], [6, 'asphalt']],
  );
}
console.log('PASS: path outlines with mitred and bevelled turns.');

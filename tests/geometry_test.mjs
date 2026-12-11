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

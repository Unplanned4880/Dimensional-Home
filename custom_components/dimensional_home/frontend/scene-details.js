// Pure layout helpers for the small architectural details of the 3D house:
// gutters, downpipes and roof edges, and the plinth band at the foot of a
// facade. No three.js here, so the numbers can be tested on their own.
import { roofHeight } from './roof-data.js';

// A roof's long edges run along x. Returns where water leaves the roof
// (eaves: z and the outward direction, -1 north or 1 south), the ridge of a
// gable, and whether the roof is flat (under 2 % rise).
export function roofEdges(roof) {
  const half = roof.depth / 2,
    north = roof.center[1] - half,
    south = roof.center[1] + half;
  if (roof.type === 'gable')
    return {
      flat: false,
      ridge: roof.center[1],
      eaves: [
        { z: north, out: -1 },
        { z: south, out: 1 },
      ],
      tops: [],
    };
  const northY = roofHeight(roof, north),
    southY = roofHeight(roof, south);
  if (Math.abs(southY - northY) < 0.02 * roof.depth)
    return { flat: true, ridge: null, eaves: [], tops: [] };
  const low = southY < northY ? { z: south, out: 1 } : { z: north, out: -1 },
    high = southY < northY ? { z: north, out: -1 } : { z: south, out: 1 };
  return { flat: false, ridge: null, eaves: [low], tops: [high] };
}

// Where the downpipes of one eave sit: x near both ends (one on a narrow
// roof), and the z the pipe runs down at. With an overhang the pipe bends
// back to the facade under the roof edge; without one it drops straight.
export function downpipeSpots(roof, eave) {
  const overhang = Math.max(0, Number(roof.overhang) || 0),
    left = roof.center[0] - roof.width / 2,
    right = roof.center[0] + roof.width / 2,
    inset = Math.min(overhang + 0.3, roof.width / 2);
  const x = roof.width < 1.6 ? [left + Math.min(0.25, roof.width / 2)] : [left + inset, right - inset];
  const gutterZ = eave.z + eave.out * 0.075,
    wallZ = overhang > 0.15 ? eave.z - eave.out * (overhang - 0.16) : gutterZ;
  return { x, gutterZ, wallZ };
}

// The parts of a wall (offsets from its start) the plinth covers: the whole
// length except where an opening reaches below the plinth's top.
// openings: [{ a, b, sill }] with a < b along the wall.
export function plinthSpans(length, openings, top) {
  const cuts = openings
    .filter((o) => o.sill < top && o.b > 0 && o.a < length)
    .map((o) => [Math.max(0, o.a), Math.min(length, o.b)])
    .sort((p, q) => p[0] - q[0]);
  const spans = [];
  let cursor = 0;
  for (const [a, b] of cuts) {
    if (a - cursor > 0.005) spans.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (length - cursor > 0.005) spans.push([cursor, length]);
  return spans;
}

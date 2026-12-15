// A shed roof with edge_height measures north_height at its north edge;
// older shed roofs measure it at z = 0 and keep that shape.
export function roofAnchor(roof) {
  return roof.edge_height ? roof.center[1] - roof.depth / 2 : 0;
}

export function roofHeight(roof, z) {
  if (roof.type === 'gable')
    return (
      roof.north_height +
      Math.max(0, roof.depth / 2 - Math.abs(z - roof.center[1])) * Math.abs(roof.slope)
    );
  return roof.north_height + (z - roofAnchor(roof)) * roof.slope;
}

export function roofPlanes(roof) {
  const z = roof.center[1],
    half = roof.depth / 2,
    start = z - half,
    end = z + half;
  return roof.type === 'gable'
    ? [
        [start, z],
        [z, end],
      ]
    : [[start, end]];
}

// Projects list any number of extensions; a single extension object is also accepted.
export function roofExtensions(roof) {
  return roof.extensions ?? (roof.bathroom_extension ? [roof.bathroom_extension] : []);
}

export const MAX_EXTRA_ROOFS = 12;

// The main roof first, then the additional roofs of the floor.
export function floorRoofs(floor) {
  return [floor.roof, ...(Array.isArray(floor.roofs) ? floor.roofs : [])].filter(Boolean);
}

// The rectangles a roof covers: its footprint (overhang included) and its extensions.
export function roofRects(roof) {
  return [
    [
      roof.center[0] - roof.width / 2,
      roof.center[1] - roof.depth / 2,
      roof.width,
      roof.depth,
    ],
    ...roofExtensions(roof).map((extension) => extension.rect),
  ];
}

// A roof drawn by hand can end a little short of the wall line it was meant to
// cover. Five centimetres forgive that, but stay well under half a wall's
// thickness, so a roof drawn to the face of a neighbouring wall leaves it alone.
const EDGE = 0.05;

export function roofCovers(roof, [x, z]) {
  return roofRects(roof).some(
    ([rx, rz, w, d]) => x >= rx - EDGE && x <= rx + w + EDGE && z >= rz - EDGE && z <= rz + d + EDGE,
  );
}

// The roof over a point: of several overlapping roofs, the highest there.
export function roofAt(floor, point) {
  let best = null,
    top = -Infinity;
  for (const roof of floorRoofs(floor))
    if (roofCovers(roof, point)) {
      const height = roofHeight(roof, point[1]);
      if (height > top) [best, top] = [roof, height];
    }
  return best;
}

// The roof that carries something at a point; without one there, the main
// roof as before, so older layouts stay where they were.
export function mountRoof(floor, point) {
  return roofAt(floor, point) ?? floor.roof ?? null;
}

// Gives an older shed roof the north edge anchor without changing its shape.
// Only a roof whose north edge was outside the valid heights (0.6 to 12 m)
// is brought back into that range.
export function anchorRoofEdge(roof) {
  if (!roof || roof.edge_height) return roof;
  if (roof.type !== 'gable') {
    const height = roof.north_height + (roof.center[1] - roof.depth / 2) * roof.slope;
    roof.north_height = Math.round(Math.min(12, Math.max(0.6, height)) * 1000) / 1000;
  }
  roof.edge_height = true;
  return roof;
}

// Changes a roof's footprint (depth, overhang, corners or a redraw). A shed roof
// keeps its sloped plane where it was, so the walls under it keep their tops;
// only moving the whole roof carries the plane along.
export function reshapeRoof(roof, change) {
  anchorRoofEdge(roof);
  const before = { ...roof, center: [...roof.center] };
  change(roof);
  if (roof.type !== 'gable' && roof.slope) {
    const height = roofHeight(before, roof.center[1] - roof.depth / 2);
    roof.north_height = Math.round(Math.min(12, Math.max(0.6, height)) * 1000) / 1000;
  }
  return roof;
}

export function floorAbove(model, floor) {
  return model.floors
    .filter((item) => item.elevation > floor.elevation)
    .sort((a, b) => a.elevation - b.elevation)[0];
}

export function storeyHeight(model, floor) {
  const next = floorAbove(model, floor);
  return next ? next.elevation - floor.elevation - 0.18 : 3.1;
}

function inside(polygon, [x, z]) {
  let result = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, zi] = polygon[i],
      [xj, zj] = polygon[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) result = !result;
  }
  return result;
}

function edgeDistance([ax, az], [bx, bz], [x, z]) {
  const dx = bx - ax,
    dz = bz - az,
    length = dx * dx + dz * dz,
    t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0;
  return Math.hypot(ax + t * dx - x, az + t * dz - z);
}

// Walls of the house sit on the footprint line, so the line itself counts as under it.
const FOOTPRINT_MARGIN = 0.01;

export function underFootprint(polygon, point) {
  if (!Array.isArray(polygon) || polygon.length < 3) return false;
  return (
    inside(polygon, point) ||
    polygon.some((p, i) => edgeDistance(p, polygon[(i + 1) % polygon.length], point) <= FOOTPRINT_MARGIN)
  );
}

// Where a segment from a to b crosses the sides of a rectangle, as fractions.
function rectCrossings(a, b, [x, z, w, d]) {
  const result = [];
  for (const [axis, value] of [
    [0, x],
    [0, x + w],
    [1, z],
    [1, z + d],
  ]) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) > 1e-9) result.push((value - a[axis]) / delta);
  }
  return result;
}

function polygonCrossings(a, b, polygon) {
  const result = [];
  const rx = b[0] - a[0],
    rz = b[1] - a[1];
  for (const [i, p] of polygon.entries()) {
    const q = polygon[(i + 1) % polygon.length],
      sx = q[0] - p[0],
      sz = q[1] - p[1],
      cross = rx * sz - rz * sx;
    if (Math.abs(cross) < 1e-12) continue;
    const t = ((p[0] - a[0]) * sz - (p[1] - a[1]) * sx) / cross,
      u = ((p[0] - a[0]) * rz - (p[1] - a[1]) * rx) / cross;
    if (u >= -1e-9 && u <= 1 + 1e-9) result.push(t);
    // The margin around the footprint ends a little beyond each corner.
    for (const end of [p, q]) {
      const along = ((end[0] - a[0]) * rx + (end[1] - a[1]) * rz) / (rx * rx + rz * rz);
      result.push(along);
    }
  }
  return result;
}

// The top of a full-height wall along its length, as [offset, height] points.
// Where the top steps, two points share an offset (the height before, then after).
//   - no roof over the point: the storey height (plus `extra`, for the facade skin);
//   - under a roof: the roof there minus 0.14;
//   - under a roof and under the floor above: at least the storey height, so the
//     house wall still meets the slab above a lean-to.
// A wall with full_height uses it, but never above the roof over it.
export function wallTopProfile(model, floor, wall, { extra = 0 } = {}) {
  const a = wall.from_ || wall.from,
    b = wall.to,
    length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!(length > 0)) return [];
  // The profile is local to the wall. Storeys and roofs stay at their world heights.
  const base = wall.elevation ?? 0,
    storey = storeyHeight(model, floor) - base,
    above = floorAbove(model, floor)?.footprint,
    full = Number.isFinite(wall.full_height) ? wall.full_height : null,
    roofs = floorRoofs(floor);
  const at = (s) => [a[0] + ((b[0] - a[0]) * s) / length, a[1] + ((b[1] - a[1]) * s) / length];
  const cuts = new Set([0, length]);
  const add = (t) => {
    const s = t * length;
    if (s > 1e-6 && s < length - 1e-6) cuts.add(Math.round(s * 1e6) / 1e6);
  };
  for (const roof of roofs) {
    // Steps sit on the roof edge itself; the tolerance only decides coverage.
    for (const rect of roofRects(roof)) rectCrossings(a, b, rect).forEach(add);
    if (roof.type === 'gable' && Math.abs(b[1] - a[1]) > 1e-9)
      add((roof.center[1] - a[1]) / (b[1] - a[1]));
  }
  if (above?.length >= 3) polygonCrossings(a, b, above).forEach(add);
  const sorted = [...cuts].sort((x, y) => x - y);
  // Each stretch between cuts has one rule; the roof is a straight line on it.
  const stretches = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    const s0 = sorted[i],
      s1 = sorted[i + 1];
    if (s1 - s0 < 1e-6) continue;
    const middle = at((s0 + s1) / 2),
      roof = roofAt(floor, middle),
      under = !!roof && !!above && underFootprint(above, middle);
    const roofTop = (s) => roofHeight(roof, at(s)[1]) - 0.14 - base;
    const top = (s) => {
      let y = storey + extra;
      if (roof) y = under ? Math.max(storey + extra, roofTop(s)) : roofTop(s);
      if (full !== null) y = roof ? Math.min(full, under ? Math.max(storey, roofTop(s)) : roofTop(s)) : full;
      return Math.max(0.1, y);
    };
    // Corners where the roof line meets the storey height or the wall height.
    const inner = [s0, s1];
    if (roof)
      for (const level of [storey + extra, storey, full]) {
        if (level === null) continue;
        const f0 = roofTop(s0) - level,
          f1 = roofTop(s1) - level;
        if (f0 * f1 < 0) inner.push(s0 + ((s1 - s0) * f0) / (f0 - f1));
      }
    inner.sort((x, y) => x - y);
    for (let j = 0; j < inner.length - 1; j++)
      if (inner[j + 1] - inner[j] > 1e-6) stretches.push([inner[j], inner[j + 1], top]);
  }
  const points = [];
  const push = (s, y) => {
    const last = points.at(-1);
    if (last && Math.abs(last[0] - s) < 1e-6 && Math.abs(last[1] - y) < 1e-6) return;
    points.push([s, y]);
  };
  for (const [s0, s1, top] of stretches) {
    push(s0, top(s0));
    push(s1, top(s1));
  }
  // Drop points in the middle of a straight run, so a plain wall stays a plain shape.
  return points.filter((p, i) => {
    if (i === 0 || i === points.length - 1) return true;
    const [s0, y0] = points[i - 1],
      [s2, y2] = points[i + 1];
    if (Math.abs(s0 - p[0]) < 1e-6 || Math.abs(s2 - p[0]) < 1e-6) return true;
    return Math.abs(y0 + ((y2 - y0) * (p[0] - s0)) / (s2 - s0) - p[1]) > 1e-6;
  });
}

// The top just inside the stretch from a to b: the points to draw from b back to a.
export function profileSlice(profile, a, b) {
  const value = (s, fromRight) => {
    for (let i = 0; i < profile.length - 1; i++) {
      const [s0, y0] = profile[i],
        [s1, y1] = profile[i + 1];
      if (s1 - s0 < 1e-9) continue;
      if (fromRight ? s >= s0 - 1e-9 && s < s1 - 1e-9 : s > s0 + 1e-9 && s <= s1 + 1e-9)
        return y0 + ((y1 - y0) * (s - s0)) / (s1 - s0);
    }
    return fromRight ? profile[0]?.[1] : profile.at(-1)?.[1];
  };
  return [
    [a, value(a, true)],
    ...profile.filter(([s]) => s > a + 1e-6 && s < b - 1e-6),
    [b, value(b, false)],
  ];
}

export function profileMin(profile, a, b) {
  return Math.min(...profileSlice(profile, a, b).map((p) => p[1]));
}

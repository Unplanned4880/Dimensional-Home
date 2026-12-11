export const OUTDOOR_MATERIALS = {
  deck: 'Timber decking',
  grass: 'Lawn',
  garden: 'Garden soil',
  stone: 'Stone',
  concrete: 'Concrete',
  gravel: 'Gravel',
  asphalt: 'Asphalt',
};
// The name a new outdoor surface gets, by its surface.
export const OUTDOOR_NAMES = {
  deck: 'Terrace',
  grass: 'Lawn',
  garden: 'Garden bed',
  stone: 'Paved area',
  concrete: 'Concrete area',
  gravel: 'Gravel path',
  asphalt: 'Road',
};

// An outdoor surface can rise as one flat incline: `incline` metres from its
// low side (at `level`) to its high side, toward `incline_toward` degrees on
// the plan (0 = right, 90 = down, 180 = left, 270 = up).
export function surfaceIncline(area) {
  const rise = area.incline;
  if (!Number.isFinite(rise) || rise <= 0 || !Array.isArray(area.polygon)) return null;
  const angle = ((area.incline_toward || 0) * Math.PI) / 180,
    direction = [Math.cos(angle), Math.sin(angle)],
    along = area.polygon.map(([x, z]) => x * direction[0] + z * direction[1]),
    low = Math.min(...along),
    span = Math.max(...along) - low;
  return span > 1e-6 ? { direction, low, span, rise } : null;
}

// The height of an outdoor surface at a point of the plan.
export function surfaceHeight(area, [x, z]) {
  const base = area.level || 0,
    incline = surfaceIncline(area);
  if (!incline) return base;
  const t = (x * incline.direction[0] + z * incline.direction[1] - incline.low) / incline.span;
  return Math.round((base + incline.rise * Math.min(1, Math.max(0, t))) * 10000) / 10000;
}

// The height halfway up an outdoor surface, for buttons and the camera.
export const surfaceMiddle = (area) => (area.level || 0) + (surfaceIncline(area)?.rise || 0) / 2;

export function outdoorSurfaces(floor) {
  const seen = new Set();
  return [
    ...(floor.site?.surfaces || []),
    ...(floor.areas || []).filter((area) => area.outdoor),
  ].filter((area) => {
    const points = area.polygon.map(([x, z]) => x.toFixed(3) + ',' + z.toFixed(3));
    const edges = points
      .map((point, i) => [point, points[(i + 1) % points.length]].sort().join('/'))
      .sort();
    const key = JSON.stringify([
      Number((area.level || 0).toFixed(3)),
      area.incline || 0,
      area.incline_toward || 0,
      edges,
    ]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function areasFor(floor, { rooms = false, dedupeOutdoor = false } = {}) {
  const areas = dedupeOutdoor
    ? [
        ...(floor.areas || []).filter((area) => !area.outdoor),
        ...outdoorSurfaces(floor).map((area) => ({ ...area, outdoor: true })),
      ]
    : [
        ...(floor.areas || []),
        ...(floor.site?.surfaces || []).map((area) => ({ ...area, outdoor: true })),
      ];
  if (rooms)
    for (const room of floor.rooms) {
      if (room.material === 'stairs' || room.hide_label) continue;
      const [x, z, w, d] = room.rect;
      areas.push({
        ...room,
        id: 'room:' + room.id,
        roomId: room.id,
        outdoor: false,
        polygon: room.polygon || [
          [x, z],
          [x + w, z],
          [x + w, z + d],
          [x, z + d],
        ],
      });
    }
  return areas;
}

export function areaNames(areas) {
  const counts = new Map(),
    seen = new Map();
  for (const { name = 'Area' } of areas) counts.set(name, (counts.get(name) || 0) + 1);
  return areas.map(({ name = 'Area' }) => {
    if (counts.get(name) === 1) return name;
    const index = (seen.get(name) || 0) + 1;
    seen.set(name, index);
    return name + ' (' + index + ')';
  });
}

export function areaBounds(area) {
  const x = area.polygon.map((p) => p[0]),
    z = area.polygon.map((p) => p[1]);
  return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)];
}

export function areaLabelPoint(area) {
  const [x, z, right, back] = areaBounds(area),
    center = [(x + right) / 2, (z + back) / 2];
  if (areaContains(area, center)) return center;
  const intersections = [];
  area.polygon.forEach(([ax, az], i) => {
    const [bx, bz] = area.polygon[(i + 1) % area.polygon.length];
    if (az > center[1] !== bz > center[1])
      intersections.push(ax + ((bx - ax) * (center[1] - az)) / (bz - az));
  });
  intersections.sort((a, b) => a - b);
  let span = 0;
  for (let i = 0; i + 1 < intersections.length; i += 2) {
    const left = intersections[i],
      right = intersections[i + 1];
    if (right - left > span) {
      span = right - left;
      center[0] = (left + right) / 2;
    }
  }
  return span ? center : area.polygon[0];
}

// Names and shortcuts sit at an automatic point. A label_offset [dx, dz] set in
// the editor shifts them from there, so they follow when the room or area moves.
const shifted = (point, offset) =>
  Array.isArray(offset) && offset.length === 2 && offset.every(Number.isFinite)
    ? [point[0] + offset[0], point[1] + offset[1]]
    : point;

export function areaNamePoint(area) {
  return shifted(areaLabelPoint(area), area.label_offset);
}

export function roomOutlinePoints(room) {
  const [x, z, w, d] = room.rect;
  return (
    room.polygon || [
      [x, z],
      [x + w, z],
      [x + w, z + d],
      [x, z + d],
    ]
  );
}

export function roomNamePoint(room, automatic = false) {
  const point = areaLabelPoint({ polygon: roomOutlinePoints(room) });
  return automatic ? point : shifted(point, room.label_offset);
}

// The floor shortcut on the whole-house view of the dashboard card.
export function floorBadgePoint(floor, automatic = false) {
  const point = [floor.width * 0.96, floor.depth * 0.78];
  return automatic ? point : shifted(point, floor.label_offset);
}

export function areaSize(points) {
  return (
    Math.abs(
      points.reduce((sum, [x, z], i) => {
        const [xx, zz] = points[(i + 1) % points.length];
        return sum + x * zz - z * xx;
      }, 0),
    ) / 2
  );
}

const cross = ([ax, az], [bx, bz], [cx, cz]) => (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
function onEdge(p, a, b, margin = 1e-7) {
  return (
    Math.abs(cross(a, b, p)) <= margin * Math.hypot(b[0] - a[0], b[1] - a[1]) &&
    [0, 1].every(
      (i) => p[i] >= Math.min(a[i], b[i]) - margin && p[i] <= Math.max(a[i], b[i]) + margin,
    )
  );
}

export function validateAreaPolygon(points) {
  if (points.length < 3 || points.length > 100) throw Error('Draw between 3 and 100 corners.');
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.05)
      throw Error('Area corners need at least 5 cm of separation.');
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      const c = points[j],
        d = points[(j + 1) % points.length];
      const crossing = cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
      if (crossing || onEdge(a, c, d) || onEdge(b, c, d) || onEdge(c, a, b) || onEdge(d, a, b))
        throw Error('Area edges must not cross or touch.');
    }
  }
  if (areaSize(points) < 0.05) throw Error('The area is too small.');
}

export function addPolygonArea(floor, points, outdoor, rectangle = false, extra = {}) {
  validateAreaPolygon(points);
  const id =
    'area-' +
    Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
      n.toString(16).padStart(2, '0'),
    ).join('');
  const area = {
    id,
    name: outdoor ? 'Terrace' : 'New area',
    polygon: points.map((p) => [...p]),
    outdoor,
    level: 0,
    ...(outdoor ? { material: 'deck' } : {}),
    ...(rectangle ? { shape: 'rectangle' } : {}),
    ...extra,
  };
  (floor.areas ??= []).push(area);
  return area;
}

export function addArea(floor, a, b, outdoor, extra = {}) {
  const [x, z] = a,
    [right, back] = b;
  if (Math.abs(right - x) < 0.5 || Math.abs(back - z) < 0.5)
    throw Error('An area must be at least 0.5 m wide and deep.');
  return addPolygonArea(
    floor,
    [
      [x, z],
      [right, z],
      [right, back],
      [x, back],
    ],
    outdoor,
    true,
    extra,
  );
}

// Rounds an outline: every corner is cut into two (Chaikin), so a few clicks
// turn corners into curves. Returns null when the result would not be valid.
export function roundOutline(points) {
  const next = points.flatMap((a, i) => {
    const b = points[(i + 1) % points.length];
    return [0.25, 0.75].map((t) => a.map((n, axis) => Math.round((n + (b[axis] - n) * t) * 1000) / 1000));
  });
  try {
    validateAreaPolygon(next);
    return next;
  } catch {
    return null;
  }
}

// The corner or side of an outline nearest to a point, within `reach` metres.
export function outlineTarget(points, point, reach) {
  let best = null;
  points.forEach((corner, index) => {
    const gap = Math.hypot(corner[0] - point[0], corner[1] - point[1]);
    if (gap <= reach && (!best || best.corner === undefined || gap < best.gap))
      best = { corner: index, gap };
  });
  if (best) return best;
  points.forEach((a, index) => {
    const b = points[(index + 1) % points.length],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      length = dx * dx + dz * dz;
    if (!length) return;
    const t = Math.min(1, Math.max(0, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dz) / length)),
      at = [a[0] + dx * t, a[1] + dz * t],
      gap = Math.hypot(at[0] - point[0], at[1] - point[1]);
    if (gap <= reach && (!best || gap < best.gap))
      best = { side: index, gap, at: at.map((n) => Math.round(n * 1000) / 1000) };
  });
  return best;
}

// Adds a corner on a side (after corner `side`), or removes a corner.
export function insertCorner(points, side, at) {
  const next = points.map((p) => [...p]);
  next.splice(side + 1, 0, [...at]);
  validateAreaPolygon(next);
  return next;
}
export function removeCorner(points, index) {
  if (points.length <= 3) throw Error('A shape needs at least 3 corners.');
  const next = points.filter((_, i) => i !== index).map((p) => [...p]);
  validateAreaPolygon(next);
  return next;
}

export function moveAreaOutline(area, point, start, vertex) {
  const original = area.polygon;
  if (vertex === undefined)
    return original.map((p) =>
      p.map((n, i) => Math.round((n + point[i] - start[i]) * 1000) / 1000),
    );
  const index = Number(vertex),
    anchor = original[index];
  return original.map((p, i) => {
    if (i === index) return point;
    if (area.shape === 'rectangle')
      return p.map((n, axis) => (n === anchor[axis] ? point[axis] : n));
    return p;
  });
}

export function areaContains(area, point) {
  const [x, z] = point;
  let inside = false;
  for (let i = 0, j = area.polygon.length - 1; i < area.polygon.length; j = i++) {
    const a = area.polygon[i],
      b = area.polygon[j],
      [ax, az] = a,
      [bx, bz] = b;
    if (onEdge(point, a, b, 0.02)) return true;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

export function surfaceLevel(floor, position) {
  return Math.max(
    -Infinity,
    ...areasFor(floor)
      .filter((area) => area.outdoor && areaContains(area, position))
      .map((area) => surfaceHeight(area, position)),
  );
}

// Ready-made strips for the Path tool: name, width in metres and surface.
export const PATH_PRESETS = {
  garden: { name: 'Garden path', width: 1, material: 'stone' },
  gravel: { name: 'Gravel path', width: 1, material: 'gravel' },
  sidewalk: { name: 'Sidewalk', width: 1.5, material: 'concrete' },
  driveway: { name: 'Driveway', width: 3, material: 'asphalt' },
  road: { name: 'Road', width: 6, material: 'asphalt' },
};
// A mitred corner reaches at most this many half widths out; a sharper turn
// gets a flat (bevelled) corner instead of a long spike.
const MITER_LIMIT = 2;

// The outline of a strip `width` metres wide along a centre line: both sides
// offset by half the width, mitred joins (bevelled beyond the limit) and flat
// ends, rounded to mm. Returns null when the outline would cross itself.
export function pathOutline(points, width) {
  if (!Number.isFinite(width) || width <= 0) throw Error('Enter a path width.');
  const line = points.filter(
    (p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6,
  );
  if (line.length < 2) throw Error('Click at least two points for a path.');
  const half = width / 2,
    directions = line.slice(1).map((b, i) => {
      const a = line[i],
        length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    }),
    normals = directions.map(([dx, dz]) => [-dz, dx]),
    offset = (p, n, side, scale = 1) => [p[0] + n[0] * half * side * scale, p[1] + n[1] * half * side * scale];
  // Each centre point gets where the side arrives and where it leaves (two
  // points at a bevel). A side that would run backward means the turn is too
  // tight for this width.
  const sideOf = (side) => {
    const joins = [[offset(line[0], normals[0], side)]];
    for (let i = 1; i < line.length - 1; i++) {
      const [ax, az] = directions[i - 1],
        [bx, bz] = directions[i],
        turn = ax * bz - az * bx,
        along = ax * bx + az * bz,
        a = normals[i - 1],
        b = normals[i];
      if (along < -1 + 1e-9) return null; // the line turns straight back
      if (Math.abs(turn) < 1e-9) {
        joins.push([offset(line[i], b, side)]);
        continue;
      }
      // The point where both offset sides meet: (a + b) / (1 + cos turn).
      const miter = [(a[0] + b[0]) / (1 + along), (a[1] + b[1]) / (1 + along)],
        outer = side * turn < 0;
      joins.push(
        outer && Math.hypot(...miter) > MITER_LIMIT
          ? [offset(line[i], a, side), offset(line[i], b, side)]
          : [offset(line[i], miter, side)],
      );
    }
    joins.push([offset(line.at(-1), normals.at(-1), side)]);
    for (let i = 0; i < directions.length; i++) {
      const from = joins[i].at(-1),
        to = joins[i + 1][0];
      if ((to[0] - from[0]) * directions[i][0] + (to[1] - from[1]) * directions[i][1] <= 1e-6)
        return null;
    }
    return joins.flat();
  };
  const left = sideOf(1),
    right = sideOf(-1);
  if (!left || !right) return null;
  const outline = [...left, ...right.reverse()].map((p) => p.map((n) => Math.round(n * 1000) / 1000 || 0));
  try {
    validateAreaPolygon(outline);
  } catch (error) {
    if (/cross or touch/.test(error.message)) return null;
    throw error;
  }
  return outline;
}

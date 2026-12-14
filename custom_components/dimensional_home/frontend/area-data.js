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

// Hills and hollows on an outdoor surface. Each lifts the ground smoothly
// around its `position`: by `height` metres in the middle (negative for a
// hollow), fading to nothing at its edge, `size` metres across.
export const MAX_HILLS = 12;
export const hillsOf = (area) => (Array.isArray(area.hills) ? area.hills : []);
export function validHill(hill) {
  return (
    !!hill &&
    typeof hill === 'object' &&
    Object.keys(hill).length === 3 &&
    Array.isArray(hill.position) &&
    hill.position.length === 2 &&
    hill.position.every((n) => Number.isFinite(n) && Math.abs(n) <= 500) &&
    Number.isFinite(hill.height) &&
    Math.abs(hill.height) <= 10 &&
    Number.isFinite(hill.size) &&
    hill.size >= 0.5 &&
    hill.size <= 100
  );
}
export function hillLift(area, [x, z]) {
  let lift = 0;
  for (const hill of hillsOf(area)) {
    const radius = hill.size / 2,
      d = Math.hypot(x - hill.position[0], z - hill.position[1]);
    if (d < radius) lift += hill.height * 0.5 * (1 + Math.cos((Math.PI * d) / radius));
  }
  return lift;
}
// Whether the surface is anything but flat and level.
export const surfaceShaped = (area) => !!surfaceIncline(area) || hillsOf(area).length > 0;

// The height of an outdoor surface at a point of the plan.
export function surfaceHeight(area, [x, z]) {
  const incline = surfaceIncline(area);
  let height = (area.level || 0) + hillLift(area, [x, z]);
  if (incline) {
    const t = (x * incline.direction[0] + z * incline.direction[1] - incline.low) / incline.span;
    height += incline.rise * Math.min(1, Math.max(0, t));
  }
  return Math.round(height * 10000) / 10000;
}

// The height halfway up an outdoor surface, for buttons and the camera.
export const surfaceMiddle = (area) => (area.level || 0) + (surfaceIncline(area)?.rise || 0) / 2;

// How finely a surface's 3D mesh must follow its hills: the longest edge
// allowed between two points, or Infinity away from every hill.
export function hillDetail(area) {
  const hills = hillsOf(area);
  return (a, b) => {
    let longest = Infinity;
    for (const hill of hills) {
      const [cx, cz] = hill.position,
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        t = Math.max(0, Math.min(1, ((cx - a[0]) * dx + (cz - a[1]) * dz) / (dx * dx + dz * dz || 1))),
        d = Math.hypot(a[0] + dx * t - cx, a[1] + dz * t - cz);
      if (d < hill.size / 2) longest = Math.min(longest, Math.max(0.12, hill.size / 12));
    }
    return longest;
  };
}

// Splits triangles until every edge is at most `longest(a, b)` long. A long
// edge is split in every triangle that shares it, so the mesh stays closed.
// Stops early rather than pass `limit` triangles.
export function refineTriangles(points, triangles, longest, limit = 24000) {
  const all = points.map((p) => [p[0], p[1]]);
  let faces = triangles.map((face) => [...face]);
  const key = (a, b) => (a < b ? a + ',' + b : b + ',' + a);
  for (let round = 0; round < 16; round++) {
    const split = new Map();
    for (const face of faces)
      for (let k = 0; k < 3; k++) {
        const a = face[k],
          b = face[(k + 1) % 3],
          id = key(a, b);
        if (split.has(id)) continue;
        if (Math.hypot(all[b][0] - all[a][0], all[b][1] - all[a][1]) > longest(all[a], all[b]))
          split.set(id, -1);
      }
    if (!split.size) break;
    const added = [];
    for (const id of split.keys()) {
      const [a, b] = id.split(',').map(Number);
      split.set(id, all.length + added.length);
      added.push([(all[a][0] + all[b][0]) / 2, (all[a][1] + all[b][1]) / 2]);
    }
    const next = [];
    for (const face of faces) {
      const marks = [0, 1, 2].map((k) => split.get(key(face[k], face[(k + 1) % 3])));
      const count = marks.filter((m) => m !== undefined).length;
      if (!count) {
        next.push(face);
        continue;
      }
      if (count === 3) {
        const [a, b, c] = face,
          [ab, bc, ca] = marks;
        next.push([a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]);
        continue;
      }
      // Turn the face so its first side is split (one split) or its last
      // side is whole (two splits); the order of the corners stays the same.
      let turn = 0;
      if (count === 1) turn = marks.findIndex((m) => m !== undefined);
      else turn = (marks.findIndex((m) => m === undefined) + 1) % 3;
      const [a, b, c] = [0, 1, 2].map((k) => face[(k + turn) % 3]),
        [m1, m2] = [0, 1].map((k) => marks[(k + turn) % 3]);
      if (count === 1) next.push([a, m1, c], [m1, b, c]);
      else {
        const point = (i) => (i < all.length ? all[i] : added[i - all.length]),
          across = (p, q) => Math.hypot(point(p)[0] - point(q)[0], point(p)[1] - point(q)[1]);
        next.push([m1, b, m2]);
        if (across(a, m2) <= across(m1, c)) next.push([a, m1, m2], [a, m2, c]);
        else next.push([a, m1, c], [m1, m2, c]);
      }
    }
    if (next.length > limit) break;
    all.push(...added);
    faces = next;
  }
  return { points: all, triangles: faces };
}

// Bends one side of an outline into a circular arc through `through`. The
// side becomes a run of short sides; a point on the straight side keeps it.
export function bendSide(points, side, through) {
  const n = points.length,
    a = points[side],
    b = points[(side + 1) % n],
    chord = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (chord < 1e-6 || Math.abs(cross(a, b, through)) / chord < 0.02)
    return points.map((p) => [...p]);
  const [ax, az] = a,
    [bx, bz] = b,
    [px, pz] = through,
    d = 2 * (ax * (pz - bz) + px * (bz - az) + bx * (az - pz)),
    ux = ((ax * ax + az * az) * (pz - bz) + (px * px + pz * pz) * (bz - az) + (bx * bx + bz * bz) * (az - pz)) / d,
    uz = ((ax * ax + az * az) * (bx - px) + (px * px + pz * pz) * (ax - bx) + (bx * bx + bz * bz) * (px - ax)) / d,
    radius = Math.hypot(ax - ux, az - uz),
    turn = Math.PI * 2,
    wrap = (angle) => ((angle % turn) + turn) % turn,
    from = Math.atan2(az - uz, ax - ux);
  let sweep = wrap(Math.atan2(bz - uz, bx - ux) - from);
  if (wrap(Math.atan2(pz - uz, px - ux) - from) > sweep) sweep -= turn;
  const room = 100 - n;
  if (room < 2) throw Error('This outline has too many corners to bend a side.');
  const steps = Math.min(room + 1, 33, Math.max(4, Math.ceil((Math.abs(sweep) * radius) / 0.25)));
  const arc = [];
  for (let k = 1; k < steps; k++) {
    const angle = from + (sweep * k) / steps;
    arc.push([
      Math.round((ux + radius * Math.cos(angle)) * 1000) / 1000,
      Math.round((uz + radius * Math.sin(angle)) * 1000) / 1000,
    ]);
  }
  const outline = [...points.slice(0, side + 1), ...arc, ...points.slice(side + 1)].map((p) => [...p]);
  validateAreaPolygon(outline);
  return outline;
}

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
      hillsOf(area),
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

// Room floor height: a raised platform or a sunken floor, in metres above the
// storey floor. Absent means 0.
export const ROOM_ELEVATION = [-1.5, 3];
export const roomElevation = (room) =>
  room && room.material !== 'stairs' && Number.isFinite(room.elevation) ? room.elevation : 0;

// Height of the floor at a plan point, in metres above the storey floor: the
// floor height of the room the point lies in, or 0 outside every room. A point
// well inside a room wins over one on its side; on the sides of several rooms
// the highest floor wins, so a piece on the edge of a step stands on it.
export function floorHeightAt(floor, point) {
  let inner = null,
    edge = null;
  for (const room of floor?.rooms || []) {
    const lift = roomElevation(room);
    if (!lift) continue;
    const area = { polygon: roomOutlinePoints(room) };
    if (!areaContains(area, point)) continue;
    const onSide = area.polygon.some((a, i, all) => onEdge(point, a, all[(i + 1) % all.length], 0.02));
    if (onSide) edge = edge === null ? lift : Math.max(edge, lift);
    else inner = inner === null ? lift : Math.max(inner, lift);
  }
  return inner ?? edge ?? 0;
}

// What an object stands on: an outdoor surface (base_height) or the room floor.
export const groundHeight = (floor, item) =>
  Number.isFinite(item?.base_height)
    ? item.base_height
    : Array.isArray(item?.position)
      ? floorHeightAt(floor, item.position)
      : 0;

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

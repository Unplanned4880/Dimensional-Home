export const OUTDOOR_MATERIALS = {
  deck: 'Timber decking',
  grass: 'Lawn',
  garden: 'Garden soil',
  stone: 'Stone',
  concrete: 'Concrete',
};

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
    const key = JSON.stringify([Number((area.level || 0).toFixed(3)), edges]);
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

export function addPolygonArea(floor, points, outdoor, rectangle = false) {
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
  };
  (floor.areas ??= []).push(area);
  return area;
}

export function addArea(floor, a, b, outdoor) {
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
  );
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
      .map((area) => area.level || 0),
  );
}

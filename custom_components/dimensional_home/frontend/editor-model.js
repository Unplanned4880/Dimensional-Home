import {
  areaContains,
  groundHeight,
  ROOM_ELEVATION,
  surfaceLevel,
  validateAreaPolygon,
} from './area-data.js';
import { validateReference } from './floor-reference.js';
import { COVER_STYLES, FURNITURE, validateModel } from './state-model.js';
import { MAX_EXTRA_ROOFS, floorRoofs } from './roof-data.js';
import { VERSION } from './version.js';

export const layers = {
  walls: 'Walls & openings',
  furniture: 'Furniture',
  devices: 'Devices',
  areas: 'Areas',
};
export const layerFor = {
  walls: 'walls',
  rooms: 'walls',
  openings: 'walls',
  stairs: 'walls',
  furniture: 'furniture',
  markers: 'devices',
  areas: 'areas',
};
export const startOf = (wall) => wall.from_ || wall.from;
export const distance = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const same = (a, b) => distance(a, b) < 0.0001;
const id = (type) =>
  type +
  '-' +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
export const rectangle = ([x, z, w, d]) => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
];
export const boxFor = (points) => {
  const x = points.map((p) => p[0]),
    z = points.map((p) => p[1]);
  return [
    Math.min(...x),
    Math.min(...z),
    Math.max(...x) - Math.min(...x),
    Math.max(...z) - Math.min(...z),
  ];
};
const round = (n) => Math.round(n * 1000) / 1000;

export function nearestWall(floor, point) {
  return floor.walls
    .map((wall) => {
      const [x, z] = startOf(wall),
        length = distance([x, z], wall.to);
      const dx = (wall.to[0] - x) / length,
        dz = (wall.to[1] - z) / length;
      const offset = Math.min(length, Math.max(0, (point[0] - x) * dx + (point[1] - z) * dz));
      return { wall, offset, length, gap: distance(point, [x + offset * dx, z + offset * dz]) };
    })
    .sort((a, b) => a.gap - b.gap)[0];
}

export function openingPoint(floor, opening) {
  const wall = floor.walls.find((w) => w.id === opening.wall);
  const [x, z] = startOf(wall),
    length = distance([x, z], wall.to);
  const t = opening.offset / length;
  return [x + (wall.to[0] - x) * t, z + (wall.to[1] - z) * t];
}

function freshFloor(name, elevation = 0) {
  return {
    id: id('floor'),
    name,
    elevation,
    width: 10,
    depth: 8,
    footprint: rectangle([0, 0, 10, 8]),
    rooms: [],
    walls: [],
    openings: [],
    stairs: [],
    furniture: [],
    markers: [],
    editor_generated: true,
  };
}

export function blankModel() {
  const floor = freshFloor('Ground floor');
  return {
    schema: 1,
    version: VERSION,
    id: id('house'),
    name: 'New home',
    default_floor: floor.id,
    default_view: 'house',
    floors: [floor],
  };
}

export function readModel(value) {
  const model = validateModel(structuredClone(value?.model ?? value));
  if (model.floors.length > 32) throw Error('A project can have up to 32 floors.');
  for (const f of model.floors) {
    validateReference(f.reference_image);
    if (
      floorRoofs(f).some(
        (roof) =>
          !Array.isArray(roof.center) ||
          roof.center.length !== 2 ||
          !roof.center.every(Number.isFinite) ||
          !['width', 'depth', 'north_height', 'slope'].every((key) => Number.isFinite(roof[key])) ||
          roof.width < 0.25 ||
          roof.depth < 0.25,
      )
    )
      throw Error('Invalid roof geometry.');
    if (
      f.roofs !== undefined &&
      (!Array.isArray(f.roofs) ||
        f.roofs.length > MAX_EXTRA_ROOFS ||
        new Set(f.roofs.map((roof) => roof.id)).size !== f.roofs.length ||
        f.roofs.some((roof) => typeof roof.id !== 'string' || !roof.id || roof.id === 'roof'))
    )
      throw Error('Invalid or duplicate roof ID.');
    if (
      f.walls.some(
        (wall) =>
          wall.full_height !== undefined &&
          !(Number.isFinite(wall.full_height) && wall.full_height >= 0.2 && wall.full_height <= 12),
      )
    )
      throw Error('Invalid wall height.');
    if (
      f.id === 'house' ||
      typeof f.name !== 'string' ||
      !Number.isFinite(f.elevation) ||
      !Array.isArray(f.footprint) ||
      f.footprint.length < 3 ||
      !f.footprint.every((p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))
    ) {
      throw Error('A floor needs a valid footprint and elevation.');
    }
  }
  return model;
}

function updateFootprint(floor) {
  if (!floor.editor_generated) return;
  const points = [
    ...floor.walls.flatMap((w) => [startOf(w), w.to]),
    ...floor.rooms.flatMap((r) => r.polygon || rectangle(r.rect)),
  ];
  if (!points.length) return;
  const [x, z, w, d] = boxFor(points);
  floor.width = Math.max(1, w);
  floor.depth = Math.max(1, d);
  const polygon = floor.rooms.length === 1 ? floor.rooms[0].polygon : null;
  floor.footprint =
    polygon && points.every((point) => areaContains({ polygon }, point))
      ? polygon.map((point) => [...point])
      : rectangle([x, z, floor.width, floor.depth]);
}

// Roofs of a floor: 'roof' is the main roof, other ids name additional roofs.
export function roofById(floor, roofId) {
  return roofId === 'roof' || roofId == null
    ? floor.roof
    : floor.roofs?.find((roof) => roof.id === roofId);
}

export function addExtraRoof(floor, center, width, depth) {
  if ((floor.roofs?.length || 0) >= MAX_EXTRA_ROOFS)
    throw Error('A floor can have up to 12 more roofs.');
  if (Math.min(width, depth) < 0.25 || Math.max(width, depth) > 200)
    throw Error('Invalid roof size.');
  const roof = {
    id: id('roof'),
    center: center.map(round),
    width: round(width),
    depth: round(depth),
    north_height: 2.6,
    slope: 0,
    type: 'flat',
    edge_height: true,
  };
  (floor.roofs ??= []).push(roof);
  return roof;
}

export function removeRoof(floor, roofId) {
  if (roofId === 'roof' || roofId == null) delete floor.roof;
  else if (floor.roofs) {
    floor.roofs = floor.roofs.filter((roof) => roof.id !== roofId);
    if (!floor.roofs.length) delete floor.roofs;
  }
}

export function addFloor(model) {
  if (model.floors.length >= 32) throw Error('A project can have up to 32 floors.');
  const next = freshFloor(
    'Floor ' + (model.floors.length + 1),
    Math.max(...model.floors.map((f) => f.elevation)) + 3,
  );
  model.floors.push(next);
  return next;
}

// Deleting a floor is undoable through the editor session. The house keeps at
// least one floor, and the default floor moves to a remaining one.
export function removeFloor(model, floorId) {
  const index = model.floors.findIndex((floor) => floor.id === floorId);
  if (index < 0) throw Error('This floor no longer exists.');
  if (model.floors.length < 2) throw Error('A house needs at least one floor.');
  model.floors.splice(index, 1);
  const neighbor = model.floors[Math.min(index, model.floors.length - 1)];
  if (!model.floors.some((floor) => floor.id === model.default_floor))
    model.default_floor = neighbor.id;
  return neighbor;
}

export function addWall(floor, a, b, glass = false) {
  const length = distance(a, b);
  if (length < 0.1) throw Error('The wall is too short.');
  // Leave existing collinear segments and their openings intact.
  const direction = b.map((v, i) => (v - a[i]) / length);
  const scalar = (p) => (p[0] - a[0]) * direction[0] + (p[1] - a[1]) * direction[1];
  const side = (p) => (p[0] - a[0]) * direction[1] - (p[1] - a[1]) * direction[0];
  const intervals = floor.walls
    .filter((w) => Math.abs(side(startOf(w))) < 0.0011 && Math.abs(side(w.to)) < 0.0011)
    .map((w) => [scalar(startOf(w)), scalar(w.to)].sort((x, y) => x - y))
    .filter(([low, high]) => high > 0 && low < length)
    .map(([low, high]) => [Math.max(0, low), Math.min(length, high)])
    .sort((x, y) => x[0] - y[0]);
  const at = (offset) => a.map((v, i) => round(v + offset * direction[i]));
  let cursor = 0,
    last;
  for (const [low, high] of [...intervals, [length, length]]) {
    if (low - cursor >= 0.1) {
      last = {
        id: id('wall'),
        from_: at(cursor),
        to: at(low),
        height: 1.15,
        thickness: glass ? 0.08 : 0.14,
        ...(glass ? { glass_partition: true } : {}),
      };
      floor.walls.push(last);
    }
    cursor = Math.max(cursor, high);
  }
  updateFootprint(floor);
  return last;
}

export function addRoom(floor, a, b) {
  const rect = boxFor([a, b]);
  if (Math.min(...rect.slice(2)) < 0.5) throw Error('A room must be at least 0.5 m wide and deep.');
  return buildRoom(floor, rectangle(rect), rect);
}

export function addPolygonRoom(floor, corners) {
  validateAreaPolygon(corners);
  const rect = boxFor(corners);
  if (Math.min(...rect.slice(2)) < 0.5) throw Error('A room must be at least 0.5 m wide and deep.');
  return buildRoom(floor, corners, rect, true);
}

function buildRoom(floor, corners, rect, freeform = false) {
  const room = {
    id: id('room'),
    name: 'Room ' + (floor.rooms.length + 1),
    rect,
    material: 'wood',
    editor_generated: true,
  };
  if (freeform) room.polygon = corners.map((point) => [...point]);
  floor.rooms.push(room);
  for (let i = 0; i < corners.length; i++)
    addWall(floor, corners[i], corners[(i + 1) % corners.length]);
  return room;
}

const along = (start, end, t) =>
  start.map((coordinate, i) => coordinate + (end[i] - coordinate) * t);

function segmentRatio(point, start, end) {
  const length = distance(start, end);
  if (length < 0.0001) return null;
  const t =
    ((point[0] - start[0]) * (end[0] - start[0]) + (point[1] - start[1]) * (end[1] - start[1])) /
    length ** 2;
  return t >= -1e-7 && t <= 1 + 1e-7 && distance(point, along(start, end, t)) < 0.0011
    ? Math.max(0, Math.min(1, t))
    : null;
}

function roomOutline(room) {
  return room.polygon || rectangle(room.rect);
}

function boundarySpans(start, end, polygon) {
  const length = distance(start, end);
  const unit = end.map((n, i) => (n - start[i]) / length);
  const offset = ([x, z]) => (x - start[0]) * unit[0] + (z - start[1]) * unit[1];
  const gap = ([x, z]) => Math.abs((x - start[0]) * unit[1] - (z - start[1]) * unit[0]);
  const spans = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    if (gap(a) >= 0.0011 || gap(b) >= 0.0011) continue;
    const [first, last] = [offset(a), offset(b)].sort((x, y) => x - y);
    const low = Math.max(0, first), high = Math.min(length, last);
    if (high - low > 0.0011) spans.push([low, high]);
  }
  const joined = [];
  for (const [low, high] of spans.sort((a, b) => a[0] - b[0])) {
    const last = joined.at(-1);
    if (last && low - last[1] < 0.0011) last[1] = Math.max(last[1], high);
    else joined.push([low, high]);
  }
  return joined;
}

function matchesBoundary(start, end, polygon) {
  const spans = boundarySpans(start, end, polygon);
  return spans.length === 1 && spans[0][0] < 0.0011 &&
    distance(start, end) - spans[0][1] < 0.0011;
}

function roomContainsWall(start, end, polygon) {
  const side = (a, b, p) =>
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  const across = (a, b, p, q) => side(a, b, p) * side(a, b, q) < -1e-9;
  if (![start, along(start, end, 0.5), end].every((point) => areaContains({ polygon }, point)))
    return false;
  return polygon.every((a, i) => {
    const b = polygon[(i + 1) % polygon.length];
    return !across(a, b, start, end) || !across(start, end, a, b);
  });
}

export function moveRoom(floor, room, delta) {
  if (delta.every((n) => Math.abs(n) < 1e-9)) return;
  const polygon = roomOutline(room);
  const neighbors = floor.rooms.filter((item) => item !== room).map(roomOutline);
  const translated = (point) => point.map((n, i) => {
    const coordinate = n + delta[i];
    if (!Number.isFinite(coordinate) || Math.abs(coordinate) > 500)
      throw Error('The room is outside the allowed coordinates.');
    return coordinate;
  });
  const ownsPoint = (item, point) => item.room
    ? item.room === room.id
    : areaContains({ polygon }, point) &&
      !neighbors.some((other) => areaContains({ polygon: other }, point));
  const newOutline = polygon.map(translated);
  const newRect = [...translated(room.rect.slice(0, 2)), ...room.rect.slice(2)];
  const linkedOpenings = new Map();
  for (const opening of floor.openings) {
    if (!linkedOpenings.has(opening.wall)) linkedOpenings.set(opening.wall, []);
    linkedOpenings.get(opening.wall).push(opening);
  }
  const stationary = [], moving = [];
  for (const wall of floor.walls) {
    const start = startOf(wall), end = wall.to, length = distance(start, end);
    const spans = boundarySpans(start, end, polygon);
    const contained = roomContainsWall(start, end, polygon);
    if (!contained && !spans.length) {
      stationary.push(wall);
      continue;
    }
    const shared = neighbors.some((other) => boundarySpans(start, end, other).length > 0 ||
      roomContainsWall(start, end, other));
    const key = wall.from_ ? 'from_' : 'from';
    const openings = linkedOpenings.get(wall.id) || [];
    if (!shared && contained) {
      moving.push({ wall: { ...wall, [key]: translated(start), to: translated(end) }, openings });
      continue;
    }
    stationary.push(wall);
    // Keep the original axis and unassigned openings on a stationary shared wall.
    for (const [low, high] of spans) {
      if (high - low < 0.05) continue;
      const copy = {
        ...wall,
        id: id('wall'),
        [key]: translated(along(start, end, low / length)),
        to: translated(along(start, end, high / length)),
      };
      const ownOpenings = openings.filter((opening) => opening.room === room.id &&
        opening.offset - opening.width / 2 >= low - 0.0011 &&
        opening.offset + opening.width / 2 <= high + 0.0011);
      moving.push({ wall: copy, openings: ownOpenings, offset: low, sourceId: wall.id });
    }
  }
  const exterior = floor.exterior_walls && new Set(floor.exterior_walls);
  const updates = new Map();
  for (const entry of moving) {
    const { wall, openings, offset = 0, sourceId } = entry;
    // Rooms can meet at the same wall. Reuse equivalent geometry when doing so preserves
    // opening placement and the direction needed for door swings and blind offsets.
    const existing = stationary.find((other) => {
      if (openings.length && !same(startOf(wall), startOf(other))) return false;
      const matching = (same(startOf(wall), startOf(other)) && same(wall.to, other.to)) ||
        (same(startOf(wall), other.to) && same(wall.to, startOf(other)));
      if (!matching) return false;
      const props = ['height', 'thickness', 'glass_partition', 'color', 'continuous_finish', 'name'];
      if (props.some((key) => wall[key] !== other[key])) return false;
      return !openings.length || !linkedOpenings.get(other.id)?.length;
    });
    const wallId = existing?.id || wall.id;
    if (!existing) stationary.push(wall);
    if (exterior?.has(sourceId || wall.id)) exterior.add(wallId);
    if (existing) exterior?.delete(wall.id);
    for (const opening of openings) {
      if (opening.wall === wallId && !offset) continue;
      updates.set(opening, { wall: wallId, offset: opening.offset - offset });
    }
    if (openings.length) linkedOpenings.set(wallId, openings);
  }

  const items = [...floor.furniture, ...floor.markers]
    .filter((item) => ownsPoint(item, item.position))
    .map((item) => [item, { position: translated(item.position) }]);
  // What rests on moved furniture goes along once, even if the room does not own it.
  const carried = new Set(items.map(([item]) => item));
  for (const [piece] of items)
    if (floor.furniture.includes(piece))
      for (const object of restingOn(floor, piece))
        if (!carried.has(object)) {
          carried.add(object);
          items.push([object, { position: translated(object.position) }]);
        }
  for (const stair of floor.stairs) {
    const [x, z, width, depth] = stair.rect;
    if (stair.exterior && stair.room !== room.id) continue;
    if (!ownsPoint(stair, [x + width / 2, z + depth / 2])) continue;
    const rect = [...translated([x, z]), width, depth];
    const dimensions = Number.isFinite(stair.enclosed_max_x)
      ? { rect, enclosed_max_x: stair.enclosed_max_x + delta[0] }
      : { rect };
    items.push([stair, dimensions]);
  }
  const followsRoom = !floor.editor_generated && !neighbors.length &&
    floor.footprint.every((a, i, points) => matchesBoundary(a, points[(i + 1) % points.length], polygon)) &&
    polygon.every((a, i) => matchesBoundary(a, polygon[(i + 1) % polygon.length], floor.footprint));
  const remaining = new Map(stationary.map((wall) => [wall.id, wall]));
  const walls = [
    ...floor.walls.map((wall) => {
      const next = remaining.get(wall.id);
      remaining.delete(wall.id);
      return next;
    }).filter(Boolean),
    ...remaining.values(),
  ];
  const newRoom = { ...room, rect: newRect, ...(room.polygon ? { polygon: newOutline } : {}) };
  const nextFloor = {
    ...floor,
    footprint: followsRoom ? floor.footprint.map(translated) : floor.footprint,
    rooms: floor.rooms.map((other) => other === room ? newRoom : other),
    walls,
  };
  updateFootprint(nextFloor);
  if (nextFloor.width > 200 || nextFloor.depth > 200 ||
    nextFloor.footprint.some((point) => point.some((n) => Math.abs(n) > 500)))
    throw Error('The room move would put the floor outside the allowed dimensions.');

  Object.assign(room, newRoom);
  const { footprint, width, depth } = nextFloor;
  Object.assign(floor, { footprint, width, depth, walls });
  if (exterior) floor.exterior_walls = [...exterior];
  for (const [opening, values] of updates) Object.assign(opening, values);
  for (const [item, values] of items) Object.assign(item, values);
}

export function wallDimensions(wall) {
  const start = startOf(wall),
    dx = wall.to[0] - start[0],
    dz = wall.to[1] - start[1];
  return { length: Math.hypot(dx, dz), angle: (Math.atan2(dz, dx) * 180) / Math.PI };
}

export function setWallDimensions(floor, wall, length, angle) {
  if (!Number.isFinite(length) || length < 0.1 || length > 200)
    throw Error('Enter a wall length between 0.1 and 200 m.');
  if (!Number.isFinite(angle) || Math.abs(angle) > 360)
    throw Error('Enter an angle between −360° and 360°.');
  const [x, z] = startOf(wall),
    radians = (angle * Math.PI) / 180;
  setWallPoint(floor, wall, 'to', [
    round(x + length * Math.cos(radians)),
    round(z + length * Math.sin(radians)),
  ]);
}

export function setWallPoint(floor, wall, key, point) {
  if (point.some((n) => !Number.isFinite(n) || Math.abs(n) > 500))
    throw Error('Invalid wall coordinates.');
  const start = startOf(wall),
    end = wall.to;
  const nextStart = key === 'to' ? start : point,
    nextEnd = key === 'to' ? point : end;
  const moved = (p) => {
    const ratio = segmentRatio(p, start, end);
    return ratio === null ? p : along(nextStart, nextEnd, ratio).map(round);
  };
  for (const adjacent of floor.walls) {
    const oldStart = startOf(adjacent),
      oldEnd = adjacent.to;
    const newStart = moved(oldStart),
      newEnd = moved(oldEnd);
    if (same(oldStart, newStart) && same(oldEnd, newEnd)) continue;
    const oldLength = distance(oldStart, oldEnd),
      newLength = distance(newStart, newEnd);
    if (newLength < 0.05) throw Error('The wall is too short.');
    adjacent[adjacent.from_ ? 'from_' : 'from'] = newStart;
    adjacent.to = newEnd;
    for (const opening of floor.openings.filter((item) => item.wall === adjacent.id)) {
      if (opening.width > newLength + 0.002) throw Error('The wall is too short for this opening.');
      opening.offset = round(
        Math.max(
          opening.width / 2,
          Math.min(newLength - opening.width / 2, (opening.offset * newLength) / oldLength),
        ),
      );
    }
  }
  for (const room of floor.rooms.filter((item) => item.editor_generated)) {
    const before = room.polygon || rectangle(room.rect),
      polygon = before.map(moved);
    if (polygon.every((p, i) => same(p, before[i]))) continue;
    validateAreaPolygon(polygon);
    room.rect = boxFor(polygon);
    if (room.polygon || !polygon.every((p, i) => same(p, rectangle(room.rect)[i])))
      room.polygon = polygon;
  }
  updateFootprint(floor);
}

export function splitWall(floor, wall, offset) {
  const { length } = wallDimensions(wall);
  if (!Number.isFinite(offset) || offset < 0.1 || length - offset < 0.1)
    throw Error('Leave at least 0.1 m of wall on both sides.');
  const start = startOf(wall),
    end = wall.to;
  const { second, point } = cutWall(floor, wall, offset);
  for (const room of floor.rooms.filter((item) => item.editor_generated)) {
    const polygon = room.polygon || rectangle(room.rect);
    const edge = polygon.findIndex((a, i) => {
      const b = polygon[(i + 1) % polygon.length];
      if (
        segmentRatio(a, start, end) === null &&
        segmentRatio(b, start, end) === null &&
        segmentRatio(start, a, b) === null &&
        segmentRatio(end, a, b) === null
      )
        return false;
      const ratio = segmentRatio(point, a, b);
      return ratio !== null && ratio > 1e-6 && ratio < 1 - 1e-6;
    });
    if (edge >= 0)
      room.polygon = [...polygon.slice(0, edge + 1), [...point], ...polygon.slice(edge + 1)];
  }
  updateFootprint(floor);
  return second;
}

// Split a wall in two without changing any room outline.
function cutWall(floor, wall, offset) {
  const length = wallDimensions(wall).length;
  const openings = floor.openings.filter((item) => item.wall === wall.id);
  if (
    openings.some(
      (item) =>
        offset > item.offset - item.width / 2 + 0.002 &&
        offset < item.offset + item.width / 2 - 0.002,
    )
  )
    throw Error('Choose a split point outside doors and windows.');
  const start = startOf(wall),
    end = wall.to,
    point = along(start, end, offset / length).map(round);
  const second = { ...structuredClone(wall), id: id('wall'), to: [...end] };
  second[second.from_ ? 'from_' : 'from'] = point;
  wall.to = point;
  floor.walls.splice(floor.walls.indexOf(wall) + 1, 0, second);
  for (const opening of openings.filter((item) => item.offset > offset)) {
    opening.wall = second.id;
    opening.offset = round(opening.offset - offset);
  }
  if (floor.exterior_walls?.includes(wall.id)) floor.exterior_walls.push(second.id);
  return { second, point };
}

const onLine = (point, a, b) => {
  const length = distance(a, b);
  return (
    length > 0.0001 &&
    Math.abs((point[0] - a[0]) * (b[1] - a[1]) - (point[1] - a[1]) * (b[0] - a[0])) / length <
      0.0011
  );
};

function lineIntersection(p, q, a, b) {
  const r = [q[0] - p[0], q[1] - p[1]],
    s = [b[0] - a[0], b[1] - a[1]],
    denominator = r[0] * s[1] - r[1] * s[0];
  if (Math.abs(denominator) < 1e-9) return null;
  const t = ((a[0] - p[0]) * s[1] - (a[1] - p[1]) * s[0]) / denominator;
  return [p[0] + r[0] * t, p[1] + r[1] * t];
}

// Resize or reshape a room by giving every corner a new position (same corner
// count). The room's own walls follow the new outline and walls that end on a
// moved edge stay attached. A wall shared with another room stays for that
// room and this room gets its own copy, so a resize never reshapes a neighbor.
// Doors and windows keep their place along a wall that is only lengthened or
// shortened, and keep their relative place on a wall that moves.
export function reshapeRoom(floor, room, outline) {
  const before = roomOutline(room),
    count = before.length;
  if (!Array.isArray(outline) || outline.length !== count) throw Error('Invalid room outline.');
  const next = outline.map((point) =>
    point.map((n) => {
      if (!Number.isFinite(n) || Math.abs(n) > 500)
        throw Error('The room is outside the allowed coordinates.');
      return round(n);
    }),
  );
  if (next.every((point, i) => same(point, before[i]))) return;
  validateAreaPolygon(next);
  const rect = boxFor(next);
  if (Math.min(rect[2], rect[3]) < 0.5)
    throw Error('A room must be at least 0.5 m wide and deep.');
  const neighbors = floor.rooms.filter((item) => item !== room).map(roomOutline);
  const edges = before
    .map((a, i) => {
      const b = before[(i + 1) % count],
        c = next[i],
        d = next[(i + 1) % count];
      return { a, b, c, d, changed: !same(a, c) || !same(b, d), collinear: onLine(c, a, b) && onLine(d, a, b) };
    })
    .filter((edge) => edge.changed);
  // Split walls that run on past a moving corner, so each piece lies on one edge.
  for (const { a, b } of edges)
    for (const corner of [a, b])
      for (const wall of [...floor.walls]) {
        const start = startOf(wall),
          end = wall.to;
        if (!onLine(start, a, b) || !onLine(end, a, b)) continue;
        const ratio = segmentRatio(corner, start, end);
        if (ratio === null || ratio < 1e-6 || ratio > 1 - 1e-6) continue;
        const length = distance(start, end);
        if (ratio * length < 0.05 || length - ratio * length < 0.05) continue;
        try {
          cutWall(floor, wall, ratio * length);
        } catch {
          throw Error('Move the door or window at this room corner first.');
        }
      }
  const original = new Map(floor.walls.map((wall) => [wall, [startOf(wall), wall.to]]));
  const onEdge = (point, edge) => segmentRatio(point, edge.a, edge.b) !== null;
  const isShared = ([start, end]) =>
    neighbors.some((polygon) => boundarySpans(start, end, polygon).length > 0);
  const pieces = new Map(edges.map((edge) => [edge, []]));
  for (const wall of floor.walls) {
    const [start, end] = original.get(wall);
    const edge = edges.find((item) => onEdge(start, item) && onEdge(end, item));
    if (edge) pieces.get(edge).push(wall);
  }
  const exterior = floor.exterior_walls && new Set(floor.exterior_walls);
  const added = [],
    removed = new Set(),
    updates = new Map();
  const keyOf = (wall) => (wall.from_ ? 'from_' : 'from');
  const openingsOf = (wall) => floor.openings.filter((opening) => opening.wall === wall.id);
  // Doors and windows keep their absolute place on a wall that only changes
  // length; on a wall that moves they keep their relative place.
  const placeOpenings = (wall, [oldStart, oldEnd], [newStart, newEnd], openings, relative) => {
    const oldLength = distance(oldStart, oldEnd),
      newLength = distance(newStart, newEnd);
    for (const opening of openings) {
      let offset;
      if (relative) offset = (opening.offset * newLength) / oldLength;
      else {
        const center = along(oldStart, oldEnd, opening.offset / oldLength);
        offset =
          ((center[0] - newStart[0]) * (newEnd[0] - newStart[0]) +
            (center[1] - newStart[1]) * (newEnd[1] - newStart[1])) /
          newLength;
      }
      if (offset - opening.width / 2 < -0.003 || offset + opening.width / 2 > newLength + 0.003)
        throw Error('A door or window would no longer fit in its wall.');
      updates.set(opening, {
        wall: wall.id,
        offset: round(Math.max(opening.width / 2, Math.min(newLength - opening.width / 2, offset))),
      });
    }
  };
  const setEnds = (wall, start, end) => {
    if (distance(start, end) < 0.05) throw Error('The wall is too short.');
    wall[keyOf(wall)] = start.map(round);
    wall.to = end.map(round);
  };
  const copyWall = (wall, start, end) => {
    const copy = { ...structuredClone(wall), id: id('wall') };
    setEnds(copy, start, end);
    added.push(copy);
    if (exterior?.has(wall.id)) exterior.add(copy.id);
    return copy;
  };
  const own = new Set();
  for (const edge of edges) {
    const { a, b, c, d } = edge,
      list = pieces.get(edge);
    if (!list.length) continue;
    if (!edge.collinear) {
      const map = (point) => along(c, d, segmentRatio(point, a, b));
      for (const wall of list) {
        const ends = original.get(wall),
          moved = ends.map(map);
        if (isShared(ends)) {
          const copy = copyWall(wall, ...moved);
          placeOpenings(copy, ends, moved, openingsOf(wall).filter((o) => o.room === room.id), true);
        } else {
          own.add(wall);
          setEnds(wall, ...moved);
          placeOpenings(wall, ends, moved, openingsOf(wall), true);
        }
      }
      continue;
    }
    // The edge stays on its line and only gets longer or shorter.
    const length = distance(a, b),
      unit = [(b[0] - a[0]) / length, (b[1] - a[1]) / length],
      position = (point) => (point[0] - a[0]) * unit[0] + (point[1] - a[1]) * unit[1],
      at = (t) => [a[0] + unit[0] * t, a[1] + unit[1] * t];
    const low = position(c),
      high = position(d);
    if (high - low < 0.05) throw Error('Invalid room outline.');
    const clip = (t) =>
      Math.abs(t) < 0.0011 ? low : Math.abs(t - length) < 0.0011 ? high : Math.min(high, Math.max(low, t));
    for (const wall of list) {
      const ends = original.get(wall);
      if (isShared(ends)) continue;
      own.add(wall);
      const span = ends.map((point) => clip(position(point)));
      if (Math.abs(span[1] - span[0]) < 0.05) {
        if (openingsOf(wall).length) throw Error('A door or window would no longer fit in its wall.');
        removed.add(wall);
        continue;
      }
      const moved = span.map(at);
      setEnds(wall, ...moved);
      placeOpenings(wall, ends, moved, openingsOf(wall), false);
    }
    // Close the gap when the edge grows past a corner whose wall stays.
    for (const [corner, target, t] of [
      [a, c, low],
      [b, d, high],
    ]) {
      if (t >= -0.0011 && t <= length + 0.0011) continue;
      const touching = list.filter((wall) => original.get(wall).some((point) => same(point, corner)));
      if (!touching.length || touching.some((wall) => own.has(wall))) continue;
      copyWall(touching[0], corner, target);
    }
  }
  // Walls that end on a moved edge stay attached and stay straight.
  for (const wall of floor.walls) {
    if (own.has(wall) || removed.has(wall) || pieces.size === 0) continue;
    if ([...pieces.values()].some((list) => list.includes(wall))) continue;
    const ends = original.get(wall),
      moved = [...ends];
    ends.forEach((point, i) => {
      const other = ends[1 - i];
      for (const edge of edges) {
        const piece = pieces
          .get(edge)
          .find((item) => own.has(item) && segmentRatio(point, ...original.get(item)) !== null);
        if (!piece) continue;
        if (!edge.collinear) {
          const hit = lineIntersection(point, other, edge.c, edge.d);
          if (hit && segmentRatio(hit, edge.c, edge.d) !== null) moved[i] = hit;
        } else if (same(point, edge.a) || same(point, edge.b)) {
          const target = same(point, edge.a) ? edge.c : edge.d;
          if (onLine(target, point, other)) moved[i] = target;
        }
        break;
      }
    });
    if (moved.every((point, i) => same(point, ends[i]))) continue;
    const before = [ends[1][0] - ends[0][0], ends[1][1] - ends[0][1]],
      after = [moved[1][0] - moved[0][0], moved[1][1] - moved[0][1]];
    if (before[0] * after[0] + before[1] * after[1] <= 0 || distance(...moved) < 0.05) {
      if (openingsOf(wall).length) throw Error('A door or window is in the way of this change.');
      removed.add(wall);
      continue;
    }
    setEnds(wall, ...moved);
    placeOpenings(wall, ends, moved, openingsOf(wall), false);
  }
  floor.walls = [...floor.walls.filter((wall) => !removed.has(wall)), ...added];
  if (exterior) {
    for (const wall of removed) exterior.delete(wall.id);
    floor.exterior_walls = [...exterior];
  }
  for (const [opening, values] of updates) Object.assign(opening, values);
  room.rect = rect;
  if (room.polygon || !next.every((point, i) => same(point, rectangle(rect)[i])))
    room.polygon = next;
  updateFootprint(floor);
}

export function saveWallOpening(floor, wall, values, openingId) {
  const existing = floor.openings.find((item) => item.id === openingId && item.wall === wall.id);
  const kind = existing?.kind || values.kind;
  if (!['door', 'window', 'sliding', 'garage'].includes(kind))
    throw Error('Choose an opening type.');
  const { offset, width, height } = values,
    sill = kind === 'window' ? values.sill : 0;
  if (
    ![offset, width, height, sill].every(Number.isFinite) ||
    width <= 0.12 ||
    width > 30 ||
    height < 0.15 ||
    height > 6 ||
    sill < 0 ||
    sill > 6
  )
    throw Error('Enter valid opening dimensions.');
  const length = wallDimensions(wall).length;
  if (offset - width / 2 < -0.001 || offset + width / 2 > length + 0.001)
    throw Error('The opening must fit inside the wall.');
  const item = existing || { id: id('opening'), wall: wall.id, kind };
  Object.assign(item, { offset, width, height, sill });
  if (!existing) floor.openings.push(item);
  return item;
}

// The look of an opening's covers. 'auto' (or nothing) removes the field, so
// projects that never chose a look stay unchanged.
export function setCoverStyle(opening, value) {
  if (!COVER_STYLES.includes(value || 'auto')) throw Error('Choose a cover look.');
  if (!value || value === 'auto') delete opening.cover_style;
  else opening.cover_style = value;
}

export function placeOpening(floor, point, kind, opening) {
  const hit = nearestWall(floor, point);
  if (!hit || hit.gap > 1) throw Error('Choose a point along a wall.');
  const item = opening || {
    id: id('opening'),
    kind,
    width: kind === 'sliding' ? 2.25 : kind === 'window' ? 1.1 : 0.9,
    height: kind === 'window' ? 1.1 : 2.05,
    sill: kind === 'window' ? 0.85 : 0,
  };
  if (hit.length < item.width) throw Error('The wall is too short for this opening.');
  item.wall = hit.wall.id;
  item.offset = round(Math.max(item.width / 2, Math.min(hit.length - item.width / 2, hit.offset)));
  if (!opening) floor.openings.push(item);
  return item;
}

export function placeItem(floor, point, tool, selection) {
  if (['window', 'door', 'sliding'].includes(tool))
    return ['openings', placeOpening(floor, point, tool)];
  if (tool === 'stair') {
    const next = {
      id: id('stair'),
      rect: [point[0] - 1, point[1] - 1.5, 2, 3],
      rise: 3,
      rotation: 0,
    };
    floor.stairs.push(next);
    return ['stairs', next];
  }
  if (tool === 'furniture') {
    const { kind, asset, label, size, height } = selection || { kind: 'chair' };
    const item = {
      id: id('furniture'),
      kind,
      position: point,
      size: size || FURNITURE[kind].slice(1),
      rotation: 0,
    };
    if (asset) Object.assign(item, { asset, name: label, height });
    setSurface(floor, item);
    floor.furniture.push(item);
    return ['furniture', item];
  }
  if (tool === 'device') {
    if (!selection) throw Error('Choose a Home Assistant entity first.');
    const domain = selection.split('.')[0];
    const item = {
      id: id('device'),
      kind:
        {
          light: 'light',
          climate: 'climate',
          cover: 'cover',
          binary_sensor: 'contact',
          media_player: 'media',
        }[domain] || 'switch',
      entity: selection,
      position: point,
    };
    assignRoom(floor, item);
    setSurface(floor, item);
    floor.markers.push(item);
    return ['markers', item];
  }
  throw Error('Unknown tool.');
}

export function setSurface(floor, item) {
  const height = surfaceLevel(floor, item.position);
  if (Number.isFinite(height)) item.base_height = height;
  else delete item.base_height;
}

// Built-in furniture without its own height: the surface you put things on and
// the full model height, both in metres above the floor, as home-scene draws them.
const FURNITURE_TOP = {
  table: [0.765, 0.765],
  desk: [0.765, 1.06],
  sofa: [0.445, 0.705],
  bed: [0.54, 0.78],
  cabinet: [1, 1],
  chair: [0.48, 0.95],
  stool: [0.765, 0.765],
  kitchen: [0.86, 0.882],
  toilet: [0.48, 0.644],
  bathtub: [0.535, 0.733],
  shower: [0.1, 1.825],
  sink: [0.73, 0.958],
  car: [1.143, 1.143],
  tv: [0.97, 0.97],
  washer: [0.85, 0.85],
};

// Height of a piece's top above the floor it stands on, in metres.
export function furnitureTop(item) {
  const own = Number.isFinite(item.height) && item.height > 0 ? item.height : null;
  let top;
  if (item.asset) top = own ?? 0.8;
  else {
    const [surface, full] = FURNITURE_TOP[item.kind] || [0.8, 0.8];
    top = own ? (own * surface) / full : surface;
  }
  return (Number.isFinite(item.elevation) ? item.elevation : 0) + top;
}

// Whether a point lies on the rotated footprint of a piece of furniture.
// Rotation follows the plan and the 3D scene: rotate(-rotation) around the centre.
export function footprintContains(item, point, margin = 0.0005) {
  const [cx, cz] = item.position,
    [w, d] = item.size,
    angle = ((item.rotation || 0) * Math.PI) / 180,
    dx = point[0] - cx,
    dz = point[1] - cz,
    x = dx * Math.cos(angle) - dz * Math.sin(angle),
    z = dx * Math.sin(angle) + dz * Math.cos(angle);
  return Math.abs(x) <= w / 2 + margin && Math.abs(z) <= d / 2 + margin;
}

// The height above the floor that puts an object on the highest other piece of
// furniture under its position, or null when there is none. Pieces that stand on
// top of the selected piece itself do not count, so two never stack on each other.
export function stackElevation(floor, item) {
  const ground = (object) => groundHeight(floor, object),
    furniture = Array.isArray(item.size),
    top = furniture ? ground(item) + furnitureTop(item) : null;
  let best = null;
  for (const other of floor.furniture) {
    if (other === item || (furniture && other.id === item.id)) continue;
    if (!footprintContains(other, item.position)) continue;
    const bottom = ground(other) + (Number.isFinite(other.elevation) ? other.elevation : 0);
    if (furniture && Math.abs(bottom - top) < 0.0005 && footprintContains(item, other.position))
      continue;
    const surface = ground(other) + furnitureTop(other);
    if (best === null || surface > best) best = surface;
  }
  return best === null ? null : round(best - ground(item));
}

// Stores the height above the floor; no field means the object stands on it.
export function setElevation(item, value) {
  if (!Number.isFinite(value) || value < -10 || value > 50)
    throw Error('Enter a height between -10 m and 50 m.');
  const elevation = round(value);
  if (elevation) item.elevation = elevation;
  else delete item.elevation;
}

function assignRoom(floor, item) {
  const room = floor.rooms.find((candidate) =>
    areaContains({ polygon: candidate.polygon || rectangle(candidate.rect) }, item.position),
  );
  if (room) item.room = room.id;
  else if (item.room) delete item.room;
}

export function moveItem(floor, collection, item, point) {
  if (collection === 'openings') placeOpening(floor, point, item.kind, item);
  else if (collection === 'stairs') {
    item.rect[0] = point[0] - item.rect[2] / 2;
    item.rect[1] = point[1] - item.rect[3] / 2;
  } else {
    item.position = point;
    setSurface(floor, item);
    if (collection === 'markers') assignRoom(floor, item);
  }
}

// Objects resting on furniture. An object rests on a piece when it stands at
// the height of the piece's top (within 5 mm) and inside its footprint.
// What an object stands on: an outdoor surface, a raised or sunken room floor,
// or the storey floor. Without a floor only outdoor surfaces count.
const groundOf = (object, floor) =>
  floor ? groundHeight(floor, object) : Number.isFinite(object.base_height) ? object.base_height : 0;
export function restsOn(object, piece, floor) {
  if (object === piece || (object.id && object.id === piece.id)) return false;
  if (!Number.isFinite(object.elevation) || !Array.isArray(object.position)) return false;
  const bottom = groundOf(object, floor) + object.elevation,
    top = groundOf(piece, floor) + furnitureTop(piece);
  return Math.abs(bottom - top) <= 0.005 && footprintContains(piece, object.position);
}
export const restingOn = (floor, piece) =>
  [...floor.furniture, ...floor.markers].filter((object) => restsOn(object, piece, floor));

const setHeight = (object, elevation) => {
  const value = round(elevation);
  if (value) object.elevation = value;
  else delete object.elevation;
};
// Puts an object on the furniture under it, or on the floor.
function settle(floor, object) {
  setHeight(object, stackElevation(floor, object) ?? 0);
}

// Call before changing a piece of furniture. The returned function, called
// after the change, carries what rests on the piece along (turned with it
// around its centre) and keeps it on the piece's top. Something no longer over
// the piece drops onto the furniture below or the floor. Stacks follow too.
export function keepResting(floor, piece, seen = new Set([piece])) {
  const center = [...piece.position],
    turn = piece.rotation || 0;
  const followers = restingOn(floor, piece)
    .filter((object) => !seen.has(object) && seen.add(object))
    .map((object) => [object, keepResting(floor, object, seen)]);
  return () => {
    const degrees = (piece.rotation || 0) - turn,
      angle = (degrees * Math.PI) / 180,
      cos = Math.cos(angle),
      sin = Math.sin(angle),
      [x, z] = piece.position;
    for (const [object, follow] of followers) {
      const dx = object.position[0] - center[0],
        dz = object.position[1] - center[1];
      // footprintContains turns the plan by +rotation into the piece's own
      // axes; a turned piece takes its load the opposite way.
      const position = degrees
        ? [x + dx * cos + dz * sin, z - dx * sin + dz * cos]
        : [x + dx, z + dz];
      if (position.some((n, i) => Math.abs(n - object.position[i]) > 1e-9)) {
        object.position = position.map(round);
        setSurface(floor, object);
        if (floor.markers.includes(object)) assignRoom(floor, object);
      }
      if (degrees && Array.isArray(object.size)) {
        const rotation = ((((object.rotation || 0) + degrees + 180) % 360) + 360) % 360 - 180;
        object.rotation = round(rotation === -180 ? 180 : rotation);
      }
      if (footprintContains(piece, object.position))
        setHeight(object, groundOf(piece, floor) + furnitureTop(piece) - groundOf(object, floor));
      else settle(floor, object);
      follow();
    }
  };
}

// Moves furniture or a device. What rests on a moved piece goes along; a moved
// object that rested on furniture lands on the furniture under its new spot,
// or on the floor. An object raised by hand keeps its height.
export function moveResting(floor, collection, item, point) {
  if (!['furniture', 'markers'].includes(collection)) return moveItem(floor, collection, item, point);
  const resting = floor.furniture.some((piece) => restsOn(item, piece, floor)),
    follow = collection === 'furniture' ? keepResting(floor, item) : () => {};
  moveItem(floor, collection, item, point);
  if (resting) settle(floor, item);
  follow();
}

// Deletes a piece of furniture. What rested on it goes onto the furniture
// below, or the floor.
export function removeFurniture(floor, piece) {
  const followers = restingOn(floor, piece).map((object) => [object, keepResting(floor, object)]);
  floor.furniture = floor.furniture.filter((item) => item.id !== piece.id);
  for (const [object, follow] of followers) {
    settle(floor, object);
    follow();
  }
}

// Raises or lowers a room's floor. Everything in the room stands on the new
// floor, since heights above the floor are relative to it; what rests on a
// piece of furniture stays on it, even when the piece stands in another room.
export function setRoomElevation(floor, room, value) {
  const [low, high] = ROOM_ELEVATION;
  if (!Number.isFinite(value) || value < low || value > high)
    throw Error('Choose a floor height from -1.5 to 3 m.');
  const seen = new Set(),
    pieces = floor.furniture.filter(
      (piece) => !floor.furniture.some((other) => restsOn(piece, other, floor)),
    ),
    follow = pieces.map((piece) => (seen.add(piece), keepResting(floor, piece, seen)));
  const elevation = round(value);
  if (elevation) room.elevation = elevation;
  else delete room.elevation;
  for (const done of follow) done();
}

export class EditorSession {
  constructor(model) {
    this.model = readModel(model);
    this.base = this.model;
    this.undoStack = [];
    this.redoStack = [];
  }
  get dirty() {
    return this.model !== this.base;
  }
  change(edit) {
    const draft = structuredClone(this.model);
    const result = edit(draft);
    draft.version = VERSION;
    validateModel(draft);
    this.undoStack.push(this.model);
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
    this.model = draft;
    return result;
  }
  undo() {
    if (this.undoStack.length) {
      this.redoStack.push(this.model);
      this.model = this.undoStack.pop();
    }
  }
  redo() {
    if (this.redoStack.length) {
      this.undoStack.push(this.model);
      this.model = this.redoStack.pop();
    }
  }
}

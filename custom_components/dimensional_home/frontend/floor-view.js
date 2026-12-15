// The dashboard's inside view uses saved choices plus per-device overrides.
// Each collection has its own key prefix because IDs can overlap.
import { FURNITURE } from './state-model.js';
import { areaSize, roomOutlinePoints } from './area-data.js';

export const floorViewKey = (kind, id) => kind + ':' + id;

// Rooms and areas lead the lists; furniture, stairs and walls are objects.
export const isFloorViewRegion = (item) => item.kind === 'room' || item.kind === 'area';

// The dashboard's Rooms list: every room and area, and only the objects that
// the editor leaves out or this device changed, so chairs and walls stay out of the way.
export function floorRoomsList(state, overrides = {}) {
  const regions = [],
    objects = [];
  for (const item of state?.items || [])
    if (isFloorViewRegion(item)) regions.push(item);
    else if (!item.saved || typeof overrides?.[item.key] === 'boolean') objects.push(item);
  return { regions, objects };
}

// Rooms (without stair rooms, which draw no floor) and the floor's areas,
// in the order the editor lists them.
export function floorViewItems(floor) {
  const rooms = (floor?.rooms || [])
    .filter((room) => room.material !== 'stairs')
    .map((room) => ({
      key: floorViewKey('room', room.id),
      kind: 'room',
      collection: 'rooms',
      label: 'Room',
      id: room.id,
      name: room.name,
      named: !!room.name,
      polygon: roomOutlinePoints(room),
      saved: !room.hide_in_floor_view,
    }));
  const seen = new Set(),
    areas = [];
  for (const area of [...(floor?.areas || []), ...(floor?.site?.surfaces || [])]) {
    if (seen.has(area.id) || !Array.isArray(area.polygon)) continue;
    seen.add(area.id);
    const outdoor = !!area.outdoor || (floor.site?.surfaces || []).includes(area);
    areas.push({
      key: floorViewKey('area', area.id),
      kind: 'area',
      collection: 'areas',
      label: outdoor ? 'Outdoor area' : 'Indoor area',
      id: area.id,
      name: area.name || (outdoor ? 'Outdoor area' : 'Indoor area'),
      named: !!area.name,
      outdoor,
      polygon: area.polygon,
      saved: !area.hide_in_floor_view,
    });
  }
  const items = [...rooms, ...areas];
  for (const [collection, kind, label] of [
    ['furniture', 'furniture', 'Furniture'],
    ['stairs', 'stair', 'Stairs'],
    ['walls', 'wall', 'Wall'],
  ]) {
    for (const [index, item] of (floor?.[collection] || []).entries()) {
      const title = kind === 'furniture' ? FURNITURE[item.kind]?.[0] : null;
      items.push({
        key: floorViewKey(kind, item.id),
        kind,
        collection,
        id: item.id,
        label,
        name: item.name || title || label,
        named: !!item.name,
        number: index + 1,
        saved: !item.hide_in_floor_view,
      });
    }
  }
  return items;
}

function distanceToSegment([x, z], [ax, az], [bx, bz]) {
  const dx = bx - ax,
    dz = bz - az,
    length = dx * dx + dz * dz,
    t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

// 2: well inside, 1: on the outline (within 2 cm), 0: outside.
export function containment(polygon, point) {
  const [x, z] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i],
      b = polygon[j];
    if (distanceToSegment(point, a, b) <= 0.02) return 1;
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0])
      inside = !inside;
  }
  return inside ? 2 : 0;
}

// The item a point belongs to: the smallest one that has the point well
// inside it. On an outline shared by several, a shown one wins.
function owner(entries, point) {
  let best = null;
  for (const entry of entries) {
    const level = containment(entry.polygon, point);
    if (level === 2 && (!best || best.level < 2 || entry.size < best.entry.size))
      best = { entry, level };
  }
  if (best) return best.entry;
  const edges = entries.filter((entry) => containment(entry.polygon, point) === 1);
  return edges.find((entry) => entry.shown) || edges[0] || null;
}

// Points just beside a wall on both sides, along its length.
export function wallSides(wall) {
  const a = wall.from_ || wall.from,
    b = wall.to,
    length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (!length) return [];
  const nx = -(b[1] - a[1]) / length,
    nz = (b[0] - a[0]) / length,
    reach = (wall.thickness || 0.14) / 2 + 0.08,
    points = [];
  for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
    const x = a[0] + (b[0] - a[0]) * t,
      z = a[1] + (b[1] - a[1]) * t;
    points.push([x + nx * reach, z + nz * reach], [x - nx * reach, z - nz * reach]);
  }
  return points;
}

// What the inside view of a floor hides. hiddenAt tells whether an object at a
// point is left out; walls lists the walls that border only hidden rooms or
// the outside.
export function floorViewState(floor, overrides = {}) {
  const items = floorViewItems(floor).map((item) => ({
    ...item,
    shown: typeof overrides?.[item.key] === 'boolean' ? overrides[item.key] : item.saved,
    size: item.polygon ? areaSize(item.polygon) : 0,
  }));
  const hidden = new Set(items.filter((item) => !item.shown).map((item) => item.key));
  const state = {
    items,
    hidden,
    walls: new Set(),
    isHidden: (key) => hidden.has(key),
    hiddenAt: () => false,
  };
  if (!hidden.size) return state;
  const regions = items.filter((item) => item.polygon);
  for (const wall of floor.walls || [])
    if (hidden.has(floorViewKey('wall', wall.id))) state.walls.add(wall.id);
  if (!regions.some((item) => !item.shown)) return state;
  state.hiddenAt = (point) => {
    if (!Array.isArray(point) || !point.every(Number.isFinite)) return false;
    const entry = owner(regions, point);
    return !!entry && !entry.shown;
  };
  const rooms = items.filter((item) => item.kind === 'room');
  if (rooms.some((room) => !room.shown))
    for (const wall of floor.walls || []) {
      const sides = wallSides(wall).map((point) => owner(rooms, point));
      if (sides.length && sides.some(Boolean) && sides.every((room) => !room || !room.shown))
        state.walls.add(wall.id);
    }
  return state;
}

// Overrides keep only what differs from the saved setting.
export function setOverride(floor, overrides, key, shown) {
  const item = floorViewItems(floor).find((entry) => entry.key === key),
    next = { ...overrides };
  if (!item || item.saved === shown) delete next[key];
  else next[key] = shown;
  return next;
}

// Drop overrides for items that no longer exist or match the saved setting.
export function cleanOverrides(floor, overrides) {
  const saved = new Map(floorViewItems(floor).map((item) => [item.key, item.saved])),
    next = {};
  for (const [key, shown] of Object.entries(overrides || {}))
    if (typeof shown === 'boolean' && saved.has(key) && saved.get(key) !== shown) next[key] = shown;
  return next;
}

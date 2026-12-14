import { addFloor, addRoom, placeItem, rectangle, boxFor } from './editor-model.js';
import { entityIds } from './state-model.js';
import { areaContains } from './area-data.js';
import { classifyEntity, validEntityId } from './entity-types.js';

export function setupChoices(model, registry, states = {}) {
  const linked = new Set(entityIds(model));
  const devices = new Map((registry.device || []).map((device) => [device.id, device]));
  const floors = new Map((registry.floor || []).map((floor) => [floor.floor_id, floor]));
  return (registry.area || [])
    .map((area) => {
      const existing = model.floors
        .flatMap((floor) => [...floor.rooms, ...(floor.areas || [])])
        .some((room) => room.ha_area === area.area_id);
      const entities = (registry.entity || [])
        .filter((entity) => {
          const device = devices.get(entity.device_id);
          const assigned = entity.area_id || device?.area_id;
          return (
            assigned === area.area_id &&
            !entity.disabled_by &&
            !entity.hidden_by &&
            !device?.disabled_by &&
            !entity.entity_category &&
            validEntityId(entity.entity_id) &&
            !linked.has(entity.entity_id) &&
            states[entity.entity_id]
          );
        })
        .map((entity) => ({
          ...classifyEntity(entity.entity_id, states[entity.entity_id], entity),
          id: entity.entity_id,
          name:
            states[entity.entity_id]?.attributes?.friendly_name ||
            entity.name ||
            entity.original_name ||
            entity.entity_id,
        }));
      const floor = floors.get(area.floor_id);
      return {
        id: area.area_id,
        name: area.name,
        existing,
        entities,
        floorId: floor?.floor_id || null,
        floorName: floor?.name || 'Unassigned floor',
        level: floor?.level,
      };
    })
    .sort(
      (a, b) =>
        (a.level ?? 0) - (b.level ?? 0) ||
        a.floorName.localeCompare(b.floorName) ||
        a.name.localeCompare(b.name),
    );
}

export function setupFloorGroups(registry, areas) {
  const groups = (registry.floor || []).map((floor) => ({
    floorId: floor.floor_id,
    floorName: floor.name,
    level: floor.level,
    rooms: areas.filter((area) => area.floorId === floor.floor_id),
  }));
  const unassigned = areas.filter((area) => !area.floorId);
  if (unassigned.length)
    groups.push({ floorId: null, floorName: 'Unassigned floor', rooms: unassigned });
  return groups.sort(
    (a, b) => (a.level ?? 0) - (b.level ?? 0) || a.floorName.localeCompare(b.floorName),
  );
}

function interiorPoints(room, count, occupied) {
  const rect = room.rect || boxFor(room.polygon),
    polygon = room.polygon || rectangle(rect);
  const used = new Set(occupied.map((point) => point.join(',')));
  for (let size = Math.max(8, Math.ceil(Math.sqrt(count))); size <= Math.max(128, count); size *= 2) {
    const points = [];
    for (let z = 1; z <= size; z++)
      for (let x = 1; x <= size; x++) {
        const point = [rect[0] + (rect[2] * x) / (size + 1), rect[1] + (rect[3] * z) / (size + 1)];
        if (!used.has(point.join(',')) && areaContains({ polygon }, point)) points.push(point);
        if (points.length === count) return points;
      }
  }
  throw Error('This area is too narrow for automatic device placement. Place devices manually.');
}

function ensureFloor(model, { floorId, floorName, level }) {
  const key = floorId || 'unassigned';
  const existing = model.floors.find((floor) => floor.ha_floor === key);
  if (existing) return existing;
  const placeholder = model.floors.find(
    (floor) =>
      !floor.ha_floor &&
      !floor.rooms.length &&
      !floor.walls.length &&
      !floor.markers.length &&
      !floor.furniture.length &&
      !floor.stairs.length &&
      !floor.areas?.length &&
      !floor.reference_image &&
      !floor.site &&
      !floor.roof &&
      !floor.roofs?.length,
  );
  const floor = placeholder || addFloor(model);
  floor.ha_floor = key;
  floor.name = floorName;
  const elevation = Number.isFinite(level) ? level * 3 : floor.elevation;
  if (!model.floors.some((other) => other !== floor && Math.abs(other.elevation - elevation) < 0.2))
    floor.elevation = elevation;
  return floor;
}

export function applySetup(model, areas, selected, floors = []) {
  const linked = new Set(entityIds(model));
  // Create the selected floors in registry order, including those with no areas.
  for (const floor of floors) ensureFloor(model, floor);
  for (const area of areas) {
    let floor = model.floors.find((f) =>
      [...f.rooms, ...(f.areas || [])].some((r) => r.ha_area === area.id),
    );
    let room = floor && [...floor.rooms, ...(floor.areas || [])].find((r) => r.ha_area === area.id);
    if (!room) {
      floor = ensureFloor(model, area);
      const right = Math.max(0, ...floor.walls.flatMap((w) => [(w.from_ || w.from)[0], w.to[0]]));
      room = addRoom(floor, [right + 1, 1], [right + 5, 5]);
      room.name = area.name;
      room.ha_area = area.id;
    }
    const entities = area.entities.filter(({ id }) => selected.has(id) && !linked.has(id));
    if (!entities.length) continue;
    const points = interiorPoints(room, entities.length, floor.markers.map((marker) => marker.position));
    for (const [index, entity] of entities.entries()) {
      if (linked.has(entity.id)) continue;
      const [, marker] = placeItem(floor, points[index], 'device', entity.id);
      const { kind, fixture, deviceClass } = entity.kind ? entity : classifyEntity(entity.id);
      marker.kind = kind;
      if (fixture) marker.fixture = fixture;
      if (deviceClass) marker.device_class = deviceClass;
      marker.room = room.id;
      linked.add(entity.id);
    }
  }
}

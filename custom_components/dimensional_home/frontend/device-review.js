import { areaContains, areasFor } from './area-data.js';
import { entityIds, locateModelEntity } from './state-model.js';
import { validEntityId } from './entity-types.js';

export function deviceReview(model, registry, states) {
  const linked = new Set(entityIds(model));
  const devices = new Map(registry.device.map((device) => [device.id, device]));
  const entities = new Map(registry.entity.map((entity) => [entity.entity_id, entity]));
  const haFloors = new Map(registry.floor.map((floor) => [floor.floor_id, floor.name]));
  const roomGroups = new Map();
  const areaGroups = new Map();
  const groups = [];
  const addGroup = (details) => {
    const group = { ...details, linked: [], unplaced: [], unavailable: [] };
    groups.push(group);
    return group;
  };

  for (const floor of model.floors) {
    const floorGroups = new Map();
    roomGroups.set(floor.id, floorGroups);
    for (const area of areasFor(floor, { rooms: true })) {
      const group = addGroup({
        name: area.name,
        floorId: floor.id,
        floorName: floor.name,
        area,
      });
      floorGroups.set(area.roomId || area.id, group);
      if (area.ha_area && !areaGroups.has(area.ha_area)) areaGroups.set(area.ha_area, group);
    }
  }
  for (const area of registry.area) {
    if (areaGroups.has(area.area_id)) continue;
    const floor = model.floors.find((floor) => floor.ha_floor === area.floor_id);
    areaGroups.set(area.area_id, addGroup({
      name: area.name,
      floorId: floor?.id,
      floorName: floor?.name || haFloors.get(area.floor_id),
      undrawn: true,
    }));
  }

  const outsideRoom = new Map();
  let noArea, house;
  const ids = new Set([...linked, ...entities.keys(), ...Object.keys(states)]);
  for (const id of ids) {
    const location = linked.has(id) && locateModelEntity(model, id);
    // entityIds adds sun.sun for daylight even when it has no explicit project link.
    const houseLink = linked.has(id) && (id !== 'sun.sun' || Object.entries(model.effects || {})
      .some(([key, value]) => key.endsWith('_entity') && value === id));
    const isLinked = Boolean(location || houseLink);
    const entity = entities.get(id);
    const device = devices.get(entity?.device_id);
    const placeable = id !== 'sun.sun' && validEntityId(id);
    if (!isLinked && (!placeable || entity?.disabled_by || entity?.hidden_by ||
        device?.disabled_by || entity?.entity_category)) continue;

    const state = states[id];
    const available = Boolean(state && !['unknown', 'unavailable'].includes(state.state));
    const row = {
      id, isLinked, available,
      name: state?.attributes?.friendly_name || entity?.name || entity?.original_name || id,
    };
    let group;
    if (location) {
      const floorGroups = roomGroups.get(location.floorId);
      group = floorGroups.get(location.roomId) || [...floorGroups.values()].find(({ area }) =>
        areaContains(area, location.position));
      if (!group) {
        group = outsideRoom.get(location.floorId);
        if (!group) {
          group = addGroup({ floorId: location.floorId, floorName: location.floorName });
          outsideRoom.set(location.floorId, group);
        }
      }
    } else if (isLinked) {
      house ??= addGroup({ house: true });
      group = house;
    } else {
      group = areaGroups.get(entity?.area_id || device?.area_id);
      if (!group) {
        noArea ??= addGroup({});
        group = noArea;
      }
    }
    group[!available ? 'unavailable' : isLinked ? 'linked' : 'unplaced'].push(row);
  }

  const statusKeys = ['linked', 'unplaced', 'unavailable'];
  const counts = { linked: 0, unplaced: 0, unavailable: 0 };
  for (const group of groups) {
    for (const status of statusKeys) {
      group[status].sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
      counts[status] += group[status].length;
    }
  }
  return { groups, counts };
}

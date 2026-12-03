import { readModel } from './editor-model.js';
import { entityIds } from './state-model.js';

const canonical = (value) => {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonical(value[key])]),
    );
  return value;
};
const signature = (item) =>
  JSON.stringify(
    canonical(Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'id'))),
  );

export function reviewImport(value) {
  const source = structuredClone(value?.model ?? value);
  if (!Array.isArray(source?.floors)) throw Error('Invalid house file.');
  const repaired = structuredClone(source);
  const repairs = [];
  for (const floor of repaired.floors) {
    if (!Array.isArray(floor.walls) || !Array.isArray(floor.openings))
      throw Error('Invalid house file.');
    const seenWalls = new Map(),
      remapped = new Map();
    floor.walls = floor.walls.filter((wall) => {
      const normalized = { ...wall, from_: wall.from_ || wall.from };
      delete normalized.from;
      const key = signature(normalized),
        existing = seenWalls.get(key);
      if (!existing) {
        seenWalls.set(key, wall);
        return true;
      }
      remapped.set(wall.id, existing.id);
      repairs.push({ floor: floor.name, kind: 'Wall', id: wall.id });
      return false;
    });
    for (const opening of floor.openings) opening.wall = remapped.get(opening.wall) || opening.wall;
    floor.exterior_walls = floor.exterior_walls?.map((id) => remapped.get(id) || id);
    if (!floor.exterior_walls) delete floor.exterior_walls;
    const seenOpenings = new Set();
    floor.openings = floor.openings.filter((opening) => {
      const key = signature(opening);
      if (seenOpenings.has(key)) {
        repairs.push({ floor: floor.name, kind: 'Opening', id: opening.id });
        return false;
      }
      seenOpenings.add(key);
      return true;
    });
  }
  readModel(repaired);
  return {
    source,
    repaired,
    repairs,
    floors: repaired.floors.length,
    links: entityIds(repaired).filter((id) => id !== 'sun.sun').length,
  };
}

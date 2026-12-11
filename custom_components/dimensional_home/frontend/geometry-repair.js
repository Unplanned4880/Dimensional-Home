const fields = {
  rooms: ['name', 'rect', 'polygon', 'material', 'layout_provisional'],
  walls: ['from', 'from_', 'to', 'height', 'thickness'],
  openings: [
    'kind',
    'wall',
    'offset',
    'width',
    'height',
    'sill',
    'room',
    'hinge',
    'swing',
    'glazed',
  ],
  furniture: ['kind', 'name', 'position', 'size', 'height', 'elevation', 'rotation', 'color'],
};

export function applyGeometryRepair(model, repair) {
  if (repair?.schema !== 'dimensional-home/geometry-repair/1' || repair.modelId !== model.id)
    throw Error('This repair file belongs to a different house.');
  const floor = model.floors.find((f) => f.id === repair.floorId);
  if (!floor || JSON.stringify(floor.footprint) !== JSON.stringify(repair.footprint))
    throw Error('The floor footprint differs from the one in the repair file.');
  if (!repair.parts || !Object.keys(repair.parts).length)
    throw Error('The repair file contains no geometry.');
  for (const [collection, items] of Object.entries(repair.parts)) {
    if (!Object.hasOwn(fields, collection) || !Array.isArray(items) || items.length > 30)
      throw Error('Invalid geometry repair.');
    const ids = new Set();
    for (const item of items) {
      if (typeof item?.id !== 'string' || ids.has(item.id))
        throw Error('Invalid repair object ID.');
      ids.add(item.id);
      const values = Object.fromEntries(
        fields[collection]
          .filter((key) => Object.hasOwn(item, key))
          .map((key) => [key, structuredClone(item[key])]),
      );
      const existing = floor[collection].find((candidate) => candidate.id === item.id);
      if (existing) {
        delete values.name;
        Object.assign(existing, values);
      } else {
        if (collection === 'rooms' && (!values.rect || !values.name))
          throw Error('The adjacent room required for this repair is missing.');
        floor[collection].push({ id: item.id, ...values });
      }
    }
  }
  return floor.id;
}

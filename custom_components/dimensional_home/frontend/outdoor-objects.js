import { surfaceLevel } from './area-data.js';

export const OUTDOOR_TOOLS = {
  tree: 'Tree',
  shrub: 'Shrub',
  fence: 'Fence',
  railing: 'Railing',
  retaining: 'Retaining wall',
  thermal: 'Solar thermal',
  pv: 'Photovoltaic panel',
};
export const LINE_OUTDOOR = ['fence', 'railing', 'retaining'];
export const LIGHT_FIXTURES = {
  none: 'Light source only',
  strip: 'LED strip',
  pendant: 'Pendant lamp',
  ceiling: 'Ceiling light',
  floor: 'Floor lamp',
};

export function outdoorItems(floor) {
  const site = floor.site || {},
    items = [];
  const add = (kind, index, source, position, end) =>
    items.push({ id: kind + ':' + index, kind, source, position, end });
  for (const [key, kind] of [
    ['trees', 'tree'],
    ['shrubs', 'shrub'],
  ])
    (site[key] || []).forEach((source, i) => add(kind, i, source, source));
  for (const [key, kind] of [
    ['fences', 'fence'],
    ['retaining_walls', 'retaining'],
  ])
    (site[key] || []).forEach((source, i) => add(kind, i, source, source.from_, source.to));
  (site.railings || []).forEach((source, i) => add('railing', i, source, ...source));
  (site.panels || []).forEach((source, i) => add(source.kind, i, source, source.position));
  (floor.platforms || []).forEach((platform, i) => {
    if (!platform.solar_railing) return;
    const [x, z, w, d] = platform.rect,
      solar = platform.solar || {};
    add('collector', i, platform, [
      x + w / 2 + (solar.offset_x || 0),
      (solar.front_edge ?? z + d) + (solar.offset_z || 0),
    ]);
  });
  return items;
}

const collections = {
  tree: 'trees',
  shrub: 'shrubs',
  fence: 'fences',
  railing: 'railings',
  retaining: 'retaining_walls',
  thermal: 'panels',
  pv: 'panels',
};
const level = (floor, p) => {
  const y = surfaceLevel(floor, p);
  return Number.isFinite(y) ? y : 0;
};

export function addOutdoor(floor, kind, p, end) {
  if (end && Math.hypot(end[0] - p[0], end[1] - p[1]) < 0.25)
    throw Error('Use a length of at least 0.25 m.');
  const site = (floor.site ??= { surfaces: [] }),
    key = collections[kind],
    list = (site[key] ??= []);
  let object;
  if (kind === 'tree' || kind === 'shrub') object = p;
  else if (kind === 'railing') object = [p, end];
  else if (kind === 'fence')
    object = { from_: p, to: end, level: level(floor, p), end_level: level(floor, end), height: 1 };
  else if (kind === 'retaining')
    object = { from_: p, to: end, bottom: level(floor, p) - 0.8, top: level(floor, p) };
  else object = { kind, position: p, level: 0, width: 1.1, length: 1.75, tilt: 25, rotation: 0 };
  list.push(object);
  return outdoorItems(floor).find((item) => item.source === object);
}

export function moveOutdoor(item, point, end = false) {
  const { source, kind, position } = item;
  if (kind === 'collector') {
    const solar = (source.solar ??= {});
    solar.offset_x = (solar.offset_x || 0) + point[0] - position[0];
    solar.offset_z = (solar.offset_z || 0) + point[1] - position[1];
    return;
  }
  if (kind === 'tree' || kind === 'shrub') {
    source.splice(0, 2, ...point);
    return;
  }
  if (!item.end) {
    source.position = point;
    return;
  }
  const start = end ? position : point;
  const finish = end ? point : item.end.map((value, i) => value + point[i] - position[i]);
  if (Math.hypot(finish[0] - start[0], finish[1] - start[1]) < 0.25)
    throw Error('Use a length of at least 0.25 m.');
  if (kind === 'railing') source.splice(0, 2, start, finish);
  else {
    source.from_ = start;
    source.to = finish;
  }
}

export function removeOutdoor(floor, item) {
  if (item.kind === 'collector') {
    item.source.solar_railing = false;
    return;
  }
  const list = floor.site[collections[item.kind]];
  list.splice(list.indexOf(item.source), 1);
}

import { areaBounds, areaContains, outdoorSurfaces, roomElevation } from './area-data.js';
import { floorRoofs, roofHeight, roofExtensions, roofRects } from './roof-data.js';

export function rectanglePolygon([x, z, width, depth]) {
  return [
    [x, z],
    [x + width, z],
    [x + width, z + depth],
    [x, z + depth],
  ];
}

export function floorBounds(floor) {
  return areaBounds({ polygon: floor.footprint });
}

export function floorCeiling(floor) {
  // Additional roofs count with their own edges and ridge.
  const others = floorRoofs(floor)
    .filter((item) => item !== floor.roof)
    .flatMap((item) =>
      [item.center[1], item.center[1] - item.depth / 2, item.center[1] + item.depth / 2].map((z) =>
        roofHeight(item, z),
      ),
    );
  if (!floor.roof) return floor.elevation + Math.max(floor.ceiling_height ?? 3.1, ...others);
  const roof = floor.roof;
  const positions = [
    roof.center[1],
    roof.center[1] - roof.depth / 2,
    roof.center[1] + roof.depth / 2,
    ...floor.footprint.map((point) => point[1]),
    ...roofExtensions(roof).flatMap((extension) => [
      extension.rect[1],
      extension.rect[1] + extension.rect[3],
    ]),
  ];
  return floor.elevation + Math.max(...positions.map((z) => roofHeight(roof, z)), ...others);
}

// Terrain is measured in the owning floor's local coordinates.
export function terrainBottom(model, floor) {
  if (Number.isFinite(floor.site?.base_level)) return floor.site.base_level;
  // A sunken room floor counts as the bottom of its storey.
  const lowestFloor =
    Math.min(
      ...model.floors.map(
        (item) => item.elevation + Math.min(0, ...item.rooms.map(roomElevation)),
      ),
    ) - floor.elevation;
  const surfaceLevels = outdoorSurfaces(floor).map((area) => area.level || 0);
  const wallBases = (floor.site?.retaining_walls || [])
    .map((wall) => wall.bottom)
    .filter(Number.isFinite);
  return Math.min(lowestFloor, 0, ...surfaceLevels, ...wallBases) - 0.2;
}

export function modelBounds(model) {
  const points = [];
  let bottom = Infinity;
  let top = -Infinity;
  for (const floor of model.floors) {
    points.push(...floor.footprint);
    bottom = Math.min(bottom, floor.elevation);
    top = Math.max(top, floorCeiling(floor));
    for (const surface of outdoorSurfaces(floor)) {
      points.push(...surface.polygon);
      bottom = Math.min(bottom, floor.elevation + (surface.level || 0));
    }
    for (const item of [
      ...(floor.platforms || []),
      ...(floor.open_garages || []),
      ...(floor.glass_porch ? [floor.glass_porch] : []),
    ])
      points.push(...rectanglePolygon(item.rect));
    for (const roof of floorRoofs(floor))
      for (const rect of roofRects(roof)) points.push(...rectanglePolygon(rect));
  }
  const [minX, minZ, maxX, maxZ] = areaBounds({ polygon: points });
  return { minX, minZ, maxX, maxZ, bottom, top };
}

export function exteriorWallIds(floor) {
  if (floor.exterior_walls) return new Set(floor.exterior_walls);
  const spaces = floor.rooms.length
    ? floor.rooms.map((room) => ({
        polygon: room.polygon || rectanglePolygon(room.rect),
      }))
    : [{ polygon: floor.footprint }];
  return new Set(
    floor.walls
      .filter((wall) => {
        const [x, z] = wall.from_ || wall.from;
        const dx = wall.to[0] - x,
          dz = wall.to[1] - z;
        const length = Math.hypot(dx, dz);
        const normalX = (-0.08 * dz) / length,
          normalZ = (0.08 * dx) / length;
        return [0.25, 0.5, 0.75].some((t) => {
          const centerX = x + t * dx,
            centerZ = z + t * dz;
          return (
            !spaces.some((space) => areaContains(space, [centerX + normalX, centerZ + normalZ])) ||
            !spaces.some((space) => areaContains(space, [centerX - normalX, centerZ - normalZ]))
          );
        });
      })
      .map((wall) => wall.id),
  );
}

export function wallOutsideSign(floor, wall, offset) {
  const start = wall.from_ || wall.from;
  const dx = wall.to[0] - start[0],
    dz = wall.to[1] - start[1];
  const length = Math.hypot(dx, dz),
    normal = [-dz / length, dx / length];
  const middle = [start[0] + (dx * offset) / length, start[1] + (dz * offset) / length];
  const distance = (wall.thickness || 0.14) / 2 + 0.04;
  const onSide = (sign) =>
    areaContains(
      { polygon: floor.footprint },
      middle.map((coordinate, axis) => coordinate + sign * distance * normal[axis]),
    );
  const positiveInside = onSide(1),
    negativeInside = onSide(-1);
  if (positiveInside !== negativeInside) return positiveInside ? -1 : 1;
  const [left, front, right, back] = floorBounds(floor);
  return (middle[0] - (left + right) / 2) * normal[0] +
    (middle[1] - (front + back) / 2) * normal[1] >
    0
    ? 1
    : -1;
}

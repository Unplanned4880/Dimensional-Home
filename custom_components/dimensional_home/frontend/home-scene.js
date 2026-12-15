import * as THREE from './vendor/three.module.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import {
  contactState,
  coverState,
  coverStyle,
  coverTrackDone,
  coverTrackValue,
  nextCoverTrack,
  lightState,
  daylightState,
  planSunBearing,
  openingCovers,
  FURNITURE,
  COLORS,
  clamp,
  itemElevation,
} from './state-model.js';
import {
  surfaceTexture,
  studioEnvironment,
  softBox,
  surfaceGeometry,
  lightHaloTexture,
  createGrassTufts,
  roofCoverTexture,
  glassReflections,
} from './visuals.js';
import { downpipeSpots, plinthSpans, roofEdges } from './scene-details.js';
import { LiveEffects } from './live-effects.js';
import {
  buildOpeningCovers,
  createCoverKit,
  poseCover,
  restyleCover,
  setCoverKnown,
} from './cover-visuals.js';
import { plantingBed, sculptedPlant } from './landscape.js';
import { MotionBudget } from './motion-budget.js';
import { compactStaticMeshes } from './static-batches.js';
import { floorViewState } from './floor-view.js';
import {
  areaBounds,
  areaContains,
  floorHeightAt,
  groundHeight,
  outdoorSurfaces,
  roomElevation,
  roomOutlinePoints,
  surfaceHeight,
  surfaceShaped,
  surfaceLevel,
  surfaceMiddle,
} from './area-data.js';
import {
  floorRoofs,
  mountRoof,
  roofAt,
  profileMin,
  profileSlice,
  roofHeight,
  roofPlanes,
  roofExtensions,
  wallTopProfile,
} from './roof-data.js';
import { exteriorWallIds, terrainBottom, wallOutsideSign } from './geometry-data.js';
import {
  catalogModel,
  createCatalogCache,
  disposeCatalog,
  disposeCatalogCache,
  isCatalogShared,
} from './catalog-models.js';

const OVERVIEW_LAYER = 1,
  CUTAWAY_LAYER = 2;
const floorColors = {
  wood: '#bca789',
  tile: '#aaa9a2',
  stone: '#929c9e',
  concrete: '#898e8f',
  stairs: '#29353c',
  balcony: '#9a8c76',
};
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
// Several boxes as one mesh: [w, h, d, x, y, z] each, one draw call.
function boxes(list, material) {
  const parts = list.map(([w, h, d, x, y, z]) =>
    new THREE.BoxGeometry(w, h, d).translate(x, y, z),
  );
  const mesh = new THREE.Mesh(parts.length > 1 ? mergeGeometries(parts, false) : parts[0], material);
  if (parts.length > 1) for (const part of parts) part.dispose();
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
// A round pipe from a to b, as geometry to merge.
function pipe(a, b, radius) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b),
    geometry = new THREE.CylinderGeometry(radius, radius, start.distanceTo(end), 8, 1);
  const matrix = new THREE.Matrix4().compose(
    start.clone().add(end).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      end.clone().sub(start).normalize(),
    ),
    new THREE.Vector3(1, 1, 1),
  );
  return geometry.applyMatrix4(matrix);
}
// Box texture coordinates in metres on every face, so one tiling texture
// keeps its scale on boxes of any size.
function metreUV(geometry) {
  const { width: w, height: h, depth: d } = geometry.parameters,
    uv = geometry.attributes.uv,
    sizes = [
      [d, h],
      [d, h],
      [w, d],
      [w, d],
      [w, h],
      [w, h],
    ];
  for (let face = 0; face < 6; face++)
    for (let i = 0; i < 4; i++) {
      const k = face * 4 + i;
      uv.setXY(k, uv.getX(k) * sizes[face][0], uv.getY(k) * sizes[face][1]);
    }
  return geometry;
}
function basic(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...options });
}
function beam(a, b, material, thickness = 0.045) {
  const start = new THREE.Vector3(...a),
    end = new THREE.Vector3(...b),
    m = box(thickness, start.distanceTo(end), thickness, material);
  m.position.copy(start).add(end).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize());
  return m;
}
// Corners [x, z] of the opening a descending stair cuts into its storey.
function stairwellCorners(stair) {
  const [x, z, w, d] = stair.rect,
    angle = ((stair.rotation || 0) * Math.PI) / 180,
    cx = x + w / 2,
    cz = z + d / 2;
  return [
    [x, z],
    [x + w, z],
    [x + w, z + d],
    [x, z + d],
  ].map(([xx, zz]) => [
    cx + (xx - cx) * Math.cos(angle) + (zz - cz) * Math.sin(angle),
    cz - (xx - cx) * Math.sin(angle) + (zz - cz) * Math.cos(angle),
  ]);
}
const signedArea = (points) =>
  points.reduce((sum, [x, z], i) => {
    const [nx, nz] = points[(i + 1) % points.length];
    return sum + x * nz - nx * z;
  }, 0) / 2;
// Keeps the part of a polygon where side(point) >= 0.
function clipPolygon(points, side) {
  const out = [];
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length],
      sp = side(p),
      sq = side(q);
    if (sp >= 0) out.push(p);
    if (sp >= 0 !== sq >= 0) {
      const t = sp / (sp - sq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  });
  return out;
}
// The pieces of a polygon that lie outside a convex hole.
function subtractConvex(polygon, hole) {
  const winding = Math.sign(signedArea(hole)),
    pieces = [];
  let rest = polygon;
  for (let i = 0; i < hole.length && rest.length > 2; i++) {
    const a = hole[i],
      b = hole[(i + 1) % hole.length],
      inside = (p) => winding * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]));
    const outside = clipPolygon(rest, (p) => -inside(p));
    if (Math.abs(signedArea(outside)) > 1e-6) pieces.push(outside);
    rest = clipPolygon(rest, inside);
  }
  return pieces;
}
const segmentDistance = (p, a, b) => {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t);
};
// Floor shapes of a room with the stairwells cut out, or null when none overlaps it.
function roomFloorShapes(outline, stairwells) {
  const area = Math.abs(signedArea(outline)),
    toShape = (points) => new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))),
    cutting = [];
  let enclosed = true;
  for (const hole of stairwells) {
    const kept = subtractConvex(outline, hole).reduce(
        (sum, piece) => sum + Math.abs(signedArea(piece)),
        0,
      ),
      removed = area - kept;
    if (removed < 1e-4) continue;
    cutting.push(hole);
    // A stairwell well inside the room becomes a hole; otherwise the room is split around it.
    enclosed &&=
      Math.abs(removed - Math.abs(signedArea(hole))) < 1e-4 &&
      hole.every((p) =>
        outline.every((a, i) => segmentDistance(p, a, outline[(i + 1) % outline.length]) > 0.01),
      );
  }
  if (!cutting.length) return null;
  if (enclosed) {
    const shape = toShape(outline);
    for (const hole of cutting) shape.holes.push(toShape(hole));
    return [shape];
  }
  let pieces = [outline];
  for (const hole of cutting) pieces = pieces.flatMap((piece) => subtractConvex(piece, hole));
  return pieces.map(toShape);
}
// Convex pieces that together cover a polygon: the polygon itself when it is
// convex, otherwise its triangles.
function convexPieces(points) {
  const turns = points.map((p, i) => {
    const a = points[(i + points.length - 1) % points.length],
      b = points[(i + 1) % points.length];
    return Math.sign((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]));
  });
  if (!turns.some((t) => t > 0) || !turns.some((t) => t < 0)) return [points];
  return THREE.ShapeUtils.triangulateShape(
    points.map(([x, z]) => new THREE.Vector2(x, z)),
    [],
  ).map((corners) => corners.map((i) => points[i]));
}
function deckUV(mesh) {
  mesh.updateMatrix();
  const pos = mesh.geometry.attributes.position,
    uv = mesh.geometry.attributes.uv,
    p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrix);
    uv.setXY(i, p.x / 2, p.z / 2);
  }
  uv.needsUpdate = true;
  return mesh;
}
function garageDoorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 16, 256);
  for (let i = 1; i < 6; i++) {
    const y = Math.round((i * 256) / 6);
    ctx.fillStyle = '#8f9292';
    ctx.fillRect(0, y, 16, 2);
    ctx.fillStyle = '#d7dada';
    ctx.fillRect(0, y + 2, 16, 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}
function visibleBounds(root, points, layers) {
  const bounds = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (o.isMesh && o.geometry && o.layers.test(layers) && !o.userData.ignoreFit) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox;
      bounds.union(b.clone().applyMatrix4(o.matrixWorld));
      for (const x of [b.min.x, b.max.x])
        for (const y of [b.min.y, b.max.y])
          for (const z of [b.min.z, b.max.z])
            points.push(new THREE.Vector3(x, y, z).applyMatrix4(o.matrixWorld));
    }
  });
  return bounds;
}
const point = (wall, offset) => {
  const from = wall.from_ || wall.from;
  const a = Math.atan2(wall.to[1] - from[1], wall.to[0] - from[0]);
  return { x: from[0] + Math.cos(a) * offset, z: from[1] + Math.sin(a) * offset, a };
};
export class HomeScene {
  constructor(
    container,
    {
      onSelect = () => {},
      onMove = () => {},
      onFrame = () => {},
      onError = () => {},
      onMotionBudget = () => {},
      onTransition = () => {},
    } = {},
  ) {
    this.container = container;
    // Start views saved from the dashboard, keyed by 'house' or a floor id.
    this.savedViews = {};
    this.onTransition = onTransition;
    this.onSelect = onSelect;
    this.onMove = onMove;
    this.onFrame = onFrame;
    this.onError = onError;
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.fog = null;
    this.camera = new THREE.PerspectiveCamera(37, 1, 0.1, 140);
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.environmentTarget = studioEnvironment(this.renderer);
    this.scene.environment = this.environmentTarget.texture;
    this.scene.environmentIntensity = 0.42;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.append(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-label', 'Rotatable 3D house view');
    this.renderer.domElement.setAttribute('role', 'img');
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.1;
    this.controls.maxPolarAngle = Math.PI * 0.465;
    this.controls.minPolarAngle = 0.12;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 100;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener('start', () => (this.orbiting = true));
    this.controls.addEventListener('end', () => (this.orbiting = false));
    // A warm bounce from the ground keeps shaded facades from turning grey.
    this.ambient = new THREE.HemisphereLight('#d6e6f3', '#7d7566', 2.1);
    this.scene.add(this.ambient);
    this.sunlight = new THREE.DirectionalLight('#fff0db', 3.3);
    this.sunCenter = new THREE.Vector3();
    const key = this.sunlight;
    key.position.set(-4, 15, 10);
    key.castShadow = true;
    const shadowSize = matchMedia('(max-width:650px)').matches ? 1024 : 2048;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    key.shadow.camera.left = -18;
    key.shadow.camera.right = 18;
    key.shadow.camera.top = 18;
    key.shadow.camera.bottom = -18;
    key.shadow.bias = -0.0003;
    key.shadow.normalBias = 0.018;
    key.shadow.radius = 3;
    key.shadow.autoUpdate = false;
    key.shadow.needsUpdate = true;
    this.scene.add(key, key.target);
    this.fill = new THREE.DirectionalLight('#8bbdda', 0.7);
    this.fill.position.set(14, 7, -8);
    this.scene.add(this.fill);
    this.ground = box(120, 0.08, 120, basic('#070c10'), 0, -0.2, 0);
    this.ground.castShadow = false;
    this.ground.visible = false;
    this.scene.add(this.ground);
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.projectionPoint = new THREE.Vector3();
    this.dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.hitPoint = new THREE.Vector3();
    this.floorGroups = new Map();
    this.actors = [];
    this.coverActors = [];
    this.stairGroups = [];
    this.lightActors = [];
    this.pickables = [];
    this.furnitureGroups = new Map();
    this.markerGroups = new Map();
    this.lastFrame = 0;
    this.running = true;
    this._visible = true;
    this.onScreen = true;
    this._needsRender = true;
    this.raf = 0;
    this._down = (e) => this.pointerDown(e);
    this._move = (e) => this.pointerMove(e);
    this._up = (e) => this.pointerUp(e);
    this.renderer.domElement.addEventListener('pointerdown', this._down, true);
    this.renderer.domElement.addEventListener('pointermove', this._move, true);
    this.renderer.domElement.addEventListener('pointerup', this._up, true);
    this.renderer.domElement.addEventListener('pointercancel', this._up, true);
    this.controls.addEventListener('change', () => {
      this.needsRender = true;
    });
    this._visibilityChange = () => this.scheduleFrame();
    document.addEventListener('visibilitychange', this._visibilityChange);
    this.intersection = new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.scheduleFrame();
    });
    this.intersection.observe(container);
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.contextLost = (e) => {
      e.preventDefault();
      this.onError('The browser stopped the 3D view. Reload the card.');
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLost);
    this.motionBudget = new MotionBudget((level) => {
      this.liveEffects?.updateParticleCount();
      this.liveEffects?.updateVisibility();
      onMotionBudget(level);
      this.needsRender = true;
    });
    this.performanceStats = { renderedFrames: 0, lastDrawCalls: 0, lastRenderMs: 0 };
    this.catalogCache = createCatalogCache();
    this.setQuality('auto');
    this.resize();
  }
  get visible() {
    return this._visible;
  }
  set visible(value) {
    if (this._visible === value) return;
    this._visible = value;
    this.needsRender = true;
    this.scheduleFrame();
  }
  get needsRender() {
    return this._needsRender;
  }
  set needsRender(value) {
    this._needsRender = value;
    if (value) this.scheduleFrame();
  }
  scheduleFrame() {
    if (!this.running || !this.visible || !this.onScreen || document.hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      this.lastFrame = 0;
      return;
    }
    if (!this.raf)
      this.raf = requestAnimationFrame((now) => {
        this.raf = 0;
        this.loop(now);
      });
  }
  resize() {
    const { width, height } = this.container.getBoundingClientRect();
    if (width < 1 || height < 1) return;
    const requested = this.liveEffects?.options.quality || this.effectOptions?.quality || 'auto',
      mode = ['auto', 'low', 'high'].includes(requested) ? requested : 'auto',
      key = mode + ':' + matchMedia('(max-width:650px)').matches;
    if (this.qualityKey !== key) {
      this.setQuality(mode);
      return;
    }
    const changed =
      this.viewSize &&
      (Math.abs(width - this.viewSize.width) > 1 || Math.abs(height - this.viewSize.height) > 1);
    this.viewSize = { width, height };
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.liveEffects?.updateParticleCount();
    if (changed && this.model) {
      if (this.transition || this.atStartView()) {
        // Still showing the start view: frame it again for the new size, so a
        // saved start view survives the layout settling or a rotated tablet.
        this.cancelTransition();
        this.resetCamera();
      } else
        this.resetCamera(false, this.camera.position.clone().sub(this.controls.target).normalize());
    }
    this.needsRender = true;
  }
  setModel(model) {
    this.clearModel();
    this.garageMap = null;
    this.model = model;
    this.appearance = {
      facade: '#eeeae1',
      metal: '#46575b',
      glazing: '#75959f',
      roof: '#51636a',
      timber: '#ad865d',
      grass: '#667e50',
      exposure: 1.05,
      environment_strength: 0.42,
      ...model.appearance,
    };
    this.renderer.toneMappingExposure = this.appearance.exposure;
    const plaster = surfaceTexture('plaster');
    this.fabricMap = surfaceTexture('fabric');
    this.materials = {
      wall: basic('#e4e0d6', { map: plaster, bumpMap: plaster, bumpScale: 0.003 }),
      facade: basic(this.appearance.facade, {
        map: plaster,
        bumpMap: plaster,
        bumpScale: 0.006,
        roughness: 0.91,
      }),
      cap: basic('#eeeae1'),
      frame: basic('#dfdfd5', { roughness: 0.35, metalness: 0.12 }),
      door: basic('#a68b69'),
      metal: basic(this.appearance.metal, { metalness: 0.65, roughness: 0.34 }),
      stairs: basic('#b4b6aa'),
      // Frames of windows and doors in the outside walls: dark, so the
      // openings stand out from a light facade.
      windowFrame: basic('#434c50', { roughness: 0.42, metalness: 0.28 }),
      // Small details, hidden on low quality (see applyDetailQuality).
      sill: basic('#c9c7c0', { roughness: 0.5, metalness: 0.15 }),
      plinth: basic(
        new THREE.Color(this.appearance.facade).multiplyScalar(0.6),
        { map: surfaceTexture('plaster'), roughness: 0.96 },
      ),
      gutter: basic('#6f797c', { metalness: 0.55, roughness: 0.38 }),
    };
    this.detailMaterials = ['sill', 'plinth', 'gutter'].map((key) => this.materials[key]);
    this.roofMap = roofCoverTexture();
    this.floorMaterials = {};
    for (const kind of [...Object.keys(floorColors), 'timber'])
      this.floorMaterials[kind] = basic('#ffffff', {
        map: surfaceTexture(kind),
        roughness: kind === 'tile' ? 0.55 : 0.8,
      });
    this.coverKit = createCoverKit();
    this.lightHaloMap = lightHaloTexture();
    const floors = this.editor
      ? model.floors.filter((floor) => floor.id === model.default_floor)
      : model.floors;
    for (const floor of floors) this.buildFloor(floor);
    if (!this.editor) {
      this.staticBatchStats = compactStaticMeshes(this);
      this.liveEffects = new LiveEffects(this);
      this.liveEffects.setModel(model);
    }
    this.setEffects(this.effectOptions || {});
    this.applyDetailQuality();
    this.sunlight.shadow.needsUpdate = true;
    this.setFloor(
      model.default_view === 'house' ? 'house' : model.default_floor || model.floors[0].id,
    );
  }
  clearModel() {
    this.liveEffects?.dispose();
    this.liveEffects = null;
    this.cancelTransition();
    for (const actor of this.lightActors) {
      actor.source.shadow?.map?.dispose();
      actor.source.dispose?.();
      actor.material.dispose();
    }
    this.clearAreaOutline();
    if (this.selectionBox) {
      this.scene.remove(this.selectionBox);
      this.selectionBox.geometry.dispose();
      this.selectionBox.material.dispose();
      this.selectionBox = null;
    }
    const geometries = new Set(),
      materials = new Set(),
      textures = new Set();
    for (const group of this.floorGroups.values()) {
      this.scene.remove(group);
      group.traverse((obj) => {
        // Catalog furniture shares this scene's cache; dispose() frees it.
        if (obj.geometry && !isCatalogShared(obj.geometry)) geometries.add(obj.geometry);
        if (obj.material)
          for (const m of Array.isArray(obj.material) ? obj.material : [obj.material])
            if (!isCatalogShared(m)) materials.add(m);
      });
    }
    for (const m of [
      ...Object.values(this.materials || {}),
      ...Object.values(this.floorMaterials || {}),
    ])
      materials.add(m);
    this.coverKit?.dispose();
    this.coverKit = null;
    if (this.lightHaloMap) textures.add(this.lightHaloMap);
    if (this.roofMap) textures.add(this.roofMap);
    this.roofMap = null;
    this.detailMaterials = [];
    for (const g of geometries) g.dispose();
    for (const m of materials) {
      if (m.map) textures.add(m.map);
      m.dispose();
    }
    for (const t of textures) t.dispose();
    this.floorGroups.clear();
    this.actors = [];
    this.coverActors = [];
    this.stairGroups = [];
    this.lightActors = [];
    this.weatherActor = null;
    this.pickables = [];
    this.furnitureGroups.clear();
    this.markerGroups.clear();
    this.selectedFurniture = null;
    this.selectedMarker = null;
  }
  buildFloor(floor) {
    const floorGroup = new THREE.Group();
    floorGroup.name = 'floor_' + floor.id;
    floorGroup.userData = { floorId: floor.id, name: floor.name, elevation: floor.elevation };
    this.floorGroups.set(floor.id, floorGroup);
    this.scene.add(floorGroup);
    const group = new THREE.Group();
    group.name = 'interior_' + floor.id;
    group.userData.interiorOnly = true;
    floorGroup.add(group);
    const contents = new THREE.Group();
    contents.name = 'contents_' + floor.id;
    contents.userData.indoorContents = true;
    floorGroup.add(contents);
    const shape = new THREE.Shape(floor.footprint.map(([x, z]) => new THREE.Vector2(x, -z)));
    const stairwells = floor.stairs
      .filter((s) => !s.exterior && (s.base || 0) < 0)
      .map(stairwellCorners);
    for (const corners of stairwells) {
      const hole = new THREE.Path();
      corners.forEach(([xx, zz], i) => (i ? hole.lineTo(xx, -zz) : hole.moveTo(xx, -zz)));
      hole.closePath();
      shape.holes.push(hole);
    }
    // A sunken room floor lies below the slab top, so the slab leaves it open.
    const sunken = floor.rooms.filter((room) => roomElevation(room) < 0);
    let slabShapes = shape;
    if (sunken.length) {
      let pieces = [floor.footprint];
      for (const hole of [
        ...stairwells,
        ...sunken.flatMap((room) => convexPieces(roomOutlinePoints(room))),
      ])
        pieces = pieces.flatMap((piece) => subtractConvex(piece, hole));
      slabShapes = pieces.map(
        (points) => new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z))),
      );
    }
    const slab = new THREE.Mesh(
      new THREE.ExtrudeGeometry(slabShapes, { depth: 0.18, bevelEnabled: false }),
      this.materials.facade,
    );
    slab.name = 'structural_slab_' + floor.id;
    slab.rotation.x = -Math.PI / 2;
    slab.position.y = -0.18;
    slab.castShadow = true;
    slab.receiveShadow = true;
    floorGroup.add(slab);
    const perimeter = floor.footprint.map(([x, z]) => new THREE.Vector3(x, 0.015, z));
    perimeter.push(perimeter[0].clone());
    group.add(
      new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(perimeter),
        new THREE.LineBasicMaterial({ color: '#a9bfff', transparent: true, opacity: 0.45 }),
      ),
    );
    let pitSide = null;
    for (const room of floor.rooms) {
      if (room.material === 'stairs') continue;
      // A raised room is a solid step up to its floor height; a sunken one has
      // its floor below the storey floor, with the pit sides under the slab.
      const lift = roomElevation(room);
      const [x, z, w, d] = room.rect,
        outline = room.polygon || [
          [x, z],
          [x + w, z],
          [x + w, z + d],
          [x, z + d],
        ],
        // Room floors leave a descending stairwell open, like the slab below them.
        cut = stairwells.length ? roomFloorShapes(outline, stairwells) : null;
      if (cut && !cut.length) continue;
      const baseMaterial = this.floorMaterials[room.material] || this.floorMaterials.wood;
      const material = room.color ? baseMaterial.clone() : baseMaterial;
      if (room.color) material.color.set(room.color);
      let mesh;
      if (room.polygon || cut || lift) {
        const shapes = cut || [
          new THREE.Shape(outline.map(([xx, zz]) => new THREE.Vector2(xx, -zz))),
        ];
        const geometry = new THREE.ExtrudeGeometry(shapes, {
          depth: 0.035 + Math.max(0, lift),
          bevelEnabled: false,
        });
        if (!room.polygon) {
          // Same texture placement as the plain box floor of a rectangular room.
          const position = geometry.attributes.position,
            uv = geometry.attributes.uv;
          for (let i = 0; i < position.count; i++)
            uv.setXY(i, (position.getX(i) - x) / w, (z + d + position.getY(i)) / d);
        }
        // The caps carry the flooring; the sides of a step are plain.
        mesh = new THREE.Mesh(geometry, lift > 0 ? [material, this.materials.facade] : material);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.y = -0.0025 + Math.min(0, lift);
        mesh.receiveShadow = true;
      } else mesh = box(w, 0.035, d, material, x + w / 2, 0.015, z + d / 2);
      mesh.castShadow = lift > 0;
      // The slab's open edge shows the pit down to -0.18; deeper pits get sides
      // from there to the floor.
      const pitDepth = -0.18 - (lift + 0.0325);
      if (pitDepth > 0.005) {
        if (!pitSide) {
          pitSide = this.materials.facade.clone();
          pitSide.side = THREE.DoubleSide;
        }
        const geometry = new THREE.ExtrudeGeometry(
          new THREE.Shape(outline.map(([xx, zz]) => new THREE.Vector2(xx, -zz))),
          { depth: pitDepth, bevelEnabled: false },
        );
        geometry.groups = geometry.groups.filter((part) => part.materialIndex === 1);
        const pit = new THREE.Mesh(geometry, [pitSide, pitSide]);
        pit.rotation.x = -Math.PI / 2;
        pit.position.y = lift + 0.0325;
        pit.receiveShadow = true;
        pit.name = `room_pit_${floor.id}_${room.id}`;
        // Not pickable, but it leaves the floor view together with its room.
        pit.userData = { floorId: floor.id, roomId: room.id, floorViewPart: true };
        contents.add(pit);
      }
      mesh.name = `room_${floor.id}_${room.id}`;
      mesh.userData = { floorId: floor.id, roomId: room.id, selectKind: 'room' };
      contents.add(mesh);
      this.pickables.push(mesh);
    }
    for (const [index, platform] of (floor.platforms || []).entries()) {
      const group = new THREE.Group();
      group.userData.editorOutdoor = true;
      floorGroup.add(group);
      this.buildPlatform(platform, group, floor.id, index);
    }
    for (const wall of floor.walls) this.buildWall(floor, wall, group);
    const shell = new THREE.Group();
    shell.name = 'overview_shell_' + floor.id;
    shell.userData = { overviewOnly: true };
    floorGroup.add(shell);
    const nextFloor = this.model.floors
        .filter((f) => f.elevation > floor.elevation)
        .sort((a, b) => a.elevation - b.elevation)[0],
      storeyHeight = nextFloor ? nextFloor.elevation - floor.elevation - 0.18 : 3.1;
    const exterior = exteriorWallIds(floor);
    for (const wall of floor.walls.filter((w) => exterior.has(w.id)))
      this.buildWall(floor, { ...wall, height: storeyHeight }, shell, true);
    const partitions = new THREE.Group();
    partitions.name = 'overview_partitions_' + floor.id;
    partitions.userData = { overviewOnly: true, indoorContents: true };
    floorGroup.add(partitions);
    for (const wall of floor.walls.filter((w) => !exterior.has(w.id)))
      this.buildWall(floor, { ...wall, height: storeyHeight }, partitions, false, true);
    // One shared slab per storey avoids coplanar shell/interior faces.
    for (const roof of floorRoofs(floor))
      this.buildRoof(floor, this.editor ? floorGroup : shell, roof);
    const outdoor = outdoorSurfaces(floor);
    if (floor.site || outdoor.length)
      this.buildSite({ ...floor.site, surfaces: outdoor }, floorGroup, floor);
    if (floor.glass_porch) this.buildGlassPorch(floor.glass_porch, floorGroup, floor.id);
    for (const garage of floor.open_garages || [])
      this.buildOpenGarage(garage, floorGroup, floor.id);
    for (const stair of floor.stairs)
      this.buildStairs(stair, stair.exterior ? floorGroup : contents, floor.id);
    for (const item of floor.builtins || []) this.buildBuiltin(item, contents, floor);
    for (const item of floor.furniture) this.buildFurniture(floor, item, contents);
    for (const marker of floor.markers) {
      if (marker.kind === 'weather') this.buildWeatherStation(marker, floorGroup, floor.id);
      if (marker.kind !== 'weather') this.buildMarker(floor, marker, contents);
    }
    // The full-height shell and the cutaway openings share coordinates by design.
    // Separate render layers keep them from ever appearing in the same frame.
    for (const part of [shell, partitions])
      part.traverse((object) => object.layers.set(OVERVIEW_LAYER));
    group.traverse((object) => object.layers.set(CUTAWAY_LAYER));
  }
  buildMarker(floor, marker, parent) {
    const root = new THREE.Group();
    root.name = 'entity_' + marker.id;
    const elevation = itemElevation(marker),
      // The floor of a raised or sunken room; outdoor devices use base_height.
      lift = Number.isFinite(marker.base_height) ? 0 : floorHeightAt(floor, marker.position);
    root.position.set(
      marker.position[0],
      (marker.base_height ?? 0) + lift + elevation,
      marker.position[1],
    );
    root.userData = {
      floorId: floor.id,
      entity: marker.entity,
      marker,
      markerId: marker.id,
      selectKind: 'entity',
      overviewOnly: Number.isFinite(marker.base_height),
      outdoorPlacement: true,
    };
    parent.add(root);
    this.pickables.push(root);
    this.markerGroups.set(floor.id + ':' + marker.id, root);
    if (marker.kind !== 'light') {
      const proxy = box(0.27, 0.18, 0.27, basic('#a9bfff'), 0, 0.14, 0);
      proxy.name = 'editor_device_proxy';
      proxy.userData.editProxy = true;
      proxy.visible = !!this.editMode;
      root.add(proxy);
      return;
    }
    const nextFloor = this.model.floors
        .filter((f) => f.elevation > floor.elevation)
        .sort((a, b) => a.elevation - b.elevation)[0],
      storeyCeiling = nextFloor ? nextFloor.elevation - floor.elevation - 0.18 : 2.92,
      // Under a pitched roof a fixture hangs from the storey ceiling, or lower where
      // the roof slopes below it; it never climbs towards the ridge. Outside every
      // roof it keeps the storey ceiling, like the walls there.
      ceilingRoof = roofAt(floor, marker.position),
      ceiling = ceilingRoof
        ? Math.min(storeyCeiling, roofHeight(ceilingRoof, marker.position[1]) - 0.16)
        : storeyCeiling,
      // A floor lamp stands on what the device is placed on, such as a table.
      // Every other fixture stays on the ceiling; only its marker is raised.
      standing = marker.fixture === 'floor',
      headroom = standing ? ceiling - elevation - lift : ceiling,
      height = clamp(
        marker.height ??
          (marker.fixture === 'floor'
            ? 1.48
            : marker.fixture === 'pendant'
              ? ceiling - 0.48
              : ceiling - 0.2),
        0.14,
        Math.max(0.14, headroom - 0.16),
      ),
      material = basic('#6e6e65', { emissive: '#ffc56c', emissiveIntensity: 0 }),
      mount = new THREE.Group();
    mount.name = 'light_mount';
    mount.position.y = standing ? 0 : -elevation - lift;
    root.add(mount);
    const proxy = new THREE.Mesh(
      new THREE.RingGeometry(0.09, 0.125, 24),
      new THREE.MeshBasicMaterial({ color: '#d4c3a3', side: THREE.DoubleSide }),
    );
    proxy.rotation.x = -Math.PI / 2;
    proxy.position.y = 0.13;
    proxy.name = 'editor_device_proxy';
    proxy.userData.editProxy = true;
    proxy.visible = !!this.editMode && this.editKind === 'devices';
    root.add(proxy);
    const range = marker.range ?? 5.5,
      distance = Math.max(range, height + 1),
      source = new THREE.SpotLight(
        '#ffc56c',
        0,
        distance,
        Math.min(1.3, Math.atan2(range, height)),
        0.72,
        2,
      ),
      target = new THREE.Object3D();
    source.position.y = height;
    target.position.y = 0.045;
    mount.add(target);
    source.target = target;
    source.name = 'light_' + marker.id;
    source.castShadow = true;
    source.shadow.autoUpdate = false;
    source.shadow.mapSize.set(
      matchMedia('(max-width:650px)').matches ? 256 : 512,
      matchMedia('(max-width:650px)').matches ? 256 : 512,
    );
    source.shadow.camera.near = 0.05;
    source.shadow.camera.far = distance;
    source.shadow.bias = -0.00015;
    source.shadow.normalBias = 0.025;
    source.shadow.needsUpdate = true;
    mount.add(source);
    if (marker.fixture && marker.fixture !== 'none') {
      const housing = basic('#434954', { metalness: 0.28 }),
        fixture = new THREE.Group();
      fixture.name = 'light_fixture_' + marker.fixture;
      mount.add(fixture);
      if (marker.fixture === 'strip') {
        const length = marker.fixture_length || 1.2;
        fixture.add(
          box(length, 0.035, 0.048, housing, 0, height + 0.028),
          box(length, 0.016, 0.034, material, 0, height),
        );
        fixture.rotation.y = ((marker.fixture_rotation || 0) * Math.PI) / 180;
      } else if (marker.fixture === 'pendant') {
        const drop = Math.max(0.12, ceiling - height);
        fixture.add(box(0.018, drop, 0.018, housing, 0, height + drop / 2));
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.25, 0.18, 24, 1, true),
          housing,
        );
        shade.position.y = height;
        fixture.add(shade);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10), material);
        bulb.position.y = height - 0.05;
        fixture.add(bulb);
      } else if (marker.fixture === 'floor') {
        fixture.add(
          box(0.28, 0.045, 0.28, housing, 0, 0.025),
          box(0.028, height, 0.028, housing, 0, height / 2),
        );
        const shade = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.22, 0.22, 24, 1, true),
          housing,
        );
        shade.position.y = height;
        fixture.add(shade);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 10), material);
        bulb.position.y = height - 0.07;
        fixture.add(bulb);
      } else {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.046, 24), housing);
        base.position.y = height + 0.025;
        fixture.add(base);
        const diffuser = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.16, 0.035, 24),
          material,
        );
        diffuser.position.y = height;
        fixture.add(diffuser);
      }
    }
    const room = floor.rooms.find((r) => r.id === marker.room),
      rect = room?.rect,
      edge = rect
        ? Math.min(
            marker.position[0] - rect[0],
            rect[0] + rect[2] - marker.position[0],
            marker.position[1] - rect[1],
            rect[1] + rect[3] - marker.position[1],
          )
        : 1.2,
      radius = Math.max(0.12, Math.min(1.35, edge - 0.08)),
      glow = new THREE.Mesh(
        new THREE.PlaneGeometry(radius * 2, radius * 2),
        new THREE.MeshBasicMaterial({
          map: this.lightHaloMap,
          color: '#ffc56c',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          toneMapped: false,
        }),
      );
    glow.rotation.x = -Math.PI / 2;
    glow.position.y = 0.052;
    glow.name = 'colored_light_footprint';
    mount.add(glow);
    this.lightActors.push({
      floor: floor.id,
      entity: marker.entity,
      marker,
      root,
      material,
      source,
      glow,
    });
  }
  outdoorGroup(parent, floorId, id, entity) {
    const root = new THREE.Group();
    root.userData = { floorId, outdoorId: id, selectKind: 'outdoor', entity };
    parent.add(root);
    this.pickables.push(root);
    return root;
  }
  buildSite(site, parent, floor) {
    const root = new THREE.Group();
    root.name = 'outdoor_site';
    root.userData = { overviewOnly: true, editorOutdoor: true, selectKind: 'site', site };
    parent.add(root);
    this.pickables.push(root);
    const terrace = new THREE.Group();
    terrace.name = 'outdoor_terrace';
    terrace.userData.editorOutdoor = true;
    parent.add(terrace);
    const grass = basic(this.appearance.grass, { map: surfaceTexture('lawn'), roughness: 1 }),
      soil = basic('#736a55'),
      stone = basic('#b9bbae'),
      timber = basic('#9b7b52'),
      deck = this.floorMaterials.balcony;
    grass.map.repeat.set(0.14, 0.14);
    const surfaceMaterial = {
      grass,
      deck,
      garden: basic('#789152', { map: grass.map, roughness: 1 }),
      stone,
      concrete: this.floorMaterials.concrete,
      gravel: basic('#a39a89', { roughness: 1 }),
      asphalt: basic('#43484b', { roughness: 0.92 }),
    };
    // A sloped or hilly surface: lift every vertex (or only the top ones) by
    // the surface height at its place. The mesh lies in shape space: x, -z, height.
    const incline = (mesh, area, topOnly = false) => {
      if (!surfaceShaped(area)) return;
      const position = mesh.geometry.attributes.position,
        top = mesh.geometry.parameters?.options?.depth ?? mesh.geometry.userData.depth ?? 0,
        base = area.level || 0;
      for (let i = 0; i < position.count; i++) {
        if (topOnly && position.getZ(i) < top - 1e-6) continue;
        position.setZ(
          i,
          position.getZ(i) + surfaceHeight(area, [position.getX(i), -position.getY(i)]) - base,
        );
      }
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    };
    const polygonMesh = (polygon, bottom, top, material, hills = undefined) => {
      const mesh = new THREE.Mesh(surfaceGeometry({ polygon, hills }, top - bottom), material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = bottom;
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    };
    const groundBase = terrainBottom(this.model, floor);
    if (site.property_outline) {
      const plinth = polygonMesh(
        site.property_outline,
        groundBase - 0.2,
        groundBase,
        basic('#26353b', { roughness: 0.65 }),
      );
      plinth.name = 'landscape_plinth';
      plinth.userData.wholeHouseOnly = true;
      plinth.layers.set(OVERVIEW_LAYER);
      root.add(plinth);
    }
    for (const area of site.surfaces)
      if (area.material === 'grass' || area.material === 'garden') {
        const terrain = polygonMesh(
          area.polygon,
          groundBase,
          (area.level || 0) - 0.18,
          soil,
          area.hills,
        );
        incline(terrain, area, true);
        terrain.name = 'terrain_' + area.id;
        terrain.userData.wholeHouseOnly = true;
        terrain.layers.set(OVERVIEW_LAYER);
        root.add(terrain);
      }
    for (const area of site.surfaces) {
      const mesh = new THREE.Mesh(
        surfaceGeometry(area, 0.18),
        area.material === 'deck' ? [deck, this.materials.facade] : surfaceMaterial[area.material],
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = (area.level || 0) - 0.18;
      incline(mesh, area);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.name = 'site_' + area.id;
      mesh.userData = {
        selectKind: 'area',
        areaId: area.id,
        floorId: floor.id,
        surfaceMaterial: area.material,
      };
      if (area.material === 'deck') deckUV(mesh);
      ((area.show_in_floor ??
      (!['grass', 'garden'].includes(area.material) &&
        (area.level || 0) === 0 &&
        !surfaceShaped(area)))
        ? terrace
        : root
      ).add(mesh);
      this.pickables.push(mesh);
    }
    const wall = (a, b, bottom, top, material, t = 0.14, parent = root) => {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
        m = box(
          length,
          top - bottom,
          t,
          material,
          (a[0] + b[0]) / 2,
          (top + bottom) / 2,
          (a[1] + b[1]) / 2,
        );
      m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      parent.add(m);
      return m;
    };
    for (const [index, item] of (site.retaining_walls || []).entries()) {
      const retaining = this.outdoorGroup(root, floor.id, 'retaining:' + index);
      if (Number.isFinite(item.end_top) && item.end_top !== item.top) {
        const a = item.from_,
          b = item.to,
          len = Math.hypot(b[0] - a[0], b[1] - a[1]),
          angle = Math.atan2(b[1] - a[1], b[0] - a[0]),
          shape = new THREE.Shape();
        shape.moveTo(0, item.bottom);
        shape.lineTo(len, item.bottom);
        shape.lineTo(len, item.end_top);
        shape.lineTo(0, item.top);
        shape.closePath();
        const mesh = new THREE.Mesh(
          new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false }),
          stone,
        );
        mesh.position.set(a[0] + Math.sin(angle) * 0.09, 0, a[1] - Math.cos(angle) * 0.09);
        mesh.rotation.y = -angle;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'garden_sloping_retaining_wall';
        mesh.layers.set(OVERVIEW_LAYER);
        retaining.add(mesh);
      } else
        wall(item.from_, item.to, item.bottom, item.top, stone, 0.14, retaining).layers.set(
          OVERVIEW_LAYER,
        );
      const cap = beam(
        [item.from_[0], item.top - 0.055, item.from_[1]],
        [item.to[0], (item.end_top ?? item.top) - 0.055, item.to[1]],
        stone,
        0.13,
      );
      cap.layers.set(CUTAWAY_LAYER);
      cap.name = 'retaining_wall_cap';
      cap.userData.cutawayOnly = true;
      retaining.add(cap);
      if (item.fence) {
        const a = item.from_,
          b = item.to,
          length = Math.hypot(b[0] - a[0], b[1] - a[1]),
          n = Math.ceil(length / 0.2);
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            m = box(
              0.11,
              0.95,
              0.055,
              timber,
              a[0] + (b[0] - a[0]) * t,
              item.top + 0.48,
              a[1] + (b[1] - a[1]) * t,
            );
          m.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
          retaining.add(m);
        }
        for (const y of [0.25, 0.7])
          wall(a, b, item.top + y, item.top + y + 0.065, timber, 0.065, retaining);
      }
    }
    const fenceRoot = new THREE.Group();
    fenceRoot.name = 'property_wood_fence';
    root.add(fenceRoot);
    const fenceMaterial = basic('#a98c67', { roughness: 0.88, map: surfaceTexture('timber') });
    for (const [index, edge] of (site.fences || []).entries()) {
      const fence = this.outdoorGroup(fenceRoot, floor.id, 'fence:' + index);
      fence.name = 'property_wood_fence_' + index;
      const a = edge.from_,
        b = edge.to,
        h = edge.height ?? site.fence_height ?? 0.85,
        y = edge.level ?? 0,
        end = edge.end_level ?? y,
        len = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(len / 1.2);
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          post = softBox(
            0.075,
            h + 0.07,
            0.075,
            fenceMaterial,
            a[0] + (b[0] - a[0]) * t,
            y + (end - y) * t + h / 2,
            a[1] + (b[1] - a[1]) * t,
            0.008,
          );
        post.name = 'wood_fence_post';
        fence.add(post);
      }
      for (const lift of [0.18, 0.43, 0.68]) {
        const rail = beam([a[0], y + lift, a[1]], [b[0], end + lift, b[1]], fenceMaterial, 0.065);
        rail.name = 'wood_fence_rail';
        fence.add(rail);
      }
    }
    const base = site.railing_wall_height ?? 1 / 3,
      metalHeight = site.railing_metal_height ?? 1 / 3;
    for (const [index, [a, b]] of (site.railings || []).entries()) {
      const railing = this.outdoorGroup(terrace, floor.id, 'railing:' + index);
      const surface = surfaceLevel(floor, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      railing.position.y = Number.isFinite(surface) ? surface : 0;
      wall(a, b, 0, base, this.materials.wall, 0.14, railing);
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]),
        n = Math.ceil(length / 1.1);
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          post = box(
            0.045,
            metalHeight,
            0.045,
            this.materials.metal,
            a[0] + (b[0] - a[0]) * t,
            base + metalHeight / 2,
            a[1] + (b[1] - a[1]) * t,
          );
        post.name = 'terrace_railing_post';
        railing.add(post);
      }
      for (const y of [base + 0.04, base + metalHeight / 2, base + metalHeight])
        wall(a, b, y - 0.018, y + 0.018, this.materials.metal, 0.045, railing);
    }
    if (site.steps) {
      const step = site.steps,
        a = step.from_,
        b = step.to,
        dx = b[0] - a[0],
        dz = b[1] - a[1],
        length = Math.hypot(dx, dz),
        angle = Math.atan2(dx, dz);
      for (let i = 0; i < step.count; i++) {
        const t = (i + 0.5) / step.count,
          y = (-step.drop * (i + 1)) / step.count,
          mesh = box(
            step.width,
            0.12,
            length / step.count + 0.012,
            stone,
            a[0] + dx * t,
            y - 0.06,
            a[1] + dz * t,
          );
        mesh.rotation.y = angle;
        mesh.name = 'garden_step_' + i;
        root.add(mesh);
        const supportHeight = Math.max(0.03, step.drop + y - 0.12),
          support = box(
            step.width,
            supportHeight,
            length / step.count,
            stone,
            a[0] + dx * t,
            -step.drop + supportHeight / 2,
            a[1] + dz * t,
          );
        support.rotation.y = angle;
        root.add(support);
      }
      if (step.landing !== false) {
        const landing = box(0.85, 0.12, 0.85, timber, a[0] - 0.1, -0.06, a[1] - 0.43);
        landing.name = 'garden_upper_landing';
        root.add(landing);
      }
    }
    for (const bed of site.beds || []) {
      // Without a level of its own a bed lies on the outdoor surface around it.
      const [x, z, w, d] = bed.rect,
        surface = surfaceLevel(floor, [x + w / 2, z + d / 2]);
      root.add(
        plantingBed({ ...bed, level: bed.level ?? (Number.isFinite(surface) ? surface : 0) }),
      );
    }
    let foliageIndex = 0;
    for (const [kind, list] of [
      ['shrub', site.shrubs || []],
      ['tree', site.trees || []],
    ])
      for (const [index, position] of list.entries()) {
        const [x, z] = position,
          level = surfaceLevel(floor, position);
        this.outdoorGroup(root, floor.id, kind + ':' + index).add(
          sculptedPlant({
            x,
            z,
            level: Number.isFinite(level) ? level : kind === 'tree' ? 0 : -1,
            index: foliageIndex++,
            tree: kind === 'tree',
          }),
        );
      }
    for (const [index, item] of (site.panels || []).entries()) {
      const terrain = surfaceLevel(floor, item.position);
      const roof = item.mount === 'roof' ? mountRoof(floor, item.position) : null;
      const mount =
        roof
          ? roofHeight(roof, item.position[1])
          : Number.isFinite(terrain)
            ? terrain
            : 0;
      const elevation = mount + (item.level || 0);
      const panel = this.buildSolarPanel({ ...item, level: elevation }, terrace, floor.id, index);
      if (roof)
        ((panel.userData.overviewOnly = true), (panel.userData.editorOutdoor = true));
    }
    root.add(createGrassTufts(site));
  }
  buildSolarPanel(item, parent, floorId, index) {
    const {
      position: [x, z],
      level = 0,
      width = 1.1,
      length = 1.75,
      tilt = 25,
      rotation = 0,
    } = item;
    const root = this.outdoorGroup(parent, floorId, item.kind + ':' + index, item.entity);
    root.name = 'solar_' + item.kind;
    root.position.set(x, level, z);
    root.rotation.y = (rotation * Math.PI) / 180;
    const panel = new THREE.Group(),
      angle = (tilt * Math.PI) / 180;
    panel.rotation.x = -angle;
    panel.position.y = 0.16 + (Math.sin(angle) * length) / 2;
    root.add(panel);
    const frame = this.materials.metal,
      face = basic(item.kind === 'pv' ? '#1a2b4a' : '#183c4c', {
        metalness: 0.42,
        roughness: 0.29,
      });
    panel.add(
      box(width, 0.07, length, frame),
      box(width - 0.045, 0.014, length - 0.045, face, 0, 0.041, 0),
    );
    if (item.kind === 'pv') {
      const seam = basic('#899ab5', { roughness: 0.45 });
      for (let i = 1; i < 6; i++)
        panel.add(box(width - 0.05, 0.002, 0.009, seam, 0, 0.05, (i / 6 - 0.5) * length));
      for (let i = 1; i < 3; i++)
        panel.add(box(0.009, 0.002, length - 0.05, seam, (i / 3 - 0.5) * width, 0.05));
    }
    for (const xx of [-width * 0.37, width * 0.37])
      for (const zz of [-length * 0.4, length * 0.4]) {
        const h = Math.max(0.07, panel.position.y + Math.sin(angle) * zz - 0.05);
        root.add(box(0.04, h, 0.04, frame, xx, h / 2, zz * Math.cos(angle)));
      }
    return root;
  }
  buildWeatherStation(marker, parent, floorId) {
    const root = new THREE.Group();
    root.name = 'weather_station';
    root.userData = {
      overviewOnly: true,
      floorId,
      selectKind: 'entity',
      markerId: marker.id,
      editorOutdoor: true,
      entity: marker.entity,
      marker,
    };
    root.position.set(
      marker.position[0],
      (marker.base_height ?? 0) + (marker.mount_height ?? 0),
      marker.position[1],
    );
    const scale = (marker.height || 2.7) / 2.7;
    root.scale.setScalar(scale);
    parent.add(root);
    this.pickables.push(root);
    this.markerGroups.set(floorId + ':' + marker.id, root);
    const metal = this.materials.metal,
      white = basic('#eeeeea');
    root.add(
      box(0.055, 2.65, 0.055, white, 0, 1.325, 0),
      box(0.42, 0.045, 0.045, metal, 0, 2.45, 0),
    );
    const clamp = box(0.15, 0.09, 0.13, metal, 0, 0.04, 0);
    clamp.name = 'weather_railing_clamp';
    root.add(clamp);
    for (let i = 0; i < 5; i++) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.025, 12), white);
      disc.position.set(0.15, 1.95 + i * 0.04, 0);
      root.add(disc);
    }
    const wind = new THREE.Group();
    wind.name = 'weather_anemometer';
    wind.position.y = 2.7;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3,
        arm = box(0.22, 0.018, 0.018, metal, Math.cos(a) * 0.11, 0, Math.sin(a) * 0.11);
      arm.rotation.y = -a;
      wind.add(arm);
      const cup = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), white);
      cup.position.set(Math.cos(a) * 0.23, 0, Math.sin(a) * 0.23);
      wind.add(cup);
    }
    root.add(wind);
    this.weatherActor ??= { root, wind, marker };
  }
  buildPlatform(platform, group, floorId, index) {
    const [x, z, w, d] = platform.rect,
      hasFascia = !!platform.masonry_fascia;
    const slab = box(
      w,
      hasFascia ? 0.164 : 0.09,
      d,
      hasFascia
        ? this.materials.facade
        : this.floorMaterials[platform.material] || this.floorMaterials.stone,
      x + w / 2,
      hasFascia ? -0.098 : -0.02,
      z + d / 2,
    );
    slab.name = 'platform_' + (platform.material || 'stone');
    if (platform.material === 'balcony' && !hasFascia) deckUV(slab);
    group.add(slab);
    if (hasFascia) {
      const top = deckUV(
        box(
          w,
          0.016,
          d,
          [
            this.materials.facade,
            this.materials.facade,
            this.floorMaterials.balcony,
            this.materials.facade,
            this.materials.facade,
            this.materials.facade,
          ],
          x + w / 2,
          -0.008,
          z + d / 2,
        ),
      );
      top.name = 'terrace_timber_top';
      group.add(top);
    }
    if (platform.railing) {
      const height = platform.glass_railing ? 0.98 : 0.63,
        glass = basic('#c5d9d6', {
          transparent: true,
          opacity: 0.54,
          roughness: 0.26,
          metalness: 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
      for (const [sx, sz, ex, ez] of [
        [x, z + d, x + w, z + d],
        [x, z, x, z + d],
        [x + w, z, x + w, z + d],
      ]) {
        const length = Math.hypot(ex - sx, ez - sz),
          n = Math.ceil(length / 1.15),
          angle = -Math.atan2(ez - sz, ex - sx);
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          group.add(
            box(
              0.045,
              height,
              0.045,
              this.materials.metal,
              sx + (ex - sx) * t,
              height / 2,
              sz + (ez - sz) * t,
            ),
          );
          if (platform.glass_railing && i < n) {
            const panel = box(
              length / n - 0.06,
              height - 0.12,
              0.028,
              glass,
              sx + ((ex - sx) * (i + 0.5)) / n,
              height / 2,
              sz + ((ez - sz) * (i + 0.5)) / n,
            );
            panel.rotation.y = angle;
            panel.name = 'frosted_balcony_panel';
            group.add(panel);
          }
        }
        const rail = box(
          length,
          0.045,
          0.045,
          this.materials.metal,
          (sx + ex) / 2,
          height,
          (sz + ez) / 2,
        );
        rail.rotation.y = angle;
        group.add(rail);
      }
    }
    if (platform.solar_railing) {
      const solar = platform.solar || {},
        solarRoot = this.outdoorGroup(group, floorId, 'collector:' + index);
      solarRoot.position.set(solar.offset_x || 0, solar.offset_y || 0, solar.offset_z || 0);
      const material = basic('#183846', { metalness: 0.52, roughness: 0.22 }),
        count = solar.count ?? 6,
        panelWidth = (w - 0.18) / count,
        h = solar.height ?? 2 / 3,
        length = Math.max(h + 0.02, solar.length ?? 1.04),
        angle = -Math.acos(h / length),
        reach = -Math.sin(angle) * length,
        margin = -Math.sin(angle) * 0.0175 + Math.cos(angle) * 0.035,
        front = solar.front_edge ?? z + d,
        edge = front - reach - margin;
      // Closed masonry support beneath sloping collectors.
      const supportShape = new THREE.Shape();
      supportShape.moveTo(-0.035, -0.19);
      supportShape.lineTo(front - edge, -0.19);
      supportShape.lineTo(front - edge, -0.035);
      supportShape.lineTo(-0.035, h - 0.055);
      supportShape.closePath();
      const supportGeometry = new THREE.ExtrudeGeometry(supportShape, {
        depth: w,
        bevelEnabled: false,
      });
      supportGeometry.translate(0, 0, -w);
      supportGeometry.rotateY(-Math.PI / 2);
      const support = new THREE.Mesh(supportGeometry, this.materials.facade);
      support.position.set(x, 0, edge);
      support.name = 'solar_white_support_wall';
      support.castShadow = support.receiveShadow = true;
      solarRoot.add(support);
      const collector = new THREE.Group();
      collector.name = 'solar_collector_bank';
      collector.position.set(x + w / 2, h / 2, edge + reach / 2);
      collector.rotation.x = angle;
      solarRoot.add(collector);
      const bankWidth = panelWidth * count;
      for (let i = 0; i < count; i++) {
        const panel = box(
          panelWidth - 0.034,
          length - 0.035,
          0.055,
          material,
          -bankWidth / 2 + (i + 0.5) * panelWidth,
        );
        panel.name = 'solar_thermal_collector_' + i;
        collector.add(panel);
      }
      for (let i = 0; i <= count; i++)
        collector.add(
          box(0.035, length + 0.035, 0.07, this.materials.metal, -bankWidth / 2 + i * panelWidth),
        );
      for (const yy of [-length / 2, length / 2])
        collector.add(box(bankWidth - 0.035, 0.035, 0.07, this.materials.metal, 0, yy));
      const rail = box(w, 0.055, 0.045, this.materials.metal, x + w / 2, h - 0.035, edge - 0.052);
      rail.name = 'solar_mount_rail';
      solarRoot.add(rail);
    }
  }
  buildGlassPorch(porch, parent, floorId) {
    const [x, z, w, d] = porch.rect,
      h = porch.height,
      s = porch.socle ?? 0.44,
      plinthStart = porch.plinth_start ?? porch.lawn_until ?? z,
      root = new THREE.Group();
    root.name = 'glass_entrance_porch';
    root.userData = { floorId, selectKind: 'floor', overviewOnly: true, editorOutdoor: true };
    parent.add(root);
    this.pickables.push(root);
    const glass = basic('#b8d2d2', {
        transparent: true,
        opacity: 0.22,
        roughness: 0.13,
        metalness: 0.14,
        depthWrite: false,
      }),
      frame = this.materials.metal,
      white = this.materials.facade;
    const panel = (a, b, bottom = 0) => {
      if (b - a < 0.002) return;
      const mesh = box(0.025, h - bottom, b - a, glass, x + w, (h + bottom) / 2, (a + b) / 2);
      mesh.name = 'porch_east_glass';
      root.add(mesh);
    };
    const socle = (a, b) => {
      if (b - a < 0.002) return;
      const mesh = box(0.12, s, b - a, white, x + w, s / 2, (a + b) / 2);
      mesh.name = 'porch_terrace_socle';
      root.add(mesh);
    };
    const doorZ = porch.sliding_door_z,
      doorW = 1.1;
    // The side panel starts at floor level until the raised plinth begins.
    for (const [a, b] of [
      [z, doorZ - doorW / 2],
      [doorZ + doorW / 2, z + d],
    ]) {
      if (a < plinthStart) panel(a, Math.min(b, plinthStart));
      if (b > plinthStart) {
        socle(Math.max(a, plinthStart), b);
        panel(Math.max(a, plinthStart), b, s);
      }
    }
    for (const zz of [z, z + d]) {
      const sill = zz === z && !porch.rear_socle ? 0 : s;
      if (sill) {
        const base = box(w, sill, 0.12, white, x + w / 2, sill / 2, zz);
        base.name = zz === z ? 'porch_rear_socle' : 'porch_front_socle';
        root.add(base);
      }
      const glazing = box(w, h - sill, 0.025, glass, x + w / 2, (h + sill) / 2, zz);
      glazing.name = zz === z ? 'porch_rear_glass' : 'porch_front_glass';
      root.add(glazing);
    }
    const frameZ = new Set([z, z + d, plinthStart, doorZ - doorW / 2, doorZ + doorW / 2]);
    for (let zz = plinthStart; zz < z + d; zz += 1.05) frameZ.add(zz);
    for (const zz of frameZ) root.add(box(0.045, h, 0.045, frame, x + w, h / 2, zz));
    root.add(box(0.045, 0.045, d, frame, x + w, h, z + d / 2));
    for (const [a, b] of [[plinthStart, z + d]])
      root.add(box(0.045, 0.045, b - a, frame, x + w, s, (a + b) / 2));
    for (const zz of [z, z + d])
      for (const yy of [zz === z && !porch.rear_socle ? 0.025 : s, h])
        root.add(box(w, 0.045, 0.045, frame, x + w / 2, yy, zz));
    const topFrame = new THREE.Group();
    topFrame.name = 'porch_top_connections';
    root.add(topFrame);
    topFrame.add(box(0.055, 0.065, d, frame, x, h, z + d / 2));
    for (let zz = z; zz < z + d; zz += 1.05)
      topFrame.add(box(w, 0.065, 0.055, frame, x + w / 2, h, zz));
    topFrame.add(box(w, 0.065, 0.055, frame, x + w / 2, h, z + d));
    const door = new THREE.Group();
    door.name = 'porch_glass_sliding_door';
    door.position.set(x + w + 0.04, 0, doorZ);
    root.add(door);
    door.add(
      box(0.035, h - 0.06, doorW, glass, 0, h / 2, 0),
      box(0.055, 0.045, doorW, frame, 0, h - 0.03, 0),
      box(0.055, 0.045, doorW, frame, 0, 0.03, 0),
    );
    for (const zz of [-doorW / 2, doorW / 2]) door.add(box(0.055, h, 0.045, frame, 0, h / 2, zz));
    door.add(box(0.045, 0.26, 0.03, frame, 0.06, h * 0.48, -doorW * 0.36));
    const roofStart = porch.solid_roof_until || z + d;
    if (roofStart < z + d) {
      const roof = box(
        w,
        0.035,
        z + d - roofStart,
        glass,
        x + w / 2,
        h - 0.02,
        (roofStart + z + d) / 2,
      );
      roof.name = 'porch_glass_roof';
      root.add(roof);
    }
  }
  buildOpenGarage(garage, parent, floorId) {
    const [x, z, w, d] = garage.rect,
      h = garage.height,
      root = new THREE.Group();
    root.name = 'open_garage';
    root.userData = { floorId, selectKind: 'floor', editorOutdoor: true };
    parent.add(root);
    this.pickables.push(root);
    const wall = this.materials.facade,
      floor = basic('#858c8d');
    const slab = box(w, 0.12, d, floor, x + w / 2, -0.06, z + d / 2);
    slab.name = 'open_garage_floor';
    root.add(slab);
    const full = new THREE.Group();
    full.name = 'open_garage_full_shell';
    full.userData.overviewOnly = true;
    root.add(full);
    full.add(
      box(w, 0.18, d, wall, x + w / 2, h - 0.27, z + d / 2),
      box(0.16, h - 0.36, d, wall, x + 0.08, (h - 0.36) / 2, z + d / 2),
      box(0.16, h - 0.36, d, wall, x + w - 0.08, (h - 0.36) / 2, z + d / 2),
      box(w, h - 0.36, 0.16, wall, x + w / 2, (h - 0.36) / 2, z + 0.08),
      box(w, 0.2, 0.18, wall, x + w / 2, h - 0.46, z + d - 0.09),
    );
    const cut = new THREE.Group(),
      cutH = Math.min(this.model.wall_cut_height || 1.15, h - 0.36);
    cut.name = 'open_garage_cutaway';
    cut.userData = { interiorOnly: true, cutawayOnly: true };
    root.add(cut);
    cut.add(
      box(0.16, cutH, d, wall, x + 0.08, cutH / 2, z + d / 2),
      box(0.16, cutH, d, wall, x + w - 0.08, cutH / 2, z + d / 2),
      box(w, cutH, 0.16, wall, x + w / 2, cutH / 2, z + 0.08),
    );
  }
  buildRoof(floor, parent, r = floor.roof) {
    const [cx, cz] = r.center,
      main = r === floor.roof,
      root = new THREE.Group();
    root.name = main ? 'timber_overhanging_roof' : 'timber_overhanging_roof_' + r.id;
    root.userData = {
      floorId: floor.id,
      roofId: main ? 'roof' : r.id,
      selectKind: this.editor ? 'roof' : 'floor',
      overviewOnly: true,
      editorRoof: true,
    };
    parent.add(root);
    this.pickables.push(root);
    const timber = this.floorMaterials.timber,
      metal = basic(r.color || this.appearance.roof, { metalness: 0.58, roughness: 0.4 }),
      // The covering: standing seams from a small texture laid in metres.
      cover = metal.clone();
    cover.map = this.roofMap;
    cover.roughness = 0.46;
    const edges = roofEdges(r);
    for (const [index, [start, end]] of roofPlanes(r).entries()) {
      const z = (start + end) / 2,
        height = roofHeight(r, z),
        rise = roofHeight(r, end) - roofHeight(r, start);
      const depth = r.type === 'gable' ? Math.hypot(end - start, rise) : end - start,
        angle = -Math.atan2(rise, end - start);
      const section = (w, h, material, x, y, name) => {
        const mesh = box(w, h, depth, material, x, height + y, z);
        mesh.rotation.x = angle;
        mesh.name = name || '';
        mesh.userData.snowSurface = name === 'overview_roof' || name === 'overview_roof_back';
        root.add(mesh);
        return mesh;
      };
      metreUV(section(r.width, 0.075, cover, cx, 0, index ? 'overview_roof_back' : 'overview_roof').geometry);
      section(r.width, 0.1, timber, cx, -0.09, 'timber_roof_underside');
      for (let i = 0; i <= 14; i++)
        section(0.08, 0.17, timber, cx - r.width / 2 + (i * r.width) / 14, -0.2);
      for (const side of [-1, 1])
        section(0.055, 0.1, metal, cx + (side * r.width) / 2, 0.025, 'roof_edge_trim');
      if (edges.ridge !== null) {
        // Half of the ridge cap, lying on this plane just below the ridge.
        const zz = edges.ridge + (index ? 0.085 : -0.085),
          cap = box(
            r.width + 0.05,
            0.03,
            0.19,
            metal,
            cx,
            roofHeight(r, zz) + 0.0375 / Math.cos(angle) + 0.016,
            zz,
          );
        cap.rotation.x = angle;
        cap.castShadow = false;
        root.add(cap);
      }
    }
    // A flat roof gets an upstand around its edge instead of gutters.
    if (edges.flat) {
      const [x0, z0] = [cx - r.width / 2, cz - r.depth / 2],
        top = (zz) => roofHeight(r, zz) + 0.09,
        rim = boxes(
          [
            [r.width, 0.16, 0.07, cx, top(z0), z0 + 0.035],
            [r.width, 0.16, 0.07, cx, top(z0 + r.depth), z0 + r.depth - 0.035],
            [0.07, 0.16, r.depth, x0 + 0.035, top(cz), cz],
            [0.07, 0.16, r.depth, x0 + r.width - 0.035, top(cz), cz],
          ],
          metal,
        );
      rim.name = 'roof_parapet';
      root.add(rim);
    }
    // Gutters along the eaves and downpipes to the ground. The part of a
    // pipe below this storey only shows with the whole house.
    const lowest = Math.min(...this.model.floors.map((f) => f.elevation)) - floor.elevation,
      gutters = [],
      below = [];
    for (const eave of edges.eaves) {
      const y = roofHeight(r, eave.z) - 0.12,
        spots = downpipeSpots(r, eave);
      gutters.push(pipe([cx - r.width / 2, y, spots.gutterZ], [cx + r.width / 2, y, spots.gutterZ], 0.055));
      for (const x of spots.x) {
        const bend = y - 0.32;
        gutters.push(pipe([x, y - 0.03, spots.gutterZ], [x, bend, spots.wallZ], 0.035));
        gutters.push(pipe([x, bend + 0.02, spots.wallZ], [x, Math.max(0, lowest + 0.06), spots.wallZ], 0.035));
        if (lowest < -0.05) below.push(pipe([x, 0.02, spots.wallZ], [x, lowest + 0.06, spots.wallZ], 0.035));
      }
    }
    for (const [list, name] of [
      [gutters, 'roof_gutters'],
      [below, 'roof_downpipes_below'],
    ]) {
      if (!list.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(list, false), this.materials.gutter);
      for (const g of list) g.dispose();
      mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (name === 'roof_downpipes_below') mesh.userData.wholeHouseOnly = true;
      root.add(mesh);
    }
    for (const [index, extension] of roofExtensions(r).entries()) {
      const [bx, bz, bw, bd] = extension.rect,
        bcz = bz + bd / 2,
        by = roofHeight(r, bcz),
        angle = -Math.atan2(roofHeight(r, bz + bd) - roofHeight(r, bz), bd);
      const extensionRoof = box(bw, 0.075, bd, cover, bx + bw / 2, by + 0.03, bcz);
      metreUV(extensionRoof.geometry);
      extensionRoof.rotation.x = angle;
      extensionRoof.name = 'roof_extension_' + index;
      extensionRoof.userData.snowSurface = true;
      root.add(extensionRoof);
      const extensionLining = box(bw, 0.1, bd, timber, bx + bw / 2, by - 0.06, bcz);
      extensionLining.rotation.x = angle;
      extensionLining.name = 'roof_extension_timber_soffit';
      root.add(extensionLining);
      for (const zz of [bz + 0.07, bz + bd - 0.07]) {
        const fascia = box(bw, 0.16, 0.1, timber, bx + bw / 2, roofHeight(r, zz) - 0.1, zz);
        fascia.name = 'roof_extension_timber_fascia';
        root.add(fascia);
      }
      for (const xx of [bx + 0.05, bx + bw - 0.05]) {
        const fascia = box(0.1, 0.16, bd, timber, xx, by - 0.1, bcz);
        fascia.rotation.x = angle;
        fascia.name = 'roof_extension_timber_fascia';
        root.add(fascia);
      }
    }
    const frontZ = cz + r.depth / 2 - 0.18,
      frontY = roofHeight(r, frontZ);
    root.add(box(r.width, 0.2, 0.14, timber, cx, frontY - 0.18, frontZ));
    const supports = r.supports;
    if (supports?.x?.length) {
      const upperY = roofHeight(r, supports.upper_z) - 0.22,
        connectors = new THREE.Group();
      connectors.name = 'roof_terrace_connections';
      root.add(connectors);
      for (const [i, xx] of supports.x.entries()) {
        const a = [xx, supports.lower_y, supports.lower_z],
          b = [xx, upperY, supports.upper_z],
          post = beam(a, b, this.materials.metal, supports.width);
        post.name = 'slanted_roof_support_' + i;
        post.userData.endpoints = { from: a, to: b };
        root.add(post);
        const foot = softBox(
          0.16,
          0.035,
          0.16,
          this.materials.metal,
          xx,
          supports.lower_y + 0.018,
          supports.lower_z,
          0.012,
        );
        foot.name = 'roof_support_foot_' + i;
        root.add(foot);
        const zAt = (y) =>
          supports.lower_z +
          ((supports.upper_z - supports.lower_z) * (y - supports.lower_y)) /
            (upperY - supports.lower_y);
        if (supports.lower_y < 0) {
          const railY = supports.lower_y + supports.railing_height;
          connectors.add(
            beam(
              [xx, railY, zAt(railY)],
              [xx, railY, supports.lower_z],
              this.materials.metal,
              0.065,
            ),
          );
        }
        const anchorZ = supports.anchor_z ?? floor.depth;
        connectors.add(
          beam(
            [xx, upperY, supports.upper_z],
            [xx, roofHeight(r, anchorZ) - 0.2, anchorZ],
            this.materials.metal,
            0.065,
          ),
        );
      }
      connectors.add(
        box(
          supports.x.at(-1) - supports.x[0] + 0.1,
          0.075,
          0.075,
          this.materials.metal,
          (supports.x[0] + supports.x.at(-1)) / 2,
          upperY,
          supports.upper_z,
        ),
      );
    }
  }
  buildWall(floor, wall, group, exterior = false, fullInterior = false) {
    const start = wall.from_ || wall.from,
      length = Math.hypot(wall.to[0] - start[0], wall.to[1] - start[1]);
    const root = new THREE.Group();
    root.position.set(start[0], wall.elevation ?? 0, start[1]);
    root.rotation.y = -Math.atan2(wall.to[1] - start[1], wall.to[0] - start[0]);
    root.name = `${exterior ? 'exterior_' : fullInterior ? 'overview_' : ''}wall_${floor.id}_${wall.id}`;
    if (exterior) root.userData = { floorId: floor.id, selectKind: 'floor' };
    else if (this.editor && !fullInterior)
      root.userData = { floorId: floor.id, wallId: wall.id, selectKind: 'wall' };
    group.add(root);
    if (root.userData.selectKind) this.pickables.push(root);
    const fullHeight = exterior || fullInterior,
      // The cutaway never rises above the wall's own height.
      height = fullHeight
        ? wall.height || 1.15
        : Math.min(wall.height || 1.15, wall.full_height ?? Infinity),
      t = wall.thickness || 0.14;
    const baseWall = wall.glass_partition
      ? basic('#afd7de', {
          transparent: true,
          opacity: 0.2,
          roughness: 0.12,
          metalness: 0.1,
          depthWrite: false,
        })
      : exterior
        ? this.materials.facade
        : this.materials.wall;
    const wallMaterial = wall.color ? baseWall.clone() : baseWall;
    if (wall.color) wallMaterial.color.set(wall.color);
    const openings = floor.openings
        .filter((o) => o.wall === wall.id)
        .sort((a, b) => a.offset - b.offset),
      // A wall of the outside of the house, in the shell or in the cutaway.
      outer = exterior || (!wall.glass_partition && exteriorWallIds(floor).has(wall.id)),
      sills = [];
    // The top of a full-height wall follows the roof over each part of it and
    // steps where a roof or the floor above ends.
    const profile = fullHeight
        ? wallTopProfile(this.model, floor, wall)
        : [
            [0, height],
            [length, height],
          ],
      topBetween = (a, b) => profileMin(profile, a, b);
    const piece = (a, b, h = null, y = null, bottom = 0) => {
      if (b - a <= 0.002) return;
      if (h !== null) {
        if (h > 0.002) root.add(box(b - a, h, t, wallMaterial, (a + b) / 2, y ?? h / 2));
        return;
      }
      const shape = new THREE.Shape();
      shape.moveTo(a, bottom);
      shape.lineTo(b, bottom);
      for (const [s, y] of profileSlice(profile, a, b).reverse()) shape.lineTo(s, y);
      shape.closePath();
      const geometry = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false });
      geometry.translate(0, 0, -t / 2);
      const mesh = new THREE.Mesh(geometry, wallMaterial);
      mesh.castShadow = mesh.receiveShadow = true;
      root.add(mesh);
    };
    let cursor = 0;
    for (const opening of openings) {
      const a = opening.offset - opening.width / 2,
        b = opening.offset + opening.width / 2;
      piece(cursor, a);
      let sill =
        opening.kind === 'window'
          ? fullHeight
            ? (opening.sill ?? 0.85)
            : Math.min(opening.sill ?? 0.3, 0.3)
          : 0.03;
      const wantedTop = opening.height
        ? sill + opening.height
        : opening.kind === 'garage'
          ? 2.55
          : 2.25;
      const top = fullHeight
        ? Math.min(wantedTop, topBetween(a, b) - 0.1)
        : Math.min(opening.height ? sill + opening.height : height - 0.045, height - 0.045);
      // A low wall or roof can leave less room than the sill: shrink the opening
      // from below instead of drawing it upside down.
      if (top - sill < 0.05) sill = Math.max(0.03, top - 0.05);
      if (sill > 0.04) piece(a, b, sill, sill / 2);
      piece(a, b, null, null, top);
      const actorRoot = new THREE.Group();
      actorRoot.position.set(a, sill, 0);
      actorRoot.name = `opening_${floor.id}_${opening.id}`;
      actorRoot.userData = {
        openingId: opening.id,
        entity: opening.entity || undefined,
        cover: opening.cover || undefined,
        floorId: floor.id,
        selectKind: 'opening',
        opening,
      };
      root.add(actorRoot);
      const w = opening.width,
        h = top - sill;
      const frame = outer ? this.materials.windowFrame : this.materials.frame;
      // The fixed frame as one mesh.
      actorRoot.add(
        boxes(
          [
            [0.05, h, 0.085, 0.025, h / 2, 0],
            [0.05, h, 0.085, w - 0.025, h / 2, 0],
            [w, 0.05, 0.085, w / 2, 0.025, 0],
            [w, 0.05, 0.085, w / 2, h - 0.025, 0],
          ],
          frame,
        ),
      );
      // A sill outside each window of the house shell.
      if (exterior && opening.kind === 'window' && sill > 0.12)
        sills.push([
          w + 0.1,
          0.035,
          0.11,
          (a + b) / 2,
          sill - 0.02,
          wallOutsideSign(floor, wall, opening.offset) * (t / 2 + 0.04),
        ]);
      const hinge = new THREE.Group();
      hinge.name = `hinge_${floor.id}_${opening.id}`;
      actorRoot.add(hinge);
      const glazed = opening.kind !== 'door' || opening.glazed === true;
      const glassMaterial = basic(
        glazed ? (exterior ? this.appearance.glazing : '#b3d1d4') : '#a68b69',
        {
          transparent: glazed,
          opacity: glazed ? (exterior ? 0.24 : 0.48) : 1,
          depthWrite: !glazed,
          metalness: glazed ? 0.3 : 0,
          roughness: glazed ? 0.07 : 0.72,
          side: THREE.DoubleSide,
        },
      );
      if (glazed) glassReflections(glassMaterial);
      const actor = {
        floor: floor.id,
        opening,
        root: actorRoot,
        hinge,
        material: glassMaterial,
        glazed,
        exterior,
        openHeight: h,
        target: 0,
        value: 0,
        known: !opening.entity,
        basePosition: new THREE.Vector3(),
        closedPanelWidth: w - 0.1,
      };
      if (opening.kind === 'sliding') {
        actorRoot.add(box(w / 2 - 0.05, h - 0.1, 0.028, glassMaterial, w * 0.25, h / 2, -0.045));
        const panel = box(w / 2 - 0.05, h - 0.1, 0.045, glassMaterial, w * 0.75, h / 2, 0.035);
        hinge.add(panel);
        actor.panel = panel;
        actor.slideDistance = -w * 0.47;
        hinge.add(
          boxes(
            [
              [0.045, h - 0.08, 0.065, w * 0.5 + 0.025, h / 2, 0.04],
              [0.045, h - 0.08, 0.065, w - 0.025, h / 2, 0.04],
              [w / 2, 0.045, 0.065, w * 0.75, 0.05, 0.04],
              [w / 2, 0.045, 0.065, w * 0.75, h - 0.05, 0.04],
            ],
            frame,
          ),
          box(0.025, 0.2, 0.06, this.materials.metal, w * 0.52, h * 0.45, 0.1),
        );
        // The fixed pane's frame, behind the sliding one.
        actorRoot.add(
          boxes(
            [
              [0.04, h - 0.1, 0.05, w * 0.5 - 0.02, h / 2, -0.045],
              [w / 2 - 0.05, 0.04, 0.05, w * 0.25, 0.07, -0.045],
              [w / 2 - 0.05, 0.04, 0.05, w * 0.25, h - 0.07, -0.045],
            ],
            frame,
          ),
        );
      } else if (opening.kind === 'garage') {
        const doorMaterial = basic('#c8cccb', {
          metalness: 0.15,
          roughness: 0.65,
          map: (this.garageMap ??= garageDoorTexture()),
        });
        actor.material = doorMaterial;
        actor.glazed = false;
        const panel = box(w - 0.1, h - 0.1, 0.065, doorMaterial, w / 2, h / 2, 0);
        panel.name = 'garage_sectional_panel';
        hinge.add(panel);
        actor.panel = panel;
      } else {
        const right = opening.hinge === 'right';
        hinge.position.x = right ? w - 0.05 : 0.05;
        actor.sign = right ? -1 : 1;
        const material = glassMaterial,
          center = ((right ? -1 : 1) * (w - 0.1)) / 2,
          leaf = [[w - 0.1, h - 0.1, 0.045, center, h / 2, 0]];
        // A solid door leaf gets two raised panels on both faces.
        if (opening.kind === 'door' && !glazed && w > 0.5 && h > 1.4) {
          const pw = w - 0.36;
          leaf.push(
            [pw, h * 0.5 - 0.3, 0.071, center, h * 0.75 - 0.03, 0],
            [pw, h * 0.42 - 0.22, 0.071, center, h * 0.21 + 0.11, 0],
          );
        }
        hinge.add(boxes(leaf, material));
        const sash = [
          [w - 0.1, 0.04, 0.065, center, 0.05, 0],
          [w - 0.1, 0.04, 0.065, center, h - 0.05, 0],
          [0.04, h - 0.08, 0.065, right ? -0.02 : 0.02, h / 2, 0],
          [0.04, h - 0.08, 0.065, right ? -(w - 0.1) : w - 0.1, h / 2, 0],
        ];
        // A wide window shows two panes.
        if (opening.kind === 'window' && w >= 1.5) sash.push([0.045, h - 0.1, 0.065, center, h / 2, 0]);
        if (opening.kind !== 'door' || glazed) hinge.add(boxes(sash, frame));
        if (opening.kind === 'door') {
          // A lever handle with its rose on both sides of the door.
          const hx = right ? -(w - 0.19) : w - 0.19,
            dir = right ? 1 : -1;
          hinge.add(
            boxes(
              [-1, 1].flatMap((side) => [
                [0.05, 0.11, 0.012, hx, h * 0.47, side * 0.03],
                [0.13, 0.022, 0.022, hx + dir * 0.05, h * 0.48, side * 0.05],
              ]),
              this.materials.metal,
            ),
          );
        }
      }
      const outsideSign = wallOutsideSign(floor, wall, opening.offset);
      for (const cover of buildOpeningCovers(this.coverKit, {
        states: this.states,
        floorId: floor.id,
        opening,
        root: actorRoot,
        openingActor: actor,
        frame: this.materials.frame,
        exterior,
        outsideSign,
        sill,
        h,
        t,
        // No room above the opening (a cutaway, a low wall or a roof lowered its
        // top): head boxes, rods and awnings above it are left out.
        cut: top < wantedTop - 0.001,
      })) {
        this.coverActors.push(cover);
        if (cover.entity === opening.cover)
          Object.assign(actor, { shutter: cover.shutter, coverActor: cover });
      }
      this.actors.push(actor);
      this.pickables.push(actorRoot);
      cursor = b;
    }
    piece(cursor, length);
    if (sills.length) {
      const ledge = boxes(sills, this.materials.sill);
      ledge.name = 'window_sills';
      ledge.castShadow = false;
      root.add(ledge);
    }
    // A continuous plaster finish hides raster seams at slab and wall joins.
    // It belongs to this storey's shell, so cutaways and transitions keep working.
    if (exterior && !wall.glass_partition && wall.continuous_finish !== false) {
      const finish = new THREE.Shape();
      finish.moveTo(0, -0.18);
      finish.lineTo(length, -0.18);
      // Beside the slab of the floor above, the skin also covers the slab edge.
      const skinTop = wallTopProfile(this.model, floor, wall, { extra: 0.18 });
      for (const [s, y] of profileSlice(skinTop, 0, length).reverse()) finish.lineTo(s, y);
      finish.closePath();
      for (const o of openings) {
        const a = o.offset - o.width / 2,
          b = o.offset + o.width / 2,
          wantedSill = o.kind === 'window' ? (o.sill ?? 0.85) : 0.03,
          wanted = o.height ? wantedSill + o.height : o.kind === 'garage' ? 2.55 : 2.25,
          top = Math.min(wanted, topBetween(a, b) - 0.1),
          // The same shrinking as the wall pieces above, so the hole matches the window.
          sill = top - wantedSill < 0.05 ? Math.max(0.03, top - 0.05) : wantedSill,
          hole = new THREE.Path();
        hole.moveTo(a, sill);
        hole.lineTo(a, top);
        hole.lineTo(b, top);
        hole.lineTo(b, sill);
        hole.closePath();
        finish.holes.push(hole);
      }
      const finishMaterial = this.materials.facade.clone();
      finishMaterial.side = THREE.DoubleSide;
      // The skin lies 3 mm in front of the wall pieces; without an offset their
      // edges flicker through it as dotted lines.
      finishMaterial.polygonOffset = true;
      finishMaterial.polygonOffsetFactor = -1;
      finishMaterial.polygonOffsetUnits = -4;
      const skin = new THREE.Mesh(new THREE.ShapeGeometry(finish), finishMaterial);
      skin.name = 'continuous_facade_finish';
      skin.position.z =
        wallOutsideSign(floor, wall, length / 2) * ((wall.thickness || 0.14) / 2 + 0.003);
      skin.castShadow = skin.receiveShadow = true;
      root.add(skin);
    }
    // A darker plinth band at the foot of the lowest storey's outside walls,
    // left open under doors and low windows.
    if (
      exterior &&
      !wall.glass_partition &&
      floor.elevation <= Math.min(...this.model.floors.map((f) => f.elevation))
    ) {
      const top = 0.3,
        bottom = -0.18,
        spans = plinthSpans(
          length,
          openings.map((o) => ({
            a: o.offset - o.width / 2,
            b: o.offset + o.width / 2,
            sill: o.kind === 'window' ? (o.sill ?? 0.85) : 0,
          })),
          top,
        );
      if (spans.length) {
        const z = wallOutsideSign(floor, wall, length / 2) * ((wall.thickness || 0.14) / 2 + 0.011),
          band = boxes(
            spans.map(([s0, s1]) => [s1 - s0, top - bottom, 0.016, (s0 + s1) / 2, (top + bottom) / 2, z]),
            this.materials.plinth,
          );
        // Plaster grain in metres, like the facade skin.
        const uv = band.geometry.attributes.uv,
          position = band.geometry.attributes.position;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i), position.getY(i));
        band.name = 'facade_plinth';
        band.castShadow = false;
        root.add(band);
      }
    }
  }
  buildStairs(stair, group, floorId) {
    const [x, z, w, d] = stair.rect,
      n = stair.steps_per_flight || 8,
      rise = stair.rise || 3.1,
      landing = stair.landing || 0.8,
      run = d - landing,
      flight = (w - 0.12) / 2,
      base = stair.base || 0,
      cutHeight = this.model.wall_cut_height || 1.15;
    const root = new THREE.Group();
    root.position.set(x, base, z);
    root.name = 'stair_' + floorId + '_' + stair.id;
    root.userData = { floorId, stair, selectKind: 'stair', editorOutdoor: !!stair.exterior };
    group.add(root);
    this.stairGroups.push(root);
    this.pickables.push(root);
    const full = new THREE.Group(),
      cut = new THREE.Group();
    full.name = stair.exterior ? 'exterior_stairs_full' : 'return_stairs_full';
    full.userData = { overviewOnly: true, editorOutdoorStair: !!stair.exterior };
    cut.name = stair.exterior ? 'exterior_stairs_cutaway' : 'return_stairs_cutaway';
    cut.userData = { interiorOnly: true, cutawayOnly: true, editorOutdoorStair: !!stair.exterior };
    root.add(full, cut);
    const clipped = (mesh) => {
      mesh.updateMatrix();
      const source = mesh.geometry,
        index = source.index,
        position = source.attributes.position,
        uv = source.attributes.uv,
        out = [],
        outUV = [],
        minY = stair.descending
          ? this.editor
            ? -0.43
            : -rise - 0.22
          : stair.exterior && base < 0
            ? -0.43
            : -0.22,
        maxY = cutHeight;
      const matrix = mesh.matrix;
      // Clip triangles, rather than flattening every tall step into a solid block.
      const clip = (poly, y, above) => {
        const result = [];
        let previous = poly.at(-1);
        if (!previous) return result;
        let was = above ? previous.p.y >= y : previous.p.y <= y;
        for (const current of poly) {
          const is = above ? current.p.y >= y : current.p.y <= y;
          if (is !== was) {
            const t = (y - previous.p.y) / (current.p.y - previous.p.y);
            result.push({
              p: previous.p.clone().lerp(current.p, t),
              uv: previous.uv.clone().lerp(current.uv, t),
            });
          }
          if (is) result.push(current);
          previous = current;
          was = is;
        }
        return result;
      };
      const count = index ? index.count : position.count;
      for (let i = 0; i < count; i += 3) {
        let triangle = [];
        for (let k = 0; k < 3; k++) {
          const v = index ? index.getX(i + k) : i + k;
          triangle.push({
            p: new THREE.Vector3().fromBufferAttribute(position, v).applyMatrix4(matrix),
            uv: uv ? new THREE.Vector2().fromBufferAttribute(uv, v) : new THREE.Vector2(),
          });
        }
        triangle = clip(clip(triangle, minY - base, true), maxY - base, false);
        for (let k = 1; k < triangle.length - 1; k++)
          for (const v of [triangle[0], triangle[k], triangle[k + 1]]) {
            out.push(v.p.x, v.p.y, v.p.z);
            outUV.push(v.uv.x, v.uv.y);
          }
      }
      if (!out.length) return;
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(outUV, 2));
      geometry.computeVertexNormals();
      const section = new THREE.Mesh(geometry, mesh.material);
      section.name = 'cutaway_' + mesh.name;
      section.castShadow = section.receiveShadow = true;
      section.userData.batchable = true;
      if (stair.descending) section.userData.ignoreFit = true;
      cut.add(section);
    };
    const add = (mesh) => {
      mesh.userData.batchable = true;
      full.add(mesh);
      if (!(stair.exterior && base < 0 && /handrail|rail_post/.test(mesh.name))) clipped(mesh);
    };
    const handrail = (a, b, name = 'stair_handrail') => {
      const rail = beam(a, b, this.materials.metal, 0.035);
      rail.name = name;
      add(rail);
    };
    if (stair.kind === 'straight') {
      const width = Math.min(w, Math.max(0.05, (stair.enclosed_max_x ?? x + w) - x)),
        steps = stair.steps || 17,
        dy = rise / steps;
      for (let i = 0; i < steps; i++) {
        const height = (rise * (steps - i)) / steps,
          zz = ((i + 0.5) * d) / steps;
        const step = box(
          width,
          0.105,
          d / steps + 0.012,
          this.materials.stairs,
          width / 2,
          height - 0.0525,
          zz,
        );
        step.name = 'straight_tread_' + i;
        add(step);
        const riser = box(
          width,
          dy,
          0.06,
          this.materials.stairs,
          width / 2,
          height - dy / 2,
          zz + d / steps / 2,
        );
        riser.name = 'straight_riser_' + i;
        add(riser);
      }
      const slab = box(
        width,
        0.16,
        Math.hypot(d, rise),
        this.materials.stairs,
        width / 2,
        rise / 2 - 0.18,
        d / 2,
      );
      slab.rotation.x = Math.atan2(rise, d);
      slab.name = 'exterior_stair_underside';
      add(slab);
      // Wall-mounted handrails on both sides of the enclosed flight.
      const railHeight = 0.72,
        startZ = Math.min(d * 0.4, (d * (railHeight + 0.12)) / rise);
      for (const xx of [0.07, width - 0.07]) {
        handrail([xx, rise * (1 - startZ / d) + railHeight, startZ], [xx, railHeight, d - 0.06]);
        for (let i = 1; i <= 4; i++) {
          const zz = startZ + ((d - startZ) * i) / 4,
            yy = rise * (1 - zz / d);
          handrail([xx, yy + 0.08, zz], [xx, yy + railHeight, zz], 'stair_rail_post');
        }
      }
      const landingMesh = box(
        width,
        0.12,
        0.36,
        this.floorMaterials.stone,
        width / 2,
        -0.06,
        d + 0.18,
      );
      landingMesh.name = 'exterior_lower_arrival';
      add(landingMesh);
      if (base < 0) {
        const sectionLength = Math.min(d, (0.43 / rise) * d),
          end = new THREE.Mesh(
            new THREE.BoxGeometry(width, 0.15, sectionLength),
            this.materials.facade,
          );
        end.position.set(width / 2, -base - 0.48, sectionLength / 2);
        end.name = 'closed_exterior_arrival_section';
        cut.add(end);
      }
      root.position.set(x + w / 2, base, z + d / 2);
      full.position.set(-w / 2, 0, -d / 2);
      cut.position.copy(full.position);
      root.rotation.y = ((stair.rotation || 0) * Math.PI) / 180;
      return;
    }
    const ramp = (xx, y0, z0, y1, z1) => {
      const slab = box(
        flight,
        0.14,
        Math.hypot(z1 - z0, y1 - y0),
        this.materials.stairs,
        xx,
        (y0 + y1) / 2 - 0.13,
        (z0 + z1) / 2,
      );
      slab.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
      slab.name = 'sloping_stair_underside';
      add(slab);
    };
    for (let i = 0; i < n; i++) {
      for (const upper of [false, true]) {
        const height = upper ? rise / 2 + ((i + 1) * rise) / (2 * n) : ((i + 1) * rise) / (2 * n),
          zz = upper ? landing + ((i + 0.5) * run) / n : d - ((i + 0.5) * run) / n,
          xx = upper ? w - flight / 2 : flight / 2,
          tread = box(
            flight,
            0.105,
            run / n + 0.012,
            this.materials.stairs,
            xx,
            height - 0.0525,
            zz,
          );
        tread.name = (upper ? 'upper' : 'lower') + '_tread_' + i;
        add(tread);
        const riser = box(
          flight,
          rise / (2 * n),
          0.045,
          this.materials.stairs,
          xx,
          height - rise / (4 * n),
          zz + ((upper ? -1 : 1) * run) / n / 2,
        );
        riser.name = 'closed_riser';
        add(riser);
      }
    }
    ramp(flight / 2, 0, d, rise / 2, landing);
    ramp(w - flight / 2, rise / 2, landing, rise, d);
    const half = box(w, 0.14, landing, this.materials.stairs, w / 2, rise / 2 - 0.07, landing / 2);
    half.name = 'half_landing';
    add(half);
    const upper = box(
      flight,
      0.16,
      0.26,
      this.materials.stairs,
      w - flight / 2,
      rise - 0.08,
      d + 0.12,
    );
    upper.name = 'upper_floor_landing';
    add(upper);
    for (const xx of [flight, w - flight]) {
      const upperFlight = xx > w / 2;
      handrail([xx, rise / 2 + 0.74, landing], [xx, (upperFlight ? rise : 0) + 0.74, d]);
      for (let i = 0; i <= 4; i++) {
        const zz = landing + (i * run) / 4,
          yy = upperFlight
            ? rise / 2 + (((zz - landing) / run) * rise) / 2
            : (((d - zz) / run) * rise) / 2;
        handrail([xx, yy, zz], [xx, yy + 0.74, zz], 'stair_rail_post');
      }
    }
    if (stair.descending && !this.editor) {
      const well = new THREE.Group();
      well.name = 'descending_stairwell';
      cut.add(well);
      for (const [xx, zz, ww, dd] of [
        [-0.045, d / 2, 0.09, d],
        [w + 0.045, d / 2, 0.09, d],
        [w / 2, -0.045, w, 0.09],
      ]) {
        const wall = box(ww, rise, dd, this.materials.wall, xx, rise / 2, zz);
        wall.name = 'stairwell_lining';
        wall.userData.ignoreFit = true;
        well.add(wall);
      }
      const lower = box(flight, 0.12, 0.55, this.floorMaterials.tile, flight / 2, -0.06, d + 0.26);
      lower.name = 'lower_floor_arrival';
      lower.userData.ignoreFit = true;
      well.add(lower);
    }
    root.position.set(x + w / 2, base, z + d / 2);
    full.position.set(-w / 2, 0, -d / 2);
    cut.position.copy(full.position);
    root.rotation.y = ((stair.rotation || 0) * Math.PI) / 180;
  }

  buildBuiltin(item, group, floor) {
    if (item.kind !== 'fireplace') return;
    const [x, z, w, d] = item.rect,
      root = new THREE.Group();
    root.name = 'builtin_' + item.id;
    root.position.set(
      x,
      floorHeightAt(floor, [x + w / 2, z + d / 2]) +
        (Number.isFinite(item.elevation) ? item.elevation : 0),
      z,
    );
    group.add(root);
    const stone = basic('#c5b08a'),
      dark = basic('#232827', { roughness: 0.3 }),
      logs = basic('#806042');
    root.add(
      box(w, 0.19, d, stone, w / 2, 0.17, d / 2),
      box(w * 0.14, 1.2, d, stone, w * 0.93, 0.6, d / 2),
      box(w, 0.23, d, stone, w / 2, 1.13, d / 2),
      box(w * 0.6, 0.63, 0.08, dark, w * 0.61, 0.69, d * 0.93),
      box(w * 0.34, 0.1, d * 0.8, stone, w * 0.18, 0.33, d / 2),
    );
    for (let i = 0; i < 7; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.053, d * 0.7, 8), logs);
      log.rotation.x = Math.PI / 2;
      log.position.set(0.12 + (i % 4) * 0.13, 0.15 + Math.floor(i / 4) * 0.1, d / 2);
      root.add(log);
    }
  }
  buildFurniture(floor, item, parent) {
    const group = new THREE.Group();
    group.position.set(
      item.position[0],
      0.045 + groundHeight(floor, item) + itemElevation(item),
      item.position[1],
    );
    group.rotation.y = ((item.rotation || 0) * Math.PI) / 180;
    group.name = 'furniture_' + floor.id + '_' + item.id;
    group.userData = {
      furnitureId: item.id,
      floorId: floor.id,
      selectKind: 'furniture',
      entity: item.entity,
      overviewOnly: Number.isFinite(item.base_height),
      outdoorPlacement: true,
    };
    const [w, d] = item.size;
    const fabric = basic(item.color || '#657680', { map: this.fabricMap, roughness: 0.94 }),
      wood = basic(item.color || '#9c8467'),
      light = basic(item.color || '#d4d5ce'),
      dark = basic('#18252e', { roughness: 0.32 }),
      ceramic = basic(item.color || '#e6e6df', { roughness: 0.24 });
    const add = (ww, h, dd, m, x = 0, y = h / 2, z = 0) =>
      group.add(softBox(ww, h, dd, m, x, y, z, 0.022));
    if (item.kind === 'table' || item.kind === 'desk') {
      add(w, 0.09, d, wood, 0, 0.72);
      for (const x of [-w * 0.4, w * 0.4])
        for (const z of [-d * 0.35, d * 0.35]) add(0.06, 0.68, 0.06, wood, x, 0.34, z);
      if (item.kind === 'desk') {
        add(w * 0.32, 0.28, 0.035, dark, 0, 0.92, -d * 0.25);
        add(0.05, 0.14, 0.05, this.materials.metal, 0, 0.81, -d * 0.25);
        add(w * 0.27, 0.025, d * 0.17, dark, 0, 0.78, d * 0.15);
      }
    } else if (item.kind === 'sofa') {
      add(w, 0.35, d, fabric);
      add(w, 0.45, 0.15, fabric, 0, 0.48, -d / 2 + 0.08);
      add(0.13, 0.5, d, fabric, -w / 2 + 0.07, 0.35);
      add(0.13, 0.5, d, fabric, w / 2 - 0.07, 0.35);
      for (let i = 0; i < 3; i++)
        add(
          (w - 0.3) / 3 - 0.025,
          0.09,
          d * 0.75,
          light,
          -(w - 0.3) / 3 + (i * (w - 0.3)) / 3,
          0.4,
          0.06,
        );
    } else if (item.kind === 'bed') {
      add(w, 0.26, d, wood);
      add(w - 0.035, 0.2, d - 0.04, light, 0, 0.36);
      add(w, 0.78, 0.08, wood, 0, 0.39, -d / 2);
      const duvet = basic(item.color || '#aeb9b0', { roughness: 0.96 }),
        pillow = basic('#eee9df', { roughness: 0.93 });
      add(w - 0.08, 0.1, d * 0.67, duvet, 0, 0.49, d * 0.14);
      add(w - 0.1, 0.045, 0.22, fabric, 0, 0.555, d * 0.29);
      for (const x of w > 1.25 ? [-w * 0.24, w * 0.24] : [0])
        add(w > 1.25 ? w * 0.39 : w * 0.68, 0.12, 0.36, pillow, x, 0.51, -d * 0.32);
    } else if (item.kind === 'stool') {
      add(w, 0.09, d, fabric, 0, 0.72);
      for (const x of [-w * 0.37, w * 0.37])
        for (const z of [-d * 0.37, d * 0.37])
          add(0.035, 0.68, 0.035, this.materials.metal, x, 0.34, z);
      for (const z of [-d * 0.37, d * 0.37])
        add(w * 0.78, 0.035, 0.035, this.materials.metal, 0, 0.25, z);
      for (const x of [-w * 0.37, w * 0.37])
        add(0.035, 0.035, d * 0.78, this.materials.metal, x, 0.25);
    } else if (item.kind === 'chair') {
      add(w, 0.1, d, wood, 0, 0.43);
      add(w, 0.5, 0.07, fabric, 0, 0.7, -d / 2);
      for (const x of [-w * 0.38, w * 0.38])
        for (const z of [-d * 0.38, d * 0.38]) add(0.05, 0.4, 0.05, wood, x, 0.2, z);
    } else if (item.kind === 'cabinet') {
      add(w, 1.0, d, light);
      add(0.014, 0.86, d + 0.01, wood, 0, 0.5);
    } else if (item.kind === 'toilet') {
      add(w * 0.62, 0.3, d * 0.5, ceramic, 0, 0.15, 0.05);
      add(w, 0.42, d * 0.22, ceramic, 0, 0.42, -d * 0.37);
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), ceramic);
      bowl.scale.set(w * 0.49, 0.15, d * 0.38);
      bowl.position.set(0, 0.34, d * 0.04);
      group.add(bowl);
      const inset = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), dark);
      inset.rotation.x = -Math.PI / 2;
      inset.scale.set(w / 0.42, (d * 0.64) / 0.42, 1);
      inset.position.set(0, 0.473, 0.03);
      group.add(inset);
      const seat = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 8, 24), ceramic);
      seat.rotation.x = -Math.PI / 2;
      seat.scale.set(w / 0.42, (d * 0.64) / 0.42, 1);
      seat.position.set(0, 0.48, 0.03);
      group.add(seat);
      add(w * 0.2, 0.012, d * 0.09, this.materials.metal, 0, 0.638, -d * 0.37);
    } else if (item.kind === 'bathtub') {
      add(w, 0.12, d, ceramic, 0, 0.12);
      for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) add(0.12, 0.47, d, ceramic, x, 0.3);
      for (const z of [-d / 2 + 0.06, d / 2 - 0.06]) add(w, 0.47, 0.12, ceramic, 0, 0.3, z);
      add(w - 0.24, 0.02, d - 0.24, basic('#95b9bd', { roughness: 0.18 }), 0, 0.35);
      add(0.035, 0.24, 0.035, this.materials.metal, w * 0.28, 0.6, -d * 0.35);
      add(0.16, 0.025, 0.035, this.materials.metal, w * 0.2, 0.72, -d * 0.35);
    } else if (item.kind === 'shower') {
      add(w, 0.1, d, ceramic);
      const glass = basic('#a2ccd3', {
        transparent: true,
        opacity: 0.23,
        depthWrite: false,
        roughness: 0.15,
      });
      add(w, 1.7, 0.025, glass, 0, 0.93, -d / 2);
      add(0.025, 1.7, d, glass, -w / 2, 0.93);
      for (const x of [-w / 2, w / 2])
        add(0.025, 1.75, 0.025, this.materials.metal, x, 0.95, -d / 2);
      add(0.035, 1.25, 0.035, this.materials.metal, 0, 0.92, -d * 0.43);
      add(0.22, 0.035, 0.22, this.materials.metal, 0, 1.58, -d * 0.3);
    } else if (item.kind === 'sink') {
      add(w * 0.82, 0.62, d * 0.8, wood);
      add(w, 0.1, d, ceramic, 0, 0.68);
      const basin = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), basic('#a0b6b9'));
      basin.scale.set(w * 0.32, 0.035, d * 0.3);
      basin.position.set(0, 0.733, 0.03);
      group.add(basin);
      add(0.035, 0.22, 0.035, this.materials.metal, 0, 0.83, -d * 0.32);
      add(0.035, 0.035, d * 0.23, this.materials.metal, 0, 0.94, -d * 0.2);
    } else if (item.kind === 'tv') {
      add(w, 0.66, 0.055, dark, 0, 0.64, -d * 0.2);
      add(
        w - 0.065,
        0.57,
        0.012,
        basic('#314c5a', { emissive: '#122e3a', emissiveIntensity: 0.25, roughness: 0.16 }),
        0,
        0.65,
        -d * 0.2 + 0.035,
      );
      add(0.045, 0.25, 0.045, this.materials.metal, 0, 0.24);
      add(w * 0.4, 0.035, d, this.materials.metal, 0, 0.1);
    } else if (item.kind === 'car') {
      const paint = basic(item.color || '#506e85', { metalness: 0.42, roughness: 0.32 }),
        glass = basic('#254453', { metalness: 0.35, roughness: 0.14 }),
        rubber = basic('#1c2226');
      add(w * 0.94, 0.42, d * 0.91, paint, 0, 0.48);
      add(w * 0.78, 0.46, d * 0.48, glass, 0, 0.88, -d * 0.05);
      add(w * 0.8, 0.045, d * 0.42, paint, 0, 1.12, -d * 0.05);
      add(w * 0.9, 0.07, d * 0.22, paint, 0, 0.71, d * 0.32);
      for (const x of [-w * 0.46, w * 0.46])
        for (const z of [-d * 0.31, d * 0.31]) {
          const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.16, 16), rubber);
          wheel.rotation.z = Math.PI / 2;
          wheel.position.set(x, 0.29, z);
          group.add(wheel);
          const hub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.15, 0.165, 12),
            this.materials.metal,
          );
          hub.rotation.z = Math.PI / 2;
          hub.position.copy(wheel.position);
          group.add(hub);
        }
      for (const x of [-w * 0.32, w * 0.32]) {
        add(w * 0.18, 0.1, 0.03, ceramic, x, 0.52, d * 0.46);
        add(w * 0.18, 0.1, 0.03, basic('#9c4145'), x, 0.52, -d * 0.46);
      }
    } else if (item.kind === 'washer') {
      add(w, 0.85, d, ceramic);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.33, w * 0.33, 0.035, 24), dark);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0, 0.42, d / 2 + 0.02);
      group.add(drum);
      add(w * 0.65, 0.05, 0.02, this.materials.metal, 0, 0.75, d / 2 + 0.02);
    } else {
      add(w, 0.8, d, light);
      add(w + 0.03, 0.06, d + 0.03, wood, 0, 0.83);
      for (let i = 1; i < 4; i++) add(w + 0.01, 0.008, d + 0.01, wood, 0, i * 0.2);
      add(w * 0.74, 0.012, Math.min(0.55, d * 0.24), dark, 0, 0.869, -d * 0.23);
      for (const z of [-d * 0.28, -d * 0.17])
        for (const x of [-w * 0.19, w * 0.19]) {
          const hob = new THREE.Mesh(
            new THREE.TorusGeometry(w * 0.14, 0.005, 6, 16),
            this.materials.metal,
          );
          hob.rotation.x = -Math.PI / 2;
          hob.position.set(x, 0.877, z);
          group.add(hob);
        }
    }
    if (item.height) {
      const bounds = new THREE.Box3().setFromObject(group);
      group.scale.y = item.height / (bounds.max.y - bounds.min.y);
    }
    const finish = { wood: [0.72, 0.02], fabric: [0.96, 0], metal: [0.28, 0.68], matte: [0.83, 0] }[
      item.material
    ];
    if (finish)
      for (const material of [fabric, wood, light, ceramic])
        [material.roughness, material.metalness] = finish;
    parent.add(group);
    const key = floor.id + ':' + item.id;
    this.furnitureGroups.set(key, group);
    this.pickables.push(group);
    if (item.asset)
      catalogModel(item, this.catalogCache)
        .then((model) => {
          if (!model) return;
          if (this.furnitureGroups.get(key) !== group) {
            disposeCatalog(model);
            return;
          }
          const own = new Set([fabric, wood, light, dark, ceramic]);
          group.traverse((mesh) => {
            mesh.geometry?.dispose();
            if (own.has(mesh.material)) mesh.material.dispose();
          });
          group.clear();
          group.scale.y = 1;
          group.add(model);
          this.selectionBox?.update();
          this.queueSunShadow();
        })
        .catch(() => {});
    return group;
  }
  applyView(id) {
    this.floorId = id;
    this.restoreFloorView();
    const house = id === 'house',
      outside = !this.editor && !house && this.floorView === 'outside',
      shell = house || outside;
    for (const object of [this.camera, this.raycaster]) {
      object.layers.disable(OVERVIEW_LAYER);
      object.layers.disable(CUTAWAY_LAYER);
      object.layers.enable(shell ? OVERVIEW_LAYER : CUTAWAY_LAYER);
    }
    for (const [key, group] of this.floorGroups) {
      group.visible = id === 'house' || key === id;
      group.position.y = id === 'house' ? this.model.floors.find((f) => f.id === key).elevation : 0;
    }
    for (const group of this.floorGroups.values())
      group.traverse((o) => {
        if (o.userData.wholeHouseOnly) {
          o.visible = house;
          return;
        }
        if (o.userData.indoorContents && outside) {
          o.visible = false;
          return;
        }
        if (o.userData.indoorContents && !o.userData.overviewOnly) o.visible = true;
        if (this.editor && o.userData.editorOutdoorStair && this.editorExterior) {
          o.visible = !!o.userData.overviewOnly;
          return;
        }
        if (this.editor && o.userData.editorRoof) {
          // The editor shows the selected roof; true shows every roof.
          o.visible = this.editorRoof === true || this.editorRoof === o.userData.roofId;
          return;
        }
        if (
          this.editor &&
          (o.userData.editorOutdoor || (o.userData.outdoorPlacement && o.userData.overviewOnly))
        ) {
          o.visible = !!this.editorExterior;
          return;
        }
        if (o.userData.overviewOnly) o.visible = shell;
        if (o.userData.interiorOnly) o.visible = !shell;
      });
    for (const root of this.stairGroups)
      root.visible =
        (!this.editor || !root.userData.stair.exterior || this.editorExterior) &&
        !(
          id === 'house' &&
          (root.userData.stair.overview_hidden ||
            (root.userData.stair.exterior && (root.userData.stair.base || 0) < 0))
        );
    this.ground.position.y =
      (house ? Math.min(...this.model.floors.map((floor) => floor.elevation)) : 0) - 0.2;
    this.applyFloorView();
    this.liveEffects?.setView(outside ? 'exterior' : id);
    this.sunlight.shadow.needsUpdate = true;
    this.invalidateLightShadows(true);
    this.needsRender = true;
  }
  // A viewer's own choice of rooms and areas per floor: { floorId: { 'room:id': shown } }.
  setFloorViewOverrides(overrides = {}) {
    this.floorViewOverrides = overrides || {};
    if (!this.model || !this.floorId) return;
    this.applyFloorView();
    this.liveEffects?.updateVisibility();
    this.sunlight.shadow.needsUpdate = true;
    this.invalidateLightShadows(true);
    this.needsRender = true;
  }
  // Rooms and areas set not to show in a storey's inside view: their floor or
  // surface, what stands in them and the walls around only them are hidden.
  // Only the dashboard's inside view of one storey; the editor and the house
  // view show everything. A separate pass over the built scene, by position.
  restoreFloorView() {
    for (const object of this.floorViewHidden || []) {
      object.visible = true;
      delete object.userData.floorViewHidden;
    }
    // Live effects decide their own visibility; they only read this flag.
    for (const object of this.floorViewFlagged || []) delete object.userData.floorViewHidden;
    this.floorViewHidden = [];
    this.floorViewFlagged = [];
    this.floorViewState = null;
  }
  applyFloorView() {
    this.restoreFloorView();
    const id = this.floorId,
      floor = this.model?.floors.find((f) => f.id === id),
      group = this.floorGroups.get(id);
    if (this.editor || !floor || !group || this.floorView === 'outside') return;
    const state = floorViewState(floor, this.floorViewOverrides?.[id]);
    if (!state.hidden.size) return;
    this.floorViewState = state;
    const hide = (object) => {
      if (!object?.visible || object.userData.floorViewHidden) return;
      object.visible = false;
      object.userData.floorViewHidden = true;
      this.floorViewHidden.push(object);
    };
    const contents = group.getObjectByName('contents_' + id),
      interior = group.getObjectByName('interior_' + id);
    // Room floors by their room, wherever they sit below the contents.
    contents?.traverse((object) => {
      const { roomId, selectKind } = object.userData;
      if (
        roomId &&
        (selectKind === 'room' || object.userData.floorViewPart) &&
        state.isHidden('room:' + roomId)
      )
        hide(object);
    });
    for (const item of floor.builtins || []) {
      const [x, z, w, d] = item.rect;
      if (state.hiddenAt([x + w / 2, z + d / 2]))
        hide(contents?.getObjectByName('builtin_' + item.id));
    }
    for (const item of floor.furniture)
      if (state.isHidden('furniture:' + item.id) || state.hiddenAt(item.position))
        hide(this.furnitureGroups.get(id + ':' + item.id));
    for (const stair of floor.stairs)
      if (state.isHidden('stair:' + stair.id))
        hide(group.getObjectByName('stair_' + id + '_' + stair.id));
    for (const marker of floor.markers)
      if (marker.kind !== 'weather' && state.hiddenAt(marker.position))
        hide(this.markerGroups.get(id + ':' + marker.id));
    for (const wall of floor.walls)
      if (state.walls.has(wall.id))
        hide(interior?.getObjectByName('wall_' + id + '_' + wall.id));
    // Outdoor surfaces, railings and solar panels shown with the storey.
    const railings = floor.site?.railings || [],
      panels = floor.site?.panels || [];
    group.traverse((object) => {
      const data = object.userData;
      if (data.selectKind === 'area' && data.areaId) {
        if (state.isHidden('area:' + data.areaId)) hide(object);
        return;
      }
      const [kind, index] = String(data.outdoorId || '').split(':'),
        railing = kind === 'railing' && railings[Number(index)],
        panel = (kind === 'pv' || kind === 'thermal') && panels[Number(index)];
      if (railing) {
        const [a, b] = railing;
        if (state.hiddenAt([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) hide(object);
      } else if (panel && panel.mount !== 'roof' && state.hiddenAt(panel.position)) hide(object);
    });
    for (const actor of [
      ...(this.liveEffects?.heatingActors || []),
      ...(this.liveEffects?.alarmActors || []),
    ]) {
      const marker = actor.floor === id && actor.marker;
      if (
        marker &&
        (marker.kind === 'climate' && marker.room
          ? state.isHidden('room:' + marker.room)
          : state.hiddenAt(marker.position))
      ) {
        actor.root.userData.floorViewHidden = true;
        this.floorViewFlagged.push(actor.root);
      }
    }
  }
  setFloor(id) {
    if (id !== 'house' && !this.floorGroups.has(id)) return;
    this.cancelTransition();
    this.applyView(id);
    this.selectFurniture(null);
    this.resetCamera();
  }
  cancelTransition() {
    const transition = this.transition;
    if (!transition) return;
    this.transition = null;
    this.camera.position.copy(transition.end);
    this.controls.enabled = true;
    this.controls.enableDamping = transition.damping;
    this.controls.update();
    this.onTransition(false);
    this.needsRender = true;
  }
  transitionToFloor(id) {
    if (id !== 'house' && !this.floorGroups.has(id)) return;
    if (this.transition?.id === id) return;
    this.cancelTransition();
    if (id === this.floorId) {
      this.resetCamera();
      return;
    }
    const fromHouse = this.floorId === 'house';
    this.setFloor(id);
    const effects = this.liveEffects?.options || this.effectOptions;
    if (
      effects?.enabled !== false &&
      effects?.transition !== 'none' &&
      this.motionBudget.level !== 'still' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const end = this.camera.position.clone(),
        target = this.controls.target;
      const distance = id === 'house' ? 0.88 : fromHouse ? 1.2 : 1.1;
      const start = target.clone().lerp(end, distance);
      this.transition = {
        id,
        start,
        end,
        began: performance.now(),
        damping: this.controls.enableDamping,
      };
      this.controls.enabled = false;
      this.controls.enableDamping = false;
      this.camera.position.copy(start);
      this.controls.update();
      this.onTransition(true);
    }
    this.needsRender = true;
  }
  advanceTransition(now) {
    const t = this.transition;
    if (!t) return false;
    const reduced =
      this.motionBudget.level === 'still' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const progress = reduced ? 1 : clamp((now - t.began) / 330, 0, 1);
    this.camera.position.lerpVectors(t.start, t.end, 1 - (1 - progress) ** 3);
    this.camera.lookAt(this.controls.target);
    if (progress >= 1) this.cancelTransition();
    return true;
  }
  focusArea(area, floor) {
    this.cancelTransition();
    const [x, z, right, back] = areaBounds(area),
      y =
        (this.floorId === 'house' ? floor.elevation : 0) +
        surfaceMiddle(area) +
        (area.roomId ? roomElevation(area) : 0);
    const center = new THREE.Vector3((x + right) / 2, y, (z + back) / 2);
    const direction = new THREE.Vector3(0.54, 1.18, 0.82).normalize();
    const span = Math.max(back - z, (right - x) / Math.max(0.5, this.camera.aspect));
    const position = center.clone().addScaledVector(direction, Math.max(4.3, span * 1.62));
    this.showAreaOutline(area, floor);
    this.animateCamera(position, center);
  }
  focusPoint([x, z], y = 0.42) {
    const center = new THREE.Vector3(x, y, z),
      direction = this.camera.position.clone().sub(this.controls.target).normalize();
    const distance = clamp(this.camera.position.distanceTo(this.controls.target) * 0.55, 5.2, 9);
    this.clearAreaOutline();
    this.animateCamera(center.clone().addScaledVector(direction, distance), center);
  }
  resetCameraAnimated() {
    const start = this.camera.position.clone(),
      target = this.controls.target.clone();
    this.resetCamera();
    const end = this.camera.position.clone(),
      center = this.controls.target.clone();
    this.camera.position.copy(start);
    this.controls.target.copy(target);
    this.controls.update();
    this.animateCamera(end, center);
  }
  animateCamera(position, center) {
    this.areaMotion = {
      start: this.camera.position.clone(),
      target: this.controls.target.clone(),
      position,
      center,
      began: performance.now(),
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 370,
    };
    this.needsRender = true;
  }
  advanceAreaMotion(now) {
    const motion = this.areaMotion;
    if (!motion) return false;
    const t = motion.duration ? clamp((now - motion.began) / motion.duration, 0, 1) : 1,
      e = 1 - (1 - t) ** 3;
    this.camera.position.lerpVectors(motion.start, motion.position, e);
    this.controls.target.lerpVectors(motion.target, motion.center, e);
    if (t === 1) this.areaMotion = null;
    return true;
  }
  // The automatic framing of the current view seen from one direction: the
  // orbit target and the distance at which everything visible fits.
  cameraFit(direction) {
    const viewport = this.container.getBoundingClientRect();
    if (viewport.width > 0 && viewport.height > 0) {
      this.camera.aspect = viewport.width / viewport.height;
      this.camera.updateProjectionMatrix();
    }
    const bounds = new THREE.Box3(),
      corners = [];
    if (this.floorId === 'house') {
      for (const group of this.floorGroups.values())
        bounds.union(visibleBounds(group, corners, this.camera.layers));
    } else {
      const group = this.floorGroups.get(this.floorId);
      if (!group) return null;
      bounds.copy(visibleBounds(group, corners, this.camera.layers));
    }
    const center = bounds.getCenter(new THREE.Vector3()),
      size = bounds.getSize(new THREE.Vector3());
    const target = new THREE.Vector3(
      center.x,
      this.floorId === 'house' ? center.y : Math.max(0, center.y * 0.35),
      center.z,
    );
    const span = Math.max(size.x, size.z, size.y);
    const right = new THREE.Vector3(0, 1, 0).cross(direction).normalize(),
      up = new THREE.Vector3().crossVectors(direction, right);
    const vertical = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)),
      horizontal = vertical * this.camera.aspect;
    let distance = Math.max(span * 0.65, this.controls.minDistance);
    for (const corner of corners) {
      corner.sub(target);
      distance = Math.max(
        distance,
        corner.dot(direction) +
          Math.max(
            0.2,
            Math.abs(corner.dot(right)) / (horizontal * 0.94),
            Math.abs(corner.dot(up)) / (vertical * 0.91),
          ),
      );
    }
    return { center, target, distance };
  }
  // The saved start view of the current house or floor view, if any. The
  // editor always frames its floor automatically.
  savedView() {
    const view = !this.editor && this.savedViews?.[this.floorId],
      finite = (list) => Array.isArray(list) && list.length === 3 && list.every(Number.isFinite);
    if (!view || !finite(view.target) || !finite(view.direction) || !(view.zoom > 0)) return null;
    const direction = new THREE.Vector3().fromArray(view.direction);
    if (!(direction.y > 0)) return null;
    return {
      target: new THREE.Vector3().fromArray(view.target),
      direction: direction.normalize(),
      zoom: view.zoom,
    };
  }
  // The current camera as a start view: the orbit target, the direction from
  // it to the camera and the distance relative to the automatic fit from that
  // direction, so another screen size gets the same framing.
  cameraView() {
    this.cancelTransition();
    const motion = this.areaMotion;
    if (motion) {
      this.areaMotion = null;
      this.camera.position.copy(motion.position);
      this.controls.target.copy(motion.center);
      this.controls.update();
    }
    const offset = this.camera.position.clone().sub(this.controls.target),
      distance = offset.length();
    if (!(distance > 0)) return null;
    const direction = offset.divideScalar(distance),
      fit = this.cameraFit(direction);
    if (!fit) return null;
    const round = (value) => Math.round(value * 10000) / 10000;
    return {
      target: this.controls.target.toArray().map(round),
      direction: direction.toArray().map(round),
      zoom: round(clamp(distance / fit.distance, 0.01, 20)),
    };
  }
  pose() {
    return {
      floorId: this.floorId,
      position: this.camera.position.clone(),
      target: this.controls.target.clone(),
    };
  }
  // True while the camera still shows what the last plain reset framed (or
  // the view just saved as the start view).
  atStartView() {
    const pose = this.startPose;
    return (
      !!pose &&
      pose.floorId === this.floorId &&
      !this.areaMotion &&
      this.camera.position.distanceTo(pose.position) < 0.001 &&
      this.controls.target.distanceTo(pose.target) < 0.001
    );
  }
  resetCamera(top = false, keepDirection = null) {
    this.areaMotion = null;
    this.clearAreaOutline();
    this.cancelTransition();
    this.startPose = null;
    // Only the default framing uses a saved start view; the top view and a
    // kept direction (resizing after orbiting) stay automatic.
    const saved = top || keepDirection ? null : this.savedView();
    const direction =
      keepDirection ||
      saved?.direction ||
      new THREE.Vector3(
        top ? 0.001 : 0.74,
        top ? 1 : this.floorId === 'house' ? 0.72 : 1.2,
        top ? 0.001 : 1,
      ).normalize();
    const fit = this.cameraFit(direction);
    if (!fit) return;
    const { center } = fit;
    if (!this.sunCenter.equals(center)) {
      this.sunCenter.copy(center);
      this.sunlight.shadow.needsUpdate = true;
      this.updateDaylight();
    }
    this.controls.target.copy(saved ? saved.target : fit.target);
    const distance = saved
      ? clamp(fit.distance * saved.zoom, this.controls.minDistance, this.controls.maxDistance)
      : fit.distance;
    const damping = this.controls.enableDamping;
    this.controls.enableDamping = false;
    this.camera.position.copy(this.controls.target).addScaledVector(direction, distance);
    this.controls.update();
    this.camera.updateMatrixWorld();
    this.controls.enableDamping = damping;
    if (!top && !keepDirection) this.startPose = this.pose();
    this.needsRender = true;
  }
  updateStates(states) {
    this.needsRender = true;
    this.states = states || {};
    for (const actor of this.actors) {
      if (actor.opening.entity) {
        const s = contactState(this.states[actor.opening.entity]);
        actor.known = s.known;
        actor.status = s;
        if (s.known) actor.target = s.open ? 1 : 0;
        actor.material.color.set(
          s.known
            ? actor.opening.kind === 'garage'
              ? '#c8cccb'
              : actor.glazed
                ? actor.exterior
                  ? this.appearance.glazing
                  : '#b3d1d4'
                : '#a68b69'
            : '#d5a65e',
        );
        if (actor.glazed) actor.material.opacity = s.known ? (actor.exterior ? 0.24 : 0.48) : 0.26;
      }
      if (actor.exterior && actor.glazed) {
        const roomLights = this.model.floors
            .find((f) => f.id === actor.floor)
            .markers.filter((m) => m.room === actor.opening.room && m.kind === 'light')
            .map((m) => lightState(this.states[m.entity])),
          lit = roomLights.find((s) => s.on);
        actor.material.emissive.set(lit?.color || '#000000');
        actor.material.emissiveIntensity = lit?.brightness ? lit.brightness * 0.4 : 0;
      }
    }
    // Covers: one motion record per entity, shared by every copy of the cover
    // (cutaway, shell). A record only changes when the cover's state does.
    const coverNow = performance.now(),
      coverStamp = (this.coverStamp = (this.coverStamp || 0) + 1);
    this.coverTracks ??= new Map();
    for (const actor of this.coverActors) {
      const state = this.states[actor.entity],
        s = coverState(state);
      if (restyleCover(this.coverKit, actor, coverStyle(actor.opening, state, actor.style)))
        this.sunlight.shadow.needsUpdate = true;
      setCoverKnown(actor, s.known);
      actor.coverKnown = s.known;
      const record = this.coverTracks.get(actor.entity);
      if (record?.stamp === coverStamp) continue;
      const tiltTarget =
        s.tilt !== null ? s.tilt / 100 : s.known ? (s.position === 0 ? 0 : 0.6) : record?.tiltTarget ?? 0.6;
      this.coverTracks.set(actor.entity, {
        stamp: coverStamp,
        state: s,
        track: nextCoverTrack(record?.track || null, record?.state || null, s, coverNow),
        tiltTarget,
        tilt: record ? record.tilt : tiltTarget,
        value: record?.value ?? null,
      });
    }
    for (const actor of this.lightActors) {
      const s = lightState(this.states[actor.entity]);
      actor.material.color.set(s.known ? (s.on ? s.color : '#68707a') : COLORS.amber);
      actor.material.emissive.set(s.color);
      actor.material.emissiveIntensity = s.on ? 1.6 * s.brightness : 0;
      actor.source.color.set(s.color);
      const newlyOn = s.on && actor.source.intensity === 0;
      actor.source.intensity = s.on ? (actor.marker.power ?? 28) * 2.5 * s.brightness : 0;
      actor.source.castShadow = s.on;
      if (newlyOn) actor.source.shadow.needsUpdate = true;
      if (actor.glow) {
        actor.glow.material.color.set(s.color);
        actor.glow.material.opacity = s.on ? 0.035 * s.brightness : 0;
      }
    }
    this.liveEffects?.updateStates(this.states);
    this.updateDaylight();
  }
  setEffects(options = {}) {
    if (
      this.transition &&
      (options.transition !== this.effectOptions?.transition || options.enabled === false)
    )
      this.setFloor(this.floorId);
    this.effectOptions = { ...options };
    this.motionBudget.configure(options.adaptive ?? this.model?.effects?.adaptive ?? true);
    this.liveEffects?.setOptions(this.effectOptions);
    if (this.model) this.updateDaylight();
    this.setQuality(this.liveEffects?.options.quality || this.model?.effects?.quality || 'auto');
  }
  invalidateLightShadows(force = false, now = performance.now()) {
    if (!force && now - (this.lastLightShadowUpdate || 0) < 140) {
      this.lightShadowPending = true;
      return;
    }
    for (const actor of this.lightActors)
      if (actor.source.intensity > 0) actor.source.shadow.needsUpdate = true;
    this.lastLightShadowUpdate = now;
    this.lightShadowPending = false;
  }
  // Furniture models arrive one by one after the build; redraw them at once but
  // refresh the sun shadow map at most every 140 ms instead of once per model.
  queueSunShadow() {
    this.sunShadowPending = true;
    this.needsRender = true;
  }
  // Compiles the scene's shaders before the first frame. Where the browser
  // offers KHR_parallel_shader_compile this waits off the main thread, so the
  // first rendered frame no longer stalls on shader linking. Never waits longer
  // than `limit` and gives up quietly when the viewer is disposed meanwhile.
  async warmUp(limit = 4000) {
    const renderer = this.renderer;
    if (!this.running || typeof renderer.compile !== 'function') return;
    let pending;
    try {
      pending = renderer.compile(this.scene, this.camera);
    } catch {
      return;
    }
    if (!(pending instanceof Set) || !renderer.extensions?.has?.('KHR_parallel_shader_compile'))
      return;
    const start = performance.now();
    this.warming = true;
    try {
      while (this.running && pending.size && performance.now() - start < limit) {
        for (const material of pending) {
          const program = renderer.properties.get(material).currentProgram;
          if (!program || program.isReady()) pending.delete(material);
        }
        if (pending.size) await new Promise((resolve) => setTimeout(resolve, 16));
      }
    } finally {
      this.warming = false;
      if (this.running) this.needsRender = true;
    }
  }
  setQuality(mode = 'auto') {
    const mobile = matchMedia('(max-width:650px)').matches,
      quality = ['auto', 'low', 'high'].includes(mode) ? mode : 'auto',
      key = quality + ':' + mobile;
    if (key === this.qualityKey) return;
    this.qualityKey = key;
    this.quality = quality;
    this.applyDetailQuality();
    const ratio = Math.min(
      devicePixelRatio || 1,
      quality === 'low' ? 1 : quality === 'high' ? 1.8 : mobile ? 1.25 : 1.6,
    );
    this.renderer.setPixelRatio(ratio);
    this.frameInterval =
      1000 / (quality === 'low' ? 24 : quality === 'high' ? 60 : mobile ? 30 : 45);
    const size = quality === 'low' ? 512 : quality === 'high' ? 2048 : mobile ? 1024 : 1536;
    if (this.sunlight.shadow.mapSize.x !== size) {
      this.sunlight.shadow.mapSize.set(size, size);
      this.sunlight.shadow.map?.dispose();
      this.sunlight.shadow.map = null;
    }
    this.sunlight.shadow.needsUpdate = true;
    const lightSize = quality === 'low' ? 256 : quality === 'high' ? 768 : mobile ? 256 : 512;
    for (const actor of this.lightActors) {
      if (actor.source.shadow.mapSize.x !== lightSize) {
        actor.source.shadow.mapSize.set(lightSize, lightSize);
        actor.source.shadow.map?.dispose();
        actor.source.shadow.map = null;
      }
    }
    this.invalidateLightShadows(true);
    this.resize();
  }
  // Gutters, sills and the plinth: shown unless the quality is low. Through
  // their materials, so merged batches and the shadow pass follow too.
  applyDetailQuality() {
    for (const material of this.detailMaterials || [])
      material.visible = this.quality !== 'low';
    this.sunlight.shadow.needsUpdate = true;
    this.needsRender = true;
  }
  setLighting(settings = { mode: 'auto' }) {
    const modes = ['auto', 'day', 'twilight', 'night', 'time'];
    const next = {
      mode: modes.includes(settings.mode) ? settings.mode : 'auto',
      hour: clamp(Number(settings.hour ?? 12), 0, 24),
      northAngle: settings.northAngle,
    };
    if (
      this.lightingSettings?.mode === next.mode &&
      this.lightingSettings.hour === next.hour &&
      this.lightingSettings.northAngle === next.northAngle
    )
      return;
    this.lightingSettings = next;
    this.updateDaylight();
  }
  updateDaylight(now = new Date()) {
    const northAngle = this.editor ? this.lightingSettings?.northAngle : this.model?.north_angle;
    this.daylight = daylightState(this.states, now, {
      mode: 'auto',
      ...this.lightingSettings,
      northAngle,
    });
    const a = this.daylight.amount;
    const cloud =
      this.liveEffects?.options.weather === false || this.liveEffects?.options.enabled === false
        ? 0
        : this.liveEffects?.weather.cloudiness || 0;
    this.container.style.setProperty('--cloudiness', String(cloud));
    this.ambient.intensity = 0.24 + a * (0.74 + 0.18 * cloud);
    this.sunlight.intensity = 0.48 * (1 - a) + a * 3.075 * (1 - 0.66 * cloud);
    this.fill.intensity = 0.1 * (1 - a) + a * 0.38;
    this.fill.color.set(a < 0.35 ? '#b5c8e6' : '#8bbdda');
    this.fill.position.set(14, 7, -8);
    this.scene.environmentIntensity =
      0.1 + a * Math.max(0, this.appearance.environment_strength - 0.1);
    const aligned = northAngle !== undefined || this.daylight.mode === 'time',
      angle = (planSunBearing(this.daylight.azimuth, northAngle) * Math.PI) / 180,
      alt = clamp((this.daylight.elevation * Math.PI) / 180, aligned ? 0 : 0.15, Math.PI / 2);
    if (aligned) {
      const distance = 24,
        horizontal = Math.cos(alt) * distance;
      this.sunlight.position.set(
        Math.sin(angle) * horizontal,
        Math.sin(alt) * distance,
        -Math.cos(angle) * horizontal,
      );
    } else {
      // Older projects keep their original light angle until a north bearing is set.
      this.sunlight.position.set(
        4 + Math.sin(angle) * 16,
        5 + Math.sin(alt) * 15,
        5 - Math.cos(angle) * 16,
      );
    }
    const moonBlend = Math.min(1, a / 0.25);
    this.sunlight.target.position.copy(this.sunCenter);
    this.sunlight.position.lerp(new THREE.Vector3(-8, 16, 10), 1 - moonBlend).add(this.sunCenter);
    this.sunlight.color.set(a < 0.25 ? '#bad0f1' : a < 0.75 ? '#ffc68c' : '#fff1de');
    const sunPose = aligned + ':' + angle + ':' + alt + ':' + moonBlend;
    if (sunPose !== this.lastSunPose) {
      this.sunlight.shadow.needsUpdate = true;
      this.lastSunPose = sunPose;
    }
    this.liveEffects?.updateSeason(now);
    this.needsRender = true;
  }
  project(x, z, y = 0.16) {
    const p = this.projectionPoint.set(x, y, z).project(this.camera),
      size = this.viewSize;
    return {
      x: (p.x * 0.5 + 0.5) * (size?.width ?? this.container.clientWidth),
      y: (-0.5 * p.y + 0.5) * (size?.height ?? this.container.clientHeight),
      visible: p.z > -1 && p.z < 1,
    };
  }
  projectedMarker(marker) {
    return this.project(marker.position[0], marker.position[1], 0.3);
  }
  setPointer(e) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      (-(e.clientY - r.top) / r.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }
  pick(e, onlyEditable = false) {
    this.setPointer(e);
    const targets = this.pickables.filter((o) => {
      let root = o;
      while (root) {
        if (!root.visible) return false;
        root = root.parent;
      }
      return (
        !onlyEditable ||
        (this.editKind === 'devices'
          ? !!o.userData.markerId
          : o.userData.selectKind === 'furniture')
      );
    });
    const hit = this.raycaster.intersectObjects(targets, true).find((h) => {
      for (let node = h.object; node; node = node.parent) if (!node.visible) return false;
      return true;
    });
    if (!hit) return null;
    let object = hit.object;
    while (object && !object.userData.selectKind) object = object.parent;
    return object ? { object, hit: hit.point } : null;
  }
  pointerDown(e) {
    this.areaMotion = null;
    if (this.editor) return;
    this.down = { x: e.clientX, y: e.clientY, time: performance.now() };
    if (!this.editMode || this.editKind === 'openings') return;
    const hit = this.pick(e, true);
    if (!hit) return;
    const { floorId, furnitureId, markerId } = hit.object.userData;
    markerId ? this.selectMarker(markerId) : this.selectFurniture(furnitureId);
    this.setPointer(e);
    if (!this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPoint)) return;
    this.drag = {
      object: hit.object,
      offset: hit.object.position.clone().sub(this.hitPoint),
      floorId,
      furnitureId,
      markerId,
    };
    this.controls.enabled = false;
    this.renderer.domElement.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  pointerMove(e) {
    if (!this.drag) return;
    this.setPointer(e);
    if (!this.raycaster.ray.intersectPlane(this.dragPlane, this.hitPoint)) return;
    const floor = this.model.floors.find((f) => f.id === this.floorId),
      xs = [-2, floor.width + 10],
      zs = [-2, floor.depth + 4];
    this.drag.object.position.x = clamp(
      this.hitPoint.x + this.drag.offset.x,
      Math.min(...xs),
      Math.max(...xs),
    );
    this.drag.object.position.z = clamp(
      this.hitPoint.z + this.drag.offset.z,
      Math.min(...zs),
      Math.max(...zs),
    );
    const item = this.drag.markerId
      ? floor.markers.find((i) => i.id === this.drag.markerId)
      : floor.furniture.find((i) => i.id === this.drag.furnitureId);
    item.position = [this.drag.object.position.x, this.drag.object.position.z].map(
      (n) => Math.round(n * 1000) / 1000,
    );
    this.drag.object.position.x = item.position[0];
    this.drag.object.position.z = item.position[1];
    this.selectionBox?.update();
    e.preventDefault();
    e.stopImmediatePropagation();
    this.needsRender = true;
  }
  pointerUp(e) {
    if (this.editor || this.transition) return;
    if (this.drag) {
      this.drag = null;
      this.controls.enabled = true;
      this.onMove(this.model);
      e.stopImmediatePropagation();
      return;
    }
    if (!this.down || Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) return;
    const hit = this.pick(e);
    if (hit) {
      const data = hit.object.userData;
      if (this.floorId === 'house' || this.floorView === 'outside') {
        this.onSelect(
          ['site', 'entity', 'area', 'outdoor'].includes(data.selectKind)
            ? data
            : { selectKind: 'floor', floorId: data.floorId },
        );
        return;
      }
      if (data.selectKind === 'furniture') {
        if (this.editMode) this.selectFurniture(data.furnitureId);
        else if (data.entity) this.onSelect(data);
      } else if (!this.editMode) this.onSelect(data);
    }
  }
  setEdit(enabled, kind = this.editKind || 'furniture') {
    this.editMode = enabled;
    this.editKind = kind;
    for (const root of this.markerGroups.values())
      root.traverse((o) => {
        if (o.userData.editProxy) o.visible = enabled && kind === 'devices';
      });
    if (!enabled) this.selectFurniture(null);
    this.needsRender = true;
  }
  selectMarker(id) {
    this.selectedMarker = id;
    this.selectedFurniture = null;
    this.showSelection(this.markerGroups.get(this.floorId + ':' + id));
    this.onMove(this.model, { selection: true, id, kind: 'devices' });
  }
  clearAreaOutline() {
    if (!this.areaOutline) return;
    this.areaOutline.removeFromParent();
    this.areaOutline.geometry.dispose();
    this.areaOutline.material.dispose();
    this.areaOutline = null;
  }
  showAreaOutline(area, floor) {
    this.showSelection(null);
    const y =
      (this.floorId === 'house' ? floor?.elevation || 0 : 0) +
      0.065 +
      (area.roomId ? roomElevation(area) : 0);
    // Over hills the outline follows the ground between the corners too.
    const steps = (a, b) =>
      area.hills?.length ? Math.min(40, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.25)) : 1;
    const points = area.polygon.flatMap((a, i, all) => {
      const b = all[(i + 1) % all.length],
        count = steps(a, b);
      return Array.from({ length: count }, (_, k) => {
        const x = a[0] + ((b[0] - a[0]) * k) / count,
          z = a[1] + ((b[1] - a[1]) * k) / count;
        return new THREE.Vector3(x, y + surfaceHeight(area, [x, z]), z);
      });
    });
    this.areaOutline = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: '#b4caff', transparent: true, opacity: 0.9 }),
    );
    this.areaOutline.name = 'area_outline';
    this.scene.add(this.areaOutline);
    this.needsRender = true;
  }
  showSelection(group) {
    this.clearAreaOutline();
    if (this.selectionBox) {
      this.selectionBox.removeFromParent();
      this.selectionBox.geometry.dispose();
      this.selectionBox.material.dispose();
      this.selectionBox = null;
    }
    if (group) {
      this.selectionBox = new THREE.BoxHelper(group, 0x43e8bd);
      this.scene.add(this.selectionBox);
    }
    this.needsRender = true;
  }
  relocateFurniture(floorId, item) {
    const group = this.furnitureGroups.get(floorId + ':' + item.id),
      floor = this.model.floors.find((f) => f.id === floorId);
    if (!this.editor || !group || !floor) return false;
    const previous = floor.furniture.findIndex((f) => f.id === item.id);
    if (previous < 0) return false;
    floor.furniture[previous] = structuredClone(item);
    group.position.set(
      item.position[0],
      0.045 + groundHeight(floor, item) + itemElevation(item),
      item.position[1],
    );
    group.userData.overviewOnly = Number.isFinite(item.base_height);
    group.visible = !group.userData.overviewOnly || this.editorExterior;
    this.sunlight.shadow.needsUpdate = true;
    this.invalidateLightShadows(true);
    this.needsRender = true;
    return true;
  }
  selectFurniture(id) {
    this.needsRender = true;
    this.selectedFurniture = id;
    this.selectedMarker = null;
    if (this.selectionBox) {
      this.scene.remove(this.selectionBox);
      this.selectionBox.geometry.dispose();
      this.selectionBox.material.dispose();
      this.selectionBox = null;
    }
    const group = this.furnitureGroups.get(this.floorId + ':' + id);
    if (group) {
      this.selectionBox = new THREE.BoxHelper(group, 0x43e8bd);
      this.scene.add(this.selectionBox);
    }
    this.onMove(this.model, { selection: true, id });
  }
  addFurniture(kind, roomId) {
    const defaults = Object.fromEntries(Object.entries(FURNITURE).map(([k, v]) => [k, v.slice(1)]));
    const floor = this.model.floors.find((f) => f.id === this.floorId),
      room = floor.rooms.find((r) => r.id === roomId) || floor.rooms[0];
    const [x, z, w, d] = room.rect;
    const item = {
      id: 'item-' + Date.now().toString(36),
      kind,
      position: [x + w / 2, z + d / 2],
      size: defaults[kind] || defaults.table,
      rotation: 0,
      placeholder: true,
    };
    floor.furniture.push(item);
    this.buildFurniture(
      floor,
      item,
      this.floorGroups.get(this.floorId).getObjectByName('contents_' + floor.id),
    );
    this.selectFurniture(item.id);
    this.onMove(this.model);
    return item;
  }
  rotateFurniture(degrees) {
    const floor = this.model.floors.find((f) => f.id === this.floorId),
      item = floor.furniture.find((i) => i.id === this.selectedFurniture);
    if (!item) return;
    item.rotation = ((item.rotation || 0) + degrees + 360) % 360;
    this.furnitureGroups.get(this.floorId + ':' + item.id).rotation.y =
      (item.rotation * Math.PI) / 180;
    this.selectionBox?.update();
    this.needsRender = true;
    this.onMove(this.model);
  }
  removeFurniture() {
    const floor = this.model.floors.find((f) => f.id === this.floorId),
      id = this.selectedFurniture;
    if (!id) return;
    const group = this.furnitureGroups.get(this.floorId + ':' + id);
    if (group) {
      group.removeFromParent();
      this.pickables = this.pickables.filter((o) => o !== group);
      this.furnitureGroups.delete(this.floorId + ':' + id);
      group.traverse((o) => {
        if (!isCatalogShared(o.geometry)) o.geometry?.dispose();
        if (
          o.material &&
          !isCatalogShared(o.material) &&
          !Object.values(this.materials).includes(o.material)
        )
          o.material.dispose();
      });
    }
    floor.furniture = floor.furniture.filter((i) => i.id !== id);
    this.selectFurniture(null);
    this.onMove(this.model);
  }
  async exportGLB() {
    const { GLTFExporter } = await import('./vendor/GLTFExporter.js');
    const scene = new THREE.Scene();
    scene.name = 'Home';
    this.cancelTransition();
    for (const floor of this.model.floors) {
      const clone = this.floorGroups.get(floor.id).clone(true);
      clone.visible = true;
      clone.position.y = floor.elevation;
      clone.traverse((o) => {
        if (o.userData?.overviewOnly) o.visible = true;
        if (
          o.userData?.interiorOnly ||
          o.userData?.cutawayOnly ||
          o.userData?.transientEffect ||
          o.userData?.editProxy
        )
          o.visible = false;
        if (o.userData?.stair)
          o.visible = !(
            o.userData.stair.overview_hidden ||
            (o.userData.stair.exterior && (o.userData.stair.base || 0) < 0)
          );
      });
      scene.add(clone);
    }
    const exporter = new GLTFExporter();
    return exporter.parseAsync(scene, { binary: true, onlyVisible: true, trs: true });
  }
  loop(now) {
    if (!this.running || this.warming || !this.visible || !this.onScreen || document.hidden)
      return;
    const interval = this.frameInterval || 30,
      gap = this.lastFrame ? now - this.lastFrame : interval;
    if (gap < interval - 1) {
      this.scheduleFrame();
      return;
    }
    const dt = Math.min(gap / 1000, 0.1);
    this.lastFrame = now;
    const blend = 1 - Math.exp(-dt * 9);
    let animated = false;
    for (const actor of this.actors) {
      const delta = actor.target - actor.value;
      if (!delta) continue;
      actor.value = Math.abs(delta) > 0.0001 ? actor.value + delta * blend : actor.target;
      animated = true;
      if (actor.opening.kind === 'sliding')
        actor.hinge.position.x = actor.value * actor.slideDistance;
      else if (actor.opening.kind === 'garage') {
        actor.hinge.position.y = actor.value * actor.openHeight;
        actor.hinge.rotation.x = -actor.value * Math.PI * 0.48;
      } else actor.hinge.rotation.y = actor.value * Math.PI * 0.42 * (actor.sign || 1);
    }
    // Covers move along time-based tracks; a long travel refreshes shadows at
    // the throttled rate instead of every frame.
    let coverMotion = false;
    for (const record of this.coverTracks?.values() || []) {
      record.value = coverTrackValue(record.track, now);
      if (!coverTrackDone(record.track, now)) coverMotion = true;
      const tiltDelta = record.tiltTarget - record.tilt;
      if (Math.abs(tiltDelta) > 0.002) {
        record.tilt += tiltDelta * blend;
        coverMotion = true;
      } else record.tilt = record.tiltTarget;
    }
    for (const actor of this.coverActors) {
      const record = this.coverTracks?.get(actor.entity);
      if (record?.value === null || record?.value === undefined) continue;
      if (poseCover(actor, record.value, record.tilt)) coverMotion = true;
    }
    if (coverMotion) {
      this.sunShadowPending = true;
      this.invalidateLightShadows(false, now);
    }
    const floorMotion = this.advanceTransition(now),
      areaMotion = this.advanceAreaMotion(now),
      geometryAnimated = animated;
    if (geometryAnimated || this.drag) {
      this.sunlight.shadow.needsUpdate = true;
      this.invalidateLightShadows(false, now);
    } else if (this.lightShadowPending) {
      this.invalidateLightShadows(true, now);
      this._needsRender = true;
    }
    if (this.sunShadowPending && now - (this.lastQueuedSunShadow || 0) >= 140) {
      this.sunShadowPending = false;
      this.lastQueuedSunShadow = now;
      this.sunlight.shadow.needsUpdate = true;
      this._needsRender = true;
    }
    animated =
      this.liveEffects?.tick(dt, now) || geometryAnimated || floorMotion || areaMotion || coverMotion;
    const moved = this.controls.update();
    if (this.needsRender || moved || animated) {
      this._needsRender = false;
      const start = performance.now();
      this.renderer.render(this.scene, this.camera);
      this.performanceStats.renderedFrames++;
      this.performanceStats.lastDrawCalls = this.renderer.info.render.calls;
      this.performanceStats.lastRenderMs = performance.now() - start;
      this.motionBudget.record(this.performanceStats.lastRenderMs, dt * 1000, interval);
      this.onFrame();
    }
    if (
      this.needsRender ||
      animated ||
      moved ||
      this.lightShadowPending ||
      this.sunShadowPending
    )
      this.scheduleFrame();
    else if (!this.raf) this.lastFrame = 0;
  }
  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.intersection.disconnect();
    document.removeEventListener('visibilitychange', this._visibilityChange);
    this.controls.dispose();
    this.renderer.domElement.removeEventListener('pointerdown', this._down, true);
    this.renderer.domElement.removeEventListener('pointermove', this._move, true);
    this.renderer.domElement.removeEventListener('pointerup', this._up, true);
    this.renderer.domElement.removeEventListener('pointercancel', this._up, true);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLost);
    this.clearModel();
    disposeCatalogCache(this.catalogCache);
    this.environmentTarget?.dispose();
    this.sunlight.shadow.dispose();
    this.ground.geometry.dispose();
    this.ground.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

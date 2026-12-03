import * as THREE from './vendor/three.module.js';

// Parsed GLB templates are kept per page and are never rendered themselves.
// Each HomeScene passes its own cache, so every instance of one model shares
// that scene's geometry and material variants, and the scene frees them all
// when it is disposed. Shared resources are flagged with userData.catalogShared.
const templates = new Map();
const assetPattern = /^kenney-[a-z0-9-]+$/;
const FINISHES = { wood: [0.72, 0.02], fabric: [0.96, 0], metal: [0.28, 0.68], matte: [0.83, 0] };
let loaderRequest;

function loadCatalogLoader() {
  return (loaderRequest ??= import('./vendor/GLTFLoader.js').catch((error) => {
    loaderRequest = null;
    throw error;
  }));
}

async function template(asset) {
  const { GLTFLoader } = await loadCatalogLoader();
  const url = new URL('assets/' + asset + '.glb', import.meta.url);
  const { scene } = await new GLTFLoader().loadAsync(url.href);
  const bounds = new THREE.Box3().setFromObject(scene);
  const dimensions = bounds.getSize(new THREE.Vector3());
  const center = bounds.getCenter(new THREE.Vector3());
  if (dimensions.x <= 0 || dimensions.y <= 0 || dimensions.z <= 0)
    throw Error('The furniture model is empty.');
  const root = new THREE.Group();
  scene.position.set(-center.x, -bounds.min.y, -center.z);
  root.add(scene);
  return { root, dimensions };
}

function templateFor(asset) {
  if (!templates.has(asset)) templates.set(asset, template(asset));
  return templates.get(asset);
}

// Start the loader and the model downloads as soon as the house is known,
// while the 3D modules are still loading. Failures surface in catalogModel.
export function preloadCatalog(model) {
  const assets = new Set();
  for (const floor of model?.floors || [])
    for (const item of floor.furniture || [])
      if (assetPattern.test(item.asset || '')) assets.add(item.asset);
  if (!assets.size) return;
  loadCatalogLoader().catch(() => {});
  for (const asset of assets) templateFor(asset).catch(() => {});
}

export function createCatalogCache() {
  return { geometries: new Map(), materials: new Map(), textures: new Map() };
}

export function isCatalogShared(resource) {
  return !!resource?.userData?.catalogShared;
}

function shared(map, source) {
  let copy = map.get(source);
  if (!copy) {
    copy = source.clone();
    copy.userData.catalogShared = true;
    map.set(source, copy);
  }
  return copy;
}

function variant(material, item, finish, cache) {
  const key = material.uuid + '|' + (item.color || '') + '|' + (finish ? item.material : '');
  const cached = cache?.materials.get(key);
  if (cached) return cached;
  const next = material.clone();
  if (item.color) {
    next.color.set(item.color);
    next.map = null;
    next.vertexColors = false;
  } else if (next.map) next.map = cache ? shared(cache.textures, next.map) : next.map.clone();
  if (finish) [next.roughness, next.metalness] = finish;
  if (cache) {
    next.userData.catalogShared = true;
    cache.materials.set(key, next);
  }
  return next;
}

// With a cache the returned model only references shared resources; without
// one every mesh gets its own geometry and material copies, as before.
export async function catalogModel(item, cache = null) {
  if (!assetPattern.test(item.asset || '')) return null;
  const { root, dimensions } = await templateFor(item.asset);
  const result = root.clone(true);
  result.scale.set(
    item.size[0] / dimensions.x,
    (item.height || dimensions.y * 2.4) / dimensions.y,
    item.size[1] / dimensions.z,
  );
  const finish = FINISHES[item.material];
  result.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry = cache
      ? shared(cache.geometries, object.geometry)
      : object.geometry.clone();
    object.material = Array.isArray(object.material)
      ? object.material.map((material) => variant(material, item, finish, cache))
      : variant(object.material, item, finish, cache);
    object.castShadow = object.receiveShadow = true;
  });
  return result;
}

// Frees one model's own resources; shared cache entries stay with their scene.
export function disposeCatalog(object) {
  object?.traverse((mesh) => {
    if (!mesh.isMesh) return;
    if (!isCatalogShared(mesh.geometry)) mesh.geometry.dispose();
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (isCatalogShared(material)) continue;
      material.map?.dispose();
      material.dispose();
    }
  });
}

export function disposeCatalogCache(cache) {
  if (!cache) return;
  for (const geometry of cache.geometries.values()) geometry.dispose();
  for (const material of cache.materials.values()) material.dispose();
  for (const texture of cache.textures.values()) texture.dispose();
  cache.geometries.clear();
  cache.materials.clear();
  cache.textures.clear();
}

import * as THREE from './vendor/three.module.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

// Combine only immutable siblings. Doors, shutters, light sources, selectable
// roots and named architectural measurements keep their original objects.
export function compactStaticMeshes(viewer) {
  const roots = [];
  let before = 0,
    after = 0;
  for (const floor of viewer.floorGroups.values())
    floor.traverse((group) => {
      if (
        group.isGroup &&
        /^(exterior_wall_|overview_wall_|wall_|furniture_|builtin_|solar_thermal_collector_|stair_|return_stairs_|exterior_stairs_|glass_entrance_porch$|porch_top_connections$|porch_glass_sliding_door$|timber_overhanging_roof$|timber_overhanging_roof_|property_wood_fence)/.test(
          group.name,
        )
      )
        roots.push(group);
    });
  const genericNames = new Set(['wood_fence_post', 'wood_fence_rail']);
  for (const root of roots) {
    const buckets = new Map();
    for (const mesh of root.children) {
      if (
        !mesh.isMesh ||
        mesh.isInstancedMesh ||
        !mesh.visible ||
        mesh.children.length ||
        mesh.userData.transientEffect ||
        mesh.userData.keepMesh ||
        (mesh.name && !genericNames.has(mesh.name) && !mesh.userData.batchable) ||
        Array.isArray(mesh.material) ||
        mesh.material.transparent ||
        mesh.geometry.morphAttributes.position ||
        !mesh.geometry.attributes.position ||
        !mesh.geometry.attributes.normal ||
        !mesh.geometry.attributes.uv
      )
        continue;
      const key =
        mesh.material.uuid +
        ':' +
        mesh.layers.mask +
        ':' +
        mesh.castShadow +
        ':' +
        mesh.receiveShadow +
        ':' +
        !!mesh.userData.ignoreFit;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(mesh);
    }
    for (const meshes of buckets.values()) {
      if (meshes.length < 3) continue;
      const geometries = [];
      for (const mesh of meshes) {
        mesh.updateMatrix();
        const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        g.applyMatrix4(mesh.matrix);
        for (const name of Object.keys(g.attributes))
          if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        geometries.push(g);
      }
      const geometry = mergeGeometries(geometries, false);
      for (const g of geometries) g.dispose();
      if (!geometry) continue;
      geometry.computeBoundingBox();
      geometry.computeBoundingSphere();
      const merged = new THREE.Mesh(geometry, meshes[0].material);
      merged.name = 'static_batch';
      merged.layers.mask = meshes[0].layers.mask;
      merged.castShadow = meshes[0].castShadow;
      merged.receiveShadow = meshes[0].receiveShadow;
      merged.userData.ignoreFit = !!meshes[0].userData.ignoreFit;
      merged.userData.staticBatch = true;
      merged.userData.sourceMeshes = meshes.length;
      const originals = new Set();
      for (const mesh of meshes) {
        mesh.removeFromParent();
        originals.add(mesh.geometry);
      }
      for (const g of originals) g.dispose();
      root.add(merged);
      before += meshes.length;
      after++;
    }
  }
  return { meshesBefore: before, meshesAfter: after, drawCallsSaved: before - after };
}

import * as THREE from './vendor/three.module.js';
import { outdoorSurfaces, surfaceHeight } from './area-data.js';

function contains(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0])
      inside = !inside;
  }
  return inside;
}
// Seasonal details are pooled, instanced and static; wind already animates the lawn.
export class SeasonalDetails {
  constructor(viewer, model, own) {
    this.viewer = viewer;
    this.details = [];
    this.season = '';
    this.options = {};
    const pose = new THREE.Object3D();
    let seed = 6159;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    for (const floor of model.floors) {
      const samples = [];
      for (const surface of outdoorSurfaces(floor).filter((a) =>
        ['grass', 'garden'].includes(a.material),
      )) {
        const xs = surface.polygon.map((p) => p[0]),
          zs = surface.polygon.map((p) => p[1]),
          minX = Math.min(...xs),
          minZ = Math.min(...zs),
          w = Math.max(...xs) - minX,
          d = Math.max(...zs) - minZ;
        for (let i = 0; i < (surface.material === 'garden' ? 14 : 18); i++) {
          let x, z;
          for (let k = 0; k < 100; k++) {
            x = minX + random() * w;
            z = minZ + random() * d;
            if (
              [
                [-0.28, -0.28],
                [0.28, -0.28],
                [0.28, 0.28],
                [-0.28, 0.28],
              ].every(([dx, dz]) => contains(x + dx, z + dz, surface.polygon))
            )
              break;
          }
          const stair = floor.site?.steps;
          if (stair) {
            const p = stair.from_,
              q = stair.to;
            if (
              x > Math.min(p[0], q[0]) - 0.6 &&
              x < Math.max(p[0], q[0]) + 0.6 &&
              z > Math.min(p[1], q[1]) - 0.2 &&
              z < Math.max(p[1], q[1]) + 0.2
            )
              continue;
          }
          samples.push({ x, z, y: surfaceHeight(surface, [x, z]) });
        }
      }
      if (!samples.length) continue;
      const root = new THREE.Group();
      root.name = 'seasonal_ground_details';
      root.userData = { transientEffect: true, ignoreFit: true };
      viewer.floorGroups.get(floor.id).add(root);
      const stems = new THREE.InstancedMesh(
          own(new THREE.CylinderGeometry(0.008, 0.012, 0.14, 4)),
          own(new THREE.MeshStandardMaterial({ color: '#55734b', roughness: 1 })),
          samples.length * 3,
        ),
        blooms = new THREE.InstancedMesh(
          own(new THREE.SphereGeometry(1, 6, 4)),
          own(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 })),
          samples.length * 3 * 5,
        ),
        centers = new THREE.InstancedMesh(
          own(new THREE.SphereGeometry(0.032, 6, 4)),
          own(new THREE.MeshStandardMaterial({ color: '#e6b95a', roughness: 1 })),
          samples.length * 3,
        );
      stems.name = 'season_flower_stems';
      blooms.name = 'season_flower_petals';
      centers.name = 'season_flower_centers';
      root.add(stems, blooms, centers);
      const petalColors = [];
      let si = 0,
        pi = 0;
      for (const sample of samples)
        for (let c = 0; c < 3; c++) {
          const angle = random() * Math.PI * 2,
            radius = 0.05 + random() * 0.1,
            x = sample.x + Math.cos(angle) * radius,
            z = sample.z + Math.sin(angle) * radius,
            y = sample.y + 0.11 + random() * 0.06;
          pose.position.set(x, y - 0.04, z);
          pose.rotation.set(0, 0, 0);
          pose.scale.setScalar(1);
          pose.updateMatrix();
          stems.setMatrixAt(si, pose.matrix);
          pose.position.y = y + 0.045;
          pose.updateMatrix();
          centers.setMatrixAt(si++, pose.matrix);
          for (let p = 0; p < 5; p++) {
            const a = (p * Math.PI * 2) / 5;
            pose.position.set(x + Math.cos(a) * 0.052, y + 0.026, z + Math.sin(a) * 0.052);
            pose.rotation.set(0, -a, 0);
            pose.scale.set(0.063, 0.023, 0.038);
            pose.updateMatrix();
            blooms.setMatrixAt(pi, pose.matrix);
            petalColors.push(c % 3);
            blooms.setColorAt(pi++, new THREE.Color('#eab8ce'));
          }
        }
      for (const mesh of [stems, blooms, centers]) {
        mesh.userData = { transientEffect: true, ignoreFit: true };
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.1);
      shape.quadraticCurveTo(0.11, 0, 0, 0.13);
      shape.quadraticCurveTo(-0.1, 0.01, 0, -0.1);
      const leaves = new THREE.InstancedMesh(
        own(new THREE.ShapeGeometry(shape)),
        own(
          new THREE.MeshStandardMaterial({
            color: '#ffffff',
            roughness: 1,
            side: THREE.DoubleSide,
          }),
        ),
        samples.length * 2,
      );
      leaves.name = 'season_autumn_leaves';
      root.add(leaves);
      let li = 0;
      for (const s of samples)
        for (let c = 0; c < 2; c++) {
          pose.position.set(
            s.x + (random() - 0.5) * 0.45,
            s.y + 0.039,
            s.z + (random() - 0.5) * 0.45,
          );
          pose.rotation.set(-Math.PI / 2, 0, random() * Math.PI * 2);
          pose.scale.setScalar(0.7 + random() * 0.6);
          pose.updateMatrix();
          leaves.setMatrixAt(li, pose.matrix);
          leaves.setColorAt(li++, new THREE.Color(['#bd7139', '#d5a04d', '#9b5935'][li % 3]));
        }
      leaves.userData = { transientEffect: true, ignoreFit: true };
      leaves.computeBoundingSphere();
      this.details.push({ root, stems, blooms, centers, leaves, petalColors });
    }
  }
  update(season, options, view, snow) {
    const flowers = season === 'spring' || season === 'summer';
    const palette =
      season === 'spring' ? ['#d991b2', '#e4c864', '#f1e7da'] : ['#9774b2', '#eee0d1', '#d5a94f'];
    for (const { root, stems, blooms, centers, leaves, petalColors } of this.details) {
      root.visible =
        options.enabled !== false && options.seasons !== false && view === 'house' && !snow;
      for (const mesh of [stems, blooms, centers]) mesh.visible = flowers;
      leaves.visible = season === 'autumn';
      if (this.season !== season && flowers) {
        for (let i = 0; i < blooms.count; i++)
          blooms.setColorAt(i, new THREE.Color(palette[petalColors[i]]));
        blooms.instanceColor.needsUpdate = true;
      }
    }
    this.season = season;
  }
  dispose() {
    for (const { root } of this.details) root.removeFromParent();
    this.details = [];
  }
}

import * as THREE from './vendor/three.module.js';
// Local, exportable geometry. Plants share instanced geometry and materials.
const mat = (color, roughness = 0.95) => new THREE.MeshStandardMaterial({ color, roughness });
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function instances(name, geometry, material, records) {
  const mesh = new THREE.InstancedMesh(geometry, material, records.length),
    pose = new THREE.Object3D(),
    color = new THREE.Color();
  mesh.name = name;
  for (let i = 0; i < records.length; i++) {
    const r = records[i];
    pose.position.set(...r.p);
    pose.rotation.set(...(r.r || [0, 0, 0]));
    pose.scale.set(...r.s);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    color.set(r.c || '#ffffff');
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.computeBoundingSphere();
  return mesh;
}
export function plantingBed(bed) {
  const [x, z, w, d] = bed.rect,
    y = bed.level ?? 0,
    random = rng(8013),
    root = new THREE.Group();
  root.name = bed.id || 'natural_planting_border';
  const outline = new THREE.Shape();
  outline.moveTo(x + w * 0.2, -z - d * 0.04);
  outline.bezierCurveTo(
    x - w * 0.04,
    -z - d * 0.1,
    x - w * 0.06,
    -z - d * 0.55,
    x + w * 0.1,
    -z - d * 0.83,
  );
  outline.bezierCurveTo(
    x + w * 0.28,
    -z - d * 1.03,
    x + w * 0.83,
    -z - d * 1.02,
    x + w * 0.93,
    -z - d * 0.82,
  );
  outline.bezierCurveTo(
    x + w * 1.1,
    -z - d * 0.52,
    x + w * 1.03,
    -z - d * 0.2,
    x + w * 0.77,
    -z - d * 0.06,
  );
  outline.quadraticCurveTo(x + w * 0.46, -z + d * 0.01, x + w * 0.2, -z - d * 0.04);
  outline.closePath();
  const soil = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outline, { depth: 0.04, bevelEnabled: false, curveSegments: 14 }),
    mat('#5d5545'),
  );
  soil.name = 'organic_mulch';
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = y + 0.015;
  soil.receiveShadow = true;
  root.add(soil);
  const leaves = [],
    stems = [],
    blooms = [],
    sedge = [],
    foliageColors = ['#7e9858', '#667e49', '#8d9b65'],
    flowerColors = ['#b49dba', '#e9ddc2', '#c6b4c7'];
  const clumps = Math.round(22 * (bed.density || 1));
  for (let i = 0; i < clumps; i++) {
    const u = 0.14 + random() * 0.7,
      v = 0.1 + random() * 0.8,
      px = x + w * u,
      pz = z + d * v;
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3 + random() * 0.4,
        spread = 0.04 + random() * 0.1;
      leaves.push({
        p: [px + Math.cos(a) * spread, y + 0.1 + random() * 0.12, pz + Math.sin(a) * spread],
        s: [0.11 + random() * 0.065, 0.08 + random() * 0.11, 0.09 + random() * 0.06],
        r: [random() * 0.3, a, random() * 0.35],
        c: foliageColors[i % 3],
      });
    }
    if (i % 4 === 0) {
      for (let j = 0; j < 9; j++) {
        const a = j * 2.399,
          height = 0.24 + random() * 0.2;
        sedge.push({
          p: [px + Math.sin(a) * 0.06, y + 0.05, pz + Math.cos(a) * 0.06],
          s: [0.025, height, 0.025],
          r: [Math.cos(a) * 0.24, a, Math.sin(a) * 0.24],
          c: '#a0a36d',
        });
      }
    } else
      for (let j = 0; j < 3; j++) {
        const px2 = px + (random() - 0.5) * 0.17,
          pz2 = pz + (random() - 0.5) * 0.17,
          h = 0.21 + random() * 0.18;
        stems.push({ p: [px2, y + h / 2 + 0.05, pz2], s: [0.008, h, 0.008], c: '#71845a' });
        blooms.push({
          p: [px2, y + h + 0.055, pz2],
          s: [0.047, 0.04 + random() * 0.025, 0.047],
          r: [0, random() * 6, 0],
          c: flowerColors[i % 3],
        });
      }
  }
  const leafMaterial = mat('#ffffff');
  root.add(
    instances('perennial_foliage', new THREE.IcosahedronGeometry(1, 1), leafMaterial, leaves),
  );
  root.add(
    instances(
      'perennial_stems',
      new THREE.CylinderGeometry(0.5, 0.65, 1, 5),
      mat('#ffffff'),
      stems,
    ),
  );
  root.add(
    instances('perennial_blossoms', new THREE.IcosahedronGeometry(1, 1), mat('#ffffff'), blooms),
  );
  const blade = new THREE.BufferGeometry();
  blade.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.5, 0, 0, 0.5, 0, 0, 0.1, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.1],
      3,
    ),
  );
  blade.computeVertexNormals();
  const bladeMaterial = mat('#ffffff');
  bladeMaterial.side = THREE.DoubleSide;
  root.add(instances('ornamental_sedge', blade, bladeMaterial, sedge));
  root.userData.plantCount = clumps;
  return root;
}
export function sculptedPlant({ x, z, level = 0, index = 0, tree = false }) {
  const random = rng(1201 + index * 327),
    outer = new THREE.Group(),
    root = new THREE.Group();
  outer.name = 'sculpted_plant_' + index;
  outer.add(root);
  root.name = (tree ? 'tree_crown_' : 'shrub_crown_') + index;
  root.userData = { foliage: true, tree };
  outer.position.set(x, level, z);
  const records = [],
    count = tree ? 18 : 14,
    colors = ['#75924f', '#89a05d', '#607e46', '#9baa72'];
  for (let i = 0; i < count; i++) {
    const angle = i * 2.399,
      rad = 0.12 + Math.sqrt(random()) * (tree ? 0.43 : 0.24),
      yy = tree ? 1.25 + random() * 0.65 : 0.16 + random() * 0.2;
    records.push({
      p: [Math.cos(angle) * rad, yy, Math.sin(angle) * rad],
      s: tree
        ? [0.27 + random() * 0.12, 0.24 + random() * 0.12, 0.25 + random() * 0.1]
        : [0.2 + random() * 0.09, 0.14 + random() * 0.09, 0.19 + random() * 0.08],
      r: [random(), random() * 6, random()],
      c: colors[i % 4],
    });
  }
  const foliage = instances(
    'layered_foliage',
    new THREE.IcosahedronGeometry(1, 2),
    mat('#ffffff'),
    records,
  );
  root.add(foliage);
  if (tree) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.065, 1.3, 9), mat('#85735a'));
    trunk.position.y = 0.65;
    trunk.castShadow = true;
    trunk.name = 'tree_trunk';
    outer.add(trunk);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094,
        branch = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.027, 0.6, 7), trunk.material);
      branch.position.set(Math.sin(a) * 0.14, 1.1, Math.cos(a) * 0.14);
      branch.rotation.set(Math.sin(a) * 0.65, 0, Math.cos(a) * 0.65);
      branch.name = 'tree_branch';
      outer.add(branch);
    }
  }
  return outer;
}

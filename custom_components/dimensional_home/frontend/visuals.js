import * as THREE from './vendor/three.module.js';
import { hillDetail, hillsOf, refineTriangles, surfaceHeight } from './area-data.js';

// Deterministic local textures and a small studio environment; no network assets.
const palette = {
  wood: '#baa27e',
  tile: '#bbbfb9',
  stone: '#a4ada9',
  concrete: '#909794',
  stairs: '#36434a',
  balcony: '#a3835e',
  timber: '#a27b51',
  plaster: '#f5f4f0',
  fabric: '#e9e9e5',
  lawn: '#f2f4ed',
};
// The drawing is deterministic, so each kind is painted once per page. Every
// call still returns its own CanvasTexture, which the caller owns and disposes.
const surfaceCanvases = new Map();
export function surfaceTexture(kind) {
  let canvas = surfaceCanvases.get(kind);
  if (!canvas) surfaceCanvases.set(kind, (canvas = paintSurface(kind)));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
function paintSurface(kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = palette[kind] || palette.wood;
  ctx.fillRect(0, 0, 512, 512);
  let seed = 73591;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  if (['wood', 'balcony', 'timber'].includes(kind)) {
    const boards = kind === 'wood' ? 8 : 10,
      step = 512 / boards;
    for (let b = 0; b < boards; b++) {
      const y = b * step,
        tone = random();
      ctx.fillStyle = `rgba(${tone > 0.5 ? '250,224,176' : '42,34,24'},${0.025 + Math.abs(tone - 0.5) * 0.13})`;
      ctx.fillRect(0, y, 512, step);
      ctx.fillStyle = 'rgba(41,37,28,.24)';
      ctx.fillRect(0, y, 512, 1.1);
      ctx.fillStyle = 'rgba(255,242,212,.15)';
      ctx.fillRect(0, y + 1.1, 512, 0.8);
      for (let g = 0; g < 42; g++) {
        const yy = y + 2 + random() * (step - 4),
          xx = random() * 512;
        ctx.strokeStyle = `rgba(42,35,24,${0.018 + random() * 0.05})`;
        ctx.lineWidth = 0.3 + random() * 0.6;
        ctx.beginPath();
        ctx.moveTo(xx, yy);
        ctx.bezierCurveTo(
          xx + 30,
          yy + random() * 2,
          xx + 130,
          yy - random() * 3,
          xx + 170 + random() * 150,
          yy,
        );
        ctx.stroke();
      }
      const joint = ((b * 191) % 470) + 20;
      ctx.fillStyle = 'rgba(38,31,23,.22)';
      ctx.fillRect(joint, y, 1, step);
    }
  } else if (kind === 'tile' || kind === 'stone') {
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,245' : '30,40,36'},.035)`;
        ctx.fillRect(x * 128 + 1, y * 128 + 1, 126, 126);
      }
    ctx.strokeStyle = 'rgba(57,65,61,.16)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 128, 0);
      ctx.lineTo(i * 128, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * 128);
      ctx.lineTo(512, i * 128);
      ctx.stroke();
    }
  }
  if (kind === 'lawn') {
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = y % 128 ? 'rgba(32,55,18,.055)' : 'rgba(255,255,255,.035)';
      ctx.fillRect(0, y, 512, 64);
    }
    for (let i = 0; i < 17000; i++) {
      ctx.fillStyle = i % 2 ? 'rgba(34,56,20,.10)' : 'rgba(255,255,255,.16)';
      ctx.fillRect(random() * 512, random() * 512, 0.7, 1.4);
    }
  }
  if (kind === 'fabric') {
    ctx.strokeStyle = 'rgba(70,80,70,.07)';
    ctx.lineWidth = 0.45;
    for (let i = 0; i < 512; i += 3) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '30,36,31'},.022)`;
    ctx.fillRect(random() * 512, random() * 512, 1, 1);
  }
  return c;
}
// A standing seam metal roof, one metre square: two pans with raised seams,
// light and shade painted in, so it needs no bump map. Nearly white, so the
// material colour (the roof colour of the project) tints it.
let roofCanvas = null;
export function roofCoverTexture() {
  if (!roofCanvas) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const ctx = c.getContext('2d');
    let seed = 4271;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let pan = 0; pan < 2; pan++) {
      const x0 = pan * 128,
        g = ctx.createLinearGradient(x0, 0, x0 + 128, 0);
      // A pan is very slightly dished between its seams.
      g.addColorStop(0, '#fafafa');
      g.addColorStop(0.18, '#f0f0f0');
      g.addColorStop(0.55, '#ebebeb');
      g.addColorStop(1, '#f4f4f4');
      ctx.fillStyle = g;
      ctx.fillRect(x0, 0, 128, 256);
      // The seam: a lit side, a bright top and a shaded side.
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0, 0, 3, 256);
      ctx.fillStyle = '#f4f4f4';
      ctx.fillRect(x0 + 3, 0, 2, 256);
      ctx.fillStyle = '#9da0a0';
      ctx.fillRect(x0 + 5, 0, 2, 256);
      ctx.fillStyle = '#c8caca';
      ctx.fillRect(x0 + 7, 0, 3, 256);
    }
    // Faint streaks down the slope and a little speckle, never a pattern.
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '40,46,48'},${0.02 + random() * 0.03})`;
      ctx.fillRect(random() * 256, 0, 1 + random() * 3, 256);
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(${random() > 0.5 ? '255,255,255' : '30,36,38'},.035)`;
      ctx.fillRect(random() * 256, random() * 256, 1, 1);
    }
    roofCanvas = c;
  }
  const texture = new THREE.CanvasTexture(roofCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Glass that reads as glass: where the pane reflects the sky or the sun, or
// glows from a lit room, it becomes less transparent, so the reflection shows
// at full strength instead of being thinned out with the pane. One shader for
// every pane; each pane keeps its own material for its state colours.
export function glassReflections(material, strength = 2.2) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `diffuseColor.a = clamp(diffuseColor.a + dot(totalSpecular * ${strength.toFixed(2)} + totalEmissiveRadiance * 0.8, vec3(0.2126, 0.7152, 0.0722)), 0.0, 0.92);
#include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => 'dimensional-home-glass-' + strength.toFixed(2);
  return material;
}
export function studioEnvironment(renderer) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d'),
    sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#c9dde8');
  sky.addColorStop(0.42, '#b3c4cc');
  sky.addColorStop(0.55, '#829093');
  sky.addColorStop(1, '#3c4140');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  const glow = ctx.createRadialGradient(100, 68, 1, 100, 68, 100);
  glow.addColorStop(0, 'rgba(255,245,219,.9)');
  glow.addColorStop(1, 'rgba(255,245,219,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 250, 170);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  const generator = new THREE.PMREMGenerator(renderer),
    target = generator.fromEquirectangular(t);
  t.dispose();
  generator.dispose();
  return target;
}
export function softBox(w, h, d, material, x = 0, y = 0, z = 0, radius = 0.025) {
  const r = Math.min(radius, w * 0.16, h * 0.16, d * 0.16),
    shape = new THREE.Shape(),
    ww = w / 2 - r,
    hh = h / 2 - r;
  shape.moveTo(-ww, -hh);
  shape.lineTo(ww, -hh);
  shape.lineTo(ww, hh);
  shape.lineTo(-ww, hh);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * r,
    bevelEnabled: true,
    bevelThickness: r,
    bevelSize: r,
    bevelSegments: 2,
    steps: 1,
    curveSegments: 2,
  });
  geometry.translate(0, 0, -d / 2 + r);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
export function shutterTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d'),
    g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#f2f4ee');
  g.addColorStop(0.2, '#d7dcd6');
  g.addColorStop(0.72, '#c2cac5');
  g.addColorStop(0.9, '#acb7b2');
  g.addColorStop(1, '#7a8985');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 32);
  ctx.fillStyle = '#ffffff50';
  ctx.fillRect(0, 1, 128, 1);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Shared by the real RGB light actors: a restrained, soft footprint, not a glow
// painted over the building. Keep each plane within its own room rectangle.
export function lightHaloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d'),
    gradient = context.createRadialGradient(64, 64, 2, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255,255,255,.85)');
  gradient.addColorStop(0.3, 'rgba(255,255,255,.52)');
  gradient.addColorStop(0.68, 'rgba(255,255,255,.15)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

// One permanent draw call for small crossed grass tufts. Individual blades are
// never updated in JavaScript. LiveEffects changes just two wind uniforms.
// MeshStandardMaterial exports as ordinary static grass in GLB files.
export function createGrassTufts(site, { maxTufts = 480 } = {}) {
  const root = new THREE.Group();
  root.name = 'natural_grass';
  const surfaces = (site.surfaces || []).filter((s) => ['grass', 'garden'].includes(s.material)),
    beds = [...(site.beds || []), ...(site.street_beds || [])];
  const area = (polygon) =>
    Math.abs(
      polygon.reduce((sum, p, i) => {
        const q = polygon[(i + 1) % polygon.length];
        return sum + p[0] * q[1] - q[0] * p[1];
      }, 0),
    ) / 2;
  const inside = (x, z, polygon) => {
    let result = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i],
        b = polygon[j];
      if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0])
        result = !result;
    }
    return result;
  };
  const segmentDistance = (x, z, a, b) => {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      den = dx * dx + dz * dz,
      t = den ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / den)) : 0;
    return Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz);
  };
  const totalArea = surfaces.reduce((sum, s) => sum + area(s.polygon), 0),
    capacity = Math.max(0, Math.min(700, Math.round(maxTufts))),
    records = [];
  let seed = 18917;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (const surface of surfaces) {
    const polygon = surface.polygon;
    if (polygon.length < 3) continue;
    const minX = Math.min(...polygon.map((p) => p[0])),
      maxX = Math.max(...polygon.map((p) => p[0])),
      minZ = Math.min(...polygon.map((p) => p[1])),
      maxZ = Math.max(...polygon.map((p) => p[1])),
      count = Math.round((capacity * area(polygon)) / Math.max(0.1, totalArea));
    for (let attempt = 0, placed = 0; placed < count && attempt < count * 24; attempt++) {
      const x = minX + random() * (maxX - minX),
        z = minZ + random() * (maxZ - minZ);
      if (
        !inside(x, z, polygon) ||
        polygon.some((p, i) => segmentDistance(x, z, p, polygon[(i + 1) % polygon.length]) < 0.07)
      )
        continue;
      if (
        beds.some((b) => {
          const [bx, bz, bw, bd] = b.rect;
          return x > bx - 0.13 && x < bx + bw + 0.13 && z > bz - 0.13 && z < bz + bd + 0.13;
        })
      )
        continue;
      if (
        site.steps &&
        segmentDistance(x, z, site.steps.from_, site.steps.to) < site.steps.width / 2 + 0.18
      )
        continue;
      records.push({
        x,
        z,
        y: surfaceHeight(surface, [x, z]),
        height: 0.075 + random() * 0.065,
        width: 0.07 + random() * 0.055,
        rotation: random() * Math.PI,
        color: 0.82 + random() * 0.18,
      });
      placed++;
    }
  }
  if (!records.length) return root;
  // Shuffle once so a lower device budget still covers all garden/lawn areas.
  for (let i = records.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1)),
      record = records[i];
    records[i] = records[j];
    records[j] = record;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.48, 0, 0, 0.48, 0, 0, 0.06, 1, 0, 0, 0, -0.48, 0, 0, 0.48, 0, 1, -0.05],
      3,
    ),
  );
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.56, 1, 0, 0, 1, 0, 0.45, 1], 2),
  );
  geometry.computeVertexNormals();
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 64;
  const context = canvas.getContext('2d'),
    gradient = context.createLinearGradient(0, 64, 0, 0);
  gradient.addColorStop(0, '#4f6b32');
  gradient.addColorStop(0.62, '#79984c');
  gradient.addColorStop(1, '#a9b570');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 16, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const wind = { time: { value: 0 }, strength: { value: 0 } },
    material = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: texture,
      roughness: 0.98,
      side: THREE.DoubleSide,
    });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTime = wind.time;
    shader.uniforms.uGrassStrength = wind.strength;
    shader.vertexShader =
      'uniform float uGrassTime;\nuniform float uGrassStrength;\n' + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 tuftCenter=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;\nfloat grassPhase=uGrassTime*.95+tuftCenter.x*.67+tuftCenter.z*.39;\nfloat bladeTip=position.y*position.y;\ntransformed.x+=sin(grassPhase)*bladeTip*.17*uGrassStrength;\ntransformed.z+=cos(grassPhase*.73)*bladeTip*.10*uGrassStrength;\n#endif',
    );
  };
  material.customProgramCacheKey = () => 'dimensional-home-grass-v1';
  const mesh = new THREE.InstancedMesh(geometry, material, records.length);
  mesh.name = 'grass_tufts';
  mesh.userData = { grassWind: wind, grassCapacity: records.length };
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  const transform = new THREE.Object3D(),
    color = new THREE.Color();
  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    transform.position.set(record.x, record.y + 0.004, record.z);
    transform.rotation.y = record.rotation;
    transform.scale.set(record.width, record.height, record.width);
    transform.updateMatrix();
    mesh.setMatrixAt(i, transform.matrix);
    color.setRGB(record.color, record.color, record.color);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  root.add(mesh);
  return root;
}

// The 3D shape of an outdoor surface in shape space (x, -z, height): a slab
// `depth` thick, or a flat sheet when depth is 0. Heights are added later.
// Hills need more points on top than ExtrudeGeometry gives, so a surface
// with hills gets its own mesh: the top is split finely near each hill,
// with the same caps (group 0) and sides (group 1) as ExtrudeGeometry.
export function surfaceGeometry(area, depth) {
  const contour = () => area.polygon.map(([x, z]) => new THREE.Vector2(x, -z));
  if (!hillsOf(area).length) {
    const shape = new THREE.Shape(contour());
    return depth
      ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape);
  }
  const faces = THREE.ShapeUtils.triangulateShape(contour(), []);
  const { points, triangles } = refineTriangles(area.polygon, faces, hillDetail(area));
  // Faces must turn counterclockwise in shape space to face up.
  const upward = (face, list) => {
    const [a, b, c] = face.map((i) => list[i]),
      turn = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    return turn >= 0 ? face : [face[0], face[2], face[1]];
  };
  const position = [],
    uv = [],
    index = [];
  const vertex = ([x, z], height) => {
    position.push(x, -z, height);
    uv.push(x, -z);
    return position.length / 3 - 1;
  };
  const top = points.map((p) => vertex(p, depth)),
    sides = [];
  const edges = new Map();
  for (const face of triangles.map((face) => upward(face, points))) {
    index.push(...face.map((i) => top[i]));
    for (let k = 0; k < 3; k++) {
      const a = face[k],
        b = face[(k + 1) % 3],
        id = a < b ? a + ',' + b : b + ',' + a;
      edges.set(id, edges.has(id) ? null : [a, b]);
    }
  }
  if (depth) {
    const bottom = area.polygon.map((p) => vertex(p, 0));
    for (const face of faces) {
      const [a, b, c] = upward(face, area.polygon);
      index.push(bottom[a], bottom[c], bottom[b]);
    }
    for (const edge of edges.values()) {
      if (!edge) continue;
      const [p, q] = edge.map((i) => points[i]),
        along = Math.abs(p[1] - q[1]) < Math.abs(p[0] - q[0]) ? 0 : 1,
        start = position.length / 3;
      for (const [point, height] of [[p, 0], [q, 0], [q, depth], [p, depth]]) {
        position.push(point[0], -point[1], height);
        uv.push(along ? -point[1] : point[0], 1 - height);
      }
      sides.push(start, start + 1, start + 2, start, start + 2, start + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex([...index, ...sides]);
  geometry.addGroup(0, index.length, 0);
  if (sides.length) geometry.addGroup(index.length, sides.length, 1);
  geometry.userData.depth = depth;
  geometry.computeVertexNormals();
  return geometry;
}

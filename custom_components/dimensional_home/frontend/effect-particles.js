import * as THREE from './vendor/three.module.js';

// Fixed buffers and shader motion: one draw per emitter, no per-frame allocation.
function points(
  positions,
  seeds,
  colors,
  own,
  { alarm = false, height = 1.6, radii = [1, 1, 1] } = {},
) {
  const geometry = own(new THREE.BufferGeometry());
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = own(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uHeight: { value: height },
        uRadii: { value: new THREE.Vector3(...radii) },
      },
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      vertexShader:
        'attribute float aSeed;uniform float uTime;uniform float uHeight;uniform vec3 uRadii;varying vec3 vColor;varying float vAlpha;void main(){vec3 p=position;' +
        (alarm
          ? 'float a=uTime*.16; p.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.xz;p*=uRadii;p.y+=sin(uTime*.7+aSeed*20.)*.10;'
          : 'p.y=.12+mod(position.y+uTime*(.32+aSeed*.18),uHeight);p.x+=sin(uTime*1.1+aSeed*19.)*.035;') +
        'vColor=color;vAlpha=.65+.30*sin(aSeed*23.+uTime*1.2);vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(160./max(1.,-mv.z),2.,7.);}',
      fragmentShader:
        'varying vec3 vColor;varying float vAlpha;void main(){float r=length(gl_PointCoord-.5);if(r>.5)discard;float a=(1.-smoothstep(.10,.5,r))*vAlpha;gl_FragColor=vec4(vColor,a);\n#include <colorspace_fragment>\n}',
    }),
  );
  const mesh = new THREE.Points(geometry, material);
  mesh.frustumCulled = false;
  mesh.userData = { transientEffect: true, ignoreFit: true };
  return mesh;
}
export function roomEmbers(room, own, options = {}) {
  const [x, z, w, d] = room.rect,
    polygon = room.polygon,
    inside = (x, z) => {
      if (!polygon) return true;
      let c = false;
      for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
        const a = polygon[i],
          b = polygon[j];
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0])
          c = !c;
      }
      return c;
    };
  const height = options.height ?? 1.65,
    count = options.count ?? Math.min(22, Math.max(7, Math.round(w * d * 0.55))),
    positions = [],
    seeds = [],
    colors = [];
  let seed = 1949;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < count; i++) {
    let px, pz;
    for (let attempt = 0; attempt < 100; attempt++) {
      px = x + 0.12 + random() * Math.max(0.01, w - 0.24);
      pz = z + 0.12 + random() * Math.max(0.01, d - 0.24);
      if (inside(px, pz)) break;
    }
    positions.push(px, random() * height, pz);
    seeds.push(random());
    const color = new THREE.Color(i % 4 ? '#ff4d16' : '#ff8a24');
    colors.push(color.r, color.g, color.b);
  }
  const mesh = points(positions, seeds, colors, own, { height });
  mesh.name = 'heating_rising_embers';
  return mesh;
}
export function alarmSparks(radii, own, options = {}) {
  const positions = [],
    seeds = [],
    colors = [],
    count = options.count ?? 10;
  for (let i = 0; i < count; i++) {
    const y = -0.88 + (1.76 * (i + 0.5)) / count,
      a = i * 2.399963229728653,
      r = Math.sqrt(1 - y * y);
    positions.push(Math.cos(a) * r, y, Math.sin(a) * r);
    seeds.push(i / count);
    const c = new THREE.Color(i % 2 ? '#ff4945' : '#4e9eff');
    colors.push(c.r, c.g, c.b);
  }
  const mesh = points(positions, seeds, colors, own, { alarm: true, radii });
  mesh.name = 'alarm_red_blue_sparks';
  return mesh;
}

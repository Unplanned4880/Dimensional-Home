import * as THREE from './vendor/three.module.js';
import { softBox, surfaceTexture } from './visuals.js';
import { coverStyle, openingCovers } from './state-model.js';

// One cover on a door or window: an exterior roller shutter, a venetian blind,
// an inside roller shade, curtains or an awning. A cover is built once and
// then only moved: poses set transforms, instance matrices and texture
// repeats, never geometry. Values are the open share, 0 closed … 1 open; tilt
// is the slat opening, 0 closed … 1 open.
//
// Coordinates are the opening's: x along the wall from the opening's left
// edge, y up from the sill, z across the wall. Each cover's group mirrors z so
// that +z always points away from the wall face on the cover's side (outside
// for shutters, blinds and awnings, into the room for shades and curtains).

const SLAT_PITCH = 0.042, // roller shutter slat height
  SLAT_SLIT = 0.0065, // light slits between hanging slats
  RAIL = 0.048, // bottom rail height
  BLIND_PITCH = 0.068, // venetian blind slat spacing when lowered
  BLIND_STACK = 0.0075, // the same, stacked under the head box
  BLIND_DEPTH = 0.08;
const COLORS = {
  shutter: '#cfd6d2',
  rail: '#8e9996',
  guide: '#aab3b0',
  blind: '#b8bfbd',
  tape: '#4a5153',
  shade: '#ece5d6',
  curtain: '#e8dac6',
  awning: '#efede6',
  unknown: '#b99968',
};
const smooth = (edge0, edge1, x) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

function stripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#f3efe4' : '#5f8794';
    ctx.fillRect(i * 32, 0, 32, 16);
  }
  ctx.fillStyle = 'rgba(0,0,0,.05)';
  for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}
// A profile in (depth, height), extruded one metre along x and centred.
function profileGeometry(points) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 1,
    bevelEnabled: false,
    curveSegments: 3,
  });
  // Extrusion runs along +z; turn it to x and the profile depth to +z.
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(0.5, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
}
// Shared by every cover of a scene; disposed with the scene's model.
export function createCoverKit() {
  // A rolled steel slat: flat inside, crowned outside, with a hook groove.
  const p = SLAT_PITCH,
    slat = [
      [0, 0.002],
      [0.0035, 0],
      [0.0085, 0.006],
      [0.011, p * 0.32],
      [0.0118, p * 0.5],
      [0.011, p * 0.68],
      [0.0085, p - 0.006],
      [0.0035, p],
      [0, p - 0.002],
    ];
  // A venetian blind slat: a thin crowned strip, centred on its pivot.
  const blind = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8 - 0.5;
    blind.push([u * BLIND_DEPTH, 0.0045 * (1 - 4 * u * u)]);
  }
  for (let i = 8; i >= 0; i--) {
    const u = i / 8 - 0.5;
    blind.push([u * BLIND_DEPTH, 0.0045 * (1 - 4 * u * u) - 0.0028]);
  }
  // Curtain pleats: one metre wide and high, hanging down from y = 0.
  const curtain = new THREE.PlaneGeometry(1, 1, 48, 1);
  curtain.translate(0, -0.5, 0);
  const position = curtain.attributes.position;
  for (let i = 0; i < position.count; i++)
    position.setZ(i, 0.028 * Math.sin((position.getX(i) + 0.5) * Math.PI * 2 * 7));
  curtain.computeVertexNormals();
  const kit = {
    slat: profileGeometry(slat),
    blindSlat: profileGeometry(blind),
    curtain,
    fabric: surfaceTexture('fabric'),
    stripes: stripeTexture(),
    dispose() {
      for (const item of [kit.slat, kit.blindSlat, kit.curtain, kit.fabric, kit.stripes])
        item.dispose();
    },
  };
  for (const key of ['slat', 'blindSlat', 'curtain']) kit[key].userData.coverKit = true;
  return kit;
}

function material(color, options = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...options });
}
function boxMesh(w, h, d, mat, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function cylinder(radius, length, mat, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 14), mat);
  mesh.rotation.z = Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
function instanced(geometry, mat, count, name) {
  const mesh = new THREE.InstancedMesh(geometry, mat, count);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  return mesh;
}
// Fixes the culling bounds of instanced slats to the space the cover moves in.
function bound(mesh, x0, x1, y0, y1, z) {
  const box = new THREE.Box3(new THREE.Vector3(x0, y0, z - 0.06), new THREE.Vector3(x1, y1, z + 0.06));
  mesh.boundingBox = box;
  mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
}

const matrix = new THREE.Matrix4(),
  turn = new THREE.Quaternion(),
  axisX = new THREE.Vector3(1, 0, 0),
  place = new THREE.Vector3(),
  stretch = new THREE.Vector3();

// Builds the visual for one cover segment. `context` holds the opening (o),
// the segment, its neighbours, the opening height h, the wall thickness t,
// the side of the outside (outsideSign) and the scene's frame material.
function buildVisual(kit, style, context) {
  const { opening, segment, segments, h, t, outsideSign, frame, openingActor, cut } = context;
  const entity = segment.entity,
    group = new THREE.Group(),
    owned = [],
    tinted = [];
  group.name = 'cover_visual_' + entity;
  group.userData.coverStyle = style;
  const own = (mat, color) => {
    owned.push(mat);
    if (color) tinted.push([mat, color]);
    return mat;
  };
  const single = segments.length === 1,
    left = segment.offset,
    right = segment.offset + segment.width,
    width = segment.width,
    middle = left + width / 2;
  const visual = { style, group, owned, tinted, update() {}, main: null };
  if (style === 'garage') {
    // The sectional door of the garage opening is the cover; it is driven
    // here unless a contact sensor reports the door already.
    visual.update = (value) => {
      if (!opening.entity && openingActor) openingActor.target = value;
    };
    return visual;
  }
  // In a cutaway the wall ends at the cut: an awning above it would float.
  if (style === 'awning' && cut) return visual;
  const outside = style === 'shutter' || style === 'blind' || style === 'awning';
  group.scale.z = outside ? outsideSign : -outsideSign;
  const face = t / 2;
  if (style === 'shutter') {
    const top = h + 0.02,
      bottom = -0.03,
      z = face + 0.105,
      span = single ? width + 0.025 : width - 0.018,
      count = Math.ceil((top - bottom) / SLAT_PITCH) + 1;
    const slatMaterial = own(
      material(COLORS.shutter, { metalness: 0.28, roughness: 0.42 }),
      COLORS.shutter,
    );
    const slats = instanced(kit.slat, slatMaterial, count, 'cover_' + entity);
    slats.position.z = z - 0.006;
    bound(slats, middle - span / 2, middle + span / 2, bottom, top, 0);
    const railMaterial = own(material(COLORS.rail, { metalness: 0.55, roughness: 0.35 }), COLORS.rail);
    const rail = new THREE.Group();
    rail.name = 'roller_bottom_rail_' + entity;
    rail.add(
      boxMesh(span, RAIL - 0.008, 0.022, railMaterial, middle, (RAIL + 0.008) / 2, z),
      boxMesh(span - 0.004, 0.008, 0.012, own(material('#2e3335', { roughness: 0.9 })), middle, 0.004, z),
    );
    const headbox = softBox(
      single ? width + 0.09 : width - 0.008,
      0.1,
      0.17,
      frame,
      middle,
      h + 0.065,
      face + 0.09,
      0.014,
    );
    headbox.name = 'roller_headbox_' + entity;
    // A thin shadow line where the curtain leaves the head box.
    const slot = boxMesh(span, 0.006, 0.03, own(material('#3a4143', { roughness: 1 })), middle, h + 0.013, z);
    group.add(slats, rail, slot);
    if (!cut) group.add(headbox);
    const guideMaterial = own(material(COLORS.guide, { metalness: 0.35, roughness: 0.4 }));
    for (const edge of guideEdges(segment, segments)) {
      const guide = boxMesh(0.03, top - bottom + 0.035, 0.07, guideMaterial, edge, (top + bottom) / 2, z);
      guide.name = 'roller_guide_' + entity;
      group.add(guide);
    }
    visual.main = slats;
    visual.update = (value) => {
      // Fully down the slats press together; lifted even slightly they hang
      // with light slits, as real shutters do, so 1–5 % never looks closed.
      const slit = value > 0 ? SLAT_SLIT * smooth(0, 0.035, value) + 0.0015 : 0,
        pitch = SLAT_PITCH + slit,
        railBottom = bottom + value * (top - RAIL - bottom),
        start = railBottom + RAIL;
      const shown = Math.max(0, Math.min(count, Math.ceil((top - start) / pitch)));
      for (let i = 0; i < shown; i++) {
        matrix.makeScale(span, 1, 1);
        matrix.setPosition(middle, start + i * pitch, 0);
        slats.setMatrixAt(i, matrix);
      }
      slats.count = shown;
      slats.instanceMatrix.needsUpdate = true;
      rail.position.y = railBottom;
    };
  } else if (style === 'blind') {
    const top = h + 0.0,
      bottom = -0.02,
      z = face + 0.085,
      span = single ? width + 0.02 : width - 0.02,
      count = Math.ceil((top - bottom) / BLIND_PITCH) + 1,
      stack = count * BLIND_STACK;
    const slatMaterial = own(
      material(COLORS.blind, { metalness: 0.45, roughness: 0.32, side: THREE.DoubleSide }),
      COLORS.blind,
    );
    const slats = instanced(kit.blindSlat, slatMaterial, count, 'cover_' + entity);
    slats.position.z = z;
    bound(slats, middle - span / 2, middle + span / 2, bottom, top, 0);
    const railMaterial = own(material(COLORS.rail, { metalness: 0.5, roughness: 0.35 }), COLORS.rail);
    const rail = boxMesh(span, 0.03, BLIND_DEPTH * 0.9, railMaterial, middle, 0.015, z);
    rail.name = 'roller_bottom_rail_' + entity;
    const headbox = softBox(single ? width + 0.06 : width - 0.008, 0.09, 0.14, frame, middle, h + 0.05, face + 0.075, 0.012);
    headbox.name = 'roller_headbox_' + entity;
    group.add(slats, rail);
    if (!cut) group.add(headbox);
    // Ladder tapes hold the slats; side cables guide them.
    const tapeMaterial = own(material(COLORS.tape, { roughness: 0.9 }));
    const tapes = [0.22, 0.78].map((share) => {
      const tape = boxMesh(0.012, 1, BLIND_DEPTH * 0.8, tapeMaterial, left + width * share, 0, z);
      tape.castShadow = false;
      group.add(tape);
      return tape;
    });
    const cableMaterial = own(material('#59615f', { metalness: 0.6, roughness: 0.3 }));
    for (const edge of guideEdges(segment, segments)) {
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, top - bottom + 0.04, 6), cableMaterial);
      cable.position.set(edge, (top + bottom) / 2, z);
      cable.name = 'roller_guide_' + entity;
      group.add(cable);
    }
    visual.main = slats;
    visual.update = (value, tilt) => {
      const railBottom = bottom + value * (top - stack - 0.03 - bottom),
        start = railBottom + 0.03,
        lowered = Math.max(
          0,
          Math.min(count, Math.floor((top - count * BLIND_STACK - start) / (BLIND_PITCH - BLIND_STACK))),
        ),
        angle = (1 - tilt) * 1.38;
      let y = start;
      for (let i = 0; i < count; i++) {
        const hanging = i < lowered;
        y = hanging ? start + (i + 0.5) * BLIND_PITCH : top - 0.004 - (count - 1 - i) * BLIND_STACK;
        turn.setFromAxisAngle(axisX, hanging ? angle : 0.04);
        place.set(middle, y, 0);
        stretch.set(span, 1, 1);
        matrix.compose(place, turn, stretch);
        slats.setMatrixAt(i, matrix);
      }
      slats.instanceMatrix.needsUpdate = true;
      rail.position.y = railBottom + 0.015;
      const stackBottom = top - (count - lowered) * BLIND_STACK;
      for (const tape of tapes) {
        const length = Math.max(0.01, stackBottom - railBottom);
        tape.scale.y = length;
        tape.position.y = railBottom + length / 2;
        tape.visible = length > 0.02;
      }
    };
  } else if (style === 'shade') {
    const rod = cut ? h : h + 0.07,
      z = face + 0.045,
      span = single ? width + 0.08 : width - 0.012,
      length = rod + 0.03; // down to 3 cm below the opening
    const fabricMaterial = own(
      material(COLORS.shade, {
        map: kit.fabric.clone(),
        roughness: 0.96,
        side: THREE.DoubleSide,
      }),
      COLORS.shade,
    );
    fabricMaterial.map.repeat.set(span / 0.6, 1);
    const fabric = boxMesh(span, 1, 0.004, fabricMaterial, middle, 0, z);
    fabric.name = 'cover_' + entity;
    const metal = own(material('#d9dad6', { metalness: 0.4, roughness: 0.35 }));
    const bar = boxMesh(span + 0.004, 0.024, 0.016, metal, middle, 0, z);
    bar.name = 'roller_bottom_rail_' + entity;
    const tube = cylinder(0.026, span + 0.02, metal, middle, rod + 0.02, z + 0.012);
    tube.name = 'roller_headbox_' + entity;
    group.add(fabric, bar);
    if (!cut) {
      group.add(tube);
      for (const x of [middle - span / 2 - 0.018, middle + span / 2 + 0.018])
        group.add(boxMesh(0.016, 0.07, 0.06, metal, x, rod + 0.02, z - 0.005));
    }
    visual.main = fabric;
    visual.update = (value) => {
      const drop = Math.max(0.012, (1 - value) * length);
      fabric.scale.y = drop;
      fabric.position.y = rod - drop / 2;
      fabricMaterial.map.repeat.y = drop / 0.6;
      bar.position.y = rod - drop - 0.01;
    };
  } else if (style === 'curtain') {
    const rod = cut ? h + 0.03 : h + 0.14,
      z = face + 0.1,
      lowest = opening.kind === 'window' ? -0.12 : -(context.sill || 0) + 0.015,
      drop = rod - 0.03 - lowest,
      reach = single ? 0.16 : 0.01,
      closedWidth = width / 2 + reach,
      openWidth = Math.max(0.14, width * 0.11);
    const fabricMaterial = own(
      material(COLORS.curtain, {
        map: kit.fabric.clone(),
        roughness: 0.97,
        side: THREE.DoubleSide,
      }),
      COLORS.curtain,
    );
    fabricMaterial.map.repeat.set(2.2, drop / 0.5);
    const panels = [-1, 1].map((side) => {
      const panel = new THREE.Mesh(kit.curtain, fabricMaterial);
      panel.castShadow = panel.receiveShadow = true;
      panel.name = side < 0 ? 'cover_' + entity : 'cover_right_' + entity;
      panel.position.set(0, rod - 0.03, z);
      panel.scale.y = drop;
      group.add(panel);
      return panel;
    });
    const rail = own(material('#6d6458', { metalness: 0.5, roughness: 0.4 }));
    const pole = cylinder(0.011, width + reach * 2 + 0.12, rail, middle, rod, z);
    pole.name = 'roller_headbox_' + entity;
    if (!cut) group.add(pole);
    for (const x of cut ? [] : [left - reach - 0.07, right + reach + 0.07]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), rail);
      finial.position.set(x, rod, z);
      group.add(finial, boxMesh(0.02, 0.02, z - face, rail, x + (x < middle ? 0.03 : -0.03), rod, face + (z - face) / 2));
    }
    visual.main = panels[0];
    visual.update = (value) => {
      const panelWidth = closedWidth + value * (openWidth - closedWidth),
        gather = 1 + Math.min(2.2, (closedWidth / panelWidth - 1) * 0.45);
      panels[0].scale.x = panels[1].scale.x = panelWidth;
      panels[0].scale.z = panels[1].scale.z = gather;
      panels[0].position.x = left - reach + panelWidth / 2;
      panels[1].position.x = right + reach - panelWidth / 2;
    };
  } else if (style === 'awning') {
    const span = single ? width + 0.3 : width - 0.02,
      mount = h + 0.26,
      projection = Math.min(3, Math.max(1, width * 0.7)),
      pitch = 0.3;
    const cassette = softBox(span + 0.04, 0.15, 0.2, own(material(COLORS.awning, { roughness: 0.5, metalness: 0.15 })), middle, mount, face + 0.1, 0.03);
    cassette.name = 'roller_headbox_' + entity;
    const pivot = new THREE.Group();
    pivot.position.set(middle, mount - 0.055, face + 0.16);
    const stripes = kit.stripes.clone();
    stripes.repeat.set(span / 1.6, 1);
    const fabricMaterial = own(material('#ffffff', { map: stripes, roughness: 0.92, side: THREE.DoubleSide }), '#ffffff');
    const fabric = boxMesh(span, 0.004, 1, fabricMaterial, 0, 0, 0.5);
    fabric.name = 'cover_' + entity;
    const sheet = new THREE.Group();
    sheet.add(fabric);
    const barMaterial = own(material(COLORS.awning, { roughness: 0.45, metalness: 0.2 }));
    const front = new THREE.Group();
    const valance = boxMesh(span, 0.17, 0.004, fabricMaterial, 0, -0.1, 0.03);
    front.add(boxMesh(span + 0.02, 0.055, 0.07, barMaterial, 0, -0.01, 0), valance);
    front.children[0].name = 'roller_bottom_rail_' + entity;
    pivot.add(sheet, front);
    pivot.rotation.x = pitch;
    const arms = [middle - span / 2 + 0.08, middle + span / 2 - 0.08].map((x) => {
      const arm = boxMesh(0.035, 0.03, 1, barMaterial, x, 0, 0);
      group.add(arm, boxMesh(0.08, 0.12, 0.05, barMaterial, x, h + 0.1, face + 0.025));
      return arm;
    });
    group.add(cassette, pivot);
    visual.main = fabric;
    visual.update = (value) => {
      const length = value * projection;
      sheet.scale.z = Math.max(0.001, length);
      sheet.visible = fabric.visible = length > 0.005;
      front.position.z = Math.max(0.03, length);
      front.rotation.x = -pitch;
      // Folding arms from the wall brackets to the front bar.
      const endY = pivot.position.y - Math.sin(pitch) * front.position.z,
        endZ = pivot.position.z + Math.cos(pitch) * front.position.z,
        startY = h + 0.1,
        startZ = face + 0.05;
      const dy = endY - startY,
        dz = endZ - startZ,
        reachLength = Math.hypot(dy, dz);
      for (const arm of arms) {
        arm.position.y = (startY + endY) / 2;
        arm.position.z = (startZ + endZ) / 2;
        arm.rotation.x = Math.atan2(-dy, dz);
        arm.scale.z = reachLength;
        arm.visible = length > 0.05;
      }
    };
  }
  return visual;
}
// Edges of a segment that carry a guide rail; a shared edge gets one rail.
function guideEdges(segment, segments) {
  const edges = [segment.offset];
  const end = segment.offset + segment.width;
  if (!segments.some((other) => other !== segment && Math.abs(other.offset - end) < 0.001))
    edges.push(end);
  return edges;
}

// Builds the covers of one opening into `root` and returns their actors.
// `states` gives each cover's device class for the automatic look.
export function buildOpeningCovers(kit, { states, ...context }) {
  const segments = openingCovers(context.opening);
  return segments.map((segment) => {
    const cover = {
      ...context,
      floor: context.floorId,
      entity: segment.entity,
      segment,
      segments,
      style: null,
      visual: null,
      poseValue: null,
      poseTilt: null,
    };
    restyleCover(kit, cover, coverStyle(context.opening, states?.[segment.entity]));
    return cover;
  });
}
// Rebuilds a cover in a new look (the device class arrived or changed).
export function restyleCover(kit, cover, style) {
  if (cover.style === style && cover.visual) return false;
  const old = cover.visual;
  if (old) {
    cover.root.remove(old.group);
    disposeVisual(old);
  }
  cover.style = style;
  cover.visual = buildVisual(kit, style, cover);
  cover.shutter = cover.visual.main;
  // Built after the floor was finished: take over the opening's render layers.
  const mask = cover.root.layers.mask;
  cover.visual.group.traverse((object) => (object.layers.mask = mask));
  cover.root.add(cover.visual.group);
  // A garage door opens only for a known state; until then it stays shut, as before.
  const value =
      style === 'garage' && (cover.poseValue == null || cover.known === false)
        ? 0
        : (cover.poseValue ?? 1),
    tilt = cover.poseTilt ?? 0.6;
  cover.poseValue = cover.poseTilt = null;
  poseCover(cover, value, tilt);
  if (cover.known === false) setCoverKnown(cover, false, true);
  return true;
}
export function poseCover(cover, value, tilt) {
  if (cover.poseValue === value && cover.poseTilt === tilt) return false;
  cover.poseValue = value;
  cover.poseTilt = tilt;
  cover.visual.update(value, tilt);
  return true;
}
// An unknown or unavailable cover is drawn faint and amber, as before.
export function setCoverKnown(cover, known, force = false) {
  if (cover.known === known && !force) return;
  cover.known = known;
  for (const [mat, color] of cover.visual.tinted) {
    mat.color.set(known ? color : COLORS.unknown);
    mat.transparent = !known;
    mat.opacity = known ? 1 : 0.3;
    mat.depthWrite = known;
    mat.needsUpdate = true;
  }
}
function disposeVisual(visual) {
  visual.group.traverse((object) => {
    if (object.geometry && !object.geometry.userData.coverKit) object.geometry.dispose();
  });
  for (const mat of visual.owned) {
    if (mat.map) mat.map.dispose();
    mat.dispose();
  }
}

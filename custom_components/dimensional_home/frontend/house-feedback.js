import * as THREE from './vendor/three.module.js';
import { modelBounds, rectanglePolygon } from './geometry-data.js';
import { areaSize, outdoorSurfaces, surfaceHeight, surfaceShaped } from './area-data.js';

// Snow on a sloped surface follows the slope.
function inclineFlat(mesh, surface) {
  if (!surfaceShaped(surface)) return;
  const position = mesh.geometry.attributes.position,
    base = surface.level || 0;
  for (let i = 0; i < position.count; i++)
    position.setZ(
      i,
      position.getZ(i) + surfaceHeight(surface, [position.getX(i), -position.getY(i)]) - base,
    );
  position.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
  mesh.geometry.computeBoundingSphere();
}
import { roomEmbers } from './effect-particles.js';
import { softBox, surfaceGeometry } from './visuals.js';

function triangulatePolygon(polygon) {
  const points = polygon.map(([x, z]) => new THREE.Vector2(x, z));
  return THREE.ShapeUtils.triangulateShape(points, []).map((indices) =>
    indices.map((index) => polygon[index]),
  );
}

function clipEdge(polygon, start, end, orientation, inside) {
  if (!polygon.length) return [];
  const signedDistance = (point) =>
    orientation *
    ((end[0] - start[0]) * (point[1] - start[1]) - (end[1] - start[1]) * (point[0] - start[0]));
  const keep = (distance) => (inside ? distance >= -1e-7 : distance <= 1e-7);
  const result = [];
  let previous = polygon.at(-1),
    previousDistance = signedDistance(previous);
  for (const current of polygon) {
    const distance = signedDistance(current);
    if (keep(distance) !== keep(previousDistance)) {
      const ratio = previousDistance / (previousDistance - distance);
      result.push(
        previous.map((coordinate, axis) => coordinate + ratio * (current[axis] - coordinate)),
      );
    }
    if (keep(distance)) result.push(current);
    previous = current;
    previousDistance = distance;
  }
  return result;
}

// Triangulating first keeps each clipped piece convex, including for L-shaped rooms.
function subtractTriangle(polygon, triangle) {
  const [a, b, c] = triangle;
  const orientation = Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const pieces = [];
  let remaining = polygon;
  for (let index = 0; index < 3 && remaining.length; index++) {
    const start = triangle[index],
      end = triangle[(index + 1) % 3];
    const outside = clipEdge(remaining, start, end, orientation, false);
    if (outside.length >= 3) pieces.push(outside);
    remaining = clipEdge(remaining, start, end, orientation, true);
  }
  // A disjoint triangle should leave the original piece intact.
  return remaining.length >= 3 && areaSize(remaining) > 1e-7 ? pieces : [polygon];
}

// Bounded, local visual feedback. No Home Assistant services are called here.
export class HouseFeedback {
  constructor(viewer, model, own) {
    this.viewer = viewer;
    this.model = model;
    this.own = own;
    this.roots = [];
    this.snowCovers = [];
    this.plates = [];
    this.view = viewer.floorId || 'house';
    this.enabled = true;
    this.heating = false;
    this.triggered = false;
    this.elapsed = 0;
    const { minX, maxX, minZ, maxZ, bottom, top } = modelBounds(model);
    const x = (minX + maxX) / 2,
      z = (minZ + maxZ) / 2;
    const root = new THREE.Group();
    root.name = 'live_visible_house_feedback';
    root.userData = { transientEffect: true, ignoreFit: true };
    viewer.scene.add(root);
    this.root = root;
    this.roots.push(root);
    const bubbleMaterial = own(
      new THREE.ShaderMaterial({
        uniforms: { uPulse: { value: 0.8 }, uColor: { value: new THREE.Color('#79bac3') } },
        vertexShader:
          'varying vec3 vNormal;varying vec3 vView;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vNormal=normalize(normalMatrix*normal);vView=-p.xyz;gl_Position=projectionMatrix*p;}',
        fragmentShader:
          'uniform float uPulse;uniform vec3 uColor;varying vec3 vNormal;varying vec3 vView;void main(){float rim=pow(1.-abs(dot(normalize(vNormal),normalize(vView))),2.4);gl_FragColor=vec4(uColor,(.006+rim*.27)*uPulse);}',
        transparent: true,
        depthWrite: false,
        side: THREE.FrontSide,
        toneMapped: false,
      }),
    );
    const bubble = new THREE.Mesh(own(new THREE.SphereGeometry(1, 32, 18)), bubbleMaterial);
    bubble.name = 'alarm_house_bubble';
    bubble.position.set(x, (top + bottom) / 2, z);
    this.bubbleScale = new THREE.Vector3(
      (maxX - minX) / 2 + 1.1,
      (top - bottom) / 2 + 0.8,
      (maxZ - minZ) / 2 + 1.1,
    );
    this.bubbleScale.multiplyScalar(1.55);
    bubble.scale.copy(this.bubbleScale);
    bubble.userData.ignoreFit = true;
    bubble.renderOrder = 3;
    root.add(bubble);
    this.bubble = bubble;
    for (const floor of model.floors)
      for (const marker of floor.markers.filter((m) => m.kind === 'climate')) {
        const room = floor.rooms.find((r) => r.id === marker.room);
        if (!room) continue;
        const radius = Math.min(0.44, Math.min(room.rect[2], room.rect[3]) * 0.15),
          group = new THREE.Group();
        group.name = 'live_heating_room_' + floor.id + '_' + room.id;
        group.userData = { transientEffect: true, ignoreFit: true };
        viewer.floorGroups.get(floor.id).add(group);
        const glow = new THREE.Mesh(
          own(new THREE.CircleGeometry(radius, 24)),
          own(
            new THREE.MeshBasicMaterial({
              color: '#ff6428',
              transparent: true,
              opacity: 0.22,
              depthWrite: false,
              toneMapped: false,
            }),
          ),
        );
        glow.rotation.x = -Math.PI / 2;
        glow.position.set(marker.position[0], 0.062, marker.position[1]);
        glow.userData.ignoreFit = true;
        group.add(glow);
        const particles = roomEmbers(
          {
            rect: [
              marker.position[0] - radius,
              marker.position[1] - radius,
              radius * 2,
              radius * 2,
            ],
          },
          own,
          { count: 4, height: 0.45 },
        );
        group.add(particles);
        this.plates.push({
          root: group,
          glow,
          particles,
          climates: [marker.entity],
          floorId: floor.id,
          roomId: room.id,
          active: false,
        });
        this.roots.push(group);
      }
    const snowCanvas = document.createElement('canvas');
    snowCanvas.width = snowCanvas.height = 256;
    const context = snowCanvas.getContext('2d');
    context.fillStyle = '#f5f8fa';
    context.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 12; i++) {
      const x = (i * 73) % 256,
        y = (i * 119) % 256,
        g = context.createRadialGradient(x, y, 0, x, y, 55);
      g.addColorStop(0, 'rgba(177,200,218,.10)');
      g.addColorStop(1, 'rgba(220,230,240,0)');
      context.fillStyle = g;
      context.fillRect(0, 0, 256, 256);
    }
    const snowTexture = own(new THREE.CanvasTexture(snowCanvas));
    snowTexture.colorSpace = THREE.SRGBColorSpace;
    snowTexture.wrapS = snowTexture.wrapT = THREE.RepeatWrapping;
    const snowMaterial = own(
      new THREE.MeshStandardMaterial({
        color: '#f3f6f8',
        map: snowTexture,
        roughness: 0.98,
        metalness: 0,
      }),
    );
    const snowSurfaces = [];
    viewer.scene.traverse((object) => {
      if (object.userData.snowSurface) snowSurfaces.push(object);
    });
    for (const original of snowSurfaces) {
      const name = original.name,
        p = original.geometry?.parameters;
      if (!p?.width) continue;
      const mesh = softBox(p.width + 0.025, 0.048, p.depth + 0.025, snowMaterial, 0, 0, 0, 0.02);
      own(mesh.geometry);
      mesh.name = 'winter_snow_' + name;
      mesh.quaternion.copy(original.quaternion);
      mesh.position
        .copy(original.position)
        .add(new THREE.Vector3(0, p.height / 2 + 0.025, 0).applyQuaternion(original.quaternion));
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.userData = { transientEffect: true, ignoreFit: true, snowCover: true };
      original.parent.add(mesh);
      this.snowCovers.push(mesh);
      this.roots.push(mesh);
    }
    // Snow can drift under a roof edge; shelter follows enclosed rooms and glazed porches, not the roof overhang.
    const shelterFootprints = model.floors
      .filter((f) => f.roof || f.roofs?.length)
      .map((f) => f.footprint)
      .concat(
        model.floors.filter((f) => f.glass_porch).map((f) => rectanglePolygon(f.glass_porch.rect)),
      );
    const shelterTriangles = shelterFootprints.flatMap(triangulatePolygon);
    for (const floor of model.floors)
      for (const surface of outdoorSurfaces(floor)) {
        if (!['grass', 'garden'].includes(surface.material) && surface.material !== 'deck')
          continue;
        let polygons = [surface.polygon];
        if (surface.material === 'deck' && shelterTriangles.length) {
          polygons = triangulatePolygon(surface.polygon);
          for (const triangle of shelterTriangles)
            polygons = polygons.flatMap((polygon) => subtractTriangle(polygon, triangle));
        }
        let index = 0;
        for (const polygon of polygons) {
          if (areaSize(polygon) < 0.002) continue;
          // Over hills the snow needs the same fine mesh as the ground.
          const mesh = new THREE.Mesh(
            own(surfaceGeometry({ polygon, hills: surface.hills }, 0)),
            snowMaterial,
          );
          mesh.name = 'winter_snow_' + surface.id + '_' + index++;
          mesh.rotation.x = -Math.PI / 2;
          mesh.position.y = (surface.level || 0) + (surface.material === 'deck' ? 0.072 : 0.035);
          inclineFlat(mesh, surface);
          mesh.receiveShadow = true;
          mesh.userData = { transientEffect: true, ignoreFit: true, snowCover: true, polygon };
          viewer.floorGroups.get(floor.id).add(mesh);
          this.snowCovers.push(mesh);
          this.roots.push(mesh);
        }
      }
    const foliageMeshes = [];
    viewer.scene.traverse((object) => {
      if (object.name === 'layered_foliage' && object.isInstancedMesh) foliageMeshes.push(object);
    });
    for (const source of foliageMeshes) {
      const caps = new THREE.InstancedMesh(
          own(new THREE.SphereGeometry(1, 10, 6)),
          snowMaterial,
          source.count,
        ),
        matrix = new THREE.Matrix4(),
        p = new THREE.Vector3(),
        q = new THREE.Quaternion(),
        s = new THREE.Vector3(),
        pose = new THREE.Object3D();
      for (let i = 0; i < source.count; i++) {
        source.getMatrixAt(i, matrix);
        matrix.decompose(p, q, s);
        pose.position.copy(p);
        pose.position.y += s.y * 0.76;
        pose.scale.set(s.x * 0.85, s.y * 0.2, s.z * 0.85);
        pose.rotation.set(0, 0, 0);
        pose.updateMatrix();
        caps.setMatrixAt(i, pose.matrix);
      }
      caps.instanceMatrix.needsUpdate = true;
      caps.name = 'winter_snow_plant_caps';
      caps.userData = { transientEffect: true, ignoreFit: true, snowCover: true };
      caps.computeBoundingSphere();
      source.parent.add(caps);
      this.snowCovers.push(caps);
      this.roots.push(caps);
    }
  }
  updateStates(states, options, season, weather) {
    this.options = options;
    this.enabled = options.enabled !== false;
    for (const p of this.plates)
      p.active = p.climates.some(
        (id) =>
          states[id] &&
          !['unknown', 'unavailable'].includes(states[id].state) &&
          states[id].attributes?.hvac_action === 'heating',
      );
    const alarmStates = this.model.floors
      .flatMap((f) => f.markers)
      .filter((m) => m.kind === 'alarm')
      .map((m) => states[m.entity]?.state);
    this.triggered = alarmStates.includes('triggered');
    this.armed = alarmStates.some((state) => state?.startsWith('armed_'));
    this.pending = alarmStates.some((state) => state === 'arming' || state === 'pending');
    this.bubble.material.uniforms.uColor.value.set(
      this.triggered ? '#ff3933' : this.pending ? '#e4ac59' : '#79bac3',
    );
    this.snowActive =
      options.snow_cover !== false &&
      ((options.seasons !== false && season === 'winter') ||
        (options.weather !== false && weather?.snowing));
    this.updateVisibility();
  }
  setSnow(season, weather) {
    this.snowActive =
      this.options?.snow_cover !== false &&
      ((this.options?.seasons !== false && season === 'winter') ||
        (this.options?.weather !== false && weather?.snowing));
    this.updateVisibility();
  }
  setView(view) {
    this.view = view;
    this.updateVisibility();
  }
  updateVisibility() {
    const house = this.enabled && this.view === 'house';
    this.root.visible = house;
    this.bubble.visible =
      house && this.options?.alarm !== false && (this.triggered || this.armed || this.pending);
    for (const p of this.plates) {
      p.root.visible = house && this.options?.heating !== false && p.active;
      p.particles.visible =
        !this.viewer.liveEffects?.reducedMotion && this.viewer.motionBudget?.level !== 'still';
    }
    for (const cover of this.snowCovers) cover.visible = house && this.snowActive;
    this.bubble.material.uniforms.uPulse.value = 0.9;
    this.bubble.scale.copy(this.bubbleScale);
  }
  tick(dt) {
    if (!this.root.visible) return false;
    this.elapsed += dt;
    const pulse = (Math.sin((this.elapsed * Math.PI * 2) / 2.4) + 1) / 2;
    let moving = false;
    if (this.bubble.visible && (this.triggered || this.pending)) {
      this.bubble.material.uniforms.uPulse.value = 0.65 + pulse * 0.55;
      this.bubble.scale.copy(this.bubbleScale).multiplyScalar(1 + pulse * 0.015);
      moving = true;
    }
    for (const p of this.plates)
      if (p.root.visible) {
        p.glow.material.opacity = 0.15 + pulse * 0.12;
        if (p.particles.visible) {
          p.particles.material.uniforms.uTime.value = this.elapsed;
          moving = true;
        }
      }
    return moving;
  }
  dispose() {
    for (const root of this.roots) root.removeFromParent();
    this.roots = [];
    this.snowCovers = [];
    this.plates = [];
  }
}

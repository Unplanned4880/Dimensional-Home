import * as THREE from './vendor/three.module.js';
import { areaContains } from './area-data.js';
import { modelBounds, floorBounds, floorCeiling, rectanglePolygon } from './geometry-data.js';
import { roomEmbers, alarmSparks } from './effect-particles.js';
import { SeasonalDetails } from './seasonal-details.js';
import { HouseFeedback } from './house-feedback.js';

// Optional visual feedback only: this module never calls Home Assistant services.
// Hooks: setModel AFTER floor construction; setView after applying a floor;
// updateStates on hass updates; tick(dtSeconds, performance.now()) before render.
// Dispose before HomeScene clears geometry. setOptions overrides model.effects.
// Supported flags: enabled/weather/heating/alarm/seasons, quality:auto|low|high.
// Entity overrides: wind_speed_entity, wind_direction_entity, rain_entity,
// weather_entity. No rainfall total/counter is interpreted as current rain.
const DEFAULTS = {
  enabled: true,
  weather: true,
  heating: true,
  alarm: true,
  seasons: true,
  season: 'auto',
  snow_cover: true,
  transition: 'auto',
  quality: 'auto',
};
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const usable = (s) =>
  s && typeof s.state === 'string' && !['unknown', 'unavailable', 'none', ''].includes(s.state);
const number = (value) =>
  typeof value === 'number' && Number.isFinite(value)
    ? value
    : typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))
      ? Number(value)
      : null;
const ARMED = new Set([
  'armed_home',
  'armed_away',
  'armed_night',
  'armed_vacation',
  'armed_custom_bypass',
]);
const RAIN = new Set(['rainy', 'pouring', 'lightning-rainy']);
const LIGHTNING = new Set(['lightning', 'lightning-rainy']);
const WEATHER_MODES = { clear: 'sunny', cloudy: 'cloudy', rain: 'rainy', snow: 'snowy' };
const CLOUD = {
  cloudy: 1,
  partlycloudy: 0.52,
  'windy-variant': 0.58,
  fog: 0.85,
  rainy: 0.92,
  pouring: 1,
  'lightning-rainy': 1,
  snowy: 0.8,
  'snowy-rainy': 1,
};
const stationOptions = (model) => {
  const station = model?.floors
    .flatMap((floor) => floor.markers)
    .find((item) => item.kind === 'weather');
  return {
    weather_station_entities: station?.related_entities,
    ...model?.effects,
    ...(station?.entity?.startsWith('weather.') ? { weather_entity: station.entity } : {}),
    ...station?.weather_entities,
  };
};

export function seasonAt(date = new Date()) {
  const month = date.getMonth();
  return month < 2 || month === 11
    ? 'winter'
    : month < 5
      ? 'spring'
      : month < 8
        ? 'summer'
        : 'autumn';
}

// The chosen weather entity wins. Without one, the first working weather.*
// entity is used, so the card shows weather without a placed weather station.
export function pickWeatherEntity(states = {}, options = {}) {
  const chosen = options.weather_entity;
  if (chosen && states[chosen]) return chosen;
  return (
    Object.keys(states).find((id) => id.startsWith('weather.') && usable(states[id])) ||
    Object.keys(states).find((id) => id.startsWith('weather.')) ||
    null
  );
}

export function deriveWeatherState(states = {}, options = {}) {
  const config = { ...DEFAULTS, ...options };
  const entity = pickWeatherEntity(states, config),
    forecast = entity ? states[entity] : null;
  const linked = config.weather_station_entities || [];
  const find = (pattern) => linked.find((id) => pattern.test(id));
  const wind = states[config.wind_speed_entity || find(/wind(speed|_speed|geschwindigkeit)/)],
    direction = states[config.wind_direction_entity || find(/wind(direction|_direction|richtung)/)],
    rain =
      states[
        config.rain_entity ||
          linked.find((id) => id.startsWith('binary_sensor.') && /(rain|regen)/.test(id))
      ];
  let speed = usable(wind) ? number(wind.state) : number(forecast?.attributes?.wind_speed);
  if (speed !== null) {
    const unit = String(
      wind?.attributes?.unit_of_measurement || forecast?.attributes?.wind_speed_unit || 'km/h',
    )
      .trim()
      .toLowerCase();
    if (['km/h', 'kmh', 'kph'].includes(unit)) speed /= 3.6;
    else if (['mph', 'mi/h'].includes(unit)) speed *= 0.44704;
    else if (['kn', 'kt', 'knots', 'kn/h'].includes(unit)) speed *= 0.514444;
    speed = clamp(speed, 0, 65);
  }
  const manual = Object.hasOwn(WEATHER_MODES, config.weather_mode)
    ? WEATHER_MODES[config.weather_mode]
    : null;
  const degrees = usable(direction)
      ? number(direction.state)
      : number(forecast?.attributes?.wind_bearing),
    condition = manual || (usable(forecast) ? forecast.state : null);
  // A working local rain contact has priority over a forecast's rainy state.
  const measuredRain = rain?.state === 'on' ? true : rain?.state === 'off' ? false : null;
  const raining = manual ? RAIN.has(condition) : (measuredRain ?? RAIN.has(condition)),
    snowing = condition === 'snowy' || condition === 'snowy-rainy',
    hail = condition === 'hail';
  const temperature = number(forecast?.attributes?.temperature);
  const measuredCloud = manual ? null : number(forecast?.attributes?.cloud_coverage);
  const cloudiness =
    measuredCloud === null
      ? (CLOUD[condition] ?? (raining ? 0.88 : 0))
      : clamp(measuredCloud / 100, 0, 1);
  return {
    entity,
    temperature,
    temperatureUnit: temperature === null ? '' : forecast.attributes.temperature_unit || '',
    windSpeed: number(forecast?.attributes?.wind_speed),
    windSpeedUnit: forecast?.attributes?.wind_speed_unit || '',
    speed: speed ?? 0,
    windKnown: speed !== null,
    direction: degrees === null ? null : ((degrees % 360) + 360) % 360,
    condition,
    cloudiness,
    kind: snowing ? 'snow' : hail ? 'hail' : raining ? 'rain' : null,
    raining,
    snowing,
    hail,
    fog: condition === 'fog',
    lightning: LIGHTNING.has(condition),
    rainSource: manual
      ? 'manual'
      : measuredRain === null
        ? condition
          ? 'weather'
          : null
        : 'contact',
    intensity: condition === 'pouring' ? 1 : 0.62,
  };
}

function visibleInScene(object) {
  for (let node = object; node; node = node.parent) if (!node.visible) return false;
  return !!object?.parent;
}
function material(color, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: false,
    toneMapped: false,
    side: THREE.DoubleSide,
  });
}
function ellipseGeometry(inner, outer) {
  return new THREE.RingGeometry(inner, outer, 40);
}

export class LiveEffects {
  constructor(viewer) {
    this.viewer = viewer;
    this.options = { ...DEFAULTS };
    this.overrides = {};
    this.states = {};
    this.floorId = viewer.floorId || 'house';
    this.resources = [];
    this.floorRoots = [];
    this.heatingActors = [];
    this.alarmActors = [];
    this.foliage = [];
    this.swayActors = [];
    this.grassActors = [];
    this.statusActors = [];
    this.weatherShelters = [];
    this.weather = deriveWeatherState();
    this.lastCalendar = '';
    this.elapsed = 0;
    this.disposed = false;
    this.media =
      typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.reducedMotion = !!this.media?.matches;
    this._motionChange = (e) => {
      this.reducedMotion = e.matches;
      this.updateVisibility();
      this.viewer.needsRender = true;
    };
    this.media?.addEventListener?.('change', this._motionChange);
  }
  own(resource) {
    this.resources.push(resource);
    return resource;
  }
  setOptions(options = {}) {
    this.overrides = { ...options };
    this.options = { ...DEFAULTS, ...stationOptions(this.model), ...this.overrides };
    this.updateStates(this.states);
    this.updateParticleCount();
    this.viewer.needsRender = true;
  }
  setModel(model) {
    this.clear();
    this.disposed = false;
    this.model = model;
    this.options = { ...DEFAULTS, ...stationOptions(model), ...this.overrides };
    const heatingFill = this.own(material('#ff4d16', 0.07)),
      heatingLine = this.own(
        new THREE.LineBasicMaterial({
          color: '#ff6428',
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
          toneMapped: false,
        }),
      );
    for (const floor of model.floors) {
      const parent = this.viewer.floorGroups.get(floor.id);
      if (!parent) continue;
      const root = new THREE.Group();
      root.name = 'live_state_effects_' + floor.id;
      root.userData.transientEffect = true;
      parent.add(root);
      this.floorRoots.push({ id: floor.id, root });
      for (const marker of floor.markers) {
        if (marker.kind === 'climate') {
          const room = floor.rooms.find((r) => r.id === marker.room);
          if (!room) continue;
          const [x, z, w, d] = room.rect,
            margin = 0.1,
            points = new Float32Array([
              x + margin,
              0.07,
              z + margin,
              x + w - margin,
              0.07,
              z + margin,
              x + w - margin,
              0.07,
              z + d - margin,
              x + margin,
              0.07,
              z + d - margin,
            ]);
          const geometry = this.own(new THREE.BufferGeometry());
          geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
          const lineMaterial = this.own(heatingLine.clone()),
            line = new THREE.LineLoop(geometry, lineMaterial);
          line.name = 'heating_contour_' + marker.entity;
          const fillMaterial = this.own(heatingFill.clone()),
            fill = new THREE.Mesh(
              this.own(new THREE.PlaneGeometry(Math.max(0.1, w - 0.2), Math.max(0.1, d - 0.2))),
              fillMaterial,
            );
          fill.rotation.x = -Math.PI / 2;
          fill.position.set(x + w / 2, 0.059, z + d / 2);
          fill.name = 'heating_warmth_' + marker.entity;
          const actor = new THREE.Group();
          actor.name = 'heating_' + marker.id;
          const particles = roomEmbers(room, (resource) => this.own(resource));
          actor.add(fill, line, particles);
          actor.visible = false;
          root.add(actor);
          this.heatingActors.push({
            floor: floor.id,
            entity: marker.entity,
            marker,
            root: actor,
            particles,
            line: lineMaterial,
            fill: fillMaterial,
            active: false,
            phase: this.heatingActors.length * 0.71,
          });
        }
        if (marker.kind === 'alarm') {
          const ringMaterial = this.own(material('#87b7ba', 0.7)),
            ring = new THREE.Mesh(this.own(ellipseGeometry(0.2, 0.23)), ringMaterial);
          ring.rotation.x = -Math.PI / 2;
          const group = new THREE.Group();
          group.name = 'alarm_feedback_' + marker.id;
          group.position.set(marker.position[0], 0.105, marker.position[1]);
          group.add(ring);
          group.visible = false;
          root.add(group);
          // A simple upright shield remains readable when motion is reduced.
          const shape = new THREE.Shape();
          shape.moveTo(-0.1, 0.12);
          shape.lineTo(0.1, 0.12);
          shape.lineTo(0.1, 0);
          shape.quadraticCurveTo(0.09, -0.08, 0, -0.13);
          shape.quadraticCurveTo(-0.09, -0.08, -0.1, 0);
          shape.closePath();
          const shield = new THREE.Mesh(this.own(new THREE.ShapeGeometry(shape)), ringMaterial);
          shield.position.y = 0.32;
          group.add(shield);
          const particles = alarmSparks([0.48, 0.56, 0.48], (resource) => this.own(resource), {
            count: 10,
          });
          particles.position.y = 0.62;
          group.add(particles);
          this.alarmActors.push({
            floor: floor.id,
            entity: marker.entity,
            marker,
            root: group,
            ring,
            particles,
            material: ringMaterial,
            status: null,
            active: false,
            pulsing: false,
          });
        }
      }
    }
    for (const floor of model.floors) {
      const climates = floor.markers.filter((m) => m.kind === 'climate').map((m) => m.entity),
        alarms = floor.markers.filter((m) => m.kind === 'alarm').map((m) => m.entity);
      if (!climates.length && !alarms.length) continue;
      const root = new THREE.Group();
      root.name = 'live_house_status_' + floor.id;
      root.userData.transientEffect = true;
      this.viewer.floorGroups.get(floor.id).add(root);
      const [left, front, right, back] = floorBounds(floor);
      const centerX = (left + right) / 2,
        centerZ = (front + back) / 2;
      const outline = (offset, color) => {
        const points = floor.footprint.map(
            ([x, z]) =>
              new THREE.Vector3(
                x + (x < centerX ? -offset : offset),
                0.1,
                z + (z < centerZ ? -offset : offset),
              ),
          ),
          geometry = this.own(new THREE.BufferGeometry().setFromPoints(points)),
          line = new THREE.LineLoop(
            geometry,
            this.own(
              new THREE.LineBasicMaterial({
                color,
                transparent: true,
                opacity: 0.45,
                depthWrite: false,
                toneMapped: false,
              }),
            ),
          );
        root.add(line);
        return line;
      };
      this.statusActors.push({
        floor: floor.id,
        root,
        climates,
        alarms,
        heat: outline(0.055, '#dfb075'),
        alarm: outline(0.085, '#7eb5ae'),
        heating: false,
        alarmState: null,
      });
    }
    this.houseFeedback = new HouseFeedback(this.viewer, model, (resource) => this.own(resource));
    this.seasonDetails = new SeasonalDetails(this.viewer, model, (resource) => this.own(resource));
    this.createWeather(model);
    this.collectFoliage();
    this.updateStates(this.states);
    this.setView(this.viewer.floorId || this.floorId);
  }
  createWeather(model) {
    const station = this.viewer.weatherActor;
    if (station?.root) {
      const vane = new THREE.Group();
      vane.name = 'live_wind_direction_vane';
      vane.userData.transientEffect = true;
      vane.position.y = 2.48;
      const vaneMaterial = this.own(
        new THREE.MeshStandardMaterial({ color: '#48585b', roughness: 0.55, metalness: 0.4 }),
      );
      const arrow = new THREE.Mesh(this.own(new THREE.ConeGeometry(0.065, 0.19, 3)), vaneMaterial);
      arrow.rotation.x = -Math.PI / 2;
      arrow.position.z = -0.3;
      vane.add(arrow);
      const tail = new THREE.Mesh(this.own(new THREE.BoxGeometry(0.018, 0.09, 0.13)), vaneMaterial);
      tail.position.z = 0.18;
      vane.add(tail);
      const shaft = new THREE.Mesh(
        this.own(new THREE.BoxGeometry(0.018, 0.018, 0.48)),
        vaneMaterial,
      );
      vane.add(shaft);
      station.root.add(vane);
      this.station = { actor: station, vane, originalCupAngle: station.wind.rotation.y };
    }
    const bounds = modelBounds(model);
    const minX = bounds.minX - 0.8,
      maxX = bounds.maxX + 0.8;
    const minZ = bounds.minZ - 0.8,
      maxZ = bounds.maxZ + 0.8;
    const minY = bounds.bottom - 0.2,
      maxY = bounds.top + 1.5;
    for (const floor of model.floors) {
      this.weatherShelters.push({ polygon: floor.footprint, ceiling: floorCeiling(floor) });
      if (floor.glass_porch) {
        this.weatherShelters.push({
          polygon: rectanglePolygon(floor.glass_porch.rect),
          ceiling: floor.elevation + floor.glass_porch.height,
        });
      }
    }
    this.volume = {
      minX,
      maxX,
      minZ,
      maxZ,
      minY,
      maxY,
      width: maxX - minX,
      depth: maxZ - minZ,
      height: maxY - minY,
    };
    const root = new THREE.Group();
    root.name = 'live_exterior_weather';
    root.userData = { transientEffect: true, ignoreFit: true };
    this.viewer.scene.add(root);
    this.weatherRoot = root;
    // Thunderstorm flashes use an ambient light that always stays in the scene.
    // Ambient lights do not change shader programs, so this never recompiles.
    this.flashLight = new THREE.AmbientLight('#dce6ff', 0);
    this.flashLight.name = 'live_lightning_flash';
    this.flashLight.userData.transientEffect = true;
    this.viewer.scene.add(this.flashLight);
    this.nextFlash = 2 + Math.random() * 4;
    this.flashTime = -1;
    const capacity = 260;
    this.particles = new Float32Array(capacity * 4);
    this.rainPositions = new Float32Array(capacity * 6);
    this.snowPositions = new Float32Array(capacity * 3);
    this.capacity = capacity;
    let seed = 5489;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < capacity; i++) {
      const at = i * 4;
      this.particles[at] = minX + random() * this.volume.width;
      this.particles[at + 1] = minY + random() * this.volume.height;
      this.particles[at + 2] = minZ + random() * this.volume.depth;
      this.particles[at + 3] = random() * Math.PI * 2;
    }
    const rainGeometry = this.own(new THREE.BufferGeometry());
    rainGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.rainPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.rainMaterial = this.own(
      new THREE.LineBasicMaterial({
        color: '#9eb8c5',
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.rain = new THREE.LineSegments(rainGeometry, this.rainMaterial);
    this.rain.name = 'current_rain';
    this.rain.frustumCulled = false;
    root.add(this.rain);
    const snowGeometry = this.own(new THREE.BufferGeometry());
    snowGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(this.snowPositions, 3).setUsage(THREE.DynamicDrawUsage),
    );
    // A tiny generated alpha mask gives soft flakes; it never needs a network request.
    const data = new Uint8Array(32 * 32 * 4);
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const i = (y * 32 + x) * 4,
          dx = (x - 15.5) / 15.5,
          dy = (y - 15.5) / 15.5,
          r = Math.hypot(dx, dy),
          a = Math.round(255 * Math.pow(clamp((1 - r) * 1.7, 0, 1), 0.7));
        data[i] = data[i + 1] = data[i + 2] = a;
        data[i + 3] = 255;
      }
    const mask = this.own(new THREE.DataTexture(data, 32, 32, THREE.RGBAFormat));
    mask.needsUpdate = true;
    this.snowMaterial = this.own(
      new THREE.PointsMaterial({
        color: '#e6e8e5',
        size: 0.17,
        transparent: true,
        opacity: 0.84,
        alphaMap: mask,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.snow = new THREE.Points(snowGeometry, this.snowMaterial);
    this.snow.name = 'current_snow';
    this.snow.frustumCulled = false;
    root.add(this.snow);
    this.updateParticleCount();
  }
  updateParticleCount() {
    if (!this.rain) return;
    const mobile = (this.viewer.container?.clientWidth || 1000) < 650,
      quality = this.viewer.motionBudget?.level === 'economy' ? 'low' : this.options.quality;
    this.particleCount = quality === 'low' ? 80 : quality === 'high' ? 260 : mobile ? 110 : 200;
    this.rain.geometry.setDrawRange(0, this.particleCount * 2);
    this.snow.geometry.setDrawRange(0, this.particleCount);
    for (const actor of this.grassActors)
      actor.mesh.count =
        this.season === 'winter' || this.weather?.snowing
          ? 0
          : Math.min(
              actor.capacity,
              quality === 'low' ? 160 : quality === 'high' ? 700 : mobile ? 280 : 480,
            );
  }
  collectFoliage() {
    const sites = [];
    this.viewer.scene.traverse((object) => {
      if (object.name === 'outdoor_site') sites.push(object);
    });
    const paletteMaterials = new Map(),
      groups = new Set();
    for (const site of sites)
      site.traverse((object) => {
        if (object.userData.snowCover) return;
        if (object.isInstancedMesh && object.userData.grassWind) {
          this.grassActors.push({
            mesh: object,
            wind: object.userData.grassWind,
            capacity: object.userData.grassCapacity || object.count,
          });
          return;
        }
        if (!object.isMesh || Array.isArray(object.material)) return;
        const color = object.material.color,
          legacyLeaf =
            ['SphereGeometry', 'IcosahedronGeometry'].includes(object.geometry?.type) &&
            color?.g > color?.r &&
            color?.g > color?.b;
        const foliage =
          object.userData.foliage ||
          object.parent?.userData.foliage ||
          /canopy|crown|foliage/.test(object.name) ||
          legacyLeaf;
        const grass = ['grass', 'garden'].includes(object.userData.surfaceMaterial);
        if (!foliage && !grass) return;
        const original = object.material,
          tree = !!object.parent?.userData.tree,
          index = Number(object.parent?.name.match(/(\d+)$/)?.[1]) || 0,
          variant = tree ? index % 3 : -1,
          paletteKey = original.uuid + ':' + variant;
        let copy = paletteMaterials.get(paletteKey);
        if (!copy) {
          copy = this.own(original.clone());
          paletteMaterials.set(paletteKey, copy);
        }
        object.material = copy;
        this.foliage.push({
          object,
          original,
          material: copy,
          color: original.color.clone(),
          grass,
          variant,
        });
        const crown =
          object.parent !== site &&
          (object.parent.userData.foliage ||
            object.parent.userData.tree ||
            /tree|shrub/.test(object.parent.name));
        if (foliage && (crown || object.position.y > 0.8)) {
          const sway = crown ? object.parent : object;
          if (!groups.has(sway)) {
            groups.add(sway);
            this.swayActors.push({
              root: sway,
              x: sway.position.x,
              rotation: sway.rotation.z,
              phase: this.swayActors.length * 1.31,
            });
          }
        }
      });
  }
  updateSeason(now) {
    const season = ['spring', 'summer', 'autumn', 'winter'].includes(this.options.season)
        ? this.options.season
        : seasonAt(now),
      key = `${now.getFullYear()}-${season}-${this.options.enabled && this.options.seasons}`;
    if (key === this.lastCalendar) return;
    this.lastCalendar = key;
    this.season = season;
    const leaf = { spring: '#7f9e59', summer: '#5f8749', autumn: '#71864a', winter: '#65794e' },
      grass = { spring: '#78934f', summer: '#6c8b47', autumn: '#6d884a', winter: '#708354' },
      autumn = ['#b18b43', '#ac7047', '#7c914d'];
    for (const entry of this.foliage) {
      entry.material.color.copy(entry.color);
      if (this.options.enabled && this.options.seasons) {
        const tone =
          season === 'autumn' && entry.variant >= 0
            ? autumn[entry.variant]
            : (entry.grass ? grass : leaf)[season];
        entry.material.color.lerp(
          new THREE.Color(tone),
          season === 'autumn' && entry.variant >= 0 ? 0.76 : 0.46,
        );
      }
    }
    this.updateParticleCount();
    this.houseFeedback?.setSnow(this.season, this.weather);
  }
  updateStates(states = {}, now = new Date()) {
    this.states = states || {};
    this.weather = deriveWeatherState(this.states, this.options);
    this.updateSeason(now);
    this.updateParticleCount();
    for (const actor of this.heatingActors)
      actor.active =
        usable(this.states[actor.entity]) &&
        this.states[actor.entity].attributes?.hvac_action === 'heating';
    for (const actor of this.alarmActors) {
      const state = this.states[actor.entity]?.state;
      actor.status = state;
      actor.active = ARMED.has(state) || ['arming', 'pending', 'triggered'].includes(state);
      actor.pulsing = ['arming', 'pending', 'triggered'].includes(state);
      actor.material.color.set(
        state === 'triggered'
          ? '#d48383'
          : ['arming', 'pending'].includes(state)
            ? '#c3a574'
            : '#8eafb0',
      );
      actor.material.opacity = state === 'triggered' ? 0.84 : 0.68;
    }
    for (const actor of this.statusActors) {
      actor.heating = actor.climates.some(
        (id) => usable(this.states[id]) && this.states[id].attributes?.hvac_action === 'heating',
      );
      actor.alarmState =
        actor.alarms
          .map((id) => this.states[id]?.state)
          .find(
            (state) => ARMED.has(state) || ['arming', 'pending', 'triggered'].includes(state),
          ) || null;
      actor.alarm.material.color.set(
        actor.alarmState === 'triggered'
          ? '#d48383'
          : ['arming', 'pending'].includes(actor.alarmState)
            ? '#d6af71'
            : '#83b6ad',
      );
    }
    if (this.station?.vane && this.weather.direction !== null)
      this.station.vane.rotation.y = (-this.weather.direction * Math.PI) / 180;
    this.houseFeedback?.updateStates(this.states, this.options, this.season, this.weather);
    this.updateVisibility();
    this.viewer.needsRender = true;
  }
  setView(floorId) {
    this.floorId = floorId;
    this.houseFeedback?.setView(floorId);
    this.updateVisibility();
    this.viewer.needsRender = true;
  }
  updateVisibility() {
    this.houseFeedback?.updateVisibility();
    this.seasonDetails?.update(
      this.season,
      this.options,
      this.floorId,
      this.houseFeedback?.snowActive,
    );
    const enabled = this.options.enabled !== false;
    for (const { id, root } of this.floorRoots) root.visible = enabled && this.floorId === id;
    for (const actor of this.heatingActors) {
      // floorViewHidden: the room is left out of this floor's inside view.
      actor.root.visible =
        enabled &&
        this.options.heating !== false &&
        !!actor.active &&
        !actor.root.userData.floorViewHidden;
      actor.particles.visible = !this.reducedMotion && this.viewer.motionBudget?.level !== 'still';
    }
    for (const actor of this.alarmActors) {
      actor.root.visible =
        enabled && this.options.alarm !== false && actor.active && !actor.root.userData.floorViewHidden;
      actor.particles.visible =
        actor.status === 'triggered' &&
        !this.reducedMotion &&
        this.viewer.motionBudget?.level !== 'still';
      actor.particles.geometry.setDrawRange(0, this.options.quality === 'low' ? 6 : 10);
    }
    for (const actor of this.statusActors) {
      actor.root.visible = enabled && this.floorId === 'house';
      actor.heat.visible = false;
      actor.alarm.visible = this.options.alarm !== false && !!actor.alarmState;
      actor.heat.material.opacity = 0.4;
      actor.alarm.material.opacity = 0.48;
    }
    if (this.weatherRoot)
      this.weatherRoot.visible =
        enabled &&
        this.options.weather !== false &&
        this.floorId === 'house' &&
        !this.reducedMotion &&
        this.viewer.motionBudget?.level !== 'still';
    if (this.rain) this.rain.visible = this.weather.kind === 'rain';
    if (this.snow) {
      const hail = this.weather.kind === 'hail';
      this.snow.visible = this.weather.kind === 'snow' || hail;
      this.snowMaterial.size = hail ? 0.09 : 0.17;
      this.snowMaterial.color.set(hail ? '#f4f7f8' : '#e6e8e5');
    }
    const outside = enabled && this.options.weather !== false && this.floorId === 'house';
    this.viewer.container?.style.setProperty(
      '--fog',
      outside && this.weather.fog ? (this.viewer.daylight?.amount ?? 1) < 0.3 ? '0.5' : '0.7' : '0',
    );
    if (this.flashLight && !(outside && this.weather.lightning)) this.flashLight.intensity = 0;
    if (this.station?.vane)
      this.station.vane.visible =
        enabled && this.options.weather !== false && this.weather.direction !== null;
    // Reset any previous offsets immediately when motion/weather gets disabled.
    if (
      this.reducedMotion ||
      this.viewer.motionBudget?.level === 'still' ||
      !enabled ||
      this.options.weather === false ||
      this.floorId !== 'house' ||
      this.weather.speed <= 0.08
    ) {
      for (const sway of this.swayActors) {
        sway.root.position.x = sway.x;
        sway.root.rotation.z = sway.rotation;
      }
      for (const grass of this.grassActors) grass.wind.strength.value = 0;
    }
    for (const actor of this.heatingActors) {
      actor.line.opacity = 0.45;
      actor.fill.opacity = 0.06;
    }
    for (const actor of this.alarmActors) actor.ring.scale.setScalar(1);
  }
  tick(dt, now = 0) {
    if (
      this.disposed ||
      !this.model ||
      this.options.enabled === false ||
      this.reducedMotion ||
      this.viewer.motionBudget?.level === 'still' ||
      !this.viewer.visible ||
      (typeof document !== 'undefined' && document.hidden)
    )
      return false;
    dt = clamp(Number(dt) || 0, 0, 0.1);
    if (!dt) return false;
    this.elapsed += dt;
    let animated = this.houseFeedback?.tick(dt) || false;
    for (const actor of this.heatingActors)
      if (
        actor.active &&
        this.options.heating !== false &&
        this.floorId === actor.floor &&
        visibleInScene(actor.root)
      ) {
        const pulse = (Math.sin(this.elapsed * 1.25 + actor.phase) + 1) / 2;
        actor.line.opacity = 0.3 + pulse * 0.2;
        actor.fill.opacity = 0.035 + pulse * 0.035;
        actor.particles.material.uniforms.uTime.value = this.elapsed;
        animated = true;
      }
    for (const actor of this.alarmActors)
      if (
        actor.pulsing &&
        this.options.alarm !== false &&
        this.floorId === actor.floor &&
        visibleInScene(actor.root)
      ) {
        const pulse = (Math.sin(this.elapsed * (actor.status === 'triggered' ? 3 : 1.8)) + 1) / 2;
        actor.ring.scale.setScalar(1 + pulse * 0.18);
        actor.material.opacity = 0.48 + pulse * 0.32;
        if (actor.particles.visible) actor.particles.material.uniforms.uTime.value = this.elapsed;
        animated = true;
      }
    if (this.floorId === 'house')
      for (const actor of this.statusActors)
        if (visibleInScene(actor.root)) {
          if (actor.heat.visible && actor.heating && this.options.heating !== false) {
            actor.heat.material.opacity = 0.26 + (Math.sin(this.elapsed * 1.6) + 1) * 0.12;
            animated = true;
          }
          if (
            ['arming', 'pending', 'triggered'].includes(actor.alarmState) &&
            this.options.alarm !== false
          ) {
            actor.alarm.material.opacity =
              0.32 +
              (Math.sin(this.elapsed * (actor.alarmState === 'triggered' ? 3 : 1.8)) + 1) * 0.24;
            animated = true;
          }
        }
    if (this.options.weather !== false && this.floorId === 'house') {
      const speed = this.weather.speed;
      if (speed > 0.08 && this.station && visibleInScene(this.station.actor.root)) {
        this.station.actor.wind.rotation.y =
          (this.station.actor.wind.rotation.y + dt * Math.min(8, speed * 0.65)) % (Math.PI * 2);
        animated = true;
      }
      if (speed > 0.08 && this.swayActors.length) {
        const strength = Math.min(1, speed / 12);
        for (const sway of this.swayActors)
          if (visibleInScene(sway.root)) {
            const phase = this.elapsed * (0.8 + strength) + sway.phase;
            sway.root.position.x = sway.x + Math.sin(phase) * 0.045 * strength;
            sway.root.rotation.z = sway.rotation + Math.sin(phase * 0.83) * 0.012 * strength;
            animated = true;
          }
      }
      if (speed > 0.08 && this.grassActors.length)
        for (const grass of this.grassActors)
          if (visibleInScene(grass.mesh)) {
            grass.wind.time.value = this.elapsed;
            grass.wind.strength.value = Math.min(1, speed / 12);
            animated = true;
          }
      if (this.weather.kind && this.weatherRoot?.visible) {
        this.animatePrecipitation(dt);
        animated = true;
      }
      if (this.weather.lightning && this.flashLight && this.weatherRoot?.visible) {
        this.animateLightning(dt);
        animated = true;
      }
    }
    return animated;
  }
  // A soft double flash every few seconds; skipped with reduced motion (tick
  // does not run then), so it never flickers for people who turned that off.
  animateLightning(dt) {
    if (this.flashTime < 0) {
      this.nextFlash -= dt;
      if (this.nextFlash > 0) return;
      this.flashTime = 0;
    }
    this.flashTime += dt;
    const t = this.flashTime,
      pulse = (start, length) =>
        t >= start && t < start + length ? 1 - (t - start) / length : 0;
    this.flashLight.intensity = 1.6 * Math.max(pulse(0, 0.12), 0.8 * pulse(0.2, 0.22));
    if (t > 0.45) {
      this.flashTime = -1;
      this.flashLight.intensity = 0;
      this.nextFlash = 4 + Math.random() * 8;
    }
  }
  animatePrecipitation(dt) {
    const snow = this.weather.kind === 'snow' || this.weather.kind === 'hail',
      volume = this.volume,
      count = this.particleCount,
      fall = this.weather.kind === 'hail' ? 6 : snow ? 0.32 : 9.5,
      theta = ((this.weather.direction ?? 220) * Math.PI) / 180,
      wind = Math.min(3, this.weather.speed * 0.1),
      dx = -Math.sin(theta) * wind,
      dz = Math.cos(theta) * wind,
      time = this.elapsed;
    for (let i = 0; i < count; i++) {
      const at = i * 4;
      let x =
          this.particles[at] +
          dt *
            (dx +
              (this.weather.kind === 'snow'
                ? Math.sin(time * 0.7 + this.particles[at + 3]) * 0.16
                : 0)),
        y = this.particles[at + 1] - dt * fall,
        z = this.particles[at + 2] + dt * dz;
      if (x < volume.minX) x += volume.width;
      else if (x > volume.maxX) x -= volume.width;
      if (z < volume.minZ) z += volume.depth;
      else if (z > volume.maxZ) z -= volume.depth;
      let floor = volume.minY;
      for (const shelter of this.weatherShelters)
        if (areaContains(shelter, [x, z])) floor = Math.max(floor, shelter.ceiling + 0.12);
      if (y < floor) y = volume.maxY - (i % 11) * 0.025;
      this.particles[at] = x;
      this.particles[at + 1] = y;
      this.particles[at + 2] = z;
      if (snow) {
        const p = i * 3;
        this.snowPositions[p] = x;
        this.snowPositions[p + 1] = y;
        this.snowPositions[p + 2] = z;
      } else {
        const p = i * 6;
        this.rainPositions[p] = x;
        this.rainPositions[p + 1] = y;
        this.rainPositions[p + 2] = z;
        this.rainPositions[p + 3] = x - dx * 0.026;
        this.rainPositions[p + 4] = y + 0.24;
        this.rainPositions[p + 5] = z - dz * 0.026;
      }
    }
    const daylight = clamp(this.viewer.daylight?.amount ?? 1, 0, 1);
    this.rainMaterial.opacity = 0.23 + 0.15 * daylight;
    this.snowMaterial.opacity = 0.67 + 0.18 * daylight;
    (snow ? this.snow : this.rain).geometry.attributes.position.needsUpdate = true;
  }
  clear() {
    this.seasonDetails?.dispose();
    this.seasonDetails = null;
    this.houseFeedback?.dispose();
    this.houseFeedback = null;
    for (const entry of this.foliage)
      if (entry.object.material === entry.material) entry.object.material = entry.original;
    for (const sway of this.swayActors) {
      sway.root.position.x = sway.x;
      sway.root.rotation.z = sway.rotation;
    }
    for (const grass of this.grassActors) {
      grass.wind.time.value = 0;
      grass.wind.strength.value = 0;
      grass.mesh.count = grass.capacity;
    }
    for (const actor of this.statusActors) actor.root.removeFromParent();
    for (const { root } of this.floorRoots) root.removeFromParent();
    this.weatherRoot?.removeFromParent();
    this.flashLight?.removeFromParent();
    this.flashLight = null;
    this.viewer.container?.style.setProperty('--fog', '0');
    this.station?.vane.removeFromParent();
    if (this.station?.actor?.wind)
      this.station.actor.wind.rotation.y = this.station.originalCupAngle;
    for (const resource of this.resources) resource.dispose();
    this.resources = [];
    this.floorRoots = [];
    this.heatingActors = [];
    this.alarmActors = [];
    this.foliage = [];
    this.swayActors = [];
    this.grassActors = [];
    this.statusActors = [];
    this.weatherShelters = [];
    this.station = null;
    this.weatherRoot = null;
    this.rain = null;
    this.snow = null;
    this.lastCalendar = '';
  }
  dispose() {
    this.clear();
    this.model = null;
    this.disposed = true;
    this.media?.removeEventListener?.('change', this._motionChange);
  }
}

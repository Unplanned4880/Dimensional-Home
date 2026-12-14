import { outdoorItems } from './outdoor-objects.js';
import {
  areasFor,
  areaNames,
  areaContains,
  areaNamePoint,
  areaSize,
  floorBadgePoint,
  hillsOf,
  roomElevation,
  roomNamePoint,
  surfaceIncline,
} from './area-data.js';
import {
  boxFor,
  distance,
  openingPoint,
  rectangle,
  startOf,
  wallDimensions,
} from './editor-model.js';

import { floorRoofs, profileMin, wallTopProfile } from './roof-data.js';
import { itemElevation } from './state-model.js';
import { geometrySnap, referenceCorners } from './floor-reference.js';

export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const meters = (n) => Number(n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const attrs = (collection, id) => 'data-kind="' + collection + '" data-id="' + esc(id) + '"';
const line = (a, b, extra = '') =>
  '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" ' + extra + '/>';
const circle = (p, r, extra = '') =>
  '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + r + '" ' + extra + '/>';
const polygon = (points, extra = '') =>
  '<polygon points="' + points.map((p) => p.join(',')).join(' ') + '" ' + extra + '/>';
// Adds a hover tooltip to a self-closing shape such as a handle circle.
const titled = (shape, title) =>
  title
    ? shape.replace(/\/>$/, '><title>' + esc(title) + '</title></' + shape.slice(1, shape.indexOf(' ')) + '>')
    : shape;
const text = (p, s, extra = '') =>
  '<text x="' + p[0] + '" y="' + p[1] + '" ' + extra + '>' + esc(s) + '</text>';
const selected = (selection, k, item) =>
  selection?.kind === k && selection.id === item.id ? ' selected' : '';
const roundPoint = (point, snap = 0.01) => point.map((n) => Math.round(n / snap) * snap);

export class FloorPlan {
  constructor(svg) {
    this.svg = svg;
    svg.innerHTML =
      '<image class="plan-reference" pointer-events="none" hidden/>' +
      '<g class="plan-content"></g><g class="snap-mark" pointer-events="none"></g>';
    this.reference = svg.querySelector('.plan-reference');
    this.content = svg.querySelector('.plan-content');
    this.snapMark = svg.querySelector('.snap-mark');
  }
  fit(floor, minPadding = 0.9, exterior = false) {
    const areas = areasFor(floor).filter((area) => exterior || !area.outdoor);
    const outdoor = exterior
      ? outdoorItems(floor).flatMap((item) =>
          item.end ? [item.position, item.end] : [item.position],
        )
      : [];
    const points = [
      ...floor.footprint,
      ...floor.rooms.flatMap((room) => room.polygon || rectangle(room.rect)),
      ...(floor.reference_image ? referenceCorners(floor.reference_image) : []),
      ...areas.flatMap((area) => area.polygon),
      ...floor.walls.flatMap((w) => [startOf(w), w.to]),
      ...outdoor,
    ];
    const [x, z, w, d] = boxFor(points);
    // A small margin keeps the dimension labels in view while the house
    // fills most of the plan.
    const pad = Math.max(minPadding, Math.max(w, d) * 0.08);
    this.bounds = [x - pad, z - pad, w + pad * 2, d + pad * 2];
  }
  closeTo(event, point) {
    const p = new DOMPoint(...point).matrixTransform(this.svg.getScreenCTM());
    return Math.hypot(p.x - event.clientX, p.y - event.clientY) < 15;
  }
  rawPoint(event) {
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      this.svg.getScreenCTM().inverse(),
    );
    return [p.x, p.y];
  }
  point(event, snap) {
    return roundPoint(this.rawPoint(event), snap || 0.01);
  }
  snapToGeometry(event, segments, anchor, snap) {
    const scale = this.svg.getScreenCTM()?.a;
    if (!scale) return null;
    const raw = this.rawPoint(event);
    const point = geometrySnap(raw, segments, 10 / scale, anchor, roundPoint(raw, snap));
    this.showSnap(point);
    return point;
  }
  showSnap(point) {
    const scale = this.svg.getScreenCTM()?.a || 1;
    this.snapMark.innerHTML = point ? circle(point, 5 / scale) : '';
  }
  renderReference(reference) {
    this.reference.toggleAttribute('hidden', !reference);
    if (!reference) {
      this.reference.removeAttribute('href');
      return;
    }
    const [x, z] = reference.origin;
    const attributes = {
      href: reference.src,
      x,
      y: z,
      width: reference.width,
      height: reference.depth,
      opacity: reference.opacity,
      transform: 'rotate(' + [reference.rotation, x, z].join(' ') + ')',
    };
    for (const [name, value] of Object.entries(attributes))
      if (this.reference.getAttribute(name) !== String(value)) this.reference.setAttribute(name, value);
  }
  snapToPoint(event, points) {
    const matrix = this.svg.getScreenCTM();
    if (!matrix) return null;
    let nearest = null,
      best = 10;
    for (const point of points) {
      const p = new DOMPoint(...point).matrixTransform(matrix),
        gap = Math.hypot(event.clientX - p.x, event.clientY - p.y);
      if (gap < best) {
        best = gap;
        nearest = point;
      }
    }
    return nearest && [...nearest];
  }
  translationTargets(kind, id) {
    return [...this.svg.querySelectorAll('[data-kind][data-id]')]
      .filter((node) => node.dataset.kind === kind && node.dataset.id === id)
      .map((node) => (kind === 'furniture' || kind === 'stairs' ? node.parentElement : node))
      .map((node) => [node, node.getAttribute('transform')]);
  }
  pan(dx, dy) {
    const scale = this.svg.getScreenCTM()?.a || 1;
    this.bounds[0] -= dx / scale;
    this.bounds[1] -= dy / scale;
    this.svg.setAttribute('viewBox', this.bounds.join(' '));
  }
  zoom(event) {
    const p = this.point(event, 0),
      [x, z, w, d] = this.bounds;
    const factor = event.deltaY > 0 ? 1.12 : 1 / 1.12;
    if (w * factor < 1 || (factor > 1 && w * factor > 1000)) return;
    this.bounds = [p[0] + (x - p[0]) * factor, p[1] + (z - p[1]) * factor, w * factor, d * factor];
    this.svg.setAttribute('viewBox', this.bounds.join(' '));
  }
  // extras.badge is the floor shortcut text shown on the dashboard house view;
  // extras.badgeTitle, nameTitle, cornerTitle, sideTitle and endTitle are
  // translated tooltips.
  // Bend handles just outside the middle of each longer side of an area,
  // and a handle in the middle of each hill.
  shapeHandles(area, scale, extras) {
    const target = attrs('areas', area.id),
      size = Math.max(0.08, 6 / scale),
      away = Math.max(0.12, 16 / scale);
    const bends = area.polygon
      .map((a, i, all) => {
        const b = all[(i + 1) % all.length],
          length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 0.8) return '';
        const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        let normal = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
        if (areaContains(area, middle.map((n, axis) => n + normal[axis] * 0.05)))
          normal = normal.map((n) => -n);
        const [x, z] = middle.map((n, axis) => n + normal[axis] * away);
        return titled(
          polygon(
            [[x, z - size], [x + size, z], [x, z + size], [x - size, z]],
            'class="handle bend-handle" data-bend="' + i + '" ' + target,
          ),
          extras.bendTitle,
        );
      })
      .join('');
    const hills = hillsOf(area)
      .map((hill, i) =>
        titled(
          circle(hill.position, Math.max(0.09, 7 / scale), 'class="handle hill-handle" data-hill="' + i + '" ' + target),
          extras.hillTitle,
        ),
      )
      .join('');
    return bends + hills;
  }
  render(floor, layers, selection, snap, exterior = false, extras = {}) {
    if (!this.bounds) this.fit(floor, 0.9, exterior);
    this.svg.toggleAttribute('data-rooms-unlocked', !layers.walls.locked);
    this.svg.setAttribute('viewBox', this.bounds.join(' '));
    this.renderReference(floor.reference_image);
    const size = snap || 0.25;
    const defs =
      '<defs><pattern id="small-grid" width="' +
      size +
      '" height="' +
      size +
      '" patternUnits="userSpaceOnUse"><path d="M ' +
      size +
      ' 0 H 0 V ' +
      size +
      '" fill="none" stroke="#adcbd51a" stroke-width=".75" vector-effect="non-scaling-stroke"/></pattern><pattern id="meter-grid" width="1" height="1" patternUnits="userSpaceOnUse"><path d="M 1 0 H 0 V 1" fill="none" stroke="#adcbd537" stroke-width="1" vector-effect="non-scaling-stroke"/></pattern></defs>';
    const grid = ['small-grid', 'meter-grid']
      .map(
        (id) =>
          '<rect x="-500" y="-500" width="1000" height="1000" fill="url(#' +
          id +
          ')" pointer-events="none"/>',
      )
      .join('');
    const shape = (collection, item, points, cls) =>
      polygon(
        points,
        'class="' + cls + selected(selection, collection, item) + '" ' + attrs(collection, item.id),
      );
    const roomLabels = [],
      scale = Math.max(0.01, this.svg.getScreenCTM()?.a || 1),
      roomHandles = [];
    // The dot above a selected name drags the name, so dragging the room or
    // area itself still moves it.
    const namePin = (collection, item, [x, z]) =>
      '<circle class="name-pin" cx="' + x + '" cy="' + (z - 0.42) + '" r="' + Math.max(0.08, 7 / scale) +
      '" ' + attrs(collection, item.id) + ' data-label="name"><title>' + esc(extras.nameTitle || '') +
      '</title></circle>';
    const rooms = layers.walls.hidden
      ? ''
      : floor.rooms
          .map((room) => {
            const points = room.polygon || rectangle(room.rect),
              [x, z] = roomNamePoint(room),
              editable = selected(selection, 'rooms', room) && !layers.walls.locked;
            // The selected room's name can be dragged to place it on the dashboard.
            roomLabels.push(
              text(
                [x, z - 0.08],
                room.name,
                'class="room-label' +
                  (room.hide_label ? ' hidden-name' : '') +
                  (editable ? ' name-handle' : '') +
                  '" ' +
                  attrs('rooms', room.id),
              ),
              editable ? namePin('rooms', room, [x, z]) : '',
              text([x, z + 0.16], meters(areaSize(points)) + ' m²', 'class="measure"'),
              // A raised or sunken floor shows its height, like a hill.
              roomElevation(room)
                ? text(
                    [x, z + 0.35],
                    (roomElevation(room) < 0 ? '−' : '+') +
                      meters(Math.abs(roomElevation(room))) +
                      ' m',
                    'class="measure hill-label room-height"',
                  )
                : '',
            );
            if (editable) {
              // Corners resize the room; on a rectangle the sides resize one direction.
              points.forEach((point, i) => {
                const next = points[(i + 1) % points.length];
                roomHandles.push(
                    titled(circle(
                      point.map((n, axis) => (n + next[axis]) / 2),
                      Math.max(0.07, 6 / scale),
                      'class="handle edge-handle" data-edge="' + i + '" ' + attrs('rooms', room.id),
                    ), extras.sideTitle),
                  );
                roomHandles.push(
                  titled(circle(
                    point,
                    Math.max(0.1, 8 / scale),
                    'class="handle room-handle" data-vertex="' + i + '" ' + attrs('rooms', room.id),
                  ), extras.cornerTitle),
                );
              });
            }
            // Left out of the dashboard's floor view: dashed and paler.
            return shape('rooms', room, points, 'room' + (room.hide_in_floor_view ? ' floor-view-hidden' : ''));
          })
          .join('');
    const architecture = layers.walls.hidden
      ? ''
      : floor.stairs
          .filter((s) => exterior || !s.exterior)
          .map((s) => {
            const [x, z, w, d] = s.rect,
              center = [x + w / 2, z + d / 2];
            return (
              '<g transform="rotate(' +
              -(s.rotation || 0) +
              ' ' +
              center.join(' ') +
              ')">' +
              shape('stairs', s, rectangle(s.rect), 'stair') +
              Array.from({ length: 9 }, (_, i) =>
                line([x, z + (d * i) / 9], [x + w, z + (d * i) / 9], 'class="step"'),
              ).join('') +
              text(center, '↟') +
              '</g>'
            );
          })
          .join('') +
        floor.walls
          .map((w) => {
            const a = startOf(w),
              b = w.to,
              mid = a.map((v, i) => (v + b[i]) / 2);
            const active = selected(selection, 'walls', w);
            return (
              line(
                a,
                b,
                'class="wall' +
                  (w.glass_partition ? ' glass-wall' : '') +
                  active +
                  '" ' +
                  attrs('walls', w.id),
              ) +
              text([mid[0], mid[1] - 0.15], meters(distance(a, b)) + ' m', 'class="measure"') +
              (active && !layers.walls.locked
                ? [
                    ['start', a],
                    ['to', b],
                  ]
                    .map(([end, p]) =>
                      titled(circle(
                        p,
                        0.11,
                        'class="handle" data-end="' + end + '" ' + attrs('walls', w.id),
                      ), extras.endTitle),
                    )
                    .join('')
                : '')
            );
          })
          .join('') +
        floor.openings
          .map((o) => {
            const wall = floor.walls.find((w) => w.id === o.wall),
              a = startOf(wall),
              p = openingPoint(floor, o);
            const half = wall.to.map((v, i) => ((v - a[i]) * o.width) / (2 * distance(a, wall.to)));
            return line(
              p.map((v, i) => v - half[i]),
              p.map((v, i) => v + half[i]),
              'class="opening' +
                selected(selection, 'openings', o) +
                '" ' +
                attrs('openings', o.id),
            );
          })
          .join('');
    const areaItems = areasFor(floor).filter((area) => exterior || !area.outdoor),
      names = areaNames(areaItems);
    // A sloped surface shows an arrow uphill and how much it rises.
    const inclineMark = (area, [x, z]) => {
      const incline = surfaceIncline(area);
      if (!incline) return '';
      const [dx, dz] = incline.direction,
        middle = [x, z + 0.55],
        start = [middle[0] - dx * 0.45, middle[1] - dz * 0.45],
        end = [middle[0] + dx * 0.45, middle[1] + dz * 0.45],
        wing = (turn) => [
          end[0] - 0.18 * (dx * Math.cos(turn) - dz * Math.sin(turn)),
          end[1] - 0.18 * (dx * Math.sin(turn) + dz * Math.cos(turn)),
        ];
      return (
        '<g class="incline-mark" pointer-events="none"><polyline points="' +
        [start, end].map((p) => p.join(',')).join(' ') +
        '"/><polyline points="' +
        [wing(0.5), end, wing(-0.5)].map((p) => p.join(',')).join(' ') +
        '"/></g>' +
        text([x, z + 0.95], '+' + meters(incline.rise) + ' m', 'class="measure incline-label"')
      );
    };
    // Hills show their extent and height; the selected area's hills get a
    // handle in the middle to move them.
    const hillMarks = (area) =>
      hillsOf(area)
        .map(
          (hill) =>
            circle(hill.position, hill.size / 2, 'class="hill-ring" pointer-events="none"') +
            text(
              [hill.position[0], hill.position[1] + Math.max(0.3, 18 / scale)],
              (hill.height < 0 ? '−' : '+') + meters(Math.abs(hill.height)) + ' m',
              'class="measure hill-label"',
            ),
        )
        .join('');
    const areas = layers.areas.hidden
      ? ''
      : areaItems
          .map((area, i) => {
            const [x, z] = areaNamePoint(area),
              active = selected(selection, 'areas', area),
              editable = active && !layers.areas.locked;
            return (
              shape(
                'areas',
                area,
                area.polygon,
                (area.outdoor ? 'outdoor-area' : 'indoor-area') +
                  (area.hide_in_floor_view ? ' floor-view-hidden' : ''),
              ) +
              text(
                [x, z],
                names[i],
                'class="area-name' +
                  (area.hide_label ? ' hidden-name' : '') +
                  (editable ? ' name-handle' : '') +
                  '"',
              ) +
              (editable ? namePin('areas', area, [x, z + 0.08]) : '') +
              inclineMark(area, [x, z]) +
              hillMarks(area) +
              (active
                ? text([x, z + 0.22], meters(areaSize(area.polygon)) + ' m²', 'class="measure"')
                : '')
            );
          })
          .join('');
    const activeArea = areaItems.find((area) => selected(selection, 'areas', area));
    // Corners reshape the selected area; side handles move one side.
    const handles =
      !layers.areas.hidden && !layers.areas.locked && activeArea
        ? activeArea.polygon
            .map(
              (p, i, polygon) =>
                titled(circle(
                  p.map((n, axis) => (n + polygon[(i + 1) % polygon.length][axis]) / 2),
                  Math.max(0.07, 6 / scale),
                  'class="handle edge-handle" data-edge="' + i + '" ' + attrs('areas', activeArea.id),
                ), extras.sideTitle) +
                titled(circle(
                  p,
                  Math.max(0.1, 8 / scale),
                  'class="handle area-handle" data-vertex="' +
                    i +
                    '" ' +
                    attrs('areas', activeArea.id),
                ), extras.cornerTitle),
            )
            .join('') + this.shapeHandles(activeArea, scale, extras)
        : '';
    const furniture = layers.furniture.hidden
      ? ''
      : floor.furniture
          .filter((item) => exterior || !Number.isFinite(item.base_height))
          // Raised pieces are drawn last, so an object on a table stays clickable.
          .sort((a, b) => itemElevation(a) - itemElevation(b))
          .map((item) => {
            const [x, z] = item.position,
              [w, d] = item.size;
            return (
              '<g transform="rotate(' +
              -(item.rotation || 0) +
              ' ' +
              item.position.join(' ') +
              ')">' +
              shape('furniture', item, rectangle([x - w / 2, z - d / 2, w, d]), 'furniture') +
              '</g>'
            );
          })
          .join('');
    const devices = layers.devices.hidden
      ? ''
      : floor.markers
          .filter(
            (item) => exterior || (item.kind !== 'weather' && !Number.isFinite(item.base_height)),
          )
          .map((item) =>
            circle(
              item.position,
              0.14,
              'class="device' +
                selected(selection, 'markers', item) +
                '" ' +
                attrs('markers', item.id),
            ),
          )
          .join('');
    const outdoor =
      exterior && !layers.areas.hidden
        ? outdoorItems(floor)
            .map((item) => {
              const active = selected(selection, 'outdoor', item),
                id = attrs('outdoor', item.id);
              if (!item.end)
                return circle(
                  item.position,
                  item.kind === 'tree' ? 0.32 : 0.2,
                  'class="outdoor-object ' + item.kind + active + '" ' + id,
                );
              return (
                line(
                  item.position,
                  item.end,
                  'class="outdoor-segment ' + item.kind + active + '" ' + id,
                ) +
                (active && !layers.areas.locked
                  ? circle(
                      item.end,
                      Math.max(0.12, 8 / scale),
                      'class="handle" data-end="to" ' + id,
                    )
                  : '')
              );
            })
            .join('')
        : '';
    let roof = '';
    if (selection?.kind === 'roof' && !layers.walls.hidden) {
      // Every roof of the floor is outlined; the selected one is drawn last, with handles.
      const roofs = floorRoofs(floor).map((item) => ({
        item,
        id: item === floor.roof ? 'roof' : item.id,
      }));
      roofs.sort((a, b) => (a.id === selection.id) - (b.id === selection.id));
      for (const { item, id } of roofs) {
        const {
            center: [x, z],
            width,
            depth,
            type,
          } = item,
          selected = id === selection.id,
          corners = rectangle([x - width / 2, z - depth / 2, width, depth]);
        const target = attrs('roof', id);
        roof +=
          polygon(corners, 'class="roof-plan' + (selected ? '' : ' other-roof') + '" ' + target) +
          (type === 'gable'
            ? line([x - width / 2, z], [x + width / 2, z], 'class="roof-ridge"')
            : '') +
          (selected
            ? text([x, z - 0.23], meters(width) + ' × ' + meters(depth) + ' m', 'class="measure"') +
              (layers.walls.locked
                ? ''
                : corners
                    .map((p, i) =>
                      titled(circle(
                        p,
                        Math.max(0.11, 8 / scale),
                        'class="handle roof-handle" data-vertex="' + i + '" ' + target,
                      ), extras.cornerTitle),
                    )
                    .join(''))
            : '');
      }
    }
    this.content.innerHTML =
      defs +
      grid +
      rooms +
      areas +
      roomLabels.join('') +
      architecture +
      furniture +
      devices +
      outdoor +
      handles +
      roomHandles.join('') +
      roof +
      (extras.badge && !layers.walls.hidden
        ? '<g class="floor-badge" data-kind="floor-badge" data-id="floor" transform="translate(' +
          floorBadgePoint(floor).join(' ') +
          ')"><title>' +
          esc(extras.badgeTitle || '') +
          '</title>' +
          circle([0, 0], 0.3) +
          text([0, 0.07], extras.badge) +
          '</g>'
        : '') +
      '<g class="guide" pointer-events="none"></g>';
  }
  outlineGuide(points, { closed = false, cursor = null } = {}) {
    const target = this.svg.querySelector('.guide');
    if (!target) return;
    const preview = cursor ? [...points, cursor] : points;
    const outline =
      closed || preview.length >= 3
        ? polygon(preview)
        : preview.length === 2
          ? line(...preview)
          : '';
    target.innerHTML =
      outline +
      points.map((p, i) => circle(p, i === 0 ? 0.12 : 0.075)).join('') +
      (closed
        ? text(
            preview[0],
            meters(areaSize(preview)) + ' m²',
            'class="measure" transform="translate(0,-.25)"',
          )
        : '');
  }
  // The strip a new path covers, its centre line and the points clicked so far.
  // Without an outline (the path crosses itself) only the line shows, in red.
  pathGuide(points, outline, cursor = null) {
    const target = this.svg.querySelector('.guide');
    if (!target) return;
    const centre = cursor ? [...points, cursor] : points;
    target.innerHTML =
      (outline ? polygon(outline) : '') +
      (centre.length >= 2
        ? '<polyline class="path-centre' + (outline ? '' : ' path-invalid') + '" points="' +
          centre.map((p) => p.join(',')).join(' ') + '"/>'
        : '') +
      points.map((p) => circle(p, 0.075)).join('');
  }
  guide(start, end, tool) {
    const target = this.svg.querySelector('.guide');
    if (!target) return;
    if (!start || !end) {
      target.replaceChildren();
      return;
    }
    const rect = boxFor([start, end]),
      length = distance(start, end);
    target.classList.toggle('measure-guide', tool === 'measure');
    target.innerHTML =
      (['room', 'area', 'outdoor'].includes(tool) ? polygon(rectangle(rect)) : line(start, end)) +
      circle(start, 0.07) +
      circle(end, 0.07) +
      text(
        [end[0], end[1] - 0.18],
        ['room', 'area', 'outdoor'].includes(tool)
          ? meters(rect[2]) + ' × ' + meters(rect[3]) + ' m'
          : meters(length) + ' m',
      );
  }
}

export function wallProfile(model, floor, wall) {
  const { length } = wallDimensions(wall);
  // The same top as the 3D house view: each part follows the roof over it.
  const points = wallTopProfile(model, floor, wall);
  const top = points.map(([offset, y]) => [offset, -y]);
  const topAt = (offset) => profileMin(points, offset, offset);
  return { length, top, topAt, height: -Math.min(...top.map((point) => point[1])) };
}

export function renderWallElevation(svg, floor, wall, profile, selectedId) {
  const { length, height, top } = profile;
  svg.setAttribute('viewBox', [-0.35, -height - 0.35, length + 0.7, height + 0.8].join(' '));
  svg.innerHTML =
    polygon([[0, 0], ...top, [length, 0]], 'class="elevation-wall"') +
    floor.openings
      .filter((opening) => opening.wall === wall.id)
      .map((opening) => {
        const sill = opening.kind === 'window' ? (opening.sill ?? 0.85) : 0;
        const openingHeight = opening.height ?? (opening.kind === 'window' ? 1.1 : 2.05);
        const left = opening.offset - opening.width / 2;
        const name = opening.name || opening.kind;
        return (
          '<rect class="elevation-opening' +
          (opening.id === selectedId ? ' selected' : '') +
          '" x="' +
          left +
          '" y="' +
          (-sill - openingHeight) +
          '" width="' +
          opening.width +
          '" height="' +
          openingHeight +
          '" role="button" tabindex="0" data-wall-opening="' +
          esc(opening.id) +
          '" aria-label="' +
          esc(name) +
          '"/>'
        );
      })
      .join('') +
    line([0, 0.12], [length, 0.12], 'class="elevation-dimension"') +
    text([length / 2, 0.34], meters(length) + ' m') +
    text([0, 0.34], '0', 'text-anchor="start"');
}

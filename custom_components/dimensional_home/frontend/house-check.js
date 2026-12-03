import { contactState, lightState, openingCovers } from './state-model.js';
import { entityPresentation } from './entity-types.js';

const labels = {
  contact: { open: 'Open', closed: 'Closed' },
  light: { on: 'On', off: 'Off' },
  climate: {
    heating: 'Heating',
    idle: 'Idle',
    off: 'Off',
    cooling: 'Cooling',
    drying: 'Drying',
    fan: 'Fan on',
    preheating: 'Preheating',
    defrosting: 'Defrosting',
  },
  cover: { open: 'Open', closed: 'Closed', opening: 'Opening', closing: 'Closing' },
  alarm: {
    disarmed: 'Disarmed',
    armed_home: 'Armed · Home',
    armed_away: 'Armed · Away',
    armed_night: 'Armed · Night',
    armed_vacation: 'Armed · Vacation',
    armed_custom_bypass: 'Armed',
    triggered: 'Triggered',
    pending: 'Pending',
    arming: 'Arming',
    disarming: 'Disarming',
  },
};

export function checkTargets(model, states = {}) {
  return model.floors.flatMap((floor) => {
    const target = (entity, kind, item, name) => ({
      entity,
      kind,
      name,
      floorId: floor.id,
      floorName: floor.name,
      roomId: item.room,
      roomName: floor.rooms.find((r) => r.id === item.room)?.name,
    });
    return [
      ...floor.openings.flatMap((o) => [
        ...(o.entity ? [target(o.entity, 'contact', o, o.name)] : []),
        ...openingCovers(o).map((c) => target(c.entity, 'cover', o, c.name)),
      ]),
      ...floor.markers.flatMap((marker) => {
        const { kind } = entityPresentation(marker.entity, states[marker.entity], marker);
        const checkKind = kind === 'other' ? marker.kind : kind;
        return Object.hasOwn(labels, checkKind)
          ? [target(marker.entity, checkKind, marker, marker.name)]
          : [];
      }),
    ];
  });
}

export function checkSignal(kind, state) {
  if (!state || ['unknown', 'unavailable'].includes(state.state)) return null;
  if (kind === 'contact') {
    const value = contactState(state);
    return value.known ? (value.open ? 'open' : 'closed') : null;
  }
  if (kind === 'light') {
    const value = lightState(state);
    return value.known ? (value.on ? 'on' : 'off') : null;
  }
  const value = kind === 'climate' ? state.attributes?.hvac_action : state.state;
  return Object.hasOwn(labels[kind] || {}, value) ? value : null;
}

export const checkLabel = (kind, signal) => labels[kind]?.[signal] || 'Unknown';

export function inspectHouse(model, states) {
  const seen = new Set();
  const rows = checkTargets(model, states)
    .filter((t) => {
      const key = t.floorId + ':' + t.entity;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((t) => ({ ...t, signal: checkSignal(t.kind, states[t.entity]) }));
  const open = rows.filter((r) => r.kind === 'contact' && r.signal === 'open');
  const lights = rows.filter((r) => r.kind === 'light' && r.signal === 'on');
  const heating = rows.filter((r) => r.kind === 'climate' && r.signal === 'heating');
  const ventilation = [];
  for (const heat of heating) {
    if (
      !heat.roomId ||
      ventilation.some((r) => r.floorId === heat.floorId && r.roomId === heat.roomId)
    )
      continue;
    const contacts = open.filter((c) => c.floorId === heat.floorId && c.roomId === heat.roomId);
    if (contacts.length) ventilation.push({ ...heat, contacts });
  }
  return {
    rows,
    open,
    lights,
    heating,
    ventilation,
    unknown: rows.filter(
      (r) => ['contact', 'light', 'climate'].includes(r.kind) && r.signal === null,
    ),
  };
}

export class HouseJournal {
  #previous = new Map();
  #events = [];
  #started = false;
  update(rows, states, now = Date.now()) {
    const next = new Map();
    for (const row of rows) {
      if (next.has(row.entity)) continue;
      next.set(row.entity, row.signal);
      if (!row.signal) continue;
      const state = states[row.entity];
      const changed = Date.parse(
        row.kind === 'climate' ? state?.last_updated : state?.last_changed,
      );
      const hasDate = Number.isFinite(changed) && changed <= now;
      const previous = this.#previous.get(row.entity);
      if (!this.#started) {
        // last_changed describes the current state, not attribute-only HVAC activity.
        if (row.kind !== 'climate' && hasDate)
          this.#events.push({ ...row, time: changed, observed: false });
      } else if (previous && previous !== row.signal) {
        this.#events.unshift({ ...row, time: hasDate ? changed : now, observed: true });
      }
    }
    this.#started = this.#started || [...next.values()].some(Boolean);
    this.#previous = next;
    this.#events.sort((a, b) => b.time - a.time);
    this.#events = this.#events.slice(0, 24);
    return this.#events;
  }
}

// Read only the entities displayed by the card. HA may omit excluded entities.
export function historyQuery(rows, now) {
  const entities = [
    ...new Set(rows.filter((row) => row.kind !== 'climate').map((row) => row.entity)),
  ];
  if (!entities.length) return null;
  const start = now - 24 * 60 * 60 * 1000;
  const query = new URLSearchParams({
    filter_entity_id: entities.join(','),
    end_time: new Date(now).toISOString(),
    minimal_response: '1',
    no_attributes: '1',
    skip_initial_state: '1',
    significant_changes_only: '0',
  });
  return {
    path: 'history/period/' + encodeURIComponent(new Date(start).toISOString()) + '?' + query,
    start,
  };
}

export function decodeHistory(series, rows, start, end) {
  if (!Array.isArray(series)) throw Error('Invalid Home Assistant history');
  const targets = new Map(
    rows.filter((row) => row.kind !== 'climate').map((row) => [row.entity, row]),
  );
  return series.flatMap((group) => {
    const row = Array.isArray(group) && targets.get(group[0]?.entity_id);
    if (!row) return [];
    return group.flatMap((state) => {
      const time = Date.parse(state.last_changed),
        signal = checkSignal(row.kind, state);
      return signal && time > start && time <= end ? [{ ...row, time, signal }] : [];
    });
  });
}

export function mergeEvents(events, history, since = -Infinity) {
  const keys = new Set();
  return [...events, ...history]
    .filter((event) => {
      if (event.time < since) return false;
      const key = JSON.stringify([event.entity, event.signal, event.time]);
      if (keys.has(key)) return false;
      keys.add(key);
      return true;
    })
    .sort((a, b) => b.time - a.time)
    .slice(0, 24);
}

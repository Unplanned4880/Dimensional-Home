// Covers: state, looks, features, the motion estimate and the summary.
import assert from 'node:assert/strict';
import {
  COVER_STYLES,
  COVER_TRAVEL_SECONDS,
  coverCounts,
  coverFeatures,
  coverState,
  coverStyle,
  coverSummaryTitle,
  coverTrackDone,
  coverTrackValue,
  nextCoverTrack,
  validateModel,
} from '../custom_components/dimensional_home/frontend/state-model.js';
import { setCoverStyle } from '../custom_components/dimensional_home/frontend/editor-model.js';
import { t } from '../custom_components/dimensional_home/frontend/i18n.js';
import { readFileSync } from 'node:fs';

const near = (a, b, epsilon = 1e-6) => Math.abs(a - b) <= epsilon;
const cover = (state, attributes = {}) => ({ state, attributes });

// coverState: positions, motion, tilt and unknown states.
for (const position of [0, 1, 3, 25, 50, 75, 100]) {
  const s = coverState(cover(position ? 'open' : 'closed', { current_position: position }));
  assert.equal(s.known, true);
  assert.equal(s.position, position);
  assert.equal(s.measuredPosition, true);
  assert.equal(s.moving, null);
}
assert.equal(coverState(cover('open', { current_position: 140 })).position, 100);
assert.equal(coverState(cover('open', { current_position: '35' })).position, 35);
assert.equal(coverState(cover('closing', { current_position: 45 })).label, 'Closing · 45 %');
assert.equal(coverState(cover('opening', { current_position: 45 })).moving, 'opening');
assert.equal(coverState(cover('closing')).position, null);
assert.equal(coverState(cover('closing')).label, 'Closing');
assert.equal(coverState(cover('open')).position, 100);
assert.equal(coverState(cover('closed')).position, 0);
assert.equal(coverState(cover('closed', { current_tilt_position: 50 })).tilt, 50);
assert.equal(coverState(cover('closed', { current_tilt_position: -4 })).tilt, 0);
assert.equal(coverState(cover('closed')).tilt, null);
assert.equal(coverState(cover('open', { device_class: 'blind' })).deviceClass, 'blind');
for (const state of [undefined, cover('unavailable'), cover('unknown')]) {
  const s = coverState(state);
  assert.equal(s.known, false);
  assert.equal(s.position, null);
  assert.equal(s.moving, null);
}
assert.equal(coverState(cover('unavailable')).label, 'Unavailable');

// Looks: the opening's choice first, then the device class; old projects keep shutters.
assert.deepEqual(COVER_STYLES, ['auto', 'shutter', 'blind', 'shade', 'curtain', 'awning']);
const window = { kind: 'window' };
assert.equal(coverStyle(window, undefined), 'shutter');
assert.equal(coverStyle(window, cover('open')), 'shutter');
assert.equal(coverStyle(window, cover('open', { device_class: 'shutter' })), 'shutter');
for (const deviceClass of ['blind', 'shade', 'curtain', 'awning'])
  assert.equal(coverStyle(window, cover('open', { device_class: deviceClass })), deviceClass);
assert.equal(coverStyle(window, cover('open', { device_class: 'damper' })), 'shutter');
assert.equal(coverStyle(window, cover('open', { device_class: 'garage' })), 'shutter');
assert.equal(coverStyle({ kind: 'garage' }, cover('open', { device_class: 'garage' })), 'garage');
assert.equal(coverStyle({ kind: 'garage' }, cover('open')), 'shutter');
// Unavailable states often lose their device class: the look stays.
assert.equal(coverStyle(window, cover('unavailable'), 'curtain'), 'curtain');
assert.equal(coverStyle(window, cover('open', { device_class: 'blind' }), 'curtain'), 'blind');
assert.equal(coverStyle({ kind: 'window', cover_style: 'awning' }, cover('unavailable'), 'curtain'), 'awning');
assert.equal(
  coverStyle({ kind: 'window', cover_style: 'curtain' }, cover('open', { device_class: 'blind' })),
  'curtain',
);
assert.equal(
  coverStyle({ kind: 'window', cover_style: 'auto' }, cover('open', { device_class: 'blind' })),
  'blind',
);

// Features from supported_features bits.
assert.deepEqual(coverFeatures(cover('open', { supported_features: 15 })), {
  open: true,
  close: true,
  setPosition: true,
  stop: true,
  openTilt: false,
  closeTilt: false,
  stopTilt: false,
  setTilt: false,
});
const tilt = coverFeatures(cover('open', { supported_features: 16 | 32 | 64 | 128 }));
assert.ok(tilt.openTilt && tilt.closeTilt && tilt.stopTilt && tilt.setTilt && !tilt.open);
assert.equal(coverFeatures(undefined).setPosition, false);

// Motion: the first state shows the cover where it is, without animation.
let track = nextCoverTrack(null, null, coverState(cover('open', { current_position: 25 })), 0);
assert.equal(coverTrackValue(track, 0), 0.25);
assert.ok(coverTrackDone(track, 0));
// A reported position is followed smoothly.
let previous = coverState(cover('open', { current_position: 25 }));
let next = coverState(cover('closing', { current_position: 20 }));
track = nextCoverTrack(track, previous, next, 1000);
assert.ok(coverTrackValue(track, 1000) === 0.25);
const midway = coverTrackValue(track, 1600);
assert.ok(midway < 0.25 && midway > 0.2, 'follows the position: ' + midway);
assert.equal(coverTrackValue(track, 5000), 0.2);
// An unchanged state keeps the running track.
assert.equal(nextCoverTrack(track, next, coverState(cover('closing', { current_position: 20 })), 1200), track);

// Without a position, closing travels at about 20 s for the full height.
previous = coverState(cover('open'));
track = nextCoverTrack(null, null, previous, 0);
assert.equal(coverTrackValue(track, 0), 1);
next = coverState(cover('closing'));
track = nextCoverTrack(track, previous, next, 10000);
assert.ok(near(coverTrackValue(track, 10000), 1));
assert.ok(near(coverTrackValue(track, 15000), 1 - 5 / COVER_TRAVEL_SECONDS));
assert.ok(!coverTrackDone(track, 15000));
assert.equal(coverTrackValue(track, 10000 + COVER_TRAVEL_SECONDS * 1000 + 1), 0);
// Stop part way: closing → open without a position holds the cover where it is.
let stopped = nextCoverTrack(track, next, coverState(cover('open')), 15000);
assert.ok(near(coverTrackValue(stopped, 15000), 0.75));
assert.ok(near(coverTrackValue(stopped, 60000), 0.75));
// A later update with the same state does not move it.
assert.equal(nextCoverTrack(stopped, coverState(cover('open')), coverState(cover('open')), 70000), stopped);
// Reversing continues from the current place.
let reversed = nextCoverTrack(stopped, coverState(cover('open')), coverState(cover('opening')), 80000);
assert.ok(near(coverTrackValue(reversed, 80000), 0.75));
assert.ok(coverTrackValue(reversed, 82000) > 0.75);
// Opening → open means it reached the top; closed always means fully closed.
let finished = nextCoverTrack(reversed, coverState(cover('opening')), coverState(cover('open')), 82000);
assert.equal(coverTrackValue(finished, 90000), 1);
let closed = nextCoverTrack(reversed, coverState(cover('opening')), coverState(cover('closed')), 82000);
const settling = coverTrackValue(closed, 82200);
assert.ok(settling > 0 && settling < 0.85, 'snaps smoothly, not at once: ' + settling);
assert.equal(coverTrackValue(closed, 84000), 0);
// Opening from an unknown place starts at the closed end.
const fresh = nextCoverTrack(null, null, coverState(cover('opening')), 0);
assert.equal(coverTrackValue(fresh, 0), 0);
assert.ok(coverTrackValue(fresh, 2000) > 0);
// Unavailable holds the place; tiny positions stay distinct from closed.
const held = nextCoverTrack(finished, coverState(cover('open')), coverState(cover('unavailable')), 95000);
assert.equal(coverTrackValue(held, 99000), 1);
assert.equal(nextCoverTrack(null, null, coverState(cover('unavailable')), 0), null);
const tiny = nextCoverTrack(null, null, coverState(cover('open', { current_position: 2 })), 0);
assert.equal(coverTrackValue(tiny, 0), 0.02);

// Summary counts and the title.
const states = {
  'cover.a': cover('closed', { current_position: 0 }),
  'cover.b': cover('closed'),
  'cover.c': cover('open', { current_position: 40 }),
  'cover.d': cover('closing', { current_position: 60 }),
  'cover.e': cover('open'),
  'cover.f': cover('unavailable'),
};
const counts = coverCounts(states, Object.keys(states));
assert.deepEqual(counts, { total: 6, moving: 1, closed: 2, partly: 1, open: 1, unknown: 1 });
assert.equal(coverSummaryTitle(counts), '1 moving · 2 closed · 1 partly open');
assert.equal(coverSummaryTitle(coverCounts(states, ['cover.c'])), '1 partly open');
assert.equal(coverSummaryTitle(coverCounts(states, ['cover.e'])), 'All covers open');
assert.equal(coverSummaryTitle(coverCounts(states, ['cover.e', 'cover.f'])), '1 open');
assert.equal(coverSummaryTitle(coverCounts(states, ['cover.f'])), 'Cover state unknown');

// Validation of the per-opening look, in the frontend and the editor.
const model = JSON.parse(
  readFileSync(
    new URL('../custom_components/dimensional_home/frontend/demo-model.json', import.meta.url),
    'utf8',
  ),
);
const opening = model.floors[0].openings[0];
for (const style of COVER_STYLES) {
  opening.cover_style = style;
  validateModel(structuredClone(model));
}
for (const style of ['roller', '', 4, null]) {
  opening.cover_style = style;
  assert.throws(() => validateModel(structuredClone(model)), /Invalid cover look/);
}
const item = { cover_style: 'blind' };
setCoverStyle(item, 'curtain');
assert.equal(item.cover_style, 'curtain');
setCoverStyle(item, 'auto');
assert.equal('cover_style' in item, false);
assert.throws(() => setCoverStyle(item, 'roller'), /Choose a cover look/);

// German texts, including the ones with numbers.
for (const [en, de] of [
  ['1 moving · 2 closed · 1 partly open', '1 in Bewegung · 2 geschlossen · 1 teilweise offen'],
  ['3 closed', '3 geschlossen'],
  ['2 partly open', '2 teilweise offen'],
  ['All covers open', 'Alle Abdeckungen offen'],
  ['Cover state unknown', 'Zustand der Abdeckungen unbekannt'],
  ['Slat angle', 'Lamellenwinkel'],
  ['Cover look', 'Aussehen der Abdeckung'],
  ['Set to 25 %', 'Auf 25 % stellen'],
  ['Invalid cover look: g-door', 'Ungültiges Aussehen der Abdeckung: g-door'],
  ['Choose a cover look.', 'Wähle ein Aussehen für die Abdeckung.'],
])
  assert.equal(t('de', en), de, en);
console.log('PASS: cover state, looks, features, motion estimate, summary, validation and German texts.');

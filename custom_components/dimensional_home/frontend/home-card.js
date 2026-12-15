import { VERSION } from './version.js';
import {
  fill,
  language,
  localizeUI,
  noteHomeAssistantLanguage,
  numberLocale,
  stateText,
  t,
  LANGUAGE_EVENT,
} from './i18n.js';
import {
  areasFor,
  areaContains,
  areaNames,
  areaNamePoint,
  roomNamePoint,
  floorBadgePoint,
  floorHeightAt,
  roomElevation,
  surfaceHeight,
} from './area-data.js';
import { entityPresentation } from './entity-types.js';
import { cleanOverrides, floorRoomsList, floorViewState, setOverride } from './floor-view.js';
import { HomeScene } from './home-scene.js';
import { pickWeatherEntity } from './live-effects.js';
import {
  contactState,
  coverCounts,
  coverFeatures,
  coverState,
  coverSummaryTitle,
  lightState,
  entityLabel,
  entityIds,
  validateModel,
  openingCovers,
  COLORS,
  clamp,
  alarmSources,
  locateModelEntity,
  itemElevation,
} from './state-model.js';

import {
  inspectHouse,
  HouseJournal,
  checkLabel,
  historyQuery,
  decodeHistory,
  mergeEvents,
} from './house-check.js';

// How long a card detached together with its parent keeps its 3D view.
const RELEASE_DELAY = 30000;
const esc = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
// The key of an area chip or label in the floor view choice.
const floorViewKeyOf = (area) => (area.roomId ? 'room:' + area.roomId : 'area:' + area.id);
const paths = {
  home: 'M3 10 12 3l9 7 M5 9v12h14V9 M9 21v-7h6v7',
  floor: 'M3 3h18v18H3z M3 12h7v9 M10 3v5h11 M15 8v7h6',
  light: 'M9 18h6 M9 21h6 M8 14a6 6 0 1 1 8 0l-1 2H9z',
  window: 'M4 3h16v18H4z M12 3v18 M4 12h16',
  door: 'M6 21V3l12 2v16 M3 21h18 M14 12h.01',
  cover: 'M4 3h16v18H4z M4 7h16 M4 11h16 M4 15h16 M4 19h16',
  climate: 'M9 14.5V5a3 3 0 0 1 6 0v9.5a5 5 0 1 1-6 0 M12 8v10',
  alarm: 'm12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z M8 12l3 3 5-6',
  camera: 'm3 7 14-4 3 10-14 4z M15 16l1 5h5',
  garage: 'M3 21V8l9-5 9 5v13 M6 21V11h12v10 M6 15h12 M6 18h12',
  switch: 'M12 2v9 M7 5a9 9 0 1 0 10 0',
  media: 'M3 4h18v14H3z M8 22h8 M12 18v4',
  sensor: 'M12 4v4 M6 7l3 3 M18 7l-3 3 M5 14h3 M16 14h3 M8 20l2-3 M16 20l-2-3',
  contact: 'M5 4h5v16H5z M14 4h5v16h-5z',
  button: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  battery: 'M3 7h16v10H3z M21 10v4 M6 10v4 M9 10v4',
  doorbell: 'M4 17h16 M6 17v-6a6 6 0 1 1 12 0v6 M10 21h4',
  fan: 'M12 12a3 3 0 1 1 0 .01 M12 9L9 3l4-1 4 2-2 6 M9 13l-6 2 2 4 4 1 3-5 M15 13l5 4 3-3-2-4-6 1',
  hazard: 'M12 3l10 18H2z M12 9v5 M12 17h.01',
  helper: 'M8 7h8a5 5 0 0 1 0 10H8A5 5 0 0 1 8 7z M17 12h.01',
  humidifier: 'M5 14h14v7H5z M9 11c0-2 2-2 2-4 M14 11c0-2 2-2 2-4 M9 17h6',
  lawn_mower: 'M4 14h16v4H4z M5 14 2 5h5 M8 21h.01 M17 21h.01',
  lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4 M12 15v2',
  moisture: 'M12 3c2 4 7 8 7 12a7 7 0 0 1-14 0c0-4 5-8 7-12Z',
  motion: 'M13 5h.01 M5 10l5-2 4 4h4 M10 9l-2 7-5 3 M9 15l6 2 2 4',
  occupancy: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21a8 8 0 0 1 16 0',
  plug: 'M9 3v6 M15 3v6 M6 9h12v2a6 6 0 1 1-12 0z M12 17v4',
  power: 'M13 2 4 14h7l-1 8 10-13h-7z',
  remote: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z M10 7h.01 M14 7h.01 M12 11v6 M9 14h6',
  smoke: 'M5 18h14 M8 15c-3-3 3-4 0-7 M12 15c-3-3 3-5 0-8 M16 15c-3-3 3-4 0-7',
  speaker: 'M6 3h12v18H6z M12 7h.01 M15 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  update: 'M20 11a8 8 0 0 0-14-5L4 8 M4 3v5h5 M4 13a8 8 0 0 0 14 5l2-2 M20 21v-5h-5',
  vacuum: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M5 15h14 M12 8h.01',
  valve: 'M4 9l8 4 8-4v8l-8-4-8 4z M12 13V5 M8 5h8',
  water_heater: 'M6 4h12v16H6z M9 4V2 M15 4V2 M9 16c0-2 2-3 3-5 1 2 3 3 3 5',
  reset: 'M4 10a8 8 0 1 1 1 8 M4 4v6h6',
  top: 'M3 5h18v14H3z M3 12h18 M12 5v14',
  furniture: 'M5 11V7h14v4 M3 10h4v6h10v-6h4v9H3z M5 19v2 M19 19v2',
  close: 'm6 6 12 12 M18 6 6 18',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
  stop: 'M7 7h10v10H7z',
  edit: 'm4 16 11-11 4 4-11 11-5 1z M13 7l4 4',
  info: 'M12 11v6 M12 7h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0',
  pin: 'M6 3h12v18l-6-4-6 4z',
  unpin: 'M6 3h12v18l-6-4-6 4z M3 3l18 18',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.home}"/></svg>`;
// A cover icon drawn at its position: head box, guide rails, the slats down to
// the current level and the bottom rail. Without a position: the plain icon.
const coverIconPath = (s) => {
  if (!s.known || s.position === null) return paths.cover;
  const level = 4 + (1 - s.position / 100) * 17;
  let d = 'M3 4h18 M5 4v17 M19 4v17';
  for (let y = 6.5; y <= level - 1; y += 2.5) d += ` M7 ${y}h10`;
  return d + ` M6 ${Math.min(level, 20.2).toFixed(1)}h12`;
};
paths.search = 'M16 16l5 5 M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z';
paths.entity = paths.info;
paths.temperature = paths.climate;
paths.weather = 'M8 16H6a4 4 0 1 1 1-8 6 6 0 0 1 11 2 3 3 0 1 1 0 6 M8 20h8 M12 3V1 M3 5 2 4';
paths.sun =
  'M12 3V1 M12 23v-2 M3 12H1 M23 12h-2 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0';
const style = `
.project-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.version {
  display: block;
  padding: 4px 8px;
  color: var(--dh-muted);
  font-size: 10px;
  white-space: nowrap;
}
.side-bottom {
  align-items: center;
}
.side-bottom > .tool[hidden] {
  display: none;
}
.view-status {
  position: absolute;
  top: 80px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 12;
  max-width: calc(100% - 40px);
  padding: 10px 16px;
  background: var(--card-background-color, #1a2b35);
  color: var(--dh-text);
  border: 1px solid var(--dh-line);
  border-radius: 13px;
  font-size: 12px;
  line-height: 1.6;
}
.view-status[hidden] {
  display: none;
}
@media (max-width: 650px) {
  .version {
    padding: 0;
    text-align: center;
    font-size: 9px;
  }
}
.area-bar {
  position: absolute;
  top: 10px;
  left: 12px;
  right: 12px;
  z-index: 6;
  display: flex;
  gap: 6px;
  overflow: auto;
  padding: 2px 0 5px;
}
.area-bar[hidden],
.summary[hidden] {
  display: none !important;
}
.area-bar:not([hidden]) ~ .drawer {
  top: 57px;
}
.area-bar button {
  white-space: nowrap;
  min-height: 34px;
  flex: none;
}
.area-bar button[aria-pressed="true"] {
  border-color: var(--dh-pressed-line);
  background: var(--dh-pressed);
  color: var(--dh-text);
  font-weight: 600;
}
.area-bar .filter:before {
  display: none;
}
.check-tools {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  margin-top: 12px;
}
.check-tools button {
  min-height: 40px;
  border: 1px solid var(--dh-line);
  background: transparent;
  border-radius: var(--dh-radius-sm);
  padding: 4px;
  color: var(--dh-text);
  font-size: 11px;
  line-height: 1.3;
}
.check-tools button:hover {
  background: var(--dh-raised-hover);
}
.check-tools button[aria-pressed="true"] {
  background: var(--dh-pressed);
  border-color: var(--dh-pressed-line);
  font-weight: 600;
}
.check-row > span:nth-child(2) {
  flex: 1;
  min-width: 0;
}
.check-arrow {
  color: var(--dh-muted);
  font-size: 15px;
}
.check-pair {
  display: flex;
  align-items: stretch;
  gap: 5px;
  margin-bottom: 8px;
}
.check-pair .entity-row {
  flex: 1;
  min-width: 0;
  margin: 0;
}
.check-pair .check-locate {
  min-width: 44px;
  background: var(--dh-raised);
  color: var(--dh-muted);
  border-radius: var(--dh-radius);
  font-size: 15px;
}
.check-pair .check-locate:hover {
  background: var(--dh-raised-hover);
  color: var(--dh-text);
}
.hotspot.jump-target {
  outline: 3px solid #fff1a8;
  outline-offset: 4px;
  box-shadow: 0 0 22px #fff1a8a0;
  z-index: 3;
}
.activity-tag.ventilation {
  background: #36251aef;
  color: #ffe2bd;
  border-color: #ffae69;
  min-height: 26px;
  padding: 4px 8px;
  font-size: 10px;
}
.activity-tag[hidden] {
  display: none;
}
.hotspot[hidden] {
  display: none;
}
@media (max-width: 650px) {
  .check-tools {
    grid-column: 1/-1;
    grid-row: 3;
    margin-top: 6px;
  }
  .check-tools button {
    min-height: 36px;
  }
}

[hidden] {
  display: none !important;
}
:host {
  display: block;
  --dh-bg: #101820;
  --dh-side: #111a22;
  --dh-card: #1a2731;
  --dh-line: rgba(255, 255, 255, 0.08);
  --dh-text: #edf3f7;
  --dh-muted: #a8b8c4;
  --dh-mint: #a9bfff;
  font-family: var(--paper-font-body1_-_font-family, Inter, system-ui, sans-serif);
  color: var(--dh-text);
  font-size: 14px;
}
* {
  box-sizing: border-box;
}
button,
input,
select {
  font: inherit;
}
button {
  cursor: pointer;
  color: inherit;
  border: 0;
}
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 2px solid var(--dh-mint);
  outline-offset: 3px;
}
button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
svg {
  width: 22px;
  height: 22px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.65;
  stroke-linecap: round;
  stroke-linejoin: round;
  flex-shrink: 0;
}
ha-card {
  display: block;
  overflow: hidden;
  border: 1px solid var(--dh-line);
  background: var(--dh-bg);
  border-radius: 22px;
}
.shell {
  height: var(--dimensional-home-height, calc(100dvh - 90px));
  min-height: 640px;
  max-height: 1100px;
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  position: relative;
}
.sidebar {
  background: var(--dh-side);
  border-right: 1px solid var(--dh-line);
  padding: 28px 20px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.brand {
  display: flex;
  gap: 9px;
  align-items: center;
  color: var(--dh-mint);
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 34px;
}
.clock {
  font-size: 46px;
  font-weight: 300;
  letter-spacing: -2px;
  font-variant-numeric: tabular-nums;
}
.date {
  font-size: 12px;
  color: var(--dh-muted);
  margin: 6px 0 28px;
  line-height: 1.7;
}
.floor-buttons {
  display: grid;
  gap: 10px;
}
.floor-button {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 14px;
  background: transparent;
  border-radius: 15px;
  min-height: 50px;
  text-align: left;
  color: var(--dh-muted);
  font-weight: 500;
}
.floor-button.active {
  color: var(--dh-text);
  background: #25343f;
}
.floor-button.active svg {
  color: var(--dh-mint);
}
.side-caption {
  text-transform: uppercase;
  font-size: 10px;
  letter-spacing: 1.8px;
  color: var(--dh-muted);
  margin: 30px 0 14px;
}
.summary {
  display: grid;
  gap: 15px;
}
.stat {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.stat svg {
  width: 19px;
  height: 19px;
}
.stat small {
  color: var(--dh-muted);
}
.side-bottom {
  margin-top: auto;
  padding-top: 20px;
  color: var(--dh-muted);
  font-size: 11px;
  line-height: 1.8;
}
.link-button {
  background: none;
  padding: 0;
  color: var(--dh-mint);
  min-height: 36px;
  text-align: left;
}
.main {
  min-width: 0;
  position: relative;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 23px 26px 14px;
  gap: 12px;
  z-index: 3;
}
.title {
  font-size: 20px;
  font-weight: 550;
  letter-spacing: -0.4px;
}
.connection {
  font-size: 11px;
  color: var(--dh-muted);
  margin-top: 7px;
  display: flex;
  gap: 7px;
  align-items: center;
}
.led {
  width: 6px;
  height: 6px;
  background: var(--dh-mint);
  border-radius: 50%;
}
.toolbar {
  display: flex;
  gap: 8px;
  align-items: center;
}
.tool {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 42px;
  min-width: 42px;
  padding: 9px 12px;
  border-radius: 13px;
  background: #20303a;
  color: var(--dh-muted);
  font-size: 12px;
}
.tool.active {
  color: var(--dh-mint);
  background: #a9bfff18;
}
.tool svg {
  width: 19px;
  height: 19px;
}
.stage {
  flex: 1;
  min-height: 0;
  position: relative;
  isolation: isolate;
}
.canvas {
  position: absolute;
  inset: 0;
}
.canvas canvas {
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
}
.labels,
.hotspots {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
}
.room-label {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 6px 10px;
  border-radius: 9px;
  background: #0b141bb8;
  border: 1px solid #ffffff12;
  color: #eef6fa;
  font-size: 11px;
  white-space: nowrap;
  pointer-events: auto;
  min-height: 30px;
  box-shadow: 0 2px 10px #0002;
}
.hotspot {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 37px;
  height: 37px;
  border-radius: 50%;
  background: #111d27ed;
  border: 1px solid color-mix(in srgb, var(--tone) 65%, transparent);
  color: var(--tone);
  box-shadow: 0 3px 18px #0006;
}
.hotspot svg {
  height: 19px;
  width: 19px;
}
.hotspot.on {
  background: color-mix(in srgb, var(--tone) 18%, #111d27);
}
.hotspot.unknown {
  border-style: dashed;
}
/* Covers: direction badge, stage buttons and the position meter. */
.hotspot .cover-motion {
  position: absolute;
  left: -4px;
  top: -5px;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: var(--tone);
  color: #10202b;
  box-shadow: 0 1px 6px #0006;
}
.hotspot .cover-motion svg {
  width: 10px;
  height: 10px;
  stroke-width: 2.2;
}
.hotspot .cover-motion[data-direction='closing'] svg {
  transform: rotate(180deg);
}
.hotspot .cover-motion[hidden] {
  display: none;
}
.cover-stages {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 5px;
  margin: 10px 0 4px;
}
.cover-stages .action {
  min-height: 40px;
  padding: 6px 2px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.drawer .cover-stages .action.active {
  background: var(--dh-selected);
  color: var(--dh-text);
  border-color: var(--dh-pressed-line);
  box-shadow: inset 0 0 0 1px var(--dh-pressed-line);
  font-weight: 650;
}
.drawer .cover-slats-title {
  margin: 16px 0 0;
}
.cover-slats-title + .tilt-actions {
  margin-top: 8px;
}
.tilt-actions .action {
  position: relative;
}
.tilt-actions .tilt-mark {
  position: absolute;
  right: 9px;
  bottom: 8px;
  width: 9px;
  height: 7px;
  background: repeating-linear-gradient(to bottom, currentColor 0 1.5px, transparent 1.5px 3px);
  opacity: 0.55;
}
.cover-tilt {
  margin: 10px 0 0;
}
.cover-meter {
  flex: none;
  margin-left: auto;
  width: 12px;
  height: 24px;
  border-radius: 3px;
  border: 1px solid #ffffff2e;
  background: #7fb7d433;
  overflow: hidden;
  display: flex;
  align-items: flex-start;
}
.cover-meter b {
  display: block;
  width: 100%;
  background: repeating-linear-gradient(to bottom, #c9d3df 0 2px, #93a1b0 2px 3px);
}
.hotspot .question {
  position: absolute;
  right: -3px;
  top: -5px;
  display: grid;
  place-items: center;
  background: #ffc56c;
  color: #19232d;
  font-size: 10px;
  width: 15px;
  height: 15px;
  border-radius: 50%;
}
.filters {
  position: absolute;
  left: 22px;
  bottom: 19px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  z-index: 3;
  max-width: calc(100% - 44px);
}
.filter {
  background: #14232de6;
  color: var(--dh-muted);
  border: 1px solid var(--dh-line);
  border-radius: 30px;
  padding: 9px 13px;
  min-height: 38px;
  font-size: 11px;
}
.filter.active {
  color: var(--dh-mint);
  border-color: #a9bfff42;
  background: #12302eea;
}
.hint {
  position: absolute;
  right: 22px;
  bottom: 25px;
  font-size: 10px;
  color: var(--dh-muted);
  pointer-events: none;
}
.drawer {
  position: absolute;
  right: 18px;
  top: 0;
  width: 320px;
  max-height: calc(100% - 76px);
  background: #17242fed;
  border: 1px solid #ffffff14;
  backdrop-filter: blur(14px);
  border-radius: var(--dh-radius-lg);
  box-shadow: 0 16px 50px #0005;
  z-index: 6;
  overflow: auto;
  padding: 20px;
}
.drawer:empty {
  display: none;
}
.drawer h2 {
  font-size: 17px;
  font-weight: 550;
  margin: 2px 30px 8px 0;
}
.drawer .close {
  position: absolute;
  right: 10px;
  top: 9px;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: transparent;
  color: var(--dh-muted);
}
.drawer .close:hover {
  background: var(--dh-raised-hover);
  color: var(--dh-text);
}
.drawer .status {
  font-size: 12px;
  color: var(--dh-muted);
  line-height: 1.7;
  margin-bottom: 17px;
}
.drawer p {
  font-size: 12px;
  line-height: 1.7;
  color: var(--dh-muted);
}
.action {
  background: color-mix(in srgb, var(--dh-text) 15%, var(--dh-surface));
  color: var(--dh-text);
  padding: 12px 14px;
  border-radius: var(--dh-radius);
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  font-size: 12px;
}
.action.secondary {
  background: var(--dh-raised);
  color: var(--dh-text);
}
.actions {
  display: flex;
  gap: 7px;
  margin: 14px 0;
}
.actions .action {
  flex: 1;
  width: auto;
  padding: 10px;
}
.range-label {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--dh-muted);
  margin: 17px 0 8px;
}
input[type="range"] {
  width: 100%;
  accent-color: var(--dh-mint);
  min-height: 32px;
}
select,
input[type="color"] {
  background: var(--dh-raised);
  color: var(--dh-text);
  border: 1px solid var(--dh-line);
  border-radius: var(--dh-radius);
  min-height: 44px;
  padding: 7px 10px;
  width: 100%;
}
select:hover,
input[type="color"]:hover {
  background: var(--dh-raised-hover);
}
select option {
  background: var(--dh-surface);
  color: var(--dh-text);
}
.entity-row {
  display: flex;
  gap: 11px;
  align-items: center;
  text-align: left;
  width: 100%;
  background: var(--dh-raised);
  border-radius: var(--dh-radius);
  padding: 12px;
  margin-bottom: 8px;
  min-height: 53px;
}
.entity-row svg {
  width: 19px;
  color: var(--dh-mint);
}
.entity-row strong {
  font-weight: 500;
  font-size: 12px;
  display: block;
}
.entity-row small {
  color: var(--dh-muted);
  display: block;
  font-size: 11px;
  margin-top: 4px;
}
.section-title {
  margin: 21px 0 12px;
  color: var(--dh-muted);
  font-size: 10px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
}
.editor {
  position: absolute;
  top: 0;
  left: 18px;
  width: 266px;
  max-height: calc(100% - 76px);
  overflow: auto;
  z-index: 7;
  background: #17242ff5;
  border: 1px solid #ffffff14;
  border-radius: 20px;
  padding: 18px;
}
.editor[hidden] {
  display: none;
}
.editor h2 {
  font-size: 16px;
  margin: 0 0 10px;
}
.editor p {
  font-size: 11px;
  line-height: 1.7;
  color: var(--dh-muted);
}
.editor label {
  font-size: 11px;
  color: var(--dh-muted);
  display: block;
  margin: 14px 0 7px;
}
.editor .small {
  font-size: 10px;
  color: var(--dh-muted);
  line-height: 1.6;
}
.editor .buttons {
  display: flex;
  gap: 6px;
  margin: 12px 0;
}
.editor .buttons button {
  background: var(--dh-raised);
  color: var(--dh-text);
  border-radius: var(--dh-radius-sm);
  min-height: 38px;
  flex: 1;
  font-size: 12px;
}
.editor .buttons .danger {
  color: #ff8d96;
}
.selection-name {
  color: var(--dh-mint);
  font-size: 12px;
  margin: 15px 0 7px;
}
.busy {
  opacity: 0.5;
  pointer-events: none;
}
.banner {
  position: absolute;
  top: 80px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 12;
  max-width: calc(100% - 40px);
  padding: 12px 17px;
  background: #412b2e;
  color: #ffb5bd;
  border: 1px solid #ff7f8c55;
  border-radius: 13px;
  font-size: 12px;
  line-height: 1.6;
}
.banner[hidden] {
  display: none;
}
.loading {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--dh-muted);
  font-size: 13px;
}
.loading[hidden] {
  display: none;
}
.saved {
  font-size: 10px;
  color: var(--dh-muted);
  margin-top: 10px;
}
.empty {
  padding: 10px 0;
  color: var(--dh-muted);
  font-size: 12px;
}
.model-note {
  font-size: 10px;
  color: var(--dh-muted);
}
@media (max-width: 1000px) {
  .shell {
    grid-template-columns: 180px minmax(0, 1fr);
  }
  .sidebar {
    padding: 23px 15px;
  }
  .clock {
    font-size: 40px;
  }
  .hint {
    display: none;
  }
  .tool span {
    display: none;
  }
  .header {
    padding: 20px 17px 12px;
  }
  .drawer {
    width: 265px;
  }
}
@media (max-width: 650px) {
  ha-card {
    border-radius: 16px;
  }
  .shell {
    height: auto;
    min-height: 760px;
    max-height: none;
    display: flex;
    flex-direction: column;
  }
  .sidebar {
    padding: 15px 14px;
    border-right: 0;
    border-bottom: 1px solid var(--dh-line);
  }
  .brand,
  .clock,
  .date,
  .side-caption,
  .side-bottom {
    display: none;
  }
  .floor-buttons {
    display: flex;
    gap: 6px;
  }
  .floor-button {
    padding: 10px 9px;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    flex: 1;
    font-size: 11px;
    border-radius: 12px;
  }
  .floor-button svg {
    width: 17px;
    height: 17px;
  }
  .summary {
    display: flex;
    justify-content: space-around;
    gap: 8px;
    margin-top: 14px;
  }
  .stat {
    font-size: 10px;
    gap: 5px;
  }
  .stat svg {
    width: 15px;
    height: 15px;
  }
  .stat small {
    display: none;
  }
  .main {
    min-height: 650px;
    overflow: visible;
  }
  .header {
    padding: 17px 14px 8px;
  }
  .title {
    font-size: 17px;
  }
  .connection {
    font-size: 10px;
  }
  .toolbar {
    gap: 5px;
  }
  .tool {
    min-height: 37px;
    min-width: 37px;
    padding: 8px;
  }
  .toolbar .optional {
    display: none;
  }
  .stage {
    height: 565px;
    flex: none;
  }
  .drawer {
    top: 62px;
    right: 10px;
    width: min(292px, calc(100% - 20px));
    max-height: calc(100% - 130px);
    padding: 18px;
  }
  .filters {
    left: 12px;
    bottom: 15px;
    gap: 5px;
    max-width: calc(100% - 24px);
  }
  .filter {
    font-size: 10px;
    padding: 8px 10px;
    min-height: 35px;
  }
  .hotspot {
    width: 34px;
    height: 34px;
  }
  .hotspot svg {
    height: 17px;
    width: 17px;
  }
  .room-label {
    font-size: 10px;
    padding: 5px 7px;
    min-height: 27px;
  }
  .editor {
    left: 10px;
    top: 8px;
    width: 250px;
    max-height: calc(100% - 70px);
  }
}
.house-floor {
  min-height: 44px;
  padding: 10px 16px;
  font-size: 13px;
  background: #172d38ed;
  border: 1px solid #a9bfff6b;
  box-shadow: 0 8px 25px #0006;
}
.house-floor span {
  color: #a9bfff;
  margin-left: 10px;
}
.compact-floor {
  display: none;
}
@media (max-width: 650px) {
  .full-floor {
    display: none;
  }
  .compact-floor {
    display: inline;
  }
  .floor-buttons {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .floor-button {
    padding: 10px 5px;
    font-size: 10px;
  }
  .daylight {
    font-size: 10px;
  }
  .house-floor {
    font-size: 11px;
    padding: 9px 12px;
  }
}
:host {
  --dh-bg: #111c24;
  --dh-side: #101a22;
  --dh-muted: #a4b7c3;
  --dh-mint: #a9bfff;
}
ha-card {
  border-color: #ffffff10;
  box-shadow: 0 18px 65px #0003;
}
.sidebar {
  background: linear-gradient(165deg, #182630, #101b23 70%);
}
.brand {
  letter-spacing: 0.3px;
}
.brand svg {
  filter: drop-shadow(0 0 8px #a9bfff35);
}
.clock {
  font-size: 48px;
  font-weight: 280;
}
.header {
  background: linear-gradient(100deg, #14212a, #111c24);
  border-bottom: 1px solid #ffffff06;
  padding-top: 21px;
  padding-bottom: 18px;
}
.title {
  letter-spacing: -0.45px;
  font-weight: 600;
}
.floor-button {
  border: 1px solid transparent;
  transition:
    background 0.18s,
    border-color 0.18s;
}
.floor-button.active {
  background: linear-gradient(100deg, #303a5970, #25374085);
  border-color: #a9bfff20;
  box-shadow: inset 3px 0 0 #a9bfff;
}
.tool {
  background: linear-gradient(145deg, #253844, #1a2b35);
  border: 1px solid #ffffff0b;
  box-shadow: 0 3px 10px #0002;
  min-height: 44px;
  min-width: 44px;
}
.tool.active {
  border-color: #a9bfff30;
  background: linear-gradient(140deg, #263653, #202c48);
}
.room-label {
  background: #15252bd6;
  border-color: #ffffff16;
  backdrop-filter: blur(9px);
  box-shadow: 0 4px 16px #0003;
}
.house-floor {
  background: linear-gradient(130deg, #183c40eb, #19303de8);
  border-color: #b6c8ff45;
  border-radius: 14px;
  font-weight: 500;
  box-shadow: 0 7px 24px #0004;
}
.hotspot {
  background: #14232de8;
  border-width: 1px;
  box-shadow:
    0 4px 15px #0004,
    inset 0 1px 0 #ffffff08;
}
.filter {
  background: #152832e8;
  border-color: #ffffff0d;
}
.filter.active {
  background: #253050ed;
  border-color: #a9bfff3c;
}
.drawer,
.editor {
  box-shadow: 0 16px 48px #0004;
  border-color: #ffffff13;
}
.summary {
  gap: 20px;
}
.stat {
  line-height: 1.5;
}
.side-caption {
  letter-spacing: 2.2px;
}
.action {
  border: 1px solid #a9bfff1a;
}
.entity-row {
  transition: background-color 0.15s;
}
@media (hover: hover) {
  .entity-row:not(:disabled):hover {
    background: var(--dh-raised-hover);
  }
  .drawer .action:not(:disabled):hover {
    background: color-mix(in srgb, var(--dh-text) 21%, var(--dh-surface));
  }
  .drawer .action.secondary:not(:disabled, .active):hover {
    background: var(--dh-raised-hover);
  }
}
.saved {
  line-height: 1.6;
}
@media (hover: hover) {
  .floor-button:hover,
  .tool:hover {
    border-color: #b6c8ff35;
    background-color: #29414c;
  }
  .hotspot:hover {
    box-shadow:
      0 0 0 4px #ffffff0a,
      0 5px 20px #0005;
  }
  .filter:hover {
    border-color: #68d1b860;
  }
}
@media (max-width: 650px) {
  .header {
    padding: 15px 14px 11px;
  }
  .floor-button.active {
    box-shadow: inset 0 -2px 0 #a9bfff;
  }
  .tool {
    min-width: 42px;
    min-height: 42px;
  }
  .summary {
    gap: 8px;
  }
  .house-floor {
    font-size: 11px;
    border-radius: 11px;
  }
  .clock {
    font-size: 40px;
  }
}
/* Quiet, transparent Home Assistant chrome; the building materials remain opaque. */
:host {
  --dh-text: var(--primary-text-color, #e4e7eb);
  --dh-muted: var(--secondary-text-color, #a7adb5);
  --dh-line: color-mix(in srgb, var(--dh-text) 10%, transparent);
  --dh-mint: var(--primary-text-color, #e4e7eb);
  --dh-bg: transparent;
  --dh-side: transparent;
  /* Surfaces and states mixed from the theme, so light themes work too. */
  --dh-surface: var(--card-background-color, #202830);
  --dh-raised: color-mix(in srgb, var(--dh-text) 7%, var(--dh-surface));
  --dh-raised-hover: color-mix(in srgb, var(--dh-text) 12%, var(--dh-surface));
  --dh-pressed: color-mix(in srgb, var(--dh-text) 14%, var(--dh-surface));
  --dh-selected: color-mix(in srgb, var(--dh-text) 28%, var(--dh-surface));
  --dh-pressed-line: color-mix(in srgb, var(--dh-text) 42%, transparent);
  --dh-radius-sm: 10px;
  --dh-radius: 12px;
  --dh-radius-lg: 20px;
}
:host(:focus) {
  outline: none;
}
ha-card {
  position: relative;
}
/* Keyboard focus on the card itself (its shortcuts): a ring that follows the corners. */
:host(:focus-visible) .shell::after {
  content: "";
  position: absolute;
  inset: 0;
  z-index: 30;
  border-radius: inherit;
  box-shadow: inset 0 0 0 2px var(--dh-pressed-line);
  pointer-events: none;
}
ha-card {
  background: transparent;
  border: 0;
  box-shadow: none;
  border-radius: 18px;
}
.shell {
  border-radius: inherit;
}
.shell {
  grid-template-columns: 196px minmax(0, 1fr);
}
.sidebar {
  background: transparent;
  padding: 26px 20px;
  border-color: var(--dh-line);
}
.main,
.stage,
.canvas {
  background: transparent;
}
.header {
  display: none;
}
.brand {
  color: var(--dh-muted);
  font-size: 13px;
  letter-spacing: 0.1px;
  margin-bottom: 28px;
}
.brand svg {
  filter: none;
  width: 18px;
  height: 18px;
}
.clock {
  font-size: 44px;
}
.date {
  font-size: 11px;
  margin-bottom: 25px;
}
.floor-buttons {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
}
.floor-button {
  padding: 0;
  justify-content: center;
  min-width: 0;
  min-height: 42px;
  height: 42px;
  border-radius: 10px;
  font-size: 12px;
  gap: 0;
  background: transparent;
}
.floor-button svg {
  display: none;
}
.floor-button[data-floor="house"] svg {
  display: block;
  width: 18px;
  height: 18px;
}
.floor-button[data-floor="house"] span {
  display: none;
}
.floor-button.active,
.filter.active,
.tool.active {
  background: var(--dh-pressed);
  border: 1px solid var(--dh-pressed-line);
  box-shadow: none;
  color: var(--dh-text);
}
.floor-button.active svg {
  color: inherit;
}
.floor-button .compact-floor {
  display: none;
}
.side-caption {
  font-size: 10px;
  letter-spacing: 1.5px;
  margin-top: 32px;
}
.summary {
  gap: 20px;
}
.stat,
.stat svg {
  color: var(--dh-muted);
}
.stat {
  font-size: 11px;
  gap: 9px;
}
.stat small {
  font-size: 10px;
}
.stat.daylight {
  display: none;
}
.side-bottom {
  padding-top: 24px;
}
.side-bottom .model-note,
.side-bottom .link-button {
  display: none;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.tool {
  border: 1px solid transparent;
  background: transparent;
  box-shadow: none;
  color: var(--dh-muted);
  padding: 8px;
  min-height: 36px;
  min-width: 36px;
  border-radius: var(--dh-radius-sm);
}
.tool span {
  display: none;
}
.tool svg {
  width: 17px;
  height: 17px;
}
.stage {
  min-height: 0;
  flex: 1;
}
.hint {
  display: none;
}
.house-floor {
  padding: 0;
  min-width: 38px;
  min-height: 32px;
  height: 32px;
  font-size: 11px;
  border-radius: 9px;
  background: color-mix(in srgb, var(--card-background-color, #23272d) 82%, transparent);
  border: 1px solid var(--dh-line);
  box-shadow: 0 3px 9px #0002;
  color: var(--dh-text);
  backdrop-filter: blur(8px);
}
.house-floor span {
  display: none;
}
.weather-label {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  display: grid;
  place-items: center;
  padding: 0;
  width: 32px;
  height: 32px;
  border: 1px solid var(--dh-line);
  border-radius: 50%;
  color: var(--dh-text);
  background: color-mix(in srgb, var(--card-background-color, #23272d) 85%, transparent);
  box-shadow: 0 3px 10px #0003;
}
.weather-label svg {
  width: 17px;
  height: 17px;
}
.filter,
.filter.active {
  color: var(--dh-muted);
  background: color-mix(in srgb, var(--card-background-color, #23272d) 88%, transparent);
  border-color: var(--dh-line);
}
.drawer,
.editor {
  background: var(--card-background-color, #202830);
  color: var(--dh-text);
}
.room-label:not(.house-floor) {
  background: color-mix(in srgb, var(--card-background-color, #23272d) 88%, transparent);
  color: var(--dh-text);
  border-color: var(--dh-line);
}
.drawer .action {
  background: color-mix(in srgb, var(--dh-text) 15%, var(--dh-surface));
  color: var(--dh-text);
  border-color: var(--dh-line);
}
.drawer .action.secondary {
  background: var(--dh-raised);
}
.drawer .entity-row {
  background: var(--dh-raised);
}
.drawer .entity-row svg {
  color: var(--dh-muted);
}
@media (hover: hover) {
  .floor-button:not(.active):hover,
  .tool:not(.active):hover,
  .floor-mode button:not([aria-pressed="true"]):hover,
  .floor-rooms-button:not([aria-expanded="true"]):hover,
  .area-bar button:not([aria-pressed="true"]):hover,
  .filter:hover {
    background: var(--dh-raised-hover);
    border-color: var(--dh-line);
  }
  .house-floor:hover {
    background: var(--card-background-color, #23272d);
  }
}
@media (max-width: 1000px) {
  .shell {
    grid-template-columns: 170px minmax(0, 1fr);
  }
  .sidebar {
    padding: 24px 12px;
  }
  .clock {
    font-size: 39px;
  }
}
@media (max-width: 650px) {
  .shell {
    display: flex;
    min-height: 760px;
  }
  .sidebar {
    padding: 12px;
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 6px;
    align-items: center;
  }
  .brand,
  .clock,
  .date,
  .side-caption {
    display: none;
  }
  .floor-buttons {
    grid-column: 1;
    grid-row: 1;
    gap: 2px;
  }
  .floor-button {
    padding: 0;
    font-size: 11px;
    min-height: 40px;
    height: 40px;
  }
  .floor-button .full-floor {
    display: inline;
  }
  .floor-button .compact-floor {
    display: none;
  }
  .side-bottom {
    display: block;
    grid-column: 2;
    grid-row: 1;
    padding: 0;
    margin: 0;
  }
  .toolbar {
    gap: 0;
    flex-wrap: nowrap;
  }
  .toolbar .optional {
    display: none;
  }
  .tool {
    padding: 7px;
    min-height: 36px;
    min-width: 34px;
  }
  .summary {
    grid-column: 1/-1;
    grid-row: 2;
    margin-top: 12px;
    display: flex;
    justify-content: flex-start;
    gap: 18px;
  }
  .stat {
    font-size: 10px;
  }
  .stat small {
    display: none;
  }
  .main {
    min-height: 0;
  }
  .stage {
    height: 565px;
    flex: none;
  }
  .drawer {
    top: 12px;
  }
  .house-floor {
    min-width: 34px;
    min-height: 32px;
    font-size: 10px;
  }
  .weather-label {
    width: 30px;
    height: 30px;
  }
}
/* Selection uses shape and contrast; device colours continue to show actual state. */
.sidebar {
  overflow: auto;
}
.brand {
  margin-bottom: 20px;
}
.date {
  margin-bottom: 20px;
}
.side-caption {
  margin: 25px 0 10px;
}
.summary {
  gap: 5px;
}
.summary .stat {
  background: transparent;
  text-align: left;
  width: 100%;
  min-height: 43px;
  padding: 6px 4px;
  border: 1px solid transparent;
  border-radius: 9px;
  line-height: 1.45;
}
.summary .stat:hover,
.summary .stat:focus-visible {
  background: color-mix(in srgb, var(--dh-text) 6%, transparent);
}
.summary .stat.selected {
  border-color: var(--dh-line);
  background: color-mix(in srgb, var(--dh-text) 8%, transparent);
}
.stat strong {
  font-size: 11px;
  font-weight: 500;
  display: block;
}
.stat small {
  font-size: 10px;
  display: block;
  margin-top: 2px;
}
.summary .stat.daylight {
  display: flex;
}
.side-bottom {
  padding-top: 16px;
}
.side-bottom > .tool {
  justify-content: flex-start;
  width: 100%;
  gap: 8px;
}
.side-bottom > .tool span {
  display: inline;
  font-size: 11px;
  line-height: 1.3;
  text-align: left;
}
.editor-tools {
  position: absolute;
  left: 18px;
  top: 14px;
  z-index: 8;
}
.editor-tools .tool {
  background: var(--card-background-color, #202830);
  border: 1px solid var(--dh-line);
}
.editor-tools .tool span {
  display: inline;
}
.editor-tools .tool.active {
  box-shadow: inset 0 -2px 0 var(--dh-text);
}
.hotspot {
  transition:
    box-shadow 0.15s,
    border-width 0.15s;
}
.hotspot.selected {
  border: 2px solid var(--dh-text);
  box-shadow:
    0 0 0 4px color-mix(in srgb, var(--dh-text) 23%, transparent),
    0 4px 18px #0005;
  z-index: 2;
}
.hotspot.selected:after {
  content: "✓";
  display: grid;
  place-items: center;
  position: absolute;
  right: -4px;
  bottom: -4px;
  border-radius: 50%;
  width: 15px;
  height: 15px;
  font-size: 10px;
  font-weight: 700;
  background: var(--dh-text);
  color: var(--card-background-color, #202830);
}
.filter:before {
  content: "";
  display: inline-block;
  width: 12px;
  margin-right: 4px;
}
.filter.active:before {
  content: "✓";
}
.filter.active {
  color: var(--dh-text);
  border-color: color-mix(in srgb, var(--dh-text) 55%, transparent);
  background: color-mix(in srgb, var(--dh-text) 14%, var(--card-background-color, #23272d));
  font-weight: 600;
}
.room-label.selected,
.weather-label.selected {
  outline: 2px solid var(--dh-text);
  outline-offset: 2px;
}
.drawer .entity-row.selected {
  box-shadow: inset 3px 0 0 var(--dh-text);
}
.native-light-host {
  min-height: 40px;
  margin: 12px -8px 18px;
}
.native-light-host more-info-light {
  display: block;
  --primary-color: var(--accent-color, #a4b7c3);
}
.native-light-host .native-loading {
  font-size: 12px;
  line-height: 1.7;
  color: var(--dh-muted);
  padding: 0 8px;
}
.credits {
  text-align: center;
  padding: 8px 0 12px;
}
.credits strong {
  font-weight: 500;
  letter-spacing: 0.3px;
}
.credits small {
  display: block;
  color: var(--dh-muted);
  margin-bottom: 8px;
  font-size: 10px;
  letter-spacing: 1.4px;
  text-transform: uppercase;
}
@media (prefers-reduced-motion: reduce) {
  .hotspot,
  .floor-button {
    transition: none;
  }
}
@media (max-width: 650px) {
  .sidebar {
    overflow: visible;
  }
  .summary {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px 7px;
    margin-top: 8px;
  }
  .summary .stat {
    font-size: 10px;
    min-height: 41px;
    padding: 4px 2px;
    gap: 5px;
  }
  .stat strong {
    font-size: 10px;
  }
  .stat small {
    display: block;
    font-size: 9px;
    line-height: 1.35;
  }
  .summary .stat.weather-stat {
    grid-column: span 2;
  }
  .summary .stat.daylight {
    display: flex;
  }
  .side-bottom > .tool {
    width: 36px;
    padding: 7px;
    justify-content: center;
  }
  .side-bottom > .tool span {
    display: none;
  }
  .editor-tools {
    left: 10px;
    top: 10px;
  }
  .editor-tools .tool span {
    font-size: 10px;
  }
  .native-light-host {
    margin-left: -6px;
    margin-right: -6px;
  }
  .filters {
    bottom: 12px;
  }
  .filter {
    padding: 7px 8px;
  }
  .filter:before {
    width: 10px;
    margin-right: 3px;
  }
}

.alarm-stat[data-phase="triggered"] svg {
  color: #df9996;
  animation: alarm-status 1.25s ease-in-out infinite;
}
.alarm-stat[data-phase="arming"] svg,
.alarm-stat[data-phase="pending"] svg {
  color: #d8b680;
  animation: alarm-status 2s ease-in-out infinite;
}
@keyframes alarm-status {
  50% {
    opacity: 0.4;
  }
}
@media (prefers-reduced-motion: reduce) {
  .stat svg {
    animation: none !important;
  }
}

.shell[data-motion-budget="still"] .stat svg {
  animation: none !important;
}

.switching-floor .labels,
.switching-floor .hotspots {
  opacity: 0;
  pointer-events: none;
}
.labels,
.hotspots {
  transition: opacity 0.1s ease-out;
}

.alarm-screen {
  position: absolute;
  inset: 0;
  z-index: 9;
  pointer-events: none;
  border-radius: inherit;
  border: 2px solid #ef6261;
  box-shadow: inset 0 0 45px 9px #e8484838;
  background: radial-gradient(ellipse at center, transparent 55%, #e94b4b16 100%);
  animation: alarm-edge 2.4s ease-in-out infinite;
  will-change: opacity;
}
@keyframes alarm-edge {
  0%,
  100% {
    opacity: 0.38;
  }
  50% {
    opacity: 0.95;
  }
}
.shell[data-motion-budget="still"] .alarm-screen {
  animation: none;
  opacity: 0.75;
}
@media (prefers-reduced-motion: reduce) {
  .alarm-screen {
    animation: none;
    opacity: 0.75;
  }
}

.activity-labels {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 4;
  overflow: hidden;
  transition: opacity 0.1s;
}
.activity-tag {
  position: absolute;
  transform: translate(-50%, -50%);
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 7px 10px;
  border-radius: 12px;
  background: #382817ec;
  border: 1px solid #f1aa66;
  color: #ffcf96;
  font-size: 11px;
  box-shadow: 0 3px 14px #0004;
}
.activity-tag svg {
  width: 17px;
  height: 17px;
}
.activity-tag.heating {
  font-size: 10px;
  padding: 4px 7px;
  min-height: 25px;
  animation: activity-heat 2.8s ease-in-out infinite;
}
.activity-tag.alarm-source {
  background: #441e22ed;
  color: #ffd2cd;
  border: 2px solid #ef7b72;
  animation: activity-alarm 2.4s ease-in-out infinite;
}
@keyframes activity-heat {
  50% {
    box-shadow: 0 0 18px #efa35655;
  }
}
@keyframes activity-alarm {
  50% {
    box-shadow: 0 0 20px #ef5b5b80;
  }
}
.switching-floor .activity-labels {
  opacity: 0;
}
.shell[data-motion-budget="still"] .activity-tag {
  animation: none;
}
@media (prefers-reduced-motion: reduce) {
  .activity-tag {
    animation: none !important;
  }
}

/* Live colors accent the neutral HA surface, without repainting the page. */
.summary {
  gap: 7px;
}
.summary .stat {
  min-width: 0;
  width: 100%;
  padding: 8px 9px;
  min-height: 47px;
  border: 1px solid transparent;
  border-left: 2px solid transparent;
  border-radius: 10px;
  text-align: left;
  background: transparent;
  transition:
    background-color 0.18s,
    border-color 0.18s,
    color 0.18s;
}
.summary .stat > span {
  min-width: 0;
}
.summary .stat strong {
  font-weight: 500;
}
.summary .stat.tinted {
  background: color-mix(in srgb, var(--stat-tone) 7%, transparent);
  border-color: color-mix(in srgb, var(--stat-tone) 12%, transparent);
  border-left-color: color-mix(in srgb, var(--stat-tone) 65%, transparent);
}
.summary .stat.tinted svg,
.summary .stat.tinted strong {
  color: var(--stat-tone);
}
/* The status colours are pastel for dark themes; on a light card they are
   darkened to keep at least 4.5:1 contrast. */
.shell[data-scheme="light"] .summary .stat.tinted {
  background: color-mix(in srgb, var(--stat-tone) 10%, transparent);
  border-color: color-mix(in srgb, var(--stat-tone) 22%, transparent);
  border-left-color: var(--stat-tone);
}
.shell[data-scheme="light"] .summary .stat.tinted svg,
.shell[data-scheme="light"] .summary .stat.tinted strong {
  color: color-mix(in srgb, var(--stat-tone) 50%, #000);
}
.summary .stat small {
  color: var(--dh-muted);
}
.summary .stat.selected {
  outline: 1px solid var(--stat-tone, var(--dh-text));
  outline-offset: 2px;
}
.shell[data-effects="off"] .stat svg,
.shell[data-effects="off"] .activity-tag {
  animation: none;
}
@media (max-width: 650px) {
  .summary {
    gap: 5px;
  }
  .summary .stat {
    padding: 6px 5px;
    min-height: 45px;
    border-radius: 8px;
    gap: 5px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .summary .stat {
    transition: none;
  }
}

.summary .heating-stat svg {
  animation: none;
  transform: none;
}

.area-bar button {
  font-size: var(--area-button-size, 12px);
  padding: 0.62em 0.95em;
}
.area-bar:not([hidden]) ~ .drawer {
  top: max(57px, calc(var(--area-button-size, 12px) * 2.45 + 21px));
}
.room-label:not(.house-floor) {
  font-size: var(--area-label-size, 12px);
  padding: 0.7em 0.85em;
}
.room-label.house-floor {
  font-size: var(--floor-button-size, 12px);
  min-width: max(45px, 3em);
  min-height: max(39px, 2.6em);
  padding: 0.55em 0.85em;
}
.hotspot {
  touch-action: manipulation;
  user-select: none;
  -webkit-touch-callout: none;
}
.check-tools .find-device {
  grid-column: 1/-1;
}
.device-query {
  width: 100%;
  padding: 10px;
  margin: 0 0 9px;
}
.device-results .entity-row span {
  min-width: 0;
  overflow-wrap: anywhere;
}
.device-locator {
  position: absolute;
  z-index: 5;
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transform: translate(-50%, -115%);
  padding: 8px 10px;
  color: #16213a;
  background: #cfdbff;
  border-radius: 9px;
  box-shadow: 0 4px 16px #0005;
  font-weight: 650;
}
.floor-mode {
  display: flex;
  gap: 4px;
  margin-top: 9px;
}
.floor-mode button {
  flex: 1;
  padding: 7px 6px;
  min-height: 36px;
  border: 1px solid var(--dh-line);
  border-radius: var(--dh-radius-sm);
  color: var(--dh-text);
  background: transparent;
  font-size: 11px;
}
.floor-mode button[aria-pressed="true"] {
  background: var(--dh-pressed);
  border-color: var(--dh-pressed-line);
  font-weight: 600;
}
@media (max-width: 650px) {
  .floor-mode {
    grid-column: 1/-1;
    grid-row: 3;
  }
  .sidebar .check-tools {
    grid-row: 4;
  }
}
.canvas::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: var(--cloudiness, 0);
  transition: opacity 0.4s ease;
  background:
    radial-gradient(ellipse at 14% 10%, #c5d1df39, transparent 54%),
    radial-gradient(ellipse at 81% 16%, #94a9c13a, transparent 55%);
}
.canvas canvas {
  position: relative;
}
.canvas::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: var(--fog, 0);
  transition: opacity 1.2s ease;
  background:
    linear-gradient(to top, #c9d2d6d9, #c9d2d666 55%, #c9d2d626),
    radial-gradient(ellipse at 50% 70%, #dde3e5aa, transparent 70%);
}
.area-model-label[aria-pressed="true"] {
  outline: 2px solid var(--dh-text);
  outline-offset: 1px;
  color: var(--dh-text);
  font-weight: 600;
}
/* Rooms list: which rooms and areas a storey's inside view shows. */
.floor-rooms-button {
  display: flex;
  align-items: center;
  gap: 7px;
  width: 100%;
  margin-top: 6px;
  padding: 7px 10px;
  min-height: 36px;
  border: 1px solid var(--dh-line);
  border-radius: var(--dh-radius-sm);
  color: var(--dh-text);
  background: transparent;
  font-size: 11px;
}
.floor-rooms-button[hidden] {
  display: none;
}
.floor-rooms-button svg {
  width: 15px;
  height: 15px;
  flex: none;
  color: var(--dh-mint);
}
.floor-rooms-button span {
  flex: 1;
  text-align: left;
}
.floor-rooms-count {
  color: var(--dh-muted);
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}
.floor-rooms-button[aria-expanded="true"] {
  background: var(--dh-pressed);
  border-color: var(--dh-pressed-line);
  font-weight: 600;
}
.floor-rooms-list {
  display: grid;
  gap: 6px;
}
.floor-rooms-row {
  display: flex;
  align-items: center;
  gap: 11px;
  min-height: 48px;
  padding: 8px 12px;
  border-radius: var(--dh-radius);
  background: var(--dh-raised);
  cursor: pointer;
  transition: background-color 0.15s;
}
@media (hover: hover) {
  .floor-rooms-row:hover {
    background: var(--dh-raised-hover);
  }
}
.floor-rooms-row:has(input:focus-visible) {
  outline: 2px solid var(--dh-mint);
  outline-offset: 1px;
}
.floor-rooms-row input {
  width: 20px;
  height: 20px;
  margin: 0;
  flex: none;
  accent-color: var(--dh-mint);
}
.floor-rooms-row input:focus-visible {
  outline: none;
}
.floor-rooms-row span {
  min-width: 0;
}
.floor-rooms-row strong {
  display: block;
  font-size: 12px;
  font-weight: 500;
  overflow-wrap: anywhere;
}
.floor-rooms-row small {
  display: block;
  font-size: 10px;
  color: var(--dh-muted);
}
.floor-rooms-row:has(input:not(:checked)) strong {
  color: var(--dh-muted);
}
.floor-rooms-subhead {
  margin: 16px 2px 8px;
  color: var(--dh-muted);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.floor-rooms-reset {
  margin-top: 10px;
  min-height: 44px;
}
@media (max-width: 650px) {
  .sidebar.with-floor-rooms .floor-mode {
    grid-column: 1;
  }
  .floor-rooms-button {
    grid-column: 2;
    grid-row: 3;
    width: auto;
    min-height: 44px;
    margin-top: 9px;
  }
}
/* Phones: 44 px touch targets, the view tools in one row and a popup as wide
   as the card. */
@media (max-width: 650px) {
  .floor-button,
  .floor-mode button,
  .check-tools button,
  .side-bottom > .tool,
  .area-bar button,
  .filter,
  .cover-stages .action {
    min-height: 44px;
  }
  .floor-button {
    height: 44px;
  }
  .side-bottom {
    display: flex;
    align-items: center;
    gap: 2px;
  }
  .side-bottom > .tool {
    width: 44px;
    min-width: 44px;
  }
  .side-bottom .version {
    padding: 0 0 0 4px;
  }
  .drawer {
    left: 10px;
    right: 10px;
    width: auto;
    max-height: calc(100% - 78px);
  }
  .area-bar:not([hidden]) ~ .drawer {
    top: max(64px, calc(var(--area-button-size, 12px) * 2.45 + 28px));
    max-height: calc(100% - 136px);
  }
  .drawer .close {
    width: 44px;
    height: 44px;
    right: 6px;
    top: 6px;
  }
  /* Hotspots keep their size on the house but take taps from a 44 px circle. */
  .hotspot::before {
    content: "";
    position: absolute;
    inset: -5px;
    border-radius: 50%;
  }
}
`;

export class DimensionalHomeView extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot.addEventListener('click', (event) => this._click(event));
    this.shadowRoot.addEventListener('change', (event) => this._change(event));
    this.shadowRoot.addEventListener('input', (event) => {
      if (event.target.matches('.device-query')) this._filterDevices(event.target.value);
    });
    this.shadowRoot.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.target.matches('.device-query')) {
        event.preventDefault();
        this.$('[data-find-entity]')?.click();
      }
    });
    this.shadowRoot.addEventListener('pointerdown', (event) => this.startHotspotPress(event));
    this.shadowRoot.addEventListener('pointermove', (event) => this.moveHotspotPress(event));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
      this.shadowRoot.addEventListener(type, (event) => this.stopHotspotPress(event));
    this.shadowRoot.addEventListener('contextmenu', (event) => {
      if (event.target.closest('[data-hotspot]')) event.preventDefault();
    });
    this.shadowRoot.addEventListener('keydown', (event) => {
      const target = event.target.closest('[data-hotspot]');
      if (target && event.key === 'Enter' && event.shiftKey) {
        event.preventDefault();
        if (!event.repeat) this.hotspotGesture(target, 'hold');
      }
    });
    this.shadowRoot.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || this.selected?.kind !== 'floor-rooms') return;
      event.preventDefault();
      event.stopPropagation();
      this._closeFloorRooms();
    });
    this.filters = new Set(['light', 'contact', 'cover', 'other']);
    this.showLabels = true;
    this.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && (this.focusedArea || this.selected || this._checkJump)) {
        event.preventDefault();
        event.stopPropagation();
        this._resetFocus();
      }
    });
    this._modelPromise = null;
    this._disposed = false;
    this.onLanguage = () => {
      if (!this.config?.language) this._applyLanguage();
    };
  }
  setConfig(config) {
    if (config?.type && config.type !== 'custom:dimensional-home-card-core')
      throw Error('Invalid card type.');
    const old = this.config,
      replaceModel = this.viewer && old?.model !== config.model;
    this.config = { default_view: 'house', ...config };
    this.savedViews = config.views || {};
    const modeChanged = !old || old.floor_view !== config.floor_view;
    if (modeChanged) this.floorView = config.floor_view === 'outside' ? 'outside' : 'inside';
    this.showLabels = config.show_labels !== false;
    for (const name of ['area_button_size', 'area_label_size', 'floor_button_size']) {
      const value = Number(config[name]),
        property = '--' + name.replaceAll('_', '-');
      if (Number.isFinite(value) && value > 0)
        this.style.setProperty(property, clamp(value, 9, 28) + 'px');
      else this.style.removeProperty(property);
    }
    this.style.removeProperty('--dimensional-home-height');
    if (config.height)
      this.style.setProperty(
        '--dimensional-home-height',
        typeof config.height === 'number' ? `${config.height}px` : config.height,
      );
    if (replaceModel) this._cleanup();
    else if (this.viewer) {
      this.viewer.floorView = this.floorView;
      this.viewer.savedViews = this.savedViews;
      if (
        old?.default_floor !== this.config.default_floor ||
        old?.default_view !== this.config.default_view
      )
        this._setFloor(
          this.config.default_view === 'house'
            ? 'house'
            : this.config.default_floor || this.model.default_floor,
          false,
        );
      else if (modeChanged && this.floorId !== 'house') this._setFloor(this.floorId, false);
      this.viewer.setEffects(this._effects());
      // A newly chosen weather entity was not watched before, so its current
      // state has not reached the scene yet: push all states once now.
      if (old && old.weather_entity !== config.weather_entity && this._hass) {
        this._visualStateRefs = null;
        this.hass = this._hass;
      }
      this._applyLanguage();
      this._positionOverlay();
    }
    if (this.isConnected) this._start();
  }
  set hass(hass) {
    this._hass = hass;
    noteHomeAssistantLanguage(hass);
    if (hass?.themes !== this._themes) {
      this._themes = hass?.themes;
      this._noteColorScheme();
    }
    if (this.viewer && this.lang !== this.locale) this._applyLanguage();
    if (this.viewer && this._canSaveView() !== this._viewToolsShown) this._renderViewTools();
    // A parked card (see disconnectedCallback) catches up when it reconnects.
    if (!this.viewer || !this.isConnected) return;
    const states = hass?.states || {},
      refs = this._visualStateRefs;
    const ids = this._watchedEntities(states);
    const changed =
      !refs || this._visualModel !== this.model || ids.some((id) => refs[id] !== states[id]);
    if (changed) {
      this.viewer.updateStates(states);
      this._refreshStateUI();
      this._visualStateRefs = states;
      this._visualModel = this.model;
    } else if (this.selected?.entity?.startsWith('light.')) this._renderDrawer();
  }
  get hass() {
    return this._hass;
  }
  // Light Home Assistant themes get darker status colours, so that coloured
  // text keeps its contrast on a light card.
  _noteColorScheme() {
    const shell = this.shadowRoot?.querySelector('.shell');
    if (!shell) return;
    const color = getComputedStyle(shell).color,
      scale = color.startsWith('rgb') ? 1 : color.startsWith('color(srgb') ? 255 : 0;
    const [r, g, b] = (color.match(/[\d.]+/g) || []).map((v) => Number(v) * scale);
    // Dark text means a light theme; unknown colour formats keep the dark look.
    shell.dataset.scheme = scale && 0.2126 * r + 0.7152 * g + 0.0722 * b < 128 ? 'light' : 'dark';
  }
  // Home Assistant sends hass for every state change in the house. The linked
  // entity list only changes with the model or the effect settings, and the
  // weather entity lookup scans all states, so both are cached here.
  _watchedEntities(states) {
    let watch = this._watch;
    if (
      !watch ||
      watch.model !== this.model ||
      watch.effects !== this.config.effects ||
      watch.chosen !== this.config.weather_entity
    ) {
      const ids = entityIds(this.model),
        options = { ...this.model.effects, ...this.config.effects };
      if (this.config.weather_entity) ids.push(this.config.weather_entity);
      for (const [key, value] of Object.entries(options))
        if (key.endsWith('_entity') && typeof value === 'string') ids.push(value);
      watch = this._watch = {
        model: this.model,
        effects: this.config.effects,
        chosen: this.config.weather_entity,
        ids,
        weatherEnabled: options.weather !== false,
        weather: null,
        scanned: -Infinity,
      };
    }
    if (!watch.weatherEnabled) return watch.ids;
    const now = performance.now();
    // Rescan when the cached weather entity disappears, and at most every
    // 30 s while the house has none, so a new one is picked up later.
    if (watch.weather ? !states[watch.weather] : now - watch.scanned > 30000) {
      watch.weather = pickWeatherEntity(states);
      watch.scanned = now;
    }
    return watch.weather ? [...watch.ids, watch.weather] : watch.ids;
  }
  getCardSize() {
    return 12;
  }
  getGridOptions() {
    return { columns: 12, rows: 12, min_columns: 6, min_rows: 8 };
  }
  get locale() {
    return language(this.config?.language);
  }
  _text(value) {
    return t(this.locale, value);
  }
  // Device state in the card language, e.g. a door reads "Offen", not "Öffnen".
  _stateLabel(entity, state, deviceClass) {
    return stateText(this.locale, entityLabel(entity, state, deviceClass, numberLocale(this.locale)));
  }
  _nameForDemo(value) {
    return this.config.demo ? this._text(value) : value;
  }
  _effects() {
    return {
      ...this.config.effects,
      ...(this.config.weather_mode ? { weather_mode: this.config.weather_mode } : {}),
      ...(this.config.weather_entity ? { weather_entity: this.config.weather_entity } : {}),
    };
  }
  _applyLanguage() {
    if (!this.$) return;
    this.lang = this.locale;
    localizeUI(this.shadowRoot, this.locale);
    if (!this.viewer) return;
    this.$('.project-title').textContent = this._nameForDemo(this.model.name || 'Home');
    this._renderAreas();
    this._renderFloors();
    this._renderOverlay();
    this._updateClock();
  }
  connectedCallback() {
    clearTimeout(this._releaseTimer);
    this._releaseTimer = null;
    window.addEventListener(LANGUAGE_EVENT, this.onLanguage);
    this.tabIndex = 0;
    this._disposed = false;
    if (!this.config) this.config = { default_view: 'house' };
    const resumed = !!this.viewer;
    this._start();
    if (!resumed) return;
    // Back from a parked state: catch up on language and entity states.
    if (this.lang !== this.locale) this._applyLanguage();
    if (this._hass) this.hass = this._hass;
    this.viewer.needsRender = true;
  }
  disconnectedCallback() {
    window.removeEventListener(LANGUAGE_EVENT, this.onLanguage);
    clearTimeout(this._releaseTimer);
    // Still inside its parent: the whole card moved with a Home Assistant view
    // switch, edit mode or a masonry re-layout. Keep the 3D view for a while so
    // returning is instant. Removed on its own: free the WebGL context now.
    if (this.parentNode) this._releaseTimer = setTimeout(() => this.release(), RELEASE_DELAY);
    else this.release();
  }
  release() {
    clearTimeout(this._releaseTimer);
    this._releaseTimer = null;
    if (this.isConnected) return;
    this._disposed = true;
    this._cleanup();
  }
  _cleanup() {
    this.stopHotspotPress();
    this._clearCheckJump();
    this._checkData = null;
    this._checkJournal = null;
    this._checkEvents = [];
    this._checkHistory = null;
    this._loadVersion = (this._loadVersion || 0) + 1;
    this._starting = false;
    this._fetchAbort?.abort();
    this._visualStateRefs = null;
    this._visualModel = null;
    this.viewer?.dispose();
    this.viewer = null;
    clearInterval(this._clockTimer);
    clearTimeout(this._viewStatusTimer);
  }
  async _start() {
    if (this.viewer || this._starting) return;
    this._starting = true;
    const version = (this._loadVersion = (this._loadVersion || 0) + 1);
    this.shadowRoot.innerHTML = `<style>${style}</style><ha-card><div class="shell"><div class="alarm-screen" aria-hidden="true" hidden></div><aside class="sidebar"><div class="brand">${icon('home')}<span class="project-title">Home</span></div><div class="clock"></div><div class="date"></div><div class="floor-buttons"></div><div class="floor-mode" aria-label="Floor view" hidden><button data-floor-mode="inside">Inside</button><button data-floor-mode="outside">Outside</button></div><div class="side-caption">At a glance</div><div class="summary"></div><div class="check-tools"><button class="find-device" data-action="find-device">Find a device</button><button data-summary="housecheck">House check</button><button data-summary="events">Events</button></div><div class="side-bottom"><span class="model-note">Your interactive house view</span><br><button class="link-button" data-action="about">Model &amp; bindings</button></div></aside><div class="main"><header class="header"><div><div class="title">Your home</div><div class="connection"></div></div><div class="toolbar"><button class="tool" data-action="reset" aria-label="Reset view" title="Reset view">${icon('reset')}</button><button class="tool optional" data-action="top" aria-label="Top view" title="Top view">${icon('top')}</button><button class="tool optional active" data-action="labels" aria-label="Toggle room labels" title="Room names">${icon('floor')}</button></div></header><div class="stage"><div class="canvas"></div><div class="labels"></div><div class="area-bar" aria-label="Area navigation"></div><div class="hotspots"></div><div class="activity-labels"></div><button class="device-locator" hidden></button><div class="filters"></div><div class="hint">Drag to orbit · Scroll to zoom</div><div class="drawer"></div><div class="loading">Loading house model…</div></div></div><div class="banner" role="alert" hidden></div></div></ha-card>`;
    this.$ = (selector) => this.shadowRoot.querySelector(selector);
    this.focusedArea = null;
    this._summaryHTML = null;
    this._activityHTML = null;
    this._checkPanelHTML = null;
    this.selected = null;
    const reset = this.$('[data-action="reset"]');
    reset.innerHTML += `<span>Reset view</span>`;
    const badge = document.createElement('small');
    badge.className = 'version';
    badge.textContent = 'v' + VERSION;
    // Administrators save the camera a dashboard opens with (one per house and floor view).
    const viewTools = document.createElement('template');
    viewTools.innerHTML = `<button class="tool" data-action="save-view" aria-label="Save as start view" title="Save as start view" hidden>${icon('pin')}<span>Save as start view</span></button><button class="tool" data-action="clear-view" aria-label="Use automatic view" title="Use automatic view" hidden>${icon('unpin')}<span>Use automatic view</span></button>`;
    this.$('.side-bottom').replaceChildren(reset, ...viewTools.content.children, badge);
    // Rooms: which rooms and areas this storey's inside view shows on this device.
    const floorRooms = document.createElement('button');
    floorRooms.className = 'floor-rooms-button';
    floorRooms.dataset.action = 'floor-rooms';
    floorRooms.hidden = true;
    floorRooms.setAttribute('aria-expanded', 'false');
    floorRooms.setAttribute('aria-controls', 'floor-rooms-list');
    floorRooms.innerHTML = `${icon('floor')}<span>Rooms</span><small class="floor-rooms-count" data-user-text></small>`;
    this.$('.floor-mode').after(floorRooms);
    const viewStatus = document.createElement('div');
    viewStatus.className = 'view-status';
    viewStatus.setAttribute('role', 'status');
    viewStatus.hidden = true;
    this.$('.shell').append(viewStatus);
    this.lang = this.locale;
    localizeUI(this.shadowRoot, this.locale);
    this._noteColorScheme();
    this._updateClock();
    this._clockTimer = setInterval(() => this._updateClock(), 30000);
    try {
      const model = validateModel(structuredClone(this.config.model));
      if (this._disposed || version !== this._loadVersion) return;
      this.model = model;
      this.model.default_floor = this.config.default_floor || model.default_floor;
      this.model.default_view = this.config.default_view;
      if (!model.floors.some((f) => f.id === this.model.default_floor))
        this.model.default_floor = model.floors[0].id;
      this.viewer = new HomeScene(this.$('.canvas'), {
        onSelect: (data) => this._select(data),
        onFrame: () => this._positionOverlay(),
        onError: (message) => this._error(message),
        onTransition: (active) => this.$('.stage').classList.toggle('switching-floor', active),
        onMotionBudget: (level) => {
          this.$('.shell').dataset.motionBudget = level;
          this._refreshStateUI();
        },
      });
      localizeUI(this.$('.canvas'), this.locale);
      this.viewer.floorView = this.floorView;
      this.viewer.savedViews = this.savedViews;
      this._loadFloorViewOverrides();
      this.viewer.floorViewOverrides = this._floorViewOverrides;
      this.viewer.setModel(this.model);
      this.viewer.setEffects(this._effects());
      this.viewer.updateStates(this._hass?.states || {});
      this.floorId = this.viewer.floorId;
      this.$('.project-title').textContent = this._nameForDemo(this.model.name || 'Home');
      this._renderAreas();
      this._renderFloors();
      this._renderOverlay();
      this._refreshStateUI();
      this.dispatchEvent(
        new CustomEvent('dimensional-home-ready', {
          detail: { model: this.model },
          bubbles: true,
          composed: true,
        }),
      );
      // Compile shaders before the first frame; the loading note stays up meanwhile.
      await this.viewer.warmUp();
      if (version === this._loadVersion) this.$('.loading').hidden = true;
    } catch (error) {
      if (!this._disposed && version === this._loadVersion) {
        this._error(error.message || String(error));
        this.$('.loading').hidden = true;
      }
    } finally {
      if (version === this._loadVersion) this._starting = false;
    }
  }
  _updateClock() {
    if (!this.$) return;
    const now = new Date();
    this.$('.clock').textContent = now.toLocaleTimeString(
      this.locale === 'de' ? 'de-DE' : 'en-GB',
      { hour: '2-digit', minute: '2-digit' },
    );
    this.$('.date').textContent = now.toLocaleDateString(this.locale === 'de' ? 'de-DE' : 'en-GB', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
    });
    if (this.viewer) {
      this.viewer.updateDaylight(now);
      this._refreshStateUI();
    }
  }
  _floor() {
    return this.model?.floors.find((f) => f.id === this.floorId);
  }
  _states() {
    return this._hass?.states || {};
  }
  _isGarageSwitch(entity) {
    return (
      entity?.startsWith('switch.') &&
      this.model.floors.some((f) =>
        f.markers.some((m) => m.entity === entity && m.kind === 'garage'),
      )
    );
  }
  _name(entity) {
    return (
      this._states()[entity]?.attributes?.friendly_name ||
      entity.split('.').slice(1).join('.').replaceAll('_', ' ')
    );
  }
  _outsideFloor() {
    return this.floorId !== 'house' && this.floorView === 'outside';
  }
  _outdoorView() {
    return this.floorId === 'house' || this._outsideFloor();
  }
  _weatherLabel(report) {
    if (report?.snowing) return 'Snow';
    if (report?.lightning) return 'Thunderstorms';
    if (report?.raining) return 'Rain';
    return {
      cloudy: 'Cloudy',
      partlycloudy: 'Partly cloudy',
      'windy-variant': 'Partly cloudy',
      sunny: 'Clear',
      'clear-night': 'Clear',
      fog: 'Fog',
      exceptional: 'Exceptional weather',
      windy: 'Windy',
      hail: 'Hail',
      lightning: 'Thunderstorms',
    }[report?.condition];
  }
  _weatherMarker() {
    return (this._floor() ? [this._floor()] : this.model.floors)
      .flatMap((f) => f.markers)
      .find((m) => m.kind === 'weather');
  }
  _renderFloorMode() {
    const bar = this.$('.floor-mode');
    bar.hidden = this.floorId === 'house' || this.config.show_floor_view_controls === false;
    for (const button of bar.children)
      button.setAttribute(
        'aria-pressed',
        String(button.dataset.floorMode === (this.floorView || 'inside')),
      );
  }
  // Rooms list: a viewer picks which rooms and areas a storey's inside view
  // shows. It starts from the setting saved in the editor; changes stay on this
  // device (per house and floor) until Reset.
  _floorViewStorage(floorId) {
    const id = this.config?.project_id;
    return id ? 'dimensional-home-floor-view:' + id + ':' + floorId : null;
  }
  _loadFloorViewOverrides() {
    const all = {};
    for (const floor of this.model?.floors || []) {
      const key = this._floorViewStorage(floor.id);
      let stored = this._floorViewMemory?.[floor.id];
      if (key)
        try {
          stored = JSON.parse(localStorage.getItem(key) || 'null');
        } catch {
          stored = null;
        }
      const overrides = cleanOverrides(floor, stored);
      if (Object.keys(overrides).length) all[floor.id] = overrides;
    }
    this._floorViewOverrides = all;
    this._floorViewCache = null;
  }
  // What the current view leaves out, or null outside a storey's inside view.
  _floorViewState() {
    const floor = this.floorId !== 'house' && !this._outsideFloor() ? this._floor() : null;
    if (!floor) return null;
    const overrides = this._floorViewOverrides?.[floor.id],
      cache = this._floorViewCache;
    if (cache?.floor === floor && cache.overrides === overrides) return cache.state;
    const state = floorViewState(floor, overrides);
    this._floorViewCache = { floor, overrides, state };
    return state;
  }
  _storeFloorView(floorId, overrides) {
    const all = { ...this._floorViewOverrides },
      empty = !Object.keys(overrides).length;
    if (empty) delete all[floorId];
    else all[floorId] = overrides;
    this._floorViewOverrides = all;
    const key = this._floorViewStorage(floorId);
    if (key)
      try {
        if (empty) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify(overrides));
      } catch {}
    else (this._floorViewMemory ??= {})[floorId] = overrides;
    this.viewer?.setFloorViewOverrides(all);
    const state = this._floorViewState(),
      area = this.focusedArea?.area;
    if (area && state?.isHidden(floorViewKeyOf(area))) {
      this.focusedArea = null;
      this.viewer?.clearAreaOutline();
    }
    if (this.selected?.kind === 'room' && state?.isHidden('room:' + this.selected.roomId))
      this.selected = null;
    this._renderAreas();
    this._renderOverlay();
    this._refreshStateUI();
    this._renderFloorRoomsButton();
    const resetLink = this.$('[data-action="floor-view-reset"]');
    if (resetLink) resetLink.hidden = empty;
  }
  _setFloorViewItem(key, shown) {
    const floor = this._floor();
    if (!floor) return;
    this._storeFloorView(
      floor.id,
      setOverride(floor, this._floorViewOverrides?.[floor.id] || {}, key, shown),
    );
  }
  _resetFloorView() {
    const floor = this._floor();
    if (!floor) return;
    this._storeFloorView(floor.id, {});
    for (const input of this.shadowRoot.querySelectorAll('[data-floor-view-item]'))
      input.checked = !this._floorViewState()?.isHidden(input.dataset.floorViewItem);
    this.$('[data-floor-view-item]')?.focus({ preventScroll: true });
  }
  _renderFloorRoomsButton() {
    const button = this.$?.('.floor-rooms-button');
    if (!button) return;
    const state = this._floorViewState(),
      list = this._floorRoomsList();
    button.hidden = !list.regions.length && !list.objects.length;
    // On phones Inside/Outside and Rooms share a row.
    button.closest('.sidebar')?.classList.toggle('with-floor-rooms', !button.hidden);
    const open = this.selected?.kind === 'floor-rooms';
    button.setAttribute('aria-expanded', String(open));
    button.classList.toggle('active', open);
    const count = button.querySelector('.floor-rooms-count');
    // How many of the floor's rooms and areas the inside view shows.
    const hiddenRegions = list.regions.filter((item) => state.isHidden(item.key)).length;
    count.textContent = hiddenRegions
      ? list.regions.length - hiddenRegions + '/' + list.regions.length
      : '';
    count.hidden = !hiddenRegions;
  }
  _floorRoomsList() {
    return floorRoomsList(this._floorViewState(), this._floorViewOverrides?.[this._floor()?.id]);
  }
  _openFloorRooms() {
    const list = this._floorRoomsList();
    if (!list.regions.length && !list.objects.length) return;
    this.selected = { kind: 'floor-rooms' };
    this._renderDrawer();
    this._renderFloorRoomsButton();
    this.$('[data-floor-view-item]')?.focus({ preventScroll: true });
  }
  _closeFloorRooms() {
    this.selected = null;
    this._renderDrawer();
    this._renderFloorRoomsButton();
    this.$('.floor-rooms-button')?.focus({ preventScroll: true });
  }
  _renderFloorRooms(drawer, close) {
    const state = this._floorViewState(),
      list = this._floorRoomsList();
    if (!list.regions.length && !list.objects.length) {
      this.selected = null;
      drawer.innerHTML = '';
      return;
    }
    const rows = (items) =>
      items
        .map(
          (item) =>
            '<label class="floor-rooms-row"><input type="checkbox" data-floor-view-item="' +
            esc(item.key) +
            '"' +
            (state.isHidden(item.key) ? '' : ' checked') +
            '><span><strong' +
            // Unnamed rooms and areas show a translatable fallback name.
            (item.named ? ' data-user-text' : '') +
            '>' +
            esc(this._nameForDemo(item.name)) +
            '</strong><small>' +
            item.label +
            (item.number ? ' <bdi>' + item.number + '</bdi>' : '') +
            '</small></span></label>',
        )
        .join('');
    // Rooms and areas first. Furniture, stairs and walls only when the editor
    // leaves them out (or this device changed them), so the list stays short.
    const html =
      close +
      '<h2>Rooms</h2><div class="status">What the inside view of this floor shows. Your choice is kept on this device.</div>' +
      '<div id="floor-rooms-list">' +
      (list.regions.length
        ? '<div class="floor-rooms-list" role="group" aria-label="Shown in the floor view">' +
          rows(list.regions) +
          '</div>'
        : '') +
      (list.objects.length
        ? '<h3 class="floor-rooms-subhead">Hidden objects</h3>' +
          '<div class="floor-rooms-list" role="group" aria-label="Hidden objects">' +
          rows(list.objects) +
          '</div>'
        : '') +
      '</div><button class="link-button floor-rooms-reset" data-action="floor-view-reset"' +
      (Object.keys(this._floorViewOverrides?.[this.floorId] || {}).length ? '' : ' hidden') +
      '>Reset to the saved setting</button>';
    // A state update redraws the drawer; keep the list (and its focus) when nothing changed.
    if (this._floorRoomsHTML === html && drawer.querySelector('.floor-rooms-list')) return;
    this._floorRoomsHTML = html;
    drawer.innerHTML = html;
  }
  // Saving start views needs an administrator and a saved house (not the
  // example card or the editor preview).
  _canSaveView() {
    return (
      !!this.config?.project_id &&
      !this.config.read_only &&
      typeof this._hass?.callWS === 'function' &&
      this._hass.user?.is_admin === true
    );
  }
  _renderViewTools() {
    const save = this.$?.('[data-action="save-view"]'),
      clear = this.$?.('[data-action="clear-view"]');
    if (!save || !clear) return;
    const allowed = (this._viewToolsShown = this._canSaveView());
    save.hidden = !allowed;
    clear.hidden = !allowed || !this.savedViews?.[this.floorId];
    save.disabled = clear.disabled = !!this._savingView;
  }
  // Start views changed on the server, e.g. loaded with a new revision. The
  // camera stays where it is; the next reset or floor switch uses them.
  setSavedViews(views) {
    this.savedViews = views || {};
    if (this.config) this.config = { ...this.config, views: this.savedViews };
    if (this.viewer) this.viewer.savedViews = this.savedViews;
    this._renderViewTools();
  }
  async _saveStartView(clear = false) {
    if (!this.viewer || this._savingView || !this._canSaveView()) return;
    const view = this.floorId,
      camera = clear ? null : this.viewer.cameraView(),
      pose = camera && this.viewer.pose();
    if (!clear && !camera) return;
    const status = this.$('.view-status');
    clearTimeout(this._viewStatusTimer);
    status.hidden = true;
    this._savingView = true;
    this._renderViewTools();
    try {
      const result = await this._hass.callWS({
        type: 'dimensional_home/save_view',
        project_id: this.config.project_id,
        view,
        camera,
      });
      if (this._viewError) this._clearError();
      this._viewError = false;
      this.setSavedViews(result?.views || {});
      // The camera now shows the start view, so a resize frames it again.
      if (pose && this.viewer && pose.floorId === this.floorId) this.viewer.startPose = pose;
      this.dispatchEvent(
        new CustomEvent('dimensional-home-views', { detail: { views: this.savedViews } }),
      );
      // Show the automatic view right away, so the change is visible.
      if (clear && view === this.floorId) this._resetFocus();
      status.textContent = clear
        ? 'Automatic start view restored.'
        : 'Start view saved. Everyone who opens this house starts here.';
      localizeUI(status, this.locale);
      status.hidden = false;
      this._viewStatusTimer = setTimeout(() => (status.hidden = true), 5000);
    } catch (error) {
      this._viewError = true;
      this._error(
        this._text('The start view could not be saved.') +
          (error?.message ? ' ' + error.message : ''),
      );
    } finally {
      this._savingView = false;
      this._renderViewTools();
    }
  }
  _renderFloors() {
    this._renderViewTools();
    this._renderFloorMode();
    this.$('.floor-buttons').innerHTML = [{ id: 'house', name: 'House' }, ...this.model.floors]
      .map(
        (f, i) =>
          `<button class="floor-button ${f.id === this.floorId ? 'active' : ''}" data-floor="${esc(f.id)}" aria-pressed="${f.id === this.floorId}" aria-label="${esc(f.id === 'house' ? this._text(f.name) : this._nameForDemo(f.name))}">${icon(f.id === 'house' ? 'home' : 'floor')}<span class="full-floor">${esc(f.short_name || (i === 0 ? this._text('House') : String(i)))}</span><span class="compact-floor">${esc(f.short_name || (i === 0 ? this._text('House') : String(i)))}</span></button>`,
      )
      .join('');
    this.$('.title').textContent = this._floor()
      ? this._nameForDemo(this._floor().name)
      : this._text('Your house');
    this.$('.hint').textContent = this._text(
      this.floorId === 'house' ? 'Select a floor to look inside' : 'Drag to orbit · Scroll to zoom',
    );
    this._renderFloorRoomsButton();
  }
  _setFloor(id, animate = true) {
    if (!this.viewer || (id !== 'house' && !this.model.floors.some((f) => f.id === id))) return;
    this._clearCheckJump();
    this.selected = null;
    this.$('.drawer').innerHTML = '';
    this.focusedArea = null;
    this.floorId = id;
    this._renderAreas();
    if (!animate) this.viewer.setFloor(id);
    else this.viewer.transitionToFloor(id);
    this._renderFloors();
    this._renderOverlay();
    this._refreshStateUI();
  }
  _renderAreas() {
    const bar = this.$('.area-bar');
    if (!bar || !this.model) return;
    const outside = this._outdoorView();
    const floors = this.floorId === 'house' ? this.model.floors : [this._floor()].filter(Boolean);
    const shown = this._floorViewState();
    const list = floors.flatMap((floor) =>
      areasFor(floor, { rooms: !outside, dedupeOutdoor: true })
        .filter((area) => Boolean(area.outdoor) === outside)
        .filter((area) => !shown?.isHidden(floorViewKeyOf(area)))
        .map((area) => ({ area, floor })),
    );
    const names = areaNames(list.map((entry) => entry.area)).map((name) => this._nameForDemo(name));
    this._areas = list.map((entry, i) => ({
      ...entry,
      name: names[i],
      point: areaNamePoint(entry.area),
    }));
    bar.hidden = this.config.show_areas === false || !list.length;
    bar.innerHTML = list
      .map(
        ({ area, floor }, index) =>
          '<button class="filter" data-area-focus="' +
          index +
          '" aria-pressed="' +
          (this.focusedArea?.area.id === area.id && this.focusedArea?.floor.id === floor.id) +
          '" title="' +
          esc(this._nameForDemo(floor.name)) +
          '">' +
          esc(names[index]) +
          '</button>',
      )
      .join('');
    this.$('.side-caption').hidden = this.$('.summary').hidden = this.config.show_summary === false;
    const tools = this.$('.check-tools');
    tools.querySelector('.find-device').hidden = this.config.show_find_device !== true;
    tools.querySelector('[data-summary=housecheck]').hidden =
      this.config.show_house_check === false;
    tools.querySelector('[data-summary=events]').hidden = this.config.show_events === false;
    tools.hidden = [...tools.children].every((button) => button.hidden);
  }
  _focusArea(target) {
    if (!target) return;
    const { area, floor } = target,
      id = area.outdoor && !this._outsideFloor() ? 'house' : floor.id;
    if (this.focusedArea?.area.id === area.id && this.focusedArea.floor.id === floor.id) {
      this._resetFocus();
      return;
    }
    if (id !== this.floorId) this._setFloor(id, false);
    this.selected = area.roomId ? { kind: 'room', roomId: area.roomId } : null;
    this.focusedArea = target;
    this.focus({ preventScroll: true });
    this._renderAreas();
    this._renderOverlay();
    this._refreshStateUI();
    this.viewer.focusArea(area, floor);
  }
  _openRoom(roomId) {
    const floor = this._floor();
    if (!floor) return;
    const area = areasFor(floor, { rooms: true }).find((area) => area.roomId === roomId);
    if (area) this._focusArea({ area, floor });
  }
  _resetFocus() {
    const wasFocused = !!this.focusedArea;
    this.selected = null;
    this.focusedArea = null;
    this._renderAreas();
    this._renderOverlay();
    this._refreshStateUI();
    if (wasFocused) this.viewer?.resetCameraAnimated();
    else this.viewer?.resetCamera();
  }
  _areaModelLabels() {
    return (this._areas || [])
      .map(({ area, floor, name }, i) => {
        if (area.roomId || area.hide_label) return '';
        const selected =
          this.focusedArea?.area.id === area.id && this.focusedArea.floor.id === floor.id;
        if (this.focusedArea && !selected) return '';
        return `<button class="room-label area-model-label" data-area-model="${i}" data-area-focus="${i}" aria-label="${esc(fill(this.locale, 'Focus {}', name))}" aria-pressed="${selected}">${esc(name)}</button>`;
      })
      .join('');
  }
  _renderOverlay() {
    const floor = this._floor(),
      areaLabels = this._areaModelLabels();
    if (this._outdoorView()) {
      this.overlayItems = [];
      this.$('.labels').innerHTML =
        (this.floorId === 'house' ? this.model.floors : [])
          .map(
            (f, i) =>
              `<button class="room-label house-floor" data-floor="${esc(f.id)}" aria-label="${esc(fill(this.locale, 'Open {}', this._nameForDemo(f.name)))}">${esc(f.short_name || String(i + 1))}</button>`,
          )
          .join('') + areaLabels;
      this.$('.hotspots').innerHTML = this._weatherMarker()
        ? `<button class="weather-label" data-action="weather" aria-label="Weather station" title="Weather station">${icon('weather')}</button>`
        : '';
      this.$('.filters').innerHTML = '';
      if (this.focusedArea?.area.outdoor || this._outsideFloor()) {
        const area = this.focusedArea?.area,
          siteFloor = this.focusedArea?.floor || floor;
        this.overlayItems = [...siteFloor.markers, ...siteFloor.furniture]
          .filter(
            (item) =>
              item.entity &&
              item.kind !== 'weather' &&
              (area ? areaContains(area, item.position) : Number.isFinite(item.base_height)),
          )
          .map((item) => ({
            ...item,
            ...entityPresentation(item.entity, this._states()[item.entity], item),
            marker: item,
          }));
        this.$('.hotspots').insertAdjacentHTML(
          'beforeend',
          this.overlayItems
            .map(
              (item, i) =>
                '<button class="hotspot" data-hotspot="' +
                i +
                '" aria-label="' +
                esc(this._name(item.entity)) +
                '">' +
                icon(item.icon) +
                '<span class="question" hidden>?</span></button>',
            )
            .join(''),
        );
      }
      this._positionOverlay();
      return;
    }
    if (!floor) return;
    const focus = this.focusedArea?.area,
      shown = this._floorViewState();
    this.$('.labels').innerHTML =
      floor.rooms
        .filter(
          (r) =>
            r.material !== 'stairs' &&
            !r.hide_label &&
            !shown?.isHidden('room:' + r.id) &&
            (!focus || r.id === focus.roomId),
        )
        .map(
          (r) =>
            `<button class="room-label" data-room="${esc(r.id)}">${esc(this._nameForDemo(r.name))}</button>`,
        )
        .join('') + areaLabels;
    this.overlayItems = [];
    for (const marker of floor.markers.filter(
      (m) => m.kind !== 'weather' && !Number.isFinite(m.base_height),
    ))
      this.overlayItems.push({
        id: 'marker:' + marker.id,
        entity: marker.entity,
        ...entityPresentation(marker.entity, this._states()[marker.entity], marker),
        position: marker.position,
        elevation: itemElevation(marker),
        marker,
      });
    for (const item of floor.furniture.filter(
      (item) => item.entity && !Number.isFinite(item.base_height),
    ))
      this.overlayItems.push({
        id: 'furniture:' + item.id,
        entity: item.entity,
        ...entityPresentation(item.entity, this._states()[item.entity]),
        position: item.position,
        elevation: itemElevation(item),
      });
    for (const opening of floor.openings) {
      const wall = floor.walls.find((w) => w.id === opening.wall),
        from = wall.from_ || wall.from,
        length = Math.hypot(wall.to[0] - from[0], wall.to[1] - from[1]);
      const covers = openingCovers(opening),
        entries = [
          ...(opening.entity
            ? [
                {
                  entity: opening.entity,
                  kind: 'contact',
                  offset: opening.offset,
                  icon:
                    opening.kind === 'garage'
                      ? 'garage'
                      : opening.kind === 'window'
                        ? 'window'
                        : 'door',
                },
              ]
            : []),
          ...covers.map((c) => ({
            entity: c.entity,
            kind: 'cover',
            icon: 'cover',
            offset: opening.offset - opening.width / 2 + c.offset + c.width / 2,
          })),
        ];
      for (const entry of entries)
        this.overlayItems.push({
          id: 'opening:' + opening.id + ':' + entry.entity,
          entity: entry.entity,
          kind: entry.kind,
          icon: entry.icon,
          position: [
            from[0] + ((wall.to[0] - from[0]) * entry.offset) / length,
            from[1] + ((wall.to[1] - from[1]) * entry.offset) / length,
          ],
          opening,
          elevation: wall.elevation ?? 0,
          overlayLift: entry.kind === 'cover' && opening.entity ? 48 : 0,
        });
    }
    // Rooms and areas left out of this view take their devices along.
    if (shown?.hidden.size)
      this.overlayItems = this.overlayItems.filter((item) =>
        item.opening
          ? !shown.walls.has(item.opening.wall)
          : !shown.isHidden(item.id) && !shown.hiddenAt(item.position),
      );
    if (focus)
      this.overlayItems = this.overlayItems.filter(
        (item) =>
          (focus.roomId &&
            (item.marker?.room === focus.roomId || item.opening?.room === focus.roomId)) ||
          areaContains(focus, item.position),
      );
    this.overlayItems = this._groupHotspots(this.overlayItems);
    this.$('.hotspots').innerHTML = this.overlayItems
      .map(
        (item, i) =>
          `<button class="hotspot" data-hotspot="${i}" aria-label="${esc(this._name(item.entity))}" style="--tone:${COLORS.mint}">${icon(item.icon)}<span class="question" hidden>?</span></button>`,
      )
      .join('');
    this._renderFilters();
    this._positionOverlay();
  }
  _groupHotspots(items) {
    const groups = new Map();
    for (const item of items) {
      const garage =
          item.marker?.kind === 'garage' && item.entity.startsWith('switch.')
          ? items.find(
              (other) =>
                other.opening?.kind === 'garage' &&
                Math.hypot(
                  other.position[0] - item.position[0],
                  other.position[1] - item.position[1],
                ) < 1.6,
            )
          : null;
      const opening = item.opening || garage?.opening;
      const key = opening ? 'opening:' + opening.id : 'entity:' + item.entity;
      if (!groups.has(key)) groups.set(key, []);
      const entries = groups.get(key);
      if (!entries.some((entry) => entry.entity === item.entity)) entries.push(item);
    }
    return [...groups.values()].map((entries) => {
      const anchor =
        entries.find((entry) => entry.opening && entry.kind === 'contact') || entries[0];
      return { ...anchor, overlayLift: 0, entries };
    });
  }
  _hotspotEntries(item) {
    return (item.entries || [item]).filter((entry) => this.filters.has(entry.kind));
  }
  _renderFilters() {
    this.$('.filters').innerHTML = [
      ['light', 'Lights'],
      ['contact', 'Contacts'],
      ['cover', 'Covers'],
      ['other', 'Devices'],
    ]
      .map(
        ([id, label]) =>
          `<button class="filter ${this.filters.has(id) ? 'active' : ''}" data-filter="${id}" aria-pressed="${this.filters.has(id)}">${label}</button>`,
      )
      .join('');
    localizeUI(this.$('.filters'), this.locale);
  }
  _positionOverlay() {
    if (!this.viewer) return;
    for (const name of ['.labels', '.hotspots', '.activity-labels']) {
      const el = this.$(name);
      el.style.opacity = this.viewer.transition ? '0' : '1';
      el.inert = !!this.viewer.transition;
    }
    if (this.viewer.transition) return;
    this._positionActivity();
    this._positionCheckJump();
    for (const el of this.shadowRoot.querySelectorAll('[data-area-model]')) {
      const { area, floor, point } = this._areas[Number(el.dataset.areaModel)];
      const elevation =
        (this.floorId === 'house' ? floor.elevation : 0) + surfaceHeight(area, point);
      const p = this.viewer.project(...point, elevation + 0.17);
      el.style.left = p.x + 'px';
      el.style.top = p.y + 'px';
      el.hidden = this.config.show_area_labels === false || !p.visible;
    }
    if (this._outdoorView()) {
      for (const el of this.shadowRoot.querySelectorAll('.house-floor')) {
        const floor = this.model.floors.find((f) => f.id === el.dataset.floor),
          p = this.viewer.project(...floorBadgePoint(floor), floor.elevation + 0.4);
        el.style.left = p.x + 'px';
        el.style.top = p.y + 'px';
        el.hidden = !p.visible;
      }
      const weather = this.$('.weather-label'),
        marker = this._weatherMarker(),
        f = this.model.floors.find((f) => f.markers.includes(marker));
      if (weather && f) {
        const p = this.viewer.project(
          ...marker.position,
          (this.floorId === 'house' ? f.elevation : 0) +
            (marker.base_height || 0) +
            (marker.mount_height || 0) +
            (marker.height || 2.7) +
            0.22,
        );
        weather.style.left = clamp(p.x + 24, 18, this.viewer.container.clientWidth - 18) + 'px';
        weather.style.top = clamp(p.y - 14, 18, this.viewer.container.clientHeight - 18) + 'px';
        weather.hidden = !p.visible;
      }
      for (const el of this.shadowRoot.querySelectorAll('.hotspot')) {
        const item = this.overlayItems[Number(el.dataset.hotspot)],
          level = this.floorId === 'house' ? this.focusedArea.floor.elevation : 0;
        const p = this.viewer.project(
          ...item.position,
          level +
            (item.base_height ?? this.focusedArea?.area.level ?? 0) +
            itemElevation(item) +
            0.38,
        );
        el.style.left = p.x + 'px';
        el.style.top = p.y + 'px';
        el.hidden = !p.visible;
      }
      return;
    }
    if (!this._floor()) return;
    const floor = this._floor();
    // Devices and furniture stand on a raised or sunken room floor; doors and
    // windows stay in their walls.
    const lift = (item) =>
      String(item.id).startsWith('opening:') ? 0 : floorHeightAt(floor, item.position);
    const markerPoints = (this.overlayItems || [])
      .filter((item) => this.filters.has(item.kind))
      .map((item) =>
        this.viewer.project(
          ...item.position,
          0.38 + (item.elevation || 0) + lift(item),
        ),
      );
    for (const el of this.shadowRoot.querySelectorAll('.room-label[data-room]')) {
      const room = floor.rooms.find((r) => r.id === el.dataset.room);
      const p = this.viewer.project(...roomNamePoint(room), 0.1 + roomElevation(room));
      // A name placed in the editor stays where it was put.
      if (
        !room.label_offset &&
        markerPoints.some((m) => Math.abs(m.x - p.x) < 55 && Math.abs(m.y - p.y) < 24)
      )
        p.y += 29;
      el.style.left = p.x + 'px';
      el.style.top = p.y + 'px';
      el.hidden = !p.visible || !this.showLabels;
    }
    for (const el of this.shadowRoot.querySelectorAll('.hotspot')) {
      const item = this.overlayItems[Number(el.dataset.hotspot)];
      if (!item) continue;
      const p = this.viewer.project(
        ...item.position,
        0.38 + (item.elevation || 0) + lift(item),
      );
      el.style.left = p.x + 'px';
      el.style.top = p.y - (item.overlayLift || 0) + 'px';
      const jump =
        this._checkJump?.floorId === this.floorId &&
        (item.entries || [item]).some((entry) => entry.entity === this._checkJump.entity);
      el.classList.toggle('jump-target', jump);
      el.hidden = !p.visible || (!jump && !this._hotspotEntries(item).length);
    }
  }
  _refreshActivity() {
    const container = this.$('.activity-labels');
    if (!container) return;
    const states = this._states(),
      options = this.viewer.liveEffects?.options || {},
      items = [];
    if (options.enabled !== false && options.heating !== false)
      for (const floor of this.model.floors)
        for (const marker of floor.markers.filter((m) => m.kind === 'climate')) {
          const room = floor.rooms.find((r) => r.id === marker.room),
            s = states[marker.entity];
          if (
            room &&
            s &&
            !['unavailable', 'unknown'].includes(s.state) &&
            s.attributes?.hvac_action === 'heating'
          )
            items.push({
              kind: 'heating',
              entity: marker.entity,
              label: room.name,
              floorId: floor.id,
              position: marker.position,
              worldY: floor.elevation + 0.65,
            });
        }
    if (options.enabled !== false && options.alarm !== false)
      for (const origin of alarmSources(this.model, states))
        if (origin.position)
          items.push({ kind: 'alarm-source', ...origin, label: 'Alarm · ' + origin.roomName });
    for (const row of this._checkData?.ventilation || []) {
      const floor = this.model.floors.find((f) => f.id === row.floorId),
        marker = floor?.markers.find((m) => m.entity === row.entity && m.room === row.roomId);
      if (marker)
        items.push({
          ...row,
          kind: 'ventilation',
          label: 'Open while heating',
          position: marker.position,
        });
    }
    this._activityItems = items;
    const html = items
      .map(
        (item, i) =>
          '<button class="activity-tag ' +
          item.kind +
          '" data-activity="' +
          i +
          '" data-entity="' +
          esc(item.entity) +
          '"' +
          (item.kind === 'ventilation'
            ? ' data-summary="ventilation" title="' + esc(item.roomName) + '"'
            : '') +
          ' aria-label="' +
          esc(
            item.kind === 'ventilation'
              ? item.roomName + ': ' + item.label
              : item.kind === 'alarm-source'
                ? 'Alarm source: ' + item.name + ' · ' + item.roomName
                : item.label,
          ) +
          '">' +
          icon(
            item.kind === 'ventilation' ? 'window' : item.kind === 'heating' ? 'climate' : 'alarm',
          ) +
          '<span>' +
          esc(item.label) +
          '</span></button>',
      )
      .join('');
    if (html !== this._activityHTML) {
      container.innerHTML = html;
      this._activityHTML = html;
    }
    this._positionActivity();
  }
  // The height of a raised or sunken room floor under a point of the shown storey.
  _roomLift(position) {
    const floor = this._floor();
    return floor && Array.isArray(position) ? floorHeightAt(floor, position) : 0;
  }
  _positionActivity() {
    if (!this.viewer || !this._activityItems) return;
    for (const el of this.shadowRoot.querySelectorAll('[data-activity]')) {
      const item = this._activityItems[Number(el.dataset.activity)],
        house = this.floorId === 'house';
      el.hidden =
        (house && item.kind === 'ventilation') ||
        !!this.viewer.transition ||
        (!house && (item.kind === 'heating' || item.floorId !== this.floorId)) ||
        (!house && !!this._floorViewState()?.hiddenAt(item.position));
      if (el.hidden) continue;
      const p = this.viewer.project(
        ...item.position,
        house ? item.worldY : 0.48 + (item.itemElevation || 0) + this._roomLift(item.position),
      );
      el.style.left = clamp(p.x, 75, this.viewer.container.clientWidth - 75) + 'px';
      el.style.top = clamp(p.y - 22, 22, this.viewer.container.clientHeight - 50) + 'px';
      el.hidden = !p.visible;
    }
  }
  _checkContext(row) {
    return [row.floorName, row.roomName].filter(Boolean).join(' · ');
  }
  _checkRow(row, detail, title) {
    const svg = {
      contact: 'window',
      light: 'light',
      climate: 'climate',
      cover: 'cover',
      alarm: 'alarm',
    }[row.kind];
    return `<button class="entity-row check-row" data-jump-entity="${esc(row.entity)}" data-jump-floor="${esc(row.floorId)}" aria-label="${esc((title || this._name(row.entity)) + ' locate in the house')}">${icon(svg)}<span><strong>${esc(title || row.name || this._name(row.entity))}</strong><small>${esc(this._checkContext(row))}</small><small>${esc(detail)}</small></span><span class="check-arrow" aria-hidden="true">↗</span></button>`;
  }
  async _loadCheckHistory() {
    const hass = this._hass,
      model = this.model,
      now = Date.now();
    if (this.config.demo || typeof hass?.callApi !== 'function' || !this._checkData) return;
    const cached = this._checkHistory;
    if (
      cached?.model === model &&
      (cached.status === 'loading' || now - cached.requestedAt < 60000)
    )
      return;
    const query = historyQuery(this._checkData.rows, now);
    if (!query) return;
    const request = { model, status: 'loading', requestedAt: now, events: [] };
    this._checkHistory = request;
    this._renderDrawer();
    try {
      const series = await hass.callApi('GET', query.path);
      request.events = decodeHistory(series, this._checkData?.rows || [], query.start, now);
      request.status = 'ready';
    } catch {
      request.status = 'unavailable';
    }
    if (this._checkHistory === request && this.model === model && this.selected?.list === 'events')
      this._renderDrawer();
  }
  _renderCheckPanel(drawer, close, list) {
    const data = this._checkData || inspectHouse(this.model, this._states());
    const rows = (items, empty) =>
      items.length
        ? items.map((row) => this._checkRow(row, stateText(this.locale, checkLabel(row.kind, row.signal)))).join('')
        : `<p>${empty}</p>`;
    const ventilation = () =>
      data.ventilation.length
        ? data.ventilation
            .map((row) =>
              this._checkRow(
                row.contacts[0],
                'Heating · ' +
                  row.contacts.map((c) => c.name || this._name(c.entity)).join(', ') +
                  ' open',
                row.roomName,
              ),
            )
            .join('')
        : '<p>No rooms are heating with an open contact.</p>';
    let body, title;
    if (list === 'events') {
      title = 'Recent events';
      const targets = new Map(data.rows.map((row) => [row.entity, row]));
      const date = new Intl.DateTimeFormat(numberLocale(this.locale), { dateStyle: 'short', timeStyle: 'short' });
      const history = this._checkHistory?.model === this.model ? this._checkHistory : null;
      const description =
        history?.status === 'ready'
          ? 'Home Assistant history from the last 24 hours and observed heating changes.'
          : history?.status === 'loading'
            ? 'Loading Home Assistant history…'
            : history?.status === 'unavailable'
              ? 'Home Assistant history is unavailable. Showing known timestamps and observed changes.'
              : 'Current state timestamps and changes since opening the card.';
      const events = mergeEvents(
        this._checkEvents || [],
        history?.events || [],
        history?.status === 'ready' ? Date.now() - 86400000 : undefined,
      );
      body =
        '<p>' +
        description +
        '</p>' +
        (events
          .filter((event) => targets.has(event.entity))
          .map((event) =>
            this._checkRow(
              targets.get(event.entity),
              date.format(event.time) + ' · ' + checkLabel(event.kind, event.signal),
            ),
          )
          .join('') || '<p>No timestamped events yet.</p>');
    } else if (list === 'ventilation') {
      title = 'Ventilation and heating';
      body = ventilation();
    } else {
      title = 'House check';
      body =
        '<div class="status">All floors · Select a device to locate it</div>' +
        '<div class="section-title">Open doors and windows</div>' +
        rows(data.open, 'No open contacts reported.') +
        '<div class="section-title">Lights on</div>' +
        rows(data.lights, 'No lights are on.') +
        '<div class="section-title">Active heating</div>' +
        rows(data.heating, 'No active heating reported.') +
        '<div class="section-title">Ventilation and heating</div>' +
        ventilation();
    }
    if (list !== 'events' && data.unknown.length)
      body += `<p>${data.unknown.length} device states are unknown.</p>`;
    this._writeCheckPanel(drawer, close + '<h2>' + title + '</h2>' + body);
  }
  _writeCheckPanel(drawer, html) {
    if (
      this._checkPanelHTML === html &&
      drawer.firstElementChild?.classList.contains('check-panel')
    )
      return;
    const focused = this.shadowRoot.activeElement,
      entity = focused?.dataset.jumpEntity,
      floor = focused?.dataset.jumpFloor;
    const scroll = drawer.scrollTop;
    drawer.innerHTML = '<div class="check-panel">' + html + '</div>';
    this._checkPanelHTML = html;
    if (entity)
      [...drawer.querySelectorAll('[data-jump-entity]')]
        .find((el) => el.dataset.jumpEntity === entity && el.dataset.jumpFloor === floor)
        ?.focus({ preventScroll: true });
    drawer.scrollTop = scroll;
  }

  _renderDeviceFinder(drawer, close) {
    if (drawer.querySelector('.device-query')) return;
    drawer.innerHTML =
      close +
      '<h2>Find a device</h2><input class="device-query" type="search" aria-label="Search linked devices" placeholder="Name, room, or entity ID" autocomplete="off"><div class="device-results"></div>';
    this._deviceTargets = this.model.floors.flatMap((floor) =>
      entityIds({ floors: [floor] }).flatMap((entity) => {
        const location = locateModelEntity({ floors: [floor] }, entity);
        return location ? [{ entity, ...location }] : [];
      }),
    );
    this._filterDevices('');
  }
  _filterDevices(query) {
    const results = this.$('.device-results');
    if (!results) return;
    const normalize = (value) =>
      value
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
    const matches = this._deviceTargets
      .map((target) => ({ ...target, name: this._name(target.entity) }))
      .filter((target) =>
        terms.every((term) =>
          normalize(
            [target.name, target.entity, target.floorName, target.roomName].join(' '),
          ).includes(term),
        ),
      )
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, undefined, { numeric: true }) ||
          a.floorName.localeCompare(b.floorName),
      );
    results.innerHTML =
      matches
        .slice(0, 40)
        .map((target) => {
          const name = esc(target.name),
            context = esc(this._checkContext(target));
          return (
            '<button class="entity-row" data-find-entity="' +
            esc(target.entity) +
            '" data-find-floor="' +
            esc(target.floorId) +
            '">' +
            icon('search') +
            '<span><strong>' +
            name +
            '</strong><small>' +
            context +
            '</small><small>' +
            esc(target.entity) +
            '</small></span></button>'
          );
        })
        .join('') +
      (matches.length > 40
        ? '<p>Type to narrow ' + matches.length + ' results.</p>'
        : !matches.length
          ? '<p>No matching linked devices.</p>'
          : '');
  }
  _focusDevice(entity, floorId) {
    const target = locateModelEntity(this.model, entity, floorId);
    if (!target) return;
    const view = target.outdoor ? 'house' : floorId;
    if (!target.outdoor) this.viewer.floorView = this.floorView = 'inside';
    this._setFloor(view, false);
    this._checkJump = { entity, floorId: view, target };
    const locator = this.$('.device-locator');
    locator.textContent = this._name(entity);
    locator.dataset.entity = entity;
    locator.setAttribute('aria-label', 'Open details for ' + this._name(entity));
    this.viewer.focusPoint(
      target.position,
      target.outdoor
        ? target.worldY
        : 0.42 + (target.itemElevation || 0) + this._roomLift(target.position),
    );
    this._positionOverlay();
  }
  _clearCheckJump() {
    clearTimeout(this._checkJumpTimer);
    this._checkJumpTimer = null;
    this._checkJump = null;
    const locator = this.$?.('.device-locator');
    if (locator) locator.hidden = true;
  }
  _jumpToCheckTarget(entity, floorId) {
    if (!this._checkData?.rows.some((r) => r.entity === entity && r.floorId === floorId)) return;
    if (this._outsideFloor()) {
      this.viewer.floorView = this.floorView = 'inside';
      this._setFloor(floorId, false);
    } else if (this.floorId !== floorId) this._setFloor(floorId);
    else {
      this.selected = null;
      this._renderDrawer();
    }
    this._clearCheckJump();
    this._checkJump = { entity, floorId };
    this._positionOverlay();
  }
  _positionCheckJump() {
    const jump = this._checkJump;
    if (!jump || jump.floorId !== this.floorId) return;
    if (jump.target) {
      const p = this.viewer.project(
          ...jump.target.position,
          jump.target.outdoor
            ? jump.target.worldY
            : 0.82 + (jump.target.itemElevation || 0) + this._roomLift(jump.target.position),
        ),
        locator = this.$('.device-locator');
      locator.style.left = p.x + 'px';
      locator.style.top = p.y + 'px';
      locator.hidden = !p.visible;
    }
    if (this._checkJumpTimer) return;
    this._checkJumpTimer = setTimeout(() => {
      this._clearCheckJump();
      this._positionOverlay();
    }, 4000);
  }
  _summaryData() {
    const states = this._states(),
      floor = this._floor(),
      floors = floor ? [floor] : this.model.floors,
      markers = floors.flatMap((f) => f.markers),
      allMarkers = this.model.floors.flatMap((f) => f.markers),
      unique = (ids) => [...new Set(ids.filter(Boolean))];
    const markersOf = (kind) => markers.filter((m) =>
      entityPresentation(m.entity, states[m.entity], m).kind === kind).map((m) => m.entity);
    const contacts = unique([...markersOf('contact'), ...floors.flatMap((f) => f.openings.map((o) => o.entity))]),
      lights = unique(markers.filter((m) => m.kind === 'light').map((m) => m.entity)),
      covers = unique([
        ...markersOf('cover'),
        ...floors.flatMap((f) => f.openings.flatMap((o) => openingCovers(o).map((c) => c.entity))),
      ]),
      heating = unique(markers.filter((m) => m.kind === 'climate').map((m) => m.entity));
    const alarm = allMarkers.find((m) => m.kind === 'alarm'),
      weather = allMarkers.find((m) => m.kind === 'weather');
    return { states, contacts, lights, covers, heating, alarm, weather };
  }
  _syncSelection() {
    if (!this.$) return;
    for (const el of this.shadowRoot.querySelectorAll('.hotspot')) {
      const item = this.overlayItems?.[Number(el.dataset.hotspot)],
        selected =
          !!item &&
          ((this.selected?.kind === 'controls' && this.selected.item === item) ||
            (this.selected?.kind === 'entity' &&
              (item.entries || [item]).some((entry) => entry.entity === this.selected.entity)));
      el.classList.toggle('selected', selected);
      el.setAttribute('aria-pressed', String(selected));
    }
    for (const el of this.shadowRoot.querySelectorAll('.room-label[data-room]')) {
      const selected = this.selected?.kind === 'room' && this.selected.roomId === el.dataset.room;
      el.classList.toggle('selected', !!selected);
      el.setAttribute('aria-pressed', String(!!selected));
    }
    const weather = this.$('.weather-label');
    if (weather) {
      const selected = this.selected?.marker?.kind === 'weather';
      weather.classList.toggle('selected', !!selected);
      weather.setAttribute('aria-pressed', String(!!selected));
    }
    for (const el of this.shadowRoot.querySelectorAll('.summary .stat, .check-tools button')) {
      const selected = el.dataset.summary
        ? this.selected?.kind === 'overview' && this.selected.list === el.dataset.summary
        : el.dataset.entity
          ? this.selected?.entity === el.dataset.entity
          : el.dataset.action === 'weather'
            ? this.selected?.marker?.kind === 'weather'
            : el.dataset.action === 'lighting' && this.selected?.kind === 'lighting';
      el.classList.toggle('selected', !!selected);
      el.setAttribute('aria-pressed', String(!!selected));
    }
  }
  _refreshStateUI() {
    if (!this.model || !this.$ || !this.viewer) return;
    this.$('.connection').innerHTML =
      `<span class="led" style="background:${this.config.demo ? COLORS.amber : this._hass ? COLORS.mint : COLORS.amber}"></span>${this.config.demo ? 'Demo · Sample data' : this._hass ? 'Connected to Home Assistant' : 'Disconnected'}`;
    const { states, contacts, lights, covers, heating, alarm, weather } = this._summaryData(),
      known = (id) => !!states[id] && !['unknown', 'unavailable'].includes(states[id].state),
      unknown = contacts.filter((id) => !contactState(states[id]).known).length,
      open = contacts.filter((id) => contactState(states[id]).open === true).length,
      active = lights.filter((id) => lightState(states[id]).on === true).length,
      unknownLights = lights.filter((id) => !lightState(states[id]).known).length,
      coverTally = coverCounts(states, covers),
      coverUnknown = coverTally.unknown,
      heatActive = heating.filter(
        (id) => known(id) && states[id].attributes?.hvac_action === 'heating',
      ).length,
      heatUnknown = heating.filter(
        (id) => !known(id) || !states[id].attributes?.hvac_action,
      ).length,
      day = this.viewer.daylight;
    this._checkData = inspectHouse(this.model, states);
    this._checkJournal ??= new HouseJournal();
    this._checkEvents = this._checkJournal.update(this._checkData.rows, states);
    const checkButton = this.$('[data-summary="housecheck"]'),
      warning = this._checkData.ventilation.length;
    const checkText = warning ? 'House check · ' + warning : 'House check';
    if (checkButton.textContent !== checkText) checkButton.textContent = checkText;
    checkButton.title = warning
      ? 'Ventilation and heating: ' + warning + ' affected rooms'
      : 'Device status across the house';
    const origins = alarmSources(this.model, states);
    const stat = (kind, svg, title, detail, attrs = '', tone = '') =>
      '<button class="stat ' +
      kind +
      (tone ? ' tinted' : '') +
      '" ' +
      attrs +
      (tone ? ' style="--stat-tone:' + tone + '"' : '') +
      '>' +
      icon(svg) +
      '<span><strong>' +
      esc(title) +
      '</strong><small>' +
      esc(detail) +
      '</small></span></button>';
    const rows = [
      stat(
        'contact-stat',
        'window',
        open + ' open',
        contacts.length + (contacts.length === 1 ? ' contact' : ' contacts') + (unknown ? ' · ' + unknown + ' unknown' : ''),
        'data-summary="contacts" data-active="' + (open > 0) + '"',
        open ? '#ff7c9f' : '',
      ),
      stat(
        'light-stat',
        'light',
        active + (active === 1 ? ' light on' : ' lights on'),
        lights.length + (lights.length === 1 ? ' light' : ' lights') + (unknownLights ? ' · ' + unknownLights + ' unknown' : ''),
        'data-summary="lights" data-active="' + (active > 0) + '"',
        active ? '#ffd166' : '',
      ),
    ];
    if (covers.length)
      rows.push(
        stat(
          'cover-stat',
          'cover',
          coverSummaryTitle(coverTally),
          covers.length +
            ' ' +
            (covers.length === 1 ? 'cover' : 'covers') +
            (coverUnknown ? ' · ' + coverUnknown + ' unknown' : ''),
          'data-summary="covers"',
          coverTally.closed || coverTally.partly || coverTally.moving ? '#b9a3f5' : '',
        ),
      );
    if (heating.length)
      rows.push(
        stat(
          'heating-stat',
          'climate',
          heatActive
            ? heatActive + (heatActive === 1 ? ' heating zone active' : ' heating zones active')
            : heatUnknown
              ? 'Heating state unknown'
              : 'Heating idle',
          heatUnknown
            ? heatUnknown + ' without activity feedback'
            : heating.length + (heating.length === 1 ? ' heating zone' : ' heating zones'),
          'data-summary="heating" data-active="' + (heatActive > 0) + '"',
          heatActive ? '#ff9e55' : '',
        ),
      );
    if (alarm) {
      const value = states[alarm.entity]?.state,
        label =
          {
            disarmed: 'Alarm disarmed',
            armed_home: 'Alarm armed · Home',
            armed_away: 'Alarm armed · Away',
            armed_night: 'Alarm armed · Night',
            armed_vacation: 'Alarm armed · Vacation',
            armed_custom_bypass: 'Alarm armed',
            triggered: 'Alarm triggered',
            pending: 'Alarm pending',
            arming: 'Arming alarm',
            disarming: 'Disarming alarm',
            unavailable: 'Alarm unavailable',
            unknown: 'Alarm unknown',
          }[value] || 'Alarm unknown',
        tone =
          value === 'triggered'
            ? '#ff6666'
            : ['arming', 'pending', 'disarming'].includes(value)
              ? '#e6bf71'
              : value?.startsWith('armed_')
                ? '#66dfb8'
                : '';
      rows.push(
        stat(
          'alarm-stat',
          'alarm',
          label,
          value === 'triggered'
            ? origins.length
              ? 'Source: ' + origins.map((o) => o.roomName || o.name).join(', ')
              : 'Source not reported'
            : 'Alarm system',
          'data-entity="' + esc(alarm.entity) + '" data-phase="' + esc(value) + '"',
          tone,
        ),
      );
    }
    const weatherReport = this.viewer.liveEffects?.weather,
      condition = this._weatherLabel(weatherReport);
    if (weather || condition) {
      const bindings = weather?.weather_entities || {},
        ids = [weather?.entity, ...(weather?.related_entities || [])].filter(Boolean);
      const wind =
        bindings.wind_speed_entity ||
        ids.find(
          (id) =>
            id.includes('windgeschwindigkeit') ||
            states[id]?.attributes?.device_class === 'wind_speed',
        );
      const rain =
        bindings.rain_entity ||
        ids.find(
          (id) =>
            id.startsWith('binary_sensor.') &&
            (id.endsWith('_regen') || states[id]?.attributes?.device_class === 'moisture'),
        );
      const numberFormat = new Intl.NumberFormat(this.locale === 'de' ? 'de-DE' : 'en-GB', {
        maximumFractionDigits: 1,
      });
      const format = (id) =>
        known(id) && Number.isFinite(Number(states[id].state))
          ? numberFormat.format(Number(states[id].state)) +
            (states[id].attributes?.unit_of_measurement
              ? ' ' + states[id].attributes.unit_of_measurement
              : '')
          : '';
      const attribute = (value, unit) =>
        value === null || value === undefined
          ? ''
          : numberFormat.format(value) + (unit ? ' ' + unit : '');
      const temp =
          format(bindings.temperature_entity || weather?.entity) ||
          attribute(weatherReport?.temperature, weatherReport?.temperatureUnit),
        speed =
          format(wind) || attribute(weatherReport?.windSpeed, weatherReport?.windSpeedUnit);
      const stateLabel = condition || (known(rain) ? 'Dry' : 'Rain unknown');
      const detail =
        (speed ? this._text('Wind') + ' ' + speed + ' · ' : '') + this._text(stateLabel);
      const tone = weatherReport?.snowing
        ? '#b7e7f5'
        : weatherReport?.raining || (weatherReport?.windKnown && weatherReport.speed > 3)
          ? '#74d5d2'
          : '';
      rows.push(
        stat(
          'weather-stat',
          'weather',
          temp ? this._text('Outside') + ' ' + temp : this._text('Weather'),
          detail,
          'data-action="weather"',
          tone,
        ),
      );
    }
    rows.push(
      stat(
        'daylight',
        'sun',
        day?.label || 'Daylight',
        day?.source === 'Time'
          ? 'Based on local time'
          : day?.source === 'Manual'
            ? 'Manually selected'
            : day?.source === 'Selected time'
              ? 'Based on selected time'
              : 'Based on sun position',
        'data-action="lighting"',
        day?.label === 'Day' ? '#7dd3fc' : day?.label === 'Twilight' ? '#e5b79a' : '',
      ),
    );
    if (this.viewer.motionBudget?.level !== 'full' && this.viewer.motionBudget?.level)
      rows.push(
        stat(
          'motion-stat',
          'info',
          this.viewer.motionBudget.level === 'still' ? 'Effects paused' : 'Reduced effects',
          'Adjusted for smoother interaction',
          '',
          '#dfb673',
        ),
      );
    const alarmScreen = this.$('.alarm-screen'),
      alarmOptions = this.viewer.liveEffects?.options;
    if (alarmScreen)
      alarmScreen.hidden =
        states[alarm?.entity]?.state !== 'triggered' ||
        alarmOptions?.enabled === false ||
        alarmOptions?.alarm === false;
    this.$('.shell').dataset.effects = alarmOptions?.enabled === false ? 'off' : 'on';
    const summaryHTML = rows.join('');
    if (this._summaryHTML !== summaryHTML) {
      this.$('.summary').innerHTML = summaryHTML;
      this._summaryHTML = summaryHTML;
    }
    for (const el of this.shadowRoot.querySelectorAll('.hotspot')) {
      const group = this.overlayItems[Number(el.dataset.hotspot)],
        entries = this._outdoorView() ? [group] : this._hotspotEntries(group);
      const item = entries[0] || group,
        state = states[item.entity];
      let known = !!state && !['unavailable', 'unknown'].includes(state.state),
        tone = COLORS.mint,
        on = false,
        coverPath = null,
        coverMoving = null;
      if (item.kind === 'contact') {
        const s = contactState(state);
        known = s.known;
        tone = s.color;
        on = s.open === true;
      } else if (item.kind === 'light') {
        const s = lightState(state);
        known = s.known;
        tone = s.on ? s.color : COLORS.muted;
        on = s.on === true;
      } else if (item.kind === 'cover') {
        const s = coverState(state);
        known = s.known;
        tone = s.color;
        coverPath = coverIconPath(s);
        coverMoving = s.moving;
        on = s.known && s.position !== null && s.position < 100;
      } else
        tone = known
          ? item.marker?.kind === 'climate'
            ? COLORS.amber
            : COLORS.mint
          : COLORS.amber;
      el.style.setProperty('--tone', tone);
      el.classList.toggle('unknown', !known);
      el.classList.toggle('on', on);
      el.dataset.state = known ? (on ? 'on' : 'off') : 'unknown';
      el.querySelector('.question').hidden = known;
      el.querySelector('path')?.setAttribute(
        'd',
        coverPath || paths[item.icon || item.kind] || paths.home,
      );
      // Opening or closing: a small arrow badge shows the direction.
      let motion = el.querySelector('.cover-motion');
      if (coverMoving && !motion) {
        motion = document.createElement('span');
        motion.className = 'cover-motion';
        motion.setAttribute('aria-hidden', 'true');
        motion.innerHTML = '<svg viewBox="0 0 12 12"><path d="M6 2v8 M2.5 5.5 6 2l3.5 3.5"/></svg>';
        el.append(motion);
      }
      if (motion) {
        motion.hidden = !coverMoving;
        motion.dataset.direction = coverMoving || '';
      }
      const deviceClass = item.opening && item.kind === 'contact' ? 'opening' : item.deviceClass;
      el.title = `${this._name(item.entity)} · ${entries.length > 1 ? entries.length + ' linked controls' : this._stateLabel(item.entity, state, deviceClass)}`;
      el.setAttribute('aria-label', el.title);
    }
    this._refreshActivity();
    this._syncSelection();
    for (const selector of ['.summary', '.connection', '.check-tools'])
      localizeUI(this.$(selector), this.locale);
    if (!this.shadowRoot.activeElement?.matches('input,select')) this._renderDrawer();
  }
  _select(data) {
    if (data.selectKind === 'floor') {
      this._setFloor(data.floorId);
      return;
    }
    if (data.selectKind === 'area') {
      this._focusArea(
        this._areas?.find(
          ({ area, floor }) => area.id === data.areaId && floor.id === data.floorId,
        ),
      );
      return;
    }
    if (data.selectKind === 'site') {
      this.selected = { kind: 'site' };
      this._renderDrawer();
      return;
    }
    if (data.selectKind === 'room') {
      this._openRoom(data.roomId);
      return;
    } else if (data.selectKind === 'opening') {
      this._selectEntity(data.opening.entity || openingCovers(data.opening)[0]?.entity, {
        opening: data.opening,
      });
      return;
    } else {
      this._selectEntity(data.entity, { marker: data.marker });
      return;
    }
    this._renderDrawer();
  }
  _selectEntity(entity, details = {}) {
    this.focus({ preventScroll: true });
    if (entity?.startsWith('light.')) this.$('.drawer').innerHTML = '';
    if (entity && !details.marker && !details.opening)
      details.marker = this.model.floors.flatMap((f) => f.markers).find((m) => m.entity === entity);
    this.selected = { kind: 'entity', entity, ...details };
    this._nativeInfoOpened = false;
    this._renderDrawer();
  }
  async _mountNativeLight(entity, host) {
    const fallback = () => {
      if (!host.isConnected || this.selected?.entity !== entity) return;
      host.innerHTML = '<p class="native-loading">Open the light controls in Home Assistant.</p>';
      if (!this._nativeInfoOpened) {
        this._nativeInfoOpened = true;
        this._moreInfo(entity);
      }
    };
    try {
      if (
        this.config.demo ||
        !this._states()[entity] ||
        typeof window.loadCardHelpers !== 'function'
      ) {
        fallback();
        return;
      }
      const helpers = await Promise.race([
        window.loadCardHelpers(),
        new Promise((_, reject) => setTimeout(() => reject(Error('Timed out')), 3500)),
      ]);
      if (typeof helpers?.importMoreInfoControl !== 'function') {
        fallback();
        return;
      }
      await Promise.race([
        Promise.resolve(helpers.importMoreInfoControl('light')).then(() =>
          customElements.whenDefined('more-info-light'),
        ),
        new Promise((_, reject) => setTimeout(() => reject(Error('Timed out')), 3500)),
      ]);
      if (!host.isConnected || this.selected?.entity !== entity) return;
      const control = document.createElement('more-info-light');
      control.hass = this._hass;
      control.stateObj = this._states()[entity];
      control.setAttribute('aria-label', 'Home Assistant light controls');
      host.replaceChildren(control);
    } catch {
      fallback();
    }
  }
  _renderDrawer() {
    this._writeDrawer();
    localizeUI(this.$('.drawer'), this.locale);
    this._renderFloorRoomsButton();
  }
  _writeDrawer() {
    const drawer = this.$('.drawer');
    if (!drawer) return;
    this._syncSelection();
    if (!this.selected) {
      drawer.innerHTML = '';
      return;
    }
    const close = `<button class="close" data-action="close" aria-label="Close details">${icon('close')}</button>`;
    if (this.selected.kind === 'finder') {
      this._renderDeviceFinder(drawer, close);
      return;
    }
    if (this.selected.kind === 'floor-rooms') {
      this._renderFloorRooms(drawer, close);
      return;
    }
    if (this.selected.kind === 'lighting') {
      const settings = this.viewer.lightingSettings || { mode: 'auto', hour: 12 };
      drawer.innerHTML = `${close}<h2>Daylight</h2><div class="status">${esc(this._text(this.viewer.daylight.label))} · ${esc(this._text(this.viewer.daylight.source))}</div>${[
        ['auto', 'Automatic'],
        ['day', 'Day'],
        ['twilight', 'Twilight'],
        ['night', 'Night'],
        ['time', 'Choose time'],
      ]
        .map(
          ([mode, label]) =>
            `<button class="action ${settings.mode === mode ? '' : 'secondary'}" data-light-mode="${mode}" aria-pressed="${settings.mode === mode}" style="margin-bottom:8px">${label}</button>`,
        )
        .join('')}${
        settings.mode === 'time'
          ? `<label class="range-label">Time <span>${Math.floor(settings.hour).toString().padStart(2, '0')}:${Math.round(
              (settings.hour % 1) * 60,
            )
              .toString()
              .padStart(
                2,
                '0',
              )}</span></label><input type="range" min="0" max="23.75" step=".25" value="${settings.hour}" data-control="daylight-hour" aria-label="Time for daylight">`
          : ''
      }<p>Automatic mode follows the sun. This setting only changes the display.</p>`;
      return;
    }
    if (this.selected.kind === 'weather') {
      const report = this.viewer.liveEffects?.weather,
        id = report?.entity;
      drawer.innerHTML =
        close +
        '<h2>Weather</h2><p>' +
        esc(this._weatherLabel(report) || 'Unknown') +
        '</p>' +
        (id
          ? `<button class="entity-row" data-entity="${esc(id)}">${icon('weather')}<span><strong>${esc(this._name(id))}</strong><small>${esc(this._stateLabel(id, this._states()[id]))}</small></span></button>`
          : '<p>No weather entity found.</p>');
      return;
    }
    if (this.selected.kind === 'site') {
      drawer.innerHTML = `${close}<div class="credits"><small>Credits</small><strong>${esc(this.model.credits || 'Dimensional Home')}</strong></div>`;
      return;
    }
    if (this.selected.marker?.kind === 'weather') {
      const marker = this.selected.marker,
        ids = [
          ...new Set(
            [
              marker.entity,
              this.viewer.liveEffects?.weather?.entity,
              ...(marker.related_entities || []),
              ...Object.values(marker.weather_entities || {}),
            ].filter(Boolean),
          ),
        ];
      drawer.innerHTML = `${close}<h2>Weather station</h2><div class="status">Outside the house</div>${ids.map((id) => `<button class="entity-row" data-entity="${esc(id)}">${icon('weather')}<span><strong>${esc(this._name(id).replace(/^Weather station /, ''))}</strong><small>${esc(this._stateLabel(id, this._states()[id]))}</small></span></button>`).join('')}`;
      return;
    }
    if (this.selected.kind === 'about') {
      drawer.innerHTML = `${close}<h2>Your house model</h2><p>Select a floor or area to look closer. Doors and windows follow the state of their linked contacts.</p><p>Daylight follows the sun and linked lights show their current colors.</p>`;
      return;
    }
    const floor = this._floor();
    if (this.selected.kind === 'controls') {
      const { item, entries } = this.selected;
      drawer.innerHTML =
        close +
        '<h2>' +
        esc(item.opening?.kind === 'garage' ? 'Garage door' : 'Linked controls') +
        '</h2>' +
        entries
          .map(
            (entry) =>
              '<button class="entity-row" data-entity="' +
              esc(entry.entity) +
              '">' +
              icon(entry.icon) +
              '<span><strong>' +
              esc(this._name(entry.entity)) +
              '</strong><small>' +
              esc(this._stateLabel(entry.entity, this._states()[entry.entity],
                entry.opening && entry.kind === 'contact' ? 'opening' : entry.deviceClass)) +
              '</small></span></button>',
          )
          .join('');
      return;
    }
    if (this.selected.kind === 'overview') {
      if (['housecheck', 'events', 'ventilation'].includes(this.selected.list)) {
        this._renderCheckPanel(drawer, close, this.selected.list);
        return;
      }
      const data = this._summaryData(),
        list = this.selected.list,
        ids = data[list] || [],
        names = {
          contacts: 'Windows and doors',
          lights: 'Lights',
          covers: 'Covers',
          heating: 'Heating',
        };
      const targets = (this._checkData?.rows || []).filter((r) => !floor || r.floorId === floor.id);
      const active = { contacts: 'open', lights: 'on', heating: 'heating', covers: 'closed' }[list];
      const signal = (id) => targets.find((r) => r.entity === id)?.signal;
      const sorted = [...ids].sort(
        (a, b) => Number(signal(b) === active) - Number(signal(a) === active),
      );
      const html = sorted
        .map((id) => {
          const target = targets.find((row) => row.entity === id),
            name = this._name(id);
          const detail = target
            ? [this._checkContext(target), this._stateLabel(id, data.states[id])]
                .filter(Boolean)
                .join(' · ')
            : this._stateLabel(id, data.states[id]);
          const jump = target
            ? `<button class="check-locate" data-jump-entity="${esc(id)}" data-jump-floor="${esc(target.floorId)}" aria-label="${esc(name + ' locate in the house')}">↗</button>`
            : '';
          const cover = list === 'covers' ? coverState(data.states[id]) : null,
            meter =
              cover?.position != null
                ? `<i class="cover-meter" aria-hidden="true"><b style="height:${(100 - cover.position).toFixed(0)}%"></b></i>`
                : '';
          return `<div class="check-pair"><button class="entity-row" data-entity="${esc(id)}">${icon({ contacts: 'window', lights: 'light', covers: 'cover', heating: 'climate' }[list])}<span><strong>${esc(name)}</strong><small>${esc(detail)}</small></span>${meter}</button>${jump}</div>`;
        })
        .join('');
      this._writeCheckPanel(
        drawer,
        `${close}<h2>${names[list] || 'At a glance'}</h2><div class="status">${esc(floor?.name || 'Whole house')}</div>${html || '<p>No linked devices.</p>'}`,
      );
      return;
    }
    if (this.selected.kind === 'room') {
      const room = floor?.rooms.find((r) => r.id === this.selected.roomId);
      if (!room) {
        this.selected = null;
        drawer.innerHTML = '';
        return;
      }
      const links = new Map();
      const states = this._states();
      for (const marker of floor.markers.filter((m) => m.room === room.id))
        links.set(marker.entity, entityPresentation(marker.entity, states[marker.entity], marker));
      if (this.focusedArea?.area.roomId === room.id)
        for (const item of this.overlayItems)
          for (const entry of item.entries || [item]) links.set(entry.entity, entry);
      for (const opening of floor.openings.filter((o) => o.room === room.id)) {
        if (opening.entity) links.set(opening.entity, {
          icon: opening.kind === 'sliding' ? 'door' : opening.kind,
          deviceClass: 'opening',
        });
        for (const cover of openingCovers(opening)) links.set(cover.entity, { icon: 'cover' });
      }
      const rows = [...links].map(([id, details]) => {
        const deviceClass = details.opening && details.kind === 'contact' ? 'opening' : details.deviceClass;
        return `<button class="entity-row" data-entity="${esc(id)}">${icon(details.icon)}<span><strong>${esc(this._name(id))}</strong><small>${esc(this._stateLabel(id, states[id], deviceClass))}</small></span></button>`;
      }).join('');
      drawer.innerHTML = `${close}<h2 data-user-text>${esc(room.name)}</h2><div class="status" data-user-text>${esc(floor.name)}</div>${rows || '<p>No entities are linked to this room.</p>'}`;
      return;
    }
    const entity = this.selected.entity;
    if (!entity) {
      drawer.innerHTML = '';
      return;
    }
    const state = this._states()[entity],
      domain = entity.split('.')[0],
      attrs = state?.attributes || {},
      known = !!state && !['unknown', 'unavailable'].includes(state.state);
    const presentation = entityPresentation(entity, state, this.selected.marker);
    const deviceClass = this.selected.opening?.entity === entity ? 'opening' : presentation.deviceClass;
    const label = this._stateLabel(entity, state, deviceClass);
    if (this.config.read_only) {
      drawer.innerHTML = `${close}<h2>${esc(this._name(entity))}</h2><div class="status" data-status="${esc(entity)}">${esc(label)}</div><p>Device controls are available on the dashboard after applying the draft.</p>`;
      return;
    }
    if (domain === 'light') {
      const existing = drawer.querySelector('.native-light-host');
      if (existing?.dataset.entity === entity) {
        const control = existing.querySelector('more-info-light');
        if (control) {
          control.hass = this._hass;
          control.stateObj = state;
        }
        drawer.querySelector('.status').textContent = this._stateLabel(entity, state);
        return;
      }
      drawer.innerHTML = `${close}<h2>${esc(this._name(entity))}</h2><div class="status" data-status="${esc(entity)}">${esc(this._stateLabel(entity, state))}</div><div class="native-light-host" data-entity="${esc(entity)}"><p class="native-loading">Loading light controls…</p></div><button class="action secondary" data-action="more-info">Open in Home Assistant</button>`;
      this._mountNativeLight(entity, drawer.querySelector('.native-light-host'));
      return;
    }
    let controls = '';
    if (domain === 'light') {
      controls = `<button class="action" data-service="toggle" ${!known || this.busy ? 'disabled' : ''}>${icon('light')}${state?.state === 'on' ? 'Turn off' : 'Turn on'}</button>`;
      const modes = attrs.supported_color_modes || [];
      if (modes.some((m) => m !== 'onoff') || Number.isFinite(attrs.brightness))
        controls += `<label class="range-label">Brightness <span>${Math.round(((attrs.brightness ?? 255) / 255) * 100)} %</span></label><input type="range" min="1" max="100" value="${Math.round(((attrs.brightness ?? 255) / 255) * 100)}" data-control="brightness" aria-label="Brightness" ${!known ? 'disabled' : ''}>`;
      if (modes.some((m) => ['rgb', 'rgbw', 'rgbww', 'hs', 'xy'].includes(m)))
        controls += `<label class="range-label">Light color</label><input type="color" data-control="color" value="${lightState(state).color}" aria-label="Light color" ${!known ? 'disabled' : ''}>`;
    } else if (domain === 'cover') {
      const supported = Number(attrs.supported_features) || 0;
      controls = `<div class="actions">${[
        ['open_cover', 'up', 1, 'Open'],
        ['stop_cover', 'stop', 8, 'Stop'],
        ['close_cover', 'down', 2, 'Close'],
      ]
        .map(
          ([service, svg, bit, label]) =>
            `<button class="action secondary" data-service="${service}" aria-label="${label}" title="${label}" ${!known || this.busy || !(supported & bit) ? 'disabled' : ''}>${icon(svg)}</button>`,
        )
        .join('')}</div>`;
      const cover = coverState(state),
        features = coverFeatures(state);
      if (supported & 4) {
        const position = cover.position;
        controls += `<label class="range-label">Opening <span>${position === null ? 'Unknown' : Math.round(position) + ' %'}</span></label><input type="range" min="0" max="100" value="${position ?? 50}" data-control="position" aria-label="Cover position" ${!known ? 'disabled' : ''}>`;
        // Quick stages: closed, quarter, half, three quarters and open.
        controls += `<div class="cover-stages" role="group" aria-label="Stages">${[0, 25, 50, 75, 100]
          .map(
            (stage) =>
              `<button class="action secondary${position !== null && Math.round(position) === stage ? ' active' : ''}" data-cover-position="${stage}" aria-label="Set to ${stage} %" title="Set to ${stage} %" ${!known || this.busy ? 'disabled' : ''}>${stage} %</button>`,
          )
          .join('')}</div>`;
      }
      // Slats of a venetian blind: open, stop and close them, and their angle.
      if (features.openTilt || features.closeTilt || features.stopTilt)
        controls += `<div class="section-title cover-slats-title">Slats</div><div class="actions tilt-actions">${[
          ['open_cover_tilt', 'up', features.openTilt, 'Open slats'],
          ['stop_cover_tilt', 'stop', features.stopTilt, 'Stop slats'],
          ['close_cover_tilt', 'down', features.closeTilt, 'Close slats'],
        ]
          .map(
            ([service, svg, ok, label]) =>
              `<button class="action secondary" data-service="${service}" aria-label="${label}" title="${label}" ${!known || this.busy || !ok ? 'disabled' : ''}>${icon(svg)}<span class="tilt-mark" aria-hidden="true"></span></button>`,
          )
          .join('')}</div>`;
      if (features.setTilt)
        controls += `<label class="range-label">Slat angle <span>${cover.tilt === null ? 'Unknown' : Math.round(cover.tilt) + ' %'}</span></label><input type="range" min="0" max="100" value="${cover.tilt ?? 50}" data-control="tilt" aria-label="Slat angle" ${!known ? 'disabled' : ''}>`;
      else if (cover.tilt !== null)
        controls += `<p class="cover-tilt">Slat angle ${Math.round(cover.tilt)} %</p>`;
    } else if (domain === 'climate') {
      const temp = attrs.temperature;
      if (Number.isFinite(temp))
        controls = `<label class="range-label">Target temperature <span>${temp.toLocaleString(numberLocale(this.locale))} °C</span></label><input type="range" min="${esc(attrs.min_temp ?? 5)}" max="${esc(attrs.max_temp ?? 30)}" step="${esc(attrs.target_temp_step ?? 0.5)}" value="${temp}" data-control="temperature" aria-label="Target temperature" ${!known ? 'disabled' : ''}>`;
      if (Array.isArray(attrs.hvac_modes) && attrs.hvac_modes.length)
        controls += `<label class="range-label">Mode</label><select data-control="hvac" aria-label="Operating mode">${attrs.hvac_modes.map((m) => `<option value="${esc(m)}" ${m === state?.state ? 'selected' : ''}>${esc({ auto: 'Auto', heat: 'Heating', off: 'Off', cool: 'Cooling' }[m] || m)}</option>`).join('')}</select>`;
    } else if (domain === 'switch')
      controls = `<button class="action" data-service="toggle" ${!known || this.busy ? 'disabled' : ''}>${icon(this._isGarageSwitch(entity) ? 'garage' : 'switch')}${this._isGarageSwitch(entity) ? 'Operate garage door' : state?.state === 'on' ? 'Turn off' : 'Turn on'}</button>`;
    if (domain === 'binary_sensor' && (this.selected.opening?.entity === entity ||
        presentation.kind === 'contact'))
      controls = '<p>Opening state reported by the linked contact</p>';
    const related = this.selected.opening
      ? openingCovers(this.selected.opening)
          .map((c) => c.entity)
          .filter((id) => id !== entity)
      : [];
    if (related.length)
      controls += `<div class="section-title">Shades</div>${related.map((id) => `<button class="entity-row" data-entity="${esc(id)}">${icon('cover')}<span><strong>${esc(this._name(id))}</strong><small>${esc(this._stateLabel(id, this._states()[id]))}</small></span></button>`).join('')}`;
    drawer.innerHTML = `${close}<h2>${esc(this._name(entity))}</h2><div class="status" data-status="${esc(entity)}">${esc(label)}</div><div class="${this.busy ? 'busy' : ''}">${controls}</div><div class="section-title">In Home Assistant</div><button class="action secondary" data-action="more-info">Open details</button>`;
  }
  async _call(domain, service, data) {
    if (this.busy || this.config.read_only) return;
    if (!this._hass?.callService) {
      this._error('Home Assistant is disconnected.');
      return;
    }
    this.busy = true;
    this._renderDrawer();
    try {
      await this._hass.callService(domain, service, data);
      this._clearError();
    } catch (error) {
      this._error('Action failed: ' + (error.message || String(error)));
    } finally {
      this.busy = false;
      this._renderDrawer();
    }
  }
  _moreInfo(entity) {
    if (entity && !this.config.read_only)
      this.dispatchEvent(
        new CustomEvent('hass-more-info', {
          detail: { entityId: entity },
          bubbles: true,
          composed: true,
        }),
      );
  }
  hotspotGesture(button, gesture) {
    const item = this.overlayItems?.[Number(button.dataset.hotspot)];
    if (!item) return;
    const visible = this._outdoorView() ? [item] : this._hotspotEntries(item),
      entries = visible.length ? visible : item.entries || [item];
    const entry = entries[0],
      domain = entry.entity.split('.')[0];
    const group = entries.length === 1 && ['light', 'switch'].includes(domain) ? domain : 'device';
    const fallback = group === 'light' && gesture === 'tap' ? 'toggle' : 'details';
    const action = this.config.read_only
      ? 'details'
      : this.config[group + '_' + gesture + '_action'] || fallback;
    if (action === 'none') return;
    if (action === 'toggle' && group !== 'device') {
      const state = this._states()[entry.entity]?.state;
      if (!['on', 'off'].includes(state)) return;
      if (
        this._isGarageSwitch(entry.entity) &&
        !window.confirm(this._text('Operate the garage door now?'))
      )
        return;
      this._call(domain, 'toggle', { entity_id: entry.entity });
      return;
    }
    if (action === 'more-info' && entries.length === 1) {
      this._moreInfo(entry.entity);
      return;
    }
    if (entries.length > 1) {
      this.selected = { kind: 'controls', item, entries };
      this._renderDrawer();
    } else this._selectEntity(entry.entity, { opening: entry.opening, marker: entry.marker });
  }
  startHotspotPress(event) {
    const button = event.target.closest('button[data-hotspot]');
    if (!button || !event.isPrimary || event.button !== 0 || this.config.read_only) return;
    this.stopHotspotPress();
    this.suppressedHotspot = null;
    button.setPointerCapture?.(event.pointerId);
    const press = { button, id: event.pointerId, x: event.clientX, y: event.clientY };
    press.timer = setTimeout(() => {
      if (this.hotspotPress !== press || !button.isConnected) return;
      this.suppressedHotspot = button;
      this.hotspotGesture(button, 'hold');
    }, 500);
    this.hotspotPress = press;
  }
  stopHotspotPress(event) {
    const press = this.hotspotPress;
    if (!press || (event && press.id !== event.pointerId)) return;
    clearTimeout(press.timer);
    this.hotspotPress = null;
  }
  moveHotspotPress(event) {
    const press = this.hotspotPress;
    if (
      press?.id === event.pointerId &&
      Math.hypot(press.x - event.clientX, press.y - event.clientY) > 10
    ) {
      this.suppressedHotspot = press.button;
      this.stopHotspotPress(event);
    }
  }
  _click(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (!this.viewer) return;
    if (button.dataset.lightMode) {
      this.viewer.setLighting({
        mode: button.dataset.lightMode,
        hour: this.viewer.lightingSettings?.hour ?? 12,
      });
      this._refreshStateUI();
      return;
    }
    if (button.dataset.floorMode) {
      this.viewer.floorView = this.floorView = button.dataset.floorMode;
      this._setFloor(this.floorId, false);
      return;
    }
    if (button.dataset.findEntity) {
      this._focusDevice(button.dataset.findEntity, button.dataset.findFloor);
      return;
    }
    if (button.dataset.jumpEntity) {
      this._jumpToCheckTarget(button.dataset.jumpEntity, button.dataset.jumpFloor);
      return;
    }
    if (button.dataset.areaFocus !== undefined) {
      this._focusArea(this._areas?.[Number(button.dataset.areaFocus)]);
      return;
    }
    if (button.dataset.floor) {
      this._setFloor(button.dataset.floor);
      return;
    }
    if (button.dataset.room) {
      this._openRoom(button.dataset.room);
      return;
    }
    if (button.dataset.summary) {
      this.focus({ preventScroll: true });
      this.selected = { kind: 'overview', list: button.dataset.summary };
      this._renderDrawer();
      if (button.dataset.summary === 'events') this._loadCheckHistory();
      return;
    }
    if (button.hasAttribute('data-hotspot')) {
      if (event.detail && this.suppressedHotspot === button) {
        this.suppressedHotspot = null;
        return;
      }
      this.hotspotGesture(button, 'tap');
      return;
    }
    if (button.dataset.entity) {
      const entity = button.dataset.entity,
        opening = this.model.floors
          .flatMap((f) => f.openings)
          .find((o) => o.entity === entity || openingCovers(o).some((c) => c.entity === entity));
      this._selectEntity(entity, { opening });
      return;
    }
    if (button.dataset.filter) {
      const key = button.dataset.filter;
      if (matchMedia('(max-width:650px)').matches)
        this.filters = this.filters.has(key) ? new Set() : new Set([key]);
      else this.filters.has(key) ? this.filters.delete(key) : this.filters.add(key);
      const selected = this.overlayItems?.find((i) =>
        (i.entries || [i]).some((entry) => entry.entity === this.selected?.entity),
      );
      if (
        selected &&
        !this._hotspotEntries(selected).some((entry) => entry.entity === this.selected?.entity)
      ) {
        this.selected = null;
        this._renderDrawer();
      }
      if (this.selected?.kind === 'controls') {
        this.selected = null;
        this._renderDrawer();
      }
      this._renderFilters();
      this._refreshStateUI();
      this._positionOverlay();
      return;
    }
    if (button.dataset.coverPosition !== undefined) {
      const entity = this.selected?.entity;
      if (!entity) return;
      this._call('cover', 'set_cover_position', {
        entity_id: entity,
        position: Number(button.dataset.coverPosition),
      });
      return;
    }
    if (button.dataset.service) {
      const entity = this.selected?.entity;
      if (!entity) return;
      if (this._isGarageSwitch(entity) && !window.confirm('Operate the garage door now?')) return;
      this._call(entity.split('.')[0], button.dataset.service, { entity_id: entity });
      return;
    }
    switch (button.dataset.action) {
      case 'floor-rooms':
        if (this.selected?.kind === 'floor-rooms') this._closeFloorRooms();
        else this._openFloorRooms();
        break;
      case 'floor-view-reset':
        this._resetFloorView();
        break;
      case 'find-device':
        this.selected = { kind: 'finder' };
        this._renderDrawer();
        this.$('.device-query')?.focus();
        break;
      case 'reset':
        this._resetFocus();
        break;
      case 'top':
        this.viewer?.resetCamera(true);
        break;
      case 'save-view':
        this._saveStartView();
        break;
      case 'clear-view':
        this._saveStartView(true);
        break;
      case 'labels':
        this.showLabels = !this.showLabels;
        button.classList.toggle('active', this.showLabels);
        this._positionOverlay();
        break;
      case 'close':
        this.selected = null;
        this._renderDrawer();
        break;
      case 'about':
        this.selected = { kind: 'about' };
        this._renderDrawer();
        break;
      case 'garden':
        this.selected = { kind: 'site' };
        this._renderDrawer();
        break;
      case 'lighting':
        this.selected = { kind: 'lighting' };
        this._renderDrawer();
        break;
      case 'weather': {
        const marker =
          this._weatherMarker() ||
          this.model.floors
            .flatMap((floor) => floor.markers)
            .find((item) => item.kind === 'weather');
        this.selected = marker ? { kind: 'entity', marker } : { kind: 'weather' };
        this._renderDrawer();
        break;
      }
      case 'more-info':
        this._moreInfo(this.selected?.entity);
        break;
    }
  }
  _change(event) {
    const input = event.target,
      control = input.dataset.control,
      entity = this.selected?.entity;
    if (input.dataset.floorViewItem) {
      this._setFloorViewItem(input.dataset.floorViewItem, input.checked);
      return;
    }
    if (control === 'daylight-hour') {
      this.viewer.setLighting({ mode: 'time', hour: Number(input.value) });
      this._refreshStateUI();
      this._renderDrawer();
      return;
    }
    if (!control || !entity) return;
    if (control === 'brightness')
      this._call('light', 'turn_on', { entity_id: entity, brightness_pct: Number(input.value) });
    else if (control === 'color') {
      const value = input.value;
      this._call('light', 'turn_on', {
        entity_id: entity,
        rgb_color: [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)),
      });
    } else if (control === 'position')
      this._call('cover', 'set_cover_position', {
        entity_id: entity,
        position: Number(input.value),
      });
    else if (control === 'tilt')
      this._call('cover', 'set_cover_tilt_position', {
        entity_id: entity,
        tilt_position: Number(input.value),
      });
    else if (control === 'temperature')
      this._call('climate', 'set_temperature', {
        entity_id: entity,
        temperature: Number(input.value),
      });
    else if (control === 'hvac')
      this._call('climate', 'set_hvac_mode', { entity_id: entity, hvac_mode: input.value });
  }
  _error(message) {
    const el = this.$?.('.banner');
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  }
  _clearError() {
    const el = this.$?.('.banner');
    if (el) el.hidden = true;
  }
}
if (!customElements.get('dimensional-home-card-core'))
  customElements.define('dimensional-home-card-core', DimensionalHomeView);
window.customCards = window.customCards || [];

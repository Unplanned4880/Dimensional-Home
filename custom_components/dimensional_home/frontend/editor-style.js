export const style = `
:host {
  display: block;
  color: #edf3f6;
  background: #101a22;
  --mint: #a9bfff;
  --muted: #a4b7c3;
  --line: #8eafb329;
  font:
    14px system-ui,
    sans-serif;
}
* {
  box-sizing: border-box;
}
[hidden] {
  display: none !important;
}
main {
  height: 100vh;
  height: 100dvh;
  min-height: 420px;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  overflow: hidden;
}
header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 17px;
  background: linear-gradient(120deg, #1b2a34, #131e26 68%);
  border-bottom: 1px solid var(--line);
}
.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: max-content;
}
.brand b {
  font-size: 17px;
  letter-spacing: -0.25px;
}
.brand small {
  display: block;
  margin-top: 2px;
}
.mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  color: var(--mint);
  background: #283351;
  border: 1px solid #a9bfff30;
  font-size: 21px;
}
nav,
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
button,
input,
select {
  font: inherit;
  color: inherit;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #1a2933;
  padding: 7px 10px;
  min-height: 34px;
}
button {
  cursor: pointer;
}
button:hover {
  background: #2a404b;
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
button[aria-pressed="true"] {
  color: var(--mint);
  background: #273352;
  border-color: #a9bfff70;
}
button.primary {
  background: var(--mint);
  color: #141e34;
  font-weight: 650;
  border-color: var(--mint);
}
button.danger {
  color: #ff9fa8;
}
:focus-visible {
  outline: 2px solid var(--mint);
  outline-offset: 2px;
}
.workspace {
  display: grid;
  grid-template-columns: var(--project-width, 214px) minmax(0, 1fr) var(--properties-width, 230px);
  min-height: 0;
}
.workspace.project-sidebar-hidden {
  --project-width: 0px;
}
.workspace.properties-sidebar-hidden {
  --properties-width: 0px;
}
aside {
  padding: 14px 12px;
  overflow: auto;
  background: #14212a;
}
aside:first-child {
  grid-column: 1;
  border-right: 1px solid var(--line);
}
aside:last-child {
  grid-column: 3;
  border-left: 1px solid var(--line);
}
.reference-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.reference-fields input {
  min-width: 0;
}
h2 {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 1.8px;
  color: var(--muted);
  margin: 8px 0 10px;
}
.file-dialog {
  width: min(530px, 95vw);
}
.file-dialog input {
  width: 100%;
}
.make-default {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 14px;
}
.make-default input {
  width: auto;
  min-height: 0;
}
.floor-heading {
  padding-top: 9px;
  border-top: 1px solid var(--line);
}
section + section {
  margin-top: 22px;
}
.layer {
  display: grid;
  grid-template-columns: 1fr auto auto;
  gap: 4px;
  align-items: center;
  padding: 4px 0;
  font-size: 12px;
}
.layer button {
  padding: 5px 6px;
  font-size: 11px;
}
label {
  display: grid;
  gap: 5px;
  color: var(--muted);
  font-size: 12px;
}
label input,
label select {
  color: #edf3f6;
  width: 100%;
}
input[type="color"] {
  padding: 3px;
  height: 34px;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.wide {
  grid-column: 1/-1;
}
.stack {
  display: grid;
  gap: 8px;
}
.catalog-list {
  display: grid;
  gap: 5px;
  max-height: 32vh;
  overflow: auto;
}
.catalog-list button {
  text-align: left;
  font-size: 12px;
  display: grid;
  grid-template-columns: 34px 1fr;
  gap: 7px;
  align-items: center;
  padding: 5px 7px;
}
.catalog-list img,
.catalog-icon {
  width: 34px;
  height: 32px;
  object-fit: contain;
  background: #0e1b23;
  border-radius: 5px;
  display: grid;
  place-items: center;
}
.catalog-list button small {
  display: block;
  font-size: 10px;
  margin-top: 2px;
}
.studio {
  grid-column: 2;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  background: #121d25;
  min-width: 0;
  min-height: 0;
}
.tools {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-bottom: 1px solid var(--line);
  background: #172630;
  flex-wrap: wrap;
}
.tools button {
  padding: 5px 9px;
  font-size: 12px;
}
.views {
  display: grid;
  grid-template-columns: minmax(0, var(--plan-share, 50fr)) 12px minmax(0, var(--scene-share, 50fr));
  min-height: 0;
}
.views[data-view="plan"],
.views[data-view="scene"] {
  grid-template-columns: minmax(0, 1fr);
}
.view {
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.split-resize {
  position: relative;
  cursor: col-resize;
  touch-action: none;
  background: #172630;
  border-inline: 1px solid var(--line);
  display: grid;
  place-items: center;
}
.split-resize::before {
  content: '';
  width: 3px;
  height: 34px;
  border-radius: 4px;
  background: #8296a8;
}
.split-resize:hover::before,
.split-resize:focus-visible::before {
  background: var(--mint);
}
.split-resize:focus-visible {
  outline-offset: -2px;
  z-index: 2;
}
.view-label {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 1;
  padding: 4px 8px;
  border: 1px solid var(--line);
  border-radius: 6px;
  background: #172833dd;
  color: var(--muted);
  font-size: 11px;
  pointer-events: none;
}
.sun-compass {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 1;
  width: 92px;
  height: 92px;
  padding: 0;
  border-radius: 50%;
  background: #152631ed;
  cursor: crosshair;
}
.sun-compass svg {
  display: block;
  width: 100%;
  height: 100%;
}
.sun-compass-ring {
  fill: none;
  stroke: #8296a8;
}
.sun-compass-arrow,
.sun-compass-north {
  fill: var(--mint);
}
.sun-compass-north {
  text-anchor: middle;
  dominant-baseline: central;
  font-size: 12px;
  font-weight: 700;
}
.sun-compass-center {
  fill: #8296a8;
}
.sun-compass-point {
  fill: #ffca77;
  stroke: #152631;
  stroke-width: 1.5;
}
.sun-compass-night .sun-compass-point {
  fill: #849ecb;
}
.sun-path-arc {
  fill: none;
  stroke: #ffca77;
  stroke-width: 1.5;
  stroke-dasharray: 3 3;
  visibility: hidden;
}
.sun-compass-preview .sun-path-arc {
  visibility: visible;
}
.sun-preview-label {
  display: flex;
  align-items: center;
  gap: 7px;
}
.sun-preview-label input {
  margin: 0;
  width: auto;
  min-height: auto;
  accent-color: var(--mint);
}
.sun-preview-time {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 5px;
}
.sun-preview-time input,
.sun-preview-time .note {
  grid-column: 1 / -1;
}
.sun-preview-time input {
  width: 100%;
  min-width: 0;
  min-height: 24px;
  padding: 0;
  accent-color: var(--mint);
}
svg.plan,
.scene,
.scene canvas {
  display: block;
  width: 100%;
  height: 100%;
  touch-action: none;
}
.tool-picker {
  z-index: 4;
}
.tool-picker summary,
.sidebar-details summary {
  cursor: pointer;
  color: #e3eaff;
}
.tool-picker summary {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 32px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #203248;
  list-style: none;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 620;
}
.tool-picker[open] summary,
.tool-picker.placement-active summary,
.tool-picker summary:hover {
  border-color: #a9bfff70;
  background: #273352;
}
.tool-add-icon {
  color: var(--mint);
  font-size: 17px;
  line-height: 18px;
}
.tool-chevron {
  color: var(--muted);
}
.tool-picker summary::-webkit-details-marker {
  display: none;
}
.tool-menu {
  position: absolute;
  z-index: 5;
  left: 0;
  right: auto;
  top: calc(100% + 7px);
  width: min(370px, calc(100vw - 22px));
  max-height: min(68vh, 538px);
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  background: #182631;
  border: 1px solid #657b944f;
  border-radius: 14px;
  box-shadow: 0 15px 34px #101923b5;
}
.tool-search-bar {
  position: sticky;
  z-index: 1;
  top: 0;
  padding: 10px;
  background: #182631;
  border-bottom: 1px solid var(--line);
}
.tool-search-bar input {
  box-sizing: border-box;
  width: 100%;
  min-height: 34px;
  padding: 5px 10px;
  font-size: 13px;
  background: #121e29;
}
.tool-sections {
  padding: 4px 10px 10px;
}
.tool-menu h2 {
  margin: 10px 3px 5px;
  font-size: 10px;
  letter-spacing: .12em;
}
.tool-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
}
.tool-options button {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  text-align: left;
  line-height: 1.2;
}
.tool-options button:hover {
  background: #263951;
}
.tool-icon {
  flex: 0 0 21px;
  width: 21px;
  height: 21px;
  display: grid;
  place-items: center;
  border-radius: 5px;
  background: #26374a;
  color: var(--mint);
  font-size: 14px;
}
.tool-empty {
  margin: 9px 2px 4px;
}
.outdoor-segment {
  stroke: #89accc;
  stroke-width: 0.12;
  cursor: move;
  stroke-linecap: round;
}
.outdoor-segment.retaining {
  stroke: #b29e83;
}
.outdoor-object {
  fill: #749762;
  stroke: #d0dfc9;
  stroke-width: 0.035;
  cursor: move;
}
.outdoor-object.pv,
.outdoor-object.thermal,
.outdoor-object.collector {
  fill: #48699a;
  stroke: #b6cefc;
}
.catalog-dialog .catalog-list button {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 5px;
  min-height: 130px;
}
.catalog-dialog .catalog-list img,
.catalog-dialog .catalog-list .catalog-icon {
  width: 100%;
  height: 94px;
}
.catalog-dialog .catalog-list .catalog-icon {
  font-size: 32px;
}
.catalog-dialog[open] {
  width: min(920px, 95vw);
}
.sidebar-details {
  border-top: 1px solid var(--line);
  padding-top: 12px;
  margin-top: 18px;
}
.sidebar-details summary {
  font-size: 12px;
  font-weight: 600;
}
.sidebar-details[open] summary {
  margin-bottom: 10px;
}
.project-history .stack {
  margin-top: 10px;
}
.project-history button {
  text-align: left;
}
.room-tools select {
  min-height: 30px;
  padding: 4px 6px;
}
.wall-options {
  min-width: 85px;
}
.wall-options select {
  min-height: 30px;
  padding: 4px 6px;
}
.view-controls {
  gap: 4px;
}
.floor-picker {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-right: 3px;
}
.floor-picker select {
  max-width: min(180px, 40vw);
  min-height: 29px;
  padding: 4px 7px;
}
.tools button[aria-expanded="true"] {
  color: var(--mint);
  border-color: #a9bfff55;
}
.view:first-child {
  background: #15232d;
}
.view:last-child {
  background: radial-gradient(ellipse at 47% 38%, #293c46, #121c25 72%);
}
.plan text {
  font-size: 0.19px;
  text-anchor: middle;
  fill: #d7e9ee;
  pointer-events: none;
  paint-order: stroke;
  stroke: #15232d;
  stroke-width: 0.045;
}
.plan .measure {
  fill: #a8c5cf;
  font-size: 0.15px;
}
.room {
  fill: #647eb93a;
  stroke: #91a9ef99;
  stroke-width: 0.025;
}
.plan[data-tool='select'] .room-label {
  pointer-events: visiblePainted;
}
.plan[data-rooms-unlocked][data-tool='select'] :is(.room, .room-label) {
  cursor: grab;
}
.plan[data-rooms-unlocked][data-tool='select'] :is(.room, .room-label):active {
  cursor: grabbing;
}
.wall {
  stroke: #bec9cd;
  stroke-width: 0.13;
  stroke-linecap: round;
  cursor: pointer;
}
.plan .glass-wall {
  stroke: #7de2ee;
  stroke-dasharray: 0.23 0.09;
}
.opening {
  stroke: #65b8ff;
  stroke-width: 0.11;
  stroke-linecap: round;
  cursor: pointer;
}
.stair {
  fill: #b69aff50;
  stroke: #b69aff;
  stroke-width: 0.03;
}
.step {
  stroke: #b69aff99;
  stroke-width: 0.022;
  pointer-events: none;
}
.furniture {
  fill: #a0aee437;
  stroke: #ffc56c;
  stroke-width: 0.032;
}
.device {
  fill: #a9bfff;
  stroke: #122832;
  stroke-width: 0.03;
}
.plan .selected {
  stroke: #c9d5ff;
  filter: drop-shadow(0 0 3px #9aacff88);
}
.snap-mark circle {
  fill: #182531;
  stroke: #aee8ff;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
/* Name and shortcut placement for the dashboard card. */
.plan[data-tool='select'] :is(.name-pin, .floor-badge circle) {
  cursor: move;
}
.name-pin {
  fill: #ffcf6e;
  stroke: #273552;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.plan .name-handle {
  fill: #ffe3a3;
  text-decoration: underline dotted;
}
.plan .hidden-name {
  opacity: 0.45;
  font-style: italic;
}
.floor-badge circle {
  fill: #22314dd9;
  stroke: #a9bfff;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.plan .floor-badge text {
  font-size: 0.22px;
  font-weight: 700;
}
.edge-handle {
  fill: #ffffff;
  stroke: #273552;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
.room-handle {
  fill: #a9bfff;
  stroke: #273552;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.floor-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
label.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
}
label.toggle input {
  width: auto;
  min-height: 0;
}
.handle {
  fill: var(--mint);
  stroke: #101a22;
  stroke-width: 0.035;
  cursor: move;
}
.area-tools {
  display: flex;
  gap: 8px;
  align-items: end;
}
.area-tools select {
  min-height: 30px;
  padding: 4px 6px;
}
.entity-picker {
  display: grid;
  gap: 5px;
  min-width: 0;
}
.entity-results {
  max-height: 185px;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: 9px;
  background: #172534;
  padding: 4px;
}
.entity-results[hidden] {
  display: none;
}
.entity-results button {
  display: grid;
  width: 100%;
  text-align: left;
  gap: 2px;
  border: 0;
  background: transparent;
  padding: 7px 9px;
}
.entity-results button:hover,
.entity-results button[data-active] {
  background: #334666;
}
.entity-results small {
  overflow-wrap: anywhere;
}
.entity-results > span {
  display: block;
  padding: 7px 9px;
  color: var(--muted);
}
.roof-plan {
  fill: #9dafff31;
  stroke: #b4caff;
  stroke-width: 0.06;
  cursor: move;
}
.roof-ridge {
  stroke: #d6deff;
  stroke-width: 0.04;
  stroke-dasharray: 0.16 0.12;
  pointer-events: none;
}
.roof-handle {
  fill: #c3ceff;
  cursor: nwse-resize;
}
.area-handle {
  fill: #a9bfff;
  stroke: #273552;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.outdoor-area,
.indoor-area {
  cursor: move;
}
.tool-row {
  position: relative;
  z-index: 5;
  gap: 6px;
}
.catalog-dialog {
  width: min(660px, 95vw);
}
.catalog-dialog .catalog-list {
  max-height: 60dvh;
  grid-template-columns: repeat(auto-fill, minmax(145px, 1fr));
}
.outdoor-area {
  fill: #a987594f;
  stroke: #d1a471;
  stroke-width: 0.045;
}
.indoor-area {
  fill: #b69aff30;
  stroke: #b69aff;
  stroke-width: 0.045;
  stroke-dasharray: 0.12 0.08;
}
.drag-preview,
.drag-preview > * {
  filter: brightness(1.25);
}
.guide.measure-guide line {
  stroke: #ffcf84;
  stroke-dasharray: none;
  stroke-width: 0.04;
}
.guide.measure-guide text {
  fill: #ffe0a9;
}
.guide polygon,
.guide line,
.guide circle {
  fill: #a9bfff32;
  stroke: var(--mint);
  stroke-width: 0.035;
  stroke-dasharray: 0.1 0.06;
}
footer {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  align-items: center;
  padding: 8px 13px;
  background: #172630;
  border-top: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}
.status[data-error="true"] {
  color: #ffabb2;
}
small,
.muted {
  color: var(--muted);
}
.note {
  font-size: 12px;
  line-height: 1.5;
  color: var(--muted);
  margin: 0;
}
dialog {
  color: #edf3f6;
  background: #15232d;
  border: 1px solid var(--line);
  border-radius: 16px;
  width: min(1120px, 95vw);
  max-height: 93dvh;
  padding: 12px;
}
.wall-dialog {
  width: min(640px, 95vw);
}
.elevation-diagram {
  display: block;
  width: 100%;
  height: clamp(155px, 32dvh, 280px);
  background: #101d27;
  border: 1px solid var(--line);
  border-radius: 10px;
}
.elevation-wall {
  fill: #647eb936;
  stroke: #9bacdd;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  cursor: crosshair;
}
.elevation-opening {
  fill: #65b8ff50;
  stroke: #65b8ff;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
  cursor: pointer;
}
.elevation-opening:is(.selected, :focus-visible) {
  fill: #a9bfff75;
  stroke: #eef2ff;
}
.elevation-dimension {
  stroke: #a9bfff;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
  pointer-events: none;
}
.elevation-diagram text {
  fill: #c6d4e1;
  font-size: 0.16px;
  text-anchor: middle;
  pointer-events: none;
}
.elevation-split {
  align-items: end;
  border-top: 1px solid var(--line);
  padding-top: 8px;
}
.operation-error {
  color: #ffabb2;
}
dialog::backdrop {
  background: #080e15cb;
}
.preview-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  padding: 0 4px 10px;
}
.preview-body {
  overflow: auto;
}
.setup-floor,
.device-review-group {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
}
.setup-floor > strong {
  display: block;
  margin-bottom: 6px;
}
.setup-room {
  border-top: 1px solid var(--line);
  padding-block: 8px;
}
.setup-room summary,
.device-review-group summary {
  cursor: pointer;
  padding-block: 5px;
}
.setup-room details {
  margin-top: 5px;
}
.device-review-dialog {
  width: min(660px, calc(100% - 24px));
}
.device-review-counts {
  display: flex;
  gap: 8px;
  margin: 0;
}
.device-review-counts > div {
  flex: 1;
  border: 1px solid var(--line);
  padding: 8px;
  border-radius: 8px;
}
.device-review-counts dd {
  margin: 4px 0 0;
  font-size: 1.15rem;
  font-weight: 650;
}
.device-review-group summary small {
  margin-inline-start: 8px;
}
.device-review-group h3 {
  margin: 12px 0 4px;
  color: var(--muted);
  font-size: 12px;
}
.device-review-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-block: 5px;
}
.device-review-row small {
  display: block;
  overflow-wrap: anywhere;
}
@media (max-width: 900px) {
  .workspace {
    grid-template-columns: var(--project-width, 168px) minmax(0, 1fr) var(--properties-width, 182px);
  }
  header {
    flex-wrap: wrap;
  }
  .views[data-view="split"] {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(0, var(--plan-share, 50fr)) 12px minmax(0, var(--scene-share, 50fr));
  }
  .split-resize {
    cursor: row-resize;
    border-inline: 0;
    border-block: 1px solid var(--line);
  }
  .split-resize::before {
    width: 34px;
    height: 3px;
  }
}
@media (max-width: 650px) {
  main {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }
  .workspace {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
  }
  .studio {
    grid-column: 1;
    grid-row: 1;
    min-height: max(440px, 60dvh);
  }
  .workspace aside {
    grid-column: 1;
    border: 0;
    border-top: 1px solid var(--line);
  }
  .workspace aside:first-child {
    grid-row: 2;
  }
  .workspace aside:last-child {
    grid-row: 3;
  }
  .catalog-list {
    max-height: 180px;
  }
  .brand {
    min-width: 0;
  }
  footer {
    position: sticky;
    bottom: 0;
    z-index: 3;
  }
}
/* Usability */
.inspector-group {
  display: grid;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.inspector-group h3,
.inspector-help h3,
.floor-subheading {
  margin: 0;
  font-size: 12px;
  font-weight: 650;
  color: #dce6ec;
}
.inspector-group .fields > button {
  white-space: normal;
}
.floor-subheading {
  margin-top: 6px;
  padding-top: 10px;
  border-top: 1px solid var(--line);
}
.inspector-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.inspector-danger,
.floor-danger {
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px dashed #ff9fa840;
}
.inspector-danger button {
  width: 100%;
}
.inspector-help {
  gap: 10px;
}
.inspector-tips {
  display: grid;
  gap: 6px;
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.45;
  color: var(--muted);
}
.inspector-tool {
  display: grid;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
  background: #a9bfff12;
}
.inspector-locked {
  color: #ffd27a;
}
.inspector-keys {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 5px 10px;
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
}
.inspector-keys dt {
  font-weight: 650;
  color: #dce6ec;
  white-space: nowrap;
}
.inspector-keys dd {
  margin: 0;
  color: var(--muted);
}
`;

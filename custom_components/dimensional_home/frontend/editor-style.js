export const style = `
:host {
  display: block;
  color: #edf3f6;
  background: #101a22;
  color-scheme: dark;
  /* Palette: surfaces from back to front, text tiers and the accent. */
  --bg: #101a22;
  --surface: #14212a;
  --surface-2: #172630;
  --surface-3: #182833;
  --raised: #1f303c;
  --raised-hover: #29404e;
  --field: #0f1a22;
  --text: #edf3f6;
  --text-2: #c3d0d9;
  --muted: #a4b7c3;
  --note: #9aaebb;
  --heading: #b7c6f0;
  --mint: #a9bfff;
  --accent-strong: #c4d2ff;
  --accent-soft: #2a3858;
  --accent-soft-hover: #33446a;
  --accent-line: #a9bfff73;
  --on-accent: #141e34;
  --line: #8eafb329;
  --line-strong: #8eafb347;
  --danger: #ffa3ab;
  --danger-soft: #ff8f9a14;
  --danger-line: #ff8f9a59;
  --radius: 8px;
  --radius-sm: 6px;
  --radius-lg: 14px;
  --control-h: 34px;
  --control-h-sm: 32px;
  --shadow-pop: 0 18px 44px #050b10b8, 0 2px 8px #050b1066;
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
  grid-template-columns: minmax(0, 1fr);
  overflow: hidden;
}
header {
  position: relative;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 16px;
  background: linear-gradient(120deg, #1b2a34, #131e26 68%);
  border-bottom: 1px solid var(--line);
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: max-content;
}
.brand b {
  font-size: 16px;
  font-weight: 650;
  letter-spacing: -0.2px;
}
.brand small {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
}
.brand > button {
  width: 36px;
  padding: 0;
  font-size: 16px;
  background: transparent;
  border-color: transparent;
  color: var(--text-2);
}
.mark {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 11px;
  color: var(--mint);
  background: linear-gradient(145deg, #2e3b5e, #232d48);
  border: 1px solid #a9bfff38;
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
  border-radius: var(--radius);
  background: var(--raised);
  padding: 7px 10px;
  min-height: var(--control-h);
}
input,
select {
  background: var(--field);
  border-color: var(--line-strong);
}
input::placeholder {
  color: #8193a0;
}
input[type="checkbox"],
input[type="radio"],
input[type="range"] {
  accent-color: var(--mint);
}
input[type="range"] {
  background: transparent;
  border: 0;
}
input[type="file"] {
  padding: 6px;
  color: var(--muted);
}
input[type="file"]::file-selector-button {
  font: inherit;
  color: var(--text);
  background: var(--raised);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-sm);
  padding: 5px 11px;
  margin-inline-end: 10px;
  cursor: pointer;
}
button {
  cursor: pointer;
  transition:
    background-color 0.12s,
    border-color 0.12s,
    color 0.12s;
}
button:not(:disabled):hover {
  background: var(--raised-hover);
  border-color: var(--line-strong);
}
button:disabled {
  opacity: 0.42;
  cursor: default;
}
button[aria-pressed="true"] {
  color: var(--accent-strong);
  background: var(--accent-soft);
  border-color: var(--accent-line);
}
button[aria-pressed="true"]:not(:disabled):hover {
  background: var(--accent-soft-hover);
  border-color: var(--accent-line);
}
button.primary {
  background: var(--mint);
  color: var(--on-accent);
  font-weight: 650;
  border-color: var(--mint);
  box-shadow: 0 1px 0 #ffffff40 inset, 0 2px 8px #6f88d633;
}
button.primary:not(:disabled):hover {
  background: var(--accent-strong);
  border-color: var(--accent-strong);
}
button.danger {
  color: var(--danger);
  background: var(--danger-soft);
  border-color: var(--danger-line);
}
button.danger:not(:disabled):hover {
  color: #ffc2c7;
  background: #ff8f9a26;
  border-color: #ff8f9a8c;
}
input:focus,
select:focus {
  border-color: var(--accent-line);
}
:focus-visible {
  outline: 2px solid var(--mint);
  outline-offset: 2px;
}
/* Header: two labelled menus (File, Home Assistant) next to the name; undo/redo,
   Preview, Save and the language stay in view on the right. */
.icon {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.header-menus {
  gap: 4px;
  flex-wrap: nowrap;
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-inline-start: auto;
}
.header-actions > button {
  white-space: nowrap;
}
.header-menu {
  position: relative;
}
.header-menu > summary {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: var(--control-h);
  padding: 6px 10px 6px 9px;
  border: 1px solid transparent;
  border-radius: var(--radius);
  background: #ffffff08;
  color: var(--text-2);
  list-style: none;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.12s,
    border-color 0.12s,
    color 0.12s;
}
.header-menu > summary::-webkit-details-marker {
  display: none;
}
.header-menu > summary:hover,
.brand > button:hover {
  background: #ffffff10;
  border-color: var(--line);
  color: var(--text);
}
.header-menu[open] > summary {
  color: var(--accent-strong);
  background: var(--accent-soft);
  border-color: var(--accent-line);
}
.menu-chevron {
  margin-top: -5px;
  color: var(--muted);
  line-height: 1;
}
.menu-popover {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  display: grid;
  gap: 2px;
  width: 310px;
  max-width: calc(100vw - 16px);
  padding: 6px;
  background: var(--surface-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}
.menu-popover button {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  white-space: normal;
  background: transparent;
  border-color: transparent;
}
.menu-popover button > span {
  font-weight: 600;
}
.menu-popover button small {
  font-size: 11.5px;
  line-height: 1.4;
}
.menu-popover button:not(:disabled):hover {
  background: #263951;
  border-color: var(--line);
}
.header-actions > button[data-action="undo"],
.header-actions > button[data-action="redo"] {
  width: 36px;
  padding: 0;
  font-size: 17px;
  line-height: 1;
  background: transparent;
  border-color: var(--line);
  color: var(--text-2);
}
.header-actions > button[data-action="undo"] {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}
.header-actions > button[data-action="redo"] {
  margin-inline-start: -5px;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}
.header-actions > button[data-action="preview"] {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-inline-start: 8px;
  border-color: var(--line-strong);
}
.header-actions > button.primary {
  padding-inline: 16px;
}
.header-actions > button:focus-visible {
  position: relative;
  z-index: 1;
}
/* The language select; on a phone it shows only EN or DE. */
.language-picker {
  position: relative;
  display: flex;
  margin-inline-start: 4px;
}
.language-picker::after {
  content: attr(data-code) ' ⌄';
  position: absolute;
  inset: 0;
  display: none;
  place-items: center;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-2);
  pointer-events: none;
}
header select {
  background: transparent;
  border-color: var(--line);
  color: var(--text-2);
}
select option {
  color: var(--text);
  background: var(--surface-3);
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
  padding: 14px 12px 18px;
  overflow: auto;
  background: var(--surface);
  scrollbar-width: thin;
  scrollbar-color: #8eafb340 transparent;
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
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--heading);
  margin: 6px 0 10px;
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
  gap: 8px;
  margin: 8px 0 14px;
  color: var(--text-2);
}
.make-default input {
  width: auto;
  min-height: 0;
}
.floor-heading {
  margin-top: 16px;
  padding-top: 14px;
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
  padding: 3px 0;
  font-size: 12px;
  color: var(--text-2);
}
.layer button {
  min-width: 34px;
  min-height: 28px;
  padding: 3px 7px;
  font-size: 11px;
}
label {
  display: grid;
  gap: 5px;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 500;
}
label input,
label select {
  color: var(--text);
  font-weight: 400;
  width: 100%;
}
/* Long values and placeholders (German ones in narrow fields) end in an ellipsis. */
input,
select {
  text-overflow: ellipsis;
}
/* Side-by-side fields keep their inputs on one line when one label wraps. */
.fields > label:not(.toggle) {
  grid-template-rows: 1fr auto;
}
input[type="color"] {
  padding: 3px;
  height: 34px;
  cursor: pointer;
}
.fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 8px;
}
.wide {
  grid-column: 1/-1;
}
.stack {
  display: grid;
  gap: 8px;
}
/* Properties: the object type, then its name */
.inspector-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  min-width: 0;
}
.inspector-title b {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.1px;
}
.inspector-name {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-2);
  font-size: 13px;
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
  grid-template-rows: auto auto minmax(0, 1fr);
  grid-template-columns: minmax(0, 1fr);
  background: #121d25;
  min-width: 0;
  min-height: 0;
  container: studio / inline-size;
}
/* Tool bar: the everyday tools with icon and name, then More tools. */
.tools {
  position: relative;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-bottom: 1px solid var(--line);
  background: var(--surface-2);
}
.tools button,
.view-bar button {
  padding: 5px 10px;
  font-size: 12.5px;
  min-height: var(--control-h-sm);
  white-space: nowrap;
}
.view-bar select {
  min-height: var(--control-h-sm);
  font-size: 12.5px;
}
.view-bar label {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--muted);
  white-space: nowrap;
}
.tool-quick {
  display: flex;
  align-items: center;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: thin;
  scrollbar-color: #8eafb340 transparent;
  padding: 3px;
  margin: -3px;
}
.tool-group {
  display: flex;
  gap: 2px;
}
.tool-divider {
  flex: 0 0 1px;
  align-self: stretch;
  margin: 5px 4px;
  background: var(--line-strong);
}
.tools .tool-quick button {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px 4px 5px;
  background: transparent;
  border-color: transparent;
  color: var(--text-2);
}
.tools .tool-quick button:not(:disabled):hover {
  background: #ffffff0d;
  border-color: var(--line);
  color: var(--text);
}
.tools .tool-quick button[aria-pressed="true"],
.tools .tool-quick button[aria-pressed="true"]:not(:disabled):hover {
  color: var(--accent-strong);
  background: var(--accent-soft);
  border-color: var(--accent-line);
}
.tool-quick .tool-icon {
  flex-basis: 22px;
}
.tool-quick button[aria-pressed="true"] .tool-icon {
  background: var(--mint);
  color: var(--on-accent);
}
/* View bar: floors on the left, the view controls on the right. */
.view-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px 12px;
  padding: 5px 10px;
  border-bottom: 1px solid var(--line);
  background: var(--surface);
}
.floor-switch {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1 1 0;
  min-width: 200px;
}
/* Labels that stay for screen readers while the control shows only its icon or value. */
.option-label,
.floor-tabs.compact .floor-tab-name {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.view-bar .floor-tabs.compact .floor-tab {
  padding: 3px;
}
.view-bar .floor-picker {
  position: relative;
  flex: 0 0 auto;
  gap: 4px;
  min-height: var(--control-h-sm);
  padding: 0 9px 0 10px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  color: var(--text-2);
  font-weight: 600;
  cursor: pointer;
}
.floor-picker::after {
  content: '⌄';
  margin-top: -6px;
  color: var(--muted);
}
.floor-picker:hover {
  background: #ffffff0b;
  border-color: var(--line-strong);
}
.floor-picker:focus-within {
  outline: 2px solid var(--mint);
  outline-offset: 2px;
}
/* The floor list opens from the whole "Floor" button. */
.view-bar .floor-picker select {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0;
  opacity: 0;
  cursor: pointer;
}
.floor-tabs {
  position: relative;
  display: flex;
  gap: 4px;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
  padding: 3px;
  margin: -3px;
}
.view-bar .floor-tab {
  display: flex;
  align-items: center;
  gap: 7px;
  max-width: 180px;
  padding: 3px 12px 3px 4px;
  border-radius: 999px;
  background: transparent;
  border-color: var(--line);
  color: var(--text-2);
}
.floor-tab-badge {
  display: grid;
  place-items: center;
  min-width: 22px;
  height: 22px;
  padding: 0 6px;
  border-radius: 999px;
  border: 1px solid #a9bfff59;
  background: #22314d;
  color: var(--accent-strong);
  font-size: 11px;
  font-weight: 700;
}
.floor-tab-name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.view-bar .floor-tab[aria-pressed="true"] {
  color: var(--accent-strong);
  background: var(--accent-soft);
  border-color: var(--accent-line);
}
.floor-tab[aria-pressed="true"] .floor-tab-badge {
  background: var(--mint);
  border-color: var(--mint);
  color: var(--on-accent);
}
.view-bar .floor-add {
  flex: 0 0 auto;
  width: var(--control-h-sm);
  padding: 0;
  border-radius: 999px;
  border-style: dashed;
  border-color: var(--line-strong);
  background: transparent;
  color: var(--mint);
  font-size: 17px;
  line-height: 1;
}
.view-controls [data-action="toggle-exterior"] {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-inline-start: 5px;
}
.view-controls > [data-action^="toggle-pro"] {
  display: grid;
  place-items: center;
  padding: 0 7px;
}
.view-controls [data-action="toggle-exterior"] .tool-icon {
  flex-basis: 20px;
  width: 20px;
  height: 20px;
  font-size: 12px;
}
/* Segmented controls: 2D/Split/3D/Fit, Project/Properties. */
.view-controls > [data-action="view-plan"],
.view-controls > [data-action="toggle-project-sidebar"] {
  border-start-end-radius: 0;
  border-end-end-radius: 0;
}
.view-controls > [data-action="view-split"],
.view-controls > [data-action="view-scene"] {
  margin-inline-start: -7px;
  border-radius: 0;
}
.view-controls > [data-action="fit"],
.view-controls > [data-action="toggle-properties-sidebar"] {
  margin-inline-start: -7px;
  border-start-start-radius: 0;
  border-end-start-radius: 0;
}
.view-controls > [data-action="view-plan"],
.view-controls > [data-action="toggle-project-sidebar"] {
  margin-inline-start: 4px;
}
.view-bar button:is([aria-pressed="true"], [aria-expanded="true"], :focus-visible) {
  position: relative;
  z-index: 1;
}
/* A narrow studio stacks each tool's name under its icon. */
@container studio (max-width: 940px) {
  .tools .tool-quick button {
    flex-direction: column;
    gap: 1px;
    min-width: 48px;
    padding: 3px 6px;
    font-size: 11px;
    line-height: 1.15;
  }
  .tool-quick .tool-icon {
    flex-basis: auto;
    width: 20px;
    height: 20px;
    font-size: 13px;
  }
  .tool-divider {
    margin-inline: 3px;
  }
  .tools .tool-picker summary {
    flex-direction: column;
    gap: 1px;
    padding: 3px 8px;
    font-size: 11px;
    line-height: 1.15;
  }
  .tool-picker .tool-chevron {
    display: none;
  }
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
  background: var(--surface-2);
  border-inline: 1px solid var(--line);
  display: grid;
  place-items: center;
  transition: background-color 0.12s;
}
.split-resize:hover {
  background: #1d3140;
}
.split-resize::before {
  content: '';
  width: 4px;
  height: 36px;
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
.plan-view.hint-shown .view-label {
  visibility: hidden;
}
/* What the active tool expects next. It never takes clicks from the plan. */
.plan-hint {
  position: absolute;
  z-index: 1;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: calc(100% - 24px);
  margin: 0;
  padding: 6px 13px;
  border: 1px solid var(--accent-line);
  border-radius: 12px;
  background: #172833eb;
  box-shadow: 0 6px 18px #050b1066;
  color: var(--text-2);
  font-size: 12px;
  line-height: 1.4;
  text-align: center;
  pointer-events: none;
}
.plan-hint b {
  margin-inline-end: 7px;
  color: var(--accent-strong);
}
.plan-hint[data-error="true"] {
  border-color: var(--danger-line);
}
.plan-hint[data-error="true"] span {
  color: var(--danger);
}
.view-label {
  position: absolute;
  left: 12px;
  top: 12px;
  z-index: 1;
  padding: 4px 9px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: #172833e6;
  color: var(--muted);
  font-size: 11px;
  font-weight: 500;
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
  border-color: var(--line-strong);
  background: #152631ed;
  box-shadow: 0 6px 18px #050b1080;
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
  gap: 8px;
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
.sun-preview-time output {
  color: var(--accent-strong);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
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
svg.plan:focus:not(:focus-visible) {
  outline: none;
}
svg.plan:focus-visible {
  outline-offset: -3px;
}
.tool-picker {
  z-index: 4;
  margin-inline-start: 4px;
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
  min-height: var(--control-h-sm);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius);
  background: var(--raised);
  list-style: none;
  padding: 5px 10px 5px 9px;
  font-size: 12.5px;
  font-weight: 620;
  white-space: nowrap;
  transition:
    background-color 0.12s,
    border-color 0.12s;
}
.tool-picker summary:hover {
  background: var(--raised-hover);
}
.tool-picker[open] summary,
.tool-picker.placement-active summary {
  color: var(--accent-strong);
  border-color: var(--accent-line);
  background: var(--accent-soft);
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
  background: var(--surface-3);
  border: 1px solid var(--line-strong);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-pop);
}
.tool-search-bar {
  position: sticky;
  z-index: 1;
  top: 0;
  padding: 10px;
  background: var(--surface-3);
  border-bottom: 1px solid var(--line);
}
.tool-search-bar input {
  box-sizing: border-box;
  width: 100%;
  min-height: var(--control-h);
  padding: 5px 10px;
  font-size: 13px;
}
.tool-sections {
  padding: 4px 10px 10px;
}
.tool-menu h2 {
  margin: 12px 3px 6px;
  font-size: 10.5px;
  letter-spacing: 0.1em;
}
.tool-options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
}
.tool-options button {
  display: flex;
  align-items: center;
  gap: 9px;
  min-height: 38px;
  text-align: left;
  line-height: 1.2;
  background: transparent;
  border-color: transparent;
}
.tool-options button:not(:disabled):hover {
  background: #263951;
  border-color: var(--line);
}
.tool-icon {
  flex: 0 0 22px;
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: #26374a;
  color: var(--mint);
  font-size: 14px;
}
.tool-empty {
  margin: 9px 2px 4px;
}
/* Furniture found by the tool search */
.tool-thumb {
  overflow: hidden;
  background: #0e1b23;
}
.tool-thumb img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.tool-options .tool-show-all {
  grid-column: 1/-1;
  color: var(--text-2);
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
  padding-top: 6px;
  margin-top: 16px;
}
/* Disclosure rows with a chevron that turns when open. */
.sidebar-details > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 34px;
  margin-inline: -6px;
  padding: 6px;
  border-radius: var(--radius-sm);
  font-size: 12.5px;
  font-weight: 600;
  list-style: none;
}
.sidebar-details > summary::-webkit-details-marker {
  display: none;
}
.sidebar-details > summary::after {
  content: '';
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  margin-inline-end: 4px;
  border-right: 1.5px solid var(--muted);
  border-bottom: 1.5px solid var(--muted);
  transform: rotate(-45deg);
}
.sidebar-details[open] > summary::after {
  transform: translateY(-2px) rotate(45deg);
}
.sidebar-details > summary:hover {
  background: #ffffff0b;
}
.sidebar-details[open] summary {
  margin-bottom: 10px;
}
.inspector details > summary {
  cursor: pointer;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
  padding-block: 4px;
}
summary::marker {
  color: var(--muted);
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
  gap: 6px;
}
.view-bar button[aria-expanded="true"] {
  color: var(--accent-strong);
  background: var(--accent-soft);
  border-color: var(--accent-line);
}
.view-bar button[aria-expanded="true"]:not(:disabled):hover {
  background: var(--accent-soft-hover);
  border-color: var(--accent-line);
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
.plan :is(.room-label, .area-name) {
  font-weight: 600;
}
.plan .measure {
  fill: #a8c5cf;
  font-size: 0.15px;
  font-weight: 400;
}
.room {
  fill: #647eb93a;
  stroke: #91a9ef99;
  stroke-width: 0.025;
}
.plan .room.selected {
  fill: #7d95d652;
  stroke: var(--mint);
  stroke-width: 0.04;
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
/* Plan units are metres, so filters here blur by metres: keep them to the selection. */
.plan .selected {
  stroke: #d3dcff;
  filter: drop-shadow(0 0 3px #9aacffaa);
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
  stroke: #fff8e6;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.plan .name-pin:hover {
  fill: #ffdc8f;
  stroke: #ffffff;
  stroke-width: 3;
}
.plan .name-handle {
  fill: #ffe3a3;
  text-decoration: underline dotted;
}
.plan .hidden-name {
  opacity: 0.45;
  font-style: italic;
}
/* Rooms and areas left out of the dashboard's floor view. Units are metres. */
.plan .floor-view-hidden {
  fill-opacity: 0.35;
  stroke-width: 0.04;
  stroke-dasharray: 0.14 0.09;
}
/* The Floor view list in Properties when nothing is selected. */
.floor-view-list {
  display: grid;
  gap: 2px;
}
.floor-view-item {
  min-height: 32px;
  padding: 2px 4px;
  border-radius: 6px;
  cursor: pointer;
}
.floor-view-item:hover {
  background: #ffffff0d;
}
.floor-view-item span {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}
.floor-view-item small {
  color: var(--muted);
  font-size: 10px;
  font-weight: 400;
}
.floor-view-item:has(input:not(:checked)) span {
  color: var(--muted);
}
.floor-view-group > button {
  justify-self: start;
}
/* Furniture, stairs and walls fold away under Objects. */
.floor-view-objects > summary {
  min-height: 32px;
  padding: 7px 4px;
  border-radius: 6px;
  color: #e3eaff;
  font-weight: 600;
  cursor: pointer;
}
.floor-view-objects > summary:hover {
  background: #ffffff0d;
}
.floor-view-objects > summary small {
  color: var(--muted);
  font-size: 10px;
  font-weight: 400;
}
.floor-view-objects > summary .floor-view-hidden::before {
  content: '· ';
}
.floor-badge circle {
  fill: #22314df2;
  stroke: #a9bfff;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.plan .floor-badge:hover circle {
  fill: #2e4170;
  stroke: #ffffff;
  stroke-width: 2.5;
}
.plan .floor-badge text {
  font-size: 0.22px;
  font-weight: 700;
}
/* Room and area handles: filled corners, white side handles. */
.plan .edge-handle {
  fill: #ffffff;
  stroke: #33446a;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
.plan .room-handle {
  fill: #a9bfff;
  stroke: #1b2640;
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
.plan .handle:hover {
  fill: #ffffff;
}
.plan :is(.room-handle, .area-handle, .edge-handle):hover {
  stroke: #6f88d6;
  stroke-width: 3;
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
  border: 1px solid var(--line-strong);
  border-radius: 9px;
  background: #172534;
  padding: 4px;
  box-shadow: 0 8px 20px #050b1066;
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
.entity-results button:not(:disabled):hover,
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
.roof-plan.other-roof {
  fill: #9dafff14;
  stroke-dasharray: 0.2 0.14;
}
.roof-ridge {
  stroke: #d6deff;
  stroke-width: 0.04;
  stroke-dasharray: 0.16 0.12;
  pointer-events: none;
}
.plan .roof-handle {
  fill: #c3ceff;
  cursor: nwse-resize;
}
.plan .area-handle {
  fill: #a9bfff;
  stroke: #1b2640;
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
  flex: 1 1 auto;
  min-width: 0;
  flex-wrap: nowrap;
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
  padding: 7px 14px;
  background: var(--surface-2);
  border-top: 1px solid var(--line);
  font-size: 12px;
  color: var(--muted);
}
.revision {
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.status[data-error="true"] {
  color: var(--danger);
}
small,
.muted {
  color: var(--muted);
}
.note {
  font-size: 12px;
  line-height: 1.5;
  color: var(--note);
  margin: 0;
}
dialog {
  color: #edf3f6;
  background: var(--surface-3);
  border: 1px solid var(--line-strong);
  border-radius: 16px;
  width: min(1120px, 95vw);
  max-height: 93dvh;
  padding: 14px 18px 18px;
  box-shadow: var(--shadow-pop);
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
  color: var(--danger);
}
dialog::backdrop {
  background: #080e15cf;
}
.preview-head {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin: 0 -18px 14px;
  padding: 0 18px 12px;
  border-bottom: 1px solid var(--line);
}
.preview-head b {
  font-size: 15px;
  font-weight: 650;
}
.preview-head > button[data-action^="close"] {
  background: transparent;
  border-color: var(--line-strong);
  color: var(--text-2);
}
.preview-body {
  overflow: auto;
}
.onboarding-dialog {
  width: min(620px, 95vw);
}
.onboarding-options {
  gap: 10px;
}
.onboarding-options > section {
  display: grid;
  justify-items: start;
  gap: 6px;
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #ffffff05;
}
.onboarding-options > section:hover {
  border-color: var(--line-strong);
  background: #ffffff09;
}
.onboarding-options > section > button {
  font-weight: 600;
}
.setup-body {
  gap: 10px;
}
.setup-floor,
.device-review-group {
  border: 1px solid var(--line);
  border-radius: 10px;
  padding: 10px 12px;
  background: #ffffff04;
}
.setup-body > .setup-floor + .setup-floor {
  margin-top: 0;
}
.setup-floor > strong {
  display: block;
  margin-bottom: 6px;
  font-size: 14px;
}
.setup-room {
  border-top: 1px solid var(--line);
  padding-block: 8px;
}
.setup-room .make-default {
  margin-block: 0 2px;
}
.setup-room > small {
  display: block;
  padding-inline-start: 24px;
  font-size: 11.5px;
}
.setup-room summary,
.device-review-group summary {
  cursor: pointer;
  padding-block: 5px;
}
.setup-room details {
  margin-top: 5px;
  padding-inline-start: 22px;
  color: var(--text-2);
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
  padding: 9px 11px;
  border-radius: 10px;
  background: #ffffff05;
}
.device-review-counts dt {
  color: var(--muted);
  font-size: 12px;
}
.device-review-counts dd {
  margin: 4px 0 0;
  font-size: 1.15rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}
.device-review-group summary small {
  margin-inline-start: 8px;
}
.device-review-group h3 {
  margin: 12px 0 4px;
  color: var(--heading);
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}
.device-review-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-block: 5px;
}
.device-review-row + .device-review-row {
  border-top: 1px solid var(--line);
}
.device-review-row small {
  display: block;
  overflow-wrap: anywhere;
}
/* Without room for the name, the header keeps its menus and actions on one row. */
@media (max-width: 1060px) {
  .brand > div {
    display: none;
  }
}
@media (max-width: 900px) {
  .workspace {
    grid-template-columns: var(--project-width, 168px) minmax(0, 1fr) var(--properties-width, 182px);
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
    width: 36px;
    height: 4px;
  }
}
@media (max-width: 650px) {
  main {
    height: auto;
    min-height: 100dvh;
    overflow: visible;
  }
  /* Phone: one header row where the menus and Preview show their icons, one
     scrolling tool row, and one scrolling row with the floors and views. */
  header {
    gap: 4px;
    padding: 6px 8px;
  }
  .mark {
    display: none;
  }
  .brand > button {
    width: 34px;
  }
  .menu-label,
  .tool-picker .tool-picker-label,
  .header-actions .action-label,
  .floor-tab-name,
  .view-controls [data-action="toggle-exterior"] .action-label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
  .menu-chevron {
    display: none;
  }
  .tools .tool-picker summary {
    flex-direction: row;
    padding-inline: 9px;
  }
  .tools .tool-picker .tool-chevron {
    display: inline;
  }
  .header-menu {
    position: static;
  }
  .header-menu > summary {
    padding-inline: 8px;
  }
  .menu-popover {
    left: 8px;
    right: 8px;
    width: auto;
    top: calc(100% + 4px);
  }
  .header-actions {
    gap: 3px;
  }
  .header-actions > button[data-action="undo"],
  .header-actions > button[data-action="redo"] {
    width: 32px;
  }
  .header-actions > button[data-action="preview"] {
    margin-inline-start: 3px;
    padding-inline: 8px;
  }
  .header-actions > button.primary {
    padding-inline: 11px;
  }
  .language-picker {
    margin-inline-start: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius);
  }
  .language-picker::after {
    display: grid;
  }
  .language-picker select {
    width: 48px;
    padding: 0;
    opacity: 0;
  }
  .tools {
    padding: 5px 8px;
  }
  .view-bar {
    flex-wrap: nowrap;
    justify-content: flex-start;
    gap: 10px;
    padding: 5px 8px;
    overflow-x: auto;
    overscroll-behavior-x: contain;
    scrollbar-width: none;
  }
  /* Rows that scroll sideways fade out at the edge, so more tools read as more. */
  .tool-quick,
  .view-bar {
    mask-image: linear-gradient(to right, #000 calc(100% - 28px), transparent);
  }
  .floor-switch,
  .view-controls,
  .view-controls > * {
    flex: 0 0 auto;
  }
  .floor-switch {
    min-width: 0;
  }
  .view-controls {
    flex-wrap: nowrap;
  }
  .floor-tabs {
    overflow: visible;
  }
  .view-bar .floor-tab {
    padding: 3px;
  }
  .view-controls [data-action="toggle-exterior"] {
    padding-inline: 5px;
  }
  .workspace {
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
  }
  .studio {
    grid-column: 1;
    grid-row: 1;
    min-height: max(440px, calc(100dvh - 100px));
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
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: 6px;
}
.inspector-actions > button {
  white-space: normal;
  line-height: 1.25;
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
/* Outdoor surfaces */
.outdoor-material-tools {
  min-width: 110px;
}
.outdoor-material-tools select {
  min-height: 30px;
  padding: 4px 6px;
}
.path-tools {
  display: flex;
  gap: 6px;
  align-items: center;
}
.path-tools select {
  min-height: 30px;
  padding: 4px 6px;
}
.path-tools input {
  width: 64px;
  min-height: 30px;
  padding: 4px 6px;
}
.guide .path-centre {
  fill: none;
  stroke: var(--mint);
  stroke-width: 0.035;
  stroke-dasharray: 0.1 0.06;
}
.guide .path-invalid {
  stroke: #ff8a80;
  stroke-dasharray: none;
}
.incline-mark polyline {
  fill: none;
  stroke: #f0c36a;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.plan .incline-label {
  fill: #f0c36a;
  pointer-events: none;
}
.corner-remove {
  display: flex;
  justify-content: flex-end;
  margin-top: -4px;
}
.link-button {
  min-height: 0;
  padding: 2px 4px;
  border: 0;
  background: none;
  color: var(--muted);
  font-size: 12px;
  text-decoration: underline;
}
.link-button:hover {
  color: #dce6ec;
}
/* Hills and curved sides */
.plan .hill-ring {
  fill: #f0c36a14;
  stroke: #f0c36a;
  stroke-width: 1.5;
  stroke-dasharray: 5 4;
  vector-effect: non-scaling-stroke;
}
.plan .hill-label {
  fill: #f0c36a;
  pointer-events: none;
}
.plan .hill-handle {
  fill: #f0c36a;
  stroke: #1b2640;
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}
.plan .bend-handle {
  fill: #ffffff;
  stroke: #33446a;
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
  cursor: grab;
}
.plan :is(.hill-handle, .bend-handle):hover {
  stroke: #6f88d6;
  stroke-width: 3;
}
.hill-remove {
  display: flex;
  justify-content: flex-end;
  margin-top: -4px;
}
`;

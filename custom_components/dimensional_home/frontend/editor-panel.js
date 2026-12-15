import * as THREE from './vendor/three.module.js';
import { HomeScene } from './home-scene.js';
import {
  FURNITURE,
  daylightState,
  entityIds,
  normalizeBearing,
  openingCovers,
  planSunBearing,
} from './state-model.js';
import {
  EditorSession,
  addExtraRoof,
  addFloor,
  addPolygonRoom,
  addRoom,
  addWall,
  blankModel,
  boxFor,
  keepResting,
  layers,
  layerFor,
  moveItem,
  moveResting,
  moveRoom,
  placeItem,
  readModel,
  rectangle,
  removeFloor,
  removeFurniture,
  removeRoof,
  restingOn,
  reshapeRoom,
  roofById,
  saveWallOpening,
  setCoverStyle,
  setElevation,
  setRoomElevation,
  setSurface,
  setWallDimensions,
  setWallPoint,
  splitWall,
  stackElevation,
  startOf,
  wallDimensions,
} from './editor-model.js';
import {
  addArea,
  addPolygonArea,
  areaLabelPoint,
  bendSide,
  hillsOf,
  insertCorner,
  MAX_HILLS,
  moveAreaOutline,
  outlineTarget,
  removeCorner,
  roundOutline,
  validateAreaPolygon,
  OUTDOOR_MATERIALS,
  OUTDOOR_NAMES,
  validHill,
  PATH_PRESETS,
  pathOutline,
} from './area-data.js';
import { applyGeometryRepair } from './geometry-repair.js';
import {
  OUTDOOR_TOOLS,
  LINE_OUTDOOR,
  LIGHT_FIXTURES,
  outdoorItems,
  addOutdoor,
  moveOutdoor,
  removeOutdoor,
} from './outdoor-objects.js';
import { FloorPlan, esc, meters, renderWallElevation, wallProfile } from './editor-plan.js';
import { style } from './editor-style.js';
import { SplitResize } from './editor-layout.js';
import { calibrateReference, makeReference, validateReference } from './floor-reference.js';
import { reviewImport } from './import-review.js';
import { setupChoices, setupFloorGroups, applySetup } from './setup-model.js';
import { classifyEntity } from './entity-types.js';
import { FINISHES, ROOM_SETS, placeFurnishing, placeRoomSet, roomSetDimensions, roomSetModels } from './furnishing-data.js';
import { deviceReview } from './device-review.js';
import { VERSION } from './version.js';
import {
  language,
  localizeUI,
  noteHomeAssistantLanguage,
  setLanguage,
  t,
  LANGUAGE_EVENT,
} from './i18n.js';
import { loadCardCore } from './display-card.js';
import { MAX_EXTRA_ROOFS, anchorRoofEdge, reshapeRoof } from './roof-data.js';
import { floorViewItems, isFloorViewRegion } from './floor-view.js';

const BASE = 'dimensional_home/';
const TOOLS = {
  select: 'Select',
  wall: 'Wall',
  room: 'Room',
  door: 'Door',
  window: 'Window',
  sliding: 'Sliding door',
  stair: 'Stairs',
  measure: 'Measure',
  'roof-draw': 'Draw roof',
  furniture: 'Furniture',
  device: 'Device',
};
const AREA_TOOLS = ['area', 'outdoor'];
const PLAN_TOOLS = ['pan', 'measure', 'wall', 'room', 'roof-draw', 'calibrate', 'path', ...AREA_TOOLS];
const WEATHER_FIELDS = {
  weather_entity: ['Weather forecast', 'weather'],
  rain_entity: ['Rain contact', 'binary_sensor'],
  wind_speed_entity: ['Wind speed', 'sensor'],
  wind_direction_entity: ['Wind direction', 'sensor'],
  temperature_entity: ['Temperature', 'sensor'],
  humidity_entity: ['Humidity', 'sensor'],
};
const GROUPS = {
  Structure: ['room', 'wall', 'door', 'window', 'sliding', 'stair', 'roof-settings'],
  Areas: ['area', 'outdoor'],
  Contents: ['furniture', 'device', 'light'],
  Exterior: ['path', ...Object.keys(OUTDOOR_TOOLS), 'weather'],
};
const TOOL_ICONS = {
  room: '▣', wall: '│', door: '◧', window: '⊞', sliding: '⇆', stair: '▟',
  'roof-settings': '⌂', area: '▱', outdoor: '◇', path: '∥', furniture: '▰', device: '◉',
  light: '☀', tree: '♠', shrub: '✿', fence: '╫', railing: '╪', retaining: '▤',
  thermal: '≋', pv: '▦', weather: '☁', select: '↖', pan: '✥', measure: '↔',
};
// The tool bar: the everyday tools in groups. Every placing tool is also in More tools.
const QUICK_TOOLS = [['select', 'pan'], ['room', 'wall', 'door', 'window'], ['device', 'furniture'], ['measure']];
// Shown in the tool bar while outdoor editing is on.
const OUTDOOR_QUICK = ['outdoor', 'path', 'tree', 'shrub', 'fence'];
// Where a sloped outdoor surface rises to, in degrees on the plan.
const INCLINE_TOWARD = [
  [0, 'Right →'],
  [45, 'Bottom right ↘'],
  [90, 'Bottom ↓'],
  [135, 'Bottom left ↙'],
  [180, 'Left ←'],
  [225, 'Top left ↖'],
  [270, 'Top ↑'],
  [315, 'Top right ↗'],
];
// Single-key tool shortcuts, used while no field has focus.
const TOOL_KEYS = { v: 'select', h: 'pan', r: 'room', w: 'wall', d: 'door', n: 'window', m: 'measure' };
const KEY_OF = Object.fromEntries(Object.entries(TOOL_KEYS).map(([key, tool]) => [tool, key.toUpperCase()]));
// Small line icons for the header.
const icon = (paths) =>
  '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + paths + '</svg>';
const ICONS = {
  file: icon('<path d="M3.5 7A1.5 1.5 0 0 1 5 5.5h4l2 2h8A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5Z"/>'),
  home: icon('<path d="M3.5 11.5 12 4.5l8.5 7"/><path d="M6 9.8V19h12V9.8"/><path d="M10 19v-5h4v5"/>'),
  preview: icon('<path d="M2.5 12S6 5.8 12 5.8 21.5 12 21.5 12 18 18.2 12 18.2 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
  leftPanel: icon('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M9.5 4.5v15"/>'),
  rightPanel: icon('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M14.5 4.5v15"/>'),
};
// Tooltips that say what a tool does and how to use it.
const TOOL_HINTS = {
  select: 'Click an object to edit it. Drag to move it.',
  pan: 'Drag the plan to move the view. The mouse wheel zooms.',
  measure: 'Click two points to measure the distance between them.',
  room: 'Draw a room: click two opposite corners. Walls are added automatically.',
  wall: 'Draw a wall: click its start and end.',
  door: 'Click a wall to add a door.',
  window: 'Click a wall to add a window.',
  sliding: 'Click a wall to add a sliding door.',
  stair: 'Click where the stairs should go.',
  'roof-settings': 'Add, draw or edit the roof of this floor.',
  area: 'Mark a named zone inside the house, such as a reading corner.',
  outdoor: 'Choose a surface such as lawn, gravel or asphalt, then draw it outside the house.',
  path: 'Choose a path, driveway or road, click points along its middle, then double-click the last point.',
  furniture: 'Choose a model from the catalog, then click where it goes.',
  device: 'Choose a Home Assistant entity, then click where it is in the house.',
  light: 'Choose a Home Assistant light and a fixture, then click where it hangs.',
  weather: 'Place a weather station and link your weather sensors.',
};
// A tool's tooltip with its key, e.g. "… Shortcut: R".
const toolTitle = (key) =>
  TOOL_HINTS[key] && TOOL_HINTS[key] + (KEY_OF[key] ? ' Shortcut: ' + KEY_OF[key] : '');
// A header menu: one button opens a short list of actions, each with a line
// saying what it does: button('import', ...described('import', 'Import', 'What it does')).
const described = (action, label, note) => [
  '<span>' + label + '</span><small id="note-' + action + '" aria-hidden="true">' + note + '</small>',
  'aria-describedby="note-' + action + '"',
];
const headerMenu = (opening, iconHtml, label, title, items) =>
  opening + '<summary title="' + title + '">' + iconHtml +
  '<span class="menu-label">' + label + '</span><span class="menu-chevron" aria-hidden="true">⌄</span></summary>' +
  '<div class="menu-popover">' + items + '</div></details>';
Object.assign(TOOLS, OUTDOOR_TOOLS, {
  'roof-settings': 'Roof',
  light: 'Light fixture',
  weather: 'Weather station',
  pan: 'Pan',
  calibrate: 'Calibrate image',
  area: 'Indoor area',
  outdoor: 'Outdoor area',
  path: 'Path',
});
// Handles on the plan: corners, sides, wall ends, name pins and any later kind.
// A press on one of them drags it and is never half of a double-click rename.
const HANDLE = '.handle, .name-pin, [data-vertex], [data-edge], [data-end], [data-label]';
const onHandle = (target) => {
  const element = target?.closest?.('[data-kind]');
  return !!element && (element.matches(HANDLE) || Object.keys(element.dataset).some((key) => key !== 'kind' && key !== 'id'));
};
const KIND = {
  outdoor: 'outdoor',
  area: 'areas',
  room: 'rooms',
  wall: 'walls',
  stair: 'stairs',
  opening: 'openings',
  furniture: 'furniture',
  entity: 'markers',
};
const TITLE = {
  areas: 'Area',
  rooms: 'Room',
  walls: 'Wall',
  stairs: 'Stairs',
  openings: 'Opening',
  furniture: 'Furniture',
  markers: 'Device',
};
// Status after placing an object: what happened and what to do next.
const PLACED = {
  markers: 'Device placed. Drag it to adjust its position.',
  openings: 'Opening placed. Drag it along the wall to adjust it.',
  stairs: 'Stairs placed. Set their size and rotation in Properties.',
};
// Door and window kinds, so the inspector names what is selected.
const OPENING_TITLE = { door: 'Door', window: 'Window', sliding: 'Sliding door', garage: 'Garage door' };
const MATERIALS = { wood: 'Wood', tile: 'Tile', stone: 'Stone', concrete: 'Concrete' };
const option = (v, name = v) => '<option value="' + esc(v) + '">' + esc(name) + '</option>';
// The "Cover look" choices of a door or window (the keys of COVER_STYLES).
const COVER_LOOKS = {
  auto: 'Automatic (from Home Assistant)',
  shutter: 'Roller shutter',
  blind: 'Venetian blind',
  shade: 'Roller shade',
  curtain: 'Curtains',
  awning: 'Awning',
};
const button = (action, label, attributes = '') =>
  '<button type="button" data-action="' + action + '" ' + attributes + '>' + label + '</button>';
const field = (key, label, value, type = 'text', attrs = '') =>
  '<label>' +
  label +
  '<input data-field="' +
  key +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  attrs +
  '></label>';
const number = (key, label, value) => field(key, label, value, 'number', 'step="0.05"');
const select = (key, label, choices) =>
  '<label class="wide">' +
  label +
  '<select data-field="' +
  key +
  '">' +
  choices +
  '</select></label>';
const time = () => new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const SUN_COMPASS =
  '<button type="button" class="sun-compass" hidden aria-label="Set plan north" title="Click the compass to set north">' +
  '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="sun-compass-ring" cx="50" cy="50" r="42"/>' +
  '<path d="M50 8v6m0 72v6M8 50h6m72 0h6" class="sun-compass-ring"/>' +
  '<g class="sun-compass-rotation"><path d="M78 50a28 28 0 0 1-56 0" class="sun-path-arc"/>' +
  '<path d="m50 10 4 10h-8Z" class="sun-compass-arrow"/></g>' +
  '<text class="sun-compass-north">N</text><circle cx="50" cy="50" r="2" class="sun-compass-center"/>' +
  '<circle r="5" class="sun-compass-point"/></svg></button>';

class DimensionalHomeEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.layerState = Object.fromEntries(
      Object.keys(layers).map((key) => [key, { hidden: false, locked: false }]),
    );
    this.view = 'split';
    this.tool = 'select';
    this.exterior = false;
    this.fixture = 'pendant';
    this.snap = 0.25;
    this.wallType = 'solid';
    this.areaShape = 'rectangle';
    this.outdoorMaterial = 'deck';
    this.pathPreset = 'garden';
    this.pathWidth = PATH_PRESETS.garden.width;
    this.roomShape = 'rectangle';
    this.points = [];
    this.catalog = Object.entries(FURNITURE).map(([kind, [label, w, d]]) => ({
      id: kind,
      kind,
      label,
      size: [w, d],
      category: 'Built-in',
    }));
    this.furniture = this.catalog[0];
    this.catalogView = 'models';
    this.furnitureFinish = '';
    this.projectRevision = 0;
    this.projects = [];
    this.busy = false;
    this.haAreas = [];
    this.drafts = [];
    this.draftRevision = 0;
    this.persistedModel = null;
  }
  $(query) {
    return this.shadowRoot.querySelector(query);
  }
  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    // Without a language chosen here, follow the Home Assistant user's language.
    const shown = language();
    noteHomeAssistantLanguage(hass);
    if (language() !== shown && this.shadowRoot?.querySelector('.ui-language')) this.onLanguage?.();
    const preview = this.$('dialog dimensional-home-card-core');
    if (preview) preview.hass = { states: hass?.states || {} };
    if (this.viewer && old?.states !== hass?.states) {
      const states = hass?.states || {};
      if (this._linkedModel !== this.session.model) {
        this._linkedModel = this.session.model;
        this._linkedIds = entityIds(this._linkedModel);
      }
      if (this._linkedIds.some((id) => old?.states?.[id] !== states[id]))
        this.viewer.updateStates(states);
    }
    if (this.session && old?.states?.['sun.sun'] !== hass?.states?.['sun.sun'])
      this.renderSunPreview();
    if (!this.session && this.isConnected && hass?.callWS && !this.busy) this.reload();
  }
  connectedCallback() {
    if (!this.$('main')) this.mount();
    this.splitResize.connect();
    this.floorTabsFit.observe(this.$('.floor-switch'));
    document.addEventListener('keydown', this.onEscape);
    this.onBeforeUnload = (e) => {
      if (this.session?.model !== this.persistedModel) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', this.onBeforeUnload);
    window.addEventListener(LANGUAGE_EVENT, this.onLanguage);
    this.onLanguage();
    if (this._hass?.callWS && !this.session) this.reload();
    else if (this.session) this.refresh();
  }
  disconnectedCallback() {
    this.splitResize.disconnect();
    this.floorTabsFit.disconnect();
    clearTimeout(this.draftTimer);
    void this.flushDraft().catch(() => {});
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    window.removeEventListener(LANGUAGE_EVENT, this.onLanguage);
    this.cancelPointer();
    document.removeEventListener('keydown', this.onEscape);
    this.viewer?.dispose();
    this.viewer = null;
    this.$('dialog')?.close();
  }
  mount() {
    this.onLanguage = () => {
      this.lang = language();
      this.$('.ui-language').value = this.lang;
      this.$('.language-picker').dataset.code = this.lang.toUpperCase();
      localizeUI(this.shadowRoot, language());
      if (this.statusMessage) this.$('.status').textContent = t(language(), this.statusMessage);
      // Plan tooltips, the project list and device types are translated while
      // rendering, so render again in the new language.
      if (this.session && this.isConnected) this.refresh();
    };
    this.onEscape = (event) => {
      if (
        event.key !== 'Escape' ||
        event.defaultPrevented ||
        !this.session ||
        this.$('dialog[open]')
      )
        return;
      if (
        !this.selection &&
        this.tool === 'pan' &&
        !this.press &&
        !this.anchor &&
        !this.points.length
      )
        return;
      this.selection = null;
      this.cancelPointer();
      this.setTool('pan');
      this.status('Pan mode: drag to move the view. Choose Select to edit objects.');
      event.preventDefault();
    };
    this.shadowRoot.innerHTML =
      '<style>' +
      style +
      '</style><main><header><div class="brand">' +
      button('menu', '☰', 'aria-label="Home Assistant menu"') +
      '<span class="mark" aria-hidden="true">◈</span><div><b>Dimensional Home</b><small>Studio · v' +
      VERSION +
      '</small></div></div><nav class="header-menus" aria-label="Menus">' +
      headerMenu(
        '<details class="header-menu file-menu">',
        ICONS.file,
        'File',
        'New project, import and export',
        button('new-project', ...described('new-project', 'New project', 'Start over with the demo house, a blank plan or your Home Assistant areas')) +
          button('import', ...described('import', 'Import', 'Open a project file (JSON) or apply a geometry repair')) +
          button('export', ...described('export', 'Export', 'Download this project as a JSON file')),
      ) +
      headerMenu(
        '<details class="header-menu ha-menu">',
        ICONS.home,
        'Home Assistant',
        'Add rooms and devices from Home Assistant, or check which are placed',
        button('setup', ...described('setup', 'Set up from Home Assistant', 'Add rooms and devices from your Home Assistant floors and areas')) +
          button('device-review', ...described('device-review', 'Review devices', 'See which Home Assistant devices are placed on the plan')),
      ) +
      '</nav><div class="header-actions">' +
      button('undo', '↶', 'aria-label="Undo" title="Undo (Ctrl+Z)" aria-keyshortcuts="Control+Z"') +
      button('redo', '↷', 'aria-label="Redo" title="Redo (Ctrl+Y or Ctrl+Shift+Z)" aria-keyshortcuts="Control+Y"') +
      button('preview', ICONS.preview + '<span class="action-label">Preview</span>', 'aria-label="Preview" title="Preview the dashboard card with this draft"') +
      button('apply', 'Save', 'class="primary" title="Save to dashboard" aria-keyshortcuts="Control+S"') +
      '<label class="language-picker" data-code="EN"><select class="ui-language" aria-label="Language"><option value="en">English</option><option value="de">Deutsch</option></select></label></div></header>' +
      '<div class="workspace"><aside id="project-sidebar"><section><label>Project<select class="project-select"></select></label><h2 class="floor-heading">Project &amp; floors</h2><div class="floor-fields stack"></div></section>' +
      '<details class="sidebar-details"><summary>Layers</summary><div class="layers"></div></details>' +
      '<details class="sidebar-details sun-settings"><summary>Sun path</summary><div class="stack">' +
      '<p class="note">Click the compass in 2D or enter where north is. 0° is the top of the plan.</p>' +
      '<label>North bearing (°)<input class="sun-north-angle" type="number" min="0" max="360" step="any" value="0"></label>' +
      '<label class="sun-preview-label"><input type="checkbox" class="sun-preview"> Preview sun path</label>' +
      '<div class="sun-preview-time" hidden><label for="sun-time">Preview time</label>' +
      '<output for="sun-time">12:00</output><input id="sun-time" type="range" min="0" max="1425" step="15" value="720">' +
      '<p class="note">Approximate daylight preview.</p></div></div></details>' +
      '<details class="sidebar-details reference-sidebar"><summary>Floor plan image</summary><p class="note">Reference images are saved with the project and included in exports.</p>' +
      '<input type="file" accept="image/png,image/jpeg,image/webp" class="reference-file" hidden><div class="reference-controls stack"></div></details></aside>' +
      '<div class="studio"><div class="tools"><nav class="tool-row" aria-label="Editing tools"></nav></div>' +
      '<div class="view-bar"><div class="floor-switch" role="group" aria-label="Floors">' +
      '<label class="floor-picker" title="The floor you are editing"><span class="floor-picker-label">Floor</span><select class="floor-select"></select></label>' +
      '<div class="floor-tabs"></div>' +
      button('add-floor', '+', 'class="floor-add" aria-label="Add floor" title="Add an empty floor above the highest one"') +
      '</div><nav class="view-controls" aria-label="View controls">' +
      '<span class="area-tools" hidden><label title="Area shape"><span class="option-label">Area shape</span><select class="area-shape"><option value="rectangle">Rectangle</option><option value="polygon">Polygon</option></select></label></span><label class="outdoor-material-tools" hidden title="The surface of the new outdoor area"><span class="option-label">Surface</span><select class="outdoor-material">' +
      Object.entries(OUTDOOR_MATERIALS).map(([key, name]) => option(key, name)).join('') +
      '</select></label><span class="path-tools" hidden><label title="The kind of path to draw"><span class="option-label">Path type</span><select class="path-preset">' +
      Object.entries(PATH_PRESETS).map(([key, { name }]) => option(key, name)).join('') +
      '</select></label><label title="The width of the new path"><span>Width (m)</span><input class="path-width" type="number" min="0.2" max="20" step="0.1"></label>' +
      button('finish-path', 'Finish path', 'title="Create the path. You can also double-click the last point or press Enter."') +
      '</span><span class="room-tools" hidden><label title="Room shape"><span class="option-label">Room shape</span><select class="room-shape"><option value="rectangle">Rectangle</option><option value="polygon">Freeform</option></select></label></span>' +
      button('finish-polygon', 'Finish polygon', 'hidden title="Close the shape. You can also click the first corner or press Enter."') +
      '<label class="wall-options" hidden title="Wall type"><span class="option-label">Wall type</span><select class="wall-type"><option value="solid">Solid</option><option value="glass">Glass</option></select></label>' +
      button('toggle-exterior', '<span class="tool-icon" aria-hidden="true">♠</span><span class="action-label">Outdoor editing</span>', 'aria-pressed="false" aria-label="Outdoor editing" title="Show and edit the garden, terrace and other things around the house"') +
      button('view-plan', '2D', 'title="Show only the floor plan"') +
      button('view-split', 'Split', 'title="Show the floor plan and 3D side by side"') +
      button('view-scene', '3D', 'title="Show only the 3D view"') +
      button('fit', 'Fit', 'title="Fit the floor plan and 3D view to this floor"') +
      button('toggle-project-sidebar', ICONS.leftPanel, 'aria-label="Project" aria-controls="project-sidebar" aria-expanded="true" title="Show or hide the project and floor panel"') +
      button('toggle-properties-sidebar', ICONS.rightPanel, 'aria-label="Properties" aria-controls="properties-sidebar" aria-expanded="true" title="Show or hide the properties panel"') +
      '</nav></div><div class="views"><div class="view plan-view" id="plan-view"><span class="view-label">Floor plan · m</span>' +
      '<p class="plan-hint" aria-hidden="true" data-user-text hidden><b></b><span></span></p><svg class="plan" tabindex="0" aria-label="2D floor plan"></svg>' +
      SUN_COMPASS +
      '</div>' +
      '<div class="split-resize" role="separator" tabindex="0" aria-label="Resize 2D and 3D views" aria-controls="plan-view" aria-valuemin="24" aria-valuemax="76" aria-valuenow="50" hidden></div>' +
      '<div class="view scene-view"><span class="view-label">3D · Floor</span><div class="scene"></div></div></div></div>' +
      '<aside id="properties-sidebar"><section><h2>Properties</h2><div class="inspector"></div></section><section><h2>Grid</h2><label>Snap interval<select class="snap">' +
      option('.10', '10 cm') +
      option('.25', '25 cm') +
      option('.5', '50 cm') +
      option('0', 'Off') +
      '</select></label></section>' +
       '<details class="sidebar-details project-history"><summary>Project history</summary><p class="note">Drafts save automatically in Home Assistant. Save updates the dashboard. Reload restores your draft. Discard returns to the last saved house.</p><div class="stack">' +
      button('reload', 'Reload saved project') +
      button('discard-draft', 'Discard draft') +
      button('restore', 'Restore previous save') +
      button('repair', 'Repair geometry…') +
      '</div></details></aside></div>' +
      '<footer><span class="status" role="status">Loading home…</span><span class="revision"></span></footer>' +
      '<dialog aria-label="Dashboard preview"><div class="preview-head"><div><b>Dashboard preview</b><br><small>Live states · Device controls are disabled in preview</small></div>' +
      button('close-preview', 'Close') +
      '</div><div class="preview-body"></div></dialog>' +
      '<dialog class="catalog-dialog" aria-label="Furniture catalog"><div class="preview-head"><b>Furniture catalog</b>' +
      button('close-catalog', 'Close') +
      '</div><div class="stack"><div class="row">' +
      button('browse-models', 'Models', 'aria-pressed="true"') +
      button('browse-room-sets', 'Room sets', 'aria-pressed="false"') +
      '</div><input type="search" class="catalog-search" aria-label="Search furniture" placeholder="Search furniture"><label class="catalog-filter">Category<select class="catalog-category" aria-label="Furniture category"><option value="">All categories</option></select></label><small class="catalog-count"></small><div class="catalog-list"></div></div></dialog>' +
      '<dialog class="device-review-dialog" aria-label="Review devices"><div class="preview-head"><b>Review devices</b>' +
      button('close-device-review', 'Close') +
      '</div><div class="stack device-review-body"></div></dialog>' +
      '<dialog class="file-dialog" aria-label="Import project"><div class="preview-head"><b class="file-title"></b>' +
      button('close-file', 'Close') +
      '</div><div class="stack"><p class="file-hint note"></p><label class="make-default replace-project"><input type="checkbox" class="file-replace"> Replace the open project</label><input type="file" accept=".json,application/json" class="import" aria-label="Project JSON"><input type="file" accept=".json,application/json" class="repair" aria-label="Repair JSON" hidden><div class="import-review"></div><p class="file-status status" role="status"></p></div></dialog><dialog class="setup-dialog" aria-label="Set up from Home Assistant"><div class="preview-head"><b>Set up from Home Assistant</b>' +
      button('close-setup', 'Close') +
      '</div><div class="setup-body stack" aria-live="polite"></div></dialog>' +
      '<dialog class="onboarding-dialog" aria-labelledby="onboarding-title"><div class="preview-head"><b id="onboarding-title">Choose a starting point</b>' +
      button('close-onboarding', 'Close') +
      '</div><div class="stack onboarding-options">' +
      '<section>' +
      button('start-demo', 'Open fictional demo') +
      '<p class="note">Explore a furnished example house.</p></section><section>' +
      button('start-blank', 'Start with a blank project') +
       '<p class="note">Draw your first room. Link a light if you want, then save to the dashboard.</p></section><section>' +
      button('start-setup', 'Use Home Assistant floors and areas') +
      '<p class="note">Create an editable layout from the rooms in your Home Assistant instance.</p></section></div></dialog>' +
      '<dialog class="wall-dialog" aria-label="Wall elevation"><div class="preview-head"><b>Wall elevation</b>' +
      button('close-wall', 'Close') +
      '</div><div class="stack wall-elevation-body"></div></dialog></main>';
    this.plan = new FloorPlan(this.$('.plan'));
    this.mountTools();
    this.splitResize = new SplitResize(this.$('.views'), this.$('.split-resize'));
    this.floorTabsFit = new ResizeObserver(() => this.fitFloorTabs());
    this.$('.plan').addEventListener('pointerleave', () => this.plan.showSnap(null));
    this.$('.sun-settings').addEventListener('toggle', () => {
      if (!this.$('.sun-settings').open) this.$('.sun-preview').checked = false;
      this.renderSunPreview();
    });
    this.$('.sun-preview').addEventListener('change', () => this.renderSunPreview());
    // The Objects fold of the Floor view list stays open across redraws.
    this.$('.inspector').addEventListener(
      'toggle',
      (event) => {
        if (event.target.matches?.('.floor-view-objects')) this.floorViewObjectsOpen = event.target.open;
      },
      true,
    );
    this.$('#sun-time').addEventListener('input', () => this.renderSunPreview());
    this.$('.sun-compass').addEventListener('click', (event) => {
      if (event.detail === 0) {
        this.$('.sun-north-angle').focus();
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dz = event.clientY - (rect.top + rect.height / 2);
      if (Math.hypot(dx, dz) > 5)
        this.perform(() => this.setNorthAngle(Math.round((Math.atan2(dx, -dz) * 180) / Math.PI)));
    });
    this.$('.snap').value = '.25';
    this.mountMenus();
    this.shadowRoot.addEventListener('click', (event) => {
      // A click outside an open menu closes it.
      for (const menu of this.shadowRoot.querySelectorAll('.tool-picker[open], .header-menu[open]'))
        if (!menu.contains(event.target)) menu.removeAttribute('open');
      const floorTab = event.target.closest('[data-floor-tab]');
      if (floorTab) {
        if (this.session && floorTab.dataset.floorTab !== this.floor.id)
          this.perform(() => this.chooseFloor(floorTab.dataset.floorTab));
        return;
      }
      if (event.target.closest('.elevation-diagram')) {
        this.pickWallElevation(event);
        return;
      }
      const choice = event.target.closest('[data-entity-choice]');
      if (choice) {
        this.selectEntityChoice(choice);
        return;
      }
      if (event.target.matches('[data-entity-search][aria-expanded=false]'))
        this.filterEntities(event.target, '');
      const trigger = event.target.closest('button[data-action]');
      if (trigger) {
        const picker = trigger.closest('.tool-picker, .header-menu');
        if (picker) {
          picker.open = false;
          picker.querySelector('summary').focus({ preventScroll: true });
        }
        this.perform(() => this.action(trigger.dataset.action));
      }
    });
    this.shadowRoot.addEventListener('change', (event) => {
      if (event.target.type !== 'file') this.perform(() => this.changeField(event.target));
    });
    for (const input of this.shadowRoot.querySelectorAll('input[type=file]'))
      input.addEventListener('change', () =>
        this.perform(() =>
          input.matches('.reference-file') ? this.readReference(input) : this.readFile(input),
        ),
      );
    this.$('.catalog-search').addEventListener('input', () => this.renderCatalog());
    this.$('.catalog-category').addEventListener('change', () => this.renderCatalog());
    this.$('.setup-dialog').addEventListener('close', () => {
      if (this.isConnected && this.setupFromOnboarding) {
        this.setupFromOnboarding = false;
        this.openOnboarding();
      }
    });
    this.shadowRoot.addEventListener('input', (event) => this.filterEntities(event.target));
    this.shadowRoot.addEventListener('focusin', (event) => {
      if (event.target.matches('[data-entity-search]')) {
        this.filterEntities(event.target, '');
        event.target.select();
      }
    });
    this.shadowRoot.addEventListener('focusout', (event) => {
      const picker = event.target.closest('.entity-picker');
      if (picker && !picker.contains(event.relatedTarget)) this.closeEntityPicker(picker);
    });
    this.shadowRoot.addEventListener('pointerdown', (event) => {
      if (event.target.closest('[data-entity-choice]')) event.preventDefault();
    });
    this.shadowRoot.addEventListener('keydown', (event) => {
      if (['Enter', ' '].includes(event.key) && event.target.matches('[data-wall-opening]')) {
        event.preventDefault();
        this.pickWallElevation(event);
      } else this.entityKey(event);
    });
    this.$('dialog').addEventListener('close', () => {
      this.$('.preview-body').replaceChildren();
      if (this.viewer) this.viewer.visible = this.view !== 'plan';
    });
    this.$('.preview-body').addEventListener('hass-more-info', (event) => event.stopPropagation());
    this.$('.plan').addEventListener(
      'wheel',
      (e) => {
        if (this.session) {
          e.preventDefault();
          this.plan.zoom(e);
        }
      },
      { passive: false },
    );
    for (const [kind, node] of [
      ['plan', this.$('.plan')],
      ['scene', this.$('.scene')],
    ]) {
      node.addEventListener('pointerdown', (e) => this.pointerDown(kind, e), true);
      node.addEventListener('pointermove', (e) => this.queuePointerMove(kind, e), true);
      node.addEventListener('pointerup', (e) => this.pointerUp(kind, e), true);
      node.addEventListener(
        'pointercancel',
        (e) => {
          if (e.pointerId === this.press?.pointer) this.cancelPointer();
        },
        true,
      );
    }
    this.shadowRoot.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && e.target.matches('.calibration-distance')) {
        e.preventDefault();
        this.perform(() => this.applyReferenceScale());
        return;
      }
      if (e.key === 'Enter' && e.target.matches('svg.plan') && (this.drawingPolygon || this.tool === 'path')) {
        e.preventDefault();
        this.perform(() => this.finishPolygon());
      }
      if (
        e.defaultPrevented ||
        !this.session ||
        this.busy ||
        this.$('dialog[open]') ||
        e.target.closest('input,select,textarea,[contenteditable]')
      )
        return;
      const key = e.key.toLowerCase(),
        modifier = e.ctrlKey || e.metaKey;
      // Single keys pick a tool; Delete or Backspace deletes the selection like
      // its Delete button. Not inside an open menu, and not while a key repeats.
      if (!modifier && !e.altKey && !e.isComposing && !e.repeat && !e.target.closest('.tool-picker[open], .header-menu[open]')) {
        const tool = TOOL_KEYS[key];
        const remove =
          (key === 'delete' || key === 'backspace') &&
          this.selection &&
          this.$('.inspector [data-action="delete"]:not(:disabled)');
        if (tool || remove) {
          e.preventDefault();
          e.stopPropagation();
          this.perform(() => this.action(tool ? 'tool-' + tool : 'delete'));
          return;
        }
      }
      const action =
        modifier && key === 's'
          ? 'apply'
          : modifier && key === 'z'
          ? e.shiftKey
            ? 'redo'
            : 'undo'
          : modifier && key === 'y'
            ? 'redo'
            : modifier && key === 'd' && this.selection?.kind === 'furniture'
              ? 'duplicate'
              : null;
      if (action) {
        e.preventDefault();
        this.perform(() => this.action(action));
      }
    });
    this.renderCatalog();
    fetch(new URL('assets/catalog.json', import.meta.url))
      .then((r) => (r.ok ? r.json() : []))
      .then((items) => {
        this.catalog.push(...items);
        this.renderCatalog();
        if (this.$('.tool-picker')?.open) this.filterTools?.();
      })
      .catch(() => {});
  }
  async perform(action) {
    try {
      await action();
    } catch (error) {
      const message = error.message || String(error);
      this.status(message, true);
      const dialog = this.$('dialog[open]');
      if (dialog) {
        let report = dialog.querySelector('.operation-error');
        if (!report) {
          report = document.createElement('p');
          report.className = 'operation-error';
          report.setAttribute('role', 'alert');
          dialog.append(report);
        }
        report.textContent = t(language(), message);
      }
    }
  }
  status(message, error = false) {
    this.statusMessage = message;
    this.$('.status').textContent = t(language(), message);
    this.$('.status').dataset.error = String(error);
    this.renderToolHint();
  }
  async reload(restore = false, id = this.projectId) {
    if (this.busy || !this._hass?.callWS) return;
    if (this.draftError) {
      if (
        !window.confirm(
          t(language(), 'Reload the saved draft and discard changes that could not be saved?'),
        )
      )
        return;
      clearTimeout(this.draftTimer);
      this.persistedModel = this.session.model;
      this.draftError = null;
    } else await this.flushDraft();
    this.busy = true;
    try {
      const request = {
        type: BASE + (restore ? 'restore' : 'get'),
        ...(restore ? {} : { include_reference_images: true }),
        ...(id ? { project_id: id } : {}),
      };
      if (restore) request.expected_revision = this.projectRevision;
      const payload = await this._hass.callWS(request);
      this.accept(payload);
      const working = await this._hass.callWS({
        type: BASE + 'draft_get',
        ...(this.projectId ? { project_id: this.projectId } : {}),
      });
      this.drafts = working.drafts;
      if (!this.projectId && this.drafts.length) {
        this.busy = false;
        return this.reload(false, this.drafts.at(-1).id);
      }
      const model = working.draft?.model || payload.model || blankModel();
      this.projectId ||= model.id;
      this.draftRevision = working.draft?.revision || 0;
      this.savedRevision = working.draft?.base_revision ?? payload.project_revision ?? 0;
      void this.loadAreas();
      this.useModel(model, !!working.draft);
      this.persistedModel = this.session.model;
      this.status(
        working.draft
          ? 'Draft recovered. Save when ready to update the dashboard.'
          : restore
            ? 'Previous revision restored.'
            : payload.model
              ? 'Saved home loaded.'
              : 'Draw a room or import your home.',
      );
      // An open tab keeps running the previous frontend after an update and restart.
      if (payload.version && payload.version !== VERSION)
        this.status('Dimensional Home was updated. Reload this page before editing.', true);
      if (!working.draft && !payload.model && !this.projects.length && !this.drafts.length)
        this.openOnboarding();
    } catch (error) {
      this.status(error.message || String(error), true);
    } finally {
      this.busy = false;
      this.renderControls();
    }
  }
  accept(payload) {
    this.projectRevision = payload.revision;
    this.savedRevision = payload.project_revision || 0;
    this.canRestore = payload.can_restore;
    this.projects = payload.projects || [];
    this.projectId = payload.project_id;
  }
  newProject(model, projectId = blankModel().id) {
    this.projectId = projectId;
    this.draftError = null;
    this.draftRevision = 0;
    this.savedRevision = 0;
    this.canRestore = false;
    this.persistedModel = null;
    this.useModel(model, true);
  }
  openOnboarding() {
    const dialog = this.$('.onboarding-dialog');
    dialog.querySelector('.operation-error')?.remove();
    if (!dialog.open) dialog.showModal();
  }
  async startProject(kind, model = blankModel()) {
    this.busy = true;
    try {
      if (kind === 'demo') {
        const response = await fetch(new URL('demo-model.json', import.meta.url));
        if (!response.ok) throw Error('The fictional demo could not be loaded.');
        const projectId = model.id;
        model = readModel(await response.json());
        model.id = projectId;
      }
      await this.flushDraft();
      this.newProject(model, model.id);
      void this.loadAreas();
      this.setupFromOnboarding = false;
      this.$('.onboarding-dialog[open]')?.close();
      this.$('.setup-dialog[open]')?.close();
      const draw = !model.floors.some((floor) => floor.rooms.length);
      if (draw) {
        this.roomShape = 'rectangle';
        this.setTool('room');
        this.$('.plan').focus();
      }
      await this.flushDraft();
      this.status(
        draw
          ? 'Pick two points on the floor plan to draw your first room. You can save with or without linked devices.'
          : kind === 'demo'
            ? 'Fictional demo opened as a draft. Explore the house or save it to the dashboard.'
            : 'Home Assistant layout added. Drag rooms into position in 2D, then save to update the dashboard.',
      );
    } finally {
      this.busy = false;
      this.renderControls();
      this.scheduleDraft();
    }
  }
  async readReference(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file || !this.session || this.busy || this.floor.reference_image?.locked) return;
    const upload = Symbol();
    this.referenceUpload = upload;
    const session = this.session;
    const floor = this.floor;
    const reference = await makeReference(file, boxFor(floor.footprint));
    if (
      this.referenceUpload !== upload ||
      !this.isConnected ||
      this.busy ||
      this.session !== session ||
      this.floor.id !== floor.id ||
      this.floor.reference_image?.locked
    )
      return;
    const total = JSON.stringify(this.session.model).length - (this.floor.reference_image?.src.length || 0);
    if (total + reference.src.length > 1_900_000)
      throw Error('This project is too large for another reference image.');
    if (this.view === 'scene') this.view = 'split';
    this.setTool('select');
    this.setReference(reference, true);
    this.status('Image loaded. Calibrate it using a known distance.');
  }
  setReference(reference, fit = false) {
    validateReference(reference);
    this.edit((floor) => {
      if (reference) floor.reference_image = reference;
      else delete floor.reference_image;
      if (fit) this.plan.fit(floor, 0.9, this.exterior);
    }, undefined, false);
  }
  pickCalibrationPoint(point) {
    if (this.calibrationPoints) return;
    if (!this.anchor) {
      this.anchor = point;
      this.status('Pick the second point on the image.');
      return;
    }
    this.calibrationPoints = [this.anchor, point];
    this.anchor = null;
    this.refresh();
    this.$('.calibration-distance').focus();
    this.status('Enter the real distance between the two points.');
  }
  applyReferenceScale() {
    if (!this.calibrationPoints || this.tool !== 'calibrate') return;
    const field = this.$('.calibration-distance');
    if (!field.reportValidity()) return;
    const reference = calibrateReference(
      this.floor.reference_image,
      ...this.calibrationPoints,
      field.valueAsNumber,
    );
    this.setTool('select');
    this.setReference(reference, true);
    this.status('Image calibrated. You can trace the walls to scale.');
  }
  renderReferenceControls() {
    const reference = this.floor.reference_image;
    const disabled = reference?.locked ? 'disabled' : '';
    const control = (id, label, min, max) =>
      '<label>' + label + '<input type="number" data-reference-field="' + id +
      '" min="' + min + '" max="' + max + '" step="any" ' +
      (id === 'opacity' ? '' : disabled) + '></label>';
    const container = this.$('.reference-controls');
    const content =
      button('upload-reference', reference ? 'Replace image' : 'Upload image', disabled) +
      (reference
        ? '<div class="reference-fields">' +
          control('x', 'X offset (m)', -500, 500) +
          control('z', 'Z offset (m)', -500, 500) +
          control('rotation', 'Rotation (°)', -180, 180) +
          control('opacity', 'Opacity', 0.05, 1) +
          '</div>' +
          button('calibrate-reference', 'Calibrate image', disabled) +
          (this.calibrationPoints
            ? '<label>Known distance (m)<input class="calibration-distance" type="number" min="0.05" max="500" step="any" required></label>' +
              button('apply-reference-scale', 'Set scale', 'class="primary"')
            : '') +
          button('toggle-reference-lock', reference.locked ? 'Unlock image' : 'Lock image') +
          button('remove-reference', 'Remove image', disabled)
        : '');
    if (this.referenceControlsHTML !== content) {
      this.referenceControlsHTML = content;
      container.innerHTML = content;
      localizeUI(container, language());
    }
    if (reference) {
      const values = {
        x: Number(reference.origin[0].toFixed(3)),
        z: Number(reference.origin[1].toFixed(3)),
        rotation: reference.rotation,
        opacity: reference.opacity,
      };
      for (const input of container.querySelectorAll('[data-reference-field]')) {
        const value = values[input.dataset.referenceField];
        if (input.valueAsNumber !== value) input.value = value;
      }
    }
  }
  useModel(model, dirty = false) {
    this.cancelPointer();
    this.measurement = null;
    this.calibrationPoints = null;
    this.$('.sun-preview').checked = false;
    this.session = new EditorSession(model);
    if (!dirty) this.persistedModel = this.session.model;
    if (dirty) this.session.base = null;
    this.floorId = model.default_floor || model.floors[0].id;
    if (!this.session.model.floors.some((f) => f.id === this.floorId))
      this.floorId = model.floors[0].id;
    this.selection = null;
    this.anchor = null;
    this.points = [];
    this.tool = 'select';
    this.exterior = false;
    this.plan.fit(this.floor);
    this.refresh(true);
  }
  get floor() {
    return (
      this.session.model.floors.find((f) => f.id === this.floorId) || this.session.model.floors[0]
    );
  }
  get item() {
    return this.selection && this.object(this.floor, this.selection.kind, this.selection.id);
  }
  object(floor, kind, id) {
    return kind === 'outdoor'
      ? outdoorItems(floor).find((item) => item.id === id)
      : kind === 'roof'
        ? roofById(floor, id)
        : kind === 'areas'
          ? [...(floor.areas || []), ...(floor.site?.surfaces || [])].find((a) => a.id === id)
          : floor[kind]?.find((a) => a.id === id);
  }
  scheduleDraft() {
    if (this.busy || this.session.model === this.persistedModel) return;
    clearTimeout(this.draftTimer);
    this.draftTimer = setTimeout(
      () =>
        this.flushDraft().catch((error) => {
          this.draftError = error.message || String(error);
          this.status(this.draftError, true);
          this.renderDraftStatus();
        }),
      650,
    );
  }
  async flushDraft() {
    clearTimeout(this.draftTimer);
    if (this.draftSaving) await this.draftSaving;
    if (!this.session || this.session.model === this.persistedModel) return;
    const session = this.session,
      model = session.model,
      id = this.projectId;
    this.draftSaving = this._hass.callWS({
      type: BASE + 'draft_save',
      project_id: id,
      model,
      expected_revision: this.draftRevision,
      base_revision: this.savedRevision,
    });
    try {
      const result = await this.draftSaving;
      if (this.session === session) {
        this.draftRevision = result.draft.revision;
        this.persistedModel = model;
        this.drafts = result.drafts;
        this.draftError = null;
        if (this.isConnected) this.renderDraftStatus();
      }
    } catch (error) {
      this.draftError = error.message || String(error);
      throw error;
    } finally {
      this.draftSaving = null;
    }
    if (this.session === session && session.model !== this.persistedModel) await this.flushDraft();
  }
  async discardDraft(restore = false) {
    if (
      !window.confirm(
        t(
          language(),
          restore
            ? 'Restore the previous saved house and discard this draft?'
            : 'Discard this draft and reopen the last saved house?',
        ),
      )
    )
      return;
    clearTimeout(this.draftTimer);
    if (this.draftSaving) await this.draftSaving;
    await this._hass.callWS({
      type: BASE + 'draft_delete',
      project_id: this.projectId,
      expected_revision: this.draftRevision,
    });
    this.persistedModel = this.session.model;
    this.draftError = null;
    this.draftRevision = 0;
    await this.reload(restore);
  }
  async commitImport() {
    if (!this.pendingImport || this.busy) return;
    this.busy = true;
    this.renderControls();
    try {
      const repair = this.$('.import-repair')?.checked;
      const model = readModel(repair ? this.pendingImport.repaired : this.pendingImport.source);
      await this._hass.callWS({ type: BASE + 'validate', model });
      await this.flushDraft();
      if (this.$('.file-replace').checked) {
        this.edit((_, draft) => {
          for (const key of Object.keys(draft)) delete draft[key];
          Object.assign(draft, model);
        });
        this.chooseFloor(model.default_floor || model.floors[0].id);
      } else this.newProject(model);
      await this.flushDraft();
      this.pendingImport = null;
      this.$('.file-dialog').close();
      this.status('Imported draft saved. Preview it before saving to the dashboard.');
    } finally {
      this.busy = false;
      this.renderControls();
      this.scheduleDraft();
    }
  }
  async openSetup(fromOnboarding = false) {
    const dialog = this.$('.setup-dialog');
    dialog.querySelector('.operation-error')?.remove();
    const body = this.$('.setup-body');
    body.textContent = t(language(), 'Loading Home Assistant areas and devices…');
    const request = Symbol();
    this.setupRequest = request;
    this.setupFromOnboarding = fromOnboarding;
    this.setupModel = fromOnboarding ? blankModel() : this.session.model;
    this.$('.onboarding-dialog[open]')?.close();
    dialog.showModal();
    try {
      const { registry, incomplete } = await this.readRegistries();
      if (!dialog.open || this.setupRequest !== request) return;
      this.haAreas = registry.area;
      this.setupOptions = setupChoices(this.setupModel, registry, this._hass.states || {});
      this.setupGroups = setupFloorGroups(registry, this.setupOptions);
      const roomOptions = (area) =>
        '<div class="setup-room"><label class="make-default"><input type="checkbox" data-setup-area="' +
        this.setupOptions.indexOf(area) + '" checked> <span data-user-text>' + esc(area.name) + '</span>' +
        '</label><small>' + (area.existing ? 'Linked room' : 'New room') + '</small>' +
        (area.entities.length
          ? '<details><summary>Optional device links</summary><div class="stack">' +
            area.entities.map((entity) =>
              '<label class="make-default"><input type="checkbox" data-setup-entity="' +
              esc(entity.id) + '"> <span data-user-text>' + esc(entity.name) + '</span> <small>' +
              esc(t(language(), entity.label)) + ' · ' + esc(entity.id) +
              '</small></label>',
            ).join('') + '</div></details>'
          : '') + '</div>';
      body.innerHTML =
        '<p>Choose the Home Assistant floors and rooms to add. The starter layout can be moved and resized.</p>' +
        (incomplete
          ? '<p class="note" role="status">Some Home Assistant registries could not be read. Available rooms and devices are listed below.</p>'
          : '') +
        this.setupGroups.map((group, index) =>
          '<section class="setup-floor"><strong data-user-text>' + esc(group.floorName) + '</strong>' +
          (group.floorId !== null
            ? '<label class="make-default"><input type="checkbox" data-setup-floor="' + index +
              '" checked> Include floor</label>'
            : '') +
          (group.rooms.length
            ? group.rooms.map(roomOptions).join('')
            : '<p class="note">No areas are assigned to this floor.</p>') + '</section>',
        ).join('') +
        (this.setupGroups.length
          ? button('apply-setup', 'Add selected to draft', 'class="primary"')
          : '<p>No Home Assistant floors or areas are configured. You can draw a room in a blank project.</p>' +
            (fromOnboarding ? button('start-blank', 'Start with a blank project', 'class="primary"') : ''));
      localizeUI(dialog, language());
    } catch (error) {
      if (dialog.open && this.setupRequest === request)
        body.textContent = error.message || String(error);
    }
  }
  async commitSetup() {
    const selected = new Set(
      [...this.shadowRoot.querySelectorAll('[data-setup-entity]:checked:not(:disabled)')].map(
        (e) => e.dataset.setupEntity,
      ),
    );
    const areas = [...this.shadowRoot.querySelectorAll('[data-setup-area]:checked:not(:disabled)')].map(
      (e) => this.setupOptions[Number(e.dataset.setupArea)],
    );
    const floors = [...this.shadowRoot.querySelectorAll('[data-setup-floor]:checked')].map(
      (e) => this.setupGroups[Number(e.dataset.setupFloor)],
    );
    if (!areas.length && !floors.length) throw Error('Select a floor or room to continue.');
    if (this.setupFromOnboarding) {
      const model = structuredClone(this.setupModel);
      applySetup(model, areas, selected, floors);
      await this.startProject('setup', model);
      return;
    }
    this.edit((_, model) => applySetup(model, areas, selected, floors));
    this.$('.setup-dialog').close();
    this.chooseFloor(this.session.model.floors[0].id);
    await this.flushDraft();
    this.setTool('select');
    this.status('Home Assistant layout added. Drag rooms into position in 2D, then save to update the dashboard.');
  }
  async loadAreas() {
    try {
      this.haAreas = await this._hass.callWS({ type: 'config/area_registry/list' });
    } catch {
      this.haAreas = [];
    }
    if (this.isConnected && this.session && this.selection) this.renderInspector();
  }
  async readRegistries() {
    const names = ['floor', 'area', 'device', 'entity'];
    const responses = await Promise.allSettled(
      names.map((name) => this._hass.callWS({ type: 'config/' + name + '_registry/list' })),
    );
    const registry = Object.fromEntries(names.map((name, i) => {
      const response = responses[i];
      return [name, response.status === 'fulfilled' && Array.isArray(response.value) ? response.value : []];
    }));
    return { registry, incomplete: responses.some((response) => response.status === 'rejected') };
  }
  async openDeviceReview() {
    const dialog = this.$('.device-review-dialog');
    const body = this.$('.device-review-body');
    const request = Symbol();
    this.reviewRequest = request;
    body.textContent = t(language(), 'Loading Home Assistant areas and devices…');
    dialog.showModal();
    const { registry, incomplete } = await this.readRegistries();
    if (!dialog.open || this.reviewRequest !== request) return;
    const { groups, counts } = deviceReview(this.session.model, registry, this._hass.states || {});
    const labels = { linked: 'Linked', unplaced: 'Unplaced', unavailable: 'Unavailable' };
    this.reviewTargets = [];
    body.innerHTML =
      (incomplete ? '<p class="note">Some Home Assistant registries could not be read.</p>' : '') +
      '<dl class="device-review-counts">' +
      Object.entries(labels).map(([status, label]) =>
        '<div><dt>' + label + '</dt><dd>' + counts[status] + '</dd></div>',
      ).join('') + '</dl>' +
      groups.map((group) => {
        const title = group.name || (group.house ? 'Whole project' : group.floorId ? 'Outside rooms' : 'No Home Assistant area');
        const rows = Object.entries(labels).map(([status, label]) => {
          if (!group[status].length) return '';
          return '<h3>' + label + '</h3>' + group[status].map((row) => {
            const target = !row.isLinked && row.available
              ? button('review-place-' + (this.reviewTargets.push({ id: row.id, floorId: group.floorId }) - 1), 'Place on plan')
              : '';
            return '<div class="device-review-row"><div><strong data-user-text>' + esc(row.name) +
              '</strong><small>' + esc(row.id) + (status === 'unavailable' && row.isLinked ? ' · ' + t(language(), 'Linked') : '') +
              '</small></div>' + target + '</div>';
          }).join('');
        }).join('');
        return '<details class="device-review-group"' + (group.floorId === this.floor.id && rows ? ' open' : '') +
          '><summary>' +
          (group.name
            ? '<strong data-user-text>' + esc(group.name) + '</strong>'
            : '<strong>' + esc(t(language(), title)) + '</strong>') +
          (group.floorName ? '<small data-user-text>' + esc(group.floorName) + '</small>' : '') +
          (group.undrawn ? '<small>Area without a drawn room</small>' : '') +
          '</summary>' + (rows || '<p class="note">No devices found here.</p>') + '</details>';
      }).join('') +
      (groups.length ? '' : '<p class="note">No devices found in this project or Home Assistant.</p>');
    localizeUI(body, language());
  }
  areaOptions(value) {
    const choices = new Map(this.haAreas.map((area) => [area.area_id, area.name]));
    if (value && !choices.has(value))
      choices.set(value, value + ' (' + t(language(), 'Unavailable').toLowerCase() + ')');
    return (
      option('', '— No Home Assistant area —') +
      [...choices]
        .sort((a, b) => a[1].localeCompare(b[1]))
        .map(([id, name]) => option(id, name).replace('<option ', '<option data-user-text '))
        .join('')
    );
  }
  canEdit(kind) {
    if (kind === 'floor-badge') return !this.layerState.walls.hidden;
    const layer =
      this.layerState[kind === 'outdoor' ? 'areas' : kind === 'roof' ? 'walls' : layerFor[kind]];
    return !!layer && !layer.hidden && !layer.locked;
  }
  edit(change, movedFurnitureId, rebuildScene = true) {
    const floorId = this.floor.id;
    const result = this.session.change((model) =>
      change(
        model.floors.find((f) => f.id === floorId),
        model,
      ),
    );
    const item = movedFurnitureId && this.object(this.floor, 'furniture', movedFurnitureId);
    const updated = item && this.viewer?.relocateFurniture(floorId, item);
    this.refresh(rebuildScene && !updated);
    return result;
  }
  pickItem(kind, item) {
    this.selection = item
      ? { kind, id: kind === 'roof' ? (item === this.floor.roof ? 'roof' : item.id) : item.id }
      : null;
    this.refresh();
  }
  setTool(tool) {
    this.tool = tool;
    this.calibrationPoints = null;
    if (tool !== 'roof-draw') this.roofTarget = null;
    if (tool === 'light' && !this.device?.startsWith('light.')) this.device = '';
    if (tool === 'weather' && !/^(weather|sensor)\./.test(this.device || '')) this.device = '';
    if (['outdoor', 'path', 'weather'].includes(tool) || Object.hasOwn(OUTDOOR_TOOLS, tool)) {
      if (!this.exterior || tool === 'outdoor' || tool === 'path') this.plan.fit(this.floor, 3, true);
      this.exterior = true;
    }
    this.anchor = null;
    this.points = [];
    this.cancelPointer();
    this.measurement = null;
    if (PLAN_TOOLS.includes(tool) && this.view === 'scene') this.view = 'split';
    if (
      ['door', 'window', 'sliding', 'stair', 'furniture', 'device'].includes(tool) &&
      this.view === 'plan'
    )
      this.view = 'split';
    this.refresh();
    const text =
      tool === 'calibrate'
        ? 'Pick two points with a known distance on the image.'
        : tool === 'measure'
        ? 'Click two points to measure the distance.'
        : tool === 'select'
          ? 'Click an object to edit it, or drag it to move it.'
          : tool === 'pan'
            ? 'Drag the floor plan to pan.'
            : tool === 'path'
              ? 'Click points along the middle of the path, then double-click the last point or press Enter.'
            : this.drawingPolygon
              ? 'Click the corners, then click the first corner or Finish polygon.'
              : tool === 'room'
                ? 'Click two opposite corners on the floor plan to draw a room.'
                : tool === 'wall'
                  ? 'Click where the wall starts and where it ends.'
                  : tool === 'roof-draw'
                    ? 'Click two opposite corners of the roof on the floor plan.'
                    : PLAN_TOOLS.includes(tool)
                      ? 'Click two opposite corners of the area on the floor plan.'
                      : ['device', 'light', 'weather'].includes(tool)
                        ? 'Choose an entity, then click where to place it.'
                        : ['door', 'window', 'sliding'].includes(tool)
                          ? 'Click a wall on the floor plan or in 3D to place it.'
                          : 'Click a position on the floor plan or in 3D.';
    this.status(text);
  }
  get drawingPolygon() {
    return this.tool === 'room'
      ? this.roomShape === 'polygon'
      : AREA_TOOLS.includes(this.tool) && this.areaShape === 'polygon';
  }
  renderDrawing() {
    this.$('.area-tools').hidden = !AREA_TOOLS.includes(this.tool);
    this.$('.outdoor-material-tools').hidden = this.tool !== 'outdoor';
    this.$('.outdoor-material').value = this.outdoorMaterial;
    this.$('.path-tools').hidden = this.tool !== 'path';
    this.$('.path-preset').value = this.pathPreset;
    this.$('.path-width').value = this.pathWidth;
    this.$('[data-action="finish-path"]').disabled = this.points.length < 2;
    this.$('.room-tools').hidden = this.tool !== 'room';
    this.$('.room-shape').value = this.roomShape;
    this.$('.wall-options').hidden = this.tool !== 'wall';
    this.$('.wall-type').value = this.wallType;
    this.$('.area-shape').value = this.areaShape;
    const finish = this.$('[data-action="finish-polygon"]');
    finish.hidden = !this.drawingPolygon;
    finish.disabled = this.points.length < 3;
    this.$('[data-action="undo"]').disabled =
      !this.points.length && !this.session?.undoStack.length;
  }
  // Middle-click or Alt+click: add a corner on a side of an area or room, or
  // remove a corner. A room only takes or loses a corner on a straight side,
  // so its walls, doors and windows stay as they are.
  editCorner(hit, point) {
    if (!point) return;
    const reach = 12 / Math.max(0.01, this.plan.svg.getScreenCTM()?.a || 1),
      outlineOf = (kind, item) => (kind === 'rooms' ? item.polygon || rectangle(item.rect) : item.polygon);
    const candidates = [this.selection, hit].filter(
      (choice) => choice && ['areas', 'rooms'].includes(choice.kind) && this.canEdit(choice.kind),
    );
    for (const { kind, id } of candidates) {
      const item = this.object(this.floor, kind, id),
        target = item && outlineTarget(outlineOf(kind, item), point, reach);
      if (!target) continue;
      const adding = target.side !== undefined;
      this.edit((floor) => {
        const current = this.object(floor, kind, id),
          points = outlineOf(kind, current);
        if (kind === 'areas') {
          delete current.shape;
          this.updateOutline(
            floor,
            current,
            adding ? insertCorner(points, target.side, target.at) : removeCorner(points, target.corner),
          );
          return;
        }
        if (adding) {
          current.polygon = insertCorner(points, target.side, target.at);
          return;
        }
        const n = points.length,
          [a, b, c] = [-1, 0, 1].map((step) => points[(target.corner + step + n) % n]),
          span = Math.hypot(c[0] - a[0], c[1] - a[1]),
          off = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / (span || 1);
        if (off > 0.005)
          throw Error('Only a room corner on a straight side can be removed. Drag it in line with its neighbours first.');
        current.polygon = removeCorner(points, target.corner);
      });
      this.pickItem(kind, this.object(this.floor, kind, id));
      this.status(adding ? 'Corner added. Drag it to shape the outline.' : 'Corner removed.');
      return;
    }
    this.status('Middle-click or Alt+click a side of a room or area to add a corner, or a corner to remove it.');
  }
  // A new outdoor area gets the chosen surface and a name for it.
  newAreaFields() {
    if (this.tool !== 'outdoor') return {};
    const material = this.outdoorMaterial in OUTDOOR_MATERIALS ? this.outdoorMaterial : 'deck';
    return { material, name: t(language(), OUTDOOR_NAMES[material]) };
  }
  // The preview while drawing: the outline so far, or the strip of a path.
  drawGuide(cursor = null) {
    if (this.tool !== 'path') {
      this.plan.outlineGuide(this.points, { cursor });
      return;
    }
    const line = cursor ? [...this.points, cursor] : this.points;
    let outline = null;
    try {
      if (line.length >= 2) outline = pathOutline(line, this.pathWidth);
    } catch {
      /* Too short to widen yet. */
    }
    this.plan.pathGuide(this.points, outline, cursor);
  }
  finishPath() {
    if (this.tool !== 'path' || !this.canEdit('areas')) return;
    if (this.points.length < 2) throw Error('Click at least two points for a path.');
    const preset = PATH_PRESETS[this.pathPreset] || PATH_PRESETS.garden,
      outline = pathOutline(this.points, this.pathWidth);
    if (!outline) throw Error('The path crosses itself. Draw it with gentler turns.');
    const item = this.edit((floor) =>
      addPolygonArea(floor, outline, true, false, {
        material: preset.material,
        name: t(language(), preset.name),
      }),
    );
    this.setTool('select');
    this.pickItem('areas', item);
    this.status('Path created. Drag its corners to adjust it, or change its surface in Properties.');
  }
  finishPolygon() {
    if (this.tool === 'path') return this.finishPath();
    const room = this.tool === 'room',
      collection = room ? 'rooms' : 'areas';
    if (!this.drawingPolygon || !this.canEdit(collection)) return;
    const item = this.edit((floor) =>
      room
        ? addPolygonRoom(floor, this.points)
        : addPolygonArea(floor, this.points, this.tool === 'outdoor', false, this.newAreaFields()),
    );
    this.setTool('select');
    this.pickItem(collection, item);
    this.status(
      room
        ? 'Freeform room created. Drag its corners to adjust it.'
        : 'Area created. Name it in Properties, or drag its corners to adjust it.',
    );
  }
  openWallElevation() {
    if (this.selection?.kind !== 'walls' || !this.item || !this.canEdit('walls')) return;
    this.wallViewId = this.item.id;
    this.wallOpeningId = null;
    this.wallOpeningKind = 'window';
    this.renderWallElevation();
    this.$('.wall-dialog').showModal();
  }
  renderWallElevation() {
    const wall = this.object(this.floor, 'walls', this.wallViewId);
    if (!wall) return;
    const profile = wallProfile(this.session.model, this.floor, wall);
    const opening = this.floor.openings.find(
      (item) => item.id === this.wallOpeningId && item.wall === wall.id,
    );
    const kind = opening?.kind || this.wallOpeningKind;
    const size = {
      window: [1.1, 1.1, 0.85],
      door: [0.9, 2.05, 0],
      sliding: [2.25, 2.05, 0],
      garage: [2.5, 2.25, 0],
    };
    const [width, height, sill] = size[kind];
    const input = (key, label, value) =>
      '<label>' +
      label +
      '<input class="elevation-' +
      key +
      '" type="number" step="0.01" value="' +
      esc(value) +
      '"></label>';
    this.$('.wall-elevation-body').innerHTML =
      '<svg class="elevation-diagram" aria-label="Front view of wall"></svg>' +
      '<p class="note">Click a window or door to edit it, or click the wall to position an opening. Measurements use the start of the wall as zero.</p>' +
      '<div class="fields"><label>Opening type<select class="elevation-kind" ' +
      (opening ? 'disabled' : '') +
      '>' +
      Object.entries({
        window: 'Window',
        door: 'Door',
        sliding: 'Sliding door',
        garage: 'Garage door',
      })
        .map(([value, name]) => option(value, name))
        .join('') +
      '</select></label>' +
      input(
        'offset',
        'Center from wall start (m)',
        Number((opening?.offset ?? profile.length / 2).toFixed(3)),
      ) +
      input('width', 'Width (m)', opening?.width ?? width) +
      input('height', 'Height (m)', opening?.height ?? height) +
      (kind === 'window' ? input('sill', 'Sill height (m)', opening?.sill ?? sill) : '') +
      '</div>' +
      '<div class="row">' +
      button('save-wall-opening', opening ? 'Save opening' : 'Add opening', 'class="primary"') +
      (opening
        ? button('new-wall-opening', 'New opening') +
          button('select-wall-opening', 'Open properties')
        : '') +
      '</div>' +
      '<div class="row elevation-split">' +
      input('split', 'Split distance from start (m)', Number((profile.length / 2).toFixed(3))) +
      button('split-wall', 'Split wall') +
      '</div>';
    this.$('.elevation-kind').value = kind;
    this.$('.wall-dialog .operation-error')?.remove();
    renderWallElevation(
      this.$('.elevation-diagram'),
      this.floor,
      wall,
      profile,
      this.wallOpeningId,
    );
    localizeUI(this.$('.wall-dialog'), language());
  }
  pickWallElevation(event) {
    const opening = event.target.closest('[data-wall-opening]');
    if (opening) {
      this.wallOpeningId = opening.dataset.wallOpening;
      this.renderWallElevation();
      return;
    }
    if (!event.target.matches('.elevation-wall')) return;
    const svg = this.$('.elevation-diagram');
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
    const profile = wallProfile(
      this.session.model,
      this.floor,
      this.object(this.floor, 'walls', this.wallViewId),
    );
    const width = this.$('.elevation-width').valueAsNumber;
    if (!Number.isFinite(width) || width > profile.length) return;
    this.$('.elevation-offset').value = Math.max(
      width / 2,
      Math.min(profile.length - width / 2, point.x),
    ).toFixed(3);
    const sill = this.$('.elevation-sill');
    if (sill)
      sill.value = Math.max(
        0,
        Math.min(
          -point.y,
          profile.topAt(point.x) - this.$('.elevation-height').valueAsNumber - 0.1,
        ),
      ).toFixed(3);
  }
  commitWallOpening() {
    if (!this.canEdit('openings')) return;
    const wall = this.object(this.floor, 'walls', this.wallViewId);
    const kind = this.$('.elevation-kind').value;
    const offset = this.$('.elevation-offset').valueAsNumber,
      width = this.$('.elevation-width').valueAsNumber;
    const height = this.$('.elevation-height').valueAsNumber,
      sill = this.$('.elevation-sill')?.valueAsNumber ?? 0;
    const profile = wallProfile(this.session.model, this.floor, wall);
    if (
      sill + height >
      Math.min(profile.topAt(offset - width / 2), profile.topAt(offset + width / 2)) - 0.1 + 0.001
    )
      throw Error('The opening is too tall at this position.');
    const opening = this.edit((floor) =>
      saveWallOpening(
        floor,
        this.object(floor, 'walls', wall.id),
        { kind, offset, width, height, sill },
        this.wallOpeningId,
      ),
    );
    this.wallOpeningId = opening.id;
    this.renderWallElevation();
    this.status('Opening saved.');
  }
  commitWallSplit() {
    if (!this.canEdit('walls')) return;
    const offset = this.$('.elevation-split input').valueAsNumber;
    this.edit((floor) => splitWall(floor, this.object(floor, 'walls', this.wallViewId), offset));
    this.$('.wall-dialog').close();
    this.status('Wall split. Doors, windows, and entity links were kept.');
  }
  updateOutline(floor, item, outline) {
    validateAreaPolygon(outline);
    item.polygon = outline;
    this.resurface(floor, item);
  }
  // Furniture and devices on an outdoor surface follow its height, and what
  // rests on furniture stays on its top. Without an item, every surface counts.
  resurface(floor, item = null) {
    if (item && !(item.outdoor || floor.site?.surfaces?.includes(item))) return;
    const follow = floor.furniture.map((piece) => keepResting(floor, piece));
    for (const object of [...floor.furniture, ...floor.markers]) setSurface(floor, object);
    for (const done of follow) done();
  }
  async action(action) {
    // Any other action ends a pending double click on the plan.
    this.lastClick = null;
    if (action.startsWith('remove-corner-')) {
      if (this.selection?.kind !== 'areas' || !this.item || !this.canEdit('areas')) return;
      const index = Number(action.slice(14));
      this.edit((floor) => {
        const area = this.object(floor, 'areas', this.selection.id);
        delete area.shape;
        this.updateOutline(floor, area, removeCorner(area.polygon, index));
      });
      this.status('Corner removed.');
      return;
    }
    if (action.startsWith('remove-hill-')) {
      if (this.selection?.kind !== 'areas' || !this.item || !this.canEdit('areas')) return;
      const index = Number(action.slice(12));
      this.edit((floor) => {
        const area = this.object(floor, 'areas', this.selection.id);
        area.hills = hillsOf(area).filter((_, i) => i !== index);
        if (!area.hills.length) delete area.hills;
        this.resurface(floor, area);
      });
      this.status('Hill removed.');
      return;
    }
    if (action === 'menu') {
      this.dispatchEvent(new Event('hass-toggle-menu', { bubbles: true, composed: true }));
      return;
    }
    if (action === 'toggle-project-sidebar' || action === 'toggle-properties-sidebar') {
      const panel = this.$('#' + action.slice(7));
      panel.hidden = !panel.hidden;
      panel.parentElement.classList.toggle(action.slice(7) + '-hidden', panel.hidden);
      this.$('[data-action="' + action + '"]').setAttribute('aria-expanded', String(!panel.hidden));
      return;
    }
    if (action === 'close-wall') {
      this.$('.wall-dialog').close();
      return;
    }
    if (action === 'close-onboarding') {
      this.$('.onboarding-dialog').close();
      return;
    }
    if (action === 'close-device-review') {
      this.$('.device-review-dialog').close();
      return;
    }
    if (action === 'close-setup') {
      this.$('.setup-dialog').close();
      return;
    }
    if (action === 'close-file') {
      this.$('.file-dialog').close();
      return;
    }
    if (this.busy) return;
    if (action === 'new-project') {
      this.openOnboarding();
      return;
    }
    if (action === 'start-demo' || action === 'start-blank') {
      await this.startProject(action.slice(6));
      return;
    }
    if (action === 'start-setup') {
      await this.openSetup(true);
      return;
    }
    if (action === 'setup') {
      await this.openSetup();
      return;
    }
    if (action === 'apply-setup') {
      await this.commitSetup();
      return;
    }
    if (action === 'confirm-import') {
      await this.commitImport();
      return;
    }
    if (action === 'import' || action === 'repair') {
      this.openFile(action);
      return;
    }
    if (!this.session) {
      if (action === 'reload') await this.reload();
      return;
    }
    if (action === 'device-review') {
      await this.openDeviceReview();
      return;
    }
    if (action.startsWith('review-place-')) {
      const target = this.reviewTargets?.[Number(action.slice(13))];
      if (!target) return;
      this.$('.device-review-dialog').close();
      if (target.floorId && target.floorId !== this.floor.id) this.chooseFloor(target.floorId);
      this.device = target.id;
      this.setTool('device');
      if (this.view !== 'plan') {
        this.view = 'plan';
        this.refresh();
      }
      this.$('.plan').focus();
      return;
    }
    if (action === 'search-catalog') {
      // Show all from the tool search: the catalog, filtered by the same words.
      this.catalogView = 'models';
      this.$('.catalog-category').value = '';
      this.$('.catalog-search').value = this.$('.tool-search').value.trim();
      this.renderCatalog();
      this.$('.catalog-dialog').showModal();
      this.$('.catalog-search').focus();
      return;
    }
    if (action === 'browse-models' || action === 'browse-room-sets') {
      this.catalogView = action.slice(7);
      this.renderCatalog();
      return;
    }
    if (action.startsWith('room-set-')) {
      const set = ROOM_SETS.find((entry) => entry.id === action.slice(9));
      if (!set) return;
      const pieces = roomSetModels(set, this.catalog);
      if (pieces.some((piece) => !piece.item)) throw Error('Some room set models could not be loaded.');
      this.roomSet = { ...set, pieces };
      this.$('.catalog-dialog').close();
      this.setTool('furniture');
      return;
    }
    if (action === 'tool-furniture') {
      this.$('.catalog-dialog').showModal();
      this.$('.catalog-search').focus();
      return;
    }
    if (action.startsWith('tool-')) return this.setTool(action.slice(5));
    if (action.startsWith('view-')) {
      this.cancelPointer();
      this.view = action.slice(5);
      if (this.view === 'scene' && this.tool === 'calibrate') {
        this.setTool('select');
        return;
      }
      this.refresh();
      return;
    }
    if (action.startsWith('catalog-')) {
      this.furniture = this.catalog.find((item) => item.id === action.slice(8));
      this.roomSet = null;
      this.$('.catalog-dialog').close();
      this.setTool('furniture');
      this.renderCatalog();
      return;
    }
    if (action.startsWith('hide-') || action.startsWith('lock-')) {
      const [verb, key] = action.split('-'),
        property = verb === 'hide' ? 'hidden' : 'locked';
      this.layerState[key][property] = !this.layerState[key][property];
      this.anchor = null;
      this.points = [];
      this.refresh(verb === 'hide');
      return;
    }
    switch (action) {
      case 'upload-reference':
        this.$('.reference-file').click();
        break;
      case 'calibrate-reference':
        if (this.floor.reference_image && !this.floor.reference_image.locked) this.setTool('calibrate');
        break;
      case 'apply-reference-scale':
        this.applyReferenceScale();
        break;
      case 'remove-reference':
        if (this.floor.reference_image?.locked) break;
        this.setTool('select');
        this.setReference(null);
        break;
      case 'toggle-reference-lock': {
        const reference = this.floor.reference_image;
        if (!reference) break;
        if (this.tool === 'calibrate') this.setTool('select');
        this.setReference({ ...reference, locked: !reference.locked });
        break;
      }
      case 'export':
        this.export();
        break;
      case 'reload':
        await this.reload();
        break;
      case 'discard-draft':
        await this.discardDraft();
        break;
      case 'restore':
        await this.discardDraft(true);
        break;
      case 'undo':
      case 'redo': {
        if (action === 'undo' && (this.drawingPolygon || this.tool === 'path') && this.points.length) {
          this.points.pop();
          this.drawGuide();
          this.renderDrawing();
          this.status('Last corner removed.');
          break;
        }
        const changed = this.session[action + 'Stack'].length > 0;
        this.session[action]();
        if (this.tool === 'calibrate') this.tool = 'select';
        this.calibrationPoints = null;
        this.anchor = null;
        this.points = [];
        this.refresh(true);
        this.status(
          !changed
            ? action === 'undo'
              ? 'Nothing to undo.'
              : 'Nothing to redo.'
            : action === 'undo'
              ? 'Undone. Press Ctrl+Y to redo.'
              : 'Redone.',
        );
        break;
      }
      case 'add-floor': {
        const floor = this.edit((_, model) => addFloor(model));
        this.chooseFloor(floor.id);
        this.status('Floor added. Name it in the Project panel, then draw its rooms.');
        break;
      }
      case 'delete-floor': {
        const floor = this.floor,
          model = this.session.model;
        if (model.floors.length < 2) throw Error('A house needs at least one floor.');
        const contents = floor.rooms.length + floor.markers.length + floor.furniture.length;
        const question =
          t(language(), 'Delete this floor?') +
          ' ' +
          floor.name +
          (contents
            ? ' · ' +
              t(language(), floor.rooms.length + ' rooms, ' + floor.markers.length + ' devices and ' + floor.furniture.length + ' furniture items')
            : '') +
          '\n' +
          t(language(), 'You can undo this until you leave the editor.');
        if (!window.confirm(question)) return;
        const next = this.session.change((draft) => removeFloor(draft, floor.id));
        this.chooseFloor(next.id);
        this.status('Floor deleted. Press Ctrl+Z to bring it back.');
        break;
      }
      case 'reset-floor-badge':
        this.edit((floor) => {
          delete floor.label_offset;
        }, undefined, false);
        this.status('Floor shortcut moved back to its automatic position.');
        break;
      case 'add-hill': {
        if (this.selection?.kind !== 'areas' || !this.item || !this.canEdit('areas')) return;
        this.edit((floor) => {
          const area = this.object(floor, 'areas', this.selection.id);
          if (hillsOf(area).length >= MAX_HILLS) throw Error('An area can have up to 12 hills.');
          const xs = area.polygon.map((p) => p[0]),
            zs = area.polygon.map((p) => p[1]),
            narrow = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)),
            size = Math.round(Math.max(1, Math.min(6, narrow * 0.6)) * 10) / 10,
            position = areaLabelPoint(area).map((n) => Math.round(n * 100) / 100);
          area.hills = [...hillsOf(area), { position, height: 1, size }];
          this.resurface(floor, area);
        });
        this.status('Hill added. Drag its dot on the plan to move it, and set its height and size here.');
        break;
      }
      case 'add-corner':
      case 'round-corners': {
        if (this.selection?.kind !== 'areas' || !this.item || !this.canEdit('areas')) return;
        this.edit((floor) => {
          const area = this.object(floor, 'areas', this.selection.id),
            points = area.polygon;
          let outline;
          if (action === 'round-corners') {
            outline = roundOutline(points);
            if (!outline) throw Error('The outline cannot be rounded further.');
          } else {
            const side = points
              .map((a, i) => [i, Math.hypot(...a.map((n, axis) => points[(i + 1) % points.length][axis] - n))])
              .sort((a, b) => b[1] - a[1])[0][0];
            const b = points[(side + 1) % points.length];
            outline = insertCorner(
              points,
              side,
              points[side].map((n, axis) => Math.round(((n + b[axis]) / 2) * 1000) / 1000),
            );
          }
          delete area.shape;
          this.updateOutline(floor, area, outline);
        });
        this.status(
          action === 'round-corners'
            ? 'Corners rounded. Click again for a rounder outline.'
            : 'Corner added in the middle of the longest side. Drag it to shape the outline.',
        );
        break;
      }
      case 'floor-view-show-all': {
        const hidden = floorViewItems(this.floor).filter(
          (item) => !item.saved && !this.floorViewLocked(item),
        );
        if (!hidden.length) return;
        this.edit((floor) => {
          for (const item of hidden)
            delete this.object(floor, item.collection, item.id).hide_in_floor_view;
        }, undefined, false);
        this.status('All items show in the floor view again.');
        break;
      }
      case 'reset-name':
        if (!this.item || !['rooms', 'areas'].includes(this.selection?.kind)) return;
        this.edit((floor) => {
          delete this.object(floor, this.selection.kind, this.selection.id).label_offset;
        }, undefined, false);
        this.status('Name moved back to its automatic position.');
        break;
      case 'finish-polygon':
        this.finishPolygon();
        break;
      case 'finish-path':
        this.finishPath();
        break;
      case 'wall-elevation':
        this.openWallElevation();
        break;
      case 'save-wall-opening':
        this.commitWallOpening();
        break;
      case 'new-wall-opening':
        this.wallOpeningId = null;
        this.renderWallElevation();
        break;
      case 'select-wall-opening':
        this.$('.wall-dialog').close();
        this.pickItem('openings', this.object(this.floor, 'openings', this.wallOpeningId));
        break;
      case 'split-wall':
        this.commitWallSplit();
        break;
      case 'toggle-exterior':
        this.exterior = !this.exterior;
        this.selection = null;
        this.plan.fit(this.floor, 0.9, this.exterior);
        this.setTool('select');
        this.viewer?.resetCamera();
        this.status(
          this.exterior
            ? 'Outdoor editing is on. Use the outdoor tools in the tool bar to draw lawns, paths and roads or to place plants.'
            : 'Outdoor editing is off. Back to the house.',
        );
        break;
      case 'fit':
        this.plan.fit(this.floor, 0.9, this.exterior);
        this.viewer?.resetCamera();
        this.refresh();
        break;
      case 'delete':
        this.deleteItem();
        break;
      case 'duplicate':
        this.duplicateFurniture();
        break;
      case 'stack-on-furniture':
        this.stackOnFurniture();
        break;
      case 'roof-settings':
        this.setTool('select');
        this.selection = { kind: 'roof', id: 'roof' };
        if (this.view === 'scene') this.view = 'split';
        this.refresh();
        break;
      case 'draw-roof':
        // Redraws the selected roof.
        this.roofTarget = this.selection?.kind === 'roof' ? this.selection.id : 'roof';
        this.setTool('roof-draw');
        break;
      case 'add-another-roof':
        if (!this.canEdit('roof')) return;
        if ((this.floor.roofs?.length || 0) >= MAX_EXTRA_ROOFS)
          throw Error('A floor can have up to 12 more roofs.');
        this.roofTarget = 'new';
        this.setTool('roof-draw');
        this.status('Click two opposite corners of the new roof on the floor plan.');
        break;
      case 'add-roof':
        if (!this.canEdit('roof') || this.floor.roof) return;
        this.edit((floor) => {
          const [x, z, w, d] = boxFor(floor.footprint);
          floor.roof = {
            center: [x + w / 2, z + d / 2],
            width: w + 0.5,
            depth: d + 0.5,
            north_height: 3.1,
            slope: 0,
            edge_height: true,
            overhang: 0.25,
            material: 'timber-metal',
          };
        });
        break;
      case 'remove-roof': {
        if (!this.canEdit('roof')) return;
        const roofId = this.selection?.kind === 'roof' ? this.selection.id : 'roof';
        this.edit((floor) => removeRoof(floor, roofId));
        this.selection = { kind: 'roof', id: 'roof' };
        this.refresh();
        break;
      }
      case 'unlink-ha-area': {
        const { kind, id } = this.selection || {};
        if (!['areas', 'rooms'].includes(kind) || !this.item?.ha_area || !this.canEdit(kind))
          return;
        this.edit((floor) => {
          delete this.object(floor, kind, id).ha_area;
        });
        this.status('Home Assistant area link removed from this plan.');
        break;
      }
      case 'close-catalog':
        this.$('.catalog-dialog').close();
        break;
      case 'create-ha-area': {
        const { kind, id } = this.selection;
        const name = this.item?.name?.trim();
        if (!name || !this.canEdit(kind))
          throw Error('Name the area before creating it in Home Assistant.');
        const area =
          this.haAreas.find((a) => a.name.toLowerCase() === name.toLowerCase()) ||
          (await this._hass.callWS({ type: 'config/area_registry/create', name }));
        if (!this.haAreas.some((a) => a.area_id === area.area_id)) this.haAreas.push(area);
        this.edit((floor) => {
          const item = this.object(floor, kind, id);
          if (item) item.ha_area = area.area_id;
        });
        this.status('Linked to Home Assistant area ' + area.name + '.');
        break;
      }
      case 'preview':
        this.preview();
        break;
      case 'close-preview':
        this.$('dialog').close();
        break;
      case 'apply':
        await this.apply();
        break;
    }
  }
  async apply() {
    if (this.busy) return;
    this.busy = true;
    this.renderControls();
    try {
      await this.flushDraft();
      const saved = this.session.model;
      const result = await this._hass.callWS({
        type: BASE + 'apply',
        expected_revision: this.projectRevision,
        model: saved,
        draft_revision: this.draftRevision,
        expected_project_revision: this.savedRevision,
        ...(this.projectId ? { project_id: this.projectId } : {}),
      });
      this.accept(result);
      this.session.base = saved;
      this.persistedModel = saved;
      this.draftRevision = 0;
      this.drafts = this.drafts.filter((d) => d.id !== this.projectId);
      this.status(
        'Saved ' +
          (saved.name || 'project') +
          ' to dashboard · revision ' +
          result.revision +
          ' · ' +
          time(),
      );
    } finally {
      this.busy = false;
      this.renderControls();
      this.scheduleDraft();
    }
  }
  export() {
    const blob = new Blob([JSON.stringify(this.session.model, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'dimensional-home.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    this.status('Draft and entity links exported.');
  }
  async preview() {
    await loadCardCore();
    if (!this.isConnected || this.$('dialog').open) return;
    const card = document.createElement('dimensional-home-card-core');
    const model = this.session.model;
    card.setConfig({ model, read_only: true, default_floor: this.floor.id, default_view: 'house' });
    card.hass = { states: this._hass?.states || {} };
    if (this.viewer) this.viewer.visible = false;
    this.$('.preview-body').replaceChildren(card);
    this.$('dialog').showModal();
  }
  chooseFloor(id) {
    this.cancelPointer();
    this.measurement = null;
    this.calibrationPoints = null;
    this.floorId = id;
    this.selection = null;
    this.anchor = null;
    this.points = [];
    this.exterior = false;
    if (
      this.tool === 'calibrate' ||
      this.tool === 'weather' ||
      this.tool === 'outdoor' ||
      this.tool === 'path' ||
      Object.hasOwn(OUTDOOR_TOOLS, this.tool)
    )
      this.tool = 'select';
    this.plan.fit(this.floor);
    this.refresh(true);
  }
  duplicateFurniture() {
    if (this.selection?.kind !== 'furniture' || !this.item || !this.canEdit('furniture')) return;
    const original = this.item,
      offset = this.snap || 0.25;
    const copy = { ...structuredClone(original), id: 'furniture-' + crypto.randomUUID() };
    delete copy.entity;
    this.edit((floor) => {
      moveItem(
        floor,
        'furniture',
        copy,
        original.position.map((n) => Math.round((n + offset) * 1000) / 1000),
      );
      floor.furniture.push(copy);
    });
    this.pickItem('furniture', copy);
    this.status('Furniture duplicated.');
  }
  // Puts the selected furniture or device on top of the furniture below it.
  stackOnFurniture() {
    const { kind, id } = this.selection || {};
    if (!['furniture', 'markers'].includes(kind) || !this.item || !this.canEdit(kind)) return;
    if (this.item.kind === 'weather') return;
    const elevation = stackElevation(this.floor, this.item);
    if (elevation === null) {
      this.status('There is no furniture below this object.', true);
      return;
    }
    this.edit((floor) => {
      const item = this.object(floor, kind, id),
        follow = kind === 'furniture' ? keepResting(floor, item) : () => {};
      setElevation(item, elevation);
      follow();
    });
    this.status('Placed on the furniture below.');
  }
  deleteItem() {
    const { kind, id } = this.selection || {};
    if (!this.item || !this.canEdit(kind)) return;
    this.edit((floor) => {
      if (kind === 'walls' && floor.openings.some((o) => o.wall === id))
        throw Error('Remove the openings on this wall first.');
      if (kind === 'roof') removeRoof(floor, id);
      else if (kind === 'outdoor') removeOutdoor(floor, this.object(floor, kind, id));
      else if (kind === 'furniture') removeFurniture(floor, this.object(floor, kind, id));
      else if (kind === 'areas') {
        if (floor.areas) floor.areas = floor.areas.filter((item) => item.id !== id);
        if (floor.site) floor.site.surfaces = floor.site.surfaces.filter((item) => item.id !== id);
        this.resurface(floor);
      } else floor[kind] = floor[kind].filter((item) => item.id !== id);
    });
    this.pickItem();
    this.status('Deleted. Press Ctrl+Z to undo.');
  }
  openFile(mode) {
    const repair = mode === 'repair';
    this.$('.file-title').textContent = repair
      ? 'Repair current project'
      : 'Import a project or repair file';
    this.$('.file-hint').textContent = repair
      ? 'Choose the repair JSON made for this house. Review the draft before applying.'
      : 'A house JSON opens as a new project unless you choose to replace the open project. A geometry repair JSON updates the current draft.';
    this.pendingImport = null;
    this.$('.import-review').replaceChildren();
    this.$('.file-dialog .operation-error')?.remove();
    this.$('.file-status').textContent = '';
    this.$('.replace-project').hidden =
      repair || !this.projectId || !this.projects.some((p) => p.id === this.projectId);
    this.$('.file-replace').checked = false;
    this.$('.import').hidden = repair;
    this.$('.repair').hidden = !repair;
    localizeUI(this.$('.file-dialog'), language());
    this.$('.file-dialog').showModal();
  }
  async readFile(input) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const status = this.$('.file-status'),
      dialog = this.$('.file-dialog');
    if (this.busy) {
      status.textContent =
        'Wait for the current save or load to finish, then select the file again.';
      return;
    }
    this.pendingImport = null;
    this.$('.import-review').replaceChildren();
    status.dataset.error = 'false';
    status.textContent = 'Reading ' + file.name + '…';
    this.status(status.textContent);
    input.disabled = true;
    try {
      if (file.size > 2_000_000) throw Error('The JSON file is larger than 2 MB.');
      let data;
      try {
        data = JSON.parse(await file.text());
      } catch {
        throw Error('Choose a valid JSON house export or geometry repair file.');
      }
      if (data?.schema === 'dimensional-home/geometry-repair/1') {
        if (!this.session) throw Error('Open the house this repair belongs to first.');
        const floorId = this.edit((_, model) => applyGeometryRepair(model, data));
        this.chooseFloor(floorId);
        this.status('Geometry repaired in the draft. Preview it before applying.');
      } else {
        if (input.matches('.repair'))
          throw Error('This is a house export. Use Import to open it as a new project.');
        this.pendingImport = reviewImport(data);
        const review = this.pendingImport;
        this.$('.import-review').innerHTML =
          '<p>' +
          review.floors +
          ' ' +
          t(language(), 'floors') +
          ' · ' +
          review.links +
          ' ' +
          t(language(), 'entity links') +
          '</p>' +
          (review.repairs.length
            ? '<label class="make-default"><input class="import-repair" type="checkbox" checked> Remove identical duplicate walls and openings</label><ul>' +
              review.repairs
                .map(
                  (r) =>
                    '<li>' +
                    esc(r.floor) +
                    ' · ' +
                    t(language(), r.kind) +
                    ' · ' +
                    esc(r.id) +
                    '</li>',
                )
                .join('') +
              '</ul>'
            : '<p>No identical duplicate walls or openings found.</p>') +
          '<p>Other geometry and entity links are included. Review the imported draft in Preview before saving to the dashboard.</p>' +
          button('confirm-import', 'Open imported draft', 'class="primary"');
        status.textContent = t(language(), 'Review the import, then open the draft.');
        localizeUI(this.$('.import-review'), language());
        return;
      }
      dialog.close();
    } catch (error) {
      status.dataset.error = 'true';
      status.textContent = error.message || String(error);
      this.status(status.textContent, true);
    } finally {
      input.disabled = false;
    }
  }
  async changeField(target) {
    this.lastClick = null;
    if (target.matches('.ui-language')) {
      setLanguage(target.value);
      return;
    }
    if (!this.session) return;
    if (target.matches('.sun-north-angle')) {
      const angle = target.valueAsNumber;
      if (!Number.isFinite(angle) || angle < 0 || angle > 360) {
        target.value = this.session.model.north_angle ?? 0;
        throw Error('Enter a bearing from 0° to 360°.');
      }
      this.setNorthAngle(angle);
      return;
    }
    if (target.matches('[data-setup-floor], [data-setup-area]')) {
      const section = target.closest('.setup-floor');
      const floorEnabled = section.querySelector('[data-setup-floor]')?.checked ?? true;
      for (const room of section.querySelectorAll('.setup-room')) {
        const area = room.querySelector('[data-setup-area]');
        area.disabled = !floorEnabled;
        for (const entity of room.querySelectorAll('[data-setup-entity]'))
          entity.disabled = !floorEnabled || !area.checked;
      }
      return;
    }
    if (target.matches('.furniture-finish')) {
      this.furnitureFinish = target.value;
      return;
    }
    if (target.dataset.referenceField) {
      const reference = this.floor.reference_image;
      const key = target.dataset.referenceField;
      if (!reference) return;
      if (reference.locked && key !== 'opacity') return;
      if (this.tool === 'calibrate' && key !== 'opacity') this.setTool('select');
      const updated = { ...reference, origin: [...reference.origin] };
      if (key === 'x' || key === 'z') updated.origin[key === 'x' ? 0 : 1] = target.valueAsNumber;
      else updated[key] = target.valueAsNumber;
      try {
        this.setReference(updated);
      } catch (error) {
        this.renderReferenceControls();
        throw error;
      }
      return;
    }
    if (target.matches('.project-select')) {
      if (target.value) await this.reload(false, target.value);
      else this.renderControls();
      return;
    }
    if (target.matches('.wall-type')) {
      this.wallType = target.value;
      return;
    }
    if (target.matches('.snap')) {
      this.snap = Number(target.value);
      this.refresh();
      return;
    }
    if (target.matches('.room-shape')) {
      this.roomShape = target.value;
      this.setTool(this.tool);
      return;
    }
    if (target.matches('.elevation-kind')) {
      this.wallOpeningKind = target.value;
      this.renderWallElevation();
      return;
    }
    if (target.matches('.area-shape')) {
      this.areaShape = target.value;
      this.setTool(this.tool);
      return;
    }
    if (target.matches('.path-preset')) {
      const preset = PATH_PRESETS[target.value];
      if (!preset) return;
      this.pathPreset = target.value;
      this.pathWidth = preset.width;
      this.renderDrawing();
      if (this.tool === 'path' && this.points.length) this.drawGuide();
      return;
    }
    if (target.matches('.path-width')) {
      const width = target.valueAsNumber;
      if (!Number.isFinite(width) || width < 0.2 || width > 20) {
        target.value = this.pathWidth;
        throw Error('Choose a path width from 0.2 to 20 m.');
      }
      this.pathWidth = Math.round(width * 1000) / 1000;
      if (this.tool === 'path' && this.points.length) this.drawGuide();
      return;
    }
    if (target.matches('.outdoor-material')) {
      this.outdoorMaterial = target.value;
      this.status('New outdoor areas get this surface: ' + OUTDOOR_MATERIALS[target.value] + '.');
      return;
    }
    if (target.matches('.floor-select')) {
      this.chooseFloor(target.value);
      return;
    }
    if (target.matches('.fixture-choice')) {
      this.fixture = target.value;
      return;
    }
    if (target.matches('.device-choice')) {
      this.device = target.value;
      return;
    }
    if (target.matches('.floor-short-name')) {
      const value = target.value.trim().slice(0, 12);
      this.edit((floor) => {
        if (value) floor.short_name = value;
        else delete floor.short_name;
      }, undefined, false);
      return;
    }
    if (target.matches('.project-name,.floor-name,.floor-height')) {
      const value = target.value.trim();
      if (!value) return this.refresh();
      this.edit((floor, model) => {
        if (target.matches('.project-name')) model.name = value;
        else if (target.matches('.floor-name')) floor.name = value;
        else {
          const elevation = target.valueAsNumber;
          if (
            !Number.isFinite(elevation) ||
            Math.abs(elevation) > 100 ||
            model.floors.some(
              (other) => other !== floor && Math.abs(other.elevation - elevation) < 0.2,
            )
          )
            throw Error('Invalid or occupied floor elevation.');
          floor.elevation = elevation;
        }
      });
      return;
    }
    if (target.dataset.floorView) {
      const item = floorViewItems(this.floor).find((entry) => entry.key === target.dataset.floorView);
      if (!item || this.floorViewLocked(item)) return this.refresh();
      this.edit((floor) => {
        const source = this.object(floor, item.collection, item.id);
        if (target.checked) delete source.hide_in_floor_view;
        else source.hide_in_floor_view = true;
      }, undefined, false);
      return;
    }
    if (!target.dataset.field || !this.item) return;
    const { kind, id } = this.selection;
    if (!this.canEdit(kind)) return;
    const key = target.dataset.field;
    const value = target.type === 'number' ? target.valueAsNumber : target.value.trim();
    try {
      this.edit((floor) => {
        const item = this.object(floor, kind, id),
          // What rests on a piece stays on it when the piece turns or changes size.
          follow =
            kind === 'furniture' && /^(rotation|height|elevation|size[01])$/.test(key)
              ? keepResting(floor, item)
              : null;
        // An empty wall height means automatic.
        const automatic = kind === 'walls' && key === 'full_height' && target.value.trim() === '';
        if (
          target.type === 'number' &&
          !automatic &&
          (!Number.isFinite(value) || Math.abs(value) > (key === 'angle' ? 360 : 200))
        )
          throw Error('Invalid dimension.');
        if (key === 'show_name') {
          if (target.checked) delete item.hide_label;
          else item.hide_label = true;
        } else if (key === 'show_in_floor_view') {
          if (target.checked) delete item.hide_in_floor_view;
          else item.hide_in_floor_view = true;
        } else if (kind === 'rooms' && key.startsWith('corner-')) {
          const [, index, axis] = key.split('-'),
            outline = item.polygon.map((point) => [...point]);
          outline[Number(index)][Number(axis)] = value;
          reshapeRoom(floor, item, outline);
        } else if (kind === 'outdoor') {
          if (/^(from|end)[01]$/.test(key)) {
            const endpoint = key.startsWith('end'),
              point = [...(endpoint ? item.end : item.position)];
            point[Number(key.at(-1))] = value;
            moveOutdoor(item, point, endpoint);
          } else if (item.kind === 'collector') {
            if (key === 'count' && (!Number.isInteger(value) || value < 1 || value > 32))
              throw Error('Choose 1–32 collectors.');
            if (key === 'length' && (value < 0.2 || value > 5))
              throw Error('Choose a panel length from 0.2 to 5 m.');
            (item.source.solar ??= {})[key] = value;
          } else {
            if (['width', 'length', 'height'].includes(key) && (value < 0.1 || value > 20))
              throw Error('Enter a size between 0.1 and 20 m.');
            if (key === 'tilt' && (value < 0 || value > 85))
              throw Error('Choose a tilt between 0° and 85°.');
            item.source[key] = value;
          }
        } else if (kind === 'markers' && key.startsWith('weather-')) {
          const field = key.slice(8);
          if (value) (item.weather_entities ??= {})[field] = value;
          else if (item.weather_entities) delete item.weather_entities[field];
        } else if (kind === 'roof') {
          // An older shed roof first takes the north edge anchor, keeping its shape;
          // a typed base height is read the old way, then anchored the same way.
          if (key !== 'north_height') anchorRoofEdge(item);
          if (key === 'roof_type') {
            item.type = value;
            item.slope =
              value === 'flat'
                ? 0
                : value === 'gable'
                  ? Math.abs(item.slope) || 0.35
                  : item.slope || 0.08;
          } else if (key === 'pitch') {
            if (Math.abs(value) > 75 || (item.type === 'gable' && value <= 0))
              throw Error(
                'Gable pitch must be above 0% and up to 75%. Shed pitch can range from −75% to 75%.',
              );
            item.slope = value / 100;
          } else if (key === 'overhang') {
            const delta = value - (item.overhang ?? item.front_overhang ?? 0.25);
            if (
              value < 0 ||
              value > 5 ||
              item.width + 2 * delta < 0.25 ||
              item.depth + 2 * delta < 0.25 ||
              item.width + 2 * delta > 200 ||
              item.depth + 2 * delta > 200
            )
              throw Error('Overhang would make the roof too small or large.');
            reshapeRoof(item, (roof) => {
              roof.width += 2 * delta;
              roof.depth += 2 * delta;
              roof.overhang = value;
            });
          } else {
            if (
              (['width', 'depth'].includes(key) && value < 0.25) ||
              (key === 'north_height' && (value < 0.6 || value > 12))
            )
              throw Error('Invalid roof dimensions.');
            if (key === 'center0' || key === 'center1') item.center[Number(key.at(-1))] = value;
            else if (key === 'depth') reshapeRoof(item, (roof) => (roof.depth = value));
            else item[key] = value;
            if (key === 'north_height') anchorRoofEdge(item);
          }
        } else if (kind === 'areas' && (key === 'incline' || key === 'incline_toward')) {
          const amount = Number(value);
          if (!Number.isFinite(amount) || (key === 'incline' && (amount < 0 || amount > 30)))
            throw Error('Choose a rise from 0 to 30 m.');
          if (amount) item[key] = amount;
          else delete item[key];
        } else if (kind === 'areas' && /^hill-\d+-(height|size|x|z)$/.test(key)) {
          const [, index, part] = key.split('-'),
            hill = hillsOf(item)[Number(index)];
          if (!hill) throw Error('This hill no longer exists.');
          const next = structuredClone(hill);
          if (part === 'x' || part === 'z') next.position[part === 'x' ? 0 : 1] = value;
          else next[part] = value;
          if (!validHill(next))
            throw Error(
              part === 'size'
                ? 'Choose a hill size from 0.5 to 100 m.'
                : part === 'height'
                  ? 'Choose a hill height from -10 to 10 m.'
                  : 'Invalid hill position.',
            );
          item.hills[Number(index)] = next;
        } else if (kind === 'areas' && key.startsWith('vertex-')) {
          const [, index, axis] = key.split('-'),
            point = [...item.polygon[Number(index)]];
          point[Number(axis)] = value;
          this.updateOutline(floor, item, moveAreaOutline(item, point, null, index));
        } else if (key === 'glass_partition') item.glass_partition = value === 'glass';
        else if (kind === 'openings' && key === 'cover_style') setCoverStyle(item, value);
        else if (kind === 'walls' && key === 'full_height') {
          if (automatic) delete item.full_height;
          else if (value < 0.2 || value > 12) throw Error('Choose a wall height from 0.2 to 12 m.');
          else item.full_height = Math.round(value * 1000) / 1000;
        }
        else if (kind === 'walls' && ['length', 'angle'].includes(key)) {
          const dimensions = { ...wallDimensions(item), [key]: value };
          setWallDimensions(floor, item, dimensions.length, dimensions.angle);
        } else if (kind === 'walls' && /^(start|to)[01]$/.test(key)) {
          const end = key.slice(0, -1),
            point = [...(end === 'start' ? startOf(item) : item.to)];
          point[Number(key.at(-1))] = value;
          setWallPoint(floor, item, end, point);
        } else if (kind === 'rooms' && /^[wd]$/.test(key)) {
          if (value < 0.5 || value > 100 || item.polygon) throw Error('Invalid room dimension.');
          const next = [...item.rect];
          next[key === 'w' ? 2 : 3] = value;
          reshapeRoom(floor, item, rectangle(next));
        } else if (/^position[01]$/.test(key)) {
          const point = [...item.position];
          point[Number(key.at(-1))] = value;
          moveResting(floor, kind, item, point);
        } else if (key === 'elevation' && ['furniture', 'markers'].includes(kind))
          setElevation(item, value);
        else if (key === 'elevation' && kind === 'walls') {
          if (value < -1.5 || value > 3) throw Error('Invalid wall elevation.');
          setElevation(item, value);
        } else if (key === 'elevation' && kind === 'rooms') setRoomElevation(floor, item, value);
        else if (/^size[01]$/.test(key)) item.size[Number(key.at(-1))] = value;
        else if (/^rect[0-3]$/.test(key)) {
          if (Number(key.at(-1)) >= 2 && value < 0.5)
            throw Error('Stairs must be at least 0.5 m wide and deep.');
          item.rect[Number(key.at(-1))] = value;
          if (kind === 'stairs' && key === 'rect2') delete item.enclosed_max_x;
        } else {
          if (
            (key === 'thickness' && (value < 0.05 || value > 1)) ||
            (key === 'rise' && (value < 0.5 || value > 10)) ||
            (kind === 'walls' && key === 'height' && (value < 0.35 || value > 6))
          )
            throw Error('This dimension is outside the allowed range.');
          item[key] = value;
          if (kind === 'markers' && key === 'entity' && item.kind !== 'weather') {
            const { kind: deviceKind, deviceClass } = classifyEntity(value, this._hass?.states?.[value]);
            item.kind = deviceKind;
            if (deviceClass) item.device_class = deviceClass;
            else delete item.device_class;
          }
        }
        if (kind === 'areas' && (['level', 'incline', 'incline_toward'].includes(key) || key.startsWith('hill-')))
          this.resurface(floor);
        follow?.();
      });
    } catch (error) {
      this.renderInspector();
      throw error;
    }
  }
  point(kind, event) {
    if (kind === 'plan') {
      if (this.tool === 'calibrate') return this.plan.rawPoint(event);
      const movingWall = this.drag?.kind === 'walls' ? this.drag.id : null;
      const drawing = ['room', 'wall'].includes(this.tool) || movingWall;
      if (!this.layerState.walls.hidden) {
        const walls = this.floor.walls;
        if (this.tool === 'measure') {
          const corner = this.plan.snapToPoint(event, walls.flatMap((wall) => [startOf(wall), wall.to]));
          if (corner) return corner;
        } else if (this.snap && drawing) {
          const position = this.drag?.end && this.drag.point;
          const segments = walls
            .filter((wall) => wall.id !== movingWall)
            .map((wall) => [startOf(wall), wall.to])
            .filter((points) => !position || points.every((p) => Math.hypot(p[0] - position[0], p[1] - position[1]) > 0.0001));
          const point = this.plan.snapToGeometry(event, segments, this.anchor || this.points.at(-1), this.snap);
          if (point) return point;
        }
      }
      return this.plan.point(event, this.snap);
    }
    const surface = this.viewer.pick(event);
    this.viewer.setPointer(event);
    const p =
      surface &&
      (surface.object.userData.selectKind === 'area' ||
        (['door', 'sliding', 'window'].includes(this.tool) &&
          ['wall', 'opening'].includes(surface.object.userData.selectKind)))
        ? surface.hit
        : this.viewer.raycaster.ray.intersectPlane(this.viewer.dragPlane, new THREE.Vector3());
    if (!p) return null;
    const snap = this.snap || 0.01;
    return [p.x, p.z].map((n) => Math.round(n / snap) * snap);
  }
  pointerDown(kind, event) {
    if (!this.session || !event.isPrimary || (kind === 'scene' && !this.viewer)) return;
    const node = event.currentTarget;
    // A middle press pans the plan; a middle click without moving, or an
    // Alt+click, adds or removes a corner of a room or area.
    const corner = kind === 'plan' && (event.button === 1 || (event.button === 0 && event.altKey && this.tool === 'select'));
    if (kind === 'plan' && (corner || (this.tool === 'pan' && event.button === 0))) {
      const target = event.target.closest?.('[data-kind]');
      this.press = {
        kind,
        pointer: event.pointerId,
        pan: event.button === 1 || this.tool === 'pan',
        corner,
        hit: target ? { kind: target.dataset.kind, id: target.dataset.id } : null,
        point: corner ? this.plan.rawPoint(event) : null,
        // Panning moves x and y along; the start tells a click from a drag.
        start: [event.clientX, event.clientY],
        x: event.clientX,
        y: event.clientY,
      };
      node.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (event.button !== 0) return;
    let hit, object;
    if (this.tool === 'select') {
      if (kind === 'plan') hit = event.target.closest('[data-kind]')?.dataset;
      else {
        object = this.viewer.pick(event)?.object;
        const data = object?.userData;
        if (data && KIND[data.selectKind])
          hit = {
            kind: KIND[data.selectKind],
            id:
              data.outdoorId ||
              data.areaId ||
              data.markerId ||
              data.furnitureId ||
              data.openingId ||
              data.wallId ||
              data.stair?.id ||
              data.roomId,
          };
      }
    }
    const moving =
      hit &&
      this.canEdit(hit.kind) &&
      (hit.end ||
        ['openings', 'stairs', 'furniture', 'markers', 'outdoor'].includes(hit.kind) ||
        (kind === 'plan' && ['rooms', 'areas', 'roof', 'floor-badge'].includes(hit.kind)));
    const placing =
      !['select', 'pan'].includes(this.tool) &&
      (kind === 'plan' || !PLAN_TOOLS.includes(this.tool));
    this.press = {
      x: event.clientX,
      y: event.clientY,
      hit,
      kind,
      pointer: event.pointerId,
      handle: kind === 'plan' && onHandle(event.target),
    };
    if (moving || placing) {
      if (kind === 'plan') node.focus({ preventScroll: true });
      const point = this.point(kind, event);
      const translated =
        moving && !hit.end && ['stairs', 'furniture', 'markers', 'outdoor'].includes(hit.kind);
      const targets =
        kind === 'plan' && translated ? this.plan.translationTargets(hit.kind, hit.id) : null;
      const movable = translated
        ? object || this.sceneObject(hit)
        : object && hit.kind === 'openings'
          ? object
          : null;
      this.drag = moving
        ? {
            ...hit,
            point,
            targets,
            object: movable,
            original: movable?.position.clone(),
            rotation: movable?.rotation.y,
          }
        : null;
      node.setPointerCapture(event.pointerId);
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }
  sceneObject(selection) {
    return (
      selection &&
      this.viewer?.pickables.find((object) => {
        const data = object.userData;
        return (
          data.floorId === this.floor.id &&
          KIND[data.selectKind] === selection.kind &&
          [
            data.outdoorId,
            data.areaId,
            data.markerId,
            data.furnitureId,
            data.openingId,
            data.wallId,
            data.stair?.id,
            data.roomId,
          ].includes(selection.id)
        );
      })
    );
  }
  queuePointerMove(kind, event) {
    if (
      (!this.press && !this.anchor && !this.points.length &&
        !(kind === 'plan' && this.snap && ['wall', 'room'].includes(this.tool))) ||
      (this.press && (this.press.pointer !== event.pointerId || this.press.kind !== kind))
    )
      return;
    this.pendingPointer = { kind, event };
    if (!this.pointerFrame)
      this.pointerFrame = requestAnimationFrame(() => {
        this.pointerFrame = 0;
        const pending = this.pendingPointer;
        this.pendingPointer = null;
        if (pending) this.pointerMove(pending.kind, pending.event);
      });
  }
  cancelPointer() {
    this.restoreDrag();
    this.press = null;
    this.drag = null;
    this.plan.guide();
    this.plan.showSnap(null);
  }
  pointerMove(kind, event) {
    if (this.press?.pan && this.press.pointer === event.pointerId) {
      this.plan.pan(event.clientX - this.press.x, event.clientY - this.press.y);
      this.press.x = event.clientX;
      this.press.y = event.clientY;
      return;
    }
    if (!this.session || (!this.anchor && !this.drag && !this.points.length &&
      !(kind === 'plan' && this.snap && ['wall', 'room'].includes(this.tool)))) return;
    const point = this.point(kind, event);
    if (!point) return;
    if (kind === 'plan' && (this.drawingPolygon || this.tool === 'path') && this.points.length)
      this.drawGuide(point);
    else if (this.drag?.point && this.drag.targets?.length) {
      const { targets, object, original, point: start } = this.drag,
        dx = point[0] - start[0],
        dz = point[1] - start[1];
      for (const [node, transform] of targets) {
        node.setAttribute('transform', `translate(${dx} ${dz}) ${transform || ''}`);
        node.classList.add('drag-preview');
      }
      if (object) {
        object.position.set(original.x + dx, original.y, original.z + dz);
        this.viewer.selectionBox?.update();
        this.viewer.needsRender = true;
      }
    } else if (this.drag?.point && kind === 'plan') {
      if (this.drag.previewPoint?.every((n, i) => n === point[i])) return;
      this.drag.previewPoint = point;
      const floor = structuredClone(this.floor);
      try {
        this.applyDrag(floor, this.drag, point);
        this.plan.render(floor, this.layerState, this.drag, this.snap, this.exterior, this.planExtras());
        this.drag.planPreview = true;
      } catch {
        /* Keep the last valid position while dragging. */
      }
    } else if (this.anchor && kind === 'plan')
      this.plan.guide(this.anchor, point, this.tool === 'roof-draw' ? 'room' : this.tool);
    else if (this.drag?.point && this.drag.object) {
      const { object, original, point: start } = this.drag;
      if (this.drag.kind === 'openings') {
        const floor = structuredClone(this.floor);
        try {
          this.applyDrag(floor, this.drag, point);
        } catch {
          return;
        }
        const opening = this.object(floor, 'openings', this.drag.id),
          wall = this.object(floor, 'walls', opening.wall),
          [x, z] = startOf(wall);
        const dx = wall.to[0] - x,
          dz = wall.to[1] - z,
          length = Math.hypot(dx, dz),
          t = (opening.offset - opening.width / 2) / length;
        const position = new THREE.Vector3(x + dx * t, original.y, z + dz * t);
        object.position.copy(object.parent.worldToLocal(position));
        object.rotation.y = -Math.atan2(dz, dx) - object.parent.rotation.y;
      } else
        object.position.set(
          original.x + point[0] - start[0],
          original.y,
          original.z + point[1] - start[1],
        );
      this.viewer.selectionBox?.update();
      this.viewer.needsRender = true;
    }
  }
  restoreDrag() {
    cancelAnimationFrame(this.pointerFrame);
    this.pointerFrame = 0;
    this.pendingPointer = null;
    for (const [node, transform] of this.drag?.targets || []) {
      if (transform === null) node.removeAttribute('transform');
      else node.setAttribute('transform', transform);
      node.classList.remove('drag-preview');
    }
    if (this.drag?.planPreview)
      this.plan.render(this.floor, this.layerState, this.selection, this.snap, this.exterior, this.planExtras());
    if (!this.drag?.object || !this.viewer) return;
    this.drag.object.position.copy(this.drag.original);
    this.drag.object.rotation.y = this.drag.rotation;
    this.viewer.selectionBox?.update();
    this.viewer.needsRender = true;
  }
  applyDrag(floor, drag, point) {
    const { kind, id, end, vertex } = drag,
      item = this.object(floor, kind, id);
    const translated = (position) =>
      position.map((n, i) => Math.round((n + point[i] - drag.point[i]) * 1000) / 1000);
    if (kind === 'floor-badge' || drag.label) {
      // Names and the floor shortcut store an offset from their automatic spot.
      const target = kind === 'floor-badge' ? floor : item;
      const offset = translated(target.label_offset || [0, 0]);
      if (offset.some((n) => Math.abs(n) > 500)) throw Error('Invalid name position.');
      if (offset.every((n) => Math.abs(n) < 0.0005)) delete target.label_offset;
      else target.label_offset = offset;
      return;
    }
    if (kind === 'rooms' && (vertex !== undefined || drag.edge !== undefined)) {
      reshapeRoom(
        floor,
        item,
        this.shapeOutline(item.polygon || rectangle(item.rect), !item.polygon, point, drag),
      );
      return;
    }
    if (kind === 'areas' && drag.bend !== undefined) {
      // The arc runs through the middle of the side, moved as far as the pointer.
      const side = Number(drag.bend),
        a = item.polygon[side],
        b = item.polygon[(side + 1) % item.polygon.length],
        through = [0, 1].map((axis) => (a[axis] + b[axis]) / 2 + point[axis] - drag.point[axis]);
      delete item.shape;
      this.updateOutline(floor, item, bendSide(item.polygon, side, through));
      return;
    }
    if (kind === 'areas' && drag.hill !== undefined) {
      const hill = hillsOf(item)[Number(drag.hill)];
      if (!hill) return;
      hill.position = translated(hill.position);
      if (!validHill(hill)) throw Error('Invalid hill position.');
      this.resurface(floor, item);
      return;
    }
    if (kind === 'areas' && drag.edge !== undefined) {
      this.updateOutline(
        floor,
        item,
        this.shapeOutline(item.polygon, item.shape === 'rectangle', point, drag),
      );
      return;
    }
    if (kind === 'roof') {
      // Moving an older shed roof no longer changes its height.
      anchorRoofEdge(item);
      if (vertex === undefined) item.center = translated(item.center);
      else {
        const [x, z] = item.center,
          corners = rectangle([x - item.width / 2, z - item.depth / 2, item.width, item.depth]);
        const opposite = corners[(Number(vertex) + 2) % 4],
          [width, depth] = point.map((n, i) => Math.abs(n - opposite[i]));
        if (Math.min(width, depth) < 0.25 || Math.max(width, depth) > 200)
          throw Error('Invalid roof size.');
        // Resizing keeps a shed roof's plane; only moving the roof carries it along.
        reshapeRoof(item, (roof) => {
          Object.assign(roof, { width, depth });
          roof.center = point.map((n, i) => (n + opposite[i]) / 2);
        });
      }
    } else if (kind === 'outdoor')
      moveOutdoor(item, end ? point : translated(item.position), !!end);
    else if (kind === 'areas') {
      // Moving the whole area takes its hills along.
      if (vertex === undefined)
        for (const hill of hillsOf(item)) hill.position = translated(hill.position);
      this.updateOutline(floor, item, moveAreaOutline(item, point, drag.point, vertex));
    }
    else if (kind === 'rooms')
      moveRoom(floor, item, point.map((n, i) => Math.round((n - drag.point[i]) * 1000) / 1000));
    else if (end) setWallPoint(floor, item, end, point);
    else if (kind === 'openings') moveItem(floor, kind, item, point);
    else
      moveResting(
        floor,
        kind,
        item,
        translated(
          item.position || [item.rect[0] + item.rect[2] / 2, item.rect[1] + item.rect[3] / 2],
        ),
      );
  }
  // Double-clicking a room or area jumps to its name field.
  focusName() {
    if (this.$('#properties-sidebar').hidden) this.action('toggle-properties-sidebar');
    const input = this.$('.inspector [data-field="name"]');
    input?.focus();
    input?.select();
  }
  // Corner and side handles of rooms and areas. A rectangle keeps its shape:
  // a corner moves its two sides and a side moves in one direction. On a
  // freeform shape a corner moves alone and a side moves with both corners.
  shapeOutline(points, rectangular, point, { vertex, edge, point: start }) {
    const outline = points.map((p) => [...p]);
    if (edge === undefined)
      return moveAreaOutline(
        { polygon: outline, shape: rectangular ? 'rectangle' : 'polygon' },
        point,
        null,
        vertex,
      );
    const i = Number(edge),
      a = outline[i],
      b = outline[(i + 1) % outline.length];
    if (rectangular) {
      const axis = Math.abs(a[1] - b[1]) < 0.0001 ? 1 : 0,
        from = a[axis];
      for (const corner of outline)
        if (Math.abs(corner[axis] - from) < 0.0001) corner[axis] = point[axis];
      return outline;
    }
    for (const corner of [a, b])
      for (const axis of [0, 1])
        corner[axis] = Math.round((corner[axis] + point[axis] - start[axis]) * 1000) / 1000;
    return outline;
  }
  pointerUp(kind, event) {
    const press = this.press,
      drag = this.drag;
    if (!press || press.pointer !== event.pointerId || press.kind !== kind) return;
    if (press.pan) this.pointerMove(kind, event);
    this.cancelPointer();
    if (press.corner) {
      if (Math.hypot(event.clientX - press.start[0], event.clientY - press.start[1]) < 5)
        this.perform(() => this.editCorner(press.hit, press.point));
      return;
    }
    if (press.pan || this.tool === 'pan') return;
    const delta = Math.hypot(event.clientX - press.x, event.clientY - press.y);
    if (drag || this.tool !== 'select') {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    if (delta > 7 && !drag) return;
    this.perform(() => {
      if (this.tool === 'select') {
        const hit = press.hit;
        if (hit?.kind === 'floor-badge') {
          const point = drag?.point && delta >= 5 && this.point(kind, event);
          if (point) {
            this.edit((floor) => this.applyDrag(floor, drag, point), undefined, false);
            this.status('Floor shortcut placed.');
          } else this.status('Drag the floor shortcut to place it on the dashboard house view.');
          return;
        }
        const item = hit && this.object(this.floor, hit.kind, hit.id);
        if (!item) {
          if (kind === 'plan' || this.selection?.kind !== 'roof') this.pickItem();
          return;
        }
        if (!drag?.point || delta < 5) {
          // The plan captures the pointer, so a double click is detected here.
          // Event time stamps of synthetic input are not reliable, so use the
          // clock, and skip the re-render when the item is already selected so
          // the second click is handled quickly.
          const now = performance.now(),
            last = this.lastClick,
            selected = this.selection?.kind === hit.kind && this.selection?.id === hit.id;
          // A press on a handle (corner, side, name pin) drags it, so it is
          // never half of a double click.
          this.lastClick = press.handle ? null : { kind: hit.kind, id: hit.id, at: now };
          if (!selected) this.pickItem(hit.kind, item);
          if (
            ['rooms', 'areas'].includes(hit.kind) &&
            !press.handle &&
            last?.kind === hit.kind &&
            last.id === hit.id &&
            now - last.at < 500
          ) {
            this.lastClick = null;
            this.focusName();
          }
          return;
        }
        const point = this.point(kind, event);
        if (!point) return;
        const previous = this.selection;
        this.selection = { kind: hit.kind, id: hit.id };
        try {
          this.edit(
            (floor) => this.applyDrag(floor, drag, point),
            // Redraw everything when the piece carries objects resting on it.
            hit.kind === 'furniture' && !restingOn(this.floor, item).length ? hit.id : undefined,
            !drag.label,
          );
          if (drag.label) this.status('Name placed. The dashboard shows it here.');
        } catch (error) {
          this.selection = previous;
          throw error;
        }
        return;
      }
      const point = this.point(kind, event);
      if (!point) return;
      if (this.tool === 'calibrate') {
        if (kind === 'plan') this.pickCalibrationPoint(point);
        return;
      }
      if (this.tool === 'measure') {
        if (kind !== 'plan') return;
        if (!this.anchor) {
          this.measurement = null;
          this.anchor = point;
          this.status('Pick the second measurement point.');
          return;
        }
        this.measurement = [this.anchor, point];
        this.anchor = null;
        this.plan.guide(...this.measurement, 'measure');
        this.status(
          'Distance · ' +
            meters(
              Math.hypot(point[0] - this.measurement[0][0], point[1] - this.measurement[0][1]),
            ) +
            ' m',
        );
        return;
      }
      if (Object.hasOwn(OUTDOOR_TOOLS, this.tool)) {
        if (!this.canEdit('outdoor')) throw Error('Show and unlock Areas to edit outdoor objects.');
        const kind = this.tool,
          line = LINE_OUTDOOR.includes(kind);
        if (line && !this.anchor) {
          this.anchor = point;
          this.status('Choose the end point.');
          return;
        }
        const item = this.edit((floor) =>
          addOutdoor(floor, kind, this.anchor || point, line ? point : undefined),
        );
        this.setTool('select');
        this.pickItem('outdoor', item);
        this.status('Placed. Drag it to adjust its position.');
        return;
      }
      if (this.tool === 'path') {
        if (kind !== 'plan') return;
        if (!this.canEdit('areas')) throw Error('Show and unlock Areas to edit outdoor objects.');
        // A second click on the last point, as in a double-click, finishes the path.
        const last = this.points.at(-1);
        if (last && (this.plan.closeTo(event, last) || (last[0] === point[0] && last[1] === point[1]))) {
          if (this.points.length >= 2) this.finishPath();
          return;
        }
        if (this.points.length >= 48) throw Error('Finish the path before adding more points.');
        this.points.push(point);
        this.drawGuide();
        this.renderDrawing();
        return;
      }
      if (PLAN_TOOLS.includes(this.tool)) {
        const area = AREA_TOOLS.includes(this.tool);
        if (kind !== 'plan' || !this.canEdit(area ? 'areas' : 'walls')) return;
        if (this.tool === 'roof-draw') {
          if (!this.anchor) {
            this.anchor = point;
            this.status('Pick the opposite corner of the roof.');
            return;
          }
          const a = this.anchor,
            width = Math.abs(point[0] - a[0]),
            depth = Math.abs(point[1] - a[1]);
          if (Math.min(width, depth) < 0.25 || Math.max(width, depth) > 200)
            throw Error('Invalid roof size.');
          const center = point.map((n, i) => (n + a[i]) / 2),
            target = this.roofTarget || 'roof';
          // An undo can remove the extra roof that was being redrawn.
          if (target !== 'new' && target !== 'roof' && !roofById(this.floor, target)) {
            this.roofTarget = null;
            this.anchor = null;
            this.setTool('select');
            this.refresh();
            this.status('That roof no longer exists.', true);
            return;
          }
          let roofId = 'roof';
          this.edit((floor) => {
            const existing = target === 'new' ? null : roofById(floor, target);
            if (target === 'new') roofId = addExtraRoof(floor, center, width, depth).id;
            else if (existing && target !== 'roof') {
              reshapeRoof(existing, (roof) => Object.assign(roof, { center, width, depth }));
              roofId = target;
            } else if (floor.roof) {
              reshapeRoof(floor.roof, (roof) => Object.assign(roof, { center, width, depth }));
            } else floor.roof = { north_height: 3.1, slope: 0, edge_height: true, center, width, depth };
          });
          this.roofTarget = null;
          this.setTool('select');
          this.selection = { kind: 'roof', id: roofId };
          this.refresh();
          this.status('Roof drawn. Drag it or its corners to adjust it.');
          return;
        }
        if (this.drawingPolygon) {
          if (this.points.length >= 3 && this.plan.closeTo(event, this.points[0])) {
            this.finishPolygon();
            return;
          }
          if (this.points.length >= 100)
            throw Error('Finish the polygon before adding more corners.');
          if (!this.points.some((p) => p[0] === point[0] && p[1] === point[1]))
            this.points.push(point);
          this.plan.outlineGuide(this.points);
          this.renderDrawing();
          return;
        }
        if (!this.anchor) {
          this.anchor = point;
          this.status(this.tool === 'wall' ? 'Now click where the wall ends.' : 'Now click the opposite corner.');
          return;
        }
        const start = this.anchor;
        this.anchor = null;
        const room = this.tool === 'room',
          collection = area ? 'areas' : room ? 'rooms' : 'walls';
        const item = this.edit((floor) =>
          area
            ? addArea(floor, start, point, this.tool === 'outdoor', this.newAreaFields())
            : room
              ? addRoom(floor, start, point)
              : addWall(floor, start, point, this.wallType === 'glass'),
        );
        if (area) this.setTool('select');
        this.pickItem(collection, item);
        this.status(
          area
            ? 'Area created. Name it in Properties, or drag its corners to adjust it.'
            : room
              ? 'Room created. Click two more corners for another room, or choose Select to adjust it.'
              : 'Wall added. Click two more points for another wall, or choose Select to adjust it.',
        );
        return;
      }
      const collection = ['device', 'light', 'weather'].includes(this.tool)
        ? 'markers'
        : this.tool === 'furniture'
          ? 'furniture'
          : this.tool === 'stair'
            ? 'stairs'
            : 'openings';
      if (!this.canEdit(collection)) throw Error('The layer is hidden or locked.');
      if (collection === 'furniture') {
        const items = this.edit((floor) => this.roomSet
          ? placeRoomSet(floor, point, this.roomSet.pieces)
          : [placeFurnishing(floor, point, this.furniture, this.furnitureFinish)],
        );
        this.setTool('select');
        this.pickItem('furniture', items[0]);
        this.status(
          items.length > 1
            ? 'Room set placed. Each piece can be edited.'
            : 'Furniture placed. Drag it to move it, or press Ctrl+D to duplicate it.',
        );
        return;
      }
      const [key, item] = this.edit((floor) => {
        const device = collection === 'markers';
        if (this.tool === 'light' && !this.device?.startsWith('light.'))
          throw Error('Select a Home Assistant light.');
        const placed = placeItem(
          floor,
          point,
          device ? 'device' : this.tool,
          device ? this.device : this.furniture,
        );
        if (device) {
          const { kind, deviceClass } = classifyEntity(this.device, this._hass?.states?.[this.device]);
          placed[1].kind = kind;
          if (deviceClass) placed[1].device_class = deviceClass;
        }
        if (this.tool === 'light') {
          placed[1].kind = 'light';
          placed[1].fixture = this.fixture;
        }
        if (this.tool === 'weather') {
          placed[1].kind = 'weather';
          placed[1].height = 2.7;
        }
        return placed;
      });
      this.setTool('select');
      this.pickItem(key, item);
      this.status(PLACED[key]);
    });
  }
  setNorthAngle(degrees) {
    if (!this.session) return;
    const angle = normalizeBearing(degrees);
    if (angle !== this.session.model.north_angle) {
      this.session.change((model) => { model.north_angle = angle; });
      this.refresh();
      this.status('North bearing set.');
    } else this.$('.sun-north-angle').value = angle;
  }
  renderSunPreview() {
    if (!this.session || !this.$('.sun-settings')) return;
    const open = this.$('.sun-settings').open;
    const preview = open && this.$('.sun-preview').checked;
    const minutes = this.$('#sun-time').valueAsNumber;
    const northAngle = this.session.model.north_angle;
    const settings = { mode: preview ? 'time' : 'auto', hour: minutes / 60, northAngle };
    this.viewer?.setLighting(settings);
    const compass = this.$('.sun-compass');
    compass.hidden = !open;
    this.$('.sun-preview-time').hidden = !preview;
    if (!open) return;
    if (preview) {
      const label = [Math.floor(minutes / 60), minutes % 60]
        .map((value) => String(value).padStart(2, '0')).join(':');
      this.$('.sun-preview-time output').value = label;
      this.$('#sun-time').setAttribute('aria-valuetext', label);
    }
    const daylight = daylightState(this._hass?.states || {}, new Date(), settings);
    const [nx, nz] = this.compassPoint(northAngle ?? 0, 24);
    const [sx, sz] = this.compassPoint(planSunBearing(daylight.azimuth, northAngle), 28);
    compass.classList.toggle('sun-compass-preview', preview);
    compass.classList.toggle('sun-compass-night', daylight.elevation < 0);
    this.$('.sun-compass-rotation').setAttribute('transform', 'rotate(' + (northAngle ?? 0) + ' 50 50)');
    this.$('.sun-compass-north').setAttribute('x', nx);
    this.$('.sun-compass-north').setAttribute('y', nz);
    this.$('.sun-compass-point').setAttribute('cx', sx);
    this.$('.sun-compass-point').setAttribute('cy', sz);
  }
  compassPoint(degrees, radius) {
    const angle = (degrees * Math.PI) / 180;
    return [50 + Math.sin(angle) * radius, 50 - Math.cos(angle) * radius];
  }
  refresh(rebuild = false) {
    if (!this.session || !this.isConnected) return;
    this.scheduleDraft();
    if (this.selection && this.selection.kind !== 'roof' && !this.item) this.selection = null;
    // A removed additional roof hands the selection back to the main roof.
    if (this.selection?.kind === 'roof' && this.selection.id !== 'roof' && !this.item)
      this.selection = { kind: 'roof', id: 'roof' };
    this.floorId = this.floor.id;
    this.$('.views').dataset.view = this.view;
    this.$('.plan-view').hidden = this.view === 'scene';
    this.$('.scene-view').hidden = this.view === 'plan';
    this.$('.split-resize').hidden = this.view !== 'split';
    this.plan.render(this.floor, this.layerState, this.selection, this.snap, this.exterior, this.planExtras());
    if (this.measurement) this.plan.guide(...this.measurement, 'measure');
    if (this.calibrationPoints) this.plan.guide(...this.calibrationPoints, 'calibrate');
    if ((this.drawingPolygon || this.tool === 'path') && this.points.length) this.drawGuide();
    this.renderControls();
    this.renderInspector();
    if (this.view !== 'plan') this.render3D(rebuild);
    else if (this.viewer) {
      this.viewer.dispose();
      this.viewer = null;
    }
    this.$('.sun-north-angle').value = this.session.model.north_angle ?? 0;
    this.renderSunPreview();
  }
  // The floor shortcut is shown on the plan so it can be dragged into place.
  planExtras() {
    const index = this.session.model.floors.indexOf(this.floor);
    return {
      badge: this.floor.short_name || String(index + 1),
      badgeTitle: t(language(), 'Floor shortcut on the dashboard house view. Drag to place it.'),
      nameTitle: t(language(), 'Drag to place the name on the dashboard.'),
      cornerTitle: t(language(), 'Drag to resize.'),
      sideTitle: t(language(), 'Drag to move this side.'),
      endTitle: t(language(), 'Drag to move this end of the wall.'),
      bendTitle: t(language(), 'Drag to bend this side into a curve.'),
      hillTitle: t(language(), 'Drag to move this hill.'),
    };
  }
  render3D(rebuild) {
    try {
      const existing = this.viewer;
      if (!existing) {
        this.viewer = new HomeScene(this.$('.scene'), {
          onError: (message) => this.status(message, true),
        });
        this.viewer.editor = true;
        this.viewer.setEffects({ enabled: false, quality: 'low', transition: 'none' });
      }
      const viewer = this.viewer;
      if (viewer.editorExterior !== this.exterior) {
        viewer.editorExterior = this.exterior;
        if (viewer.floorId) viewer.applyView(viewer.floorId);
      }
      // The 3D editor shows the selected roof only.
      const roofPreview = this.selection?.kind === 'roof' ? this.selection.id : false;
      const roofChanged = viewer.editorRoof !== roofPreview;
      viewer.editorRoof = roofPreview;
      if (roofChanged && viewer.floorId) viewer.applyView(viewer.floorId);
      const sameFloor = viewer.floorId === this.floor.id;
      if (rebuild || !existing) {
        const position = viewer.camera.position.clone(),
          target = viewer.controls.target.clone();
        const model = structuredClone(this.session.model);
        model.default_floor = this.floor.id;
        model.default_view = 'floor';
        for (const floor of model.floors) {
          for (const [kind, layer] of Object.entries(layerFor))
            if (this.layerState[layer].hidden) floor[kind] = [];
          if (this.layerState.walls.hidden) {
            floor.builtins = [];
            delete floor.roof;
            delete floor.roofs;
          }
          if (this.layerState.areas.hidden && floor.site) delete floor.site;
        }
        viewer.setModel(model);
        viewer.setEdit(true, 'devices');
        if (sameFloor) {
          viewer.camera.position.copy(position);
          viewer.controls.target.copy(target);
          viewer.controls.update();
        }
        viewer.updateStates(this._hass?.states || {});
      }
      if (roofChanged && existing) viewer.resetCamera();
      if (this.selection?.kind === 'areas' && this.item) viewer.showAreaOutline(this.item);
      else viewer.showSelection(this.sceneObject(this.selection));
    } catch (error) {
      this.viewer?.dispose();
      this.viewer = null;
      this.status('3D: ' + (error.message || String(error)), true);
    }
  }
  renderDraftStatus() {
    const text = this.draftError
      ? 'Draft save failed — export before closing'
      : this.session.model !== this.persistedModel
        ? 'Saving draft…'
        : this.session.dirty
          ? 'Draft saved'
          : this.savedRevision
            ? 'Saved to dashboard · revision ' + this.savedRevision
            : 'New project';
    this.$('.revision').textContent = t(language(), text);
  }
  // Header menus: Escape closes and returns to the menu button, arrow keys move
  // through the items, and leaving the menu with Tab closes it.
  mountMenus() {
    for (const menu of this.shadowRoot.querySelectorAll('.header-menu')) {
      const summary = menu.querySelector('summary');
      menu.addEventListener('toggle', () => {
        if (menu.open)
          for (const other of this.shadowRoot.querySelectorAll('.header-menu[open], .tool-picker[open]'))
            if (other !== menu) other.open = false;
      });
      menu.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
          if (!menu.open) return;
          event.preventDefault();
          menu.open = false;
          summary.focus({ preventScroll: true });
          return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        menu.open = true;
        const items = [...menu.querySelectorAll('.menu-popover button:not(:disabled)')];
        const current = items.indexOf(event.target);
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : event.key === 'ArrowDown'
                ? (current + 1) % items.length
                : current <= 0
                  ? items.length - 1
                  : current - 1;
        items[next]?.focus();
      });
      menu.addEventListener('focusout', (event) => {
        if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
      });
    }
  }
  mountTools() {
    const row = this.$('.tool-row');
    const control = (key, icon = '') => button(
      key === 'roof-settings' ? key : 'tool-' + key,
      (icon ? '<span class="tool-icon" aria-hidden="true">' + icon + '</span>' : '') +
        '<span class="tool-label">' + esc(TOOLS[key]) + '</span>',
      'data-tool="' + key + '"' + (key === 'roof-settings' ? '' : ' aria-pressed="false"') +
        (TOOL_HINTS[key] ? ' title="' + esc(toolTitle(key)) + '"' : '') +
        (KEY_OF[key] ? ' aria-keyshortcuts="' + KEY_OF[key] + '"' : ''),
    );
    row.innerHTML =
      '<div class="tool-quick">' +
      QUICK_TOOLS.map((keys) =>
        '<div class="tool-group">' + keys.map((key) => control(key, TOOL_ICONS[key])).join('') + '</div>',
      ).join('<span class="tool-divider" aria-hidden="true"></span>') +
      '<span class="tool-divider outdoor-quick" aria-hidden="true" hidden></span>' +
      '<div class="tool-group outdoor-quick" role="group" aria-label="Outdoor" hidden>' +
      OUTDOOR_QUICK.map((key) => control(key, TOOL_ICONS[key])).join('') +
      '</div>' +
      '</div>' +
      '<details class="tool-picker"><summary title="Draw rooms and walls, or place doors, windows, furniture and devices"><span class="tool-add-icon" aria-hidden="true">+</span><span class="tool-picker-label">More tools</span><span class="tool-chevron" aria-hidden="true">⌄</span></summary>' +
      '<div class="tool-menu"><div class="tool-search-bar"><input class="tool-search" type="search" aria-label="Find a tool" placeholder="Find a tool or furniture…"></div>' +
      '<div class="tool-sections">' +
      Object.entries(GROUPS).map(([label, keys]) =>
        '<section data-tool-group="' + label + '" aria-label="' + label + '"><h2>' + label + '</h2>' +
        '<div class="tool-options">' +
        keys.map((key) => control(key, TOOL_ICONS[key])).join('') +
        '</div></section>',
      ).join('') +
      // Furniture models and room sets that match the search, after the tools.
      '<section class="tool-results" data-results="models" aria-label="Furniture" hidden><h2>Furniture</h2>' +
      '<div class="tool-options"></div></section>' +
      '<section class="tool-results" data-results="room-sets" aria-label="Room sets" hidden><h2>Room sets</h2>' +
      '<div class="tool-options"></div></section>' +
      '<p class="tool-empty note" role="status" hidden>No tools match your search.</p></div></div></details>';

    const picker = row.querySelector('.tool-picker');
    const summary = picker.querySelector('summary');
    const search = picker.querySelector('.tool-search');
    const groups = [...picker.querySelectorAll('[data-tool-group]')];
    const filter = () => {
      const words = search.value.toLocaleLowerCase().trim().split(/\s+/);
      for (const group of groups) {
        const label = group.dataset.toolGroup;
        const controls = [...group.querySelectorAll('button')];
        for (const item of controls) {
          const terms = [TOOLS[item.dataset.tool], item.textContent, label, t(language(), label)]
            .join(' ').toLocaleLowerCase();
          item.hidden = !words.every((word) => terms.includes(word));
        }
        group.hidden = controls.every((item) => item.hidden);
      }
      const objects = this.renderToolResults(picker, search.value);
      picker.querySelector('.tool-empty').hidden = objects || groups.some((group) => !group.hidden);
    };
    // The catalog loads after the menu is built.
    this.filterTools = filter;
    search.addEventListener('input', filter);
    picker.addEventListener('toggle', () => {
      if (!picker.open) return;
      search.value = '';
      filter();
      picker.querySelector('.tool-menu').scrollTop = 0;
      if (!window.matchMedia('(pointer: coarse)').matches) search.focus({ preventScroll: true });
    });
    picker.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
    });
    picker.addEventListener('keydown', (event) => {
      if (!picker.open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        picker.open = false;
        summary.focus({ preventScroll: true });
        return;
      }
      // Read the buttons on each key press: search results come and go.
      const visible = [...picker.querySelectorAll('.tool-sections button')].filter(
        (item) => !item.closest('[hidden]'),
      );
      if (!visible.length) return;
      if (event.key === 'Enter' && event.target === search) {
        event.preventDefault();
        visible[0].click();
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const current = visible.indexOf(event.target);
        const next = event.key === 'ArrowDown' ? current + 1 : current < 0 ? visible.length - 1 : current - 1;
        (visible[next] || search).focus();
      }
    });
  }
  // Furniture models and room sets whose English or translated name matches the
  // tool search. Choosing one runs the same action as the catalog.
  renderToolResults(picker, value) {
    const lang = language(),
      words = value.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean),
      query = words.join(' ');
    const names = (...texts) => texts.flatMap((text) => [text, t(lang, text)]).join(' ').toLocaleLowerCase();
    const matches = (text) => words.length && words.every((word) => text.includes(word));
    // A match in the name ranks above a match in the category only.
    const rank = (label) => {
      const name = names(label);
      return name.split(' ').some((part) => part.startsWith(words[0])) && matches(name)
        ? name.includes(query) ? 0 : 1
        : 2;
    };
    const image = (asset) =>
      '<span class="tool-icon tool-thumb" aria-hidden="true">' +
      (asset
        ? '<img loading="lazy" alt="" src="' + esc(new URL('assets/' + asset + '.webp', import.meta.url).href) + '">'
        : '◇') +
      '</span>';
    const LIMIT = 8;
    const models = words.length
      ? this.catalog
          .filter((item) => matches(names(item.label, item.category)))
          .map((item, index) => ({ item, index, rank: rank(item.label) }))
          .sort((a, b) => a.rank - b.rank || a.index - b.index)
          .map(({ item }) => item)
      : [];
    const sets = words.length
      ? ROOM_SETS.map((set) => ({ ...set, pieces: roomSetModels(set, this.catalog) })).filter(
          (set) => set.pieces.every((piece) => piece.item) && matches(names(set.label)),
        )
      : [];
    const shownModels = models.slice(0, LIMIT),
      shownSets = sets.slice(0, Math.max(0, LIMIT - shownModels.length));
    const [modelSection, setSection] = ['models', 'room-sets'].map((key) =>
      picker.querySelector('[data-results="' + key + '"]'),
    );
    modelSection.hidden = !models.length;
    modelSection.querySelector('.tool-options').innerHTML =
      shownModels
        .map((item) =>
          button(
            'catalog-' + item.id,
            image(item.asset) + '<span class="tool-label">' + esc(item.label) + '</span>',
            'title="' + esc(item.category) + '"',
          ),
        )
        .join('') +
      (models.length
        ? button(
            'search-catalog',
            '<span class="tool-icon" aria-hidden="true">⌕</span><span class="tool-label">Show all in the catalog</span>',
            'class="tool-show-all" title="Open the furniture catalog with this search"',
          )
        : '');
    setSection.hidden = !shownSets.length;
    setSection.querySelector('.tool-options').innerHTML = shownSets
      .map((set) =>
        button(
          'room-set-' + set.id,
          image(set.pieces[0].item.asset) + '<span class="tool-label">' + esc(set.label) + '</span>',
        ),
      )
      .join('');
    localizeUI(modelSection, lang);
    localizeUI(setSection, lang);
    return models.length + shownSets.length > 0;
  }
  renderControls() {
    if (!this.session) return;
    this.plan.svg.dataset.tool = this.tool;
    this.$('[data-action="toggle-exterior"]').setAttribute('aria-pressed', String(this.exterior));
    for (const control of this.shadowRoot.querySelectorAll('.tool-row button[aria-pressed][data-tool]'))
      control.setAttribute('aria-pressed', String(control.dataset.tool === this.tool));
    // More tools names the active tool only when the tool bar does not show it.
    for (const part of this.shadowRoot.querySelectorAll('.tool-row .outdoor-quick'))
      part.hidden = !this.exterior;
    const placementSelected =
      !QUICK_TOOLS.flat().includes(this.tool) &&
      !(this.exterior && OUTDOOR_QUICK.includes(this.tool)) &&
      Object.values(GROUPS).some((keys) => keys.includes(this.tool));
    this.$('.tool-picker').classList.toggle('placement-active', placementSelected);
    this.$('.tool-picker-label').textContent = placementSelected ? TOOLS[this.tool] : 'More tools';
    this.renderToolHint();
    for (const view of ['plan', 'split', 'scene'])
      this.$('[data-action="view-' + view + '"]').setAttribute(
        'aria-pressed',
        String(this.view === view),
      );
    // Project name first, then the floor chosen in the toolbar. Adding a floor
    // sits with the floor fields; deleting one is set apart at the end.
    this.$('.floor-fields').innerHTML =
      '<label>Project name<input class="project-name" value="' +
      esc(this.session.model.name) +
      '"></label>' +
      '<h3 class="floor-subheading">Selected floor</h3>' +
      '<label>Floor name<input class="floor-name" value="' +
      esc(this.floor.name) +
      '"></label>' +
      '<label title="Height of the floor base in metres. The ground floor is usually 0.">Floor height above ground (m)<input type="number" step="0.1" class="floor-height" value="' +
      this.floor.elevation +
      '"></label>' +
      '<label>Short name on the dashboard<input class="floor-short-name" maxlength="12" placeholder="' +
      (this.session.model.floors.indexOf(this.floor) + 1) +
      '" value="' +
      esc(this.floor.short_name || '') +
      '"></label>' +
      '<p class="note">Shown on the dashboard floor buttons and round badge. Drag the badge on the plan to move it.</p>' +
      (this.floor.label_offset ? button('reset-floor-badge', 'Reset shortcut position') : '') +
      '<div class="floor-actions">' +
      button('add-floor', '+ Add floor', 'title="Add an empty floor above the highest one"') +
      '</div>' +
      '<div class="floor-actions floor-danger">' +
      button(
        'delete-floor',
        'Delete floor',
        'class="danger"' +
          (this.session.model.floors.length < 2
            ? ' disabled title="A house needs at least one floor."'
            : ' title="Delete this floor and everything on it. You are asked first, and Ctrl+Z brings it back."'),
      ) +
      '</div>';
    const projects = this.$('.project-select');
    const entries = new Map(this.projects.map((p) => [p.id, { ...p }]));
    for (const draft of this.drafts)
      entries.set(draft.id, { ...draft, name: draft.name + ' · ' + t(language(), 'Draft') });
    if (!entries.has(this.projectId))
      entries.set(this.projectId, {
        id: this.projectId,
        name: this.session.model.name + ' · ' + t(language(), 'Draft'),
      });
    projects.innerHTML = [...entries.values()].map((p) => option(p.id, p.name)).join('');
    projects.value = this.projectId;
    projects.disabled = this.busy;
    const floorSelect = this.$('.floor-select');
    const floorOptions = this.session.model.floors.map((f) => option(f.id, f.name)).join('');
    if (this.floorOptions !== floorOptions) {
      floorSelect.innerHTML = floorOptions;
      this.floorOptions = floorOptions;
    }
    floorSelect.value = this.floor.id;
    this.renderFloorTabs();
    this.renderReferenceControls();
    this.renderDrawing();
    this.$('.layers').innerHTML = Object.entries(layers)
      .map(([k, label]) => {
        const state = this.layerState[k];
        return (
          '<div class="layer"><span>' +
          label +
          '</span>' +
          button(
            'hide-' + k,
            state.hidden ? 'Off' : 'On',
            'aria-label="' + label + ' show or hide" aria-pressed="' + state.hidden + '"',
          ) +
          button(
            'lock-' + k,
            state.locked ? '🔒' : '🔓',
            'aria-label="' + label + ' lock or unlock" aria-pressed="' + state.locked + '"',
          ) +
          '</div>'
        );
      })
      .join('');
    this.$('[data-action="redo"]').disabled = !this.session.redoStack.length;
    this.$('[data-action="restore"]').disabled = !this.canRestore || this.busy;
    this.$('[data-action="apply"]').disabled = this.busy;
    this.$('[data-action="discard-draft"]').disabled =
      this.busy || (!this.draftRevision && !this.session.dirty);
    this.renderDraftStatus();
    for (const selector of [
      '.tool-row',
      '.floor-fields',
      '.project-select',
      '.layers',
      '.revision',
    ])
      localizeUI(this.$(selector), language());
  }
  // One tab per floor next to the plan. The tabs are rebuilt only when floors
  // change, so a focused tab keeps its focus.
  renderFloorTabs() {
    const host = this.$('.floor-tabs');
    const tabs = this.session.model.floors
      .map(
        (floor, index) =>
          '<button type="button" class="floor-tab" data-user-text data-floor-tab="' +
          esc(floor.id) +
          '" aria-pressed="false" aria-label="' +
          esc(floor.name) +
          '" title="' +
          esc(floor.name) +
          '"><span class="floor-tab-badge" aria-hidden="true">' +
          esc(floor.short_name || String(index + 1)) +
          '</span><span class="floor-tab-name">' +
          esc(floor.name) +
          '</span></button>',
      )
      .join('');
    if (this.floorTabs !== tabs) {
      host.innerHTML = tabs;
      this.floorTabs = tabs;
      this.fitFloorTabs();
    }
    for (const tab of host.children)
      tab.setAttribute('aria-pressed', String(tab.dataset.floorTab === this.floor.id));
    // Keep the active tab in view when the tabs scroll sideways.
    const active = host.querySelector('[aria-pressed="true"]');
    if (active && this.floorTabShown !== this.floor.id) {
      this.floorTabShown = this.floor.id;
      if (active.offsetLeft < host.scrollLeft || active.offsetLeft + active.offsetWidth > host.scrollLeft + host.clientWidth)
        host.scrollLeft = active.offsetLeft - 8;
    }
  }
  // Floor tabs show their names when there is room, otherwise only their numbers.
  fitFloorTabs() {
    const host = this.$('.floor-tabs');
    host.classList.remove('compact');
    host.classList.toggle('compact', host.scrollWidth > host.clientWidth + 1);
  }
  // While a drawing or placing tool is active, the plan says what it expects next.
  renderToolHint() {
    const hint = this.$('.plan-hint');
    const shown = !!this.session && !['select', 'pan'].includes(this.tool) && !!this.statusMessage;
    hint.hidden = !shown;
    this.$('.plan-view').classList.toggle('hint-shown', shown);
    if (!shown) return;
    hint.dataset.error = this.$('.status').dataset.error || 'false';
    hint.querySelector('b').textContent = t(language(), TOOLS[this.tool] || '');
    hint.querySelector('span').textContent = t(language(), this.statusMessage);
  }
  renderCatalog() {
    const query = this.$('.catalog-search').value.trim().toLowerCase().split(/\s+/);
    const category = this.$('.catalog-category'),
      current = category.value;
    const sets = this.catalogView === 'room-sets';
    this.$('.catalog-filter').hidden = sets;
    this.$('[data-action="browse-models"]').setAttribute('aria-pressed', String(!sets));
    this.$('[data-action="browse-room-sets"]').setAttribute('aria-pressed', String(sets));
    const dimensions = (size) => size.map(meters).join(' × ') + ' m';
    if (sets) {
      const matches = ROOM_SETS.map((set) => ({ ...set, pieces: roomSetModels(set, this.catalog) }))
        .filter((set) => set.pieces.every((piece) => piece.item) &&
          query.every((word) => (set.label + ' ' + t(language(), set.label)).toLowerCase().includes(word)));
      this.$('.catalog-count').textContent = matches.length ? '' : t(language(), 'No matching room sets.');
      this.$('.catalog-list').innerHTML = matches.map((set) =>
        button('room-set-' + set.id,
          '<img loading="lazy" alt="" src="' +
          esc(new URL('assets/' + set.pieces[0].item.asset + '.webp', import.meta.url).href) +
          '"><span>' + esc(set.label) + '<small>' + esc(dimensions(roomSetDimensions(set.pieces))) +
          '</small></span>',
        ),
      ).join('');
      localizeUI(this.$('.catalog-dialog'), language());
      return;
    }
    const categories = [...new Set(this.catalog.map((item) => item.category))].sort();
    category.innerHTML =
      option('', 'All categories') + categories.map((name) => option(name)).join('');
    category.value = current;
    const matches = this.catalog.filter(
      (x) =>
        (!current || x.category === current) &&
        query.every((q) =>
          [x.label, t(language(), x.label), x.category, t(language(), x.category), x.id]
            .join(' ')
            .toLowerCase()
            .includes(q),
        ),
    );
    this.$('.catalog-count').textContent =
      matches.length + ' of ' + this.catalog.length + ' models';
    this.$('.catalog-list').innerHTML = matches
      .map((x) =>
        button(
          'catalog-' + x.id,
          (x.asset
            ? '<img loading="lazy" alt="" src="' +
              esc(new URL('assets/' + x.asset + '.webp', import.meta.url).href) +
              '">'
            : '<span class="catalog-icon" aria-hidden="true">◇</span>') +
            '<span>' +
            esc(x.label) +
            '<small>' +
            esc(dimensions(x.height ? [...x.size, x.height] : x.size)) +
            '</small></span>',
          'aria-pressed="' +
            (this.furniture?.id === x.id && this.tool === 'furniture') +
            '" title="' +
            esc(x.category) +
            '"',
        ),
      )
      .join('');
    localizeUI(this.$('.catalog-dialog'), language());
  }
  entityLabel(id) {
    return this._hass?.states?.[id]?.attributes?.friendly_name || id;
  }
  entityField(key, label, value = '', domain = '', placement = false) {
    return (
      '<div class="wide entity-picker"><label>' +
      esc(label) +
      '<input type="search" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="entities-' +
      key +
      '" autocomplete="off" data-entity-search="' +
      esc(domain) +
      '" value="' +
      esc(this.entityLabel(value)) +
      '" placeholder="Search name or entity ID"></label>' +
      '<input type="hidden" value="' +
      esc(value) +
      '" ' +
      (placement ? 'class="device-choice"' : 'data-field="' + key + '"') +
      '>' +
      '<div class="entity-results" id="entities-' +
      key +
      '" role="listbox" aria-label="' +
      esc(label) +
      ' results" hidden></div></div>'
    );
  }
  filterEntities(input, query = input.value) {
    if (!input.matches?.('[data-entity-search]') || input.disabled) return;
    const picker = input.closest('.entity-picker'),
      list = picker.querySelector('.entity-results'),
      value = picker.querySelector('input[type=hidden]').value;
    const domain = input.dataset.entitySearch,
      states = this._hass?.states || {};
    const normal = (text) =>
      String(text)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
    const terms = normal(query).trim().split(/\s+/).filter(Boolean);
    const ids = Object.keys(states).filter(
      (id) =>
        (!domain || domain.split(',').includes(id.split('.')[0])) &&
        terms.every((term) => normal(this.entityLabel(id) + ' ' + id).includes(term)),
    );
    ids.sort(
      (a, b) =>
        Number(normal(this.entityLabel(b)).startsWith(normal(query))) -
          Number(normal(this.entityLabel(a)).startsWith(normal(query))) ||
        this.entityLabel(a).localeCompare(this.entityLabel(b), undefined, { numeric: true }),
    );
    const choices = ids.slice(0, 50);
    list.innerHTML =
      (value &&
      !terms.length &&
      !(
        this.selection?.kind === 'markers' &&
        input.getAttribute('aria-controls') === 'entities-entity'
      )
        ? '<button type="button" role="option" tabindex="-1" data-entity-choice="">Clear link</button>'
        : '') +
      choices
        .map(
          (id, i) =>
            '<button type="button" role="option" tabindex="-1" id="' +
            list.id +
            '-' +
            i +
            '" aria-selected="' +
            (id === value) +
            '" data-entity-choice="' +
            esc(id) +
            '"><strong data-user-text>' +
            esc(this.entityLabel(id)) +
            '</strong><small>' +
            esc(id) +
            '</small></button>',
        )
        .join('') +
      (!choices.length
        ? '<span>No matching entities</span>'
        : ids.length > choices.length
          ? '<span>Type to narrow ' + ids.length + ' entities</span>'
          : '');
    input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded', 'true');
    list.hidden = false;
    localizeUI(list, language());
  }
  closeEntityPicker(picker) {
    const input = picker.querySelector('[data-entity-search]'),
      value = picker.querySelector('input[type=hidden]').value;
    picker.querySelector('.entity-results').hidden = true;
    input.value = this.entityLabel(value);
    input.removeAttribute('aria-activedescendant');
    input.setAttribute('aria-expanded', 'false');
  }
  selectEntityChoice(choice) {
    const picker = choice.closest('.entity-picker'),
      input = picker.querySelector('input[type=hidden]');
    input.value = choice.dataset.entityChoice;
    this.closeEntityPicker(picker);
    this.perform(() => this.changeField(input));
  }
  entityKey(event) {
    const input = event.target;
    if (!input.matches?.('[data-entity-search]')) return;
    const picker = input.closest('.entity-picker'),
      list = picker.querySelector('.entity-results');
    if (event.key === 'Escape') {
      if (!list.hidden) {
        event.preventDefault();
        event.stopPropagation();
        this.closeEntityPicker(picker);
      }
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    event.preventDefault();
    if (list.hidden) this.filterEntities(input, '');
    const choices = [...list.querySelectorAll('[data-entity-choice]')],
      active = choices.findIndex((option) => option.hasAttribute('data-active'));
    if (event.key === 'Enter') {
      if (choices[active] || choices.length === 1)
        this.selectEntityChoice(choices[active] || choices[0]);
      return;
    }
    if (!choices.length) return;
    choices[active]?.removeAttribute('data-active');
    const next =
      choices[
        Math.max(0, Math.min(choices.length - 1, active + (event.key === 'ArrowDown' ? 1 : -1)))
      ];
    next.setAttribute('data-active', '');
    if (next.id) input.setAttribute('aria-activedescendant', next.id);
    next.scrollIntoView({ block: 'nearest' });
  }
  // An item on a locked layer keeps its floor view setting.
  floorViewLocked(item) {
    return !!this.layerState[layerFor[item.collection]]?.locked;
  }
  // Properties with nothing selected: which items the dashboard shows
  // in this floor's inside view. The whole house view always shows everything.
  floorViewGroup() {
    const items = floorViewItems(this.floor);
    if (!items.length) return '';
    const rows = (list) =>
      list
        .map(
          (item) =>
            '<label class="toggle floor-view-item"><input type="checkbox" data-floor-view="' +
            esc(item.key) +
            '"' +
            (item.saved ? ' checked' : '') +
            (this.floorViewLocked(item) ? ' disabled' : '') +
            '><span' +
            (item.named ? ' data-user-text' : '') +
            '>' +
            esc(item.name) +
            '</span><small>' +
            item.label +
            (item.number ? ' <bdi>' + item.number + '</bdi>' : '') +
            '</small></label>',
        )
        .join('');
    // Rooms and areas stay in view; furniture, stairs and walls fold away.
    const regions = items.filter(isFloorViewRegion),
      objects = items.filter((item) => !isFloorViewRegion(item)),
      hidden = objects.filter((item) => !item.saved).length;
    return (
      '<div class="inspector-group floor-view-group"><h3>Floor view</h3>' +
      '<p class="note">Ticked items show in the dashboard\'s inside view of this floor. The whole house view always shows everything.</p>' +
      (regions.length
        ? '<div class="floor-view-list" role="group" aria-label="Shown in the floor view">' + rows(regions) + '</div>'
        : '') +
      (objects.length
        ? '<details class="floor-view-objects"' +
          (this.floorViewObjectsOpen ? ' open' : '') +
          '><summary>Objects <small><bdi>' +
          objects.length +
          '</bdi></small>' +
          (hidden ? ' <small class="floor-view-hidden">' + hidden + ' hidden</small>' : '') +
          '</summary><div class="floor-view-list" role="group" aria-label="Objects shown in the floor view">' +
          rows(objects) +
          '</div></details>'
        : '') +
      (items.some((item) => !item.saved)
        ? button('floor-view-show-all', 'Show all', 'title="Show all items on this floor in the floor view"')
        : '') +
      '</div>'
    );
  }
  renderInspector() {
    // A re-render must not throw the user out of the field they are in.
    const host = this.$('.inspector'),
      active = this.shadowRoot.activeElement,
      key = JSON.stringify(this.selection),
      field = host.contains(active) && active?.dataset?.field,
      floorViewKey = host.contains(active) && active?.dataset?.floorView,
      range =
        field && typeof active.selectionStart === 'number'
          ? [active.selectionStart, active.selectionEnd]
          : null;
    this._renderInspector();
    localizeUI(host, language());
    if (floorViewKey)
      host.querySelector('[data-floor-view="' + CSS.escape(floorViewKey) + '"]')?.focus({ preventScroll: true });
    if (!field || JSON.stringify(this.selection) !== key) return;
    const again = host.querySelector('[data-field="' + CSS.escape(field) + '"]');
    if (!again) return;
    again.focus({ preventScroll: true });
    if (range) again.setSelectionRange?.(...range);
  }
  _renderInspector() {
    const host = this.$('.inspector'),
      item = this.item,
      kind = this.selection?.kind;
    // Every panel has the same layout: a title line with the object type and
    // its name, then these groups in this order, each only when it has fields:
    //   Name & Home Assistant, Size & position, Look, the groups of this type
    //   (extra, in their own order), On the dashboard.
    // Then the actions, and Delete set apart at the bottom. Size & position
    // always lists Width, Depth, Height, X, Z, Rotation, then the height above
    // the floor. A group is its fields, or [fields, hint]; the hint is a note
    // under the fields.
    const group = (title, content) => {
      const [body, hint] = Array.isArray(content) ? content : [content];
      return body
        ? '<div class="inspector-group"><h3>' +
            title +
            '</h3><div class="fields">' +
            body +
            '</div>' +
            (hint ? '<p class="note">' + hint + '</p>' : '') +
            '</div>'
        : '';
    };
    const panel = ({
      type,
      name = '',
      translateName = false,
      notes = '',
      home,
      homeTitle = 'Name & Home Assistant',
      size,
      look,
      extra = [],
      dashboard,
      actions = '',
      remove = '',
    }) =>
      '<div class="stack"><div class="inspector-title"><b>' +
      esc(type) +
      '</b>' +
      (name
        ? '<span class="inspector-name"' + (translateName ? '' : ' data-user-text') + '>' + esc(name) + '</span>'
        : '') +
      '</div>' +
      notes +
      group(homeTitle, home) +
      group('Size & position', size) +
      group('Look', look) +
      extra.map(([title, ...content]) => group(title, content)).join('') +
      group('On the dashboard', dashboard) +
      (actions ? '<div class="inspector-actions">' + actions + '</div>' : '') +
      (remove ? '<div class="inspector-danger">' + remove + '</div>' : '') +
      '</div>';
    const wide = (html) => '<div class="wide">' + html + '</div>';
    const deleteButton = () =>
      button('delete', 'Delete', 'class="danger" title="You can undo this with Ctrl+Z." aria-keyshortcuts="Delete"');
    const stackButton = () =>
      button('stack-on-furniture', 'Put on the furniture below', 'class="wide" title="Place it on top of the furniture under its position"');
    const lockNote = (layer) =>
      this.canEdit(layer)
        ? ''
        : '<p class="note inspector-locked">This layer is locked or hidden. Change that under Layers in the Project panel to edit it.</p>';
    const disableLocked = (layer) => {
      if (!this.canEdit(layer))
        for (const input of host.querySelectorAll('button,input,select')) input.disabled = true;
    };
    // While a device, light or weather station is being placed.
    if (['device', 'light', 'weather'].includes(this.tool)) {
      const domain =
        this.tool === 'light' ? 'light' : this.tool === 'weather' ? 'sensor,weather' : '';
      host.innerHTML = panel({
        type: TOOLS[this.tool],
        homeTitle: 'Home Assistant',
        home: [
          this.entityField('entity', 'Home Assistant entity', this.device, domain, true),
          'Choose an entity and click where to place it.',
        ],
        extra:
          this.tool === 'light'
            ? [
                [
                  'Light fixture',
                  '<label class="wide">Fixture model<select class="fixture-choice">' +
                    Object.entries(LIGHT_FIXTURES)
                      .map(([key, name]) => option(key, name))
                      .join('') +
                    '</select></label>',
                ],
              ]
            : [],
      });
      host.querySelector('.device-choice').value = this.device || '';
      if (this.tool === 'light') host.querySelector('.fixture-choice').value = this.fixture;
      return;
    }
    // While a furniture model or a room set is being placed.
    if (this.tool === 'furniture') {
      host.innerHTML = panel({
        type: this.roomSet ? 'Room set' : 'Furniture',
        name: this.roomSet?.label || this.furniture.label,
        translateName: true,
        notes: this.roomSet
          ? '<p class="note">Click the floor plan or the 3D view to place the set. You can move each piece afterward.</p>'
          : '',
        look: this.roomSet
          ? ''
          : [
              '<label class="wide">Finish<select class="furniture-finish">' +
                option('', 'Default') +
                Object.entries(FINISHES)
                  .map(([key, name]) => option(key, name))
                  .join('') +
                '</select></label>',
              'Click the floor plan or the 3D view to place the model.',
            ],
      });
      if (!this.roomSet) host.querySelector('.furniture-finish').value = this.furnitureFinish;
      return;
    }
    if (kind === 'roof') {
      const drawNote =
        'Draw two corners, drag the roof to move it, or drag its corner handles. The 3D editor shows the roof while it is selected.';
      const roofType = item
        ? item.type === 'gable'
          ? 'gable'
          : item.type === 'slope' || item.slope
            ? 'slope'
            : 'flat'
        : '';
      const extraRoof = !!item && item !== this.floor.roof;
      host.innerHTML = panel({
        type: extraRoof ? 'Additional roof' : 'Roof',
        notes:
          lockNote('roof') +
          (item
            ? ''
            : '<p class="note">' +
              drawNote +
              '</p><p class="note">This floor has no roof yet. Add roof covers the whole floor. Draw footprint lets you click two corners.</p>' +
              (this.floor.roofs?.length
                ? '<p class="note">The other roofs of this floor are outlined on the plan. Click one to edit it.</p>'
                : '')),
        size: item && [
          number('width', 'Width (m)', item.width) +
            number('depth', 'Depth (m)', item.depth) +
            number('center0', 'X (m)', item.center[0]) +
            number('center1', 'Z (m)', item.center[1]),
          drawNote,
        ],
        look:
          item &&
          field(
            'color',
            'Roof color',
            item.color || this.session.model.appearance?.roof || '#51636a',
            'color',
          ),
        extra: [
          [
            'Roof shape',
            item &&
              select(
                'roof_type',
                'Type',
                option('flat', 'Flat') + option('slope', 'Shed') + option('gable', 'Gable'),
              ) +
                number(
                  'north_height',
                  item.type === 'gable'
                    ? 'Eave height (m)'
                    : item.edge_height && roofType === 'slope'
                      ? 'Height at the north edge (m)'
                      : 'Base height (m)',
                  item.north_height,
                ) +
                (item.type === 'gable' || item.type === 'slope' || item.slope
                  ? number('pitch', 'Pitch (%)', Math.round(item.slope * 1000) / 10)
                  : '') +
                number('overhang', 'Overhang (m)', item.overhang ?? item.front_overhang ?? 0.25),
          ],
        ],
        actions:
          button('draw-roof', item ? 'Redraw footprint' : 'Draw footprint') +
          (item ? '' : button('add-roof', 'Add roof', 'class="primary"')) +
          (item
            ? button(
                'add-another-roof',
                'Add another roof',
                'title="Draw a separate roof, for example over a shed beside the house"',
              )
            : ''),
        remove: item ? button('remove-roof', 'Remove roof', 'class="danger"') : '',
      });
      // By its field, not its place: the layout may change.
      const roofSelect = host.querySelector('[data-field=roof_type]');
      if (roofSelect) roofSelect.value = roofType;
      disableLocked('roof');
      return;
    }
    if (kind === 'outdoor' && item) {
      const [x, z] = item.position,
        source = item.source,
        solar = item.kind === 'collector' ? source.solar || {} : null,
        panelKind = ['thermal', 'pv'].includes(item.kind);
      const ends = item.end
        ? number('end0', 'End X (m)', item.end[0]) + number('end1', 'End Z (m)', item.end[1])
        : '';
      const size =
        (item.kind === 'fence' ? number('height', 'Height (m)', source.height || 1) : '') +
        (panelKind
          ? number('width', 'Width (m)', source.width) + number('length', 'Length (m)', source.length)
          : '') +
        (solar ? number('length', 'Panel length (m)', solar.length || 1.04) : '') +
        number('from0', 'X (m)', x) +
        number('from1', 'Z (m)', z) +
        ends +
        (panelKind
          ? number('rotation', 'Rotation (°)', source.rotation) +
            number('tilt', 'Tilt (°)', source.tilt) +
            number('level', 'Mount offset (m)', source.level) +
            select(
              'mount',
              'Mount',
              option('surface', 'Surface') +
                (this.floor.roof || this.floor.roofs?.length ? option('roof', 'Roof') : ''),
            )
          : '') +
        (item.kind === 'fence'
          ? number('level', 'Level (m)', source.level || 0) +
            number('end_level', 'End level (m)', source.end_level ?? source.level ?? 0)
          : '') +
        (item.kind === 'retaining'
          ? number('bottom', 'Bottom (m)', source.bottom) +
            number('top', 'Top (m)', source.top) +
            (source.end_top !== undefined ? number('end_top', 'End top (m)', source.end_top) : '')
          : '') +
        (solar ? number('offset_y', 'Height offset (m)', solar.offset_y || 0) : '');
      host.innerHTML = panel({
        type: OUTDOOR_TOOLS[item.kind] || 'Solar collector bank',
        notes: lockNote(kind),
        homeTitle: 'Home Assistant',
        home: panelKind
          ? this.entityField('entity', 'Power or temperature sensor', source.entity, 'sensor')
          : '',
        size: [size, item.end ? 'Or drag it or its end point on the plan.' : 'Or drag it on the plan.'],
        extra: [['Details', solar ? number('count', 'Collectors', solar.count || 6) : '']],
        remove: deleteButton(),
      });
      for (const input of host.querySelectorAll('select'))
        input.value =
          source[input.dataset.field] || (input.dataset.field === 'mount' ? 'surface' : '');
      disableLocked(kind);
      return;
    }
    if (!item) {
      // Nothing selected: what the active tool does, then how editing works.
      const hint = this.tool !== 'select' && TOOL_HINTS[this.tool];
      host.innerHTML =
        '<div class="stack inspector-help">' +
        (hint
          ? '<div class="inspector-tool"><b>' +
            esc(TOOLS[this.tool]) +
            '</b><p class="note">' +
            esc(hint) +
            '</p></div>'
          : '') +
        this.floorViewGroup() +
        '<p class="note">Select an object on the plan or in 3D to edit it here.</p>' +
        '<ul class="inspector-tips">' +
        '<li>Drag an object to move it.</li>' +
        '<li>Select a room, area or wall, then drag its round handles to resize it.</li>' +
        '<li>The yellow dot above a selected name places the name on the dashboard.</li>' +
        '<li>Double-click a room or area to rename it.</li>' +
        '<li>Mouse wheel: zoom. Middle mouse button or Pan: move the view.</li>' +
        '</ul>' +
        '<h3>Keyboard</h3>' +
        '<dl class="inspector-keys">' +
        [
          ['Ctrl+Z', 'Undo'],
          ['Ctrl+Y', 'Redo'],
          ['Ctrl+S', 'Save'],
          ['Ctrl+D', 'Duplicate furniture'],
          ['V · H', 'Select · Pan'],
          ['R · W', 'Room · Wall'],
          ['D · N', 'Door · Window'],
          ['M', 'Measure'],
          ['Del', 'Delete the selection'],
          ['Esc', 'Deselect, Pan mode'],
          ['Enter', 'Finish a polygon or path'],
        ]
          .map(([key, effect]) => '<dt>' + key + '</dt><dd>' + effect + '</dd>')
          .join('') +
        '</dl></div>';
      return;
    }
    const floorViewToggle =
      '<label class="toggle wide"><input type="checkbox" data-field="show_in_floor_view"' +
      (item.hide_in_floor_view ? '' : ' checked') +
      '> Show in the floor view</label>';
    // Where the name appears on the dashboard card.
    const nameControls = () => [
      '<label class="toggle wide"><input type="checkbox" data-field="show_name"' +
        (item.hide_label ? '' : ' checked') +
        '> Show name on the dashboard</label>' +
        floorViewToggle +
        (item.label_offset ? button('reset-name', 'Reset name position', 'class="wide"') : ''),
      'Drag the yellow dot on the plan to move the name.',
    ];
    const corners = (prefix, removable = false) =>
      '<details class="wide"><summary>Corner coordinates</summary><div class="fields">' +
      item.polygon
        .map(
          ([x, z], i, all) =>
            number(prefix + '-' + i + '-0', 'Point ' + (i + 1) + ' X (m)', x) +
            number(prefix + '-' + i + '-1', 'Point ' + (i + 1) + ' Z (m)', z) +
            (removable && all.length > 3
              ? '<div class="wide corner-remove">' +
                button('remove-corner-' + i, 'Remove point ' + (i + 1), 'class="link-button"') +
                '</div>'
              : ''),
        )
        .join('') +
      '</div></details>';
    // Hills of an outdoor area: height, size and place of each, then Add hill.
    const hillFields = () =>
      hillsOf(item)
        .map(
          (hill, i) =>
            number('hill-' + i + '-height', 'Hill ' + (i + 1) + ' height (m)', hill.height) +
            number('hill-' + i + '-size', 'Hill ' + (i + 1) + ' size (m)', hill.size) +
            number('hill-' + i + '-x', 'Hill ' + (i + 1) + ' X (m)', hill.position[0]) +
            number('hill-' + i + '-z', 'Hill ' + (i + 1) + ' Z (m)', hill.position[1]) +
            '<div class="wide hill-remove">' +
            button('remove-hill-' + i, 'Remove hill ' + (i + 1), 'class="link-button"') +
            '</div>',
        )
        .join('') +
      '<div class="wide inspector-actions">' +
      button('add-hill', 'Add hill', 'title="Add a hill in the middle of the area"') +
      '</div>';
    const areaLink = () =>
      select('ha_area', 'Home Assistant area', this.areaOptions(item.ha_area)) +
      '<div class="wide inspector-actions">' +
      button('create-ha-area', 'Create HA area', 'title="Create a Home Assistant area with this name and link it"') +
      (item.ha_area
        ? button('unlink-ha-area', 'Unlink HA area', 'title="Remove the link. The area stays in Home Assistant."')
        : '') +
      '</div>';
    const position = item.position
      ? number('position0', 'X (m)', item.position[0]) + number('position1', 'Z (m)', item.position[1])
      : '';
    const dragHint = 'Or drag it on the plan or in 3D.';
    const sections = {
      areas: () => {
        const outdoor =
          item.outdoor || this.floor.site?.surfaces?.some((a) => a.id === item.id);
        // The groups of an area, in order. Outdoor areas get Height & slope;
        // a group about the ground's shape (such as hills) belongs right after it.
        const heightAndSlope = [
          'Height & slope',
          number('level', 'Elevation (m)', item.level || 0) +
            number('incline', 'Rise (m)', item.incline || 0) +
            select(
              'incline_toward',
              'Rises toward',
              INCLINE_TOWARD.map(([degrees, name]) => option(String(degrees), name)).join('') +
                (INCLINE_TOWARD.some(([degrees]) => degrees === (item.incline_toward || 0))
                  ? ''
                  : option(String(item.incline_toward), item.incline_toward + '°')),
            ),
          'Elevation is the low side. Rise makes the surface a slope, for a driveway or the street.',
        ];
        const shape = [
          'Shape',
          corners('vertex', true) +
            '<div class="wide inspector-actions">' +
            button('add-corner', 'Add corner', 'title="Add a corner in the middle of the longest side"') +
            button('round-corners', 'Round corners', 'title="Cut every corner into two. Click again for rounder curves."') +
            '</div>',
          'Or drag the corners and sides on the plan. Middle-click or Alt+click a side to add a corner there, or a corner to remove it. Drag the white diamond beside a side to bend it into a curve.',
        ];
        const hills = [
          'Hills',
          hillFields(),
          'A hill lifts the ground smoothly around its dot. A negative height makes a hollow. Drag the dot on the plan to move it.',
        ];
        return {
          type: outdoor ? 'Outdoor area' : 'Indoor area',
          name: item.name,
          home: wide(field('name', 'Name', item.name || 'Outdoor area')) + areaLink(),
          look: outdoor
            ? select(
                'material',
                'Surface',
                Object.entries(OUTDOOR_MATERIALS)
                  .map(([k, v]) => option(k, v))
                  .join(''),
              )
            : '',
          extra: [...(outdoor ? [heightAndSlope, hills] : []), shape],
          dashboard: nameControls(),
        };
      },
      walls: () => ({
        dashboard: floorViewToggle,
        size: [
          number('length', 'Length (m)', Number(wallDimensions(item).length.toFixed(3))) +
            number('thickness', 'Thickness (m)', item.thickness || 0.14) +
            field('elevation', 'Wall base elevation (m)', item.elevation ?? 0, 'number', 'step="0.05" min="-1.5" max="3"') +
            number('height', 'Cutaway height (m)', item.height || 1.15) +
            field(
              'full_height',
              'Wall height (m)',
              item.full_height ?? '',
              'number',
              'step="0.05" min="0.2" max="12" placeholder="Auto"',
            ) +
            number('start0', 'Start X (m)', startOf(item)[0]) +
            number('start1', 'Start Z (m)', startOf(item)[1]) +
            number('to0', 'End X (m)', item.to[0]) +
            number('to1', 'End Z (m)', item.to[1]) +
            number('angle', 'Angle (°)', Number(wallDimensions(item).angle.toFixed(3))),
          'Or drag the wall ends on the plan. An empty wall height follows the storey or the roof.',
        ],
        look:
          field('color', 'Wall color', item.color || '#e4e0d6', 'color') +
          select('glass_partition', 'Wall type', option('solid', 'Solid') + option('glass', 'Glass')),
        extra: [
          [
            'Doors & windows',
            button('wall-elevation', 'Wall elevation', 'class="wide" title="Open a front view to add doors and windows or to split the wall"'),
          ],
        ],
      }),
      rooms: () => ({
        name: item.name,
        home: wide(field('name', 'Name', item.name)) + areaLink(),
        // Size & position ends with the floor height, like the height above
        // the floor of furniture. A stairwell room has no floor of its own.
        size: [
          (item.polygon
            ? ''
            : number('w', 'Width (m)', item.rect[2]) + number('d', 'Depth (m)', item.rect[3])) +
            (item.material === 'stairs' ? '' : number('elevation', 'Floor height (m)', item.elevation || 0)),
          [
            item.polygon ? '' : 'Or drag the corners and sides on the plan.',
            item.material === 'stairs' ? '' : "Raise or lower this room's floor for a step or a sunken area.",
          ]
            .filter(Boolean)
            .join('<br>'),
        ],
        look:
          select(
            'material',
            'Flooring',
            Object.entries(MATERIALS)
              .map(([k, v]) => option(k, v))
              .join(''),
          ) + field('color', 'Floor color', item.color || '#ffffff', 'color'),
        extra: item.polygon
          ? [['Shape', corners('corner'), 'Or drag the corners and sides on the plan.']]
          : [],
        dashboard: nameControls(),
      }),
      openings: () => ({
        type: OPENING_TITLE[item.kind] || TITLE.openings,
        homeTitle: 'Home Assistant',
        home:
          this.entityField('entity', 'Door or window contact', item.entity, 'binary_sensor') +
          this.entityField('cover', 'Blind', item.cover, 'cover'),
        size: [
          number('width', 'Width (m)', item.width) +
            number('height', 'Height (m)', item.height ?? (item.kind === 'window' ? 1.1 : 2.05)) +
            number('offset', 'Distance from wall start (m)', item.offset) +
            number('sill', 'Sill height (m)', item.sill ?? 0),
          'Or drag it along the wall on the plan.',
        ],
        // How its covers look in 3D; only for an opening with a cover.
        look: openingCovers(item).length
          ? [
              select(
                'cover_style',
                'Cover look',
                Object.entries(COVER_LOOKS)
                  .map(([key, label]) => option(key, label))
                  .join(''),
              ),
              'Automatic follows the device class in Home Assistant.',
            ]
          : '',
      }),
      stairs: () => ({
        dashboard: floorViewToggle,
        size: [
          number('rect2', 'Width (m)', item.rect[2]) +
            number('rect3', 'Depth (m)', item.rect[3]) +
            number('rise', 'Height (m)', item.rise || 3) +
            number('rect0', 'X (m)', item.rect[0]) +
            number('rect1', 'Z (m)', item.rect[1]) +
            number('rotation', 'Rotation (°)', item.rotation || 0),
          'Or drag the stairs on the plan.',
        ],
      }),
      furniture: () => ({
        dashboard: floorViewToggle,
        name: item.name,
        home: [
          wide(field('name', 'Name', item.name || FURNITURE[item.kind][0])) +
            this.entityField('entity', 'Linked entity', item.entity),
          'The linked entity appears as a button on the dashboard.',
        ],
        size: [
          number('size0', 'Width (m)', item.size[0]) +
            number('size1', 'Depth (m)', item.size[1]) +
            number('height', 'Height (m)', item.height ?? 0.8) +
            position +
            number('rotation', 'Rotation (°)', item.rotation || 0) +
            number('elevation', 'Height above floor (m)', item.elevation || 0) +
            stackButton(),
          dragHint,
        ],
        look:
          field('color', 'Color', item.color || '#a38b72', 'color') +
          select(
            'material',
            'Finish',
            Object.entries(FINISHES)
              .map(([k, v]) => option(k, v))
              .join(''),
          ),
        actions: button('duplicate', 'Duplicate', 'title="Duplicate this piece (Ctrl+D)"'),
      }),
      markers: () => {
        const weather = item.kind === 'weather';
        return {
          type: weather
            ? 'Weather station'
            : classifyEntity(item.entity, this._hass?.states?.[item.entity], item).label || TITLE.markers,
          name: item.entity ? this.entityLabel(item.entity) : '',
          homeTitle: 'Home Assistant',
          home: this.entityField(
            'entity',
            'Home Assistant entity',
            item.entity,
            weather ? 'sensor,weather' : '',
          ),
          size: [
            (weather
              ? number('height', 'Station height (m)', item.height || 2.7)
              : number('height', 'Mounting height (m)', item.height ?? (item.kind === 'light' ? 2.6 : 0))) +
              position +
              (weather
                ? number('mount_height', 'Mount offset (m)', item.mount_height || 0)
                : number('elevation', 'Height above floor (m)', item.elevation || 0) + stackButton()),
            dragHint,
          ],
          extra: [
            [
              'Light fixture',
              item.kind === 'light'
                ? select(
                    'fixture',
                    'Fixture model',
                    Object.entries(LIGHT_FIXTURES)
                      .map(([key, label]) => option(key, label))
                      .join(''),
                  ) +
                  (item.fixture === 'strip'
                    ? number('fixture_length', 'Length (m)', item.fixture_length || 1.2) +
                      number('fixture_rotation', 'Rotation (°)', item.fixture_rotation || 0)
                    : '')
                : '',
            ],
            [
              'Weather sensors',
              weather
                ? Object.entries(WEATHER_FIELDS)
                    .map(([key, [label, domain]]) =>
                      this.entityField('weather-' + key, label, item.weather_entities?.[key], domain),
                    )
                    .join('')
                : '',
            ],
          ],
        };
      },
    };
    host.innerHTML = panel({
      type: TITLE[kind],
      notes: lockNote(kind),
      remove: deleteButton(),
      ...sections[kind](),
    });
    for (const input of host.querySelectorAll('select'))
      input.value = input.dataset.field.startsWith('weather-')
        ? item.weather_entities?.[input.dataset.field.slice(8)] || ''
        : input.dataset.field === 'incline_toward'
          ? String(item.incline_toward || 0)
          : input.dataset.field === 'fixture'
          ? item.fixture || 'none'
          : input.dataset.field === 'cover_style'
          ? item.cover_style || 'auto'
          : input.dataset.field === 'glass_partition'
            ? item.glass_partition
              ? 'glass'
              : 'solid'
            : item[input.dataset.field] ||
              (input.dataset.field === 'material' ? (kind === 'rooms' ? 'wood' : 'matte') : '');
    disableLocked(kind);
  }
}

if (!customElements.get('dimensional-home-editor'))
  customElements.define('dimensional-home-editor', DimensionalHomeEditor);

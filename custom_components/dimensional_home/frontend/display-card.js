let coreRequest;
// The 3D core (home-card → home-scene → three.js) is the largest download, so
// cards request it as soon as they are configured, in parallel with the house.
export const loadCardCore = () =>
  (coreRequest ??= import('./home-card.js').catch((error) => {
    coreRequest = null;
    throw error;
  }));
const preloadCore = () => loadCardCore().catch(() => {});
// Furniture models download while the core modules are still loading.
const preloadFurniture = (model) =>
  import('./catalog-models.js').then((catalog) => catalog.preloadCatalog(model)).catch(() => {});

import { VERSION } from './version.js';
import { language, noteHomeAssistantLanguage, t } from './i18n.js';
const GET = { type: 'dimensional_home/get' };
// A card that Home Assistant detaches (view switch, edit mode, masonry
// re-layout, visibility conditions) keeps its 3D view for this long, so coming
// back is instant. At most MAX_PARKED hidden cards keep a WebGL context.
const RELEASE_DELAY = 30000;
const MAX_PARKED = 2;
const parked = new Set();
let demoRequest;
export function loadDemo() {
  return (demoRequest ??= fetch(new URL('./demo-model.json', import.meta.url))
    .then((response) => {
      if (!response.ok) throw Error('The example house could not be loaded.');
      return response.json();
    })
    .catch((error) => {
      demoRequest = null;
      throw error;
    }));
}
export class DimensionalHomeCard extends HTMLElement {
  static getStubConfig() {
    return {};
  }
  static async getConfigElement() {
    await import('./card-config.js');
    return document.createElement('dimensional-home-card-config');
  }
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.config = {};
    this.views = {};
  }
  setConfig(config) {
    const changed = this.config.project_id !== config.project_id;
    this.config = config;
    preloadCore();
    if (changed && this.isConnected && (!config.project_id || this._hass?.callWS)) {
      this.message('Loading selected project…');
      this.start();
    } else if (changed) this.stop(); // load the new house when connected again
    else if (this.core && this.model) this.configure();
  }
  set hass(hass) {
    const changed = this._hass?.connection !== hass?.connection;
    this._hass = hass;
    noteHomeAssistantLanguage(hass);
    if (this.core && this.config.project_id) this.core.hass = hass;
    if (this.isConnected && hass?.callWS && this.config.project_id && (changed || !this.started))
      this.start();
  }
  connectedCallback() {
    const resumed = parked.delete(this);
    clearTimeout(this._releaseTimer);
    this._releaseTimer = null;
    if (
      resumed &&
      this.started &&
      this.core &&
      (!this.config.project_id || this.connection === this._hass?.connection)
    )
      return;
    if (!this.config.project_id || this._hass?.callWS) this.start();
  }
  disconnectedCallback() {
    clearTimeout(this._releaseTimer);
    parked.add(this);
    this._releaseTimer = setTimeout(() => this.release(), RELEASE_DELAY);
    for (const card of parked) {
      if (parked.size <= MAX_PARKED) break;
      card.release();
    }
  }
  // Frees the 3D view and the subscription of a card that stayed detached.
  release() {
    parked.delete(this);
    clearTimeout(this._releaseTimer);
    this._releaseTimer = null;
    if (this.isConnected) return;
    this.stop();
    this.core?.release?.();
    this.core = null;
    this.model = null;
    this.shadowRoot.replaceChildren();
  }
  getCardSize() {
    return 10;
  }
  getGridOptions() {
    return { columns: 12, rows: 12, min_columns: 6, min_rows: 8 };
  }
  stop() {
    this.generation = (this.generation || 0) + 1;
    this.started = false;
    this.unsubscribe?.();
    this.unsubscribe = null;
  }
  async start() {
    this.stop();
    this.started = true;
    this.revision = -1;
    this.loadedProject = null;
    this.views = {};
    this.connection = this._hass?.connection;
    const generation = this.generation;
    preloadCore();
    try {
      if (!this.config.project_id) {
        const model = await loadDemo();
        await this.showModel(model, generation, this.revision);
        return;
      }
      const subscribe = this._hass.connection?.subscribeMessage?.bind(this._hass.connection);
      // Subscribe and fetch at the same time. The server also announces the
      // current revision right after subscribing; load() skips revisions it has.
      const subscribed = subscribe?.(() => this.load(generation), {
        type: 'dimensional_home/subscribe',
      });
      const loaded = this.load(generation);
      if (subscribed) {
        const unsubscribe = await subscribed;
        if (generation !== this.generation) {
          unsubscribe();
          return;
        }
        this.unsubscribe = unsubscribe;
      }
      await loaded;
    } catch (error) {
      if (generation === this.generation) {
        this.generation++; // ignore the fetch that may still be running
        this.message(error.message || 'The integration could not be loaded.');
      }
    }
  }
  async load(generation) {
    try {
      const requested = this.config.project_id;
      if (!requested) return;
      const { model, revision, project_id, project_revision, version, views } =
        await this._hass.callWS({
          ...GET,
          project_id: requested,
        });
      if (generation !== this.generation) return;
      // Checked before the revision guard: an update and restart keep the revision.
      this.serverVersion = version;
      this.showUpdateNotice();
      // Saved start views change without a new revision.
      this.views = views || {};
      this.core?.setSavedViews?.(this.views);
      if (revision <= this.revision) return;
      this.revision = revision;
      const key = JSON.stringify([project_id, project_revision ?? revision]);
      if (key === this.loadedProject && this.core) return;
      if (!model) {
        this.message('This house is unavailable. Choose a saved house in card settings.');
        return;
      }
      await this.showModel(model, generation, revision, key);
    } catch (error) {
      if (generation === this.generation)
        this.message(error.message || 'The home could not be loaded.');
    }
  }
  async showModel(model, generation, revision, key) {
    preloadFurniture(model);
    await loadCardCore();
    if (generation !== this.generation || revision !== this.revision) return;
    this.model = model;
    this.loadedProject = key;
    if (!this.core) {
      this.core = document.createElement('dimensional-home-card-core');
      // Keep the start views an administrator just saved for the next configure().
      this.core.addEventListener('dimensional-home-views', (event) => {
        this.views = event.detail.views;
      });
    }
    this.configure();
    this.core.hass = this.config.project_id ? this._hass : { states: {} };
    if (!this.core.isConnected) this.shadowRoot.replaceChildren(this.core);
    this.showUpdateNotice();
  }
  // A dashboard left open keeps running the previous frontend after an update
  // and restart until the page is reloaded.
  showUpdateNotice() {
    if (!this.serverVersion || this.serverVersion === VERSION || !this.core) return;
    if (this.shadowRoot.querySelector('.update-notice')) return;
    const locale = language(this.config.language);
    const notice = document.createElement('div');
    notice.className = 'update-notice';
    notice.setAttribute('role', 'status');
    notice.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;gap:12px;' +
      'padding:10px 16px;margin-bottom:8px;border-radius:var(--ha-card-border-radius,12px);' +
      'background:var(--warning-color,#ffa600);color:#1c1c1c;font:inherit';
    const text = document.createElement('span');
    text.textContent = t(locale, 'Dimensional Home was updated. Reload this page to use the new version.');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = t(locale, 'Reload page');
    button.style.cssText =
      'flex:none;font:inherit;padding:6px 14px;border:0;border-radius:8px;' +
      'background:#1c1c1c;color:#fff;cursor:pointer';
    button.addEventListener('click', () => location.reload());
    notice.append(text, button);
    this.shadowRoot.prepend(notice);
  }
  configure() {
    this.core.setConfig({
      ...this.config,
      type: 'custom:dimensional-home-card-core',
      model: this.model,
      demo: !this.config.project_id,
      read_only: !this.config.project_id,
      default_floor:
        (this.model.floors.some((f) => f.id === this.config.default_floor)
          ? this.config.default_floor
          : null) ||
        this.model.default_floor ||
        this.model.floors[0].id,
      default_view: this.config.default_view || this.model.default_view || 'house',
      views: this.config.project_id ? this.views : {},
    });
  }
  message(message) {
    const card = document.createElement('ha-card');
    card.style.padding = '20px';
    card.textContent =
      t(language(this.config.language), message) + ' · Dimensional Home v' + VERSION;
    this.shadowRoot.replaceChildren(card);
    this.core = null;
  }
}

if (!customElements.get('dimensional-home-card'))
  customElements.define('dimensional-home-card', DimensionalHomeCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === 'dimensional-home-card'))
  window.customCards.push({
    type: 'dimensional-home-card',
    name: 'Dimensional Home',
    description: t(language(), 'Your home in live 3D: rooms, lights, covers and devices from Home Assistant.'),
    preview: true,
  });

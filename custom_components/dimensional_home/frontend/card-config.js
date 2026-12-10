import { VERSION } from './version.js';
import { loadDemo } from './display-card.js';
import { language, localizeUI, noteHomeAssistantLanguage } from './i18n.js';
const details = [
  ['details', 'Show card details'],
  ['more-info', 'Open Home Assistant details'],
  ['none', 'Do nothing'],
];
const toggle = ['toggle', 'Toggle on/off'];
const fields = [
  ['project_id', 'House', []],
  [
    'language',
    'Language',
    [
      ['', 'Follow editor language'],
      ['en', 'English'],
      ['de', 'Deutsch'],
    ],
  ],
  [
    'floor_view',
    'Selected floor view',
    [
      ['inside', 'Inside'],
      ['outside', 'Outside'],
    ],
  ],
  [
    'weather_mode',
    'Weather appearance',
    [
      ['auto', 'Automatic'],
      ['clear', 'Clear'],
      ['cloudy', 'Cloudy'],
      ['rain', 'Rain'],
      ['snow', 'Snow'],
    ],
  ],
  ['weather_entity', 'Weather entity', []],
  [
    'default_view',
    'Starting view',
    [
      ['house', 'Whole house'],
      ['floor', 'Single floor'],
    ],
  ],
  ['default_floor', 'Starting floor', []],
  ['height', 'Height (e.g. 760px or calc(100dvh - 56px))'],
  [
    'quality',
    'Animation quality',
    [
      ['auto', 'Automatic'],
      ['low', 'Low'],
      ['high', 'High'],
    ],
  ],
  ['show_areas', 'Area buttons above the model', 'checkbox'],
  ['show_area_labels', 'Area names on the model', 'checkbox'],
  ['show_labels', 'Room names on the model', 'checkbox'],
  ['area_button_size', 'Area button text size (px)', 'number', 12],
  ['area_label_size', 'Area and room label text size (px)', 'number', 12],
  ['floor_button_size', '3D floor button text size (px)', 'number', 12],
  ['show_summary', 'Status summary', 'checkbox'],
  ['show_find_device', 'Find a device', 'checkbox', false],
  ['show_house_check', 'House check', 'checkbox'],
  ['show_events', 'Events', 'checkbox'],
  ['show_floor_view_controls', 'Inside / outside buttons', 'checkbox'],
  ['light_tap_action', 'Light buttons · Tap', [toggle, ...details]],
  ['light_hold_action', 'Light buttons · Hold', [...details, toggle]],
  ['switch_tap_action', 'Switch buttons · Tap', [...details, toggle]],
  ['switch_hold_action', 'Switch buttons · Hold', [...details, toggle]],
  ['device_tap_action', 'Other device buttons · Tap', details],
  ['device_hold_action', 'Other device buttons · Hold', details],
];
const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
class DimensionalCardConfig extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.floors = [];
    this.projects = [];
    this.shadowRoot.addEventListener('change', (e) => this.change(e.target));
  }
  setConfig(config) {
    const changed = !this.config || this.config.project_id !== config.project_id;
    this.config = config;
    this.render();
    if (changed) this.load();
  }
  set hass(hass) {
    const changed = this._hass?.connection !== hass?.connection || !this._hass;
    this._hass = hass;
    noteHomeAssistantLanguage(hass);
    if (changed) this.load();
  }
  // Weather forecasts for the picker; the card falls back to the first
  // working one when none is chosen, so no weather station is required.
  weatherEntities() {
    const states = this._hass?.states || {};
    return Object.keys(states)
      .filter((id) => id.startsWith('weather.'))
      .sort()
      .map((id) => [id, (states[id].attributes?.friendly_name || id) + ' (' + id + ')']);
  }
  async load() {
    if (!this.config) return;
    const key = this.config.project_id;
    try {
      const saved = this._hass?.callWS
        ? await this._hass.callWS({
            type: 'dimensional_home/get',
            ...(key ? { project_id: key } : {}),
          })
        : {};
      const model = key ? saved.model : await loadDemo();
      if (key !== this.config.project_id) return;
      this.projects = (saved.projects || []).map((p) => [p.id, p.name]);
      this.floors = (model?.floors || []).map((f) => [f.id, f.name]);
      this.render();
    } catch {
      /* Keep existing settings available while HA reconnects. */
    }
  }
  render() {
    if (!this.config) return;
    this.shadowRoot.innerHTML =
      '<style>:host{display:grid;gap:13px;padding:12px 0;color:var(--primary-text-color)}label{display:grid;gap:5px;font-size:14px}input,select{font:inherit;color:var(--primary-text-color);background:var(--card-background-color);border:1px solid var(--divider-color);border-radius:8px;padding:10px}.toggle{display:flex;align-items:center;gap:10px}</style>' +
      fields
        .map(([key, label, choices, defaultSize]) => {
          const value =
            key === 'quality'
              ? this.config.effects?.quality || 'auto'
              : (this.config[key] ??
                ({ default_view: 'house', floor_view: 'inside', weather_mode: 'auto' }[key] || ''));
          if (choices === 'checkbox')
            return (
              '<label class="toggle"><input type="checkbox" data-key="' +
              key +
              '" ' +
              ((typeof value === 'boolean' ? value : (defaultSize ?? true)) ? 'checked' : '') +
              '>' +
              label +
              '</label>'
            );
          if (choices === 'number')
            return (
              '<label>' +
              label +
              '<input type="number" min="9" max="28" step="1" placeholder="' +
              defaultSize +
              '" data-key="' +
              key +
              '" value="' +
              escape(value) +
              '"></label>'
            );
          if (Array.isArray(choices)) {
            const options =
              key === 'project_id'
                ? [['', 'Example house'], ...this.projects]
                : key === 'default_floor'
                  ? [['', 'House starting floor'], ...this.floors]
                  : key === 'weather_entity'
                    ? [['', 'Automatic'], ...this.weatherEntities()]
                    : [...choices];
            if (value && !options.some((o) => o[0] === value)) options.push([value, value]);
            return (
              '<label>' +
              label +
              '<select data-key="' +
              key +
              '">' +
              options
                .map(
                  ([id, name]) =>
                    '<option ' +
                    (id &&
                    (key === 'project_id' ||
                      key === 'weather_entity' ||
                      (key === 'default_floor' && this.config.project_id))
                      ? 'data-user-text '
                      : '') +
                    'value="' +
                    escape(id) +
                    '" ' +
                    (id === value ? 'selected' : '') +
                    '>' +
                    escape(name) +
                    '</option>',
                )
                .join('') +
              '</select></label>'
            );
          }
          return (
            '<label>' +
            label +
            '<input data-key="' +
            key +
            '" value="' +
            escape(value) +
            '"></label>'
          );
        })
        .join('') +
      '<small>Dimensional Home v' +
      VERSION +
      '</small>';
    localizeUI(this.shadowRoot, language(this.config.language));
  }
  change(input) {
    const key = input.dataset.key;
    if (!key) return;
    const config = { ...this.config };
    if (key === 'quality') config.effects = { ...config.effects, quality: input.value };
    else if (input.type === 'checkbox') config[key] = input.checked;
    else if (input.type === 'number' && input.value !== '')
      config[key] = Math.max(9, Math.min(28, input.valueAsNumber));
    else if (input.value.trim()) config[key] = input.value.trim();
    else delete config[key];
    if (key === 'project_id') {
      delete config.default_floor;
      this.floors = [];
    }
    this.config = config;
    if (key === 'project_id' || key === 'language') this.render();
    if (key === 'project_id') this.load();
    this.dispatchEvent(
      new CustomEvent('config-changed', { detail: { config }, bubbles: true, composed: true }),
    );
  }
}
if (!customElements.get('dimensional-home-card-config'))
  customElements.define('dimensional-home-card-config', DimensionalCardConfig);

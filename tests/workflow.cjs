// Browser workflow against the same custom elements Home Assistant loads.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const frontend = path.resolve(__dirname, '../custom_components/dimensional_home/frontend');
const VERSION = require('../custom_components/dimensional_home/manifest.json').version;
const route = `/dimensional_home/static/${VERSION}/`;
const contentTypes = {
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
};
const server = http.createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(
        '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#121d25;color:white}dimensional-home-card{display:block}</style><script type="module" src="' +
          route +
          'editor-panel.js"></script><dimensional-home-editor></dimensional-home-editor>',
      );
      return;
    }
    if (!pathname.startsWith(route)) throw Error('Not found');
    const file = path.resolve(frontend, pathname.slice(route.length));
    if (!file.startsWith(frontend + path.sep)) throw Error('Not found');
    const body = await fs.readFile(file);
    res.writeHead(200, { 'Content-Type': contentTypes[path.extname(file)] || 'text/plain' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

async function workflow() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const browser = await chromium.launch({
    executablePath: process.env.CHROME,
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1480, height: 900 },
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('dialog', (dialog) => dialog.accept());
    await page.goto('http://127.0.0.1:' + server.address().port);
    await page.evaluate(async () => {
      await customElements.whenDefined('dimensional-home-editor');
      const editor = document.querySelector('dimensional-home-editor');
      const published = { revision: 0, model: null };
      const projects = {},
        drafts = {};
      let draftSequence = 0;
      let defaultProject = null;
      const snapshot = (key) => {
        const id = key || defaultProject,
          record = projects[id];
        return {
          revision: published.revision,
          model: record?.model || null,
          project_id: id,
          project_revision: record?.revision || 0,
          default_project_id: defaultProject,
          projects: Object.entries(projects).map(([id, p]) => ({ id, name: p.model.name })),
        };
      };
      const listeners = new Set();
      const entity = 'switch.studio_lamp';
      const hass = {
        user: { is_admin: true },
        states: {
          [entity]: {
            entity_id: entity,
            state: 'off',
            attributes: { friendly_name: 'Studio lamp' },
          },
          'switch.terrace_light': {
            entity_id: 'switch.terrace_light',
            state: 'off',
            attributes: { friendly_name: 'Terrace light' },
          },
          'switch.upstairs_fan': { state: 'off', attributes: { friendly_name: 'Quiet fan' } },
          'light.feature_strip': {
            state: 'on',
            attributes: { friendly_name: 'LED Píllar', rgb_color: [33, 175, 255], brightness: 200 },
          },
          'sensor.roof_power': {
            state: '200',
            attributes: { friendly_name: 'Roof production', unit_of_measurement: 'W' },
          },
          'sensor.local_air': {
            state: '18',
            attributes: { friendly_name: 'Patio temperature', unit_of_measurement: '°C' },
          },
          'sensor.local_airflow': {
            state: '36',
            attributes: { friendly_name: 'Patio wind', unit_of_measurement: 'km/h' },
          },
          'binary_sensor.patio_moisture': {
            state: 'off',
            attributes: { friendly_name: 'Patio wet contact' },
          },
        },
        connection: {
          subscribeMessage: async (callback) => {
            listeners.add(callback);
            return () => listeners.delete(callback);
          },
        },
        async callWS(msg) {
          if (window.emptyRegistry && /^config\/.+_registry\/list$/.test(msg.type)) return [];
          if (msg.type === 'config/area_registry/list')
            return [
              { area_id: 'garden', name: 'Garden', floor_id: 'lower' },
              { area_id: 'study', name: 'Study', floor_id: 'upper' },
            ];
          if (msg.type === 'config/floor_registry/list')
            return [
              { floor_id: 'lower', name: 'Ground floor', level: 0 },
              { floor_id: 'upper', name: 'Upper floor', level: 1 },
            ];
          if (msg.type === 'config/device_registry/list')
            return [{ id: 'study-lamp', area_id: 'study' }];
          if (msg.type === 'config/entity_registry/list')
            return [
              { entity_id: 'light.feature_strip', device_id: 'study-lamp' },
              { entity_id: 'switch.studio_lamp', area_id: 'garden', device_id: 'study-lamp' },
              { entity_id: 'sensor.local_air', area_id: 'garden', entity_category: 'diagnostic' },
              { entity_id: 'switch.upstairs_fan', area_id: 'study', disabled_by: 'user' },
            ];
          if (msg.type.endsWith('/validate')) return { valid: true };
          if (msg.type.endsWith('/draft_get'))
            return structuredClone({
              draft: drafts[msg.project_id] || null,
              drafts: Object.entries(drafts).map(([id, d]) => ({ id, name: d.model.name })),
            });
          if (msg.type.endsWith('/draft_save')) {
            if ((drafts[msg.project_id]?.revision || 0) !== msg.expected_revision)
              throw Error('Draft conflict');
            drafts[msg.project_id] = {
              model: structuredClone(msg.model),
              revision: ++draftSequence,
              base_revision: msg.base_revision,
            };
            return this.callWS({ type: 'dimensional_home/draft_get', project_id: msg.project_id });
          }
          if (msg.type.endsWith('/draft_delete')) {
            if ((drafts[msg.project_id]?.revision || 0) !== msg.expected_revision)
              throw Error('Draft conflict');
            delete drafts[msg.project_id];
            return this.callWS({ type: 'dimensional_home/draft_get', project_id: msg.project_id });
          }
          if (msg.type === 'config/area_registry/create')
            return { area_id: 'test_terrace', name: msg.name };
          if (msg.type.endsWith('/get')) {
            const result = structuredClone(snapshot(msg.project_id));
            if (!msg.include_reference_images)
              for (const floor of result.model?.floors || []) delete floor.reference_image;
            return result;
          }
          if (msg.type.endsWith('/apply')) {
            const key = msg.project_id || defaultProject || 'original';
            if (
              msg.expected_project_revision === undefined
                ? msg.expected_revision !== published.revision
                : msg.expected_project_revision !== (projects[key]?.revision || 0)
            )
              throw Error('Revision conflict');
            if (
              msg.draft_revision !== undefined &&
              (drafts[key]?.revision || 0) !== msg.draft_revision
            )
              throw Error('Draft conflict');
            delete drafts[key];
            projects[key] = { model: structuredClone(msg.model), revision: ++published.revision };
            if (!defaultProject || msg.make_default) defaultProject = key;
            published.model = projects[defaultProject].model;
            for (const notify of listeners) notify({ revision: published.revision });
            return structuredClone(snapshot(key));
          }
          throw Error(msg.type);
        },
        async callService(domain, service, data) {
          window.calls.push({ domain, service, data });
        },
      };
      Object.assign(window, { testEditor: editor, hass, published, calls: [] });
      editor.hass = hass;
    });
    const editor = page.locator('dimensional-home-editor');
    const action = async (key) => {
      // The first visible button: the everyday tools are in the tool bar and in
      // the tool picker, and Add floor is in the Project panel and by the floor tabs.
      const target = editor.locator('button[data-action="' + key + '"]:visible').first();
      if (
        (key === 'roof-settings' ||
          (key.startsWith('tool-') && !['tool-select', 'tool-pan'].includes(key))) &&
        !(await target.isVisible())
      )
        await editor.locator('.tool-picker summary').click();
      if (/^(hide|lock)-/.test(key) && !(await target.isVisible()))
        await editor.locator('.sidebar-details summary').filter({ hasText: 'Layers' }).click();
      // File and Home Assistant actions are in the header menus.
      const menu = editor.locator('.header-menu:has(button[data-action="' + key + '"]) > summary');
      if (!(await target.isVisible()) && (await menu.count())) await menu.click();
      await target.click();
    };
    const planClick = async (x, z) => {
      const point = await editor.locator('svg.plan').evaluate(
        (svg, [x, z]) => {
          const p = new DOMPoint(x, z).matrixTransform(svg.getScreenCTM());
          return { x: p.x, y: p.y };
        },
        [x, z],
      );
      await page.mouse.click(point.x, point.y);
    };
    const scenePoint = async (x, z, y = 0) =>
      page.evaluate(
        ([x, z, y]) => {
          const viewer = window.testEditor.viewer,
            p = viewer.project(x, z, y);
          const rect = viewer.container.getBoundingClientRect();
          return { x: rect.left + p.x, y: rect.top + p.y };
        },
        [x, z, y],
      );
    const sceneClick = async (x, z) => {
      const p = await scenePoint(x, z);
      await page.mouse.click(p.x, p.y);
    };
    const chooseEntity = async (label, id) => {
      const field = editor.getByRole('combobox', { name: label, exact: true });
      await field.fill(id);
      await editor.locator('[data-entity-choice="' + id + '"]').click();
    };
    const model = () => page.evaluate(() => window.testEditor.session.model);
    const floor = () => page.evaluate(() => window.testEditor.floor);
    const count = async (kind, n) => assert.equal((await floor())[kind].length, n, kind);
    await editor.locator('.onboarding-dialog[open]').waitFor();
    await action('start-demo');
    await page.waitForFunction(() => !window.testEditor.busy && window.testEditor.floor.rooms.length > 0);
    assert.equal(await page.evaluate(() => window.published.revision), 0);
    await page.evaluate(() => { window.emptyRegistry = true; });
    await action('new-project');
    await action('start-setup');
    await editor.getByText('No Home Assistant floors or areas are configured.', { exact: false }).waitFor();
    await page.evaluate(() => { window.emptyRegistry = false; });
    await action('start-blank');
    await page.waitForFunction(() => !window.testEditor.busy && !window.testEditor.floor.rooms.length);
    await editor.locator('canvas').waitFor();
    await page.waitForFunction(() => {
      const v = window.testEditor.viewer;
      return v?.performanceStats.renderedFrames > 0 && !v.raf;
    });
    // With nothing selected, Properties explains the active tool and how editing works.
    assert.equal(await editor.locator('.inspector .inspector-tool b').textContent(), 'Room');
    assert.ok(await editor.locator('.inspector .inspector-tips').isVisible());
    const picker = editor.locator('.tool-picker');
    const toolSearch = picker.getByRole('searchbox', { name: 'Find a tool' });
    await picker.locator('summary').click();
    await page.waitForFunction(() => window.testEditor.shadowRoot.activeElement?.matches('.tool-search'));
    await toolSearch.fill('not-a-real-tool');
    await picker.getByText('No tools match your search.').waitFor();
    await toolSearch.fill('window');
    await toolSearch.press('ArrowDown');
    assert.equal(await editor.evaluate((el) => el.shadowRoot.activeElement.dataset.tool), 'window');
    await picker.getByRole('button', { name: 'Window', exact: true }).press('Escape');
    assert.equal(await picker.getAttribute('open'), null);
    assert.equal(await editor.evaluate((el) => el.shadowRoot.activeElement.tagName), 'SUMMARY');
    await picker.locator('summary').click();
    await page.waitForFunction(() => window.testEditor.shadowRoot.activeElement?.matches('.tool-search'));
    await toolSearch.fill('room');
    await toolSearch.press('Enter');
    assert.equal(await editor.evaluate((el) => el.tool), 'room');
    await planClick(1, 1);
    await planClick(7, 5.5);
    await count('rooms', 1);
    await count('walls', 4);
    assert.deepEqual((await floor()).rooms[0].rect, [1, 1, 6, 4.5]);
    await editor.locator('.ui-language').selectOption('de');
    await editor.getByRole('button', { name: 'Speichern', exact: true }).waitFor();
    assert.equal(
      await editor.locator('[data-action=fit]').getAttribute('title'),
      'Grundriss und 3D-Ansicht an diese Etage anpassen',
    );
    assert.equal(await editor.locator('.inspector .inspector-group h3').first().textContent(), 'Name und Home Assistant');
    // In German the tool search finds furniture by its German name, and Show all
    // opens the catalog with the same search.
    await picker.locator('summary').click();
    // Opening the menu clears the search once; type after that.
    await page.waitForFunction(() => window.testEditor.shadowRoot.activeElement?.matches('.tool-search'));
    await picker.locator('.tool-search').fill('Stuhl');
    await picker.locator('[data-results=models] [data-action=catalog-kenney-chair]').waitFor();
    assert.equal(await picker.locator('[data-results=models] h2').textContent(), 'Möbel');
    assert.ok(await picker.locator('.tool-empty').isHidden());
    await picker.locator('[data-action=search-catalog]').click();
    await editor.locator('.catalog-dialog .catalog-list [data-action=catalog-kenney-chair]').waitFor();
    assert.equal(await editor.locator('.catalog-search').inputValue(), 'Stuhl');
    await action('close-catalog');
    await count('rooms', 1);
    await editor.locator('.ui-language').selectOption('en');
    const save = editor.getByRole('button', { name: 'Save', exact: true });
    await save.waitFor();
    assert.equal(await save.getAttribute('title'), 'Save to dashboard');
    assert.equal(await editor.locator('[data-action=undo]').getAttribute('title'), 'Undo (Ctrl+Z)');
    await action('undo');
    await count('rooms', 0);
    await action('redo');
    await count('walls', 4);
    // Header menus work from the keyboard; Escape closes a menu without leaving the tool.
    const fileMenu = editor.locator('.header-menu.file-menu');
    await fileMenu.locator('summary').click();
    assert.ok(await fileMenu.locator('[data-action=export]').isVisible());
    await fileMenu.locator('summary').press('ArrowDown');
    assert.equal(await editor.evaluate((el) => el.shadowRoot.activeElement.dataset.action), 'new-project');
    await page.keyboard.press('Escape');
    assert.equal(await fileMenu.getAttribute('open'), null);
    assert.equal(await editor.evaluate((el) => el.shadowRoot.activeElement.tagName), 'SUMMARY');
    assert.equal(await editor.evaluate((el) => el.tool), 'room');
    // Single keys pick tools while the plan has focus, but not while typing.
    const plan = editor.locator('svg.plan');
    for (const [key, tool] of [['w', 'wall'], ['d', 'door'], ['n', 'window'], ['m', 'measure'], ['h', 'pan'], ['r', 'room'], ['v', 'select']]) {
      await plan.press(key);
      assert.equal(await editor.evaluate((el) => el.tool), tool);
    }
    assert.equal(await editor.locator('.tool-quick [data-tool=select]').getAttribute('aria-pressed'), 'true');
    assert.match(await editor.locator('.inspector .inspector-keys').textContent(), /R · W\s*Room · Wall/);
    await picker.locator('summary').click();
    await toolSearch.press('w');
    assert.equal(await editor.evaluate((el) => el.tool), 'select');
    await toolSearch.press('Escape');
    // Delete removes the selection; Ctrl+Z brings it back.
    await planClick(2, 2);
    assert.equal(await page.evaluate(() => window.testEditor.selection?.kind), 'rooms');
    await plan.press('Delete');
    await count('rooms', 0);
    await count('walls', 4);
    await plan.press('Control+z');
    await count('rooms', 1);
    await action('tool-measure');
    await planClick(1, 1);
    await planClick(7, 1);
    assert.equal(await editor.locator('.measure-guide text').textContent(), '6 m');
    await count('walls', 4);
    await action('add-floor');
    await editor.locator('.floor-name').fill('Upper floor');
    await editor.locator('.floor-name').press('Tab');
    assert.equal((await model()).floors[1].name, 'Upper floor');
    // Floor tabs show every floor and switch with one click.
    const floorTabs = editor.locator('.floor-tab');
    assert.equal(await floorTabs.count(), 2);
    assert.match(await floorTabs.nth(1).textContent(), /Upper floor/);
    assert.equal(await floorTabs.nth(1).getAttribute('aria-pressed'), 'true');
    await floorTabs.nth(0).click();
    assert.equal(await page.evaluate(() => window.testEditor.floor.id), (await model()).floors[0].id);
    assert.equal(await editor.locator('.floor-select').inputValue(), (await model()).floors[0].id);
    await floorTabs.nth(1).click();
    assert.equal(await floorTabs.nth(1).getAttribute('aria-pressed'), 'true');
    await action('roof-settings');
    await action('add-roof');
    await editor.locator('[data-field=roof_type]').selectOption('slope');
    assert.equal((await floor()).roof.slope, 0.08);
    await editor.locator('[data-field=roof_type]').selectOption('gable');
    assert.equal((await floor()).roof.type, 'gable');
    assert.equal(
      await page.evaluate(
        () => window.testEditor.viewer.scene.getObjectByName('overview_roof_back').parent.visible,
      ),
      true,
    );
    await action('draw-roof');
    await planClick(1, 1);
    await planClick(6, 4);
    assert.deepEqual((await floor()).roof.center, [3.5, 2.5]);
    assert.equal((await floor()).roof.width, 5);
    const handle = editor.locator('.roof-handle[data-vertex="2"]');
    await handle.waitFor();
    const box = await handle.boundingBox();
    const resize = await editor.locator('svg.plan').evaluate((svg) => {
      const p = new DOMPoint(6.5, 4.5).matrixTransform(svg.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(...resize, { steps: 4 });
    assert.equal((await floor()).roof.width, 5);
    await page.waitForFunction(() =>
      window.testEditor.$('.roof-plan').getAttribute('points').includes('6.5,4.5'),
    );
    await page.mouse.up();
    assert.equal((await floor()).roof.width, 5.5);
    await action('remove-roof');
    assert.equal((await floor()).roof, undefined);
    await action('tool-device');
    await chooseEntity('Home Assistant entity', 'switch.upstairs_fan');
    await planClick(2, 2);
    await count('markers', 1);
    await editor.locator('.floor-select').selectOption((await model()).floors[0].id);
    await action('tool-door');
    await planClick(4, 5.5);
    await count('openings', 1);
    await action('tool-stair');
    await sceneClick(5.25, 3.75);
    await count('stairs', 1);
    await action('tool-furniture');
    await editor.getByRole('dialog', { name: 'Furniture catalog' }).waitFor();
    await editor.getByRole('searchbox').fill('chair');
    await editor.locator('[data-action=catalog-kenney-chair] img').waitFor();
    assert.match(await editor.locator('[data-action=catalog-kenney-chair] small').textContent(), /×.* m/);
    assert.ok(
      await editor
        .locator('[data-action=catalog-kenney-chair] img')
        .evaluate((el) => el.clientWidth > 85),
    );
    await action('close-catalog');
    // The tool search finds furniture too, and the keyboard reaches the results.
    // Choosing one places the model just like the catalog does.
    await picker.locator('summary').click();
    // Opening the menu clears the search once; type after that.
    await page.waitForFunction(() => window.testEditor.shadowRoot.activeElement?.matches('.tool-search'));
    await toolSearch.fill('chair');
    const chairResult = picker.locator('[data-results=models] [data-action=catalog-kenney-chair]');
    await chairResult.waitFor();
    assert.ok((await picker.locator('[data-results=models] [data-action^=catalog-]').count()) <= 8);
    assert.ok(await picker.locator('.tool-empty').isHidden());
    await toolSearch.press('ArrowDown');
    assert.match(await editor.evaluate((el) => el.shadowRoot.activeElement.dataset.action), /^catalog-/);
    await chairResult.click();
    assert.equal(await picker.getAttribute('open'), null);
    assert.deepEqual(
      await page.evaluate(() => [window.testEditor.tool, window.testEditor.furniture.id]),
      ['furniture', 'kenney-chair'],
    );
    await editor.locator('.furniture-finish').selectOption('metal');
    await sceneClick(2, 2);
    await count('furniture', 1);
    assert.equal((await floor()).furniture[0].material, 'metal');
    assert.equal((await floor()).furniture[0].asset, 'kenney-chair');
    assert.equal(
      (await floor()).furniture[0].kind,
      await page.evaluate(() => window.testEditor.catalog.find((item) => item.id === 'kenney-chair').kind),
    );
    await page.waitForFunction(() => {
      const viewer = window.testEditor.viewer;
      return [...viewer.furnitureGroups.values()].some((group) => group.children[0]?.isGroup);
    });
    await action('duplicate');
    await count('furniture', 2);
    await action('undo');
    await count('furniture', 1);
    await action('hide-furniture');
    await page.waitForFunction(() => window.testEditor.viewer.furnitureGroups.size === 0);
    await count('furniture', 1);
    await action('hide-furniture');
    await action('tool-furniture');
    await editor.locator('.catalog-search').clear();
    await action('browse-room-sets');
    await action('room-set-living-room');
    await planClick(4, 3.25);
    await count('furniture', 4);
    const originalWidth = (await floor()).furniture[1].size[0];
    await editor.locator('.inspector [data-field=size0]').fill('2.1');
    await editor.locator('.inspector [data-field=size0]').press('Tab');
    assert.equal((await floor()).furniture[1].size[0], 2.1);
    await action('undo');
    assert.equal((await floor()).furniture[1].size[0], originalWidth);
    await action('undo');
    await count('furniture', 1);
    // Properties raise an object, or put it on the furniture below it.
    const chairBefore = (await floor()).furniture[0];
    const fieldValue = async (key, value) => {
      const input = editor.locator('.inspector [data-field=' + key + ']');
      await input.fill(String(value));
      await input.press('Tab');
    };
    const furnitureY = (id) =>
      page.evaluate((id) => {
        const e = window.testEditor;
        return e.viewer.furnitureGroups.get(e.floor.id + ':' + id)?.position.y;
      }, id);
    const placeCatalog = async (query, id, x, z) => {
      await action('tool-furniture');
      // The catalog reopens in the room sets view used above.
      await action('browse-models');
      await editor.locator('.catalog-search').fill(query);
      await editor.locator('[data-action=catalog-' + id + ']').waitFor();
      await action('catalog-' + id);
      await sceneClick(x, z);
      await page.waitForFunction(
        (asset) => window.testEditor.floor.furniture.at(-1)?.asset === asset,
        id,
      );
      const placed = (await floor()).furniture.at(-1);
      assert.equal(
        await page.evaluate(() => window.testEditor.selection?.id),
        placed.id,
        'the placed ' + id + ' is selected',
      );
      return placed;
    };
    const table = await placeCatalog('table', 'kenney-table', 2.5, 4);
    await fieldValue('position0', 3);
    await fieldValue('position1', 4);
    await fieldValue('rotation', 90);
    assert.deepEqual(
      (await floor()).furniture.at(-1),
      { ...table, position: [3, 4], rotation: 90 },
      'table moved and turned in Properties',
    );
    const books = await placeCatalog('books', 'kenney-books', 2.5, 2.8);
    // Nothing stands under the books yet: only a message, no change and no undo step.
    const undoDepth = await page.evaluate(() => window.testEditor.session.undoStack.length);
    await action('stack-on-furniture');
    assert.equal(
      await editor.locator('footer .status').textContent(),
      'There is no furniture below this object.',
      'books at ' + JSON.stringify((await floor()).furniture.at(-1).position),
    );
    assert.equal((await floor()).furniture.at(-1).elevation, undefined);
    assert.equal(await page.evaluate(() => window.testEditor.session.undoStack.length), undoDepth);
    await fieldValue('elevation', 0.3);
    assert.equal((await floor()).furniture.at(-1).elevation, 0.3);
    await page.waitForFunction((id) => {
      const e = window.testEditor,
        y = e.viewer.furnitureGroups.get(e.floor.id + ':' + id)?.position.y;
      return Math.abs(y - 0.345) < 1e-6;
    }, books.id);
    await fieldValue('elevation', 0);
    assert.ok(!('elevation' in (await floor()).furniture.at(-1)), 'a zero height removes the field');
    await action('undo');
    assert.equal((await floor()).furniture.at(-1).elevation, 0.3);
    // Z 4.6 is on the turned table (it reaches 0.81 m along Z) but would miss it unturned.
    await fieldValue('position0', 3);
    await fieldValue('position1', 4.6);
    await editor.locator('.ui-language').selectOption('de');
    await editor.locator('.inspector').getByText('Höhe über dem Boden (m)').waitFor();
    assert.equal(
      await editor.locator('.inspector [data-action=stack-on-furniture]').textContent(),
      'Auf das Möbel darunter stellen',
    );
    await editor.locator('.ui-language').selectOption('en');
    await action('stack-on-furniture');
    const stacked = (await floor()).furniture.at(-1);
    assert.equal(
      stacked.elevation,
      0.76,
      'books on the table: ' + JSON.stringify({ books: stacked, table: (await floor()).furniture.at(-2) }),
    );
    assert.equal(await editor.locator('footer .status').textContent(), 'Placed on the furniture below.');
    assert.equal(await editor.locator('.inspector [data-field=elevation]').inputValue(), '0.76');
    await page.waitForFunction((id) => {
      const e = window.testEditor,
        y = e.viewer.furnitureGroups.get(e.floor.id + ':' + id)?.position.y;
      return Math.abs(y - 0.805) < 1e-6;
    }, books.id);
    // The books rest on the table: moving the table carries them along, in 2D
    // and 3D. Dragged off the table, they go back to the floor.
    const onPlan = (pos) =>
      editor.locator('svg.plan').evaluate((svg, pos) => {
        const p = new DOMPoint(...pos).matrixTransform(svg.getScreenCTM());
        return [p.x, p.y];
      }, pos);
    await action('tool-select');
    await page.mouse.click(...(await onPlan([3, 3.5])));
    assert.equal(await page.evaluate(() => window.testEditor.selection?.id), table.id, 'the table is selected');
    await fieldValue('position0', 3.5);
    const carried = (await floor()).furniture.at(-1);
    assert.deepEqual([carried.position, carried.elevation], [[3.5, 4.6], 0.76], 'the books ride on the table');
    await page.waitForFunction((id) => {
      const e = window.testEditor,
        group = e.viewer.furnitureGroups.get(e.floor.id + ':' + id);
      return Math.abs(group?.position.x - 3.5) < 1e-6 && Math.abs(group.position.y - 0.805) < 1e-6;
    }, books.id);
    const booksFrom = await onPlan([3.5, 4.6]),
      booksTo = await onPlan([2, 4.6]);
    await page.mouse.move(...booksFrom);
    await page.mouse.down();
    await page.mouse.move(...booksTo, { steps: 6 });
    await page.mouse.up();
    const dropped = (await floor()).furniture.at(-1);
    assert.equal(dropped.id, books.id);
    assert.deepEqual(dropped.position, [2, 4.6]);
    assert.ok(!('elevation' in dropped), 'off the table the books are on the floor: ' + JSON.stringify(dropped));
    await page.waitForFunction((id) => {
      const e = window.testEditor,
        y = e.viewer.furnitureGroups.get(e.floor.id + ':' + id)?.position.y;
      return Math.abs(y - 0.045) < 1e-6;
    }, books.id);
    await action('undo');
    await action('undo');
    assert.deepEqual(
      [(await floor()).furniture.at(-1).position, (await floor()).furniture.at(-1).elevation],
      [[3, 4.6], 0.76],
    );
    await action('undo');
    assert.equal((await floor()).furniture.at(-1).elevation, 0.3);
    for (let i = 0; i < 15 && (await floor()).furniture.length > 1; i++) await action('undo');
    await count('furniture', 1);
    assert.deepEqual((await floor()).furniture[0], chairBefore);
    assert.equal(await furnitureY(chairBefore.id), 0.045);
    await action('tool-device');
    await chooseEntity('Home Assistant entity', 'switch.studio_lamp');
    await sceneClick(3.5, 3);
    await count('markers', 1);
    // A device can be raised too; its 3D marker follows.
    await fieldValue('elevation', 0.75);
    assert.equal((await floor()).markers[0].elevation, 0.75);
    await page.waitForFunction(
      () => Math.abs(window.testEditor.viewer.markerGroups.values().next().value.position.y - 0.75) < 1e-6,
    );
    await action('undo');
    assert.equal((await floor()).markers[0].elevation, undefined);
    await page.waitForFunction(
      () => window.testEditor.viewer.markerGroups.values().next().value.position.y === 0,
    );
    const marker = (await floor()).markers[0];
    assert.equal(marker.entity, 'switch.studio_lamp');
    const dragMarker = async (x, z) => {
      const start = await scenePoint(...(await floor()).markers[0].position, 0.14),
        end = await scenePoint(x, z, 0.14);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 5 });
      await page.mouse.up();
    };
    await action('lock-devices');
    await dragMarker(4, 4);
    assert.deepEqual((await floor()).markers[0].position, marker.position);
    assert.equal(
      await editor.evaluate((e) => e.viewer.markerGroups.values().next().value.position.x),
      marker.position[0],
    );
    await action('lock-devices');
    // Plan and perspective select the same object; move it using the measured view.
    const from = await editor.locator('svg.plan').evaluate((svg, pos) => {
      const p = new DOMPoint(...pos).matrixTransform(svg.getScreenCTM());
      return [p.x, p.y];
    }, marker.position);
    const to = await editor.locator('svg.plan').evaluate((svg) => {
      const p = new DOMPoint(2.75, 4).matrixTransform(svg.getScreenCTM());
      return [p.x, p.y];
    });
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 5 });
    await page.waitForFunction(() => {
      const e = window.testEditor;
      return (
        e.$('svg .device.drag-preview') &&
        Math.abs(e.viewer.markerGroups.values().next().value.position.x - 2.75) < 0.001
      );
    });
    assert.equal(await editor.locator('svg.plan .device.drag-preview').getAttribute('cx'), '3.5');
    assert.deepEqual((await floor()).markers[0].position, marker.position);
    await page.mouse.up();
    assert.deepEqual((await floor()).markers[0].position, [2.75, 4]);
    await action('fit');
    await dragMarker(2.5, 3.25);
    assert.deepEqual((await floor()).markers[0].position, [2.5, 3.25]);
    await action('tool-wall');
    await editor.locator('.wall-type').selectOption('glass');
    await planClick(1, 6);
    await planClick(4, 6);
    assert.equal((await floor()).walls.at(-1).glass_partition, true);
    await action('tool-outdoor');
    await planClick(7.5, 2);
    await planClick(9, 5);
    assert.equal((await floor()).areas[0].material, 'deck');
    const planPoint = (pos) =>
      editor.locator('svg.plan').evaluate((svg, pos) => {
        const p = new DOMPoint(...pos).matrixTransform(svg.getScreenCTM());
        return [p.x, p.y];
      }, pos);
    const dragPlan = async (a, b) => {
      const start = await planPoint(a),
        end = await planPoint(b);
      await page.mouse.move(...start);
      await page.mouse.down();
      await page.mouse.move(...end, { steps: 6 });
      await page.mouse.up();
    };
    await editor.locator('.area-handle').first().waitFor();
    await dragPlan([9, 5], [9.5, 5.5]);
    assert.deepEqual((await floor()).areas[0].polygon, [
      [7.5, 2],
      [9.5, 2],
      [9.5, 5.5],
      [7.5, 5.5],
    ]);
    await action('undo');
    assert.deepEqual((await floor()).areas[0].polygon, [
      [7.5, 2],
      [9, 2],
      [9, 5],
      [7.5, 5],
    ]);
    await dragPlan([8.25, 3.5], [8.5, 3.75]);
    assert.deepEqual((await floor()).areas[0].polygon[0], [7.75, 2.25]);
    await action('undo');
    // A side handle moves one side of a rectangular area.
    await dragPlan([9, 3.5], [10, 3.5]);
    assert.deepEqual((await floor()).areas[0].polygon, [
      [7.5, 2],
      [10, 2],
      [10, 5],
      [7.5, 5],
    ]);
    await action('undo');
    const areaName = editor.locator('.inspector [data-field=name]');
    await areaName.fill('Test Terrace');
    await areaName.press('Tab');
    await editor.locator('[data-field=ha_area]').selectOption('garden');
    assert.equal((await floor()).areas[0].ha_area, 'garden');
    await action('unlink-ha-area');
    assert.equal((await floor()).areas[0].ha_area, undefined);
    await action('create-ha-area');
    await page.waitForFunction(() => window.testEditor.floor.areas[0].ha_area === 'test_terrace');
    const level = editor.locator('.inspector [data-field=level]');
    await level.fill('-0.5');
    await level.press('Tab');
    await action('tool-device');
    await chooseEntity('Home Assistant entity', 'switch.terrace_light');
    await planClick(8.25, 3.5);
    assert.equal((await floor()).markers.at(-1).base_height, -0.5);
    // Outdoor surfaces: choose the surface before drawing, make it a slope,
    // and add, remove and round corners. Everything is undone afterwards.
    const beforeSurfaces = await model();
    assert.ok(
      await editor.locator('.tool-row .tool-group.outdoor-quick').isVisible(),
      'outdoor tools are in the tool bar while outdoor editing is on',
    );
    await action('tool-outdoor');
    await editor.locator('.outdoor-material').selectOption('asphalt');
    await planClick(7.5, 5.5);
    await planClick(9.5, 6.5);
    const road = () => floor().then((f) => f.areas.at(-1));
    assert.deepEqual(
      [(await road()).material, (await road()).name, (await road()).polygon.length],
      ['asphalt', 'Road', 4],
    );
    const incline = editor.locator('.inspector [data-field=incline]');
    await incline.fill('1.2');
    await incline.press('Tab');
    await editor.locator('.inspector [data-field=incline_toward]').selectOption('90');
    assert.deepEqual([(await road()).incline, (await road()).incline_toward], [1.2, 90]);
    assert.ok(await editor.locator('svg.plan .incline-mark').count(), 'the plan shows the slope');
    const roadRise = await page.evaluate((id) => {
      const mesh = window.testEditor.viewer?.scene.getObjectByName('site_' + id);
      if (!mesh) return null;
      mesh.updateMatrixWorld(true);
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
      return box.max.y - box.min.y;
    }, (await road()).id);
    assert.ok(roadRise > 1.3 && roadRise < 1.45, 'the 3D road rises by 1.2 m: ' + roadRise);
    // Middle-click a side: a corner is added there. Middle-click it again: removed.
    const sidePoint = await planPoint([8.5, 5.5]);
    const cornerTrail = () =>
      page.evaluate(() => JSON.stringify({ status: window.testEditor.statusMessage, selection: window.testEditor.selection }));
    await page.mouse.click(...sidePoint, { button: 'middle' });
    let corners = (await road()).polygon;
    assert.equal(corners.length, 5, 'middle-click adds a corner ' + (await cornerTrail()));
    assert.ok(Math.hypot(corners[1][0] - 8.5, corners[1][1] - 5.5) < 0.02, JSON.stringify(corners));
    await page.mouse.click(...sidePoint, { button: 'middle' });
    assert.equal((await road()).polygon.length, 4, 'middle-click on a corner removes it ' + (await cornerTrail()));
    // A middle drag still pans the plan and never adds a corner.
    const viewBox = () => editor.locator('svg.plan').getAttribute('viewBox');
    const outlineBefore = JSON.stringify((await road()).polygon),
      viewBefore = await viewBox();
    const middleDrag = async (dx, dy) => {
      await page.mouse.move(...sidePoint);
      await page.mouse.down({ button: 'middle' });
      await page.mouse.move(sidePoint[0] + dx / 2, sidePoint[1] + dy / 2);
      await page.mouse.move(sidePoint[0] + dx, sidePoint[1] + dy);
      await page.mouse.up({ button: 'middle' });
    };
    await middleDrag(60, 30);
    assert.notEqual(await viewBox(), viewBefore, 'a middle drag pans the plan');
    assert.equal(JSON.stringify((await road()).polygon), outlineBefore, 'a middle drag adds no corner');
    await middleDrag(-60, -30);
    assert.equal(JSON.stringify((await road()).polygon), outlineBefore);
    // Alt+click does the same for trackpads.
    await page.keyboard.down('Alt');
    await page.mouse.click(...(await planPoint([9.5, 6])));
    await page.keyboard.up('Alt');
    assert.equal((await road()).polygon.length, 5, 'Alt+click adds a corner ' + (await cornerTrail()));
    await action('add-corner');
    assert.equal((await road()).polygon.length, 6);
    await action('round-corners');
    assert.equal((await road()).polygon.length, 12);
    await editor.locator('.inspector details summary').filter({ hasText: 'Corner coordinates' }).click();
    await action('remove-corner-0');
    assert.equal((await road()).polygon.length, 11);
    for (let i = 0; i < 9; i++) await action('undo');
    assert.deepEqual(await model(), beforeSurfaces, 'undo restores the plan before the road');
    {
      // Hills: add one to a lawn, shape and move it; then bend a side of the lawn.
      await action('tool-outdoor');
      await editor.locator('.outdoor-material').selectOption('grass');
      await planClick(7.5, 5.5);
      await planClick(10, 7.5);
      const lawn = () => floor().then((f) => f.areas.at(-1));
      assert.equal((await lawn()).material, 'grass');
      await action('add-hill');
      assert.equal((await lawn()).hills.length, 1);
      for (const [key, value] of [['hill-0-height', '0.8'], ['hill-0-size', '1.8']]) {
        const input = editor.locator('.inspector [data-field="' + key + '"]');
        await input.fill(value);
        await input.press('Tab');
      }
      let hill = (await lawn()).hills[0];
      assert.deepEqual([hill.height, hill.size], [0.8, 1.8]);
      assert.ok(await editor.locator('svg.plan .hill-ring').count(), 'the plan shows the hill');
      const lawnRise = await page.evaluate((id) => {
        const mesh = window.testEditor.viewer?.scene.getObjectByName('site_' + id);
        if (!mesh) return null;
        mesh.updateMatrixWorld(true);
        mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
        return box.max.y - box.min.y;
      }, (await lawn()).id);
      assert.ok(lawnRise > 0.9 && lawnRise < 1.05, 'the 3D lawn has the 0.8 m hill: ' + lawnRise);
      await editor.locator('svg.plan .hill-handle').waitFor();
      await dragPlan(hill.position, [hill.position[0] + 0.5, hill.position[1]]);
      const moved = (await lawn()).hills[0].position;
      assert.ok(Math.abs(moved[0] - hill.position[0] - 0.5) < 0.13, 'the hill moved: ' + moved);
      assert.equal(moved[1], hill.position[1]);
      // Drag the diamond beside the top side upward: the side becomes an arc.
      const diamond = await editor.locator('svg.plan .bend-handle[data-bend="0"]').boundingBox();
      const grip = [diamond.x + diamond.width / 2, diamond.y + diamond.height / 2];
      await page.mouse.move(...grip);
      await page.mouse.down();
      await page.mouse.move(grip[0], grip[1] - 40, { steps: 6 });
      await page.mouse.up();
      const curved = (await lawn()).polygon;
      assert.ok(curved.length > 6, 'the side is now an arc: ' + JSON.stringify(curved));
      assert.ok(curved.some(([, z]) => z < 5.3), 'the arc bulges outward');
      assert.equal((await lawn()).shape, undefined);
      for (let i = 0; i < 6; i++) await action('undo');
      assert.deepEqual(await model(), beforeSurfaces, 'undo removes the lawn, its hill and the bend');
    }
    // The Path tool widens a clicked centre line into an outdoor area. A
    // double-click on the last point finishes it, in one undo step.
    await action('tool-path');
    await editor.locator('.path-preset').selectOption('sidewalk');
    assert.equal(await editor.locator('.path-width').inputValue(), '1.5');
    await planClick(7.5, 5.5);
    await planClick(9.5, 5.5);
    assert.equal(await editor.locator('svg.plan .guide polygon').count(), 1, 'the strip is previewed');
    const lastPoint = await planPoint([9.5, 6.5]);
    await page.mouse.dblclick(...lastPoint);
    const sidewalk = (await floor()).areas.at(-1);
    assert.deepEqual(
      [sidewalk.material, sidewalk.name, sidewalk.outdoor, sidewalk.polygon.length],
      ['concrete', 'Sidewalk', true, 6],
      JSON.stringify(sidewalk),
    );
    assert.deepEqual(sidewalk.polygon, [[7.5, 6.25], [8.75, 6.25], [8.75, 6.5], [10.25, 6.5], [10.25, 4.75], [7.5, 4.75]]);
    assert.equal(await page.evaluate(() => window.testEditor.tool), 'select');
    await action('undo');
    assert.deepEqual(await model(), beforeSurfaces, 'one undo removes the path');
    await action('tool-outdoor');
    await editor.locator('.outdoor-material').selectOption('deck');
    await action('tool-select');
    await action('tool-area');
    await editor.locator('.area-shape').selectOption('polygon');
    for (const point of [
      [1.5, 1.5],
      [5, 1.5],
      [4.5, 3.75],
      [1.5, 4.25],
    ])
      await planClick(...point);
    await action('finish-polygon');
    assert.deepEqual((await floor()).areas.at(-1).polygon, [
      [1.5, 1.5],
      [5, 1.5],
      [4.5, 3.75],
      [1.5, 4.25],
    ]);
    await dragPlan([4.5, 3.75], [4.25, 4]);
    assert.deepEqual((await floor()).areas.at(-1).polygon[2], [4.25, 4]);
    assert.deepEqual(
      await page.evaluate(() => {
        const a = window.testEditor.viewer.areaOutline.geometry.attributes.position;
        return Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getZ(i)]);
      }),
      (await floor()).areas.at(-1).polygon,
    );
    await action('preview');
    const preview = editor.locator('dialog dimensional-home-card-core');
    await preview.getByRole('button', { name: 'Test Terrace', exact: true }).click();
    await page.waitForFunction(() => {
      const c = window.testEditor.$('dialog dimensional-home-card-core');
      return (
        c.focusedArea?.area.name === 'Test Terrace' &&
        Math.abs(c.viewer.controls.target.x - 8.25) < 0.05
      );
    });
    await preview.getByRole('button', { name: /^Terrace light/ }).waitFor();
    await preview.locator('.floor-button[data-floor="' + (await floor()).id + '"]').click();
    assert.deepEqual(await preview.locator('.area-bar button').allTextContents(), [
      'New area',
      'Room 1',
    ]);
    await preview.getByRole('button', { name: 'New area', exact: true }).click();
    await page.waitForFunction(() => {
      const c = window.testEditor.$('dialog dimensional-home-card-core');
      return (
        c.focusedArea?.area.name === 'New area' &&
        Math.abs(c.viewer.controls.target.x - 3.25) < 0.05
      );
    });
    await preview.getByRole('button', { name: /^Studio lamp/ }).click();
    assert.equal(await preview.locator('[data-service]').count(), 0);
    assert.equal(
      await preview.locator('[data-action="save-view"]').isVisible(),
      false,
      'The read-only editor preview has no Save as start view.',
    );
    assert.equal(await page.evaluate(() => window.calls.length), 0);
    assert.equal(await page.evaluate(() => window.published.revision), 0);
    await action('close-preview');
    await page.evaluate(() => {
      const card = document.createElement('dimensional-home-card');
      card.setConfig({ default_view: 'floor', effects: { transition: 'none', quality: 'low' } });
      card.hass = window.hass;
      document.body.append(card);
    });
    await page.waitForFunction(
      () =>
        document.querySelector('dimensional-home-card').core?.viewer?.model?.id ===
        'dimensional-home-demo',
    );
    assert.equal(
      await page.locator('dimensional-home-card').evaluate((el) => el.core.config.read_only),
      true,
    );
    assert.equal(
      await page
        .locator('dimensional-home-card dimensional-home-card-core [data-action="save-view"]')
        .isVisible(),
      false,
      'The example card has no Save as start view.',
    );
    await action('apply');
    await page.evaluate(() => {
      const card = document.querySelector('dimensional-home-card');
      card.setConfig({
        ...card.config,
        project_id: window.testEditor.projectId,
        show_find_device: true,
      });
    });
    const card = page.locator('dimensional-home-card').locator('dimensional-home-card-core');
    await card.getByRole('button', { name: /^Studio lamp/ }).click();
    await card.locator('[data-service=toggle]').click();
    assert.deepEqual(await page.evaluate(() => window.calls), [
      { domain: 'switch', service: 'toggle', data: { entity_id: 'switch.studio_lamp' } },
    ]);
    assert.equal(await page.evaluate(() => window.published.revision), 1);
    await card.getByRole('button', { name: 'Outside', exact: true }).click();
    assert.equal(
      await card.evaluate((c) => {
        const v = c.viewer,
          group = v.floorGroups.get(c.floorId);
        return (
          v.floorView === 'outside' &&
          v.floorGroups.size === 2 &&
          [...v.floorGroups.values()].filter((g) => g.visible).length === 1 &&
          !group.getObjectByName('contents_' + c.floorId).visible &&
          group.getObjectByName('overview_shell_' + c.floorId).visible
        );
      }),
      true,
    );
    await card.getByRole('button', { name: 'Inside', exact: true }).click();
    assert.equal(
      await card.evaluate(
        (c) => c.viewer.floorGroups.get(c.floorId).getObjectByName('contents_' + c.floorId).visible,
      ),
      true,
    );
    await card.locator('.floor-button[data-floor=house]').click();
    await card.getByRole('button', { name: 'Test Terrace', exact: true }).click();
    await card.getByRole('button', { name: /^Terrace light/ }).click();
    await card.locator('[data-service=toggle]').click();
    assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), {
      domain: 'switch',
      service: 'toggle',
      data: { entity_id: 'switch.terrace_light' },
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await action('view-plan');
    await editor.locator('svg.plan').waitFor();
    await action('view-scene');
    await editor.locator('.scene canvas').waitFor();
    if (process.env.EDITOR_SCREENSHOT)
      await editor.screenshot({ path: process.env.EDITOR_SCREENSHOT });
    const uiConfig = await page.evaluate(async () => {
      const el = await customElements.get('dimensional-home-card').getConfigElement();
      el.setConfig({ type: 'custom:dimensional-home-card' });
      document.body.append(el);
      let updated;
      el.addEventListener('config-changed', (e) => (updated = e.detail.config));
      const choice = el.shadowRoot.querySelector('[data-key=show_areas]');
      choice.checked = false;
      choice.dispatchEvent(new Event('change', { bubbles: true }));
      el.remove();
      return updated;
    });
    assert.equal(uiConfig.show_areas, false);

    await page.setViewportSize({ width: 1480, height: 900 });
    await action('view-split');
    await action('tool-light');
    await editor
      .getByRole('combobox', { name: 'Home Assistant entity', exact: true })
      .fill('pillar led');
    const matches = await editor
      .locator('.entity-results [data-entity-choice]')
      .evaluateAll((options) => options.map((o) => o.dataset.entityChoice));
    assert.deepEqual(matches, ['light.feature_strip']);
    await editor
      .getByRole('combobox', { name: 'Home Assistant entity', exact: true })
      .press('Enter');
    await editor.locator('.fixture-choice').selectOption('strip');
    await planClick(3, 2);
    assert.equal((await floor()).markers.at(-1).fixture, 'strip');
    assert.equal(
      await page.evaluate(() => {
        const v = window.testEditor.viewer,
          fixture = v.scene.getObjectByName('light_fixture_strip');
        return (
          !!fixture &&
          v.lightActors
            .find((a) => a.entity === 'light.feature_strip')
            .material.emissive.getHexString() === '21afff'
        );
      }),
      true,
    );

    await action('tool-tree');
    await planClick(8.5, 3);
    await dragPlan([8.5, 3], [8.75, 3.5]);
    assert.deepEqual((await floor()).site.trees, [[8.75, 3.5]]);
    await action('tool-fence');
    await planClick(7.75, 4.75);
    await planClick(9, 4.75);
    await action('tool-railing');
    await planClick(7.75, 2.25);
    await planClick(9, 2.25);
    assert.equal((await floor()).site.fences.length, 1);
    assert.equal((await floor()).site.railings.length, 1);
    await action('tool-pv');
    await planClick(8.25, 4);
    await chooseEntity('Power or temperature sensor', 'sensor.roof_power');
    await action('tool-thermal');
    await planClick(8.25, 2.75);
    assert.deepEqual(
      (await floor()).site.panels.map((p) => [p.kind, p.entity]),
      [
        ['pv', 'sensor.roof_power'],
        ['thermal', undefined],
      ],
    );
    await action('tool-weather');
    await chooseEntity('Home Assistant entity', 'sensor.local_air');
    await planClick(8.25, 4.5);
    await chooseEntity('Rain contact', 'binary_sensor.patio_moisture');
    await chooseEntity('Wind speed', 'sensor.local_airflow');
    assert.equal(
      (await floor()).markers.at(-1).weather_entities.rain_entity,
      'binary_sensor.patio_moisture',
    );
    await page.evaluate(() => {
      const e = window.testEditor;
      e.edit((f) =>
        f.stairs.push({
          id: 'test-exterior-stair',
          kind: 'straight',
          rect: [7.5, 2, 1.25, 2],
          base: -3,
          rise: 3,
          steps: 12,
          exterior: true,
          enclosed_max_x: 8.4,
        }),
      );
      e.pickItem('stairs', e.floor.stairs.at(-1));
    });
    const stairWidth = editor.locator('[data-field=rect2]');
    await stairWidth.fill('1.65');
    await stairWidth.press('Tab');
    assert.equal((await floor()).stairs.at(-1).enclosed_max_x, undefined);
    assert.equal(
      await editor.evaluate((e) => {
        const full = e.viewer.scene
          .getObjectByName('stair_' + e.floor.id + '_test-exterior-stair')
          .getObjectByName('exterior_stairs_full');
        return (
          full.visible &&
          full.getObjectByName('straight_tread_0').geometry.parameters.width === 1.65
        );
      }),
      true,
    );
    await action('toggle-exterior');
    assert.equal(
      await page.evaluate(() => {
        const v = window.testEditor.viewer;
        return (
          v.floorGroups.size === 1 &&
          !v.scene.getObjectByName('outdoor_site').visible &&
          !v.scene.getObjectByName('outdoor_terrace').visible &&
          !v.scene.getObjectByName('weather_station').visible
        );
      }),
      true,
    );

    await action('preview');
    await preview
      .getByRole('button', { name: 'Focus Test Terrace' })
      .waitFor({ timeout: 6000 })
      .catch(async (error) => {
        console.error(
          await preview.evaluate((c) => ({
            banner: c.$('.banner').textContent,
            areas: c._areas?.map((x) => x.name),
            labels: c.$('.labels').innerHTML,
            floor: c.floorId,
            transition: !!c.viewer?.transition,
          })),
        );
        throw error;
      });
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.speed), 10);
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.raining), false);
    await preview.evaluate((c) => {
      const states = {
        ...c.hass.states,
        'binary_sensor.patio_moisture': { state: 'on', attributes: {} },
      };
      c.hass = { states };
    });
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.raining), true);
    await preview.evaluate((c) => {
      c.setConfig({
        ...c.config,
        weather_mode: 'cloudy',
        language: 'de',
        show_summary: false,
        show_house_check: false,
        show_events: false,
      });
      c.viewer.setLighting({ mode: 'day' });
    });
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.cloudiness), 1);
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.raining), false);
    assert.ok(await preview.evaluate((c) => c.viewer.sunlight.intensity < 2));
    assert.equal(await preview.locator('.summary').isVisible(), false);
    assert.equal(await preview.locator('.check-tools').isVisible(), false);
    await preview.evaluate((c) => {
      c.setConfig({
        ...c.config,
        language: 'en',
        weather_mode: 'auto',
        show_summary: true,
        show_house_check: true,
        show_events: true,
      });
      c.hass = {
        states: {
          ...c.hass.states,
          'weather.test_cloud': { state: 'cloudy', attributes: {} },
          'binary_sensor.patio_moisture': { state: 'off', attributes: {} },
        },
      };
    });
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.condition), 'cloudy');
    assert.match(await preview.locator('.weather-stat').textContent(), /Cloudy/);
    // A chosen weather entity wins over the station's forecast and supplies
    // temperature and condition from its attributes.
    await preview.evaluate((c) => {
      c.hass = {
        states: {
          ...c.hass.states,
          'weather.test_fog': {
            state: 'fog',
            attributes: { temperature: 7, temperature_unit: '°C' },
          },
        },
      };
      c.setConfig({ ...c.config, weather_entity: 'weather.test_fog' });
    });
    assert.equal(
      await preview.evaluate((c) => c.viewer.liveEffects.weather.entity),
      'weather.test_fog',
    );
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.fog), true);
    assert.match(await preview.locator('.weather-stat').textContent(), /Fog/);
    await preview.evaluate((c) => {
      const config = { ...c.config };
      delete config.weather_entity;
      c.setConfig(config);
    });
    assert.equal(await preview.evaluate((c) => c.viewer.liveEffects.weather.condition), 'cloudy');
    await preview.evaluate((c) =>
      c.setConfig({
        ...c.config,
        show_area_labels: false,
        floor_button_size: 22,
        area_button_size: 18,
      }),
    );
    assert.equal(await preview.locator('[data-area-model]').first().isVisible(), false);
    assert.equal(
      await preview
        .locator('.area-bar button')
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize),
      '18px',
    );
    assert.equal(
      await preview
        .locator('.house-floor')
        .first()
        .evaluate((el) => getComputedStyle(el).fontSize),
      '22px',
    );
    await preview.evaluate((c) =>
      c.setConfig({ ...c.config, show_area_labels: true, show_areas: false, area_label_size: 20 }),
    );
    assert.equal(await preview.locator('.area-bar').isVisible(), false);
    assert.equal(
      await preview
        .getByRole('button', { name: 'Focus Test Terrace' })
        .evaluate((el) => getComputedStyle(el).fontSize),
      '20px',
    );
    await preview.evaluate((c) => c.setConfig({ ...c.config, show_areas: true }));
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const overview = await preview.evaluate((c) => c.viewer.controls.target.toArray());
    const terrace = preview
      .locator('.area-bar')
      .getByRole('button', { name: 'Test Terrace', exact: true });
    await terrace.click();
    await page.waitForFunction(
      () =>
        Math.abs(
          window.testEditor.$('dialog dimensional-home-card-core').viewer.controls.target.x - 8.25,
        ) < 0.05,
    );
    await terrace.click();
    // The return is a timed camera motion. On a busy machine it can finish before
    // this check runs, so check the cleared focus here and the camera position below.
    assert.equal(await preview.evaluate((c) => c.focusedArea), null);
    await page.waitForFunction((expected) => {
      const viewer = window.testEditor.$('dialog dimensional-home-card-core').viewer;
      return viewer.controls.target.toArray().every((n, i) => Math.abs(n - expected[i]) < 0.05);
    }, overview);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await action('close-preview');
    await action('apply');
    await card.locator('.floor-button[data-floor="' + (await floor()).id + '"]').click();
    const light = card.getByRole('button', { name: /^LED Píllar/ });
    await light.click();
    assert.deepEqual(await page.evaluate(() => window.calls.at(-1)), {
      domain: 'light',
      service: 'toggle',
      data: { entity_id: 'light.feature_strip' },
    });
    const beforeHold = await page.evaluate(() => window.calls.length);
    const lightBounds = await light.boundingBox();
    await page.mouse.move(
      lightBounds.x + lightBounds.width / 2,
      lightBounds.y + lightBounds.height / 2,
    );
    await page.mouse.down();
    await card.locator('.drawer h2').filter({ hasText: 'LED Píllar' }).waitFor();
    await page.mouse.up();
    assert.equal(await page.evaluate(() => window.calls.length), beforeHold);
    await page.evaluate(() => {
      const c = document.querySelector('dimensional-home-card');
      c.setConfig({ ...c.config, light_tap_action: 'details' });
    });
    await light.click();
    assert.equal(await page.evaluate(() => window.calls.length), beforeHold);

    await card.getByRole('button', { name: 'Find a device' }).click();
    await card.getByRole('searchbox', { name: 'Search linked devices' }).fill('quiet upper');
    await card.getByRole('button', { name: /Quiet fan.*Upper floor/ }).click();
    assert.equal(await card.evaluate((c) => c.floorId), (await model()).floors[1].id);
    await card.getByRole('button', { name: 'Open details for Quiet fan' }).waitFor();
    assert.equal(await page.evaluate(() => window.calls.length), beforeHold);
    assert.equal(await page.evaluate(() => window.published.revision), 2);
    await action('import');
    await editor
      .locator('.file-dialog input.import')
      .setInputFiles(path.join(frontend, 'demo-model.json'));
    await editor.getByRole('button', { name: 'Open imported draft' }).waitFor();
    assert.notEqual((await model()).name, 'Demo House');
    await action('confirm-import');
    await page.waitForFunction(() => window.testEditor.$('.project-name').value === 'Demo House');
    await action('preview');
    await preview.locator('.floor-button[data-floor="upper"]').waitFor();
    await action('close-preview');
    await action('apply');
    const studio = await editor.locator('.project-select').inputValue();
    assert.equal(await editor.evaluate((element) => element.projects.length), 2);
    assert.ok((await editor.locator('.project-select option').allTextContents()).includes('Demo House · Draft'));
    const name = await page.locator('dimensional-home-card').evaluate((c) => c.model.name);
    assert.notEqual(name, 'Demo House');
    const core = await page.locator('dimensional-home-card').evaluate((c) => {
      const same = c.core;
      c.setConfig({ ...c.config, project_id: window.testEditor.projectId });
      return c.core !== same;
    });
    assert.equal(core, true);
    await page.waitForFunction(
      () => document.querySelector('dimensional-home-card').model?.name === 'Demo House',
    );
    assert.ok(studio);
    await page
      .locator('dimensional-home-card')
      .evaluate((c) => c.setConfig({ ...c.config, project_id: undefined }));
    await page.waitForFunction(
      () => document.querySelector('dimensional-home-card').core?.config.demo === true,
    );

    // Drafts survive a fresh editor and remain separate from the live dashboard.
    const publishedBefore = await page.evaluate(() => window.published.revision);
    await action('new-project');
    await action('start-setup');
    await editor.getByRole('button', { name: 'Add selected to draft' }).waitFor();
    assert.equal(await editor.locator('[data-setup-entity]').count(), 2);
    assert.equal(await editor.locator('[data-setup-entity]:checked').count(), 0);
    for (const summary of await editor.locator('.setup-room details summary').all())
      await summary.click();
    await editor.locator('[data-setup-entity="switch.studio_lamp"]').check();
    await editor.locator('[data-setup-entity="light.feature_strip"]').check();
    if (process.env.SETUP_SCREENSHOT) await page.screenshot({ path: process.env.SETUP_SCREENSHOT });
    await action('apply-setup');
    await page.waitForFunction(() => !window.testEditor.busy);
    const guided = await model();
    assert.equal(guided.floors.length, 2);
    assert.equal(guided.floors[0].rooms[0].ha_area, 'garden');
    assert.equal(guided.floors[1].rooms[0].ha_area, 'study');
    assert.equal(guided.floors[0].markers[0].entity, 'switch.studio_lamp');
    assert.equal(guided.floors[0].markers[0].kind, 'switch');
    assert.equal(guided.floors[1].markers[0].entity, 'light.feature_strip');
    assert.equal(guided.floors[1].markers[0].kind, 'light');
    assert.equal(guided.floors[1].markers[0].fixture, 'ceiling');
    assert.equal(await page.evaluate(() => window.published.revision), publishedBefore);

    const startingView = await editor.evaluate((element) => element.view);
    await action('view-plan');
    await action('tool-select');
    const setupFloor = await floor();
    const [[x, z, w, d]] = setupFloor.rooms.map((room) => room.rect);
    const [roomStart, roomEnd] = await editor.locator('svg.plan').evaluate((svg, [x, z]) =>
      [[x + 0.75, z + 0.75], [x + 1.5, z + 1.25]].map(([x, z]) => {
        const point = new DOMPoint(x, z).matrixTransform(svg.getScreenCTM());
        return { x: point.x, y: point.y };
      }), [x, z]);
    await page.mouse.move(roomStart.x, roomStart.y);
    await page.mouse.down();
    await page.mouse.move(roomEnd.x, roomEnd.y, { steps: 4 });
    await page.waitForFunction(() => window.testEditor.drag?.planPreview);
    assert.deepEqual(await model(), guided);
    await page.mouse.up();
    const movedSetupFloor = await floor();
    assert.deepEqual(movedSetupFloor.rooms[0].rect, [x + 0.75, z + 0.5, w, d]);
    assert.deepEqual(movedSetupFloor.markers[0], {
      ...setupFloor.markers[0],
      position: [setupFloor.markers[0].position[0] + 0.75, setupFloor.markers[0].position[1] + 0.5],
    });
    await action('undo');
    assert.deepEqual(await model(), guided);

    // Resize a room by a side handle; its walls follow.
    await planClick(x + w - 0.5, z + 0.5);
    await editor.locator('.edge-handle[data-edge="1"]').waitFor();
    await dragPlan([x + w, z + d / 2], [x + w + 1, z + d / 2]);
    const grown = await floor();
    assert.deepEqual(grown.rooms[0].rect, [x, z, w + 1, d]);
    assert.equal(grown.rooms[0].polygon, undefined, 'a rectangle stays a rectangle');
    assert.ok(grown.walls.some((wall) => (wall.from_ || wall.from)[0] === x + w + 1 && wall.to[0] === x + w + 1));
    // Drag the selected room's name to place it on the dashboard.
    const nameBox = await editor.locator('.plan .name-pin').boundingBox();
    const meter = await editor.locator('svg.plan').evaluate((svg) => svg.getScreenCTM().a);
    await page.mouse.move(nameBox.x + nameBox.width / 2, nameBox.y + nameBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(nameBox.x + nameBox.width / 2 + meter, nameBox.y + nameBox.height / 2, { steps: 5 });
    await page.mouse.up();
    const placed = (await floor()).rooms[0];
    assert.ok(Math.abs(placed.label_offset[0] - 1) <= 0.25 && Math.abs(placed.label_offset[1]) <= 0.25);
    assert.deepEqual(placed.rect, [x, z, w + 1, d], 'dragging the name does not move the room');
    await action('reset-name');
    assert.equal((await floor()).rooms[0].label_offset, undefined);
    await editor.locator('.inspector [data-field="show_name"]').uncheck();
    assert.equal((await floor()).rooms[0].hide_label, true);
    // Double-click a room to rename it. Pick a spot on the room's own floor, not
    // on a handle, name, device or badge: their size on screen depends on the plan scale.
    const roomSpot = await editor.locator('svg.plan').evaluate((svg, [x, z, w, d, id]) => {
      for (const fx of [0.15, 0.3, 0.7, 0.85, 0.5])
        for (const fz of [0.85, 0.7, 0.3, 0.15, 0.5]) {
          const p = new DOMPoint(x + w * fx, z + d * fz).matrixTransform(svg.getScreenCTM());
          const el = svg.getRootNode().elementFromPoint(p.x, p.y);
          const data = el?.closest('[data-kind]')?.dataset;
          if (data?.kind === 'rooms' && data.id === id && !data.vertex && !data.edge && !data.label)
            return [p.x, p.y];
        }
      return null;
    }, [x, z, w + 1, d, (await floor()).rooms[0].id]);
    assert.ok(roomSpot, 'a free spot on the room floor');
    // Record the input events and calls, so a failure shows which stage broke.
    await page.evaluate(() => {
      const ed = window.testEditor,
        root = ed.shadowRoot,
        trail = (window.renameTrail = []);
      const log = (e) =>
        trail.push([
          e.type,
          e.target?.getAttribute?.('class') || e.target?.tagName,
          Math.round(e.timeStamp),
          e.pointerId ?? '',
          root.activeElement?.dataset?.field || root.activeElement?.tagName || '',
        ]);
      for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'lostpointercapture', 'click', 'dblclick', 'focusin', 'focusout'])
        root.addEventListener(type, log, true);
      for (const name of ['pickItem', 'focusName']) {
        const original = ed[name].bind(ed);
        ed[name] = (...args) => {
          trail.push(['call', name, JSON.stringify(ed.lastClick)]);
          return original(...args);
        };
      }
    });
    await page.mouse.dblclick(...roomSpot);
    await page
      .waitForFunction(() => window.testEditor.shadowRoot.activeElement?.dataset.field === 'name', null, {
        timeout: 5000,
      })
      .catch(() => {});
    assert.equal(
      await editor.evaluate((el) => el.shadowRoot.activeElement?.dataset.field),
      'name',
      JSON.stringify(await page.evaluate(() => window.renameTrail)),
    );
    await page.evaluate(() => {
      delete window.testEditor.pickItem;
      delete window.testEditor.focusName;
    });
    // Two quick clicks on a handle of the selected room never start renaming.
    await editor.locator('svg.plan').focus();
    const handledRoom = (await floor()).rooms[0];
    for (const handle of ['.room-handle[data-vertex="0"]', '.edge-handle[data-edge="1"]', '.plan .name-pin']) {
      const box = await editor.locator(handle).first().boundingBox();
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
      assert.notEqual(await editor.evaluate((el) => el.shadowRoot.activeElement?.dataset.field), 'name', handle);
      assert.deepEqual((await floor()).rooms[0], handledRoom, handle);
    }
    // Room properties are grouped, and Delete is set apart at the end.
    assert.deepEqual(await editor.locator('.inspector .inspector-group h3').allTextContents(), [
      'Name & Home Assistant',
      'Size & position',
      'Look',
      'On the dashboard',
    ]);
    // The title names the type and the room; the room name is never translated.
    assert.equal(await editor.locator('.inspector .inspector-title b').textContent(), 'Room');
    assert.equal(
      await editor.locator('.inspector .inspector-title [data-user-text]').textContent(),
      (await floor()).rooms[0].name,
    );
    assert.equal(await editor.locator('.inspector .stack > .inspector-danger:last-child [data-action=delete]').count(), 1);
    // The floor shortcut text and position.
    await editor.locator('.floor-short-name').fill('GF');
    await editor.locator('.floor-short-name').press('Tab');
    assert.equal((await floor()).short_name, 'GF');
    assert.equal(await editor.locator('.floor-badge text').textContent(), 'GF');
    const badge = await editor.locator('.floor-badge circle').boundingBox();
    await page.mouse.move(badge.x + badge.width / 2, badge.y + badge.height / 2);
    await page.mouse.down();
    await page.mouse.move(badge.x + badge.width / 2 - 2 * meter, badge.y + badge.height / 2, { steps: 5 });
    await page.mouse.up();
    assert.ok((await floor()).label_offset[0] < -1);
    await action('reset-floor-badge');
    assert.equal((await floor()).label_offset, undefined);
    // Delete a floor and bring it back with undo.
    const beforeDelete = await model();
    assert.equal(await editor.locator('.floor-fields > .floor-danger:last-child [data-action=delete-floor]').count(), 1);
    await action('delete-floor');
    assert.equal((await model()).floors.length, beforeDelete.floors.length - 1);
    assert.match(await editor.locator('footer .status').textContent(), /^Floor deleted\. Press Ctrl\+Z/);
    assert.ok((await model()).floors.every((f) => f.id !== setupFloor.id));
    await action('undo');
    assert.deepEqual(await model(), beforeDelete);
    await page.evaluate(([target, floorId]) => {
      const session = window.testEditor.session;
      while (session.undoStack.length && JSON.stringify(session.model) !== target) session.undo();
      window.testEditor.chooseFloor(floorId);
    }, [JSON.stringify(guided), setupFloor.id]);
    assert.deepEqual(await model(), guided);
    await action('view-' + startingView);

    await page.evaluate(() => { window.hass.states['switch.studio_lamp'].state = 'unavailable'; });
    await action('device-review');
    const review = editor.getByRole('dialog', { name: 'Review devices' });
    const gardenReview = review.locator('.device-review-group').filter({ has: page.getByText('Garden', { exact: true }) });
    await gardenReview.getByRole('heading', { name: 'Unavailable', exact: true }).waitFor();
    await gardenReview.getByText('switch.studio_lamp · Linked', { exact: true }).waitFor();
    const studyReview = review.locator('.device-review-group').filter({ has: page.getByText('Study', { exact: true }) });
    await studyReview.locator('summary').click();
    await studyReview.getByRole('heading', { name: 'Linked', exact: true }).waitFor();
    await studyReview.getByText('light.feature_strip', { exact: true }).waitFor();
    const unassigned = review.locator('.device-review-group').filter({ has: page.getByText('No Home Assistant area', { exact: true }) });
    await unassigned.locator('summary').click();
    const terraceDevice = unassigned.locator('.device-review-row').filter({ hasText: 'switch.terrace_light' });
    await terraceDevice.getByRole('button', { name: 'Place on plan' }).click();
    assert.equal(await editor.locator('.device-choice').inputValue(), 'switch.terrace_light');
    await action('tool-select');
    await page.evaluate(() => { window.hass.states['switch.studio_lamp'].state = 'off'; });
    await action('setup');
    await editor.getByRole('button', { name: 'Add selected to draft' }).waitFor();
    assert.equal(await editor.locator('[data-setup-entity]').count(), 0);
    await action('close-setup');
    const draftId = await editor.locator('.project-select').inputValue();
    await page.evaluate(async () => {
      await window.testEditor.flushDraft();
      window.testEditor.remove();
      const next = document.createElement('dimensional-home-editor');
      window.testEditor = next;
      next.hass = window.hass;
      document.body.prepend(next);
    });
    await page.waitForFunction(() => window.testEditor.session && !window.testEditor.busy);
    await editor.locator('.project-select').selectOption(draftId);
    await page.waitForFunction(
      (id) => window.testEditor.projectId === id && !window.testEditor.busy,
      draftId,
    );
    assert.deepEqual(await model(), guided);
    assert.equal(await editor.locator('.revision').textContent(), 'Draft saved');
    await action('apply');
    await page.locator('dimensional-home-card').evaluate(
      (c, id) =>
        c.setConfig({
          ...c.config,
          project_id: id,
          light_tap_action: 'toggle',
          default_floor: window.testEditor.session.model.floors[1].id,
        }),
      draftId,
    );
    await page.waitForFunction(
      (id) => document.querySelector('dimensional-home-card').model?.id === id,
      guided.id,
    );
    await card.locator('.floor-button[data-floor="' + guided.floors[1].id + '"]').click();
    const guidedLight = card.getByRole('button', { name: /^LED Píllar/ });
    await guidedLight.waitFor();
    const beforeControl = await page.evaluate(() => window.calls.length);
    await guidedLight.click();
    assert.equal(await page.evaluate(() => window.calls.length), beforeControl + 1);
    assert.equal(
      await page.evaluate(() => window.calls.at(-1).data.entity_id),
      'light.feature_strip',
    );

    // Repeated source geometry is reviewed before mutation; intentional walls survive.
    const original = JSON.parse(await fs.readFile(path.join(frontend, 'demo-model.json'), 'utf8'));
    const f = original.floors[0],
      opening = f.openings[0],
      wall = f.walls.find((w) => w.id === opening.wall);
    f.walls.push({ ...structuredClone(wall), id: 'duplicate-wall' });
    f.openings.push({
      ...structuredClone(opening),
      id: 'duplicate-opening',
      wall: 'duplicate-wall',
    });
    f.walls.push({
      id: 'intentional-partition',
      from_: [2, 2],
      to: [2.5, 2],
      height: 1.15,
      thickness: 0.14,
    });
    await action('import');
    await editor.locator('input.import').setInputFiles({
      name: 'repeated.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(original)),
    });
    await editor.getByRole('button', { name: 'Open imported draft' }).waitFor();
    assert.equal(await editor.locator('.import-review li').count(), 2);
    assert.equal((await model()).id, guided.id);
    await action('confirm-import');
    const repaired = await model();
    assert.ok(repaired.floors[0].walls.some((w) => w.id === 'intentional-partition'));
    assert.equal(repaired.floors[0].walls.length, f.walls.length - 1);
    assert.equal(repaired.floors[0].openings.length, f.openings.length - 1);
    await action('preview');
    await preview.locator('.floor-button[data-floor="upper"]').waitFor();
    await preview.locator('.floor-button[data-floor="upper"]').click();
    assert.equal(
      await preview.evaluate((c) => {
        const v = c.viewer;
        return (
          [...v.floorGroups.entries()].every(([id, g]) => g.visible === (id === 'upper')) &&
          !v.floorGroups.get('upper').getObjectByName('overview_shell_upper').visible
        );
      }),
      true,
    );
    await action('close-preview');
    await action('apply');

    {
      await action('new-project');
      await action('start-blank');
      await page.waitForFunction(() => !window.testEditor.busy);
      await action('view-plan');
      await action('tool-room');
      await editor.locator('.room-shape').selectOption('polygon');
      for (const [x, z] of [
        [1, 1],
        [7, 1],
        [7, 3],
        [4, 3],
        [4, 6],
        [1, 6],
      ])
        await planClick(x, z);
      await action('finish-polygon');
      assert.equal((await floor()).rooms[0].polygon.length, 6);
      assert.deepEqual((await floor()).footprint, (await floor()).rooms[0].polygon);
      await count('walls', 6);

      await action('tool-room');
      await editor.locator('.room-shape').selectOption('rectangle');
      await planClick(7, 1);
      await planClick(9, 3);
      await count('walls', 9);
      await action('tool-select');
      await planClick(3.5, 1);
      await editor.locator('[data-field=length]').fill('6.5');
      await editor.locator('[data-field=length]').press('Tab');
      assert.deepEqual((await floor()).walls[0].to, [7.5, 1]);
      assert.deepEqual((await floor()).rooms[1].polygon[0], [7.5, 1]);

      await action('wall-elevation');
      const elevation = editor.getByRole('dialog', { name: 'Wall elevation', exact: true });
      await elevation.waitFor();
      await elevation.locator('.elevation-offset').fill('4');
      await elevation.locator('.elevation-sill').fill('0.92');
      await action('save-wall-opening');
      const opening = (await floor()).openings[0];
      assert.equal(opening.offset, 4);
      assert.equal(opening.sill, 0.92);
      await elevation.locator('[data-wall-opening]').focus();
      await elevation.locator('[data-wall-opening]').press('Enter');
      await action('select-wall-opening');
      await chooseEntity('Door or window contact', 'binary_sensor.patio_moisture');
      await action('view-split');
      // In floor view the wall and window are shown in cutaway.
      await editor.evaluate((element) => {
        const viewer = element.viewer;
        viewer.camera.position.set(5, 3, -4);
        viewer.controls.target.set(5, 0.7, 1);
        viewer.controls.update();
        viewer.camera.updateMatrixWorld(true);
        viewer.resize();
      });
      const projectedWindow = await scenePoint(5, 1, 0.7);
      await page.mouse.click(projectedWindow.x, projectedWindow.y);
      assert.equal(await editor.locator('svg.plan .opening.selected').getAttribute('data-id'), opening.id);
      await editor.locator('.inspector [data-field=width]').fill('1.35');
      await editor.locator('.inspector [data-field=width]').press('Tab');
      assert.equal((await floor()).openings[0].width, 1.35);
      await editor.locator('svg.plan').focus();
      await editor.locator('svg.plan').press('Control+z');
      assert.equal((await floor()).openings[0].width, opening.width);
      await action('view-plan');
      await planClick(3.5, 1);
      await action('wall-elevation');
      await elevation.locator('.elevation-split input').fill('4');
      await action('split-wall');
      await elevation
        .getByRole('alert')
        .filter({ hasText: 'Choose a split point outside doors and windows.' })
        .waitFor();
      await count('walls', 9);
      await elevation.locator('.elevation-split input').fill('2');
      await action('split-wall');
      await count('walls', 10);
      const relocated = (await floor()).openings[0];
      assert.equal(relocated.id, opening.id);
      assert.equal(relocated.wall, (await floor()).walls[1].id);
      assert.equal(relocated.offset, 2);
      assert.equal(relocated.entity, 'binary_sensor.patio_moisture');
      await action('undo');
      assert.equal((await floor()).openings[0].wall, opening.wall);
      await action('redo');
      assert.equal((await floor()).openings[0].wall, relocated.wall);
      await planClick(2, 1);
      await editor.locator('[data-field=angle]').fill('30');
      await editor.locator('[data-field=angle]').press('Tab');
      assert.deepEqual((await floor()).walls[0].to, [2.732, 2]);
      assert.equal((await floor()).openings[0].entity, relocated.entity);
      await action('preview');
      await preview.locator('canvas').waitFor();
      const sceneFloor = await floor();
      assert.equal(
        await preview.evaluate((c, { id, walls }) => {
          const group = c.viewer.floorGroups.get(id);
          return (
            !!group.getObjectByName('exterior_wall_' + id + '_' + walls[0].id) &&
            !!group.getObjectByName('overview_wall_' + id + '_' + walls[2].id)
          );
        }, sceneFloor),
        true,
      );
      await action('close-preview');
      await action('apply');
      await page.waitForFunction(
        () => !window.testEditor.busy && window.testEditor.savedRevision > 0,
      );
    }

    const genericGeometry = await page.evaluate(async (route) => {
      const { HomeScene } = await import(`${route}home-scene.js`);
      const { blankModel, addPolygonRoom } = await import(
        `${route}editor-model.js`
      );
      const model = blankModel(),
        floor = model.floors[0];
      addPolygonRoom(floor, [
        [-22, 31],
        [-16, 31],
        [-16, 33],
        [-19, 33],
        [-19, 36],
        [-22, 36],
      ]);
      floor.elevation = 8;
      floor.roof = {
        center: [-19, 33.5],
        width: 7,
        depth: 6,
        north_height: 3,
        slope: 0,
        type: 'flat',
        extensions: [{ rect: [-23, 32, 1, 2] }, { rect: [-18, 36, 2, 1] }],
      };
      floor.areas = [
        {
          id: 'test-yard',
          name: 'Courtyard',
          outdoor: true,
          level: 0,
          material: 'deck',
          polygon: [
            [-24, 29],
            [-14, 29],
            [-14, 38],
            [-24, 38],
          ],
        },
      ];
      floor.site = { surfaces: [], trees: [[-23, 30]] };
      floor.walls[1].glass_partition = true;
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;inset:0;width:800px;height:600px';
      document.body.append(host);
      const viewer = new HomeScene(host);
      try {
        viewer.setModel(model);
        const effects = viewer.liveEffects;
        const roofSnow = effects.houseFeedback.snowCovers.filter(
          (mesh) =>
            mesh.name.startsWith('winter_snow_overview_roof') ||
            mesh.name.startsWith('winter_snow_roof_extension'),
        );
        const snowArea = effects.houseFeedback.snowCovers
          .filter((mesh) => mesh.userData.polygon)
          .reduce((sum, mesh) => {
            const points = mesh.userData.polygon;
            return (
              sum +
              Math.abs(
                points.reduce((area, p, i) => {
                  const q = points[(i + 1) % points.length];
                  return area + p[0] * q[1] - q[0] * p[1];
                }, 0),
              ) /
                2
            );
          }, 0);
        const glass = viewer.scene.getObjectByName(
          'exterior_wall_' + floor.id + '_' + floor.walls[1].id,
        );
        const finishes = [];
        viewer.scene.traverse((mesh) => {
          if (mesh.name === 'continuous_facade_finish') finishes.push(mesh);
        });
        return {
          roofSnow: roofSnow.length,
          snowArea,
          finishes: finishes.length,
          glassOpaque: !!glass.getObjectByName('continuous_facade_finish'),
          weather: effects.volume,
          polygon: effects.weatherShelters[0].polygon,
          footprint: floor.footprint,
        };
      } finally {
        viewer.dispose();
        host.remove();
      }
    }, route);
    assert.equal(genericGeometry.roofSnow, 3);
    assert.equal(genericGeometry.finishes, 5);
    assert.equal(genericGeometry.glassOpaque, false);
    assert.ok(Math.abs(genericGeometry.snowArea - 69) < 0.001);
    assert.deepEqual(genericGeometry.polygon, genericGeometry.footprint);
    assert.ok(genericGeometry.weather.maxX < 0 && genericGeometry.weather.minZ > 20);
    assert.equal(genericGeometry.weather.minY, 7.8);
    console.log(
      'PASS: offset freeform home, multiple roof extensions, polygon snow coverage, generic facades and glass transparency.',
    );

    await action('new-project');
    await action('start-blank');
    await page.waitForFunction(() => !window.testEditor.busy);
    await action('view-split');
    const divider = editor.getByRole('separator', { name: 'Resize 2D and 3D views' });
    const initialPlanWidth = (await editor.locator('.plan-view').boundingBox()).width;
    await divider.press('ArrowRight');
    assert.equal(await divider.getAttribute('aria-valuenow'), '54');
    assert.ok((await editor.locator('.plan-view').boundingBox()).width > initialPlanWidth);
    const dividerRect = await divider.boundingBox();
    await page.mouse.move(dividerRect.x + dividerRect.width / 2, dividerRect.y + dividerRect.height / 2);
    await page.mouse.down();
    await page.mouse.move(dividerRect.x + 90, dividerRect.y + dividerRect.height / 2, { steps: 4 });
    await page.mouse.up();
    assert.ok(Number(await divider.getAttribute('aria-valuenow')) > 54);
    await action('toggle-project-sidebar');
    await action('toggle-properties-sidebar');
    assert.equal(await editor.locator('#project-sidebar').isVisible(), false);
    assert.equal(await editor.locator('#properties-sidebar').isVisible(), false);
    await action('toggle-project-sidebar');
    await action('toggle-properties-sidebar');
    await page.setViewportSize({ width: 820, height: 870 });
    await editor.locator('.split-resize[aria-orientation=horizontal]').waitFor();
    const beforeVerticalResize = (await editor.locator('.plan-view').boundingBox()).height;
    await divider.press('ArrowDown');
    assert.ok((await editor.locator('.plan-view').boundingBox()).height > beforeVerticalResize);
    await page.setViewportSize({ width: 1480, height: 900 });
    await action('view-plan');

    const fictionalReference = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 480;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 600, 480);
      ctx.strokeStyle = '#243047';
      ctx.lineWidth = 4;
      ctx.strokeRect(60, 60, 120, 120);
      return [...Uint8Array.from(atob(canvas.toDataURL().split(',')[1]), (char) => char.charCodeAt(0))];
    });
    await editor.locator('.reference-sidebar summary').click();
    await editor.locator('.reference-file').setInputFiles({
      name: 'fictional-floor-plan.png',
      mimeType: 'image/png',
      buffer: Buffer.from(fictionalReference),
    });
    await editor.locator('.plan-reference[href]').waitFor();
    const beforeScale = (await floor()).reference_image.width;
    await action('calibrate-reference');
    await planClick(1, 1);
    await planClick(3, 1);
    await editor.locator('.calibration-distance').fill('4');
    await action('apply-reference-scale');
    assert.ok(Math.abs((await floor()).reference_image.width / beforeScale - 2) < 0.06);
    await editor.locator('[data-reference-field=rotation]').fill('10');
    await editor.locator('[data-reference-field=rotation]').press('Tab');
    await editor.locator('[data-reference-field=opacity]').fill('0.7');
    await editor.locator('[data-reference-field=opacity]').press('Tab');
    await action('toggle-reference-lock');
    assert.equal(await editor.locator('[data-reference-field=rotation]').isDisabled(), true);
    const tracedFloor = (await floor()).id;
    await action('tool-room');
    await editor.locator('.room-shape').selectOption('rectangle');
    await planClick(1, 1);
    await planClick(5, 4);
    assert.equal((await floor()).rooms[0].rect[2], 4);
    await action('add-floor');
    assert.equal((await floor()).reference_image, undefined);
    await action('tool-room');
    await planClick(1, 1);
    await planClick(4, 3);
    await action('apply');
    await page.waitForFunction(() => !window.testEditor.busy && window.testEditor.savedRevision > 0);
    if ((await editor.locator('.project-history').getAttribute('open')) === null)
      await editor.locator('.project-history summary').click();
    await action('reload');
    await page.waitForFunction(() => !window.testEditor.busy);
    await editor.locator('.floor-select').selectOption(tracedFloor);
    assert.equal((await model()).floors.length, 2);
    assert.equal((await floor()).reference_image.locked, true);
    assert.equal((await floor()).reference_image.opacity, 0.7);
    assert.equal((await floor()).reference_image.rotation, 10);
    assert.equal((await floor()).rooms[0].rect[2], 4);
    await action('tool-measure');
    await planClick(1, 1);
    await planClick(5, 1);
    assert.equal(await editor.locator('.measure-guide text').textContent(), '4 m');
    assert.equal(await editor.evaluate(async (e) => {
      const snapshot = await window.hass.callWS({ type: 'dimensional_home/get', project_id: e.projectId });
      return snapshot.model.floors.some((f) => Object.hasOwn(f, 'reference_image'));
    }), false);
    console.log('PASS: synchronized window selection and undo, split resizing, collapsible panels, per-floor image calibration, locking and 4 m measurement after publishing and reopening.');

    if (process.env.EXTRA_IMPORT) {
      const input = JSON.parse(await fs.readFile(process.env.EXTRA_IMPORT, 'utf8'));
      const result = await page.evaluate(async ({ input, route }) => {
        const { reviewImport } = await import(`${route}import-review.js`);
        const report = reviewImport(input);
        const { HomeScene } = await import(`${route}home-scene.js`);
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;inset:0;width:800px;height:600px';
        document.body.append(host);
        const viewer = new HomeScene(host);
        try {
          viewer.setModel(report.repaired);
          for (const floor of report.repaired.floors) viewer.setFloor(floor.id);
          viewer.setFloor('house');
          return {
            floors: report.floors,
            repairs: report.repairs.length,
            renderedFloors: viewer.floorGroups.size,
            unchanged: JSON.stringify(report.source) === JSON.stringify(input.model || input),
          };
        } finally {
          viewer.dispose();
          host.remove();
        }
      }, { input, route });
      assert.ok(result.floors > 0);
      assert.equal(result.renderedFloors, result.floors);
      assert.equal(result.unchanged, true);
      console.log(
        'PASS: extra project file validates and renders with ' +
          result.repairs +
          ' identical geometry repairs.',
      );
    }
    await action('view-split');
    if ((await editor.locator('#project-sidebar').isHidden()))
      await action('toggle-project-sidebar');
    await editor.locator('.sun-settings summary').click();
    const compass = editor.locator('.sun-compass');
    await compass.waitFor({ state: 'visible' });
    const compassBox = await compass.boundingBox();
    await page.mouse.click(compassBox.x + compassBox.width * 0.85, compassBox.y + compassBox.height / 2);
    assert.equal((await model()).north_angle, 90);
    await action('undo');
    assert.equal((await model()).north_angle, undefined);
    await action('redo');
    assert.equal((await model()).north_angle, 90);
    await editor.evaluate((e) => {
      e.hass = {
        ...e._hass,
        states: {
          ...e._hass.states,
          'sun.sun': { state: 'above_horizon', attributes: { azimuth: 0, elevation: 35 } },
        },
      };
    });
    const sunDirection = () => editor.evaluate((e) => {
      const sun = e.viewer.sunlight;
      return sun.position.clone().sub(sun.target.position).normalize().toArray();
    });
    const liveDirection = await sunDirection();
    assert.ok(liveDirection[0] > 0.8 && Math.abs(liveDirection[2]) < 0.001);
    await editor.locator('.sun-preview').check();
    const previewTime = editor.locator('#sun-time');
    await previewTime.evaluate((el) => {
      el.value = '480';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const morningDirection = await sunDirection();
    await previewTime.evaluate((el) => {
      el.value = '960';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const afternoonDirection = await sunDirection();
    assert.ok(morningDirection[2] > 0.7 && afternoonDirection[2] < -0.7);
    assert.equal(await previewTime.getAttribute('aria-valuetext'), '16:00');
    await editor.locator('.sun-settings summary').click();
    await compass.waitFor({ state: 'hidden' });
    assert.deepEqual(await sunDirection(), liveDirection);
    await action('apply');
    await page.waitForFunction(() => !window.testEditor.busy);
    assert.equal(await editor.evaluate(async (e) => {
      const snapshot = await e._hass.callWS({ type: 'dimensional_home/get', project_id: e.projectId });
      return snapshot.model.north_angle;
    }), 90);
    console.log('PASS: compass placement, undo and redo, live sun alignment, time preview and published bearing.');

    // Start views: an administrator saves the camera a dashboard opens with.
    const startViewCard = (id, admin, config = {}) =>
      page.evaluate(
        async ({ id, admin, config, route, version }) => {
          const { loadDemo } = await import(`${route}display-card.js`);
          const model = await loadDemo();
          const server = (window.startViewServer ??= { views: {}, messages: [], fail: false });
          const card = document.createElement('dimensional-home-card');
          card.id = id;
          card.setConfig({
            project_id: 'start-view',
            default_view: 'house',
            height: 560,
            effects: { transition: 'none', quality: 'low' },
            ...config,
          });
          card.hass = {
            ...window.hass,
            user: { is_admin: admin },
            connection: { subscribeMessage: async () => () => {} },
            callWS: async (msg) => {
              server.messages.push(structuredClone(msg));
              if (msg.type === 'dimensional_home/get')
                return structuredClone({
                  model,
                  revision: 1,
                  project_id: 'start-view',
                  project_revision: 1,
                  version,
                  views: server.views,
                });
              if (msg.type === 'dimensional_home/save_view') {
                if (server.fail) throw Error('Storage failed');
                if (msg.camera) server.views[msg.view] = structuredClone(msg.camera);
                else delete server.views[msg.view];
                return structuredClone({ project_id: msg.project_id, views: server.views });
              }
              throw Error(msg.type);
            },
          };
          document.body.append(card);
        },
        { id, admin, config, route, version: VERSION },
      );
    const startViewReady = (id) =>
      page.waitForFunction((id) => {
        const c = document.getElementById(id)?.core;
        return c?.viewer && c.$('.loading').hidden && !c.viewer.transition && !c.viewer.areaMotion;
      }, id);
    const cameraState = (id) =>
      page.evaluate((id) => {
        const c = document.getElementById(id).core,
          v = c.viewer;
        const offset = v.camera.position.clone().sub(v.controls.target),
          distance = offset.length(),
          direction = offset.clone().normalize();
        const fit = v.cameraFit(direction.clone()).distance;
        return {
          floorId: c.floorId,
          target: v.controls.target.toArray(),
          direction: direction.toArray(),
          distance,
          fit,
          zoom: distance / fit,
          viewport: v.viewSize,
        };
      }, id);
    const unit = (v) => v.map((x) => x / Math.hypot(...v));
    const near = (a, b, tolerance = 0.01) =>
      Array.isArray(a)
        ? a.length === b.length && a.every((x, i) => Math.abs(x - b[i]) < tolerance)
        : Math.abs(a - b) < tolerance;
    const assertView = (state, view, what) =>
      assert.ok(
        near(state.direction, view.direction) &&
          near(state.target, view.target) &&
          near(state.zoom, view.zoom, 0.01 * Math.max(1, view.zoom)),
        what + ': camera ' + JSON.stringify(state) + ' does not follow ' + JSON.stringify(view),
      );
    const moveCamera = (id, angle, scale, shift) =>
      page.evaluate(
        ({ id, angle, scale, shift }) => {
          const v = document.getElementById(id).core.viewer;
          const offset = v.camera.position.clone().sub(v.controls.target);
          offset.applyAxisAngle(v.camera.up.clone().set(0, 1, 0), angle).multiplyScalar(scale);
          v.controls.target.x += shift[0];
          v.controls.target.z += shift[1];
          v.camera.position.copy(v.controls.target).add(offset);
          v.controls.update();
          const direction = offset.clone().normalize();
          return {
            target: v.controls.target.toArray(),
            direction: direction.toArray(),
            zoom: offset.length() / v.cameraFit(direction).distance,
          };
        },
        { id, angle, scale, shift },
      );
    const svMessages = () =>
      page.evaluate(() =>
        window.startViewServer.messages.filter((m) => m.type === 'dimensional_home/save_view'),
      );
    const houseDefault = unit([0.74, 0.72, 1]),
      floorDefault = unit([0.74, 1.2, 1]);

    await startViewCard('sv-admin', true);
    await startViewReady('sv-admin');
    const adminCard = page.locator('#sv-admin dimensional-home-card-core');
    const saveView = adminCard.locator('[data-action="save-view"]'),
      clearView = adminCard.locator('[data-action="clear-view"]');
    assert.equal(await saveView.isVisible(), true, 'An administrator sees Save as start view.');
    assert.equal(await clearView.isVisible(), false, 'No saved view yet, so no automatic-view button.');
    const automatic = await cameraState('sv-admin');
    assert.ok(near(automatic.direction, houseDefault), 'Automatic house view: ' + JSON.stringify(automatic));
    const moved = await moveCamera('sv-admin', 0.9, 0.8, [1.2, -0.8]);
    await saveView.click();
    await page.waitForFunction(
      () => window.startViewServer.messages.some((m) => m.type === 'dimensional_home/save_view'),
    );
    const [saveMessage] = await svMessages();
    assert.equal(saveMessage.project_id, 'start-view', JSON.stringify(saveMessage));
    assert.equal(saveMessage.view, 'house', JSON.stringify(saveMessage));
    assert.deepEqual(Object.keys(saveMessage.camera).sort(), ['direction', 'target', 'zoom']);
    assert.ok(
      near(saveMessage.camera.target, moved.target) &&
        near(saveMessage.camera.direction, moved.direction) &&
        near(saveMessage.camera.zoom, moved.zoom),
      'Saved camera ' + JSON.stringify(saveMessage.camera) + ' differs from ' + JSON.stringify(moved),
    );
    await adminCard.locator('.view-status').filter({ hasText: 'Start view saved.' }).waitFor();
    await clearView.waitFor();
    const savedHouse = saveMessage.camera;
    // A resize frames the saved view again for the new size.
    await page.setViewportSize({ width: 1000, height: 820 });
    await page.waitForFunction(
      (width) => document.getElementById('sv-admin').core.viewer.viewSize.width !== width,
      automatic.viewport.width,
    );
    assertView(await cameraState('sv-admin'), savedHouse, 'After a resize');
    await page.setViewportSize({ width: 1480, height: 900 });
    await page.waitForFunction(
      (width) => document.getElementById('sv-admin').core.viewer.viewSize.width === width,
      automatic.viewport.width,
    );
    assertView(await cameraState('sv-admin'), savedHouse, 'After resizing back');
    // Reset view and a floor round trip return to the saved view.
    await moveCamera('sv-admin', -0.5, 1.2, [0.5, 0.5]);
    await adminCard.locator('[data-action="reset"]').click();
    assertView(await cameraState('sv-admin'), savedHouse, 'After Reset view');
    await adminCard.locator('.floor-button[data-floor="ground"]').click();
    await startViewReady('sv-admin');
    const groundAutomatic = await cameraState('sv-admin');
    assert.ok(
      groundAutomatic.floorId === 'ground' && near(groundAutomatic.direction, floorDefault),
      'A floor without a saved view frames automatically: ' + JSON.stringify(groundAutomatic),
    );
    assert.equal(await clearView.isVisible(), false, 'The ground floor has no saved view.');
    await adminCard.locator('.floor-button[data-floor="house"]').click();
    await startViewReady('sv-admin');
    assertView(await cameraState('sv-admin'), savedHouse, 'Back on the house');
    // German labels, set through the dashboard card configuration.
    await page.locator('#sv-admin').evaluate((card) => card.setConfig({ ...card.config, language: 'de' }));
    assert.equal(await saveView.getAttribute('title'), 'Als Startansicht speichern');
    assert.equal(await clearView.getAttribute('title'), 'Automatische Ansicht verwenden');
    await page.locator('#sv-admin').evaluate((card) => card.setConfig({ ...card.config, language: 'en' }));
    assert.equal(await clearView.isVisible(), true, 'The saved view survives a card reconfiguration.');
    // Clearing returns to the automatic framing.
    await clearView.click();
    await page.waitForFunction(() => window.startViewServer.messages.filter((m) => m.type === 'dimensional_home/save_view').length === 2);
    const clearMessage = (await svMessages())[1];
    assert.deepEqual(
      { view: clearMessage.view, camera: clearMessage.camera, project_id: clearMessage.project_id },
      { view: 'house', camera: null, project_id: 'start-view' },
    );
    await adminCard.locator('.view-status').filter({ hasText: 'Automatic start view restored.' }).waitFor();
    await clearView.waitFor({ state: 'hidden' });
    await startViewReady('sv-admin');
    const cleared = await cameraState('sv-admin');
    assert.ok(near(cleared.direction, houseDefault), 'Automatic again after clearing: ' + JSON.stringify(cleared));
    assert.deepEqual(await page.evaluate(() => window.startViewServer.views), {});
    // A floor view, then a failing save keeps the saved views and explains.
    await adminCard.locator('.floor-button[data-floor="ground"]').click();
    await startViewReady('sv-admin');
    await moveCamera('sv-admin', 0.6, 0.9, [0.4, 0.2]);
    await saveView.click();
    await clearView.waitFor();
    const savedGround = (await svMessages())[2];
    assert.equal(savedGround.view, 'ground', JSON.stringify(savedGround));
    await page.evaluate(() => (window.startViewServer.fail = true));
    await saveView.click();
    await adminCard.locator('.banner').filter({ hasText: 'The start view could not be saved.' }).waitFor();
    await page.evaluate(() => (window.startViewServer.fail = false));
    assert.deepEqual(Object.keys(await page.evaluate(() => window.startViewServer.views)), ['ground']);
    await page.locator('#sv-admin').evaluate((card) => card.remove());

    // Everyone else opens with the saved views and cannot change them.
    const craftedHouse = {
      target: [automatic.target[0] + 1, automatic.target[1], automatic.target[2] - 0.5],
      direction: unit([-0.6, 0.7, 0.5]),
      zoom: 1.3,
    };
    await page.evaluate((view) => (window.startViewServer.views.house = view), craftedHouse);
    await startViewCard('sv-viewer', false);
    await startViewReady('sv-viewer');
    const viewerCard = page.locator('#sv-viewer dimensional-home-card-core');
    assertView(await cameraState('sv-viewer'), craftedHouse, 'Opening with a saved house view');
    assert.equal(await viewerCard.locator('[data-action="save-view"]').isVisible(), false, 'Not for non-administrators.');
    assert.equal(await viewerCard.locator('[data-action="clear-view"]').isVisible(), false, 'Not for non-administrators.');
    await viewerCard.locator('.floor-button[data-floor="ground"]').click();
    await startViewReady('sv-viewer');
    assertView(await cameraState('sv-viewer'), savedGround.camera, 'Switching to the saved floor view');
    await page.locator('#sv-viewer').evaluate((card) =>
      card.setConfig({ ...card.config, default_view: 'floor', default_floor: 'upper' }),
    );
    await startViewReady('sv-viewer');
    const upper = await cameraState('sv-viewer');
    assert.ok(
      upper.floorId === 'upper' && near(upper.direction, floorDefault),
      'default_floor chooses the view, which has no saved camera: ' + JSON.stringify(upper),
    );
    await page.locator('#sv-viewer').evaluate((card) => {
      card.hass = { ...card._hass, user: { is_admin: true } };
    });
    await viewerCard.locator('[data-action="save-view"]').waitFor();
    await page.locator('#sv-viewer').evaluate((card) => card.remove());
    // The editor's 3D view always frames its floor automatically.
    const editorDirection = await page.evaluate((view) => {
      const v = window.testEditor.viewer;
      if (!v) return null;
      const before = v.savedViews;
      v.savedViews = { house: view, [v.floorId]: view };
      v.resetCamera();
      const direction = v.camera.position.clone().sub(v.controls.target).normalize().toArray();
      v.savedViews = before;
      v.resetCamera();
      return direction;
    }, craftedHouse);
    assert.ok(
      editorDirection && !near(editorDirection, craftedHouse.direction, 0.05),
      'The editor ignores saved views: ' + JSON.stringify(editorDirection),
    );
    assert.equal(
      await page
        .locator('dimensional-home-card')
        .first()
        .evaluate((c) => c.core?.$?.('[data-action="save-view"]')?.hidden ?? 'no card'),
      false,
      'The main dashboard card (administrator, saved house) offers Save as start view.',
    );
    console.log('PASS: start views saved and cleared by administrators, payload, resize, reset, floor switches, default floor, German labels, failure banner, non-administrators and the editor.');

    // A dashboard left open across an update asks for a page reload.
    const updateNotice = await page.evaluate(async (route) => {
      const { loadDemo } = await import(`${route}display-card.js`);
      const model = await loadDemo();
      const card = document.createElement('dimensional-home-card');
      card.setConfig({ project_id: 'update-check', effects: { transition: 'none', quality: 'low' } });
      card.hass = {
        ...window.hass,
        connection: { subscribeMessage: async () => () => {} },
        callWS: async (msg) =>
          msg.type === 'dimensional_home/get'
            ? { model, revision: 1, project_id: 'update-check', project_revision: 1, version: '0.0.0' }
            : window.hass.callWS(msg),
      };
      document.body.append(card);
      const deadline = Date.now() + 30000;
      while (!card.shadowRoot.querySelector('.update-notice') && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 100));
      const text = card.shadowRoot.querySelector('.update-notice')?.textContent || '';
      card.remove();
      return text;
    }, route);
    assert.match(updateNotice, /Reload this page/);
    assert.equal(
      await page.locator('dimensional-home-card').first().evaluate((c) => !!c.shadowRoot.querySelector('.update-notice')),
      false,
    );
    console.log('PASS: update notice when the server runs a newer version.');
    {
      // A raised room floor: the room's floor and the furniture in it rise in
      // 3D, the plan tags the room with its height, and undo lowers it again.
      const setup = await page.evaluate(() => {
        const ed = window.testEditor,
          room = ed.floor.rooms.find((r) => r.material !== 'stairs' && !r.elevation);
        if (!room) return null;
        const [x, z, w, d] = room.rect;
        const center = room.polygon
          ? room.polygon.reduce((s, p) => [s[0] + p[0] / room.polygon.length, s[1] + p[1] / room.polygon.length], [0, 0])
          : [x + w / 2, z + d / 2];
        ed.edit((floor) =>
          floor.furniture.push({ id: 'height-test-table', kind: 'table', position: center, size: [0.6, 0.6], rotation: 0 }),
        );
        ed.pickItem('rooms', ed.floor.rooms.find((r) => r.id === room.id));
        return { floorId: ed.floor.id, roomId: room.id };
      });
      assert.ok(setup, 'a room to raise');
      const heights = () =>
        page.evaluate(({ floorId, roomId }) => {
          const scene = window.testEditor.viewer?.scene,
            floor = scene?.getObjectByName('room_' + floorId + '_' + roomId),
            table = scene?.getObjectByName('furniture_' + floorId + '_height-test-table');
          if (!floor || !table) return null;
          floor.updateMatrixWorld(true);
          floor.geometry.computeBoundingBox();
          const top = floor.geometry.boundingBox.clone().applyMatrix4(floor.matrixWorld).max.y;
          return [top, table.getWorldPosition(table.position.clone()).y];
        }, setup);
      await page.waitForFunction(() => !window.testEditor.busy && window.testEditor.viewer);
      await page.waitForFunction(
        (args) => !!window.testEditor.viewer?.scene.getObjectByName('furniture_' + args.floorId + '_height-test-table'),
        setup,
      );
      const before = await heights();
      assert.ok(before, 'the room floor and the table are in the 3D view');
      const input = editor.locator('.inspector [data-field="elevation"]');
      assert.equal(await input.isEnabled(), true, 'the floor height field can be edited');
      await input.fill('0.45');
      await input.press('Tab');
      await page.waitForFunction(
        ({ floorId, roomId }) =>
          window.testEditor.session.model.floors
            .find((f) => f.id === floorId)
            .rooms.find((r) => r.id === roomId).elevation === 0.45,
        setup,
      );
      await page.waitForFunction(
        ({ floorId, roomId, top }) => {
          const floor = window.testEditor.viewer?.scene.getObjectByName('room_' + floorId + '_' + roomId);
          if (!floor) return false;
          floor.updateMatrixWorld(true);
          floor.geometry.computeBoundingBox();
          return floor.geometry.boundingBox.clone().applyMatrix4(floor.matrixWorld).max.y > top + 0.4;
        },
        { ...setup, top: before[0] },
      );
      const raised = await heights();
      assert.ok(Math.abs(raised[0] - before[0] - 0.45) < 0.002, 'the floor rose by 0.45 m: ' + raised + ' / ' + before);
      assert.ok(Math.abs(raised[1] - before[1] - 0.45) < 0.002, 'the table rose with it: ' + raised + ' / ' + before);
      await editor.locator('svg.plan .room-height').first().waitFor();
      assert.deepEqual(await editor.locator('svg.plan .room-height').allTextContents(), ['+0.45 m']);
      await action('undo');
      await page.waitForFunction(
        ({ floorId, roomId }) =>
          !('elevation' in
            window.testEditor.session.model.floors.find((f) => f.id === floorId).rooms.find((r) => r.id === roomId)),
        setup,
      );
      assert.equal(await editor.locator('svg.plan .room-height').count(), 0, 'undo removes the height tag');
      await page.waitForFunction(
        ({ floorId, roomId, top }) => {
          const floor = window.testEditor.viewer?.scene.getObjectByName('room_' + floorId + '_' + roomId);
          if (!floor) return false;
          floor.updateMatrixWorld(true);
          floor.geometry.computeBoundingBox();
          return Math.abs(floor.geometry.boundingBox.clone().applyMatrix4(floor.matrixWorld).max.y - top) < 0.002;
        },
        { ...setup, top: before[0] },
      );
      await action('undo');
      await page.waitForFunction(
        () => !window.testEditor.session.model.floors.some((f) => f.furniture.some((i) => i.id === 'height-test-table')),
      );
      console.log('PASS: raised room floor in the editor, the 3D view and the plan, and undo.');
    }

    // Floor view: a room left out of a storey's inside view, chosen in the
    // editor and changed per device with the card's Rooms list.
    {
      await page.evaluate(() => (window.floorViewSession = window.testEditor.session));
      await action('new-project');
      await action('start-demo');
      await page.waitForFunction(
        () =>
          !window.testEditor.busy &&
          window.testEditor.session !== window.floorViewSession &&
          window.testEditor.session.model.floors.some((floor) => floor.id === 'ground'),
      );
      if ((await floor()).id !== 'ground')
        await page.evaluate(() => window.testEditor.chooseFloor('ground'));
      await page.waitForFunction(() => window.testEditor.floor.rooms.some((room) => room.id === 'kitchen'));
      if (await editor.locator('#properties-sidebar').isHidden())
        await action('toggle-properties-sidebar');
      await page.evaluate(() => window.testEditor.pickItem('rooms', null));
      const kitchenBox = editor.locator('.inspector [data-floor-view="room:kitchen"]');
      assert.equal(await kitchenBox.isChecked(), true);
      await kitchenBox.uncheck();
      await page.waitForFunction(
        () => window.testEditor.floor.rooms.find((room) => room.id === 'kitchen').hide_in_floor_view === true,
      );
      await editor.locator('svg.plan .room.floor-view-hidden').waitFor();
      assert.equal(await editor.locator('.inspector [data-floor-view="room:kitchen"]').isChecked(), false);
      await editor.locator('.inspector [data-action="floor-view-show-all"]').waitFor();
      // Furniture, stairs and walls fold away under Objects, which stays open after an edit.
      const objectsFold = editor.locator('.inspector .floor-view-objects');
      assert.equal(await objectsFold.getAttribute('open'), null);
      assert.equal(await editor.locator('.inspector [data-floor-view="furniture:kitchen-fridge"]').isVisible(), false);
      await objectsFold.locator('summary').click();
      const stairId = await page.evaluate(() => window.testEditor.floor.stairs[0].id);
      await editor.locator(`.inspector [data-floor-view="stair:${stairId}"]`).uncheck();
      await page.waitForFunction(
        (id) => window.testEditor.floor.stairs.find((stair) => stair.id === id).hide_in_floor_view === true,
        stairId,
      );
      await editor.locator('.inspector .floor-view-objects[open] .floor-view-hidden').filter({ hasText: '1 hidden' }).waitFor();
      // The editor's own 3D view keeps showing the room.
      assert.notEqual(
        await page.evaluate(() => {
          const object = window.testEditor.viewer?.scene.getObjectByName('room_ground_kitchen');
          if (!object) return 'no 3D view';
          for (let node = object; node; node = node.parent) if (!node.visible) return false;
          return true;
        }),
        false,
      );
      await page.evaluate(() => {
        window.floorViewModel = structuredClone(window.testEditor.session.model);
        localStorage.removeItem('dimensional-home-floor-view:floor-view:ground');
      });
      const addFloorViewCard = () =>
        page.evaluate((version) => {
          const model = window.floorViewModel,
            card = document.createElement('dimensional-home-card');
          card.id = 'fv-card';
          card.setConfig({
            project_id: 'floor-view',
            default_view: 'floor',
            default_floor: 'ground',
            height: 560,
            effects: { transition: 'none', quality: 'low' },
          });
          card.hass = {
            ...window.hass,
            connection: { subscribeMessage: async () => () => {} },
            callWS: async (msg) => {
              if (msg.type === 'dimensional_home/get')
                return structuredClone({ model, revision: 1, project_id: 'floor-view', project_revision: 1, version });
              throw Error(msg.type);
            },
          };
          document.body.append(card);
        }, VERSION);
      const floorViewReady = (floorId) =>
        page.waitForFunction((floorId) => {
          const c = document.getElementById('fv-card')?.core;
          return c?.viewer && c.$('.loading').hidden && !c.viewer.transition && c.viewer.floorId === floorId;
        }, floorId);
      const shownInCard = () =>
        page.evaluate(() => {
          const viewer = document.getElementById('fv-card').core.viewer,
            shown = (name) => {
              const object = viewer.scene.getObjectByName(name);
              if (!object) return 'missing ' + name;
              for (let node = object; node; node = node.parent) if (!node.visible) return false;
              return true;
            };
          return {
            kitchen: shown('room_ground_kitchen'),
            fridge: shown('furniture_ground_kitchen-fridge'),
            dining: shown('room_ground_dining'),
          };
        });
      await addFloorViewCard();
      await floorViewReady('ground');
      const fvCard = page.locator('#fv-card dimensional-home-card-core');
      assert.deepEqual(await shownInCard(), { kitchen: false, fridge: false, dining: true }, 'Inside view without the Kitchen');
      assert.equal(await fvCard.locator('.room-label[data-room="kitchen"]').count(), 0);
      assert.equal(await fvCard.locator('.area-bar button').filter({ hasText: 'Kitchen' }).count(), 0);
      const roomsButton = fvCard.locator('.floor-rooms-button');
      const listed = await page.evaluate(() => {
        const ground = window.floorViewModel.floors.find((f) => f.id === 'ground'),
          areas = new Set([...(ground.areas || []), ...(ground.site?.surfaces || [])].map((a) => a.id));
        return ground.rooms.filter((room) => room.material !== 'stairs').length + areas.size;
      });
      assert.equal(await roomsButton.locator('.floor-rooms-count').textContent(), listed - 1 + '/' + listed);
      // The whole house view still shows the house, Kitchen included.
      await fvCard.locator('.floor-button[data-floor="house"]').click();
      await floorViewReady('house');
      assert.equal(await roomsButton.isVisible(), false);
      assert.deepEqual(await shownInCard(), { kitchen: true, fridge: true, dining: true }, 'House view');
      await fvCard.locator('.floor-button[data-floor="ground"]').click();
      await floorViewReady('ground');
      assert.deepEqual(await shownInCard(), { kitchen: false, fridge: false, dining: true }, 'Inside again');
      // The Rooms list shows it again on this device.
      await roomsButton.click();
      const cardKitchen = fvCard.locator('[data-floor-view-item="room:kitchen"]');
      await cardKitchen.waitFor();
      await page.waitForFunction(() =>
        document.getElementById('fv-card').core.shadowRoot.activeElement?.matches('[data-floor-view-item]'),
      );
      assert.equal(await roomsButton.getAttribute('aria-expanded'), 'true');
      assert.equal(await cardKitchen.isChecked(), false);
      await cardKitchen.check();
      await page.waitForFunction(() => {
        const object = document.getElementById('fv-card').core.viewer.scene.getObjectByName('room_ground_kitchen');
        for (let node = object; node; node = node.parent) if (!node.visible) return false;
        return true;
      });
      assert.deepEqual(await shownInCard(), { kitchen: true, fridge: true, dining: true }, 'Shown from the Rooms list');
      await fvCard.locator('.room-label[data-room="kitchen"]').waitFor({ state: 'attached' });
      assert.equal(
        await page.evaluate(() => localStorage.getItem('dimensional-home-floor-view:floor-view:ground')),
        '{"room:kitchen":true}',
      );
      await fvCard.locator('[data-action="floor-view-reset"]').waitFor();
      // Chairs and walls stay out of the list; an object the editor hides is listed.
      assert.equal(await fvCard.locator('[data-floor-view-item="furniture:kitchen-fridge"]').count(), 0);
      await fvCard.locator('.floor-rooms-subhead').filter({ hasText: 'Hidden objects' }).waitFor();
      const cardStair = fvCard.locator(`[data-floor-view-item="stair:${stairId}"]`);
      const stairShown = (shown) =>
        page.waitForFunction(
          ([id, shown]) => {
            let object = document.getElementById('fv-card').core.viewer.scene.getObjectByName('stair_ground_' + id),
              visible = !!object;
            for (; object; object = object.parent) if (!object.visible) visible = false;
            return visible === shown;
          },
          [stairId, shown],
        );
      assert.equal(await cardStair.isChecked(), false);
      await stairShown(false);
      await cardStair.check();
      await stairShown(true);
      await cardStair.uncheck();
      await stairShown(false);
      assert.equal(await cardStair.count(), 1, 'stays listed after a change');
      // Escape closes only the list and returns to the button.
      await page.keyboard.press('Escape');
      await page.waitForFunction(() =>
        document.getElementById('fv-card').core.shadowRoot.activeElement?.matches('.floor-rooms-button'),
      );
      assert.equal(await cardKitchen.count(), 0);
      assert.equal(await roomsButton.getAttribute('aria-expanded'), 'false');
      // The choice survives a reload of the card.
      await page.locator('#fv-card').evaluate((card) => card.remove());
      await addFloorViewCard();
      await floorViewReady('ground');
      assert.deepEqual(await shownInCard(), { kitchen: true, fridge: true, dining: true }, 'After a reload');
      assert.equal(await roomsButton.locator('.floor-rooms-count').isHidden(), true);
      await page.locator('#fv-card').evaluate((card) => card.setConfig({ ...card.config, language: 'de' }));
      await roomsButton.filter({ hasText: 'Räume' }).waitFor();
      // Reset returns to the setting saved in the editor.
      await roomsButton.click();
      await fvCard.locator('.drawer h2').filter({ hasText: 'Räume' }).waitFor();
      await fvCard.locator('[data-action="floor-view-reset"]').click();
      await page.waitForFunction(
        () => localStorage.getItem('dimensional-home-floor-view:floor-view:ground') === null,
      );
      assert.deepEqual(await shownInCard(), { kitchen: false, fridge: false, dining: true }, 'After Reset');
      assert.equal(await fvCard.locator('[data-floor-view-item="room:kitchen"]').isChecked(), false);
      await page.locator('#fv-card').evaluate((card) => card.remove());
      await action('undo');
      await action('undo');
      await page.waitForFunction(
        (id) =>
          window.testEditor.floor.rooms.find((room) => room.id === 'kitchen').hide_in_floor_view === undefined &&
          window.testEditor.floor.stairs.find((stair) => stair.id === id).hide_in_floor_view === undefined,
        stairId,
      );
      assert.equal(await editor.locator('svg.plan .room.floor-view-hidden').count(), 0);
      console.log('PASS: floor view choice in the editor, Objects fold, hidden room in the inside view only, short Rooms list per device, reload, Escape, German and Reset.');
    }

    // Covers: a stage in 3D, travel without a position, the overlay icon and
    // the stage buttons of the popup.
    {
      const coverId = 'cover.dh_test_living_shutter';
      await page.evaluate(
        async ({ route, coverId }) => {
          const { loadDemo } = await import(`${route}display-card.js`);
          const model = structuredClone(await loadDemo());
          model.floors[0].openings.find((o) => o.id === 'g-living-window').cover = coverId;
          window.coverCalls = [];
          const connection = { subscribeMessage: async () => () => {} };
          window.coverHass = (state, attributes = {}) => ({
            ...window.hass,
            user: { is_admin: true },
            states: {
              ...window.hass.states,
              [coverId]: {
                entity_id: coverId,
                state,
                attributes: {
                  friendly_name: 'Test shutter',
                  device_class: 'shutter',
                  supported_features: 15,
                  ...attributes,
                },
              },
            },
            connection,
            callWS: async (msg) =>
              msg.type === 'dimensional_home/get'
                ? structuredClone({ model, revision: 1, project_id: 'cover-check', project_revision: 1 })
                : window.hass.callWS(msg),
            callService: async (domain, service, data) =>
              window.coverCalls.push({ domain, service, data }),
          });
          const card = document.createElement('dimensional-home-card');
          card.id = 'cover-card';
          card.style.cssText = 'position:fixed;inset:0;z-index:20;height:100vh';
          card.setConfig({
            project_id: 'cover-check',
            default_view: 'floor',
            default_floor: 'ground',
            height: 800,
            effects: { transition: 'none', quality: 'low' },
          });
          card.hass = window.coverHass('open', { current_position: 25 });
          document.body.append(card);
        },
        { route, coverId },
      );
      await page.waitForFunction(() => {
        const c = document.getElementById('cover-card')?.core;
        return c?.viewer && c.$('.loading').hidden;
      });
      const coverPose = () =>
        page.evaluate((coverId) => {
          const core = document.getElementById('cover-card').core,
            actors = core.viewer.coverActors.filter((a) => a.entity === coverId),
            actor = actors[0],
            rail = actor.visual.group.getObjectByName('roller_bottom_rail_' + coverId);
          return {
            copies: actors.length,
            style: actor.style,
            value: actor.poseValue,
            values: actors.map((a) => a.poseValue),
            rail: rail.position.y,
            h: actor.h,
            slats: actor.visual.main.count,
          };
        }, coverId);
      await page.waitForFunction(
        (coverId) =>
          document
            .getElementById('cover-card')
            .core.viewer.coverActors.some((a) => a.entity === coverId && a.poseValue === 0.25),
        coverId,
      );
      const quarter = await coverPose();
      assert.equal(quarter.style, 'shutter');
      assert.ok(quarter.copies >= 2, 'The cutaway and the shell both draw the cover.');
      assert.deepEqual(new Set(quarter.values), new Set([0.25]), 'Every copy shows the same stage.');
      assert.ok(
        quarter.rail > quarter.h * 0.15 && quarter.rail < quarter.h * 0.3,
        'The bottom rail sits at a quarter open: ' + JSON.stringify(quarter),
      );
      assert.ok(quarter.slats > 3, 'The closed three quarters show their slats.');
      // The overlay icon shows the stage; the popup offers the stage buttons.
      const overlay = () =>
        page.evaluate(() => {
          const core = document.getElementById('cover-card').core,
            spot = [...core.shadowRoot.querySelectorAll('.hotspot')].find((el) =>
              el.title.startsWith('Test shutter'),
            );
          const motion = spot?.querySelector('.cover-motion');
          return {
            found: !!spot,
            path: spot?.querySelector('path').getAttribute('d'),
            motion: motion && !motion.hidden ? motion.dataset.direction : null,
            summary: core.$('[data-summary="covers"]')?.textContent,
          };
        });
      const quarterIcon = await overlay();
      assert.ok(quarterIcon.found, 'The cover has a hotspot on the ground floor.');
      assert.equal((quarterIcon.path.match(/h10/g) || []).length, 4, 'Slats down to three quarters: ' + quarterIcon.path);
      assert.equal(quarterIcon.motion, null);
      assert.match(quarterIcon.summary, /1 partly open/);
      // Closing without a position: the cover travels down at the estimated speed.
      await page.evaluate(() => {
        document.getElementById('cover-card').hass = window.coverHass('closing');
      });
      await page.waitForFunction(
        (coverId) =>
          document
            .getElementById('cover-card')
            .core.viewer.coverActors.some(
              (a) => a.entity === coverId && a.poseValue < 0.235 && a.poseValue > 0,
            ),
        coverId,
        { timeout: 20000 },
      );
      const closing = await coverPose();
      assert.ok(closing.rail < quarter.rail, 'The bottom rail moves down while closing.');
      await page.waitForFunction(() => {
        const core = document.getElementById('cover-card').core;
        return [...core.shadowRoot.querySelectorAll('.hotspot .cover-motion')].some(
          (el) => !el.hidden && el.dataset.direction === 'closing',
        );
      });
      assert.match((await overlay()).summary, /1 moving/);
      // Stage buttons set the position.
      await page.evaluate((coverId) => {
        const core = document.getElementById('cover-card').core;
        core._selectEntity(coverId, {});
      }, coverId);
      const stages = page.locator('#cover-card [data-cover-position]');
      assert.equal(await stages.count(), 5);
      assert.match(
        await page.locator('#cover-card .drawer [data-status]').textContent(),
        /Closing/,
      );
      await page.locator('#cover-card [data-cover-position="75"]').click();
      await page.waitForFunction(() => window.coverCalls.length > 0);
      assert.deepEqual(await page.evaluate(() => window.coverCalls.at(-1)), {
        domain: 'cover',
        service: 'set_cover_position',
        data: { entity_id: coverId, position: 75 },
      });
      await page.evaluate(() => document.getElementById('cover-card').remove());
      console.log('PASS: cover stages in 3D, travel without a position, overlay stage and direction, summary and stage buttons.');
    }

    // A small extra roof beside the house shapes only the walls under it, and a
    // wall can have its own height, capped by the roof over it.
    {
      await action('new-project');
      await action('start-demo');
      await page.waitForFunction(
        () =>
          !window.testEditor.busy &&
          window.testEditor.session.model.floors.some((f) => f.id === 'upper') &&
          window.testEditor.floor.rooms.length > 0,
      );
      await editor.locator('.floor-tab').nth(1).click();
      await page.waitForFunction(() => window.testEditor.floor.id === 'upper');
      if ((await editor.locator('.plan-view').isHidden())) await action('view-split');
      await page.evaluate(async (route) => {
        const THREE = await import(`${route}vendor/three.module.js`);
        // The top of a wall's own pieces, measured from its floor.
        window.wallTopOf = (wallId) => {
          const viewer = window.testEditor.viewer,
            floorId = window.testEditor.floor.id,
            root =
              viewer?.scene.getObjectByName('exterior_wall_' + floorId + '_' + wallId) ||
              viewer?.scene.getObjectByName('overview_wall_' + floorId + '_' + wallId);
          if (!root) return null;
          root.updateWorldMatrix(true, true);
          let top = -Infinity;
          for (const mesh of root.children)
            if (mesh.isMesh && mesh.name !== 'continuous_facade_finish')
              top = Math.max(top, new THREE.Box3().setFromObject(mesh).max.y);
          return top - viewer.floorGroups.get(floorId).getWorldPosition(new THREE.Vector3()).y;
        };
      }, route);
      const topNear = (wallId, expected) =>
        page.waitForFunction(
          ([wallId, expected]) => Math.abs((window.wallTopOf(wallId) ?? -9) - expected) < 0.005,
          [wallId, expected],
        );
      const houseTops = await page.evaluate(() =>
        ['u-north', 'u-east', 'u-south'].map((id) => window.wallTopOf(id)),
      );
      assert.ok(houseTops.every((top) => top > 2), JSON.stringify(houseTops));
      await action('roof-settings');
      await action('add-another-roof');
      await page.waitForFunction(() => window.testEditor.tool === 'roof-draw');
      // A free spot north of the house (0..11 x 0..8.5, roof overhang 0.5 m):
      // zoom the plan out until it shows the spot with a margin.
      await action('fit');
      const spot = [1, -2.5, 3, -1];
      const visible = () =>
        editor.locator('svg.plan').evaluate((svg) => {
          const r = svg.getBoundingClientRect(),
            m = svg.getScreenCTM().inverse(),
            a = new DOMPoint(r.left, r.top).matrixTransform(m),
            b = new DOMPoint(r.right, r.bottom).matrixTransform(m);
          return [a.x, a.y, b.x, b.y];
        });
      const shows = ([left, top, right, bottom]) =>
        spot[0] > left + 0.6 && spot[1] > top + 1 && spot[2] < right - 0.6 && spot[3] < bottom - 0.6;
      let view = await visible();
      for (let i = 0; i < 10 && !shows(view); i++) {
        const box = await editor.locator('svg.plan').boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.wheel(0, 100);
        await page.waitForFunction((before) => {
          const svg = window.testEditor.$('svg.plan'),
            r = svg.getBoundingClientRect(),
            a = new DOMPoint(r.left, r.top).matrixTransform(svg.getScreenCTM().inverse());
          return Math.abs(a.y - before) > 0.001;
        }, view[1]);
        view = await visible();
      }
      assert.ok(shows(view), 'The plan shows the ground north of the house: ' + view);
      const [x0, z0, x1, z1] = spot,
        middle = (z0 + z1) / 2;
      await planClick(x0, z0);
      await planClick(x1, z1);
      await page
        .waitForFunction(() => window.testEditor.floor.roofs?.length === 1, null, { timeout: 10000 })
        .catch(async () => {
          throw Error(
            'No extra roof: ' +
              (await page.evaluate(() =>
                JSON.stringify([window.testEditor.tool, window.testEditor.$('.status')?.textContent]),
              )),
          );
        });
      const shed = (await floor()).roofs[0];
      assert.equal(shed.edge_height, true);
      assert.deepEqual([shed.width, shed.depth], [x1 - x0, z1 - z0]);
      assert.equal(await page.evaluate(() => window.testEditor.selection.id), shed.id);
      assert.ok((await floor()).roof, 'the main roof stays');
      assert.equal(await editor.locator('.roof-plan').count(), 2);
      assert.equal(await editor.locator('.roof-plan.other-roof').count(), 1);
      // The 3D editor shows the selected roof only.
      await page.waitForFunction(
        (id) => {
          const scene = window.testEditor.viewer.scene;
          return (
            scene.getObjectByName('timber_overhanging_roof_' + id)?.visible === true &&
            scene.getObjectByName('timber_overhanging_roof')?.visible === false
          );
        },
        shed.id,
      );
      await editor.locator('[data-field=north_height]').fill('2.3');
      await editor.locator('[data-field=north_height]').press('Tab');
      await page.waitForFunction(() => window.testEditor.floor.roofs[0].north_height === 2.3);
      await action('tool-wall');
      await planClick(x0 + 0.25, middle);
      await planClick(x1 - 0.25, middle);
      await page.waitForFunction(() => window.testEditor.floor.walls.length === 12);
      const shedWall = (await floor()).walls.at(-1).id;
      await action('tool-select');
      // The wall under the small roof follows it; the house walls keep their tops.
      await topNear(shedWall, 2.16);
      for (const [i, id] of ['u-north', 'u-east', 'u-south'].entries()) await topNear(id, houseTops[i]);
      await planClick((x0 + x1) / 2, middle);
      await page.waitForFunction((id) => window.testEditor.selection?.id === id, shedWall);
      const wallHeight = editor.locator('[data-field=full_height]');
      assert.equal(await wallHeight.inputValue(), '');
      await wallHeight.fill('1.5');
      await wallHeight.press('Tab');
      await page.waitForFunction(() => window.testEditor.floor.walls.at(-1).full_height === 1.5);
      await topNear(shedWall, 1.5);
      const base = editor.locator('[data-field=elevation]');
      await base.fill('-1');
      await base.press('Tab');
      await topNear(shedWall, 0.5);
      await base.fill('0');
      await base.press('Tab');
      await topNear(shedWall, 1.5);
      // Never above the roof over it.
      await editor.locator('[data-field=full_height]').fill('3');
      await editor.locator('[data-field=full_height]').press('Tab');
      await page.waitForFunction(() => window.testEditor.floor.walls.at(-1).full_height === 3);
      await topNear(shedWall, 2.16);
      await editor.locator('[data-field=full_height]').fill('');
      await editor.locator('[data-field=full_height]').press('Tab');
      await page.waitForFunction(() => !('full_height' in window.testEditor.floor.walls.at(-1)));
      for (let i = 0; i < 10 && ((await floor()).roofs || (await floor()).walls.length > 11); i++)
        await action('undo');
      assert.equal((await floor()).roofs, undefined);
      assert.equal((await floor()).walls.length, 11);
      for (const [i, id] of ['u-north', 'u-east', 'u-south'].entries()) await topNear(id, houseTops[i]);
      console.log('PASS: an extra roof beside the house leaves the house walls whole, and wall heights.');
    }
    assert.deepEqual(errors, []);
    console.log(
      'PASS: freeform room drawing, shared wall measurements, wall elevation, opening-preserving wall splits, undo and redo, guided HA setup, two-floor draft recovery in a fresh editor, explicit publication, linked light control, duplicate import review, neutral editor and dashboard workflow, storage and project switching, 2D and 3D placement, roof editing, entity search, outdoor objects, weather, area focus, device gestures, phone layout, idle frame suspension, ruler snapping, furniture duplication, object heights and stacking on furniture, split-view drag and all-floor device search, bilingual controls, example card, explicit house selection, outside and inside floors, full exterior stair sizing, and overcast lighting.',
    );
  } finally {
    await browser.close();
  }
}

workflow()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => server.close());

# Dimensional Home

**Draw your home in 2D, see it in 3D, and control it from a Home Assistant dashboard.**

[![Release](https://img.shields.io/github/v/release/Unplanned4880/Dimensional-Home?color=41BDF5)](https://github.com/Unplanned4880/Dimensional-Home/releases)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz/docs/faq/custom_repositories/)
[![Home Assistant 2025.12+](https://img.shields.io/badge/Home%20Assistant-2025.12%2B-41BDF5.svg)](https://www.home-assistant.io/)
[![Validate](https://github.com/Unplanned4880/Dimensional-Home/actions/workflows/validate.yml/badge.svg)](https://github.com/Unplanned4880/Dimensional-Home/actions/workflows/validate.yml)
[![License: PolyForm Noncommercial](https://img.shields.io/badge/License-PolyForm%20Noncommercial-orange.svg)](LICENSE)

![The dashboard card at dusk: the ground floor of the fictional demo house with lights on](https://github.com/Unplanned4880/Dimensional-Home/raw/main/docs/images/dashboard-evening.png)

Dimensional Home is a local Home Assistant integration. A sidebar editor lets you trace a floor plan, place rooms, doors, windows, roofs, furniture and devices. A dashboard card shows the house live in 3D: lights glow, covers move, doors and windows show their state, and the weather and sun follow Home Assistant.

## Features

- **Editor**: measured 2D plan with freeform rooms, shared walls, wall elevations, roofs, stairs and outdoor objects, plus a live 3D preview side by side.
- **Floor-plan tracing**: calibrate a PNG, JPEG or WebP underlay and snap to it.
- **Setup from Home Assistant**: turn your floors, areas and devices into rooms and placed devices.
- **Dashboard card**: multi-floor 3D view with tap and hold actions, device search, interior and exterior views, weather, sun path, heating and alarm effects.
- **Safe editing**: drafts are autosaved in Home Assistant, protected against conflicting edits, and published only when you press **Save**. The previous save can be restored.
- **Local and private**: no cloud, no telemetry. Projects stay in Home Assistant's storage.
- English and German interface.

| The whole house | Upper floor |
| --- | --- |
| ![The demo house from outside with its garden, terrace and solar roof](https://github.com/Unplanned4880/Dimensional-Home/raw/main/docs/images/dashboard-house.png) | ![The upper floor at dusk with bedroom, bathroom and office lights](https://github.com/Unplanned4880/Dimensional-Home/raw/main/docs/images/dashboard-upstairs.png) |

![The editor with the 2D floor plan and the live 3D preview side by side](https://github.com/Unplanned4880/Dimensional-Home/raw/main/docs/images/editor.png)

## Requirements

- Home Assistant 2025.12 or later
- A browser with WebGL

## Installation

### With HACS (recommended)

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=Unplanned4880&repository=Dimensional-Home&category=integration)

Use the button above, or add the repository by hand:

1. In Home Assistant, open **HACS**, select the menu (⋮) in the top right, and choose **Custom repositories**.
2. Enter `https://github.com/Unplanned4880/Dimensional-Home`, choose the type **Integration**, and select **Add**.
3. Search HACS for **Dimensional Home**, open it, and select **Download**.
4. Restart Home Assistant.

HACS shows new versions as updates. Restart Home Assistant after each update and reload open browser tabs.

### Manual

1. Download `dimensional-home-<version>-install.zip` from the latest release on the [Releases page](https://github.com/Unplanned4880/Dimensional-Home/releases).
2. Extract it and copy `custom_components/dimensional_home` into your Home Assistant configuration directory, so that `custom_components/dimensional_home/manifest.json` exists.
3. Restart Home Assistant.

To update manually, replace the `custom_components/dimensional_home` directory with the one from the new release and restart Home Assistant. Your projects are stored in Home Assistant and are kept.

### Set up

[![Open your Home Assistant instance and start setting up Dimensional Home.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=dimensional_home)

1. Use the button above, or open **Settings → Devices & services → Add integration** and select **Dimensional Home**.
2. Open **Dimensional Home** in the sidebar. Open the fictional demo, start a blank plan, or review rooms from this Home Assistant installation. Use **Preview**, then **Save** to update the dashboard.
3. Add **Dimensional Home** from the dashboard card picker. For a full-width dashboard, set the view type to **Panel (single card)**.

   ```yaml
   type: custom:dimensional-home-card
   ```

Enable **Find a device** in the visual card settings to search linked devices across floors and jump to their location.

New cards show the fictional example. In the visual card editor, choose a saved **House** for each card. Choose the starting floor, default **Inside** or **Outside** view, label sizes, optional sidebar tools, and device gestures. On an opened floor, switch between its exterior shell and its interior cutaway. **Rooms** shows or hides rooms and areas of the inside view on this screen only. Under **Hidden objects** it lists the furniture, stairs and walls the editor leaves out, so a screen can show them again; **Reset to the saved setting** goes back to the editor's choice. Covers show their exact position and move while they open or close; their popup has stage buttons from 0 to 100 % and, for blinds, slat controls. The editor language can be English or German. Cards can follow that choice or use a fixed language. Without a choice, the card and editor follow your Home Assistant language. **Weather appearance** can follow Home Assistant or show clear skies, cloud cover, rain, or snow. Weather works without a weather station: the card uses your first working `weather.*` entity. Pick another one under **Weather entity**, so the 3D view matches the weather card you use. It shows rain, snow, hail, fog, thunderstorm flashes, clouds, and wind. Tap a light to toggle it and hold to open its details by default. **Shift+Enter** runs the hold action from the keyboard.

**Start view**: Home Assistant administrators can turn the 3D view to the angle they like and press **Save as start view** on the card. Each house has one start view for the whole-house view and one per floor. Every dashboard showing that house opens there, and the reset button returns there. The view adapts to the screen size, so phones and wall tablets show the same framing. **Use automatic view** removes the saved view. Saving a start view does not create a new house revision.

## Move a house to another Home Assistant

Export each project from the editor. Install **Dimensional Home** on the other Home Assistant, import each JSON, and use **Save** after reviewing the preview. Imports preserve room names, geometry, and entity IDs. Add the dashboard card and select the imported house.

## Start a project

- **Open fictional demo** opens a house with sample geometry and furniture. Explore it without linking devices.
- **Start with a blank project** opens an empty plan with the room tool selected.
- **Use Home Assistant floors and areas** starts a review of rooms and optionally places selected devices linked to the current Home Assistant installation. The setup starts with device linking off.

## Use the editor

- **Measure** shows the distance between two points and snaps to nearby wall corners. **Duplicate** copies selected furniture with its size and finish. Use Ctrl+D or Command+D when the editor has focus.
- **Structure** includes rooms, walls, doors, windows, stairs, and roof tools. For an irregular room, choose **Room → Freeform**, click the corners, and finish at the first corner or press **Finish polygon**. Adjacent rooms reuse the wall where their edges meet.
- The tool bar holds the everyday tools. Use **More tools** to browse or search for any tool by name or category. The search also finds furniture and room sets, for example "chair" or "Stuhl". Pick a result to place it, or choose **Show all in the catalog**. Use the arrow keys to move between search results and **Enter** to choose one.
- **Properties** looks the same for every object: the type and name at the top, then **Name & Home Assistant**, **Size & position**, **Look**, the object's own settings and **On the dashboard**, with **Delete** at the bottom. Sizes and positions are always in the same order, and every value shows its unit.
- Keyboard: **V** Select, **H** Pan, **R** Room, **W** Wall, **D** Door, **N** Window, **M** Measure. **Delete** removes the selection, **Ctrl+Z** and **Ctrl+Y** undo and redo, **Ctrl+S** saves.
- **File** holds New project, Import and Export. **Home Assistant** holds the setup and **Review devices**.
- Switch to **Select** and drag the room floor in 2D to move it, including its contents. If a wall is shared, the adjacent room keeps its boundary and unassigned openings.
- Select a room and drag a corner or the middle of a side to resize it. Its walls, doors and windows follow, and neighbouring rooms keep their walls. Double-click a room or area to rename it.
- **Floor height** in a room's Properties raises or lowers its floor, from −1.5 to 3 m, for a step, a podium or a sunken living area. Furniture and devices in the room stand on it, and the plan shows the height under the room's name.
- Drag the yellow dot above a selected name to place that name on the dashboard, or turn off **Show name on the dashboard**.
- Each floor has a tab next to the plan. Give a floor a **Short name on the dashboard** and drag its round badge on the plan to place it in the dashboard's house view. **Delete floor** asks first and can be undone until you leave the editor.
- Open **Project → Sun path** and click a direction on the 2D compass or enter a north bearing. **Preview sun path** lets you try approximate daylight at different times. **Save** keeps the north bearing for the dashboard, which uses Home Assistant's sun position when available.
- **Wall base elevation** sets the bottom of a selected wall relative to the storey floor (−1.5 to 3 m). Enter −1 m to match a sunken room. Doors and windows move with the wall. An automatic wall still meets the storey or roof above it.
- **Wall height** gives a wall its own height, for a garden wall or a half-height wall. Leave it empty to follow the storey or the roof. **Cutaway height** is how high the wall stands in the dashboard's floor view.
- Select a wall to enter its length and angle from the starting point. Connected walls and the outlines of drawn rooms follow the edit. **Wall elevation** shows the wall from the front. Use the diagram or measured fields to position a door or window, or enter a split distance to divide the wall. A split moves each opening to its new segment with its existing entity links.
- Open **Floor plan image** to trace a PNG, JPEG, or WebP underlay. Pick two points on the image and enter their actual distance to calibrate it. Adjust position, rotation, and opacity, then lock the image while drawing. Convert a PDF page to a supported image format before importing it. Saved project JSON, including reference images, has a 2 MB limit.
- Use **Split** to see the 2D plan and 3D preview together. Drag the divider, use its arrow keys, or double-click it to reset the split.
- Draw or resize roof footprints and select flat, shed, or gable roofs. A roof only shapes the walls under it, so a roof over a shed beside the house leaves the house walls alone. **Add another roof** adds up to 12 more roofs to a floor, each with its own shape, height and colour. A shed roof's height is measured at its north edge.
- With nothing selected, the **Floor view** list chooses which rooms, areas, pieces of furniture, stairs and walls the dashboard shows in this storey's inside view. Furniture, stairs and walls are folded under **Objects**, which shows how many are hidden. Select an item and clear **Show in the floor view** to hide just that item, for example a terrace wall. Hiding a room still hides its contents and walls that border only hidden rooms. The plan draws left-out rooms with a dashed outline, and the whole-house view still shows everything.
- For a door or window with a cover, **Cover look** chooses roller shutter, venetian blind, shade, curtains or awning. **Automatic** follows the device class in Home Assistant.
- **Areas** can be rectangles or polygons. Select one to move it, drag its corners to reshape it, or drag a side to move just that side. Use its properties to link it to a Home Assistant area. Click an area in the dashboard to zoom in. Click it again to return to the overview.
- **Corners**: middle-click a side of a room or area to add a corner there, or middle-click a corner to remove it. **Alt+click** does the same on a trackpad. On an area, **Add corner** and **Round corners** in Properties do the same, and **Round corners** turns the corners into curves. To bend one side of a selected area into a curve, drag the white diamond beside it. A room only takes or loses a corner on a straight side, so its walls stay as they are.
- **Contents** includes the searchable furniture catalog, light fixtures, and devices. Catalog entries have default dimensions and finishes. Place a room set in one action, then adjust or remove each piece individually. The entity picker searches Home Assistant names and entity IDs.
- **Height above floor** in Properties raises furniture or a device, for example onto a shelf or another level. **Put on the furniture below** places the selected object on top of the furniture under it, such as a lamp on a table. A floor lamp moves up with its device. A ceiling light stays at the ceiling, and only its button moves. Objects stay on the furniture they stand on: moving or turning a table carries the lamp on it, and a taller table lifts it. Deleting the table, or dragging the lamp off it, puts the lamp on the floor or on the furniture below. A height you set by hand stays when you move the object.
- **Review devices** groups linked, unplaced, and unavailable devices by room or Home Assistant area.
- **Outdoor editing** reveals exterior objects on the selected floor and puts the outdoor tools in the tool bar. With **Outdoor area**, choose the **Surface** first (lawn, timber decking, garden soil, stone, concrete, gravel or asphalt), then draw it. The new area is named after its surface. To make a slope, for a driveway or the street in front of the house, set **Rise** and **Rises toward** in Properties. **Elevation** is the low side, and furniture and devices on the surface follow the slope. For hills, press **Add hill** and set the hill's height and size, or drag its dot on the plan. A negative height makes a hollow. An area can have up to 12 hills, and they work together with a slope. The **Path** tool draws garden paths, gravel paths, sidewalks, driveways and roads as strips: choose a type or a width, click along the middle of the path, and double-click the last point or press **Enter**. The result is an outdoor area you can reshape like any other. Add or move trees, fences, railings, solar panels, and weather stations. Weather bindings can use a local rain contact, wind sensors, and a forecast. A weather station is optional. A local rain contact or the forecast's cloud cover takes priority over the forecast's condition.
- **Projects** lists saved houses and drafts. Drafts save automatically in Home Assistant after an edit. Reopen a project to recover its draft. **Save** updates that house's dashboard cards. **Discard draft** returns to the last saved version. **Restore previous save** restores the preceding dashboard version.
- **Import** reviews a house before opening it. Identical duplicate walls and openings can be removed with a checkbox. Geometry with different properties is preserved. Each import opens as a separate draft unless you select **Replace the open project**. Use **Preview** before saving to the dashboard.
- **Set up from Home Assistant** reads your floors, areas, devices, and entities. Choose rooms and devices, then add them to the draft. Lights import as light fixtures, covers keep their controls, and sensor labels use their device class. Entities without dedicated controls use a neutral marker that opens Home Assistant details. New rooms start at 4 × 4 m and can be dragged and resized. Registered floor levels start with 3 m spacing. Entity area assignments take priority over device assignments. Existing links, disabled entities, and diagnostic entities are excluded from bulk placement.
- Drafts belong to the administrator who edited them. Two editors changing the same draft receive a conflict instead of overwriting work. Export local changes before reloading after a conflict. Save each project independently.
- Preview shows live states with controls disabled. Each dashboard card selects its saved house in the visual card editor.

## Uninstall

1. Remove the Dimensional Home cards from your dashboards.
2. Delete the integration under **Settings → Devices & services → Dimensional Home**.
3. Remove it in HACS, or delete `custom_components/dimensional_home`, then restart Home Assistant.

Your houses stay in `.storage/dimensional_home`, so they come back if you reinstall. To remove them permanently, export anything you want to keep and delete that file while Home Assistant is stopped.

## Privacy

The integration stores projects and entity links in Home Assistant's local storage. It uses Home Assistant to read states and run device actions, with no project upload or telemetry. Signed-in Home Assistant users can read the saved geometry and entity links for dashboard display. Floor-plan reference images are available to administrators editing projects. Administrators can save and restore projects.

The source and install ZIPs include a fictional demo and local assets. A project export can include real geometry, entity links, and a floor-plan reference image. Keep exports private.

Read the packaging checks and the code layout. [Privacy](PRIVACY.md) · [Source guide](ARCHITECTURE.md)

## Development

| Check | Command |
| --- | --- |
| Storage and validation | `python -B tests/project_test.py` |
| Release privacy | `python -B tests/privacy_test.py` |
| Geometry | `node tests/geometry_test.mjs` |
| Catalog and setup | `node tests/catalog_setup_test.mjs` |
| Room moves | `node tests/room_move_test.mjs` |
| Browser workflow (Playwright) | `node tests/workflow.cjs` |
| Release audit | `python -B tools/package-release.py --audit-only` |

To release a new version, run `python -B tools/bump-version.py X.Y.Z`, add a `CHANGELOG.md` entry, then run `python -B tools/package-release.py`.


Run `python -B tests/project_test.py` for storage and validation tests. Run `node tests/workflow.cjs` with Playwright and Chromium installed to test the editor and dashboard with simulated Home Assistant. Set `PLAYWRIGHT_MODULE` or `CHROME` for nonstandard installations.

Extract the source ZIP into a separate directory. Run `python -B tools/package-release.py` from that directory to audit the source tree and build both ZIPs beside it. The browser tests use fictional data. Bundled furniture and the rendering library retain their own notices inside the integration.

## License

Dimensional Home is free for personal and other noncommercial use under the [PolyForm Noncommercial License 1.0.0](LICENSE). You may use it in your own home, change it, and share it for free, keeping the license and its `Required Notice` line. Selling it, bundling it with paid products or services, or any other commercial use is not permitted.

Contributions are welcome. By submitting a contribution, you agree that it may be distributed under this license and under any other terms the maintainer later offers for Dimensional Home.

Bundled third-party files keep their own licenses: three.js (MIT, `frontend/vendor/THREE-LICENSE.txt`) and the Kenney furniture models (CC0, `frontend/assets/KENNEY-CC0.txt`).

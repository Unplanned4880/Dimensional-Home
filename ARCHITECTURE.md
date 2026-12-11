# Source guide

Dimensional Home reads geometry and entity bindings from a project. The renderer must not infer a person’s room, device, floor, or property from its name.

## Data flow

1. The editor creates or imports a schema-1 project. `editor-model.js` owns editing commands and undo history. `import-review.js` reviews imports and offers duplicate removal.
2. `project.py` validates projects and stores drafts, published projects, and rollback revisions through Home Assistant. Drafts belong to their administrator; published projects are readable by signed-in users. Start views (the camera a dashboard opens with, per house and floor view) are saved by administrators from the dashboard card and stored per project beside the revisions, so saving one never creates a revision.
3. `display-card.js` loads the selected published project. `home-card.js` presents navigation, entity states, and configured gestures.
4. `home-scene.js` builds geometry and animated doors, covers, and lights. `geometry-data.js` supplies bounds, exterior-wall detection, and terrain levels for any layout.
5. `live-effects.js`, `house-feedback.js`, and `seasonal-details.js` add optional weather, heating, alarm, and seasonal effects. They never call device services.
6. `setup-model.js` maps Home Assistant floors, areas, and entities into placement proposals. `device-review.js` summarizes linked, unplaced, and unavailable entries. `furnishing-data.js` defines room sets from the bundled catalog.

## Coordinates and geometry

Positions use metres. A point is `[x, z]` on a floor. Height is the Y axis; a floor’s `elevation` places it in the whole-house view. A rectangle is `[x, z, width, depth]`. Coordinates may be negative or offset from the origin.

A floor’s footprint defines its outline. Exterior walls come from an explicit `exterior_walls` list when present, otherwise from the surrounding geometry. Wall IDs are opaque identifiers. Room names and Home Assistant entity IDs never select a special building shape.

`floor-reference.js` prepares a local image, calibrates its world coordinates, and supplies plan snapping. The optional floor reference is saved with its floor and drawn in the 2D editor. Published dashboard snapshots omit it. The editor requests reference images through an administrator-checked option on the project read command.

Roof extensions use `roof.extensions`, an array of objects containing `rect`. A single extension object is also accepted. Optional roof supports, glazed porches, platforms, and solar banks take their dimensions from the project.

Terrain derives its lower level from project elevations, surfaces, and retaining walls. `site.base_level` can override it in floor-local coordinates. A solid exterior wall has a continuous finish unless `continuous_finish` is false. Glass partitions retain their transparency.

## Reading and changing the code

Use descriptive names for model data and state. Short x/y/z names are appropriate for local geometry calculations. Explain coordinate conventions, rendering layers, ownership, and compatibility decisions in comments rather than narrating obvious assignments.

Keep editing commands separate from rendering. Keep Home Assistant service calls in the card’s action handling. Keep private fixtures outside this repository. The bundled example and test layouts are fictional; third-party assets and notices live under `frontend/assets` and `frontend/vendor`.

First-party JavaScript uses two-space indentation, semicolons, single quotes, and a 100-column target. Python uses four-space indentation and Black formatting. Formatting changes should leave syntax trees equivalent. Do not reformat bundled third-party libraries.

## Checks

- `python -B tests/project_test.py` — project validation and storage.
- `python -B tests/privacy_test.py` — release audit and archive metadata.
- `node tests/geometry_test.mjs` — generic geometry and compatibility.
- `node tests/catalog_setup_test.mjs` — catalog presets and device review.
- `node tests/room_move_test.mjs` — room moves with linked contents and shared walls.
- `node tests/workflow.cjs` — browser workflow with simulated Home Assistant.
- `python -B tools/package-release.py --audit-only` — release inventory and privacy guards.

The browser check needs Playwright and Chromium. The release does not need a formatter or build service to run.

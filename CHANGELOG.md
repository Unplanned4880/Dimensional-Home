# Changelog

## 1.0.1

- Weather works without a weather station. The card uses the first working `weather.*` entity.
- New **Weather entity** card option. Choose the forecast the 3D weather follows, so it matches your Home Assistant weather card.
- New weather effects: fog haze, thunderstorm flashes, and hail. Flashes stay off when reduced motion is on.
- The weather summary shows the forecast's temperature and wind when no sensors are linked. The weather details name the entity in use.

## 1.0.0

First public release. Free for personal and other noncommercial use under the PolyForm Noncommercial License 1.0.0.

- Full-screen editor with a measured 2D plan and a live 3D preview side by side: freeform rooms with shared walls, wall lengths and angles, doors and windows placed in wall views, stairs, roofs with solar panels, terrain and outdoor objects. Drag rooms with their contents, split walls, and undo every edit.
- Trace a scaled PNG, JPEG or WebP floor plan, snap to its geometry, and measure between points.
- Furnish rooms from 140 catalog models with real-world sizes, finishes and ready-made room sets.
- Set up from Home Assistant floors and areas. Lights, covers, contacts, sensors and other devices are placed by type and can be reviewed by area.
- Dashboard card with live device states, tap and hold actions, device search, interior and exterior floor views, daylight from the sun position, and weather, heating, alarm and seasonal effects.
- Drafts are saved in Home Assistant, protected against conflicting edits, and published to dashboards with **Save**. Imports are reviewed before saving, and the previous save can be restored.
- A fictional demo house for new cards, and an English and German interface.
- Open dashboards and editors ask for a page reload after an update.
- Install from HACS as a custom repository, or from the installation ZIP on the GitHub release.

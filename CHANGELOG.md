# Changelog

## 1.2.0

- **Objects at any height.** Furniture and devices have a **Height above floor** in Properties. **Put on the furniture below** puts a lamp on a table or a vase on a shelf in one click.
  - Objects stay on the furniture they stand on. Moving or turning a table carries the lamp on it, and a taller table lifts it. Deleting the table, or dragging the lamp off it, puts the lamp back on the floor or on the furniture below.
- **Your own start view.** Administrators turn the 3D view to the angle they like and press **Save as start view** on the dashboard card. It applies to the whole-house view and to each floor, on every dashboard and screen size. **Use automatic view** goes back to the automatic framing.
- **Easier outdoor editing.**
  - With **Outdoor editing** on, the outdoor tools are in the tool bar.
  - **Path** tool: click along the middle of a garden path, gravel path, sidewalk, driveway or road, then double-click the last point or press **Enter**. It becomes an outdoor area of the chosen width and surface, which you can reshape like any other.
  - Choose the **Surface** before you draw: lawn, timber decking, garden soil, stone, concrete, and the new **gravel** and **asphalt**. The new area is named after it.
  - **Slopes**: give an outdoor surface a **Rise** and the direction it **rises toward**, for a driveway or the street in front of the house. The plan shows an arrow uphill, and furniture, devices, plants and snow on the surface follow the slope.
  - **Hills and hollows**: press **Add hill** on an outdoor area, then set the hill's height and size or drag its dot on the plan. A negative height makes a hollow. The ground, furniture, devices, plants and snow follow it.
- **More corners, curves.**
  - Middle-click a side of a room or area to add a corner there, or middle-click a corner to remove it. **Alt+click** does the same on a trackpad.
  - On an area, **Add corner** and **Round corners** in Properties do the same. **Round corners** turns the corners into curves, so you can draw round lawns and curved paths.
  - Drag the white diamond beside a side of an area to bend just that side into a curve.
  - A room only takes or loses a corner on a straight side, so its walls, doors and windows stay as they are.
- **Simpler Properties.** Every object has the same layout: the type and name at the top, then Name & Home Assistant, Size & position, Look, the object's own settings and On the dashboard, with Delete at the bottom. Sizes and positions are always in the same order, and every value shows its unit.
- **Find furniture in the tool search.** **More tools** also finds furniture and room sets, in English and German (for example "chair" or "Stuhl"). Pick a result to place it, or choose **Show all in the catalog**.
- Two quick clicks on a corner, side or name handle no longer start renaming the room or area.

## 1.1.0

- **Delete floors.** **Delete floor** asks before removing a floor with everything on it, and you can undo it until you leave the editor. A house always keeps at least one floor.
- **Resize rooms and areas after placing them.** Drag a corner or the middle of a side. The room's walls, doors and windows follow, and a neighbouring room keeps its own walls. Areas move by their sides as well as their corners.
- **Place names yourself.** Select a room or area and drag the yellow dot above its name. The dashboard shows the name there. You can also hide a name on the dashboard.
- **Floor shortcuts.** Give each floor a short name for the dashboard's floor buttons and house view, and drag its round badge on the plan to place it.
- **Double-click** a room or area to rename it.
- **Easier editor.**
  - The header has **File** and **Home Assistant** menus. Undo, Redo, Preview and Save stay in view.
  - The everyday tools (Room, Wall, Door, Window, Device, Furniture, Measure) are in the tool bar. **More tools** keeps the full searchable list.
  - Each floor has a tab next to the plan.
  - Single-key tools: V, H, R, W, D, N and M. **Delete** removes the selection.
  - Properties are grouped into short sections, and the plan shows what the active tool expects next.
  - The phone layout gives the plan and 3D view most of the screen.
- **Complete German and English.** Device types, states, alarm and heating texts, the furniture catalog and error messages are translated.
  - A door now reads "Offen", not "Öffnen".
  - German numbers and dates use German formats.
  - Without a language chosen in the editor, the card and editor follow your Home Assistant language.
  - Names from your project and from Home Assistant are never translated.
- Weather, lock, vacuum and climate states show readable text instead of raw values.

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

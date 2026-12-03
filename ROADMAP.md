# Dimensional Home roadmap

The current release is 1.0.0, the first public release. It installs and controls devices on real Home Assistant. Upgrade checks across releases and physical phone and tablet checks continue.

- [x] Recover drafts after reopening the editor and keep published cards separate.
- [x] Protect simultaneous draft edits and allow independent project publication.
- [x] Review imports and optionally repair identical wall and opening copies.
- [x] Preview Home Assistant area mapping and bulk device placement.
- [x] Keep imported entity links and use fictional release examples.
- [x] Offer a first-run choice between a fictional demo, a blank plan, and Home Assistant setup with optional device linking.
- [x] Install and control devices in real Home Assistant.
- [ ] Verify upgrades between releases through HACS, with restarts.
- [x] Detect stale frontend versions and provide reload guidance.
- [ ] Store each project and draft separately once houses with large reference images become common.
- [ ] Add named revision history and full project/asset backup.
- [ ] Expand geometry regression coverage to more house shapes and partial overlaps.

Precision building and editing

- [x] Trace a scaled image with a locked reference, geometry snaps, and a resizable split view.
- [ ] Import PDF pages directly.
- [ ] Add a structured floor-plan importer and entity remapping.
- [x] Draw freeform rooms, edit shared walls by measurements, split walls, and place openings in wall elevation views.
- [ ] Improve stair landings, floor openings, and automatic floor alignment.
- [ ] Join roof sections with overhangs, dormers, skylights, and attached buildings.
- [ ] Edit terrain elevations and retaining walls.
- [ ] Add multi-select, alignment, grouping, floor copying, and object search.
- [x] Expand catalog browsing, add reusable room sets and finishes, and review device placement by area.
- [ ] Import licensed custom models.

Follow with dashboard performance and reusable views.

- [ ] Add room-only cards, reusable card presets, and multi-building property views.
- [ ] Improve room panels, favorites, scenes, room-wide controls, and gesture accessibility.
- [ ] Add wall-tablet kiosk settings, idle return, portrait layouts, and night dimming.
- [ ] Benchmark load time and transitions on real desktop, phone, and older tablet hardware.
- [ ] Adapt quality to measured performance and load only required geometry.

Then develop the features that distinguish Dimensional Home.

- [ ] Add configurable House Check rules with explanations and room navigation.
- [ ] Add room timelines, event grouping, and optional away summaries.
- [ ] Improve glass, shadows, real light colors, weather, heating, alarm effects, and reduced motion.
- [ ] Preview phone, room, and tablet layouts before publishing.
- [ ] Add cameras, media, vacuum controls, occupancy, energy views, and Assist navigation.

Public release preparation

- [x] Audit the source and install ZIPs, including bundled assets and license notices.
- [x] Validate with Hassfest in CI and publish releases from version tags.
- [ ] Pass the HACS check on the public repository and test installation from a custom repository.
- [ ] Publish setup guides, then request the HACS default listing.
- [ ] Evaluate optional camera walls, advanced energy flows, event replay, walkthroughs, printing, and decoration packs.

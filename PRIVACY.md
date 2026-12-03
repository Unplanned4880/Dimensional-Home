# Privacy

## What ships

The source and manual-install ZIPs contain integration code, the fictional Demo House, documentation, and bundled assets. The source ZIP also contains fictional test fixtures and release tooling. Releases contain no real project exports, floor plans, entity inventories, Home Assistant addresses, or credentials.

## What the integration sends

Dimensional Home uses the current Home Assistant connection to read states and perform actions that users request. It loads the demo, catalog, models, and JavaScript from the same Home Assistant installation. There is no telemetry and no endpoint that uploads project data to a third party. Home Assistant stores each user's projects and entity bindings locally.

## Verify a release

Run `python -B tools/package-release.py --audit-only` from the source to check the file inventory, demo bindings, and known private patterns. The tool checks names and file contents, including binary assets. To check a build against your own data, pass repeated `--private-model` flags for project JSONs, `--private-inventory` for a JSON entity inventory, and `--private-term` for other names or hostnames. Keep those inputs outside the source and out of commit messages and public logs. `--publishing` also checks the repository links and license used for public releases.

Run `python -B tools/package-release.py --output-dir ../release` to build both ZIPs from the audited files. Add `--check-archives` to compare existing ZIPs with the audited tree. Both archives use relative paths, fixed timestamps, and regular file permissions. The packager verifies their file lists, file contents, and metadata.

## Bundled third-party assets

- Three.js r170 and its bundled add-ons use the MIT license. The notice is in `custom_components/dimensional_home/frontend/vendor/THREE-LICENSE.txt`. [Upstream license](https://github.com/mrdoob/three.js/blob/r170/LICENSE)
- The 140 Kenney Furniture Kit models and their thumbnails use CC0 1.0. The notice and conversion attribution are in `custom_components/dimensional_home/frontend/assets/KENNEY-CC0.txt`. [Kenney Furniture Kit](https://kenney.nl/assets/furniture-kit) · [Tiny Game Engine conversions](https://github.com/Hidencod/tge-assets)

## Handle project exports

Project exports keep geometry, room names, entity links, and any reference images saved with the floors. Keep exports private, and don't attach them to public issues. Reference images are available to administrators editing projects. Dashboard requests receive the published geometry and entity links.

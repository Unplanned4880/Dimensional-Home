"""Validate and atomically store private house revisions."""

import asyncio
from copy import deepcopy
from datetime import datetime, timezone
import json
import math
import re

COLLECTIONS = ("walls", "rooms", "openings", "stairs", "furniture", "markers")
# The looks a door or window cover can have; "auto" follows the device class.
COVER_STYLES = ("auto", "shutter", "blind", "shade", "curtain", "awning")
SAFE_ID = re.compile(r"[a-zA-Z0-9_-]{1,120}")
ENTITY = re.compile(r"[a-z_]+\.[a-z0-9_]+")
REFERENCE_JPEG = re.compile(r"data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}")


class InvalidProject(ValueError):
    """The submitted project cannot be rendered."""


class RevisionConflict(ValueError):
    """A newer applied project exists."""


def _number(value, low=-500, high=500):
    return type(value) in (int, float) and low <= value <= high


def _point(value):
    return isinstance(value, list) and len(value) == 2 and all(map(_number, value))


def _hill(value):
    """One hill or hollow of an outdoor surface."""
    return (
        isinstance(value, dict)
        and set(value) == {"position", "height", "size"}
        and _point(value["position"])
        and _number(value["height"], -10, 10)
        and _number(value["size"], 0.5, 100)
    )


def _polygon(value):
    return (
        isinstance(value, list) and 3 <= len(value) <= 500 and all(map(_point, value))
    )


def _rect(value):
    return (
        isinstance(value, list)
        and len(value) == 4
        and _point(value[:2])
        and all(_number(number, 0.05, 200) for number in value[2:])
    )


def _offset(value):
    return value is None or _point(value)


MAX_EXTRA_ROOFS = 12


def _check_roof(roof):
    """One roof: the main roof of a floor or one of its additional roofs."""
    _require(
        isinstance(roof, dict)
        and _point(roof.get("center"))
        and _number(roof.get("width"), 0.25, 200)
        and _number(roof.get("depth"), 0.25, 200)
        and _number(roof.get("north_height"), 0.6, 12)
        and _number(roof.get("slope"), -0.75, 0.75)
        and roof.get("type", "slope") in ("flat", "slope", "gable")
        and (roof.get("type") != "gable" or roof["slope"] > 0)
        and isinstance(roof.get("edge_height", False), bool),
        "Invalid roof geometry.",
    )
    supports = roof.get("supports")
    if supports is not None:
        _require(
            isinstance(supports, dict)
            and isinstance(supports.get("x"), list)
            and len(supports["x"]) <= 40
            and all(map(_number, supports["x"]))
            and all(_number(supports.get(k)) for k in ("lower_y", "lower_z", "upper_z"))
            and _number(supports.get("width"), 0.01, 1),
            "Invalid roof supports.",
        )


def _require(condition, message):
    if not condition:
        raise InvalidProject(message)


def _camera(camera):
    """Check a saved start view and return a clean copy, or None to clear it."""
    if camera is None:
        return None
    _require(
        isinstance(camera, dict) and set(camera) == {"target", "direction", "zoom"},
        "Invalid start view.",
    )
    target, direction, zoom = camera["target"], camera["direction"], camera["zoom"]
    _require(
        isinstance(target, list) and len(target) == 3 and all(map(_number, target)),
        "Invalid start view target.",
    )
    _require(
        isinstance(direction, list)
        and len(direction) == 3
        and all(_number(value, -1, 1) for value in direction)
        and abs(math.hypot(*direction) - 1) <= 0.01
        and direction[1] > 0,
        "Invalid start view direction.",
    )
    _require(_number(zoom, 0.01, 20), "Invalid start view zoom.")
    length = math.hypot(*direction)
    return {
        "target": [float(value) for value in target],
        "direction": [value / length for value in direction],
        "zoom": float(zoom),
    }


def validate(model):
    """Validate the editable/rendered shape while preserving legacy metadata."""
    try:
        encoded = json.dumps(model, allow_nan=False)
    except (ValueError, TypeError, RecursionError) as error:
        raise InvalidProject("Invalid JSON values.") from error
    _require(len(encoded) <= 2_000_000, "Project exceeds 2 MB.")
    _require(
        isinstance(model, dict)
        and model.get("schema") == 1
        and isinstance(model.get("id"), str),
        "Invalid model schema.",
    )
    if "north_angle" in model:
        _require(
            _number(model["north_angle"], 0, 360) and model["north_angle"] < 360,
            "Invalid north bearing.",
        )
    floors = model.get("floors")
    _require(isinstance(floors, list) and 1 <= len(floors) <= 32, "Invalid floor list.")
    floor_ids = set()
    for floor in floors:
        _require(isinstance(floor, dict), "Invalid floor.")
        key = floor.get("id")
        _require(
            isinstance(key, str)
            and SAFE_ID.fullmatch(key)
            and key not in floor_ids
            and key == key.lower()
            and key != "house",
            "Invalid or duplicate floor ID.",
        )
        floor_ids.add(key)
        _require(
            isinstance(floor.get("name"), str)
            and _number(floor.get("elevation"))
            and _number(floor.get("width"), 0.05, 200)
            and _number(floor.get("depth"), 0.05, 200)
            and _polygon(floor.get("footprint")),
            "Invalid floor dimensions.",
        )
        _require(
            _offset(floor.get("label_offset"))
            and (
                "short_name" not in floor
                or isinstance(floor["short_name"], str)
                and len(floor["short_name"]) <= 12
            ),
            "Invalid floor shortcut.",
        )
        reference = floor.get("reference_image")
        if reference is not None:
            _require(
                isinstance(reference, dict)
                and isinstance(reference.get("src"), str)
                and len(reference["src"]) <= 320_000
                and REFERENCE_JPEG.fullmatch(reference["src"])
                and _point(reference.get("origin"))
                and _number(reference.get("width"), 0.1, 500)
                and _number(reference.get("depth"), 0.1, 500)
                and _number(reference.get("rotation"), -180, 180)
                and _number(reference.get("opacity"), 0.05, 1)
                and isinstance(reference.get("locked"), bool),
                "Invalid floor plan reference image.",
            )
        roof = floor.get("roof")
        if roof is not None:
            _check_roof(roof)
        # The card rejects "roofs": null, so the backend does too.
        roofs = floor.get("roofs")
        if "roofs" in floor:
            _require(
                isinstance(roofs, list) and len(roofs) <= MAX_EXTRA_ROOFS,
                "Invalid roof list.",
            )
            roof_ids = set()
            for extra in roofs:
                _check_roof(extra)
                key = extra.get("id")
                _require(
                    isinstance(key, str)
                    and SAFE_ID.fullmatch(key)
                    and key != "roof"
                    and key not in roof_ids,
                    "Invalid or duplicate roof ID.",
                )
                roof_ids.add(key)
        for kind in COLLECTIONS:
            items = floor.get(kind)
            _require(isinstance(items, list) and len(items) <= 500, f"Invalid {kind}.")
            ids = set()
            for item in items:
                _require(isinstance(item, dict), f"Invalid {kind} item.")
                item_id = item.get("id")
                _require(
                    isinstance(item_id, str)
                    and SAFE_ID.fullmatch(item_id)
                    and item_id not in ids,
                    f"Invalid or duplicate {kind} ID.",
                )
                ids.add(item_id)
                for field, prefix in (("entity", ""), ("cover", "cover.")):
                    value = item.get(field)
                    if value:
                        _require(
                            isinstance(value, str)
                            and ENTITY.fullmatch(value)
                            and value.startswith(prefix),
                            "Invalid entity binding.",
                        )
        areas = floor.get("areas", [])
        _require(isinstance(areas, list) and len(areas) <= 200, "Invalid floor areas.")
        area_ids = set()
        for area in areas:
            _require(isinstance(area, dict), "Invalid area.")
            area_id = area.get("id")
            _require(
                isinstance(area_id, str)
                and SAFE_ID.fullmatch(area_id)
                and area_id not in area_ids
                and isinstance(area.get("name"), str)
                and _polygon(area.get("polygon"))
                and _number(area.get("level", 0), -100, 100),
                "Invalid area geometry.",
            )
            area_ids.add(area_id)
            if area.get("outdoor"):
                _require(
                    area.get("material")
                    in (
                        "deck",
                        "grass",
                        "garden",
                        "stone",
                        "concrete",
                        "gravel",
                        "asphalt",
                    ),
                    "Invalid outdoor material.",
                )
        site = floor.get("site") or {}
        _require(isinstance(site, dict), "Invalid outdoor site.")
        panels = site.get("panels", [])
        _require(
            isinstance(panels, list) and len(panels) <= 200, "Invalid solar panels."
        )
        for panel in panels:
            _require(
                isinstance(panel, dict)
                and panel.get("kind") in ("pv", "thermal")
                and _point(panel.get("position"))
                and panel.get("mount", "surface") in ("surface", "roof")
                and all(
                    key not in panel or _number(panel[key], low, high)
                    for key, low, high in (
                        ("width", 0.1, 20),
                        ("length", 0.1, 20),
                        ("tilt", 0, 85),
                        ("rotation", -360, 360),
                        ("level", -200, 200),
                    )
                ),
                "Invalid solar panel geometry.",
            )
            entity = panel.get("entity")
            _require(
                not entity
                or isinstance(entity, str)
                and entity.startswith("sensor.")
                and ENTITY.fullmatch(entity),
                "Invalid solar panel entity.",
            )
        surfaces = site.get("surfaces") or []
        _require(isinstance(surfaces, list), "Invalid outdoor site.")
        for item in areas + surfaces:
            _require(
                isinstance(item, dict)
                and _number(item.get("incline", 0), 0, 30)
                and _number(item.get("incline_toward", 0), -360, 360),
                "Invalid outdoor slope.",
            )
            hills = item.get("hills", [])
            _require(
                isinstance(hills, list) and len(hills) <= 12 and all(map(_hill, hills)),
                "Invalid outdoor hills.",
            )
        for item in floor["rooms"] + areas + surfaces:
            _require(
                isinstance(item, dict)
                and _offset(item.get("label_offset"))
                and isinstance(item.get("hide_label", False), bool),
                "Invalid name position.",
            )
        for item in (
            floor["rooms"] + areas + surfaces + floor["walls"] + floor["stairs"] + floor["furniture"]
        ):
            _require(
                isinstance(item.get("hide_in_floor_view", False), bool),
                "Invalid floor view setting.",
            )
        lengths = {}
        for wall in floor["walls"]:
            start, end = wall.get("from_", wall.get("from")), wall.get("to")
            _require(
                _point(start) and _point(end) and math.dist(start, end) >= 0.05,
                "Invalid wall.",
            )
            _require(
                "elevation" not in wall or _number(wall["elevation"], -1.5, 3),
                "Invalid wall elevation.",
            )
            _require(
                "full_height" not in wall or _number(wall["full_height"], 0.2, 12),
                "Invalid wall height.",
            )
            lengths[wall["id"]] = math.dist(start, end)
        intervals = {}
        for opening in floor["openings"]:
            wall = opening.get("wall")
            offset, width = opening.get("offset"), opening.get("width")
            _require(
                isinstance(wall, str)
                and wall in lengths
                and _number(offset)
                and _number(width, 0.12, 30)
                and offset - width / 2 >= -0.03
                and offset + width / 2 <= lengths[wall] + 0.03
                and opening.get("kind") in ("door", "window", "sliding", "garage"),
                "Invalid door or window.",
            )
            _require(
                opening.get("cover_style", "auto") in COVER_STYLES,
                "Invalid cover look.",
            )
            low, high = offset - width / 2, offset + width / 2
            existing = intervals.setdefault(wall, [])
            _require(
                all(high <= a + 0.002 or low >= b - 0.002 for a, b in existing),
                "Overlapping doors or windows.",
            )
            existing.append((low, high))
        for item in floor["rooms"] + floor["stairs"]:
            _require(_rect(item.get("rect")), "Invalid room or stairs.")
        for item in floor["rooms"]:
            if "polygon" in item:
                _require(_polygon(item["polygon"]), "Invalid room polygon.")
            _require(
                "elevation" not in item or _number(item["elevation"], -1.5, 3),
                "Invalid room floor height.",
            )
        builtins = floor.get("builtins")
        _require(
            builtins is None
            or (
                isinstance(builtins, list)
                and len(builtins) <= 500
                and all(
                    isinstance(item, dict)
                    and ("elevation" not in item or _number(item["elevation"], -3, 10))
                    for item in builtins
                )
            ),
            "Invalid built-in height.",
        )
        for item in floor["markers"] + floor["furniture"]:
            _require(_point(item.get("position")), "Invalid object position.")
            _require(
                "elevation" not in item or _number(item["elevation"], -10, 50),
                "Invalid height above the floor.",
            )
        weather_domains = {
            "weather_entity": "weather.",
            "rain_entity": "binary_sensor.",
            "wind_speed_entity": "sensor.",
            "wind_direction_entity": "sensor.",
            "temperature_entity": "sensor.",
            "humidity_entity": "sensor.",
        }
        for item in floor["markers"]:
            _require(item.get("entity"), "A device must have an entity.")
            _require(
                item.get("fixture", "none")
                in ("none", "strip", "pendant", "ceiling", "floor"),
                "Invalid light fixture.",
            )
            if "weather_entities" in item:
                links = item["weather_entities"]
                _require(
                    item.get("kind") == "weather"
                    and isinstance(links, dict)
                    and all(
                        key in weather_domains
                        and isinstance(value, str)
                        and value.startswith(weather_domains[key])
                        and ENTITY.fullmatch(value)
                        for key, value in links.items()
                    ),
                    "Invalid weather station entity.",
                )
        for item in floor["furniture"]:
            size = item.get("size")
            _require(
                isinstance(size, list)
                and len(size) == 2
                and all(_number(number, 0.01, 20) for number in size),
                "Invalid furniture size.",
            )


class Project:
    """Persist named projects and their individual rollback revisions."""

    def __init__(self, store, data):
        self.store = store
        data = data or {}
        if "projects" not in data:
            revision = data.get("revision", 0)
            projects = {}
            if data.get("model") is not None:
                projects["original"] = {
                    "model": data["model"],
                    "previous": data.get("previous"),
                    "revision": revision,
                }
            data = {
                "revision": revision,
                "default": "original" if projects else None,
                "projects": projects,
            }
        data.setdefault("drafts", {})
        # Saved start views live beside the revisions: changing one is not a
        # new revision, so an editor's pending publish never conflicts with it.
        data.setdefault("views", {})
        self.data = data
        self.lock = asyncio.Lock()
        self.listeners = set()

    @property
    def revision(self):
        return self.data["revision"]

    def snapshot(self, project_id=None, *, include_reference_images=False):
        key = project_id or self.data["default"]
        record = self.data["projects"].get(key, {})
        model = record.get("model")
        if model and not include_reference_images:
            model = {
                **model,
                "floors": [
                    {key: value for key, value in floor.items() if key != "reference_image"}
                    for floor in model["floors"]
                ],
            }
        return {
            "revision": self.revision,
            "project_id": key,
            "model": model,
            "views": self._views(key, model),
            "project_revision": record.get("revision", 0),
            "can_restore": record.get("previous") is not None,
            "default_project_id": self.data["default"],
            "projects": [
                {"id": uid, "name": item["model"].get("name") or "Untitled home"}
                for uid, item in self.data["projects"].items()
            ],
        }

    def _views(self, project_id, model):
        """The project's start views for the house and its current floors."""
        if not model:
            return {}
        keys = {"house"} | {floor["id"] for floor in model["floors"]}
        return deepcopy(
            {
                key: camera
                for key, camera in self.data["views"].get(project_id, {}).items()
                if key in keys
            }
        )

    async def save_view(self, project_id, view_key, camera):
        """Save or clear (camera None) the start view of the house or one floor."""
        camera = _camera(camera)
        _require(
            isinstance(project_id, str) and SAFE_ID.fullmatch(project_id),
            "Invalid project ID.",
        )
        _require(
            isinstance(view_key, str)
            and (view_key == "house" or SAFE_ID.fullmatch(view_key)),
            "Invalid view.",
        )
        async with self.lock:
            model = self.data["projects"].get(project_id, {}).get("model")
            _require(model is not None, "This house is unavailable.")
            _require(
                view_key == "house"
                or any(floor["id"] == view_key for floor in model["floors"]),
                "This floor is unavailable.",
            )
            views = deepcopy(self.data["views"])
            saved = views.setdefault(project_id, {})
            if camera is None:
                saved.pop(view_key, None)
            else:
                saved[view_key] = camera
            if not saved:
                views.pop(project_id)
            updated = {**self.data, "views": views}
            await self.store.async_save(updated)
            self.data = updated
            return {"project_id": project_id, "views": self._views(project_id, model)}

    async def commit(
        self,
        model,
        expected,
        *,
        restore=False,
        project_id=None,
        make_default=False,
        owner=None,
        draft_revision=None,
        expected_project_revision=None,
    ):
        if not restore:
            validate(model)
        async with self.lock:
            key = project_id or self.data["default"] or "original"
            current_revision = self.data["projects"].get(key, {}).get("revision", 0)
            conflict = (
                expected != self.revision
                if expected_project_revision is None
                else expected_project_revision != current_revision
            )
            if conflict:
                raise RevisionConflict(
                    "A newer revision exists. Export your draft, then reload."
                )
            _require(
                isinstance(key, str) and SAFE_ID.fullmatch(key), "Invalid project ID."
            )
            projects = dict(self.data["projects"])
            if key not in projects:
                _require(len(projects) < 40, "The project limit is 40.")
            current = projects.get(key, {})
            draft = self.data["drafts"].get(owner, {}).get(key)
            if (
                draft_revision is not None
                and (draft or {}).get("revision", 0) != draft_revision
            ):
                raise RevisionConflict(
                    "The draft changed in another editor. Reload it before publishing."
                )
            if restore:
                model = current.get("previous")
                if model is None:
                    raise InvalidProject(
                        "No prior revision is available for this project."
                    )
            revision = self.revision + 1
            projects[key] = {
                "model": model,
                "previous": current.get("model"),
                "revision": revision,
            }
            drafts = deepcopy(self.data["drafts"])
            if owner and draft_revision is not None:
                drafts.get(owner, {}).pop(key, None)
            updated = {
                **self.data,
                "revision": revision,
                "default": key if make_default else self.data["default"] or key,
                "projects": projects,
                "drafts": drafts,
            }
            await self.store.async_save(updated)
            self.data = updated
            for listener in tuple(self.listeners):
                listener(self.revision)
            return self.snapshot(key, include_reference_images=True)

    def draft_snapshot(self, owner, project_id=None):
        """Expose only the current administrator's working copies."""
        drafts = self.data["drafts"].get(owner, {})
        return deepcopy(
            {
                "draft": drafts.get(project_id),
                "drafts": [
                    {
                        "id": key,
                        "name": item["model"].get("name") or "Untitled home",
                        "updated": item["updated"],
                    }
                    for key, item in drafts.items()
                ],
            }
        )

    async def save_draft(self, owner, project_id, model, expected, base_revision):
        validate(model)
        _require(
            isinstance(project_id, str) and SAFE_ID.fullmatch(project_id),
            "Invalid project ID.",
        )
        async with self.lock:
            drafts = deepcopy(self.data["drafts"])
            owned = drafts.setdefault(owner, {})
            current = owned.get(project_id, {})
            if current.get("revision", 0) != expected:
                raise RevisionConflict(
                    "The draft changed in another editor. Export your work, then reload."
                )
            _require(project_id in owned or len(owned) < 40, "The draft limit is 40.")
            sequence = self.data.get("draft_sequence", 0) + 1
            owned[project_id] = {
                "model": deepcopy(model),
                "revision": sequence,
                "base_revision": base_revision,
                "updated": datetime.now(timezone.utc).isoformat(),
            }
            updated = {**self.data, "drafts": drafts, "draft_sequence": sequence}
            await self.store.async_save(updated)
            self.data = updated
            return self.draft_snapshot(owner, project_id)

    async def delete_draft(self, owner, project_id, expected):
        async with self.lock:
            drafts = deepcopy(self.data["drafts"])
            owned = drafts.get(owner, {})
            if owned.get(project_id, {}).get("revision", 0) != expected:
                raise RevisionConflict(
                    "The draft changed in another editor. Reload it before discarding."
                )
            owned.pop(project_id, None)
            updated = {**self.data, "drafts": drafts}
            await self.store.async_save(updated)
            self.data = updated
            return self.draft_snapshot(owner, project_id)

"""Test revision storage and migration without a running Home Assistant."""

import asyncio
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "custom_components" / "dimensional_home"))
from project import InvalidProject, Project, RevisionConflict, validate


class Store:
    data = None
    fail = False

    async def async_save(self, data):
        if self.fail:
            raise OSError("disk full")
        self.data = data


class Projects(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.model = json.loads(
            (
                ROOT
                / "custom_components"
                / "dimensional_home"
                / "frontend"
                / "demo-model.json"
            ).read_text(encoding="utf-8")
        )
        self.store = Store()
        self.project = Project(self.store, None)

    async def test_racing_saves_restore_and_restart(self):
        events = []
        self.project.listeners.add(events.append)
        result = await asyncio.gather(
            self.project.commit(self.model, 0),
            self.project.commit(self.model, 0),
            return_exceptions=True,
        )
        self.assertEqual(sum(isinstance(x, RevisionConflict) for x in result), 1)
        another = {**self.model, "name": "Another name"}
        await self.project.commit(another, 1)
        restarted = Project(self.store, self.store.data)
        await restarted.commit(None, 2, restore=True)
        self.assertEqual(restarted.snapshot()["model"], self.model)
        self.assertEqual(events, [1, 2])

    async def test_migrate_and_select_projects(self):
        project = Project(
            self.store, {"revision": 7, "model": self.model, "previous": self.model}
        )
        default = project.snapshot()
        self.assertEqual(default["project_id"], "original")
        self.assertTrue(default["can_restore"])
        other = {**self.model, "name": "Second house"}
        selected = await project.commit(other, 7, project_id="second")
        self.assertEqual(selected["model"]["name"], "Second house")
        self.assertEqual(project.snapshot()["model"], self.model)
        self.assertEqual(project.snapshot()["project_revision"], 7)
        await project.commit(other, 8, project_id="second", make_default=True)
        self.assertEqual(
            Project(self.store, self.store.data).snapshot()["project_id"], "second"
        )
        self.assertEqual(project.snapshot("original")["model"], self.model)
        self.assertIsNone(project.snapshot("missing")["model"])

    async def test_failed_storage_does_not_publish(self):
        self.store.fail = True
        with self.assertRaises(OSError):
            await self.project.commit(self.model, 0)
        self.assertEqual(self.project.revision, 0)

    async def test_reference_image_is_retained_but_excluded_from_dashboard(self):
        floor = self.model["floors"][0]
        reference = {
            "src": "data:image/jpeg;base64,/9j/2Q==",
            "origin": [2, 3],
            "width": 10,
            "depth": 8,
            "rotation": 5,
            "opacity": 0.55,
            "locked": True,
        }
        floor["reference_image"] = reference
        await self.project.commit(self.model, 0)
        restarted = Project(self.store, self.store.data)
        dashboard = restarted.snapshot()["model"]["floors"][0]
        self.assertNotIn("reference_image", dashboard)
        self.assertEqual(dashboard["walls"], floor["walls"])
        editor = restarted.snapshot(include_reference_images=True)["model"]["floors"][0]
        self.assertEqual(editor["reference_image"], reference)
        for unsafe in ("https://example.com/plan.png", "data:image/svg+xml;base64,AAAA"):
            reference["src"] = unsafe
            with self.assertRaises(InvalidProject):
                validate(self.model)

    async def test_label_placement_round_trip(self):
        floor = self.model["floors"][0]
        floor["short_name"] = "EG"
        floor["label_offset"] = [0.5, -1.25]
        floor["rooms"][0]["label_offset"] = [-0.4, 0.3]
        floor["rooms"][0]["hide_label"] = True
        validate(self.model)
        for key, value in (
            ("label_offset", [1, 2, 3]),
            ("label_offset", ["1", 2]),
            ("hide_label", "yes"),
        ):
            broken = deepcopy(self.model)
            broken["floors"][0]["rooms"][0][key] = value
            with self.assertRaises(InvalidProject):
                validate(broken)
        broken = deepcopy(self.model)
        broken["floors"][0]["short_name"] = "x" * 13
        with self.assertRaises(InvalidProject):
            validate(broken)

    async def test_floor_view_choice(self):
        floor = self.model["floors"][0]
        validate(self.model)
        floor["rooms"][0]["hide_in_floor_view"] = True
        floor["rooms"][1]["hide_in_floor_view"] = False
        floor["areas"][0]["hide_in_floor_view"] = True
        validate(self.model)
        floor["walls"][0]["elevation"] = -1
        for kind in ("walls", "stairs", "furniture"):
            floor[kind][0]["hide_in_floor_view"] = True
        validate(self.model)
        for value in ("-1", True, None, -1.51, 3.01):
            broken = deepcopy(self.model)
            broken["floors"][0]["walls"][0]["elevation"] = value
            with self.assertRaisesRegex(InvalidProject, "Invalid wall elevation"):
                validate(broken)
        for kind in ("rooms", "areas", "walls", "stairs", "furniture"):
            for value in ("yes", 1, None, [True]):
                broken = deepcopy(self.model)
                broken["floors"][0][kind][0]["hide_in_floor_view"] = value
                with self.assertRaisesRegex(InvalidProject, "Invalid floor view setting."):
                    validate(broken)

    async def test_fixture_solar_and_weather_round_trip(self):
        floor = self.model["floors"][0]
        floor["markers"].extend(
            [
                {
                    "id": "test-lamp",
                    "kind": "light",
                    "fixture": "strip",
                    "entity": "light.test_lamp",
                    "position": [2, 3],
                },
                {
                    "id": "test-station",
                    "kind": "weather",
                    "entity": "weather.test_station",
                    "weather_entities": {
                        "rain_entity": "binary_sensor.test_rain",
                        "wind_speed_entity": "sensor.test_wind",
                    },
                    "position": [8, 4],
                },
            ]
        )
        floor.setdefault("site", {})["panels"] = [
            {
                "kind": "pv",
                "position": [8, 6],
                "entity": "sensor.test_power",
                "tilt": 28,
            },
        ]
        await self.project.commit(self.model, 0)
        restarted = Project(self.store, self.store.data)
        self.assertEqual(restarted.snapshot()["model"], self.model)
        floor["markers"][-1]["weather_entities"]["rain_entity"] = "light.test_lamp"
        with self.assertRaises(InvalidProject):
            validate(self.model)

    async def test_object_height_above_floor_round_trip(self):
        floor = self.model["floors"][0]
        floor["furniture"].append(
            {
                "id": "test-books",
                "kind": "cabinet",
                "position": [2, 3],
                "size": [0.3, 0.2],
                "elevation": 0.765,
            }
        )
        floor["markers"].append(
            {
                "id": "test-radio",
                "kind": "switch",
                "entity": "switch.test_radio",
                "position": [2, 3],
                "elevation": 1,
            }
        )
        await self.project.commit(self.model, 0)
        restarted = Project(self.store, self.store.data)
        self.assertEqual(restarted.snapshot()["model"], self.model)
        for collection, value in (
            ("furniture", 51),
            ("furniture", -10.5),
            ("markers", "1"),
            ("markers", True),
            ("markers", None),
        ):
            broken = deepcopy(self.model)
            broken["floors"][0][collection][-1]["elevation"] = value
            with self.subTest(collection=collection, value=value), self.assertRaisesRegex(
                InvalidProject, "Invalid height above the floor"
            ):
                validate(broken)

    async def test_drafts_survive_restart_without_publication(self):
        events = []
        self.project.listeners.add(events.append)
        saved = await self.project.save_draft("admin", "first", self.model, 0, 0)
        self.assertEqual(events, [])
        self.assertIsNone(self.project.snapshot("first")["model"])
        self.assertEqual(self.project.draft_snapshot("other")["drafts"], [])
        restarted = Project(self.store, self.store.data)
        draft = restarted.draft_snapshot("admin", "first")["draft"]
        self.assertEqual(draft["model"], self.model)
        await restarted.commit(
            self.model,
            0,
            project_id="first",
            owner="admin",
            draft_revision=saved["draft"]["revision"],
        )
        self.assertIsNone(restarted.draft_snapshot("admin", "first")["draft"])
        self.assertEqual(restarted.snapshot("first")["model"], self.model)

    async def test_draft_race_and_failed_save(self):
        saved = await self.project.save_draft("admin", "first", self.model, 0, 0)
        revision = saved["draft"]["revision"]
        results = await asyncio.gather(
            self.project.save_draft("admin", "first", self.model, revision, 0),
            self.project.save_draft("admin", "first", self.model, revision, 0),
            return_exceptions=True,
        )
        self.assertEqual(
            sum(isinstance(result, RevisionConflict) for result in results), 1
        )
        with self.assertRaises(RevisionConflict):
            await self.project.commit(
                self.model,
                0,
                project_id="first",
                owner="admin",
                draft_revision=revision,
            )
        before = self.project.draft_snapshot("admin", "first")
        self.store.fail = True
        with self.assertRaises(OSError):
            await self.project.save_draft(
                "admin", "first", self.model, before["draft"]["revision"], 0
            )
        self.assertEqual(self.project.draft_snapshot("admin", "first"), before)

    async def test_drafts_isolate_users_and_survive_other_publication(self):
        await self.project.save_draft("admin", "first", self.model, 0, 0)
        await self.project.save_draft("another", "first", self.model, 0, 0)
        await self.project.commit(self.model, 0, project_id="second")
        self.assertIsNotNone(self.project.draft_snapshot("another", "first")["draft"])
        self.assertNotIn("drafts", self.project.snapshot())
        revision = self.project.draft_snapshot("admin", "first")["draft"]["revision"]
        await self.project.delete_draft("admin", "first", revision)
        saved = await self.project.save_draft("admin", "first", self.model, 0, 1)
        self.assertGreater(saved["draft"]["revision"], revision)
        with self.assertRaises(RevisionConflict):
            await self.project.save_draft("admin", "first", self.model, revision, 1)

    async def test_different_projects_publish_independently(self):
        await self.project.commit(self.model, 0, project_id="first")
        await self.project.commit(
            self.model, 0, project_id="second", expected_project_revision=0
        )
        self.assertEqual(self.project.revision, 2)
        with self.assertRaises(RevisionConflict):
            await self.project.commit(
                self.model, 2, project_id="first", expected_project_revision=0
            )
        await self.project.commit(
            self.model, 0, project_id="first", expected_project_revision=1
        )

    async def test_start_views_save_clear_and_survive_restart(self):
        await self.project.commit(self.model, 0, project_id="first")
        floor_id = self.model["floors"][0]["id"]
        before = deepcopy(self.project.data["projects"])
        events = []
        self.project.listeners.add(events.append)
        camera = {"target": [1, 0.5, -2], "direction": [0, 0.6, 0.8], "zoom": 0.8}
        result = await self.project.save_view("first", "house", camera)
        self.assertEqual(result["views"], {"house": camera})
        await self.project.save_view("first", floor_id, {**camera, "zoom": 1.5})
        # A start view is not a revision: the editor's next publish still matches.
        self.assertEqual(self.project.revision, 1)
        self.assertEqual(self.project.data["projects"], before)
        self.assertEqual(events, [])
        restarted = Project(self.store, self.store.data)
        snapshot = restarted.snapshot("first")
        self.assertEqual(snapshot["views"]["house"], camera)
        self.assertEqual(snapshot["views"][floor_id]["zoom"], 1.5)
        self.assertEqual(snapshot["project_revision"], 1)
        self.assertEqual(restarted.snapshot("missing")["views"], {})
        await restarted.commit(
            self.model, 1, project_id="first", expected_project_revision=1
        )
        self.assertEqual(restarted.snapshot("first")["views"]["house"], camera)
        cleared = await restarted.save_view("first", "house", None)
        self.assertEqual(list(cleared["views"]), [floor_id])
        await restarted.save_view("first", floor_id, None)
        self.assertNotIn("first", self.store.data["views"])
        self.assertEqual(Project(self.store, self.store.data).snapshot("first")["views"], {})

    async def test_start_view_validation(self):
        await self.project.commit(self.model, 0, project_id="first")
        good = {"target": [0, 0, 0], "direction": [0.6, 0.8, 0], "zoom": 1}
        for project_id, view, camera in (
            ("missing", "house", good),
            ("../first", "house", good),
            ("first", "no-such-floor", good),
            ("first", "bad id!", good),
            ("first", 3, good),
            ("first", "house", {**good, "zoom": 0}),
            ("first", "house", {**good, "zoom": 50}),
            ("first", "house", {**good, "zoom": float("nan")}),
            ("first", "house", {**good, "zoom": True}),
            ("first", "house", {**good, "target": [0, 0]}),
            ("first", "house", {**good, "target": [0, float("inf"), 0]}),
            ("first", "house", {**good, "target": [0, "1", 0]}),
            ("first", "house", {**good, "target": [900, 0, 0]}),
            ("first", "house", {**good, "direction": [0, 2, 0]}),
            ("first", "house", {**good, "direction": [0.6, -0.8, 0]}),
            ("first", "house", {**good, "direction": [0.1, 0.1, 0.1]}),
            ("first", "house", {**good, "extra": 1}),
            ("first", "house", {"target": [0, 0, 0], "zoom": 1}),
            ("first", "house", [0, 0, 0]),
        ):
            with self.subTest(view=view, camera=camera), self.assertRaises(InvalidProject):
                await self.project.save_view(project_id, view, camera)
        self.assertEqual(self.project.snapshot("first")["views"], {})
        self.store.fail = True
        with self.assertRaises(OSError):
            await self.project.save_view("first", "house", good)
        self.assertEqual(self.project.snapshot("first")["views"], {})

    def test_old_storage_without_views_loads(self):
        stored = {
            "revision": 3,
            "default": "first",
            "projects": {"first": {"model": self.model, "previous": None, "revision": 3}},
            "drafts": {},
        }
        project = Project(self.store, deepcopy(stored))
        snapshot = project.snapshot()
        self.assertEqual(snapshot["model"], self.model)
        self.assertEqual(snapshot["views"], {})
        self.assertEqual(project.revision, 3)
        legacy = Project(self.store, {"revision": 2, "model": self.model})
        self.assertEqual(legacy.snapshot()["views"], {})

    def test_roof_validation(self):
        invalid = json.loads(json.dumps(self.model))
        invalid["floors"][-1]["roof"]["slope"] = 3
        with self.assertRaises(InvalidProject):
            validate(invalid)

    def test_extra_roofs_edge_height_and_wall_height(self):
        model = deepcopy(self.model)
        ground = model["floors"][0]
        shed = {
            "id": "shed-roof",
            "type": "slope",
            "center": [13.5, 2.5],
            "width": 3.6,
            "depth": 3.6,
            "north_height": 2.6,
            "slope": -0.15,
            "edge_height": True,
        }
        ground["roofs"] = [shed]
        ground["walls"][0]["full_height"] = 1.6
        model["floors"][-1]["roof"]["edge_height"] = True
        validate(model)

        def broken(change, message):
            copy = deepcopy(model)
            change(copy["floors"][0])
            with self.assertRaisesRegex(InvalidProject, message):
                validate(copy)

        broken(lambda f: f["roofs"][0].update(id="roof"), "roof ID")
        broken(lambda f: f["roofs"][0].pop("id"), "roof ID")
        broken(lambda f: f["roofs"].append(deepcopy(f["roofs"][0])), "roof ID")
        broken(
            lambda f: f.update(
                roofs=[{**shed, "id": f"r{i}"} for i in range(13)]
            ),
            "roof list",
        )
        broken(lambda f: f.update(roofs={"id": "x"}), "roof list")
        # The card rejects these too, so a saved project must never hold them.
        broken(lambda f: f.update(roofs=None), "roof list")
        broken(lambda f: f.update(builtins={}), "built-in height")
        broken(lambda f: f.update(builtins=False), "built-in height")
        broken(lambda f: f["roofs"][0].update(edge_height="yes"), "roof geometry")
        broken(lambda f: f["roofs"][0].update(north_height=20), "roof geometry")
        broken(lambda f: f["roofs"][0].update(type="gable", slope=-0.2), "roof geometry")
        broken(lambda f: f["walls"][0].update(full_height=0.1), "wall height")
        broken(lambda f: f["walls"][0].update(full_height=12.5), "wall height")
        broken(lambda f: f["walls"][0].update(full_height="2"), "wall height")
        broken(lambda f: f["walls"][0].update(full_height=True), "wall height")

    async def test_north_bearing_persists_and_validates(self):
        validate(self.model)
        model = {**self.model, "north_angle": 359.5}
        await self.project.commit(model, 0)
        restarted = Project(self.store, self.store.data)
        self.assertEqual(restarted.snapshot()["model"]["north_angle"], 359.5)
        for angle in (-1, 360, "90", True, None):
            with self.subTest(angle=angle), self.assertRaisesRegex(
                InvalidProject, "Invalid north bearing"
            ):
                validate({**self.model, "north_angle": angle})

    def test_cover_style_validation(self):
        opening = self.model["floors"][0]["openings"][0]
        validate(self.model)
        for style in ("auto", "shutter", "blind", "shade", "curtain", "awning"):
            with self.subTest(style=style):
                opening["cover_style"] = style
                validate(self.model)
        for style in ("roller", "", None, 3, "Shutter"):
            with self.subTest(style=style), self.assertRaisesRegex(
                InvalidProject, "Invalid cover look"
            ):
                opening["cover_style"] = style
                validate(self.model)

    def test_existing_model_and_reject_invalid(self):
        self.model["floors"][0]["walls"][0]["from_"] = ["bad", 0]
        with self.assertRaises(InvalidProject):
            validate(self.model)


    def test_outdoor_surfaces_and_slopes(self):
        model = deepcopy(self.model)
        floor = model["floors"][0]
        street = {
            "id": "area-street",
            "name": "Road",
            "polygon": [[0, 0], [10, 0], [10, 4], [0, 4]],
            "outdoor": True,
            "material": "asphalt",
            "level": 0,
            "incline": 1.5,
            "incline_toward": 90,
        }
        floor["areas"] = [*floor.get("areas", []), street, {**street, "id": "area-path", "material": "gravel"}]
        validate(model)
        for change, message in (
            ({"incline": 31}, "Invalid outdoor slope."),
            ({"incline": -1}, "Invalid outdoor slope."),
            ({"incline": "2"}, "Invalid outdoor slope."),
            ({"incline_toward": 400}, "Invalid outdoor slope."),
            ({"material": "lava"}, "Invalid outdoor material."),
        ):
            broken = deepcopy(model)
            broken["floors"][0]["areas"][-1].update(change)
            with self.assertRaisesRegex(InvalidProject, message):
                validate(broken)

    def test_outdoor_hills(self):
        model = deepcopy(self.model)
        floor = model["floors"][0]
        lawn = {
            "id": "area-lawn",
            "name": "Lawn",
            "polygon": [[0, 0], [10, 0], [10, 8], [0, 8]],
            "outdoor": True,
            "material": "grass",
            "hills": [
                {"position": [4, 4], "height": 1.2, "size": 5},
                {"position": [8, 2], "height": -0.4, "size": 2},
            ],
        }
        floor["areas"] = [*floor.get("areas", []), lawn]
        validate(model)
        hill = {"position": [4, 4], "height": 1, "size": 5}
        for hills in (
            "hill",
            [{**hill, "height": 11}],
            [{**hill, "size": 0.2}],
            [{**hill, "position": [4]}],
            [{**hill, "position": [4, "4"]}],
            [{**hill, "slope": 2}],
            [{"position": [4, 4], "height": 1}],
            [hill] * 13,
        ):
            broken = deepcopy(model)
            broken["floors"][0]["areas"][-1]["hills"] = hills
            with self.assertRaisesRegex(InvalidProject, "Invalid outdoor hills."):
                validate(broken)


    def test_room_and_builtin_heights(self):
        model = deepcopy(self.model)
        floor = model["floors"][0]
        floor["rooms"][0]["elevation"] = 0.45
        floor["rooms"][-1]["elevation"] = -0.3
        floor.setdefault("builtins", []).append(
            {"id": "test-hearth", "kind": "fireplace", "rect": [1, 1, 1, 0.5], "elevation": 0.4}
        )
        validate(model)
        for value in (3, -1.5, 0):
            changed = deepcopy(model)
            changed["floors"][0]["rooms"][0]["elevation"] = value
            validate(changed)
        for value in (3.1, -1.6, "0.4", True, None):
            broken = deepcopy(model)
            broken["floors"][0]["rooms"][0]["elevation"] = value
            with self.subTest(room=value), self.assertRaisesRegex(
                InvalidProject, "Invalid room floor height."
            ):
                validate(broken)
        for value in (10.5, -3.5, "1", None):
            broken = deepcopy(model)
            broken["floors"][0]["builtins"][-1]["elevation"] = value
            with self.subTest(builtin=value), self.assertRaisesRegex(
                InvalidProject, "Invalid built-in height."
            ):
                validate(broken)
        broken = deepcopy(model)
        broken["floors"][0]["builtins"] = {"id": "hearth"}
        with self.assertRaisesRegex(InvalidProject, "Invalid built-in height."):
            validate(broken)

if __name__ == "__main__":
    unittest.main()

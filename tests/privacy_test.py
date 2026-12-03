"""Release audit regression tests using entirely fictional private data."""

import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from zipfile import ZipFile

spec = importlib.util.spec_from_file_location(
    "release", Path(__file__).resolve().parents[1] / "tools/package-release.py"
)
release = importlib.util.module_from_spec(spec)
spec.loader.exec_module(release)


class PrivacyTests(unittest.TestCase):
    def test_links_are_collected_from_all_model_fields(self):
        with tempfile.TemporaryDirectory() as directory:
            reference = Path(directory) / "reference.json"
            reference.write_text(
                json.dumps(
                    {
                        "schema": 1,
                        "id": "fictional-private-model",
                        "metadata": {"source": "sensor.private_test_probe"},
                        "floors": [],
                    }
                ),
                encoding="utf-8",
            )
            terms = release.private_terms([reference], [])
            self.assertIn(b"sensor.private_test_probe", terms)
            with self.assertRaises(ValueError):
                release.audit_file(
                    Path("example.js"),
                    b"const source = 'sensor.private_test_probe';",
                    terms,
                    set(),
                )

    def test_paths_and_metadata_are_scanned(self):
        # Construct a fictional local path at runtime; no developer machine path is a fixture.
        local_path = (
            "Z:" + "/" + "Users" + "/" + "fictional-user" + "/model.json"
        ).encode()
        with self.assertRaises(ValueError):
            release.audit_file(Path("asset.glb"), local_path, set(), set())
        escaped_path = json.dumps(local_path.decode().replace("/", chr(92))).encode()
        with self.assertRaises(ValueError):
            release.audit_file(Path("example.json"), escaped_path, set(), set())
        with self.assertRaises(ValueError):
            release.audit_file(
                Path("private-test-owner.json"), b"{}", {b"private-test-owner"}, set()
            )

    def test_private_outline_is_rejected(self):
        polygon = [[11, 13], [17, 13], [17, 19], [11, 19]]
        with tempfile.TemporaryDirectory() as directory:
            reference = Path(directory) / "reference.json"
            reference.write_text(
                json.dumps({"floors": [{"footprint": polygon}]}), encoding="utf-8"
            )
            signatures = release.geometry_fingerprints([reference])
            with self.assertRaises(ValueError):
                release.audit_file(
                    Path("example.json"),
                    json.dumps(polygon, indent=2).encode(),
                    set(),
                    signatures,
                )
            release.audit_file(
                Path("helper.js"), b"const dimensions = [4, 4];", set(), signatures
            )

    def test_private_inventory_and_demo_links(self):
        with tempfile.TemporaryDirectory() as directory:
            inventory = Path(directory) / "inventory.json"
            inventory.write_text(
                json.dumps([{"entity_id": "sensor.private_probe"}]), encoding="utf-8"
            )
            terms = release.private_terms([], [], [inventory])
            self.assertEqual(terms, {b"sensor.private_probe"})
            path = Path("example.json")
            release.audit_file(path, b'"binary_sensor.private_probe"', terms, set())
            with self.assertRaises(ValueError):
                release.audit_file(path, b'"sensor.private_probe"', terms, set())
        self.assertTrue(
            release.has_binding({"floors": [{"site": {"weather_entity": "weather.example"}}]})
        )
        self.assertTrue(
            release.has_binding({"floors": [{"areas": [{"ha_area": "example"}]}]})
        )
        self.assertFalse(
            release.has_binding({"floors": [{"furniture": [{"entity": ""}]}]})
        )

    def test_archive_audits_members_and_bytes(self):
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / "archive.zip"
            payloads = {Path("README.md"): b"approved"}
            release.archive(payloads, destination)
            with self.assertRaisesRegex(ValueError, "differs"):
                release.verify_archive({Path("README.md"): b"unexpected"}, destination)
            with ZipFile(destination, "a") as archive:
                archive.writestr("unexpected.json", b"{}")
            with self.assertRaisesRegex(ValueError, "unexpected archive contents"):
                release.verify_archive(payloads, destination)

    def test_archives_have_reproducible_metadata(self):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "source.zip"
            payloads = {Path("README.md"): b"# Fictional release"}
            release.archive(payloads, output)
            first = output.read_bytes()
            release.archive(payloads, output)
            self.assertEqual(first, output.read_bytes())
            with ZipFile(output) as archive:
                info = archive.infolist()[0]
                self.assertEqual(info.filename, "README.md")
                self.assertEqual(info.date_time, (2020, 1, 1, 0, 0, 0))
                self.assertEqual(info.extra, b"")


if __name__ == "__main__":
    unittest.main()

"""Verify the public release tree and build two archives from approved files."""

import argparse
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
COMPONENT = Path("custom_components/dimensional_home")
FRONTEND = COMPONENT / "frontend"
CATALOG = FRONTEND / "assets/catalog.json"
ROOT_FILES = {
    ".github/workflows/validate.yml",
    ".github/workflows/release.yml",
    ".github/ISSUE_TEMPLATE/bug_report.yml",
    ".gitignore",
    ".gitattributes",
    "README.md",
    "CHANGELOG.md",
    "hacs.json",
    "package.json",
    "tests/project_test.py",
    "tests/workflow.cjs",
    "tools/package-release.py",
    "tools/bump-version.py",
    "docs/images/dashboard-evening.png",
    "docs/images/dashboard-house.png",
    "docs/images/dashboard-upstairs.png",
    "docs/images/editor.png",
    "ROADMAP.md",
    "ARCHITECTURE.md",
    "PRIVACY.md",
    "tests/geometry_test.mjs",
    "tests/privacy_test.py",
    "tests/catalog_setup_test.mjs",
    "tests/room_move_test.mjs",
    "tests/roof_test.mjs",
    "tests/floor_view_test.mjs",
    "tests/cover_test.mjs",
}
COMPONENT_FILES = {
    "__init__.py",
    "project.py",
    "config_flow.py",
    "manifest.json",
    "strings.json",
    "translations/en.json",
    "translations/de.json",
    "brand/icon.png",
    "brand/icon@2x.png",
}
FRONTEND_FILES = {
    "area-data.js",
    "card-config.js",
    "catalog-models.js",
    "cover-visuals.js",
    "demo-model.json",
    "device-review.js",
    "display-card.js",
    "editor-layout.js",
    "editor-model.js",
    "editor-panel.js",
    "editor-plan.js",
    "editor-style.js",
    "effect-particles.js",
    "entity-types.js",
    "floor-reference.js",
    "floor-view.js",
    "furnishing-data.js",
    "geometry-repair.js",
    "home-card.js",
    "home-scene.js",
    "geometry-data.js",
    "i18n.js",
    "house-check.js",
    "house-feedback.js",
    "landscape.js",
    "live-effects.js",
    "motion-budget.js",
    "outdoor-objects.js",
    "roof-data.js",
    "scene-details.js",
    "seasonal-details.js",
    "state-model.js",
    "static-batches.js",
    "version.js",
    "import-review.js",
    "setup-model.js",
    "visuals.js",
    "assets/catalog.json",
    "assets/KENNEY-CC0.txt",
    "vendor/THREE-LICENSE.txt",
    "vendor/three.module.js",
    "vendor/GLTFLoader.js",
    "vendor/GLTFExporter.js",
    "vendor/OrbitControls.js",
    "vendor/BufferGeometryUtils.js",
}
ENTITY = re.compile(r"^[a-z_]+\.[a-z0-9_]+$")
INSTALL_DOCS = {"ARCHITECTURE.md", "CHANGELOG.md", "LICENSE", "PRIVACY.md", "README.md"}
ZIP_TIMESTAMP = (2020, 1, 1, 0, 0, 0)
ZIP_PERMISSIONS = 0o100644 << 16
TEXT_EXTENSIONS = {
    ".cjs", ".css", ".html", ".js", ".json", ".md", ".mjs", ".py", ".svg", ".txt",
    ".yaml", ".yml",
}
BINDING_KEYS = {
    "area_id", "cover", "device_id", "entities", "entity", "ha_area", "ha_area_id",
}
PRIVATE_HOST = re.compile(
    rb"https?://(?:"
    rb"10\.\d{1,3}\.|192\.168\.|172\.(?:1[6-9]|2[0-9]|3[01])\.|"
    rb"[a-z0-9.-]+\.(?:local|nabu\.casa)(?=[:/?#]|[^a-z0-9.-]|$)"
    rb")",
    re.I,
)
TOKEN = re.compile(rb"\beyJ[A-Za-z0-9_-]{12,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b")


def read_json(data):
    return json.loads(data.decode("utf-8-sig"))


def private_terms(paths, extra, inventories=()):
    terms = set(extra)

    def walk(value):
        if isinstance(value, str) and ENTITY.fullmatch(value) and value != "sun.sun":
            terms.add(value)
        elif isinstance(value, list):
            for item in value:
                walk(item)
        elif isinstance(value, dict):
            for item in value.values():
                walk(item)

    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        model = data.get("model", data)
        terms.update(
            value
            for key in ("id", "modelId", "name", "credits")
            if isinstance(value := model.get(key), str) and len(value) > 3
        )
        # Entity links may also appear in custom metadata, furniture, or future fields.
        walk(model)
        for key in ("author", "owner", "email", "address", "server_url"):
            value = model.get(key)
            if isinstance(value, str) and len(value) > 3:
                terms.add(value)
    for path in inventories:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        records = data.get("entities", []) if isinstance(data, dict) else data
        if not isinstance(records, list) or not records:
            raise ValueError("A private inventory must contain entity records.")
        for record in records:
            if not isinstance(record, dict) or not (
                isinstance(record.get("entity_id"), str)
                and ENTITY.fullmatch(record["entity_id"])
            ):
                raise ValueError("A private inventory contains an invalid entity record.")
            walk(record["entity_id"])

    return {term.casefold().encode() for term in terms if term}


def geometry_fingerprints(paths):
    """Match complete private outlines without banning common room dimensions."""
    fingerprints = set()
    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8-sig"))
        model = data.get("model", data)
        for floor in model.get("floors", [model]):
            polygons = [floor.get("footprint", [])]
            for collection in ("rooms", "areas"):
                polygons.extend(
                    item.get("polygon", []) for item in floor.get(collection, [])
                )
            polygons.extend(
                area.get("polygon", [])
                for area in (floor.get("site") or {}).get("surfaces", [])
            )
            for polygon in polygons:
                if len(polygon) >= 4:
                    fingerprints.add(json.dumps(polygon, separators=(",", ":")))
    return fingerprints


def audit_file(relative, data, terms, fingerprints):
    """Scan payloads and paths; private comparison values stay outside the release."""
    name = relative.as_posix()
    normalized_data = data.lower()
    normalized_name = name.casefold().encode()
    if relative.suffix in TEXT_EXTENSIONS:
        decoded = data.decode("utf-8-sig")
        normalized_data = decoded.casefold().encode()
    for term in terms:
        if term not in normalized_data and term not in normalized_name:
            continue
        if ENTITY.fullmatch(term.decode()):
            exact_entity = rb"(?<![a-z0-9_.])" + re.escape(term) + rb"(?![a-z0-9_])"
            if not (
                re.search(exact_entity, normalized_data)
                or re.search(exact_entity, normalized_name)
            ):
                continue
        raise ValueError(f"A private reference was found in {name}.")
    if PRIVATE_HOST.search(data) or TOKEN.search(data):
        raise ValueError(f"A private host or credential pattern was found in {name}.")
    if re.search(
        rb"[A-Za-z]:[\\/]+(?:Users|Documents and Settings)[\\/]+", data, re.I
    ) or re.search(rb"/(?:Users|home)/[A-Za-z0-9_. -]+/", data):
        raise ValueError(f"A local user path was found in {name}.")
    if fingerprints and relative.suffix in TEXT_EXTENSIONS:
        compact = re.sub(r"\s+", "", decoded)
        compact = compact.replace(",]", "]")
        if any(fingerprint in compact for fingerprint in fingerprints):
            raise ValueError(
                f"Private floor-plan geometry was found in {relative.as_posix()}."
            )


def has_binding(value):
    if isinstance(value, dict):
        return any(
            (
                item
                and (
                    key in BINDING_KEYS
                    or key.endswith(("_entity", "_entity_id", "_entities"))
                )
            )
            or has_binding(item)
            for key, item in value.items()
        )
    if isinstance(value, list):
        return any(has_binding(item) for item in value)
    return isinstance(value, str) and bool(ENTITY.fullmatch(value))


def audit(paths, extra, publishing, inventories=()):
    files = set(map(Path, ROOT_FILES))
    files.update(COMPONENT / name for name in COMPONENT_FILES)
    files.update(FRONTEND / name for name in FRONTEND_FILES)
    if (ROOT / "LICENSE").is_file():
        files.add(Path("LICENSE"))
    catalog_bytes = (ROOT / CATALOG).read_bytes()
    catalog = read_json(catalog_bytes)
    assets = {entry["asset"] for entry in catalog}
    if len(assets) != 140 or any(
        not re.fullmatch("kenney-[a-z0-9-]+", name) for name in assets
    ):
        raise ValueError("Unexpected furniture asset list.")
    files.update(
        FRONTEND / "assets" / (asset + ext)
        for asset in assets
        for ext in (".glb", ".webp")
    )

    disk_files = {
        item.relative_to(ROOT)
        for item in ROOT.rglob("*")
        if item.is_file()
        and not {".git", "__pycache__"} & set(item.relative_to(ROOT).parts)
    }
    if files != disk_files:
        names = ", ".join(sorted(path.as_posix() for path in files ^ disk_files))
        raise ValueError("The release contains missing or unapproved paths: " + names)
    if any(
        (ROOT / relative).is_symlink()
        or not (ROOT / relative).resolve().is_relative_to(ROOT)
        for relative in files
    ):
        raise ValueError(
            "The release must only contain regular files from its own tree."
        )

    payloads = {
        relative: catalog_bytes if relative == CATALOG else (ROOT / relative).read_bytes()
        for relative in sorted(files)
    }
    demo = read_json(payloads[FRONTEND / "demo-model.json"])
    if (
        demo["id"] != "dimensional-home-demo"
        or has_binding(demo)
        or any(floor.get("reference_image") for floor in demo["floors"])
    ):
        raise ValueError(
            "The public demo must use fictional geometry without live bindings "
            "or floor-plan reference images."
        )

    terms = private_terms(paths, extra, inventories)
    fingerprints = geometry_fingerprints(paths)
    for relative, data in payloads.items():
        audit_file(relative, data, terms, fingerprints)

    manifest = read_json(payloads[COMPONENT / "manifest.json"])
    if (
        manifest["domain"] != "dimensional_home"
        or manifest["name"] != "Dimensional Home"
    ):
        raise ValueError("The integration manifest uses an unexpected name or domain.")
    if read_json(payloads[Path("hacs.json")])["name"] != manifest["name"]:
        raise ValueError("The HACS display name must match the integration.")
    version = manifest["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Invalid release version.")
    expected_source = {
        COMPONENT / "__init__.py": f'STATIC_URL = "/dimensional_home/static/{version}"',
        FRONTEND / "version.js": f"export const VERSION = '{version}';",
    }
    for file, expected in expected_source.items():
        if expected not in payloads[file].decode("utf-8").splitlines():
            raise ValueError(f"The release version in {file} does not match the manifest.")
    if read_json(payloads[Path("package.json")])["version"] != version:
        raise ValueError(
            "The release version in package.json does not match the manifest."
        )
    if publishing:
        github = r"https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+"
        if (
            not re.fullmatch(github, manifest.get("documentation", ""))
            or manifest.get("issue_tracker") != manifest["documentation"] + "/issues"
            or not manifest.get("codeowners")
            or Path("LICENSE") not in files
        ):
            raise ValueError(
                "Add the repository URL, issue tracker, maintainer and code license "
                "before publishing."
            )
    print(
        f"Audited {len(files)} approved files against {len(paths)} private model(s), "
        f"{len(inventories)} inventory file(s), and {len(extra)} additional term(s)."
    )
    return payloads, version


def verify_archive(payloads, destination):
    with ZipFile(destination) as output:
        if output.comment or output.namelist() != [file.as_posix() for file in payloads]:
            raise ValueError(
                f"{destination.name} has unexpected archive contents or comments."
            )
        for info, (relative, data) in zip(output.infolist(), payloads.items()):
            if (
                info.date_time != ZIP_TIMESTAMP
                or info.external_attr != ZIP_PERMISSIONS
                or info.create_system != 3
                or info.extra
                or info.comment
            ):
                raise ValueError(f"{destination.name} has unexpected metadata in {relative}.")
            if output.read(info) != data:
                raise ValueError(
                    f"{destination.name} differs from the audited copy of {relative}."
                )
    print(f"Verified {destination.name} ({len(payloads)} files)")


def archive(payloads, destination):
    with ZipFile(destination, "w", compression=ZIP_DEFLATED) as output:
        for relative, data in payloads.items():
            # Reproducible archives reveal neither local paths nor filesystem timestamps.
            info = ZipInfo(relative.as_posix(), date_time=ZIP_TIMESTAMP)
            info.compress_type = ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = ZIP_PERMISSIONS
            output.writestr(info, data)
    verify_archive(payloads, destination)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--private-model", type=Path, action="append", default=[])
    parser.add_argument("--private-term", action="append", default=[])
    parser.add_argument("--private-inventory", type=Path, action="append", default=[])
    parser.add_argument("--output-dir", type=Path, default=ROOT.parent)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--audit-only", action="store_true")
    modes.add_argument("--check-archives", action="store_true")
    parser.add_argument("--publishing", action="store_true")
    args = parser.parse_args()
    payloads, version = audit(
        args.private_model, args.private_term, args.publishing, args.private_inventory
    )
    if args.audit_only:
        return
    output_dir = args.output_dir.resolve()
    if output_dir.is_relative_to(ROOT):
        parser.error("--output-dir must be outside the audited source tree")
    archives = {
        f"dimensional-home-{version}-source.zip": payloads,
        f"dimensional-home-{version}-install.zip": {
            file: data
            for file, data in payloads.items()
            if file.is_relative_to(COMPONENT) or file.as_posix() in INSTALL_DOCS
        },
    }
    if args.check_archives:
        for name, contents in archives.items():
            verify_archive(contents, output_dir / name)
        return
    output_dir.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output_dir) as temporary:
        staging = Path(temporary)
        for name, contents in archives.items():
            archive(contents, staging / name)
        for name in archives:
            (staging / name).replace(output_dir / name)


if __name__ == "__main__":
    main()

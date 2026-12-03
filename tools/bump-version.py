"""Set the release version everywhere it is declared.

Usage: python -B tools/bump-version.py 1.0.1

The manifest is the source of truth. tools/package-release.py refuses to
package a tree where any of these files disagree with it.
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COMPONENT = ROOT / "custom_components" / "dimensional_home"


def replace(path, pattern, replacement):
    text = path.read_text(encoding="utf-8")
    updated, count = re.subn(pattern, replacement, text)
    if count == 0:
        raise SystemExit(f"No version found in {path.relative_to(ROOT)}")
    path.write_text(updated, encoding="utf-8", newline="\n")


def main():
    if len(sys.argv) != 2 or not re.fullmatch(r"\d+\.\d+\.\d+", sys.argv[1]):
        raise SystemExit(__doc__)
    version = sys.argv[1]
    for path in (COMPONENT / "manifest.json", ROOT / "package.json"):
        replace(path, r'"version":\s*"\d+\.\d+\.\d+"', f'"version": "{version}"')
        json.loads(path.read_text(encoding="utf-8"))
    replace(
        COMPONENT / "__init__.py",
        r'STATIC_URL = "/dimensional_home/static/\d+\.\d+\.\d+"',
        f'STATIC_URL = "/dimensional_home/static/{version}"',
    )
    replace(
        COMPONENT / "frontend" / "version.js",
        r"export const VERSION = '\d+\.\d+\.\d+';",
        f"export const VERSION = '{version}';",
    )
    print(f"Version set to {version}. Add a CHANGELOG.md entry before packaging.")


if __name__ == "__main__":
    main()

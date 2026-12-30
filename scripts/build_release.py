#!/usr/bin/env python3
"""Build the distributable release zip and SHA256SUMS.txt for T3 Prism."""
from __future__ import annotations

import hashlib
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INCLUDE_FILES = [
    "README.md",
    "README.en.md",
    "LICENSE",
    "CHANGELOG.md",
    "VERSION",
    "plugin.json",
    "physics.js",
    "shader.js",
    "enhance.js",
    "vial.js",
    "toolbox.js",
    "effort.js",
    "settings.js",
    "web.js",
    "prism.css",
    "server.mjs",
]
INCLUDE_DIRS = ["scripts", "tests", "screenshots"]


def collect():
    files = []
    for name in INCLUDE_FILES:
        path = ROOT / name
        if not path.is_file():
            raise SystemExit(f"Missing required file: {name}")
        files.append(path)
    for folder in INCLUDE_DIRS:
        base = ROOT / folder
        if not base.is_dir():
            continue
        for path in sorted(base.rglob("*")):
            if not path.is_file():
                continue
            if "__pycache__" in path.parts or path.suffix in (".pyc", ".log"):
                continue
            files.append(path)
    return files


def main() -> int:
    version = (ROOT / "VERSION").read_text(encoding="utf8").strip()
    manifest = json.loads((ROOT / "plugin.json").read_text(encoding="utf8"))
    manifest_version = str(manifest.get("version") or "").strip()
    if manifest_version != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs plugin.json={manifest_version!r}")
    name = f"t3code-prism-v{version}.zip"
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    archive = dist / name
    files = collect()
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path in files:
            zf.write(path, path.relative_to(ROOT).as_posix())
    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    sums = dist / "SHA256SUMS.txt"
    sums.write_text(f"{digest}  {name}\n", encoding="utf8")
    print(f"Built {archive.relative_to(ROOT)} ({archive.stat().st_size} bytes)")
    print(f"SHA-256 {digest}")
    print(f"Entries {len(files)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Build the slim, reproducible distributable release zip and SHA256SUMS.txt for T3 Prism."""
from __future__ import annotations

import hashlib
import json
import re
import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAX_ARCHIVE_BYTES = 550 * 1024  # 550 KiB runtime package budget
FIXED_ZIP_DATE = (2026, 1, 1, 0, 0, 0)

# Strict runtime-only whitelist (excludes screenshots/, tests/, caches, and build outputs).
INCLUDE_FILES = (
    "CHANGELOG.md",
    "LICENSE",
    "README.en.md",
    "README.md",
    "VERSION",
    "context-engine.mjs",
    "effort.js",
    "enhance.js",
    "lib/prism-storage.mjs",
    "mcp/prism-context-mcp.mjs",
    "physics.js",
    "plugin.json",
    "prism.css",
    "scripts/build_release.py",
    "scripts/safe_install.py",
    "scripts/sync_context_engine.py",
    "server.mjs",
    "settings.js",
    "shader.js",
    "toolbox.js",
    "vial.js",
    "web.js",
)


def collect() -> list[tuple[Path, str]]:
    items: list[tuple[Path, str]] = []
    for rel in sorted(INCLUDE_FILES):
        path = ROOT / rel
        if not path.is_file():
            raise SystemExit(f"Missing required runtime file: {rel}")
        items.append((path, rel))
    return items


def check_version_consistency() -> str:
    version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
    manifest = json.loads((ROOT / "plugin.json").read_text(encoding="utf-8"))
    manifest_version = str(manifest.get("version") or "").strip()
    if manifest_version != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs plugin.json={manifest_version!r}")

    engine_src = (ROOT / "context-engine.mjs").read_text(encoding="utf-8")
    m_eng = re.search(r'CONTEXT_ENGINE_VERSION\s*=\s*"([^"]+)"', engine_src)
    if not m_eng or m_eng.group(1) != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs context-engine.mjs={m_eng.group(1) if m_eng else None!r}")

    mcp_src = (ROOT / "mcp" / "prism-context-mcp.mjs").read_text(encoding="utf-8")
    m_mcp = re.search(r'MCP_VERSION\s*=\s*"([^"]+)"', mcp_src)
    if not m_mcp or m_mcp.group(1) != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs mcp/prism-context-mcp.mjs={m_mcp.group(1) if m_mcp else None!r}")

    changelog_src = (ROOT / "CHANGELOG.md").read_text(encoding="utf-8")
    m_chg = re.search(r"^##\s+\[?v?(\d+\.\d+\.\d+)\]?", changelog_src, flags=re.M)
    if not m_chg or m_chg.group(1) != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs CHANGELOG top={m_chg.group(1) if m_chg else None!r}")

    server_src = (ROOT / "server.mjs").read_text(encoding="utf-8")
    m_srv = re.search(r'return typeof parsed\?\.version === "string" && parsed\.version\.trim\(\) \? parsed\.version\.trim\(\) : "([^"]+)";', server_src)
    if not m_srv or m_srv.group(1) != version:
        raise SystemExit(f"Version mismatch: VERSION={version!r} vs server.mjs fallback={m_srv.group(1) if m_srv else None!r}")
    return version


def main() -> int:
    sync_res = subprocess.run(
        [sys.executable, "-B", "-X", "utf8", str(ROOT / "scripts" / "sync_context_engine.py"), "--check"],
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    if sync_res.returncode != 0:
        raise SystemExit((sync_res.stderr or sync_res.stdout or "sync check failed").strip())

    version = check_version_consistency()
    name = f"t3code-prism-v{version}.zip"
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    for stale in dist.glob("t3code-prism-v*.zip"):
        if stale.name != name:
            stale.unlink(missing_ok=True)
    archive = dist / name
    files = collect()

    # Deterministic reproducible zip: sorted paths, fixed timestamps, normalized Unix file modes.
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for path, arcname in files:
            zi = zipfile.ZipInfo(arcname, date_time=FIXED_ZIP_DATE)
            zi.compress_type = zipfile.ZIP_DEFLATED
            zi.create_system = 3  # Unix
            is_exec = arcname.startswith("scripts/") or arcname == "mcp/prism-context-mcp.mjs"
            zi.external_attr = (0o100755 if is_exec else 0o100644) << 16
            data = path.read_bytes()
            # Normalize CRLF -> LF for reproducible cross-OS digests inside text assets.
            data = data.replace(b"\r\n", b"\n")
            zf.writestr(zi, data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)

    size = archive.stat().st_size
    if size > MAX_ARCHIVE_BYTES:
        raise SystemExit(f"Archive exceeds runtime budget: {size} bytes > {MAX_ARCHIVE_BYTES} bytes")

    digest = hashlib.sha256(archive.read_bytes()).hexdigest()
    sums = dist / "SHA256SUMS.txt"
    sums.write_text(f"{digest}  {name}\n", encoding="utf-8", newline="\n")
    print(f"Built {archive.relative_to(ROOT)} ({size} bytes)")
    print(f"SHA-256 {digest}")
    print(f"Entries {len(files)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

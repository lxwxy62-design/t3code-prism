#!/usr/bin/env python3
"""Sync single-source modules for T3 Prism (atomic, raw-EOL preserving, unique-marker checked).

Maintains 3 deterministic sync targets:
1. context-engine.mjs -> server.mjs (CONTEXT_ENGINE_BEGIN/END)
2. lib/prism-storage.mjs (PRISM_STORAGE_EXPORT_BEGIN/END) -> server.mjs (PRISM_STORAGE_BEGIN/END)
3. context-engine.mjs (PRISM_REDACT_EXPORT_BEGIN/END) -> physics.js (PRISM_REDACT_BEGIN/END)
"""
from __future__ import annotations

import os
import re
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
ENGINE_PATH = ROOT / "context-engine.mjs"
STORAGE_PATH = ROOT / "lib" / "prism-storage.mjs"
SERVER_PATH = ROOT / "server.mjs"
PHYSICS_PATH = ROOT / "physics.js"

ENGINE_BEGIN = "// >>> CONTEXT_ENGINE_BEGIN (auto-synced from context-engine.mjs — do not edit directly)"
ENGINE_END = "// <<< CONTEXT_ENGINE_END"

STORAGE_SRC_BEGIN = "// >>> PRISM_STORAGE_EXPORT_BEGIN (synced inline into server.mjs)"
STORAGE_SRC_END = "// <<< PRISM_STORAGE_EXPORT_END"
STORAGE_DST_BEGIN = "// >>> PRISM_STORAGE_BEGIN (auto-synced from lib/prism-storage.mjs — do not edit directly)"
STORAGE_DST_END = "// <<< PRISM_STORAGE_END"

REDACT_SRC_BEGIN = "// >>> PRISM_REDACT_EXPORT_BEGIN (single source synced into physics.js)"
REDACT_SRC_END = "// <<< PRISM_REDACT_EXPORT_END"
REDACT_DST_BEGIN = "// >>> PRISM_REDACT_BEGIN (auto-synced from context-engine.mjs — do not edit directly)"
REDACT_DST_END = "// <<< PRISM_REDACT_END"

EXPORT_PREFIX_RE = re.compile(r"^export\s+(?=(?:const|let|var|function|async\s+function|class)\b)", re.M)


def _read_bytes_eol(path: Path) -> tuple[str, str]:
    raw = path.read_bytes()
    text = raw.decode("utf-8")
    eol = "\r\n" if b"\r\n" in raw else "\n"
    return text.replace("\r\n", "\n"), eol


def _atomic_write_bytes(path: Path, data: bytes) -> None:
    fd, tmp_name = tempfile.mkstemp(prefix=f".{path.name}.", suffix=".tmp", dir=str(path.parent))
    try:
        with os.fdopen(fd, "wb") as fh:
            fh.write(data)
            fh.flush()
            os.fsync(fh.fileno())
        os.replace(tmp_name, path)
    except Exception:
        try:
            os.unlink(tmp_name)
        except OSError:
            pass
        raise


def _atomic_write_text(path: Path, text: str, eol: str) -> None:
    payload = text.replace("\n", "\r\n") if eol == "\r\n" else text
    _atomic_write_bytes(path, payload.encode("utf-8"))


def _extract_unique_block(text: str, begin: str, end: str, label: str) -> str:
    b_cnt = text.count(begin)
    e_cnt = text.count(end)
    if b_cnt != 1 or e_cnt != 1:
        raise ValueError(f"Expected unique markers for {label}, found begin={b_cnt} end={e_cnt}")
    b_idx = text.index(begin)
    e_idx = text.index(end)
    if e_idx <= b_idx:
        raise ValueError(f"Reversed markers for {label}")
    inner = text[b_idx + len(begin) : e_idx].strip()
    return inner


def _replace_unique_block(text: str, begin: str, end: str, block: str, label: str) -> tuple[str, bool, str]:
    b_cnt = text.count(begin)
    e_cnt = text.count(end)
    if b_cnt != 1 or e_cnt != 1:
        return text, False, f"SYNC_ERROR: Expected unique markers for {label}, found begin={b_cnt} end={e_cnt}"
    b_idx = text.index(begin)
    e_idx = text.index(end)
    if e_idx <= b_idx:
        return text, False, f"SYNC_ERROR: Reversed markers for {label}"
    existing = text[b_idx : e_idx + len(end)]
    if existing == block:
        return text, False, ""
    updated = text[:b_idx] + block + text[e_idx + len(end) :]
    return updated, True, ""


def _build_engine_block(engine_norm: str) -> str:
    stripped = EXPORT_PREFIX_RE.sub("", engine_norm.strip())
    return f"{ENGINE_BEGIN}\n{stripped}\n{ENGINE_END}"


def _build_storage_block(storage_norm: str) -> str:
    inner = _extract_unique_block(storage_norm, STORAGE_SRC_BEGIN, STORAGE_SRC_END, "lib/prism-storage.mjs")
    stripped = EXPORT_PREFIX_RE.sub("", inner)
    return f"{STORAGE_DST_BEGIN}\n{stripped}\n{STORAGE_DST_END}"


def _build_redact_block(engine_norm: str) -> str:
    inner = _extract_unique_block(engine_norm, REDACT_SRC_BEGIN, REDACT_SRC_END, "context-engine.mjs redact")
    stripped = EXPORT_PREFIX_RE.sub("", inner)
    return (
        f"{REDACT_DST_BEGIN}\n"
        "const _t3pRedactEngine = (() => {\n"
        f"{stripped}\n"
        "  return { redactSecrets, redactCliArgs };\n"
        "})();\n"
        "function t3pRedactCliArgs(text, depth = 0) {\n"
        "  return _t3pRedactEngine.redactCliArgs(text, depth);\n"
        "}\n"
        "function t3pRedactTitleSecrets(text) {\n"
        "  return _t3pRedactEngine.redactSecrets(text);\n"
        "}\n"
        f"{REDACT_DST_END}"
    )


def main() -> int:
    mode = sys.argv[1] if len(sys.argv) > 1 else "--check"
    if mode not in ("--write", "--check"):
        print(f"Usage: {Path(__file__).name} [--write|--check]", file=sys.stderr)
        return 2

    engine_norm, _ = _read_bytes_eol(ENGINE_PATH)
    storage_norm, _ = _read_bytes_eol(STORAGE_PATH)
    server_norm, server_eol = _read_bytes_eol(SERVER_PATH)
    physics_norm, physics_eol = _read_bytes_eol(PHYSICS_PATH)

    try:
        engine_block = _build_engine_block(engine_norm)
        storage_block = _build_storage_block(storage_norm)
        redact_block = _build_redact_block(engine_norm)
    except ValueError as exc:
        print(f"SYNC_ERROR: {exc}", file=sys.stderr)
        return 1

    s1, s1_dirty, err1 = _replace_unique_block(server_norm, ENGINE_BEGIN, ENGINE_END, engine_block, "server.mjs CONTEXT_ENGINE")
    if err1:
        print(err1, file=sys.stderr)
        return 1
    s2, s2_dirty, err2 = _replace_unique_block(s1, STORAGE_DST_BEGIN, STORAGE_DST_END, storage_block, "server.mjs PRISM_STORAGE")
    if err2:
        print(err2, file=sys.stderr)
        return 1
    p1, p1_dirty, err3 = _replace_unique_block(physics_norm, REDACT_DST_BEGIN, REDACT_DST_END, redact_block, "physics.js PRISM_REDACT")
    if err3:
        print(err3, file=sys.stderr)
        return 1

    if mode == "--check":
        drifts = []
        if s1_dirty:
            drifts.append("server.mjs:CONTEXT_ENGINE")
        if s2_dirty:
            drifts.append("server.mjs:PRISM_STORAGE")
        if p1_dirty:
            drifts.append("physics.js:PRISM_REDACT")
        if drifts:
            print(f"SYNC_ERROR: Out of sync: {', '.join(drifts)}", file=sys.stderr)
            return 1
        print("SYNC_OK: context-engine.mjs + lib/prism-storage.mjs == server.mjs + physics.js")
        return 0

    orig_server_bytes = SERVER_PATH.read_bytes() if (s1_dirty or s2_dirty) else None
    server_updated = False
    try:
        if s1_dirty or s2_dirty:
            _atomic_write_text(SERVER_PATH, s2, server_eol)
            server_updated = True
        if p1_dirty:
            _atomic_write_text(PHYSICS_PATH, p1, physics_eol)
    except Exception:
        if server_updated and orig_server_bytes is not None:
            try:
                _atomic_write_bytes(SERVER_PATH, orig_server_bytes)
            except OSError:
                pass
        raise
    print("SYNC_WROTE: updated server.mjs and physics.js atomically")
    return 0


if __name__ == "__main__":
    sys.exit(main())

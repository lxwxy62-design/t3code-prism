#!/usr/bin/env python3
"""Safe offline stage, doctor, and detached restart installer for T3 Prism."""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import re
import secrets
import shutil
import sqlite3
import struct
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Any


def _atomic_copy_replace(
    src: Path,
    dst: Path,
    expected_sha256: str,
    verify_after_replace: bool = True,
) -> str:
    """Copy src to a same-volume exclusive temp file, verify SHA-256, and atomically os.replace onto dst."""
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp_path: Path | None = None
    for _ in range(16):
        cand = dst.parent / f".{dst.name}.swap.{os.getpid()}.{secrets.token_hex(4)}.tmp"
        try:
            fd = os.open(str(cand), os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
            tmp_path = cand
            break
        except FileExistsError:
            continue
    if tmp_path is None:
        raise RuntimeError(f"Could not allocate unique same-volume swap temp file in {dst.parent}")
    try:
        hasher = hashlib.sha256()
        with os.fdopen(fd, "wb") as out_f, src.open("rb") as in_f:
            while True:
                chunk = in_f.read(1024 * 1024)
                if not chunk:
                    break
                out_f.write(chunk)
                hasher.update(chunk)
            out_f.flush()
            os.fsync(out_f.fileno())
        copied_sha = hasher.hexdigest()
        tmp_sha = sha256_file(tmp_path)
        if tmp_sha != copied_sha or (expected_sha256 and tmp_sha != expected_sha256):
            raise RuntimeError(
                f"SHA mismatch on flushed temp file: tmp={tmp_sha} copied={copied_sha} expected={expected_sha256}"
            )
        os.replace(str(tmp_path), str(dst))
        tmp_path = None
        if not verify_after_replace:
            return tmp_sha
        live_sha = sha256_file(dst)
        if expected_sha256 and live_sha != expected_sha256:
            raise RuntimeError(f"SHA mismatch after atomic replace: live={live_sha} expected={expected_sha256}")
        return live_sha
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink()
            except OSError:
                pass

ROOT = Path(__file__).resolve().parent.parent
RUNTIME_FILES = (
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
)
_HOME = Path.home()
_LOCALAPPDATA = Path(os.environ.get("LOCALAPPDATA") or (_HOME / "AppData" / "Local"))
DEFAULT_T3_DIR = _LOCALAPPDATA / "Programs" / "T3 Code Extensions"
DEFAULT_ASAR_PATH = DEFAULT_T3_DIR / "resources" / "server.asar"
DEFAULT_EXE_PATH = DEFAULT_T3_DIR / "T3 Code Extensions.exe"
DEFAULT_USERDATA = _HOME / ".t3" / "userdata"
DEFAULT_STATE_DB = DEFAULT_USERDATA / "statev2.sqlite"
DEFAULT_STATUS_JSON = DEFAULT_USERDATA / "t3x-server" / "status.json"
DEFAULT_STAGE_DIR = Path(tempfile.gettempdir()) / "t3code-prism-stage"
DEFAULT_BACKUP_DIR = Path(tempfile.gettempdir()) / "t3code-prism-backups"
DEFAULT_LOG_PATH = Path(tempfile.gettempdir()) / "t3code-prism-install.log"
DEFAULT_LOCK_PATH = Path(tempfile.gettempdir()) / "t3code-prism-install.lock"
T3_PROCESS_NAME = "T3 Code Extensions"
ACTIVE_RUN_STATUSES = ("preparing", "starting", "running", "waiting")
CHATVIEW_DIR_PARTS = ("apps", "server", "dist", "client", "assets")
SERVER_DIST_PARTS = ("apps", "server", "dist")
COPY_CHUNK_BYTES = 1024 * 1024
DEFAULT_BLOCK_SIZE = 4 * 1024 * 1024
PREINSTALL_ARRAY_RE = re.compile(
    r"(?<![A-Za-z0-9_$])(?=[A-Za-z0-9_$]*preinstall)([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?=\[)",
    re.IGNORECASE,
)
CREATE_BREAKAWAY_FROM_JOB = 0x01000000


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def parse_iso_utc(raw: str | None) -> dt.datetime | None:
    if not raw or not isinstance(raw, str):
        return None
    try:
        parsed = dt.datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=dt.timezone.utc)
        return parsed.astimezone(dt.timezone.utc)
    except ValueError:
        return None


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        while True:
            chunk = fh.read(COPY_CHUNK_BYTES)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def compute_integrity(data: bytes, block_size: int = DEFAULT_BLOCK_SIZE) -> dict[str, Any]:
    if block_size <= 0:
        raise ValueError(f"Invalid block_size: {block_size}")
    blocks = [
        sha256_bytes(data[i : i + block_size])
        for i in range(0, len(data), block_size)
    ] or [sha256_bytes(b"")]
    return {
        "algorithm": "SHA256",
        "hash": sha256_bytes(data),
        "blockSize": block_size,
        "blocks": blocks,
    }


def encode_asar_header(header: dict[str, Any]) -> tuple[bytes, int]:
    json_bytes = json.dumps(header, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    pad = (4 - (len(json_bytes) % 4)) % 4
    p2 = 4 + len(json_bytes) + pad
    hdr_size = p2 + 4
    p0 = 4
    prefix = struct.pack("<4I", p0, hdr_size, p2, len(json_bytes)) + json_bytes + (b"\x00" * pad)
    data_offset = 8 + hdr_size
    return prefix, data_offset


def read_asar_header(asar_path: Path) -> tuple[dict[str, Any], int, int, int, int, int, int]:
    file_size = asar_path.stat().st_size
    if file_size < 16:
        raise ValueError(f"ASAR file too small ({file_size} bytes): {asar_path}")
    with asar_path.open("rb") as fh:
        p0, hdr_size, p2, json_len = struct.unpack("<4I", fh.read(16))
        if p0 != 4:
            raise ValueError(f"Invalid ASAR pickle header marker: p0={p0}")
        if hdr_size != p2 + 4:
            raise ValueError(f"Invalid ASAR pickle size mismatch: hdr_size={hdr_size}, p2={p2}")
        pad = (4 - (json_len % 4)) % 4
        if p2 != 4 + json_len + pad:
            raise ValueError(f"Invalid ASAR pickle json framing: p2={p2}, json_len={json_len}, pad={pad}")
        data_offset = 8 + hdr_size
        if data_offset > file_size:
            raise ValueError(f"ASAR header exceeds file size: data_offset={data_offset}, file_size={file_size}")
        raw_json = fh.read(json_len)
        header = json.loads(raw_json.decode("utf-8"))
    return header, data_offset, file_size, p0, hdr_size, p2, json_len


def walk_asar_files(node: dict[str, Any], prefix: tuple[str, ...] = ()):
    for name, info in node.get("files", {}).items():
        cur_path = prefix + (name,)
        if "files" in info:
            yield from walk_asar_files(info, cur_path)
        else:
            yield cur_path, info


def get_asar_dir(header: dict[str, Any], parts: tuple[str, ...]) -> dict[str, Any] | None:
    cur: dict[str, Any] | None = header
    for part in parts:
        if not isinstance(cur, dict):
            return None
        cur = cur.get("files", {}).get(part)
    return cur if isinstance(cur, dict) and "files" in cur else None


def find_chatview_entry(header: dict[str, Any]) -> tuple[tuple[str, ...], dict[str, Any]]:
    assets_dir = get_asar_dir(header, CHATVIEW_DIR_PARTS)
    if assets_dir is None:
        raise ValueError(f"Missing directory in ASAR: {'/'.join(CHATVIEW_DIR_PARTS)}")
    matches = [
        (CHATVIEW_DIR_PARTS + (name,), info)
        for name, info in sorted(assets_dir.get("files", {}).items())
        if name.startswith("ChatView-") and name.endswith(".js") and "files" not in info
    ]
    if len(matches) != 1:
        names = ["/".join(p) for p, _ in matches]
        raise ValueError(f"Expected exactly 1 ChatView-*.js entry, found {len(matches)}: {names}")
    return matches[0]


def _decode_json_array_elements(raw_text: str, array_start: int) -> list[tuple[int, int, Any]]:
    if array_start >= len(raw_text) or raw_text[array_start] != "[":
        raise ValueError(f"Expected '[' at offset {array_start}")
    decoder = json.JSONDecoder()
    elements: list[tuple[int, int, Any]] = []
    pos = array_start + 1
    n = len(raw_text)
    while True:
        while pos < n and raw_text[pos] in " \t\r\n":
            pos += 1
        if pos >= n:
            raise ValueError("Unterminated preinstall JSON array")
        if raw_text[pos] == "]":
            return elements
        elem_start = pos
        try:
            value, elem_end = decoder.raw_decode(raw_text, pos)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid preinstall JSON entry at offset {pos}: {exc}") from exc
        elements.append((elem_start, elem_end, value))
        pos = elem_end
        while pos < n and raw_text[pos] in " \t\r\n":
            pos += 1
        if pos >= n:
            raise ValueError("Unterminated preinstall JSON array")
        if raw_text[pos] == ",":
            pos += 1
            continue
        if raw_text[pos] == "]":
            return elements
        raise ValueError(f"Unexpected character in preinstall JSON array at offset {pos}: {raw_text[pos]!r}")


def find_preinstall_entries(raw_text: str) -> list[tuple[int, int, Any]]:
    entries: list[tuple[int, int, Any]] = []
    parse_errors: list[str] = []
    found_array = False
    for match in PREINSTALL_ARRAY_RE.finditer(raw_text):
        try:
            array_entries = _decode_json_array_elements(raw_text, match.end())
        except ValueError as exc:
            parse_errors.append(f"{match.group(1)}: {exc}")
            continue
        found_array = True
        entries.extend(array_entries)
    if not found_array:
        if parse_errors:
            raise ValueError(f"Could not parse preinstall list: {parse_errors[0]}")
        raise ValueError("Could not locate preinstall list array in ChatView")
    return entries


def _preinstall_entry_id(entry: Any) -> Any:
    if not isinstance(entry, dict):
        return None
    item = entry.get("item")
    if not isinstance(item, dict):
        return None
    manifest = item.get("manifest")
    if not isinstance(manifest, dict):
        return None
    return manifest.get("id")


def _select_prism_preinstall(entries: list[tuple[int, int, Any]]) -> tuple[int, int, dict[str, Any]]:
    matches = [
        (start, end, entry)
        for start, end, entry in entries
        if _preinstall_entry_id(entry) == "t3-prism"
    ]
    if not matches:
        raise ValueError('Could not locate "id":"t3-prism" preinstall entry in ChatView')
    if len(matches) > 1:
        raise ValueError(f"Duplicate t3-prism preinstall entries in ChatView: found {len(matches)}")
    start, end, entry = matches[0]
    if not isinstance(entry, dict):
        raise ValueError("Decoded preinstall entry id does not equal t3-prism")
    return start, end, entry


def locate_prism_preinstall(raw_text: str) -> tuple[int, int, dict[str, Any]]:
    return _select_prism_preinstall(find_preinstall_entries(raw_text))


def load_repo_bundle(repo_root: Path = ROOT) -> tuple[dict[str, Any], dict[str, str]]:
    manifest = json.loads((repo_root / "plugin.json").read_text(encoding="utf-8"))
    if manifest.get("id") != "t3-prism":
        raise ValueError(f"Unexpected plugin.json id: {manifest.get('id')}")
    files: dict[str, str] = {}
    for name in RUNTIME_FILES:
        path = repo_root / name
        if not path.is_file():
            raise FileNotFoundError(f"Missing required runtime file: {path}")
        files[name] = path.read_text(encoding="utf-8")
    return manifest, files


def patch_chatview_text(
    raw_text: str,
    manifest: dict[str, Any],
    files: dict[str, str],
) -> tuple[str, str, str, list[str]]:
    obj_start, obj_end, old_entry = locate_prism_preinstall(raw_text)
    old_version = str(old_entry["item"]["manifest"].get("version", ""))
    new_version = str(manifest["version"])
    upgrade_from = [str(v) for v in old_entry.get("upgradeFrom", [])]
    if old_version and old_version != new_version and old_version not in upgrade_from:
        upgrade_from.append(old_version)
    new_entry: dict[str, Any] = {
        "item": {
            "manifest": manifest,
            "files": files,
        },
        "upgradeFrom": upgrade_from,
    }
    if "source" in old_entry.get("item", {}):
        new_entry["item"]["source"] = old_entry["item"]["source"]
    encoded = json.dumps(new_entry, separators=(",", ":"), ensure_ascii=False)
    updated = raw_text[:obj_start] + encoded + raw_text[obj_end:]
    return updated, old_version, new_version, upgrade_from


def patch_asar(src_asar: Path, dst_asar: Path, repo_root: Path = ROOT) -> dict[str, Any]:
    manifest, files = load_repo_bundle(repo_root)
    header, orig_data_offset, file_size, *_ = read_asar_header(src_asar)
    chatview_path, chatview_info = find_chatview_entry(header)
    if "offset" not in chatview_info or "size" not in chatview_info:
        raise ValueError(f"ChatView entry is not packed: {'/'.join(chatview_path)}")
    orig_cv_off = int(chatview_info["offset"])
    orig_cv_sz = int(chatview_info["size"])
    if orig_data_offset + orig_cv_off + orig_cv_sz > file_size:
        raise ValueError("Source ChatView entry exceeds source ASAR file size")

    with src_asar.open("rb") as src_fh:
        src_fh.seek(orig_data_offset + orig_cv_off)
        orig_cv_bytes = src_fh.read(orig_cv_sz)

    updated_cv_text, old_version, new_version, upgrade_from = patch_chatview_text(
        orig_cv_bytes.decode("utf-8"), manifest, files
    )
    new_cv_bytes = updated_cv_text.encode("utf-8")
    block_size = int(chatview_info.get("integrity", {}).get("blockSize") or DEFAULT_BLOCK_SIZE)
    new_cv_integrity = compute_integrity(new_cv_bytes, block_size)

    packed_entries: list[tuple[int, int, tuple[str, ...], dict[str, Any]]] = []
    for path_parts, info in walk_asar_files(header):
        if info.get("unpacked") or "offset" not in info:
            continue
        off = int(info["offset"])
        sz = int(info["size"])
        if orig_data_offset + off + sz > file_size:
            raise ValueError(f"Source entry out of bounds: {'/'.join(path_parts)}")
        packed_entries.append((off, sz, path_parts, info))
    packed_entries.sort(key=lambda item: (item[0], item[2]))

    # Compute new offsets in the exact same order before encoding header.
    new_offset = 0
    copy_plan: list[tuple[str, int, int, tuple[str, ...]]] = []
    for orig_off, orig_sz, path_parts, info in packed_entries:
        info["offset"] = str(new_offset)
        if path_parts == chatview_path:
            info["size"] = len(new_cv_bytes)
            info["integrity"] = new_cv_integrity
            copy_plan.append(("replace", orig_off, len(new_cv_bytes), path_parts))
            new_offset += len(new_cv_bytes)
        else:
            copy_plan.append(("copy", orig_off, orig_sz, path_parts))
            new_offset += orig_sz

    if _same_or_alias(_resolve_path(src_asar), _resolve_path(dst_asar)):
        raise ValueError(f"Staged ASAR path must not alias source ASAR: {dst_asar}")
    header_bytes, new_data_offset = encode_asar_header(header)
    dst_asar.parent.mkdir(parents=True, exist_ok=True)
    tmp_fh = tempfile.NamedTemporaryFile(
        dir=dst_asar.parent,
        prefix=f"{dst_asar.name}.{os.getpid()}.",
        suffix=".tmp",
        delete=False,
    )
    tmp_dst = Path(tmp_fh.name)
    try:
        with src_asar.open("rb") as src_fh, tmp_fh as out_fh:
            out_fh.write(header_bytes)
            assert out_fh.tell() == new_data_offset
            for mode, orig_off, length, _ in copy_plan:
                if mode == "replace":
                    out_fh.write(new_cv_bytes)
                else:
                    src_fh.seek(orig_data_offset + orig_off)
                    remaining = length
                    while remaining > 0:
                        chunk = src_fh.read(min(COPY_CHUNK_BYTES, remaining))
                        if not chunk:
                            raise EOFError(f"Unexpected EOF reading source ASAR at offset {orig_off}")
                        out_fh.write(chunk)
                        remaining -= len(chunk)
        os.replace(tmp_dst, dst_asar)
    except Exception:
        try:
            if tmp_dst.exists():
                tmp_dst.unlink()
        except OSError:
            pass
        raise
    return {
        "sourceAsar": str(src_asar),
        "stagedAsar": str(dst_asar),
        "chatViewPath": "/".join(chatview_path),
        "oldVersion": old_version,
        "newVersion": new_version,
        "upgradeFrom": upgrade_from,
        "stagedSha256": sha256_file(dst_asar),
        "stagedSize": dst_asar.stat().st_size,
    }


def _collect_node_check_targets(header: dict[str, Any], chatview_path: tuple[str, ...]) -> list[tuple[tuple[str, ...], dict[str, Any]]]:
    targets: list[tuple[tuple[str, ...], dict[str, Any]]] = []
    seen: set[tuple[str, ...]] = set()

    def add(parts: tuple[str, ...], info: dict[str, Any]) -> None:
        if parts in seen or info.get("unpacked") or "offset" not in info:
            return
        seen.add(parts)
        targets.append((parts, info))

    assets_dir = get_asar_dir(header, CHATVIEW_DIR_PARTS)
    if assets_dir is not None:
        cv_name = chatview_path[-1]
        cv_info = assets_dir["files"].get(cv_name)
        if cv_info:
            add(chatview_path, cv_info)

    dist_dir = get_asar_dir(header, SERVER_DIST_PARTS)
    if dist_dir is not None:
        for name, info in sorted(dist_dir.get("files", {}).items()):
            if "files" in info:
                continue
            if (
                (name.startswith("markdownPipeline-") and name.endswith(".mjs"))
                or (name.startswith("runtimeLayer-") and name.endswith(".mjs"))
                or name == "server.mjs"
            ):
                add(SERVER_DIST_PARTS + (name,), info)
    return targets


def verify_asar(
    asar_path: Path,
    expected_version: str | None = None,
    run_node_check: bool = True,
) -> dict[str, Any]:
    errors: list[str] = []
    node_checked: list[str] = []
    result: dict[str, Any] = {
        "asarPath": str(asar_path),
        "ok": False,
        "errors": errors,
        "outOfBounds": 0,
        "chatViewPath": None,
        "chatViewIntegrityOk": False,
        "prismVersion": None,
        "preinstallCount": 0,
        "nodeChecked": node_checked,
    }
    if not asar_path.is_file():
        errors.append(f"ASAR file not found: {asar_path}")
        return result

    try:
        header, data_offset, file_size, *_ = read_asar_header(asar_path)
    except Exception as exc:
        errors.append(f"Invalid ASAR header: {exc}")
        return result

    out_of_bounds = 0
    for path_parts, info in walk_asar_files(header):
        if info.get("unpacked") or "offset" not in info:
            continue
        off = int(info["offset"])
        sz = int(info["size"])
        if off < 0 or sz < 0 or data_offset + off + sz > file_size:
            out_of_bounds += 1
            if len(errors) < 10:
                errors.append(f"Entry out of bounds: {'/'.join(path_parts)} off={off} size={sz}")
    result["outOfBounds"] = out_of_bounds

    try:
        chatview_path, chatview_info = find_chatview_entry(header)
        result["chatViewPath"] = "/".join(chatview_path)
    except Exception as exc:
        errors.append(str(exc))
        return result

    with asar_path.open("rb") as fh:
        cv_off = int(chatview_info["offset"])
        cv_sz = int(chatview_info["size"])
        if data_offset + cv_off + cv_sz > file_size:
            errors.append("ChatView entry exceeds ASAR size")
            return result
        fh.seek(data_offset + cv_off)
        cv_bytes = fh.read(cv_sz)

        integrity = chatview_info.get("integrity")
        if isinstance(integrity, dict):
            bs = int(integrity.get("blockSize") or DEFAULT_BLOCK_SIZE)
            actual = compute_integrity(cv_bytes, bs)
            if actual["hash"] != integrity.get("hash") or actual["blocks"] != integrity.get("blocks"):
                errors.append("ChatView integrity SHA-256/blocks mismatch")
            else:
                result["chatViewIntegrityOk"] = True
        else:
            errors.append("ChatView integrity metadata missing")

        try:
            raw_text = cv_bytes.decode("utf-8")
            entries = find_preinstall_entries(raw_text)
            result["preinstallCount"] = len(entries)
            _, _, entry = _select_prism_preinstall(entries)
            prism_ver = str(entry["item"]["manifest"].get("version", ""))
            result["prismVersion"] = prism_ver
            if expected_version and prism_ver != expected_version:
                errors.append(f"Expected t3-prism version {expected_version}, found {prism_ver}")
        except Exception as exc:
            errors.append(f"Preinstall parse failed: {exc}")

        if run_node_check and out_of_bounds == 0:
            node_exe = shutil.which("node")
            if not node_exe:
                errors.append("node executable not found on PATH for syntax check")
            else:
                targets = _collect_node_check_targets(header, chatview_path)
                with tempfile.TemporaryDirectory(prefix="t3p_verify_") as td:
                    td_path = Path(td)
                    (td_path / "package.json").write_text('{"type":"module"}\n', encoding="utf-8")
                    for parts, info in targets:
                        off = int(info["offset"])
                        sz = int(info["size"])
                        fh.seek(data_offset + off)
                        data = fh.read(sz)
                        suffix = ".mjs" if parts[-1].endswith(".mjs") else ".js"
                        out_file = td_path / (parts[-1].replace(".", "_") + suffix)
                        out_file.write_bytes(data)
                        proc = subprocess.run(
                            [node_exe, "--check", str(out_file)],
                            capture_output=True,
                            text=True,
                            check=False,
                        )
                        rel = "/".join(parts)
                        node_checked.append(rel)
                        if proc.returncode != 0:
                            errors.append(f"node --check failed for {rel}: {proc.stderr.strip()[:240]}")

    result["ok"] = len(errors) == 0
    return result


def _resolve_path(raw: str | Path) -> Path:
    return Path(raw).expanduser().resolve()


def _same_or_alias(a: Path, b: Path) -> bool:
    na = os.path.normcase(os.path.normpath(str(_resolve_path(a))))
    nb = os.path.normcase(os.path.normpath(str(_resolve_path(b))))
    if na == nb:
        return True
    try:
        if a.exists() and b.exists():
            return os.path.samefile(a, b)
    except OSError:
        pass
    return False


def _has_file_ancestor(path: Path) -> bool:
    cur = path.parent
    while True:
        if cur.exists() and not cur.is_dir():
            return True
        if cur.parent == cur:
            return False
        cur = cur.parent


def validate_path_safety(
    *,
    asar_path: Path,
    exe_path: Path,
    state_db: Path,
    status_path: Path,
    log_path: Path,
    lock_path: Path,
    backup_dir: Path,
    staged_path: Path | None = None,
    check_staged: bool = False,
) -> list[str]:
    errors: list[str] = []
    protected = [
        ("asar", asar_path),
        ("exe", exe_path),
        ("state_db", state_db),
        ("status_json", status_path),
    ]
    for suf in ("-wal", "-shm", "-journal"):
        protected.append((f"state_db{suf}", state_db.with_name(state_db.name + suf)))
    for rf in RUNTIME_FILES:
        protected.append((f"runtime:{rf}", ROOT / rf))
    if log_path.exists() and log_path.is_dir():
        errors.append(f"Log path is a directory: {log_path}")
    elif _has_file_ancestor(log_path):
        errors.append(f"Log path has a file ancestor: {log_path}")
    if lock_path.exists() and lock_path.is_dir():
        errors.append(f"Lock path is a directory: {lock_path}")
    elif _has_file_ancestor(lock_path):
        errors.append(f"Lock path has a file ancestor: {lock_path}")
    if backup_dir.exists() and not backup_dir.is_dir():
        errors.append(f"Backup dir is not a directory: {backup_dir}")
    elif _has_file_ancestor(backup_dir):
        errors.append(f"Backup dir has a file ancestor: {backup_dir}")
    if check_staged and staged_path is not None:
        if staged_path.exists() and staged_path.is_dir():
            errors.append(f"Staged path is a directory: {staged_path}")
        elif _has_file_ancestor(staged_path):
            errors.append(f"Staged path has a file ancestor: {staged_path}")

    write_targets = [("log", log_path), ("lock", lock_path), ("backup_dir", backup_dir)]
    if check_staged and staged_path is not None:
        write_targets.append(("staged", staged_path))
    for i, (la, pa) in enumerate(write_targets):
        ra = _resolve_path(pa)
        for lb, pb in write_targets[i + 1 :]:
            rb = _resolve_path(pb)
            if _same_or_alias(pa, pb):
                errors.append(f"{la} path aliases {lb}: {pa}")
            elif ra in rb.parents or rb in ra.parents:
                errors.append(f"Planned write paths nest inconsistently ({la} vs {lb}): {pa} / {pb}")

    for label, p in protected:
        if _same_or_alias(log_path, p):
            errors.append(f"Log path aliases {label}: {log_path}")
        if _same_or_alias(lock_path, p):
            errors.append(f"Lock path aliases {label}: {lock_path}")
        if _same_or_alias(backup_dir, p):
            errors.append(f"Backup dir aliases {label}: {backup_dir}")

    if check_staged and staged_path is not None:
        for label, p in protected + [("log", log_path), ("lock", lock_path), ("backup_dir", backup_dir)]:
            if _same_or_alias(staged_path, p):
                errors.append(f"Staged path aliases {label}: {staged_path}")
    return errors


def validate_install_targets(
    asar_path: Path,
    exe_path: Path,
    state_db: Path,
    status_path: Path,
    *,
    backup_dir: Path | None = None,
    require_state_db: bool = False,
) -> list[str]:
    errors: list[str] = []
    if not asar_path.is_file():
        errors.append(f"Target ASAR missing: {asar_path}")
    if not exe_path.is_file():
        errors.append(f"Target EXE missing: {exe_path}")
    if asar_path.is_file() and exe_path.is_file():
        same_dir = _same_or_alias(asar_path.parent, exe_path.parent)
        res_sibling = (
            asar_path.parent.name.lower() == "resources"
            and _same_or_alias(asar_path.parent.parent, exe_path.parent)
        )
        if not (same_dir or res_sibling):
            errors.append(f"ASAR and EXE do not belong to the same installation directory: {asar_path} vs {exe_path}")
    if not status_path.parent.is_dir():
        errors.append(f"Status data directory missing: {status_path.parent}")
    elif status_path.exists() and status_path.is_dir():
        errors.append(f"Status path is a directory: {status_path}")
    if backup_dir is not None:
        if backup_dir.exists() and not backup_dir.is_dir():
            errors.append(f"Backup dir is not a directory: {backup_dir}")
        elif _has_file_ancestor(backup_dir):
            errors.append(f"Backup dir has a file ancestor: {backup_dir}")
    if require_state_db and not state_db.is_file():
        errors.append(f"State DB missing: {state_db}")
    return errors


def _is_windows() -> bool:
    return os.name == "nt"


def get_t3_processes(exe_path: Path | None = None, strict: bool = False) -> list[dict[str, Any]]:
    if not _is_windows():
        return []
    proc_name = exe_path.stem if (exe_path is not None and exe_path.stem.strip()) else T3_PROCESS_NAME
    ps_name = proc_name.replace("'", "''")
    ps_cmd = (
        f"$p = Get-Process -Name '{ps_name}' -ErrorAction SilentlyContinue | "
        "Select-Object Id, @{N='Path';E={try { $_.Path } catch { '' }}}, "
        "@{N='StartEpoch';E={([DateTimeOffset]::new($_.StartTime).ToUnixTimeMilliseconds() / 1000.0)}}; "
        "if ($null -eq $p) { '[]' } else { $p | ConvertTo-Json -Compress }"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_cmd],
        capture_output=True,
        text=True,
        check=False,
    )
    if proc.returncode != 0:
        if strict:
            raise RuntimeError(f"Process query failed (rc={proc.returncode}): {(proc.stderr or '').strip()}")
        return []
    raw = (proc.stdout or "").strip()
    if not raw:
        if strict:
            raise RuntimeError("Process query returned empty output")
        return []
    if raw == "[]":
        return []
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError as exc:
        if strict:
            raise RuntimeError(f"Process query returned invalid JSON: {exc}") from exc
        return []
    if isinstance(parsed, dict):
        items = [parsed]
    elif isinstance(parsed, list):
        items = parsed
    else:
        if strict:
            raise RuntimeError(f"Process query returned unexpected payload type: {type(parsed).__name__}")
        return []
    target_norm = os.path.normcase(os.path.normpath(str(_resolve_path(exe_path)))) if exe_path is not None else None
    matched: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict):
            if strict:
                raise RuntimeError("Process query item is not an object")
            continue
        pid_raw = item.get("Id")
        if isinstance(pid_raw, bool) or not isinstance(pid_raw, int) or pid_raw <= 0:
            if strict:
                raise RuntimeError(f"Process item has invalid PID: {pid_raw!r}")
            continue
        if target_norm is None:
            matched.append(item)
            continue
        path_val = item.get("Path")
        if not isinstance(path_val, str):
            if strict:
                raise RuntimeError(f"Process PID {pid_raw} has non-string executable path: {path_val!r}")
            continue
        p_raw = path_val.strip()
        if not p_raw or not os.path.isabs(p_raw) or not Path(p_raw).is_absolute():
            if strict:
                raise RuntimeError(f"Process PID {pid_raw} has missing or non-absolute executable path: {path_val!r}")
            continue
        if os.path.normcase(os.path.normpath(p_raw)) == target_norm:
            matched.append(item)
    return matched


def ensure_not_running_for_direct_write(
    target_asar: Path,
    procs: list[dict[str, Any]] | None = None,
    exe_path: Path | None = None,
) -> None:
    active = get_t3_processes(exe_path=exe_path, strict=True) if procs is None else procs
    if active:
        pids = ", ".join(str(p.get("Id")) for p in active)
        raise RuntimeError(
            f"Refusing to overwrite {target_asar} while {T3_PROCESS_NAME} is running (PIDs: {pids}). "
            "Overwriting server.asar in-place corrupts Electron's cached ASAR byte-offset table and "
            "causes SyntaxError crashes (stale ASAR cache). Use --apply for a safe detached restart."
        )


def get_running_threads(
    state_db: Path,
    ignore_threads: tuple[str, ...] = (),
    max_age_hours: float = 0.0,
    strict: bool = False,
) -> list[dict[str, Any]]:
    if not state_db.is_file():
        if strict:
            raise RuntimeError(f"State DB missing: {state_db}")
        return []
    ignored = set(ignore_threads)
    now = utc_now()
    db_uri = state_db.resolve().as_uri() + "?mode=ro"
    status_sql = ",".join(f"'{s}'" for s in ACTIVE_RUN_STATUSES)
    try:
        conn = sqlite3.connect(db_uri, uri=True, timeout=5.0)
        try:
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA query_only = ON")
            rows = conn.execute(
                "SELECT thread_id, ordinal, requested_at, status FROM orchestration_v2_projection_runs "
                f"WHERE status IN ({status_sql}) ORDER BY requested_at DESC"
            ).fetchall()
            title_map: dict[str, str] = {}
            try:
                t_ids = [str(r["thread_id"]) for r in rows]
                if t_ids:
                    placeholders = ",".join("?" for _ in t_ids)
                    t_rows = conn.execute(
                        f"SELECT thread_id, payload_json FROM orchestration_v2_projection_threads "
                        f"WHERE thread_id IN ({placeholders})",
                        t_ids,
                    ).fetchall()
                    for tr in t_rows:
                        try:
                            payload = json.loads(tr["payload_json"])
                            title_map[str(tr["thread_id"])] = str(payload.get("title") or "")
                        except (ValueError, TypeError):
                            pass
            except sqlite3.OperationalError:
                pass
        finally:
            conn.close()
    except sqlite3.Error as exc:
        if strict:
            raise RuntimeError(f"State DB query failed: {exc}") from exc
        return []

    active: list[dict[str, Any]] = []
    for row in rows:
        tid = str(row["thread_id"])
        if tid in ignored:
            continue
        req_at = str(row["requested_at"] or "")
        req_dt = parse_iso_utc(req_at)
        if max_age_hours > 0 and req_dt is not None:
            if (now - req_dt).total_seconds() > max_age_hours * 3600:
                continue
        active.append(
            {
                "threadId": tid,
                "ordinal": row["ordinal"],
                "requestedAt": req_at,
                "status": str(row["status"] or "running"),
                "title": title_map.get(tid, ""),
            }
        )
    return active


def is_thread_running(state_db: Path, thread_id: str, strict: bool = False) -> bool:
    if not state_db.is_file():
        if strict:
            raise RuntimeError(f"State DB missing: {state_db}")
        return False
    db_uri = state_db.resolve().as_uri() + "?mode=ro"
    status_sql = ",".join(f"'{s}'" for s in ACTIVE_RUN_STATUSES)
    try:
        conn = sqlite3.connect(db_uri, uri=True, timeout=5.0)
        try:
            conn.execute("PRAGMA query_only = ON")
            row = conn.execute(
                f"SELECT 1 FROM orchestration_v2_projection_runs WHERE thread_id = ? AND status IN ({status_sql}) LIMIT 1",
                (thread_id,),
            ).fetchone()
            return row is not None
        finally:
            conn.close()
    except sqlite3.Error as exc:
        if strict:
            raise RuntimeError(f"State DB query failed: {exc}") from exc
        return False


def read_status_json(status_path: Path) -> dict[str, Any] | None:
    if not status_path.is_file():
        return None
    try:
        return json.loads(status_path.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return None


def evaluate_doctor_flags(
    asar_mtime: float,
    disk_version: str | None,
    procs: list[dict[str, Any]],
    status_data: dict[str, Any] | None,
) -> tuple[list[str], float | None, str | None]:
    flags: list[str] = []
    min_start: float | None = None
    epochs = [float(p["StartEpoch"]) for p in procs if p.get("StartEpoch") is not None]
    if epochs:
        min_start = min(epochs)
        if min_start + 1.0 < asar_mtime:
            flags.append("STALE_ASAR_CACHE")
    loaded_version: str | None = None
    if isinstance(status_data, dict):
        ext_map = status_data.get("extensions")
        prism_info = ext_map.get("t3-prism") if isinstance(ext_map, dict) else None
        if isinstance(prism_info, dict) and prism_info.get("version") is not None:
            loaded_version = str(prism_info["version"])
            if disk_version and loaded_version != disk_version:
                flags.append("VERSION_MISMATCH")
    return flags, min_start, loaded_version


def run_doctor(
    asar_path: Path,
    state_db: Path,
    status_path: Path,
    expected_version: str | None = None,
    run_node_check: bool = True,
    exe_path: Path | None = None,
) -> dict[str, Any]:
    verify = verify_asar(asar_path, expected_version=expected_version, run_node_check=run_node_check)
    asar_mtime = asar_path.stat().st_mtime if asar_path.is_file() else 0.0
    procs = get_t3_processes(exe_path=exe_path, strict=False)
    status_data = read_status_json(status_path)
    flags, min_start, loaded_version = evaluate_doctor_flags(
        asar_mtime=asar_mtime,
        disk_version=verify.get("prismVersion"),
        procs=procs,
        status_data=status_data,
    )
    running_threads = get_running_threads(state_db)
    healthy = bool(verify["ok"]) and "STALE_ASAR_CACHE" not in flags and "VERSION_MISMATCH" not in flags
    return {
        "healthy": healthy,
        "flags": flags,
        "asar": verify,
        "asarMtime": dt.datetime.fromtimestamp(asar_mtime, tz=dt.timezone.utc).isoformat() if asar_mtime else None,
        "processCount": len(procs),
        "earliestProcessStart": dt.datetime.fromtimestamp(min_start, tz=dt.timezone.utc).isoformat() if min_start else None,
        "loadedPrismVersion": loaded_version,
        "statusUpdatedAt": status_data.get("updatedAt") if isinstance(status_data, dict) else None,
        "runningThreads": running_threads,
    }


def prune_backups(
    backup_dir: Path,
    keep: int = 1,
    keep_path: Path | None = None,
) -> list[str]:
    if not backup_dir.is_dir():
        return []
    baks = sorted(
        backup_dir.glob("server-pre-*.asar.bak"),
        key=lambda p: p.stat().st_mtime,
        reverse=True,
    )
    pinned = keep_path.resolve() if keep_path is not None and keep_path.exists() else None
    keep_set: set[Path] = set()
    if pinned is not None:
        keep_set.add(pinned)
    for cand in baks:
        if len(keep_set) >= max(0, keep):
            break
        keep_set.add(cand.resolve())
    removed: list[str] = []
    for old in baks:
        if old.resolve() in keep_set:
            continue
        old.unlink()
        removed.append(str(old))
    return removed


def _append_log(log_path: Path, message: str) -> None:
    stamp = dt.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(f"[{stamp}] {message}\n")


def close_t3_processes(
    log_path: Path,
    exe_path: Path | None = None,
    polite_wait_s: float = 8.0,
    force_wait_s: float = 15.0,
) -> bool:
    try:
        procs = get_t3_processes(exe_path=exe_path, strict=True)
    except RuntimeError as exc:
        _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED: {exc}")
        return False
    if not procs:
        _safe_append_log(log_path, "No running target T3 Code Extensions processes found.")
        return True

    target_pids = sorted({int(p["Id"]) for p in procs if p.get("Id") is not None})
    pid_csv = ",".join(str(pid) for pid in target_pids)
    ps_target_guard = ""
    if exe_path is not None:
        esc = str(_resolve_path(exe_path)).replace("'", "''")
        ps_target_guard = (
            f"$targetNorm = [System.IO.Path]::GetFullPath('{esc}'); "
        )
    graceful_check = (
        "if ($p -and $p.Path -and ([System.IO.Path]::GetFullPath($p.Path) -ieq $targetNorm))"
        if exe_path is not None
        else "if ($p)"
    )
    _safe_append_log(log_path, f"Closing {len(target_pids)} target T3 Code Extensions processes gracefully (PIDs: {pid_csv})...")
    subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-Command",
            f"{ps_target_guard}foreach ($id in @({pid_csv})) {{ $p = Get-Process -Id $id -ErrorAction SilentlyContinue; {graceful_check} {{ $p.CloseMainWindow() | Out-Null }} }}",
        ],
        capture_output=True,
        check=False,
    )
    deadline = time.monotonic() + polite_wait_s
    while time.monotonic() < deadline:
        try:
            cur_procs = get_t3_processes(exe_path=exe_path, strict=True)
        except RuntimeError as exc:
            _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED: {exc}")
            return False
        if not cur_procs:
            _safe_append_log(log_path, "All target T3 Code Extensions processes exited gracefully.")
            return True
        time.sleep(0.5)

    try:
        remaining = sorted({int(p["Id"]) for p in get_t3_processes(exe_path=exe_path, strict=True) if p.get("Id") is not None})
    except RuntimeError as exc:
        _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED: {exc}")
        return False
    if remaining:
        rem_csv = ",".join(str(pid) for pid in remaining)
        _safe_append_log(log_path, f"Graceful close timed out; terminating remaining target PIDs: {rem_csv}...")
        force_check = (
            "if ($p -and $p.Path -and ([System.IO.Path]::GetFullPath($p.Path) -ieq $targetNorm))"
            if exe_path is not None
            else "if ($p)"
        )
        subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                f"{ps_target_guard}foreach ($id in @({rem_csv})) {{ $p = Get-Process -Id $id -ErrorAction SilentlyContinue; {force_check} {{ Stop-Process -Id $id -Force -ErrorAction SilentlyContinue }} }}",
            ],
            capture_output=True,
            check=False,
        )
    deadline = time.monotonic() + force_wait_s
    while time.monotonic() < deadline:
        try:
            cur_procs = get_t3_processes(exe_path=exe_path, strict=True)
        except RuntimeError as exc:
            _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED: {exc}")
            return False
        if not cur_procs:
            _safe_append_log(log_path, "All target T3 Code Extensions processes stopped.")
            return True
        time.sleep(0.5)

    _safe_append_log(log_path, "ERROR: Target T3 Code Extensions processes still running after force stop.")
    return False


def _safe_append_log(log_path: Path, message: str) -> None:
    try:
        _append_log(log_path, message)
    except OSError:
        pass


def relaunch_t3(exe_path: Path, log_path: Path) -> None:
    _safe_append_log(log_path, f"Relaunching {exe_path} ...")
    if not exe_path.is_file():
        raise FileNotFoundError(f"T3 executable not found: {exe_path}")
    if _is_windows():
        creationflags = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
        )
        subprocess.Popen(
            [str(exe_path)],
            cwd=str(exe_path.parent),
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
            creationflags=creationflags,
        )
    else:
        subprocess.Popen(
            [str(exe_path)],
            cwd=str(exe_path.parent),
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            close_fds=True,
            start_new_session=True,
        )


def wait_for_restart_verify(
    status_path: Path,
    relaunch_started_utc: dt.datetime,
    expected_version: str | None,
    log_path: Path,
    timeout_s: float = 45.0,
    exe_path: Path | None = None,
) -> bool:
    deadline = time.monotonic() + timeout_s
    min_start_epoch = relaunch_started_utc.timestamp() - 1.5
    while time.monotonic() < deadline:
        procs = get_t3_processes(exe_path=exe_path, strict=False)
        fresh_procs = [
            p for p in procs
            if p.get("StartEpoch") is not None and float(p["StartEpoch"]) >= min_start_epoch
        ]
        status_data = read_status_json(status_path)
        if fresh_procs and isinstance(status_data, dict):
            updated_dt = parse_iso_utc(status_data.get("updatedAt"))
            ext_map = status_data.get("extensions")
            prism_info = ext_map.get("t3-prism") if isinstance(ext_map, dict) else None
            if (
                updated_dt is not None
                and updated_dt >= relaunch_started_utc
                and isinstance(prism_info, dict)
                and prism_info.get("state") == "running"
                and (expected_version is None or str(prism_info.get("version")) == expected_version)
            ):
                _safe_append_log(
                    log_path,
                    f"RESTART_VERIFIED_OK pids={[p.get('Id') for p in fresh_procs]} "
                    f"statusUpdatedAt={status_data.get('updatedAt')} t3-prism={prism_info.get('version')}",
                )
                return True
        time.sleep(1.5)
    status_data = read_status_json(status_path)
    ext_map = status_data.get("extensions") if isinstance(status_data, dict) else None
    prism_dbg = ext_map.get("t3-prism") if isinstance(ext_map, dict) else None
    _safe_append_log(
        log_path,
        f"RESTART_VERIFY_TIMEOUT statusUpdatedAt={status_data.get('updatedAt') if isinstance(status_data, dict) else None} "
        f"t3-prism={prism_dbg}",
    )
    return False


def verify_apply_inputs(
    asar_path: Path,
    staged_path: Path,
    expected_source_sha256: str,
    expected_staged_sha256: str,
) -> tuple[bool, str]:
    if not expected_source_sha256 or not expected_staged_sha256:
        return False, "expected source/staged SHA-256 was not provided"
    if not asar_path.is_file():
        return False, f"source ASAR missing: {asar_path}"
    if not staged_path.is_file():
        return False, f"staged ASAR missing: {staged_path}"
    try:
        source_sha256 = sha256_file(asar_path)
        staged_sha256 = sha256_file(staged_path)
    except OSError as exc:
        return False, f"failed to hash apply inputs: {exc}"
    if source_sha256 != expected_source_sha256:
        return False, (
            f"source ASAR SHA-256 changed: expected={expected_source_sha256} "
            f"actual={source_sha256}"
        )
    if staged_sha256 != expected_staged_sha256:
        return False, (
            f"staged ASAR SHA-256 changed: expected={expected_staged_sha256} "
            f"actual={staged_sha256}"
        )
    return True, "source and staged ASAR match expected SHA-256"


class InstallLock:
    """Cross-process non-blocking exclusive lock protecting staging and ASAR swap."""

    def __init__(self, path: Path) -> None:
        self.path = Path(path)
        self._fd: int | None = None

    def acquire(self) -> bool:
        if self._fd is not None:
            return True
        self.path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(str(self.path), os.O_RDWR | os.O_CREAT, 0o600)
        try:
            if os.fstat(fd).st_size == 0:
                os.write(fd, b"0")
            os.lseek(fd, 0, os.SEEK_SET)
            if _is_windows():
                import msvcrt

                msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self._fd = fd
            return True
        except OSError:
            os.close(fd)
            return False

    def release(self) -> None:
        if self._fd is None:
            return
        fd = self._fd
        self._fd = None
        try:
            if _is_windows():
                import msvcrt

                os.lseek(fd, 0, os.SEEK_SET)
                msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
            else:
                import fcntl

                fcntl.flock(fd, fcntl.LOCK_UN)
        except OSError:
            pass
        finally:
            try:
                os.close(fd)
            except OSError:
                pass


def run_worker(args: argparse.Namespace) -> int:
    asar_path = _resolve_path(args.asar)
    exe_path = _resolve_path(args.exe)
    state_db = _resolve_path(args.state_db)
    status_path = _resolve_path(args.status_json)
    backup_dir = _resolve_path(args.backup_dir)
    stage_dir = _resolve_path(getattr(args, "stage_dir", str(DEFAULT_STAGE_DIR)))
    raw_staged = getattr(args, "staged", "") or ""
    staged_path = _resolve_path(raw_staged) if raw_staged else (stage_dir / "server.asar.staged")
    log_path = _resolve_path(args.log_path)
    lock_path = _resolve_path(getattr(args, "lock_path", str(DEFAULT_LOCK_PATH)))

    safety_errors = validate_path_safety(
        asar_path=asar_path,
        exe_path=exe_path,
        state_db=state_db,
        status_path=status_path,
        log_path=log_path,
        lock_path=lock_path,
        backup_dir=backup_dir,
        staged_path=staged_path,
        check_staged=(args.mode == "apply"),
    )
    if safety_errors:
        print(f"ABORT: {'; '.join(safety_errors)}", file=sys.stderr)
        return 1

    log_path.parent.mkdir(parents=True, exist_ok=True)
    lock = InstallLock(lock_path)
    if not lock.acquire():
        _append_log(log_path, f"WORKER_ABORT_LOCK_HELD pid={os.getpid()} lock={lock_path}")
        return 8
    try:
        log_path.write_text("", encoding="utf-8")
        return _run_worker_locked(
            args,
            log_path,
            asar_path=asar_path,
            staged_path=staged_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            backup_dir=backup_dir,
        )
    finally:
        lock.release()


def _run_worker_locked(
    args: argparse.Namespace,
    log_path: Path,
    *,
    asar_path: Path | None = None,
    staged_path: Path | None = None,
    exe_path: Path | None = None,
    state_db: Path | None = None,
    status_path: Path | None = None,
    backup_dir: Path | None = None,
) -> int:
    asar_path = asar_path if asar_path is not None else _resolve_path(args.asar)
    stage_dir = _resolve_path(getattr(args, "stage_dir", str(DEFAULT_STAGE_DIR)))
    raw_staged = getattr(args, "staged", "") or ""
    staged_path = staged_path if staged_path is not None else (_resolve_path(raw_staged) if raw_staged else (stage_dir / "server.asar.staged"))
    exe_path = exe_path if exe_path is not None else _resolve_path(args.exe)
    state_db = state_db if state_db is not None else _resolve_path(args.state_db)
    status_path = status_path if status_path is not None else _resolve_path(args.status_json)
    backup_dir = backup_dir if backup_dir is not None else _resolve_path(args.backup_dir)
    expected_version = args.expected_version or None
    expected_source_sha256 = getattr(args, "source_sha256", "") or ""
    expected_staged_sha256 = getattr(args, "staged_sha256", "") or ""
    stage_in_worker = bool(getattr(args, "stage_in_worker", False))
    old_ver = args.old_version or "prev"
    t3_stopped = False

    def _recover_relaunch() -> None:
        nonlocal t3_stopped
        if not t3_stopped:
            return
        try:
            relaunch_t3(exe_path, log_path)
            t3_stopped = False
        except Exception as rec_exc:
            _append_log(log_path, f"ERROR relaunching T3 during recovery: {rec_exc}")

    _append_log(
        log_path,
        f"WORKER_START pid={os.getpid()} mode={args.mode} stage_in_worker={stage_in_worker} "
        f"wait_idle={args.wait_idle} force_restart={args.force_restart} "
        f"wait_self_done={args.wait_self_done} delay={args.delay} wait_timeout={args.wait_timeout} "
        f"source_sha256={expected_source_sha256} staged_sha256={expected_staged_sha256}",
    )

    try:
        if args.mode == "apply" and stage_in_worker:
            expected_source_sha256 = sha256_file(asar_path)
            patch_info = patch_asar(asar_path, staged_path, ROOT)
            expected_staged_sha256 = sha256_file(staged_path)
            if expected_staged_sha256 != patch_info.get("stagedSha256"):
                _append_log(log_path, "STAGE_ABORT: staged ASAR SHA-256 changed immediately after staging")
                return 1
            verify = verify_asar(
                staged_path,
                expected_version=expected_version,
                run_node_check=not getattr(args, "no_node_check", False),
            )
            if not verify["ok"]:
                _append_log(log_path, f"STAGE_ABORT: staged verification failed: {verify['errors']}")
                return 1
            old_ver = patch_info["oldVersion"] or old_ver
            _append_log(
                log_path,
                f"STAGE_OK {patch_info['oldVersion']} -> {patch_info['newVersion']} "
                f"source_sha256={expected_source_sha256} staged_sha256={expected_staged_sha256}",
            )

        if args.wait_self_done:
            _append_log(log_path, f"Waiting up to 60s for self thread {args.wait_self_done} to finish...")
            self_deadline = time.monotonic() + 60.0
            while time.monotonic() < self_deadline:
                try:
                    self_running = is_thread_running(state_db, args.wait_self_done, strict=True)
                except RuntimeError as exc:
                    _append_log(log_path, f"WAIT_SELF_DONE_DB_UNAVAILABLE_ABORT: {exc}; T3 was NOT stopped.")
                    return 2
                if not self_running:
                    _append_log(log_path, f"Self thread {args.wait_self_done} is no longer running.")
                    break
                time.sleep(1.0)
            else:
                _append_log(log_path, f"WAIT_SELF_DONE_TIMEOUT_ABORT: self thread {args.wait_self_done} still running after 60s; T3 was NOT stopped.")
                return 2

        if args.delay > 0:
            _append_log(log_path, f"Sleeping {args.delay}s for UI reply flush...")
            time.sleep(args.delay)

        if args.wait_idle and not args.force_restart:
            idle_deadline = time.monotonic() + args.wait_timeout
            last_summary = ""
            while time.monotonic() < idle_deadline:
                try:
                    busy = get_running_threads(state_db, ignore_threads=(), max_age_hours=0.0, strict=True)
                except RuntimeError as exc:
                    _append_log(log_path, f"WAIT_IDLE_DB_UNAVAILABLE_ABORT: {exc}; T3 was NOT stopped.")
                    return 2
                if not busy:
                    _append_log(log_path, "No running threads detected; proceeding to restart.")
                    break
                summary = ", ".join(
                    f"{t.get('title') or t['threadId'][:12]}({t['threadId'][:8]}:{t.get('status', 'running')})"
                    for t in busy
                )
                if summary != last_summary:
                    _append_log(log_path, f"Waiting for active threads to settle: {summary}")
                    last_summary = summary
                time.sleep(5.0)
            else:
                _append_log(log_path, "WAIT_IDLE_TIMEOUT_ABORT: active threads still running; T3 was NOT stopped.")
                return 2

        target_errors = validate_install_targets(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            backup_dir=backup_dir,
            require_state_db=bool(args.wait_idle and not args.force_restart),
        )
        if target_errors:
            _append_log(log_path, f"PRE_SHUTDOWN_VALIDATE_ABORT: {'; '.join(target_errors)}; T3 was NOT stopped.")
            return 1

        if args.mode == "apply":
            inputs_ok, inputs_detail = verify_apply_inputs(
                asar_path=asar_path,
                staged_path=staged_path,
                expected_source_sha256=expected_source_sha256,
                expected_staged_sha256=expected_staged_sha256,
            )
            if not inputs_ok:
                _append_log(
                    log_path,
                    f"APPLY_ABORT_INPUTS_CHANGED: {inputs_detail}; T3 was NOT stopped.",
                )
                return 7
            _append_log(log_path, f"APPLY_INPUTS_VERIFIED: {inputs_detail}")

        was_running = bool(get_t3_processes(exe_path=exe_path, strict=True))
        t3_stopped = was_running
        if not close_t3_processes(log_path, exe_path=exe_path):
            _recover_relaunch()
            return 3

        ensure_not_running_for_direct_write(asar_path, exe_path=exe_path)

        backup_path: Path | None = None
        swapped = False

        def _rollback_swapped_asar(reason: str) -> None:
            nonlocal swapped
            if not (swapped and args.mode == "apply" and backup_path is not None and backup_path.is_file()):
                return
            _safe_append_log(log_path, f"{reason}: rolling back live server.asar from {backup_path}")
            try:
                if close_t3_processes(log_path, exe_path=exe_path):
                    ensure_not_running_for_direct_write(asar_path, exe_path=exe_path)
                    rb_sha = _atomic_copy_replace(
                        backup_path, asar_path, expected_source_sha256, verify_after_replace=False
                    )
                    swapped = False
                    _safe_append_log(log_path, f"ROLLBACK_OK live_sha256={rb_sha}")
                    relaunch_t3(exe_path, log_path)
                else:
                    _safe_append_log(log_path, f"ERROR: Could not stop T3 for rollback; backup preserved at {backup_path}")
            except Exception as rb_exc:
                _safe_append_log(log_path, f"ERROR during rollback: {rb_exc}")

        if args.mode == "apply":
            inputs_ok, inputs_detail = verify_apply_inputs(
                asar_path=asar_path,
                staged_path=staged_path,
                expected_source_sha256=expected_source_sha256,
                expected_staged_sha256=expected_staged_sha256,
            )
            if not inputs_ok:
                _safe_append_log(log_path, f"APPLY_ABORT_INPUTS_CHANGED_AFTER_CLOSE: {inputs_detail}")
                _recover_relaunch()
                return 7
            if not staged_path.is_file():
                _safe_append_log(log_path, f"ERROR: Staged ASAR missing: {staged_path}")
                _recover_relaunch()
                return 4
            staged_sha = expected_staged_sha256
            backup_dir.mkdir(parents=True, exist_ok=True)
            stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
            backup_path = backup_dir / f"server-pre-{old_ver}-{stamp}.asar.bak"
            _safe_append_log(log_path, f"Backing up live server.asar -> {backup_path}")
            _atomic_copy_replace(asar_path, backup_path, expected_source_sha256)
            try:
                live_sha = _atomic_copy_replace(staged_path, asar_path, staged_sha)
                swapped = True
                _safe_append_log(log_path, f"SWAP_OK live_sha256={live_sha}")
                try:
                    staged_path.unlink(missing_ok=True)
                except OSError:
                    pass
            except Exception as exc:
                _safe_append_log(log_path, f"ERROR during swap ({exc}); checking rollback from {backup_path}")
                try:
                    cur_sha = sha256_file(asar_path) if asar_path.is_file() else ""
                except OSError:
                    cur_sha = ""
                try:
                    if not expected_source_sha256 or cur_sha != expected_source_sha256:
                        _atomic_copy_replace(
                            backup_path, asar_path, expected_source_sha256, verify_after_replace=False
                        )
                        _safe_append_log(log_path, f"ROLLBACK_OK live_sha256={expected_source_sha256}")
                except Exception as rb_exc:
                    _safe_append_log(log_path, f"ERROR during rollback: {rb_exc}")
                _recover_relaunch()
                return 5

        relaunch_started = utc_now()
        try:
            relaunch_t3(exe_path, log_path)
            t3_stopped = False
            ok = wait_for_restart_verify(
                status_path=status_path,
                relaunch_started_utc=relaunch_started,
                expected_version=expected_version,
                log_path=log_path,
                timeout_s=45.0,
                exe_path=exe_path,
            )
        except Exception as exc:
            _safe_append_log(log_path, f"RESTART_OR_VERIFY_EXCEPTION: {exc}")
            _rollback_swapped_asar("RESTART_OR_VERIFY_FAILED")
            return 6
        if not ok:
            _rollback_swapped_asar("RESTART_VERIFY_FAILED")
            return 6
        swapped = False
        if backup_path is not None:
            try:
                removed = prune_backups(backup_dir, keep=1, keep_path=backup_path)
                if removed:
                    _safe_append_log(log_path, f"Pruned older backups: {removed}")
            except Exception as prune_exc:
                _safe_append_log(log_path, f"WARN: failed to prune older backups: {prune_exc}")
        return 0
    except Exception as exc:
        _safe_append_log(log_path, f"WORKER_EXCEPTION: {exc}")
        if locals().get("swapped"):
            _rollback_swapped_asar("WORKER_EXCEPTION")
        else:
            _recover_relaunch()
        return 1


def spawn_detached_worker(cmd: list[str]) -> int:
    kwargs: dict[str, Any] = {
        "stdin": subprocess.DEVNULL,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
        "close_fds": True,
        "cwd": str(ROOT),
    }
    if _is_windows():
        base_flags = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0)
        )
        breakaway = getattr(subprocess, "CREATE_BREAKAWAY_FROM_JOB", CREATE_BREAKAWAY_FROM_JOB)
        try:
            proc = subprocess.Popen(cmd, creationflags=base_flags | breakaway, **kwargs)
        except OSError:
            proc = subprocess.Popen(cmd, creationflags=base_flags, **kwargs)
    else:
        kwargs["start_new_session"] = True
        proc = subprocess.Popen(cmd, **kwargs)
    return proc.pid


def format_doctor_text(report: dict[str, Any]) -> str:
    asar = report["asar"]
    lines = [
        f"Doctor healthy: {report['healthy']}",
        f"Flags: {', '.join(report['flags']) if report['flags'] else 'none'}",
        f"On-disk ASAR: {asar['asarPath']} (ok={asar['ok']}, version={asar['prismVersion']}, "
        f"preinstalls={asar['preinstallCount']}, integrityOk={asar['chatViewIntegrityOk']}, "
        f"outOfBounds={asar['outOfBounds']})",
        f"node --check: {len(asar['nodeChecked'])} files checked",
        f"ASAR mtime (UTC): {report['asarMtime']}",
        f"Running T3 processes: {report['processCount']} (earliest start UTC: {report['earliestProcessStart']})",
        f"Loaded t3-prism (status.json): {report['loadedPrismVersion']} (updatedAt: {report['statusUpdatedAt']})",
        f"Active running threads ({len(report['runningThreads'])}):",
    ]
    for t in report["runningThreads"]:
        label = t["title"] or "(untitled)"
        lines.append(f"  - {label} [{t['threadId']}] requestedAt={t['requestedAt']}")
    if asar["errors"]:
        lines.append("ASAR Errors:")
        for err in asar["errors"]:
            lines.append(f"  - {err}")
    return "\n".join(lines)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Safe offline installer and health checker for T3 Prism.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--doctor", action="store_true", help="Run read-only health check on server.asar and live T3.")
    mode.add_argument("--stage-only", action="store_true", help="Build and verify staged server.asar without touching live T3.")
    mode.add_argument("--apply", action="store_true", help="Stage, verify, and launch detached safe swap+restart.")
    mode.add_argument("--restart-only", action="store_true", help="Verify on-disk server.asar and launch detached safe restart.")
    mode.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)

    wait_group = parser.add_mutually_exclusive_group()
    wait_group.add_argument("--wait-idle", action="store_true", default=True, help="Wait for other running threads before restarting (default).")
    wait_group.add_argument("--force-restart", action="store_true", help="Restart immediately without waiting for other running threads.")

    parser.add_argument("--wait-self-done", default="", help="Wait up to 60s for this thread ID to finish before restarting.")
    parser.add_argument("--delay", type=float, default=5.0, help="Extra delay in seconds after self-thread finishes (default: 5).")
    parser.add_argument("--wait-timeout", type=float, default=1800.0, help="Max seconds to wait for idle threads (default: 1800).")
    parser.add_argument("--json", action="store_true", help="Emit JSON output for --doctor / --stage-only.")
    parser.add_argument("--no-node-check", action="store_true", help="Skip node --check extraction during verification.")

    parser.add_argument("--asar", default=str(DEFAULT_ASAR_PATH))
    parser.add_argument("--exe", default=str(DEFAULT_EXE_PATH))
    parser.add_argument("--state-db", default=str(DEFAULT_STATE_DB))
    parser.add_argument("--status-json", default=str(DEFAULT_STATUS_JSON))
    parser.add_argument("--stage-dir", default=str(DEFAULT_STAGE_DIR))
    parser.add_argument("--staged", default="")
    parser.add_argument("--backup-dir", default=str(DEFAULT_BACKUP_DIR))
    parser.add_argument("--log-path", default=str(DEFAULT_LOG_PATH))
    parser.add_argument("--lock-path", default=str(DEFAULT_LOCK_PATH))
    parser.add_argument("--mode", choices=("apply", "restart"), default="restart", help=argparse.SUPPRESS)
    parser.add_argument("--expected-version", default="", help=argparse.SUPPRESS)
    parser.add_argument("--old-version", default="", help=argparse.SUPPRESS)
    parser.add_argument("--source-sha256", default="", help=argparse.SUPPRESS)
    parser.add_argument("--staged-sha256", default="", help=argparse.SUPPRESS)
    parser.add_argument("--stage-in-worker", action="store_true", help=argparse.SUPPRESS)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.worker:
        return run_worker(args)

    asar_path = _resolve_path(args.asar)
    exe_path = _resolve_path(args.exe)
    state_db = _resolve_path(args.state_db)
    status_path = _resolve_path(args.status_json)
    stage_dir = _resolve_path(args.stage_dir)
    staged_path = _resolve_path(args.staged) if args.staged else (stage_dir / "server.asar.staged")
    backup_dir = _resolve_path(args.backup_dir)
    log_path = _resolve_path(args.log_path)
    lock_path = _resolve_path(args.lock_path)
    repo_version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()

    if args.doctor:
        report = run_doctor(
            asar_path=asar_path,
            state_db=state_db,
            status_path=status_path,
            expected_version=repo_version,
            run_node_check=not args.no_node_check,
            exe_path=exe_path,
        )
        print(json.dumps(report, ensure_ascii=False, indent=2) if args.json else format_doctor_text(report))
        return 0 if report["healthy"] else 1

    if args.stage_only:
        safety_errors = validate_path_safety(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            log_path=log_path,
            lock_path=lock_path,
            backup_dir=backup_dir,
            staged_path=staged_path,
            check_staged=True,
        )
        if safety_errors:
            print(f"ABORT: {'; '.join(safety_errors)}", file=sys.stderr)
            return 1
        lock = InstallLock(lock_path)
        if not lock.acquire():
            print(f"ABORT: another install worker holds lock {lock_path}", file=sys.stderr)
            return 8
        try:
            patch_info = patch_asar(asar_path, staged_path, ROOT)
            verify = verify_asar(staged_path, expected_version=repo_version, run_node_check=not args.no_node_check)
        finally:
            lock.release()
        payload = {"patch": patch_info, "verify": verify}
        if args.json:
            print(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            print(
                f"Staged {staged_path} ({patch_info['oldVersion']} -> {patch_info['newVersion']}, "
                f"sha256={patch_info['stagedSha256']}, verify_ok={verify['ok']})"
            )
            for err in verify["errors"]:
                print(f"  ERROR: {err}")
        return 0 if verify["ok"] else 1

    if args.apply:
        safety_errors = validate_path_safety(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            log_path=log_path,
            lock_path=lock_path,
            backup_dir=backup_dir,
            staged_path=staged_path,
            check_staged=True,
        )
        if safety_errors:
            print(f"ABORT: {'; '.join(safety_errors)}", file=sys.stderr)
            return 1
        probe = InstallLock(lock_path)
        if not probe.acquire():
            print(f"ABORT: another install worker holds lock {lock_path}", file=sys.stderr)
            return 8
        probe.release()
        target_errors = validate_install_targets(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            backup_dir=backup_dir,
            require_state_db=bool(args.wait_idle and not args.force_restart),
        )
        if target_errors:
            print(f"ABORT: {'; '.join(target_errors)}", file=sys.stderr)
            return 1
        worker_cmd = [
            sys.executable,
            "-B",
            "-X",
            "utf8",
            str(Path(__file__).resolve()),
            "--worker",
            "--mode",
            "apply",
            "--stage-in-worker",
            "--asar",
            str(asar_path),
            "--staged",
            str(staged_path),
            "--exe",
            str(exe_path),
            "--state-db",
            str(state_db),
            "--status-json",
            str(status_path),
            "--backup-dir",
            str(backup_dir),
            "--log-path",
            str(log_path),
            "--lock-path",
            str(lock_path),
            "--expected-version",
            repo_version,
            "--delay",
            str(args.delay),
            "--wait-timeout",
            str(args.wait_timeout),
        ]
        if args.no_node_check:
            worker_cmd.append("--no-node-check")
        if args.force_restart:
            worker_cmd.append("--force-restart")
        if args.wait_self_done:
            worker_cmd.extend(["--wait-self-done", args.wait_self_done])
        pid = spawn_detached_worker(worker_cmd)
        print(f"DETACHED_WORKER_STARTED mode=apply pid={pid} log={log_path} staged={staged_path}")
        return 0

    if args.restart_only:
        safety_errors = validate_path_safety(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            log_path=log_path,
            lock_path=lock_path,
            backup_dir=backup_dir,
            check_staged=False,
        )
        if safety_errors:
            print(f"ABORT: {'; '.join(safety_errors)}", file=sys.stderr)
            return 1
        probe = InstallLock(lock_path)
        if not probe.acquire():
            print(f"ABORT: another install worker holds lock {lock_path}", file=sys.stderr)
            return 8
        probe.release()
        target_errors = validate_install_targets(
            asar_path=asar_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            backup_dir=backup_dir,
            require_state_db=bool(args.wait_idle and not args.force_restart),
        )
        if target_errors:
            print(f"ABORT: {'; '.join(target_errors)}", file=sys.stderr)
            return 1
        verify = verify_asar(asar_path, expected_version=repo_version, run_node_check=not args.no_node_check)
        if not verify["ok"]:
            print(f"ABORT: on-disk server.asar verification failed: {verify['errors']}", file=sys.stderr)
            return 1
        worker_cmd = [
            sys.executable,
            "-B",
            "-X",
            "utf8",
            str(Path(__file__).resolve()),
            "--worker",
            "--mode",
            "restart",
            "--asar",
            str(asar_path),
            "--exe",
            str(exe_path),
            "--state-db",
            str(state_db),
            "--status-json",
            str(status_path),
            "--backup-dir",
            str(backup_dir),
            "--log-path",
            str(log_path),
            "--lock-path",
            str(lock_path),
            "--expected-version",
            verify["prismVersion"] or repo_version,
            "--delay",
            str(args.delay),
            "--wait-timeout",
            str(args.wait_timeout),
        ]
        if args.force_restart:
            worker_cmd.append("--force-restart")
        if args.wait_self_done:
            worker_cmd.extend(["--wait-self-done", args.wait_self_done])
        pid = spawn_detached_worker(worker_cmd)
        print(f"DETACHED_WORKER_STARTED mode=restart pid={pid} log={log_path}")
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())

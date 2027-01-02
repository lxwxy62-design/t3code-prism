#!/usr/bin/env python3
"""Safe offline stage, doctor, and detached restart installer for T3 Prism."""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
import posixpath
import re
import secrets
import shutil
import signal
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
        # Preserve original POSIX mode/ownership when replacing an existing file.
        if os.name != "nt" and dst.exists():
            try:
                orig_st = os.stat(dst)
                os.chmod(tmp_path, orig_st.st_mode & 0o7777)
                try:
                    os.chown(tmp_path, orig_st.st_uid, orig_st.st_gid)
                except (PermissionError, AttributeError, OSError):
                    pass
            except OSError:
                pass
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
def _default_t3_paths() -> tuple[Path, Path, Path]:
    if sys.platform == "darwin":
        t3_dir = Path("/Applications/T3 Code Extensions.app")
        return (
            t3_dir,
            t3_dir / "Contents" / "Resources" / "server.asar",
            t3_dir / "Contents" / "MacOS" / "T3 Code Extensions",
        )
    if sys.platform != "win32":
        t3_dir = Path("/opt/T3 Code Extensions")
        return (
            t3_dir,
            t3_dir / "resources" / "server.asar",
            t3_dir / "t3-code-extensions",
        )
    t3_dir = _LOCALAPPDATA / "Programs" / "T3 Code Extensions"
    return (
        t3_dir,
        t3_dir / "resources" / "server.asar",
        t3_dir / "T3 Code Extensions.exe",
    )


DEFAULT_T3_DIR, DEFAULT_ASAR_PATH, DEFAULT_EXE_PATH = _default_t3_paths()
DEFAULT_USERDATA = _HOME / ".t3" / "userdata"
DEFAULT_STATE_DB = DEFAULT_USERDATA / "statev2.sqlite"
DEFAULT_STATUS_JSON = DEFAULT_USERDATA / "t3x-server" / "status.json"
DEFAULT_STAGE_DIR = Path(tempfile.gettempdir()) / "t3code-prism-stage"
DEFAULT_BACKUP_DIR = DEFAULT_USERDATA / "t3-prism-backups"
DEFAULT_LOG_PATH = Path(tempfile.gettempdir()) / "t3code-prism-install.log"
DEFAULT_LOCK_PATH = Path(tempfile.gettempdir()) / "t3code-prism-install.lock"
T3_PROCESS_NAME = "T3 Code Extensions"
KNOWN_PRIOR_PRISM_VERSIONS = ("0.13.0", "0.13.1", "0.14.0", "0.15.0", "0.15.1", "0.16.0", "0.17.0", "0.18.0", "0.18.1", "0.19.0", "0.20.0", "0.21.0", "0.21.1", "0.22.0", "0.22.1", "0.22.2", "0.22.3", "0.22.4", "0.22.5")
BASELINE_BACKUP_NAME = "server-baseline-original.asar.bak"
BACKUP_MANIFEST_NAME = "manifest.json"


def resolve_install_backup_dir(asar_path: Path, backup_dir: Path) -> Path:
    resolved_dir = _resolve_path(backup_dir)
    if resolved_dir == _resolve_path(DEFAULT_BACKUP_DIR):
        key = hashlib.sha256(os.path.normcase(str(_resolve_path(asar_path))).encode("utf-8")).hexdigest()[:8]
        return resolved_dir / key
    return resolved_dir


def _write_job_status(job_status_path: Path | None, payload: dict[str, Any]) -> None:
    if job_status_path is None:
        return
    try:
        job_status_path.parent.mkdir(parents=True, exist_ok=True)
        tmp = job_status_path.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(str(tmp), str(job_status_path))
    except OSError:
        pass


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
    extra_upgrade_from: tuple[str, ...] | list[str] = (),
) -> tuple[str, str, str, list[str]]:
    obj_start, obj_end, old_entry = locate_prism_preinstall(raw_text)
    old_version = str(old_entry["item"]["manifest"].get("version", ""))
    new_version = str(manifest["version"])
    upgrade_from = [str(v) for v in old_entry.get("upgradeFrom", [])]
    for cand in (old_version, *KNOWN_PRIOR_PRISM_VERSIONS, *(str(x) for x in extra_upgrade_from)):
        cv = str(cand or "").strip()
        if cv and cv != new_version and cv not in upgrade_from:
            upgrade_from.append(cv)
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


def patch_asar(
    src_asar: Path,
    dst_asar: Path,
    repo_root: Path = ROOT,
    extra_upgrade_from: tuple[str, ...] | list[str] = (),
) -> dict[str, Any]:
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
        orig_cv_bytes.decode("utf-8"), manifest, files, extra_upgrade_from=extra_upgrade_from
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

    for i, (la, pa) in enumerate(protected[:7]):
        for lb, pb in protected[i + 1 : 7]:
            if _same_or_alias(pa, pb):
                errors.append(f"Protected target {la} aliases {lb}: {pa}")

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
        if _same_or_alias(asar_path, exe_path):
            errors.append(f"ASAR path aliases EXE: {asar_path}")
        same_dir = _same_or_alias(asar_path.parent, exe_path.parent)
        res_sibling = (
            asar_path.parent.name.lower() == "resources"
            and _same_or_alias(asar_path.parent.parent, exe_path.parent)
        )
        mac_bundle = (
            asar_path.parent.name.lower() == "resources"
            and exe_path.parent.name.lower() == "macos"
            and _same_or_alias(asar_path.parent.parent, exe_path.parent.parent)
        )
        if not (same_dir or res_sibling or mac_bundle):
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


def _parse_posix_lstart(raw: str) -> float | None:
    text = " ".join(str(raw or "").split())
    if not text:
        return None
    try:
        parsed = dt.datetime.strptime(text, "%a %b %d %H:%M:%S %Y")
        return float(parsed.timestamp())
    except ValueError:
        return None


def _get_posix_executable_path(pid: int) -> str | None:
    proc_exe = Path(f"/proc/{pid}/exe")
    if proc_exe.exists():
        try:
            target = os.readlink(str(proc_exe))
            if target:
                return posixpath.normpath(target.replace("\\", "/"))
        except OSError:
            pass
    if sys.platform == "darwin":
        try:
            import ctypes

            lib = ctypes.CDLL("/usr/lib/libSystem.B.dylib")
            proc_pidpath = lib.proc_pidpath
            proc_pidpath.argtypes = [ctypes.c_int, ctypes.c_void_p, ctypes.c_uint32]
            proc_pidpath.restype = ctypes.c_int
            buf = ctypes.create_string_buffer(4096)
            rc = proc_pidpath(int(pid), buf, len(buf))
            if rc > 0:
                val = buf.value.decode("utf-8", errors="replace").strip()
                if val.startswith("/"):
                    return posixpath.normpath(val.replace("\\", "/"))
        except Exception:
            pass
    return None


def _classify_posix_args_match(args: str, target_norm: str) -> str:
    if not args or not target_norm:
        return "no_match"
    if args == target_norm:
        return "match"
    if args.startswith(target_norm) and len(args) > len(target_norm):
        rest = args[len(target_norm):]
        if rest[0] in (" ", "\t"):
            after = rest.lstrip(" \t")
            if not after:
                return "match"
            if re.match(r"^(?:Helper|Crashpad|ShipIt)(?:\s+\([^)]+\))?(?:$|\s+--)", after):
                return "no_match"
            if (
                re.match(r"^--[A-Za-z0-9]", after)
                or re.match(r"^-[A-Za-z0-9]", after)
                or after.startswith("/")
                or after.startswith("./")
                or after.startswith("../")
                or re.match(r"^[A-Za-z][A-Za-z0-9+.-]*://", after)
            ):
                return "match"
            return "ambiguous"
    return "no_match"


def _posix_args_match_exe(args: str, target_norm: str) -> bool:
    return _classify_posix_args_match(args, target_norm) == "match"


def _get_posix_t3_processes(exe_path: Path | None = None, strict: bool = False) -> list[dict[str, Any]]:
    env = dict(os.environ)
    env["LC_ALL"] = "C"
    try:
        proc = subprocess.run(
            ["ps", "-ww", "-eo", "pid=,lstart=,args="],
            capture_output=True,
            text=True,
            env=env,
            check=False,
        )
    except OSError as exc:
        if strict:
            raise RuntimeError(f"POSIX process query failed to start: {exc}") from exc
        return []
    if proc.returncode != 0:
        if strict:
            raise RuntimeError(f"POSIX process query failed (rc={proc.returncode}): {(proc.stderr or '').strip()}")
        return []
    raw_exe = str(exe_path).replace("\\", "/") if exe_path is not None else ""
    target_norm = (
        posixpath.normpath(raw_exe)
        if (exe_path is not None and raw_exe.startswith("/"))
        else posixpath.normpath(str(_resolve_path(exe_path)).replace("\\", "/"))
        if exe_path is not None
        else None
    )
    matched: list[dict[str, Any]] = []
    non_empty_lines = 0
    parsed_lines = 0
    unparseable_lines = 0
    line_re = re.compile(
        r"^\s*(\d+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d{1,2}\s+\d{2}:\d{2}:\d{2}\s+\d{4})\s+(.*)$"
    )
    for line in (proc.stdout or "").splitlines():
        if line.strip():
            non_empty_lines += 1
        else:
            continue
        m = line_re.match(line)
        if not m:
            unparseable_lines += 1
            continue
        parsed_lines += 1
        pid = int(m.group(1))
        if pid <= 0 or pid == os.getpid():
            continue
        lstart = m.group(2)
        args = m.group(3).strip()
        proc_path = _get_posix_executable_path(pid)
        path_verified = False
        if target_norm is not None:
            exact_hit = False
            if proc_path is not None:
                exact_hit = posixpath.normpath(proc_path.replace("\\", "/")) == target_norm
                path_verified = exact_hit
            else:
                cls = _classify_posix_args_match(args, target_norm)
                if cls == "match":
                    exact_hit = True
                    path_verified = False
                    proc_path = target_norm
                elif cls == "ambiguous" and strict:
                    raise RuntimeError(
                        f"Ambiguous POSIX process argv for PID {pid} without /proc; refusing to assume executable identity"
                    )
            if not exact_hit:
                continue
        else:
            needle = T3_PROCESS_NAME.lower()
            if needle not in args.lower() and not (proc_path and needle in proc_path.lower()):
                continue
            path_verified = proc_path is not None
        start_epoch = _parse_posix_lstart(lstart)
        if strict and start_epoch is None:
            raise RuntimeError(f"POSIX process PID {pid} has unparseable start time: {lstart!r}")
        matched.append(
            {
                "Id": pid,
                "Path": proc_path or args,
                "StartEpoch": start_epoch,
                "PathVerified": path_verified,
            }
        )
    if strict and non_empty_lines == 0:
        raise RuntimeError("POSIX process query returned empty output")
    if strict and unparseable_lines > 0:
        raise RuntimeError(f"POSIX process query had {unparseable_lines} unparseable line(s)")
    return matched


def get_t3_processes(exe_path: Path | None = None, strict: bool = False) -> list[dict[str, Any]]:
    if not _is_windows():
        return _get_posix_t3_processes(exe_path=exe_path, strict=strict)
    proc_name = exe_path.stem if (exe_path is not None and exe_path.stem.strip()) else T3_PROCESS_NAME
    ps_name = proc_name.replace("'", "''")
    ps_cmd = (
        "try { [Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false) } catch {}; "
        f"$p = @(Get-Process -Name '{ps_name}' -ErrorAction SilentlyContinue | "
        "Where-Object { try { -not $_.HasExited } catch { $false } } | "
        "ForEach-Object { "
        "$procId = $_.Id; "
        "$ep = try { $_.Path } catch { $null }; "
        "if (-not $ep) { $ep = try { (Get-CimInstance Win32_Process -Filter \"ProcessId=$procId\" -ErrorAction SilentlyContinue).ExecutablePath } catch { $null } }; "
        "if (-not $ep -and $null -eq (Get-Process -Id $procId -ErrorAction SilentlyContinue)) { return }; "
        "$se = try { ([DateTimeOffset]::new($_.StartTime).ToUnixTimeMilliseconds() / 1000.0) } catch { $null }; "
        "[PSCustomObject]@{ Id = $procId; Path = $ep; StartEpoch = $se } "
        "}); "
        "if ($p.Count -eq 0) { '[]' } else { $p | ConvertTo-Json -Compress }"
    )
    proc = subprocess.run(
        ["powershell", "-NoProfile", "-Command", ps_cmd],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=15,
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


def _read_loaded_prism_versions(status_path: Path) -> tuple[str, ...]:
    status_data = read_status_json(status_path)
    if not isinstance(status_data, dict):
        return ()
    ext_map = status_data.get("extensions")
    prism_info = ext_map.get("t3-prism") if isinstance(ext_map, dict) else None
    if isinstance(prism_info, dict) and prism_info.get("version"):
        return (str(prism_info["version"]),)
    return ()


def read_status_json(status_path: Path) -> dict[str, Any] | None:
    if not status_path.is_file():
        return None
    try:
        return json.loads(status_path.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return None


def _parse_semver(v: str | None) -> tuple[int, ...] | None:
    if not isinstance(v, str):
        return None
    m = re.match(r"^\s*v?(\d+)\.(\d+)\.(\d+)", v)
    if not m:
        return None
    return tuple(int(g) for g in m.groups())


def _pid_exists(pid: int) -> bool:
    if not isinstance(pid, int) or pid <= 0:
        return False
    if _is_windows():
        try:
            import ctypes
            kernel32 = ctypes.windll.kernel32
            handle = kernel32.OpenProcess(0x1000, False, pid)
            if not handle:
                return False
            try:
                code = ctypes.c_ulong(0)
                if kernel32.GetExitCodeProcess(handle, ctypes.byref(code)):
                    return int(code.value) == 259  # STILL_ACTIVE
                return False
            finally:
                kernel32.CloseHandle(handle)
        except Exception:
            return False
    try:
        os.kill(pid, 0)
        return True
    except ProcessLookupError:
        return False
    except PermissionError:
        return True
    except OSError:
        return False


def read_latest_job_status(log_dir: Path) -> dict[str, Any] | None:
    if not log_dir.is_dir():
        return None
    cands = sorted(log_dir.glob("t3code-prism-job-*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
    if not cands:
        return None
    latest = cands[0]
    try:
        data = json.loads(latest.read_text(encoding="utf-8"))
    except (ValueError, OSError):
        return {"statusFile": str(latest), "state": "corrupt"}
    if not isinstance(data, dict):
        return {"statusFile": str(latest), "state": "corrupt"}
    pid_val = data.get("pid")
    alive = _pid_exists(int(pid_val)) if isinstance(pid_val, int) and not isinstance(pid_val, bool) else False
    return {**data, "statusFile": str(latest), "pidAlive": alive}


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
                lv = _parse_semver(loaded_version)
                dv = _parse_semver(disk_version)
                if lv is not None and dv is not None and lv < dv:
                    flags.append("LOADED_OLDER_THAN_ASAR")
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
    if not verify["ok"]:
        runtime_state = "disk_invalid"
    elif not procs:
        runtime_state = "disk_ok_offline"
    elif not isinstance(status_data, dict) or not loaded_version:
        runtime_state = "live_status_unknown"
    elif healthy:
        runtime_state = "healthy_live"
    else:
        runtime_state = "live_status_unknown"
    mac_hint = (
        "On macOS, modifying a signed .app bundle can invalidate code signatures; ZIP extension install is strongly recommended."
        if sys.platform == "darwin" and ".app/" in str(asar_path).replace("\\", "/")
        else None
    )
    return {
        "healthy": healthy,
        "runtimeState": runtime_state,
        "flags": flags,
        "asar": verify,
        "asarMtime": dt.datetime.fromtimestamp(asar_mtime, tz=dt.timezone.utc).isoformat() if asar_mtime else None,
        "processCount": len(procs),
        "earliestProcessStart": dt.datetime.fromtimestamp(min_start, tz=dt.timezone.utc).isoformat() if min_start else None,
        "loadedPrismVersion": loaded_version,
        "statusUpdatedAt": status_data.get("updatedAt") if isinstance(status_data, dict) else None,
        "runningThreads": running_threads,
        **({"macOsSignatureHint": mac_hint} if mac_hint else {}),
    }


def _update_backup_manifest(
    backup_dir: Path,
    *,
    baseline_path: Path | None = None,
    latest_path: Path | None = None,
    baseline_sha256: str = "",
    latest_sha256: str = "",
) -> None:
    mf = backup_dir / BACKUP_MANIFEST_NAME
    data: dict[str, Any] = {}
    if mf.is_file():
        loaded = json.loads(mf.read_text(encoding="utf-8"))
        if not isinstance(loaded, dict):
            raise ValueError(f"Corrupt backup manifest (expected object): {mf}")
        data = loaded
    hashes = dict(data.get("hashes")) if isinstance(data.get("hashes"), dict) else {}
    if baseline_path is not None and baseline_path.is_file():
        b_sha = (baseline_sha256 or sha256_file(baseline_path)).strip().lower()
        b_entries: list[tuple[str, str]] = []
        if isinstance(data.get("baselineSha256"), str) and data["baselineSha256"].strip():
            if not data.get("baseline") or data.get("baseline") == baseline_path.name or baseline_path.name == BASELINE_BACKUP_NAME:
                b_entries.append(("baselineSha256", data["baselineSha256"].strip().lower()))
        if isinstance(hashes.get(baseline_path.name), str) and hashes[baseline_path.name].strip():
            b_entries.append(("hashes", hashes[baseline_path.name].strip().lower()))
        distinct_b = {d for _, d in b_entries}
        if len(distinct_b) > 1:
            detail = ", ".join(f"{k}={v}" for k, v in b_entries)
            raise ValueError(f"Conflicting baseline digest entries for {baseline_path.name}: {detail}")
        recorded_b_sha = next(iter(distinct_b), "")
        if recorded_b_sha and b_sha != recorded_b_sha:
            raise ValueError(
                f"Baseline backup digest mismatch for {baseline_path.name} ({b_sha} != {recorded_b_sha}); refusing to overwrite immutable baseline hash"
            )
        if not recorded_b_sha:
            data["baseline"] = baseline_path.name
            data["baselineSha256"] = b_sha
            hashes[baseline_path.name] = b_sha
    if latest_path is not None and latest_path.is_file():
        l_sha = (latest_sha256 or sha256_file(latest_path)).strip().lower()
        if latest_path.name == data.get("baseline") or latest_path.name == BASELINE_BACKUP_NAME:
            b_entries = []
            if isinstance(data.get("baselineSha256"), str) and data["baselineSha256"].strip():
                b_entries.append(("baselineSha256", data["baselineSha256"].strip().lower()))
            if isinstance(hashes.get(latest_path.name), str) and hashes[latest_path.name].strip():
                b_entries.append(("hashes", hashes[latest_path.name].strip().lower()))
            distinct_b = {d for _, d in b_entries}
            if len(distinct_b) > 1:
                detail = ", ".join(f"{k}={v}" for k, v in b_entries)
                raise ValueError(f"Conflicting baseline digest entries for {latest_path.name}: {detail}")
            if distinct_b and l_sha != next(iter(distinct_b)):
                raise ValueError(f"Latest backup digest collides with immutable baseline {latest_path.name}")
        data["latest"] = latest_path.name
        data["latestSha256"] = l_sha
        hashes[latest_path.name] = l_sha
    if hashes:
        data["hashes"] = hashes
    data["updatedAt"] = utc_now().isoformat()
    backup_dir.mkdir(parents=True, exist_ok=True)
    tmp = mf.with_suffix(".json.tmp")
    try:
        tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
        os.replace(str(tmp), str(mf))
    except OSError:
        try:
            tmp.unlink(missing_ok=True)
        except OSError:
            pass
        raise


def _verify_backup_asar(backup_path: Path, backup_dir: Path | None = None) -> tuple[bool, str, str]:
    if not backup_path.is_file():
        return False, "", f"Backup file not found: {backup_path}"
    try:
        size = backup_path.stat().st_size
    except OSError as exc:
        return False, "", f"Cannot stat backup file: {exc}"
    if size < 16:
        return False, "", f"Backup ASAR file is empty or truncated ({size} bytes): {backup_path}"
    try:
        header, data_offset, file_size, *_ = read_asar_header(backup_path)
    except Exception as exc:
        return False, "", f"Invalid backup ASAR header: {exc}"
    if not isinstance(header, dict) or not isinstance(header.get("files"), dict) or not header["files"]:
        return False, "", "Backup ASAR header contains no files"
    entries = list(walk_asar_files(header))
    if not entries:
        return False, "", "Backup ASAR contains no file entries"
    for cur_path, info in entries:
        if not isinstance(info, dict):
            return False, "", f"Invalid ASAR entry metadata: {'/'.join(cur_path)}"
        if info.get("unpacked") is True:
            continue
        try:
            off = int(info["offset"])
            sz = int(info["size"])
        except (KeyError, TypeError, ValueError):
            return False, "", f"Missing offset/size in backup ASAR entry: {'/'.join(cur_path)}"
        if off < 0 or sz < 0 or data_offset + off + sz > file_size:
            return False, "", f"Backup ASAR entry out of bounds: {'/'.join(cur_path)}"
    bak_sha = sha256_file(backup_path)
    cand_dirs: list[Path] = [backup_path.parent]
    if backup_dir is not None and backup_dir != backup_path.parent:
        cand_dirs.append(backup_dir)
    for mdir in cand_dirs:
        mf = mdir / BACKUP_MANIFEST_NAME
        if not mf.is_file():
            continue
        try:
            mdata = json.loads(mf.read_text(encoding="utf-8"))
        except (ValueError, OSError) as exc:
            return False, bak_sha, f"Corrupt backup manifest {mf}: {exc}"
        if not isinstance(mdata, dict):
            return False, bak_sha, f"Corrupt backup manifest (expected object): {mf}"
        expected_digests: list[tuple[str, str]] = []
        hashes = mdata.get("hashes")
        if isinstance(hashes, dict) and isinstance(hashes.get(backup_path.name), str) and hashes[backup_path.name].strip():
            expected_digests.append(("hashes", hashes[backup_path.name].strip().lower()))
        if (
            (mdata.get("baseline") == backup_path.name or backup_path.name == BASELINE_BACKUP_NAME)
            and isinstance(mdata.get("baselineSha256"), str)
            and mdata["baselineSha256"].strip()
        ):
            expected_digests.append(("baselineSha256", mdata["baselineSha256"].strip().lower()))
        if (
            mdata.get("latest") == backup_path.name
            and isinstance(mdata.get("latestSha256"), str)
            and mdata["latestSha256"].strip()
        ):
            expected_digests.append(("latestSha256", mdata["latestSha256"].strip().lower()))
        distinct_digests = {d for _, d in expected_digests}
        if len(distinct_digests) > 1:
            detail = ", ".join(f"{k}={v}" for k, v in expected_digests)
            return False, bak_sha, f"Conflicting backup manifest digests for {backup_path.name}: {detail}"
        if distinct_digests:
            expected_sha = next(iter(distinct_digests))
            if bak_sha.lower() != expected_sha:
                return False, bak_sha, f"Backup SHA-256 mismatch against manifest ({bak_sha} != {expected_sha})"
    return True, bak_sha, "ok"


def prune_backups(
    backup_dir: Path,
    keep: int = 2,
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
    baseline = backup_dir / BASELINE_BACKUP_NAME
    baseline_sha = ""
    if baseline.is_file():
        keep_set.add(baseline.resolve())
        try:
            baseline_sha = sha256_file(baseline).lower()
        except OSError:
            baseline_sha = ""
    mf = backup_dir / BACKUP_MANIFEST_NAME
    mf_data: dict[str, Any] | None = None
    if mf.is_file():
        try:
            parsed = json.loads(mf.read_text(encoding="utf-8"))
            if isinstance(parsed, dict):
                mf_data = parsed
                if not baseline_sha and isinstance(parsed.get("baselineSha256"), str):
                    baseline_sha = parsed["baselineSha256"].strip().lower()
        except (ValueError, OSError):
            mf_data = None
    rolling_set = {p.resolve() for p in baks}
    rolling_kept = 0
    if pinned is not None:
        keep_set.add(pinned)
        if pinned in rolling_set:
            rolling_kept += 1
    dup_baseline: set[Path] = set()
    for cand in baks:
        rc = cand.resolve()
        if rc in keep_set:
            continue
        if baseline_sha:
            try:
                if sha256_file(cand).lower() == baseline_sha:
                    dup_baseline.add(rc)
                    continue
            except OSError:
                pass
        if rolling_kept >= max(0, keep):
            break
        keep_set.add(rc)
        rolling_kept += 1
    removed: list[str] = []
    removed_names: set[str] = set()
    for old in baks:
        if old.resolve() in keep_set and old.resolve() not in dup_baseline:
            continue
        old.unlink()
        removed.append(str(old))
        removed_names.add(old.name)
    if removed_names and mf_data is not None:
        hashes = mf_data.get("hashes")
        changed = False
        if isinstance(hashes, dict):
            for rn in removed_names:
                if rn in hashes:
                    hashes.pop(rn, None)
                    changed = True
        if mf_data.get("latest") in removed_names and baseline.is_file():
            mf_data["latest"] = baseline.name
            if baseline_sha:
                mf_data["latestSha256"] = baseline_sha
            changed = True
        if changed:
            mf_data["hashes"] = hashes if isinstance(hashes, dict) else {}
            mf_data["updatedAt"] = utc_now().isoformat()
            tmp = mf.with_suffix(".json.tmp")
            try:
                tmp.write_text(json.dumps(mf_data, ensure_ascii=False, indent=2), encoding="utf-8")
                os.replace(str(tmp), str(mf))
            except OSError:
                try:
                    tmp.unlink(missing_ok=True)
                except OSError:
                    pass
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

    if not _is_windows() and exe_path is not None and any(p.get("PathVerified") is False for p in procs):
        _safe_append_log(log_path, "CLOSE_ABORT_UNVERIFIED_POSIX_EXECUTABLE_IDENTITY")
        return False

    if _is_windows() and exe_path is not None and any(not isinstance(p.get("StartEpoch"), (int, float)) for p in procs):
        _safe_append_log(log_path, "CLOSE_ABORT_MISSING_WINDOWS_START_EPOCH")
        return False

    target_pids = sorted({int(p["Id"]) for p in procs if p.get("Id") is not None})
    verified_targets: dict[int, tuple[str | None, float | None]] = {}
    for p in procs:
        if p.get("Id") is None:
            continue
        pid = int(p["Id"])
        p_path = str(p.get("Path")).replace("\\", "/") if p.get("Path") else None
        if p_path and not _is_windows():
            p_path = posixpath.normpath(p_path)
        p_epoch = p.get("StartEpoch")
        verified_targets[pid] = (p_path, float(p_epoch) if isinstance(p_epoch, (int, float)) else None)

    def _matches_verified_posix(proc_row: dict[str, Any]) -> bool:
        if proc_row.get("PathVerified") is False:
            return False
        pid = proc_row.get("Id")
        if pid is None:
            return False
        expected = verified_targets.get(int(pid))
        if expected is None:
            return False
        exp_path, exp_epoch = expected
        cur_path = str(proc_row.get("Path")).replace("\\", "/") if proc_row.get("Path") else None
        if cur_path:
            cur_path = posixpath.normpath(cur_path)
        if exp_path and cur_path != exp_path:
            return False
        cur_epoch = proc_row.get("StartEpoch")
        if not isinstance(exp_epoch, (int, float)) or not isinstance(cur_epoch, (int, float)):
            return False
        if abs(float(cur_epoch) - float(exp_epoch)) > 2.0:
            return False
        return True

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
    if _is_windows():
        subprocess.run(
            [
                "powershell",
                "-NoProfile",
                "-Command",
                f"{ps_target_guard}foreach ($id in @({pid_csv})) {{ $p = Get-Process -Id $id -ErrorAction SilentlyContinue; {graceful_check} {{ $p.CloseMainWindow() | Out-Null }} }}",
            ],
            capture_output=True,
            timeout=15,
            check=False,
        )
    else:
        for pid in target_pids:
            try:
                os.kill(pid, signal.SIGTERM)
            except ProcessLookupError:
                pass
            except PermissionError:
                pass
    deadline = time.monotonic() + polite_wait_s
    transient_errs = 0
    last_transient_msg = ""
    while time.monotonic() < deadline:
        try:
            cur_procs = get_t3_processes(exe_path=exe_path, strict=True)
            transient_errs = 0
        except RuntimeError as exc:
            transient_errs += 1
            msg = str(exc)
            if msg != last_transient_msg:
                _safe_append_log(log_path, f"Transient process query error while waiting for graceful exit (retrying): {exc}")
                last_transient_msg = msg
            if transient_errs >= 8:
                _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED: {exc}")
                return False
            time.sleep(0.5)
            continue
        if not cur_procs:
            _safe_append_log(log_path, "All target T3 Code Extensions processes exited gracefully.")
            return True
        time.sleep(0.5)

    try:
        remaining_procs = get_t3_processes(exe_path=exe_path, strict=True)
        remaining = sorted({int(p["Id"]) for p in remaining_procs if p.get("Id") is not None})
    except RuntimeError as exc:
        _safe_append_log(log_path, f"CLOSE_ABORT_PROCESS_QUERY_FAILED_BEFORE_FORCE_STOP: {exc}")
        return False
    if remaining:
        if _is_windows():
            # Verify PID + executable Path + StartEpoch (within 2s) before force stopping.
            safe_win_pids: list[int] = []
            norm_target = os.path.normcase(os.path.abspath(str(exe_path))) if exe_path is not None else ""
            for p_row in remaining_procs or []:
                rid = p_row.get("Id")
                if rid is None or int(rid) not in verified_targets:
                    continue
                exp_path, exp_epoch = verified_targets[int(rid)]
                cur_path = str(p_row.get("Path") or "")
                if norm_target and (not cur_path or os.path.normcase(os.path.abspath(cur_path)) != norm_target):
                    _safe_append_log(log_path, f"CLOSE_SKIP_PATH_MISMATCH pid={rid} path={cur_path}")
                    continue
                cur_epoch = p_row.get("StartEpoch")
                if not isinstance(exp_epoch, (int, float)) or not isinstance(cur_epoch, (int, float)):
                    _safe_append_log(log_path, f"CLOSE_SKIP_MISSING_START_EPOCH pid={rid}")
                    continue
                if abs(float(cur_epoch) - float(exp_epoch)) > 2.0:
                    _safe_append_log(log_path, f"CLOSE_SKIP_PID_REUSED pid={rid} exp_epoch={exp_epoch} cur_epoch={cur_epoch}")
                    continue
                safe_win_pids.append(int(rid))
            if not safe_win_pids:
                _safe_append_log(log_path, "CLOSE_ABORT_NO_VERIFIED_WINDOWS_TARGETS_FOR_FORCE_STOP")
                return False
            remaining = sorted(set(safe_win_pids))
        else:
            if exe_path is not None and any(p.get("PathVerified") is False for p in remaining_procs):
                _safe_append_log(log_path, "CLOSE_ABORT_UNVERIFIED_POSIX_EXECUTABLE_IDENTITY_BEFORE_FORCE_STOP")
                return False
            safe_posix_pids = sorted(
                {int(p["Id"]) for p in remaining_procs if p.get("Id") is not None and _matches_verified_posix(p)}
            )
            if not safe_posix_pids:
                _safe_append_log(log_path, "CLOSE_ABORT_NO_VERIFIED_POSIX_TARGETS_FOR_FORCE_STOP")
                return False
            remaining = safe_posix_pids
        rem_csv = ",".join(str(pid) for pid in remaining)
        _safe_append_log(log_path, f"Graceful close timed out; terminating remaining target PIDs: {rem_csv}...")
        if _is_windows():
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
                timeout=15,
                check=False,
            )
        else:
            sigkill = getattr(signal, "SIGKILL", signal.SIGTERM)
            for pid in remaining:
                try:
                    os.kill(pid, sigkill)
                except ProcessLookupError:
                    pass
                except PermissionError:
                    pass
    deadline = time.monotonic() + force_wait_s
    last_force_msg = ""
    while time.monotonic() < deadline:
        try:
            cur_procs = get_t3_processes(exe_path=exe_path, strict=True)
        except RuntimeError as exc:
            msg = str(exc)
            if msg != last_force_msg:
                _safe_append_log(log_path, f"Transient process query error after force stop (retrying): {exc}")
                last_force_msg = msg
            time.sleep(0.5)
            continue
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
    backup_dir = resolve_install_backup_dir(asar_path, _resolve_path(args.backup_dir))
    stage_dir = _resolve_path(getattr(args, "stage_dir", str(DEFAULT_STAGE_DIR)))
    raw_staged = getattr(args, "staged", "") or ""
    staged_path = _resolve_path(raw_staged) if raw_staged else (stage_dir / "server.asar.staged")
    log_path = _resolve_path(args.log_path)
    lock_path = _resolve_path(getattr(args, "lock_path", str(DEFAULT_LOCK_PATH)))
    raw_job_status = getattr(args, "job_status_path", "") or ""
    job_status_path = _resolve_path(raw_job_status) if raw_job_status else None
    job_id = getattr(args, "job_id", "") or ""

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
        _write_job_status(
            job_status_path,
            {
                "jobId": job_id,
                "mode": args.mode,
                "state": "failed",
                "exitCode": 8,
                "error": "lock_busy",
                "pid": os.getpid(),
                "updatedAt": utc_now().isoformat(),
            },
        )
        return 8
    try:
        log_path.write_text("", encoding="utf-8")
        _write_job_status(job_status_path, {"jobId": job_id, "mode": args.mode, "state": "running", "pid": os.getpid(), "updatedAt": utc_now().isoformat()})
        rc = _run_worker_locked(
            args,
            log_path,
            asar_path=asar_path,
            staged_path=staged_path,
            exe_path=exe_path,
            state_db=state_db,
            status_path=status_path,
            backup_dir=backup_dir,
        )
        _write_job_status(
            job_status_path,
            {
                "jobId": job_id,
                "mode": args.mode,
                "state": "succeeded" if rc == 0 else "failed",
                "exitCode": rc,
                "pid": os.getpid(),
                "updatedAt": utc_now().isoformat(),
            },
        )
        return rc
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
            loaded_vers = _read_loaded_prism_versions(status_path)
            patch_info = patch_asar(asar_path, staged_path, ROOT, extra_upgrade_from=loaded_vers)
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

        def _cleanup_staged_on_abort() -> None:
            if args.mode == "apply" and staged_path.is_file():
                try:
                    staged_path.unlink(missing_ok=True)
                    _safe_append_log(log_path, f"STAGED_CLEANED_ON_ABORT path={staged_path}")
                except OSError:
                    pass

        if args.wait_self_done:
            _append_log(log_path, f"Waiting up to 60s for self thread {args.wait_self_done} to finish...")
            self_deadline = time.monotonic() + 60.0
            while time.monotonic() < self_deadline:
                try:
                    self_running = is_thread_running(state_db, args.wait_self_done, strict=True)
                except RuntimeError as exc:
                    _append_log(log_path, f"WAIT_SELF_DONE_DB_UNAVAILABLE_ABORT: {exc}; T3 was NOT stopped.")
                    _cleanup_staged_on_abort()
                    return 2
                if not self_running:
                    _append_log(log_path, f"Self thread {args.wait_self_done} is no longer running.")
                    break
                time.sleep(1.0)
            else:
                _append_log(log_path, f"WAIT_SELF_DONE_TIMEOUT_ABORT: self thread {args.wait_self_done} still running after 60s; T3 was NOT stopped.")
                _cleanup_staged_on_abort()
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
                    _cleanup_staged_on_abort()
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
                _cleanup_staged_on_abort()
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

        if args.wait_idle and not args.force_restart:
            try:
                final_busy = get_running_threads(state_db, ignore_threads=(), max_age_hours=0.0, strict=True)
            except RuntimeError as exc:
                _append_log(log_path, f"FINAL_IDLE_CHECK_DB_UNAVAILABLE_ABORT: {exc}; T3 was NOT stopped.")
                _cleanup_staged_on_abort()
                return 2
            if final_busy:
                _append_log(log_path, f"FINAL_IDLE_CHECK_BUSY_ABORT: {len(final_busy)} thread(s) started before shutdown; T3 was NOT stopped.")
                _cleanup_staged_on_abort()
                return 2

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
            if os.name != "nt":
                try:
                    os.chmod(backup_dir, 0o700)
                except OSError:
                    pass
            baseline_path = backup_dir / BASELINE_BACKUP_NAME
            base_sha = ""
            if baseline_path.is_file():
                base_ok, base_sha, base_err = _verify_backup_asar(baseline_path, backup_dir=backup_dir)
                if not base_ok:
                    _safe_append_log(log_path, f"APPLY_ABORT_BASELINE_CORRUPT: {base_err}")
                    _recover_relaunch()
                    return 5
            else:
                _safe_append_log(log_path, f"Saving permanent baseline backup -> {baseline_path}")
                _atomic_copy_replace(asar_path, baseline_path, expected_source_sha256)
                base_sha = expected_source_sha256
            if base_sha and expected_source_sha256 and base_sha.lower() == expected_source_sha256.lower():
                backup_path = baseline_path
                _safe_append_log(log_path, f"Live server.asar matches baseline SHA-256; reusing {baseline_path} (no duplicate backup written)")
            else:
                stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
                backup_path = backup_dir / f"server-pre-{old_ver}-{stamp}.asar.bak"
                _safe_append_log(log_path, f"Backing up live server.asar -> {backup_path}")
                _atomic_copy_replace(asar_path, backup_path, expected_source_sha256)
            try:
                _update_backup_manifest(
                    backup_dir,
                    baseline_path=baseline_path,
                    latest_path=backup_path,
                    latest_sha256=expected_source_sha256,
                )
            except (ValueError, OSError) as mf_exc:
                _safe_append_log(log_path, f"APPLY_ABORT_BASELINE_MANIFEST_ERROR: {mf_exc}")
                _recover_relaunch()
                return 5
            try:
                live_sha = _atomic_copy_replace(staged_path, asar_path, staged_sha)
                swapped = True
                _safe_append_log(log_path, f"SWAP_OK live_sha256={live_sha}")
                try:
                    staged_path.unlink(missing_ok=True)
                    try:
                        staged_path.parent.rmdir()
                    except OSError:
                        pass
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
                removed = prune_backups(backup_dir, keep=2, keep_path=backup_path)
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


def _spawn_detached_via_wmi(cmd: list[str], cwd: str) -> int | None:
    """Create a hidden process via WMI using a fixed script & env data channel (zero string interpolation)."""
    try:
        cmdline = subprocess.list2cmdline(cmd)
        script = (
            "$si = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }; "
            "$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ "
            "CommandLine = $env:T3P_WMI_CMDLINE; CurrentDirectory = $env:T3P_WMI_CWD; ProcessStartupInformation = $si }; "
            "if ($r -and $r.ReturnValue -eq 0 -and $r.ProcessId -gt 0) { Write-Output $r.ProcessId } else { exit 1 }"
        )
        child_env = os.environ.copy()
        child_env["T3P_WMI_CMDLINE"] = cmdline
        child_env["T3P_WMI_CWD"] = str(cwd)
        proc = subprocess.run(
            ["powershell.exe", "-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", script],
            capture_output=True,
            text=True,
            env=child_env,
            timeout=10,
            check=False,
        )
        if proc.returncode != 0:
            return None
        pid_txt = (proc.stdout or "").strip().splitlines()
        if not pid_txt:
            return None
        pid = int(pid_txt[-1].strip())
        return pid if pid > 0 else None
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


def spawn_detached_worker(cmd: list[str]) -> int:
    kwargs: dict[str, Any] = {
        "stdin": subprocess.DEVNULL,
        "stdout": subprocess.DEVNULL,
        "stderr": subprocess.DEVNULL,
        "close_fds": True,
        "cwd": str(ROOT),
    }
    if _is_windows():
        # Prefer WMI Create so the worker lives outside T3's Windows Job Object
        # and is NOT terminated when it closes T3 Code Extensions to swap server.asar.
        wmi_pid = _spawn_detached_via_wmi(cmd, str(ROOT))
        if wmi_pid is not None and wmi_pid > 0:
            return wmi_pid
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
        f"Doctor healthy: {report['healthy']} (state={report.get('runtimeState', 'unknown')})",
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
    if "LOADED_OLDER_THAN_ASAR" in report["flags"]:
        disk_v = asar.get("prismVersion") or "latest"
        loaded_v = report.get("loadedPrismVersion") or "older"
        lines.append(
            f"Hint: Running t3-prism ({loaded_v}) is older than on-disk server.asar ({disk_v}) "
            f"(likely overridden by user-layer extension cache). Import dist/t3code-prism-v{disk_v}.zip "
            "in Settings -> Extensions to hot-update without restarting, or run --apply."
        )
    if asar["errors"]:
        lines.append("ASAR Errors:")
        for err in asar["errors"]:
            lines.append(f"  - {err}")
    return "\n".join(lines)


def _pick_restore_backup(backup_dir: Path, explicit: str = "", *, require_baseline: bool = False) -> Path | None:
    if explicit:
        p = _resolve_path(Path(explicit))
        return p if p.is_file() else None
    baseline = backup_dir / BASELINE_BACKUP_NAME
    if baseline.is_file():
        return baseline
    if require_baseline:
        return None
    baks = sorted(backup_dir.glob("server-pre-*.asar.bak"), key=lambda p: p.stat().st_mtime, reverse=True)
    return baks[0] if baks else None


def restore_from_backup(
    asar_path: Path,
    backup_path: Path,
    exe_path: Path,
    log_path: Path,
    *,
    dry_run: bool = False,
    wait_idle: bool = False,
    force_restart: bool = False,
    state_db: Path | None = None,
    wait_timeout: float = 1800.0,
    backup_dir: Path | None = None,
    verify_restart: bool = False,
) -> dict[str, Any]:
    ok_bak, bak_sha, bak_err = _verify_backup_asar(backup_path, backup_dir=backup_dir)
    if not ok_bak:
        return {"ok": False, "error": bak_err}
    if dry_run:
        return {"ok": True, "dryRun": True, "backupPath": str(backup_path), "backupSha256": bak_sha}
    if not asar_path.is_file():
        return {"ok": False, "error": f"Target ASAR not found: {asar_path}"}
    if not exe_path.is_file():
        return {"ok": False, "error": f"T3 executable not found: {exe_path}"}
    if wait_idle and not force_restart:
        if state_db is None or not state_db.is_file():
            return {"ok": False, "error": f"state_db required for --wait-idle restore: {state_db}"}
        idle_deadline = time.monotonic() + max(0.0, wait_timeout)
        while True:
            try:
                busy = get_running_threads(state_db, ignore_threads=(), max_age_hours=0.0, strict=True)
            except RuntimeError as exc:
                return {"ok": False, "error": f"WAIT_IDLE_DB_UNAVAILABLE_ABORT: {exc}"}
            if not busy:
                break
            if time.monotonic() >= idle_deadline:
                return {"ok": False, "error": f"WAIT_IDLE_TIMEOUT_ABORT: {len(busy)} active thread(s) still running"}
            time.sleep(5.0)
        try:
            final_busy = get_running_threads(state_db, ignore_threads=(), max_age_hours=0.0, strict=True)
        except RuntimeError as exc:
            return {"ok": False, "error": f"FINAL_IDLE_CHECK_DB_UNAVAILABLE_ABORT: {exc}"}
        if final_busy:
            return {"ok": False, "error": f"FINAL_IDLE_CHECK_BUSY_ABORT: {len(final_busy)} thread(s) started before shutdown"}
    if not close_t3_processes(log_path, exe_path=exe_path):
        return {"ok": False, "error": "Failed to close running T3 processes"}
    safety_dir = backup_dir if backup_dir is not None else backup_path.parent
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    safety_backup = safety_dir / f"server-pre-restore-{stamp}.asar.bak"
    try:
        ensure_not_running_for_direct_write(asar_path, exe_path=exe_path)
    except Exception as exc:
        try:
            relaunch_t3(exe_path, log_path)
        except Exception:
            pass
        return {"ok": False, "error": f"Post-shutdown verification failed: {exc}"}
    try:
        safety_dir.mkdir(parents=True, exist_ok=True)
        cur_sha = sha256_file(asar_path)
        _atomic_copy_replace(asar_path, safety_backup, cur_sha)
    except Exception as exc:
        try:
            relaunch_t3(exe_path, log_path)
        except Exception:
            pass
        return {"ok": False, "error": f"Pre-restore safety backup failed: {exc}"}
    try:
        live_sha = _atomic_copy_replace(backup_path, asar_path, bak_sha)
    except Exception as exc:
        try:
            _atomic_copy_replace(safety_backup, asar_path, cur_sha, verify_after_replace=False)
        except Exception:
            pass
        try:
            relaunch_t3(exe_path, log_path)
        except Exception:
            pass
        return {"ok": False, "error": f"Restore swap failed: {exc}", "safetyBackup": str(safety_backup)}
    relaunch_started = utc_now()
    relaunch_t3(exe_path, log_path)
    if verify_restart:
        min_start_epoch = relaunch_started.timestamp() - 1.5
        deadline = time.monotonic() + 45.0
        fresh_seen = False
        while time.monotonic() < deadline:
            procs = get_t3_processes(exe_path=exe_path, strict=False)
            if any(p.get("StartEpoch") is not None and float(p["StartEpoch"]) >= min_start_epoch for p in procs):
                fresh_seen = True
                break
            time.sleep(0.5)
        if not fresh_seen:
            return {
                "ok": False,
                "error": "restart_verify_failed",
                "backupPath": str(backup_path),
                "liveSha256": live_sha,
                "safetyBackup": str(safety_backup),
            }
    return {
        "ok": True,
        "backupPath": str(backup_path),
        "liveSha256": live_sha,
        "safetyBackup": str(safety_backup),
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Safe offline installer and health checker for T3 Prism.")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--doctor", action="store_true", help="Run read-only health check on server.asar and live T3.")
    mode.add_argument("--status", action="store_true", help="Show latest detached install job status and live summary (read-only).")
    mode.add_argument("--stage-only", action="store_true", help="Build and verify staged server.asar without touching live T3.")
    mode.add_argument("--apply", action="store_true", help="Stage, verify, and launch detached safe swap+restart.")
    mode.add_argument("--restart-only", action="store_true", help="Verify on-disk server.asar and launch detached safe restart.")
    mode.add_argument("--restore", action="store_true", help="Restore server.asar from baseline or --backup path.")
    mode.add_argument("--uninstall", action="store_true", help="Uninstall T3 Prism by restoring the saved original baseline backup.")
    mode.add_argument("--worker", action="store_true", help=argparse.SUPPRESS)

    wait_group = parser.add_mutually_exclusive_group()
    wait_group.add_argument("--wait-idle", action="store_true", default=True, help="Wait for other running threads before restarting (default).")
    wait_group.add_argument("--force-restart", action="store_true", help="Restart immediately without waiting for other running threads.")

    parser.add_argument("--wait-self-done", default="", help="Wait up to 60s for this thread ID to finish before restarting.")
    parser.add_argument("--delay", type=float, default=5.0, help="Extra delay in seconds after self-thread finishes (default: 5).")
    parser.add_argument("--wait-timeout", type=float, default=1800.0, help="Max seconds to wait for idle threads (default: 1800).")
    parser.add_argument("--json", action="store_true", help="Emit JSON output for --doctor / --stage-only.")
    parser.add_argument("--no-node-check", action="store_true", help="Skip node --check extraction during verification.")
    parser.add_argument("--backup", default="", help="Explicit backup .asar.bak path for --restore.")

    parser.add_argument("--asar", default=str(DEFAULT_ASAR_PATH))
    parser.add_argument("--exe", default=str(DEFAULT_EXE_PATH))
    parser.add_argument("--state-db", default=str(DEFAULT_STATE_DB))
    parser.add_argument("--status-json", default=str(DEFAULT_STATUS_JSON))
    parser.add_argument("--stage-dir", default=str(DEFAULT_STAGE_DIR))
    parser.add_argument("--staged", default="")
    parser.add_argument("--backup-dir", default=str(DEFAULT_BACKUP_DIR))
    parser.add_argument("--log-path", default=str(DEFAULT_LOG_PATH))
    parser.add_argument("--lock-path", default=str(DEFAULT_LOCK_PATH))
    parser.add_argument("--job-id", default="", help=argparse.SUPPRESS)
    parser.add_argument("--job-status-path", default="", help=argparse.SUPPRESS)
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
    backup_dir = resolve_install_backup_dir(asar_path, _resolve_path(args.backup_dir))
    log_path = _resolve_path(args.log_path)
    lock_path = _resolve_path(args.lock_path)
    repo_version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()

    if args.restore or args.uninstall:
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
        cand = _pick_restore_backup(
            backup_dir,
            explicit=args.backup if args.restore else "",
            require_baseline=bool(args.uninstall),
        )
        if cand is None:
            msg = (
                f"no original baseline backup ({BASELINE_BACKUP_NAME}) found in {backup_dir}"
                if args.uninstall
                else f"no backup found in {backup_dir}"
            )
            print(f"ABORT: {msg}", file=sys.stderr)
            return 1
        for label, protected in (
            ("asar", asar_path),
            ("exe", exe_path),
            ("state_db", state_db),
            ("state_db-wal", state_db.with_name(state_db.name + "-wal")),
            ("state_db-shm", state_db.with_name(state_db.name + "-shm")),
            ("state_db-journal", state_db.with_name(state_db.name + "-journal")),
            ("status_json", status_path),
            ("log_path", log_path),
            ("lock_path", lock_path),
        ):
            if _same_or_alias(cand, protected):
                print(f"ABORT: Backup path aliases {label}: {cand}", file=sys.stderr)
                return 1
        lock = InstallLock(lock_path)
        if not lock.acquire():
            print(f"ABORT: another install worker holds lock {lock_path}", file=sys.stderr)
            return 8
        try:
            res = restore_from_backup(
                asar_path,
                cand,
                exe_path,
                log_path,
                wait_idle=bool(args.wait_idle and not args.force_restart),
                force_restart=args.force_restart,
                state_db=state_db,
                wait_timeout=args.wait_timeout,
                backup_dir=backup_dir,
                verify_restart=True,
            )
        finally:
            lock.release()
        print(json.dumps(res, ensure_ascii=False, indent=2) if args.json else str(res))
        return 0 if res.get("ok") else 1

    if args.status:
        latest_job = read_latest_job_status(log_path.parent)
        report = run_doctor(
            asar_path=asar_path,
            state_db=state_db,
            status_path=status_path,
            expected_version=repo_version,
            run_node_check=False,
            exe_path=exe_path,
        )
        payload = {"latestJob": latest_job, "doctor": report}
        if args.json:
            print(json.dumps(payload, ensure_ascii=False, indent=2))
        else:
            if latest_job:
                print(
                    f"Latest job: id={latest_job.get('jobId')} mode={latest_job.get('mode')} "
                    f"state={latest_job.get('state')} exitCode={latest_job.get('exitCode')} "
                    f"pid={latest_job.get('pid')} pidAlive={latest_job.get('pidAlive')} "
                    f"updatedAt={latest_job.get('updatedAt')}"
                )
                print(f"Status file: {latest_job.get('statusFile')}")
            else:
                print(f"Latest job: none found in {log_path.parent}")
            print(format_doctor_text(report))
        return 0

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
            loaded_vers = _read_loaded_prism_versions(status_path)
            patch_info = patch_asar(asar_path, staged_path, ROOT, extra_upgrade_from=loaded_vers)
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
        job_id = hashlib.sha256(f"{os.getpid()}-{time.time_ns()}".encode("utf-8")).hexdigest()[:12]
        job_status_path = log_path.parent / f"t3code-prism-job-{job_id}.json"
        _write_job_status(job_status_path, {"jobId": job_id, "mode": "apply", "state": "spawning", "expectedVersion": repo_version, "updatedAt": utc_now().isoformat()})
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
            "--job-id",
            job_id,
            "--job-status-path",
            str(job_status_path),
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
        print(f"DETACHED_WORKER_STARTED mode=apply job={job_id} pid={pid} status={job_status_path} log={log_path} staged={staged_path}")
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

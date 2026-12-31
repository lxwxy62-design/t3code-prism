#!/usr/bin/env python3
"""Unit tests for scripts/safe_install.py (isolated temp ASAR & SQLite)."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import safe_install  # noqa: E402


def _dump_entry(entry: dict, style: str) -> str:
    if style == "compact":
        return json.dumps(entry, separators=(",", ":"), ensure_ascii=False)
    if style in ("spaced", "newline"):
        return json.dumps(entry, separators=(", ", ": "), ensure_ascii=False)
    raise ValueError(f"Unsupported preinstall style: {style}")


def build_synthetic_asar(
    path: Path,
    prism_version: str = "0.12.0",
    preinstall_style: str = "compact",
    variable_name: str = "PREINSTALLS",
    extra_entries: list[dict] | None = None,
) -> dict[str, str]:
    sibling_entry = {
        "item": {
            "manifest": {"id": "demo-sibling", "apiVersion": 11, "name": "Demo", "version": "1.0.0"},
            "files": {"main.js": "export const ok = true;\n"},
            "source": {"kind": "github", "owner": "example", "repo": "demo-sibling"},
        },
        "upgradeFrom": [],
    }
    prism_entry = {
        "item": {
            "manifest": {"id": "t3-prism", "apiVersion": 11, "name": "T3 棱镜工具箱", "version": prism_version},
            "files": {name: f"// old {name}\n" for name in safe_install.RUNTIME_FILES},
            "source": {
                "kind": "github",
                "owner": "lxwxy62-design",
                "repo": "t3code-prism",
                "ref": "v0.8.0",
            },
        },
        "upgradeFrom": ["0.11.0", "0.11.1"],
    }
    entries = [sibling_entry]
    if extra_entries:
        entries.extend(extra_entries)
    entries.append(prism_entry)
    if preinstall_style == "compact":
        preinstalls_json = "[" + ",".join(_dump_entry(entry, "compact") for entry in entries) + "]"
    elif preinstall_style == "spaced":
        preinstalls_json = "[" + ", ".join(_dump_entry(entry, "spaced") for entry in entries) + "]"
    elif preinstall_style == "newline":
        preinstalls_json = "[\n  " + ",\n  ".join(_dump_entry(entry, "newline") for entry in entries) + "\n]"
    else:
        raise ValueError(f"Unsupported preinstall style: {preinstall_style}")
    chatview_text = (
        f"const {variable_name} = {preinstalls_json};\n"
        f"function boot() {{ return {variable_name}; }}\n"
    )
    markdown_text = "export function chatMarkdownImageSources(s) { return s ? [] : []; }\n"
    server_text = "export const serverReady = true;\n"

    packed_blobs = [
        (("apps", "server", "dist", "client", "assets", "ChatView-TEST.js"), chatview_text.encode("utf-8")),
        (("apps", "server", "dist", "markdownPipeline-TEST.mjs"), markdown_text.encode("utf-8")),
        (("apps", "server", "dist", "server.mjs"), server_text.encode("utf-8")),
    ]

    header: dict = {"files": {}}
    offset = 0
    for parts, data in packed_blobs:
        node = header
        for folder in parts[:-1]:
            node = node["files"].setdefault(folder, {"files": {}})
        node["files"][parts[-1]] = {
            "size": len(data),
            "offset": str(offset),
            "integrity": safe_install.compute_integrity(data),
        }
        offset += len(data)

    # Include an unpacked metadata entry to prove preservation.
    header["files"]["native"] = {"files": {"addon.node": {"size": 123, "unpacked": True}}}

    prefix, _ = safe_install.encode_asar_header(header)
    with path.open("wb") as fh:
        fh.write(prefix)
        for _, data in packed_blobs:
            fh.write(data)
    return {
        "siblingJson": json.dumps(sibling_entry, separators=(",", ":"), ensure_ascii=False),
        "siblingRaw": _dump_entry(sibling_entry, preinstall_style),
        "preinstallsJson": preinstalls_json,
        "chatviewText": chatview_text,
    }


def _make_apply_worker_args(
    td: Path,
    *,
    source: Path,
    staged: Path,
    source_sha256: str,
    staged_sha256: str,
) -> argparse.Namespace:
    exe = td / "T3 Code Extensions.exe"
    if not exe.exists():
        exe.write_bytes(b"exe")
    return argparse.Namespace(
        log_path=str(td / "worker.log"),
        asar=str(source),
        staged=str(staged),
        exe=str(exe),
        state_db=str(td / "statev2.sqlite"),
        status_json=str(td / "status.json"),
        backup_dir=str(td / "backups"),
        expected_version="",
        mode="apply",
        wait_idle=False,
        force_restart=False,
        wait_self_done="",
        delay=0.0,
        wait_timeout=1.0,
        old_version="0.12.0",
        source_sha256=source_sha256,
        staged_sha256=staged_sha256,
    )


class SafeInstallTests(unittest.TestCase):
    def test_patch_and_verify_asar_preserves_siblings_and_unpacked(self) -> None:
        repo_version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        with tempfile.TemporaryDirectory(prefix="t3p_test_asar_") as td:
            src = Path(td) / "server.asar"
            dst = Path(td) / "server.asar.staged"
            meta = build_synthetic_asar(src, prism_version="0.12.0")

            patch_info = safe_install.patch_asar(src, dst, ROOT)
            self.assertEqual(patch_info["oldVersion"], "0.12.0")
            self.assertEqual(patch_info["newVersion"], repo_version)
            self.assertIn("0.12.0", patch_info["upgradeFrom"])
            self.assertIn("0.11.1", patch_info["upgradeFrom"])

            verify = safe_install.verify_asar(dst, expected_version=repo_version, run_node_check=True)
            self.assertTrue(verify["ok"], msg=f"verify failed: {verify['errors']}")
            self.assertEqual(verify["outOfBounds"], 0)
            self.assertTrue(verify["chatViewIntegrityOk"])
            self.assertEqual(verify["prismVersion"], repo_version)
            self.assertEqual(verify["preinstallCount"], 2)
            self.assertEqual(len(verify["nodeChecked"]), 3)

            header, data_offset, *_ = safe_install.read_asar_header(dst)
            self.assertTrue(header["files"]["native"]["files"]["addon.node"]["unpacked"])
            cv_path, cv_info = safe_install.find_chatview_entry(header)
            self.assertEqual(cv_path[-1], "ChatView-TEST.js")
            with dst.open("rb") as fh:
                fh.seek(data_offset + int(cv_info["offset"]))
                updated_text = fh.read(int(cv_info["size"])).decode("utf-8")
            self.assertIn(meta["siblingJson"], updated_text)
            _, _, prism_entry = safe_install.locate_prism_preinstall(updated_text)
            self.assertEqual(prism_entry["item"]["source"]["ref"], "v0.8.0")
            self.assertEqual(sorted(prism_entry["item"]["files"].keys()), sorted(safe_install.RUNTIME_FILES))

    def test_patch_and_verify_supports_spaced_and_newline_preinstall_lists(self) -> None:
        repo_version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        for style in ("spaced", "newline"):
            with self.subTest(style=style), tempfile.TemporaryDirectory(prefix="t3p_test_layout_") as td:
                src = Path(td) / "server.asar"
                dst = Path(td) / "server.asar.staged"
                meta = build_synthetic_asar(
                    src,
                    prism_version="0.12.0",
                    preinstall_style=style,
                    variable_name="T3X_PREINSTALL_LIST",
                )

                patch_info = safe_install.patch_asar(src, dst, ROOT)
                self.assertEqual(patch_info["oldVersion"], "0.12.0")
                verify = safe_install.verify_asar(dst, expected_version=repo_version, run_node_check=False)
                self.assertTrue(verify["ok"], msg=f"verify failed: {verify['errors']}")
                self.assertEqual(verify["preinstallCount"], 2)
                self.assertEqual(verify["prismVersion"], repo_version)

                header, data_offset, *_ = safe_install.read_asar_header(dst)
                _, cv_info = safe_install.find_chatview_entry(header)
                with dst.open("rb") as fh:
                    fh.seek(data_offset + int(cv_info["offset"]))
                    updated_text = fh.read(int(cv_info["size"])).decode("utf-8")
                self.assertIn(meta["siblingRaw"], updated_text)
                self.assertTrue(updated_text.startswith("const T3X_PREINSTALL_LIST = ["))
                self.assertTrue(
                    updated_text.endswith("];\nfunction boot() { return T3X_PREINSTALL_LIST; }\n")
                )
                start, end, prism_entry = safe_install.locate_prism_preinstall(updated_text)
                self.assertEqual(updated_text[start], "{")
                self.assertEqual(updated_text[end - 1], "}")
                self.assertEqual(prism_entry["item"]["source"]["ref"], "v0.8.0")

    def test_locate_preinstall_entry_span_with_indented_json(self) -> None:
        entry = {
            "item": {
                "manifest": {"id": "t3-prism", "version": "0.12.0"},
                "files": {},
            },
            "upgradeFrom": [],
        }
        sibling = {
            "item": {"manifest": {"id": "demo-sibling", "version": "1.0.0"}, "files": {}},
            "upgradeFrom": [],
        }
        raw_text = (
            "const T3X_PREINSTALL_LIST = "
            + json.dumps([sibling, entry], ensure_ascii=False, indent=2)
            + ";\n"
        )
        start, end, decoded = safe_install.locate_prism_preinstall(raw_text)
        self.assertEqual(json.loads(raw_text[start:end]), entry)
        self.assertEqual(decoded, entry)
        self.assertEqual(len(safe_install.find_preinstall_entries(raw_text)), 2)

    def test_duplicate_prism_preinstall_is_rejected(self) -> None:
        duplicate = {
            "item": {
                "manifest": {"id": "t3-prism", "apiVersion": 11, "name": "T3 棱镜工具箱", "version": "0.12.0"},
                "files": {},
            },
            "upgradeFrom": [],
        }
        with tempfile.TemporaryDirectory(prefix="t3p_test_dup_") as td:
            src = Path(td) / "server.asar"
            build_synthetic_asar(
                src,
                prism_version="0.12.0",
                preinstall_style="spaced",
                variable_name="T3X_PREINSTALL_LIST",
                extra_entries=[duplicate],
            )
            header, data_offset, *_ = safe_install.read_asar_header(src)
            _, cv_info = safe_install.find_chatview_entry(header)
            with src.open("rb") as fh:
                fh.seek(data_offset + int(cv_info["offset"]))
                raw_text = fh.read(int(cv_info["size"])).decode("utf-8")
            with self.assertRaisesRegex(ValueError, "Duplicate t3-prism"):
                safe_install.locate_prism_preinstall(raw_text)
            verify = safe_install.verify_asar(src, run_node_check=False)
            self.assertFalse(verify["ok"])
            self.assertTrue(any("Duplicate t3-prism" in err for err in verify["errors"]))

    def test_worker_apply_aborts_if_source_asar_changed_before_close(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_worker_src_") as td:
            td_path = Path(td)
            source = td_path / "server.asar"
            staged = td_path / "server.asar.staged"
            source.write_bytes(b"other-plugin-new-package")
            staged.write_bytes(b"prism-staged-package")
            args = _make_apply_worker_args(
                td_path,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"original-source"),
                staged_sha256=safe_install.sha256_bytes(b"prism-staged-package"),
            )
            with mock.patch.object(safe_install, "close_t3_processes") as close_mock, mock.patch.object(
                safe_install, "relaunch_t3"
            ) as relaunch_mock:
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 7)
            close_mock.assert_not_called()
            relaunch_mock.assert_not_called()
            self.assertEqual(source.read_bytes(), b"other-plugin-new-package")
            self.assertEqual(staged.read_bytes(), b"prism-staged-package")
            log_text = (td_path / "worker.log").read_text(encoding="utf-8")
            self.assertIn("APPLY_ABORT_INPUTS_CHANGED", log_text)
            self.assertIn("T3 was NOT stopped", log_text)

    def test_worker_apply_aborts_if_staged_changed_or_missing_before_close(self) -> None:
        for case in ("changed", "missing"):
            with self.subTest(case=case), tempfile.TemporaryDirectory(prefix="t3p_test_worker_stage_") as td:
                td_path = Path(td)
                source = td_path / "server.asar"
                staged = td_path / "server.asar.staged"
                source.write_bytes(b"original-source")
                staged.write_bytes(b"other-staged-package")
                if case == "missing":
                    staged.unlink()
                args = _make_apply_worker_args(
                    td_path,
                    source=source,
                    staged=staged,
                    source_sha256=safe_install.sha256_bytes(b"original-source"),
                    staged_sha256=safe_install.sha256_bytes(b"original-staged-package"),
                )
                with mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                    rc = safe_install.run_worker(args)
                self.assertEqual(rc, 7)
                close_mock.assert_not_called()
                self.assertEqual(source.read_bytes(), b"original-source")
                log_text = (td_path / "worker.log").read_text(encoding="utf-8")
                self.assertIn("APPLY_ABORT_INPUTS_CHANGED", log_text)

    def test_worker_apply_aborts_if_source_changes_during_close_and_relaunches(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_worker_race_") as td:
            td_path = Path(td)
            source = td_path / "server.asar"
            staged = td_path / "server.asar.staged"
            source.write_bytes(b"original-source")
            staged.write_bytes(b"prism-staged-package")
            args = _make_apply_worker_args(
                td_path,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"original-source"),
                staged_sha256=safe_install.sha256_bytes(b"prism-staged-package"),
            )

            def fake_close(log_path, *a, **kw):
                source.write_bytes(b"other-plugin-race-package")
                return True

            with mock.patch.object(
                safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], []]
            ), mock.patch.object(
                safe_install, "close_t3_processes", side_effect=fake_close
            ) as close_mock, mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock:
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 7)
            close_mock.assert_called_once()
            relaunch_mock.assert_called_once()
            self.assertEqual(source.read_bytes(), b"other-plugin-race-package")
            self.assertEqual(staged.read_bytes(), b"prism-staged-package")
            log_text = (td_path / "worker.log").read_text(encoding="utf-8")
            self.assertIn("APPLY_ABORT_INPUTS_CHANGED_AFTER_CLOSE", log_text)

    def test_worker_apply_swaps_when_hashes_match(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_worker_ok_") as td:
            td_path = Path(td)
            source = td_path / "server.asar"
            staged = td_path / "server.asar.staged"
            source.write_bytes(b"old-live-package")
            staged.write_bytes(b"new-prism-package")
            args = _make_apply_worker_args(
                td_path,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"old-live-package"),
                staged_sha256=safe_install.sha256_bytes(b"new-prism-package"),
            )
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), mock.patch.object(
                safe_install, "close_t3_processes", return_value=True
            ) as close_mock, mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock, mock.patch.object(
                safe_install, "wait_for_restart_verify", return_value=True
            ):
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 0)
            close_mock.assert_called_once()
            relaunch_mock.assert_called_once()
            self.assertEqual(source.read_bytes(), b"new-prism-package")
            self.assertFalse(staged.exists())
            backups = list((td_path / "backups").glob("*.asar.bak"))
            self.assertEqual(len(backups), 1)
            self.assertEqual(backups[0].read_bytes(), b"old-live-package")
            log_text = (td_path / "worker.log").read_text(encoding="utf-8")
            self.assertIn("APPLY_INPUTS_VERIFIED", log_text)
            self.assertIn("SWAP_OK", log_text)

    def test_verify_detects_tampered_chatview_integrity(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_tamper_") as td:
            src = Path(td) / "server.asar"
            build_synthetic_asar(src, prism_version="0.12.0")
            header, data_offset, *_ = safe_install.read_asar_header(src)
            _, cv_info = safe_install.find_chatview_entry(header)
            raw = bytearray(src.read_bytes())
            flip_pos = data_offset + int(cv_info["offset"]) + 10
            raw[flip_pos] ^= 0x01
            src.write_bytes(bytes(raw))

            verify = safe_install.verify_asar(src, run_node_check=False)
            self.assertFalse(verify["ok"])
            self.assertTrue(any("integrity" in e.lower() for e in verify["errors"]))

    def test_refuses_direct_overwrite_while_t3_running(self) -> None:
        with mock.patch.object(safe_install, "get_t3_processes", return_value=[{"Id": 1234, "StartEpoch": 1000}]):
            with self.assertRaises(RuntimeError) as ctx:
                safe_install.ensure_not_running_for_direct_write(Path("server.asar"))
            self.assertIn("stale ASAR cache", str(ctx.exception))

    def test_doctor_stale_cache_and_version_mismatch_detection(self) -> None:
        flags, min_start, loaded = safe_install.evaluate_doctor_flags(
            asar_mtime=2000.0,
            disk_version="0.13.0",
            procs=[{"Id": 10, "StartEpoch": 1900}, {"Id": 11, "StartEpoch": 1950}],
            status_data={"extensions": {"t3-prism": {"state": "running", "version": "0.12.0"}}},
        )
        self.assertEqual(flags, ["STALE_ASAR_CACHE", "VERSION_MISMATCH"])
        self.assertEqual(min_start, 1900.0)
        self.assertEqual(loaded, "0.12.0")

        clean_flags, _, _ = safe_install.evaluate_doctor_flags(
            asar_mtime=2000.0,
            disk_version="0.13.0",
            procs=[{"Id": 10, "StartEpoch": 2010}],
            status_data={"extensions": {"t3-prism": {"state": "running", "version": "0.13.0"}}},
        )
        self.assertEqual(clean_flags, [])

    def test_doctor_subsecond_start_tolerance(self) -> None:
        same_sec_flags, _, _ = safe_install.evaluate_doctor_flags(
            asar_mtime=2000.764,
            disk_version="0.13.1",
            procs=[{"Id": 10, "StartEpoch": 2000.0}],
            status_data={"extensions": {"t3-prism": {"state": "running", "version": "0.13.1"}}},
        )
        self.assertEqual(same_sec_flags, [])

        stale_flags, _, _ = safe_install.evaluate_doctor_flags(
            asar_mtime=2000.764,
            disk_version="0.13.1",
            procs=[{"Id": 10, "StartEpoch": 1998.0}],
            status_data={"extensions": {"t3-prism": {"state": "running", "version": "0.13.1"}}},
        )
        self.assertEqual(stale_flags, ["STALE_ASAR_CACHE"])

    def test_running_threads_readonly_filter(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_db_") as td:
            db_path = Path(td) / "statev2.sqlite"
            conn = sqlite3.connect(db_path)
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_runs "
                "(thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT)"
            )
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_threads "
                "(thread_id TEXT PRIMARY KEY, payload_json TEXT)"
            )
            now = dt.datetime.now(dt.timezone.utc)
            fresh = (now - dt.timedelta(minutes=5)).isoformat().replace("+00:00", "Z")
            stale = (now - dt.timedelta(hours=12)).isoformat().replace("+00:00", "Z")
            conn.executemany(
                "INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?, ?)",
                [
                    ("self-tid", 1, "running", fresh),
                    ("other-tid", 2, "running", fresh),
                    ("old-tid", 3, "running", stale),
                    ("done-tid", 4, "completed", fresh),
                ],
            )
            conn.execute(
                "INSERT INTO orchestration_v2_projection_threads VALUES (?, ?)",
                ("other-tid", json.dumps({"title": "Active task"})),
            )
            conn.commit()
            conn.close()

            active = safe_install.get_running_threads(db_path, ignore_threads=("self-tid",), max_age_hours=6.0)
            self.assertEqual(len(active), 1)
            self.assertEqual(active[0]["threadId"], "other-tid")
            self.assertEqual(active[0]["title"], "Active task")
            self.assertTrue(safe_install.is_thread_running(db_path, "self-tid"))
            self.assertFalse(safe_install.is_thread_running(db_path, "done-tid"))

    def test_spawn_detached_worker_uses_breakaway_with_fallback(self) -> None:
        base_flags = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0)
        )
        breakaway = getattr(subprocess, "CREATE_BREAKAWAY_FROM_JOB", 0x01000000)

        calls: list[int] = []

        def fake_popen_ok(cmd, **kwargs):
            calls.append(int(kwargs.get("creationflags", 0)))
            return mock.Mock(pid=4242)

        with mock.patch.object(safe_install, "_is_windows", return_value=True), mock.patch.object(
            safe_install.subprocess, "Popen", side_effect=fake_popen_ok
        ):
            pid = safe_install.spawn_detached_worker(["python", "worker.py"])
        self.assertEqual(pid, 4242)
        self.assertEqual(calls, [base_flags | breakaway])

        calls.clear()

        def fake_popen_fallback(cmd, **kwargs):
            flags = int(kwargs.get("creationflags", 0))
            calls.append(flags)
            if len(calls) == 1:
                raise PermissionError("Breakaway denied")
            return mock.Mock(pid=5151)

        with mock.patch.object(safe_install, "_is_windows", return_value=True), mock.patch.object(
            safe_install.subprocess, "Popen", side_effect=fake_popen_fallback
        ):
            pid = safe_install.spawn_detached_worker(["python", "worker.py"])
        self.assertEqual(pid, 5151)
        self.assertEqual(calls, [base_flags | breakaway, base_flags])

    def test_install_lock_blocks_concurrent_worker(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_lock_") as td:
            root = Path(td)
            lock_path = root / "install.lock"
            log_path = root / "worker.log"
            holder = safe_install.InstallLock(lock_path)
            self.assertTrue(holder.acquire())
            try:
                args = _make_apply_worker_args(
                    root,
                    source=root / "server.asar",
                    staged=root / "server.asar.staged",
                    source_sha256="a" * 64,
                    staged_sha256="b" * 64,
                )
                args.log_path = str(log_path)
                args.lock_path = str(lock_path)
                rc = safe_install.run_worker(args)
                self.assertEqual(rc, 8)
                self.assertIn("WORKER_ABORT_LOCK_HELD", log_path.read_text(encoding="utf-8"))

                # Pre-stage CLI apply probe must also abort with exit code 8.
                rc_cli = safe_install.main(["--apply", "--lock-path", str(lock_path)])
                self.assertEqual(rc_cli, 8)
            finally:
                holder.release()

            reacquired = safe_install.InstallLock(lock_path)
            self.assertTrue(reacquired.acquire())
            reacquired.release()

    def test_stage_only_respects_lock_and_worker_stages_safely(self) -> None:
        repo_version = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
        with tempfile.TemporaryDirectory(prefix="t3p_test_stglock_") as td:
            root = Path(td)
            src = root / "server.asar"
            staged = root / "server.asar.staged"
            lock_path = root / "install.lock"
            log_path = root / "worker.log"
            build_synthetic_asar(src, prism_version="0.13.0")

            holder = safe_install.InstallLock(lock_path)
            self.assertTrue(holder.acquire())
            try:
                rc_stg = safe_install.main([
                    "--stage-only",
                    "--asar", str(src),
                    "--stage-dir", str(root),
                    "--lock-path", str(lock_path),
                    "--no-node-check",
                ])
                self.assertEqual(rc_stg, 8)
            finally:
                holder.release()

            args = _make_apply_worker_args(
                root,
                source=src,
                staged=staged,
                source_sha256="",
                staged_sha256="",
            )
            args.log_path = str(log_path)
            args.lock_path = str(lock_path)
            args.expected_version = repo_version
            args.stage_in_worker = True
            args.no_node_check = True
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "relaunch_t3"), \
                 mock.patch.object(safe_install, "wait_for_restart_verify", return_value=True):
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 0, msg=log_path.read_text(encoding="utf-8"))
            self.assertIn("STAGE_OK", log_path.read_text(encoding="utf-8"))
            verify = safe_install.verify_asar(src, expected_version=repo_version, run_node_check=False)
            self.assertTrue(verify["ok"], msg=verify["errors"])

    def test_running_threads_strict_and_all_active_statuses(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_strict_") as td:
            missing_db = Path(td) / "does-not-exist.sqlite"
            with self.assertRaises(RuntimeError):
                safe_install.get_running_threads(missing_db, strict=True)
            self.assertEqual(safe_install.get_running_threads(missing_db, strict=False), [])

            db_path = Path(td) / "statev2.sqlite"
            conn = sqlite3.connect(db_path)
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_runs "
                "(thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT)"
            )
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_threads "
                "(thread_id TEXT PRIMARY KEY, payload_json TEXT)"
            )
            stale = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=12)).isoformat().replace("+00:00", "Z")
            conn.executemany(
                "INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?, ?)",
                [
                    ("prep-tid", 1, "preparing", stale),
                    ("start-tid", 2, "starting", stale),
                    ("run-tid", 3, "running", stale),
                    ("wait-tid", 4, "waiting", stale),
                    ("done-tid", 5, "completed", stale),
                ],
            )
            conn.commit()
            conn.close()
            active = safe_install.get_running_threads(db_path, max_age_hours=0.0, strict=True)
            self.assertEqual({r["threadId"] for r in active}, {"prep-tid", "start-tid", "run-tid", "wait-tid"})
            self.assertTrue(safe_install.is_thread_running(db_path, "prep-tid"))

    def test_prune_backups_only_touches_prism_files_and_keeps_pinned(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_bak_") as td:
            bdir = Path(td)
            unrelated = bdir / "other-plugin.asar.bak"
            old1 = bdir / "server-pre-0.12.0-20261229-010101.asar.bak"
            old2 = bdir / "server-pre-0.13.0-20261230-010101.asar.bak"
            for idx, p in enumerate((unrelated, old1, old2)):
                p.write_bytes(b"x")
                import os
                os.utime(p, (1000 + idx * 10, 1000 + idx * 10))
            removed = safe_install.prune_backups(bdir, keep=1, keep_path=old1)
            self.assertTrue(unrelated.exists(), "Unrelated backup must never be deleted")
            self.assertTrue(old1.exists(), "Pinned rollback backup must be preserved")
            self.assertFalse(old2.exists())
            self.assertEqual(len(removed), 1)

    def test_get_t3_processes_strict_rejects_unknown_and_errors(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_proc_") as td:
            exe = Path(td) / "T3 Code Extensions.exe"
            other = Path(td) / "Other" / "T3 Code Extensions.exe"
            exe.write_bytes(b"exe")

            with mock.patch.object(safe_install, "_is_windows", return_value=True):
                # Non-zero exit code
                with mock.patch.object(
                    safe_install.subprocess, "run", return_value=mock.Mock(returncode=1, stdout="", stderr="boom")
                ):
                    self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=False), [])
                    with self.assertRaises(RuntimeError):
                        safe_install.get_t3_processes(exe_path=exe, strict=True)

                # Corrupt JSON
                with mock.patch.object(
                    safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout="{bad-json", stderr="")
                ):
                    self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=False), [])
                    with self.assertRaises(RuntimeError):
                        safe_install.get_t3_processes(exe_path=exe, strict=True)

                # Empty Path on matching name
                payload = json.dumps([
                    {"Id": 101, "Path": "", "StartEpoch": 1000.0},
                    {"Id": 102, "Path": str(other), "StartEpoch": 1000.0},
                ])
                with mock.patch.object(
                    safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=payload, stderr="")
                ):
                    self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=False), [])
                    with self.assertRaises(RuntimeError):
                        safe_install.get_t3_processes(exe_path=exe, strict=True)

                # Exact matching Path succeeds
                good = json.dumps([{"Id": 202, "Path": str(exe.resolve()), "StartEpoch": 2000.0}])
                with mock.patch.object(
                    safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=good, stderr="")
                ):
                    res = safe_install.get_t3_processes(exe_path=exe, strict=True)
                    self.assertEqual([p["Id"] for p in res], [202])

    def test_wait_self_done_timeout_aborts_and_final_idle_includes_self(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_self_") as td:
            root = Path(td)
            source = root / "server.asar"
            staged = root / "server.asar.staged"
            db_path = root / "statev2.sqlite"
            source.write_bytes(b"src")
            staged.write_bytes(b"stg")
            conn = sqlite3.connect(db_path)
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_runs "
                "(thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT)"
            )
            conn.execute(
                "INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?, ?)",
                ("self-tid", 1, "running", dt.datetime.now(dt.timezone.utc).isoformat()),
            )
            conn.commit()
            conn.close()

            args = _make_apply_worker_args(
                root,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"src"),
                staged_sha256=safe_install.sha256_bytes(b"stg"),
            )
            args.wait_self_done = "self-tid"
            args.wait_idle = True
            args.wait_timeout = 1.0
            clock = [0.0]

            def fake_mono():
                clock[0] += 35.0
                return clock[0]

            with mock.patch.object(safe_install.time, "monotonic", side_effect=fake_mono), \
                 mock.patch.object(safe_install.time, "sleep"), \
                 mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 2)
            close_mock.assert_not_called()
            self.assertIn("WAIT_SELF_DONE_TIMEOUT_ABORT", (root / "worker.log").read_text(encoding="utf-8"))

            # If self thread restarts during final wait_idle, wait_idle must NOT ignore it.
            seen_ignores: list[tuple[str, ...]] = []

            def fake_running(db, ignore_threads=(), max_age_hours=0.0, strict=False):
                seen_ignores.append(tuple(ignore_threads))
                return [{"threadId": "self-tid", "status": "running", "title": "Self"}]

            args.wait_timeout = 0.01
            with mock.patch.object(safe_install, "is_thread_running", return_value=False), \
                 mock.patch.object(safe_install, "get_running_threads", side_effect=fake_running), \
                 mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                rc2 = safe_install.run_worker(args)
            self.assertEqual(rc2, 2)
            close_mock.assert_not_called()
            self.assertTrue(seen_ignores and all(ig == () for ig in seen_ignores), seen_ignores)

    def test_relative_cli_paths_are_resolved_and_portable_defaults(self) -> None:
        src_text = (ROOT / "scripts" / "safe_install.py").read_text(encoding="utf-8")
        self.assertNotIn("16974", src_text, "safe_install.py must not hardcode developer username")
        with tempfile.TemporaryDirectory(prefix="t3p_test_rel_") as td:
            root = Path(td)
            source = root / "server.asar"
            exe = root / "T3 Code Extensions.exe"
            db = root / "statev2.sqlite"
            status = root / "status.json"
            source.write_bytes(b"src")
            exe.write_bytes(b"exe")
            db.write_bytes(b"db")
            captured: dict[str, list[str]] = {}

            def fake_spawn(cmd):
                captured["cmd"] = list(cmd)
                return 9999

            import os
            old_cwd = os.getcwd()
            os.chdir(root)
            try:
                with mock.patch.object(safe_install, "spawn_detached_worker", side_effect=fake_spawn):
                    rc = safe_install.main([
                        "--apply",
                        "--asar", "server.asar",
                        "--exe", "T3 Code Extensions.exe",
                        "--state-db", "statev2.sqlite",
                        "--status-json", "status.json",
                        "--stage-dir", "stage",
                        "--backup-dir", "backups",
                        "--log-path", "install.log",
                        "--lock-path", "install.lock",
                    ])
            finally:
                os.chdir(old_cwd)
            self.assertEqual(rc, 0)
            cmd = captured["cmd"]
            for flag in ("--asar", "--staged", "--exe", "--state-db", "--status-json", "--backup-dir", "--log-path", "--lock-path"):
                val = cmd[cmd.index(flag) + 1]
                self.assertTrue(Path(val).is_absolute(), f"{flag} not absolute: {val}")

    def test_missing_exe_aborts_before_shutdown_and_verify_requires_fresh_target_proc(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_exe_") as td:
            root = Path(td)
            source = root / "server.asar"
            staged = root / "server.asar.staged"
            source.write_bytes(b"src")
            staged.write_bytes(b"stg")
            args = _make_apply_worker_args(
                root,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"src"),
                staged_sha256=safe_install.sha256_bytes(b"stg"),
            )
            missing_exe = root / "missing.exe"
            args.exe = str(missing_exe)
            with mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 1)
            close_mock.assert_not_called()
            self.assertIn("PRE_SHUTDOWN_VALIDATE_ABORT", (root / "worker.log").read_text(encoding="utf-8"))

            relaunch_dt = dt.datetime.now(dt.timezone.utc)
            status = root / "status.json"
            status.write_text(
                json.dumps({
                    "updatedAt": (relaunch_dt + dt.timedelta(seconds=2)).isoformat().replace("+00:00", "Z"),
                    "extensions": {"t3-prism": {"state": "running", "version": "0.15.0"}},
                }),
                encoding="utf-8",
            )
            stale_proc = [{"Id": 1, "StartEpoch": relaunch_dt.timestamp() - 120.0}]
            with mock.patch.object(safe_install, "get_t3_processes", return_value=stale_proc):
                self.assertFalse(
                    safe_install.wait_for_restart_verify(
                        status, relaunch_dt, "0.15.0", root / "v1.log", timeout_s=0.1, exe_path=root / "T3 Code Extensions.exe"
                    )
                )
            fresh_proc = [{"Id": 2, "StartEpoch": relaunch_dt.timestamp() + 0.5}]
            with mock.patch.object(safe_install, "get_t3_processes", return_value=fresh_proc):
                self.assertTrue(
                    safe_install.wait_for_restart_verify(
                        status, relaunch_dt, "0.15.0", root / "v2.log", timeout_s=0.1, exe_path=root / "T3 Code Extensions.exe"
                    )
                )

    def test_strict_process_rejects_bad_path_types_and_relative_paths(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_badp_") as td:
            exe = Path(td) / "T3 Code Extensions.exe"
            exe.write_bytes(b"exe")
            cases = (
                [{"Id": 10, "Path": 123, "StartEpoch": 1.0}],
                [{"Id": 11, "Path": {"nested": "x"}, "StartEpoch": 1.0}],
                [{"Id": 12, "Path": "T3 Code Extensions.exe", "StartEpoch": 1.0}],
                [{"Id": 0, "Path": str(exe.resolve()), "StartEpoch": 1.0}],
                [{"Id": True, "Path": str(exe.resolve()), "StartEpoch": 1.0}],
            )
            with mock.patch.object(safe_install, "_is_windows", return_value=True):
                for payload in cases:
                    with self.subTest(payload=payload), mock.patch.object(
                        safe_install.subprocess,
                        "run",
                        return_value=mock.Mock(returncode=0, stdout=json.dumps(payload), stderr=""),
                    ):
                        self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=False), [])
                        with self.assertRaises(RuntimeError):
                            safe_install.get_t3_processes(exe_path=exe, strict=True)

    def test_explicit_staged_path_honored_and_path_safety_protects_db_and_source(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_safe_") as td:
            root = Path(td)
            install_a = root / "installA"
            install_b = root / "installB"
            (install_a / "resources").mkdir(parents=True)
            (install_b / "resources").mkdir(parents=True)
            asar_a = install_a / "resources" / "server.asar"
            exe_a = install_a / "T3 Code Extensions.exe"
            asar_b = install_b / "resources" / "server.asar"
            build_synthetic_asar(asar_a, prism_version="0.13.0")
            build_synthetic_asar(asar_b, prism_version="0.13.0")
            exe_a.write_bytes(b"exe")
            db = root / "statev2.sqlite"
            db.write_bytes(b"KEEP_DB_INTACT")
            status_dir = root / "t3x-server"
            status_dir.mkdir()
            status = status_dir / "status.json"
            explicit_staged = root / "custom-staged" / "my.asar"
            lock_p = root / "install.lock"
            log_p = root / "install.log"
            bak_dir = root / "backups"

            # Explicit --staged honored in --stage-only and --apply
            rc_stg = safe_install.main([
                "--stage-only",
                "--asar", str(asar_a),
                "--exe", str(exe_a),
                "--state-db", str(db),
                "--status-json", str(status),
                "--staged", str(explicit_staged),
                "--lock-path", str(lock_p),
                "--log-path", str(log_p),
                "--backup-dir", str(bak_dir),
                "--no-node-check",
            ])
            self.assertEqual(rc_stg, 0)
            self.assertTrue(explicit_staged.is_file())

            captured: dict[str, list[str]] = {}
            with mock.patch.object(safe_install, "spawn_detached_worker", side_effect=lambda cmd: captured.setdefault("cmd", list(cmd)) and 7777):
                rc_app = safe_install.main([
                    "--apply",
                    "--asar", str(asar_a),
                    "--exe", str(exe_a),
                    "--state-db", str(db),
                    "--status-json", str(status),
                    "--staged", str(explicit_staged),
                    "--lock-path", str(lock_p),
                    "--log-path", str(log_p),
                    "--backup-dir", str(bak_dir),
                ])
            self.assertEqual(rc_app, 0)
            self.assertEqual(captured["cmd"][captured["cmd"].index("--staged") + 1], str(explicit_staged.resolve()))

            # log_path == state_db must abort before truncating DB
            args = _make_apply_worker_args(root, source=asar_a, staged=explicit_staged, source_sha256="a" * 64, staged_sha256="b" * 64)
            args.log_path = str(db)
            self.assertEqual(safe_install.run_worker(args), 1)
            self.assertEqual(db.read_bytes(), b"KEEP_DB_INTACT")

            # staged_path == asar_path rejected in patch_asar and validate_path_safety
            with self.assertRaises(ValueError):
                safe_install.patch_asar(asar_a, asar_a, ROOT)
            errs_alias = safe_install.validate_path_safety(
                asar_path=asar_a, exe_path=exe_a, state_db=db, status_path=status,
                log_path=log_p, lock_path=lock_p, backup_dir=bak_dir,
                staged_path=asar_a, check_staged=True,
            )
            self.assertTrue(errs_alias)

            # Mismatched ASAR (installB) + EXE (installA), file status parent, file backup_dir rejected
            status_file = root / "not-a-dir"
            status_file.write_bytes(b"f")
            errs_mismatch = safe_install.validate_install_targets(
                asar_path=asar_b, exe_path=exe_a, state_db=db,
                status_path=status_file / "status.json", backup_dir=status_file,
            )
            self.assertTrue(any("same installation directory" in e for e in errs_mismatch), errs_mismatch)
            self.assertTrue(any("Status data directory missing" in e for e in errs_mismatch), errs_mismatch)
            self.assertTrue(any("Backup dir is not a directory" in e for e in errs_mismatch), errs_mismatch)

    def test_post_shutdown_exception_relaunches_and_doctor_scopes_exe_path(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_rec_") as td:
            root = Path(td)
            source = root / "server.asar"
            staged = root / "server.asar.staged"
            source.write_bytes(b"orig")
            staged.write_bytes(b"new")
            args = _make_apply_worker_args(
                root,
                source=source,
                staged=staged,
                source_sha256=safe_install.sha256_bytes(b"orig"),
                staged_sha256=safe_install.sha256_bytes(b"new"),
            )
            real_mkdir = safe_install.Path.mkdir

            def fail_backups_mkdir(self, *a, **kw):
                if self.name == "backups":
                    raise OSError("disk full")
                return real_mkdir(self, *a, **kw)

            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install.Path, "mkdir", new=fail_backups_mkdir), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock:
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 1)
            relaunch_mock.assert_called_once()

            # run_doctor passes exe_path to get_t3_processes so unrelated installs do not trigger false STALE_ASAR_CACHE
            seen_exes: list[Path | None] = []

            def fake_procs(exe_path=None, strict=False):
                seen_exes.append(exe_path)
                return []

            target_exe = root / "T3 Code Extensions.exe"
            with mock.patch.object(safe_install, "get_t3_processes", side_effect=fake_procs):
                safe_install.run_doctor(
                    asar_path=source,
                    state_db=root / "missing.sqlite",
                    status_path=root / "status.json",
                    expected_version="0.15.0",
                    run_node_check=False,
                    exe_path=target_exe,
                )
            self.assertEqual(seen_exes, [target_exe])

    def test_atomic_backup_swap_and_rollback_on_verify_failure(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_atomic_") as td:
            root = Path(td)
            source = root / "server.asar"
            staged = root / "server.asar.staged"
            orig_bytes = b"ORIGINAL_LIVE_ASAR_BYTES"
            new_bytes = b"NEW_STAGED_ASAR_BYTES"
            source.write_bytes(orig_bytes)
            staged.write_bytes(new_bytes)
            orig_sha = safe_install.sha256_bytes(orig_bytes)
            new_sha = safe_install.sha256_bytes(new_bytes)

            # 1) Failure during staged swap leaves live ASAR intact (backup was copied, not moved)
            args_fail_swap = _make_apply_worker_args(
                root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha
            )
            real_replace = safe_install.os.replace

            def fail_live_replace(src, dst):
                if Path(dst) == source.resolve() or Path(dst) == source:
                    raise OSError("simulated replace error")
                return real_replace(src, dst)

            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install.os, "replace", side_effect=fail_live_replace), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock:
                rc1 = safe_install.run_worker(args_fail_swap)
            self.assertEqual(rc1, 5)
            self.assertEqual(source.read_bytes(), orig_bytes, "Live ASAR must remain untouched when atomic replace fails")
            self.assertTrue(staged.is_file(), "Staged ASAR must remain intact after failed swap")
            relaunch_mock.assert_called_once()

            # 2) Post-relaunch verify failure rolls back live ASAR to verified backup and relaunches T3
            args_rb = _make_apply_worker_args(
                root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha
            )
            args_rb.log_path = str(root / "worker_rb.log")
            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], [], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_rb, \
                 mock.patch.object(safe_install, "wait_for_restart_verify", return_value=False):
                rc2 = safe_install.run_worker(args_rb)
            self.assertEqual(rc2, 6)
            self.assertEqual(source.read_bytes(), orig_bytes, "Failed restart verify must roll back live ASAR to backup")
            self.assertEqual(relaunch_rb.call_count, 2)
            rb_log = (root / "worker_rb.log").read_text(encoding="utf-8")
            self.assertIn("RESTART_VERIFY_FAILED: rolling back", rb_log)
            self.assertIn("ROLLBACK_OK", rb_log)

            # 3) relaunch_t3 raising OSError after swap MUST still roll back live ASAR
            staged.write_bytes(new_bytes)
            args_os = _make_apply_worker_args(
                root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha
            )
            args_os.log_path = str(root / "worker_os.log")
            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], [], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "relaunch_t3", side_effect=[OSError("launch failed"), None]) as relaunch_os:
                rc3 = safe_install.run_worker(args_os)
            self.assertEqual(rc3, 6)
            self.assertEqual(source.read_bytes(), orig_bytes, "relaunch OSError after swap must roll back live ASAR")
            self.assertEqual(relaunch_os.call_count, 2)
            os_log = (root / "worker_os.log").read_text(encoding="utf-8")
            self.assertIn("RESTART_OR_VERIFY_EXCEPTION", os_log)
            self.assertIn("ROLLBACK_OK", os_log)

            # 4) status.json with extensions: null must NOT crash verify or doctor; triggers rollback
            staged.write_bytes(new_bytes)
            null_status = root / "null_status.json"
            relaunch_dt = dt.datetime.now(dt.timezone.utc)
            null_status.write_text(
                json.dumps({"updatedAt": (relaunch_dt + dt.timedelta(seconds=2)).isoformat().replace("+00:00", "Z"), "extensions": None}),
                encoding="utf-8",
            )
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[{"Id": 5, "StartEpoch": relaunch_dt.timestamp() + 0.5}]):
                self.assertFalse(
                    safe_install.wait_for_restart_verify(null_status, relaunch_dt, "0.15.0", root / "null_v.log", timeout_s=0.05)
                )
            flags, _, loaded = safe_install.evaluate_doctor_flags(
                procs=[], asar_mtime=0.0, disk_version="0.15.0", status_data={"extensions": None}
            )
            self.assertIsNone(loaded)
            args_null = _make_apply_worker_args(
                root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha
            )
            args_null.status_json = str(null_status)
            args_null.log_path = str(root / "worker_null.log")
            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], [], [{"Id": 5, "StartEpoch": relaunch_dt.timestamp() + 5}], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_null, \
                 mock.patch.object(safe_install.time, "monotonic", side_effect=[0.0, 0.0, 100.0, 100.0]):
                rc4 = safe_install.run_worker(args_null)
            self.assertEqual(rc4, 6)
            self.assertEqual(source.read_bytes(), orig_bytes, "extensions: null status must roll back live ASAR")
            self.assertIn("ROLLBACK_OK", (root / "worker_null.log").read_text(encoding="utf-8"))
            self.assertEqual(relaunch_null.call_count, 2)

    def test_swap_sha_readback_error_unwritable_log_and_prune_permission_error(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_r3edge_") as td:
            root = Path(td)
            source = root / "server.asar"
            staged = root / "server.asar.staged"
            orig_bytes = b"ORIGINAL_BYTES_R3"
            new_bytes = b"NEW_STAGED_BYTES_R3"
            orig_sha = safe_install.sha256_bytes(orig_bytes)
            new_sha = safe_install.sha256_bytes(new_bytes)

            # 1) Persistent SHA readback failure on live ASAR after swap still rolls back (rc=5)
            source.write_bytes(orig_bytes)
            staged.write_bytes(new_bytes)
            args_sha = _make_apply_worker_args(root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha)
            args_sha.log_path = str(root / "worker_sha.log")
            real_sha256 = safe_install.sha256_file
            swapped_once = [False]

            def flaky_sha256(p: Path) -> str:
                if Path(p).resolve() == source.resolve() and swapped_once[0]:
                    raise OSError("persistent readback error")
                return real_sha256(p)

            real_replace = safe_install.os.replace

            def track_replace(src, dst):
                res = real_replace(src, dst)
                if Path(dst).resolve() == source.resolve():
                    swapped_once[0] = True
                return res

            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install.os, "replace", side_effect=track_replace), \
                 mock.patch.object(safe_install, "sha256_file", side_effect=flaky_sha256), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_sha:
                rc1 = safe_install.run_worker(args_sha)
            self.assertEqual(rc1, 5)
            self.assertEqual(source.read_bytes(), orig_bytes, "Persistent readback failure must still roll back live ASAR")
            relaunch_sha.assert_called_once()

            # 2) Unwritable log during rollback must NOT block close_t3_processes or rollback (rc=6)
            source.write_bytes(orig_bytes)
            staged.write_bytes(new_bytes)
            args_log = _make_apply_worker_args(root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha)
            args_log.log_path = str(root / "worker_log.log")
            real_append = safe_install._append_log
            block_log = [False]

            def fail_append_after_swap(lp, msg):
                if block_log[0]:
                    raise PermissionError("log read-only")
                return real_append(lp, msg)

            relaunch_calls = [0]

            def fake_relaunch(exe, lp):
                relaunch_calls[0] += 1
                if relaunch_calls[0] == 1:
                    block_log[0] = True
                    raise OSError("launch boom")

            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), \
                 mock.patch.object(safe_install, "_append_log", side_effect=fail_append_after_swap), \
                 mock.patch.object(safe_install, "relaunch_t3", side_effect=fake_relaunch):
                # Use real close_t3_processes against empty process list so _safe_append_log is exercised
                rc2 = safe_install.run_worker(args_log)
            self.assertEqual(rc2, 6)
            self.assertTrue(block_log[0])
            self.assertEqual(relaunch_calls[0], 2)
            self.assertEqual(source.read_bytes(), orig_bytes, "Unwritable log must not abort rollback")

            # 3) prune_backups PermissionError after verified restart must return 0 & NOT roll back
            source.write_bytes(orig_bytes)
            staged.write_bytes(new_bytes)
            args_prune = _make_apply_worker_args(root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha)
            args_prune.log_path = str(root / "worker_prune.log")
            with mock.patch.object(safe_install, "get_t3_processes", side_effect=[[{"Id": 1}], []]), \
                 mock.patch.object(safe_install, "close_t3_processes", return_value=True) as close_p, \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_p, \
                 mock.patch.object(safe_install, "wait_for_restart_verify", return_value=True), \
                 mock.patch.object(safe_install, "prune_backups", side_effect=PermissionError("locked backup")):
                rc3 = safe_install.run_worker(args_prune)
            self.assertEqual(rc3, 0, "Backup pruning failure after verified restart must not roll back")
            self.assertEqual(source.read_bytes(), new_bytes, "Verified new ASAR must remain active")
            self.assertEqual(close_p.call_count, 1)
            self.assertEqual(relaunch_p.call_count, 1)

            # 4) os.fsync OSError must abort _atomic_copy_replace (no ROLLBACK_OK, temp file removed, dst untouched)
            dst_fs = root / "dst_fsync.asar"
            bak_fs = root / "bak_fsync.asar"
            dst_fs.write_bytes(new_bytes)
            bak_fs.write_bytes(orig_bytes)
            with mock.patch.object(safe_install.os, "fsync", side_effect=OSError("disk flush failed")):
                with self.assertRaises(OSError):
                    safe_install._atomic_copy_replace(bak_fs, dst_fs, orig_sha, verify_after_replace=False)
            self.assertEqual(dst_fs.read_bytes(), new_bytes, "Failed fsync must never replace destination")
            self.assertEqual([p for p in root.iterdir() if ".swap." in p.name], [], "Temp swap file must be cleaned up on fsync failure")

            source.write_bytes(orig_bytes)
            staged.write_bytes(new_bytes)
            args_fs = _make_apply_worker_args(root, source=source, staged=staged, source_sha256=orig_sha, staged_sha256=new_sha)
            args_fs.log_path = str(root / "worker_fsync.log")
            real_fsync = safe_install.os.fsync
            fail_fsync = [False]

            def flaky_fsync(fd):
                if fail_fsync[0]:
                    raise OSError("rollback fsync failed")
                return real_fsync(fd)

            rb_calls = [0]

            def trigger_rb_fsync_fail(exe, lp):
                rb_calls[0] += 1
                if rb_calls[0] == 1:
                    fail_fsync[0] = True
                    raise OSError("launch boom")

            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), \
                 mock.patch.object(safe_install, "os", safe_install.os), \
                 mock.patch.object(safe_install.os, "fsync", side_effect=flaky_fsync), \
                 mock.patch.object(safe_install, "relaunch_t3", side_effect=trigger_rb_fsync_fail):
                rc4 = safe_install.run_worker(args_fs)
            self.assertEqual(rc4, 6)
            fs_log = (root / "worker_fsync.log").read_text(encoding="utf-8")
            self.assertNotIn("ROLLBACK_OK", fs_log, "Rollback with failed fsync must never log ROLLBACK_OK")


if __name__ == "__main__":
    unittest.main()

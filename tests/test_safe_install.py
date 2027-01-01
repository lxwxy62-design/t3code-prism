#!/usr/bin/env python3
"""Unit tests for scripts/safe_install.py (isolated temp ASAR & SQLite)."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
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
    def setUp(self) -> None:
        # Global safety guard: prevent any unit test from sending real OS signals (P0-01).
        self._kill_guard = mock.patch.object(
            safe_install.os,
            "kill",
            side_effect=AssertionError("Unexpected real os.kill() call inside unit test!"),
        )
        self._kill_guard.start()
        self.addCleanup(self._kill_guard.stop)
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
            rolling = list((td_path / "backups").glob("server-pre-*.asar.bak"))
            baseline = td_path / "backups" / safe_install.BASELINE_BACKUP_NAME
            self.assertEqual(len(rolling), 0)
            self.assertTrue(baseline.is_file())
            self.assertEqual(baseline.read_bytes(), b"old-live-package")
            mf_data = json.loads((td_path / "backups" / safe_install.BACKUP_MANIFEST_NAME).read_text(encoding="utf-8"))
            self.assertEqual(mf_data["latest"], safe_install.BASELINE_BACKUP_NAME)
            self.assertEqual(mf_data["baselineSha256"], mf_data["latestSha256"])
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
        self.assertEqual(flags, ["STALE_ASAR_CACHE", "VERSION_MISMATCH", "LOADED_OLDER_THAN_ASAR"])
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

    def test_spawn_detached_via_wmi_uses_fixed_script_and_env(self) -> None:
        captured: dict[str, Any] = {}

        def fake_run(args, **kwargs):
            captured["args"] = args
            captured["env"] = kwargs.get("env") or {}
            return mock.Mock(returncode=0, stdout="12345\n")

        weird_cmd = [r"C:\Users\O’Brien\py$test\python.exe", r"D:\a b\worker.py", "--flag"]
        weird_cwd = r"D:\O’Brien $dir\work"
        with mock.patch.object(safe_install.subprocess, "run", side_effect=fake_run):
            pid = safe_install._spawn_detached_via_wmi(weird_cmd, weird_cwd)
        self.assertEqual(pid, 12345)
        script = captured["args"][-1]
        self.assertIn("$env:T3P_WMI_CMDLINE", script)
        self.assertIn("$env:T3P_WMI_CWD", script)
        self.assertNotIn("O’Brien", script)
        self.assertNotIn("py$test", script)
        self.assertEqual(captured["env"]["T3P_WMI_CWD"], weird_cwd)
        self.assertIn("O’Brien", captured["env"]["T3P_WMI_CMDLINE"])
        self.assertIn("py$test", captured["env"]["T3P_WMI_CMDLINE"])

    def test_spawn_detached_worker_uses_breakaway_with_fallback(self) -> None:
        base_flags = (
            getattr(subprocess, "DETACHED_PROCESS", 0)
            | getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
            | getattr(subprocess, "CREATE_NO_WINDOW", 0)
        )
        breakaway = getattr(subprocess, "CREATE_BREAKAWAY_FROM_JOB", 0x01000000)

        # 1) WMI Job-Object escape succeeds -> returns PID directly without Popen
        with mock.patch.object(safe_install, "_is_windows", return_value=True), mock.patch.object(
            safe_install, "_spawn_detached_via_wmi", return_value=9898
        ), mock.patch.object(safe_install.subprocess, "Popen") as popen_mock:
            pid = safe_install.spawn_detached_worker(["python", "worker.py"])
        self.assertEqual(pid, 9898)
        popen_mock.assert_not_called()

        # 2) WMI returns None -> falls back to CREATE_BREAKAWAY_FROM_JOB
        calls: list[int] = []

        def fake_popen_ok(cmd, **kwargs):
            calls.append(int(kwargs.get("creationflags", 0)))
            return mock.Mock(pid=4242)

        with mock.patch.object(safe_install, "_is_windows", return_value=True), mock.patch.object(
            safe_install, "_spawn_detached_via_wmi", return_value=None
        ), mock.patch.object(
            safe_install.subprocess, "Popen", side_effect=fake_popen_ok
        ):
            pid = safe_install.spawn_detached_worker(["python", "worker.py"])
        self.assertEqual(pid, 4242)
        self.assertEqual(calls, [base_flags | breakaway])

        # 3) WMI returns None and breakaway denied -> falls back to base_flags
        calls.clear()

        def fake_popen_fallback(cmd, **kwargs):
            flags = int(kwargs.get("creationflags", 0))
            calls.append(flags)
            if len(calls) == 1:
                raise PermissionError("Breakaway denied")
            return mock.Mock(pid=5151)

        with mock.patch.object(safe_install, "_is_windows", return_value=True), mock.patch.object(
            safe_install, "_spawn_detached_via_wmi", return_value=None
        ), mock.patch.object(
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
            self.assertFalse(staged.exists(), "WAIT_SELF_DONE_TIMEOUT_ABORT must clean staged_path")
            close_mock.assert_not_called()
            self.assertIn("WAIT_SELF_DONE_TIMEOUT_ABORT", (root / "worker.log").read_text(encoding="utf-8"))

            # If self thread restarts during final wait_idle, wait_idle must NOT ignore it.
            staged.write_bytes(b"stg")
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
            build_synthetic_asar(source, prism_version="0.12.0")
            orig_bytes = source.read_bytes()
            new_bytes = b"NEW_STAGED_ASAR_BYTES"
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
            build_synthetic_asar(source, prism_version="0.12.0")
            orig_bytes = source.read_bytes()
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

    def test_patch_chatview_includes_prior_and_loaded_versions_in_upgrade_from(self) -> None:
        raw_entry = {
            "item": {
                "manifest": {"id": "t3-prism", "version": "0.13.0"},
                "files": {"plugin.json": "{}"},
            },
            "upgradeFrom": ["0.1.0", "0.12.0"],
        }
        cv_text = "const T3X_PREINSTALL_LIST = [" + json.dumps(raw_entry) + "];"
        manifest = {"id": "t3-prism", "version": "0.16.0"}
        updated, old_ver, new_ver, upgrade_from = safe_install.patch_chatview_text(
            cv_text, manifest, {"plugin.json": "{}"}, extra_upgrade_from=("0.15.9",)
        )
        self.assertEqual(old_ver, "0.13.0")
        self.assertEqual(new_ver, "0.16.0")
        for expected in ("0.1.0", "0.12.0", "0.13.0", "0.15.0", "0.15.9"):
            self.assertIn(expected, upgrade_from, f"Missing {expected} in upgradeFrom={upgrade_from}")
        self.assertNotIn("0.16.0", upgrade_from)
        self.assertIn('"0.15.0"', updated)

    def test_close_t3_processes_retries_transient_exiting_path_none(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_exitrace_") as td:
            root = Path(td)
            exe = root / "T3 Code Extensions.exe"
            exe.write_bytes(b"exe")
            log_path = root / "close.log"
            calls = [0]

            def fake_procs(exe_path=None, strict=False):
                calls[0] += 1
                if calls[0] == 1:
                    return [{"Id": 12516, "Path": str(exe.resolve()), "StartEpoch": 1000.0}]
                if calls[0] in (2, 3):
                    raise RuntimeError("Process PID 12516 has non-string executable path: None")
                return []

            with mock.patch.object(safe_install, "_is_windows", return_value=True), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=fake_procs), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0)), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=5.0, force_wait_s=2.0)
            self.assertTrue(ok)
            self.assertIn("Transient process query error", log_path.read_text(encoding="utf-8"))
            self.assertIn("All target T3 Code Extensions processes exited gracefully.", log_path.read_text(encoding="utf-8"))

    def test_v018_prior_version_and_macos_bundle_layout(self) -> None:
        self.assertIn("0.17.0", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        self.assertIn("0.18.0", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        self.assertIn("0.18.1", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        with tempfile.TemporaryDirectory(prefix="t3p_test_mac_") as td:
            app = Path(td) / "T3 Code Extensions.app" / "Contents"
            res_dir = app / "Resources"
            mac_dir = app / "MacOS"
            res_dir.mkdir(parents=True)
            mac_dir.mkdir(parents=True)
            asar = res_dir / "server.asar"
            exe = mac_dir / "T3 Code Extensions"
            status = Path(td) / "status.json"
            state_db = Path(td) / "statev2.sqlite"
            asar.write_bytes(b"asar")
            exe.write_bytes(b"exe")
            errors = safe_install.validate_install_targets(asar, exe, state_db, status)
            self.assertEqual(errors, [], f"macOS .app bundle layout must validate cleanly, got {errors}")

    def test_v0181_posix_process_detection_and_close(self) -> None:
        exe = Path("/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions")
        sibling = "/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions-helper"
        ps_out = (
            "  4123 Thu Dec 31 14:20:00 2026 /Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions --type=main\n"
            f"  4124 Thu Dec 31 14:20:00 2026 {sibling}\n"
            "  4125 Thu Dec 31 14:20:00 2026 /usr/bin/other-app\n"
        )
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_out, stderr="")), \
             mock.patch.object(safe_install.Path, "exists", return_value=False):
            procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
            self.assertEqual([p["Id"] for p in procs], [4123])
            self.assertIsNotNone(procs[0]["StartEpoch"])

        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=1, stdout="", stderr="ps failed")):
            with self.assertRaises(RuntimeError):
                safe_install.get_t3_processes(exe_path=exe, strict=True)

        with tempfile.TemporaryDirectory(prefix="t3p_test_posix_close_") as td:
            log_path = Path(td) / "install.log"
            seq = [
                [{"Id": 4123, "Path": str(exe), "StartEpoch": 100.0}],
                [{"Id": 4123, "Path": str(exe), "StartEpoch": 100.0}],
                [],
            ]
            killed = []
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=seq), \
                 mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=5.0, force_wait_s=2.0)
            self.assertTrue(ok)
            self.assertEqual(len(killed), 1)
            self.assertEqual(killed[0][0], 4123)
            self.assertEqual(killed[0][1], safe_install.signal.SIGTERM)

    def test_v0181_round2_posix_force_stop_and_strict_parse_guards(self) -> None:
        exe = Path("/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions")

        # P2-11: strict=True raises when ps returns non-empty unparseable stdout
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout="GARBAGE UNPARSEABLE LINE\n", stderr="")):
            with self.assertRaises(RuntimeError):
                safe_install.get_t3_processes(exe_path=exe, strict=True)

        # P2-11: Without /proc, "... Helper" MUST NOT match target executable
        helper_ps = (
            "  5001 Thu Dec 31 14:20:00 2026 /Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions Helper --type=renderer\n"
            "  5002 Thu Dec 31 14:20:00 2026 /Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions --type=gpu-process\n"
        )
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=helper_ps, stderr="")), \
             mock.patch.object(safe_install.Path, "exists", return_value=False):
            procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
            self.assertEqual([p["Id"] for p in procs], [5002])

        # P1-7: POSIX re-query failure before force-stop MUST abort and NEVER SIGKILL stale PID
        with tempfile.TemporaryDirectory(prefix="t3p_test_posix_abort_") as td:
            log_path = Path(td) / "abort.log"
            killed = []
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 123, "Path": str(exe), "StartEpoch": 100.0}],
                     RuntimeError("ps crashed"),
                 ]), \
                 mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
            self.assertFalse(ok)
            self.assertEqual(killed, [(123, safe_install.signal.SIGTERM)], "Must NOT SIGKILL stale PID when re-query fails")
            self.assertIn("CLOSE_ABORT_PROCESS_QUERY_FAILED_BEFORE_FORCE_STOP", log_path.read_text(encoding="utf-8"))

        # P1-7: POSIX PID reuse (changed StartEpoch) MUST NOT receive SIGKILL
        with tempfile.TemporaryDirectory(prefix="t3p_test_posix_reuse_") as td:
            log_path = Path(td) / "reuse.log"
            killed = []
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 123, "Path": str(exe), "StartEpoch": 100.0}],
                     [{"Id": 123, "Path": str(exe), "StartEpoch": 500.0}],
                 ]), \
                 mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
            self.assertFalse(ok)
            self.assertEqual(killed, [(123, safe_install.signal.SIGTERM)], "Must NOT SIGKILL reused PID with different StartEpoch")
            self.assertIn("CLOSE_ABORT_NO_VERIFIED_POSIX_TARGETS_FOR_FORCE_STOP", log_path.read_text(encoding="utf-8"))

    def test_v0181_round3_posix_empty_mixed_and_missing_epoch_guards(self) -> None:
        exe = Path("/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions")

        # P2-10: strict=True raises on empty ps stdout
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout="", stderr="")):
            with self.assertRaises(RuntimeError):
                safe_install.get_t3_processes(exe_path=exe, strict=True)

        # P2-10: strict=True raises when valid unrelated line is mixed with unparseable line
        mixed_ps = (
            "  6001 Thu Dec 31 14:20:00 2026 /usr/bin/unrelated\n"
            "  6002 BROKEN_DATE /Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions\n"
        )
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=mixed_ps, stderr="")):
            with self.assertRaises(RuntimeError):
                safe_install.get_t3_processes(exe_path=exe, strict=True)

        # P1-7: StartEpoch=None initially followed by StartEpoch=999 MUST refuse SIGKILL
        with tempfile.TemporaryDirectory(prefix="t3p_test_posix_noepoch_") as td:
            log_path = Path(td) / "noepoch.log"
            killed = []
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 123, "Path": str(exe), "StartEpoch": None}],
                     [{"Id": 123, "Path": str(exe), "StartEpoch": 999.0}],
                 ]), \
                 mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
            self.assertFalse(ok)
            self.assertEqual(killed, [(123, safe_install.signal.SIGTERM)], "Must NOT SIGKILL when initial StartEpoch was None")
            self.assertIn("CLOSE_ABORT_NO_VERIFIED_POSIX_TARGETS_FOR_FORCE_STOP", log_path.read_text(encoding="utf-8"))

    def test_v0181_round4_posix_positional_args_and_ambiguous_block(self) -> None:
        exe_str = "/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions"
        exe = Path(exe_str)
        asar = Path("/Applications/T3 Code Extensions.app/Contents/Resources/server.asar")

        # P1-08: Positional path arg (/tmp/work) and URL arg (t3://example) MUST match & block direct write
        for arg in ("/tmp/work", "t3://example"):
            ps_out = f"  7001 Thu Dec 31 14:20:00 2026 {exe_str} {arg}\n"
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_out, stderr="")):
                with mock.patch.object(safe_install.Path, "exists", return_value=False):
                    procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
                    self.assertEqual([p["Id"] for p in procs], [7001], f"Expected match for arg={arg}")
                    with self.assertRaises(RuntimeError):
                        safe_install.ensure_not_running_for_direct_write(asar, procs=procs, exe_path=exe)

        # Known Helper remains no_match
        helper_ps = f"  7002 Thu Dec 31 14:20:00 2026 {exe_str} Helper --type=renderer\n"
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=helper_ps, stderr="")), \
             mock.patch.object(safe_install.Path, "exists", return_value=False):
            self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=True), [])

        # Ambiguous bare word suffix raises RuntimeError in strict=True without /proc
        amb_ps = f"  7003 Thu Dec 31 14:20:00 2026 {exe_str} CustomSubproc\n"
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=amb_ps, stderr="")), \
             mock.patch.object(safe_install.Path, "exists", return_value=False):
            with self.assertRaises(RuntimeError):
                safe_install.get_t3_processes(exe_path=exe, strict=True)

    def test_v0181_round5_posix_prefix_and_helper_narrowing(self) -> None:
        exe_str = "/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions"
        exe = Path(exe_str)
        asar = Path("/Applications/T3 Code Extensions.app/Contents/Resources/server.asar")

        # P1-10: "T3 Code Extensions - Beta" without /proc MUST be ambiguous (not match, not kill)
        for amb_arg in ("- Beta", "Helper-Notes", "Helper Project"):
            ps_out = f"  8001 Thu Dec 31 14:20:00 2026 {exe_str} {amb_arg}\n"
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_out, stderr="")), \
                 mock.patch.object(safe_install, "_get_posix_executable_path", return_value=None):
                with self.assertRaises(RuntimeError, msg=f"Expected ambiguous error for {amb_arg!r}"):
                    safe_install.get_t3_processes(exe_path=exe, strict=True)

        # Standard macOS Helper (Renderer) and Helper --type=renderer remain no_match
        for hlp in ("Helper --type=renderer", "Helper (Renderer) --type=renderer"):
            ps_out = f"  8002 Thu Dec 31 14:20:00 2026 {exe_str} {hlp}\n"
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_out, stderr="")), \
                 mock.patch.object(safe_install, "_get_posix_executable_path", return_value=None):
                self.assertEqual(safe_install.get_t3_processes(exe_path=exe, strict=True), [], f"Helper {hlp!r} should be excluded")

        # Unverified argv-prefix match blocks direct write AND refuses SIGTERM in close_t3_processes
        ps_flag = f"  8003 Thu Dec 31 14:20:00 2026 {exe_str} --type=main\n"
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_flag, stderr="")), \
             mock.patch.object(safe_install, "_get_posix_executable_path", return_value=None):
            procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
            self.assertEqual([p["Id"] for p in procs], [8003])
            self.assertFalse(procs[0]["PathVerified"])
            with self.assertRaises(RuntimeError):
                safe_install.ensure_not_running_for_direct_write(asar, procs=procs, exe_path=exe)
            with tempfile.TemporaryDirectory(prefix="t3p_r5_unver_") as td:
                log_path = Path(td) / "unver.log"
                killed = []
                with mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))):
                    ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
                self.assertFalse(ok)
                self.assertEqual(killed, [], "Unverified POSIX executable identity MUST receive zero signals")
                self.assertIn("CLOSE_ABORT_UNVERIFIED_POSIX_EXECUTABLE_IDENTITY", log_path.read_text(encoding="utf-8"))

        # Kernel-verified executable path sets PathVerified=True and ignores "- Beta" sibling
        ps_mix = (
            f"  8004 Thu Dec 31 14:20:00 2026 {exe_str} --type=main\n"
            f"  8005 Thu Dec 31 14:20:00 2026 {exe_str} - Beta\n"
        )
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_mix, stderr="")), \
             mock.patch.object(safe_install, "_get_posix_executable_path", side_effect=lambda pid: exe_str if pid == 8004 else f"{exe_str} - Beta"):
            procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
            self.assertEqual([p["Id"] for p in procs], [8004])
            self.assertTrue(procs[0]["PathVerified"])

    def test_v0181_round6_posix_exact_argv_and_requery_path_verified_guards(self) -> None:
        exe_str = "/Applications/T3 Code Extensions.app/Contents/MacOS/T3 Code Extensions"
        exe = Path(exe_str)

        # P1-06: Exact args == target_norm without kernel path MUST set PathVerified=False and refuse SIGTERM
        ps_exact = f"  9001 Thu Dec 31 14:20:00 2026 {exe_str}\n"
        with mock.patch.object(safe_install, "_is_windows", return_value=False), \
             mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0, stdout=ps_exact, stderr="")), \
             mock.patch.object(safe_install, "_get_posix_executable_path", return_value=None):
            procs = safe_install.get_t3_processes(exe_path=exe, strict=True)
            self.assertEqual([p["Id"] for p in procs], [9001])
            self.assertFalse(procs[0]["PathVerified"], "args == target_norm without kernel path must NOT be PathVerified")
            with tempfile.TemporaryDirectory(prefix="t3p_r6_exact_") as td:
                log_path = Path(td) / "exact.log"
                killed = []
                with mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))):
                    ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
                self.assertFalse(ok)
                self.assertEqual(killed, [], "Must NOT SIGTERM unverified exact-argv match")
                self.assertIn("CLOSE_ABORT_UNVERIFIED_POSIX_EXECUTABLE_IDENTITY", log_path.read_text(encoding="utf-8"))

        # P1-06: Verified initial query followed by unverified re-query MUST refuse SIGKILL
        with tempfile.TemporaryDirectory(prefix="t3p_r6_requery_") as td:
            log_path = Path(td) / "requery.log"
            killed = []
            with mock.patch.object(safe_install, "_is_windows", return_value=False), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 9002, "Path": exe_str, "StartEpoch": 100.0, "PathVerified": True}],
                     [{"Id": 9002, "Path": exe_str, "StartEpoch": 100.0, "PathVerified": False}],
                 ]), \
                 mock.patch.object(safe_install.os, "kill", side_effect=lambda pid, sig: killed.append((pid, sig))), \
                 mock.patch.object(safe_install.time, "sleep"):
                ok = safe_install.close_t3_processes(log_path, exe_path=exe, polite_wait_s=0.0, force_wait_s=0.1)
            self.assertFalse(ok)
            self.assertEqual(killed, [(9002, safe_install.signal.SIGTERM)], "Must NOT SIGKILL when re-query PathVerified is False")
            self.assertIn("CLOSE_ABORT_UNVERIFIED_POSIX_EXECUTABLE_IDENTITY_BEFORE_FORCE_STOP", log_path.read_text(encoding="utf-8"))

    def test_v020_isolated_backups_baseline_restore_startepoch_and_doctor(self) -> None:
        self.assertIn("0.19.0", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        with tempfile.TemporaryDirectory(prefix="t3p_v020_") as td:
            root = Path(td).resolve()
            asar_a = root / "inst_a" / "resources" / "server.asar"
            asar_b = root / "inst_b" / "resources" / "server.asar"
            asar_a.parent.mkdir(parents=True)
            asar_b.parent.mkdir(parents=True)
            build_synthetic_asar(asar_a, prism_version="0.19.0")
            build_synthetic_asar(asar_b, prism_version="0.19.0")

            # Isolated default backup dirs differ per ASAR installation path
            bdir_a = safe_install.resolve_install_backup_dir(asar_a, safe_install.DEFAULT_BACKUP_DIR)
            bdir_b = safe_install.resolve_install_backup_dir(asar_b, safe_install.DEFAULT_BACKUP_DIR)
            self.assertNotEqual(bdir_a, bdir_b)
            self.assertEqual(safe_install.resolve_install_backup_dir(asar_a, root / "custom-bak"), (root / "custom-bak").resolve())

            # Permanent baseline survives prune_backups while rolling keeps 2
            bak_dir = root / "baks"
            bak_dir.mkdir()
            baseline = bak_dir / safe_install.BASELINE_BACKUP_NAME
            baseline.write_bytes(b"BASELINE")
            rolling = []
            for i in range(4):
                rp = bak_dir / f"server-pre-0.19.0-20270101-00000{i}.asar.bak"
                rp.write_bytes(f"BAK{i}".encode("utf-8"))
                import os as _os
                _os.utime(rp, (1000 + i, 1000 + i))
                rolling.append(rp)
            removed = safe_install.prune_backups(bak_dir, keep=2, keep_path=rolling[-1])
            self.assertTrue(baseline.is_file(), "Permanent baseline must never be pruned")
            self.assertEqual(len(removed), 2)
            self.assertTrue(rolling[-1].is_file())
            self.assertTrue(rolling[-2].is_file())

            # restore_from_backup dry-run & live restore
            exe_a = root / "inst_a" / "T3 Code Extensions.exe"
            exe_a.write_bytes(b"exe")
            log_path = root / "restore.log"
            orig_bytes = asar_a.read_bytes()
            baseline_a = root / "orig_a.bak"
            baseline_a.write_bytes(orig_bytes)
            dry = safe_install.restore_from_backup(asar_a, baseline_a, exe_a, log_path, dry_run=True)
            self.assertTrue(dry["ok"] and dry["dryRun"])
            asar_a.write_bytes(b"MODIFIED")
            with mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "ensure_not_running_for_direct_write"), \
                 mock.patch.object(safe_install, "relaunch_t3"):
                live_res = safe_install.restore_from_backup(asar_a, baseline_a, exe_a, log_path)
            self.assertTrue(live_res["ok"])
            self.assertEqual(asar_a.read_bytes(), orig_bytes)

            # Windows force-stop skips PID reused with mismatched StartEpoch
            with mock.patch.object(safe_install, "_is_windows", return_value=True), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 7777, "Path": str(exe_a.resolve()), "StartEpoch": 1000.0}],
                     [{"Id": 7777, "Path": str(exe_a.resolve()), "StartEpoch": 9999.0}],
                 ]), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0)) as run_mock, \
                 mock.patch.object(safe_install.time, "sleep"):
                ok_win = safe_install.close_t3_processes(log_path, exe_path=exe_a, polite_wait_s=0.0, force_wait_s=0.1)
            self.assertFalse(ok_win)
            self.assertEqual(run_mock.call_count, 1, "Must NOT call Stop-Process when StartEpoch changed")
            self.assertIn("CLOSE_SKIP_PID_REUSED", log_path.read_text(encoding="utf-8"))

            # 4-state doctor runtimeState
            state_db = root / "state.sqlite"
            status_json = root / "status.json"
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]):
                d_off = safe_install.run_doctor(asar_a, state_db, status_json, expected_version="0.19.0", run_node_check=False, exe_path=exe_a)
            self.assertEqual(d_off["runtimeState"], "disk_ok_offline")
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[{"Id": 1, "StartEpoch": 9999999999.0}]):
                d_unk = safe_install.run_doctor(asar_a, state_db, status_json, expected_version="0.19.0", run_node_check=False, exe_path=exe_a)
            self.assertEqual(d_unk["runtimeState"], "live_status_unknown")
            status_json.write_text(json.dumps({"extensions": {"t3-prism": {"version": "0.19.0"}}}), encoding="utf-8")
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[{"Id": 1, "StartEpoch": 9999999999.0}]):
                d_ok = safe_install.run_doctor(asar_a, state_db, status_json, expected_version="0.19.0", run_node_check=False, exe_path=exe_a)
            self.assertEqual(d_ok["runtimeState"], "healthy_live")

            # Structured job status file write
            jf = root / "job.json"
            safe_install._write_job_status(jf, {"jobId": "abc", "state": "succeeded", "exitCode": 0})
            self.assertEqual(json.loads(jf.read_text(encoding="utf-8"))["state"], "succeeded")

    def test_v020_astra_review_regressions(self) -> None:
        import importlib.util
        import sqlite3

        with tempfile.TemporaryDirectory(prefix="t3p_test_astra_r1_") as td:
            root = Path(td)
            asar_live = root / "server.asar"
            exe_live = root / "T3 Code Extensions.exe"
            log_path = root / "restore.log"
            bak_dir = root / "baks"
            bak_dir.mkdir()
            exe_live.write_bytes(b"exe")
            build_synthetic_asar(asar_live, prism_version="0.20.0")
            orig_bytes = asar_live.read_bytes()

            # 1) Empty / corrupt backup rejected in both dry-run and live restore
            empty_bak = bak_dir / "empty.asar.bak"
            empty_bak.write_bytes(b"")
            self.assertFalse(safe_install.restore_from_backup(asar_live, empty_bak, exe_live, log_path, dry_run=True)["ok"])
            with mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                self.assertFalse(safe_install.restore_from_backup(asar_live, empty_bak, exe_live, log_path)["ok"])
                close_mock.assert_not_called()

            # 2) Manifest digest mismatch rejected even when ASAR structure is valid
            good_bak = bak_dir / "good.asar.bak"
            good_bak.write_bytes(orig_bytes)
            (bak_dir / safe_install.BACKUP_MANIFEST_NAME).write_text(
                json.dumps({"baseline": good_bak.name, "baselineSha256": "0" * 64, "hashes": {good_bak.name: "0" * 64}}),
                encoding="utf-8",
            )
            mm_res = safe_install.restore_from_backup(asar_live, good_bak, exe_live, log_path, dry_run=True, backup_dir=bak_dir)
            self.assertFalse(mm_res["ok"])
            self.assertIn("mismatch", mm_res["error"].lower())

            # Immutable baseline digest: _update_backup_manifest must refuse to overwrite mismatched baselineSha256
            with self.assertRaises(ValueError):
                safe_install._update_backup_manifest(bak_dir, baseline_path=good_bak)
            self.assertEqual(
                json.loads((bak_dir / safe_install.BACKUP_MANIFEST_NAME).read_text(encoding="utf-8"))["baselineSha256"],
                "0" * 64,
            )
            # Re-seed clean manifest and verify --wait-idle aborts without stopping T3 when a thread is active
            (bak_dir / safe_install.BACKUP_MANIFEST_NAME).unlink()
            safe_install._update_backup_manifest(bak_dir, baseline_path=good_bak)
            state_db = root / "state.sqlite"
            conn = sqlite3.connect(state_db)
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_runs (thread_id TEXT, ordinal INTEGER, status TEXT, requested_at TEXT)"
            )
            conn.execute(
                "CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, payload_json TEXT)"
            )
            conn.execute(
                "INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?, ?)",
                ("busy-1", 1, "running", "2027-01-01T00:00:00Z"),
            )
            conn.execute(
                "INSERT INTO orchestration_v2_projection_threads VALUES (?, ?)",
                ("busy-1", json.dumps({"title": "Active task"})),
            )
            conn.commit()
            conn.close()
            with mock.patch.object(safe_install, "close_t3_processes") as close_mock:
                busy_res = safe_install.restore_from_backup(
                    asar_live, good_bak, exe_live, log_path, wait_idle=True, state_db=state_db, wait_timeout=0.0, backup_dir=bak_dir
                )
            self.assertFalse(busy_res["ok"])
            self.assertIn("WAIT_IDLE_TIMEOUT_ABORT", busy_res["error"])
            close_mock.assert_not_called()

            # 3) Windows close_t3_processes aborts on query failure OR missing StartEpoch before force-stop
            with mock.patch.object(safe_install, "_is_windows", return_value=True), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 8888, "Path": str(exe_live.resolve()), "StartEpoch": 1000.0}],
                     RuntimeError("wmi boom"),
                 ]), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0)) as run_mock, \
                 mock.patch.object(safe_install.time, "sleep"):
                self.assertFalse(safe_install.close_t3_processes(log_path, exe_path=exe_live, polite_wait_s=0.0, force_wait_s=0.1))
            self.assertEqual(run_mock.call_count, 1, "Must NOT force-stop when pre-force query fails")

            with mock.patch.object(safe_install, "_is_windows", return_value=True), \
                 mock.patch.object(safe_install, "get_t3_processes", side_effect=[
                     [{"Id": 8888, "Path": str(exe_live.resolve()), "StartEpoch": 1000.0}],
                     [{"Id": 8888, "Path": str(exe_live.resolve()), "StartEpoch": None}],
                 ]), \
                 mock.patch.object(safe_install.subprocess, "run", return_value=mock.Mock(returncode=0)) as run_mock, \
                 mock.patch.object(safe_install.time, "sleep"):
                self.assertFalse(safe_install.close_t3_processes(log_path, exe_path=exe_live, polite_wait_s=0.0, force_wait_s=0.1))
            self.assertEqual(run_mock.call_count, 1, "Must NOT force-stop when StartEpoch is missing")

            # 4) sync_context_engine.py rolls back server.mjs when writing physics.js fails
            sync_path = ROOT / "scripts" / "sync_context_engine.py"
            spec = importlib.util.spec_from_file_location("sync_ctx_mod", sync_path)
            sync_mod = importlib.util.module_from_spec(spec)
            assert spec is not None and spec.loader is not None
            spec.loader.exec_module(sync_mod)
            srv_f = root / "server.mjs"
            phy_f = root / "physics.js"
            eng_f = root / "context-engine.mjs"
            sto_f = root / "prism-storage.mjs"
            eng_f.write_text(
                f"{sync_mod.REDACT_SRC_BEGIN}\nconst X = 2;\n{sync_mod.REDACT_SRC_END}\nexport const Y = 2;\n",
                encoding="utf-8",
            )
            sto_f.write_text(
                f"{sync_mod.STORAGE_SRC_BEGIN}\nexport const S = 2;\n{sync_mod.STORAGE_SRC_END}\n",
                encoding="utf-8",
            )
            orig_srv = (
                f"{sync_mod.ENGINE_BEGIN}\nconst OLD = 1;\n{sync_mod.ENGINE_END}\n"
                f"{sync_mod.STORAGE_DST_BEGIN}\nconst S = 1;\n{sync_mod.STORAGE_DST_END}\n"
            )
            orig_phy = f"{sync_mod.REDACT_DST_BEGIN}\nconst X = 1;\n{sync_mod.REDACT_DST_END}\n"
            srv_f.write_text(orig_srv, encoding="utf-8")
            phy_f.write_text(orig_phy, encoding="utf-8")
            real_write_text = sync_mod._atomic_write_text

            def fail_on_physics(p: Path, text: str, eol: str) -> None:
                if p == phy_f:
                    raise OSError("disk full")
                real_write_text(p, text, eol)

            with mock.patch.object(sync_mod, "ENGINE_PATH", eng_f), \
                 mock.patch.object(sync_mod, "STORAGE_PATH", sto_f), \
                 mock.patch.object(sync_mod, "SERVER_PATH", srv_f), \
                 mock.patch.object(sync_mod, "PHYSICS_PATH", phy_f), \
                 mock.patch.object(sync_mod, "_atomic_write_text", side_effect=fail_on_physics), \
                 mock.patch.object(sys, "argv", ["sync_context_engine.py", "--write"]):
                with self.assertRaises(OSError):
                    sync_mod.main()
            self.assertEqual(srv_f.read_text(encoding="utf-8"), orig_srv, "server.mjs must roll back if physics.js write fails")

    def test_v020_polish_status_older_flag_and_timeout_stage_cleanup(self) -> None:
        import io
        from contextlib import redirect_stdout

        with tempfile.TemporaryDirectory(prefix="t3p_test_pol_") as td:
            root = Path(td)
            asar_path = root / "server.asar"
            exe_path = root / "T3 Code Extensions.exe"
            state_db = root / "statev2.sqlite"
            status_path = root / "status.json"
            staged_path = root / "server.asar.staged"
            log_dir = root / "logs"
            log_dir.mkdir()
            log_path = log_dir / "install.log"
            bak_dir = root / "baks"
            lock_path = root / "install.lock"
            exe_path.write_bytes(b"exe")
            build_synthetic_asar(asar_path, prism_version="0.20.0")
            staged_path.write_bytes(b"staged-bytes")

            # 1) LOADED_OLDER_THAN_ASAR flag & hint
            status_path.write_text(
                json.dumps({"extensions": {"t3-prism": {"version": "0.15.0"}}}),
                encoding="utf-8",
            )
            flags, _, loaded_v = safe_install.evaluate_doctor_flags(
                asar_mtime=1000.0,
                disk_version="0.20.0",
                procs=[],
                status_data=json.loads(status_path.read_text(encoding="utf-8")),
            )
            self.assertEqual(loaded_v, "0.15.0")
            self.assertIn("VERSION_MISMATCH", flags)
            self.assertIn("LOADED_OLDER_THAN_ASAR", flags)
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]):
                rep = safe_install.run_doctor(asar_path, state_db, status_path, expected_version="0.20.0", run_node_check=False, exe_path=exe_path)
            doc_text = safe_install.format_doctor_text(rep)
            self.assertIn("older than on-disk server.asar", doc_text)
            self.assertIn("t3code-prism-v0.20.0.zip", doc_text)

            # 2) --status reads latest job JSON cleanly
            jf = log_dir / "t3code-prism-job-abcd1234.json"
            jf.write_text(
                json.dumps({"jobId": "abcd1234", "mode": "apply", "state": "failed", "exitCode": 2, "pid": 999999, "updatedAt": "2027-01-01T00:00:00Z"}),
                encoding="utf-8",
            )
            buf = io.StringIO()
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), \
                 mock.patch.object(safe_install, "_pid_exists", return_value=False), \
                 redirect_stdout(buf):
                rc = safe_install.main([
                    "--status", "--json",
                    "--asar", str(asar_path),
                    "--exe", str(exe_path),
                    "--state-db", str(state_db),
                    "--status-json", str(status_path),
                    "--log-path", str(log_path),
                    "--lock-path", str(lock_path),
                    "--backup-dir", str(bak_dir),
                ])
            self.assertEqual(rc, 0)
            st_out = json.loads(buf.getvalue())
            self.assertEqual(st_out["latestJob"]["jobId"], "abcd1234")
            self.assertEqual(st_out["latestJob"]["state"], "failed")
            self.assertFalse(st_out["latestJob"]["pidAlive"])

            # 3) WAIT_IDLE_TIMEOUT_ABORT cleans staged_path for apply worker
            args = _make_apply_worker_args(
                root,
                source=asar_path,
                staged=staged_path,
                source_sha256=safe_install.sha256_file(asar_path),
                staged_sha256=safe_install.sha256_file(staged_path),
            )
            args.wait_idle = True
            args.force_restart = False
            args.wait_timeout = 0.0
            with mock.patch.object(safe_install, "get_running_threads", return_value=[{"threadId": "t-busy", "title": "Busy", "status": "running"}]), \
                 mock.patch.object(safe_install.time, "sleep"):
                wrc = safe_install.run_worker(args)
            self.assertEqual(wrc, 2)
            self.assertFalse(staged_path.exists(), "Timed-out apply worker must clean staged_path")

    def test_v020_astra_r2_hardening(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_astra_r2_") as td:
            root = Path(td)
            asar_path = root / "server.asar"
            exe_path = root / "T3 Code Extensions.exe"
            state_db = root / "statev2.sqlite"
            status_path = root / "status.json"
            bak_dir = root / "baks"
            bak_dir.mkdir()
            log_path = root / "restore.log"
            lock_path = root / "install.lock"
            exe_path.write_bytes(b"exe")
            state_db.write_bytes(b"SQLITE_KEEP")
            build_synthetic_asar(asar_path, prism_version="0.20.0")
            bak_file = bak_dir / safe_install.BASELINE_BACKUP_NAME
            bak_file.write_bytes(asar_path.read_bytes())

            # 1) --restore rejects --log-path aliasing --state-db BEFORE touching lock or DB
            rc = safe_install.main([
                "--restore", "--force-restart",
                "--asar", str(asar_path),
                "--exe", str(exe_path),
                "--state-db", str(state_db),
                "--status-json", str(status_path),
                "--log-path", str(state_db),
                "--lock-path", str(lock_path),
                "--backup-dir", str(bak_dir),
            ])
            self.assertEqual(rc, 1)
            self.assertEqual(state_db.read_bytes(), b"SQLITE_KEEP")
            self.assertFalse(lock_path.exists())

            # 2) restore_from_backup relaunches T3 when pre-restore safety backup fails
            real_atomic = safe_install._atomic_copy_replace
            with mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "ensure_not_running_for_direct_write"), \
                 mock.patch.object(safe_install, "_atomic_copy_replace", side_effect=OSError("disk full")), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock:
                res = safe_install.restore_from_backup(asar_path, bak_file, exe_path, log_path, backup_dir=bak_dir)
            self.assertFalse(res["ok"])
            self.assertIn("safety backup failed", res["error"].lower())
            relaunch_mock.assert_called_once()
            self.assertIsNotNone(real_atomic)

            # 3) Windows close_t3_processes aborts early before CloseMainWindow when initial StartEpoch is missing
            with mock.patch.object(safe_install, "_is_windows", return_value=True), \
                 mock.patch.object(safe_install, "get_t3_processes", return_value=[{"Id": 4242, "Path": str(exe_path.resolve()), "StartEpoch": None}]), \
                 mock.patch.object(safe_install.subprocess, "run") as run_mock:
                self.assertFalse(safe_install.close_t3_processes(log_path, exe_path=exe_path))
                run_mock.assert_not_called()
            self.assertIn("CLOSE_ABORT_MISSING_WINDOWS_START_EPOCH", log_path.read_text(encoding="utf-8"))

            # 4) main(["--apply", ...]) must NOT overwrite terminal job status written by a fast worker
            self.assertFalse(hasattr(safe_install, "_write_job_status_if_nonterminal"))
            state_db.write_bytes(b"SQLITE_KEEP")
            status_path.write_text("{}", encoding="utf-8")
            log_dir = root / "apply_logs"
            log_dir.mkdir()
            apply_log = log_dir / "install.log"

            def fast_worker(cmd):
                idx = cmd.index("--job-status-path")
                jpath = Path(cmd[idx + 1])
                jid = cmd[cmd.index("--job-id") + 1]
                safe_install._write_job_status(jpath, {"jobId": jid, "mode": "apply", "state": "succeeded", "exitCode": 0})
                return 4321

            with mock.patch.object(safe_install, "spawn_detached_worker", side_effect=fast_worker):
                rc_app = safe_install.main([
                    "--apply", "--force-restart",
                    "--asar", str(asar_path),
                    "--exe", str(exe_path),
                    "--state-db", str(state_db),
                    "--status-json", str(status_path),
                    "--log-path", str(apply_log),
                    "--lock-path", str(root / "apply.lock"),
                    "--backup-dir", str(bak_dir),
                    "--stage-dir", str(root / "stage"),
                ])
            self.assertEqual(rc_app, 0)
            job_files = list(log_dir.glob("t3code-prism-job-*.json"))
            self.assertEqual(len(job_files), 1)
            self.assertEqual(json.loads(job_files[0].read_text(encoding="utf-8"))["state"], "succeeded")

    def test_v020_astra_r3_hardening(self) -> None:
        with tempfile.TemporaryDirectory(prefix="t3p_test_astra_r3_") as td:
            root = Path(td)
            asar_path = root / "server.asar"
            exe_path = root / "T3 Code Extensions.exe"
            state_db = root / "statev2.sqlite"
            status_path = root / "status.json"
            bak_dir = root / "baks"
            bak_dir.mkdir()
            log_path = root / "install.log"
            lock_path = root / "install.lock"
            exe_path.write_bytes(b"exe")
            state_db.write_bytes(b"SQLITE")
            status_path.write_text("{}", encoding="utf-8")
            build_synthetic_asar(asar_path, prism_version="0.20.0")
            orig_bytes = asar_path.read_bytes()
            orig_sha = safe_install.sha256_bytes(orig_bytes)

            # 1) Conflicting hashes[baseline] vs baselineSha256 MUST fail _verify_backup_asar & _update_backup_manifest
            base_bak = bak_dir / safe_install.BASELINE_BACKUP_NAME
            base_bak.write_bytes(orig_bytes)
            mf = bak_dir / safe_install.BACKUP_MANIFEST_NAME
            mf.write_text(
                json.dumps({
                    "baseline": base_bak.name,
                    "baselineSha256": "0" * 64,
                    "hashes": {base_bak.name: orig_sha},
                }),
                encoding="utf-8",
            )
            ok_v, _, err_v = safe_install._verify_backup_asar(base_bak, backup_dir=bak_dir)
            self.assertFalse(ok_v)
            self.assertIn("conflicting", err_v.lower())
            with self.assertRaises(ValueError):
                safe_install._update_backup_manifest(bak_dir, baseline_path=base_bak)

            # 2) _update_backup_manifest propagates OSError and cleans .tmp
            mf.unlink()
            with mock.patch.object(safe_install.os, "replace", side_effect=OSError("disk full")):
                with self.assertRaises(OSError):
                    safe_install._update_backup_manifest(bak_dir, baseline_path=base_bak)
            self.assertEqual(list(bak_dir.glob("*.tmp")), [])

            # 3) --asar aliasing --exe rejected in both validate_path_safety and validate_install_targets
            vp_errs = safe_install.validate_path_safety(
                asar_path=asar_path,
                exe_path=asar_path,
                state_db=state_db,
                status_path=status_path,
                log_path=log_path,
                lock_path=lock_path,
                backup_dir=bak_dir,
            )
            self.assertTrue(any("aliases" in e.lower() for e in vp_errs), vp_errs)
            vt_errs = safe_install.validate_install_targets(asar_path, asar_path, state_db, status_path, backup_dir=bak_dir)
            self.assertTrue(any("aliases" in e.lower() for e in vt_errs), vt_errs)

            # 4) Hardlinked backup aliasing exe rejected by --restore
            hl_bak = bak_dir / "hl-exe.asar.bak"
            try:
                os.link(str(exe_path), str(hl_bak))
                hl_created = True
            except OSError:
                hl_created = False
            if hl_created:
                rc_hl = safe_install.main([
                    "--restore", "--force-restart", "--backup", str(hl_bak),
                    "--asar", str(asar_path),
                    "--exe", str(exe_path),
                    "--state-db", str(state_db),
                    "--status-json", str(status_path),
                    "--log-path", str(log_path),
                    "--lock-path", str(lock_path),
                    "--backup-dir", str(bak_dir),
                ])
                self.assertEqual(rc_hl, 1)

            # 5) ensure_not_running_for_direct_write failure after shutdown MUST relaunch T3
            safe_install._update_backup_manifest(bak_dir, baseline_path=base_bak)
            with mock.patch.object(safe_install, "close_t3_processes", return_value=True), \
                 mock.patch.object(safe_install, "ensure_not_running_for_direct_write", side_effect=RuntimeError("query boom")), \
                 mock.patch.object(safe_install, "relaunch_t3") as relaunch_mock:
                res_post = safe_install.restore_from_backup(asar_path, base_bak, exe_path, log_path, backup_dir=bak_dir)
            self.assertFalse(res_post["ok"])
            self.assertIn("post-shutdown", res_post["error"].lower())
            relaunch_mock.assert_called_once()

            # 6) _pick_restore_backup(..., require_baseline=True) returns None when only rolling backup exists
            rolling_dir = root / "rolling_only"
            rolling_dir.mkdir()
            rolling = rolling_dir / "server-pre-0.19.0-20270101-000000.asar.bak"
            rolling.write_bytes(orig_bytes)
            self.assertEqual(safe_install._pick_restore_backup(rolling_dir), rolling)
            self.assertIsNone(safe_install._pick_restore_backup(rolling_dir, require_baseline=True))
            rc_un = safe_install.main([
                "--uninstall", "--force-restart",
                "--asar", str(asar_path),
                "--exe", str(exe_path),
                "--state-db", str(state_db),
                "--status-json", str(status_path),
                "--log-path", str(log_path),
                "--lock-path", str(lock_path),
                "--backup-dir", str(rolling_dir),
            ])
            self.assertEqual(rc_un, 1)

            # 7) Astra R4: non-object manifest.json ([] or null) must fail _verify_backup_asar
            for bad_mf in ("[]", "null"):
                mf.write_text(bad_mf, encoding="utf-8")
                ok_bad, _, err_bad = safe_install._verify_backup_asar(base_bak, backup_dir=bak_dir)
                self.assertFalse(ok_bad)
                self.assertIn("expected object", err_bad.lower())

            # 8) Astra R4: run_worker lock_busy (rc=8) must transition job_status_path out of spawning
            busy_job = root / "t3code-prism-job-busy8.json"
            safe_install._write_job_status(busy_job, {"jobId": "busy8", "mode": "apply", "state": "spawning"})
            busy_args = _make_apply_worker_args(
                root, source=asar_path, staged=root / "busy.staged", source_sha256=orig_sha, staged_sha256=orig_sha
            )
            busy_args.job_id = "busy8"
            busy_args.job_status_path = str(busy_job)
            with mock.patch.object(safe_install.InstallLock, "acquire", return_value=False):
                rc_busy = safe_install.run_worker(busy_args)
            self.assertEqual(rc_busy, 8)
            busy_state = json.loads(busy_job.read_text(encoding="utf-8"))
            self.assertEqual(busy_state["state"], "failed")
            self.assertEqual(busy_state["exitCode"], 8)
            self.assertEqual(busy_state["error"], "lock_busy")

    def test_v0220_prior_whitelist_and_backup_dedup(self) -> None:
        self.assertIn("0.21.1", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        self.assertIn("0.22.0", safe_install.KNOWN_PRIOR_PRISM_VERSIONS)
        with tempfile.TemporaryDirectory(prefix="t3p_v0220_dedup_") as td:
            root = Path(td)
            bak_dir = root / "backups"
            bak_dir.mkdir()
            base_bak = bak_dir / safe_install.BASELINE_BACKUP_NAME
            dup_bak = bak_dir / "server-pre-0.18.0-20270101-000001.asar.bak"
            uniq_bak = bak_dir / "server-pre-0.20.0-20270101-000002.asar.bak"
            build_synthetic_asar(base_bak, prism_version="0.18.0")
            dup_bak.write_bytes(base_bak.read_bytes())
            build_synthetic_asar(uniq_bak, prism_version="0.20.0")
            base_sha = safe_install.sha256_file(base_bak)
            uniq_sha = safe_install.sha256_file(uniq_bak)
            mf = bak_dir / safe_install.BACKUP_MANIFEST_NAME
            mf.write_text(
                json.dumps(
                    {
                        "baseline": base_bak.name,
                        "baselineSha256": base_sha,
                        "latest": dup_bak.name,
                        "latestSha256": base_sha,
                        "hashes": {
                            base_bak.name: base_sha,
                            dup_bak.name: base_sha,
                            uniq_bak.name: uniq_sha,
                        },
                    }
                ),
                encoding="utf-8",
            )
            removed = safe_install.prune_backups(bak_dir, keep=2, keep_path=uniq_bak)
            self.assertEqual([Path(p).name for p in removed], [dup_bak.name])
            self.assertTrue(base_bak.is_file())
            self.assertFalse(dup_bak.exists())
            self.assertTrue(uniq_bak.is_file())
            updated = json.loads(mf.read_text(encoding="utf-8"))
            self.assertNotIn(dup_bak.name, updated["hashes"])
            self.assertEqual(updated["latest"], base_bak.name)
            ok_base, got_sha, _ = safe_install._verify_backup_asar(base_bak, backup_dir=bak_dir)
            self.assertTrue(ok_base)
            self.assertEqual(got_sha, base_sha)

            # When live ASAR differs from baseline, run_worker must create 1 rolling backup.
            live_src = root / "server.asar"
            staged_dst = root / "server.asar.staged"
            live_src.write_bytes(uniq_bak.read_bytes())
            staged_dst.write_bytes(b"new-v0220-package")
            args = _make_apply_worker_args(
                root,
                source=live_src,
                staged=staged_dst,
                source_sha256=uniq_sha,
                staged_sha256=safe_install.sha256_bytes(b"new-v0220-package"),
            )
            with mock.patch.object(safe_install, "get_t3_processes", return_value=[]), mock.patch.object(
                safe_install, "close_t3_processes", return_value=True
            ), mock.patch.object(safe_install, "relaunch_t3"), mock.patch.object(
                safe_install, "wait_for_restart_verify", return_value=True
            ):
                rc = safe_install.run_worker(args)
            self.assertEqual(rc, 0)
            rolling = list(bak_dir.glob("server-pre-0.20.0-*.asar.bak"))
            self.assertEqual(len(rolling), 1)
            self.assertEqual(rolling[0].read_bytes(), uniq_bak.read_bytes())


if __name__ == "__main__":
    unittest.main()

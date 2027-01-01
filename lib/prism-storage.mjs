// MIT License — T3 Prism v0.20.0 Shared Zero-Dependency SQLite CCR & Project Memory Store.
// Directly imported by mcp/prism-context-mcp.mjs AND auto-synced inline into single-file server.mjs
// via scripts/sync_context_engine.py (do not add external npm imports or relative imports other than context-engine.mjs).
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";
import zlib from "node:zlib";
import {
  extractLockedEntities,
  redactSecrets,
  smartCrushText,
} from "../context-engine.mjs";

// >>> PRISM_STORAGE_EXPORT_BEGIN (synced inline into server.mjs)
export const CCR_SCHEMA_VERSION = 3;
export const CCR_MAX_BLOBS = 500;
export const CCR_PROJECT_FLOOR = 15;
export const CCR_MAX_BLOB_CHARS = 131072;
export const CCR_MAX_GUNZIP_BYTES = 2 * 1024 * 1024;
export const CCR_MAX_WS_ROOT_LEN = 65536;
export const CCR_FORBIDDEN_HOST_DBS = new Set(["statev2.sqlite", "state.sqlite"]);

export function ccrDbFilePath(dataDir) {
  return path.join(path.resolve(dataDir), "ccr-memory.sqlite");
}

export function resolveCcrSymlinkAnchor(targetPath) {
  const abs = path.resolve(targetPath);
  const candidates = [path.resolve(os.tmpdir()), path.resolve(os.homedir())];
  for (const base of candidates) {
    const rel = path.relative(base, abs);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) return base;
  }
  return path.parse(abs).root;
}

export function assertSafeNoSymlinkPathSync(trustRoot, targetPath, opts = {}) {
  const allowMissing = opts.allowMissing !== false;
  const resolvedRoot = path.resolve(trustRoot);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw Object.assign(new Error("DB path escaped trusted root"), { code: "E_PATH_ESCAPE" });
  }
  let cur = resolvedRoot;
  let rootReal = resolvedRoot;
  let rootExists = false;
  try {
    const rootSt = fs.lstatSync(resolvedRoot);
    rootExists = true;
    if (rootSt.isSymbolicLink()) {
      throw Object.assign(new Error("Trusted root is a symlink"), { code: "E_SYMLINK" });
    }
    rootReal = fs.realpathSync(resolvedRoot);
  } catch (err) {
    if (!err || err.code !== "ENOENT") throw err;
  }
  const parts = rel ? rel.split(path.sep).filter(Boolean) : [];
  for (const part of parts) {
    cur = path.join(cur, part);
    try {
      const st = fs.lstatSync(cur);
      if (st.isSymbolicLink()) {
        throw Object.assign(new Error("Symlink rejected in SQLite path"), { code: "E_SYMLINK" });
      }
      if (rootExists) {
        const real = fs.realpathSync(cur);
        const rRel = path.relative(rootReal, real);
        if (rRel.startsWith("..") || path.isAbsolute(rRel)) {
          throw Object.assign(new Error("Path escaped trusted root"), { code: "E_PATH_ESCAPE" });
        }
      }
    } catch (err) {
      if (err && err.code === "ENOENT" && allowMissing) return resolvedTarget;
      throw err;
    }
  }
  return resolvedTarget;
}

export function assertSafeSqliteFilesSync(trustRoot, dbFile) {
  const baseName = path.basename(dbFile).toLowerCase();
  if (CCR_FORBIDDEN_HOST_DBS.has(baseName)) {
    throw Object.assign(new Error("Forbidden host database path"), { code: "E_FORBIDDEN_DB" });
  }
  const files = [dbFile, `${dbFile}-wal`, `${dbFile}-shm`, `${dbFile}-journal`];
  for (const fp of files) {
    assertSafeNoSymlinkPathSync(trustRoot, fp, { allowMissing: true });
    try {
      const st = fs.lstatSync(fp);
      if (st.isSymbolicLink()) {
        throw Object.assign(new Error("Symlink rejected for SQLite file"), { code: "E_SYMLINK" });
      }
      if (!st.isFile()) {
        throw Object.assign(new Error("Non-regular file rejected for SQLite path"), { code: "E_NOT_FILE" });
      }
      if (typeof st.nlink === "number" && st.nlink > 1) {
        throw Object.assign(new Error("Multi-hardlink SQLite file rejected"), { code: "E_HARDLINK" });
      }
    } catch (err) {
      if (!err || err.code !== "ENOENT") throw err;
    }
  }
}

export function checkPathAclStatusSync(dbFile) {
  if (process.platform === "win32") {
    return { platform: "win32", mode: null, aclStatus: "windows-inherited-user-profile" };
  }
  try {
    const st = fs.lstatSync(dbFile);
    const mode = st.mode & 0o777;
    return { platform: process.platform, mode: `0${mode.toString(8)}`, aclStatus: (mode & 0o077) === 0 ? "strict" : "permissive" };
  } catch {
    return { platform: process.platform, mode: null, aclStatus: "missing" };
  }
}

export function chmodSqliteStrictSync(fp) {
  if (process.platform === "win32") return;
  try {
    fs.chmodSync(fp, 0o600);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTSUP" || err.code === "EOPNOTSUPP")) return;
    throw err;
  }
}

export function decodeCcrRawTextDetailed(row) {
  if (row && row.raw_gz && row.raw_gz.length > 0) {
    try {
      const buf = zlib.gunzipSync(Buffer.from(row.raw_gz), { maxOutputLength: CCR_MAX_GUNZIP_BYTES });
      return { text: buf.toString("utf8"), degraded: false, corrupt: false, error: "" };
    } catch (err) {
      return {
        text: String(row?.raw_text || ""),
        degraded: true,
        corrupt: true,
        error: String(err?.code || err?.message || "gunzip_failed"),
      };
    }
  }
  return { text: String(row?.raw_text || ""), degraded: false, corrupt: false, error: "" };
}

export function decodeCcrRawText(row) {
  return decodeCcrRawTextDetailed(row).text;
}

export function ccrSafeJsonArr(raw) {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function ccrSafeJsonObj(raw) {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function ccrCleanStrList(arr, max = 16) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const seen = new Set();
  for (const x of arr) {
    const s = redactSecrets(String(x ?? "").trim()).slice(0, 200);
    if (!s || seen.has(s)) continue;
    seen.add(s);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

export function ccrSliceUtf8Bytes(str, maxBytes) {
  const s = String(str ?? "");
  const lim = Math.max(0, Number(maxBytes) || 0);
  if (!s || lim <= 0) return "";
  if (Buffer.byteLength(s, "utf8") <= lim) return s;
  let lo = 0;
  let hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (Buffer.byteLength(s.slice(0, mid), "utf8") <= lim) lo = mid;
    else hi = mid - 1;
  }
  return s.slice(0, lo).replace(/[\uD800-\uDBFF]$/u, "");
}

export function buildCcrFtsQuery(raw) {
  const tokens = String(raw || "")
    .replace(/[^\p{L}\p{N}_.-]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (!tokens.length) return "";
  return tokens.map((t) => `"${t.replace(/"/g, '""')}"`).join(" OR ");
}

export function normalizeCcrWorkspacePath(raw) {
  let s = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
  while (s.length > 1 && s.endsWith("/") && !/^[A-Za-z]:\/$/.test(s)) {
    s = s.slice(0, -1);
  }
  if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
  return s;
}

export function normalizeCcrEnvId(raw) {
  return String(raw || "").trim() || "local";
}

export function ccrEnvKeyPrefix(envId) {
  const e = normalizeCcrEnvId(envId);
  return e === "local" ? "" : `env:${crypto.createHash("sha256").update(e).digest("hex").slice(0, 8)}:`;
}

export function hashCcrNormalizedWs(normWs, envId = "local") {
  if (!normWs) return "";
  const e = normalizeCcrEnvId(envId);
  const payload = e === "local" ? normWs : `${e}\0${normWs}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

export function makeScopedProjectKey(workspaceRoot, projectId = "", threadId = "", envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const ep = ccrEnvKeyPrefix(e);
  const normWs = normalizeCcrWorkspacePath(workspaceRoot);
  if (normWs) {
    const rawBase = normWs.replace(/\/+$/, "").split("/").pop() || "workspace";
    const base = redactSecrets(rawBase) || "workspace";
    const hash = hashCcrNormalizedWs(normWs, e).slice(0, 8);
    return `${ep}${base.slice(0, ep ? 50 : 64)}#${hash}`;
  }
  const pid = String(projectId || "").trim();
  if (pid) return `${ep}proj:${redactSecrets(pid).slice(0, 100)}`;
  const tid = String(threadId || "").trim();
  return tid ? `${ep}${redactSecrets(tid).slice(0, 16)}` : `${ep}default`;
}

export function makeFullHashProjectKey(workspaceRoot, envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const ep = ccrEnvKeyPrefix(e);
  const normWs = normalizeCcrWorkspacePath(workspaceRoot);
  if (!normWs) return `${ep}default`;
  const rawBase = normWs.replace(/\/+$/, "").split("/").pop() || "workspace";
  const base = redactSecrets(rawBase) || "workspace";
  const hash = hashCcrNormalizedWs(normWs, e);
  return `${ep}${base.slice(0, ep ? 36 : 48)}#${hash}`;
}

export function sanitizeProjectKeyForOutput(rawPk, wsRaw = "", envId = "local") {
  const pk = String(rawPk || "").trim();
  if (!pk) return "";
  const red = redactSecrets(pk);
  if (red === pk) return pk;
  const e = normalizeCcrEnvId(envId);
  const ep = ccrEnvKeyPrefix(e);
  if (wsRaw) return makeScopedProjectKey(wsRaw, "", "", e);
  const hashMatch = /#([0-9a-f]{8,64})$/i.exec(pk);
  if (hashMatch) {
    const body = pk.slice(0, hashMatch.index);
    const prefixMatch = /^(env:[0-9a-f]{8}:)/i.exec(body);
    const pfx = prefixMatch ? prefixMatch[1] : ep;
    const cleanBody = redactSecrets(prefixMatch ? body.slice(prefixMatch[1].length) : body) || "workspace";
    return `${pfx}${cleanBody.slice(0, pfx ? 50 : 64)}#${hashMatch[1]}`;
  }
  return red || `${ep}workspace`;
}

export function resolveCanonicalProjectKey(workspaceRoot, fallbackKey = "", projectId = "", threadId = "", envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const ep = ccrEnvKeyPrefix(e);
  const ws = String(workspaceRoot || "").trim();
  if (ws) return sanitizeProjectKeyForOutput(makeScopedProjectKey(ws, projectId, threadId, e), ws, e).slice(0, 128);
  const fb = String(fallbackKey || "").trim();
  if (fb) {
    const scoped = e !== "local" && !fb.startsWith(ep) ? `${ep}${fb}` : fb;
    return sanitizeProjectKeyForOutput(scoped, "", e).slice(0, 128);
  }
  return makeScopedProjectKey("", projectId, threadId, e).slice(0, 128);
}

function _ccrIgnoreDupCol(err) {
  const msg = String(err?.message || err || "");
  if (!/duplicate column name/i.test(msg)) throw err;
}

export function openCcrStoreSync(dbFile, DatabaseSyncCtor) {
  const resolvedDb = path.resolve(dbFile);
  const trustRoot = resolveCcrSymlinkAnchor(resolvedDb);
  assertSafeSqliteFilesSync(trustRoot, resolvedDb);
  fs.mkdirSync(path.dirname(resolvedDb), { recursive: true, mode: 0o700 });
  assertSafeSqliteFilesSync(trustRoot, resolvedDb);
  const db = new DatabaseSyncCtor(resolvedDb);
  try {
    chmodSqliteStrictSync(resolvedDb);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA busy_timeout = 2500;");
    const uvRow = db.prepare("PRAGMA user_version").get();
    const curVer = Number(uvRow?.user_version) || 0;
    if (curVer < CCR_SCHEMA_VERSION) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS ccr_blobs (
          ref_id TEXT PRIMARY KEY,
          project_key TEXT NOT NULL DEFAULT '',
          thread_id TEXT NOT NULL DEFAULT '',
          kind TEXT NOT NULL DEFAULT 'command',
          title TEXT NOT NULL DEFAULT '',
          raw_text TEXT NOT NULL DEFAULT '',
          raw_gz BLOB DEFAULT NULL,
          crushed_text TEXT NOT NULL DEFAULT '',
          raw_chars INTEGER NOT NULL DEFAULT 0,
          crushed_chars INTEGER NOT NULL DEFAULT 0,
          content_sha256 TEXT NOT NULL DEFAULT '',
          fts_indexed INTEGER NOT NULL DEFAULT 0,
          created_at TEXT NOT NULL,
          last_accessed_at TEXT NOT NULL DEFAULT ''
        );
        CREATE TABLE IF NOT EXISTS project_memory (
          project_key TEXT PRIMARY KEY,
          workspace_root TEXT NOT NULL DEFAULT '',
          goal TEXT NOT NULL DEFAULT '',
          truth_json TEXT NOT NULL DEFAULT '[]',
          verified_json TEXT NOT NULL DEFAULT '[]',
          dead_ends_json TEXT NOT NULL DEFAULT '[]',
          todos_json TEXT NOT NULL DEFAULT '[]',
          locked_entities_json TEXT NOT NULL DEFAULT '[]',
          ref_ids_json TEXT NOT NULL DEFAULT '[]',
          last_driver TEXT NOT NULL DEFAULT '',
          last_model TEXT NOT NULL DEFAULT '',
          last_thread_id TEXT NOT NULL DEFAULT '',
          dead_ends_meta_json TEXT NOT NULL DEFAULT '{}',
          workspace_hash TEXT NOT NULL DEFAULT '',
          environment_id TEXT NOT NULL DEFAULT 'local',
          branch TEXT NOT NULL DEFAULT '',
          fact_sources_json TEXT NOT NULL DEFAULT '{}',
          updated_at TEXT NOT NULL
        );
      `);
      for (const ddl of [
        "ALTER TABLE ccr_blobs ADD COLUMN last_accessed_at TEXT NOT NULL DEFAULT '';",
        "ALTER TABLE ccr_blobs ADD COLUMN raw_gz BLOB DEFAULT NULL;",
        "ALTER TABLE ccr_blobs ADD COLUMN content_sha256 TEXT NOT NULL DEFAULT '';",
        "ALTER TABLE ccr_blobs ADD COLUMN fts_indexed INTEGER NOT NULL DEFAULT 0;",
        "ALTER TABLE project_memory ADD COLUMN dead_ends_meta_json TEXT NOT NULL DEFAULT '{}';",
        "ALTER TABLE project_memory ADD COLUMN workspace_hash TEXT NOT NULL DEFAULT '';",
        "ALTER TABLE project_memory ADD COLUMN environment_id TEXT NOT NULL DEFAULT 'local';",
        "ALTER TABLE project_memory ADD COLUMN branch TEXT NOT NULL DEFAULT '';",
        "ALTER TABLE project_memory ADD COLUMN fact_sources_json TEXT NOT NULL DEFAULT '{}';",
      ]) {
        try { db.exec(ddl); } catch (err) { _ccrIgnoreDupCol(err); }
      }
      db.exec(`
        CREATE INDEX IF NOT EXISTS idx_ccr_blobs_project_time ON ccr_blobs(project_key, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_ccr_blobs_sha ON ccr_blobs(project_key, thread_id, kind, content_sha256);
        CREATE INDEX IF NOT EXISTS idx_project_memory_ws_hash ON project_memory(workspace_hash, updated_at DESC);
        CREATE INDEX IF NOT EXISTS idx_project_memory_env_ws_hash ON project_memory(environment_id, workspace_hash, updated_at DESC);
      `);
      db.exec(`PRAGMA user_version = ${CCR_SCHEMA_VERSION};`);
    }
    let hasFts = false;
    try {
      db.exec(`
        CREATE VIRTUAL TABLE IF NOT EXISTS ccr_fts USING fts5(
          ref_id UNINDEXED,
          project_key UNINDEXED,
          title,
          raw_text,
          tokenize='unicode61'
        );
      `);
      hasFts = true;
    } catch {
      hasFts = false;
    }
    chmodSqliteStrictSync(`${resolvedDb}-wal`);
    chmodSqliteStrictSync(`${resolvedDb}-shm`);
    return { db, hasFts, dbFile: resolvedDb };
  } catch (err) {
    try { db.close(); } catch {}
    throw err;
  }
}

export function withCcrStoreSync(dbFile, DatabaseSyncCtor, fn) {
  const store = openCcrStoreSync(dbFile, DatabaseSyncCtor);
  try {
    return fn(store);
  } finally {
    try { store.db.close(); } catch {}
  }
}

function _ccrComputeFairKeepSet(allRows, maxBlobs, baseFloor) {
  const keep = new Set();
  const distinctProjects = new Set();
  for (const r of allRows) distinctProjects.add(r.project_key || "");
  const effectiveFloor = Math.max(1, Math.min(baseFloor, Math.floor(maxBlobs / Math.max(1, distinctProjects.size))));
  const projCounts = new Map();
  for (const r of allRows) {
    const pk = r.project_key || "";
    const cnt = projCounts.get(pk) || 0;
    if (cnt < effectiveFloor) {
      keep.add(r.ref_id);
      projCounts.set(pk, cnt + 1);
      if (keep.size >= maxBlobs) break;
    }
  }
  if (keep.size < maxBlobs) {
    for (const r of allRows) {
      if (keep.has(r.ref_id)) continue;
      keep.add(r.ref_id);
      if (keep.size >= maxBlobs) break;
    }
  }
  return keep;
}

function _ccrScrubMemoryRefs(db, deletedIds) {
  if (!deletedIds || deletedIds.length === 0) return;
  const deletedSet = new Set(deletedIds);
  const memRows = db.prepare("SELECT project_key, ref_ids_json FROM project_memory").all();
  const updMem = db.prepare("UPDATE project_memory SET ref_ids_json = ? WHERE project_key = ?");
  for (const mr of memRows) {
    const refs = ccrSafeJsonArr(mr.ref_ids_json);
    const kept = refs.filter((r) => !deletedSet.has(r));
    if (kept.length !== refs.length) {
      updMem.run(JSON.stringify(kept), mr.project_key);
    }
  }
}

function _ccrSaveOneInsideTx(store, entry = {}) {
  const refId = `ccr-${Date.now().toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
  const projectKey = redactSecrets(String(entry.projectKey || "").trim()).slice(0, 128);
  const threadId = redactSecrets(String(entry.threadId || "").trim()).slice(0, 256);
  const kind = String(entry.kind || "command").trim().slice(0, 32);
  const title = redactSecrets(String(entry.title || "").trim()).slice(0, 140);
  const rawFull = redactSecrets(String(entry.rawText ?? ""));
  const declaredRawChars = Math.max(rawFull.length, Math.round(Number(entry.rawChars) || 0));
  const fullBytes = Buffer.byteLength(rawFull, "utf8");
  const declaredRawBytes = Math.max(fullBytes, Math.round(Number(entry.rawBytes) || 0));
  const rawText = ccrSliceUtf8Bytes(rawFull, CCR_MAX_BLOB_CHARS);
  const storedBytes = Buffer.byteLength(rawText, "utf8");
  const truncated = Boolean(entry.truncated) || storedBytes < declaredRawBytes || rawText.length < declaredRawChars;
  const contentSha = crypto.createHash("sha256").update(rawText).digest("hex");
  const createdAt = new Date().toISOString();

  // Exact content-SHA256 dedup BEFORE crushing so repeats skip redundant compression work.
  const dupBySha = store.db
    .prepare(
      `SELECT ref_id, crushed_text, crushed_chars
       FROM ccr_blobs
       WHERE project_key = ? AND thread_id = ? AND kind = ? AND title = ? AND content_sha256 = ?
       ORDER BY created_at DESC LIMIT 1`
    )
    .get(projectKey, threadId, kind, title, contentSha);
  if (dupBySha) {
    store.db.prepare("UPDATE ccr_blobs SET last_accessed_at = ? WHERE ref_id = ?").run(createdAt, dupBySha.ref_id);
    const dupCrushedChars = Number(dupBySha.crushed_chars) || 0;
    const dupText = String(dupBySha.crushed_text ?? "");
    return {
      ok: true,
      refId: dupBySha.ref_id,
      reused: true,
      title,
      rawChars: declaredRawChars,
      rawBytes: declaredRawBytes,
      storedChars: rawText.length,
      storedBytes,
      truncated,
      recoverableFull: !truncated,
      crushedChars: dupCrushedChars,
      savedChars: Math.max(0, declaredRawChars - dupCrushedChars),
      text: dupText,
      lockedEntities: [],
      crushed: { text: dupText, crushed: dupCrushedChars < declaredRawChars, rawChars: declaredRawChars, crushedChars: dupCrushedChars, savedChars: Math.max(0, declaredRawChars - dupCrushedChars), lockedEntities: [] },
    };
  }
  const crushed = smartCrushText(rawFull, { maxChars: entry.maxChars || 1200, refId });

  let ftsIndexed = 0;
  let dbRawText = rawText;
  let dbRawGz = null;
  if (store.hasFts) {
    try {
      store.db
        .prepare("INSERT INTO ccr_fts (ref_id, project_key, title, raw_text) VALUES (?, ?, ?, ?)")
        .run(refId, projectKey, title, rawText);
      ftsIndexed = 1;
    } catch {
      ftsIndexed = 0;
    }
  }
  // Gzip raw_text only when FTS5 insert SUCCEEDED; otherwise keep full raw_text so LIKE fallback remains lossless.
  if (ftsIndexed === 1 && rawText.length >= 1024) {
    try {
      const gz = zlib.gzipSync(Buffer.from(rawText, "utf8"), { level: 6 });
      if (gz.length < storedBytes) {
        dbRawGz = gz;
        dbRawText = ccrSliceUtf8Bytes(rawText, 512);
      }
    } catch {
      dbRawGz = null;
      dbRawText = rawText;
    }
  }
  store.db
    .prepare(
      `INSERT INTO ccr_blobs
       (ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, crushed_text, raw_chars, crushed_chars, content_sha256, fts_indexed, created_at, last_accessed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(refId, projectKey, threadId, kind, title, dbRawText, dbRawGz, crushed.text, declaredRawChars, crushed.crushedChars, contentSha, ftsIndexed, createdAt, createdAt);

  return {
    ok: true,
    refId,
    reused: false,
    title,
    rawChars: declaredRawChars,
    rawBytes: declaredRawBytes,
    storedChars: rawText.length,
    storedBytes,
    truncated,
    recoverableFull: !truncated,
    crushedChars: crushed.crushedChars,
    savedChars: crushed.savedChars,
    ftsIndexed: Boolean(ftsIndexed),
    text: crushed.text,
    lockedEntities: crushed.lockedEntities,
    crushed,
  };
}

function _ccrPruneLruInsideTx(store) {
  const allRows = store.db
    .prepare("SELECT ref_id, project_key FROM ccr_blobs ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC, rowid DESC")
    .all();
  if (allRows.length <= CCR_MAX_BLOBS) return [];
  const keep = _ccrComputeFairKeepSet(allRows, CCR_MAX_BLOBS, CCR_PROJECT_FLOOR);
  const delBlob = store.db.prepare("DELETE FROM ccr_blobs WHERE ref_id = ?");
  const delFts = store.hasFts ? store.db.prepare("DELETE FROM ccr_fts WHERE ref_id = ?") : null;
  const evicted = [];
  for (const r of allRows) {
    if (!keep.has(r.ref_id)) {
      delBlob.run(r.ref_id);
      if (delFts) delFts.run(r.ref_id);
      evicted.push(r.ref_id);
    }
  }
  if (evicted.length > 0) _ccrScrubMemoryRefs(store.db, evicted);
  return evicted;
}

export function saveCcrBlobTx(store, entry = {}) {
  store.db.exec("BEGIN IMMEDIATE");
  try {
    const res = _ccrSaveOneInsideTx(store, entry);
    _ccrPruneLruInsideTx(store);
    store.db.exec("COMMIT");
    return res;
  } catch (err) {
    try { store.db.exec("ROLLBACK"); } catch {}
    throw err;
  }
}

export function saveCcrBatchTx(store, entries = []) {
  if (!Array.isArray(entries) || entries.length === 0) return [];
  store.db.exec("BEGIN IMMEDIATE");
  try {
    const results = [];
    for (const entry of entries) {
      if (!entry || typeof entry.rawText !== "string" || entry.rawText.length < 600) continue;
      results.push(_ccrSaveOneInsideTx(store, entry));
    }
    _ccrPruneLruInsideTx(store);
    store.db.exec("COMMIT");
    return results;
  } catch (err) {
    try { store.db.exec("ROLLBACK"); } catch {}
    throw err;
  }
}

export function retrieveCcrBlobSync(store, params = {}) {
  const refId = typeof params?.refId === "string" ? params.refId.trim() : "";
  const query = typeof params?.query === "string" ? params.query.trim() : "";
  const projectKey = typeof params?.projectKey === "string" ? params.projectKey.trim() : "";
  const offset = Math.max(0, Math.round(Number(params?.offset) || 0));
  const limit = Math.max(200, Math.min(16000, Math.round(Number(params?.limit) || 4000)));
  const touchStmt = store.db.prepare("UPDATE ccr_blobs SET last_accessed_at = ? WHERE ref_id = ?");
  const touchNow = new Date().toISOString();

  if (refId) {
    const row = projectKey
      ? store.db
          .prepare("SELECT ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, raw_chars, crushed_chars, created_at FROM ccr_blobs WHERE ref_id = ? AND project_key = ?")
          .get(refId, projectKey)
      : store.db
          .prepare("SELECT ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, raw_chars, crushed_chars, created_at FROM ccr_blobs WHERE ref_id = ?")
          .get(refId);
    if (!row) return { ok: false, error: "not_found", refId, hits: [] };
    try { touchStmt.run(touchNow, row.ref_id); } catch {}
    const dec = decodeCcrRawTextDetailed(row);
    const text = dec.text;
    const slice = text.slice(offset, offset + limit);
    const rawChars = Number(row.raw_chars) || text.length;
    return {
      ok: true,
      mode: "ref",
      refId: row.ref_id,
      title: row.title,
      kind: row.kind,
      projectKey: sanitizeProjectKeyForOutput(row.project_key),
      rawChars,
      storedChars: text.length,
      truncated: rawChars > text.length || dec.corrupt,
      recoverableFull: rawChars <= text.length && !dec.corrupt,
      degraded: dec.degraded,
      corrupt: dec.corrupt,
      ...(dec.error ? { decodeError: dec.error } : {}),
      offset,
      nextOffset: offset + slice.length < text.length ? offset + slice.length : null,
      text: slice,
      hits: [],
    };
  }

  if (query) {
    const ftsQ = buildCcrFtsQuery(query);
    let rows = [];
    const seenIds = new Set();
    if (store.hasFts && ftsQ) {
      try {
        rows = projectKey
          ? store.db
              .prepare(
                `SELECT b.ref_id, b.project_key, b.kind, b.title, b.raw_chars, b.crushed_chars, b.created_at, b.last_accessed_at,
                        snippet(ccr_fts, 3, '[', ']', '...', 24) AS snippet
                 FROM ccr_fts
                 JOIN ccr_blobs b ON b.ref_id = ccr_fts.ref_id
                 WHERE ccr_fts MATCH ? AND b.project_key = ?
                 ORDER BY bm25(ccr_fts) LIMIT 6`
              )
              .all(ftsQ, projectKey)
          : store.db
              .prepare(
                `SELECT b.ref_id, b.project_key, b.kind, b.title, b.raw_chars, b.crushed_chars, b.created_at, b.last_accessed_at,
                        snippet(ccr_fts, 3, '[', ']', '...', 24) AS snippet
                 FROM ccr_fts
                 JOIN ccr_blobs b ON b.ref_id = ccr_fts.ref_id
                 WHERE ccr_fts MATCH ?
                 ORDER BY bm25(ccr_fts) LIMIT 6`
              )
              .all(ftsQ);
        for (const r of rows) seenIds.add(r.ref_id);
      } catch {
        rows = [];
      }
    }
    // Bounded gunzip substring fallback so queries past byte 512 (or identifier substrings) still hit gzipped blobs.
    if (rows.length < 6) {
      const qLower = query.slice(0, 120).toLowerCase();
      const candRows = projectKey
        ? store.db
            .prepare(
              `SELECT ref_id, project_key, kind, title, raw_text, raw_gz, raw_chars, crushed_chars, created_at, last_accessed_at
               FROM ccr_blobs
               WHERE project_key = ?
               ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 120`
            )
            .all(projectKey)
        : store.db
            .prepare(
              `SELECT ref_id, project_key, kind, title, raw_text, raw_gz, raw_chars, crushed_chars, created_at, last_accessed_at
               FROM ccr_blobs
               ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 120`
            )
            .all();
      for (const cr of candRows) {
        if (rows.length >= 6) break;
        if (seenIds.has(cr.ref_id)) continue;
        const titleStr = String(cr.title || "");
        const titleHit = titleStr.toLowerCase().includes(qLower);
        let fullHitIdx = -1;
        let dec = { text: "", degraded: false, corrupt: false };
        if (!titleHit) {
          dec = decodeCcrRawTextDetailed(cr);
          fullHitIdx = dec.text.toLowerCase().indexOf(qLower);
        }
        if (titleHit || fullHitIdx >= 0) {
          const snip = titleHit
            ? String(cr.raw_text || "").slice(0, 220)
            : dec.text.slice(Math.max(0, fullHitIdx - 60), fullHitIdx + 160);
          rows.push({
            ref_id: cr.ref_id,
            project_key: cr.project_key,
            kind: cr.kind,
            title: cr.title,
            raw_chars: cr.raw_chars,
            crushed_chars: cr.crushed_chars,
            created_at: cr.created_at,
            last_accessed_at: cr.last_accessed_at,
            snippet: snip,
            degraded: dec.degraded,
            corrupt: dec.corrupt,
          });
          seenIds.add(cr.ref_id);
        }
      }
    }
    for (const r of rows) {
      try { touchStmt.run(touchNow, r.ref_id); } catch {}
    }
    return {
      ok: true,
      mode: "search",
      query,
      hasFts: store.hasFts,
      hits: rows.map((r) => ({
        refId: r.ref_id,
        projectKey: sanitizeProjectKeyForOutput(r.project_key || ""),
        title: r.title,
        kind: r.kind,
        rawChars: r.raw_chars,
        crushedChars: r.crushed_chars,
        createdAt: r.created_at,
        lastAccessedAt: r.last_accessed_at || r.created_at || "",
        snippet: String(r.snippet || ""),
        ...(r.degraded ? { degraded: true } : {}),
        ...(r.corrupt ? { corrupt: true } : {}),
      })),
    };
  }

  const recent = projectKey
    ? store.db
        .prepare("SELECT ref_id, project_key, kind, title, raw_chars, crushed_chars, created_at, last_accessed_at FROM ccr_blobs WHERE project_key = ? ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 8")
        .all(projectKey)
    : store.db
        .prepare("SELECT ref_id, project_key, kind, title, raw_chars, crushed_chars, created_at, last_accessed_at FROM ccr_blobs ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 8")
        .all();
  return {
    ok: true,
    mode: "recent",
    hasFts: store.hasFts,
    hits: recent.map((r) => ({
      refId: r.ref_id,
      projectKey: sanitizeProjectKeyForOutput(r.project_key || ""),
      kind: r.kind,
      title: r.title,
      rawChars: r.raw_chars,
      crushedChars: r.crushed_chars,
      createdAt: r.created_at,
      lastAccessedAt: r.last_accessed_at || r.created_at || "",
    })),
  };
}

export function normalizeDeadEndMetaEntry(raw) {
  const pairs = [];
  const seen = new Set();
  const pushPair = (owner, sig) => {
    const o = String(owner || "").trim();
    const s = String(sig || "").trim();
    const k = `${o}\0${s}`;
    if (seen.has(k)) return;
    seen.add(k);
    pairs.push({ owner: o, sig: s });
  };
  if (typeof raw === "string") {
    if (raw.trim()) pushPair(raw, "");
    return { entries: pairs };
  }
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    if (Array.isArray(raw.entries)) {
      for (const e of raw.entries) {
        if (e && typeof e === "object") pushPair(e.owner, e.sig);
      }
      return { entries: pairs };
    }
    const owners = Array.isArray(raw.owners) ? [...new Set(raw.owners.map((x) => String(x || "").trim()).filter(Boolean))] : [];
    const sigs = Array.isArray(raw.sigs) ? [...new Set(raw.sigs.map((x) => String(x || "").trim()).filter(Boolean))] : [];
    if (owners.length && sigs.length) {
      for (const o of owners) {
        for (const s of sigs) pushPair(o, s);
      }
    } else if (owners.length) {
      for (const o of owners) pushPair(o, "");
    } else if (sigs.length) {
      for (const s of sigs) pushPair("", s);
    }
  }
  return { entries: pairs };
}

export function resolveVerifiedMemoryRowSync(db, initialKey, wsRawInput, envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const normWs = normalizeCcrWorkspacePath(wsRawInput);
  const wsHash = hashCcrNormalizedWs(normWs, e);
  if (wsHash) {
    const byHash =
      db
        .prepare("SELECT * FROM project_memory WHERE workspace_hash = ? AND COALESCE(NULLIF(environment_id, ''), 'local') = ? ORDER BY updated_at DESC LIMIT 1")
        .get(wsHash, e) || null;
    if (byHash) return { row: byHash, key: byHash.project_key, conflict: false };
    if (e === "local") {
      const legacyRows = db
        .prepare("SELECT * FROM project_memory WHERE workspace_hash = '' AND workspace_root != '' AND COALESCE(NULLIF(environment_id, ''), 'local') = 'local' ORDER BY updated_at DESC")
        .all();
      const legHit = legacyRows.find((r) => normalizeCcrWorkspacePath(r.workspace_root || "") === normWs) || null;
      if (legHit) return { row: legHit, key: legHit.project_key, conflict: false };
    }
    const cands = [...new Set([initialKey, makeScopedProjectKey(wsRawInput, "", "", e), makeFullHashProjectKey(wsRawInput, e)].filter(Boolean))];
    for (const ck of cands) {
      const occ = db.prepare("SELECT project_key FROM project_memory WHERE project_key = ?").get(ck) || null;
      if (!occ) return { row: null, key: ck, conflict: false };
    }
    return { row: null, key: "", conflict: true };
  }
  const byPk = initialKey
    ? db
        .prepare("SELECT * FROM project_memory WHERE project_key = ? AND COALESCE(NULLIF(environment_id, ''), 'local') = ?")
        .get(initialKey, e) || null
    : null;
  if (byPk) return { row: byPk, key: byPk.project_key, conflict: false };
  if (initialKey) {
    const occAny = db.prepare("SELECT project_key FROM project_memory WHERE project_key = ?").get(initialKey) || null;
    if (occAny) return { row: null, key: "", conflict: true };
  }
  return { row: null, key: initialKey || `${ccrEnvKeyPrefix(e)}default`, conflict: false };
}

export function upsertProjectMemoryTx(store, mem = {}) {
  const envId = normalizeCcrEnvId(mem.environmentId);
  const wsInput = String(mem.workspaceRoot ?? "").trim();
  if (wsInput.length > CCR_MAX_WS_ROOT_LEN) {
    return { ok: false, error: "workspace_root_too_long", projectKey: "" };
  }
  let inTx = false;
  try {
    const normWs = normalizeCcrWorkspacePath(wsInput);
    const wsHash = hashCcrNormalizedWs(normWs, envId);
    const displayWs = redactSecrets(wsInput);
    const ep = ccrEnvKeyPrefix(envId);
    const rawInitial = String(mem.projectKey || (normWs ? makeScopedProjectKey(wsInput, "", "", envId) : `${ep}default`)).trim();
    const initialKey = redactSecrets(envId !== "local" && !normWs && !rawInitial.startsWith(ep) ? `${ep}${rawInitial}` : rawInitial).slice(0, 128) || `${ep}default`;

    store.db.exec("BEGIN IMMEDIATE");
    inTx = true;
    const resolved = resolveVerifiedMemoryRowSync(store.db, initialKey, wsInput, envId);
    if (resolved.conflict || !resolved.key) {
      store.db.exec("ROLLBACK");
      inTx = false;
      return { ok: false, error: "project_key_conflict", projectKey: "" };
    }
    let projectKey = resolved.key;
    const existing = resolved.row;
    const oldProjectKey = existing ? String(existing.project_key || "") : "";
    let migratedFromKey = "";
    if (existing && oldProjectKey && redactSecrets(oldProjectKey) !== oldProjectKey) {
      const migCand = wsHash
        ? makeScopedProjectKey(wsInput || existing.workspace_root || "", "", "", envId)
        : sanitizeProjectKeyForOutput(oldProjectKey, "", envId);
      const migFull = wsHash ? makeFullHashProjectKey(wsInput || existing.workspace_root || "", envId) : "";
      for (const ck of [...new Set([migCand, migFull].filter((k) => k && k !== oldProjectKey))]) {
        const occMig = store.db.prepare("SELECT project_key FROM project_memory WHERE project_key = ?").get(ck) || null;
        if (!occMig) {
          projectKey = ck;
          migratedFromKey = oldProjectKey;
          break;
        }
      }
    }
    const lookupKey = existing ? oldProjectKey : projectKey;
    const preCheck = store.db.prepare("SELECT workspace_hash, workspace_root, environment_id FROM project_memory WHERE project_key = ?").get(lookupKey) || null;
    if (preCheck) {
      const rowEnv = normalizeCcrEnvId(preCheck.environment_id);
      if (rowEnv !== envId) {
        store.db.exec("ROLLBACK");
        inTx = false;
        return { ok: false, error: "project_key_conflict", projectKey: "" };
      }
      if (wsHash) {
        const ownedByHash = preCheck.workspace_hash && preCheck.workspace_hash === wsHash;
        const ownedByLegacy = envId === "local" && !preCheck.workspace_hash && Boolean(String(preCheck.workspace_root || "").trim()) && normalizeCcrWorkspacePath(preCheck.workspace_root) === normWs;
        if (!ownedByHash && !ownedByLegacy) {
          store.db.exec("ROLLBACK");
          inTx = false;
          return { ok: false, error: "project_key_conflict", projectKey: "" };
        }
      }
    }
    const mergeNewestFirst = (prev, next, max = 16) =>
      next !== undefined ? ccrCleanStrList([...next, ...prev], max) : prev;
    const workspaceRoot = displayWs || redactSecrets(String(existing?.workspace_root ?? ""));
    const finalWsHash = wsHash || String(existing?.workspace_hash || "");
    const goal = mem.goal !== undefined ? redactSecrets(String(mem.goal || "")).slice(0, 600) : existing?.goal || "";
    const truth = mergeNewestFirst(ccrSafeJsonArr(existing?.truth_json), mem.truth, 20);
    const verified = mergeNewestFirst(ccrSafeJsonArr(existing?.verified_json), mem.verified, 16);
    const incomingThreadId = redactSecrets(String(mem.threadId ?? "")).slice(0, 256);
    const existingThreadId = String(existing?.last_thread_id || "");
    const lastThreadId = incomingThreadId || existingThreadId;
    const prevDeadEnds = ccrSafeJsonArr(existing?.dead_ends_json);
    const prevMetaRaw = ccrSafeJsonObj(existing?.dead_ends_meta_json);
    const resolvedSet = Array.isArray(mem.resolvedCmds)
      ? new Set(mem.resolvedCmds.map((c) => String(c || "").trim()).filter(Boolean))
      : null;
    const resolvedSigSet = Array.isArray(mem.resolvedSigs)
      ? new Set(mem.resolvedSigs.map((c) => String(c || "").trim()).filter(Boolean))
      : null;
    const incomingDeadEndSigs = mem.deadEndSigs && typeof mem.deadEndSigs === "object" && !Array.isArray(mem.deadEndSigs)
      ? mem.deadEndSigs
      : {};
    let deadEnds = prevDeadEnds;
    let deadEndsMeta = {};
    if (mem.replaceDeadEnds === true && Array.isArray(mem.deadEnds)) {
      deadEnds = ccrCleanStrList(mem.deadEnds, 12);
      for (const d of deadEnds) {
        const sigs = Array.isArray(incomingDeadEndSigs[d]) ? [...new Set(incomingDeadEndSigs[d].map((x) => String(x || "").trim()).filter(Boolean))] : [];
        deadEndsMeta[d] = { entries: sigs.length ? sigs.map((sg) => ({ owner: incomingThreadId, sig: sg })) : incomingThreadId ? [{ owner: incomingThreadId, sig: "" }] : [] };
      }
    } else {
      const incomingList = Array.isArray(mem.deadEnds) ? ccrCleanStrList(mem.deadEnds, 12) : [];
      const incomingSet = new Set(incomingList);
      const metaMap = new Map();
      const addMetaEntry = (d, owner, sig) => {
        if (!metaMap.has(d)) metaMap.set(d, []);
        const arr = metaMap.get(d);
        const o = String(owner || "").trim();
        const sg = String(sig || "").trim();
        if (!arr.some((x) => x.owner === o && x.sig === sg)) arr.push({ owner: o, sig: sg });
      };
      for (const d of prevDeadEnds) {
        const stem = String(d || "").replace(/\s*\(exit\s+-?\d+\)\s*$/i, "").trim();
        const meta = Object.hasOwn(prevMetaRaw, d)
          ? normalizeDeadEndMetaEntry(prevMetaRaw[d])
          : { entries: existingThreadId ? [{ owner: existingThreadId, sig: "" }] : [] };
        const incomingSigsForD = Array.isArray(incomingDeadEndSigs[d])
          ? new Set(incomingDeadEndSigs[d].map((x) => String(x || "").trim()).filter(Boolean))
          : null;
        if (meta.entries.length === 0) {
          if (resolvedSet && resolvedSet.has(stem)) continue;
          metaMap.set(d, []);
          continue;
        }
        const surviving = meta.entries.filter((ent) => {
          if (ent.sig && resolvedSigSet && resolvedSigSet.has(ent.sig)) return false;
          if (!ent.sig && resolvedSet && resolvedSet.has(stem)) return false;
          if (Array.isArray(mem.deadEnds) && incomingThreadId && ent.owner === incomingThreadId) {
            if (!incomingSet.has(d)) return false;
            if (incomingSigsForD && incomingSigsForD.size > 0 && ent.sig && !incomingSigsForD.has(ent.sig)) return false;
          }
          return true;
        });
        if (surviving.length > 0) metaMap.set(d, surviving);
      }
      for (const d of incomingList) {
        const addSigs = Array.isArray(incomingDeadEndSigs[d])
          ? [...new Set(incomingDeadEndSigs[d].map((x) => String(x || "").trim()).filter(Boolean))]
          : [];
        if (!metaMap.has(d)) metaMap.set(d, []);
        if (addSigs.length > 0) {
          for (const sg of addSigs) addMetaEntry(d, incomingThreadId, sg);
        } else if (incomingThreadId) {
          addMetaEntry(d, incomingThreadId, "");
        }
      }
      const merged = [];
      for (const d of incomingList) {
        if (!merged.includes(d) && merged.length < 12) merged.push(d);
      }
      for (const d of prevDeadEnds) {
        if (!metaMap.has(d)) continue;
        if (!merged.includes(d) && merged.length < 12) merged.push(d);
      }
      deadEnds = merged;
      for (const d of deadEnds) deadEndsMeta[d] = { entries: metaMap.get(d) || [] };
    }
    const todos = mem.todos !== undefined ? ccrCleanStrList(mem.todos, 16) : ccrSafeJsonArr(existing?.todos_json);
    const lockedEntities = ccrCleanStrList(
      [
        ...(Array.isArray(mem.lockedEntities) ? mem.lockedEntities : []),
        ...extractLockedEntities(`${goal}\n${verified.join("\n")}\n${deadEnds.join("\n")}`, 10),
        ...ccrSafeJsonArr(existing?.locked_entities_json),
      ],
      20
    );
    const prevRefs = ccrSafeJsonArr(existing?.ref_ids_json);
    const nextRefs = Array.isArray(mem.refIds) ? ccrCleanStrList(mem.refIds, 16) : [];
    const blobCountRow = store.db.prepare("SELECT COUNT(*) AS cnt FROM ccr_blobs").get();
    const totalBlobs = Number(blobCountRow?.cnt) || 0;
    let alivePrevRefs = prevRefs;
    if (prevRefs.length > 0 && totalBlobs > 0) {
      const placeholders = prevRefs.map(() => "?").join(",");
      const found = store.db.prepare(`SELECT ref_id FROM ccr_blobs WHERE ref_id IN (${placeholders})`).all(...prevRefs);
      const aliveSet = new Set(found.map((r) => r.ref_id));
      alivePrevRefs = prevRefs.filter((r) => aliveSet.has(r));
    }
    const refIds = mem.refIds !== undefined ? ccrCleanStrList([...nextRefs, ...alivePrevRefs], 16) : alivePrevRefs;
    const lastDriver = redactSecrets(String(mem.driver ?? existing?.last_driver ?? "")).slice(0, 64);
    const lastModel = redactSecrets(String(mem.model ?? existing?.last_model ?? "")).slice(0, 128);
    const branch = redactSecrets(String(mem.branch ?? existing?.branch ?? "")).slice(0, 120);
    const updatedAt = new Date().toISOString();

    // Track per-fact branch & timestamp provenance so branch switches do not mix historical facts silently.
    const prevSources = ccrSafeJsonObj(existing?.fact_sources_json);
    const nextSources = { ...prevSources };
    const srcBranch = redactSecrets(String(mem.branch || "")).slice(0, 120);
    const stampFacts = (list, prevList) => {
      if (!Array.isArray(list)) return;
      const pSet = new Set(prevList || []);
      for (const f of list) {
        if (!nextSources[f] || !pSet.has(f)) {
          nextSources[f] = { branch: srcBranch || branch, updatedAt, threadId: incomingThreadId };
        }
      }
    };
    if (Array.isArray(mem.verified)) stampFacts(ccrCleanStrList(mem.verified, 16), ccrSafeJsonArr(existing?.verified_json));
    if (Array.isArray(mem.deadEnds)) stampFacts(ccrCleanStrList(mem.deadEnds, 12), prevDeadEnds);
    if (Array.isArray(mem.truth)) stampFacts(ccrCleanStrList(mem.truth, 20), ccrSafeJsonArr(existing?.truth_json));
    const aliveFacts = new Set([...truth, ...verified, ...deadEnds]);
    for (const k of Object.keys(nextSources)) {
      if (!aliveFacts.has(k)) delete nextSources[k];
    }

    let writeRes;
    if (!existing) {
      writeRes = store.db
        .prepare(
          `INSERT INTO project_memory
           (project_key, workspace_root, goal, truth_json, verified_json, dead_ends_json, todos_json, locked_entities_json, ref_ids_json, last_driver, last_model, last_thread_id, dead_ends_meta_json, workspace_hash, environment_id, branch, fact_sources_json, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(project_key) DO NOTHING`
        )
        .run(
          projectKey, workspaceRoot, goal,
          JSON.stringify(truth), JSON.stringify(verified), JSON.stringify(deadEnds),
          JSON.stringify(todos), JSON.stringify(lockedEntities), JSON.stringify(refIds),
          lastDriver, lastModel, lastThreadId, JSON.stringify(deadEndsMeta),
          finalWsHash, envId, branch, JSON.stringify(nextSources), updatedAt
        );
    } else if (wsHash) {
      writeRes = store.db
        .prepare(
          `UPDATE project_memory SET
             project_key=?, workspace_root=?, goal=?, truth_json=?, verified_json=?, dead_ends_json=?, todos_json=?,
             locked_entities_json=?, ref_ids_json=?, last_driver=?, last_model=?, last_thread_id=?,
             dead_ends_meta_json=?, workspace_hash=?, environment_id=?, branch=?, fact_sources_json=?, updated_at=?
           WHERE project_key=?
             AND COALESCE(NULLIF(environment_id, ''), 'local') = ?
             AND (workspace_hash = ? OR (? = 'local' AND workspace_hash = '' AND workspace_root != '' AND workspace_root = ?))`
        )
        .run(
          projectKey, workspaceRoot, goal,
          JSON.stringify(truth), JSON.stringify(verified), JSON.stringify(deadEnds),
          JSON.stringify(todos), JSON.stringify(lockedEntities), JSON.stringify(refIds),
          lastDriver, lastModel, lastThreadId, JSON.stringify(deadEndsMeta),
          finalWsHash, envId, branch, JSON.stringify(nextSources), updatedAt,
          oldProjectKey, envId, wsHash, envId, String(existing.workspace_root || "")
        );
    } else {
      writeRes = store.db
        .prepare(
          `UPDATE project_memory SET
             project_key=?, workspace_root=?, goal=?, truth_json=?, verified_json=?, dead_ends_json=?, todos_json=?,
             locked_entities_json=?, ref_ids_json=?, last_driver=?, last_model=?, last_thread_id=?,
             dead_ends_meta_json=?, workspace_hash=?, environment_id=?, branch=?, fact_sources_json=?, updated_at=?
           WHERE project_key=?
             AND COALESCE(NULLIF(environment_id, ''), 'local') = ?`
        )
        .run(
          projectKey, workspaceRoot, goal,
          JSON.stringify(truth), JSON.stringify(verified), JSON.stringify(deadEnds),
          JSON.stringify(todos), JSON.stringify(lockedEntities), JSON.stringify(refIds),
          lastDriver, lastModel, lastThreadId, JSON.stringify(deadEndsMeta),
          finalWsHash, envId, branch, JSON.stringify(nextSources), updatedAt,
          oldProjectKey, envId
        );
    }
    if (Number(writeRes?.changes) !== 1) {
      store.db.exec("ROLLBACK");
      inTx = false;
      return { ok: false, error: "project_key_conflict", projectKey: "" };
    }
    if (migratedFromKey && projectKey !== migratedFromKey) {
      store.db.prepare("UPDATE ccr_blobs SET project_key = ? WHERE project_key = ?").run(projectKey, migratedFromKey);
      if (store.hasFts) {
        store.db.prepare("UPDATE ccr_fts SET project_key = ? WHERE project_key = ?").run(projectKey, migratedFromKey);
      }
    }
    store.db.exec("COMMIT");
    inTx = false;
    const safeOutKey = sanitizeProjectKeyForOutput(projectKey, wsInput || workspaceRoot, envId);
    return { ok: true, projectKey: safeOutKey, environmentId: envId, updatedAt, lockedEntities, refIds, factSources: nextSources };
  } catch (err) {
    if (inTx) {
      try { store.db.exec("ROLLBACK"); } catch {}
    }
    throw err;
  }
}

export function readProjectMemorySync(store, projectKey, workspaceRoot = "", envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const wsInput = String(workspaceRoot || "");
  if (wsInput.length > CCR_MAX_WS_ROOT_LEN) {
    return { ok: false, error: "workspace_root_too_long", projectKey: "", memory: null };
  }
  const ws = wsInput.trim();
  const normWs = normalizeCcrWorkspacePath(ws);
  const ep = ccrEnvKeyPrefix(e);
  const rawPk = String(projectKey || "").trim();
  const pk = (e !== "local" && !normWs && rawPk && !rawPk.startsWith(ep) ? `${ep}${rawPk}` : rawPk).slice(0, 128);
  if (!pk && !ws) return { ok: true, projectKey: "", memory: null };
  const resolved = resolveVerifiedMemoryRowSync(store.db, pk, ws, e);
  const row = resolved.row;
  if (!row) {
    const fbKey = sanitizeProjectKeyForOutput(resolved.key || (normWs ? makeScopedProjectKey(ws, "", "", e) : pk || `${ccrEnvKeyPrefix(e)}default`), ws, e);
    return { ok: true, projectKey: fbKey, memory: null };
  }
  const safePk = sanitizeProjectKeyForOutput(row.project_key, ws || row.workspace_root || "", e);
  const safeWs = redactSecrets(String(row.workspace_root || ""));
  return {
    ok: true,
    projectKey: safePk,
    memory: {
      projectKey: safePk,
      environmentId: normalizeCcrEnvId(row.environment_id),
      workspaceRoot: safeWs,
      goal: row.goal,
      truth: ccrSafeJsonArr(row.truth_json),
      verified: ccrSafeJsonArr(row.verified_json),
      deadEnds: ccrSafeJsonArr(row.dead_ends_json),
      todos: ccrSafeJsonArr(row.todos_json),
      lockedEntities: ccrSafeJsonArr(row.locked_entities_json),
      refIds: ccrSafeJsonArr(row.ref_ids_json),
      lastDriver: row.last_driver,
      lastModel: row.last_model,
      lastThreadId: row.last_thread_id,
      branch: String(row.branch || ""),
      factSources: ccrSafeJsonObj(row.fact_sources_json),
      updatedAt: row.updated_at,
    },
  };
}

export function readCcrStatsSync(store, projectKey = "") {
  const pk = String(projectKey || "").trim().slice(0, 128);
  const totals = store.db
    .prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(raw_chars), 0) AS raw_sum, COALESCE(SUM(crushed_chars), 0) AS crushed_sum FROM ccr_blobs")
    .get();
  const memCnt = store.db.prepare("SELECT COUNT(*) AS cnt FROM project_memory").get();
  const projRows = store.db
    .prepare(
      `SELECT project_key, COUNT(*) AS cnt
       FROM ccr_blobs
       WHERE project_key != ''
       GROUP BY project_key
       ORDER BY MAX(COALESCE(NULLIF(last_accessed_at, ''), created_at)) DESC
       LIMIT 20`
    )
    .all();
  const filteredTotals = pk
    ? store.db
        .prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(raw_chars), 0) AS raw_sum, COALESCE(SUM(crushed_chars), 0) AS crushed_sum FROM ccr_blobs WHERE project_key = ?")
        .get(pk)
    : totals;
  const recent = pk
    ? store.db
        .prepare("SELECT ref_id, project_key, kind, title, raw_chars, crushed_chars, created_at, last_accessed_at FROM ccr_blobs WHERE project_key = ? ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 8")
        .all(pk)
    : store.db
        .prepare("SELECT ref_id, project_key, kind, title, raw_chars, crushed_chars, created_at, last_accessed_at FROM ccr_blobs ORDER BY COALESCE(NULLIF(last_accessed_at, ''), created_at) DESC, created_at DESC LIMIT 8")
        .all();
  const totalRawChars = Math.max(0, Number(totals?.raw_sum) || 0);
  const totalCrushedChars = Math.max(0, Number(totals?.crushed_sum) || 0);
  const totalSavedChars = Math.max(0, totalRawChars - totalCrushedChars);
  const totalSavedTokens = Math.round(totalSavedChars / 3.8);
  const filteredSavedChars = Math.max(0, (Number(filteredTotals?.raw_sum) || 0) - (Number(filteredTotals?.crushed_sum) || 0));
  const filteredSavedTokens = pk ? Math.round(filteredSavedChars / 3.8) : totalSavedTokens;
  return {
    ok: true,
    hasFts: store.hasFts,
    projectKey: sanitizeProjectKeyForOutput(pk),
    totalBlobs: Number(totals?.cnt) || 0,
    totalRawChars,
    totalCrushedChars,
    totalSavedChars,
    totalSavedTokens,
    filteredBlobs: pk ? (Number(filteredTotals?.cnt) || 0) : (Number(totals?.cnt) || 0),
    filteredSavedTokens,
    projects: projRows.map((r) => ({ projectKey: sanitizeProjectKeyForOutput(r.project_key), count: Number(r.cnt) || 0 })),
    projectMemories: Number(memCnt?.cnt) || 0,
    recentRefs: recent.map((r) => ({
      refId: r.ref_id,
      projectKey: sanitizeProjectKeyForOutput(r.project_key || ""),
      kind: r.kind,
      title: r.title,
      rawChars: r.raw_chars,
      crushedChars: r.crushed_chars,
      createdAt: r.created_at,
      lastAccessedAt: r.last_accessed_at || r.created_at || "",
    })),
  };
}

export function pruneCcrBlobsTx(store, opts = {}) {
  const projectKey = String(opts?.projectKey || "").trim().slice(0, 128);
  const deleteRefId = typeof opts?.deleteRefId === "string" ? opts.deleteRefId.trim() : "";
  if (opts?.mode !== undefined && typeof opts.mode !== "string") {
    return { ok: false, error: "invalid_prune_mode", deletedCount: 0, stats: null };
  }
  const mode = opts?.mode === undefined ? "age" : opts.mode.trim().toLowerCase();
  let deletedIds = [];

  if (!deleteRefId && mode !== "all") {
    if (mode !== "age" && mode !== "stale") {
      return { ok: false, error: "invalid_prune_mode", deletedCount: 0, stats: null };
    }
    const rawVal = opts?.maxAgeDays;
    if (rawVal === null || rawVal === "" || typeof rawVal === "boolean") {
      return { ok: false, error: "invalid_max_age_days", deletedCount: 0, stats: null };
    }
    const n = rawVal === undefined ? 7 : Number(rawVal);
    if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 3650) {
      return { ok: false, error: "invalid_max_age_days", deletedCount: 0, stats: null };
    }
  }

  store.db.exec("BEGIN IMMEDIATE");
  try {
    if (deleteRefId) {
      const exists = projectKey
        ? store.db.prepare("SELECT ref_id FROM ccr_blobs WHERE ref_id = ? AND project_key = ?").get(deleteRefId, projectKey)
        : store.db.prepare("SELECT ref_id FROM ccr_blobs WHERE ref_id = ?").get(deleteRefId);
      if (exists) deletedIds = [exists.ref_id];
    } else if (mode === "all") {
      const rows = projectKey
        ? store.db.prepare("SELECT ref_id FROM ccr_blobs WHERE project_key = ?").all(projectKey)
        : store.db.prepare("SELECT ref_id FROM ccr_blobs").all();
      deletedIds = rows.map((r) => r.ref_id).filter(Boolean);
    } else {
      const ageDays = opts?.maxAgeDays === undefined ? 7 : Number(opts.maxAgeDays);
      const cutoffIso = new Date(Date.now() - ageDays * 86400000).toISOString();
      const rows = projectKey
        ? store.db
            .prepare("SELECT ref_id FROM ccr_blobs WHERE project_key = ? AND COALESCE(NULLIF(last_accessed_at, ''), created_at) < ?")
            .all(projectKey, cutoffIso)
        : store.db
            .prepare("SELECT ref_id FROM ccr_blobs WHERE COALESCE(NULLIF(last_accessed_at, ''), created_at) < ?")
            .all(cutoffIso);
      deletedIds = rows.map((r) => r.ref_id).filter(Boolean);
    }
    if (deletedIds.length > 0) {
      const delBlob = store.db.prepare("DELETE FROM ccr_blobs WHERE ref_id = ?");
      const delFts = store.hasFts ? store.db.prepare("DELETE FROM ccr_fts WHERE ref_id = ?") : null;
      for (const id of deletedIds) {
        delBlob.run(id);
        if (delFts) delFts.run(id);
      }
      _ccrScrubMemoryRefs(store.db, deletedIds);
    }
    store.db.exec("COMMIT");
  } catch (err) {
    try { store.db.exec("ROLLBACK"); } catch {}
    throw err;
  }
  const stats = readCcrStatsSync(store, projectKey);
  return { ok: true, deletedCount: deletedIds.length, stats };
}

const PMEM_MUTABLE_FIELDS = Object.freeze({
  verified: "verified_json",
  deadEnds: "dead_ends_json",
  todos: "todos_json",
  lockedEntities: "locked_entities_json",
});

export function mutateProjectMemoryTx(store, opts = {}) {
  const action = typeof opts?.action === "string" ? opts.action.trim().toLowerCase() : "";
  if (action !== "clear" && action !== "remove_item") {
    return { ok: false, error: "invalid_memory_action", memory: null };
  }
  const field = typeof opts?.field === "string" ? opts.field.trim() : "";
  const value = typeof opts?.value === "string" ? opts.value : "";
  if (action === "remove_item") {
    if (!Object.prototype.hasOwnProperty.call(PMEM_MUTABLE_FIELDS, field) || !value.trim() || value.length > 512) {
      return { ok: false, error: "invalid_memory_field_or_value", memory: null };
    }
  }
  const envId = normalizeCcrEnvId(opts?.environmentId);
  const wsInput = String(opts?.workspaceRoot || "");
  if (wsInput.length > CCR_MAX_WS_ROOT_LEN) {
    return { ok: false, error: "workspace_root_too_long", projectKey: "", memory: null };
  }
  const ws = wsInput.trim();
  const normWs = normalizeCcrWorkspacePath(ws);
  const ep = ccrEnvKeyPrefix(envId);
  const rawPk = String(opts?.projectKey || "").trim();
  const pk = (envId !== "local" && !normWs && rawPk && !rawPk.startsWith(ep) ? `${ep}${rawPk}` : rawPk).slice(0, 128);
  if (!pk && !ws) {
    return { ok: true, cleared: false, removed: false, projectKey: "", memory: null };
  }

  let inTx = false;
  try {
    store.db.exec("BEGIN IMMEDIATE");
    inTx = true;
    const resolved = resolveVerifiedMemoryRowSync(store.db, pk, ws, envId);
    const existing = resolved.row;
    if (!existing) {
      store.db.exec("COMMIT");
      inTx = false;
      const fbKey = sanitizeProjectKeyForOutput(resolved.key || (normWs ? makeScopedProjectKey(ws, "", "", envId) : pk || `${ep}default`), ws, envId);
      return { ok: true, cleared: false, removed: false, projectKey: fbKey, memory: null };
    }
    const rowPk = String(existing.project_key || "");
    const safePk = sanitizeProjectKeyForOutput(rowPk, ws || existing.workspace_root || "", envId);
    if (action === "clear") {
      store.db.prepare("DELETE FROM project_memory WHERE project_key = ?").run(rowPk);
      store.db.exec("COMMIT");
      inTx = false;
      return { ok: true, cleared: true, projectKey: safePk, memory: null };
    }
    const col = PMEM_MUTABLE_FIELDS[field];
    const curArr = ccrSafeJsonArr(existing[col]);
    const targetVal = value.trim();
    const nextArr = curArr.filter((item) => item !== value && item.trim() !== targetVal);
    const removed = nextArr.length !== curArr.length;
    if (!removed) {
      store.db.exec("COMMIT");
      inTx = false;
      return {
        ok: true,
        removed: false,
        projectKey: safePk,
        memory: readProjectMemorySync(store, rowPk, ws || existing.workspace_root || "", envId).memory,
      };
    }
    const updatedAt = new Date().toISOString();
    const nextSources = ccrSafeJsonObj(existing.fact_sources_json);
    for (const oldItem of curArr) {
      if (oldItem === value || oldItem.trim() === targetVal) {
        delete nextSources[oldItem];
      }
    }
    delete nextSources[value];
    delete nextSources[targetVal];
    if (field === "deadEnds") {
      const nextMeta = ccrSafeJsonObj(existing.dead_ends_meta_json);
      for (const oldItem of curArr) {
        if (oldItem === value || oldItem.trim() === targetVal) {
          delete nextMeta[oldItem];
        }
      }
      delete nextMeta[value];
      delete nextMeta[targetVal];
      store.db
        .prepare(`UPDATE project_memory SET ${col}=?, dead_ends_meta_json=?, fact_sources_json=?, updated_at=? WHERE project_key=?`)
        .run(JSON.stringify(nextArr), JSON.stringify(nextMeta), JSON.stringify(nextSources), updatedAt, rowPk);
    } else {
      store.db
        .prepare(`UPDATE project_memory SET ${col}=?, fact_sources_json=?, updated_at=? WHERE project_key=?`)
        .run(JSON.stringify(nextArr), JSON.stringify(nextSources), updatedAt, rowPk);
    }
    store.db.exec("COMMIT");
    inTx = false;
    return {
      ok: true,
      removed: true,
      projectKey: safePk,
      memory: readProjectMemorySync(store, rowPk, ws || existing.workspace_root || "", envId).memory,
    };
  } catch (err) {
    if (inTx) {
      try { store.db.exec("ROLLBACK"); } catch {}
    }
    throw err;
  }
}
export function readCcrHomeSummaryReadOnly(dbFile, DatabaseSync, trustRoot = "", projectKey = "") {
  const empty = {
    ok: true,
    missing: true,
    totalBlobs: 0,
    totalRawChars: 0,
    totalCrushedChars: 0,
    totalSavedChars: 0,
    totalSavedTokens: 0,
    savedPct: 0,
    dbBytes: 0,
    projectMemories: 0,
  };
  if (!dbFile || typeof dbFile !== "string" || !fs.existsSync(dbFile)) return empty;
  if (typeof DatabaseSync !== "function") {
    return { ...empty, ok: false, missing: false, error: "sqlite_unavailable" };
  }
  const cleanPk = typeof projectKey === "string" ? projectKey.trim().slice(0, 128) : "";
  const rootDir = trustRoot && typeof trustRoot === "string" ? trustRoot : path.dirname(dbFile);
  let dbBytes = 0;
  try {
    assertSafeSqliteFilesSync(rootDir, dbFile);
    const st = fs.lstatSync(dbFile);
    if (!st.isFile()) return { ...empty, ok: false, missing: false, error: "unsafe_db_path" };
    dbBytes = Number(st.size) || 0;
  } catch {
    return { ...empty, ok: false, missing: false, error: "unsafe_db_path" };
  }
  let db = null;
  try {
    const hasLiveWal = fs.existsSync(`${dbFile}-wal`) && fs.existsSync(`${dbFile}-shm`);
    const target = hasLiveWal ? dbFile : `${pathToFileURL(dbFile).href}?mode=ro&immutable=1`;
    db = new DatabaseSync(target, { readOnly: true });
    db.exec("PRAGMA query_only = ON;");
    db.exec("PRAGMA busy_timeout = 500;");
    const tblRows = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('ccr_blobs', 'project_memory')")
      .all();
    const tables = new Set(tblRows.map((r) => String(r?.name || "")));
    let totalBlobs = 0;
    let totalRawChars = 0;
    let totalCrushedChars = 0;
    let projectMemories = 0;
    if (tables.has("ccr_blobs")) {
      const totals = cleanPk
        ? db
            .prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(raw_chars), 0) AS raw_sum, COALESCE(SUM(crushed_chars), 0) AS crushed_sum FROM ccr_blobs WHERE project_key = ?")
            .get(cleanPk)
        : db
            .prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(raw_chars), 0) AS raw_sum, COALESCE(SUM(crushed_chars), 0) AS crushed_sum FROM ccr_blobs")
            .get();
      totalBlobs = Math.max(0, Number(totals?.cnt) || 0);
      totalRawChars = Math.max(0, Number(totals?.raw_sum) || 0);
      totalCrushedChars = Math.max(0, Number(totals?.crushed_sum) || 0);
    }
    if (tables.has("project_memory")) {
      const memCnt = cleanPk
        ? db.prepare("SELECT COUNT(*) AS cnt FROM project_memory WHERE project_key = ?").get(cleanPk)
        : db.prepare("SELECT COUNT(*) AS cnt FROM project_memory").get();
      projectMemories = Math.max(0, Number(memCnt?.cnt) || 0);
    }
    const totalSavedChars = Math.max(0, totalRawChars - totalCrushedChars);
    const totalSavedTokens = Math.round(totalSavedChars / 3.8);
    const savedPct = totalRawChars > 0 ? Math.min(100, Math.max(0, Math.round((totalSavedChars / totalRawChars) * 100))) : 0;
    return {
      ok: true,
      missing: false,
      totalBlobs,
      totalRawChars,
      totalCrushedChars,
      totalSavedChars,
      totalSavedTokens,
      savedPct,
      dbBytes,
      projectMemories,
    };
  } catch {
    return { ...empty, ok: false, missing: false, dbBytes, error: "ccr_read_failed" };
  } finally {
    try { if (db && typeof db.close === "function") db.close(); } catch {}
  }
}
// <<< PRISM_STORAGE_EXPORT_END

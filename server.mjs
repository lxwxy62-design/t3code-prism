// Read-only background system radar & thread telemetry for T3 Prism v0.15.0 (apiVersion 11, entries.server).
// On-demand ONLY: zero background timers, zero mutations, zero message text or secret reads.
// MCP config exposes ONLY server names and enabled flags — never env, headers, args, or commands.
import { execFile } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";

const execFileAsync = promisify(execFile);
const MAX_ROOTS = 20;
const GIT_TIMEOUT_MS = 3000;
const TELEMETRY_TTL_MS = 8000;
const TELEMETRY_CACHE_MAX = 64;
const ROOTS_TTL_MS = 15000;
const WORKER_REQ_TIMEOUT_MS = 5000;
const WORKER_IDLE_MS = 60000;

export const TELEMETRY_QUERIES = {
  turns: `
    SELECT
      t.ordinal,
      t.provider_turn_id,
      t.started_at,
      t.completed_at,
      json_extract(t.payload_json, '$.model') AS model,
      json_extract(t.payload_json, '$.tokenUsage.usedTokens') AS tu_used,
      json_extract(t.payload_json, '$.tokenUsage.maxTokens') AS tu_max,
      json_extract(t.payload_json, '$.tokenUsage.inputTokens') AS tu_in,
      json_extract(t.payload_json, '$.tokenUsage.cachedInputTokens') AS tu_cached,
      json_extract(t.payload_json, '$.tokenUsage.outputTokens') AS tu_out,
      json_extract(t.payload_json, '$.turnTokenUsage.inputTokens') AS ttu_in,
      json_extract(t.payload_json, '$.turnTokenUsage.cachedInputTokens') AS ttu_cached,
      json_extract(t.payload_json, '$.turnTokenUsage.outputTokens') AS ttu_out,
      json_extract(t.payload_json, '$.turnTokenUsage.reasoningTokens') AS ttu_reason
    FROM orchestration_v2_projection_provider_turns t
    WHERE t.thread_id = ? AND t.status = 'completed'
    ORDER BY t.ordinal DESC
    LIMIT 30
  `,
  messages: `
    SELECT
      m.created_at,
      (julianday(m.updated_at) - julianday(m.created_at)) * 86400.0 AS dur_sec,
      COALESCE(length(json_extract(m.payload_json, '$.text')), 0) AS chars,
      COALESCE(length(CAST(json_extract(m.payload_json, '$.text') AS BLOB)), 0) AS bytes
    FROM orchestration_v2_projection_messages m
    WHERE m.thread_id = ? AND m.role = 'assistant' AND m.created_at >= ?
  `,
  turnItems: `
    SELECT ti.provider_turn_id, COUNT(*) AS cnt
    FROM orchestration_v2_projection_turn_items ti
    WHERE ti.thread_id = ?
      AND ti.type NOT IN ('assistant_message', 'reasoning')
      AND ti.provider_turn_id IS NOT NULL
    GROUP BY ti.provider_turn_id
  `,
};

function buildTelemetryPayload(threadId, turnRows, msgRows, toolCountRows) {
  const toolCountMap = new Map();
  for (const tc of toolCountRows) {
    if (tc && tc.provider_turn_id) toolCountMap.set(tc.provider_turn_id, Number(tc.cnt) || 0);
  }
  const rows = turnRows.map((tr) => {
    const startAt = typeof tr?.started_at === "string" ? tr.started_at : "";
    const endAt = typeof tr?.completed_at === "string" ? tr.completed_at : null;
    let firstAsstAt = null;
    let asstStreamSec = 0;
    let asstChars = 0;
    let asstBytes = 0;
    if (startAt) {
      for (const m of msgRows) {
        const cat = typeof m?.created_at === "string" ? m.created_at : "";
        if (!cat || cat < startAt) continue;
        if (endAt !== null && cat > endAt) continue;
        if (firstAsstAt === null || cat < firstAsstAt) firstAsstAt = cat;
        const dur = typeof m?.dur_sec === "number" && Number.isFinite(m.dur_sec) ? m.dur_sec : 0;
        const chars = typeof m?.chars === "number" && Number.isFinite(m.chars) ? m.chars : 0;
        const bytes = typeof m?.bytes === "number" && Number.isFinite(m.bytes) ? m.bytes : 0;
        if (dur >= 0.25 && chars >= 40 && !(dur > 30 && chars < 300)) {
          asstStreamSec += dur;
          asstChars += chars;
          asstBytes += bytes;
        }
      }
    }
    return {
      ...tr,
      first_asst_at: firstAsstAt,
      asst_stream_sec: asstStreamSec,
      asst_chars: asstChars,
      asst_bytes: asstBytes,
      tool_items: tr?.provider_turn_id ? (toolCountMap.get(tr.provider_turn_id) ?? 0) : 0,
    };
  });
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const turns = [];
  const historyPoints = [];
  let latestOrdinal = 0;
  let latestCacheHitPct = null;
  let latestSingleReplyOutTokens = 0;
  let latestModel = "";
  let hasExactWindowUsage = false;

  for (const r of rows) {
    const ordinal = num(r?.ordinal) ?? 0;
    if (ordinal > latestOrdinal) latestOrdinal = ordinal;
    const model = typeof r?.model === "string" ? r.model.trim().slice(0, 80) : "";
    if (model) latestModel = model;

    const tuUsed = num(r?.tu_used);
    const tuMax = num(r?.tu_max);
    const tuIn = num(r?.tu_in);
    const tuCached = num(r?.tu_cached);
    const tuOut = num(r?.tu_out);
    const ttuIn = num(r?.ttu_in);
    const ttuCached = num(r?.ttu_cached);
    const ttuOut = num(r?.ttu_out);
    const ttuReason = num(r?.ttu_reason) ?? 0;
    const toolItems = Math.max(0, Math.round(num(r?.tool_items) ?? 0));
    const streamSec = Math.max(0, num(r?.asst_stream_sec) ?? 0);
    const chars = Math.max(0, Math.round(num(r?.asst_chars) ?? 0));
    const bytes = Math.max(chars, Math.round(num(r?.asst_bytes) ?? chars));

    let inputTokens = null;
    let cachedInputTokens = null;
    if (ttuIn !== null && ttuIn > 0) {
      inputTokens = Math.round(ttuIn);
      cachedInputTokens = ttuCached !== null && ttuCached >= 0 ? Math.min(inputTokens, Math.round(ttuCached)) : 0;
    } else if (tuIn !== null && tuIn > 0) {
      inputTokens = Math.round(tuIn);
      cachedInputTokens = tuCached !== null && tuCached >= 0 ? Math.min(inputTokens, Math.round(tuCached)) : 0;
    }

    const cacheHitPct =
      inputTokens !== null && inputTokens > 0 && cachedInputTokens !== null
        ? Math.round(Math.min(100, Math.max(0, (cachedInputTokens / inputTokens) * 100)))
        : null;
    if (cacheHitPct !== null) latestCacheHitPct = cacheHitPct;

    const cjkEst = chars > 0 ? Math.max(0, Math.min(chars, Math.round((bytes - chars) / 2))) : 0;
    const asciiEst = Math.max(0, chars - cjkEst);
    const visibleEstTokens = chars > 0 ? Math.ceil(cjkEst * 1.15 + asciiEst / 3.6) : 0;

    let outTokens = null;
    let genSec = null;
    if (toolItems <= 2 && streamSec >= 0.4) {
      const candOut =
        tuOut !== null && tuOut > 0
          ? Math.round(tuOut)
          : ttuOut !== null && ttuOut > 0
          ? Math.max(1, Math.round(ttuOut - ttuReason))
          : visibleEstTokens;
      if (candOut > 0) {
        outTokens = candOut;
        genSec = Number(streamSec.toFixed(2));
      }
    } else if (toolItems > 2 && streamSec >= 0.5 && visibleEstTokens >= 40) {
      outTokens = visibleEstTokens;
      genSec = Number(streamSec.toFixed(2));
    }

    let tps = null;
    if (outTokens !== null && outTokens > 0 && genSec !== null && genSec >= 0.4) {
      const rawTps = outTokens / genSec;
      if (rawTps >= 1 && rawTps <= 1500) tps = Number(rawTps.toFixed(1));
    }

    let ttftSec = null;
    if (toolItems === 0 && typeof r?.started_at === "string" && typeof r?.first_asst_at === "string") {
      const sMs = Date.parse(r.started_at);
      const fMs = Date.parse(r.first_asst_at);
      if (Number.isFinite(sMs) && Number.isFinite(fMs)) {
        const diff = (fMs - sMs) / 1000;
        if (diff >= 0.05 && diff <= 30) ttftSec = Number(diff.toFixed(2));
      }
    }

    const windowUsedTokens = tuUsed !== null && tuUsed > 0 ? Math.round(tuUsed) : null;
    const windowMaxTokens = tuMax !== null && tuMax > 0 ? Math.round(tuMax) : null;
    const completedAtMs = typeof r?.completed_at === "string" ? Date.parse(r.completed_at) || null : null;
    if (windowUsedTokens !== null) {
      hasExactWindowUsage = true;
      historyPoints.push({ tokens: windowUsedTokens, at: completedAtMs || Date.now() });
    }

    const singleReplyOutTokens =
      tuOut !== null && tuOut > 0
        ? Math.round(tuOut)
        : visibleEstTokens > 0
        ? visibleEstTokens
        : ttuOut !== null && ttuOut > 0
        ? Math.round(ttuOut / Math.max(1, toolItems + 1))
        : 0;
    if (singleReplyOutTokens > 0) latestSingleReplyOutTokens = singleReplyOutTokens;

    turns.push({
      ordinal,
      model: model || null,
      inputTokens,
      cachedInputTokens,
      cacheHitPct,
      outTokens,
      genSec,
      tps,
      ttftSec,
      toolItems,
      windowUsedTokens,
      windowMaxTokens,
      singleReplyOutTokens,
      completedAtMs,
    });
  }

  return {
    ok: true,
    threadId,
    turns,
    historyPoints,
    summary: {
      latestOrdinal,
      latestCacheHitPct,
      latestSingleReplyOutTokens,
      latestModel: latestModel || null,
      hasExactWindowUsage,
    },
  };
}

const SQLITE_WORKER_SOURCE = `
  const { parentPort } = require("node:worker_threads");
  const fs = require("node:fs");
  let sqliteMod = null;
  const loadSqlite = async () => {
    if (!sqliteMod) sqliteMod = await import("node:sqlite");
    return sqliteMod;
  };
  let chain = Promise.resolve();
  parentPort.on("message", (msg) => {
    chain = chain.then(async () => {
      const { id, kind, dbPath, threadId, queries } = msg || {};
      let db = null;
      try {
        if (!dbPath || !fs.existsSync(dbPath)) {
          parentPort.postMessage({ id, ok: true, value: kind === "roots" ? [] : null });
          return;
        }
        const { DatabaseSync } = await loadSqlite();
        db = new DatabaseSync(dbPath, { readOnly: true });
        db.exec("PRAGMA query_only = ON;");
        db.exec("PRAGMA busy_timeout = 1000;");
        if (kind === "roots") {
          const rows = db
            .prepare("SELECT title, workspace_root FROM projection_projects WHERE deleted_at IS NULL AND archived_at IS NULL ORDER BY updated_at DESC LIMIT 30")
            .all();
          const roots = rows
            .map((r) => (typeof r?.workspace_root === "string" ? r.workspace_root.trim() : ""))
            .filter(Boolean);
          parentPort.postMessage({ id, ok: true, value: roots });
          return;
        }
        const turnRows = db.prepare(queries.turns).all(threadId).reverse();
        if (turnRows.length === 0) {
          parentPort.postMessage({ id, ok: true, value: { turnRows: [], msgRows: [], toolCountRows: [] } });
          return;
        }
        let minStartedAt = "";
        for (const tr of turnRows) {
          if (typeof tr?.started_at === "string" && tr.started_at) {
            if (!minStartedAt || tr.started_at < minStartedAt) minStartedAt = tr.started_at;
          }
        }
        const msgRows = minStartedAt ? db.prepare(queries.messages).all(threadId, minStartedAt) : [];
        const toolCountRows = db.prepare(queries.turnItems).all(threadId);
        parentPort.postMessage({ id, ok: true, value: { turnRows, msgRows, toolCountRows } });
      } catch (err) {
        parentPort.postMessage({ id, ok: false, error: String(err?.message || err) });
      } finally {
        try {
          if (db && typeof db.close === "function") db.close();
        } catch {}
      }
    });
  });
`;

let sqliteWorkerState = null;
let sqliteWorkerSeq = 0;

function clearSqliteIdleTimer(ws) {
  if (ws && ws.idleTimer) {
    clearTimeout(ws.idleTimer);
    ws.idleTimer = null;
  }
}

export function terminateSqliteWorker(targetWs = sqliteWorkerState) {
  const ws = targetWs;
  if (!ws) return;
  if (sqliteWorkerState === ws) sqliteWorkerState = null;
  ws.closed = true;
  clearSqliteIdleTimer(ws);
  for (const [, pending] of ws.pending) {
    clearTimeout(pending.timer);
    pending.reject(new Error("sqlite worker terminated"));
  }
  ws.pending.clear();
  if (ws.worker) {
    try {
      void ws.worker.terminate();
    } catch {}
  }
}

function scheduleSqliteIdle(ws) {
  if (!ws || ws.closed || sqliteWorkerState !== ws) return;
  clearSqliteIdleTimer(ws);
  if (ws.pending.size > 0) return;
  if (typeof ws.worker.unref === "function") ws.worker.unref();
  ws.idleTimer = setTimeout(() => {
    if (!ws.closed && sqliteWorkerState === ws && ws.pending.size === 0) {
      terminateSqliteWorker(ws);
    }
  }, WORKER_IDLE_MS);
  if (typeof ws.idleTimer.unref === "function") ws.idleTimer.unref();
}

function ensureSqliteWorker() {
  if (sqliteWorkerState && !sqliteWorkerState.closed) return sqliteWorkerState;
  const w = new Worker(SQLITE_WORKER_SOURCE, { eval: true });
  const ws = { worker: w, pending: new Map(), idleTimer: null, closed: false };
  w.on("message", (msg) => {
    const p = msg && ws.pending.get(msg.id);
    if (!p) return;
    ws.pending.delete(msg.id);
    clearTimeout(p.timer);
    if (msg.ok) p.resolve(msg.value);
    else p.reject(new Error(msg.error || "sqlite worker error"));
    scheduleSqliteIdle(ws);
  });
  w.on("error", (err) => {
    if (sqliteWorkerState === ws) sqliteWorkerState = null;
    ws.closed = true;
    clearSqliteIdleTimer(ws);
    for (const [, p] of ws.pending) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    ws.pending.clear();
    try { void w.terminate(); } catch {}
  });
  w.on("exit", () => {
    if (sqliteWorkerState === ws) sqliteWorkerState = null;
    ws.closed = true;
    clearSqliteIdleTimer(ws);
    for (const [, p] of ws.pending) {
      clearTimeout(p.timer);
      const err = new Error("sqlite worker exited");
      err.code = "WORKER_EXITED";
      p.reject(err);
    }
    ws.pending.clear();
  });
  if (typeof w.unref === "function") w.unref();
  sqliteWorkerState = ws;
  return ws;
}

function runSqliteWorkerJob(payload) {
  return new Promise((resolve, reject) => {
    let ws;
    try {
      ws = ensureSqliteWorker();
    } catch (err) {
      reject(err);
      return;
    }
    if (typeof ws.worker.ref === "function") ws.worker.ref();
    clearSqliteIdleTimer(ws);
    const id = ++sqliteWorkerSeq;
    const timer = setTimeout(() => {
      ws.pending.delete(id);
      const err = new Error("sqlite worker timeout");
      err.code = "WORKER_TIMEOUT";
      reject(err);
      terminateSqliteWorker(ws);
    }, WORKER_REQ_TIMEOUT_MS);
    ws.pending.set(id, { resolve, reject, timer });
    try {
      ws.worker.postMessage({ ...payload, id });
    } catch (err) {
      ws.pending.delete(id);
      clearTimeout(timer);
      reject(err);
      scheduleSqliteIdle(ws);
    }
  });
}

async function runSqliteWorkerWithRetry(payload) {
  try {
    return await runSqliteWorkerJob(payload);
  } catch (err) {
    // Retry once on unexpected worker exit/crash, strictly off the main event loop.
    // Never fall back to synchronous main-thread DatabaseSync (avoids blocking T3).
    if (err && err.code === "WORKER_EXITED") {
      return await runSqliteWorkerJob(payload);
    }
    throw err;
  }
}
const PLUGIN_VERSION = (() => {
  try {
    const manifestPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "plugin.json");
    const parsed = JSON.parse(fs.readFileSync(manifestPath, "utf8").replace(/^\uFEFF/, ""));
    return typeof parsed?.version === "string" && parsed.version.trim() ? parsed.version.trim() : "0.15.0";
  } catch {
    return "0.15.0";
  }
})();

export async function countSkillDirs(dir) {
  try {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    let count = 0;
    const names = [];
    for (const ent of entries) {
      if (!ent.isDirectory() && !ent.isSymbolicLink()) continue;
      const skillFile = path.join(dir, ent.name, "SKILL.md");
      if (fs.existsSync(skillFile)) {
        count += 1;
        if (names.length < 60) names.push(ent.name);
      }
    }
    names.sort((a, b) => a.localeCompare(b));
    return { exists: true, count, names };
  } catch {
    return { exists: false, count: 0, names: [] };
  }
}

export async function listWorkflows(dir) {
  try {
    const entries = await fsp.readdir(dir, { withFileTypes: true });
    const files = entries
      .filter((e) => e.isFile() && /\.(ts|mjs|js)$/.test(e.name))
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b));
    return { exists: true, count: files.length, files: files.slice(0, 50) };
  } catch {
    return { exists: false, count: 0, files: [] };
  }
}

export async function readMcpSummary(settingsPath) {
  try {
    const raw = await fsp.readFile(settingsPath, "utf8");
    const doc = JSON.parse(raw.replace(/^\uFEFF/, ""));
    const servers = [];
    const buckets = [doc?.mcpServers, doc?.mcp?.servers];
    const seen = new Set();
    for (const bucket of buckets) {
      if (!bucket || typeof bucket !== "object" || Array.isArray(bucket)) continue;
      for (const [name, cfg] of Object.entries(bucket)) {
        if (!name || seen.has(name)) continue;
        seen.add(name);
        const enabled = !(cfg && typeof cfg === "object" && (cfg.enabled === false || cfg.disabled === true));
        // Explicitly emit ONLY name and enabled flag — never env, headers, args, command, or secrets.
        servers.push({ name: String(name).slice(0, 64), enabled });
      }
    }
    servers.sort((a, b) => a.name.localeCompare(b.name));
    return {
      exists: true,
      count: servers.length,
      enabledCount: servers.filter((s) => s.enabled).length,
      servers: servers.slice(0, 50),
    };
  } catch {
    return { exists: false, count: 0, enabledCount: 0, servers: [] };
  }
}

export function parseGitPorcelain(stdout) {
  const lines = String(stdout || "").split(/\r?\n/).filter(Boolean);
  let branch = "HEAD";
  let ahead = 0;
  let behind = 0;
  let dirtyCount = 0;
  let untrackedCount = 0;
  for (const line of lines) {
    if (line.startsWith("## ")) {
      const rest = line.slice(3).trim();
      const headMatch = /^No commits yet on (.+)$/.exec(rest);
      if (headMatch) {
        branch = headMatch[1].trim();
        continue;
      }
      const brPart = rest.split("...")[0].trim();
      branch = brPart.split(" ")[0] || "HEAD";
      const aheadMatch = /\[.*ahead\s+(\d+)/.exec(rest);
      const behindMatch = /\[.*behind\s+(\d+)/.exec(rest);
      if (aheadMatch) ahead = Number(aheadMatch[1]) || 0;
      if (behindMatch) behind = Number(behindMatch[1]) || 0;
      continue;
    }
    if (line.startsWith("?? ")) untrackedCount += 1;
    else dirtyCount += 1;
  }
  return { branch, dirtyCount, untrackedCount, ahead, behind };
}

export async function inspectRepo(rawRoot) {
  if (typeof rawRoot !== "string") return null;
  const trimmed = rawRoot.trim();
  if (!trimmed || trimmed.length > 512) return null;
  const root = path.resolve(trimmed);
  try {
    const stat = await fsp.stat(root);
    if (!stat.isDirectory()) return null;
    if (!fs.existsSync(path.join(root, ".git"))) return null;
    const { stdout } = await execFileAsync("git", ["status", "--porcelain=v1", "-b"], {
      cwd: root,
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 512 * 1024,
    });
    const parsed = parseGitPorcelain(stdout);
    return { name: path.basename(root) || root, root, ...parsed, ok: true };
  } catch (err) {
    return {
      name: path.basename(root) || root,
      root,
      branch: "?",
      dirtyCount: 0,
      untrackedCount: 0,
      ahead: 0,
      behind: 0,
      ok: false,
      error: String(err?.code || "git_error"),
    };
  }
}

async function discoverT3ProjectRoots(home) {
  const dbPath = path.join(home, ".t3", "userdata", "statev2.sqlite");
  if (!fs.existsSync(dbPath)) return [];
  try {
    const res = await runSqliteWorkerWithRetry({ kind: "roots", dbPath });
    return Array.isArray(res) ? res : [];
  } catch {
    return null;
  }
}

export async function expandGitCandidateRoots(rawRoots) {
  const seen = new Set();
  const gitDirs = [];
  const add = (dir) => {
    const norm = path.resolve(dir);
    const key = process.platform === "win32" ? norm.toLowerCase() : norm;
    if (seen.has(key) || gitDirs.length >= MAX_ROOTS) return;
    seen.add(key);
    gitDirs.push(norm);
  };
  for (const r of rawRoots) {
    if (typeof r !== "string" || !r.trim() || r.length > 512) continue;
    const norm = path.resolve(r.trim());
    let stat;
    try {
      stat = await fsp.stat(norm);
    } catch {
      continue;
    }
    if (!stat.isDirectory()) continue;
    if (fs.existsSync(path.join(norm, ".git"))) {
      add(norm);
      continue;
    }
    try {
      const children = await fsp.readdir(norm, { withFileTypes: true });
      for (const ch of children) {
        if (!ch.isDirectory()) continue;
        if (ch.name.startsWith(".") || ch.name === "node_modules") continue;
        const sub = path.join(norm, ch.name);
        if (fs.existsSync(path.join(sub, ".git"))) add(sub);
        if (gitDirs.length >= MAX_ROOTS) break;
      }
    } catch {}
    if (gitDirs.length >= MAX_ROOTS) break;
  }
  return gitDirs;
}

export async function readThreadTelemetry(dbPath, rawThreadId) {
  const threadId = typeof rawThreadId === "string" ? rawThreadId.trim() : "";
  if (!threadId || threadId.length > 256 || !dbPath || !fs.existsSync(dbPath)) {
    return { ok: false, threadId: "", turns: [], historyPoints: [], summary: null };
  }
  try {
    const raw = await runSqliteWorkerWithRetry({ kind: "telemetry", dbPath, threadId, queries: TELEMETRY_QUERIES });
    if (!raw || !Array.isArray(raw.turnRows) || raw.turnRows.length === 0) {
      return {
        ok: true,
        threadId,
        turns: [],
        historyPoints: [],
        summary: {
          latestOrdinal: 0,
          latestCacheHitPct: null,
          latestSingleReplyOutTokens: 0,
          latestModel: null,
          hasExactWindowUsage: false,
        },
      };
    }
    return buildTelemetryPayload(threadId, raw.turnRows, raw.msgRows || [], raw.toolCountRows || []);
  } catch (err) {
    return { ok: false, threadId, turns: [], historyPoints: [], summary: null, error: String(err?.code || err?.message || "worker_error") };
  }
}

export async function activate(t3x) {
  const telemetryCache = new Map();
  const inFlightTelemetry = new Map();
  const FORCE_TELEMETRY_TTL_MS = 500;
  let rootsCache = { at: 0, value: [] };
  let rootsInFlight = null;

  const getDiscoveredRoots = (home) => {
    const now = Date.now();
    if (rootsCache.at > 0 && now - rootsCache.at < ROOTS_TTL_MS) {
      return Promise.resolve(rootsCache.value);
    }
    if (rootsInFlight) return rootsInFlight;
    rootsInFlight = discoverT3ProjectRoots(home)
      .then((res) => {
        if (Array.isArray(res)) {
          rootsCache = { at: Date.now(), value: res };
          return res;
        }
        return rootsCache.value;
      })
      .finally(() => {
        rootsInFlight = null;
      });
    return rootsInFlight;
  };

  t3x.handle("snapshot", async (params) => {
    const home = os.homedir();
    const agentsSkills = await countSkillDirs(path.join(home, ".agents", "skills"));
    const dshSkills = await countSkillDirs(path.join(home, ".dsh", "skills"));
    const workflows = await listWorkflows(path.join(home, ".t3", "workflows"));
    const mcp = await readMcpSummary(path.join(home, ".t3", "userdata", "settings.json"));

    const callerRoots = Array.isArray(params?.roots) ? params.roots : [];
    const discoveredRoots = await getDiscoveredRoots(home);
    const roots = await expandGitCandidateRoots([...callerRoots, ...discoveredRoots]);

    const results = new Array(roots.length);
    let cursor = 0;
    const workerCount = Math.min(4, roots.length);
    const workers = Array.from({ length: workerCount }, async () => {
      while (cursor < roots.length) {
        const idx = cursor;
        cursor += 1;
        results[idx] = await inspectRepo(roots[idx]);
      }
    });
    await Promise.all(workers);
    const repos = results.filter(Boolean);

    return {
      checkedAt: new Date().toISOString(),
      platform: process.platform,
      skills: {
        agents: agentsSkills,
        dsh: dshSkills,
        total: agentsSkills.count + dshSkills.count,
      },
      workflows,
      mcp,
      repos,
    };
  });

  t3x.handle("thread-telemetry", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    if (!rawId || rawId.length > 256) {
      return { ok: false, threadId: "", turns: [], historyPoints: [], summary: null };
    }
    const force = params?.force === true;
    const now = Date.now();
    const cached = telemetryCache.get(rawId);
    const effectiveTtl = force ? FORCE_TELEMETRY_TTL_MS : TELEMETRY_TTL_MS;
    if (cached && now - cached.at < effectiveTtl) {
      return cached.value;
    }
    const existing = inFlightTelemetry.get(rawId);
    if (existing) {
      if (!force || now - existing.startedAt < FORCE_TELEMETRY_TTL_MS) {
        return existing.promise;
      }
      try {
        await existing.promise;
      } catch {}
      const postCached = telemetryCache.get(rawId);
      if (postCached && Date.now() - postCached.at < FORCE_TELEMETRY_TTL_MS) {
        return postCached.value;
      }
      if (inFlightTelemetry.has(rawId)) return inFlightTelemetry.get(rawId).promise;
    }
    const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
    const startedAt = Date.now();
    const promise = readThreadTelemetry(dbPath, rawId)
      .then((value) => {
        if (value && value.ok) {
          if (telemetryCache.has(rawId)) telemetryCache.delete(rawId);
          telemetryCache.set(rawId, { at: Date.now(), value });
          while (telemetryCache.size > TELEMETRY_CACHE_MAX) {
            const oldestKey = telemetryCache.keys().next().value;
            if (oldestKey === undefined) break;
            telemetryCache.delete(oldestKey);
          }
          return value;
        }
        const stale = telemetryCache.get(rawId);
        if (stale && stale.value) return { ...stale.value, stale: true };
        return value;
      })
      .finally(() => {
        const cur = inFlightTelemetry.get(rawId);
        if (cur && cur.promise === promise) inFlightTelemetry.delete(rawId);
      });
    inFlightTelemetry.set(rawId, { promise, startedAt });
    return promise;
  });

  t3x.handle("ping", async () => ({ ok: true, version: PLUGIN_VERSION, platform: process.platform }));

  return () => {
    terminateSqliteWorker();
    telemetryCache.clear();
    inFlightTelemetry.clear();
    rootsInFlight = null;
  };
}

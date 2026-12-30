// Read-only background system radar & thread telemetry for T3 Prism v0.12.0 (apiVersion 11, entries.server).
// On-demand ONLY: zero background timers, zero mutations, zero message text or secret reads.
// MCP config exposes ONLY server names and enabled flags — never env, headers, args, or commands.
import { execFile } from "node:child_process";
import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);
const MAX_ROOTS = 20;
const GIT_TIMEOUT_MS = 3000;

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
  let db = null;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    db = new DatabaseSync(dbPath, { readOnly: true });
    const rows = db
      .prepare(
        "SELECT title, workspace_root FROM projection_projects WHERE deleted_at IS NULL AND archived_at IS NULL ORDER BY updated_at DESC LIMIT 30"
      )
      .all();
    return rows
      .map((r) => (typeof r?.workspace_root === "string" ? r.workspace_root.trim() : ""))
      .filter(Boolean);
  } catch {
    return [];
  } finally {
    try {
      if (db && typeof db.close === "function") db.close();
    } catch {}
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
  let db = null;
  try {
    const { DatabaseSync } = await import("node:sqlite");
    db = new DatabaseSync(dbPath, { readOnly: true });
    db.exec("PRAGMA query_only = ON;");
    const durExpr = "(julianday(m.updated_at) - julianday(m.created_at)) * 86400.0";
    const lenExpr = "COALESCE(length(json_extract(m.payload_json, '$.text')), 0)";
    const validMsgFilter = `${durExpr} >= 0.25 AND ${lenExpr} >= 40 AND NOT (${durExpr} > 30 AND ${lenExpr} < 300)`;
    // Strictly numeric/timestamp/model fields — NEVER select or return message text content or secrets.
    const sql = `
      SELECT
        t.ordinal,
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
        json_extract(t.payload_json, '$.turnTokenUsage.reasoningTokens') AS ttu_reason,
        (SELECT MIN(m.created_at) FROM orchestration_v2_projection_messages m
          WHERE m.thread_id = t.thread_id AND m.role = 'assistant'
            AND m.created_at >= t.started_at
            AND (t.completed_at IS NULL OR m.created_at <= t.completed_at)) AS first_asst_at,
        (SELECT COALESCE(SUM(CASE WHEN ${validMsgFilter} THEN ${durExpr} ELSE 0 END), 0)
          FROM orchestration_v2_projection_messages m
          WHERE m.thread_id = t.thread_id AND m.role = 'assistant'
            AND m.created_at >= t.started_at
            AND (t.completed_at IS NULL OR m.created_at <= t.completed_at)) AS asst_stream_sec,
        (SELECT COALESCE(SUM(CASE WHEN ${validMsgFilter} THEN ${lenExpr} ELSE 0 END), 0)
          FROM orchestration_v2_projection_messages m
          WHERE m.thread_id = t.thread_id AND m.role = 'assistant'
            AND m.created_at >= t.started_at
            AND (t.completed_at IS NULL OR m.created_at <= t.completed_at)) AS asst_chars,
        (SELECT COALESCE(SUM(CASE WHEN ${validMsgFilter} THEN COALESCE(length(CAST(json_extract(m.payload_json, '$.text') AS BLOB)), 0) ELSE 0 END), 0)
          FROM orchestration_v2_projection_messages m
          WHERE m.thread_id = t.thread_id AND m.role = 'assistant'
            AND m.created_at >= t.started_at
            AND (t.completed_at IS NULL OR m.created_at <= t.completed_at)) AS asst_bytes,
        (SELECT COUNT(*) FROM orchestration_v2_projection_turn_items ti
          WHERE ti.provider_turn_id = t.provider_turn_id
            AND ti.type NOT IN ('assistant_message', 'reasoning')) AS tool_items
      FROM orchestration_v2_projection_provider_turns t
      WHERE t.thread_id = ? AND t.status = 'completed'
      ORDER BY t.ordinal DESC
      LIMIT 30
    `;
    const rows = db.prepare(sql).all(threadId).reverse();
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
        // Multi-tool turns: never divide cumulative turnTokenUsage.outputTokens by final message duration.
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
  } catch {
    return { ok: false, threadId, turns: [], historyPoints: [], summary: null };
  } finally {
    try {
      if (db && typeof db.close === "function") db.close();
    } catch {}
  }
}

export async function activate(t3x) {
  t3x.handle("snapshot", async (params) => {
    const home = os.homedir();
    const agentsSkills = await countSkillDirs(path.join(home, ".agents", "skills"));
    const dshSkills = await countSkillDirs(path.join(home, ".dsh", "skills"));
    const workflows = await listWorkflows(path.join(home, ".t3", "workflows"));
    const mcp = await readMcpSummary(path.join(home, ".t3", "userdata", "settings.json"));

    const callerRoots = Array.isArray(params?.roots) ? params.roots : [];
    const discoveredRoots = await discoverT3ProjectRoots(home);
    const roots = await expandGitCandidateRoots([...callerRoots, ...discoveredRoots]);

    const repos = [];
    for (const r of roots) {
      const info = await inspectRepo(r);
      if (info) repos.push(info);
    }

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
    const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
    return readThreadTelemetry(dbPath, params?.threadId);
  });

  t3x.handle("ping", async () => ({ ok: true, version: "0.12.0", platform: process.platform }));

  return () => {};
}

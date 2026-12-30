// Read-only background system radar for T3 Prism v0.11.1 (apiVersion 11, entries.server).
// On-demand ONLY: zero background timers, zero mutations, zero secret reads.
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

  t3x.handle("ping", async () => ({ ok: true, version: "0.11.1", platform: process.platform }));

  return () => {};
}

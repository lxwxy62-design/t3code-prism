#!/usr/bin/env node
// T3 Prism v0.22.0 — Zero-dependency portable MIT MCP Companion (CCR + SQLite FTS5 + Cross-Agent Memory).
// Shares canonical SQLite storage via ../lib/prism-storage.mjs (zero npm installs, Windows/macOS/Linux).
// Profiles:
//   --profile=minimal (default, 3 tools): prism_run, prism_retrieve, prism_memory
//   --profile=full    (4 tools):          adds prism_outline (AST-style code skeleton)
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import {
  outlineSourceCode,
  redactSecrets,
  smartCrushText,
} from "../context-engine.mjs";
import {
  openCcrStoreSync,
  readProjectMemorySync,
  resolveCanonicalProjectKey,
  retrieveCcrBlobSync,
  saveCcrBlobTx,
  upsertProjectMemoryTx,
} from "../lib/prism-storage.mjs";

const MCP_VERSION = "0.22.0";
const MAX_OUTLINE_BYTES = 2 * 1024 * 1024;
const MAX_MSG_BYTES = 8 * 1024 * 1024;
const DEFAULT_DB_PATH = path.join(
  os.homedir(),
  ".t3",
  "userdata",
  "t3x-server",
  "data",
  "t3-prism",
  "ccr-memory.sqlite"
);

function parseArgs(argv) {
  let profile = (process.env.PRISM_MCP_PROFILE || "minimal").trim().toLowerCase();
  let dbPath = (process.env.PRISM_CCR_DB || "").trim();
  let selfTest = false;
  let showVersion = false;
  let showHelp = false;
  for (const arg of argv) {
    if (arg.startsWith("--profile=")) profile = arg.slice(10).trim().toLowerCase();
    else if (arg.startsWith("--db=")) dbPath = arg.slice(5).trim();
    else if (arg === "--self-test") selfTest = true;
    else if (arg === "--version" || arg === "-v") showVersion = true;
    else if (arg === "--help" || arg === "-h") showHelp = true;
  }
  return {
    profile: profile === "full" ? "full" : "minimal",
    dbPath: path.resolve(dbPath || DEFAULT_DB_PATH),
    selfTest,
    showVersion,
    showHelp,
  };
}

function isNodeVersionSupported(versionStr = process.versions.node) {
  const parts = String(versionStr || "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const maj = parts[0] || 0;
  const min = parts[1] || 0;
  return maj > 22 || (maj === 22 && min >= 5);
}

function runSelfTest({ profile = "minimal", dbPath = DEFAULT_DB_PATH } = {}) {
  const safeProfile = profile === "full" ? "full" : "minimal";
  const resolvedDb = path.resolve(dbPath || DEFAULT_DB_PATH);
  const nodeOk = isNodeVersionSupported(process.versions.node);
  const tools = buildToolsList(safeProfile).map((t) => t.name);
  if (!nodeOk) {
    return {
      ok: false,
      error: "node_version_unsupported",
      name: "prism-context-mcp",
      version: MCP_VERSION,
      nodeVersion: process.versions.node,
      nodeOk: false,
      profile: safeProfile,
      tools,
      dbPath: resolvedDb,
      hasFts: false,
      platform: process.platform,
    };
  }
  let store = null;
  try {
    store = openStore(resolvedDb);
    const blobs = Number(store.db.prepare("SELECT COUNT(*) AS cnt FROM ccr_blobs").get()?.cnt) || 0;
    const memories = Number(store.db.prepare("SELECT COUNT(*) AS cnt FROM project_memory").get()?.cnt) || 0;
    return {
      ok: true,
      name: "prism-context-mcp",
      version: MCP_VERSION,
      nodeVersion: process.versions.node,
      nodeOk: true,
      profile: safeProfile,
      tools,
      dbPath: resolvedDb,
      hasFts: Boolean(store.hasFts),
      blobCount: blobs,
      memoryCount: memories,
      platform: process.platform,
    };
  } catch (err) {
    return {
      ok: false,
      error: String(err?.code || err?.message || "self_test_failed"),
      name: "prism-context-mcp",
      version: MCP_VERSION,
      nodeVersion: process.versions.node,
      nodeOk: true,
      profile: safeProfile,
      tools,
      dbPath: resolvedDb,
      hasFts: false,
      platform: process.platform,
    };
  } finally {
    if (store?.db) {
      try { store.db.close(); } catch {}
    }
  }
}

function openStore(dbPath) {
  return openCcrStoreSync(dbPath, DatabaseSync);
}

function saveBlob(store, entry = {}) {
  return saveCcrBlobTx(store, entry);
}

function retrieveBlob(store, params = {}) {
  return retrieveCcrBlobSync(store, params);
}

function handleMemory(store, args = {}) {
  const action = String(args.action || "read").trim().toLowerCase();
  const wsInput = String(args.workspaceRoot || "").trim();
  const envId = String(args.environmentId || "local").trim() || "local";
  const canonicalKey = resolveCanonicalProjectKey(wsInput, args.projectKey || "", "", args.threadId || "", envId);
  if (!canonicalKey && !wsInput) {
    return { ok: false, error: "project_key_required", memory: null };
  }
  if (action === "read") {
    return readProjectMemorySync(store, canonicalKey, wsInput, envId);
  }
  if (action !== "update") {
    return { ok: false, error: "invalid_action", memory: null };
  }
  const up = upsertProjectMemoryTx(store, {
    ...args,
    projectKey: canonicalKey,
    workspaceRoot: wsInput,
    environmentId: envId,
  });
  if (!up || up.ok === false) {
    return { ok: false, error: up?.error || "memory_update_failed", projectKey: canonicalKey, memory: null };
  }
  return readProjectMemorySync(store, up.projectKey, wsInput, envId);
}

const PS_DETECT_RE = /(?:\b(?:Get|Set|Select|Where|ForEach|Write|Out|Test|Invoke|New|Remove|Copy|Move|Rename|Clear)-[A-Za-z]+|\$env:|\$PSScriptRoot\b|\$LASTEXITCODE\b|^\s*\$[A-Za-z_][A-Za-z0-9_]*\s*=|\[(?:Console|System|IO|Math)\]::|;\s*(?:\$|Get-|Set-|Write-|Select-))/i;

function _stripQuotedLiteralsForDetect(command) {
  let out = "";
  let quote = "";
  for (let i = 0; i < command.length; i += 1) {
    const ch = command[i];
    if (quote) {
      if (quote === '"' && ch === "\\" && i + 1 < command.length) { i += 1; continue; }
      if (ch === quote) quote = "";
      out += " ";
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; out += " "; continue; }
    out += ch;
  }
  return out;
}

function _findPosixShOnWindows() {
  const pathEnv = process.env.PATH || "";
  for (const dir of pathEnv.split(path.delimiter)) {
    if (!dir) continue;
    const cand = path.join(dir, "sh.exe");
    try {
      if (fs.statSync(cand).isFile()) return cand;
    } catch {}
  }
  const gitSh = "C:\\Program Files\\Git\\bin\\sh.exe";
  try {
    if (fs.statSync(gitSh).isFile()) return gitSh;
  } catch {}
  return "";
}

function resolveRunShell(command, shellPref = "auto", platform = process.platform) {
  const pref = String(shellPref || "auto").trim().toLowerCase();
  if (platform !== "win32") {
    if (pref === "powershell" || pref === "cmd") {
      return { error: "shell_unsupported_on_platform", shellUsed: pref };
    }
    return { bin: "/bin/sh", args: ["-c", command], verbatim: false, shellUsed: "sh" };
  }
  if (pref === "sh") {
    const shBin = _findPosixShOnWindows();
    if (!shBin) {
      return { error: "sh_not_found_on_windows", shellUsed: "sh" };
    }
    return { bin: shBin, args: ["-c", command], verbatim: false, shellUsed: "sh" };
  }
  const detectInput = _stripQuotedLiteralsForDetect(String(command || ""));
  const usePs = pref === "powershell" || (pref !== "cmd" && PS_DETECT_RE.test(detectInput));
  if (usePs) {
    const utf8Prefix = "try { $OutputEncoding = [System.Text.UTF8Encoding]::new($false); [Console]::OutputEncoding = $OutputEncoding } catch {}; ";
    return {
      bin: "powershell.exe",
      args: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", utf8Prefix + command],
      verbatim: false,
      shellUsed: "powershell",
    };
  }
  return {
    bin: process.env.ComSpec || "cmd.exe",
    args: ["/d", "/s", "/c", `"chcp 65001 >nul & ${command}"`],
    verbatim: true,
    shellUsed: "cmd",
  };
}

function _killProcessTree(child) {
  if (!child || !child.pid) return;
  if (process.platform === "win32") {
    try {
      const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true, stdio: "ignore" });
      killer.unref();
    } catch {
      try { child.kill("SIGKILL"); } catch {}
    }
    return;
  }
  try {
    process.kill(-child.pid, "SIGKILL");
  } catch {
    try { child.kill("SIGKILL"); } catch {}
  }
}

function handleRun(store, args = {}) {
  const command = typeof args.command === "string" ? args.command.trim() : "";
  if (!command) return Promise.resolve({ ok: false, commandSucceeded: false, error: "command_required" });
  const cwd = typeof args.cwd === "string" && args.cwd.trim() ? path.resolve(args.cwd.trim()) : process.cwd();
  const timeoutMs = Math.max(1000, Math.min(60000, Math.round(Number(args.timeoutMs) || 15000)));
  const maxChars = Math.max(320, Math.min(8000, Math.round(Number(args.maxChars) || 1200)));
  const projectKey = args.projectKey
    ? String(args.projectKey).trim().slice(0, 128)
    : resolveCanonicalProjectKey(cwd, "", "", "", "local");
  const resolvedShell = resolveRunShell(command, args.shell || "auto", process.platform);
  if (resolvedShell.error) {
    return Promise.resolve({
      ok: false,
      commandSucceeded: false,
      error: resolvedShell.error,
      shellUsed: resolvedShell.shellUsed,
      exitCode: 127,
      timedOut: false,
      maxBufferExceeded: false,
      refId: null,
      output: "",
    });
  }
  const { bin: shellBin, args: shellArgs, verbatim, shellUsed } = resolvedShell;
  const MAX_BUFFER_BYTES = 2 * 1024 * 1024;

  return new Promise((resolve) => {
    let settled = false;
    let timedOut = false;
    let maxBufferExceeded = false;
    let spawnErr = null;
    const outChunks = [];
    const errChunks = [];
    let outBytes = 0;
    let errBytes = 0;
    let timer = null;
    let child = null;

    const finish = (code) => {
      if (settled) return;
      settled = true;
      if (timer) { clearTimeout(timer); timer = null; }
      try {
        const spawnFailed = Boolean(spawnErr && !timedOut && !maxBufferExceeded);
        const exitCode = timedOut
          ? 124
          : maxBufferExceeded
          ? 1
          : spawnFailed
          ? 127
          : typeof code === "number"
          ? code
          : 1;
        const stdout = Buffer.concat(outChunks).toString("utf8");
        const stderr = Buffer.concat(errChunks).toString("utf8");
        const combined = `${stdout}${stderr ? `\n${stderr}` : ""}`;
        const safeTitle = redactSecrets(command).slice(0, 120);
        let saved = null;
        let storeErr = null;
        try {
          saved = saveBlob(store, {
            projectKey,
            kind: "command",
            title: safeTitle,
            rawText: combined || `(exit ${exitCode})`,
            truncated: timedOut || maxBufferExceeded,
            maxChars,
          });
        } catch (sErr) {
          storeErr = redactSecrets(String(sErr?.code || sErr?.message || "ccr_write_failed"));
        }
        const crushedFallback = !saved ? smartCrushText(combined || `(exit ${exitCode})`, { maxChars }) : null;
        const errCode = timedOut
          ? "command_timeout"
          : maxBufferExceeded
          ? "max_buffer_exceeded"
          : spawnFailed
          ? redactSecrets(String(spawnErr?.code || "spawn_failed"))
          : storeErr || undefined;
        const toolOk = !timedOut && !maxBufferExceeded && !spawnFailed && !storeErr;
        const commandSucceeded = toolOk && exitCode === 0;
        const recoverableFull = saved ? Boolean(saved.recoverableFull && !timedOut && !maxBufferExceeded) : false;
        resolve({
          ok: toolOk,
          commandSucceeded,
          ...(errCode ? { error: errCode } : {}),
          timedOut,
          maxBufferExceeded,
          exitCode,
          shellUsed,
          refId: saved ? saved.refId : null,
          rawChars: saved ? saved.crushed.rawChars : crushedFallback.rawChars,
          rawBytes: saved ? saved.rawBytes : Buffer.byteLength(combined || `(exit ${exitCode})`, "utf8"),
          storedChars: saved ? saved.storedChars : 0,
          storedBytes: saved ? saved.storedBytes : 0,
          truncated: saved ? Boolean(saved.truncated || timedOut || maxBufferExceeded) : (timedOut || maxBufferExceeded),
          recoverableFull,
          crushedChars: saved ? saved.crushed.crushedChars : crushedFallback.crushedChars,
          savedChars: saved ? saved.crushed.savedChars : crushedFallback.savedChars,
          lockedEntities: saved ? saved.crushed.lockedEntities : crushedFallback.lockedEntities,
          output: saved ? saved.crushed.text : crushedFallback.text,
        });
      } catch (cbErr) {
        resolve({
          ok: false,
          commandSucceeded: false,
          error: redactSecrets(String(cbErr?.code || cbErr?.message || "run_callback_error")),
          exitCode: 1,
          timedOut,
          maxBufferExceeded,
          refId: null,
          output: "",
        });
      }
    };

    try {
      child = spawn(shellBin, shellArgs, {
        cwd,
        windowsHide: true,
        windowsVerbatimArguments: verbatim,
        detached: process.platform !== "win32",
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (syncErr) {
      spawnErr = syncErr;
      finish(127);
      return;
    }

    timer = setTimeout(() => {
      timedOut = true;
      _killProcessTree(child);
      setTimeout(() => finish(124), 150).unref();
    }, timeoutMs);
    timer.unref();

    const appendChunk = (arr, curBytes, chunk) => {
      const rem = MAX_BUFFER_BYTES - curBytes;
      if (rem <= 0) {
        if (!maxBufferExceeded) {
          maxBufferExceeded = true;
          _killProcessTree(child);
        }
        return curBytes;
      }
      if (chunk.length > rem) {
        arr.push(chunk.subarray(0, rem));
        if (!maxBufferExceeded) {
          maxBufferExceeded = true;
          _killProcessTree(child);
        }
        return MAX_BUFFER_BYTES;
      }
      arr.push(chunk);
      return curBytes + chunk.length;
    };

    child.stdout?.on("data", (chunk) => {
      outBytes = appendChunk(outChunks, outBytes, Buffer.from(chunk));
    });
    child.stderr?.on("data", (chunk) => {
      errBytes = appendChunk(errChunks, errBytes, Buffer.from(chunk));
    });
    child.on("error", (err) => {
      spawnErr = err;
      finish(127);
    });
    child.on("close", (code) => {
      finish(code);
    });
  });
}

function handleOutline(args = {}) {
  const target = typeof args.path === "string" ? args.path.trim() : "";
  if (!target) return { ok: false, error: "path_required" };
  const resolved = path.resolve(target);
  try {
    const st = fs.lstatSync(resolved);
    if (st.isSymbolicLink() || !st.isFile()) return { ok: false, error: "not_regular_file" };
    if (st.size > MAX_OUTLINE_BYTES) return { ok: false, error: "file_too_large", bytes: st.size };
    const buf = fs.readFileSync(resolved);
    if (buf.subarray(0, Math.min(4096, buf.length)).includes(0)) return { ok: false, error: "binary_file" };
    const res = outlineSourceCode(buf.toString("utf8"), path.basename(resolved), {
      maxLines: args.maxLines,
      maxChars: args.maxChars,
    });
    return { ok: true, path: resolved, ...res };
  } catch (err) {
    return { ok: false, error: String(err?.code || err?.message || "read_error") };
  }
}

function buildToolsList(profile) {
  const tools = [
    {
      name: "prism_run",
      description:
        "Run a shell command with SmartCrusher compression: folds passing/noise lines, protects errors/exit codes/hard values, stores redacted output in local SQLite FTS5 CCR cache and returns refId + commandSucceeded.",
      inputSchema: {
        type: "object",
        properties: {
          command: { type: "string", description: "Command to execute." },
          cwd: { type: "string", description: "Optional working directory." },
          timeoutMs: { type: "integer", description: "Timeout in ms (1000-60000, default 15000)." },
          maxChars: { type: "integer", description: "Max compressed output chars (320-8000, default 1200)." },
          projectKey: { type: "string", description: "Optional stable project key (defaults to canonical hash of cwd)." },
          shell: { type: "string", enum: ["auto", "powershell", "cmd", "sh"], description: "Shell runner (auto detects PowerShell on Windows)." },
        },
        required: ["command"],
      },
    },
    {
      name: "prism_retrieve",
      description:
        "Reversible CCR retrieval from local SQLite FTS5 cache shared across all T3 Code agents. Pass refId to slice raw output or query to BM25/substring search cached logs.",
      inputSchema: {
        type: "object",
        properties: {
          refId: { type: "string", description: "Exact CCR refId (e.g. ccr-...)." },
          query: { type: "string", description: "Keyword search query (FTS5 BM25 + bounded gzip fallback)." },
          projectKey: { type: "string", description: "Optional project filter (strictly enforced when provided)." },
          offset: { type: "integer", description: "Char offset for refId slice." },
          limit: { type: "integer", description: "Max chars to return (default 4000)." },
        },
      },
    },
    {
      name: "prism_memory",
      description:
        "Read or update compact cross-Agent project working memory (goal, disk truth, verified commands, dead ends, todos, locked facts, branch provenance, CCR refIds).",
      inputSchema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["read", "update"] },
          projectKey: { type: "string", description: "Stable project identifier." },
          environmentId: { type: "string", description: "Optional environment identifier (defaults to 'local')." },
          workspaceRoot: { type: "string" },
          goal: { type: "string" },
          truth: { type: "array", items: { type: "string" } },
          verified: { type: "array", items: { type: "string" } },
          deadEnds: { type: "array", items: { type: "string" } },
          deadEndSigs: { type: "object" },
          resolvedCmds: { type: "array", items: { type: "string" } },
          resolvedSigs: { type: "array", items: { type: "string" } },
          replaceDeadEnds: { type: "boolean" },
          todos: { type: "array", items: { type: "string" } },
          lockedEntities: { type: "array", items: { type: "string" } },
          refIds: { type: "array", items: { type: "string" } },
          driver: { type: "string" },
          model: { type: "string" },
          branch: { type: "string" },
          threadId: { type: "string" },
        },
        required: ["projectKey"],
      },
    },
  ];
  if (profile === "full") {
    tools.push({
      name: "prism_outline",
      description: "Zero-dependency code/markdown skeleton outliner returning line-numbered declarations (saves ~75-85% tokens vs reading whole files).",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "Absolute or relative file path." },
          maxLines: { type: "integer" },
          maxChars: { type: "integer" },
        },
        required: ["path"],
      },
    });
  }
  return tools;
}

function startServer() {
  const { profile, dbPath } = parseArgs(process.argv.slice(2));
  let store = null;
  const ensureStore = () => {
    if (!store) store = openStore(dbPath);
    return store;
  };
  let useContentLength = null;

  const sendMsg = (obj) => {
    const json = JSON.stringify(obj);
    if (useContentLength) {
      const len = Buffer.byteLength(json, "utf8");
      process.stdout.write(`Content-Length: ${len}\r\n\r\n${json}`);
    } else {
      process.stdout.write(`${json}\n`);
    }
  };

  const handleRequest = async (msg) => {
    if (!msg || typeof msg !== "object") return;
    const { id, method, params } = msg;
    const isNotif = id === undefined || id === null;
    try {
      if (method === "initialize") {
        if (!isNotif) {
          sendMsg({
            jsonrpc: "2.0",
            id,
            result: {
              protocolVersion: params?.protocolVersion || "2024-11-05",
              capabilities: { tools: {} },
              serverInfo: { name: "prism-context-mcp", version: MCP_VERSION },
            },
          });
        }
        return;
      }
      if (method === "notifications/initialized" || method === "initialized") return;
      if (method === "ping") {
        if (!isNotif) sendMsg({ jsonrpc: "2.0", id, result: {} });
        return;
      }
      if (method === "tools/list") {
        if (!isNotif) sendMsg({ jsonrpc: "2.0", id, result: { tools: buildToolsList(profile) } });
        return;
      }
      if (method === "tools/call") {
        const name = String(params?.name || "");
        const args = params?.arguments && typeof params.arguments === "object" ? params.arguments : {};
        const known = name === "prism_run" || name === "prism_retrieve" || name === "prism_memory" || (name === "prism_outline" && profile === "full");
        if (!known) {
          if (!isNotif) sendMsg({ jsonrpc: "2.0", id, error: { code: -32601, message: `Unknown tool: ${name}` } });
          return;
        }
        let payload;
        try {
          if (name === "prism_run") payload = await handleRun(ensureStore(), args);
          else if (name === "prism_retrieve") payload = retrieveBlob(ensureStore(), args);
          else if (name === "prism_memory") payload = handleMemory(ensureStore(), args);
          else payload = handleOutline(args);
        } catch (tErr) {
          payload = { ok: false, error: redactSecrets(String(tErr?.code || tErr?.message || "tool_error")) };
        }
        if (!isNotif) {
          sendMsg({
            jsonrpc: "2.0",
            id,
            result: {
              content: [{ type: "text", text: JSON.stringify(payload) }],
              isError: Boolean(payload && payload.ok === false),
            },
          });
        }
        return;
      }
      if (!isNotif) sendMsg({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
    } catch (err) {
      if (!isNotif) {
        sendMsg({ jsonrpc: "2.0", id, error: { code: -32603, message: redactSecrets(String(err?.message || "internal_error")) } });
      }
    }
  };

  let buf = Buffer.alloc(0);
  let inFlight = 0;
  let stdinEnded = false;
  let toolQueue = Promise.resolve();
  const cleanup = () => {
    if (store?.db) {
      try { store.db.close(); } catch {}
      store = null;
    }
  };
  const maybeExitAfterStdin = () => {
    if (stdinEnded && inFlight === 0) {
      cleanup();
      process.exit(0);
    }
  };
  const dispatch = (raw) => {
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
      return;
    }
    inFlight += 1;
    const runOne = () => Promise.resolve(handleRequest(parsed));
    const task = parsed?.method === "tools/call"
      ? (toolQueue = toolQueue.then(runOne, runOne))
      : runOne();
    void task.finally(() => {
      inFlight -= 1;
      maybeExitAfterStdin();
    });
  };
  const drainBuf = (isEof) => {
    while (buf.length > 0) {
      if (useContentLength === null) {
        let lead = 0;
        while (lead < buf.length && (buf[lead] === 0x20 || buf[lead] === 0x09 || buf[lead] === 0x0d || buf[lead] === 0x0a)) {
          lead += 1;
        }
        if (lead > 0) buf = buf.subarray(lead);
        if (buf.length === 0) return;
        const firstByte = buf[0];
        if (firstByte === 0x7b || firstByte === 0x5b) {
          useContentLength = false;
        } else {
          const probe = buf.toString("utf8", 0, Math.min(32, buf.length)).toLowerCase();
          if (probe.startsWith("content-length:")) {
            useContentLength = true;
          } else if ("content-length:".startsWith(probe) && !isEof) {
            return;
          } else {
            const nl = buf.indexOf(0x0a);
            if (nl >= 0) {
              const tooBig = nl > MAX_MSG_BYTES;
              buf = buf.subarray(nl + 1);
              sendMsg({ jsonrpc: "2.0", id: null, error: { code: tooBig ? -32600 : -32700, message: tooBig ? "Message too large" : "Parse error" } });
              continue;
            }
            if (buf.length > MAX_MSG_BYTES) {
              buf = Buffer.alloc(0);
              sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Message too large" } });
              return;
            }
            if (isEof) {
              buf = Buffer.alloc(0);
              sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
            }
            return;
          }
        }
      }
      if (useContentLength) {
        const crlfEnd = buf.indexOf("\r\n\r\n");
        const lfEnd = buf.indexOf("\n\n");
        let headerEnd = -1;
        let sepLen = 4;
        if (crlfEnd >= 0 && (lfEnd < 0 || crlfEnd <= lfEnd)) {
          headerEnd = crlfEnd;
          sepLen = 4;
        } else if (lfEnd >= 0) {
          headerEnd = lfEnd;
          sepLen = 2;
        }
        if (headerEnd < 0) {
          if (isEof) {
            buf = Buffer.alloc(0);
            sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Truncated Content-Length header" } });
          } else if (buf.length > 65536) {
            buf = Buffer.alloc(0);
            sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Header too large" } });
          }
          return;
        }
        const headerText = buf.toString("utf8", 0, headerEnd);
        const hLines = headerText.split(/\r?\n/);
        const clValues = [];
        let clInvalid = false;
        for (const hl of hLines) {
          if (/^content-length[ \t]*:/i.test(hl)) {
            const vm = /^content-length:[ \t]*(\d+)[ \t]*$/i.exec(hl);
            if (!vm) { clInvalid = true; break; }
            clValues.push(Number(vm[1]));
          }
        }
        if (clInvalid || clValues.length !== 1) {
          buf = buf.subarray(headerEnd + sepLen);
          sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Content-Length header" } });
          continue;
        }
        const len = clValues[0];
        if (!Number.isSafeInteger(len) || len < 0 || len > MAX_MSG_BYTES) {
          buf = buf.subarray(headerEnd + sepLen);
          sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Content-Length" } });
          continue;
        }
        const bodyStart = headerEnd + sepLen;
        if (buf.length < bodyStart + len) {
          if (isEof) {
            buf = Buffer.alloc(0);
            sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Truncated Content-Length frame" } });
          }
          return;
        }
        const raw = buf.toString("utf8", bodyStart, bodyStart + len);
        buf = buf.subarray(bodyStart + len);
        dispatch(raw);
      } else {
        const nl = buf.indexOf(0x0a);
        if (nl < 0) {
          if (isEof) {
            const raw = buf.toString("utf8").trim();
            buf = Buffer.alloc(0);
            if (raw) dispatch(raw);
          } else if (buf.length > MAX_MSG_BYTES) {
            buf = Buffer.alloc(0);
            sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Message too large" } });
          }
          return;
        }
        if (nl > MAX_MSG_BYTES) {
          buf = buf.subarray(nl + 1);
          sendMsg({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Message too large" } });
          continue;
        }
        const raw = buf.toString("utf8", 0, nl).trim();
        buf = buf.subarray(nl + 1);
        if (!raw) continue;
        dispatch(raw);
      }
    }
  };
  process.stdin.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    drainBuf(false);
  });
  process.stdin.on("end", () => {
    drainBuf(true);
    stdinEnded = true;
    maybeExitAfterStdin();
  });
  process.on("exit", cleanup);
  process.on("SIGINT", () => { cleanup(); process.exit(0); });
  process.on("SIGTERM", () => { cleanup(); process.exit(0); });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const cli = parseArgs(process.argv.slice(2));
  if (cli.showVersion) {
    process.stdout.write(`prism-context-mcp ${MCP_VERSION}\n`);
  } else if (cli.showHelp) {
    process.stdout.write(
      `prism-context-mcp ${MCP_VERSION}\n` +
      `Usage: node prism-context-mcp.mjs [--profile=minimal|full] [--db=<path>] [--self-test] [--version] [--help]\n`
    );
  } else if (cli.selfTest) {
    const res = runSelfTest({ profile: cli.profile, dbPath: cli.dbPath });
    process.stdout.write(`${JSON.stringify(res, null, 2)}\n`);
    process.exit(res.ok && res.nodeOk ? 0 : 1);
  } else {
    startServer();
  }
}

export { buildToolsList, handleMemory, handleOutline, handleRun, openStore, resolveRunShell, retrieveBlob, runSelfTest, saveBlob };

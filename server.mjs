// Read-only background system radar, thread telemetry, Home Studio stats & Prism Context Engine for T3 Prism v0.22.6 (apiVersion 11, entries.server).
// On-demand ONLY: zero background timers, zero mutations to T3 DB or user repos, zero secret/env/header leaks.
// Sandboxed checkpoints live solely inside t3x.dataDir/checkpoints (max 5 per thread, secret-redacted).
import { execFile } from "node:child_process";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import fs from "node:fs";
import fsp from "node:fs/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { Worker } from "node:worker_threads";
import zlib from "node:zlib";

const execFileAsync = promisify(execFile);
const MAX_ROOTS = 20;
const GIT_TIMEOUT_MS = 3000;
const TELEMETRY_TTL_MS = 8000;
const TELEMETRY_CACHE_MAX = 64;
const ROOTS_TTL_MS = 15000;
const WORKER_REQ_TIMEOUT_MS = 10000;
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
    WHERE m.thread_id = ? AND m.role = 'assistant' AND julianday(m.created_at) >= julianday(?)
  `,
  turnItems: `
    SELECT
      ti.provider_turn_id,
      SUM(CASE WHEN ti.type NOT IN ('assistant_message', 'reasoning') THEN 1 ELSE 0 END) AS cnt,
      SUM(CASE WHEN ti.type IN ('compaction', 'handoff') THEN 1 ELSE 0 END) AS cmp_cnt,
      SUM(CASE WHEN ti.type IN ('command_execution', 'dynamic_tool', 'file_change', 'proposed_plan') THEN 1 ELSE 0 END) AS work_cnt,
      MIN(CASE
        WHEN ti.type IN ('reasoning', 'assistant_message', 'command_execution', 'dynamic_tool', 'file_change', 'proposed_plan')
          AND json_valid(ti.payload_json) = 1
          AND julianday(json_extract(ti.payload_json, '$.startedAt')) IS NOT NULL
          AND (t.started_at IS NULL OR julianday(json_extract(ti.payload_json, '$.startedAt')) >= julianday(t.started_at))
          AND (t.completed_at IS NULL OR julianday(json_extract(ti.payload_json, '$.startedAt')) <= julianday(t.completed_at))
        THEN julianday(json_extract(ti.payload_json, '$.startedAt'))
        ELSE NULL
      END) AS first_model_jd
    FROM orchestration_v2_projection_turn_items ti
    LEFT JOIN orchestration_v2_projection_provider_turns t
      ON t.provider_turn_id = ti.provider_turn_id
    WHERE ti.thread_id = ?
      AND ti.provider_turn_id IS NOT NULL
    GROUP BY ti.provider_turn_id
  `,
};

export const CONTEXT_QUERIES = {
  threadMeta: `
    SELECT
      t.thread_id,
      t.title,
      t.project_id,
      t.default_provider,
      t.provider_instance_id,
      t.runtime_mode,
      t.interaction_mode,
      p.workspace_root,
      pt.branch,
      pt.worktree_path
    FROM orchestration_v2_projection_threads t
    LEFT JOIN projection_projects p ON p.project_id = t.project_id
    LEFT JOIN projection_threads pt ON pt.thread_id = t.thread_id
    WHERE t.thread_id = ?
    LIMIT 1
  `,
  xrayAgg: `
    SELECT
      ti.type,
      COUNT(*) AS cnt,
      SUM(COALESCE(length(CAST(ti.payload_json AS BLOB)), 0)) AS total_bytes,
      SUM(COALESCE(length(ti.payload_json), 0)) AS total_chars
    FROM orchestration_v2_projection_turn_items ti
    WHERE ti.thread_id = ?
      AND ti.ordinal >= COALESCE((SELECT MAX(ordinal) FROM orchestration_v2_projection_turn_items WHERE thread_id = ? AND type IN ('compaction', 'handoff')), 0)
    GROUP BY ti.type
  `,
  firstUserMsg: `
    SELECT message_id, role, created_at, payload_json
    FROM orchestration_v2_projection_messages
    WHERE thread_id = ? AND role = 'user'
    ORDER BY created_at ASC, message_id ASC
    LIMIT 1
  `,
  recentMessages: `
    SELECT message_id, role, created_at, payload_json
    FROM orchestration_v2_projection_messages
    WHERE thread_id = ?
    ORDER BY created_at DESC, message_id DESC
    LIMIT 40
  `,
  recentItems: `
    SELECT turn_item_id, ordinal, type, status, payload_json
    FROM orchestration_v2_projection_turn_items
    WHERE thread_id = ?
      AND ordinal >= COALESCE((SELECT MAX(ordinal) FROM orchestration_v2_projection_turn_items WHERE thread_id = ? AND type IN ('compaction', 'handoff')), 0)
    ORDER BY ordinal DESC
    LIMIT 120
  `,
  recentItemsFallback: `
    SELECT turn_item_id, ordinal, type, status, payload_json
    FROM orchestration_v2_projection_turn_items
    WHERE thread_id = ?
    ORDER BY ordinal DESC
    LIMIT 40
  `,
  compactionCount: `
    SELECT COUNT(*) AS cnt
    FROM orchestration_v2_projection_turn_items
    WHERE thread_id = ? AND type IN ('compaction', 'handoff')
  `,
  base64Noise: `
    SELECT ti.type, ti.payload_json
    FROM orchestration_v2_projection_turn_items ti
    WHERE ti.thread_id = ?
      AND ti.ordinal >= COALESCE((SELECT MAX(ordinal) FROM orchestration_v2_projection_turn_items WHERE thread_id = ? AND type IN ('compaction', 'handoff')), 0)
      AND length(ti.payload_json) > 512
      AND instr(ti.payload_json, 'data:image/') > 0
    ORDER BY ti.ordinal DESC
    LIMIT 201
  `,
};

// >>> CONTEXT_ENGINE_BEGIN (auto-synced from context-engine.mjs — do not edit directly)
// MIT License — Prism Context Engine v0.22.6
// Pure ESM, zero Node/DOM/UI dependencies. Drop-in portable context X-Ray,
// deterministic 0-token pruning, 6-section structured Memory Capsule builder,
// secret redaction, and 3-track per-engine compaction router.
//
// Usage:
//   import {
//     buildContextXRay,
//     buildMemoryCapsule,
//     resolveEngineCompactionStrategy,
//     nextHandoffTitle,
//     pruneCommandOutput,
//     dedupeToolCalls,
//     redactSecrets,
//   } from "./context-engine.mjs";

const CONTEXT_ENGINE_VERSION = "0.22.6";

// >>> PRISM_REDACT_EXPORT_BEGIN (single source synced into physics.js)
const _CRED_KEY_STEM = "(?:[A-Za-z][A-Za-z0-9_-]{0,32}[_-])?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)";
const _CRED_ALL_KEYS = `(?:${_CRED_KEY_STEM}|(?:proxy[_-])?authorization|(?:set[_-])?cookie|x[_-]api[_-]key|x[_-]auth[_-]token|x[_-]access[_-]token)`;
const _CRED_STRUCT_KEYS = `(?:${_CRED_ALL_KEYS}|(?:[A-Za-z][A-Za-z0-9_-]{0,32}[_-])?credentials?)`;
const _CRED_PROSE_KEYS = "(?:secret[ \\t]+access[ \\t]+key|access[ \\t]+key(?:[ \\t]+id)?|api[ \\t]+(?:key|token|secret)|access[ \\t]+token|refresh[ \\t]+token|auth[ \\t]+token|session[ \\t]+token|bearer[ \\t]+token|client[ \\t]+secret|private[ \\t]+key|secret[ \\t]+key)";
const _CRED_KV_KEYS = `(?:${_CRED_ALL_KEYS}|${_CRED_PROSE_KEYS})`;
const _CRED_KV_STRUCT_KEYS = `(?:${_CRED_STRUCT_KEYS}|${_CRED_PROSE_KEYS})`;
const _CRED_OBJ_KEY_ONLY_RE = new RegExp(`^${_CRED_KV_STRUCT_KEYS}$`, "i");
const _CRED_PWSH_FLAG_RE = /^-(?:(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|credential(?:s)?|bearer)$/i;
const _CRED_PWSH_FLAG_EQ_RE = /^(-(?:(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|credential(?:s)?|bearer)[:=])([\s\S]+)$/i;
const REDACT_AUTH_URI_USER_RE = /(\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\/\s:@"'`<>]+:)([^\/\s@"'`<>]+)(@)/gi;
const REDACT_AUTH_URI_ANON_RE = /(\b[a-z][a-z0-9+.-]{1,15}:\/\/:)([^\/\s@"'`<>]+)(@)/gi;
const REDACT_ENV_RE = new RegExp(String.raw`((?:\\[nrt]|\b)${_CRED_KEY_STEM}[ \t]*=[ \t]*)(?:("(?:\\[\s\S]|[^"\\\r\n]){1,}")|('(?:\\[\s\S]|[^'\\\r\n]){1,}')|([^\s"',;\x60}{\[\]\\]{3,}))`, "gi");
const _CLI_LONG_AUTH_RE = /^--(?:(?:[a-z0-9_-]*-)?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|user|proxy-user|auth|bearer|credentials)$/i;
const _CLI_LONG_AUTH_EQ_RE = /^(--(?:(?:[a-z0-9_-]*-)?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|user|proxy-user|auth|bearer|credentials|basic)=)([\s\S]+)$/i;
const _CLI_SHORT_U_RE = /^(-[a-tv-zA-TV-Z0-9]*[uU])(=)?([\s\S]*)$/;
const _ENV_PREFIX_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;
const _CRED_KEY_ONLY_RE = new RegExp(`^${_CRED_KEY_STEM}$`, "i");
const _SHELL_WRAPPER_CMDS = new Set(["env", "sudo", "command", "nohup", "time", "exec", "timeout", "nice"]);
const _SHELL_LAUNCHERS = new Set(["powershell", "pwsh", "cmd", "bash", "sh", "zsh", "dash", "ksh", "ash"]);
const _NET_AUTH_CLIENTS = new Set(["curl", "wget", "httpie", "http", "https", "aria2c", "lftp", "ftp", "sftp", "psql", "mysql", "mariadb", "smbclient"]);
const _NON_AUTH_SHORT_U_CMDS = new Set(["git", "python", "python3", "py", "sort", "uniq", "grep", "rg", "findstr", "sed", "awk", "tee", "touch", "ls", "cp", "mv", "rm", "diff", "comm", "paste", "cut", "env", "printenv"]);

function _cliBaseCmd(tok) {
  const s = _unquoteShellWord(tok, false).trim();
  const parts = s.split(/[\\/]/);
  return (parts[parts.length - 1] || "").replace(/\.(?:exe|cmd|bat)$/i, "").toLowerCase();
}

function _stripTokQuotes(tok, inJsonStr) {
  const s = String(tok || "");
  if (inJsonStr && s.startsWith('\\"') && s.endsWith('\\"') && s.length >= 4) {
    let closedEarly = false;
    for (let i = 2; i < s.length - 2; i += 1) {
      if (s[i] === "\\" && s[i + 1] === '"') { closedEarly = true; break; }
      if (s[i] === "\\" && i + 1 < s.length - 2) i += 1;
    }
    if (!closedEarly) return { inner: s.slice(2, -2), quote: '\\"' };
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const q = s[0];
    if (s.length >= 2) {
      let closedEarly = false;
      for (let i = 1; i < s.length - 1; i += 1) {
        if (q === '"' && s[i] === "\\" && i + 1 < s.length - 1) { i += 1; continue; }
        if (s[i] === q) { closedEarly = true; break; }
      }
      if (!closedEarly) return { inner: s.slice(1, -1), quote: q };
    }
  }
  return { inner: s, quote: "" };
}

function _unquoteShellWord(tok, inJsonStr) {
  const s = String(tok || "");
  if (!s) return "";
  let out = "";
  let quote = "";
  let escDq = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (escDq) {
      if (ch === "\\" && s[i + 1] === '"') { escDq = false; i += 1; continue; }
      if (ch === "\\" && i + 1 < s.length) { out += s[i + 1]; i += 1; continue; }
      out += ch;
      continue;
    }
    if (quote === "'") {
      if (ch === "'") { quote = ""; continue; }
      out += ch;
      continue;
    }
    if (quote === '"') {
      if (ch === '"') { quote = ""; continue; }
      if (ch === "\\" && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === "\\" || s[i + 1] === "$" || s[i + 1] === "`")) {
        out += s[i + 1];
        i += 1;
        continue;
      }
      out += ch;
      continue;
    }
    if (inJsonStr && ch === "\\" && s[i + 1] === '"') { escDq = true; i += 1; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "\\" && i + 1 < s.length && !inJsonStr) { out += s[i + 1]; i += 1; continue; }
    out += ch;
  }
  return out;
}

function _unescapeDoubleQuotedShell(s) {
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "\\" && i + 1 < s.length && (s[i + 1] === "\\" || s[i + 1] === '"')) {
      out += s[i + 1];
      i += 1;
    } else {
      out += s[i];
    }
  }
  return out;
}

function _escapeDoubleQuotedShell(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function _wrapperOptionTakesArg(wrapperCmd, unqTok) {
  if (!wrapperCmd || !unqTok || !unqTok.startsWith("-") || unqTok === "--") return false;
  if (wrapperCmd === "sudo") return /^-[ABEHikKnPSVv]*[ugCDhprtTU]$/.test(unqTok) || /^--(?:user|group|chdir|host|prompt|role|type|command-timeout|other-user)$/i.test(unqTok);
  if (wrapperCmd === "env") return /^-[iv0]*[uCS]$/.test(unqTok) || /^--(?:unset|chdir|split-string)$/i.test(unqTok);
  if (wrapperCmd === "nice") return unqTok === "-n" || /^--adjustment$/i.test(unqTok);
  if (wrapperCmd === "timeout") return /^-[pv]*[ks]$/.test(unqTok) || /^--(?:kill-after|signal)$/i.test(unqTok);
  if (wrapperCmd === "time") return /^-p*[fo]$/.test(unqTok) || /^--(?:format|output)$/i.test(unqTok);
  if (wrapperCmd === "exec") return /^-[cl]*a$/.test(unqTok);
  return false;
}

function _isShellLauncherBodyFlag(cmdHead, unqTok) {
  if (!_SHELL_LAUNCHERS.has(cmdHead) || !unqTok) return false;
  if (cmdHead === "powershell" || cmdHead === "pwsh") return /^-(?:c|cmd|command)$/i.test(unqTok);
  if (cmdHead === "cmd") return /^\/[cksd]$/i.test(unqTok);
  return /^-[a-zA-Z]*c[a-zA-Z]*$/.test(unqTok);
}

function _isBenignCliVal(inner, isShortU) {
  if (!inner || inner === "[REDACTED]" || inner === "[REDACTED_PRIVATE_KEY]") return true;
  if (!isShortU && /^(?:true|false|null|none|undefined)$/i.test(inner)) return true;
  return false;
}

function _redactCliVal(rawVal, inJsonStr, isShortU) {
  let trail = "";
  let body = String(rawVal || "");
  while (body.length > 0 && (body.endsWith(",") || body.endsWith(")"))) {
    const ch = body[body.length - 1];
    if (ch === ")") {
      let opens = 0;
      let closes = 0;
      for (let pi = 0; pi < body.length; pi += 1) {
        if (body[pi] === "(") opens += 1;
        else if (body[pi] === ")") closes += 1;
      }
      if (closes <= opens) break;
    }
    if (ch === ",") {
      const qCheck = _stripTokQuotes(body, inJsonStr);
      if (!qCheck.quote) break;
    }
    trail = ch + trail;
    body = body.slice(0, -1);
  }
  const { inner, quote } = _stripTokQuotes(body, inJsonStr);
  const unq = quote ? inner : _unquoteShellWord(body, inJsonStr);
  if (_isBenignCliVal(unq, isShortU)) return rawVal;
  if (quote === '\\"') return `\\"[REDACTED]\\"${trail}`;
  if (quote === '"') return `"[REDACTED]"${trail}`;
  if (quote === "'") return `'[REDACTED]'${trail}`;
  return `[REDACTED]${trail}`;
}

function _readShellToken(s, start, inJsonStr) {
  const len = s.length;
  let i = start;
  const stack = [];
  while (i < len) {
    const ch = s[i];
    const top = stack.length ? stack[stack.length - 1] : "";
    if (!top) {
      if (inJsonStr && ch === '"') break;
      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === ";" || ch === "|" || ch === "&" || ch === "(" || ch === ")") break;
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (inJsonStr && ch === "\\" && i + 1 < len) {
        const nxt = s[i + 1];
        if (nxt === "n" || nxt === "r" || nxt === "t") break;
        if (nxt === '"') { stack.push("escDq"); i += 2; continue; }
        i += 2;
        continue;
      }
      if (ch === '"') { stack.push("dq"); i += 1; continue; }
      if (ch === "'") { stack.push("sq"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { i += 2; continue; }
      i += 1;
      continue;
    }
    if (top === "sq") {
      if (inJsonStr && ch === "\\" && (s[i + 1] === "n" || s[i + 1] === "r")) break;
      if (ch === "'") { stack.pop(); i += 1; continue; }
      i += 1;
      continue;
    }
    if (top === "dq") {
      if (ch === '"') { stack.pop(); i += 1; continue; }
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) {
        if (inJsonStr && (s[i + 1] === "n" || s[i + 1] === "r")) break;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (top === "escDq") {
      if (ch === "\\" && s[i + 1] === "\\" && s[i + 2] === "\\" && s[i + 3] === '"') { i += 4; continue; }
      if (ch === "\\" && s[i + 1] === '"') { stack.pop(); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) {
        if (s[i + 1] === "n" || s[i + 1] === "r") break;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (top === "cmdSub") {
      if (ch === ")") { stack.pop(); i += 1; continue; }
      if (ch === "(") { stack.push("cmdSub"); i += 1; continue; }
    } else if (top === "paramExp") {
      if (ch === "}") { stack.pop(); i += 1; continue; }
      if (ch === "{") { stack.push("paramExp"); i += 1; continue; }
    } else if (top === "bt") {
      if (ch === "`") { stack.pop(); i += 1; continue; }
    }
    if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
    if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
    if (ch === "`" && top !== "bt") { stack.push("bt"); i += 1; continue; }
    if (inJsonStr && ch === "\\" && s[i + 1] === '"') { stack.push("escDq"); i += 2; continue; }
    if (ch === '"') { stack.push("dq"); i += 1; continue; }
    if (ch === "'") { stack.push("sq"); i += 1; continue; }
    if (ch === "\\" && i + 1 < len) {
      if (inJsonStr && (s[i + 1] === "n" || s[i + 1] === "r")) break;
      i += 2;
      continue;
    }
    i += 1;
  }
  return i;
}

function _isLikelyLongFlag(tok) {
  const unq = _unquoteShellWord(tok, false);
  return unq === "--" || (/^--[a-z][a-z0-9-]*$/i.test(unq) && !unq.includes(":") && !unq.includes("="));
}

function _redactCommandSubsInToken(tok, depth, inJsonStr) {
  const s = String(tok || "");
  if (!s || depth > 3 || (!s.includes("$(") && !s.includes("`"))) return s;
  let out = "";
  let i = 0;
  const len = s.length;
  let quote = "";
  let escDq = false;
  let changed = false;
  while (i < len) {
    const ch = s[i];
    if (quote === "'") {
      out += ch;
      if (ch === "'") quote = "";
      i += 1;
      continue;
    }
    if (escDq) {
      if (ch === "\\" && s[i + 1] === '"') { out += '\\"'; escDq = false; i += 2; continue; }
      if (ch === "\\" && i + 1 < len && (s[i + 1] === "$" || s[i + 1] === "`" || s[i + 1] === "\\")) { out += s.slice(i, i + 2); i += 2; continue; }
    } else if (quote === '"') {
      if (ch === '"') { out += ch; quote = ""; i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { out += s.slice(i, i + 2); i += 2; continue; }
    } else {
      if (inJsonStr && ch === "\\" && s[i + 1] === '"') { out += '\\"'; escDq = true; i += 2; continue; }
      if (ch === '"' || ch === "'") { out += ch; quote = ch; i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { out += s.slice(i, i + 2); i += 2; continue; }
    }
    if (ch === "$" && s[i + 1] === "(") {
      let j = i + 2;
      let pDepth = 1;
      let iq = "";
      while (j < len && pDepth > 0) {
        const c = s[j];
        if (iq === "'") {
          if (c === "'") iq = "";
          j += 1;
          continue;
        }
        if (iq === '"') {
          if (c === "\\" && j + 1 < len) { j += 2; continue; }
          if (c === '"') iq = "";
          j += 1;
          continue;
        }
        if (c === "\\" && j + 1 < len) { j += 2; continue; }
        if (c === '"' || c === "'") { iq = c; j += 1; continue; }
        if (c === "(") pDepth += 1;
        else if (c === ")") pDepth -= 1;
        j += 1;
      }
      if (pDepth === 0) {
        const inner = s.slice(i + 2, j - 1);
        const red = redactCliArgs(inner, depth + 1);
        if (red !== inner) changed = true;
        out += `$(${red})`;
        i = j;
        continue;
      }
      const inner = s.slice(i + 2);
      const red = redactCliArgs(inner, depth + 1);
      if (red !== inner) changed = true;
      out += `$(${red}`;
      i = len;
      continue;
    }
    if (ch === "`") {
      let j = i + 1;
      while (j < len) {
        if (s[j] === "\\" && j + 1 < len) { j += 2; continue; }
        if (s[j] === "`") break;
        j += 1;
      }
      const closed = j < len && s[j] === "`";
      const rawInner = s.slice(i + 1, j);
      const decoded = rawInner.replace(/\\([\\`$])/g, "$1");
      const red = redactCliArgs(decoded, depth + 1);
      if (red !== decoded) {
        changed = true;
        const reEsc = red.replace(/\\/g, "\\\\").replace(/`/g, "\\`");
        out += closed ? `\`${reEsc}\`` : `\`${reEsc}`;
      } else {
        out += closed ? s.slice(i, j + 1) : s.slice(i);
      }
      i = closed ? j + 1 : len;
      continue;
    }
    out += ch;
    i += 1;
  }
  return changed ? out : s;
}

function _redactArgvList(argv, depth) {
  let cmdHead = "";
  let wrapperMode = "";
  let wrapperSkipNext = 0;
  let wrapperNeedsDuration = false;
  let expectShellBody = false;
  let pendingFlag = null;
  let changed = false;
  const isWinDrivePath = (v) => /^[A-Za-z]:[\\/]/.test(v);
  const out = argv.map((rawEl) => {
    const tok = String(rawEl ?? "");
    if (expectShellBody) {
      expectShellBody = false;
      cmdHead = "";
      const redBody = redactCliArgs(tok, depth + 1);
      if (redBody !== tok) changed = true;
      return redBody;
    }
    if (pendingFlag) {
      const pf = pendingFlag;
      pendingFlag = null;
      if (pf.kind === "long") {
        if (!_isLikelyLongFlag(tok)) {
          if (!_isBenignCliVal(tok, false)) { changed = true; return "[REDACTED]"; }
          return tok;
        }
      } else {
        const skipWin = isWinDrivePath(tok) && !pf.isNetClient;
        if (!skipWin && (tok.includes(":") || (pf.isNetClient && !_isLikelyLongFlag(tok)))) {
          if (!_isBenignCliVal(tok, true)) { changed = true; return "[REDACTED]"; }
          return tok;
        }
      }
    }
    if (!cmdHead) {
      if (wrapperSkipNext > 0) {
        wrapperSkipNext -= 1;
        return tok;
      }
      if (wrapperMode) {
        if (tok === "--") { wrapperMode = ""; wrapperNeedsDuration = false; return tok; }
        if (tok.startsWith("-")) {
          if (_wrapperOptionTakesArg(wrapperMode, tok)) wrapperSkipNext = 1;
          return tok;
        }
        if (wrapperNeedsDuration && /^\d+(?:\.\d+)?[smhd]?$/i.test(tok)) {
          wrapperNeedsDuration = false;
          return tok;
        }
      }
      if (_ENV_PREFIX_RE.test(tok)) {
        const eqIdx = tok.indexOf("=");
        const k = tok.slice(0, eqIdx);
        const v = tok.slice(eqIdx + 1);
        if (_CRED_KEY_ONLY_RE.test(k) && !_isBenignCliVal(_unquoteShellWord(v, false), false)) {
          changed = true;
          return `${k}=${_redactCliVal(v, false, false)}`;
        }
        const sub = _redactCommandSubsInToken(tok, depth, false);
        if (sub !== tok) changed = true;
        return sub;
      }
      const base = _cliBaseCmd(tok);
      if (_SHELL_WRAPPER_CMDS.has(base)) {
        wrapperMode = base;
        wrapperNeedsDuration = base === "timeout";
        return tok;
      }
      if (base && !base.startsWith("-")) {
        cmdHead = base;
        wrapperMode = "";
        wrapperNeedsDuration = false;
      }
      return tok;
    }
    if (_isShellLauncherBodyFlag(cmdHead, tok)) {
      expectShellBody = true;
      return tok;
    }
    const eqMatch = _CLI_LONG_AUTH_EQ_RE.exec(tok) || _CRED_PWSH_FLAG_EQ_RE.exec(tok);
    if (eqMatch) {
      const redVal = _isBenignCliVal(eqMatch[2], false) ? eqMatch[2] : "[REDACTED]";
      if (redVal !== eqMatch[2]) changed = true;
      return `${eqMatch[1]}${redVal}`;
    }
    if (_CLI_LONG_AUTH_RE.test(tok) || _CRED_PWSH_FLAG_RE.test(tok)) {
      pendingFlag = { kind: "long", isNetClient: true };
      return tok;
    }
    const shortMatch = _CLI_SHORT_U_RE.exec(tok);
    if (shortMatch && !_NON_AUTH_SHORT_U_CMDS.has(cmdHead)) {
      const flagPart = shortMatch[1];
      const eqSign = shortMatch[2] || "";
      const restVal = shortMatch[3] || "";
      const isNetClient = _NET_AUTH_CLIENTS.has(cmdHead);
      if (eqSign) {
        if (restVal && !(isWinDrivePath(restVal) && !isNetClient) && !_isBenignCliVal(restVal, true)) {
          changed = true;
          return `${flagPart}=[REDACTED]`;
        }
      } else if (restVal) {
        if ((restVal.includes(":") || isNetClient) && !(isWinDrivePath(restVal) && !isNetClient) && !_isBenignCliVal(restVal, true)) {
          changed = true;
          return `${flagPart}[REDACTED]`;
        }
      } else {
        pendingFlag = { kind: "shortU", isNetClient };
        return tok;
      }
    }
    if (tok.includes(";") || tok.includes("|") || tok.includes("&") || tok.includes("\n") || tok.includes("$(") || tok.includes("`") || tok.includes("{") || tok.includes("[")) {
      const red = redactCliArgs(tok, depth + 1);
      if (red !== tok) changed = true;
      return red;
    }
    return tok;
  });
  return { out, changed };
}

function _skipJsonWs(s, pos) {
  let i = pos;
  while (i < s.length && (s[i] === " " || s[i] === "\t" || s[i] === "\n" || s[i] === "\r")) i += 1;
  return i;
}

function _scanJsonStrEnd(s, start) {
  let i = start + 1;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\") { i += 2; continue; }
    if (ch === '"') return i + 1;
    i += 1;
  }
  return -1;
}

function _tryRedactJsonAt(s, start, depth, jsonDepth = 0, budget = { nodes: 0, maxNodes: 2048 }) {
  if (jsonDepth > 6 || !budget || budget.nodes >= budget.maxNodes) return null;
  budget.nodes += 1;
  const ch = s[start];
  if (ch !== "{" && ch !== "[") return null;
  if (ch === "{") {
    let i = _skipJsonWs(s, start + 1);
    let out = s.slice(start, i);
    let changed = false;
    if (s[i] === "}") return { end: i + 1, text: s.slice(start, i + 1), changed: false };
    while (i < s.length) {
      if (budget.nodes >= budget.maxNodes) return null;
      if (s[i] !== '"') return null;
      const kEnd = _scanJsonStrEnd(s, i);
      if (kEnd < 0) return null;
      let parsedKey = "";
      try { parsedKey = String(JSON.parse(s.slice(i, kEnd)) || ""); } catch { return null; }
      let j = _skipJsonWs(s, kEnd);
      if (s[j] !== ":") return null;
      const vStart = _skipJsonWs(s, j + 1);
      out += s.slice(i, vStart);
      const valRes = _tryRedactJsonValue(s, vStart, depth, jsonDepth + 1, budget);
      if (!valRes) return null;
      if (_CRED_OBJ_KEY_ONLY_RE.test(parsedKey)) {
        const rawVal = s.slice(vStart, valRes.end).trim();
        if (!/^(?:true|false|null|"?\[REDACTED(?:_PRIVATE_KEY)?\]"?)$/i.test(rawVal)) {
          out += '"[REDACTED]"';
          changed = true;
        } else {
          out += valRes.text;
          if (valRes.changed) changed = true;
        }
      } else {
        out += valRes.text;
        if (valRes.changed) changed = true;
      }
      const after = _skipJsonWs(s, valRes.end);
      out += s.slice(valRes.end, after);
      if (s[after] === "}") return { end: after + 1, text: out + "}", changed };
      if (s[after] !== ",") return null;
      const nxt = _skipJsonWs(s, after + 1);
      out += s.slice(after, nxt);
      i = nxt;
    }
    return null;
  }
  // Array '['
  let i = _skipJsonWs(s, start + 1);
  if (s[i] === "]") return { end: i + 1, text: s.slice(start, i + 1), changed: false };
  const slots = [];
  let allStrings = true;
  while (i < s.length) {
    if (budget.nodes >= budget.maxNodes) return null;
    const valRes = _tryRedactJsonValue(s, i, depth, jsonDepth + 1, budget);
    if (!valRes) return null;
    if (!valRes.isString) allStrings = false;
    const after = _skipJsonWs(s, valRes.end);
    slots.push({ start: i, end: valRes.end, after, raw: s.slice(i, valRes.end), res: valRes });
    if (s[after] === "]") {
      if (allStrings && slots.length >= 2) {
        const decoded = [];
        for (const sl of slots) {
          try { decoded.push(JSON.parse(sl.raw)); } catch { allStrings = false; break; }
        }
        if (allStrings) {
          const argvRes = _redactArgvList(decoded, depth);
          let anyChanged = argvRes.changed;
          let out = s.slice(start, slots[0].start);
          for (let si = 0; si < slots.length; si += 1) {
            const sl = slots[si];
            if (argvRes.out[si] !== decoded[si]) {
              out += JSON.stringify(argvRes.out[si]);
              anyChanged = true;
            } else {
              out += sl.res.text;
              if (sl.res.changed) anyChanged = true;
            }
            const nextStart = si + 1 < slots.length ? slots[si + 1].start : after + 1;
            out += s.slice(sl.end, nextStart);
          }
          return anyChanged
            ? { end: after + 1, text: out, changed: true }
            : { end: after + 1, text: s.slice(start, after + 1), changed: false };
        }
      }
      let out = s.slice(start, slots[0].start);
      let changed = false;
      for (let si = 0; si < slots.length; si += 1) {
        const sl = slots[si];
        out += sl.res.text;
        if (sl.res.changed) changed = true;
        const nextStart = si + 1 < slots.length ? slots[si + 1].start : after + 1;
        out += s.slice(sl.end, nextStart);
      }
      return { end: after + 1, text: out, changed };
    }
    if (s[after] !== ",") return null;
    i = _skipJsonWs(s, after + 1);
  }
  return null;
}

function _tryRedactJsonValue(s, start, depth, jsonDepth, budget) {
  const ch = s[start];
  if (ch === "{" || ch === "[") {
    const res = _tryRedactJsonAt(s, start, depth, jsonDepth, budget);
    return res ? { ...res, isString: false } : null;
  }
  if (ch === '"') {
    const end = _scanJsonStrEnd(s, start);
    if (end < 0) return null;
    const raw = s.slice(start, end);
    let decoded;
    try { decoded = JSON.parse(raw); } catch { return null; }
    const red = redactCliArgs(decoded, depth + 1);
    return { end, text: red === decoded ? raw : JSON.stringify(red), changed: red !== decoded, isString: true };
  }
  const primM = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(s.slice(start, start + 64));
  if (primM) {
    return { end: start + primM[0].length, text: primM[0], changed: false, isString: false };
  }
  return null;
}

function redactCliArgs(text, depth = 0) {
  const s = String(text ?? "");
  if (!s || depth > 3 || (!s.includes("-") && !s.includes("/") && !s.includes("$(") && !s.includes("`") && !s.includes("=") && !s.includes("{") && !s.includes("["))) return s;
  let out = "";
  let i = 0;
  const len = s.length;
  let inJsonStr = false;
  let cmdHead = "";
  let wrapperMode = "";
  let wrapperSkipNext = 0;
  let wrapperNeedsDuration = false;
  let prevNonWs = "";
  let expectShellBody = false;
  let pendingFlag = null; // { kind: "long" | "shortU", isNetClient: boolean }

  const isWinDrivePath = (v) => /^[A-Za-z]:[\\/]/.test(v);
  const resetCmdState = () => {
    cmdHead = "";
    wrapperMode = "";
    wrapperSkipNext = 0;
    wrapperNeedsDuration = false;
    expectShellBody = false;
    pendingFlag = null;
  };

  while (i < len) {
    const ch = s[i];
    if (inJsonStr && ch === '"') {
      out += ch;
      inJsonStr = false;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !pendingFlag && (ch === "{" || ch === "[")) {
      const jsonRes = _tryRedactJsonAt(s, i, depth, 0, { nodes: 0, maxNodes: 2048 });
      if (jsonRes) {
        out += jsonRes.text;
        prevNonWs = jsonRes.text[jsonRes.text.length - 1] || prevNonWs;
        i = jsonRes.end;
        continue;
      }
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && (ch === "{" || ch === "}" || ch === "[" || ch === "]" || ch === "," || ch === ":")) {
      out += ch;
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && ch === '"' && (prevNonWs === ":" || prevNonWs === "," || prevNonWs === "[")) {
      out += ch;
      inJsonStr = true;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && ch === '"' && prevNonWs === "{") {
      const kEnd = _scanJsonStrEnd(s, i);
      if (kEnd > i) {
        out += s.slice(i, kEnd);
        prevNonWs = '"';
        i = kEnd;
        continue;
      }
    }
    if (ch === ";" || ch === "|" || ch === "&" || ch === "\n" || ch === "\r" || ch === "(" || ch === ")") {
      out += ch;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (inJsonStr && ch === "\\" && i + 1 < len && (s[i + 1] === "n" || s[i + 1] === "r" || s[i + 1] === "t")) {
      out += s.slice(i, i + 2);
      if (s[i + 1] !== "t") resetCmdState();
      i += 2;
      continue;
    }
    if (ch === " " || ch === "\t") {
      out += ch;
      i += 1;
      continue;
    }
    const end = _readShellToken(s, i, inJsonStr);
    if (end <= i) {
      out += ch;
      prevNonWs = ch;
      i += 1;
      continue;
    }
    const tok = s.slice(i, end);
    const unqTok = _unquoteShellWord(tok, inJsonStr);
    const hadPrev = prevNonWs;
    i = end;
    prevNonWs = tok[tok.length - 1] || prevNonWs;

    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && (hadPrev === ":" || hadPrev === "," || hadPrev === "[")) {
      if (/^(?:-?\d+(?:\.\d+)?|true|false|null)$/i.test(unqTok)) {
        out += tok;
        continue;
      }
    }

    if (expectShellBody) {
      expectShellBody = false;
      const unwrapped = _stripTokQuotes(tok, inJsonStr);
      if (unwrapped.quote) {
        const isDq = unwrapped.quote === '"';
        const decoded = isDq ? _unescapeDoubleQuotedShell(unwrapped.inner) : unwrapped.inner;
        const innerRed = redactCliArgs(decoded, depth + 1);
        if (innerRed === decoded) out += tok;
        else out += `${unwrapped.quote}${isDq ? _escapeDoubleQuotedShell(innerRed) : innerRed}${unwrapped.quote}`;
        resetCmdState();
        continue;
      }
      const decodedBare = _unquoteShellWord(tok, inJsonStr);
      const innerBareRed = redactCliArgs(decodedBare, depth + 1);
      if (innerBareRed !== decodedBare) {
        out += innerBareRed.replace(/\\/g, "\\\\").replace(/ /g, "\\ ").replace(/"/g, '\\"');
        resetCmdState();
        continue;
      }
      resetCmdState();
    }

    if (pendingFlag) {
      const pf = pendingFlag;
      pendingFlag = null;
      if (pf.kind === "long") {
        if (!_isLikelyLongFlag(tok)) {
          out += _redactCliVal(tok, inJsonStr, false);
          continue;
        }
      } else {
        const skipWin = isWinDrivePath(unqTok) && !pf.isNetClient;
        if (!skipWin && (unqTok.includes(":") || (pf.isNetClient && !_isLikelyLongFlag(tok)))) {
          out += _redactCliVal(tok, inJsonStr, true);
          continue;
        }
      }
    }

    if (!cmdHead) {
      if (wrapperSkipNext > 0) {
        wrapperSkipNext -= 1;
        out += tok;
        continue;
      }
      if (wrapperMode) {
        if (unqTok === "--") {
          wrapperMode = "";
          wrapperNeedsDuration = false;
          out += tok;
          continue;
        }
        if (unqTok.startsWith("-")) {
          if (_wrapperOptionTakesArg(wrapperMode, unqTok)) wrapperSkipNext = 1;
          out += tok;
          continue;
        }
        if (wrapperNeedsDuration && /^\d+(?:\.\d+)?[smhd]?$/i.test(unqTok)) {
          wrapperNeedsDuration = false;
          out += tok;
          continue;
        }
      }
      if (_ENV_PREFIX_RE.test(unqTok)) {
        const eqU = unqTok.indexOf("=");
        const envKey = unqTok.slice(0, eqU);
        const outerEnvQ = _stripTokQuotes(tok, inJsonStr);
        if (_CRED_KEY_ONLY_RE.test(envKey)) {
          const envBody = outerEnvQ.quote ? outerEnvQ.inner : tok;
          const eqRaw = envBody.indexOf("=");
          if (eqRaw > 0) {
            const rawVal = envBody.slice(eqRaw + 1);
            const redVal = _redactCliVal(rawVal, inJsonStr, false);
            out += outerEnvQ.quote ? `${outerEnvQ.quote}${envBody.slice(0, eqRaw + 1)}${redVal}${outerEnvQ.quote}` : `${envBody.slice(0, eqRaw + 1)}${redVal}`;
            continue;
          }
        }
        out += _redactCommandSubsInToken(tok, depth, inJsonStr);
        continue;
      }
      const base = _cliBaseCmd(tok);
      if (_SHELL_WRAPPER_CMDS.has(base)) {
        wrapperMode = base;
        wrapperNeedsDuration = base === "timeout";
        out += tok;
        continue;
      }
      if (base && !base.startsWith("-")) {
        cmdHead = base;
        wrapperMode = "";
        wrapperNeedsDuration = false;
      }
    } else if (_isShellLauncherBodyFlag(cmdHead, unqTok)) {
      expectShellBody = true;
      out += tok;
      continue;
    }

    const outerQ = _stripTokQuotes(tok, inJsonStr);
    const eqMatch = _CLI_LONG_AUTH_EQ_RE.exec(unqTok) || _CRED_PWSH_FLAG_EQ_RE.exec(unqTok);
    if (eqMatch) {
      const red = _isBenignCliVal(eqMatch[2], false) ? eqMatch[2] : "[REDACTED]";
      if (outerQ.quote && red !== eqMatch[2]) out += `${outerQ.quote}${eqMatch[1]}${red}${outerQ.quote}`;
      else if (red === eqMatch[2]) out += tok;
      else out += `${eqMatch[1]}${red}`;
      continue;
    }
    if (_CLI_LONG_AUTH_RE.test(unqTok) || _CRED_PWSH_FLAG_RE.test(unqTok)) {
      pendingFlag = { kind: "long", isNetClient: true };
      out += tok;
      continue;
    }
    const shortMatch = _CLI_SHORT_U_RE.exec(unqTok);
    if (shortMatch && !_NON_AUTH_SHORT_U_CMDS.has(cmdHead)) {
      const flagPart = shortMatch[1];
      const eqSign = shortMatch[2] || "";
      const restVal = shortMatch[3] || "";
      const isNetClient = _NET_AUTH_CLIENTS.has(cmdHead);
      if (eqSign) {
        if (restVal && !(isWinDrivePath(restVal) && !isNetClient)) {
          if (!_isBenignCliVal(restVal, true)) {
            out += outerQ.quote ? `${outerQ.quote}${flagPart}=[REDACTED]${outerQ.quote}` : `${flagPart}=[REDACTED]`;
          } else {
            out += tok;
          }
          continue;
        }
      } else if (restVal) {
        const hasQuotedOrColon = restVal.includes(":") || tok.includes('"') || tok.includes("'") || isNetClient;
        if (hasQuotedOrColon && !(isWinDrivePath(restVal) && !isNetClient)) {
          if (!_isBenignCliVal(restVal, true)) {
            out += outerQ.quote ? `${outerQ.quote}${flagPart}[REDACTED]${outerQ.quote}` : `${flagPart}[REDACTED]`;
          } else {
            out += tok;
          }
          continue;
        }
      } else {
        pendingFlag = { kind: "shortU", isNetClient };
        out += tok;
        continue;
      }
    }
    if (_ENV_PREFIX_RE.test(unqTok)) {
      const eqU = unqTok.indexOf("=");
      const envKey = unqTok.slice(0, eqU);
      if (_CRED_KEY_ONLY_RE.test(envKey)) {
        const envBody = outerQ.quote ? outerQ.inner : tok;
        const eqRaw = envBody.indexOf("=");
        if (eqRaw > 0) {
          const rawVal = envBody.slice(eqRaw + 1);
          const redVal = _redactCliVal(rawVal, inJsonStr, false);
          out += outerQ.quote ? `${outerQ.quote}${envBody.slice(0, eqRaw + 1)}${redVal}${outerQ.quote}` : `${envBody.slice(0, eqRaw + 1)}${redVal}`;
          continue;
        }
      }
    }
    out += _redactCommandSubsInToken(tok, depth, inJsonStr);
  }
  return out;
}
const REDACT_ASSIGN_ESC_RE = new RegExp(String.raw`((?:(?:^|[\s;|&("']|\\[nrt])--(?:[a-z0-9_-]*-)?|\\[nrt]|\b)${_CRED_KEY_STEM}[ \t]*=[ \t]*)\\"((?:\\\\\\\\|\\\\\\"|[^"\\\r\n]){1,})\\"`, "gi");
const REDACT_DJSON_STR_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\\")((?:\\\\\\\\|\\\\\\"|\\\\(?:\r\n|[^"\\])|[^"\\\r\n]){1,})(\\"|\\?$)`, "gi");
const REDACT_DJSON_ARR_KEY_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\[)`, "gi");
const REDACT_DJSON_OBJ_KEY_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\{)`, "gi");
const REDACT_DJSON_NUM_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*)(-?\d+(?:\.\d+)?)\b`, "gi");
const REDACT_ARR_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*\[)((?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[^\]"'\x60])+)(\])`, "gi");
const REDACT_DQ_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*")((?:\\(?:\r\n|[\s\S])|[^"\\\r\n]){3,})("|\\?$|\\?\r?\n)`, "gi");
const REDACT_SQ_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*')((?:\\(?:\r\n|[\s\S])|[^'\\\r\n]){3,})('|\\?$|\\?\r?\n)`, "gi");
const REDACT_BT_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*\x60)((?:\\(?:\r\n|[\s\S])|[^\x60\\]){3,})(\x60|\\?$)`, "gi");
const REDACT_NUM_RE = new RegExp(String.raw`((?:["'])${_CRED_KV_KEYS}["'][ \t]*:[ \t]*)(-?\d+(?:\.\d+)?)\b`, "gi");
const REDACT_UNQUOTED_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*)([^\s"',;\x60}{\[\]]{3,})`, "gi");
const _YAML_BLOCK_IND = String.raw`[|>](?:[+-]?\d|\d[+-]?|[+-])?`;
const _YAML_TRAIL_COMMENT = String.raw`(?:[ \t]*#[^\r\n]*)?`;
const _ML_KEY_HEADER_RE = new RegExp(String.raw`(?:^|[\s,{(\["'])${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");
const _ML_KEY_ONLY_LINE_RE = new RegExp(String.raw`^[ \t]*(?:-[ \t]+)?["']?${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(?:${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");
const _ML_JSON_KEY_ONLY_RE = new RegExp(String.raw`(?:^|[:,{\[\s])\\?"[ \t]*(?:-[ \t]+)?["']?${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(?:${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");

function _redactMultilineIndentedSecrets(input) {
  if (!input || (!input.includes("\n") && !input.includes("\\n"))) return input;
  const YAML_BLOCK_LINE_RE = /^[|>](?:[+-]?\d|\d[+-]?|[+-])?(?:[ \t]*#.*)?$/;
  const YAML_SUB_KV_RE = /^([ \t]*(?:\\?"[^"\r\n]{1,64}\\?"|'[^'\r\n]{1,64}'|[A-Za-z0-9_.-](?:[A-Za-z0-9_ .-]{0,62}[A-Za-z0-9_.-])?)[ \t]*:(?:[ \t]+|$))(.*)$/;
  const isSafeLiteral = (v) =>
    !v || v === "[REDACTED]" || v === "[REDACTED_PRIVATE_KEY]" || /^(?:true|false|null|none|undefined)$/i.test(v);
  const splitYamlComment = (raw) => {
    let quote = "";
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (quote) {
        if (ch === "\\") { i += 1; continue; }
        if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "\x60") { quote = ch; continue; }
      if (ch === "#" && (i === 0 || raw[i - 1] === " " || raw[i - 1] === "\t")) {
        return { main: raw.slice(0, i), comment: raw.slice(i) };
      }
    }
    return { main: raw, comment: "" };
  };
  const splitEscapedJsonTail = (raw, openMode) => {
    if (!openMode) return { body: raw, jsonTail: "" };
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (ch === "\\") {
        let bs = 0;
        while (i + bs < raw.length && raw[i + bs] === "\\") bs += 1;
        if (i + bs < raw.length && raw[i + bs] === '"') {
          if (bs % 2 === 0) return { body: raw.slice(0, i + bs), jsonTail: raw.slice(i + bs) };
          if (openMode === 2 && bs % 4 === 1) {
            return { body: raw.slice(0, i + bs - 1), jsonTail: raw.slice(i + bs - 1) };
          }
          i += bs;
          continue;
        }
        i += bs - 1;
        continue;
      }
      if (ch === '"') return { body: raw.slice(0, i), jsonTail: raw.slice(i) };
    }
    return { body: raw, jsonTail: "" };
  };
  const maskQuotedOrScalar = (rawVal, escapeLevel) => {
    const { main, comment } = splitYamlComment(rawVal);
    const mTrim = main.match(/^([\s\S]*?)([ \t]*[,;]?)$/);
    const core = (mTrim ? mTrim[1] : main).trim();
    const trail = (mTrim ? mTrim[2] : "") + comment;
    if (!core || core === "{" || core === "[" || core === "}" || core === "]") return null;
    if (escapeLevel === 2 && core.startsWith('\\\\\\"') && core.endsWith('\\\\\\"') && core.length >= 8) {
      const inner = core.slice(4, -4);
      return isSafeLiteral(inner) ? null : `\\\\\\"[REDACTED]\\\\\\"${trail}`;
    }
    if (escapeLevel >= 1 && core.startsWith('\\"') && core.endsWith('\\"') && core.length >= 4) {
      const inner = core.slice(2, -2);
      return isSafeLiteral(inner) ? null : `\\"[REDACTED]\\"${trail}`;
    }
    if (core.startsWith('"') && core.endsWith('"') && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `"[REDACTED]"${trail}`;
    }
    if (core.startsWith("'") && core.endsWith("'") && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `'[REDACTED]'${trail}`;
    }
    if (core.startsWith("\x60") && core.endsWith("\x60") && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `\x60[REDACTED]\x60${trail}`;
    }
    if (isSafeLiteral(core)) return null;
    return `[REDACTED]${trail}`;
  };
  const scanPass = (text, splitRe, escapeLevel) => {
    const isEscaped = escapeLevel > 0;
    const parts = text.split(splitRe);
    const lineCount = Math.ceil(parts.length / 2);
    let quoteModeAfter = null;
    if (isEscaped) {
      quoteModeAfter = new Uint8Array(lineCount);
      let inOuterQ = 0;
      let inInnerQ = 0;
      for (let li = 0; li < lineCount; li += 1) {
        const seg = parts[li * 2] || "";
        for (let c = 0; c < seg.length; c += 1) {
          const ch = seg[c];
          if (ch === "\\") {
            let bs = 0;
            while (c + bs < seg.length && seg[c + bs] === "\\") bs += 1;
            if (c + bs < seg.length && seg[c + bs] === '"') {
              if (bs % 2 === 0) {
                inOuterQ ^= 1;
                if (!inOuterQ) inInnerQ = 0;
              } else if (inOuterQ && bs % 4 === 1) {
                inInnerQ ^= 1;
              }
              c += bs;
              continue;
            }
            c += bs - 1;
            continue;
          }
          if (ch === '"') {
            inOuterQ ^= 1;
            if (!inOuterQ) inInnerQ = 0;
          }
        }
        quoteModeAfter[li] = inOuterQ ? (inInnerQ ? 2 : 1) : 0;
      }
    }
    let changed = false;
    for (let li = 0; li < lineCount; li += 1) {
      const idx = li * 2;
      const line = parts[idx];
      if (!line || line.length > 8192) continue;
      const hdr = line.match(_ML_KEY_HEADER_RE);
      if (!hdr) continue;
      const isBlockScalar = Boolean(hdr[1]);
      const isFullKeyOnly = _ML_KEY_ONLY_LINE_RE.test(line);
      const isKeyOnly = isFullKeyOnly || (isEscaped && _ML_JSON_KEY_ONLY_RE.test(line));
      const rawOpenMode = quoteModeAfter ? quoteModeAfter[li] : 0;
      const openMode = escapeLevel === 2 ? rawOpenMode : rawOpenMode > 0 ? 1 : 0;
      const seqHdrM = isFullKeyOnly ? line.match(/^[ \t]*-[ \t]+/) : null;
      const keyIndent = isEscaped && !isFullKeyOnly
        ? 0
        : seqHdrM
        ? seqHdrM[0].length
        : (line.match(/^[ \t]*/) || [""])[0].length;
      const minChildIndent = keyIndent > 0 ? keyIndent + 1 : 1;
      let nestedBlockMinIndent = -1;
      let nestedBlockSeenContent = false;
      let lastChildLi = li;
      for (let lj = li + 1; lj < lineCount; lj += 1) {
        const cIdx = lj * 2;
        const rawCLine = parts[cIdx];
        if (!rawCLine || !rawCLine.trim()) continue;
        const { body: cLine, jsonTail } = splitEscapedJsonTail(rawCLine, openMode);
        if (!cLine || !cLine.trim()) {
          if (jsonTail) break;
          continue;
        }
        const cIndentStr = (cLine.match(/^[ \t]*/) || [""])[0];
        const cIndent = cIndentStr.length;
        const trimmed = cLine.trim();
        if (nestedBlockMinIndent >= 0 && cIndent < nestedBlockMinIndent && !(trimmed.startsWith("#") && !nestedBlockSeenContent)) {
          nestedBlockMinIndent = -1;
          nestedBlockSeenContent = false;
        }
        if ((isBlockScalar || (nestedBlockMinIndent >= 0 && cIndent >= nestedBlockMinIndent)) && cIndent >= minChildIndent) {
          lastChildLi = lj;
          if (nestedBlockMinIndent >= 0) nestedBlockSeenContent = true;
          if (trimmed !== "[REDACTED]" && trimmed !== "[REDACTED_PRIVATE_KEY]") {
            parts[cIdx] = `${cIndentStr}[REDACTED]${jsonTail}`;
            changed = true;
          }
          if (jsonTail) break;
          continue;
        }
        if (trimmed.startsWith("#")) {
          if (jsonTail) break;
          continue;
        }
        const isSameIndentSeq = Boolean(isKeyOnly && !isBlockScalar && cIndent === keyIndent && /^-(?:[ \t]+|$)/.test(trimmed));
        if (cIndent < minChildIndent && !isSameIndentSeq) break;
        lastChildLi = lj;
        if (isKeyOnly) {
          if (trimmed === "{" || trimmed === "[" || trimmed === "}" || trimmed === "]" || trimmed === "}," || trimmed === "],") {
            if (jsonTail) break;
            continue;
          }
          const listM = cLine.match(/^([ \t]*-(?:[ \t]+|$))(.*)$/);
          if (listM) {
            let listPrefix = listM[1];
            let listRest = listM[2];
            while (/^-(?:[ \t]+|$)/.test(listRest)) {
              const nm = listRest.match(/^(-(?:[ \t]+|$))(.*)$/);
              if (!nm) break;
              listPrefix += nm[1];
              listRest = nm[2];
            }
            const listTrim = listRest.trim();
            if (!listTrim || listTrim.startsWith("#")) {
              if (jsonTail) break;
              continue;
            }
            if (YAML_BLOCK_LINE_RE.test(listTrim)) {
              nestedBlockMinIndent = cIndent + 1;
              nestedBlockSeenContent = false;
            } else {
              const listKvM = listRest.match(YAML_SUB_KV_RE);
              if (listKvM) {
                const vTrim = listKvM[2].trim();
                if (!vTrim || vTrim.startsWith("#")) {
                  if (jsonTail) break;
                  continue;
                }
                if (YAML_BLOCK_LINE_RE.test(vTrim)) {
                  nestedBlockMinIndent = cIndent + 1;
                  nestedBlockSeenContent = false;
                } else {
                  const masked = maskQuotedOrScalar(listKvM[2], escapeLevel);
                  if (masked !== null) {
                    parts[cIdx] = `${listPrefix}${listKvM[1]}${masked}${jsonTail}`;
                    changed = true;
                  }
                }
              } else {
                const masked = maskQuotedOrScalar(listRest, escapeLevel);
                if (masked !== null) {
                  parts[cIdx] = `${listPrefix}${masked}${jsonTail}`;
                  changed = true;
                }
              }
            }
            if (jsonTail) break;
            continue;
          }
          const subKvM = cLine.match(YAML_SUB_KV_RE);
          if (subKvM) {
            const vTrim = subKvM[2].trim();
            if (!vTrim || vTrim.startsWith("#")) {
              if (jsonTail) break;
              continue;
            }
            if (YAML_BLOCK_LINE_RE.test(vTrim)) {
              nestedBlockMinIndent = cIndent + 1;
              nestedBlockSeenContent = false;
            } else {
              const masked = maskQuotedOrScalar(subKvM[2], escapeLevel);
              if (masked !== null) {
                parts[cIdx] = `${subKvM[1]}${masked}${jsonTail}`;
                changed = true;
              }
            }
            if (jsonTail) break;
            continue;
          }
          const maskedLine = maskQuotedOrScalar(cLine.slice(cIndent), escapeLevel);
          if (maskedLine !== null) {
            parts[cIdx] = `${cIndentStr}${maskedLine}${jsonTail}`;
            changed = true;
          }
          if (jsonTail) break;
          continue;
        }
        // Case B: inline/prose header — only inspect immediately following non-empty, non-comment indented line for single token or quoted scalar
        const { main: mPart } = splitYamlComment(cLine.slice(cIndent));
        const mTrim = mPart.trim().replace(/[ \t]*[,;]$/, "").trim();
        const isQuotedOrSingle =
          /^"(?:\\[\s\S]|[^"\\])*"$/.test(mTrim) ||
          /^'(?:\\[\s\S]|[^'\\])*'$/.test(mTrim) ||
          /^\x60(?:\\[\s\S]|[^\x60\\])*\x60$/.test(mTrim) ||
          (isEscaped && /^\\"(?:\\[\s\S]|[^"\\])*\\"$/.test(mTrim)) ||
          (escapeLevel === 2 && /^\\\\\\"(?:\\[\s\S]|[^"\\])*\\\\\\"$/.test(mTrim)) ||
          /^[^\s"',;\x60}{\[\]]{3,}$/.test(mTrim);
        if (isQuotedOrSingle) {
          const masked = maskQuotedOrScalar(cLine.slice(cIndent), escapeLevel);
          if (masked !== null) {
            parts[cIdx] = `${cIndentStr}${masked}${jsonTail}`;
            changed = true;
          }
        }
        break;
      }
      if (isBlockScalar || isKeyOnly) li = lastChildLi;
    }
    return changed ? parts.join("") : text;
  };
  const runPerRealLine = (text, needle, splitRe, escapeLevel) => {
    if (!text.includes("\n")) return scanPass(text, splitRe, escapeLevel);
    const rParts = text.split(/(\r?\n)/);
    let rChanged = false;
    for (let i = 0; i < rParts.length; i += 2) {
      if (rParts[i] && rParts[i].includes(needle)) {
        const nextLine = scanPass(rParts[i], splitRe, escapeLevel);
        if (nextLine !== rParts[i]) {
          rParts[i] = nextLine;
          rChanged = true;
        }
      }
    }
    return rChanged ? rParts.join("") : text;
  };
  let out = input;
  if (out.includes("\n")) out = scanPass(out, /(\r?\n)/, 0);
  if (out.includes("\\n")) out = runPerRealLine(out, "\\n", /(?<!\\)((?:\\r)?\\n)/, 1);
  if (out.includes("\\\\n")) out = runPerRealLine(out, "\\\\n", /(?<!\\)((?:\\\\r)?\\\\n)/, 2);
  return out;
}

function _scanDjsonBalanced(input, startIdx, openCh, closeCh) {
  let i = startIdx;
  let depth = 1;
  let inStr = false;
  const lim = input.length;
  while (i < lim && depth > 0) {
    const ch = input[i];
    if (inStr) {
      if (ch === "\\") {
        let bs = 0;
        while (i + bs < lim && input[i + bs] === "\\") bs += 1;
        if (i + bs < lim && input[i + bs] === '"') {
          if (bs % 2 === 0) {
            i += bs;
            break;
          }
          if (bs % 4 === 1) {
            inStr = false;
          }
          i += bs + 1;
          continue;
        }
        i += bs;
        continue;
      }
      if (ch === '"') {
        break;
      }
      i += 1;
      continue;
    }
    if (ch === "\\") {
      let bs = 0;
      while (i + bs < lim && input[i + bs] === "\\") bs += 1;
      if (i + bs < lim && input[i + bs] === '"') {
        if (bs % 2 === 0) {
          i += bs;
          break;
        }
        if (bs % 4 === 1) inStr = true;
        i += bs + 1;
        continue;
      }
      i += bs;
      continue;
    }
    if (ch === '"') {
      break;
    }
    if (ch === openCh) depth += 1;
    else if (ch === closeCh) depth -= 1;
    i += 1;
  }
  return { end: i, depth };
}

function _redactBoundedDjsonArrays(input) {
  if (!input.includes("[") || !input.includes('\\"')) return input;
  REDACT_DJSON_ARR_KEY_RE.lastIndex = 0;
  let out = "";
  let pos = 0;
  let m;
  while ((m = REDACT_DJSON_ARR_KEY_RE.exec(input)) !== null) {
    const arrStart = m.index + m[0].length;
    const { end: i, depth } = _scanDjsonBalanced(input, arrStart, "[", "]");
    if (depth === 0) {
      const inner = input.slice(arrStart, i - 1);
      out += input.slice(pos, arrStart);
      out += inner.trim() === '\\"[REDACTED]\\"' ? inner : '\\"[REDACTED]\\"';
      out += "]";
      pos = i;
      REDACT_DJSON_ARR_KEY_RE.lastIndex = i;
    } else {
      out += input.slice(pos, arrStart);
      out += '\\"[REDACTED]\\"';
      pos = i;
      REDACT_DJSON_ARR_KEY_RE.lastIndex = i;
    }
  }
  return pos === 0 ? input : out + input.slice(pos);
}

function _redactBoundedDjsonObjects(input) {
  if (!input.includes("{") || !input.includes('\\"')) return input;
  REDACT_DJSON_OBJ_KEY_RE.lastIndex = 0;
  let out = "";
  let pos = 0;
  let m;
  while ((m = REDACT_DJSON_OBJ_KEY_RE.exec(input)) !== null) {
    const objStart = m.index + m[0].length - 1;
    const { end: i } = _scanDjsonBalanced(input, objStart + 1, "{", "}");
    out += input.slice(pos, objStart);
    out += '\\"[REDACTED]\\"';
    pos = i;
    REDACT_DJSON_OBJ_KEY_RE.lastIndex = i;
  }
  return pos === 0 ? input : out + input.slice(pos);
}

function _redactStructuredJsonSecrets(input) {
  if ((!input.includes("{") && !input.includes("[")) || input.length > 262144) return input;
  const isJsonEnvelope = (t) =>
    (t.startsWith("{") && t.endsWith("}")) ||
    (t.startsWith("[") && t.endsWith("]")) ||
    (t.startsWith('"') && t.endsWith('"') && t.length >= 4 && (t.includes("{") || t.includes("[") || t.includes('\\"')));
  const maybeJsonLike = (s) => {
    const t = s.trim();
    if (!t || t.length < 4 || t.length > 131072) return false;
    return isJsonEnvelope(t);
  };
  const redactOneJson = (raw) => {
    if (!raw || (!raw.includes("{") && !raw.includes("["))) return { ok: false, text: raw, changed: false };
    const trimmed = raw.trim();
    if (!isJsonEnvelope(trimmed)) return { ok: false, text: raw, changed: false };
    let parsed;
    try { parsed = JSON.parse(trimmed); } catch { return { ok: false, text: raw, changed: false }; }
    let changed = false;
    let nodes = 0;
    const walk = (v, depth) => {
      if (depth > 10 || nodes > 4096 || v === null) return v;
      if (typeof v === "string") {
        if (depth < 6 && maybeJsonLike(v)) {
          try {
            const sub = JSON.parse(v.trim());
            if (sub !== null && (typeof sub === "object" || typeof sub === "string")) {
              const prevChanged = changed;
              changed = false;
              const nextSub = walk(sub, depth + 1);
              const subMutated = changed;
              changed = prevChanged || subMutated;
              if (subMutated) return JSON.stringify(nextSub);
            }
          } catch {}
        }
        if (v.includes("\n") || v.includes("\\n")) {
          const ml = _redactMultilineIndentedSecrets(v);
          if (ml !== v) {
            changed = true;
            return ml;
          }
        }
        return v;
      }
      if (typeof v !== "object") return v;
      nodes += 1;
      if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i += 1) v[i] = walk(v[i], depth + 1);
        return v;
      }
      for (const k of Object.keys(v)) {
        const val = v[k];
        if (_CRED_OBJ_KEY_ONLY_RE.test(k)) {
          if (val !== null && typeof val !== "boolean" && val !== "[REDACTED]" && val !== "[REDACTED_PRIVATE_KEY]") {
            v[k] = "[REDACTED]";
            changed = true;
          }
          continue;
        }
        if (val && (typeof val === "object" || typeof val === "string")) v[k] = walk(val, depth + 1);
      }
      return v;
    };
    parsed = walk(parsed, 0);
    if (!changed) return { ok: true, text: raw, changed: false };
    try {
      const lead = raw.slice(0, raw.indexOf(trimmed[0]));
      const tailIdx = raw.lastIndexOf(trimmed[trimmed.length - 1]);
      const tail = tailIdx >= 0 ? raw.slice(tailIdx + 1) : "";
      return { ok: true, text: lead + JSON.stringify(parsed) + tail, changed: true };
    } catch {
      return { ok: true, text: raw, changed: false };
    }
  };
  const redactEmbeddedJsonInLine = (line) => {
    if (!line || line.length > 131072 || (!line.includes("{") && !line.includes("["))) return line;
    let out = "";
    let changed = false;
    let parses = 0;
    const maxParses = 64;
    let containerScans = 0;
    const maxContainerScans = 32;
    let noMoreQuotes = false;
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (ch === '"' && !noMoreQuotes && parses < maxParses) {
        let j = i + 1;
        let closed = false;
        while (j < line.length) {
          const c = line[j];
          if (c === "\\") { j += 2; continue; }
          if (c === '"') { closed = true; break; }
          j += 1;
        }
        if (!closed) {
          noMoreQuotes = true;
          out += ch;
          i += 1;
          continue;
        }
        const endIdx = j + 1;
        const cand = line.slice(i, endIdx);
        if (cand.length >= 4 && (cand.includes("{") || cand.includes("[") || cand.includes('\\"'))) {
          parses += 1;
          const res = redactOneJson(cand);
          if (res.ok) {
            if (res.changed) changed = true;
            out += res.changed ? res.text : cand;
            i = endIdx;
            continue;
          }
        }
        out += cand;
        i = endIdx;
        continue;
      }
      if ((ch === "{" || ch === "[") && containerScans < maxContainerScans && parses < maxParses) {
        containerScans += 1;
        const openCh = ch;
        const closeCh = ch === "{" ? "}" : "]";
        let j = i + 1;
        let depth = 1;
        let inStr = false;
        while (j < line.length && depth > 0) {
          const c = line[j];
          if (inStr) {
            if (c === "\\") { j += 2; continue; }
            if (c === '"') inStr = false;
            j += 1;
            continue;
          }
          if (c === '"') { inStr = true; j += 1; continue; }
          if (c === openCh) depth += 1;
          else if (c === closeCh) depth -= 1;
          j += 1;
        }
        if (depth === 0) {
          const endIdx = j;
          const cand = line.slice(i, endIdx);
          parses += 1;
          const res = redactOneJson(cand);
          if (res.ok) {
            if (res.changed) changed = true;
            out += res.changed ? res.text : cand;
            i = endIdx;
            continue;
          }
        }
      }
      out += ch;
      i += 1;
    }
    return changed ? out : line;
  };
  const whole = redactOneJson(input);
  if (whole.ok) return whole.changed ? whole.text : input;
  if (!input.includes("\n")) return redactEmbeddedJsonInLine(input);
  const parts = input.split(/(\r?\n)/);
  const lineCount = Math.ceil(parts.length / 2);
  if (lineCount > 2048) return input;
  let anyChanged = false;
  for (let li = 0; li < lineCount; li += 1) {
    const idx = li * 2;
    const line = parts[idx];
    if (!line || (!line.includes("{") && !line.includes("["))) continue;
    const res = redactOneJson(line);
    if (res.ok) {
      if (res.changed) {
        parts[idx] = res.text;
        anyChanged = true;
      }
    } else {
      const emb = redactEmbeddedJsonInLine(line);
      if (emb !== line) {
        parts[idx] = emb;
        anyChanged = true;
      }
    }
  }
  return anyChanged ? parts.join("") : input;
}

function redactSecrets(text) {
  let out = String(text ?? "");
  if (!out) return "";
  // Complete OR truncated/unterminated PEM private keys
  out = out.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, "[REDACTED_PRIVATE_KEY]");
  // Whole-value recursive masking for structured JSON objects/arrays under sensitive keys (e.g. {"token":{"value":"..."}})
  out = _redactStructuredJsonSecrets(out);
  // Authenticated URIs (e.g. https://user:pass@host, postgres://:secret@host)
  out = out.replace(REDACT_AUTH_URI_USER_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : `${pre}[REDACTED]${at}`));
  out = out.replace(REDACT_AUTH_URI_ANON_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : `${pre}[REDACTED]${at}`));
  // Bearer / Basic auth headers (avoid matching --basic flag or swallowing next CLI flag)
  out = out.replace(/(?<![-\w])(Bearer|Basic)[ \t]+((?!-)[A-Za-z0-9._~+/=\[\]-]{3,})/gi, (m, scheme, val) =>
    val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${scheme} [REDACTED]`
  );
  out = out.replace(/\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED]");
  // Escaped-quote assignments & linear shell-argument redaction lexer (handles composite quotes, escapes, special chars, actual cmdHead)
  out = out.replace(REDACT_ASSIGN_ESC_RE, (m, pre, val) =>
    val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}\\"[REDACTED]\\"`
  );
  // Linear shell-argument redaction lexer MUST run before REDACT_ENV_RE so --password=$(echo MAGIC) and KEY=$(...) are consumed as complete tokens.
  out = redactCliArgs(out);
  // Prefixed environment variables (e.g. OPENAI_API_KEY=..., AWS_SECRET_ACCESS_KEY="...", GH_TOKEN='...')
  out = out.replace(REDACT_ENV_RE, (m, pre, dq, sq, bare) => {
    const inner = dq ? dq.slice(1, -1) : sq ? sq.slice(1, -1) : bare;
    if (inner === "[REDACTED]" || inner === "[REDACTED_PRIVATE_KEY]" || /^(?:true|false|null|none|undefined)$/i.test(inner)) return m;
    if (dq) return `${pre}"[REDACTED]"`;
    if (sq) return `${pre}'[REDACTED]'`;
    return `${pre}[REDACTED]`;
  });
  // Double-serialized JSON log secrets (including prefixed keys like OPENAI_API_KEY / AWS_SECRET_ACCESS_KEY)
  out = out.replace(REDACT_DJSON_STR_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf === '\\"' ? '\\"' : ""}`));
  out = _redactBoundedDjsonArrays(out);
  out = _redactBoundedDjsonObjects(out);
  out = out.replace(REDACT_DJSON_NUM_RE, '$1\\"[REDACTED]\\"');
  // Array-valued JSON/JS secrets (skip already-redacted KEY=[REDACTED] placeholders so JSON stays valid)
  out = out.replace(REDACT_ARR_RE, (m, pre, inner, suf) => {
    const t = inner.trim();
    return t === '"[REDACTED]"' || t === "REDACTED" || t === "REDACTED_PRIVATE_KEY" ? m : `${pre}"[REDACTED]"${suf}`;
  });
  // Double-quoted JSON/JS secrets (including prefixed keys like OPENAI_API_KEY / AWS_SECRET_ACCESS_KEY)
  out = out.replace(REDACT_DQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf.replace(/^\\/, "")}`));
  // Single-quoted JS secrets
  out = out.replace(REDACT_SQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf.replace(/^\\/, "")}`));
  // Backtick-quoted JS template secrets
  out = out.replace(REDACT_BT_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf === "\x60" ? "\x60" : ""}`));
  // Multi-field Cookie / Set-Cookie / Authorization / Proxy-Authorization headers whose first field is quoted
  out = out.replace(
    /(\b(?:set-)?cookie[ \t]*:[ \t]*)(?:(?:"[^"\r\n]*"|'[^'\r\n]*'|\x60[^\x60\r\n]*\x60)[ \t]*;[^\r\n]+)/gi,
    "$1[REDACTED]"
  );
  out = out.replace(
    /(\b(?:proxy-)?authorization[ \t]*:[ \t]*)(?:(?:"[^"\r\n]*"|'[^'\r\n]*'|\x60[^\x60\r\n]*\x60)[ \t]*(?:;|[ \t]+)[^\r\n]+)/gi,
    "$1[REDACTED]"
  );
  // Full-line multi-field Cookie / Set-Cookie and non-Bearer Authorization / Proxy-Authorization headers
  out = out.replace(
    /(\b(?:set-)?cookie[ \t]*[:=][ \t]*)(?![ \t]*["'\x60])([^ \t\r\n][^\r\n]{2,})/gi,
    (m, pre, val) => (val.trim() === "[REDACTED]" ? m : `${pre}[REDACTED]`)
  );
  out = out.replace(
    /(\b(?:proxy-)?authorization[ \t]*:[ \t]*)(?![ \t]*["'\x60])([^ \t\r\n][^\r\n]{2,})/gi,
    (m, pre, val) => (/^(?:(?:Bearer|Basic)[ \t]+)?\[REDACTED\]$/i.test(val.trim()) ? m : `${pre}[REDACTED]`)
  );
  // Quoted-key numeric JSON secrets
  out = out.replace(REDACT_NUM_RE, '$1"[REDACTED]"');
  // Multiline indented secret blocks (e.g. YAML/prose token:\n  DEMO_CANARY, secret: |\n  ...)
  out = _redactMultilineIndentedSecrets(out);
  // Unquoted key=value or key: value forms
  out = out.replace(REDACT_UNQUOTED_RE, (m, pre, val, offset, full) =>
    val === "[REDACTED]" ||
    val === "[REDACTED_PRIVATE_KEY]" ||
    /^(?:\\[rn])+$/.test(val) ||
    /^(?:true|false|null|none|undefined)$/i.test(val) ||
    (/^(?:Bearer|Basic)$/i.test(val) && /^[ \t]+\[REDACTED\](?:[ \t]*$|[\r\n])/i.test(full.slice(offset + m.length)))
      ? m
      : `${pre}[REDACTED]`
  );
  return out;
}
// <<< PRISM_REDACT_EXPORT_END

function estimateTokensFromText(text) {
  const s = String(text ?? "");
  if (!s) return 0;
  let cjk = 0;
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x3000 && code <= 0x303f) ||
      (code >= 0xff00 && code <= 0xffef) ||
      (code >= 0xac00 && code <= 0xd7af)
    ) {
      cjk += 1;
    }
  }
  const nonCjk = Math.max(0, s.length - cjk);
  return Math.max(1, Math.ceil(cjk * 1.15 + nonCjk / 3.6));
}

function estimateTokensFromBytes(chars, bytes) {
  const c = Math.max(0, Number(chars) || 0);
  const b = Math.max(c, Number(bytes) || c);
  if (c === 0 && b === 0) return 0;
  const cjk = Math.max(0, Math.min(c, Math.round((b - c) / 2)));
  const ascii = Math.max(0, c - cjk);
  return Math.ceil(cjk * 1.15 + ascii / 3.6);
}

const LOCKED_PATH_TOKEN_RE = /^(?:[A-Za-z]:\\|\/)?[A-Za-z0-9_./\\-]{1,140}\.(?:mjs|js|cjs|ts|tsx|py|css|json|md|sqlite|yml|yaml|txt|cfg|rs|go)(?::\d{1,6}(?:[-:]\d{1,6})?)?$/;
const LOCKED_VALUE_RE = /(?:[\$€£¥][ \t]?\d{1,12}(?:,\d{3}){0,4}(?:\.\d{1,6})?|(?<![\d.])\d{1,12}(?:,\d{3}){0,4}(?:\.\d{1,6})?[ \t]?(?:%|₫|(?:USD|CNY|RMB|ms|tok\/s|MB|KB|GB)\b)|\bexit(?:[ \t]+code)?[ \t]*[:=]?[ \t]*[1-9]\d{0,5}\b)/gi;

function extractLockedEntities(text, maxItems = 14) {
  const clean = redactSecrets(String(text ?? ""));
  if (!clean) return [];
  const scanText = clean.length > 24000 ? `${safeSlice(clean, 16000)}\n${safeTailSlice(clean, 8000)}` : clean;
  const cap = Math.max(4, Math.min(32, Number(maxItems) || 14));
  const out = [];
  const seen = new Set();
  const push = (val) => {
    const s = safeSlice(String(val || "").replace(/\s+/g, " ").trim(), 120);
    if (!s) return;
    const key = s.toLowerCase();
    if (seen.has(key) || out.length >= cap) return;
    seen.add(key);
    out.push(s);
  };

  // File paths with line numbers or extensions (linear token scan, immune to backtracking)
  const tokens = scanText.split(/[\s"'`<>()[\]{},;]+/);
  const maxTokScan = Math.min(tokens.length, 4000);
  for (let i = 0; i < maxTokScan; i += 1) {
    const tok = tokens[i];
    if (tok.length < 5 || tok.length > 180) continue;
    if (LOCKED_PATH_TOKEN_RE.test(tok)) push(tok);
    if (out.length >= cap) return out;
  }
  // Currency, rates, percentages & explicit exit codes != 0 (bounded linear scan)
  LOCKED_VALUE_RE.lastIndex = 0;
  let m;
  let hits = 0;
  while ((m = LOCKED_VALUE_RE.exec(scanText)) !== null && hits < 120) {
    hits += 1;
    push(m[0]);
    if (out.length >= cap) return out;
  }
  // Explicit constraint lines (capped at 400 lines)
  const lines = scanText.split(/\r?\n/);
  const maxLines = Math.min(lines.length, 400);
  for (let i = 0; i < maxLines; i += 1) {
    const line = lines[i];
    if (/(?:严禁|禁止|必须|不可|务必|\bMUST\b|\bNEVER\b|\bDO NOT\b)/i.test(line)) {
      push(safeSlice(line.trim(), 110));
      if (out.length >= cap) return out;
    }
  }
  return out;
}

const BASE64_DATA_URI_RE = /data:image\/[a-zA-Z0-9.+-]+;base64,[A-Za-z0-9+/=]{100,}/g;

function stripBase64DataUris(text) {
  const s = String(text ?? "");
  if (!s || !s.includes("data:image/")) return s;
  BASE64_DATA_URI_RE.lastIndex = 0;
  return s.replace(BASE64_DATA_URI_RE, "[img-b64]");
}

const LOG_ERROR_LINE_RE = /(?:error|err!|exception|traceback|assertionerror|assert\b|failed|failure|fatal|panic|syntaxerror|typeerror|referenceerror|enoent|eacces|eperm|exit(?:\s+code)?\s*[:=]?\s*[1-9]\d*|×|✖|\bFAIL\b)/i;
const LOG_NOISE_LINE_RE = /^(?:\s*(?:✔|✓|PASS\b|ok\b|\.\.\.\s*ok\b|downloading|extracting|progress|\[=+\s*\]|npm\s+warn|deprecat|info\s+lifecycle|\s*$))/i;
const TEST_PASS_LINE_RE = /^(?:\s*(?:✔|✓|PASS(?:ED)?\b|ok\s+\d+\b|.*\.\.\.\s*ok\s*$))/i;
const TEST_KEEP_LINE_RE = /(?:^#?\s*(?:tests|pass|fail|suites|skipped|cancelled|todo|duration_ms)\b|\bRan\s+\d+\s+tests?\b|\b\d+\s+passed\b|\b\d+\s+failed\b|^\s*at\s+\S+:\d+)/i;

function crushJsonPayload(raw, maxChars, refId) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const hasErrMarker = (v) => {
    try {
      return LOG_ERROR_LINE_RE.test(typeof v === "string" ? v : JSON.stringify(v));
    } catch {
      return false;
    }
  };
  let anyCrushed = false;
  let visitedNodes = 0;
  const MAX_NODES = 4096;
  const crushArray = (arr, depth) => {
    if (visitedNodes >= MAX_NODES) {
      anyCrushed = true;
      return [{ __crushed__: arr.length, ...(refId ? { __ref__: refId } : {}) }];
    }
    if (arr.length < 8) return arr.map((item) => crushNode(item, depth + 1));
    anyCrushed = true;
    const head = arr.slice(0, 2).map((item) => crushNode(item, depth + 1));
    const tail = arr.slice(-2).map((item) => crushNode(item, depth + 1));
    const midErrs = [];
    let dropped = 0;
    for (let i = 2; i < arr.length - 2; i += 1) {
      if (hasErrMarker(arr[i]) && midErrs.length < 16) midErrs.push(crushNode(arr[i], depth + 1));
      else dropped += 1;
    }
    const stub = dropped > 0 ? [{ __crushed__: dropped, ...(refId ? { __ref__: refId } : {}) }] : [];
    return [...head, ...midErrs, ...stub, ...tail];
  };
  const crushNode = (node, depth) => {
    if (node === null || node === undefined) return node;
    visitedNodes += 1;
    if (visitedNodes > MAX_NODES || depth > 4) {
      if (typeof node === "string") {
        const noB64 = stripBase64DataUris(node);
        if (noB64 !== node) anyCrushed = true;
        return noB64.length > 200 && !LOG_ERROR_LINE_RE.test(noB64)
          ? `${safeSlice(noB64, 120)}...[crushed]`
          : noB64;
      }
      if (Array.isArray(node)) {
        anyCrushed = true;
        return [{ __crushed__: node.length, __depth_cap__: true, ...(refId ? { __ref__: refId } : {}) }];
      }
      if (typeof node === "object") {
        anyCrushed = true;
        return { __crushed_keys__: Object.keys(node).length, ...(refId ? { __ref__: refId } : {}) };
      }
      return node;
    }
    if (typeof node === "string") {
      const noB64 = stripBase64DataUris(node);
      if (noB64 !== node) anyCrushed = true;
      if (noB64.length > 400 && !LOG_ERROR_LINE_RE.test(noB64)) {
        anyCrushed = true;
        const droppedChars = Math.max(0, noB64.length - 280);
        return `${safeSlice(noB64, 180)}...[crushed ${droppedChars} chars]...${safeTailSlice(noB64, 100)}`;
      }
      return noB64;
    }
    if (Array.isArray(node)) return crushArray(node, depth);
    if (typeof node === "object") {
      const keys = Object.keys(node);
      const out = {};
      const capKeys = 64;
      const lim = Math.min(keys.length, capKeys);
      for (let i = 0; i < lim; i += 1) {
        const k = keys[i];
        out[k] = crushNode(node[k], depth + 1);
      }
      if (keys.length > capKeys) {
        anyCrushed = true;
        out.__crushed_keys__ = keys.length - capKeys;
      }
      return out;
    }
    return node;
  };
  const crushedObj = crushNode(parsed, 0);
  if (!anyCrushed) return null;
  const safeStringify = (v) => {
    try {
      return JSON.stringify(v);
    } catch {
      return "";
    }
  };
  const compacted = safeStringify(crushedObj);
  if (!compacted) return null;
  if (compacted.length < raw.length) {
    if (compacted.length <= maxChars) return compacted;
    if (Array.isArray(parsed) && parsed.length >= 4) {
      const midErrs = [];
      let dropped = 0;
      for (let i = 0; i < parsed.length; i += 1) {
        if (hasErrMarker(parsed[i]) && midErrs.length < 4) midErrs.push(crushNode(parsed[i], 2));
        else dropped += 1;
      }
      const stub = { __crushed__: dropped, ...(refId ? { __ref__: refId } : {}) };
      const errArr = safeStringify([...midErrs, stub]);
      if (errArr && errArr.length <= maxChars) return errArr;
      const errStub = safeStringify([stub]);
      if (errStub && errStub.length <= maxChars) return errStub;
    } else if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const keys = Object.keys(parsed);
      const errKeys = {};
      for (const k of keys) {
        if (Object.keys(errKeys).length >= 3) break;
        if (hasErrMarker(parsed[k])) {
          const v = crushNode(parsed[k], 2);
          errKeys[k] = typeof v === "string" && v.length > 160 ? safeSlice(v, 150) + "…" : v;
        }
      }
      const summaryObj = {
        ...errKeys,
        __crushed_keys__: Math.max(0, keys.length - Object.keys(errKeys).length),
        ...(refId ? { __ref__: refId } : {}),
      };
      const sumJson = safeStringify(summaryObj);
      if (sumJson && sumJson.length <= maxChars) return sumJson;
      const minObj = safeStringify({ __crushed_keys__: keys.length, ...(refId ? { __ref__: refId } : {}) });
      if (minObj && minObj.length <= maxChars) return minObj;
    }
    const prefix = "[JSON_EXCERPT] ";
    const suffix = refId ? `...[CCR ref: ${refId}]` : "...";
    if (prefix.length + suffix.length >= maxChars) return safeSlice(suffix, maxChars);
    const cut = Math.max(0, maxChars - prefix.length - suffix.length);
    const hit = LOG_ERROR_LINE_RE.exec(compacted);
    if (hit && hit.index > Math.floor(cut * 0.45)) {
      const inner = Math.max(1, cut - 1);
      const start = Math.max(0, Math.min(compacted.length - inner, hit.index - Math.floor(inner * 0.35)));
      const chunk = compacted.slice(start, start + inner).replace(/^[\uDC00-\uDFFF]/u, "").replace(/[\uD800-\uDBFF]$/u, "");
      return `${prefix}…${chunk}${suffix}`;
    }
    return `${prefix}${safeSlice(compacted, cut)}${suffix}`;
  }
  return null;
}

function crushHtmlDomText(s) {
  if (!/<(?:!doctype|html|head|body|div|section|main|style|script)\b/i.test(s)) return s;
  const tagMatches = s.match(/<[a-zA-Z!][a-zA-Z0-9-]*/g);
  if (!tagMatches || tagMatches.length < 6) return s;
  let out = s
    .replace(/<style\b[^>]*>[\s\S]{0,65536}?<\/style>/gi, "[crushed style]")
    .replace(/<script\b[^>]*>[\s\S]{0,65536}?<\/script>/gi, "[crushed script]")
    .replace(/<svg\b[^>]*>[\s\S]{0,65536}?<\/svg>/gi, "[crushed svg]")
    .replace(/<!--[\s\S]{0,16384}?-->/g, "");
  out = out.replace(/\sstyle="[^"]{16,4096}"/gi, "");
  out = out.replace(/\sclass="[^"]{80,4096}"/gi, (m) => ` class="${m.slice(8, 48)}..."`);
  out = out.replace(/\sdata-[a-z0-9-]+="[^"]{60,4096}"/gi, "");
  return out;
}

function crushGitDiffText(s) {
  if (!/^diff --git /m.test(s)) return s;
  const lockOrMinRe = /(?:^|\/)(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|Cargo\.lock)$|\.min\.(?:js|css)$|\.map$/i;
  const sections = s.split(/(?=^diff --git )/m);
  const outSections = [];
  for (const sec of sections) {
    if (!sec.startsWith("diff --git ")) {
      outSections.push(sec);
      continue;
    }
    const nl = sec.indexOf("\n");
    const hdr = nl >= 0 ? sec.slice(0, nl) : sec;
    const mFile = /^diff --git a\/(\S+) b\/(\S+)/.exec(hdr);
    const fileName = mFile ? mFile[2] : "";
    if (fileName && lockOrMinRe.test(fileName)) {
      const lines = sec.split("\n");
      let adds = 0;
      let dels = 0;
      const keptErrOrTail = [];
      let exitedDiff = false;
      for (let i = 1; i < lines.length; i += 1) {
        const ln = lines[i];
        if (!exitedDiff && i > 2 && ln && !/^(?:[+\- @]|index |new file|deleted file|similarity|rename|copy|old mode|new mode|Binary |\\ No newline)/.test(ln)) {
          exitedDiff = true;
        }
        if (exitedDiff) {
          keptErrOrTail.push(ln);
          continue;
        }
        if (ln.startsWith("+") && !ln.startsWith("+++")) adds += 1;
        else if (ln.startsWith("-") && !ln.startsWith("---")) dels += 1;
        if (LOG_ERROR_LINE_RE.test(ln) && keptErrOrTail.length < 8) keptErrOrTail.push(ln);
      }
      outSections.push(`[diff collapsed: ${fileName} (+${adds}/-${dels})]\n${keptErrOrTail.length ? keptErrOrTail.join("\n") + "\n" : ""}`);
      continue;
    }
    const lines = sec.split("\n");
    const folded = [];
    const ctxBuf = [];
    const flushBuf = () => {
      if (ctxBuf.length >= 4) {
        folded.push(ctxBuf[0]);
        folded.push(`  [... ${ctxBuf.length - 2} unchanged lines ...]`);
        folded.push(ctxBuf[ctxBuf.length - 1]);
      } else if (ctxBuf.length > 0) {
        folded.push(...ctxBuf);
      }
      ctxBuf.length = 0;
    };
    for (let i = 0; i < lines.length; i += 1) {
      const ln = lines[i];
      if (ln.startsWith(" ") && !LOG_ERROR_LINE_RE.test(ln)) {
        ctxBuf.push(ln);
        continue;
      }
      flushBuf();
      folded.push(ln);
    }
    flushBuf();
    outSections.push(folded.join("\n"));
  }
  return outSections.join("");
}

function crushTestRunnerText(lines) {
  let passCount = 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (!LOG_ERROR_LINE_RE.test(lines[i]) && TEST_PASS_LINE_RE.test(lines[i])) passCount += 1;
  }
  if (passCount < 8) return lines;
  const out = [];
  let runPass = 0;
  const flush = () => {
    if (runPass > 0) {
      out.push(runPass === 1 ? "[crushed: 1 passing test]" : `[crushed: ${runPass} passing tests]`);
      runPass = 0;
    }
  };
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const isEdge = i < 3 || i >= lines.length - 3;
    if (!isEdge && !LOG_ERROR_LINE_RE.test(ln) && !TEST_KEEP_LINE_RE.test(ln) && TEST_PASS_LINE_RE.test(ln)) {
      runPass += 1;
      continue;
    }
    flush();
    out.push(ln);
  }
  flush();
  return out;
}

function clusterRepeatedLogLines(lines) {
  if (lines.length < 20) return lines;
  const makeSkel = (ln) =>
    ln
      .replace(/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\b/g, "<ts>")
      .replace(/\b0x[0-9a-f]+\b/gi, "<hex>")
      .replace(/"[^"]{1,40}"/g, '"<s>"')
      .replace(/'[^']{1,40}'/g, "'<s>'")
      .replace(/\b\d+\b/g, "<n>")
      .replace(/\s+/g, " ")
      .trim();
  const counts = new Map();
  const skels = new Array(lines.length);
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const isEdge = i < 3 || i >= lines.length - 3;
    // Never cluster error lines, stack frames, or non-zero exit codes so distinct failures stay 100% intact.
    const isProtected = LOG_ERROR_LINE_RE.test(ln) || /^\s*at\s+\S+:\d+/.test(ln);
    const sk = !isEdge && !isProtected && ln.trim().length >= 12 ? makeSkel(ln) : "";
    skels[i] = sk;
    if (sk) counts.set(sk, (counts.get(sk) || 0) + 1);
  }
  const emitted = new Set();
  const out = [];
  for (let i = 0; i < lines.length; i += 1) {
    const sk = skels[i];
    if (sk && (counts.get(sk) || 0) >= 3) {
      if (emitted.has(sk)) continue;
      emitted.add(sk);
      out.push(`${lines[i]} [×${counts.get(sk)} similar occurrences]`);
    } else {
      out.push(lines[i]);
    }
  }
  return out;
}

function smartCrushText(text, opts = {}) {
  const maxChars = Math.max(64, Number(opts.maxChars) || 1200);
  const refId = opts.refId ? String(opts.refId).trim().slice(0, 64) : "";
  const preRaw = redactSecrets(String(text ?? ""))
    .replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const rawChars = preRaw.length;
  // Always strip embedded Base64 data URIs deterministically (even below maxChars).
  const preClean = stripBase64DataUris(preRaw);
  const b64Stripped = preClean.length < rawChars;
  const lockedEntities = extractLockedEntities(preClean, 12);
  if (!preRaw) return { text: "", crushed: false, rawChars: 0, crushedChars: 0, savedChars: 0, lockedEntities: [] };
  if (preClean.length <= maxChars) {
    return {
      text: preClean,
      crushed: b64Stripped,
      rawChars,
      crushedChars: preClean.length,
      savedChars: Math.max(0, rawChars - preClean.length),
      lockedEntities,
    };
  }

  const trimmedPre = preClean.trim();
  if (trimmedPre.startsWith("[") || trimmedPre.startsWith("{")) {
    const jOut = crushJsonPayload(trimmedPre, maxChars, refId);
    if (jOut) {
      return {
        text: jOut,
        crushed: true,
        rawChars,
        crushedChars: jOut.length,
        savedChars: Math.max(0, rawChars - jOut.length),
        lockedEntities,
      };
    }
  }

  let cleanRaw = preClean;
  // Classify git diff BEFORE HTML stripping so HTML inside diffs is never destroyed.
  if (/^diff --git /m.test(cleanRaw)) {
    cleanRaw = crushGitDiffText(cleanRaw);
  } else {
    cleanRaw = crushHtmlDomText(cleanRaw);
  }

  let lines = cleanRaw.split("\n");
  lines = crushTestRunnerText(lines);
  lines = clusterRepeatedLogLines(lines);

  const folded = [];
  let passRun = 0;
  const flushRun = () => {
    if (passRun > 0) {
      folded.push(passRun === 1 ? "[crushed: 1 passing/noise line]" : `[crushed: ${passRun} passing/noise lines]`);
      passRun = 0;
    }
  };
  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const isEdge = i < 3 || i >= lines.length - 4;
    if (!isEdge && !LOG_ERROR_LINE_RE.test(ln) && (LOG_NOISE_LINE_RE.test(ln) || /\.\.\.\s*ok\s*$/i.test(ln))) {
      passRun += 1;
      continue;
    }
    flushRun();
    folded.push(ln);
  }
  flushRun();

  const refTag = refId ? `\n[CCR ref: ${refId}]` : "";
  const budget = Math.max(0, maxChars - refTag.length);
  let out = folded.join("\n");
  if (out.length > budget) {
    const keepLines = folded.filter((ln) => LOG_ERROR_LINE_RE.test(ln)).slice(0, 12);
    if (keepLines.length > 0 && budget >= 20) {
      const errCap = Math.min(budget, Math.max(20, Math.floor(budget * (budget < 72 ? 1.0 : 0.62))));
      const trimmedErrs = [];
      let errUsed = 0;
      for (const el of keepLines) {
        const sep = trimmedErrs.length ? 1 : 0;
        const left = errCap - errUsed - sep;
        if (left < 16) break;
        let seg;
        if (el.length <= left) {
          seg = el;
        } else {
          const hit = LOG_ERROR_LINE_RE.exec(el);
          if (hit && hit.index > Math.floor(left * 0.45)) {
            const inner = Math.max(12, left - 2);
            const start = Math.max(0, Math.min(el.length - inner, hit.index - Math.floor(inner * 0.35)));
            const body = el.slice(start, start + inner).replace(/^[\uDC00-\uDFFF]/u, "").replace(/[\uD800-\uDBFF]$/u, "");
            seg = `…${body}${start + inner < el.length ? "…" : ""}`.slice(0, left);
          } else {
            seg = el.slice(0, Math.max(12, left - 1)).replace(/[\uD800-\uDBFF]$/u, "") + "…";
          }
        }
        trimmedErrs.push(seg);
        errUsed += seg.length + sep;
      }
      const errBlock = trimmedErrs.join("\n");
      const errHdr = "[... errors locked ...]\n";
      const coreErr = errHdr.length + errBlock.length <= budget ? errHdr + errBlock : errBlock;
      if (coreErr.length <= budget) {
        const rem = budget - coreErr.length;
        if (rem >= 88) {
          const midMark = `\n[... ${Math.max(0, rawChars - errBlock.length)} chars pruned ...]\n`;
          const edgeAvail = rem - midMark.length - 1;
          if (edgeAvail >= 32) {
            const headLen = Math.max(16, Math.floor(edgeAvail * 0.45));
            const tailLen = Math.max(16, edgeAvail - headLen);
            const head = cleanRaw.slice(0, headLen).replace(/[\uD800-\uDBFF]$/u, "");
            const tail = cleanRaw.slice(-tailLen).replace(/^[\uDC00-\uDFFF]/u, "");
            out = `${head}\n${coreErr}${midMark}${tail}`;
          } else {
            out = coreErr;
          }
        } else {
          out = coreErr;
        }
      } else {
        out = errBlock.slice(0, budget).replace(/[\uD800-\uDBFF]$/u, "");
      }
    } else if (budget >= 48) {
      let mark = `\n[... ${Math.max(0, rawChars)} chars pruned ...]\n`;
      if (mark.length > budget - 24) mark = "\n[... pruned ...]\n";
      const avail = Math.max(16, budget - mark.length);
      const headLen = Math.max(8, Math.floor(avail * 0.35));
      const tailLen = Math.max(8, avail - headLen);
      const head = out.slice(0, headLen).replace(/[\uD800-\uDBFF]$/u, "");
      const tail = out.slice(-tailLen).replace(/^[\uDC00-\uDFFF]/u, "");
      const prunedCount = Math.max(0, rawChars - head.length - tail.length);
      const finalMark = `\n[... ${prunedCount} chars pruned ...]\n`;
      const useMark = finalMark.length <= budget - head.length - tail.length ? finalMark : mark;
      out = `${head}${useMark}${tail}`;
    } else {
      out = out.slice(0, budget).replace(/[\uD800-\uDBFF]$/u, "");
    }
  }
  if (refTag.length >= maxChars) {
    out = refTag.trimStart().slice(0, maxChars);
  } else {
    const body = out.length > budget ? out.slice(0, budget).replace(/[\uD800-\uDBFF]$/u, "") : out;
    out = `${body}${refTag}`;
  }
  return {
    text: out,
    crushed: out.length < rawChars,
    rawChars,
    crushedChars: out.length,
    savedChars: Math.max(0, rawChars - out.length),
    lockedEntities,
  };
}

function outlineSourceCode(source, filePath = "", opts = {}) {
  const raw = redactSecrets(String(source ?? "")).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!raw) return { outline: "", rawChars: 0, outlineChars: 0, savedChars: 0, lineCount: 0, symbolCount: 0 };
  const maxLines = Math.max(20, Math.min(400, Number(opts.maxLines) || 160));
  const maxChars = Math.max(600, Math.min(12000, Number(opts.maxChars) || 4000));
  const ext = String(filePath || "").split(".").pop().toLowerCase();
  const lines = raw.split("\n");
  const isMd = ext === "md" || ext === "mdx";
  const isPy = ext === "py";
  const isCss = ext === "css" || ext === "scss";
  const isParadox = ext === "txt" && /\b(?:namespace|event|modifier|building|pop_type)\s*=/i.test(raw.slice(0, 800));
  const out = [];
  let importsCount = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const ln = lines[i];
    const t = ln.trim();
    if (!t) continue;
    const lno = i + 1;
    let keep = false;
    if (isMd) {
      keep = /^#{1,4}\s+\S/.test(t);
    } else if (isPy) {
      if (/^(?:import|from)\s+/.test(t)) { importsCount += 1; continue; }
      keep = /^(?:async\s+)?def\s+[A-Za-z_]|^class\s+[A-Za-z_]|^[A-Z][A-Z0-9_]{2,}\s*=/.test(t);
    } else if (isCss) {
      keep = /^(?:@media|@keyframes|@layer|\.[a-zA-Z0-9_-]+|#[a-zA-Z0-9_-]+|:root)\b/.test(t) && t.includes("{");
    } else if (isParadox) {
      keep = /^[a-zA-Z0-9_.:-]+\s*=\s*\{/.test(ln);
    } else {
      if (/^(?:import\s|from\s|use\s|#include\s)/.test(t)) { importsCount += 1; continue; }
      keep = /^(?:export\s+(?:default\s+)?(?:async\s+)?(?:function|class|const|let|interface|type|enum)\b|(?:async\s+)?function\s+[A-Za-z_$]|class\s+[A-Za-z_$]|(?:pub\s+)?(?:async\s+)?(?:fn|struct|enum|trait|impl|type)\b|func\s+|(?:public|private|protected|static)\s+[\w<>[\]]+\s+[A-Za-z_]+\s*\(|(?:const|let)\s+[A-Za-z_$][A-Za-z0-9_$]*\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][A-Za-z0-9_$]*)\s*=>)/.test(t);
    }
    if (keep) {
      out.push(`L${lno}: ${t.slice(0, 140)}`);
      if (out.length >= maxLines) break;
    }
  }
  const head = `${filePath ? `# ${filePath} ` : ""}(${lines.length} lines, ${out.length} symbols${importsCount ? `, ${importsCount} imports` : ""})`;
  let outline = out.length > 0 ? `${head}\n${out.join("\n")}` : `${head}\n${lines.slice(0, 12).map((l, idx) => `L${idx + 1}: ${l.slice(0, 120)}`).join("\n")}`;
  if (outline.length > maxChars) outline = outline.slice(0, maxChars - 16) + "\n[... truncated]";
  return {
    outline,
    rawChars: raw.length,
    outlineChars: outline.length,
    savedChars: Math.max(0, raw.length - outline.length),
    lineCount: lines.length,
    symbolCount: out.length,
  };
}

function pruneCommandOutput(text, maxChars = 1200) {
  return smartCrushText(text, { maxChars }).text;
}

function dedupeToolCalls(items) {
  const list = Array.isArray(items) ? items : [];
  const seen = new Set();
  const keptRev = [];
  let prunedDuplicates = 0;
  let staleReads = 0;
  const staleReadFiles = [];
  const staleReadFileSet = new Set();
  const stripMcpPrefix = (n) => {
    const s = String(n || "").trim().toLowerCase();
    if (!s) return "";
    // Explicit MCP double-underscore convention first: mcp__<server>__<tool>
    const dunder = /^mcp__[a-z0-9-]+__(.+)$/.exec(s);
    if (dunder) return dunder[1];
    // Explicit mcp_<server>_<tool> with non-greedy server segment
    const single = /^mcp_[a-z0-9-]+?_([a-z][a-z0-9_]*)$/.exec(s);
    if (single && !/^(?:file|symbol|content|body|line)$/.test(single[1])) return single[1];
    // <server>:<tool> or <server>.<tool>
    const colon = /^[a-z0-9_-]+:(.+)$/.exec(s);
    if (colon) return colon[1];
    const dot = /^[a-z0-9_-]+\.([a-z][a-z0-9_]*)$/.exec(s);
    if (dot) return dot[1];
    return s;
  };
  const normFilePath = (p) => {
    const raw = String(p || "").trim();
    if (!raw) return "";
    const isWin = /^[A-Za-z]:[\\/]/.test(raw) || raw.includes("\\") || /^\/[A-Za-z]:\//.test(raw);
    let s = raw.replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
    // Pure-JS relative segment normalization ('.' and '..') without Node path dep.
    const driveM = /^([A-Za-z]:)\/(.*)$/.exec(s);
    let prefix = "";
    let body = s;
    if (driveM) {
      prefix = `${driveM[1]}/`;
      body = driveM[2];
    } else if (s.startsWith("/")) {
      prefix = "/";
      body = s.slice(1);
    }
    const segs = [];
    for (const seg of body.split("/")) {
      if (!seg || seg === ".") continue;
      if (seg === "..") {
        if (segs.length > 0 && segs[segs.length - 1] !== "..") segs.pop();
        else if (!prefix) segs.push("..");
      } else {
        segs.push(seg);
      }
    }
    const norm = prefix + segs.join("/");
    // Only fold case on Windows paths; POSIX paths like A.js vs a.js stay distinct.
    return isWin ? norm.toLowerCase() : norm;
  };
  const isWriteFailed = (it, parsed) => {
    const st = String(it?.status || parsed?.status || "").toLowerCase();
    if (st === "error" || st === "failed" || st === "cancelled" || st === "rejected") return true;
    if (typeof parsed?.exitCode === "number" && parsed.exitCode !== 0) return true;
    if (typeof it?.cmd_exit_code === "number" && it.cmd_exit_code !== 0) return true;
    if (parsed?.ok === false || parsed?.error || parsed?.failure) return true;
    return false;
  };
  const READ_TOOL_RE = /^(?:read|read_file|view|view_file|list|find|grep|search|glob|ls|cat|stat|inspect|outline|get_|fetch_|query|schema|tables|ts_outline|ts_grep|ts_repo_map|ts_json_slice|ts_docx_digest|sqlite_query|sqlite_schema|sqlite_tables|preview_snapshot|preview_status|html_preview|orchestrator_capabilities|initial_instructions|t3_thread_read|t3_thread_list|find_symbol|get_symbols_overview)/i;
  const FILE_READ_TOOL_RE = /^(?:read|read_file|view|view_file|cat|inspect|outline|ts_outline|find_symbol|get_symbols_overview)/i;
  const WRITE_TOOL_RE = /^(?:edit_file|write_file|replace_content|replace_symbol_body|insert_after_symbol|insert_before_symbol|rename_symbol|safe_delete_symbol|replace_in_files|apply_patch|multi_edit|str_replace|delete_file|move_file)$/i;
  const SINGLETON_READ_RE = /^(?:initial_instructions|orchestrator_capabilities|preview_status)$/;
  const RANGE_KEYS = ["StartLine", "EndLine", "startLine", "endLine", "ByteOffset", "byteOffset", "offset", "limit", "StartPage", "EndPage", "SheetIndex", "VisibleCells", "StartTime", "EndTime", "FPS"];
  const QUERY_KEYS = ["sql", "query", "Query", "Pattern", "pattern", "command", "CommandLine", "url", "symbol", "name_path_pattern", "threadId", "db_path", "name", "title"];

  // First pass oldest-first: locate latest SUCCEEDED write/change index per normalized file path.
  const latestWriteIdxByPath = new Map();
  for (let i = 0; i < list.length; i += 1) {
    const it = list[i];
    if (!it || typeof it !== "object") continue;
    const type = String(it.type || "");
    const parsed = safeParseJson(it.payload_json ?? it.payload) || null;
    if (isWriteFailed(it, parsed)) continue;
    if (type === "file_change") {
      if (Array.isArray(parsed?.changes)) {
        for (const ch of parsed.changes) {
          const fp = ch?.path || ch?.fileName || "";
          if (fp) latestWriteIdxByPath.set(normFilePath(fp), i);
        }
      }
      const single = parsed?.fileName || parsed?.path || "";
      if (single) latestWriteIdxByPath.set(normFilePath(single), i);
      continue;
    }
    if (type === "dynamic_tool") {
      const rawName = it.toolName || it.title || parsed?.toolName || parsed?.name || parsed?.title || "";
      const normName = stripMcpPrefix(rawName);
      if (WRITE_TOOL_RE.test(normName)) {
        const inp = it.input !== undefined ? it.input : (parsed?.input ?? parsed?.arguments ?? parsed?.params);
        const fp = inp && typeof inp === "object" ? (inp.Path || inp.path || inp.filePath || inp.file || inp.relative_path || "") : "";
        if (fp) latestWriteIdxByPath.set(normFilePath(fp), i);
      }
    }
  }

  // Walk newest-first so we retain the latest output for semantically identical read/search calls.
  for (let i = list.length - 1; i >= 0; i -= 1) {
    const it = list[i];
    if (!it || typeof it !== "object") continue;
    const type = String(it.type || "");
    if (type !== "dynamic_tool" && type !== "file_search" && type !== "web_search") {
      keptRev.push(it);
      continue;
    }
    const parsed = safeParseJson(it.payload_json ?? it.payload) || null;
    const rawName = it.toolName || it.title || parsed?.toolName || parsed?.name || parsed?.title || type;
    const fullName = String(rawName).trim().toLowerCase();
    const normName = stripMcpPrefix(rawName);
    const isReadOnly =
      READ_TOOL_RE.test(normName) ||
      READ_TOOL_RE.test(fullName) ||
      type === "file_search" ||
      type === "web_search";
    if (!isReadOnly || WRITE_TOOL_RE.test(normName)) {
      keptRev.push(it);
      continue;
    }
    let argKey = "";
    let fileTarget = "";
    try {
      const inp =
        it.input !== undefined
          ? it.input
          : parsed?.input !== undefined
          ? parsed.input
          : parsed?.arguments !== undefined
          ? parsed.arguments
          : parsed?.params;
      if (typeof inp === "string") {
        const trimmedInp = inp.trim();
        argKey = FILE_READ_TOOL_RE.test(normName) ? normFilePath(trimmedInp).slice(0, 240) : trimmedInp.slice(0, 240);
        if (FILE_READ_TOOL_RE.test(normName) && trimmedInp.length >= 3) fileTarget = trimmedInp;
      } else if (inp && typeof inp === "object") {
        const fp = inp.Path || inp.path || inp.file || inp.filePath || inp.relative_path || "";
        const normFp = fp ? normFilePath(fp) : "";
        if (fp) fileTarget = String(fp).trim();
        const parts = [];
        if (normFp) parts.push(`p=${normFp}`);
        for (const rk of RANGE_KEYS) {
          if (inp[rk] !== undefined && inp[rk] !== null && inp[rk] !== "") {
            parts.push(`${rk}=${String(inp[rk]).trim()}`);
          }
        }
        for (const qk of QUERY_KEYS) {
          if (inp[qk] !== undefined && inp[qk] !== null && inp[qk] !== "") {
            parts.push(`${qk}=${String(inp[qk]).trim().slice(0, 120)}`);
          }
        }
        argKey = parts.length > 0 ? parts.join("|").slice(0, 420) : JSON.stringify(inp).slice(0, 420);
      }
      if (!argKey && SINGLETON_READ_RE.test(normName)) argKey = "__singleton__";
    } catch {
      argKey = SINGLETON_READ_RE.test(normName) ? "__singleton__" : "";
    }
    if (!argKey) {
      keptRev.push(it);
      continue;
    }
    // Preserve case sensitivity for POSIX file paths in argKey (already normalized in normFilePath).
    const sig = `${type}:${normName}:${argKey}`;
    if (seen.has(sig)) {
      prunedDuplicates += 1;
      continue;
    }
    if (fileTarget && FILE_READ_TOOL_RE.test(normName)) {
      const normTgt = normFilePath(fileTarget);
      const lastWriteIdx = latestWriteIdxByPath.get(normTgt);
      if (lastWriteIdx !== undefined && lastWriteIdx > i) {
        staleReads += 1;
        if (staleReadFiles.length < 8 && !staleReadFileSet.has(normTgt)) {
          staleReadFileSet.add(normTgt);
          staleReadFiles.push(normTgt);
        }
        continue;
      }
    }
    seen.add(sig);
    keptRev.push(it);
  }
  keptRev.reverse();
  return { items: keptRev, prunedDuplicates, staleReads, staleReadFiles };
}

function safeParseJson(raw) {
  if (raw && typeof raw === "object") return raw;
  if (typeof raw !== "string" || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function xrayCategoryForType(type) {
  const t = String(type || "").toLowerCase();
  if (
    t === "checkpoint" ||
    t === "notification" ||
    t === "system_notice" ||
    t === "run_interrupt_request" ||
    t === "run_interrupt_result" ||
    t === "subagent" ||
    t === "user_input_request"
  ) {
    return null;
  }
  if (t === "handoff" || t === "compaction") return "summary";
  if (t === "user_message") return "user";
  if (t === "assistant_message" || t === "proposed_plan") return "assistant";
  if (t === "command_execution") return "commands";
  if (t === "reasoning" || t === "todo_list") return "reasoning";
  return "tools";
}

function estimatePayloadTokens(type, parsed, fallbackLen) {
  if (parsed && typeof parsed === "object") {
    let text = "";
    if (typeof parsed.text === "string") text += parsed.text;
    if (typeof parsed.output === "string") text += parsed.output;
    if (typeof parsed.input === "string") text += parsed.input;
    else if (parsed.input && typeof parsed.input === "object") {
      try { text += JSON.stringify(parsed.input); } catch {}
    }
    if (typeof parsed.diffStr === "string") text += parsed.diffStr;
    if (parsed.failure && typeof parsed.failure.message === "string") text += parsed.failure.message;
    if (typeof parsed.markdown === "string") text += parsed.markdown;
    if (text) return estimateTokensFromText(stripBase64DataUris(text));
  }
  const len = Math.max(0, Number(fallbackLen) || 0);
  return len > 0 ? Math.max(1, Math.round(len / 3.8)) : 0;
}

function buildContextXRay(items, messages, opts = {}) {
  const aggRows = Array.isArray(opts.aggRows) ? opts.aggRows : null;
  const itemList = Array.isArray(items) ? items : [];
  const msgList = Array.isArray(messages) ? messages : [];
  const deduped = dedupeToolCalls(itemList);

  const cats = {
    user: { id: "user", tokens: 0, count: 0 },
    assistant: { id: "assistant", tokens: 0, count: 0 },
    commands: { id: "commands", tokens: 0, count: 0 },
    tools: { id: "tools", tokens: 0, count: 0 },
    reasoning: { id: "reasoning", tokens: 0, count: 0 },
  };
  let summaryTokens = 0;

  if (aggRows && aggRows.length > 0) {
    for (const row of aggRows) {
      if (!row) continue;
      const cat = xrayCategoryForType(row.type);
      if (cat === null) continue;
      const bytes = Math.max(0, Number(row.total_bytes) || 0);
      const hasChars = row.total_chars !== undefined && row.total_chars !== null && Number.isFinite(Number(row.total_chars));
      const chars = hasChars ? Math.max(0, Number(row.total_chars) || 0) : bytes;
      const cnt = Math.max(0, Number(row.cnt) || 0);
      // JSON envelopes add ~180–260 bytes per item; strip envelope overhead conservatively.
      const netBytes = Math.max(0, bytes - cnt * 190);
      const netChars = Math.max(0, Math.min(netBytes, chars - cnt * 190));
      const est = netBytes > 0 ? Math.max(1, estimateTokensFromBytes(netChars, netBytes)) : 0;
      if (cat === "summary") {
        summaryTokens += est;
      } else {
        cats[cat].tokens += est;
        cats[cat].count += cnt;
      }
    }
  } else {
    for (const m of msgList) {
      if (!m) continue;
      const p = safeParseJson(m.payload_json ?? m.payload);
      const cat = m.role === "user" ? "user" : "assistant";
      const txt = typeof p?.text === "string" ? p.text : typeof m.text === "string" ? m.text : "";
      cats[cat].tokens += estimateTokensFromText(txt);
      cats[cat].count += 1;
    }
    for (const it of itemList) {
      if (!it) continue;
      const cat = xrayCategoryForType(it.type);
      if (cat === null) continue;
      if (it.type === "user_message" || it.type === "assistant_message") {
        if (msgList.length > 0) continue;
      }
      const p = safeParseJson(it.payload_json ?? it.payload);
      const rawLen = typeof it.payload_json === "string" ? it.payload_json.length : 0;
      const est = estimatePayloadTokens(it.type, p, rawLen);
      if (cat === "summary") {
        summaryTokens += est;
      } else {
        cats[cat].tokens += est;
        cats[cat].count += 1;
      }
    }
  }

  const order = ["user", "assistant", "commands", "tools", "reasoning"];
  const catsTotalTokens = order.reduce((sum, id) => sum + cats[id].tokens, 0);
  const totalEstimatedTokens = catsTotalTokens > 0 ? catsTotalTokens : summaryTokens;
  const denom = Math.max(1, catsTotalTokens);
  const categories = order.map((id) => ({
    id,
    tokens: cats[id].tokens,
    pct: catsTotalTokens > 0 ? Math.round((cats[id].tokens / denom) * 100) : 0,
    count: cats[id].count,
  }));

  const scored = [];
  for (const it of itemList) {
    if (!it) continue;
    const cat = xrayCategoryForType(it.type);
    if (cat === null || cat === "summary") continue;
    const p = safeParseJson(it.payload_json ?? it.payload);
    const rawLen = typeof it.payload_json === "string" ? it.payload_json.length : 0;
    const tokens = estimatePayloadTokens(it.type, p, rawLen);
    if (tokens < 60) continue;
    const labelRaw =
      p?.toolName ||
      p?.fileName ||
      (typeof p?.input === "string" ? p.input : "") ||
      p?.title ||
      it.type ||
      "item";
    scored.push({
      itemId: String(it.turn_item_id || it.id || ""),
      type: String(it.type || "item"),
      label: redactSecrets(String(labelRaw).replace(/\s+/g, " ").trim()).slice(0, 64),
      tokens,
    });
  }
  scored.sort((a, b) => b.tokens - a.tokens);
  const topConsumers = scored.slice(0, 5);

  // Conservative active-window estimate (reasoning/old duplicates are often excluded by providers;
  // handoff/compaction JSON envelopes hold verbose metadata so weight ~35%).
  const activeTokens =
    cats.user.tokens +
    cats.assistant.tokens +
    Math.round(cats.commands.tokens * 0.78) +
    Math.round(cats.tools.tokens * 0.72) +
    Math.round(cats.reasoning.tokens * 0.25) +
    Math.round(summaryTokens * 0.35);
  const estimatedUsedTokens = activeTokens > 0 ? Math.max(512, Math.round(activeTokens)) : 0;
  let estimatedReclaimableTokens = 0;
  if (deduped.prunedDuplicates > 0 || deduped.staleReads > 0) {
    const keptSet = new Set(deduped.items);
    for (const it of itemList) {
      if (!it || keptSet.has(it)) continue;
      const p = safeParseJson(it.payload_json ?? it.payload);
      const rawLen = typeof it.payload_json === "string" ? it.payload_json.length : 0;
      estimatedReclaimableTokens += estimatePayloadTokens(it.type, p, rawLen);
    }
  }

  return {
    totalEstimatedTokens,
    estimatedUsedTokens,
    estimatedReclaimableTokens,
    categories,
    topConsumers,
    prunedDuplicates: deduped.prunedDuplicates,
    staleReads: deduped.staleReads || 0,
    staleReadFiles: deduped.staleReadFiles || [],
    itemCount: itemList.length,
    isEstimated: true,
  };
}

function resolveEngineCompactionStrategy(opts = {}) {
  const driverRaw = String(opts.driver || "").trim().toLowerCase();
  const modelRaw = String(opts.model || "").trim().toLowerCase();
  const compactionCount = Math.max(0, Number(opts.compactionCount) || 0);
  const unsupported = Boolean(opts.unsupported);
  const preferHandoff = Boolean(opts.preferHandoff);
  const isHostCompactDriver =
    /^claude(?:[-_]?agent|[-_]?code)?$/i.test(driverRaw) ||
    driverRaw === "opencode" ||
    driverRaw === "opencode2" ||
    driverRaw === "pi";
  const hasHostAutoCompact =
    Boolean(opts.hasHostAutoCompact) ||
    isHostCompactDriver ||
    (!driverRaw && /(?:^|[-_/])(?:claude|sonnet|opus|haiku)\b/i.test(modelRaw));

  if (preferHandoff || unsupported || compactionCount >= 2) {
    return {
      track: "handoff",
      reason: preferHandoff
        ? "user-preferred"
        : unsupported
        ? "unsupported-native"
        : "compaction-decay-handoff",
      suggestHandoff: true,
      compactionCount,
    };
  }
  if (driverRaw === "codex") {
    return {
      track: "native-compact",
      reason: "codex-native",
      suggestHandoff: false,
      compactionCount,
    };
  }
  if (hasHostAutoCompact) {
    return {
      track: "host-precompute",
      reason: "host-auto-compact",
      suggestHandoff: false,
      compactionCount,
    };
  }
  return {
    track: "handoff",
    reason: "acp-lossless-handoff",
    suggestHandoff: true,
    compactionCount,
  };
}

function nextHandoffTitle(rawTitle, lang = "zh") {
  const clean = redactSecrets(String(rawTitle || "").trim()) || (lang === "en" ? "Session" : "会话");
  if (lang === "en") {
    const m = /^(.*?)\s*·\s*Cont\.(?:\s*(\d+))?$/i.exec(clean);
    if (m) {
      const next = m[2] ? Number(m[2]) + 1 : 2;
      return `${m[1].trim() || "Session"} · Cont. ${next}`;
    }
    return `${clean} · Cont.`;
  }
  const mZh = /^(.*?)\s*·\s*续(\d*)$/.exec(clean);
  if (mZh) {
    const next = mZh[2] ? Number(mZh[2]) + 1 : 2;
    return `${mZh[1].trim() || "会话"} · 续${next}`;
  }
  return `${clean} · 续`;
}

function safeSlice(text, maxLen) {
  const s = String(text ?? "");
  const cap = Math.max(0, Math.floor(Number(maxLen) || 0));
  if (!s || cap <= 0) return "";
  if (s.length <= cap) return s;
  return s.slice(0, cap).replace(/[\uD800-\uDBFF]$/u, "");
}

function safeTailSlice(text, maxLen) {
  const s = String(text ?? "");
  const cap = Math.max(0, Math.floor(Number(maxLen) || 0));
  if (!s || cap <= 0) return "";
  if (s.length <= cap) return s;
  return s.slice(-cap).replace(/^[\uDC00-\uDFFF]/u, "");
}

function scanMarkdownState(text) {
  const out = String(text ?? "");
  let inFence = false;
  let fenceChar = "";
  let fenceLen = 0;
  let lastFencePos = -1;
  let inInlineCode = false;
  let inlineBtLen = 0;
  let lastInlineBtPos = -1;
  let boldOpen = false;
  let lastBoldPos = -1;
  const lines = out.split("\n");
  let offset = 0;
  for (let li = 0; li < lines.length; li += 1) {
    const rawLine = lines[li];
    const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
    if (inFence) {
      const closeRe = fenceChar === "~" ? /^[ ]{0,3}(~{3,})[ \t]*$/ : /^[ ]{0,3}(`{3,})[ \t]*$/;
      const cm = closeRe.exec(line);
      if (cm && cm[1].length >= fenceLen) {
        inFence = false;
        fenceChar = "";
        fenceLen = 0;
        lastFencePos = offset;
      }
    } else if (/^[ \t]*$/.test(line)) {
      inInlineCode = false;
      inlineBtLen = 0;
      boldOpen = false;
    } else {
      const openM = /^[ ]{0,3}(`{3,}|~{3,})(.*)$/.exec(line);
      if (openM && (openM[1][0] === "~" || !openM[2].includes("`"))) {
        inInlineCode = false;
        inlineBtLen = 0;
        boldOpen = false;
        inFence = true;
        fenceChar = openM[1][0];
        fenceLen = openM[1].length;
        lastFencePos = offset;
      } else {
        for (let i = 0; i < line.length; i += 1) {
          const ch = line.charCodeAt(i);
          if (!inInlineCode && ch === 92 && i + 1 < line.length) {
            const nxt = line.charCodeAt(i + 1);
            if (nxt >= 33 && nxt <= 126 && /[!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/.test(line[i + 1])) {
              i += 1;
              continue;
            }
          }
          if (ch === 96) {
            let runEnd = i + 1;
            while (runEnd < line.length && line.charCodeAt(runEnd) === 96) runEnd += 1;
            const runLen = runEnd - i;
            if (!inInlineCode) {
              inInlineCode = true;
              inlineBtLen = runLen;
              lastInlineBtPos = offset + i;
            } else if (runLen === inlineBtLen) {
              inInlineCode = false;
              inlineBtLen = 0;
              lastInlineBtPos = offset + i;
            }
            i = runEnd - 1;
            continue;
          }
          if (inInlineCode) continue;
          if (ch === 42 && line.charCodeAt(i + 1) === 42) {
            boldOpen = !boldOpen;
            lastBoldPos = offset + i;
            i += 1;
          }
        }
      }
    }
    offset += rawLine.length + 1;
  }
  return { inFence, fenceChar, fenceLen, lastFencePos, inInlineCode, inlineBtLen, lastInlineBtPos, boldOpen, lastBoldPos };
}

function closingSuffixForMarkdown(text) {
  const st = scanMarkdownState(text);
  if (st.inFence) {
    const fenceStr = (st.fenceChar || "`").repeat(Math.max(3, st.fenceLen || 3));
    return `\n${fenceStr}`;
  }
  let closer = "";
  if (st.inInlineCode) closer += "`".repeat(Math.max(1, st.inlineBtLen || 1));
  if (st.boldOpen) closer += "**";
  return closer;
}

function trimMarkdownTail(text) {
  const out = String(text ?? "").trimEnd();
  let end = out.length;
  while (end > 0) {
    const ch = out.charCodeAt(end - 1);
    if (ch === 96 || ch === 126 || ch === 42 || ch === 95 || ch === 32 || ch === 9 || ch === 10 || ch === 13) {
      end -= 1;
    } else {
      break;
    }
  }
  return out.slice(0, end);
}

function balanceInlineMarkdown(text, maxLen = Infinity) {
  const cap = Number.isFinite(maxLen) ? Math.max(0, Math.floor(maxLen)) : Infinity;
  let out = String(text ?? "").trimEnd();
  if (!out) return "";
  let st = scanMarkdownState(out);
  if (!st.inFence && !st.inInlineCode && !st.boldOpen) return out;
  if (st.inFence) {
    if (st.lastFencePos >= Math.floor(out.length * 0.72) && st.lastFencePos > 0) {
      out = out.slice(0, st.lastFencePos).trimEnd();
    } else {
      const fenceStr = (st.fenceChar || "`").repeat(Math.max(3, st.fenceLen || 3));
      const fenceClose = `\n${fenceStr}`;
      if (out.length + fenceClose.length > cap) {
        if (cap > fenceClose.length) {
          out = trimMarkdownTail(safeSlice(out, cap - fenceClose.length));
          const closer = closingSuffixForMarkdown(out);
          return out.length + closer.length <= cap ? out + closer : safeSlice(out, cap);
        }
        return st.lastFencePos > 0 ? safeSlice(out.slice(0, st.lastFencePos).trimEnd(), cap) : "";
      }
      out += fenceClose;
    }
    st = scanMarkdownState(out);
  }
  if (st.inInlineCode) {
    if (st.lastInlineBtPos >= Math.floor(out.length * 0.65) && st.lastInlineBtPos > 0) {
      let cut = st.lastInlineBtPos;
      while (cut > 0 && " ,、;；:：(\[{—–-\t".includes(out[cut - 1])) cut -= 1;
      out = out.slice(0, cut).trimEnd();
    } else {
      const btStr = "`".repeat(Math.max(1, st.inlineBtLen || 1));
      if (out.length + btStr.length > cap) {
        if (cap > btStr.length) out = trimMarkdownTail(safeSlice(out, cap - btStr.length));
        else return "";
      }
      out += btStr;
    }
    st = scanMarkdownState(out);
  }
  if (!st.inFence && st.boldOpen) {
    if (st.lastBoldPos >= out.length - 4 && st.lastBoldPos > 0) {
      out = out.slice(0, st.lastBoldPos).trimEnd();
    } else {
      if (out.length + 2 > cap) {
        if (cap > 2) out = trimMarkdownTail(safeSlice(out, cap - 2));
        else return "";
      }
      out += "**";
    }
  }
  return out;
}

function fitBalancedWithEllipsis(rawHead, cap) {
  const lim = Math.max(1, Math.floor(Number(cap) || 1));
  let body = trimMarkdownTail(rawHead);
  for (let pass = 0; pass < 6; pass += 1) {
    const closer = closingSuffixForMarkdown(body);
    const needed = body.length + 1 + closer.length;
    if (needed <= lim) {
      if (closer) return `${body}…${closer}`;
      return `${body}…`;
    }
    const maxBody = lim - 1 - closer.length;
    if (maxBody <= 0) {
      // Drop leading dangling opener if budget cannot fit opener + closer + ellipsis.
      const stripped = body.replace(/^(?:`{3,}[^\n]*\n?|~{3,}[^\n]*\n?|\*\*|`)+/, "").trimStart();
      if (stripped && stripped.length < body.length) {
        body = stripped;
        continue;
      }
      return safeSlice(stripped || body, lim);
    }
    body = trimMarkdownTail(safeSlice(body, maxBody));
    if (!body) return "…";
  }
  const finalCloser = closingSuffixForMarkdown(body);
  const finalMax = Math.max(0, lim - 1 - finalCloser.length);
  body = trimMarkdownTail(safeSlice(body, finalMax));
  return finalMax > 0 ? `${body}…${finalCloser}` : safeSlice(body, lim);
}

function clipAtBoundary(text, maxLen = 220) {
  const s = String(text ?? "");
  const cap = Math.max(12, Math.floor(Number(maxLen) || 220));
  if (!s || s.length <= cap) return s;
  let rawCut = Math.max(12, cap - 1);
  // Protect URLs from mid-domain/mid-path slicing when whitespace/boundary precedes them.
  let tokStart = rawCut;
  while (tokStart > 0 && !/[\s"'`()\[\]<>]/.test(s[tokStart - 1])) tokStart -= 1;
  let tokEnd = rawCut;
  while (tokEnd < s.length && !/[\s"'`()\[\]<>]/.test(s[tokEnd])) tokEnd += 1;
  if (/^(?:https?|file|wss?|postgres(?:ql)?|mysql|redis|mongodb):\/\//i.test(s.slice(tokStart, tokEnd))) {
    if (tokStart > Math.floor(cap * 0.55)) rawCut = tokStart - 1;
  }
  const minPos = Math.floor(rawCut * 0.75);
  let cutPos = -1;
  let keepChar = false;
  for (let i = rawCut; i >= minPos; i -= 1) {
    const ch = s[i];
    if (ch === "\n") {
      cutPos = i;
      keepChar = false;
      break;
    }
    if ("。！？；!?".includes(ch)) {
      cutPos = i + 1;
      keepChar = true;
      break;
    }
    // Only treat ASCII '.' as sentence boundary when followed by whitespace/quote/end (never split domains/versions/filenames).
    if (ch === "." && (i + 1 >= s.length || /[\s"'`)\]>]/.test(s[i + 1]))) {
      cutPos = i + 1;
      keepChar = true;
      break;
    }
  }
  if (cutPos < 0) {
    for (let i = rawCut; i >= minPos; i -= 1) {
      const ch = s[i];
      if (ch === "," || ch === "、") {
        cutPos = i;
        keepChar = false;
        break;
      }
      if (/\s/.test(ch)) {
        cutPos = i;
        keepChar = false;
        break;
      }
    }
  }
  let head = safeSlice(s, cutPos >= minPos ? cutPos : rawCut);
  if (!keepChar) {
    let end = head.length;
    while (end > 0 && " \t\r\n,、;；:：".includes(head[end - 1])) end -= 1;
    head = head.slice(0, end);
  }
  head = trimMarkdownTail(head);
  if (!head) {
    head = trimMarkdownTail(safeSlice(s, Math.max(1, rawCut)));
  }
  return fitBalancedWithEllipsis(head, cap);
}

function formatCompactFileList(filePaths, maxItems = 16, maxChars = 480, isEn = false) {
  const cleanPaths = [];
  const seen = new Set();
  for (const raw of Array.isArray(filePaths) ? filePaths : []) {
    const norm = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    cleanPaths.push(norm);
  }
  if (cleanPaths.length === 0) return "";
  const capChars = Math.max(24, Math.floor(Number(maxChars) || 480));
  const dirCounts = new Map();
  for (const fp of cleanPaths) {
    const parts = fp.split("/").filter((seg, idx) => seg.length > 0 || idx === 0);
    if (parts.length < 3) continue;
    const isAbs = fp.startsWith("/");
    for (let len = parts.length - 1; len >= 2; len -= 1) {
      const dir = (isAbs ? "/" : "") + parts.slice(0, len).filter(Boolean).join("/");
      dirCounts.set(dir, (dirCounts.get(dir) || 0) + 1);
    }
  }
  let commonDir = "";
  let bestCount = 0;
  for (const [dir, cnt] of dirCounts.entries()) {
    if (cnt < 3) continue;
    const segs = dir.split("/").filter(Boolean).length;
    if (segs < 2) continue;
    if (cnt > bestCount || (cnt === bestCount && dir.length > commonDir.length)) {
      commonDir = dir;
      bestCount = cnt;
    }
  }
  const relPrefix = commonDir ? `${commonDir.replace(/\/+$/, "")}/` : "";
  const displayEntries = cleanPaths.slice(0, Math.max(1, maxItems)).map((fp) =>
    relPrefix && fp.startsWith(relPrefix) ? fp.slice(relPrefix.length) : fp
  );
  const total = cleanPaths.length;
  const plainHeader = isEn ? `- Files edited in thread (${total}): ` : `- 本会话改过的文件 (${total}): `;
  const header = commonDir
    ? isEn
      ? `- Files edited in thread (${total}, dir \`${commonDir}\`): `
      : `- 本会话改过的文件 (${total}，目录 \`${commonDir}\`): `
    : plainHeader;
  const kept = [];
  let chosenHeader = header;
  for (let i = 0; i < displayEntries.length; i += 1) {
    const token = `\`${displayEntries[i]}\``;
    const candList = kept.length ? `${kept.join(", ")}, ${token}` : token;
    const remaining = total - (i + 1);
    const tailSuffix = remaining > 0 ? (isEn ? ` (+${remaining} more)` : ` 等共 ${total} 个`) : "";
    if (chosenHeader.length + candList.length + tailSuffix.length <= capChars) {
      kept.push(token);
    } else if (kept.length === 0) {
      const fullFirst = `\`${cleanPaths[0]}\``;
      if (plainHeader.length + fullFirst.length + tailSuffix.length <= capChars) {
        chosenHeader = plainHeader;
        kept.push(fullFirst);
      } else {
        const baseName = cleanPaths[0].split("/").pop() || cleanPaths[0];
        const shortEntry = `\`…/${baseName}\``;
        chosenHeader = plainHeader;
        if (chosenHeader.length + shortEntry.length + tailSuffix.length <= capChars) {
          kept.push(shortEntry);
        } else {
          const room = Math.max(4, capChars - chosenHeader.length - tailSuffix.length - 3);
          kept.push(`\`…${safeSlice(baseName, room)}\``);
        }
        break;
      }
    } else {
      break;
    }
  }
  const omitted = total - kept.length;
  const suffix = omitted > 0 ? (isEn ? ` (+${omitted} more)` : ` 等共 ${total} 个`) : "";
  const out = `${chosenHeader}${kept.join(", ")}${suffix}`;
  return out.length <= capChars ? out : fitBalancedWithEllipsis(out, capChars);
}

function collapseUnquotedWhitespace(text, opts = {}) {
  const preserveNewlines = Boolean(opts && opts.preserveNewlines);
  const s = String(text ?? "");
  if (!s) return "";
  let out = "";
  let quote = "";
  let pendingSpace = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && quote === '"' && i + 1 < s.length) {
        i += 1;
        out += s[i];
      } else if (ch === quote) {
        quote = "";
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      if (pendingSpace && out.length > 0 && !(preserveNewlines && out.endsWith("\n"))) {
        out += " ";
      }
      pendingSpace = false;
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === "\\" && i + 1 < s.length) {
      if (pendingSpace && out.length > 0 && !(preserveNewlines && out.endsWith("\n"))) {
        out += " ";
      }
      pendingSpace = false;
      out += ch + s[i + 1];
      i += 1;
      continue;
    }
    if (preserveNewlines && (ch === "\n" || ch === "\r")) {
      if (ch === "\r" && s[i + 1] === "\n") i += 1;
      pendingSpace = false;
      if (out.length > 0 && !out.endsWith("\n")) out += "\n";
      continue;
    }
    if (/\s/.test(ch)) {
      if (out.length > 0 && !(preserveNewlines && out.endsWith("\n"))) pendingSpace = true;
      continue;
    }
    if (pendingSpace && out.length > 0) {
      out += " ";
      pendingSpace = false;
    }
    out += ch;
  }
  return out.trim();
}

const _SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function _utf8Bytes(str) {
  if (typeof TextEncoder === "function") return new TextEncoder().encode(str);
  const bytes = [];
  for (let i = 0; i < str.length; i += 1) {
    let code = str.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
        i += 1;
      }
    }
    if (code < 0x80) bytes.push(code);
    else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 0x3f), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
  }
  return new Uint8Array(bytes);
}

function opaqueCmdDigest(text) {
  const s = String(text ?? "");
  if (!s) return "";
  const msg = _utf8Bytes(s);
  const bitLen = msg.length * 8;
  const paddedLen = Math.ceil((msg.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(msg);
  buf[msg.length] = 0x80;
  const view = new DataView(buf.buffer);
  const hiLen = Math.floor(bitLen / 0x100000000);
  const loLen = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hiLen, false);
  view.setUint32(paddedLen - 4, loLen, false);
  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i += 1) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + _SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }
  return [h0, h1, h2, h3, h4, h5, h6, h7].map((n) => n.toString(16).padStart(8, "0")).join("").slice(0, 24);
}

function clipLine(text, maxLen = 220) {
  const red = redactSecrets(String(text ?? "")).replace(
    /\b((?:set-)?cookie|(?:proxy-)?authorization)[ \t]*:[ \t]*(?:(?:Bearer|Basic)[ \t]+)?(?:"\[REDACTED\]"|'\[REDACTED\]'|\x60\[REDACTED\]\x60|\[REDACTED\])(?=[ \t]*\r?\n)/gi,
    "$1 [REDACTED]"
  );
  const s = collapseUnquotedWhitespace(red);
  if (!s) return "";
  return clipAtBoundary(s, maxLen);
}

function isCompactOnlyText(text) {
  return String(text ?? "").trim().toLowerCase() === "/compact";
}

function isWrappedInSingleOuterQuotes(s) {
  if (!s || s.length < 2) return false;
  const q = s[0];
  if ((q !== '"' && q !== "'") || s[s.length - 1] !== q) return false;
  for (let i = 1; i < s.length - 1; i += 1) {
    const ch = s[i];
    if (q === '"' && ch === "\\" && i + 1 < s.length) {
      i += 1;
      continue;
    }
    if (ch === q) return false;
  }
  return true;
}

function stripOuterShellOnly(raw) {
  let s = String(raw ?? "").trim();
  if (!s) return "";
  s = s.replace(/^(?:"[^"]*?(?:powershell|pwsh)\.exe"|'[^']*?(?:powershell|pwsh)\.exe'|\S*?(?:powershell|pwsh)(?:\.exe)?)\s+(?:-(?:NoProfile|NonInteractive|ExecutionPolicy\s+\S+|Command)\s+)*/i, "");
  s = s.replace(/^(?:"[^"]*?cmd\.exe"|\S*?cmd(?:\.exe)?)\s+(?:\/[dsc]\s+)*/i, "");
  s = s.replace(/^(?:\/(?:usr\/)?bin\/)?(?:bash|sh|zsh)\s+-(?:l?c)\s+/i, "");
  if (isWrappedInSingleOuterQuotes(s)) {
    s = s.slice(1, -1).trim();
  }
  s = s.replace(/^(?:\[Console\]::OutputEncoding\s*=\s*[^;]+;\s*)+/i, "");
  s = s.replace(/^(?:\$OutputEncoding\s*=\s*[^;]+;\s*)+/i, "");
  return s.trim();
}

function canonicalizeCommandKey(raw) {
  return collapseUnquotedWhitespace(stripOuterShellOnly(raw), { preserveNewlines: true });
}

function stripShellWrapper(raw) {
  let s = stripOuterShellOnly(raw);
  if (!s) return "";
  // Strip leading PowerShell variable assignments (e.g. $root = '...'; ) for display ONLY.
  let guard = 0;
  while (guard < 6) {
    guard += 1;
    const next = s.replace(/^\$[A-Za-z_][A-Za-z0-9_]*\s*=\s*(?:'[^']*'|"[^"]*"|[^;\r\n]+)\s*(?:;|\r?\n)\s*/i, "");
    if (next === s || !next.trim()) break;
    s = next.trim();
  }
  return s.trim();
}

function cleanUserPrompt(raw) {
  let s = String(raw ?? "").trim();
  if (!s) return "";
  s = s.replace(/<t3_code_instructions>[\s\S]*?<\/t3_code_instructions>/gi, "").trim();
  if (/^Context handoff \(full_thread_summary\):/i.test(s)) {
    const marker = /\nUser message:\s*/i.exec(s);
    if (marker) {
      s = s.slice(marker.index + marker[0].length).trim();
    }
  }
  s = s.replace(/<t3_context[\s\S]*?<\/t3_context>/gi, "").trim();
  return s;
}

function buildMemoryCapsule(input = {}) {
  const lang = input.lang === "en" ? "en" : "zh";
  const isEn = lang === "en";
  const threadId = String(input.threadId || "").trim();
  const title = String(input.title || "").trim();
  const maxBudgetChars = Math.max(1600, Math.min(12000, Number(input.maxBudgetChars) || 4800));
  const messages = Array.isArray(input.messages) ? input.messages : [];
  const firstUserMessage = input.firstUserMessage || null;
  const itemsRaw = Array.isArray(input.items) ? input.items : [];
  const git = input.git && typeof input.git === "object" ? input.git : null;
  const totalRawTokens = Math.max(0, Number(input.rawEstimatedTokens) || 0);
  const ccrRefs = Array.isArray(input.ccrRefs) ? input.ccrRefs.filter((r) => r && r.refId).slice(0, 8) : [];
  const smartDistill = Boolean(input.smartDistill);
  const priorMem = input.priorMemory && typeof input.priorMemory === "object" ? input.priorMemory : null;
  const generatedAt = new Date().toISOString();

  const { items, prunedDuplicates, staleReads } = dedupeToolCalls(itemsRaw);

  // Sort messages chronologically (oldest -> newest) defensively.
  const orderedMsgs = [...messages].sort((a, b) => {
    const ta = String(a?.created_at || a?.createdAt || "");
    const tb = String(b?.created_at || b?.createdAt || "");
    return ta.localeCompare(tb);
  });

  const userTexts = [];
  const seenUser = new Set();
  const meaningfulMsgKeys = new Set();
  const noteMeaningfulMsg = (raw, txt) => {
    if (!txt || isCompactOnlyText(txt)) return;
    const key = raw?.message_id ? `id:${String(raw.message_id)}` : `${raw?.role || ""}:${txt.slice(0, 120)}`;
    meaningfulMsgKeys.add(key);
  };
  const pushUser = (raw) => {
    const p = safeParseJson(raw?.payload_json ?? raw?.payload);
    const txt = cleanUserPrompt(p?.text ?? raw?.text ?? "");
    if (!txt || isCompactOnlyText(txt)) return;
    noteMeaningfulMsg(raw, txt);
    const key = txt.slice(0, 120);
    if (seenUser.has(key)) return;
    seenUser.add(key);
    userTexts.push(txt);
  };
  if (firstUserMessage) pushUser(firstUserMessage);
  for (const m of orderedMsgs) {
    if (!m) continue;
    const p = safeParseJson(m.payload_json ?? m.payload);
    const txt = cleanUserPrompt(p?.text ?? m.text ?? "");
    noteMeaningfulMsg(m, txt);
    if (m.role === "user") pushUser(m);
  }
  const goalText = userTexts[0] || "";
  const latestUserDirectives = userTexts.slice(1).slice(-3);

  const filePaths = [];
  const seenFiles = new Set();
  const pushFile = (fp) => {
    const clean = String(fp || "").trim();
    if (!clean || seenFiles.has(clean)) return;
    seenFiles.add(clean);
    filePaths.push(clean);
  };

  const recentCmds = [];
  const cmdLatestExit = new Map();
  const cmdLatestInfo = new Map();
  const deadEndCandidates = [];
  const normalizeCmdKey = (rawInput) => canonicalizeCommandKey(rawInput);
  let latestTodo = null;
  const largeOmittedIds = [];
  const pickStr = (...vals) => {
    for (const v of vals) {
      if (typeof v === "string" && v.trim()) return v.trim();
    }
    return "";
  };
  const extractValidTodoSteps = (steps) =>
    Array.isArray(steps)
      ? steps.filter((s) => s && typeof s === "object" && pickStr(s.title, s.step, s.text).length > 0)
      : [];

  for (const it of items) {
    if (!it) continue;
    const p = safeParseJson(it.payload_json ?? it.payload) || {};
    const type = String(it.type || "");
    if (type === "compaction") continue;
    const itemId = String(it.turn_item_id || it.id || "");
    const rawLen = typeof it.payload_json === "string" ? it.payload_json.length : 0;
    if (itemId && rawLen >= 600 && type !== "user_message" && type !== "assistant_message") {
      largeOmittedIds.push(itemId);
    }
    if (type === "file_change") {
      if (Array.isArray(p.changes) && p.changes.length > 0) {
        for (const ch of p.changes) {
          const fp = typeof ch?.path === "string" ? ch.path : typeof ch?.fileName === "string" ? ch.fileName : "";
          if (fp) pushFile(fp);
        }
      } else if (typeof p.fileName === "string" && p.fileName.trim()) {
        pushFile(p.fileName);
      }
    } else if (type === "command_execution") {
      const rawCmdInput = pickStr(p.input, p.title);
      const cmdRaw = stripShellWrapper(rawCmdInput);
      const cmd = clipLine(cmdRaw, 120) || clipLine(pickStr(it.cmd_label), 120);
      const canonCmd = normalizeCmdKey(rawCmdInput);
      const opaqueSig = typeof it.cmd_sig === "string" && it.cmd_sig ? it.cmd_sig : canonCmd ? opaqueCmdDigest(canonCmd) : "";
      const cmdKey = opaqueSig ? `sig:${opaqueSig}` : canonCmd;
      const exitCode = typeof p.exitCode === "number" ? p.exitCode : typeof it.cmd_exit_code === "number" ? it.cmd_exit_code : null;
      if (cmd) {
        recentCmds.push({ cmd, cmdKey, sig: opaqueSig, exitCode, status: it.status, output: p.output ? pruneCommandOutput(p.output, 360) : "" });
      }
      if (exitCode !== null && cmdKey) {
        cmdLatestExit.set(cmdKey, exitCode);
        cmdLatestInfo.set(cmdKey, { exitCode, sig: opaqueSig, cmd });
      }
      if (exitCode !== null && exitCode !== 0) {
        deadEndCandidates.push({ kind: "cmd", key: cmdKey, sig: opaqueSig, text: `${cmd || "command"} (exit ${exitCode})` });
      }
    } else if (type === "error") {
      const errMsg = clipLine(pickStr(p.failure?.message, p.title), 180);
      if (errMsg) deadEndCandidates.push({ kind: "err", key: "", text: errMsg });
    } else if (type === "run_interrupt_result") {
      const msg = clipLine(pickStr(p.message), 120);
      if (msg) deadEndCandidates.push({ kind: "err", key: "", text: isEn ? `Interrupted: ${msg}` : `中断: ${msg}` });
    } else if (type === "todo_list") {
      const validSteps = extractValidTodoSteps(p.steps);
      if (validSteps.length > 0) latestTodo = validSteps;
    }
  }

  // Exclude prior non-zero exit commands whose latest run with the same full semantic key succeeded (exit 0).
  const unresolvedEntries = deadEndCandidates.filter((entry) => entry.kind !== "cmd" || !entry.key || cmdLatestExit.get(entry.key) !== 0);
  const deadEnds = unresolvedEntries.map((entry) => entry.text);
  const deadEndSigs = {};
  for (const entry of unresolvedEntries) {
    const cleanTxt = clipLine(entry.text, 200);
    if (!cleanTxt || !entry.sig) continue;
    if (!deadEndSigs[cleanTxt]) deadEndSigs[cleanTxt] = [];
    if (!deadEndSigs[cleanTxt].includes(entry.sig)) deadEndSigs[cleanTxt].push(entry.sig);
  }
  const resolvedCmds = [...new Set(
    [...cmdLatestInfo.values()]
      .filter((info) => info && info.exitCode === 0)
      .map((info) => String(info.cmd || "").replace(/\s*\(exit\s+-?\d+\)\s*$/i, "").trim())
      .filter(Boolean)
  )];
  const resolvedSigs = [...new Set(
    [...cmdLatestInfo.values()]
      .filter((info) => info && info.exitCode === 0 && info.sig)
      .map((info) => info.sig)
  )];

  // Adaptive protected tail: up to 4 recent messages for larger budgets, 2 for tight budgets (<= 3599 chars).
  const tailCap = maxBudgetChars >= 3600 ? 4 : 2;
  const tailClip = maxBudgetChars >= 3600 ? 480 : 420;
  const tailPairs = [];
  for (let i = orderedMsgs.length - 1; i >= 0 && tailPairs.length < tailCap; i -= 1) {
    const m = orderedMsgs[i];
    if (!m) continue;
    const p = safeParseJson(m.payload_json ?? m.payload);
    const txt = m.role === "user" ? cleanUserPrompt(p?.text ?? m.text ?? "") : String(p?.text ?? m.text ?? "").trim();
    if (!txt || isCompactOnlyText(txt)) continue;
    tailPairs.unshift({ role: m.role === "user" ? "User" : "Assistant", text: clipLine(txt, tailClip) });
  }
  const latestAsst = [...orderedMsgs].reverse().find((m) => m && m.role === "assistant");
  const latestAsstText = latestAsst ? clipLine(safeParseJson(latestAsst.payload_json ?? latestAsst.payload)?.text ?? latestAsst.text ?? "", 360) : "";

  const omittedItemIds = [...new Set(largeOmittedIds)].slice(-12);
  const lockedCorpus = [goalText, ...latestUserDirectives, latestAsstText, ...deadEnds].filter(Boolean).join("\n");
  const lockedEntities = extractLockedEntities(lockedCorpus, 8);
  if (priorMem && Array.isArray(priorMem.lockedEntities) && priorMem.lockedEntities.length > 0 && lockedEntities.length < 8) {
    const seenEnt = new Set(lockedEntities.map((x) => String(x || "").trim().toLowerCase()));
    let carried = 0;
    for (const rawEnt of priorMem.lockedEntities) {
      if (carried >= 4 || lockedEntities.length >= 8) break;
      const cleanEnt = clipLine(String(rawEnt || "").trim(), 96);
      if (!cleanEnt) continue;
      const key = cleanEnt.toLowerCase();
      if (seenEnt.has(key)) continue;
      seenEnt.add(key);
      lockedEntities.push(cleanEnt);
      carried += 1;
    }
  }
  const proseHeavy =
    smartDistill &&
    orderedMsgs.length >= 6 &&
    recentCmds.length <= Math.max(1, Math.floor(orderedMsgs.length * 0.2));

  // Build 6 deterministic sections.
  // Distinguish confirmed user directives/rejections (newest-first) from unconfirmed proposals/questions.
  const DECISION_CUE_RE = /(?:决定|拍板|改用|改为|不要|严禁|禁止|放弃|取消|结论|根因|确认采用|最终方案|统一改为|选择方案|选中|保留|切换为|\bdecided\b|\binstead of\b|\breject(?:ed)?\b|\bmust not\b|\bnever\b|\broot cause\b|\bchosen\b|\bswitch(?:ed)? to\b|\bkeep\b)/i;
  const QUESTION_OR_PROPOSAL_RE = /(?:[？?]\s*$|是否决定|要不要|是否采用|请问|待确认|建议采用|\bshould we\b|\bwould you\b|\bproposed?\b|\btbd\b)/i;
  const decisions = [];
  const pendingProposals = [];
  const seenDecisions = new Set();
  const pushDecision = (rawLine, isProposal = false) => {
    const clean = clipLine(String(rawLine || "").replace(/^[-*•\d.)\s]+/, ""), 140);
    if (!clean || clean.length < 8) return;
    if (/(?:<t3_code_instructions|Context handoff \(full_thread_summary\))/i.test(clean)) return;
    const key = clean.toLowerCase();
    if (seenDecisions.has(key)) return;
    if (goalText && goalText.includes(clean.slice(0, 32))) return;
    if (latestUserDirectives.some((d) => d && d.includes(clean.slice(0, 32)))) return;
    seenDecisions.add(key);
    if (isProposal || QUESTION_OR_PROPOSAL_RE.test(clean)) {
      if (pendingProposals.length < 3) pendingProposals.push(clean);
      return;
    }
    decisions.push(clean);
  };
  const decisionCap = smartDistill ? 6 : 2;
  const midMsgs = orderedMsgs.length > 3 ? orderedMsgs.slice(1, orderedMsgs.length - 2) : [];
  // Scan newest-first so later overrides / rejections take precedence over stale earlier picks.
  for (let mi = midMsgs.length - 1; mi >= 0 && decisions.length < decisionCap; mi -= 1) {
    const m = midMsgs[mi];
    if (!m) continue;
    if (!smartDistill && m.role !== "user") continue;
    const p = safeParseJson(m.payload_json ?? m.payload);
    const txt = m.role === "user" ? cleanUserPrompt(p?.text ?? m.text ?? "") : String(p?.text ?? m.text ?? "");
    if (!txt || isCompactOnlyText(txt)) continue;
    const lns = txt.split(/\r?\n/);
    for (let li = lns.length - 1; li >= 0 && decisions.length < decisionCap; li -= 1) {
      if (DECISION_CUE_RE.test(lns[li])) pushDecision(lns[li], false);
    }
  }
  // Keep proposed_plan / user_input_request strictly in pendingProposals (never promoted to confirmed decisions).
  for (let ii = items.length - 1; ii >= 0 && pendingProposals.length < 3; ii -= 1) {
    const it = items[ii];
    if (!it || (it.type !== "proposed_plan" && it.type !== "user_input_request")) continue;
    const p = safeParseJson(it.payload_json ?? it.payload) || {};
    const blob = [p.markdown, p.text, p.title, p.prompt].filter((v) => typeof v === "string").join("\n");
    if (!blob) continue;
    for (const ln of blob.split(/\r?\n/)) {
      if (pendingProposals.length >= 3) break;
      if (DECISION_CUE_RE.test(ln) || QUESTION_OR_PROPOSAL_RE.test(ln)) pushDecision(ln, true);
    }
  }

  const sec1Lines = [];
  if (goalText) sec1Lines.push(`- ${isEn ? "Primary goal" : "首轮目标"}: ${clipLine(goalText, 380)}`);
  for (const d of latestUserDirectives) {
    sec1Lines.push(`- ${isEn ? "Constraint / update" : "后续要求/约束"}: ${clipLine(d, 260)}`);
  }
  if (decisions.length > 0) {
    sec1Lines.push(`- ${isEn ? "Key decisions" : "核心决策"}: ${decisions.join(" | ")}`);
  }
  if (lockedEntities.length > 0) {
    sec1Lines.push(`- ${isEn ? "Locked facts" : "锁定硬事实"}: ${lockedEntities.slice(0, 6).join(" | ")}`);
  }
  if (proseHeavy) {
    sec1Lines.push(`- ${isEn ? "Smart distill hint" : "长讨论提炼提示"}: ${isEn ? "Prose-heavy thread — preserve prior user decisions, tradeoffs & rejected options verbatim." : "纯讨论占比高，续做时严守前序已拍板决策、权衡与否决方案。"}`);
  }
  if (sec1Lines.length === 0) sec1Lines.push(`- ${isEn ? "Continue active task in" : "续做当前会话"}: ${title || threadId || "—"}`);

  const sec2Lines = [];
  if (git && git.ok) {
    sec2Lines.push(`- ${isEn ? "Branch" : "分支"}: \`${git.branch || "HEAD"}\`${git.worktreePath ? ` · worktree: \`${git.worktreePath}\`` : ""}`);
    if (Array.isArray(git.statusLines) && git.statusLines.length > 0) {
      sec2Lines.push(`- ${isEn ? "Dirty files" : "工作区改动"} (${git.statusLines.length}): ${git.statusLines.slice(0, 12).map((l) => clipLine(l, 90)).join("; ")}`);
    } else {
      sec2Lines.push(`- ${isEn ? "Working tree" : "工作区"}: clean`);
    }
    if (git.diffStat) sec2Lines.push(`- Diff: ${clipLine(git.diffStat, 220)}`);
    if (Array.isArray(git.recentCommits) && git.recentCommits.length > 0) {
      sec2Lines.push(`- ${isEn ? "Recent commits" : "最近提交"}: ${git.recentCommits.slice(0, 3).map((c) => clipLine(c, 80)).join(" | ")}`);
    }
  }
  if (filePaths.length > 0) {
    sec2Lines.push(formatCompactFileList(filePaths, 16, 480, isEn));
  }
  if (sec2Lines.length === 0) sec2Lines.push(`- ${isEn ? "No git or file edits detected" : "暂无 Git 或文件改动记录"}`);

  const dedupedCmdsRev = [];
  const seenCmdKey = new Set();
  for (let ci = recentCmds.length - 1; ci >= 0; ci -= 1) {
    const c = recentCmds[ci];
    const ck = `${c.cmdKey || c.cmd}::${c.exitCode === null ? c.status || "?" : c.exitCode}`;
    if (seenCmdKey.has(ck)) continue;
    seenCmdKey.add(ck);
    dedupedCmdsRev.push(c);
  }
  const uniqueCmds = dedupedCmdsRev.reverse();

  const sec3Lines = [];
  if (latestAsstText) sec3Lines.push(`- ${isEn ? "Latest conclusion" : "最新结论"}: ${latestAsstText}`);
  const lastCmds = uniqueCmds.slice(-5);
  for (const c of lastCmds) {
    const codeTxt = c.exitCode === null ? String(c.status || "?") : `exit ${c.exitCode}`;
    sec3Lines.push(`- \`${c.cmd}\` → **${codeTxt}**`);
  }
  if (sec3Lines.length === 0) sec3Lines.push(`- ${isEn ? "No verified commands recorded yet" : "尚无已记录的验证命令"}`);

  const verifiedList = [];
  if (latestAsstText) verifiedList.push(clipLine(latestAsstText, 180));
  for (const c of uniqueCmds.slice(-7)) {
    const codeTxt = c.exitCode === null ? String(c.status || "?") : `exit ${c.exitCode}`;
    verifiedList.push(`${c.cmd} -> ${codeTxt}`);
  }

  const deadEndsClean = [...new Set(deadEnds.map((e) => clipLine(e, 200)).filter(Boolean))];
  if (priorMem && Array.isArray(priorMem.deadEnds) && priorMem.deadEnds.length > 0) {
    const seenDead = new Set(deadEndsClean.map((e) => e.toLowerCase()));
    const resolvedCmdLower = new Set(resolvedCmds.map((c) => String(c || "").trim().toLowerCase()).filter(Boolean));
    const resolvedSigSet = new Set(resolvedSigs.map((s) => String(s || "").trim()).filter(Boolean));
    let carriedDead = 0;
    for (const rawDead of priorMem.deadEnds) {
      if (carriedDead >= 2) break;
      const cleanDead = clipLine(String(rawDead || "").trim(), 200);
      if (!cleanDead) continue;
      const low = cleanDead.toLowerCase();
      if (seenDead.has(low)) continue;
      const strippedDead = cleanDead.replace(/\s*\(exit\s+-?\d+\)\s*$/i, "").trim().toLowerCase();
      if (strippedDead && resolvedCmdLower.has(strippedDead)) continue;
      const priorSigs = priorMem.deadEndSigs && Array.isArray(priorMem.deadEndSigs[cleanDead]) ? priorMem.deadEndSigs[cleanDead] : [];
      if (priorSigs.some((sg) => resolvedSigSet.has(String(sg || "").trim()))) continue;
      seenDead.add(low);
      deadEndsClean.push(cleanDead);
      carriedDead += 1;
    }
  }
  const sec4Lines = deadEndsClean.slice(-5).map((e) => `- ${e}`);
  if (sec4Lines.length === 0) sec4Lines.push(`- ${isEn ? "None recorded" : "暂无记录到的失败路径"}`);

  const todoLines = [];
  const todoStrings = [];
  const validTodos = extractValidTodoSteps(latestTodo);
  if (validTodos.length > 0) {
    const pendingSteps = validTodos.filter((s) => s.status !== "done" && s.status !== "completed" && s.status !== "skipped");
    const todoShow = pendingSteps.length > 0 ? pendingSteps : validTodos.slice(-3);
    for (const s of todoShow.slice(0, 6)) {
      if (!s || typeof s !== "object") continue;
      const cleanTitle = clipLine(pickStr(s.title, s.step, s.text), 120);
      todoLines.push(`- [${s.status || "pending"}] ${cleanTitle}`);
      if (todoStrings.length < 8) todoStrings.push(`[${s.status || "pending"}] ${cleanTitle}`);
    }
  }
  for (const prop of pendingProposals) {
    if (todoLines.length >= 8) break;
    todoLines.push(`- [${isEn ? "unconfirmed" : "待确认"}] ${prop}`);
    if (todoStrings.length < 8) todoStrings.push(`[${isEn ? "unconfirmed" : "待确认"}] ${prop}`);
  }
  const effectiveSourceCount =
    userTexts.length +
    filePaths.length +
    recentCmds.length +
    (latestAsstText ? 1 : 0) +
    deadEnds.length +
    validTodos.length +
    tailPairs.length;
  const tailLines = tailPairs.map((tp) => `- **${tp.role}**: ${tp.text}`);
  const sec5Lines = [...todoLines, ...tailLines];
  if (sec5Lines.length === 0) sec5Lines.push(`- ${isEn ? "Resume directly from goal above" : "按上述目标继续推进"}`);

  const sec6ThreadLine = threadId
    ? `- ${isEn ? "Source threadId" : "原会话 ID"}: \`${threadId}\`${title ? ` (${clipLine(title, 60)})` : ""}`
    : "";
  const sec6CcrFull = ccrRefs.length > 0
    ? `- ${isEn ? "CCR refs (reversible)" : "CCR 可逆缓存引用"}: ${ccrRefs
        .map((r) => `\`${r.refId}\`${r.title ? `(${clipLine(r.title, 28)})` : ""}`)
        .join(", ")} → \`prism_retrieve({ refId })\``
    : "";
  const sec6CcrCompact = ccrRefs.length > 0
    ? `- CCR: ${ccrRefs.map((r) => `\`${r.refId}\``).join(", ")}`
    : "";
  const sec6RecoveryFull = threadId
    ? `- ${isEn ? "On-demand recovery" : "按需回查"}: \`t3_thread_read({ threadId: "${threadId}", view: "activity", itemId: "<id>", maxCharsPerItem: 4000 })\``
    : "";
  const sec6RecoveryCompact = threadId
    ? `- ${isEn ? "Read" : "回查"}: \`t3_thread_read(threadId:"${threadId}", itemId:"<id>")\``
    : "";
  const sec6Pinned = [sec6ThreadLine, sec6CcrFull, sec6RecoveryFull].filter(Boolean);
  const sec6Extra = [];
  sec6Extra.push(`- ${isEn ? "Stats" : "统计"}: items=${itemsRaw.length}, deduped=${prunedDuplicates}`);
  if (omittedItemIds.length > 0) {
    const shownIds = omittedItemIds
      .filter(Boolean)
      .slice(-4)
      .map((id) => `\`${safeSlice(id, 180)}\``);
    sec6Extra.push(`- ${isEn ? "Omitted large itemIds (newest last)" : "已裁剪大体积 itemId"}: ${shownIds.join(", ")}`);
  }
  const sec6Lines = [...sec6Pinned, ...sec6Extra];

  const hasPendingWork = validTodos.some((s) => s && s.status !== "done" && s.status !== "completed" && s.status !== "skipped") || pendingProposals.length > 0;
  const header = isEn
    ? hasPendingWork
      ? `# Context Capsule${title ? ` · ${clipLine(title, 60)}` : ""}\n> Deterministic 0-token handoff (${generatedAt}). Verify disk files first; resume pending items in Sec 5 without redoing completed work.`
      : `# Context Capsule${title ? ` · ${clipLine(title, 60)}` : ""}\n> Deterministic 0-token context sync (${generatedAt}). Acknowledge readiness in 1 concise sentence and await instructions without editing files.`
    : hasPendingWork
    ? `# 上下文记忆胶囊${title ? ` · ${clipLine(title, 60)}` : ""}\n> 0-Token 无损接力快照（${generatedAt}）。先核磁盘实盘，直接承接第5节待办推进，勿重复已完成项。`
    : `# 上下文记忆胶囊${title ? ` · ${clipLine(title, 60)}` : ""}\n> 0-Token 上下文同步快照（${generatedAt}）。请用1句话确认已接手当前进度并等待下一步指示，勿擅自改文件或重跑命令。`;

  const fitSection = (heading, lines, budget, secIdx = -1) => {
    const safeLines = lines.map((l) => redactSecrets(l));
    const full = `${heading}\n${safeLines.join("\n")}`;
    if (full.length <= budget) return full;
    const cap = Math.max(heading.length + 18, budget);
    const bodyBudget = cap - heading.length - 3;
    const kept = [];
    let used = 0;
    for (const ln of safeLines) {
      const isFileListLine = secIdx === 1 && (ln.startsWith("- 本会话改过的文件 (") || ln.startsWith("- Files edited in thread ("));
      const candidate = isFileListLine && ln.length > Math.max(60, bodyBudget - used)
        ? redactSecrets(formatCompactFileList(filePaths, 16, Math.max(80, bodyBudget - used - (kept.length ? 1 : 0)), isEn))
        : ln;
      const add = candidate.length + (kept.length ? 1 : 0);
      if (used + add <= bodyBudget) {
        kept.push(candidate);
        used += add;
      } else if (kept.length === 0) {
        kept.push(isFileListLine ? candidate : clipAtBoundary(candidate, Math.max(12, bodyBudget)));
        break;
      } else {
        break;
      }
    }
    return `${heading}\n${kept.join("\n")}`;
  };

  const fitSec5WithTail = (heading, todos, tails, budget) => {
    const safeTails = tails.map((l) => redactSecrets(l));
    const safeTodos = todos.map((l) => redactSecrets(l));
    if (!safeTails.length) return fitSection(heading, safeTodos.length ? safeTodos : [isEn ? "- Resume directly from goal above" : "- 按上述目标继续推进"], budget, 4);
    const bodyBudget = Math.max(80, budget - heading.length - 3);
    // Guarantee at least 60% of section 5 budget (split evenly across last 2 turns) to protected tail.
    const tailReserve = Math.min(bodyBudget, Math.max(safeTails.length * 48, Math.floor(bodyBudget * 0.62)));
    const perTail = Math.max(36, Math.floor((tailReserve - Math.max(0, safeTails.length - 1)) / safeTails.length));
    const keptTails = safeTails.map((ln) =>
      ln.length <= perTail ? ln : clipAtBoundary(ln, perTail)
    );
    const usedTail = keptTails.join("\n").length;
    const todoBudget = Math.max(0, bodyBudget - usedTail - 1);
    const keptTodos = [];
    let usedTodo = 0;
    for (const ln of safeTodos) {
      const add = ln.length + (keptTodos.length ? 1 : 0);
      if (usedTodo + add <= todoBudget) {
        keptTodos.push(ln);
        usedTodo += add;
      } else break;
    }
    return `${heading}\n${[...keptTodos, ...keptTails].join("\n")}`;
  };

  const fitSec6WithCcr = (heading, threadLn, ccrFull, ccrShort, recFull, recShort, extra, budget) => {
    const safeThread = threadLn ? redactSecrets(threadLn) : "";
    const safeCcrFull = ccrFull ? redactSecrets(ccrFull) : "";
    const safeRecFull = recFull ? redactSecrets(recFull) : "";
    const safeRecShort = recShort ? redactSecrets(recShort) : "";
    const safeExtra = extra.map((l) => redactSecrets(l));
    const allFull = [safeThread, safeCcrFull, safeRecFull, ...safeExtra].filter(Boolean);
    const fullText = `${heading}\n${allFull.join("\n")}`;
    if (fullText.length <= budget) return fullText;
    const bodyBudget = Math.max(80, budget - heading.length - 3);
    // Pack complete CCR refIds one by one with explicit (+N more) count — never slice a refId mid-token.
    const buildPackedCcr = (cap) => {
      if (!ccrRefs.length || cap < 16) return "";
      const prefix = "- CCR: ";
      const kept = [];
      for (let ri = 0; ri < ccrRefs.length; ri += 1) {
        const refTok = `\`${redactSecrets(ccrRefs[ri].refId)}\``;
        const nextList = kept.length ? `${kept.join(", ")}, ${refTok}` : refTok;
        const omitted = ccrRefs.length - (ri + 1);
        const tail = omitted > 0 ? ` (+${omitted} more)` : "";
        if (prefix.length + nextList.length + tail.length <= cap) {
          kept.push(refTok);
        } else if (kept.length === 0) {
          return `${prefix}(+${ccrRefs.length} more)`.slice(0, cap);
        } else {
          break;
        }
      }
      const omitted = ccrRefs.length - kept.length;
      const tail = omitted > 0 ? ` (+${omitted} more)` : "";
      return `${prefix}${kept.join(", ")}${tail}`;
    };
    const clipOne = (s, cap) => (s.length <= cap ? s : fitBalancedWithEllipsis(safeSlice(s, Math.max(12, cap)), cap));
    const useRec = safeRecFull && safeRecFull.length <= Math.floor(bodyBudget * 0.6) ? safeRecFull : safeRecShort;
    const recFinal = useRec ? clipOne(useRec, Math.min(useRec.length, Math.max(24, bodyBudget))) : "";
    const ccrReserve = ccrRefs.length ? Math.max(0, bodyBudget - (recFinal ? recFinal.length + 1 : 0)) : 0;
    const ccrFinal = safeCcrFull && safeCcrFull.length <= ccrReserve ? safeCcrFull : buildPackedCcr(ccrReserve);
    const picked = [];
    let used = (ccrFinal ? ccrFinal.length : 0) + (ccrFinal && recFinal ? 1 : 0) + (recFinal ? recFinal.length : 0);
    if (safeThread && used + safeThread.length + 1 <= bodyBudget) {
      picked.push(safeThread);
      used += safeThread.length + 1;
    }
    if (ccrFinal) picked.push(ccrFinal);
    if (recFinal) picked.push(recFinal);
    for (const ln of safeExtra) {
      const add = ln.length + (picked.length ? 1 : 0);
      if (used + add <= bodyBudget) {
        picked.push(ln);
        used += add;
      } else break;
    }
    return `${heading}\n${picked.join("\n")}`;
  };

  const headings = [
    `## ${isEn ? "1. Goal & Hard Constraints" : "1. 原始目标与硬红线"}`,
    `## ${isEn ? "2. Workspace Disk Truth" : "2. 磁盘实盘真相"}`,
    `## ${isEn ? "3. Completed Work & Verification" : "3. 已完成与验证态"}`,
    `## ${isEn ? "4. Dead Ends & Errors" : "4. 已排除死路与报错"}`,
    `## ${isEn ? "5. Pending Todo & Protected Tail" : "5. 待办与精确尾段"}`,
    `## ${isEn ? "6. On-Demand Recovery Pointer" : "6. 精确溯源回查指针"}`,
  ];
  const rawSections = [sec1Lines, sec2Lines, sec3Lines, sec4Lines, sec5Lines, sec6Lines];
  const headerClean = redactSecrets(header);
  const avail = Math.max(960, maxBudgetChars - headerClean.length - 20);
  // Reserve dedicated proportional budgets so all 6 sections, BOTH protected tail turns, CCR refs & recovery pointer survive even at 1600 chars.
  const weights = [0.15, 0.14, 0.13, 0.09, 0.27, 0.22];
  // Water-filling redistribution: reclaim surplus from sparse sections and give it to sections needing room.
  const natLens = rawSections.map((lines, i) => {
    const body = lines.map((l) => redactSecrets(l)).join("\n");
    return Math.max(headings[i].length + 40, headings[i].length + 3 + body.length);
  });
  const allocs = weights.map((w) => Math.floor(avail * w));
  let surplus = 0;
  for (let i = 0; i < allocs.length; i += 1) {
    if (natLens[i] < allocs[i]) {
      surplus += allocs[i] - natLens[i];
      allocs[i] = natLens[i];
    }
  }
  const fillPriority = [4, 0, 2, 1, 5, 3];
  for (let pass = 0; pass < 2 && surplus > 0; pass += 1) {
    for (const j of fillPriority) {
      if (surplus <= 0) break;
      const need = natLens[j] - allocs[j];
      if (need > 0) {
        const give = Math.min(surplus, need);
        allocs[j] += give;
        surplus -= give;
      }
    }
  }
  const sections = rawSections.map((lines, i) =>
    i === 4
      ? fitSec5WithTail(headings[i], todoLines, tailLines, allocs[i])
      : i === 5
      ? fitSec6WithCcr(headings[i], sec6ThreadLine, sec6CcrFull, sec6CcrCompact, sec6RecoveryFull, sec6RecoveryCompact, sec6Extra, allocs[i])
      : fitSection(headings[i], lines, allocs[i], i)
  );

  let markdown = `${headerClean}\n\n${sections.join("\n\n")}`;
  if (markdown.length > maxBudgetChars) {
    // Secondary tighten only the middle sections while preserving headings 1..6 and tail section 5 & 6.
    const keepSec6 = sections[5];
    const keepSec5 = sections[4];
    const fixed = headerClean.length + keepSec5.length + keepSec6.length + 12;
    const midAvail = Math.max(180, maxBudgetChars - fixed);
    const midWeights = [0.28, 0.28, 0.26, 0.18];
    const mid = [0, 1, 2, 3].map((i) => fitSection(headings[i], rawSections[i], Math.floor(midAvail * midWeights[i]), i));
    markdown = `${headerClean}\n\n${mid.join("\n\n")}\n\n${keepSec5}\n\n${keepSec6}`;
    if (markdown.length > maxBudgetChars) {
      // Hard budget guarantee: shrink largest middle sections to fit exact remaining chars.
      let excess = markdown.length - maxBudgetChars;
      const tightenedMid = [...mid];
      for (let pass = 0; pass < 4 && excess > 0; pass += 1) {
        let bestIdx = -1;
        let bestRoom = 0;
        for (let i = 0; i < 4; i += 1) {
          const room = tightenedMid[i].length - (headings[i].length + 2);
          if (room > bestRoom) {
            bestRoom = room;
            bestIdx = i;
          }
        }
        if (bestIdx < 0 || bestRoom <= 0) break;
        const cut = Math.min(excess, bestRoom);
        const newBudget = Math.max(headings[bestIdx].length + 2, tightenedMid[bestIdx].length - cut);
        const bodyBudget = Math.max(0, newBudget - headings[bestIdx].length - 1);
        const origBody = tightenedMid[bestIdx].slice(headings[bestIdx].length + 1);
        if (bestIdx === 1 && (origBody.startsWith("- 本会话改过的文件 (") || origBody.startsWith("- Files edited in thread ("))) {
          tightenedMid[bestIdx] = bodyBudget >= 24
            ? `${headings[bestIdx]}\n${redactSecrets(formatCompactFileList(filePaths, 16, bodyBudget, isEn))}`
            : headings[bestIdx];
        } else {
          tightenedMid[bestIdx] = bodyBudget >= 12
            ? `${headings[bestIdx]}\n${clipAtBoundary(origBody, bodyBudget)}`
            : headings[bestIdx];
        }
        markdown = `${headerClean}\n\n${tightenedMid.join("\n\n")}\n\n${keepSec5}\n\n${keepSec6}`;
        excess = markdown.length - maxBudgetChars;
      }
      if (markdown.length > maxBudgetChars) {
        markdown = fitBalancedWithEllipsis(markdown, maxBudgetChars);
      }
    }
  }
  markdown = balanceInlineMarkdown(redactSecrets(markdown), maxBudgetChars);
  if (markdown.length > maxBudgetChars) {
    markdown = fitBalancedWithEllipsis(markdown, maxBudgetChars);
  }

  const estimatedTokens = estimateTokensFromText(markdown);
  const rawBase = totalRawTokens > 0 ? totalRawTokens : Math.max(estimatedTokens, estimateTokensFromText(itemsRaw.map((x) => x?.payload_json || "").join("")));
  const savedTokens = Math.max(0, rawBase - estimatedTokens);
  const compressionRatioPct = rawBase > 0 ? Math.max(0, Math.min(99, Math.round((savedTokens / rawBase) * 100))) : 0;

  return {
    markdown,
    estimatedTokens,
    rawEstimatedTokens: rawBase,
    compressionRatioPct,
    savedTokens,
    sectionsCount: sections.length,
    omittedItemIds,
    filePaths: filePaths.slice(0, 20),
    verified: verifiedList.slice(0, 8),
    deadEnds: deadEndsClean.slice(-8),
    deadEndSigs,
    resolvedCmds,
    resolvedSigs,
    todos: todoStrings.slice(0, 8),
    lockedEntities: lockedEntities.slice(0, 10),
    decisions: decisions.slice(0, decisionCap),
    prunedDuplicates,
    staleReads: staleReads || 0,
    effectiveSourceCount,
    generatedAt,
  };
}
// <<< CONTEXT_ENGINE_END

export function buildTelemetryPayload(threadId, turnRows, msgRows, toolCountRows, aggRows = [], compactionCount = 0) {
  const toolCountMap = new Map();
  const cmpCountMap = new Map();
  const workCountMap = new Map();
  const firstModelMap = new Map();
  const firstModelJdMap = new Map();
  for (const tc of toolCountRows) {
    if (!tc || !tc.provider_turn_id) continue;
    toolCountMap.set(tc.provider_turn_id, Number(tc.cnt) || 0);
    cmpCountMap.set(tc.provider_turn_id, Number(tc.cmp_cnt) || 0);
    workCountMap.set(tc.provider_turn_id, Number(tc.work_cnt) || 0);
    if (typeof tc.first_model_jd === "number" && Number.isFinite(tc.first_model_jd)) {
      firstModelJdMap.set(tc.provider_turn_id, tc.first_model_jd);
    }
    if (typeof tc.first_model_at === "string" && tc.first_model_at) {
      firstModelMap.set(tc.provider_turn_id, tc.first_model_at);
    }
  }
  const rows = turnRows.map((tr) => {
    const startAt = typeof tr?.started_at === "string" ? tr.started_at : "";
    const endAt = typeof tr?.completed_at === "string" ? tr.completed_at : null;
    const startMs = startAt ? Date.parse(startAt) : NaN;
    const endMs = endAt !== null ? Date.parse(endAt) : NaN;
    let firstAsstAt = null;
    let firstAsstMs = Infinity;
    let asstStreamSec = 0;
    let asstChars = 0;
    let asstBytes = 0;
    if (Number.isFinite(startMs)) {
      for (const m of msgRows) {
        const cat = typeof m?.created_at === "string" ? m.created_at : "";
        const cMs = cat ? Date.parse(cat) : NaN;
        if (!Number.isFinite(cMs) || cMs < startMs) continue;
        if (Number.isFinite(endMs) && cMs > endMs) continue;
        if (cMs < firstAsstMs) {
          firstAsstMs = cMs;
          firstAsstAt = cat;
        }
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
      first_model_jd: tr?.provider_turn_id ? (firstModelJdMap.get(tr.provider_turn_id) ?? null) : null,
      first_model_at: tr?.provider_turn_id ? (firstModelMap.get(tr.provider_turn_id) ?? null) : null,
      asst_stream_sec: asstStreamSec,
      asst_chars: asstChars,
      asst_bytes: asstBytes,
      tool_items: tr?.provider_turn_id ? (toolCountMap.get(tr.provider_turn_id) ?? 0) : 0,
      cmp_items: tr?.provider_turn_id ? (cmpCountMap.get(tr.provider_turn_id) ?? 0) : 0,
      work_items: tr?.provider_turn_id ? (workCountMap.get(tr.provider_turn_id) ?? 0) : 0,
    };
  });
  const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
  const turns = [];
  const historyPoints = [];
  let latestOrdinal = 0;
  let completedBusinessTurns = 0;
  let latestCacheHitPct = null;
  let latestSingleReplyOutTokens = 0;
  let latestModel = "";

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
    let ttftPrecision = 0;
    if (typeof r?.started_at === "string") {
      const sMs = Date.parse(r.started_at);
      const eMs = typeof r?.completed_at === "string" ? Date.parse(r.completed_at) : NaN;
      if (Number.isFinite(sMs)) {
        const withinBounds = (ms) => Number.isFinite(ms) && ms >= sMs - 2 && (!Number.isFinite(eMs) || ms <= eMs + 2);
        const candidates = [];
        if (typeof r?.first_model_jd === "number" && Number.isFinite(r.first_model_jd)) {
          const jdMs = Math.round((r.first_model_jd - 2440587.5) * 86400000);
          if (withinBounds(jdMs)) candidates.push({ ms: jdMs, prec: 2 });
        } else if (typeof r?.first_model_at === "string") {
          const mMs = Date.parse(r.first_model_at);
          if (withinBounds(mMs)) candidates.push({ ms: mMs, prec: 2 });
        }
        if (toolItems === 0 && typeof r?.first_asst_at === "string") {
          const fMs = Date.parse(r.first_asst_at);
          if (withinBounds(fMs)) candidates.push({ ms: fMs, prec: 1 });
        }
        if (candidates.length > 0) {
          candidates.sort((a, b) => a.ms - b.ms || b.prec - a.prec);
          const best = candidates[0];
          const diff = Math.max(0, best.ms - sMs) / 1000;
          if (diff >= 0.05 && diff <= 30) {
            ttftSec = Number(diff.toFixed(2));
            ttftPrecision = best.prec;
          }
        }
      }
    }

    const windowUsedTokens = tuUsed !== null && tuUsed > 0 ? Math.round(tuUsed) : null;
    const windowMaxTokens = tuMax !== null && tuMax > 0 ? Math.round(tuMax) : null;
    const parsedCompleted = typeof r?.completed_at === "string" ? Date.parse(r.completed_at) : NaN;
    const completedAtMs = Number.isFinite(parsedCompleted) ? parsedCompleted : null;
    const isCompactionOnly = (Number(r?.cmp_items) || 0) > 0 && (Number(r?.work_items) || 0) === 0;
    if (!isCompactionOnly) completedBusinessTurns += 1;
    if (windowUsedTokens !== null) {
      historyPoints.push({ tokens: windowUsedTokens, at: completedAtMs ?? Date.now() });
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
      ttftPrecision,
      toolItems,
      windowUsedTokens,
      windowMaxTokens,
      singleReplyOutTokens,
      completedAtMs,
    });
  }

  const latestTurn = turns.length
    ? turns.reduce((best, t) => (!best || t.ordinal > best.ordinal ? t : best), null)
    : null;
  const hasExactWindowUsage = Boolean(latestTurn && latestTurn.windowUsedTokens !== null && latestTurn.windowUsedTokens > 0);
  const latestWindowUsedTokens = hasExactWindowUsage ? latestTurn.windowUsedTokens : null;
  const latestWindowMaxTokens =
    hasExactWindowUsage && latestTurn.windowMaxTokens !== null && latestTurn.windowMaxTokens > 0
      ? latestTurn.windowMaxTokens
      : null;
  const windowUsageStale = Boolean(!hasExactWindowUsage && historyPoints.length > 0);

  const safeAgg = Array.isArray(aggRows) ? aggRows : [];
  let estimatedUsedTokens = 0;
  if (!hasExactWindowUsage && safeAgg.length > 0) {
    try {
      const xr = buildContextXRay([], [], { aggRows: safeAgg });
      estimatedUsedTokens = xr.estimatedUsedTokens || 0;
    } catch {}
  }

  return {
    ok: true,
    threadId,
    turns,
    historyPoints,
    summary: {
      latestOrdinal,
      latestCompletedAtMs: latestTurn && Number.isFinite(latestTurn.completedAtMs) ? latestTurn.completedAtMs : null,
      completedTurns: completedBusinessTurns,
      latestCacheHitPct,
      latestSingleReplyOutTokens,
      latestModel: latestModel || null,
      hasExactWindowUsage,
      latestWindowUsedTokens,
      latestWindowMaxTokens,
      windowUsageStale,
      estimatedUsedTokens: estimatedUsedTokens > 0 ? estimatedUsedTokens : null,
      compactionCount: Math.max(0, Number(compactionCount) || 0),
    },
  };
}

const WORKER_EXIT_ERR_RE = /"exitCode"\s*:\s*(?!0\b)-?\d+/;
const WORKER_ERR_KW_RE = /(?:error|exception|traceback|assertionerror|failed|fatal|panic|syntaxerror|typeerror|✖|\bFAIL\b)/i;

const SQLITE_WORKER_SOURCE = `
  const { parentPort } = require("node:worker_threads");
  const fs = require("node:fs");
  const { pathToFileURL } = require("node:url");
  let sqliteMod = null;
  const loadSqlite = async () => {
    if (!sqliteMod) sqliteMod = await import("node:sqlite");
    return sqliteMod;
  };
  const _CRED_OBJ_KEY_ONLY_RE = new RegExp(${JSON.stringify(_CRED_OBJ_KEY_ONLY_RE.source)}, ${JSON.stringify(_CRED_OBJ_KEY_ONLY_RE.flags)});
  const SECRET_KEY_RE = _CRED_OBJ_KEY_ONLY_RE;
  const _CRED_PWSH_FLAG_RE = new RegExp(${JSON.stringify(_CRED_PWSH_FLAG_RE.source)}, ${JSON.stringify(_CRED_PWSH_FLAG_RE.flags)});
  const _CRED_PWSH_FLAG_EQ_RE = new RegExp(${JSON.stringify(_CRED_PWSH_FLAG_EQ_RE.source)}, ${JSON.stringify(_CRED_PWSH_FLAG_EQ_RE.flags)});
  const W_AUTH_URI_USER_RE = new RegExp(${JSON.stringify(REDACT_AUTH_URI_USER_RE.source)}, ${JSON.stringify(REDACT_AUTH_URI_USER_RE.flags)});
  const W_AUTH_URI_ANON_RE = new RegExp(${JSON.stringify(REDACT_AUTH_URI_ANON_RE.source)}, ${JSON.stringify(REDACT_AUTH_URI_ANON_RE.flags)});
  const W_ENV_RE = new RegExp(${JSON.stringify(REDACT_ENV_RE.source)}, ${JSON.stringify(REDACT_ENV_RE.flags)});
  const W_ASSIGN_ESC_RE = new RegExp(${JSON.stringify(REDACT_ASSIGN_ESC_RE.source)}, ${JSON.stringify(REDACT_ASSIGN_ESC_RE.flags)});
  const W_DJSON_STR_RE = new RegExp(${JSON.stringify(REDACT_DJSON_STR_RE.source)}, ${JSON.stringify(REDACT_DJSON_STR_RE.flags)});
  const REDACT_DJSON_ARR_KEY_RE = new RegExp(${JSON.stringify(REDACT_DJSON_ARR_KEY_RE.source)}, ${JSON.stringify(REDACT_DJSON_ARR_KEY_RE.flags)});
  const REDACT_DJSON_OBJ_KEY_RE = new RegExp(${JSON.stringify(REDACT_DJSON_OBJ_KEY_RE.source)}, ${JSON.stringify(REDACT_DJSON_OBJ_KEY_RE.flags)});
  const W_DJSON_NUM_RE = new RegExp(${JSON.stringify(REDACT_DJSON_NUM_RE.source)}, ${JSON.stringify(REDACT_DJSON_NUM_RE.flags)});
  const W_EXIT_ERR_RE = new RegExp(${JSON.stringify(WORKER_EXIT_ERR_RE.source)}, ${JSON.stringify(WORKER_EXIT_ERR_RE.flags)});
  const W_ERR_KW_RE = new RegExp(${JSON.stringify(WORKER_ERR_KW_RE.source)}, ${JSON.stringify(WORKER_ERR_KW_RE.flags)});
  const W_ARR_RE = new RegExp(${JSON.stringify(REDACT_ARR_RE.source)}, ${JSON.stringify(REDACT_ARR_RE.flags)});
  const W_DQ_RE = new RegExp(${JSON.stringify(REDACT_DQ_RE.source)}, ${JSON.stringify(REDACT_DQ_RE.flags)});
  const W_SQ_RE = new RegExp(${JSON.stringify(REDACT_SQ_RE.source)}, ${JSON.stringify(REDACT_SQ_RE.flags)});
  const W_BT_RE = new RegExp(${JSON.stringify(REDACT_BT_RE.source)}, ${JSON.stringify(REDACT_BT_RE.flags)});
  const W_NUM_RE = new RegExp(${JSON.stringify(REDACT_NUM_RE.source)}, ${JSON.stringify(REDACT_NUM_RE.flags)});
  const W_UNQ_RE = new RegExp(${JSON.stringify(REDACT_UNQUOTED_RE.source)}, ${JSON.stringify(REDACT_UNQUOTED_RE.flags)});
  const _ML_KEY_HEADER_RE = new RegExp(${JSON.stringify(_ML_KEY_HEADER_RE.source)}, ${JSON.stringify(_ML_KEY_HEADER_RE.flags)});
  const _ML_KEY_ONLY_LINE_RE = new RegExp(${JSON.stringify(_ML_KEY_ONLY_LINE_RE.source)}, ${JSON.stringify(_ML_KEY_ONLY_LINE_RE.flags)});
  const _ML_JSON_KEY_ONLY_RE = new RegExp(${JSON.stringify(_ML_JSON_KEY_ONLY_RE.source)}, ${JSON.stringify(_ML_JSON_KEY_ONLY_RE.flags)});
  const wCrypto = require("node:crypto");
  const _CLI_LONG_AUTH_RE = new RegExp(${JSON.stringify(_CLI_LONG_AUTH_RE.source)}, ${JSON.stringify(_CLI_LONG_AUTH_RE.flags)});
  const _CLI_LONG_AUTH_EQ_RE = new RegExp(${JSON.stringify(_CLI_LONG_AUTH_EQ_RE.source)}, ${JSON.stringify(_CLI_LONG_AUTH_EQ_RE.flags)});
  const _CLI_SHORT_U_RE = new RegExp(${JSON.stringify(_CLI_SHORT_U_RE.source)}, ${JSON.stringify(_CLI_SHORT_U_RE.flags)});
  const _ENV_PREFIX_RE = new RegExp(${JSON.stringify(_ENV_PREFIX_RE.source)}, ${JSON.stringify(_ENV_PREFIX_RE.flags)});
  const _CRED_KEY_ONLY_RE = new RegExp(${JSON.stringify(_CRED_KEY_ONLY_RE.source)}, ${JSON.stringify(_CRED_KEY_ONLY_RE.flags)});
  const _SHELL_WRAPPER_CMDS = new Set(${JSON.stringify([..._SHELL_WRAPPER_CMDS])});
  const _SHELL_LAUNCHERS = new Set(${JSON.stringify([..._SHELL_LAUNCHERS])});
  const _NET_AUTH_CLIENTS = new Set(${JSON.stringify([..._NET_AUTH_CLIENTS])});
  const _NON_AUTH_SHORT_U_CMDS = new Set(${JSON.stringify([..._NON_AUTH_SHORT_U_CMDS])});
  ${_cliBaseCmd.toString()}
  ${_stripTokQuotes.toString()}
  ${_unquoteShellWord.toString()}
  ${_unescapeDoubleQuotedShell.toString()}
  ${_escapeDoubleQuotedShell.toString()}
  ${_wrapperOptionTakesArg.toString()}
  ${_isShellLauncherBodyFlag.toString()}
  ${_isBenignCliVal.toString()}
  ${_redactCliVal.toString()}
  ${_readShellToken.toString()}
  ${_isLikelyLongFlag.toString()}
  ${_redactCommandSubsInToken.toString()}
  ${_redactArgvList.toString()}
  ${_skipJsonWs.toString()}
  ${_scanJsonStrEnd.toString()}
  ${_tryRedactJsonAt.toString()}
  ${_tryRedactJsonValue.toString()}
  ${redactCliArgs.toString()}
  ${collapseUnquotedWhitespace.toString()}
  const wIsWrappedInSingleOuterQuotes = (s) => {
    if (!s || s.length < 2) return false;
    const q = s[0];
    if ((q !== '"' && q !== "'") || s[s.length - 1] !== q) return false;
    for (let i = 1; i < s.length - 1; i += 1) {
      const ch = s[i];
      if (q === '"' && ch === "\\\\" && i + 1 < s.length) { i += 1; continue; }
      if (ch === q) return false;
    }
    return true;
  };
  const wStripOuterShellOnly = (raw) => {
    let s = String(raw || "").trim();
    if (!s) return "";
    s = s.replace(/^(?:"[^"]*?(?:powershell|pwsh)\\.exe"|'[^']*?(?:powershell|pwsh)\\.exe'|\\S*?(?:powershell|pwsh)(?:\\.exe)?)\\s+(?:-(?:NoProfile|NonInteractive|ExecutionPolicy\\s+\\S+|Command)\\s+)*/i, "");
    s = s.replace(/^(?:"[^"]*?cmd\\.exe"|\\S*?cmd(?:\\.exe)?)\\s+(?:\\/[dsc]\\s+)*/i, "");
    s = s.replace(/^(?:\\/(?:usr\\/)?bin\\/)?(?:bash|sh|zsh)\\s+-(?:l?c)\\s+/i, "");
    if (wIsWrappedInSingleOuterQuotes(s)) s = s.slice(1, -1).trim();
    s = s.replace(/^(?:\\[Console\\]::OutputEncoding\\s*=\\s*[^;]+;\\s*)+/i, "");
    s = s.replace(/^(?:\\$OutputEncoding\\s*=\\s*[^;]+;\\s*)+/i, "");
    return s.trim();
  };
  const wCanonicalizeCmd = (raw) => collapseUnquotedWhitespace(wStripOuterShellOnly(raw), { preserveNewlines: true });
  const wSafeSlice = (str, maxLen) => {
    const s = String(str ?? "");
    const cap = Math.max(0, Math.floor(Number(maxLen) || 0));
    if (!s || cap <= 0) return "";
    if (s.length <= cap) return s;
    return s.slice(0, cap).replace(/[\\uD800-\\uDBFF]$/u, "");
  };
  const wSafeTailSlice = (str, maxLen) => {
    const s = String(str ?? "");
    const cap = Math.max(0, Math.floor(Number(maxLen) || 0));
    if (!s || cap <= 0) return "";
    if (s.length <= cap) return s;
    return s.slice(-cap).replace(/^[\\uDC00-\\uDFFF]/u, "");
  };
  const sliceUtf8 = (str, maxBytes) => {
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
    return s.slice(0, lo).replace(/[\\uD800-\\uDBFF]$/u, "");
  };
  ${_scanDjsonBalanced.toString()}
  ${_redactBoundedDjsonArrays.toString()}
  ${_redactBoundedDjsonObjects.toString()}
  ${_redactStructuredJsonSecrets.toString()}
  ${_redactMultilineIndentedSecrets.toString()}
  const redactBeforeSlim = (val) => {
    let out = String(val ?? "");
    if (!out) return "";
    out = out.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\\s\\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, "[REDACTED_PRIVATE_KEY]");
    out = _redactStructuredJsonSecrets(out);
    out = out.replace(W_AUTH_URI_USER_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : pre + "[REDACTED]" + at));
    out = out.replace(W_AUTH_URI_ANON_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : pre + "[REDACTED]" + at));
    out = out.replace(/(?<![-\\w])(Bearer|Basic)[ \\t]+((?!-)[A-Za-z0-9._~+/=\\[\\]-]{3,})/gi, (m, scheme, val) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : scheme + " [REDACTED]"));
    out = out.replace(/\\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16})\\b/g, "[REDACTED]");
    out = out.replace(W_ASSIGN_ESC_RE, (m, pre, val) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : pre + '\\\\"[REDACTED]\\\\"'));
    out = redactCliArgs(out);
    out = out.replace(W_ENV_RE, (m, pre, dq, sq, bare) => { const inner = dq ? dq.slice(1, -1) : sq ? sq.slice(1, -1) : bare; if (inner === "[REDACTED]" || inner === "[REDACTED_PRIVATE_KEY]" || /^(?:true|false|null|none|undefined)$/i.test(inner)) return m; return pre + (dq ? '"[REDACTED]"' : sq ? "'[REDACTED]'" : "[REDACTED]"); });
    out = out.replace(W_DJSON_STR_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : pre + "[REDACTED]" + (suf === '\\\\"' ? '\\\\"' : "")));
    out = _redactBoundedDjsonArrays(out);
    out = _redactBoundedDjsonObjects(out);
    out = out.replace(W_DJSON_NUM_RE, '$1\\\\"[REDACTED]\\\\"');
    out = out.replace(W_ARR_RE, (m, pre, inner, suf) => { const t = inner.trim(); return t === '"[REDACTED]"' || t === "REDACTED" || t === "REDACTED_PRIVATE_KEY" ? m : pre + '"[REDACTED]"' + suf; });
    out = out.replace(W_DQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : pre + "[REDACTED]" + suf.replace(/^\\\\/, "")));
    out = out.replace(W_SQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : pre + "[REDACTED]" + suf.replace(/^\\\\/, "")));
    out = out.replace(W_BT_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : pre + "[REDACTED]" + (suf === "\\x60" ? "\\x60" : "")));
    out = out.replace(/(\\b(?:set-)?cookie[ \\t]*:[ \\t]*)(?:(?:"[^"\\r\\n]*"|'[^'\\r\\n]*'|\\x60[^\\x60\\r\\n]*\\x60)[ \\t]*;[^\\r\\n]+)/gi, "$1[REDACTED]");
    out = out.replace(/(\\b(?:proxy-)?authorization[ \\t]*:[ \\t]*)(?:(?:"[^"\\r\\n]*"|'[^'\\r\\n]*'|\\x60[^\\x60\\r\\n]*\\x60)[ \\t]*(?:;|[ \\t]+)[^\\r\\n]+)/gi, "$1[REDACTED]");
    out = out.replace(/(\\b(?:set-)?cookie[ \\t]*[:=][ \\t]*)(?![ \\t]*["'\\x60])([^ \\t\\r\\n][^\\r\\n]{2,})/gi, (m, pre, val) => (val.trim() === "[REDACTED]" ? m : pre + "[REDACTED]"));
    out = out.replace(/(\\b(?:proxy-)?authorization[ \\t]*:[ \\t]*)(?![ \\t]*["'\\x60])([^ \\t\\r\\n][^\\r\\n]{2,})/gi, (m, pre, val) => (/^(?:(?:Bearer|Basic)[ \\t]+)?\\[REDACTED\\]$/i.test(val.trim()) ? m : pre + "[REDACTED]"));
    out = out.replace(W_NUM_RE, '$1"[REDACTED]"');
    out = _redactMultilineIndentedSecrets(out);
    out = out.replace(W_UNQ_RE, (m, pre, val, offset, full) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" || /^(?:\\\\[rn])+$/.test(val) || /^(?:true|false|null|none|undefined)$/i.test(val) || (/^(?:Bearer|Basic)$/i.test(val) && /^[ \\t]+\\[REDACTED\\](?:[ \\t]*$|[\\r\\n])/i.test(full.slice(offset + m.length))) ? m : pre + "[REDACTED]"));
    return out;
  };
  const truncateStr = (s, maxLen) => {
    const clean = redactBeforeSlim(s);
    const lim = Math.max(0, Number(maxLen) || 0);
    if (clean.length <= lim) return clean;
    if (lim <= 0) return "";
    const marker = "\\n[... pruned ...]\\n";
    if (lim <= marker.length + 8) return wSafeSlice(clean, lim);
    const budget = lim - marker.length;
    const head = wSafeSlice(clean, Math.floor(budget * 0.4));
    const tail = wSafeTailSlice(clean, budget - head.length);
    return head + marker + tail;
  };
  const slimAny = (val, maxStr, depth) => {
    if (typeof val === "string") return truncateStr(val, maxStr);
    if (!val || typeof val !== "object") return val;
    if (depth > 5) return "[... depth pruned ...]";
    if (Array.isArray(val)) {
      const sliced = val.slice(0, 40);
      if (sliced.length >= 2 && sliced.every((item) => typeof item === "string")) {
        const argvRed = _redactArgvList(sliced, 0).out;
        return argvRed.map((item) => truncateStr(item, maxStr));
      }
      return sliced.map((item) => slimAny(item, maxStr, depth + 1));
    }
    const out = {};
    const keys = Object.keys(val).slice(0, 40);
    for (const k of keys) {
      const v = val[k];
      if (SECRET_KEY_RE.test(k)) {
        if (
          typeof v === "string" &&
          v.trim().length > 0 &&
          v !== "[REDACTED]" &&
          v !== "[REDACTED_PRIVATE_KEY]" &&
          !/^(?:true|false|null|none|undefined)$/i.test(v)
        ) {
          out[k] = "[REDACTED]";
        } else if (typeof v === "number") {
          out[k] = "[REDACTED]";
        } else if (Array.isArray(v)) {
          out[k] = v.length > 0 ? ["[REDACTED]"] : [];
        } else if (v && typeof v === "object") {
          out[k] = Object.keys(v).length > 0 ? "[REDACTED]" : {};
        } else {
          out[k] = v;
        }
      } else {
        out[k] = slimAny(v, maxStr, depth + 1);
      }
    }
    return out;
  };
  const fitJsonStringFallback = (key, rawVal, effHard) => {
    const minFb = '{"_pruned":true}';
    if (effHard < minFb.length) return "{}";
    let budget = Math.max(0, effHard - key.length - 28);
    for (let attempt = 0; attempt < 12 && budget > 0; attempt += 1) {
      const cand = JSON.stringify({ _pruned: true, [key]: truncateStr(rawVal, budget) });
      if (cand.length <= effHard) return cand;
      const target = Math.max(1, effHard - key.length - 24);
      budget = Math.max(0, Math.min(budget - 1, Math.floor((budget * target) / Math.max(1, cand.length))));
    }
    return minFb;
  };
  const slimPayload = (raw, maxStr = 3600, hardCap = 6000) => {
    const effHard = Math.max(2, Math.min(6000, Number(hardCap) || 6000));
    if (typeof raw !== "string" || effHard < 16) return "{}";
    try {
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== "object") {
        return fitJsonStringFallback("text", String(obj ?? ""), effHard);
      }
      const caps = [];
      for (const c of [Math.min(maxStr, effHard), Math.min(maxStr, 1800), 1200, 600, 280, 120, 48]) {
        const nc = Math.max(0, Math.floor(c));
        if (!caps.includes(nc)) caps.push(nc);
      }
      caps.sort((a, b) => b - a);
      for (const fieldCap of caps) {
        const serialized = JSON.stringify(slimAny(obj, fieldCap, 0));
        if (serialized.length <= effHard) return serialized;
      }
      const fallback = {
        _pruned: true,
        type: typeof obj.type === "string" ? truncateStr(obj.type, 32) : "",
        title: typeof (obj.title || obj.toolName) === "string" ? truncateStr(String(obj.title || obj.toolName), 48) : "",
        text: truncateStr(String(obj.text || obj.output || ""), Math.max(0, effHard - 140)),
      };
      const fbStr = JSON.stringify(fallback);
      if (fbStr.length <= effHard) return fbStr;
      return fitJsonStringFallback("text", String(obj.text || obj.output || ""), effHard);
    } catch {
      return fitJsonStringFallback("raw", redactBeforeSlim(raw), effHard);
    }
  };
  const capBatchPayloads = (rows, maxItemStr = 3600, maxBatchChars = 180000) => {
    const out = new Array(rows.length);
    let remainingRows = rows.reduce((n, r) => n + (r ? 1 : 0), 0);
    let totalChars = 0;
    for (let i = rows.length - 1; i >= 0; i -= 1) {
      const row = rows[i];
      if (!row) continue;
      remainingRows -= 1;
      const avail = maxBatchChars - totalChars - remainingRows * 2;
      let pj = "{}";
      if (avail >= 16) {
        const cand = slimPayload(row.payload_json, Math.min(maxItemStr, avail), Math.min(6000, avail));
        if (cand.length <= avail) pj = cand;
      }
      totalChars += pj.length;
      out[i] = { ...row, payload_json: pj };
    }
    return out.filter(Boolean);
  };
  const safeAll = (db, sql, ...params) => {
    try { return db.prepare(sql).all(...params); } catch { return []; }
  };
  const safeGet = (db, sql, ...params) => {
    try { return db.prepare(sql).get(...params) || null; } catch { return null; }
  };
  const W_BASE64_URI_RE = new RegExp(${JSON.stringify(BASE64_DATA_URI_RE.source)}, ${JSON.stringify(BASE64_DATA_URI_RE.flags)});
  const adjustAggForBase64 = (db, aggRows, threadId, cq) => {
    if (!Array.isArray(aggRows) || !aggRows.length || !cq || !cq.base64Noise) return { rows: aggRows, incomplete: false };
    const noiseRowsAll = safeAll(db, cq.base64Noise, threadId, threadId);
    const incomplete = noiseRowsAll.length > 200;
    const noiseRows = incomplete ? noiseRowsAll.slice(0, 200) : noiseRowsAll;
    if (!noiseRows.length) return { rows: aggRows, incomplete: false };
    const subByType = new Map();
    for (const nr of noiseRows) {
      if (!nr || typeof nr.payload_json !== "string") continue;
      W_BASE64_URI_RE.lastIndex = 0;
      const matches = nr.payload_json.match(W_BASE64_URI_RE);
      if (!matches || !matches.length) continue;
      let chars = 0;
      for (const m of matches) chars += Math.max(0, m.length - 9);
      if (chars > 0) subByType.set(nr.type, (subByType.get(nr.type) || 0) + chars);
    }
    if (!subByType.size) return { rows: aggRows, incomplete };
    return {
      rows: aggRows.map((row) => {
        const sub = row && subByType.get(row.type);
        if (!sub) return row;
        return {
          ...row,
          total_bytes: Math.max(0, (Number(row.total_bytes) || 0) - sub),
          total_chars: Math.max(0, (Number(row.total_chars) || 0) - sub),
        };
      }),
      incomplete,
    };
  };
  let chain = Promise.resolve();
  parentPort.on("message", (msg) => {
    chain = chain.then(async () => {
      const { id, kind, dbPath, threadId, queries, contextQueries } = msg || {};
      let db = null;
      try {
        if (!dbPath || !fs.existsSync(dbPath)) {
          const val = kind === "roots"
            ? []
            : kind === "home-studio-stats"
            ? { dbStatus: "missing", rows: [], truncated: false, threadCount: 0, completedAll: 0, completed30: 0, completed7: 0, partialErrors: [] }
            : null;
          parentPort.postMessage({ id, ok: true, value: val });
          return;
        }
        const { DatabaseSync } = await loadSqlite();
        const hasLiveWal = fs.existsSync(dbPath + "-wal") && fs.existsSync(dbPath + "-shm");
        const openTarget = hasLiveWal ? dbPath : pathToFileURL(dbPath).href + "?mode=ro&immutable=1";
        db = new DatabaseSync(openTarget, { readOnly: true });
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
        if (kind === "project-root") {
          const pid = typeof msg?.projectId === "string" ? msg.projectId.trim().slice(0, 128) : "";
          let wsRoot = "";
          if (pid) {
            try {
              const row = db
                .prepare("SELECT workspace_root FROM projection_projects WHERE project_id = ? LIMIT 1")
                .get(pid);
              wsRoot = typeof row?.workspace_root === "string" ? row.workspace_root.trim() : "";
            } catch {
              wsRoot = "";
            }
          }
          parentPort.postMessage({ id, ok: true, value: { workspaceRoot: wsRoot } });
          return;
        }
        if (kind === "thread-meta") {
          const threadMeta = safeGet(db, contextQueries.threadMeta, threadId);
          parentPort.postMessage({ id, ok: true, value: { threadMeta: threadMeta || null } });
          return;
        }
        if (kind === "context-inspect") {
          const threadMeta = safeGet(db, contextQueries.threadMeta, threadId);
          let aggRows = [];
          let base64SampledIncomplete = false;
          let firstUserMsg = null;
          let recentMessagesRaw = [];
          let recentItemsRaw = [];
          try {
            aggRows = db.prepare(contextQueries.xrayAgg).all(threadId, threadId);
            const b64Adj = adjustAggForBase64(db, aggRows, threadId, contextQueries);
            aggRows = b64Adj.rows;
            base64SampledIncomplete = b64Adj.incomplete;
            firstUserMsg = db.prepare(contextQueries.firstUserMsg).get(threadId) || null;
            recentMessagesRaw = db.prepare(contextQueries.recentMessages).all(threadId).reverse();
            recentItemsRaw = db.prepare(contextQueries.recentItems).all(threadId, threadId).reverse();
            if (recentItemsRaw.length === 0 && contextQueries.recentItemsFallback) {
              recentItemsRaw = db.prepare(contextQueries.recentItemsFallback).all(threadId).reverse();
            }
          } catch (qErr) {
            parentPort.postMessage({ id, ok: false, error: "context_query_failed:" + String(qErr?.code || qErr?.message || "query_error") });
            return;
          }
          const cmpRow = safeGet(db, contextQueries.compactionCount, threadId);
          // Priority-rank validated bulky payloads (structured exitCode/errors > size > recency) BEFORE slicing Top 10.
          const ccrCandidates = [];
          const rawBulky = [];
          for (let ri = 0; ri < recentItemsRaw.length; ri += 1) {
            const it = recentItemsRaw[ri];
            if (!it || typeof it.payload_json !== "string") continue;
            const len = it.payload_json.length;
            const okType = ((it.type === "command_execution" || it.type === "dynamic_tool") && len >= 600) || (it.type === "file_change" && len >= 2000);
            if (!okType) continue;
            let parsed = null;
            try { parsed = JSON.parse(it.payload_json); } catch {}
            const rawVal = parsed && typeof parsed === "object"
              ? (parsed.output !== undefined ? parsed.output : (parsed.result !== undefined ? parsed.result : (parsed.diffStr !== undefined ? parsed.diffStr : (Array.isArray(parsed.changes) ? parsed.changes : parsed))))
              : it.payload_json;
            let rawStr = "";
            if (typeof rawVal === "string") rawStr = rawVal;
            else {
              try { rawStr = JSON.stringify(rawVal); } catch { rawStr = String(rawVal ?? ""); }
            }
            if (rawStr.length < 600) continue;
            const st = String((parsed && parsed.status) || it.status || "").toLowerCase();
            const exitCodeNum = typeof parsed?.exitCode === "number" ? parsed.exitCode : null;
            const probe = it.payload_json.length > 2400
              ? it.payload_json.slice(0, 1200) + "\\n" + it.payload_json.slice(-1200)
              : it.payload_json;
            const hasErr =
              (exitCodeNum !== null && exitCodeNum !== 0) ||
              st === "error" ||
              st === "failed" ||
              W_EXIT_ERR_RE.test(probe) ||
              W_ERR_KW_RE.test(probe);
            const score = (hasErr ? 1000 : 0) + Math.min(500, Math.floor(rawStr.length / 400)) + Math.floor(((ri + 1) / Math.max(1, recentItemsRaw.length)) * 300);
            rawBulky.push({ it, parsed, rawStr, ri, score });
          }
          rawBulky.sort((a, b) => b.score - a.score || b.ri - a.ri);
          const bulkySrc = rawBulky.slice(0, 10);
          let ccrByteBudget = 524288;
          for (let bi = 0; bi < bulkySrc.length; bi += 1) {
            if (ccrByteBudget <= 0) break;
            const { it, parsed, rawStr } = bulkySrc[bi];
            const redactedRaw = redactBeforeSlim(rawStr);
            const rawBytes = Buffer.byteLength(redactedRaw, "utf8");
            // Skip archiving a tiny partial stub when remaining budget cannot hold a meaningful slice.
            if (ccrByteBudget < Math.min(rawBytes, 32768)) break;
            const perByteCap = Math.min(131072, ccrByteBudget);
            const stored = sliceUtf8(redactedRaw, perByteCap);
            const storedBytes = Buffer.byteLength(stored, "utf8");
            ccrByteBudget -= storedBytes;
            const titleRaw = parsed && typeof parsed === "object"
              ? (typeof parsed.input === "string" ? parsed.input : typeof parsed.title === "string" ? parsed.title : typeof parsed.toolName === "string" ? parsed.toolName : parsed.input && typeof parsed.input === "object" ? JSON.stringify(parsed.input) : it.type)
              : it.type;
            const cleanCcrTitle = (rawVal) => {
              let s = redactBeforeSlim(String(rawVal || "output")).trim();
              s = s.replace(/^(?:"[^"]*?(?:powershell|pwsh)\\.exe"|'[^']*?(?:powershell|pwsh)\\.exe'|\\S*?(?:powershell|pwsh)(?:\\.exe)?)\\s+(?:-(?:NoProfile|NonInteractive|ExecutionPolicy\\s+\\S+|Command)\\s+)*/i, "");
              s = s.replace(/^(?:"[^"]*?cmd\\.exe"|\\S*?cmd(?:\\.exe)?)\\s+(?:\\/[dsc]\\s+)*/i, "");
              s = s.replace(/^(?:\\/(?:usr\\/)?bin\\/)?(?:bash|sh|zsh)\\s+-(?:l?c)\\s+/i, "");
              if (wIsWrappedInSingleOuterQuotes(s)) {
                s = s.slice(1, -1).trim();
              }
              s = s.replace(/^(?:\\[Console\\]::OutputEncoding\\s*=\\s*[^;]+;\\s*)+/i, "");
              s = s.replace(/^(?:\\$OutputEncoding\\s*=\\s*[^;]+;\\s*)+/i, "");
              let g = 0;
              while (g < 6) {
                g += 1;
                const next = s.replace(/^\\$[A-Za-z_][A-Za-z0-9_]*\\s*=\\s*(?:'[^']*'|"[^"]*"|[^;\\r\\n]+)\\s*(?:;|\\r?\\n)\\s*/i, "");
                if (next === s || !next.trim()) break;
                s = next.trim();
              }
              s = collapseUnquotedWhitespace(s);
              const base = redactBeforeSlim(s || "output");
              return base.length <= 120 ? base : base.slice(0, 120).replace(/[\\uD800-\\uDBFF]$/u, "");
            };
            ccrCandidates.push({
              kind: it.type === "command_execution" ? "command" : "tool",
              title: cleanCcrTitle(titleRaw),
              rawText: stored,
              rawChars: redactedRaw.length,
              rawBytes,
              storedBytes,
              truncated: storedBytes < rawBytes || stored.length < redactedRaw.length,
            });
          }
          const recentItemsAnnotated = recentItemsRaw.map((it) => {
            if (!it || it.type !== "command_execution" || typeof it.payload_json !== "string") return it;
            try {
              const p = JSON.parse(it.payload_json);
              const rawCmd = typeof p?.input === "string" && p.input.trim() ? p.input : typeof p?.title === "string" ? p.title : "";
              const canon = wCanonicalizeCmd(rawCmd);
              const exitCode = typeof p?.exitCode === "number" ? p.exitCode : null;
              const cmdDisp = rawCmd ? redactBeforeSlim(wStripOuterShellOnly(rawCmd)) : "";
              const cleanLbl = cmdDisp ? wSafeSlice(collapseUnquotedWhitespace(cmdDisp), 120) : "";
              if (!canon && exitCode === null) return it;
              return {
                ...it,
                ...(canon ? { cmd_sig: wCrypto.createHash("sha256").update(canon).digest("hex").slice(0, 24) } : {}),
                ...(exitCode !== null ? { cmd_exit_code: exitCode } : {}),
                ...(cleanLbl ? { cmd_label: cleanLbl } : {}),
              };
            } catch {
              return it;
            }
          });
          const recentMessages = capBatchPayloads(recentMessagesRaw, 3600, 140000);
          const recentItems = capBatchPayloads(recentItemsAnnotated, 3600, 180000);
          const firstClean = firstUserMsg ? { ...firstUserMsg, payload_json: slimPayload(firstUserMsg.payload_json, 2400) } : null;
          const cleanMeta = threadMeta
            ? { ...threadMeta, ...(typeof threadMeta.title === "string" ? { title: redactBeforeSlim(threadMeta.title) } : {}) }
            : null;
          parentPort.postMessage({
            id,
            ok: true,
            value: {
              threadMeta: cleanMeta,
              aggRows,
              base64SampledIncomplete,
              firstUserMsg: firstClean,
              recentMessages,
              recentItems,
              ccrCandidates,
              compactionCount: Number(cmpRow?.cnt) || 0,
            },
          });
          return;
        }
        if (kind === "home-studio-stats") {
          const cutoffIso = typeof msg?.cutoff7dIso === "string" ? msg.cutoff7dIso : "";
          const cutoff30Iso = typeof msg?.cutoff30dIso === "string" ? msg.cutoff30dIso : "";
          const filterPid = typeof msg?.projectId === "string" ? msg.projectId.trim().slice(0, 128) : "";
          let hasProjectCol = false;
          let runsHasThreadCol = false;
          if (filterPid) {
            try {
              const tCols = db.prepare("PRAGMA table_info(orchestration_v2_projection_threads)").all();
              hasProjectCol = tCols.some((c) => c && c.name === "project_id");
            } catch {
              hasProjectCol = false;
            }
            if (!hasProjectCol) {
              parentPort.postMessage({
                id,
                ok: true,
                value: {
                  dbStatus: "partial",
                  partialErrors: ["project_filter_unsupported"],
                  rows: [],
                  truncated: false,
                  threadCount: 0,
                  completedAll: 0,
                  completed30: 0,
                  completed7: 0,
                },
              });
              return;
            }
            try {
              const rCols = db.prepare("PRAGMA table_info(orchestration_v2_projection_runs)").all();
              runsHasThreadCol = rCols.some((c) => c && c.name === "thread_id");
            } catch {
              runsHasThreadCol = false;
            }
          }
          let hsTurnsAll = [];
          try {
            const baseSql =
              "SELECT thread_id, started_at, completed_at, json_extract(payload_json, '$.model') AS model, json_extract(payload_json, '$.turnTokenUsage.models[0]') AS ttu_model, json_extract(payload_json, '$.turnTokenUsage.inputTokens') AS ttu_in, json_extract(payload_json, '$.turnTokenUsage.outputTokens') AS ttu_out, json_extract(payload_json, '$.turnTokenUsage.cachedInputTokens') AS ttu_cached, json_extract(payload_json, '$.tokenUsage.totalTokens') AS tu_total, json_extract(payload_json, '$.tokenUsage.usedTokens') AS tu_used, json_extract(payload_json, '$.tokenUsage.inputTokens') AS tu_in, json_extract(payload_json, '$.tokenUsage.cachedInputTokens') AS tu_cached, json_extract(payload_json, '$.tokenUsage.outputTokens') AS tu_out FROM orchestration_v2_projection_provider_turns WHERE status = 'completed' AND (json_extract(payload_json, '$.turnTokenUsage') IS NOT NULL OR json_extract(payload_json, '$.tokenUsage') IS NOT NULL)";
            hsTurnsAll = filterPid
              ? db
                  .prepare(
                    baseSql +
                      " AND thread_id IN (SELECT thread_id FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL AND project_id = ?) ORDER BY COALESCE(completed_at, started_at) DESC LIMIT 10001"
                  )
                  .all(filterPid)
              : db.prepare(baseSql + " ORDER BY COALESCE(completed_at, started_at) DESC LIMIT 10001").all();
          } catch {
            parentPort.postMessage({ id, ok: false, error: "home_stats_query_failed" });
            return;
          }
          const truncated = hsTurnsAll.length > 10000;
          const hsTurns = truncated ? hsTurnsAll.slice(0, 10000) : hsTurnsAll;
          const partialErrors = [];
          let threadCount = 0;
          try {
            const thRow = filterPid
              ? db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL AND project_id = ?").get(filterPid)
              : db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL").get();
            threadCount = Number(thRow?.cnt) || 0;
          } catch {
            partialErrors.push("threads_query_failed");
          }
          let completedAll = 0;
          let completed30 = 0;
          let completed7 = 0;
          try {
            if (filterPid && !runsHasThreadCol) {
              partialErrors.push("runs_query_failed");
            } else if (filterPid) {
              const runSub = " AND thread_id IN (SELECT thread_id FROM orchestration_v2_projection_threads WHERE deleted_at IS NULL AND project_id = ?)";
              const runAllRow = db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed'" + runSub).get(filterPid);
              completedAll = Number(runAllRow?.cnt) || 0;
              const run30Row = cutoff30Iso
                ? db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed' AND completed_at >= ?" + runSub).get(cutoff30Iso, filterPid)
                : runAllRow;
              completed30 = Number(run30Row?.cnt) || 0;
              const run7Row = cutoffIso
                ? db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed' AND completed_at >= ?" + runSub).get(cutoffIso, filterPid)
                : runAllRow;
              completed7 = Number(run7Row?.cnt) || 0;
            } else {
              const runAllRow = db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed'").get();
              completedAll = Number(runAllRow?.cnt) || 0;
              const run30Row = cutoff30Iso
                ? db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed' AND completed_at >= ?").get(cutoff30Iso)
                : runAllRow;
              completed30 = Number(run30Row?.cnt) || 0;
              const run7Row = cutoffIso
                ? db.prepare("SELECT COUNT(*) AS cnt FROM orchestration_v2_projection_runs WHERE status = 'completed' AND completed_at >= ?").get(cutoffIso)
                : runAllRow;
              completed7 = Number(run7Row?.cnt) || 0;
            }
          } catch {
            partialErrors.push("runs_query_failed");
          }
          parentPort.postMessage({
            id,
            ok: true,
            value: {
              dbStatus: partialErrors.length > 0 ? "partial" : "ok",
              partialErrors,
              rows: hsTurns,
              truncated,
              threadCount,
              completedAll,
              completed30,
              completed7,
            },
          });
          return;
        }
        const turnRows = db.prepare(queries.turns).all(threadId).reverse();
        const aggRows = contextQueries ? adjustAggForBase64(db, safeAll(db, contextQueries.xrayAgg, threadId, threadId), threadId, contextQueries).rows : [];
        const cmpRow = contextQueries ? safeGet(db, contextQueries.compactionCount, threadId) : null;
        const compactionCount = Number(cmpRow?.cnt) || 0;
        if (turnRows.length === 0) {
          parentPort.postMessage({ id, ok: true, value: { turnRows: [], msgRows: [], toolCountRows: [], aggRows, compactionCount } });
          return;
        }
        let minStartedAt = "";
        let minStartedMs = Infinity;
        for (const tr of turnRows) {
          if (typeof tr?.started_at === "string" && tr.started_at) {
            const ms = Date.parse(tr.started_at);
            if (Number.isFinite(ms) && ms < minStartedMs) {
              minStartedMs = ms;
              minStartedAt = tr.started_at;
            }
          }
        }
        const msgRows = minStartedAt ? db.prepare(queries.messages).all(threadId, minStartedAt) : [];
        const toolCountRows = db.prepare(queries.turnItems).all(threadId);
        parentPort.postMessage({ id, ok: true, value: { turnRows, msgRows, toolCountRows, aggRows, compactionCount } });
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
    return typeof parsed?.version === "string" && parsed.version.trim() ? parsed.version.trim() : "0.22.6";
  } catch {
    return "0.22.6";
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
    const raw = await runSqliteWorkerWithRetry({
      kind: "telemetry",
      dbPath,
      threadId,
      queries: TELEMETRY_QUERIES,
      contextQueries: CONTEXT_QUERIES,
    });
    if (!raw || !Array.isArray(raw.turnRows) || raw.turnRows.length === 0) {
      let estimatedUsedTokens = 0;
      if (raw && Array.isArray(raw.aggRows) && raw.aggRows.length > 0) {
        try {
          estimatedUsedTokens = buildContextXRay([], [], { aggRows: raw.aggRows }).estimatedUsedTokens || 0;
        } catch {}
      }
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
          estimatedUsedTokens: estimatedUsedTokens > 0 ? estimatedUsedTokens : null,
          compactionCount: Math.max(0, Number(raw?.compactionCount) || 0),
        },
      };
    }
    return buildTelemetryPayload(
      threadId,
      raw.turnRows,
      raw.msgRows || [],
      raw.toolCountRows || [],
      raw.aggRows || [],
      raw.compactionCount || 0
    );
  } catch (err) {
    return { ok: false, threadId, turns: [], historyPoints: [], summary: null, error: String(err?.code || err?.message || "worker_error") };
  }
}

export async function inspectWorkspaceTruth(rawRoot) {
  if (typeof rawRoot !== "string") return { ok: false, error: "invalid_root" };
  const trimmed = rawRoot.trim();
  if (!trimmed || trimmed.length > 512) return { ok: false, error: "invalid_root" };
  const root = path.resolve(trimmed);
  try {
    const stat = await fsp.stat(root);
    if (!stat.isDirectory() || !fs.existsSync(path.join(root, ".git"))) return { ok: false, error: "not_git_repo" };
    const runGit = (args) =>
      execFileAsync("git", ["-c", "core.fsmonitor=false", "--no-optional-locks", ...args], {
        cwd: root,
        timeout: GIT_TIMEOUT_MS,
        windowsHide: true,
        maxBuffer: 256 * 1024,
        env: { ...process.env, LC_ALL: "C", LANG: "C" },
      }).then(
        (r) => ({ ok: true, out: String(r.stdout || ""), stderr: String(r.stderr || "") }),
        (err) => ({
          ok: false,
          exitCode: typeof err?.code === "number" ? err.code : null,
          killed: Boolean(err?.killed),
          signal: err?.signal || null,
          error: String(err?.code || err?.message || "git_error"),
          stderr: String(err?.stderr || ""),
        })
      );
    const [statusRes, diffRes, logRes] = await Promise.all([
      runGit(["status", "--porcelain=v1", "-b"]),
      runGit(["diff", "--stat", "--no-color"]),
      runGit(["log", "-n", "3", "--oneline", "--no-color"]),
    ]);
    if (!statusRes.ok) {
      return { ok: false, root, error: statusRes.error || "git_status_failed" };
    }
    let unbornLog = false;
    if (!logRes.ok) {
      const symRes = await runGit(["symbolic-ref", "--quiet", "HEAD"]);
      const symRef = symRes.ok ? symRes.out.trim() : "";
      if (symRef.startsWith("refs/heads/")) {
        const [refExists, headRev] = await Promise.all([
          runGit(["show-ref", "--verify", "--quiet", symRef]),
          runGit(["rev-parse", "--verify", "--quiet", "HEAD"]),
        ]);
        const isMissingRef = (r) =>
          Boolean(r && !r.ok && r.exitCode === 1 && !r.killed && !r.signal && !r.stderr.trim());
        if (isMissingRef(refExists) && isMissingRef(headRev)) {
          unbornLog = true;
        }
      }
    }
    if (!diffRes.ok) {
      return { ok: false, root, error: diffRes.error || "git_diff_failed" };
    }
    if (!logRes.ok && !unbornLog) {
      return { ok: false, root, error: logRes.error || "git_log_failed" };
    }
    const statusOut = statusRes.out;
    const diffStatOut = diffRes.out;
    const logOut = logRes.ok ? logRes.out : "";
    const parsed = parseGitPorcelain(statusOut);
    const statusLines = statusOut
      .split(/\r?\n/)
      .filter((l) => l && !l.startsWith("## "))
      .slice(0, 40);
    const diffStat = diffStatOut
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(-2)
      .join(" ");
    const recentCommits = logOut.split(/\r?\n/).filter(Boolean).slice(0, 3);
    return {
      ok: true,
      root,
      branch: parsed.branch,
      dirtyCount: parsed.dirtyCount,
      untrackedCount: parsed.untrackedCount,
      statusLines,
      diffStat,
      recentCommits,
    };
  } catch (err) {
    return { ok: false, error: String(err?.code || err?.message || "inspect_error") };
  }
}

export async function readContextInspect(dbPath, rawThreadId) {
  const threadId = typeof rawThreadId === "string" ? rawThreadId.trim() : "";
  if (!threadId || threadId.length > 256 || !dbPath || !fs.existsSync(dbPath)) {
    return { ok: false, threadId: "", error: "missing_db_or_thread" };
  }
  try {
    const raw = await runSqliteWorkerWithRetry({
      kind: "context-inspect",
      dbPath,
      threadId,
      contextQueries: CONTEXT_QUERIES,
    });
    if (!raw) return { ok: false, threadId, error: "empty" };
    return { ok: true, threadId, ...raw };
  } catch (err) {
    return { ok: false, threadId, error: String(err?.code || err?.message || "worker_error") };
  }
}

const CHECKPOINT_ID_RE = /^[A-Za-z0-9_-]{4,64}$/;
const MAX_CHECKPOINTS_PER_THREAD = 5;

export function threadCheckpointSlug(threadId) {
  return crypto.createHash("sha256").update(String(threadId || "")).digest("hex").slice(0, 16);
}

export function getCheckpointThreadDir(dataDir, threadId, envId = "local") {
  const e = normalizeEnvId(envId);
  const base = path.resolve(dataDir, "checkpoints");
  const slug = threadCheckpointSlug(threadId);
  if (e === "local") return path.join(base, slug);
  const envSlug = threadCheckpointSlug(e);
  return path.join(base, "env", envSlug, slug);
}

async function assertSafeNoSymlinkPath(trustRoot, targetPath, opts = {}) {
  const allowMissing = opts.allowMissing !== false;
  const resolvedRoot = path.resolve(trustRoot);
  const resolvedTarget = path.resolve(targetPath);
  const rel = path.relative(resolvedRoot, resolvedTarget);
  if (rel.startsWith("..") || path.isAbsolute(rel)) {
    throw Object.assign(new Error("Checkpoint path escaped trusted root"), { code: "E_PATH_ESCAPE" });
  }
  let cur = resolvedRoot;
  let rootExists = false;
  try {
    const rootStat = await fsp.lstat(cur);
    if (rootStat.isSymbolicLink()) {
      throw Object.assign(new Error("Checkpoint trusted root is a symlink"), { code: "E_SYMLINK" });
    }
    rootExists = true;
  } catch (err) {
    if (err && err.code === "ENOENT" && allowMissing) return resolvedTarget;
    throw err;
  }
  const realRoot = rootExists ? await fsp.realpath(resolvedRoot) : resolvedRoot;
  const parts = rel ? rel.split(path.sep).filter(Boolean) : [];
  for (const part of parts) {
    cur = path.join(cur, part);
    try {
      const st = await fsp.lstat(cur);
      if (st.isSymbolicLink()) {
        throw Object.assign(new Error("Symlink or reparse point rejected in checkpoint path"), { code: "E_SYMLINK" });
      }
      const realCur = await fsp.realpath(cur);
      const realRel = path.relative(realRoot, realCur);
      if (realRel.startsWith("..") || path.isAbsolute(realRel)) {
        throw Object.assign(new Error("Checkpoint realpath escaped trusted root"), { code: "E_PATH_ESCAPE" });
      }
    } catch (err) {
      if (err && err.code === "ENOENT" && allowMissing) return resolvedTarget;
      throw err;
    }
  }
  return resolvedTarget;
}

// >>> PRISM_STORAGE_BEGIN (auto-synced from lib/prism-storage.mjs — do not edit directly)
const CCR_SCHEMA_VERSION = 3;
const CCR_MAX_BLOBS = 500;
const CCR_PROJECT_FLOOR = 15;
const CCR_MAX_BLOB_CHARS = 131072;
const CCR_MAX_GUNZIP_BYTES = 2 * 1024 * 1024;
const CCR_MAX_WS_ROOT_LEN = 65536;
const CCR_FORBIDDEN_HOST_DBS = new Set(["statev2.sqlite", "state.sqlite"]);

function ccrDbFilePath(dataDir) {
  return path.join(path.resolve(dataDir), "ccr-memory.sqlite");
}

function resolveCcrSymlinkAnchor(targetPath) {
  const abs = path.resolve(targetPath);
  const candidates = [path.resolve(os.tmpdir()), path.resolve(os.homedir())];
  for (const base of candidates) {
    const rel = path.relative(base, abs);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) return base;
  }
  return path.parse(abs).root;
}

function assertSafeNoSymlinkPathSync(trustRoot, targetPath, opts = {}) {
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

function assertSafeSqliteFilesSync(trustRoot, dbFile) {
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

function checkPathAclStatusSync(dbFile) {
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

function chmodSqliteStrictSync(fp) {
  if (process.platform === "win32") return;
  try {
    fs.chmodSync(fp, 0o600);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTSUP" || err.code === "EOPNOTSUPP")) return;
    throw err;
  }
}

function decodeCcrRawTextDetailed(row) {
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

function decodeCcrRawText(row) {
  return decodeCcrRawTextDetailed(row).text;
}

function ccrSafeJsonArr(raw) {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function ccrSafeJsonObj(raw) {
  try {
    const v = JSON.parse(raw || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

function ccrCleanStrList(arr, max = 16) {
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

function ccrSliceUtf8Bytes(str, maxBytes) {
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

function buildCcrFtsQuery(raw) {
  const tokens = String(raw || "")
    .replace(/[^\p{L}\p{N}_.-]+/gu, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length >= 2)
    .slice(0, 8);
  if (!tokens.length) return "";
  return tokens.map((t) => `"${t.replace(/"/g, '""')}"`).join(" OR ");
}

function normalizeCcrWorkspacePath(raw) {
  let s = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
  while (s.length > 1 && s.endsWith("/") && !/^[A-Za-z]:\/$/.test(s)) {
    s = s.slice(0, -1);
  }
  if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
  return s;
}

function normalizeCcrEnvId(raw) {
  return String(raw || "").trim() || "local";
}

function ccrEnvKeyPrefix(envId) {
  const e = normalizeCcrEnvId(envId);
  return e === "local" ? "" : `env:${crypto.createHash("sha256").update(e).digest("hex").slice(0, 8)}:`;
}

function hashCcrNormalizedWs(normWs, envId = "local") {
  if (!normWs) return "";
  const e = normalizeCcrEnvId(envId);
  const payload = e === "local" ? normWs : `${e}\0${normWs}`;
  return crypto.createHash("sha256").update(payload).digest("hex");
}

function makeScopedProjectKey(workspaceRoot, projectId = "", threadId = "", envId = "local") {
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

function makeFullHashProjectKey(workspaceRoot, envId = "local") {
  const e = normalizeCcrEnvId(envId);
  const ep = ccrEnvKeyPrefix(e);
  const normWs = normalizeCcrWorkspacePath(workspaceRoot);
  if (!normWs) return `${ep}default`;
  const rawBase = normWs.replace(/\/+$/, "").split("/").pop() || "workspace";
  const base = redactSecrets(rawBase) || "workspace";
  const hash = hashCcrNormalizedWs(normWs, e);
  return `${ep}${base.slice(0, ep ? 36 : 48)}#${hash}`;
}

function sanitizeProjectKeyForOutput(rawPk, wsRaw = "", envId = "local") {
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

function resolveCanonicalProjectKey(workspaceRoot, fallbackKey = "", projectId = "", threadId = "", envId = "local") {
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

function openCcrStoreSync(dbFile, DatabaseSyncCtor) {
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

function withCcrStoreSync(dbFile, DatabaseSyncCtor, fn) {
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

function saveCcrBlobTx(store, entry = {}) {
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

function saveCcrBatchTx(store, entries = []) {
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

function retrieveCcrBlobSync(store, params = {}) {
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

function normalizeDeadEndMetaEntry(raw) {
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

function resolveVerifiedMemoryRowSync(db, initialKey, wsRawInput, envId = "local") {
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

function upsertProjectMemoryTx(store, mem = {}) {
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

function readProjectMemorySync(store, projectKey, workspaceRoot = "", envId = "local") {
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

function readCcrStatsSync(store, projectKey = "") {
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

function pruneCcrBlobsTx(store, opts = {}) {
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

function mutateProjectMemoryTx(store, opts = {}) {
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
function readCcrHomeSummaryReadOnly(dbFile, DatabaseSync, trustRoot = "", projectKey = "") {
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
// <<< PRISM_STORAGE_END

const normalizeEnvId = normalizeCcrEnvId;
let _cachedLocalMachineEnvId = null;
export function readLocalMachineEnvId(customPath = "") {
  if (!customPath && _cachedLocalMachineEnvId !== null) return _cachedLocalMachineEnvId;
  let id = "";
  try {
    const p = customPath || path.join(os.homedir(), ".t3", "userdata", "environment-id");
    if (fs.existsSync(p)) {
      const raw = fs.readFileSync(p, "utf8").trim();
      if (raw && raw.length <= 128 && !/[\r\n]/.test(raw)) id = raw;
    }
  } catch {}
  if (!customPath) _cachedLocalMachineEnvId = id;
  return id;
}
export function isLocalEnvironmentId(raw, localIdOverride = undefined) {
  const e = normalizeEnvId(raw);
  if (e === "local") return true;
  const localId = localIdOverride !== undefined ? String(localIdOverride || "").trim() : readLocalMachineEnvId();
  return Boolean(localId && e.toLowerCase() === localId.toLowerCase());
}
export { makeScopedProjectKey };

let _ccrDbSyncCtor = null;
async function loadCcrDatabaseSync() {
  if (_ccrDbSyncCtor) return _ccrDbSyncCtor;
  const mod = await import("node:sqlite");
  _ccrDbSyncCtor = mod.DatabaseSync;
  return _ccrDbSyncCtor;
}

export async function putCcrBlob(dataDir, entry = {}) {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => saveCcrBlobTx(store, entry));
}

export async function retrieveCcrBlob(dataDir, params = {}) {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => retrieveCcrBlobSync(store, params));
}

export async function upsertProjectMemory(dataDir, mem = {}) {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => upsertProjectMemoryTx(store, mem));
}

export async function readProjectMemory(dataDir, projectKey, workspaceRoot = "", envId = "local") {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => readProjectMemorySync(store, projectKey, workspaceRoot, envId));
}

export async function mutateProjectMemory(dataDir, opts = {}) {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => mutateProjectMemoryTx(store, opts));
}

export async function readCcrStats(dataDir, projectKey = "") {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => readCcrStatsSync(store, projectKey));
}

export async function pruneCcrBlobs(dataDir, opts = {}) {
  const DatabaseSync = await loadCcrDatabaseSync();
  return withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => pruneCcrBlobsTx(store, opts));
}

const HOME_STUDIO_TTL_MS = 20000;
const HOME_STUDIO_CACHE_MAX = 12;
const homeStudioCache = new Map();

function formatLocalDateKey(dt) {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function sanitizeModelDisplay(rawModel) {
  const s = typeof rawModel === "string" ? rawModel.trim() : "";
  if (!s) return "";
  if (/[\\@]|(?::\/\/)|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s)) return "Custom Model";
  const tail = s.includes("/") ? s.slice(s.lastIndexOf("/") + 1).trim() : s;
  if (!tail || /[\\@:]/.test(tail)) return "Custom Model";
  const lo = tail.toLowerCase();
  if (/gemini/.test(lo)) {
    if (/neon/.test(lo)) return "Gemini Neon";
    if (/pro/.test(lo)) return "Gemini Pro";
    if (/flash/.test(lo)) return "Gemini Flash";
    return "Gemini";
  }
  if (/gpt-?6\.3.*astra|astra/.test(lo)) return "GPT-6.3 Astra";
  if (/gpt-?5/.test(lo)) return "GPT-5";
  if (/gpt-?4/.test(lo)) return "GPT-4";
  if (/^o[134](?:\b|-)/.test(lo)) return "OpenAI o-series";
  if (/claude/.test(lo)) {
    if (/opus/.test(lo)) return "Claude Opus";
    if (/sonnet/.test(lo)) return "Claude Sonnet";
    if (/haiku/.test(lo)) return "Claude Haiku";
    return "Claude";
  }
  if (/deepseek/.test(lo)) return "DeepSeek";
  if (/qwen/.test(lo)) return "Qwen";
  if (/kimi|moonshot/.test(lo)) return "Kimi";
  if (/glm/.test(lo)) return "GLM";
  if (/minimax/.test(lo)) return "MiniMax";
  return "Custom Model";
}

export async function resolveLocalProjectKeyForScope(dbPath, opts = {}) {
  const ws = typeof opts?.workspaceRoot === "string" ? opts.workspaceRoot.trim().slice(0, 2048) : "";
  const pid = typeof opts?.projectId === "string" ? opts.projectId.trim().slice(0, 128) : "";
  const rawPk = typeof opts?.projectKey === "string" ? redactSecrets(opts.projectKey.trim()).slice(0, 128) : "";
  if (ws) return makeScopedProjectKey(ws, pid, "", "local");
  if (pid && dbPath && fs.existsSync(dbPath)) {
    try {
      const res = await runSqliteWorkerWithRetry({ kind: "project-root", dbPath, projectId: pid });
      const dbWs = typeof res?.workspaceRoot === "string" ? res.workspaceRoot.trim() : "";
      if (dbWs) return makeScopedProjectKey(dbWs, pid, "", "local");
    } catch {}
  }
  if (rawPk && rawPk.includes("#")) return rawPk;
  if (rawPk) return rawPk;
  if (pid) return makeScopedProjectKey("", pid, "", "local");
  return "";
}

export async function readHomeStudioStats(dataDir, opts = {}) {
  const force = opts?.force === true;
  const customDb = typeof opts?.dbPath === "string" && opts.dbPath.trim() ? opts.dbPath.trim() : "";
  const projectId = typeof opts?.projectId === "string" ? opts.projectId.trim().slice(0, 128) : "";
  const projectKey = typeof opts?.projectKey === "string" ? redactSecrets(opts.projectKey.trim()).slice(0, 128) : "";
  const cacheKey = `${dataDir}::${projectId || "__all__"}::${projectKey || "__all__"}`;
  const nowMs = Number.isFinite(opts?.nowMs) ? Number(opts.nowMs) : Date.now();
  const canCache = !customDb && !Number.isFinite(opts?.nowMs);
  const cached = canCache && !force ? homeStudioCache.get(cacheKey) : null;
  if (cached && nowMs - cached.at < HOME_STUDIO_TTL_MS) {
    return cached.value;
  }

  const dbPath = customDb || path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
  const cutoff7dIso = new Date(nowMs - 7 * 86400000).toISOString();
  const cutoff30dIso = new Date(nowMs - 30 * 86400000).toISOString();
  let raw = null;
  let dbError = "";
  try {
    raw = await runSqliteWorkerWithRetry({ kind: "home-studio-stats", dbPath, cutoff7dIso, cutoff30dIso, projectId });
  } catch (err) {
    const code = String(err?.code || err?.message || "");
    dbError = code === "home_stats_query_failed" ? "home_stats_query_failed" : "state_db_unavailable";
  }

  const today = new Date(nowMs);
  today.setHours(0, 0, 0, 0);
  const dayBuckets = new Map();
  const orderedKeys = [];
  for (let offset = 181; offset >= 0; offset -= 1) {
    const d = new Date(today.getTime());
    d.setDate(d.getDate() - offset);
    const key = formatLocalDateKey(d);
    orderedKeys.push(key);
    dayBuckets.set(key, { date: key, turns: 0, threads: 0, tokens: 0, cachedTokens: 0, inputTokens: 0, _threadSet: new Set() });
  }
  const activeDayKeys = new Set();
  const hourCounts = new Array(24).fill(0);
  const makeScope = () => ({ tokens: 0, cachedTokens: 0, inputTokens: 0, turns: 0, _threads: new Set(), _days: new Set(), _models: new Map() });
  const scAll = makeScope();
  const sc30 = makeScope();
  const sc7 = makeScope();
  const todayStartMs = today.getTime();
  const start30Ms = todayStartMs - 29 * 86400000;
  const start7Ms = todayStartMs - 6 * 86400000;

  const rows = Array.isArray(raw?.rows) ? raw.rows : [];
  const bump = (sc, tid, model, tok, cachedTok, inTok, dayKey = "") => {
    sc.tokens += tok;
    sc.cachedTokens += cachedTok;
    sc.inputTokens += inTok;
    sc.turns += 1;
    if (tid) sc._threads.add(tid);
    if (dayKey) sc._days.add(dayKey);
    if (model) sc._models.set(model, (sc._models.get(model) || 0) + 1);
  };

  for (const r of rows) {
    if (!r) continue;
    const tid = typeof r.thread_id === "string" ? r.thread_id.trim() : "";
    const hasTtu = r.ttu_in !== null && r.ttu_in !== undefined || r.ttu_out !== null && r.ttu_out !== undefined;
    const inTok = hasTtu ? Math.max(0, Number(r.ttu_in) || 0) : Math.max(0, Number(r.tu_in) || 0);
    const outTok = hasTtu ? Math.max(0, Number(r.ttu_out) || 0) : Math.max(0, Number(r.tu_out) || 0);
    const cachedRaw = hasTtu ? Number(r.ttu_cached) || 0 : Number(r.tu_cached) || 0;
    const cachedTok = Math.max(0, Math.min(inTok || Infinity, cachedRaw));
    let tok = 0;
    if (hasTtu) {
      tok = inTok + outTok;
    } else {
      const totalNum = Number(r.tu_total);
      const usedNum = Number(r.tu_used);
      tok = Math.max(
        0,
        Number.isFinite(totalNum) && totalNum > 0
          ? totalNum
          : Number.isFinite(usedNum) && usedNum > 0
          ? usedNum
          : inTok + outTok
      );
    }
    const model = sanitizeModelDisplay(r.ttu_model || r.model);
    const tsRaw = typeof r.completed_at === "string" && r.completed_at ? r.completed_at : r.started_at;
    const ms = typeof tsRaw === "string" ? Date.parse(tsRaw) : NaN;
    if (!Number.isFinite(ms)) {
      bump(scAll, tid, model, tok, cachedTok, inTok, "");
      continue;
    }
    const dt = new Date(ms);
    const dayKey = formatLocalDateKey(dt);
    bump(scAll, tid, model, tok, cachedTok, inTok, dayKey);
    activeDayKeys.add(dayKey);
    hourCounts[dt.getHours()] += 1;
    const bucket = dayBuckets.get(dayKey);
    if (bucket) {
      bucket.turns += 1;
      bucket.tokens += tok;
      bucket.cachedTokens += cachedTok;
      bucket.inputTokens += inTok;
      if (tid) bucket._threadSet.add(tid);
    }
    if (ms >= start30Ms) bump(sc30, tid, model, tok, cachedTok, inTok, dayKey);
    if (ms >= start7Ms) bump(sc7, tid, model, tok, cachedTok, inTok, dayKey);
  }

  let streakDays = 0;
  for (let i = 0; i < 365; i += 1) {
    const d = new Date(today.getTime());
    d.setDate(d.getDate() - i);
    const k = formatLocalDateKey(d);
    if (activeDayKeys.has(k)) streakDays += 1;
    else if (i === 0) continue; // Allow streak to persist from yesterday before first turn today
    else break;
  }

  let peakHourStart = 20;
  let bestWindow = -1;
  for (let h = 0; h < 24; h += 1) {
    const sum = hourCounts[h] + hourCounts[(h + 1) % 24] + hourCounts[(h + 2) % 24];
    if (sum > bestWindow) {
      bestWindow = sum;
      peakHourStart = h;
    }
  }
  const peakHourEnd = (peakHourStart + 3) % 24;

  const finalizeScope = (sc, threadFloor, completedTasks) => {
    let topModel = "";
    let topCount = 0;
    for (const [m, c] of sc._models.entries()) {
      if (c > topCount) {
        topCount = c;
        topModel = m;
      }
    }
    const cacheHitPct = sc.inputTokens > 0 ? Math.min(100, Math.round((sc.cachedTokens / sc.inputTokens) * 1000) / 10) : null;
    return {
      tokens: Math.round(sc.tokens),
      cachedTokens: Math.round(sc.cachedTokens),
      inputTokens: Math.round(sc.inputTokens),
      cacheHitPct,
      threads: Math.max(Number(threadFloor) || 0, sc._threads.size),
      turns: sc.turns,
      activeDays: sc._days.size,
      completedTasks: Math.max(0, Number(completedTasks) || 0),
      topModel,
    };
  };

  const days182 = orderedKeys.map((k) => {
    const b = dayBuckets.get(k);
    return {
      date: b.date,
      turns: b.turns,
      threads: b._threadSet.size,
      tokens: Math.round(b.tokens),
      cachedTokens: Math.round(b.cachedTokens),
      inputTokens: Math.round(b.inputTokens),
    };
  });
  const days = days182.slice(-90);

  let prismHub = { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0, ccrMissing: true };
  if (dataDir) {
    try {
      const DatabaseSync = await loadCcrDatabaseSync();
      const ccr = readCcrHomeSummaryReadOnly(ccrDbFilePath(dataDir), DatabaseSync, dataDir, projectKey);
      prismHub = {
        ccrSavedTokens: Math.max(0, Number(ccr?.totalSavedTokens) || 0),
        ccrSavedPct: Math.min(100, Math.max(0, Number(ccr?.savedPct) || 0)),
        ccrBlobCount: Math.max(0, Number(ccr?.totalBlobs) || 0),
        ccrDbBytes: Math.max(0, Number(ccr?.dbBytes) || 0),
        memoryCount: Math.max(0, Number(ccr?.projectMemories) || 0),
        ccrMissing: Boolean(ccr?.missing),
        ...(ccr?.ok === false && ccr?.error ? { ccrError: ccr.error } : {}),
      };
    } catch {
      prismHub = { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0, ccrMissing: false, ccrError: "ccr_read_failed" };
    }
  }

  const partialErrors = Array.isArray(raw?.partialErrors) ? raw.partialErrors.filter((e) => typeof e === "string") : [];
  const dbStatus = dbError
    ? "error"
    : raw?.dbStatus === "missing"
    ? "missing"
    : partialErrors.length > 0
    ? "partial"
    : "ok";
  const value = {
    ok: !dbError,
    dbStatus,
    ...(dbError ? { error: dbError, warning: dbError } : partialErrors.length > 0 ? { warning: partialErrors.join(","), partialErrors } : {}),
    generatedAt: new Date(nowMs).toISOString(),
    scope: projectId ? "project" : "all",
    projectId,
    days,
    days182,
    totals: {
      all: finalizeScope(scAll, raw?.threadCount || 0, raw?.completedAll || 0),
      d30: finalizeScope(sc30, 0, raw?.completed30 || 0),
      d7: finalizeScope(sc7, 0, raw?.completed7 || 0),
    },
    streakDays,
    peakHourStart,
    peakHourEnd,
    hasActivity: !dbError && rows.length > 0,
    truncated: Boolean(raw?.truncated),
    sampledTurns: rows.length,
    usageWindowDays: 182,
    prismHub,
  };
  if (canCache && value.ok === true && value.dbStatus === "ok") {
    if (homeStudioCache.size >= HOME_STUDIO_CACHE_MAX) {
      const oldestKey = homeStudioCache.keys().next().value;
      if (oldestKey !== undefined) homeStudioCache.delete(oldestKey);
    }
    homeStudioCache.set(cacheKey, { at: nowMs, value });
  }
  return value;
}

const AGENT_RULES_SNIPPET = [
  "## Prism Context Discipline",
  "- Run noisy builds/tests/logs via `prism_run` instead of dumping raw stdout; keep locked errors & refIds.",
  "- Recover exact omitted output on demand with `prism_retrieve({ refId })` or keyword search.",
  "- On session start or engine switch, read `prism_memory` (`action: \"read\"`); update verified facts & dead ends before handoff.",
].join("\n");

function buildMcpConfigSnippet(dataDir, profile = "minimal") {
  const safeProfile = profile === "full" ? "full" : "minimal";
  const dbFile = ccrDbFilePath(dataDir);
  const scriptHint = "<path-to-t3code-prism>/mcp/prism-context-mcp.mjs";
  return {
    ok: true,
    profile: safeProfile,
    nodeMinVersion: "22.5",
    pathIsPlaceholder: true,
    tools: safeProfile === "full" ? ["prism_run", "prism_retrieve", "prism_memory", "prism_outline"] : ["prism_run", "prism_retrieve", "prism_memory"],
    selfTestCmd: `node "${scriptHint}" --profile=${safeProfile} --db="${dbFile}" --self-test`,
    dbPath: dbFile,
    agentRulesSnippet: AGENT_RULES_SNIPPET,
    snippet: JSON.stringify(
      {
        mcpServers: {
          prism_context: {
            command: "node",
            args: [scriptHint, `--profile=${safeProfile}`, `--db=${dbFile}`],
          },
        },
      },
      null,
      2
    ),
  };
}

async function reassignCcrRefProjectKey(dataDir, refIds, nextProjectKey) {
  const ids = Array.isArray(refIds) ? refIds.map((r) => String(r || "").trim()).filter(Boolean) : [];
  const pk = String(nextProjectKey || "").trim().slice(0, 128);
  if (!ids.length || !pk) return;
  const DatabaseSync = await loadCcrDatabaseSync();
  withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => {
    store.db.exec("BEGIN IMMEDIATE");
    try {
      const updBlob = store.db.prepare("UPDATE ccr_blobs SET project_key = ? WHERE ref_id = ?");
      const updFts = store.hasFts ? store.db.prepare("UPDATE ccr_fts SET project_key = ? WHERE ref_id = ?") : null;
      for (const id of ids) {
        updBlob.run(pk, id);
        if (updFts) updFts.run(pk, id);
      }
      store.db.exec("COMMIT");
    } catch (err) {
      try { store.db.exec("ROLLBACK"); } catch {}
      throw err;
    }
  });
}

async function harvestBulkyItemsToCcr(dataDir, threadId, projectKey, items, ccrCandidates = []) {
  const batchEntries = [];
  if (Array.isArray(ccrCandidates) && ccrCandidates.length > 0) {
    for (const c of ccrCandidates.slice(0, 10)) {
      if (!c || typeof c.rawText !== "string" || c.rawText.length < 600) continue;
      batchEntries.push({
        projectKey,
        threadId,
        kind: c.kind === "command" ? "command" : "tool",
        title: redactSecrets(String(c.title || "output")).slice(0, 120),
        rawText: c.rawText,
        rawChars: c.rawChars,
        rawBytes: c.rawBytes,
        truncated: c.truncated === true,
        maxChars: 1000,
      });
    }
  } else if (Array.isArray(items) && items.length > 0) {
    const bulky = items
      .filter((it) => it && (((it.type === "command_execution" || it.type === "dynamic_tool") && typeof it.payload_json === "string" && it.payload_json.length >= 600) || (it.type === "file_change" && typeof it.payload_json === "string" && it.payload_json.length >= 2000)))
      .slice(-10);
    for (let i = bulky.length - 1; i >= 0; i -= 1) {
      const it = bulky[i];
      let parsed = null;
      try { parsed = JSON.parse(it.payload_json); } catch {}
      const rawVal = parsed && typeof parsed === "object"
        ? (parsed.output !== undefined ? parsed.output : (parsed.result !== undefined ? parsed.result : (parsed.diffStr !== undefined ? parsed.diffStr : parsed)))
        : it.payload_json;
      let rawOut = "";
      if (typeof rawVal === "string") rawOut = rawVal;
      else {
        try { rawOut = JSON.stringify(rawVal); } catch { rawOut = String(rawVal ?? ""); }
      }
      if (rawOut.length < 600) continue;
      const rawTitle = parsed && typeof parsed === "object"
        ? (typeof parsed.input === "string" ? parsed.input : typeof parsed.title === "string" ? parsed.title : typeof parsed.toolName === "string" ? parsed.toolName : parsed.input && typeof parsed.input === "object" ? JSON.stringify(parsed.input) : it.type)
        : it.type;
      batchEntries.push({
        projectKey,
        threadId,
        kind: it.type === "command_execution" ? "command" : "tool",
        title: redactSecrets(String(rawTitle || "output")).slice(0, 120),
        rawText: rawOut,
        maxChars: 1000,
      });
    }
  }
  if (!batchEntries.length) return [];
  const DatabaseSync = await loadCcrDatabaseSync();
  const savedList = withCcrStoreSync(ccrDbFilePath(dataDir), DatabaseSync, (store) => saveCcrBatchTx(store, batchEntries));
  return savedList
    .filter((saved) => saved && saved.ok)
    .map((saved) => ({
      refId: saved.refId,
      title: saved.title,
      savedChars: saved.savedChars,
      truncated: saved.truncated,
      recoverableFull: saved.recoverableFull,
    }));
}

export async function saveCheckpointRecord(dataDir, threadId, record, envId = "local") {
  // P1-5: Trust root starts at parent of dataDir so dataDir itself is checked for symlink/junction.
  const e = normalizeEnvId(envId);
  const trustRoot = path.dirname(path.resolve(dataDir));
  const dir = getCheckpointThreadDir(dataDir, threadId, e);
  await assertSafeNoSymlinkPath(trustRoot, dir, { allowMissing: true });
  await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
  await assertSafeNoSymlinkPath(trustRoot, dir, { allowMissing: false });
  const ts = Date.now();
  const id = `cp-${ts.toString(36)}-${crypto.randomBytes(3).toString("hex")}`;
  const clean = {
    id,
    threadId: String(threadId || "").slice(0, 256),
    environmentId: e,
    createdAt: new Date(ts).toISOString(),
    reason: String(record?.reason || "snapshot").slice(0, 48),
    estimatedTokens: Math.max(0, Math.round(Number(record?.estimatedTokens) || 0)),
    rawEstimatedTokens: Math.max(0, Math.round(Number(record?.rawEstimatedTokens) || 0)),
    savedTokens: Math.max(0, Math.round(Number(record?.savedTokens) || 0)),
    compressionRatioPct: Math.max(0, Math.min(99, Math.round(Number(record?.compressionRatioPct) || 0))),
    preview: redactSecrets(String(record?.preview || record?.markdown || "").replace(/\s+/g, " ").trim()).slice(0, 140),
    markdown: redactSecrets(String(record?.markdown || "")).slice(0, 24000),
  };
  const finalPath = path.join(dir, `${id}.json`);
  await assertSafeNoSymlinkPath(trustRoot, finalPath, { allowMissing: true });
  const tmpPath = `${finalPath}.${process.pid}.${crypto.randomBytes(3).toString("hex")}.tmp`;
  await assertSafeNoSymlinkPath(trustRoot, tmpPath, { allowMissing: true });
  try {
    await fsp.writeFile(tmpPath, `${JSON.stringify(clean)}\n`, { encoding: "utf8", mode: 0o600, flag: "wx" });
    await fsp.rename(tmpPath, finalPath);
  } catch (err) {
    try { await fsp.unlink(tmpPath); } catch {}
    throw err;
  }

  const list = await listCheckpointRecords(dataDir, threadId, e);
  if (list.length > MAX_CHECKPOINTS_PER_THREAD) {
    for (const old of list.slice(MAX_CHECKPOINTS_PER_THREAD)) {
      if (old && CHECKPOINT_ID_RE.test(old.id)) {
        const oldPath = path.join(dir, `${old.id}.json`);
        try {
          await assertSafeNoSymlinkPath(trustRoot, oldPath, { allowMissing: true });
          await fsp.unlink(oldPath);
        } catch {}
      }
    }
  }
  return clean;
}

export async function listCheckpointRecords(dataDir, threadId, envId = "local") {
  const trustRoot = path.dirname(path.resolve(dataDir));
  const dir = getCheckpointThreadDir(dataDir, threadId, envId);
  let files = [];
  try {
    await assertSafeNoSymlinkPath(trustRoot, dir, { allowMissing: true });
    files = await fsp.readdir(dir);
  } catch {
    return [];
  }
  const records = [];
  for (const name of files) {
    if (!name.endsWith(".json")) continue;
    const idPart = name.slice(0, -5);
    if (!CHECKPOINT_ID_RE.test(idPart)) continue;
    try {
      const fp = path.join(dir, name);
      await assertSafeNoSymlinkPath(trustRoot, fp, { allowMissing: false });
      const st = await fsp.lstat(fp);
      if (!st.isFile() || st.isSymbolicLink() || st.size > 128 * 1024) continue;
      const parsed = JSON.parse(await fsp.readFile(fp, "utf8"));
      if (parsed && parsed.id === idPart) records.push(parsed);
    } catch {}
  }
  records.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  return records;
}

export async function deleteCheckpointRecord(dataDir, threadId, checkpointId, envId = "local") {
  const cid = String(checkpointId || "").trim();
  if (!CHECKPOINT_ID_RE.test(cid)) return { ok: false, error: "invalid_checkpoint_id", checkpoints: [] };
  const trustRoot = path.dirname(path.resolve(dataDir));
  const dir = getCheckpointThreadDir(dataDir, threadId, envId);
  const target = path.join(dir, `${cid}.json`);
  try {
    await assertSafeNoSymlinkPath(trustRoot, target, { allowMissing: true });
    await fsp.unlink(target);
  } catch (err) {
    if (!err || err.code !== "ENOENT") {
      const checkpoints = await listCheckpointRecords(dataDir, threadId, envId);
      return { ok: false, error: String(err?.code || err?.message || "unlink_failed"), checkpoints };
    }
  }
  const checkpoints = await listCheckpointRecords(dataDir, threadId, envId);
  return { ok: true, checkpoints };
}

const _TRANS_CACHE_MAX = 200;
const _transCache = new Map();

function _isBlockedIpv4(ip) {
  const parts = String(ip).split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT & Alibaba cloud metadata
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF protocol / TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // deprecated 6to4 relay anycast
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true;
  return false;
}

function _expandIpv6Groups(rawAddr) {
  let addr = String(rawAddr || "").trim().toLowerCase();
  if (!addr) return null;
  const pct = addr.indexOf("%");
  if (pct >= 0) addr = addr.slice(0, pct);
  const tailV4 = addr.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (tailV4) {
    const oct = tailV4[2].split(".").map((n) => Number(n));
    if (oct.length !== 4 || oct.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
    const g6 = ((oct[0] << 8) | oct[1]).toString(16);
    const g7 = ((oct[2] << 8) | oct[3]).toString(16);
    addr = `${tailV4[1]}${g6}:${g7}`;
  }
  const halves = addr.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
  let parts;
  if (halves.length === 2) {
    const fill = 8 - (left.length + right.length);
    if (fill < 1) return null;
    parts = [...left, ...new Array(fill).fill("0"), ...right];
  } else {
    if (left.length !== 8) return null;
    parts = left;
  }
  const groups = [];
  for (const p of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(p)) return null;
    groups.push(parseInt(p, 16));
  }
  return groups.length === 8 ? groups : null;
}

function _isBlockedIp(ip) {
  const addr = String(ip || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  const v = net.isIP(addr);
  if (v === 4) return _isBlockedIpv4(addr);
  if (v === 6) {
    if (
      addr === "::1" ||
      addr === "::" ||
      addr === "0:0:0:0:0:0:0:0" ||
      addr === "0:0:0:0:0:0:0:1" ||
      /^fe[89ab][0-9a-f]?:/i.test(addr) ||
      /^f[cd][0-9a-f]{0,2}:/i.test(addr) ||
      /^ff[0-9a-f]{0,2}:/i.test(addr)
    ) {
      return true;
    }
    const groups = _expandIpv6Groups(addr);
    if (!groups) return true;
    const zero0to4 = groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0;
    if (zero0to4 && groups[5] === 0 && groups[6] === 0 && (groups[7] === 0 || groups[7] === 1)) return true;
    if ((groups[0] & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((groups[0] & 0xffc0) === 0xfec0) return true; // fec0::/10 deprecated site-local
    if ((groups[0] & 0xfe00) === 0xfc00) return true; // fc00::/7 ULA
    if ((groups[0] & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    if (zero0to4 && groups[5] === 0) return true; // ::/96 deprecated IPv4-compatible
    if (zero0to4 && groups[5] === 0xffff) {
      const v4 = `${(groups[6] >> 8) & 255}.${groups[6] & 255}.${(groups[7] >> 8) & 255}.${groups[7] & 255}`;
      return _isBlockedIpv4(v4);
    }
    if (groups[0] === 0 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0 && groups[4] === 0xffff && groups[5] === 0) return true; // ::ffff:0:0:0/96 IPv4-translated (RFC 2765)
    if (groups[0] === 0x0064 && groups[1] === 0xff9b && groups[2] === 0 && groups[3] === 0 && groups[4] === 0 && groups[5] === 0) return true; // 64:ff9b::/96 NAT64 well-known prefix
    if (groups[0] === 0x0064 && groups[1] === 0xff9b && groups[2] === 1) return true; // 64:ff9b:1::/48 NAT64 local-use
    if (groups[0] === 0x0100 && groups[1] === 0 && groups[2] === 0 && groups[3] === 0) return true; // 100::/64 discard-only
    if (groups[0] === 0x2001 && groups[1] === 0x0000) return true; // 2001::/32 Teredo
    if (groups[0] === 0x2001 && groups[1] === 0x0002 && groups[2] === 0) return true; // 2001:2::/48 benchmarking
    if (groups[0] === 0x2001 && (groups[1] & 0xfff0) === 0x0010) return true; // 2001:10::/28 ORCHID
    if (groups[0] === 0x2001 && (groups[1] & 0xfff0) === 0x0020) return true; // 2001:20::/28 ORCHIDv2
    if (groups[0] === 0x2001 && groups[1] === 0x0db8) return true; // 2001:db8::/32 documentation
    if (groups[0] === 0x2002) return true; // 2002::/16 6to4 (deprecated/relay)
    if (groups[0] === 0x3fff && (groups[1] & 0xf000) === 0) return true; // 3fff::/20 documentation (RFC 9637)
    return false;
  }
  return true;
}

const _MAX_TRANS_RESP_BYTES = 262144;
function _isLoopbackHost(hostRaw) {
  const h = String(hostRaw || "").trim().toLowerCase().replace(/^\[|\]$/g, "");
  return h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "0:0:0:0:0:0:0:1";
}

function _parseJsonUtf8(buf) {
  return JSON.parse(Buffer.isBuffer(buf) ? buf.toString("utf8") : String(buf || ""));
}

async function _readJsonCapped(resp, ctrl = null) {
  const clRaw = resp?.headers?.get?.("content-length");
  const cl = clRaw !== undefined && clRaw !== null && clRaw !== "" ? Number(clRaw) : NaN;
  if (Number.isFinite(cl) && cl > _MAX_TRANS_RESP_BYTES) {
    try { ctrl?.abort?.(); } catch {}
    return { ok: false, error: "translate_response_too_large", data: null };
  }
  const body = resp?.body;
  if (body && typeof body.getReader === "function") {
    const reader = body.getReader();
    const chunks = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const u8 = value instanceof Uint8Array ? value : Buffer.from(value || "");
        total += u8.byteLength;
        if (total > _MAX_TRANS_RESP_BYTES) {
          try { await reader.cancel(); } catch {}
          try { ctrl?.abort?.(); } catch {}
          return { ok: false, error: "translate_response_too_large", data: null };
        }
        chunks.push(Buffer.from(u8.buffer, u8.byteOffset, u8.byteLength));
      }
      return { ok: true, error: "", data: _parseJsonUtf8(Buffer.concat(chunks)) };
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      return { ok: false, error: "translate_unavailable", data: null };
    }
  }
  if (body && typeof body[Symbol.asyncIterator] === "function") {
    const chunks = [];
    let total = 0;
    try {
      for await (const chunk of body) {
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk || "");
        total += b.length;
        if (total > _MAX_TRANS_RESP_BYTES) {
          try { body.destroy?.(); } catch {}
          try { ctrl?.abort?.(); } catch {}
          return { ok: false, error: "translate_response_too_large", data: null };
        }
        chunks.push(b);
      }
      return { ok: true, error: "", data: _parseJsonUtf8(Buffer.concat(chunks)) };
    } catch (err) {
      if (err && err.name === "AbortError") throw err;
      return { ok: false, error: "translate_unavailable", data: null };
    }
  }
  try { ctrl?.abort?.(); } catch {}
  return { ok: false, error: "translate_unavailable", data: null };
}

function _requestJsonPinned(urlStr, opts = {}) {
  const {
    method = "GET",
    headers = {},
    body = null,
    timeoutMs = 15000,
    maxBytes = _MAX_TRANS_RESP_BYTES,
    pinnedAddress = "",
    pinnedFamily = 4,
    signal = null,
  } = opts;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch {
      finish({ ok: false, error: "invalid_endpoint", data: null });
      return;
    }
    const isHttps = parsed.protocol === "https:";
    const mod = isHttps ? https : http;
    const payloadBuf = body !== null && body !== undefined ? Buffer.from(String(body), "utf8") : null;
    const reqHeaders = { ...headers };
    if (payloadBuf) reqHeaders["Content-Length"] = String(payloadBuf.length);
    const reqOpts = {
      protocol: parsed.protocol,
      hostname: parsed.hostname.replace(/^\[|\]$/g, ""),
      port: parsed.port || (isHttps ? 443 : 80),
      path: `${parsed.pathname}${parsed.search}`,
      method,
      headers: reqHeaders,
      ...(isHttps ? { servername: parsed.hostname.replace(/^\[|\]$/g, "") } : {}),
      ...(pinnedAddress
        ? {
            lookup: (_h, o, cb) => {
              if (o && o.all) cb(null, [{ address: pinnedAddress, family: pinnedFamily }]);
              else cb(null, pinnedAddress, pinnedFamily);
            },
          }
        : {}),
    };
    const req = mod.request(reqOpts, (res) => {
      const status = Number(res.statusCode) || 0;
      if (status < 200 || status >= 300) {
        res.destroy();
        finish({ ok: false, error: "translate_http_error", data: null });
        return;
      }
      const clRaw = res.headers?.["content-length"];
      const cl = clRaw !== undefined && clRaw !== null && clRaw !== "" ? Number(clRaw) : NaN;
      if (Number.isFinite(cl) && cl > maxBytes) {
        res.destroy();
        req.destroy();
        finish({ ok: false, error: "translate_response_too_large", data: null });
        return;
      }
      const chunks = [];
      let total = 0;
      res.on("data", (chunk) => {
        const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        total += b.length;
        if (total > maxBytes) {
          res.destroy();
          req.destroy();
          finish({ ok: false, error: "translate_response_too_large", data: null });
          return;
        }
        chunks.push(b);
      });
      res.on("end", () => {
        try {
          finish({ ok: true, error: "", data: _parseJsonUtf8(Buffer.concat(chunks)) });
        } catch {
          finish({ ok: false, error: "translate_unavailable", data: null });
        }
      });
      res.on("error", () => finish({ ok: false, error: "translate_unavailable", data: null }));
    });
    const timer = setTimeout(() => {
      req.destroy();
      finish({ ok: false, error: "translate_timeout", data: null });
    }, timeoutMs);
    const onAbort = () => {
      req.destroy();
      finish({ ok: false, error: "translate_timeout", data: null });
    };
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        req.destroy();
        finish({ ok: false, error: "translate_timeout", data: null });
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
    const cleanup = () => {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    };
    req.on("close", cleanup);
    req.on("error", (err) => {
      cleanup();
      if (err && err.name === "AbortError") finish({ ok: false, error: "translate_timeout", data: null });
      else finish({ ok: false, error: "translate_unavailable", data: null });
    });
    if (payloadBuf) req.write(payloadBuf);
    req.end();
  });
}

export function validateTranslateEndpoint(rawUrl) {
  const s = typeof rawUrl === "string" ? rawUrl.trim() : "";
  if (!s) return { ok: false, error: "invalid_endpoint", url: null, isLoopback: false };
  let parsed;
  try {
    parsed = new URL(s);
  } catch {
    return { ok: false, error: "invalid_endpoint", url: null, isLoopback: false };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "invalid_endpoint", url: null, isLoopback: false };
  }
  const proto = parsed.protocol.toLowerCase();
  const hostRaw = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  // Explicit loopback hosts (localhost / 127.0.0.1 / ::1) are permitted strictly as an opt-in
  // local-LLM exception (e.g., Ollama / LM Studio). DNS lookups for public hostnames still pass
  // through strict _isBlockedIp(), blocking DNS rebinding to loopback or private ranges.
  const isLoopback = _isLoopbackHost(hostRaw);
  if (proto !== "https:" && !(proto === "http:" && isLoopback)) {
    return { ok: false, error: "ssrf_blocked", url: null, isLoopback: false };
  }
  if (
    !isLoopback &&
    (hostRaw === "metadata.google.internal" ||
      hostRaw === "metadata.goog" ||
      hostRaw.endsWith(".local") ||
      hostRaw.endsWith(".internal"))
  ) {
    return { ok: false, error: "ssrf_blocked", url: null, isLoopback: false };
  }
  if (!isLoopback && net.isIP(hostRaw) !== 0 && _isBlockedIp(hostRaw)) {
    return { ok: false, error: "ssrf_blocked", url: null, isLoopback: false };
  }
  const basePath = parsed.pathname.replace(/\/+$/, "");
  if (!/\/chat\/completions$/i.test(basePath)) {
    parsed.pathname = `${basePath || ""}/chat/completions`;
  }
  return { ok: true, error: "", url: parsed.toString(), hostname: hostRaw, isLoopback };
}

function _transCacheSet(key, val) {
  if (_transCache.has(key)) _transCache.delete(key);
  _transCache.set(key, val);
  if (_transCache.size > _TRANS_CACHE_MAX) {
    const oldest = _transCache.keys().next().value;
    if (oldest !== undefined) _transCache.delete(oldest);
  }
}

export async function translateThoughtText(params = {}) {
  const rawText = typeof params?.text === "string" ? params.text.trim() : "";
  if (!rawText) return { ok: false, error: "empty_text", text: "" };
  const toWellFormedSafe = (s) => (typeof s.toWellFormed === "function" ? s.toWellFormed() : s);
  const MAX_REDACT_INPUT = 65536;
  const truncatedInput = rawText.length > MAX_REDACT_INPUT;
  let cleanAll = redactSecrets(toWellFormedSafe(rawText.slice(0, MAX_REDACT_INPUT).replace(/[\uD800-\uDBFF]$/, "")));
  if (truncatedInput) {
    cleanAll = cleanAll.replace(/(\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\/\s:@"'`<>]*:)([^\/\s@"'`<>]+)$/i, "$1[REDACTED]");
  }
  const redacted = toWellFormedSafe(cleanAll.slice(0, 4000).replace(/[\uD800-\uDBFF]$/, ""));
  const provider = params?.provider === "openai" ? "openai" : "free";
  const endpointRaw = typeof params?.endpoint === "string" ? params.endpoint.trim() : "";
  const model = typeof params?.model === "string" ? params.model.trim().slice(0, 128) : "";
  const apiKey = typeof params?.apiKey === "string" ? params.apiKey.trim().slice(0, 512) : "";
  const skipCache = params?.skipCache === true;

  const cacheKey = crypto.createHash("sha256").update(`${provider}|${endpointRaw}|${model}|${redacted}`).digest("hex").slice(0, 32);
  if (!skipCache && _transCache.has(cacheKey)) {
    const cached = _transCache.get(cacheKey);
    _transCacheSet(cacheKey, cached);
    return { ok: true, text: cached, cached: true, provider };
  }

  const injectedFetch = typeof params?.fetchImpl === "function" ? params.fetchImpl : null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    let outText = "";
    if (provider === "openai") {
      const check = validateTranslateEndpoint(endpointRaw);
      if (!check.ok) return { ok: false, error: check.error, text: "" };
      let pinnedAddress = "";
      let pinnedFamily = 4;
      if (!check.isLoopback && net.isIP(check.hostname) === 0) {
        let recs = [];
        try {
          recs = await dns.lookup(check.hostname, { all: true, verbatim: true });
        } catch {
          return { ok: false, error: "translate_unavailable", text: "" };
        }
        if (!recs.length || recs.some((r) => _isBlockedIp(r.address))) {
          return { ok: false, error: "ssrf_blocked", text: "" };
        }
        pinnedAddress = recs[0].address;
        pinnedFamily = recs[0].family || (net.isIP(pinnedAddress) || 4);
      }
      const headers = { "Content-Type": "application/json" };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const bodyStr = JSON.stringify({
        model: model || "gpt-4o-mini",
        temperature: 0.1,
        messages: [
          { role: "system", content: "Translate the English reasoning text faithfully into concise Simplified Chinese. Preserve code tokens, file paths, and numbers verbatim. Output only the Chinese translation." },
          { role: "user", content: redacted },
        ],
      });
      let parsed;
      if (injectedFetch) {
        const resp = await injectedFetch(check.url, { method: "POST", headers, redirect: "error", signal: ctrl.signal, body: bodyStr });
        if (!resp || !resp.ok) return { ok: false, error: "translate_http_error", text: "" };
        parsed = await _readJsonCapped(resp, ctrl);
      } else {
        parsed = await _requestJsonPinned(check.url, { method: "POST", headers, body: bodyStr, timeoutMs: 15000, maxBytes: _MAX_TRANS_RESP_BYTES, pinnedAddress, pinnedFamily, signal: ctrl.signal });
      }
      if (!parsed.ok) return { ok: false, error: parsed.error, text: "" };
      outText = String(parsed.data?.choices?.[0]?.message?.content || "").trim();
    } else {
      const freeQuery = toWellFormedSafe(redacted.slice(0, 480).replace(/[\uD800-\uDBFF]$/, ""));
      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(freeQuery)}&langpair=en|zh-CN`;
      let parsed;
      if (injectedFetch) {
        const resp = await injectedFetch(url, { method: "GET", redirect: "error", signal: ctrl.signal });
        if (!resp || !resp.ok) return { ok: false, error: "translate_http_error", text: "" };
        parsed = await _readJsonCapped(resp, ctrl);
      } else {
        let recs = [];
        try {
          recs = await dns.lookup("api.mymemory.translated.net", { all: true, verbatim: true });
        } catch {
          return { ok: false, error: "translate_unavailable", text: "" };
        }
        if (!recs.length || recs.some((r) => _isBlockedIp(r.address))) {
          return { ok: false, error: "ssrf_blocked", text: "" };
        }
        parsed = await _requestJsonPinned(url, {
          method: "GET",
          headers: { Accept: "application/json" },
          timeoutMs: 15000,
          maxBytes: _MAX_TRANS_RESP_BYTES,
          pinnedAddress: recs[0].address,
          pinnedFamily: recs[0].family || (net.isIP(recs[0].address) || 4),
          signal: ctrl.signal,
        });
      }
      if (!parsed.ok) return { ok: false, error: parsed.error, text: "" };
      const data = parsed.data;
      const mmStatus = data?.responseStatus;
      if (mmStatus === undefined || mmStatus === null || mmStatus === "" || Number(mmStatus) !== 200) {
        return { ok: false, error: "translate_http_error", text: "" };
      }
      outText = String(data?.responseData?.translatedText || "").trim();
      if (/^(?:MYMEMORY WARNING|PLEASE SELECT TWO DISTINCT)/i.test(outText)) {
        return { ok: false, error: "translate_unavailable", text: "" };
      }
    }
    if (!outText) return { ok: false, error: "translate_unavailable", text: "" };
    if (!skipCache) _transCacheSet(cacheKey, outText);
    return { ok: true, text: outText, cached: false, provider };
  } catch (err) {
    if (err && err.name === "AbortError") return { ok: false, error: "translate_timeout", text: "" };
    return { ok: false, error: "translate_unavailable", text: "" };
  } finally {
    clearTimeout(timer);
  }
}

export async function activate(t3x) {
  const telemetryCache = new Map();
  const xrayCache = new Map();
  const inFlightTelemetry = new Map();
  const FORCE_TELEMETRY_TTL_MS = 500;
  let rootsCache = { at: 0, value: [] };
  let rootsInFlight = null;
  const dataDir =
    t3x && typeof t3x.dataDir === "string" && t3x.dataDir.trim()
      ? t3x.dataDir.trim()
      : path.join(os.homedir(), ".t3", "userdata", "t3x-server", "data", "t3-prism");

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
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!isLocalEnvironmentId(rawEnvId)) {
      return { ok: false, environmentId: rawEnvId, error: "remote_environment_unsupported", repos: [] };
    }
    const home = os.homedir();
    const agentsSkills = await countSkillDirs(path.join(home, ".agents", "skills"));
    const dshSkills = await countSkillDirs(path.join(home, ".dsh", "skills"));
    const workflows = await listWorkflows(path.join(home, ".t3", "workflows"));
    const mcp = await readMcpSummary(path.join(home, ".t3", "userdata", "settings.json"));

    const rawCallerRoots = Array.isArray(params?.roots) ? params.roots : [];
    const callerRoots = rawCallerRoots
      .map((r) => {
        if (typeof r === "string") return r;
        if (r && typeof r === "object") {
          if (!isLocalEnvironmentId(r.environmentId)) return "";
          return typeof r.workspaceRoot === "string" ? r.workspaceRoot : "";
        }
        return "";
      })
      .filter(Boolean);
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
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!rawId || rawId.length > 256) {
      return { ok: false, threadId: "", turns: [], historyPoints: [], summary: null };
    }
    if (!isLocalEnvironmentId(rawEnvId)) {
      return { ok: false, threadId: rawId, environmentId: rawEnvId, error: "remote_environment_unsupported", turns: [], historyPoints: [], summary: null };
    }
    const force = params?.force === true;
    const now = Date.now();
    const cached = telemetryCache.get(rawId);
    if (!force && cached && now - cached.at < TELEMETRY_TTL_MS) {
      return cached.value;
    }
    const existing = inFlightTelemetry.get(rawId);
    if (existing) {
      if (!force) {
        return existing.promise;
      }
      try {
        await existing.promise;
      } catch {}
      const cur = inFlightTelemetry.get(rawId);
      if (cur && cur.force && cur.startedAt >= now) {
        return cur.promise;
      }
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
        if (!force) {
          const stale = telemetryCache.get(rawId);
          if (stale && stale.value) return { ...stale.value, stale: true };
        }
        return value;
      })
      .finally(() => {
        const cur = inFlightTelemetry.get(rawId);
        if (cur && cur.promise === promise) inFlightTelemetry.delete(rawId);
      });
    inFlightTelemetry.set(rawId, { promise, startedAt, force });
    return promise;
  });

  t3x.handle("context-xray", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!rawId || rawId.length > 256) return { ok: false, threadId: "", xray: null };
    if (!isLocalEnvironmentId(rawEnvId)) return { ok: false, threadId: rawId, environmentId: rawEnvId, error: "remote_environment_unsupported", xray: null };
    const force = params?.force === true;
    const now = Date.now();
    const cached = xrayCache.get(rawId);
    const ttl = force ? FORCE_TELEMETRY_TTL_MS : TELEMETRY_TTL_MS;
    if (cached && now - cached.at < ttl) return cached.value;
    const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
    const insp = await readContextInspect(dbPath, rawId);
    if (!insp.ok) return { ok: false, threadId: rawId, error: insp.error || "inspect_failed" };
    const xray = buildContextXRay(insp.recentItems || [], insp.recentMessages || [], { aggRows: insp.aggRows || [] });
    const cleanMeta = insp.threadMeta
      ? { ...insp.threadMeta, ...(typeof insp.threadMeta.title === "string" ? { title: redactSecrets(insp.threadMeta.title) } : {}) }
      : null;
    const value = {
      ok: true,
      threadId: rawId,
      xray: { ...xray, base64SampledIncomplete: Boolean(insp.base64SampledIncomplete) },
      estimatedUsedTokens: xray.estimatedUsedTokens,
      compactionCount: insp.compactionCount || 0,
      threadMeta: cleanMeta,
    };
    if (xrayCache.has(rawId)) xrayCache.delete(rawId);
    xrayCache.set(rawId, { at: Date.now(), value });
    while (xrayCache.size > TELEMETRY_CACHE_MAX) {
      const oldestKey = xrayCache.keys().next().value;
      if (oldestKey === undefined) break;
      xrayCache.delete(oldestKey);
    }
    return value;
  });

  t3x.handle("build-capsule", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!rawId || rawId.length > 256) return { ok: false, threadId: "", capsule: null };
    if (!isLocalEnvironmentId(rawEnvId)) return { ok: false, threadId: rawId, environmentId: rawEnvId, error: "remote_environment_unsupported", capsule: null };
    const envId = "local";
    const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
    const insp = await readContextInspect(dbPath, rawId);
    if (!insp.ok) return { ok: false, threadId: rawId, error: insp.error || "inspect_failed" };
    const meta = insp.threadMeta
      ? { ...insp.threadMeta, ...(typeof insp.threadMeta.title === "string" ? { title: redactSecrets(insp.threadMeta.title) } : {}) }
      : null;
    const readOnly = params?.readOnly === true;
    const wsRoot = meta?.worktree_path || meta?.workspace_root || params?.workspaceRoot || "";
    const projectKey = resolveCanonicalProjectKey(wsRoot, params?.projectKey || "", meta?.project_id, rawId, envId);
    const git = wsRoot ? await inspectWorkspaceTruth(wsRoot) : { ok: false };
    if (git && git.ok && meta?.worktree_path) git.worktreePath = meta.worktree_path;
    const xray = { ...buildContextXRay(insp.recentItems || [], insp.recentMessages || [], { aggRows: insp.aggRows || [] }), base64SampledIncomplete: Boolean(insp.base64SampledIncomplete) };
    let ccrRefs = [];
    if (!readOnly) {
      try {
        ccrRefs = await harvestBulkyItemsToCcr(dataDir, rawId, projectKey, insp.recentItems || [], insp.ccrCandidates || []);
      } catch {}
    }
    const priorMemory = projectKey ? await readProjectMemory(dataDir, projectKey, wsRoot, envId).catch(() => null) : null;
    const capsule = buildMemoryCapsule({
      threadId: rawId,
      title: meta?.title || "",
      lang: params?.lang === "en" ? "en" : "zh",
      maxBudgetChars: Number(params?.maxBudgetChars) || 4800,
      firstUserMessage: insp.firstUserMsg || null,
      messages: insp.recentMessages || [],
      items: insp.recentItems || [],
      git,
      ccrRefs,
      priorMemory,
      smartDistill: params?.smartDistill === true,
      rawEstimatedTokens: xray.estimatedUsedTokens || xray.totalEstimatedTokens || 0,
    });
    const sourceCount = Number(capsule.effectiveSourceCount) || 0;
    let finalProjectKey = projectKey;
    let memorySaved = false;
    let memoryError = null;
    if (!readOnly && sourceCount > 0 && projectKey) {
      try {
        const memRes = await upsertProjectMemory(dataDir, {
          projectKey,
          environmentId: envId,
          workspaceRoot: wsRoot,
          goal: meta?.title || "",
          truth: Array.isArray(git?.statusLines) ? git.statusLines.slice(0, 10) : [],
          verified: Array.isArray(capsule.verified) ? capsule.verified : [],
          deadEnds: Array.isArray(capsule.deadEnds) ? capsule.deadEnds : [],
          deadEndSigs: capsule.deadEndSigs || {},
          resolvedCmds: Array.isArray(capsule.resolvedCmds) ? capsule.resolvedCmds : [],
          resolvedSigs: Array.isArray(capsule.resolvedSigs) ? capsule.resolvedSigs : [],
          todos: Array.isArray(capsule.todos) ? capsule.todos : [],
          lockedEntities: Array.isArray(capsule.lockedEntities) ? capsule.lockedEntities : [],
          refIds: ccrRefs.map((r) => r.refId),
          driver: params?.driver || "",
          model: params?.model || "",
          branch: git?.branch || meta?.branch || "",
          threadId: rawId,
        });
        if (!memRes || memRes.ok === false) {
          memoryError = memRes?.error || "memory_upsert_failed";
        } else {
          memorySaved = true;
          if (memRes.projectKey) finalProjectKey = sanitizeProjectKeyForOutput(memRes.projectKey, wsRoot, envId);
          if (finalProjectKey !== projectKey && ccrRefs.length > 0) {
            try { await reassignCcrRefProjectKey(dataDir, ccrRefs.map((r) => r.refId), finalProjectKey); } catch {}
          }
        }
      } catch (err) {
        memoryError = String(err?.code || err?.message || "memory_upsert_failed");
      }
    }
    let checkpoint = null;
    let checkpointError = null;
    if (!readOnly && params?.saveCheckpoint === true) {
      if (sourceCount === 0) {
        checkpointError = "empty_context";
      } else {
        try {
          checkpoint = await saveCheckpointRecord(
            dataDir,
            rawId,
            {
              reason: params?.reason || "snapshot",
              estimatedTokens: capsule.estimatedTokens,
              rawEstimatedTokens: capsule.rawEstimatedTokens,
              savedTokens: capsule.savedTokens,
              compressionRatioPct: capsule.compressionRatioPct,
              preview: capsule.markdown.slice(0, 180),
              markdown: capsule.markdown,
            },
            envId
          );
        } catch (err) {
          checkpointError = String(err?.code || err?.message || "save_failed");
        }
      }
    }
    return {
      ok: !memoryError,
      ...(memoryError ? { error: memoryError } : {}),
      threadId: rawId,
      projectKey: sanitizeProjectKeyForOutput(finalProjectKey, wsRoot, envId),
      capsule,
      xray,
      ccrRefs,
      threadMeta: meta,
      compactionCount: insp.compactionCount || 0,
      sourceCount,
      memorySaved,
      ...(memoryError ? { memoryError } : {}),
      checkpoint,
      ...(checkpointError ? { checkpointError } : {}),
    };
  });

  t3x.handle("pre-distill", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!rawId || rawId.length > 256) return { ok: false, threadId: "", error: "invalid_thread" };
    if (!isLocalEnvironmentId(rawEnvId)) return { ok: false, threadId: rawId, environmentId: rawEnvId, error: "remote_environment_unsupported" };
    const envId = "local";
    const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
    const insp = await readContextInspect(dbPath, rawId);
    if (!insp.ok) return { ok: false, threadId: rawId, error: insp.error || "inspect_failed" };
    const meta = insp.threadMeta
      ? { ...insp.threadMeta, ...(typeof insp.threadMeta.title === "string" ? { title: redactSecrets(insp.threadMeta.title) } : {}) }
      : null;
    const wsRoot = meta?.worktree_path || meta?.workspace_root || params?.workspaceRoot || "";
    const projectKey = resolveCanonicalProjectKey(wsRoot, params?.projectKey || "", meta?.project_id, rawId, envId);
    const git = wsRoot ? await inspectWorkspaceTruth(wsRoot) : { ok: false };
    if (git && git.ok && meta?.worktree_path) git.worktreePath = meta.worktree_path;
    let ccrRefs = [];
    try {
      ccrRefs = await harvestBulkyItemsToCcr(dataDir, rawId, projectKey, insp.recentItems || [], insp.ccrCandidates || []);
    } catch {}
    const xray = { ...buildContextXRay(insp.recentItems || [], insp.recentMessages || [], { aggRows: insp.aggRows || [] }), base64SampledIncomplete: Boolean(insp.base64SampledIncomplete) };
    const priorMemory = projectKey ? await readProjectMemory(dataDir, projectKey, wsRoot, envId).catch(() => null) : null;
    const capsule = buildMemoryCapsule({
      threadId: rawId,
      title: meta?.title || "",
      lang: params?.lang === "en" ? "en" : "zh",
      maxBudgetChars: Number(params?.maxBudgetChars) || 4800,
      firstUserMessage: insp.firstUserMsg || null,
      messages: insp.recentMessages || [],
      items: insp.recentItems || [],
      git,
      ccrRefs,
      priorMemory,
      smartDistill: params?.smartDistill === true,
      rawEstimatedTokens: xray.estimatedUsedTokens || xray.totalEstimatedTokens || 0,
    });
    const sourceCount = Number(capsule.effectiveSourceCount) || 0;
    let finalProjectKey = projectKey;
    let checkpointSaved = false;
    let memorySaved = false;
    let memoryError = null;
    if (sourceCount > 0) {
      try {
        const memRes = await upsertProjectMemory(dataDir, {
          projectKey,
          environmentId: envId,
          workspaceRoot: wsRoot,
          goal: meta?.title || "",
          truth: Array.isArray(git?.statusLines) ? git.statusLines.slice(0, 10) : [],
          verified: Array.isArray(capsule.verified) ? capsule.verified : [],
          deadEnds: Array.isArray(capsule.deadEnds) ? capsule.deadEnds : [],
          deadEndSigs: capsule.deadEndSigs || {},
          resolvedCmds: Array.isArray(capsule.resolvedCmds) ? capsule.resolvedCmds : [],
          resolvedSigs: Array.isArray(capsule.resolvedSigs) ? capsule.resolvedSigs : [],
          todos: Array.isArray(capsule.todos) ? capsule.todos : [],
          lockedEntities: Array.isArray(capsule.lockedEntities) ? capsule.lockedEntities : [],
          refIds: ccrRefs.map((r) => r.refId),
          driver: params?.driver || "",
          model: params?.model || "",
          branch: git?.branch || meta?.branch || "",
          threadId: rawId,
        });
        if (!memRes || memRes.ok === false) {
          memoryError = memRes?.error || "memory_upsert_failed";
        } else {
          memorySaved = true;
          if (memRes.projectKey) finalProjectKey = sanitizeProjectKeyForOutput(memRes.projectKey, wsRoot, envId);
          if (finalProjectKey !== projectKey && ccrRefs.length > 0) {
            try { await reassignCcrRefProjectKey(dataDir, ccrRefs.map((r) => r.refId), finalProjectKey); } catch {}
          }
        }
      } catch (err) {
        memoryError = String(err?.code || err?.message || "memory_upsert_failed");
      }
      try {
        await saveCheckpointRecord(
          dataDir,
          rawId,
          {
            reason: "pre-distill-70",
            estimatedTokens: capsule.estimatedTokens,
            rawEstimatedTokens: capsule.rawEstimatedTokens,
            savedTokens: capsule.savedTokens,
            compressionRatioPct: capsule.compressionRatioPct,
            preview: capsule.markdown.slice(0, 180),
            markdown: capsule.markdown,
          },
          envId
        );
        checkpointSaved = true;
      } catch {}
    }
    const safeFinalKey = sanitizeProjectKeyForOutput(finalProjectKey, wsRoot, envId);
    const stats = await readCcrStats(dataDir, safeFinalKey).catch(() => null);
    return {
      ok: !memoryError,
      ...(memoryError ? { error: memoryError } : {}),
      threadId: rawId,
      projectKey: safeFinalKey,
      ccrRefs,
      sourceCount,
      checkpointSaved,
      memorySaved,
      ...(memoryError ? { memoryError } : {}),
      stats,
      capsule,
    };
  });

  t3x.handle("local-env-id", async () => ({ ok: true, localEnvironmentId: readLocalMachineEnvId() }));

  t3x.handle("home-studio-stats", async (params) => {
    const rawEnvId = normalizeEnvId(params?.environmentId);
    if (!isLocalEnvironmentId(rawEnvId)) {
      return { ok: false, environmentId: rawEnvId, error: "remote_environment_unsupported", days: [], totals: null, streakDays: 0, peakHourStart: 20, peakHourEnd: 23, hasActivity: false, prismHub: { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0 } };
    }
    try {
      const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
      const projectId = typeof params?.projectId === "string" ? params.projectId.trim().slice(0, 128) : "";
      const workspaceRoot = typeof params?.workspaceRoot === "string" ? params.workspaceRoot.trim().slice(0, 2048) : "";
      const rawPk = typeof params?.projectKey === "string" ? redactSecrets(params.projectKey.trim()).slice(0, 128) : "";
      const projectKey =
        projectId || workspaceRoot || rawPk
          ? await resolveLocalProjectKeyForScope(dbPath, { projectId, workspaceRoot, projectKey: rawPk })
          : "";
      return await readHomeStudioStats(dataDir, { force: params?.force === true, projectId, projectKey });
    } catch {
      return { ok: false, dbStatus: "error", error: "home_stats_unavailable", days: [], days182: [], totals: null, streakDays: 0, peakHourStart: 20, peakHourEnd: 23, hasActivity: false, prismHub: { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0, ccrMissing: false } };
    }
  });

  t3x.handle("ccr-stats", async (params) => {
    try {
      return await readCcrStats(dataDir, String(params?.projectKey || ""));
    } catch {
      return { ok: false, error: "ccr_unavailable", projectKey: "", totalBlobs: 0, totalRawChars: 0, totalCrushedChars: 0, totalSavedChars: 0, totalSavedTokens: 0, filteredBlobs: 0, filteredSavedTokens: 0, projects: [], projectMemories: 0, recentRefs: [] };
    }
  });

  t3x.handle("ccr-search", async (params) => {
    try {
      return await retrieveCcrBlob(dataDir, params || {});
    } catch {
      return { ok: false, error: "ccr_unavailable", hits: [] };
    }
  });

  t3x.handle("ccr-prune", async (params) => {
    if (params && params.environmentId !== undefined && !isLocalEnvironmentId(params.environmentId)) {
      return { ok: false, error: "remote_environment_unsupported", deletedCount: 0, stats: null };
    }
    try {
      const wantsProjectScope = Boolean(
        params && (params.scope === "project" || (typeof params.projectId === "string" && params.projectId.trim()) || (typeof params.workspaceRoot === "string" && params.workspaceRoot.trim()))
      );
      let nextParams = params || {};
      if (wantsProjectScope) {
        const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
        const canonicalPk = await resolveLocalProjectKeyForScope(dbPath, {
          projectId: params?.projectId,
          workspaceRoot: params?.workspaceRoot,
          projectKey: params?.projectKey,
        });
        if (!canonicalPk) {
          return { ok: false, error: "missing_project_key", deletedCount: 0, stats: null };
        }
        nextParams = { ...nextParams, projectKey: canonicalPk };
      }
      homeStudioCache.clear();
      return await pruneCcrBlobs(dataDir, nextParams);
    } catch {
      return { ok: false, error: "ccr_unavailable", deletedCount: 0, stats: null };
    }
  });

  t3x.handle("project-memory", async (params) => {
    try {
      const rawTid = typeof params?.threadId === "string" ? params.threadId.trim() : "";
      const envId = isLocalEnvironmentId(params?.environmentId) ? "local" : normalizeEnvId(params?.environmentId);
      let wsRoot = String(params?.workspaceRoot || "").trim();
      let authWs = "";
      if (envId === "local" && rawTid && rawTid.length <= 256) {
        try {
          const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
          const metaRes = await runSqliteWorkerWithRetry({ kind: "thread-meta", dbPath, threadId: rawTid, contextQueries: CONTEXT_QUERIES });
          const dbWs = metaRes?.threadMeta?.worktree_path || metaRes?.threadMeta?.workspace_root || "";
          if (dbWs) {
            authWs = String(dbWs).trim();
            wsRoot = authWs;
          }
        } catch {}
      }
      const pk = authWs
        ? makeScopedProjectKey(authWs, "", "", envId)
        : redactSecrets(String(params?.projectKey || (wsRoot ? makeScopedProjectKey(wsRoot, "", "", envId) : "")).trim()).slice(0, 128);
      if (!pk && !wsRoot) return { ok: true, projectKey: "", memory: null, authoritativeWorkspaceRoot: "" };
      const res = await readProjectMemory(dataDir, pk, wsRoot, envId);
      return { ...res, authoritativeWorkspaceRoot: authWs };
    } catch {
      return { ok: false, error: "project_memory_unavailable", projectKey: "", memory: null, authoritativeWorkspaceRoot: "" };
    }
  });

  t3x.handle("project-memory-mutate", async (params) => {
    try {
      const rawTid = typeof params?.threadId === "string" ? params.threadId.trim() : "";
      const envId = isLocalEnvironmentId(params?.environmentId) ? "local" : normalizeEnvId(params?.environmentId);
      let wsRoot = String(params?.workspaceRoot || "").trim();
      let authWs = "";
      if (envId === "local" && rawTid && rawTid.length <= 256) {
        try {
          const dbPath = path.join(os.homedir(), ".t3", "userdata", "statev2.sqlite");
          const metaRes = await runSqliteWorkerWithRetry({ kind: "thread-meta", dbPath, threadId: rawTid, contextQueries: CONTEXT_QUERIES });
          const dbWs = metaRes?.threadMeta?.worktree_path || metaRes?.threadMeta?.workspace_root || "";
          if (dbWs) {
            authWs = String(dbWs).trim();
            wsRoot = authWs;
          }
        } catch {}
      }
      const pk = authWs
        ? makeScopedProjectKey(authWs, "", "", envId)
        : redactSecrets(String(params?.projectKey || (wsRoot ? makeScopedProjectKey(wsRoot, "", "", envId) : "")).trim()).slice(0, 128);
      if (!pk && !wsRoot) return { ok: false, error: "missing_project_key", projectKey: "", memory: null };
      homeStudioCache.clear();
      const res = await mutateProjectMemory(dataDir, {
        action: params?.action,
        field: params?.field,
        value: params?.value,
        projectKey: pk,
        workspaceRoot: wsRoot,
        environmentId: envId,
      });
      return { ...res, authoritativeWorkspaceRoot: authWs };
    } catch {
      return { ok: false, error: "project_memory_mutate_failed", projectKey: "", memory: null };
    }
  });

  t3x.handle("translate-thought", async (params) => {
    try {
      return await translateThoughtText(params || {});
    } catch {
      return { ok: false, error: "translate_unavailable", text: "" };
    }
  });

  t3x.handle("translate-thought-test", async (params) => {
    try {
      return await translateThoughtText({
        ...(params || {}),
        text: "Thinking through the layout and verifying zero regressions.",
        skipCache: true,
      });
    } catch {
      return { ok: false, error: "translate_unavailable", text: "" };
    }
  });

  t3x.handle("mcp-config-snippet", async (params) => buildMcpConfigSnippet(dataDir, params?.profile === "full" ? "full" : "minimal"));

  t3x.handle("list-checkpoints", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    const envId = isLocalEnvironmentId(params?.environmentId) ? "local" : normalizeEnvId(params?.environmentId);
    if (!rawId || rawId.length > 256) return { ok: false, threadId: "", checkpoints: [] };
    const checkpoints = await listCheckpointRecords(dataDir, rawId, envId);
    return { ok: true, threadId: rawId, environmentId: envId, checkpoints };
  });

  t3x.handle("delete-checkpoint", async (params) => {
    const rawId = typeof params?.threadId === "string" ? params.threadId.trim() : "";
    const envId = isLocalEnvironmentId(params?.environmentId) ? "local" : normalizeEnvId(params?.environmentId);
    const cid = typeof params?.checkpointId === "string" ? params.checkpointId.trim() : "";
    if (!rawId || rawId.length > 256) return { ok: false, threadId: "", checkpoints: [] };
    const res = await deleteCheckpointRecord(dataDir, rawId, cid, envId);
    return { ...res, threadId: rawId, environmentId: envId };
  });

  t3x.handle("ping", async () => ({ ok: true, version: PLUGIN_VERSION, platform: process.platform }));

  return () => {
    terminateSqliteWorker();
    homeStudioCache.clear();
    telemetryCache.clear();
    xrayCache.clear();
    inFlightTelemetry.clear();
    rootsInFlight = null;
  };
}

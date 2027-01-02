// MIT License — Prism Context Engine v0.22.4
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

export const CONTEXT_ENGINE_VERSION = "0.22.4";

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

export function redactSecrets(text) {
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

export function estimateTokensFromText(text) {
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

export function estimateTokensFromBytes(chars, bytes) {
  const c = Math.max(0, Number(chars) || 0);
  const b = Math.max(c, Number(bytes) || c);
  if (c === 0 && b === 0) return 0;
  const cjk = Math.max(0, Math.min(c, Math.round((b - c) / 2)));
  const ascii = Math.max(0, c - cjk);
  return Math.ceil(cjk * 1.15 + ascii / 3.6);
}

const LOCKED_PATH_TOKEN_RE = /^(?:[A-Za-z]:\\|\/)?[A-Za-z0-9_./\\-]{1,140}\.(?:mjs|js|cjs|ts|tsx|py|css|json|md|sqlite|yml|yaml|txt|cfg|rs|go)(?::\d{1,6}(?:[-:]\d{1,6})?)?$/;
const LOCKED_VALUE_RE = /(?:[\$€£¥][ \t]?\d{1,12}(?:,\d{3}){0,4}(?:\.\d{1,6})?|(?<![\d.])\d{1,12}(?:,\d{3}){0,4}(?:\.\d{1,6})?[ \t]?(?:%|₫|(?:USD|CNY|RMB|ms|tok\/s|MB|KB|GB)\b)|\bexit(?:[ \t]+code)?[ \t]*[:=]?[ \t]*[1-9]\d{0,5}\b)/gi;

export function extractLockedEntities(text, maxItems = 14) {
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

export function stripBase64DataUris(text) {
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

export function smartCrushText(text, opts = {}) {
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

export function outlineSourceCode(source, filePath = "", opts = {}) {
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

export function pruneCommandOutput(text, maxChars = 1200) {
  return smartCrushText(text, { maxChars }).text;
}

export function dedupeToolCalls(items) {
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

export function buildContextXRay(items, messages, opts = {}) {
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

export function resolveEngineCompactionStrategy(opts = {}) {
  const driverRaw = String(opts.driver || "").trim().toLowerCase();
  const modelRaw = String(opts.model || "").trim().toLowerCase();
  const compactionCount = Math.max(0, Number(opts.compactionCount) || 0);
  const unsupported = Boolean(opts.unsupported);
  const preferHandoff = Boolean(opts.preferHandoff);
  const hasHostAutoCompact =
    Boolean(opts.hasHostAutoCompact) ||
    /^claude(?:[-_]?agent|[-_]?code)?$/i.test(driverRaw) ||
    driverRaw === "opencode" ||
    driverRaw === "opencode2" ||
    driverRaw === "pi" ||
    /(?:^|[-_/])(?:claude|sonnet|opus|haiku)\b/i.test(modelRaw);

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
  if (hasHostAutoCompact && driverRaw !== "antigravity" && driverRaw !== "acpregistry" && driverRaw !== "dsh-acp") {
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

export function nextHandoffTitle(rawTitle, lang = "zh") {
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

export function buildMemoryCapsule(input = {}) {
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

"""Playwright headless Chromium WebGL2 E2E & 2x screenshot suite for T3 Prism v0.12.0."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "screenshots"
CJK_RE = re.compile(r"[\u4e00-\u9fff]")

HARNESS_HTML = r"""<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>T3 Prism v0.12.0 Harness</title>
<style>
  :root {
    --background: #f6f4ef;
    --card: #ffffff;
    --popover: #faf8f4;
    --muted: rgba(24, 22, 18, 0.045);
    --foreground: #181715;
    --muted-foreground: #767168;
    --border: rgba(24, 22, 18, 0.10);
  }
  .dark {
    --background: #0d0e11;
    --card: #141519;
    --popover: #16171c;
    --muted: rgba(255, 255, 255, 0.055);
    --foreground: #f2f3f5;
    --muted-foreground: #8a909b;
    --border: rgba(255, 255, 255, 0.085);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    background: var(--background);
    color: var(--foreground);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: flex-start;
    padding: 56px 36px 38px;
  }
  .mock-header {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    height: 40px;
    padding: 0 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: var(--card);
    border-bottom: 1px solid var(--border);
    z-index: 50;
  }
  .mock-header-title {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--foreground);
  }
  #slot-chat-header {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .mock-shell {
    width: min(640px, calc(100vw - 72px));
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .mock-user-msg {
    align-self: flex-end;
    max-width: 78%;
    padding: 8px 13px;
    border-radius: 13px;
    background: var(--card);
    border: 1px solid var(--border);
    font-size: 12.5px;
    line-height: 1.45;
  }
  .mock-assistant-text {
    font-size: 12.5px;
    line-height: 1.55;
    color: var(--foreground);
    opacity: 0.92;
  }
  .mock-codeblock {
    border-radius: 10px;
    background: var(--muted);
    border: 1px solid var(--border);
    overflow: hidden;
    font-size: 11px;
  }
  .mock-codeblock pre {
    margin: 0;
    padding: 8px 10px;
    overflow-x: auto;
    font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    line-height: 1.38;
  }
  .mock-msg {
    align-self: flex-end;
    max-width: 78%;
    padding: 8px 13px;
    border-radius: 13px;
    background: var(--card);
    border: 1px solid var(--border);
    font-size: 12.5px;
    line-height: 1.45;
  }
  .mock-composer {
    border-radius: 16px;
    background: var(--card);
    border: 1px solid var(--border);
    padding: 12px 12px 8px;
    box-shadow: 0 8px 28px rgba(15, 23, 42, 0.07);
  }
  .dark .mock-composer { box-shadow: 0 10px 34px rgba(0, 0, 0, 0.38); }
  .mock-textarea {
    width: 100%;
    border: 0;
    outline: none;
    background: transparent;
    color: var(--foreground);
    font: inherit;
    font-size: 13.5px;
    resize: none;
    min-height: 44px;
  }
  .mock-toolbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 8px;
    border-top: 1px solid var(--border);
  }
  .mock-left { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--muted-foreground); }
  .mock-chip {
    padding: 3px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--muted);
    font-size: 11.5px;
    color: var(--foreground);
  }
  .mock-right { display: flex; align-items: center; gap: 6px; }
  .mock-send {
    width: 28px;
    height: 28px;
    border-radius: 999px;
    border: 0;
    background: var(--foreground);
    color: var(--background);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
  }
  #slot-banner:empty { display: none; }
  .mock-effort-pop {
    position: fixed;
    left: 36px;
    top: 76px;
    z-index: 40;
    padding: 12px 16px;
    border-radius: 14px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
    display: none;
  }
  .mock-effort-pop.is-open { display: block; }
  .mock-effort-hd {
    font-size: 11px;
    font-weight: 600;
    color: var(--muted-foreground);
    margin-bottom: 6px;
  }
</style>
</head>
<body>
  <header class="mock-header" data-testid="chat-header">
    <span class="mock-header-title">T3 Prism v0.12.0 Session</span>
    <div id="slot-chat-header"></div>
  </header>
  <aside id="effort-pop" class="mock-effort-pop" aria-label="Effort popover">
    <div class="mock-effort-hd">Reasoning Effort</div>
    <div id="slot-effort"></div>
  </aside>
  <div class="mock-shell">
    <div class="mock-user-msg" data-message-role="user">帮我检查 WebGL2 玻璃试管的焦散投影与动态刻度</div>
    <div class="mock-assistant-text" data-message-role="assistant">已完成 SDF 双层厚壁玻璃着色器、底面焦散投影和 5 阶墨水渐显，并保留与额度面板的完全隔离。</div>
    <div class="mock-codeblock"><pre>export function createOpticalPass(gl) {
  const quad = [-1, -1, 1, -1, -1, 1, 1, 1];
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(quad), gl.STATIC_DRAW);
  const meta = {
    version: "0.12.0",
    caustics: true,
    dispersionRim: true,
    innerLipBevel: true,
    dynamicTicks: true,
    draftRing: true,
    sliceReticle: true,
    idleSleep: true,
    dithering: "tpdf",
    fallback: "canvas2d",
    independentFromQuota: true,
  };
  return { vbo, meta, draw: () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) };
}</pre></div>
    <div class="mock-user-msg" data-message-role="user">右侧抽屉拖拽宽度和轮次导航条也一起验证下</div>
    <div id="scenario-note" class="mock-user-msg" data-message-role="user">确认 TTFT/TPS、划词浮条与双层棱镜光边双态正常</div>
    <div id="slot-banner"></div>
    <div class="mock-composer" data-chat-composer-main-surface="true">
      <textarea id="composer-input" class="mock-textarea" placeholder="给当前会话发消息…">帮我核对这次 WebGL2 宝石玻璃试管、底面焦散、TTFT/TPS 仪表、双层棱镜光边、丝滑光标与右侧抽屉的明暗表现。</textarea>
      <div class="mock-toolbar">
        <div class="mock-left">
          <span class="mock-chip">Gemini 4 Neon</span>
          <span class="mock-chip">High</span>
        </div>
        <div class="mock-right">
          <div id="slot-toolbar" style="display:inline-flex;align-items:center;gap:4px;"></div>
          <button id="send-btn" class="mock-send" type="button" aria-label="Send">↑</button>
        </div>
      </div>
    </div>
  </div>
  <div id="slot-overlay" style="display:none"></div>
  <div id="slot-app"></div>
  <div id="slot-settings" style="display:none"></div>
  <script>
    (function () {
      const FRAG = Symbol("Fragment");
      let activeComp = null;
      let renderScheduled = false;
      const rootStates = new Map();
      let visitedCompKeys = new Set();

      const SVG_TAGS = new Set(["svg", "polygon", "polyline", "line", "path", "circle", "rect", "g", "text"]);
      const ATTR_MAP = {
        strokeWidth: "stroke-width",
        strokeLinecap: "stroke-linecap",
        strokeLinejoin: "stroke-linejoin",
        strokeOpacity: "stroke-opacity",
        strokeDasharray: "stroke-dasharray",
        fillOpacity: "fill-opacity",
        fontSize: "font-size",
        preserveAspectRatio: "preserveAspectRatio",
        viewBox: "viewBox",
      };

      function createElement(type, props, ...children) {
        const flat = [];
        const push = (c) => {
          if (Array.isArray(c)) c.forEach(push);
          else if (c !== null && c !== undefined && c !== false && c !== true) flat.push(c);
        };
        children.forEach(push);
        return { type, props: props || {}, children: flat };
      }

      class Component {}
      const pendingEffects = [];
      function makeInstance(key) {
        if (!rootStates.has(key)) rootStates.set(key, { hooks: [] });
        return rootStates.get(key);
      }

      function expandToNodes(vnode, keyPath, out) {
        if (vnode === null || vnode === undefined || vnode === false || vnode === true) return;
        if (typeof vnode === "string" || typeof vnode === "number") {
          out.push({ kind: "text", text: String(vnode) });
          return;
        }
        if (vnode.type === FRAG) {
          vnode.children.forEach((c, i) => expandToNodes(c, keyPath + "/f" + i, out));
          return;
        }
        if (typeof vnode.type === "function") {
          const compKey = keyPath + ":" + (vnode.props && vnode.props.key != null ? vnode.props.key : "") + ":" + (vnode.type.name || "fn");
          visitedCompKeys.add(compKey);
          const inst = makeInstance(compKey);
          const prevComp = activeComp;
          activeComp = { inst, idx: 0, key: compKey };
          const rendered = vnode.type({ ...vnode.props, children: vnode.children });
          activeComp = prevComp;
          expandToNodes(rendered, compKey, out);
          return;
        }
        out.push({ kind: "el", vnode, keyPath });
      }

      function evNameOf(k) {
        const lower = k.slice(2).toLowerCase();
        return lower === "doubleclick" ? "dblclick" : lower;
      }

      function applyProps(el, nextProps, isSvg) {
        const prevProps = el.__t3pProps || {};
        const evMap = el.__t3pEv || (el.__t3pEv = {});
        for (const [k, oldV] of Object.entries(prevProps)) {
          if (k === "key" || k === "children" || k === "ref") continue;
          const hasNext = Object.prototype.hasOwnProperty.call(nextProps, k) && nextProps[k] !== undefined && nextProps[k] !== null && nextProps[k] !== false;
          if (k.startsWith("on")) {
            if (!hasNext && evMap[k]) {
              const targetEv = evNameOf(k) === "change" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") ? "input" : evNameOf(k);
              el.removeEventListener(targetEv, evMap[k]);
              delete evMap[k];
            }
          } else if (k === "className") {
            if (!hasNext) { if (isSvg) el.removeAttribute("class"); else el.className = ""; }
          } else if (k === "style" && oldV && typeof oldV === "object") {
            const nextStyle = nextProps.style || {};
            for (const sk of Object.keys(oldV)) {
              if (!Object.prototype.hasOwnProperty.call(nextStyle, sk) || nextStyle[sk] == null) {
                if (sk.startsWith("--")) el.style.removeProperty(sk); else el.style[sk] = "";
              }
            }
          } else if (k === "disabled" || k === "checked") {
            if (!hasNext) el[k] = false;
          } else if (k === "value" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
            if (!hasNext) el.value = "";
          } else if (!hasNext) {
            el.removeAttribute(ATTR_MAP[k] || k);
          }
        }
        for (const [k, v] of Object.entries(nextProps)) {
          if (k === "key" || k === "children" || v === undefined || v === null || v === false) continue;
          if (k === "ref") {
            if (typeof v === "function") v(el); else if (v && typeof v === "object") v.current = el;
          } else if (k === "className") {
            const s = String(v);
            if (isSvg) { if (el.getAttribute("class") !== s) el.setAttribute("class", s); }
            else if (el.className !== s) el.className = s;
          } else if (k === "style" && typeof v === "object") {
            for (const [sk, sv] of Object.entries(v)) {
              if (sv !== undefined && sv !== null) {
                if (sk.startsWith("--")) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv;
              }
            }
          } else if (k.startsWith("on") && typeof v === "function") {
            const baseEv = evNameOf(k);
            const targetEv = baseEv === "change" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA") ? "input" : baseEv;
            if (!evMap[k]) {
              const handler = (ev) => {
                const fn = el.__t3pHandlers && el.__t3pHandlers[k];
                if (typeof fn === "function") fn(ev);
              };
              evMap[k] = handler;
              el.addEventListener(targetEv, handler);
            }
            if (!el.__t3pHandlers) el.__t3pHandlers = {};
            el.__t3pHandlers[k] = v;
          } else if (k === "value" && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) {
            const sv = String(v);
            if (el.value !== sv) el.value = sv;
          } else if (k === "disabled" || k === "checked") {
            el[k] = Boolean(v);
          } else {
            const attrName = ATTR_MAP[k] || k;
            const attrVal = v === true ? "" : String(v);
            if (el.getAttribute(attrName) !== attrVal) el.setAttribute(attrName, attrVal);
          }
        }
        el.__t3pProps = { ...nextProps };
      }

      function createDomFromSpec(spec) {
        if (spec.kind === "text") return document.createTextNode(spec.text);
        const tag = spec.vnode.type;
        const isSvg = SVG_TAGS.has(tag);
        const el = isSvg ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
        applyProps(el, spec.vnode.props || {}, isSvg);
        const kids = [];
        spec.vnode.children.forEach((c, i) => expandToNodes(c, spec.keyPath + "/" + i + (c && c.props && c.props.key != null ? "@" + c.props.key : ""), kids));
        kids.forEach((k) => el.appendChild(createDomFromSpec(k)));
        return el;
      }

      function patchChildren(parent, specs) {
        const len = specs.length;
        for (let i = 0; i < len; i++) {
          const spec = specs[i];
          const cur = parent.childNodes[i];
          if (!cur) { parent.appendChild(createDomFromSpec(spec)); continue; }
          if (spec.kind === "text") {
            if (cur.nodeType === 3) { if (cur.nodeValue !== spec.text) cur.nodeValue = spec.text; }
            else parent.replaceChild(document.createTextNode(spec.text), cur);
            continue;
          }
          const tag = spec.vnode.type;
          const isSvg = SVG_TAGS.has(tag);
          const sameTag = cur.nodeType === 1 && cur.localName === tag.toLowerCase() && (isSvg ? cur.namespaceURI === "http://www.w3.org/2000/svg" : cur.namespaceURI !== "http://www.w3.org/2000/svg");
          if (!sameTag) { parent.replaceChild(createDomFromSpec(spec), cur); continue; }
          applyProps(cur, spec.vnode.props || {}, isSvg);
          const kids = [];
          spec.vnode.children.forEach((c, j) => expandToNodes(c, spec.keyPath + "/" + j + (c && c.props && c.props.key != null ? "@" + c.props.key : ""), kids));
          patchChildren(cur, kids);
        }
        while (parent.childNodes.length > len) parent.removeChild(parent.lastChild);
      }

      function depsEqual(a, b) {
        if (!a || !b || a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
        return true;
      }

      const React = {
        Fragment: FRAG,
        Component,
        createElement,
        useRef(init) {
          const c = activeComp;
          const idx = c.idx++;
          if (!(idx in c.inst.hooks)) c.inst.hooks[idx] = { current: init };
          return c.inst.hooks[idx];
        },
        useState(init) {
          const c = activeComp;
          const idx = c.idx++;
          if (!(idx in c.inst.hooks)) c.inst.hooks[idx] = { val: typeof init === "function" ? init() : init };
          const slot = c.inst.hooks[idx];
          const setState = (next) => {
            const val = typeof next === "function" ? next(slot.val) : next;
            if (!Object.is(slot.val, val)) { slot.val = val; scheduleRender(); }
          };
          return [slot.val, setState];
        },
        useMemo(fn, deps) {
          const c = activeComp;
          const idx = c.idx++;
          const prev = c.inst.hooks[idx];
          if (!prev || !depsEqual(prev.deps, deps)) c.inst.hooks[idx] = { deps, val: fn() };
          return c.inst.hooks[idx].val;
        },
        useCallback(fn, deps) { return React.useMemo(() => fn, deps); },
        useEffect(fn, deps) {
          const c = activeComp;
          const idx = c.idx++;
          const prev = c.inst.hooks[idx];
          if (!prev || !deps || !depsEqual(prev.deps, deps)) pendingEffects.push({ inst: c.inst, idx, fn, deps });
        },
      };

      const slots = { "chat.overlay": [], "chat.header": [], "composer.toolbar": [], "composer.banner": [], "composer.effort": [], app: [] };
      let effortVisible = false;
      let effortIdx = 1;
      const effortSteps = [
        { id: "low", label: "低", description: "快速响应" },
        { id: "medium", label: "中", isDefault: true, description: "平衡推理" },
        { id: "high", label: "高", description: "深度思考" },
        { id: "xhigh", label: "极高", description: "最大算力" },
      ];
      window.__t3pEffortIdx = effortIdx;
      let settingsComp = null;
      const commands = {};
      const store = new Map();
      const storeSubs = new Map();
      let lang = "zh";
      const langSubs = new Set();
      let activeChat = {
        threadKey: "local:th-1",
        threadId: "th-1",
        environmentId: "local",
        projectId: "proj-1",
        model: "gemini-4-neon",
        driver: "antigravity",
        working: false,
        compacting: false,
        awaiting: null,
        error: null,
        context: {
          usedTokens: 96000,
          maxTokens: 200000,
          autoCompactThreshold: 170000,
          inputTokens: 82000,
          cachedInputTokens: 67240,
          outputTokens: 13800,
        },
      };

      const mockThreads = [
        { environmentId: "local", threadId: "th-2", projectId: "proj-1", title: "Review release notes before tag", status: "waiting", awaiting: true, model: "gpt-5", updatedAt: "2026-12-29T14:55:00Z" },
        { environmentId: "local", threadId: "th-1", projectId: "proj-1", title: "T3 Prism v0.2.0 hydrodynamics", status: "running", working: true, model: "gemini-4-neon", updatedAt: "2026-12-29T14:58:00Z" },
        { environmentId: "local", threadId: "th-3", projectId: "proj-2", title: "Idle documentation cleanup", status: "idle", model: "deepseek-v4.1-flash", updatedAt: "2026-12-29T12:00:00Z" },
      ];
      const mockProjects = [
        { environmentId: "local", projectId: "proj-1", title: "T3 Workspace" },
        { environmentId: "local", projectId: "proj-2", title: "Docs" },
      ];
      const mockSnapshot = {
        checkedAt: "2026-12-29T15:20:00.000Z",
        platform: "win32",
        skills: { agents: { count: 3, names: ["ui-polish", "token-saver", "sqlite-readonly"] }, dsh: { count: 1, names: ["t3-dsh-bridge"] }, total: 4 },
        workflows: { count: 2, files: ["daily-audit.ts", "release-check.ts"] },
        mcp: { count: 2, enabledCount: 2, servers: [{ name: "context7", enabled: true }, { name: "sqlite_readonly", enabled: true }] },
        repos: [
          { name: "t3code-prism", root: "/w/t3code-prism", branch: "main", dirtyCount: 0, untrackedCount: 0, ahead: 1, behind: 0, ok: true },
          { name: "dsh-ui-claude", root: "/w/dsh-ui-claude", branch: "main", dirtyCount: 2, untrackedCount: 1, ahead: 0, behind: 0, ok: true },
        ],
      };

      const mockTelemetry = {
        ok: true,
        threadId: "th-ag",
        turns: [
          { ordinal: 1, model: "gemini-pro-orchestrator-neon", inputTokens: 906906, cachedInputTokens: 450972, cacheHitPct: 50, outTokens: 2287, genSec: 10.88, tps: 210.2, ttftSec: 2.1, toolItems: 0, windowUsedTokens: 210000, windowMaxTokens: 1048576, singleReplyOutTokens: 2287, completedAtMs: 1798619900000 },
          { ordinal: 2, model: "gemini-flash-worker-agy", inputTokens: 8401451, cachedInputTokens: 8065392, cacheHitPct: 96, outTokens: 1850, genSec: 15.2, tps: 121.7, ttftSec: null, toolItems: 21, windowUsedTokens: 475000, windowMaxTokens: 1048576, singleReplyOutTokens: 1850, completedAtMs: 1798620600000 },
        ],
        historyPoints: [
          { tokens: 165000, at: 1798619200000 },
          { tokens: 210000, at: 1798619900000 },
          { tokens: 475000, at: 1798620600000 },
        ],
        summary: {
          latestOrdinal: 2,
          latestCacheHitPct: 96,
          latestSingleReplyOutTokens: 1850,
          latestModel: "gemini-flash-worker-agy",
          hasExactWindowUsage: false,
        },
      };

      const host = {
        id: "t3-prism",
        React,
        h: createElement,
        lang: () => lang,
        useLang: () => {
          const [, tick] = React.useState(0);
          React.useEffect(() => {
            const fn = () => tick((n) => n + 1);
            langSubs.add(fn);
            return () => langSubs.delete(fn);
          }, []);
          return lang;
        },
        t: (zh, en) => (lang === "en" ? en : zh),
        register(slot, Comp) {
          if (!slots[slot]) slots[slot] = [];
          slots[slot].push(Comp);
          scheduleRender();
          return () => {
            const idx = slots[slot].indexOf(Comp);
            if (idx >= 0) {
              slots[slot].splice(idx, 1);
              scheduleRender();
            }
          };
        },
        commands: { register(cmd) { commands[cmd.id] = cmd; } },
        settings(Comp) { settingsComp = Comp; },
        storage: {
          get: (k, fb) => (store.has(k) ? store.get(k) : fb),
          set: (k, v) => { store.set(k, v); (storeSubs.get(k) || []).forEach((fn) => fn(v)); return Promise.resolve(); },
          subscribe: (k, fn) => { if (!storeSubs.has(k)) storeSubs.set(k, []); storeSubs.get(k).push(fn); return () => {}; },
        },
        composer: {
          getText: () => document.getElementById("composer-input").value,
          setText: (t) => { document.getElementById("composer-input").value = String(t); return true; },
          insert: (t) => { const el = document.getElementById("composer-input"); el.value = el.value ? el.value + "\n" + String(t) : String(t); return true; },
          focus: () => document.getElementById("composer-input").focus(),
        },
        agent: {
          useThreads: () => mockThreads,
          useProjects: () => mockProjects,
          open: (ref) => { window.__t3pOpened = ref; },
        },
        dom: {
          composer: () => document.querySelector(".mock-composer"),
        },
        server: {
          call: async (name) =>
            name === "ping"
              ? { ok: true, version: "0.12.0", platform: "win32" }
              : name === "thread-telemetry"
              ? mockTelemetry
              : mockSnapshot,
        },
      };

      function mountSlot(id, list, props) {
        const el = document.getElementById(id);
        if (!el) return;
        const specs = [];
        list.forEach((Comp, idx) => expandToNodes(createElement(Comp, props), id + "#" + idx, specs));
        patchChildren(el, specs);
      }

      function flushRender() {
        renderScheduled = false;
        pendingEffects.length = 0;
        visitedCompKeys = new Set();
        mountSlot("slot-overlay", slots["chat.overlay"], activeChat);
        mountSlot("slot-chat-header", slots["chat.header"], {});
        mountSlot("slot-toolbar", slots["composer.toolbar"], {});
        mountSlot("slot-banner", slots["composer.banner"], {});
        mountSlot("slot-effort", effortVisible ? slots["composer.effort"] : [], {
          label: "推理强度",
          steps: effortSteps,
          activeIndex: effortIdx,
          disabled: false,
          select: (i) => { effortIdx = i; window.__t3pEffortIdx = i; scheduleRender(); },
        });
        mountSlot("slot-app", slots.app, {});
        if (settingsComp && document.getElementById("slot-settings").style.display !== "none") {
          mountSlot("slot-settings", [settingsComp], {});
        }
        for (const [k, inst] of [...rootStates.entries()]) {
          if (!visitedCompKeys.has(k)) {
            for (const hk of inst.hooks) { if (hk && typeof hk.cleanup === "function") { try { hk.cleanup(); } catch {} } }
            rootStates.delete(k);
          }
        }
        const runList = pendingEffects.splice(0);
        for (const ef of runList) {
          const prev = ef.inst.hooks[ef.idx];
          if (prev && typeof prev.cleanup === "function") { try { prev.cleanup(); } catch {} }
          const cleanup = ef.fn();
          ef.inst.hooks[ef.idx] = { deps: ef.deps, cleanup: typeof cleanup === "function" ? cleanup : null };
        }
      }

      function scheduleRender() {
        if (renderScheduled) return;
        renderScheduled = true;
        queueMicrotask(flushRender);
      }

      window.__t3pTest = {
        host,
        commands,
        setLang(next) { lang = next; langSubs.forEach((f) => f()); scheduleRender(); },
        setChat(patch) { activeChat = { ...activeChat, ...patch }; scheduleRender(); },
        setDark(on) { document.documentElement.classList.toggle("dark", Boolean(on)); scheduleRender(); },
        showSettings(on) { document.getElementById("slot-settings").style.display = on ? "block" : "none"; scheduleRender(); },
        showEffort(on) {
          effortVisible = Boolean(on);
          document.getElementById("effort-pop").classList.toggle("is-open", effortVisible);
          scheduleRender();
        },
        flush: flushRender,
      };
    })();
  </script>
</body>
</html>
"""

STATES_HTML = r"""<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<title>T3 Prism States</title>
<style>
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 20px;
    background: #ece9e1;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .row {
    display: flex;
    gap: 16px;
    align-items: center;
    padding: 18px 22px;
    border-radius: 16px;
    background: #faf8f4;
    border: 1px solid rgba(24, 22, 18, 0.09);
  }
  .row.dark {
    background: #121316;
    border-color: rgba(255, 255, 255, 0.09);
    color: #f2f3f5;
  }
  .row-tag {
    width: 68px;
    font-size: 12px;
    font-weight: 600;
    color: #767168;
  }
  .row.dark .row-tag { color: #8a909b; }
  .cell {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 5px;
    width: 118px;
    padding: 8px 4px 6px;
    border-radius: 12px;
    background: radial-gradient(72% 58% at 50% 60%, var(--cell-glow, rgba(59, 130, 246, 0.14)) 0%, transparent 74%), #f1eee7;
    border: 1px solid rgba(24, 22, 18, 0.07);
  }
  .row.dark .cell {
    background: radial-gradient(72% 58% at 50% 60%, var(--cell-glow, rgba(59, 130, 246, 0.22)) 0%, transparent 74%), #0c0d10;
    border-color: rgba(255, 255, 255, 0.07);
  }
  .cell[data-t3p-tone="standby"] { --cell-glow: rgba(148, 163, 184, 0.08); }
  .cell[data-t3p-tone="cobalt"] { --cell-glow: rgba(37, 99, 235, 0.14); }
  .cell[data-t3p-tone="platinum"] { --cell-glow: rgba(13, 148, 136, 0.14); }
  .cell[data-t3p-tone="amber"] { --cell-glow: rgba(217, 119, 6, 0.14); }
  .cell[data-t3p-tone="indigo"] { --cell-glow: rgba(79, 70, 229, 0.14); }
  .row.dark .cell[data-t3p-tone="standby"] { --cell-glow: rgba(161, 161, 170, 0.08); }
  .row.dark .cell[data-t3p-tone="cobalt"] { --cell-glow: rgba(59, 130, 246, 0.22); }
  .row.dark .cell[data-t3p-tone="platinum"] { --cell-glow: rgba(20, 184, 166, 0.22); }
  .row.dark .cell[data-t3p-tone="amber"] { --cell-glow: rgba(245, 158, 11, 0.20); }
  .row.dark .cell[data-t3p-tone="indigo"] { --cell-glow: rgba(99, 102, 241, 0.24); }
  .cell-hd {
    width: 100%;
    display: flex;
    justify-content: space-between;
    padding: 0 7px;
    font-size: 9.5px;
    font-variant-numeric: tabular-nums;
    color: #64748b;
  }
  .row.dark .cell-hd { color: #94a3b8; }
  .cell-hd strong { color: #0f172a; font-size: 10.5px; }
  .row.dark .cell-hd strong { color: #f1f5f9; }
  .label { font-size: 11.5px; font-weight: 600; }
  .sub { font-size: 10px; color: #64748b; font-variant-numeric: tabular-nums; }
  .row.dark .sub { color: #94a3b8; }
</style>
</head>
<body>
  <div id="light-row" class="row"><span class="row-tag">Light</span></div>
  <div id="dark-row" class="row dark"><span class="row-tag">Dark</span></div>
</body>
</html>
"""


def main() -> int:
    do_shots = "--screenshots" in sys.argv
    if do_shots:
        SHOT_DIR.mkdir(exist_ok=True)

    css_txt = (ROOT / "prism.css").read_text(encoding="utf-8")
    manifest = json.loads((ROOT / "plugin.json").read_text(encoding="utf-8"))
    web_js = "\n;\n".join((ROOT / name).read_text(encoding="utf-8") for name in manifest["entries"]["web"])
    pure_js = "\n;\n".join((ROOT / name).read_text(encoding="utf-8") for name in ("physics.js", "shader.js", "vial.js"))

    console_errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            ctx = browser.new_context(viewport={"width": 1160, "height": 760}, device_scale_factor=2)
            page = ctx.new_page()
            page.set_default_timeout(15000)
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))
            page.route("http://127.0.0.1:49997/**", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=HARNESS_HTML))
            page.goto("http://127.0.0.1:49997/")
            page.add_style_tag(content=css_txt)
            page.evaluate("(code) => new Function('host', \"'use strict';\\n\" + code)(window.__t3pTest.host)", web_js)
            page.wait_for_timeout(240)
            page.evaluate("() => window.__t3pTest.flush()")
            page.wait_for_timeout(240)

            # 1. Default vertical crystal water cup ("tube", 15x21 CSS -> 30x42 @2x) renders non-empty pixels
            canvas_info = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-vial-canvas="mini"]');
              if (!c) return null;
              const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
              let nonZero = 0;
              for (let i = 3; i < d.length; i += 4) if (d[i] > 10) nonZero++;
              return { w: c.width, h: c.height, nonZero };
            }""")
            assert canvas_info and canvas_info["w"] == 30 and canvas_info["h"] == 42 and canvas_info["nonZero"] > 80, canvas_info
            assert page.locator('[data-t3p-vial-trigger="1"] .t3p-trigger-pct').is_visible()

            # 1b. Dual-layer Composer Prism Rim mounts and paints on hover
            rim_box = page.locator(".mock-composer").bounding_box()
            assert rim_box is not None
            page.mouse.move(rim_box["x"] + rim_box["width"] * 0.25, rim_box["y"] + 8)
            page.wait_for_timeout(180)
            rim_info = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-prism-rim="1"]');
              if (!c) return null;
              const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
              let nonZero = 0;
              for (let i = 3; i < d.length; i += 4) if (d[i] > 10) nonZero++;
              return { w: c.width, h: c.height, nonZero };
            }""")
            assert rim_info and rim_info["nonZero"] > 100, rim_info

            def assert_no_arial(label: str) -> None:
                bad = page.evaluate("""() => {
                  const sels = '.t3p-popover, .t3p-quick-snips, .t3p-speed-card, .t3p-effort, .t3p-dock, .t3p-modal, .t3p-settings, .t3p-banner, .t3p-header-trigger';
                  const hits = [];
                  for (const root of document.querySelectorAll(sels)) {
                    if (!root.offsetParent && getComputedStyle(root).position !== 'fixed') continue;
                    const nodes = [root, ...root.querySelectorAll('button, input, textarea, select, span, div')];
                    for (const el of nodes) {
                      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
                      const txt = (el.childNodes && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) ? el.textContent.trim() : '';
                      if (!txt) continue;
                      const ff = getComputedStyle(el).fontFamily || '';
                      if (/^"?Arial"?(,|$)/i.test(ff.trim())) hits.push({ tag: el.tagName, cls: el.className, ff, txt: txt.slice(0, 24) });
                      if (hits.length >= 6) return hits;
                    }
                  }
                  return hits;
                }""")
                assert not bad, f"Arial fallback in {label}: {bad}"

            # 1c. Smooth Caret, Turn Bar OFF by default & Sticky Long-Code Fold (light fade check)
            assert page.locator('[data-t3p-smooth-caret="1"]').count() == 1
            assert page.locator('[data-t3p-turnbar="1"]').count() == 0, "Turn Bar must be disabled by default in v0.10.0"
            assert page.locator('[data-t3p-code-bar="1"]').count() == 1
            page.click('[data-t3p-code-fold="1"]')
            page.wait_for_timeout(80)
            assert "t3p-code-folded" in (page.locator(".mock-codeblock").get_attribute("class") or "")
            fold_bg = page.evaluate("() => getComputedStyle(document.querySelector('.mock-codeblock'), '::after').backgroundImage")
            assert "15, 18, 25" not in (fold_bg or ""), f"Light code-fold still has dark smudge: {fold_bg}"
            page.click('[data-t3p-code-fold="1"]')
            page.wait_for_timeout(80)

            # 1d. Single default toolbar entry; right-click vial trigger opens Quick Snippets + keyboard ↑↓ + zero Arial
            assert page.locator('[data-t3p-quick-snip-btn="1"]').count() == 0
            page.locator('[data-t3p-vial-trigger="1"]').click(button="right")
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-quick-snips="1"]').is_visible()
            assert "交接" not in page.locator('[data-t3p-quick-snips="1"]').inner_text()
            assert_no_arial("quick-snips")
            page.keyboard.press("ArrowDown")
            page.wait_for_timeout(60)
            assert "is-selected" in (page.locator('[data-t3p-qs-idx="1"]').get_attribute("class") or "")
            page.keyboard.press("Escape")
            page.mouse.move(10, 10)
            page.wait_for_timeout(100)

            # 1e. Frameless water cup (ZERO outer prism border) + global optical prism border reacts on header △ trigger
            trig_box = page.locator('[data-t3p-vial-trigger="1"]').bounding_box()
            assert trig_box is not None
            page.mouse.move(trig_box["x"] + trig_box["width"] * 0.5, trig_box["y"] + trig_box["height"] * 0.5)
            page.wait_for_timeout(90)
            assert page.locator('[data-t3p-vial-trigger="1"][data-t3p-prism-lit="1"]').count() == 0, "Bottom-right water cup must stay frameless"
            hdr_box = page.locator('[data-t3p-header-trigger="1"]').bounding_box()
            assert hdr_box is not None
            page.mouse.move(hdr_box["x"] + hdr_box["width"] * 0.5, hdr_box["y"] + hdr_box["height"] * 0.5)
            page.wait_for_timeout(90)
            lit_state = page.evaluate("""() => {
              const el = document.querySelector('[data-t3p-header-trigger="1"]');
              return {
                lit: el.getAttribute('data-t3p-prism-lit'),
                mx: el.style.getPropertyValue('--t3p-mx'),
                prox: el.style.getPropertyValue('--t3p-prox'),
              };
            }""")
            assert lit_state["lit"] == "1" and lit_state["mx"] and float(lit_state["prox"] or 0) > 0.5, lit_state
            page.mouse.move(10, 400)
            page.wait_for_timeout(110)
            assert page.locator('[data-t3p-prism-lit="1"]').count() == 0, "Prism border glow did not clear on leave"

            # 2. Seed realistic multi-step history (clean false->true turn with fast TTFT & realistic TPS!)
            page.evaluate("""() => {
              const t = window.__t3pTest;
              t.setChat({ working: true, context: { usedTokens: 96000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 82000, cachedInputTokens: 67240, outputTokens: 13800 } });
              t.flush();
            }""")
            page.wait_for_timeout(380)
            page.evaluate("""() => {
              const t = window.__t3pTest;
              t.setChat({ working: true, context: { usedTokens: 114000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 100000, cachedInputTokens: 82000, outputTokens: 13828 } });
              t.flush();
            }""")
            page.wait_for_timeout(1000)
            page.evaluate("""() => {
              const t = window.__t3pTest;
              t.setChat({ working: false, context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 94400, outputTokens: 13918 } });
              t.flush();
            }""")
            page.wait_for_timeout(200)
            # Trigger compaction drop + recovery seed later? No, first test burst-reject & clean TPS!
            # Switch composer to long text (>=120 chars) to verify invisible soft-budget draft pill
            page.fill("#composer-input", "请基于当前改动完成双证验收并汇报关键文件路径与验证结果；不要重复全仓搜索，注意保留已确认样式和独立插件边界，另外检查浅色和深色对比度、390px 窄屏溢出、英语零中文泄漏以及控制台零报错，完成后附上 2x 截图。同时确保所有 WebGL2 光学试管渲染、4 层防抖测速、缓存断层提示和跨插件零耦合事件桥在真实无头 Chromium 中全部通过校验，无任何多余节点残留。")
            page.wait_for_timeout(160)
            assert page.locator('[data-t3p-draft-badge="1"]').is_visible()
            assert "tok" in page.locator('[data-t3p-draft-badge="1"]').inner_text()
            pill_box = page.locator('[data-t3p-draft-badge="1"]').bounding_box()
            assert pill_box and pill_box["y"] >= rim_box["y"] - 14 and pill_box["y"] + pill_box["height"] <= rim_box["y"] + 12 and pill_box["x"] + pill_box["width"] <= rim_box["x"] + rim_box["width"] + 1, (pill_box, rim_box)
            page.fill("#composer-input", "短草稿")
            page.wait_for_timeout(160)
            assert page.locator('[data-t3p-draft-badge="1"]').count() == 1 and not page.locator('[data-t3p-draft-badge="1"]').is_visible()
            page.fill("#composer-input", "帮我核对这次 WebGL2 宝石玻璃试管、底面焦散、蚀刻弧线、4层防抖 TTFT/TPS 仪表与右侧抽屉的明暗表现。")
            page.wait_for_timeout(160)

            # 3. Zero intermediate hover HUD tooltip on water cup (1:1 Obsidian Prism flow)
            page.hover('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(160)
            assert page.locator('[data-t3p-hud="1"]').count() == 0, "Hover HUD intermediate tooltip must be completely removed"
            page.mouse.move(10, 10)
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-header-trigger="1"]').is_visible(), "Dedicated top-right header △ trigger must be visible"

            # 4. Context Guard banner appears at >=88%, verify L1 dual-risk bridge, NO 交接, and Popover anchors cleanly above banner
            page.evaluate("""() => {
              window.__t3pTest.setChat({ context: { usedTokens: 180000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 160000, cachedInputTokens: 98000, outputTokens: 20000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-guard-banner="1"]').is_visible()
            assert "交接" not in page.locator('[data-t3p-guard-banner="1"]').inner_text()
            assert page.locator('[data-t3p-guard-banner="1"] [data-t3p-guard-action="handoff"]').count() == 0
            assert page.locator('[data-t3p-guard-banner="1"]').get_attribute("data-t3p-dual-risk") == "0"
            assert page.locator('[data-t3p-jump-quota="1"]').count() == 0

            # Now simulate optional sanitized read-only pulse from separate quota panel
            page.evaluate("""() => {
              window.dispatchEvent(new CustomEvent('t3x:carrier-pulse', {
                detail: {
                  updatedAt: Date.now(),
                  carriers: { antigravity: { remPct: 12, label: 'Antigravity' }, codex: { remPct: 88, label: 'Codex' } },
                  bestAlternative: { id: 'codex', label: 'Codex', remPct: 88 },
                }
              }));
            }""")
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-guard-banner="1"]').get_attribute("data-t3p-dual-risk") == "1"
            banner_txt = page.locator('[data-t3p-guard-banner="1"]').inner_text()
            assert "Codex" in banner_txt and "交接" not in banner_txt
            # Select assistant text to verify selbar hides cleanly when Popover opens above Guard Banner
            page.evaluate("""() => {
              const el = document.querySelector('.mock-assistant-text');
              const r = document.createRange();
              r.selectNodeContents(el);
              const sel = window.getSelection();
              sel.removeAllRanges();
              sel.addRange(r);
              document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
            }""")
            page.wait_for_timeout(160)
            banner_box = page.locator('[data-t3p-guard-banner="1"]').bounding_box()
            assert banner_box is not None
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(200)
            pop_above = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert pop_above and pop_above["y"] + pop_above["height"] <= banner_box["y"] + 2, (pop_above, banner_box)
            assert page.locator('[data-t3p-popover="1"] [data-t3p-advisor="1"]').count() == 0, "Popover must hide duplicate advisor while Guard Banner is visible"
            assert not page.locator('[data-t3p-selbar="1"]').is_visible(), "Selection bar must hide when Popover is open"
            page.evaluate("() => window.getSelection().removeAllRanges()")
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            page.click('[data-t3p-guard-dismiss="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-guard-banner="1"]').count() == 0
            page.evaluate("""() => {
              window.__t3pTest.setChat({ context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 94400, outputTokens: 13918 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(180)

            # 5. Obsidian Cache-first inline telemetry strip (TTFT hidden by default) + 3-tier Optical Console Popover
            assert page.locator('[data-t3p-bar="1"]').is_visible()
            assert page.locator('[data-t3p-bar-speed="1"]').is_visible()
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 0, "TTFT chip must default OFF in bottom bar"
            assert page.locator('[data-t3p-bar-cache="1"]').is_visible()
            cache_before = page.locator('[data-t3p-bar-cache="1"]').inner_text()
            page.click('[data-t3p-bar-cache="1"]')
            page.wait_for_timeout(60)
            cache_after = page.locator('[data-t3p-bar-cache="1"]').inner_text()
            assert cache_after != cache_before or "80%" in cache_after, (cache_before, cache_after)
            page.click('[data-t3p-bar-cache="1"]')
            page.wait_for_timeout(60)
            trig_pct = page.locator('[data-t3p-vial-trigger="1"] .t3p-trigger-pct').inner_text().strip()
            assert trig_pct == "66%", f"Expected integer trigger %, got: {trig_pct}"
            # Inline chips stay frameless on hover
            spd_box = page.locator('[data-t3p-bar-speed="1"]').bounding_box()
            assert spd_box is not None
            page.mouse.move(spd_box["x"] + spd_box["width"] * 0.5, spd_box["y"] + spd_box["height"] * 0.5)
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar-speed="1"][data-t3p-prism-lit="1"]').count() == 0, "Inline bar chips must stay frameless"
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(320)
            trig_style = page.evaluate("""() => {
              const el = document.querySelector('[data-t3p-vial-trigger="1"]');
              const cs = getComputedStyle(el);
              return { br: cs.borderTopLeftRadius, ol: cs.outlineStyle };
            }""")
            assert trig_style["br"] == "6px" and trig_style["ol"] == "none", trig_style
            pop_box = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert pop_box and 432 <= pop_box["width"] <= 458, pop_box
            assert pop_box["height"] <= 385, f"Expected compact popover <=385px tall, got: {pop_box['height']}"
            assert pop_box["y"] + pop_box["height"] <= rim_box["y"] + 2, f"Popover overlapped composer: pop_bottom={pop_box['y'] + pop_box['height']}, comp_top={rim_box['y']}"
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "vial"
            assert "上下文窗口" in page.locator('[data-t3p-popover="1"] .t3p-pop-topbar').inner_text()
            assert page.locator('[data-t3p-pop-gear="1"]').is_visible()
            assert "实体试管" in page.locator('[data-t3p-vial-mode-toggle="1"]').inner_text()
            assert page.locator('[data-t3p-pop-quota="1"]').count() == 0, "Optional quota row must default OFF"
            assert page.locator('[data-t3p-popover="1"] [data-t3p-pop-pct="1"]').inner_text().strip() == "66.0%"
            assert page.locator('[data-t3p-popover="1"] .t3p-badge').count() == 0
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 0
            assert "交接" not in page.locator('[data-t3p-popover="1"]').inner_text()
            assert_no_arial("popover-vial")
            assert page.locator('[data-t3p-speed-strip="1"]').is_visible()
            tps_txt = page.locator('[data-t3p-tps-toggle="1"]').inner_text()
            tps_m = re.search(r"([\d.]+)\s*tok/s", tps_txt)
            assert tps_m is not None and 20.0 <= float(tps_m.group(1)) < 400.0, f"Expected realistic TPS (20..400), got: {tps_txt}"

            page.click('[data-t3p-tps-toggle="1"]')
            page.wait_for_timeout(60)
            assert "5轮" in page.locator('[data-t3p-tps-toggle="1"]').inner_text()
            page.click('[data-t3p-tps-toggle="1"]')
            page.wait_for_timeout(60)
            assert "均值" in page.locator('[data-t3p-tps-toggle="1"]').inner_text()
            page.click('[data-t3p-tps-toggle="1"]')

            page.click('[data-t3p-cache-toggle="1"]')
            page.wait_for_timeout(80)
            assert "缓存 · 均值" in page.locator('[data-t3p-cache-toggle="1"]').inner_text()
            page.click('[data-t3p-cache-toggle="1"]')
            page.wait_for_timeout(60)
            assert "缓存 · 本轮" in page.locator('[data-t3p-cache-toggle="1"]').inner_text()

            # Switch vial <-> bar mode and inline expand/collapse trend card
            page.click('[data-t3p-vial-mode-toggle="1"]')
            page.wait_for_timeout(160)
            bar_box = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "bar"
            assert "极简长条" in page.locator('[data-t3p-vial-mode-toggle="1"]').inner_text()
            assert bar_box and 320 <= bar_box["width"] <= 346 and bar_box["height"] <= 410, bar_box
            page.click('[data-t3p-pop-trend-fold="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 1
            page.evaluate("""() => {
              const r = document.querySelector('[data-t3p-popover="1"] [data-t3p-spark-hit="1"]');
              if (r) r.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
            }""")
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-pop-scrub="1"]').is_visible()
            # Verify bar mode & trend fold state persist across close/reopen
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "bar", "popCardMode did not persist"
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 1, "popTrendOpen did not persist"
            page.click('[data-t3p-pop-trend-fold="1"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 0
            page.click('[data-t3p-vial-mode-toggle="1"]')
            page.wait_for_timeout(180)

            # Verify 1 footer button (压缩 only, no 交接), visible × close button & L3 Jump header icon emitting t3x:focus-carrier-panel
            assert page.locator('[data-t3p-popover="1"] .t3p-pop-actions .t3p-btn').count() == 1
            assert page.locator('[data-t3p-popover="1"] .t3p-pop-actions .t3p-btn').inner_text().strip() == "压缩"
            assert page.locator('[data-t3p-pop-close="1"]').is_visible(), "Popover must include a visible × close button"
            assert page.locator('[data-t3p-jump-quota="1"]').is_visible()
            page.evaluate("() => { window.__focusFired = 0; window.addEventListener('t3x:focus-carrier-panel', () => window.__focusFired++); }")
            page.click('[data-t3p-jump-quota="1"]')
            page.wait_for_timeout(80)
            assert page.evaluate("() => window.__focusFired") == 1
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(160)
            page.click('[data-t3p-pop-close="1"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-popover="1"]').count() == 0, "Popover × button did not close popover"
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(240)

            # Poke the WebGL2 vial to trigger expanding concentric ripple ring (use JS dispatch to avoid Playwright hanging on pointer hit)
            v_box = page.locator('[data-t3p-popover="1"] [data-t3p-vial-canvas="hero"]').bounding_box()
            assert v_box
            page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-popover="1"] [data-t3p-vial-canvas="hero"]');
              if (c) {
                const r = c.getBoundingClientRect();
                c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: r.left + r.width * 0.45, clientY: r.top + r.height * 0.5 }));
              }
            }""")
            page.wait_for_timeout(140)

            pop_vial = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-popover="1"] [data-t3p-vial-canvas="hero"]');
              if (!c) return null;
              const renderer = c.getAttribute('data-t3p-renderer');
              const tmp = document.createElement('canvas');
              tmp.width = c.width; tmp.height = c.height;
              const ctx = tmp.getContext('2d');
              ctx.drawImage(c, 0, 0);
              const d = ctx.getImageData(0, 0, tmp.width, tmp.height).data;
              let nonZero = 0;
              for (let i = 3; i < d.length; i += 4) if (d[i] > 10) nonZero++;
              return { renderer, w: c.width, h: c.height, nonZero };
            }""")
            assert pop_vial and pop_vial["renderer"] == "webgl2" and pop_vial["nonZero"] > 2000, pop_vial

            pop_txt = page.locator('[data-t3p-popover="1"]').inner_text()
            for banned in ("积分池", "WorkBuddy", "Pro 200", "48673"):
                assert banned not in pop_txt, f"Quota leak in prism popover: {banned}"

            page.hover('[data-t3p-popover="1"] [data-t3p-slice="cached"]')
            page.wait_for_timeout(120)
            assert "缓存命中" in page.locator('[data-t3p-popover="1"]').inner_text()
            page.mouse.move(rim_box["x"] + 160, rim_box["y"] + 6)
            page.wait_for_timeout(180)
            def sample_hero_sig():
                return page.evaluate("""() => {
                  const c = document.querySelector('[data-t3p-popover="1"] [data-t3p-vial-canvas="hero"]');
                  const tmp = document.createElement('canvas');
                  tmp.width = 48; tmp.height = 96;
                  const ctx = tmp.getContext('2d');
                  ctx.drawImage(c, 0, 0, 48, 96);
                  const d = ctx.getImageData(0, 0, 48, 96).data;
                  let sum = 0;
                  for (let i = 0; i < d.length; i += 16) sum += d[i] + d[i + 1] + d[i + 2];
                  return sum;
                }""")

            sig_light = sample_hero_sig()
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "vial-light.png"))
            page.evaluate("() => window.__t3pTest.setDark(true)")
            page.wait_for_timeout(260)
            sig_dark = sample_hero_sig()
            assert abs(sig_dark - sig_light) > 500, f"Theme toggle did not live-redraw hero vial: light={sig_light}, dark={sig_dark}"
            page.mouse.move(rim_box["x"] + 160, rim_box["y"] + 6)
            page.wait_for_timeout(180)
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "vial-dark.png"))
            page.evaluate("() => window.__t3pTest.setDark(false)")

            # 5b. 280ms long-press drag reorder inside Big Card + Escape cancel + Shift+Click gear reset
            spd_handle_box = page.locator('[data-t3p-sec-card="speed"] div.t3p-kpi-cell').bounding_box()
            spec_sec_box = page.locator('[data-t3p-sec-card="spectrum"]').bounding_box()
            assert spd_handle_box and spec_sec_box
            sx = spd_handle_box["x"] + spd_handle_box["width"] * 0.5
            sy = spd_handle_box["y"] + spd_handle_box["height"] * 0.5
            # First test Escape cancels active drag without reordering
            page.evaluate("""({x, y}) => {
              const target = document.querySelector('[data-t3p-sec-card="speed"] div.t3p-kpi-cell');
              target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, button: 0, clientX: x, clientY: y }));
            }""", {"x": sx, "y": sy})
            page.wait_for_timeout(330)
            assert page.locator('[data-t3p-sec-card="speed"]').get_attribute("data-t3p-dragging") == "1"
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-popover="1"]').is_visible(), "Escape during drag must cancel drag, not close popover"
            assert page.locator('[data-t3p-sec-card]').first.get_attribute("data-t3p-sec-card") == "speed"
            # Now drag speed past spectrum and release to reorder
            ty = spec_sec_box["y"] + spec_sec_box["height"] + 12
            page.evaluate("""({x, y}) => {
              const target = document.querySelector('[data-t3p-sec-card="speed"] div.t3p-kpi-cell');
              target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 12, button: 0, clientX: x, clientY: y }));
            }""", {"x": sx, "y": sy})
            page.wait_for_timeout(330)
            assert page.locator('[data-t3p-sec-card="speed"]').get_attribute("data-t3p-dragging") == "1"
            page.evaluate("""({x, y}) => {
              window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerId: 12, clientX: x, clientY: y }));
              window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 12, clientX: x, clientY: y }));
            }""", {"x": sx, "y": ty})
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-sec-card]').first.get_attribute("data-t3p-sec-card") == "spectrum", "280ms drag did not reorder sections"
            # Shift+Click gear resets section order back to speed first
            page.locator('[data-t3p-pop-gear="1"]').click(modifiers=["Shift"])
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-sec-card]').first.get_attribute("data-t3p-sec-card") == "speed", "Shift+Click gear did not reset order"

            # 5c. Gear icon opens Dock directly to the 5th Settings tab
            page.click('[data-t3p-pop-gear="1"]')
            page.wait_for_timeout(200)
            assert page.locator('[data-t3p-popover="1"]').count() == 0
            assert page.locator('[data-t3p-mode="dock"]').is_visible()
            assert "active" in (page.locator('[data-t3p-tab="settings"]').get_attribute("class") or "")
            assert page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]').is_visible()
            assert_no_arial("dock-settings")
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)

            # 6. Draft-safe /compact backup
            page.click('[data-t3p-action="compact"]')
            page.wait_for_timeout(120)
            assert page.locator("#composer-input").input_value() == "/compact"
            assert "备份" in page.locator('[data-t3p-toast="1"]').inner_text()

            # 7. Dedicated top-right △ header trigger opens Dock directly (auto-closing any open popover) with titlebar-safe clearance
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-popover="1"]').is_visible()
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_timeout(320)
            assert page.locator('[data-t3p-popover="1"]').count() == 0, "Header trigger must auto-close open popover"
            dock_el = page.locator('[data-t3p-mode="dock"]')
            assert dock_el.is_visible()
            assert page.locator('[data-t3p-dock-close="1"]').is_visible(), "Dock must include a visible × close button"
            dock_clear_box = dock_el.bounding_box()
            assert dock_clear_box and dock_clear_box["y"] >= 44, f"Dock must clear 40px header: {dock_clear_box}"
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-toolbox="1"]').count() == 0, "Dock × button did not close Dock"
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_timeout(280)
            dock_el = page.locator('[data-t3p-mode="dock"]')
            assert dock_el.is_visible()
            assert page.locator('[data-t3p-dock-rail="1"]').is_visible()
            assert page.locator('[data-t3p-dock-rail="1"] [data-t3p-tab]').count() == 5, "Dock rail must have 5 tabs incl. Settings"
            # Test hold-to-peek transparency button (👁)
            page.evaluate("""() => {
              const btn = document.querySelector('[data-t3p-dock-peek="1"]');
              btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 21 }));
            }""")
            page.wait_for_timeout(220)
            peek_info = page.evaluate("""() => {
              const d = document.querySelector('[data-t3p-mode="dock"]');
              return { cls: d.className, op: parseFloat(getComputedStyle(d).opacity) };
            }""")
            assert "is-peeking" in peek_info["cls"] and peek_info["op"] < 0.3, peek_info
            page.evaluate("""() => {
              const btn = document.querySelector('[data-t3p-dock-peek="1"]');
              btn.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 21 }));
            }""")
            page.wait_for_timeout(180)
            assert "is-peeking" not in (dock_el.get_attribute("class") or "")
            page.click('[data-t3p-tab="context"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-tab-view="context"] .t3p-metrics-grid .t3p-stat-card').count() == 4
            assert page.locator('.t3p-advisor').count() == 0
            assert not page.locator('[data-t3p-turnbar="1"]').is_visible(), "Turn Bar must auto-hide while Dock is open"
            # F2: Real cumulative session cache savings badge
            assert page.locator('[data-t3p-cache-saved="1"]').is_visible()
            assert "缓存已省" in page.locator('[data-t3p-cache-saved="1"]').inner_text()
            # F1: Interactive Sparkline Scrub hover readout
            page.evaluate("""() => {
              const r = document.querySelector('[data-t3p-tab-view="context"] [data-t3p-spark-hit="1"]');
              if (r) r.dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
            }""")
            page.wait_for_timeout(80)
            assert "第 2 轮" in page.locator('[data-t3p-spark-readout="1"]').inner_text()
            page.evaluate("""() => {
              const s = document.querySelector('[data-t3p-tab-view="context"] [data-t3p-spark-mode]');
              if (s) s.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
            }""")
            page.wait_for_timeout(60)
            # F3: Draft Vault click-to-expand preview
            page.locator('[data-t3p-vault-expand]').first.click()
            page.wait_for_timeout(80)
            assert page.locator('.t3p-vault-preview.is-expanded').count() == 1
            page.locator('[data-t3p-vault-expand]').first.click()
            page.wait_for_timeout(60)
            page.click('[data-t3p-lab-trend-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-tab-view="context"] [data-t3p-spark-mode="delta"]').count() == 1
            # Verify negative delta scrub never displays "(—)"
            page.evaluate("""() => {
              window.__t3pTest.setChat({ context: { usedTokens: 92000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 80000, cachedInputTokens: 64000, outputTokens: 12000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(100)
            page.evaluate("""() => {
              const hits = document.querySelectorAll('[data-t3p-tab-view="context"] [data-t3p-spark-hit]');
              if (hits.length) hits[hits.length - 1].dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
            }""")
            page.wait_for_timeout(60)
            neg_txt = page.locator('[data-t3p-spark-readout="1"]').inner_text()
            assert "(-" in neg_txt and "(—)" not in neg_txt, f"Negative delta scrub broken: {neg_txt}"
            page.evaluate("""() => {
              const s = document.querySelector('[data-t3p-tab-view="context"] [data-t3p-spark-mode]');
              if (s) s.dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
            }""")
            page.click('[data-t3p-lab-trend-toggle="1"]')
            page.wait_for_timeout(80)
            assert_no_arial("dock-context")
            dock_box = dock_el.bounding_box()
            assert dock_box and dock_box["x"] > 500 and 405 <= dock_box["width"] <= 435, dock_box
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "toolbox-light.png"))
            page.evaluate("() => window.__t3pTest.setDark(true)")
            page.wait_for_timeout(240)
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "toolbox-dark.png"))
            page.evaluate("() => window.__t3pTest.setDark(false)")

            # Toggle Dock <-> Centered Modal <-> Wide check + visible modal × close button
            page.click('[data-t3p-dock-toggle="1"]')
            page.wait_for_timeout(180)
            assert page.locator('[data-t3p-mode="modal"]').is_visible()
            assert page.locator('[data-t3p-modal-close="1"]').is_visible(), "Modal must include a visible × close button"
            w0 = page.locator(".t3p-modal").bounding_box()["width"]
            page.click('[data-t3p-wide-btn="1"]')
            page.wait_for_timeout(260)
            w1 = page.locator(".t3p-modal").bounding_box()["width"]
            assert w1 > w0 + 100, (w0, w1)
            page.click('[data-t3p-dock-toggle="1"]')
            page.wait_for_timeout(140)

            # 8. Snippets multi-agent + import + Threads 3 summary pills + Radar self-check & dirty filter
            page.click('[data-t3p-tab="snippets"]')
            page.wait_for_timeout(100)
            assert "L2/L3 派单卡" in page.locator('[data-t3p-tab-view="snippets"]').inner_text()
            assert "交接" not in page.locator('[data-t3p-tab-view="snippets"]').inner_text()
            assert page.locator('[data-t3p-snip-cats="1"] .t3p-chip').count() == 6
            assert_no_arial("dock-snippets")
            page.click('[data-t3p-snip-import="1"]')
            page.wait_for_timeout(80)
            page.fill('[data-t3p-snip-io="import"] textarea', '[{"title":"SmokeCheck","body":"Verify {context_pct}"}]')
            page.click('[data-t3p-snip-apply-import="1"]')
            page.wait_for_timeout(100)
            assert "SmokeCheck" in page.locator('[data-t3p-tab-view="snippets"]').inner_text()

            page.click('[data-t3p-tab="threads"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-thread-pills="1"]').is_visible()
            assert page.locator('[data-t3p-tab-view="threads"] .t3p-chips').count() == 0, "Duplicate chips row must not exist in Threads tab"
            assert "需我处理" in page.locator('[data-t3p-thread-pills="1"]').inner_text()
            assert page.locator('[data-t3p-carrier="codex"]').count() >= 1
            assert_no_arial("dock-threads")

            page.click('[data-t3p-tab="radar"]')
            page.wait_for_timeout(180)
            assert page.locator('[data-t3p-selfcheck="1"]').is_visible()
            assert "WebGL2" in page.locator('[data-t3p-selfcheck="1"]').inner_text()
            assert "/13" in page.locator('[data-t3p-selfcheck="1"]').inner_text(), "Radar self-check should show X/13 modules"
            assert page.locator('[data-t3p-repo]').count() == 2
            radar_cards = page.evaluate("""() => [...document.querySelectorAll('[data-t3p-tab-view="radar"] .t3p-stat-card')].map(el => ({
              bw: getComputedStyle(el).borderTopWidth,
              br: getComputedStyle(el).borderTopLeftRadius,
            }))""")
            assert len(radar_cards) == 4 and all(c["bw"] == "1px" and c["br"] == "10px" for c in radar_cards), radar_cards
            assert page.locator('[data-t3p-radar-dirty="1"]').inner_text().strip() == "仅脏"
            assert page.locator('[data-t3p-radar-copy="1"]').inner_text().strip() == "复制"
            assert_no_arial("dock-radar")
            # F5: One-click Git repo path copy
            page.click('[data-t3p-repo-copy="t3code-prism"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-toast="1"]').is_visible()
            page.click('[data-t3p-radar-dirty="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-repo]').count() == 1
            page.click('[data-t3p-radar-dirty="1"]')

            # 9. Module disable + 6s Undo toast (rim, codefold) + opt-in turnbar overlap check & clean disable
            page.click('[data-t3p-mod-btn="1"]')
            page.wait_for_timeout(80)
            for mod_key, sel in [
                ("rim", '[data-t3p-prism-rim="1"]'),
                ("codefold", '[data-t3p-code-bar="1"]'),
            ]:
                page.click(f'[data-t3p-mod-toggle="{mod_key}"]')
                page.wait_for_timeout(100)
                assert page.locator(sel).count() == 0, f"{mod_key} did not unmount"
                page.click(f'[data-t3p-undo="{mod_key}"]')
                page.wait_for_timeout(120)
                assert page.locator(sel).count() >= 1, f"{mod_key} did not restore"
            # Opt-in Turn Bar mounts cleanly, hides while Dock is open, and clears right details card when Dock closes
            assert page.locator('[data-t3p-turnbar="1"]').count() == 0
            page.click('[data-t3p-mod-toggle="turnbar"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-turnbar="1"]').count() == 1
            assert not page.locator('[data-t3p-turnbar="1"]').is_visible(), "Turn Bar must stay hidden while Dock is open"
            page.keyboard.press("Escape")
            page.wait_for_timeout(100)
            if page.locator('[data-t3p-toolbox="1"]').count() > 0:
                page.keyboard.press("Escape")
                page.wait_for_timeout(140)
            assert page.locator('[data-t3p-toolbox="1"]').count() == 0, "Dock should be closed before Turn Bar overlap check"
            overlap_res = page.evaluate("""async () => {
              const card = document.createElement('div');
              card.setAttribute('data-thread-details-card', 'mock');
              card.style.cssText = 'position:fixed;right:0;top:40px;width:280px;height:520px;z-index:20;';
              document.body.appendChild(card);
              window.dispatchEvent(new Event('resize'));
              await new Promise((r) => setTimeout(r, 260));
              const bar = document.querySelector('[data-t3p-turnbar="1"]');
              const tickCount = bar ? bar.querySelectorAll('.t3p-turn-tick').length : 0;
              const visible = !!bar && !bar.hidden && getComputedStyle(bar).display !== 'none';
              const br = bar ? bar.getBoundingClientRect() : null;
              const cr = card.getBoundingClientRect();
              card.remove();
              window.dispatchEvent(new Event('resize'));
              await new Promise((r) => setTimeout(r, 260));
              return { visible, tickCount, barRight: br ? Math.round(br.right) : -1, cardLeft: Math.round(cr.left) };
            }""")
            assert overlap_res["visible"] and overlap_res["tickCount"] == 3 and overlap_res["barRight"] <= overlap_res["cardLeft"], f"Turn Bar opt-in/overlap failed: {overlap_res}"
            page.evaluate("() => window.__t3pTest.commands['open-toolbox'].run()")
            page.wait_for_timeout(200)
            page.click('[data-t3p-mod-btn="1"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-mod-toggle="turnbar"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-turnbar="1"]').count() == 0

            # 10. English mode ZERO CJK leak (incl. 5th Dock Settings tab)
            page.evaluate("() => window.__t3pTest.setLang('en')")
            page.wait_for_timeout(140)
            for tab_id in ("context", "snippets", "threads", "radar", "settings"):
                page.click(f'[data-t3p-tab="{tab_id}"]')
                page.wait_for_timeout(140)
                if tab_id == "context":
                    txt = page.locator(".t3p-ctx-hero").inner_text() + " " + page.locator(".t3p-metrics-grid").inner_text()
                elif tab_id == "settings":
                    txt = page.locator('[data-t3p-settings="1"]').inner_text()
                else:
                    txt = page.locator(f'[data-t3p-tab-view="{tab_id}"]').inner_text()
                assert not CJK_RE.findall(txt), f"CJK leak in English {tab_id}: {txt[:200]}"
            assert page.locator(".t3p-modal-foot").count() == 0
            modal_chrome = page.locator(".t3p-dock-head").inner_text() + " " + page.locator(".t3p-dock-rail").inner_text()
            assert not CJK_RE.findall(modal_chrome), f"CJK leak in English modal chrome: {modal_chrome}"

            # 11. Settings live WebGL2 preview, 3 styles, auto-carrier tones, section reorder, config IO & 390px overflow
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-toolbox="1"]').count() == 0
            page.evaluate("() => { window.__t3pTest.setLang('zh'); window.__t3pTest.setDark(true); window.__t3pTest.showSettings(true); }")
            page.wait_for_timeout(240)
            assert page.locator('[data-t3p-settings-preview="1"]').is_visible()
            assert page.locator('[data-t3p-set-group="appearance"]').is_visible()
            assert page.locator('[data-t3p-set-group="workflow"]').is_visible()
            assert page.locator('[data-t3p-pop-sections="1"]').is_visible()
            assert page.locator('[data-t3p-config-io="1"]').is_visible()
            set_txt = page.locator('[data-t3p-settings="1"]').inner_text()
            for heading in ("01 /", "02 /", "03 /", "04 /", "05 /"):
                assert heading in set_txt, f"Missing Swiss heading {heading} in Settings"
            assert_no_arial("settings")
            # Native resolution stage vial (72x165 CSS -> 144x330 @2x, no CSS scale transform)
            stage_vial = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]');
              const wrap = c ? c.closest('.t3p-stage-well') : null;
              return c ? { w: c.width, h: c.height, tf: getComputedStyle(c).transform, wtf: wrap ? getComputedStyle(wrap).transform : 'none' } : null;
            }""")
            assert stage_vial and stage_vial["w"] >= 140 and stage_vial["h"] >= 320 and stage_vial["tf"] == "none" and stage_vial["wtf"] == "none", stage_vial
            # Toggle global interactive prism borders off & verify zero lit elements on hover
            pb_btn = page.locator('[data-t3p-set-prism-borders="1"]')
            assert pb_btn.is_visible()
            pb_btn.click()
            page.wait_for_timeout(80)
            pb_box = pb_btn.bounding_box()
            assert pb_box
            page.mouse.move(pb_box["x"] + pb_box["width"] * 0.5, pb_box["y"] + pb_box["height"] * 0.5)
            page.wait_for_timeout(90)
            assert page.locator('[data-t3p-prism-lit="1"]').count() == 0, "Prism borders should stay off when disabled"
            pb_btn.click()
            page.wait_for_timeout(80)
            # Modules drawer defaults collapsed; expands on click
            assert page.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") == "false"
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") == "true"
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            # Standalone ⚡ button opt-in toggle
            page.click('[data-t3p-set-qsnip="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-quick-snip-btn="1"]').count() == 1
            page.click('[data-t3p-set-qsnip="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-quick-snip-btn="1"]').count() == 0
            page.click('[data-t3p-sec-down="speed"]')
            page.wait_for_timeout(80)
            first_sec = page.locator('[data-t3p-sec-row]').first.get_attribute("data-t3p-sec-row")
            assert first_sec == "spectrum", first_sec
            assert page.locator('[data-t3p-orb-picker="1"] [data-t3p-set-tone]').count() == 7
            picker_txt = page.locator('[data-t3p-orb-picker="1"]').inner_text()
            assert "随引擎" in picker_txt and "铂翠" in picker_txt, picker_txt
            assert "⚡" not in page.locator('[data-t3p-settings="1"]').inner_text()
            page.click('[data-t3p-set-tone="platinum"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-vial-trigger="1"]').get_attribute("data-t3p-tone") == "platinum"
            preview_txt = page.locator('[data-t3p-settings-preview="1"]').inner_text()
            assert "铂翠" in preview_txt and "水杯" in preview_txt, preview_txt
            for raw_slug in ("platinum", "capsule", "cobalt", "standard"):
                assert raw_slug not in preview_txt.lower(), f"Raw slug leaked in ZH Settings preview: {raw_slug}"
            # Toggle inline toolbar telemetry strip off & back on
            assert page.locator('[data-t3p-bar-speed="1"]').count() == 1
            page.click('[data-t3p-set-toolbar-telem="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar-speed="1"]').count() == 0
            page.click('[data-t3p-set-toolbar-telem="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar-speed="1"]').count() == 1
            # Re-enabling Trend in Settings restores Trend inside Popover cleanly
            page.click('[data-t3p-sec-toggle="trend"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 1
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.click('[data-t3p-sec-toggle="trend"]')
            page.wait_for_timeout(80)
            # v0.11.0 Settings search, modified filter pill & per-setting reset dot
            assert "已改 1" in page.locator('[data-t3p-set-modified="1"]').inner_text() or "已改" in page.locator('[data-t3p-set-modified="1"]').inner_text()
            page.fill('[data-t3p-set-search="1"]', "银玻")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-row="rimMode"]').is_visible()
            assert page.locator('[data-t3p-set-row="vialStyle"]').count() == 0
            page.fill('[data-t3p-set-search="1"]', "")
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-rim-mode="silver"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "silver"
            page.click('[data-t3p-set-modified="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-row="rimMode"]').is_visible()
            assert page.locator('[data-t3p-set-row="vialStyle"]').count() == 0
            page.click('[data-t3p-reset-key="rimMode"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-modified="1"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "prism"
            # Multi-select toolbar metrics + min-1 guard
            assert page.locator('[data-t3p-bar-tokens="1"]').count() == 0
            page.click('[data-t3p-metric-pill="tokens"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar-tokens="1"]').count() == 1
            page.click('[data-t3p-metric-pill="tokens"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar-tokens="1"]').count() == 0
            for mid in ("speed", "cache"):
                page.click(f'[data-t3p-metric-pill="{mid}"]')
            page.wait_for_timeout(60)
            page.click('[data-t3p-metric-pill="context"]')
            page.wait_for_timeout(80)
            assert "is-active" in (page.locator('[data-t3p-metric-pill="context"]').get_attribute("class") or ""), "Min-1 metric guard failed"
            assert "至少保留 1 项" in page.locator('[data-t3p-toast="1"]').inner_text()
            # Toggling TTFT ON in Settings reveals bottom-bar TTFT chip, then restore OFF
            page.click('[data-t3p-metric-pill="ttft"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 1, "Opt-in TTFT chip must appear when toggled on"
            page.click('[data-t3p-metric-pill="ttft"]')
            for mid in ("speed", "cache"):
                page.click(f'[data-t3p-metric-pill="{mid}"]')
            page.wait_for_timeout(60)
            # Standalone speed card opt-in toggle
            page.click('[data-t3p-set-speed-card="1"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-bar-speed="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-speed-card="1"]').is_visible()
            assert_no_arial("speed-card")
            page.click('[data-t3p-speed-close="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-speed-card="1"]').count() == 0
            page.click('[data-t3p-set-speed-card="1"]')
            page.wait_for_timeout(60)
            # Optional read-only quota summary row (A4, default OFF)
            page.click('[data-t3p-set-quota-row="1"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            quota_row = page.locator('[data-t3p-pop-quota="1"]')
            assert quota_row.is_visible()
            qt = quota_row.inner_text()
            assert "Antigravity" in qt and "12%" in qt, qt
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-quota-row="1"]')
            page.wait_for_timeout(60)
            # Scene presets (Focus / Eco / Ultra)
            page.click('[data-t3p-preset="focus"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "silver"
            page.click('[data-t3p-preset="eco"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "off"
            page.click('[data-t3p-preset="ultra"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "prism"
            # Configurable guard threshold (fresh threadKey so Step 4 dismiss does not mask it)
            page.evaluate("""() => {
              window.__t3pTest.setChat({ threadKey: 'local:th-guard', context: { usedTokens: 152000, maxTokens: 200000, autoCompactThreshold: 190000, inputTokens: 140000, cachedInputTokens: 90000, outputTokens: 12000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').count() == 0
            page.click('[data-t3p-set-guard-th="75"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').is_visible(), "Guard banner must appear at 76% when threshold is 75"
            page.click('[data-t3p-set-guard-th="90"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').count() == 0
            page.evaluate("""() => {
              window.__t3pTest.setChat({ threadKey: 'local:th-guard', context: { usedTokens: 192000, maxTokens: 200000, autoCompactThreshold: 195000, inputTokens: 170000, cachedInputTokens: 90000, outputTokens: 22000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').is_visible()
            page.click('[data-t3p-set-guard-th="off"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').count() == 0, "Guard banner must hide when threshold is off"
            page.click('[data-t3p-set-guard-th="85"]')
            page.evaluate("""() => {
              window.__t3pTest.setChat({ threadKey: 'local:th-1', context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 94400, outputTokens: 13918 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(120)
            page.evaluate("""() => {
              const sh = document.querySelector('.mock-shell');
              if (sh) sh.style.display = 'none';
              document.body.style.justifyContent = 'flex-start';
              document.body.style.alignItems = 'center';
              window.scrollTo(0, 0);
              window.dispatchEvent(new Event('resize'));
            }""")
            page.wait_for_timeout(240)
            assert not page.locator('[data-t3p-turnbar="1"]').is_visible(), "Turn Bar must hide when conversation is hidden"
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "settings-dark.png"))
            page.evaluate("""() => {
              const sh = document.querySelector('.mock-shell');
              if (sh) sh.style.display = '';
              document.body.style.justifyContent = '';
              document.body.style.alignItems = '';
            }""")
            page.click('[data-t3p-cfg-reset="1"]')
            page.wait_for_timeout(120)
            # Cut-Crystal Effort Slider (28px host-aligned track) + compact Dock Settings stage (120x276 @2x)
            page.evaluate("""() => {
              window.__t3pTest.showSettings(false);
              window.__t3pTest.setDark(true);
              window.__t3pTest.showEffort(true);
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(180)
            assert page.locator('[data-t3p-effort-slider="1"]').is_visible()
            assert page.locator('[data-t3p-effort-slider="1"] .t3p-effort-label').count() == 4
            eff_track_box = page.locator('.t3p-effort-track').bounding_box()
            assert eff_track_box and abs(eff_track_box["width"] - 28) <= 0.5, f"Expected 28px effort track, got: {eff_track_box}"
            page.click('[data-t3p-effort-step="high"]')
            page.wait_for_timeout(120)
            assert page.evaluate("() => window.__t3pEffortIdx") == 2
            assert_no_arial("effort-slider")
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_timeout(180)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_timeout(260)
            dock_stage = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-mode="dock"] [data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]');
              return c ? { w: c.width, h: c.height } : null;
            }""")
            assert dock_stage and dock_stage["w"] == 120 and dock_stage["h"] == 276, f"Expected compact Dock stage 120x276 @2x, got: {dock_stage}"
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "effort-dock-settings.png"))
            # Disabling effortSlider cleanly unregisters composer.effort slot; re-enabling restores it
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-mod="effortSlider"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-effort-slider="1"]').count() == 0, "effortSlider did not unregister composer.effort"
            page.click('[data-t3p-set-mod="effortSlider"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-effort-slider="1"]').count() == 1, "effortSlider did not re-register composer.effort"
            page.click('[data-t3p-dock-close="1"]')
            page.evaluate("() => { window.__t3pTest.showEffort(false); window.__t3pTest.showSettings(true); window.__t3pTest.flush(); }")
            page.wait_for_timeout(120)
            page.evaluate("() => window.__t3pTest.setDark(false)")
            for st in ("capsule", "ring", "tube"):
                page.click(f'[data-t3p-set-style="{st}"]')
                page.wait_for_timeout(80)
                assert page.locator('[data-t3p-vial-trigger="1"]').get_attribute("data-t3p-style") == st
            page.click('[data-t3p-set-rim="vivid"]')
            page.wait_for_timeout(80)
            assert not page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1")

            page.set_viewport_size({"width": 390, "height": 740})
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-bar-speed="1"]').count() == 0 and page.locator('[data-t3p-bar-cache="1"]').count() == 0, "Inline telemetry chips must collapse at 390px"
            assert page.locator('[data-t3p-vial-trigger="1"]').is_visible()
            ov = page.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
            assert ov["sw"] <= ov["iw"] + 1, f"390px overflow: {ov}"
            page.evaluate("() => window.__t3pTest.showSettings(false)")
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(180)
            narrow_pop = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "bar", "Narrow 390px viewport must auto-switch popover to bar mode"
            assert narrow_pop and narrow_pop["height"] <= 360 and narrow_pop["x"] >= 0 and narrow_pop["x"] + narrow_pop["width"] <= 391, narrow_pop
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)

            # 12. 5-state WebGL2 jewel-glass showcase (Light & Dark rows)
            if do_shots:
                sp = browser.new_page(viewport={"width": 780, "height": 680}, device_scale_factor=2)
                sp.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
                sp.on("pageerror", lambda e: console_errors.append(str(e)))
                sp.route("http://127.0.0.1:49995/**", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=STATES_HTML))
                sp.goto("http://127.0.0.1:49995/")
                sp.add_style_tag(content=css_txt)
                render_modes = sp.evaluate(
                    r"""(code) => {
                      const mod = new Function(code + "\nreturn { t3pComputeContextMetrics, t3pCreateWaterSim, t3pMountOpticalVial, t3pFmtTok };")();
                      const states = [
                        { label: "Standby", sub: "empty glass", hd: "—", ctx: null, draft: "", working: false, compacting: false, hover: -1, draftFocus: false, tone: "cobalt", cellTone: "standby" },
                        { label: "Antigravity", sub: "38% · sapphire", hd: "38.0%", ctx: { usedTokens: 76000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 68000, cachedInputTokens: 46000, outputTokens: 8000 }, draft: "x".repeat(78000), working: true, compacting: false, hover: -1, draftFocus: true, tone: "cobalt", cellTone: "cobalt" },
                        { label: "Codex", sub: "62% · platinum", hd: "62.0%", ctx: { usedTokens: 124000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 112000, cachedInputTokens: 76000, outputTokens: 12000 }, draft: "", working: true, compacting: false, hover: 1, draftFocus: false, tone: "platinum", cellTone: "platinum" },
                        { label: "Guard", sub: "92% · honey gold", hd: "92.0%", ctx: { usedTokens: 184000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 162000, cachedInputTokens: 96000, outputTokens: 22000 }, draft: "", working: true, compacting: false, hover: -1, draftFocus: false, tone: "amber", cellTone: "amber" },
                        { label: "DSH", sub: "70% · indigo", hd: "70.0%", ctx: { usedTokens: 140000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 120000, cachedInputTokens: 70000, outputTokens: 20000 }, draft: "", working: true, compacting: false, hover: -1, draftFocus: false, tone: "indigo", cellTone: "indigo" },
                      ];
                      const modes = [];
                      const drawRow = (rowId, isDark) => {
                        const row = document.getElementById(rowId);
                        states.forEach((st) => {
                          const cell = document.createElement("div");
                          cell.className = "cell";
                          cell.setAttribute("data-t3p-tone", st.cellTone || st.tone);
                          const hd = document.createElement("div");
                          hd.className = "cell-hd";
                          hd.innerHTML = `<span>${st.ctx ? "200K" : "CTX"}</span><strong>${st.hd}</strong>`;
                          const canvas = document.createElement("canvas");
                          canvas.className = "t3p-canvas-hero";
                          canvas.style.width = "96px";
                          canvas.style.height = "220px";
                          const metrics = mod.t3pComputeContextMetrics(st.ctx, [], st.draft);
                          const sim = mod.t3pCreateWaterSim(24);
                          sim.setTargetLevel(metrics.hasData ? metrics.fill : 0.065, { initial: true });
                          if (st.working) {
                            sim.poke(0.45, 0.72);
                            sim.slosh(0.55);
                            for (let i = 0; i < 42; i++) sim.step(0.016, { working: true, compacting: st.compacting });
                          }
                          const handle = mod.t3pMountOpticalVial(canvas);
                          handle.render(sim.getState(), {
                            isDark,
                            hasData: metrics.hasData,
                            maxTokens: metrics.maxTokens || 200000,
                            compactPct: metrics.compactPct ?? -1,
                            draftFill: metrics.draftFill ?? -1,
                            draftFocus: st.draftFocus,
                            critical: metrics.critical && !st.compacting,
                            compacting: st.compacting,
                            accentTone: st.tone || "cobalt",
                            hoverSliceIndex: st.hover,
                            ratios: metrics.ratios,
                          });
                          modes.push(handle.getRendererMode());
                          const l = document.createElement("div"); l.className = "label"; l.textContent = st.label;
                          const sb = document.createElement("div"); sb.className = "sub"; sb.textContent = st.sub;
                          cell.appendChild(hd);
                          cell.appendChild(canvas);
                          cell.appendChild(l);
                          cell.appendChild(sb);
                          row.appendChild(cell);
                        });
                      };
                      drawRow("light-row", false);
                      drawRow("dark-row", true);
                      return modes;
                    }""",
                    pure_js,
                )
                assert all(m == "webgl2" for m in render_modes), f"Expected all WebGL2 showcase vials, got: {render_modes}"
                sp.wait_for_timeout(180)
                sp.screenshot(path=str(SHOT_DIR / "vial-states.png"), full_page=True)
                sp.close()

            assert not console_errors, f"Console errors: {console_errors}"

            # 13. v0.12.0 Antigravity telemetry hydration + turn-derived spectrum + live DOM stream + Dock Cache KPI
            page.set_viewport_size({"width": 1160, "height": 760})
            page.evaluate("""() => {
              window.__t3pTest.showSettings(false);
              window.__t3pTest.setDark(true);
              window.__t3pTest.setChat({
                threadKey: 'local:th-ag',
                threadId: 'th-ag',
                driver: 'antigravity',
                model: 'gemini-pro-orchestrator-neon',
                working: false,
                context: { usedTokens: 475000, maxTokens: 1048576 },
              });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(280)
            assert "96%" in page.locator('[data-t3p-bar-cache="1"]').inner_text(), page.locator('[data-t3p-bar-cache="1"]').inner_text()
            assert "tok/s" in page.locator('[data-t3p-bar-speed="1"]').inner_text(), page.locator('[data-t3p-bar-speed="1"]').inner_text()
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 0
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(240)
            spec_inline = page.locator('[data-t3p-spec-inline="1"]')
            assert spec_inline.get_attribute("data-t3p-spectrum-est") == "1", "Antigravity spectrum must mark turn-derived"
            assert "~" in spec_inline.inner_text(), spec_inline.inner_text()
            assert "按本轮折算" in page.locator('[data-t3p-sec-card="spectrum"]').inner_text()
            assert "3 采样" in page.locator('[data-t3p-pop-trend-fold="1"]').inner_text(), page.locator('[data-t3p-pop-trend-fold="1"]').inner_text()
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "antigravity-telemetry-dark.png"))
            page.keyboard.press("Escape")
            page.wait_for_timeout(120)

            # Live DOM stream meter updates TPS/TTFT without host outputTokens
            page.evaluate("""() => {
              window.__t3pTest.setChat({
                threadKey: 'local:th-live',
                threadId: '',
                driver: 'antigravity',
                model: 'gemini-4-neon',
                working: true,
                context: { usedTokens: 80000, maxTokens: 1048576 },
              });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(120)
            for chunk in range(5):
                page.evaluate("""(i) => {
                  const el = document.querySelector('.mock-assistant-text');
                  if (el) el.textContent += ' 流式增量吐字测试样本内容正在持续输出 ' + i + ' abcdefghijklmnopqrstuvwxyz';
                }""", chunk)
                page.wait_for_timeout(180)
            page.evaluate("""() => {
              window.__t3pTest.setChat({ working: false });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(180)
            assert page.locator('[data-t3p-bar-speed="1"]').count() == 1, "Live stream meter must populate speed chip when host omits outputTokens"

            # Dock Context Tab replaces TTFT with interactive Cache / Avg Cache KPI
            page.evaluate("""() => {
              window.__t3pTest.setChat({
                threadKey: 'local:th-ag',
                threadId: 'th-ag',
                driver: 'antigravity',
                model: 'gemini-pro-orchestrator-neon',
                working: false,
                context: { usedTokens: 475000, maxTokens: 1048576 },
              });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(200)
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_timeout(180)
            page.click('[data-t3p-tab="context"]')
            page.wait_for_timeout(200)
            lab_cache_btn = page.locator('[data-t3p-lab-cache="1"]')
            assert lab_cache_btn.is_visible(), "Dock Context Lab must show interactive Cache KPI"
            kpi_txt = page.locator('[data-t3p-tab-view="context"] .t3p-kpi-strip.is-compact').inner_text()
            assert "首字" not in kpi_txt and "缓存" in kpi_txt and "速率" in kpi_txt, kpi_txt
            lab_cache_btn.click()
            page.wait_for_timeout(80)
            assert "均缓" in lab_cache_btn.inner_text(), lab_cache_btn.inner_text()
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "dock-cache-kpi-dark.png"))
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(80)

            assert not console_errors, f"Console errors: {console_errors}"
            print("ALL_PRISM_0120_UI_E2E_OK")
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

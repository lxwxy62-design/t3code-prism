"""Playwright headless Chromium WebGL2 E2E & 2x screenshot suite for T3 Prism."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
SHOT_DIR = ROOT / "screenshots"
REPO_VERSION = (ROOT / "VERSION").read_text(encoding="utf-8").strip()
CJK_RE = re.compile(r"[\u4e00-\u9fff]")
CORE_SHOTS = {
    "home-studio-light.png",
    "home-studio-dark.png",
    "reading-polish-light.png",
    "settings-light.png",
    "settings-dark.png",
    "vial-dark.png",
    "toolbox-dark.png",
    "vial-states.png",
}
SAVE_ALL_SHOTS = False


def _save_shot(name: str, enabled: bool = True) -> bool:
    return bool(enabled and (SAVE_ALL_SHOTS or name in CORE_SHOTS))

HARNESS_HTML = r"""<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>T3 Prism Harness</title>
<style>
  :root {
    --background: #fcfcfc;
    --card: #ffffff;
    --popover: #ffffff;
    --muted: #fafafa;
    --secondary: #f4f4f5;
    --foreground: #18181b;
    --secondary-foreground: #27272a;
    --muted-foreground: #71717a;
    --border: #e4e4e7;
    --input: #d4d4d8;
  }
  .dark {
    --background: #0d0e11;
    --card: #141519;
    --popover: #16171c;
    --muted: #111216;
    --foreground: #f2f3f5;
    --secondary-foreground: #c6cbd4;
    --muted-foreground: #8a909b;
    --border: rgba(255, 255, 255, 0.085);
    --input: rgba(255, 255, 255, 0.16);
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
  [data-slot="composer-host"]::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--card);
    z-index: 0;
    pointer-events: none;
  }
  .mock-composer {
    border-radius: 16px;
    background: transparent;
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
  /* Real-fidelity T3 composer.banner attachment geometry (double -17px trap detector) */
  .mock-composer-stack { display: flex; flex-direction: column; gap: 0; }
  .mock-banner-dock {
    display: flex;
    align-items: flex-end;
    gap: 4px;
    margin-bottom: -17px;
    position: relative;
    z-index: 1;
  }
  .mock-banner-dock:not(:has([data-composer-banner-surface="attached"])) { display: none; }
  .mock-banner-col { display: flex; min-width: 0; flex: 1; flex-direction: column; }
  .mock-banner-col > [data-slot="composer-banner-attachment"] { width: 100%; }
  .mock-banner-col > [data-slot="composer-banner-attachment"]:last-child { margin-bottom: 0; }
  [data-slot="composer-banner-attachment"] {
    margin: 0 auto -17px;
    width: calc(100% - 44px);
    position: relative;
  }
  [data-composer-banner-surface="attached"] {
    position: relative;
    display: flex;
    flex-direction: column;
    border-radius: 16px 16px 0 0;
    border: 1px solid rgba(225, 29, 72, 0.30);
    border-bottom: 0;
    background: #fff5f5;
    padding: 5px 8px 0;
    font-size: 12px;
    line-height: 16px;
  }
  [data-composer-banner-surface="attached"][data-variant="warning"] {
    border-color: rgba(245, 158, 11, 0.34);
    background: #fffbeb;
  }
  [data-composer-banner-surface="attached"]::after {
    content: "";
    display: block;
    height: 17px;
  }
  .dark [data-composer-banner-surface="attached"] {
    background: #231418;
    border-color: rgba(251, 113, 133, 0.34);
  }
  .dark [data-composer-banner-surface="attached"][data-variant="warning"] {
    background: #241c10;
    border-color: rgba(251, 191, 36, 0.36);
  }
  .mock-banner-row { display: flex; align-items: center; gap: 6px; min-height: 24px; }
  .mock-banner-content { display: flex; align-items: baseline; gap: 6px; flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; }
  .mock-banner-title { font-weight: 600; flex-shrink: 0; }
  .mock-banner-desc { color: var(--muted-foreground); overflow: hidden; text-overflow: ellipsis; }
  .mock-banner-actions { display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0; }
  .mock-banner-dismiss {
    display: inline-flex; align-items: center; justify-content: center;
    width: 22px; height: 22px; border: 0; background: transparent; color: var(--muted-foreground);
    border-radius: 6px; cursor: pointer; font-size: 14px;
  }
  /* Model picker fixture: native title, one scroll port, optional unrelated control and footer. */
  .mock-effort-pop {
    position: fixed;
    left: min(36px, 4vw);
    top: 60px;
    z-index: 40;
    width: 194px;
    border-radius: 10px;
    background: var(--card);
    border: 1px solid var(--border);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1);
    display: none;
  }
  .mock-effort-pop.is-open { display: block; }
  .mock-effort-column { height: 346px; display: flex; flex-direction: column; min-height: 0; }
  .mock-effort-heading { flex-shrink: 0; padding: 10px 12px 0; }
  .mock-effort-hd {
    display: flex; align-items: center; gap: 8px; height: 33px; padding-bottom: 6px;
    border-bottom: 1px solid var(--border); color: var(--muted-foreground); font-size: 14px;
  }
  .mock-effort-hd span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .mock-effort-hd span[dir] { max-width: 66.67%; flex-shrink: 0; }
  .mock-effort-hd span + span { margin-inline-start: auto; min-width: 0; }
  .mock-effort-scroll {
    display: flex; flex: 1; flex-direction: column; gap: 2px; min-height: 0; overflow-y: auto;
    overscroll-behavior: contain; padding: 10px 8px 6px;
  }
  .mock-effort-extra { margin-top: 4px; padding-top: 4px; border-top: 1px solid var(--border); }
  .mock-effort-extra button {
    display: flex; align-items: center; text-align: left; width: 100%; gap: 8px;
    color: inherit; font: inherit; font-size: 14px; line-height: 20px;
    background: transparent; border: 0; padding: 4px 8px;
  }
  .mock-effort-extra button > span:first-child { flex: 1; display: flex; flex-direction: column; }
  .mock-effort-extra button .mock-effort-sub { font-size: 12px; line-height: 16px; color: var(--muted-foreground); }
  .mock-effort-footer {
    height: 44px; display: flex; align-items: center; justify-content: flex-end; padding: 8px 12px;
    color: var(--muted-foreground); font-size: 12px; border-top: 1px solid var(--border);
  }
  @media (max-width: 639px) {
    .mock-effort-pop { width: 92vw; }
    .mock-effort-column { height: 256px; }
  }
</style>
</head>
<body>
  <header class="mock-header" data-testid="chat-header">
    <span class="mock-header-title">T3 Prism Session</span>
    <div id="slot-chat-header"></div>
  </header>
  <aside id="effort-pop" class="mock-effort-pop" aria-label="Effort popover">
    <div data-model-picker-effort="true" class="mock-effort-column">
      <div class="mock-effort-heading">
        <div class="mock-effort-hd"><span dir="auto">Reasoning effort</span><span>6.3 Astra</span></div>
      </div>
      <div class="mock-effort-scroll" id="slot-effort"></div>
    </div>
    <div class="mock-effort-footer">完全访问　⌃</div>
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
    version: "0.16.0",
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
    <div class="mock-composer-stack">
      <div class="mock-banner-dock"><div id="slot-banner" class="mock-banner-col"></div></div>
      <div data-slot="composer-shell" data-context-row="" style="--glass-opacity: 80%;">
      <div data-slot="composer-host" style="position:relative;z-index:10;border-radius:16px">
        <div class="relative">
          <div class="mock-composer" data-chat-composer-main-surface="true" style="position:relative;z-index:10">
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
          // Like React, replace a keyed canvas when the renderer asks for a fresh surface.
          const newCanvas = tag === "canvas" && cur.__t3pProps?.key !== spec.vnode.props?.key;
          if (!sameTag || newCanvas) { parent.replaceChild(createDomFromSpec(spec), cur); continue; }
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
      let effortTitle = "Reasoning effort", effortExtra = false, effortDisabled = false;
      let effortSteps = [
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

      let mockTelemetry = {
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

      const mockNow = Date.now();
      const isoPlus = (ms) => new Date(mockNow + ms).toISOString();
      const mockLimits = {
        showUsed: false,
        groups: [
          {
            id: "antigravity",
            driver: "antigravity",
            name: "Antigravity",
            windows: [
              {
                id: "5h:gemini_5h",
                kind: "5h",
                label: "5h",
                remainingPercent: 60,
                usedPercent: 40,
                pace: "under",
                accounts: [{ id: "g1", name: "Primary", remainingPercent: 60, timeLeftPercent: 28, resetsAt: isoPlus(47 * 60000) }],
              },
              {
                id: "weekly:gemini_week",
                kind: "weekly",
                label: "Weekly",
                remainingPercent: 74,
                usedPercent: 26,
                pace: "ahead",
                accounts: [{ id: "g1", name: "Primary", remainingPercent: 74, timeLeftPercent: 86, resetsAt: isoPlus((6 * 24 + 2) * 3600000) }],
              },
              {
                id: "5h:agy_3p_5h",
                kind: "5h",
                label: "Claude / GPT 5h",
                remainingPercent: 45,
                usedPercent: 55,
                pace: "on",
                accounts: [{ id: "g1", name: "Primary", remainingPercent: 45, timeLeftPercent: 44, resetsAt: isoPlus(110 * 60000) }],
              },
              {
                id: "weekly:agy_3p_week",
                kind: "weekly",
                label: "Claude / GPT Weekly",
                remainingPercent: 82,
                usedPercent: 18,
                pace: "under",
                accounts: [{ id: "g1", name: "Primary", remainingPercent: 82, timeLeftPercent: 65, resetsAt: isoPlus((4 * 24 + 8) * 3600000) }],
              },
            ],
          },
          {
            id: "codex",
            driver: "codex",
            name: "Codex",
            windows: [
              {
                id: "5h:primary",
                kind: "5h",
                label: "5h",
                remainingPercent: 88,
                usedPercent: 12,
                pace: "under",
                accounts: [{ id: "c1", name: "Work", remainingPercent: 88, timeLeftPercent: 52, resetsAt: isoPlus((2 * 60 + 15) * 60000) }],
              },
              {
                id: "weekly:secondary",
                kind: "weekly",
                label: "Weekly",
                remainingPercent: 91,
                usedPercent: 9,
                pace: "under",
                accounts: [{ id: "c1", name: "Work", remainingPercent: 91, timeLeftPercent: 78, resetsAt: isoPlus((5 * 24 + 4) * 3600000) }],
              },
            ],
          },
          {
            id: "relay-codex-dup",
            driver: null,
            name: "Relay · Codex",
            windows: [
              {
                id: "5h:relay",
                kind: "5h",
                label: "5h",
                remainingPercent: 40,
                usedPercent: 60,
                pace: "on",
                accounts: [{ id: "r1", name: "Dup", remainingPercent: 40, timeLeftPercent: 50, resetsAt: isoPlus(90 * 60000) }],
              },
            ],
          },
          {
            id: "dsh-go",
            driver: null,
            name: "DSH · OpenCode Go",
            windows: [
              {
                id: "5h:go",
                kind: "5h",
                label: "5h",
                remainingPercent: 95,
                usedPercent: 5,
                pace: "under",
                accounts: [{ id: "d1", name: "Go", remainingPercent: 95, timeLeftPercent: 80, resetsAt: isoPlus(180 * 60000) }],
              },
            ],
          },
        ],
        notices: [],
      };

      let mockSendError = null;
      let mockDeferredSend = false;
      const mockPendingSends = [];
      let mockGetTextThrow = null;
      let mockNewThreadSeq = 0;
      const mockProviders = [
        { instanceId: "codex", driver: "codex", name: "Codex", enabled: true, runtimeModes: ["full-access", "auto"], models: [{ slug: "gpt-6.3-astra", name: "GPT-6.3 Astra" }, { slug: "gpt-5", name: "GPT-5" }] },
        { instanceId: "antigravity", driver: "antigravity", name: "Antigravity", enabled: true, runtimeModes: ["full-access", "auto"], models: [{ slug: "gemini-4-neon", name: "Gemini 4 Neon" }] },
        { instanceId: "claude", driver: "claude", name: "Claude", enabled: true, runtimeModes: ["full-access", "auto"], models: [{ slug: "claude-sonnet-4", name: "Claude Sonnet" }] },
        { instanceId: "dsh-acp", driver: "acpRegistry", name: "DSH ACP", enabled: true, runtimeModes: ["full-access", "auto"], models: [{ slug: "deepseek-v4.1-flash", name: "DeepSeek V4.1" }] },
      ];
      let mockCheckpoints = [];
      let mockCheckpointSeq = 0;
      const mockLongTextA = ("ALPHA_CCR_LINE " + "x".repeat(70) + "\n").repeat(65);
      let mockCcrBlobs = [
        { refId: "ccr-mock-1", projectKey: "proj-1", kind: "command", title: "node --test core.mjs", rawText: mockLongTextA, rawChars: mockLongTextA.length, crushedChars: 380, createdAt: "2026-12-31T10:00:00.000Z", lastAccessedAt: "2026-12-31T10:00:00.000Z" },
        { refId: "ccr-mock-2", projectKey: "proj-2", kind: "tool", title: "read_file docs.md", rawText: "BETA_DOCS_CONTENT ".repeat(40), rawChars: 720, crushedChars: 180, createdAt: "2026-12-20T09:00:00.000Z", lastAccessedAt: "2026-12-20T09:00:00.000Z" },
      ];
      const buildMockCcrStats = (pk = "") => {
        const filt = pk ? mockCcrBlobs.filter((b) => b.projectKey === pk) : mockCcrBlobs;
        const projMap = new Map();
        for (const b of mockCcrBlobs) projMap.set(b.projectKey, (projMap.get(b.projectKey) || 0) + 1);
        const totalSavedChars = mockCcrBlobs.reduce((n, b) => n + Math.max(0, b.rawChars - b.crushedChars), 0);
        const filtSavedChars = filt.reduce((n, b) => n + Math.max(0, b.rawChars - b.crushedChars), 0);
        return {
          ok: true,
          hasFts: true,
          projectKey: pk,
          totalBlobs: mockCcrBlobs.length,
          totalSavedChars,
          totalSavedTokens: Math.round(totalSavedChars / 3.8),
          filteredBlobs: filt.length,
          filteredSavedTokens: Math.round(filtSavedChars / 3.8),
          projects: [...projMap.entries()].map(([projectKey, count]) => ({ projectKey, count })),
          projectMemories: 1,
          recentRefs: filt.slice(0, 8).map(({ rawText, ...rest }) => rest),
        };
      };
      let mockProjectMemory = {
        projectKey: "proj-1",
        workspaceRoot: "",
        goal: "Polish v0.18.0 lineage, CCR panel & cross-agent handoff",
        verified: ["37/37 core tests passed", "Banner clipping fixed"],
        deadEnds: ["Do not wrap ComposerBanner in extra div"],
        todos: ["Verify 2x dark/light Dock screenshots"],
        lockedEntities: ["server.mjs:2600", "v0.18.0"],
        refIds: ["ccr-mock-1"],
        lastDriver: "antigravity",
        lastModel: "gemini-4-neon",
        lastThreadId: "th-prev-ag",
        updatedAt: new Date(Date.now() - 3600 * 1000).toISOString(),
      };
      const mockXRay = {
        totalEstimatedTokens: 92000,
        estimatedUsedTokens: 86000,
        categories: [
          { id: "user", tokens: 6000, pct: 7, count: 8 },
          { id: "assistant", tokens: 18000, pct: 20, count: 9 },
          { id: "commands", tokens: 38000, pct: 41, count: 16 },
          { id: "tools", tokens: 24000, pct: 26, count: 22 },
          { id: "reasoning", tokens: 6000, pct: 6, count: 10 },
        ],
        topConsumers: [
          { itemId: "ti-cmd-1", type: "command_execution", label: "node --test tests/test_prism_core.mjs", tokens: 14200 },
          { itemId: "ti-tool-2", type: "dynamic_tool", label: "read_file server.mjs", tokens: 9800 },
        ],
        prunedDuplicates: 3,
        isEstimated: true,
      };
      window.__t3pSent = [];
      window.__t3pOpened = null;
      const mockUseSend = () => (req) => {
        if (!req || !req.target || (!req.target.threadId && !req.target.newThread) || !req.model || !String(req.text || "").trim()) {
          return Promise.reject(new Error("Invalid send payload"));
        }
        if (mockDeferredSend) {
          return new Promise((resolve, reject) => {
            mockPendingSends.push({ req, resolve, reject });
          });
        }
        if (mockSendError) return Promise.reject(new Error(mockSendError));
        if (req.target.newThread) {
          const newId = "handoff-" + (++mockNewThreadSeq);
          window.__t3pSent.push({ newThread: req.target.newThread, threadId: newId, instanceId: req.instanceId, model: req.model, text: String(req.text) });
          return Promise.resolve({ environmentId: "local", threadId: newId });
        }
        window.__t3pSent.push({ threadId: req.target.threadId, model: req.model, text: String(req.text) });
        return Promise.resolve({ environmentId: "local", threadId: req.target.threadId });
      };
      let mockDisposers = [];
      let mockGetTextOverride = undefined;
      const host = {
        onDispose(fn) { if (typeof fn === "function") mockDisposers.push(fn); },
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
        register(slot, Comp, { order = 0 } = {}) {
          if (!slots[slot]) slots[slot] = [];
          Comp.__mockOrder = order;
          slots[slot].push(Comp);
          slots[slot].sort((a, b) => a.__mockOrder - b.__mockOrder);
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
          subscribe: (k, fn) => {
            if (!storeSubs.has(k)) storeSubs.set(k, []);
            storeSubs.get(k).push(fn);
            return () => {
              const arr = storeSubs.get(k);
              if (!arr) return;
              const idx = arr.indexOf(fn);
              if (idx >= 0) arr.splice(idx, 1);
            };
          },
        },
        composer: {
          getText: () => {
            if (mockGetTextThrow) throw new Error(mockGetTextThrow);
            return mockGetTextOverride !== undefined ? mockGetTextOverride : document.getElementById("composer-input").value;
          },
          setText: (t) => { document.getElementById("composer-input").value = String(t); return true; },
          insert: (t) => { const el = document.getElementById("composer-input"); el.value = el.value ? el.value + "\n" + String(t) : String(t); return true; },
          focus: () => document.getElementById("composer-input").focus(),
        },
        agent: {
          providers: () => mockProviders,
          useProviders: () => mockProviders,
          useThreads: () => mockThreads,
          useProjects: () => mockProjects,
          useLimits: () => mockLimits,
          useSend: mockUseSend,
          open: (ref) => { window.__t3pOpened = ref; },
        },
        dom: {
          composer: () => document.querySelector('[data-slot="composer-host"]'),
        },
        ui: {
          ComposerBanner: (item) =>
            createElement(
              "div",
              { "data-slot": "composer-banner-attachment" },
              createElement(
                "div",
                { "data-composer-banner-surface": "attached", "data-variant": item?.variant || "default", role: item?.variant === "error" || item?.variant === "warning" ? "alert" : undefined },
                createElement(
                  "div",
                  { className: "mock-banner-row" },
                  createElement("span", { style: { display: "inline-flex", flexShrink: 0 } }, item?.icon || null),
                  createElement(
                    "div",
                    { className: "mock-banner-content" },
                    createElement("span", { className: "mock-banner-title" }, item?.title || ""),
                    item?.description ? createElement("span", { className: "mock-banner-desc" }, item.description) : null
                  ),
                  createElement(
                    "div",
                    { className: "mock-banner-actions" },
                    item?.actions || null,
                    item?.onDismiss
                      ? createElement(
                          "button",
                          {
                            type: "button",
                            className: "mock-banner-dismiss",
                            "aria-label": item?.dismissLabel || "Dismiss warning",
                            "data-t3p-guard-dismiss": "1",
                            onClick: item.onDismiss,
                          },
                          "×"
                        )
                      : null
                  )
                )
              )
            ),
        },
        server: {
          call: async (name, params) => {
            if (name === "ping") return { ok: true, version: "0.22.4", platform: "win32" };
            if (name === "translate-thought" || name === "translate-thought-test") {
              return { ok: true, text: "正在核对布局并验证无回归。", cached: false, provider: params?.provider || "free" };
            }
            if (name === "home-studio-stats") {
              const days182 = [];
              for (let i = 0; i < 182; i += 1) {
                const d = new Date(Date.UTC(2027, 0, 1) - (181 - i) * 86400000);
                const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
                const seed = ((i * 37 + (i % 7) * 13 + Math.floor(i / 5) * 17) % 19);
                const weekend = (i % 7 === 0 || i % 7 === 1);
                const lv = i >= 175 ? (i === 181 ? 4 : i % 2 === 0 ? 3 : 2) : (weekend && seed < 12) ? 0 : seed < 7 ? 0 : seed < 11 ? 1 : seed < 15 ? 2 : seed < 18 ? 3 : 4;
                const tokens = lv === 0 ? 0 : lv * 22000 + (seed % 9) * 1800;
                days182.push({ date: key, turns: lv * 3, threads: lv === 0 ? 0 : Math.max(1, lv), tokens, cachedTokens: Math.round(tokens * 0.86), inputTokens: tokens });
              }
              const days = days182.slice(-90);
              const isProj = Boolean(params?.projectId);
              return {
                ok: true,
                dbStatus: "ok",
                scope: isProj ? "project" : "all",
                projectId: isProj ? String(params.projectId) : "",
                truncated: false,
                hasActivity: true,
                days,
                days182,
                totals: {
                  all: isProj
                    ? { tokens: 1240000, cachedTokens: 1080000, inputTokens: 1240000, cacheHitPct: 87.1, threads: 36, turns: 128, activeDays: 29, completedTasks: 24, topModel: "Gemini Neon" }
                    : { tokens: 3560000, cachedTokens: 3075000, inputTokens: 3560000, cacheHitPct: 86.4, threads: 128, turns: 420, activeDays: 74, completedTasks: 86, topModel: "Gemini Neon" },
                  d30: isProj
                    ? { tokens: 680000, cachedTokens: 590000, inputTokens: 680000, cacheHitPct: 86.8, threads: 18, turns: 64, activeDays: 14, completedTasks: 12, topModel: "Gemini Neon" }
                    : { tokens: 1840000, cachedTokens: 1590000, inputTokens: 1840000, cacheHitPct: 86.4, threads: 64, turns: 210, activeDays: 26, completedTasks: 44, topModel: "Gemini Neon" },
                  d7: { tokens: 420000, cachedTokens: 363000, inputTokens: 420000, cacheHitPct: 86.4, threads: 19, turns: 58, activeDays: 7, completedTasks: 14, topModel: "Gemini Neon" },
                },
                streakDays: 14,
                peakHourStart: 20,
                peakHourEnd: 23,
                prismHub: { ccrSavedTokens: 412000, ccrSavedPct: 78, ccrBlobCount: 24, ccrDbBytes: 14889779, memoryCount: 6 },
              };
            }
            if (name === "thread-telemetry") return mockTelemetry;
            if (name === "context-xray") return { ok: true, threadId: params?.threadId || "th-1", xray: mockXRay, estimatedUsedTokens: mockXRay.estimatedUsedTokens, compactionCount: 0 };
            if (name === "build-capsule") {
              const tid = params?.threadId || "th-1";
              const md = "# 上下文记忆胶囊 · Demo\n\n## 1. 原始目标与硬红线\n- 完成 v0.16.0\n\n## 6. 精确溯源回查指针\n- 原会话 ID: `" + tid + "`\n- 回查命令: `t3_thread_read({ threadId: \"" + tid + "\", view: \"activity\", maxCharsPerItem: 4000 })`";
              const capsule = { markdown: md, estimatedTokens: 420, rawEstimatedTokens: 86000, savedTokens: 85580, compressionRatioPct: 99, sectionsCount: 6, omittedItemIds: ["ti-cmd-1"], filePaths: ["server.mjs"], generatedAt: new Date().toISOString() };
              let checkpoint = null;
              if (params?.saveCheckpoint) {
                checkpoint = { id: "cp-mock-" + (++mockCheckpointSeq), threadId: params?.threadId || "th-1", createdAt: new Date().toISOString(), reason: params?.reason || "snapshot", estimatedTokens: 420, rawEstimatedTokens: 86000, savedTokens: 85580, compressionRatioPct: 99, preview: "完成 v0.16.0 · 原会话", markdown: md };
                mockCheckpoints = [checkpoint, ...mockCheckpoints].slice(0, 5);
              }
              return { ok: true, threadId: params?.threadId || "th-1", capsule, xray: mockXRay, checkpoint };
            }
            if (name === "list-checkpoints") return { ok: true, threadId: params?.threadId || "th-1", checkpoints: mockCheckpoints };
            if (name === "delete-checkpoint") {
              mockCheckpoints = mockCheckpoints.filter((c) => c.id !== params?.checkpointId);
              return { ok: true, threadId: params?.threadId || "th-1", checkpoints: mockCheckpoints };
            }
            if (name === "ccr-stats") return buildMockCcrStats(String(params?.projectKey || ""));
            if (name === "ccr-search") {
              const refId = String(params?.refId || "").trim();
              if (refId) {
                const row = mockCcrBlobs.find((b) => b.refId === refId);
                if (!row) return { ok: false, error: "not_found", hits: [] };
                const off = Math.max(0, Number(params?.offset) || 0);
                const lim = Math.max(200, Number(params?.limit) || 4000);
                const slice = row.rawText.slice(off, off + lim);
                return { ok: true, mode: "ref", refId: row.refId, title: row.title, rawChars: row.rawChars, storedChars: row.rawText.length, truncated: false, nextOffset: off + slice.length < row.rawText.length ? off + slice.length : null, text: slice, hits: [] };
              }
              const q = String(params?.query || "").toLowerCase();
              const pk = String(params?.projectKey || "");
              const hits = mockCcrBlobs
                .filter((b) => (!pk || b.projectKey === pk) && (!q || b.title.toLowerCase().includes(q) || b.rawText.toLowerCase().includes(q)))
                .map(({ rawText, ...rest }) => ({ ...rest, snippet: rawText.slice(0, 120) }));
              return { ok: true, mode: "search", query: q, hasFts: true, hits };
            }
            if (name === "ccr-prune") {
              const delId = String(params?.deleteRefId || "").trim();
              const pk = String(params?.projectKey || "");
              let deleted = 0;
              if (delId) {
                const before = mockCcrBlobs.length;
                mockCcrBlobs = mockCcrBlobs.filter((b) => b.refId !== delId);
                deleted = before - mockCcrBlobs.length;
              } else {
                const before = mockCcrBlobs.length;
                const cutoff = Date.now() - Math.max(0, Number(params?.maxAgeDays ?? 7)) * 86400000;
                mockCcrBlobs = mockCcrBlobs.filter((b) => {
                  if (pk && b.projectKey !== pk) return true;
                  return Date.parse(b.lastAccessedAt || b.createdAt) >= cutoff;
                });
                deleted = before - mockCcrBlobs.length;
              }
              return { ok: true, deletedCount: deleted, stats: buildMockCcrStats(pk) };
            }
            if (name === "project-memory") {
              const pk = String(params?.projectKey || "");
              if (pk === "proj-1") return { ok: true, projectKey: "proj-1", memory: mockProjectMemory };
              return { ok: true, projectKey: pk, memory: null };
            }
            if (name === "project-memory-mutate") {
              const pk = String(params?.projectKey || "");
              if (pk !== "proj-1" || !mockProjectMemory) return { ok: true, cleared: false, removed: false, projectKey: pk, memory: null };
              if (params?.action === "clear") {
                mockProjectMemory = null;
                return { ok: true, cleared: true, projectKey: "proj-1", memory: null };
              }
              if (params?.action === "remove_item") {
                const fld = String(params?.field || "");
                const val = String(params?.value || "");
                if (!Array.isArray(mockProjectMemory[fld])) return { ok: false, error: "invalid_memory_field_or_value", memory: mockProjectMemory };
                const nextArr = mockProjectMemory[fld].filter((x) => x !== val);
                mockProjectMemory = { ...mockProjectMemory, [fld]: nextArr, updatedAt: new Date().toISOString() };
                return { ok: true, removed: true, projectKey: "proj-1", memory: mockProjectMemory };
              }
              return { ok: false, error: "invalid_memory_action", memory: mockProjectMemory };
            }
            return mockSnapshot;
          },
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
        const effortSlots = effortVisible ? slots["composer.effort"].slice(-1) : [];
        if (effortVisible && effortExtra) effortSlots.push(() =>
          createElement("div", { className: "mock-effort-extra" },
            createElement("button", { type: "button", "data-effort-row": "true", tabIndex: -1 },
              createElement("span", null, createElement("span", { className: "mock-effort-sub" }, "Cyber Access"), createElement("span", null, lang === "en" ? "Standard" : "标准")),
              createElement("span", null, "›"))));
        mountSlot("slot-effort", effortSlots, {
          label: effortTitle,
          steps: effortSteps,
          activeIndex: effortIdx,
          disabled: effortDisabled,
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

      // The real T3 picker handles vertical navigation in capture phase, including a
      // separate option after the slider. The range owns the arrow keys between stops.
      document.getElementById("slot-effort").addEventListener("keydown", (e) => {
        if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
        const rows = [...e.currentTarget.querySelectorAll("[data-effort-row]:not(:disabled)")];
        const index = rows.indexOf(document.activeElement);
        if (index < 0) return;
        e.preventDefault();
        rows[Math.max(0, Math.min(rows.length - 1, index + (e.key === "ArrowDown" ? 1 : -1)))].focus();
      }, true);

      window.__t3pTest = {
        host,
        commands,
        setTelemetry(next) { mockTelemetry = next; },
        setLang(next) { lang = next; langSubs.forEach((f) => f()); scheduleRender(); },
        setChat(patch) { activeChat = { ...activeChat, ...patch }; scheduleRender(); },
        setDark(on) { document.documentElement.classList.toggle("dark", Boolean(on)); scheduleRender(); },
        showSettings(on) { document.getElementById("slot-settings").style.display = on ? "block" : "none"; scheduleRender(); },
        configureEffort({ title, model, steps, index, extra, disabled }) {
          effortTitle = title;
          effortIdx = index;
          window.__t3pEffortIdx = index;
          effortSteps = steps;
          effortDisabled = !!disabled;
          effortExtra = !!extra;
          const hd = document.querySelector(".mock-effort-hd");
          hd.firstElementChild.textContent = title;
          hd.lastElementChild.textContent = model;
          document.getElementById("slot-effort").scrollTop = 0;
          scheduleRender();
        },
        showEffort(on) {
          effortVisible = Boolean(on);
          document.getElementById("effort-pop").classList.toggle("is-open", effortVisible);
          scheduleRender();
        },
        setSendError(msg) { mockSendError = msg || null; },
        setDeferredSend(on) { mockDeferredSend = Boolean(on); if (!on) mockPendingSends.length = 0; },
        getPendingSendCount() { return mockPendingSends.length; },
        rejectPendingSend(msg) {
          const item = mockPendingSends.shift();
          if (item) item.reject(new Error(msg || "Network down"));
        },
        resolvePendingSend() {
          const item = mockPendingSends.shift();
          if (item) {
            window.__t3pSent.push({ threadId: item.req.target.threadId, model: item.req.model, text: String(item.req.text) });
            item.resolve({ environmentId: "local", threadId: item.req.target.threadId });
          }
        },
        setGetTextOverride(v) { mockGetTextOverride = v; },
        setGetTextThrow(msg) { mockGetTextThrow = msg || null; },
        setThreads(list) { mockThreads.splice(0, mockThreads.length, ...list); scheduleRender(); },
        getDisposerCount() { return mockDisposers.length; },
        getStoreSubCount() {
          let n = 0;
          for (const arr of storeSubs.values()) n += arr.length;
          return n;
        },
        runDisposers() {
          while (mockDisposers.length) {
            const fn = mockDisposers.pop();
            try { fn(); } catch {}
          }
        },
        clearSent() { window.__t3pSent = []; },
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
    background: #f4f4f5;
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
    background: #ffffff;
    border: 1px solid rgba(24, 24, 27, 0.09);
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
    color: #71717a;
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
    background: radial-gradient(72% 58% at 50% 60%, var(--cell-glow, rgba(59, 130, 246, 0.14)) 0%, transparent 74%), #fafafa;
    border: 1px solid rgba(24, 24, 27, 0.07);
  }
  .row.dark .cell {
    background: radial-gradient(72% 58% at 50% 60%, var(--cell-glow, rgba(59, 130, 246, 0.22)) 0%, transparent 74%), #0c0d10;
    border-color: rgba(255, 255, 255, 0.07);
  }
  .cell[data-t3p-tone="standby"] { --cell-glow: rgba(148, 163, 184, 0.08); }
  .cell[data-t3p-tone="cobalt"] { --cell-glow: rgba(37, 99, 235, 0.14); }
  .cell[data-t3p-tone="amber"] { --cell-glow: rgba(234, 88, 12, 0.15); }
  .cell[data-t3p-tone="platinum"] { --cell-glow: rgba(5, 150, 105, 0.14); }
  .cell[data-t3p-tone="iris"] { --cell-glow: rgba(124, 58, 237, 0.15); }
  .cell[data-t3p-tone="critical"] { --cell-glow: rgba(225, 29, 72, 0.16); }
  .row.dark .cell[data-t3p-tone="standby"] { --cell-glow: rgba(161, 161, 170, 0.08); }
  .row.dark .cell[data-t3p-tone="cobalt"] { --cell-glow: rgba(59, 130, 246, 0.24); }
  .row.dark .cell[data-t3p-tone="amber"] { --cell-glow: rgba(249, 115, 22, 0.24); }
  .row.dark .cell[data-t3p-tone="platinum"] { --cell-glow: rgba(16, 185, 129, 0.22); }
  .row.dark .cell[data-t3p-tone="iris"] { --cell-glow: rgba(139, 92, 246, 0.26); }
  .row.dark .cell[data-t3p-tone="critical"] { --cell-glow: rgba(244, 63, 94, 0.25); }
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


def assert_hero_painted(page, selector: str, renderer: str | None = None) -> None:
    # Even a transparent WebGL loss placeholder can produce a >1.5 KB PNG. Read the actual frame.
    state = page.locator(selector).evaluate("""c => {
      const renderer=c.dataset.t3pRenderer;
      const ctx=c.getContext(renderer === 'webgl2' ? 'webgl2' : '2d');
      const probe=document.createElement('canvas');
      probe.width=c.width; probe.height=c.height;
      const p=probe.getContext('2d');
      p.drawImage(c,0,0);
      const rgba=p.getImageData(0,0,c.width,c.height).data;
      let pixels=0;
      for (let i=3;i<rgba.length;i+=4) if (rgba[i]>96) ++pixels;
      return {renderer, alive:!!ctx && !ctx.isContextLost?.(), pixels,
              visible:!!c.offsetWidth, total:c.width*c.height};
    }""")
    assert state["visible"] and state["alive"] and state["pixels"] > 0.06 * state["total"], state
    if renderer:
        assert state["renderer"] == renderer, state


def check_canvas_recovery(page) -> None:
    selector = '#slot-settings [data-t3p-vial-canvas="hero"]'
    for visible in (True, False, True):
        page.evaluate("on => window.__t3pTest.showSettings(on)", visible)
        page.wait_for_timeout(140)
        if visible:
            assert_hero_painted(page, selector, "webgl2")
    for expected in ("webgl2", "2d"):
        page.locator(selector).evaluate("""canvas => {
          window.__oldHero = canvas;
          canvas.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext();
        }""")
        page.wait_for_function("""selector => {
          const c=document.querySelector(selector);
          return c && c !== window.__oldHero && c.dataset.t3pRenderer && c.width > 0;
        }""", arg=selector, timeout=10000)
        assert_hero_painted(page, selector, expected)
    page.evaluate("() => {delete window.__oldHero; window.__t3pTest.showSettings(false);}")
    print("VIAL_REOPEN_AND_RECOVERY_OK webgl2->webgl2->2d")


def check_effort_panel(page, do_shots: bool) -> None:
    def case(title, model, labels, index, extra=False):
        return dict(title=title, model=model, index=index, extra=extra, steps=[
            dict(id=label.lower().replace(" ", "-"), label=label, isDefault=extra and label == "Medium")
            for label in labels
        ])

    four = case("Reasoning effort", "DeepSeek V4.1 Flash (OpenCode Go)", ["Provider default", "Low", "Medium", "High"], 2)
    seven = case("Reasoning", "6.3 Astra", ["Low", "Medium", "High", "Extra High", "Max", "Ultra", "Persistent"], 6, True)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.register("composer.effort", () => t.host.h("div", { id: "other-slider" }, "Other"));
      t.showEffort(true);
    }""")
    assert page.locator("#other-slider").count() == 0
    slider = page.locator(".t3p-effort-input")
    panel = page.locator("#effort-pop")

    def render(cfg, dark=False, lang="zh"):
        page.evaluate("""([cfg,dark,lang]) => {
          const t=window.__t3pTest;
          t.setLang(lang); t.setDark(dark); t.configureEffort(cfg); t.flush();
        }""", [cfg, dark, lang])
        page.wait_for_timeout(180)

    def geometry():
        return page.evaluate("""() => {
          const root=document.querySelector("[data-model-picker-effort]");
          const port=root.lastElementChild, title=root.querySelector(".mock-effort-hd");
          const el=k=>root.querySelector(".t3p-effort-"+k);
          const rect=e=>e.getBoundingClientRect(), center=e=>rect(e).y+rect(e).height/2;
          const labels=[...root.querySelectorAll(".t3p-effort-label")];
          const dots=[...root.querySelectorAll(".t3p-effort-dot")];
          const selected=el("label.is-active"), extra=port.querySelector(".mock-effort-extra");
          const overflow=[title.lastElementChild,...labels,...root.querySelectorAll(".t3p-effort-name")]
            .some(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1);
          return {
            heading:title.firstElementChild.textContent,
            beforeContent:getComputedStyle(title,"::before").content,
            count:labels.length,
            allText:title.textContent + " " + root.querySelector(".t3p-effort").textContent,
            hasOriginal:root.querySelectorAll(".t3p-effort-original").length,
            clipped:overflow||port.scrollWidth>port.clientWidth+1,
            vertical:port.scrollHeight-port.clientHeight,
            outside:!!extra && rect(extra).bottom>rect(port).bottom+0.5,
            drift:Math.max(...labels.map((l,i)=>Math.abs(center(l)-center(dots[i])))),
            thumb:Math.abs(center(selected)-center(el("thumb"))),
            ordered:labels.every((l,i)=>!i||rect(l).bottom<=rect(labels[i-1]).top+0.25),
            header:Math.abs(rect(el("rail")).left-rect(title).left),
            badge:el("default") ? rect(el("default")).left-rect(el("default").previousElementSibling).right : null,
            badgeText:el("default") ? el("default").textContent : null,
          };
        }""")

    for width in (1440, 1920, 390):
        page.set_viewport_size({"width": width, "height": 800})
        for dark in (False, True):
            for cfg in (four, seven):
                render(cfg, dark, lang="zh")
                geo = geometry()
                assert geo["heading"] == cfg["title"] and geo["beforeContent"] in ("none", '""'), geo
                assert geo["hasOriginal"] == 0 and not CJK_RE.search(geo["allText"]), geo
                assert geo["badgeText"] in (None, "Default") and geo["count"] == len(cfg["steps"]), geo
                assert not geo["clipped"] and geo["vertical"] <= 1 and not geo["outside"], (width, geo)
                assert geo["drift"] < 0.5 and geo["thumb"] < 0.5 and geo["ordered"], geo
                assert geo["header"] < 0.5 and (geo["badge"] is None or geo["badge"] >= 4), geo
                if _save_shot(f"effort-{geo['count']}-{'dark' if dark else 'light'}.png", do_shots and width == 1440):
                    theme = "dark" if dark else "light"
                    panel.screenshot(path=str(SHOT_DIR / f"effort-{geo['count']}-{theme}.png"))

    # Verify live Model Picker carrier color switching + 3-tier starlight states (explicitly in accentTone="auto")
    page.evaluate("() => { window.__t3pTest.host.storage.set('accentTone', 'auto'); window.__t3pTest.flush(); }")
    page.wait_for_timeout(80)
    page.set_viewport_size({"width": 1440, "height": 820})
    for mdl, expected_tone in (
        ("DeepSeek V4.1 Flash (OpenCode Go)", "cobalt"),
        ("Claude Opus 5.5", "amber"),
        ("6.3 Astra", "platinum"),
        ("Gemini 4 Neon", "iris"),
    ):
        render(case("Reasoning effort", mdl, ["Provider default", "Low", "Medium", "High"], 3), dark=True)
        ev = page.evaluate("""() => {
          const root = document.querySelector('[data-t3p-effort-slider="1"]');
          const sa = root.querySelector('.t3p-effort-stars-a');
          return {
            tone: root.getAttribute('data-t3p-tone'),
            tier: root.getAttribute('data-tier'),
            starsOpacity: sa ? parseFloat(getComputedStyle(sa).opacity || '0') : -1,
          };
        }""")
        assert ev["tone"] == expected_tone, (mdl, ev)
        assert ev["tier"] == "high" and ev["starsOpacity"] > 0.2, (mdl, ev)
        if _save_shot("effort-claude-dark.png", do_shots and expected_tone == "amber"):
            panel.screenshot(path=str(SHOT_DIR / "effort-claude-dark.png"))
        if _save_shot("effort-gemini-dark.png", do_shots and expected_tone == "iris"):
            panel.screenshot(path=str(SHOT_DIR / "effort-gemini-dark.png"))

    render(case("Reasoning effort", "DeepSeek V4.1 Flash (OpenCode Go)", ["Provider default", "Low", "Medium", "High"], 0), dark=True)
    low_ev = page.evaluate("""() => {
      const root = document.querySelector('[data-t3p-effort-slider="1"]');
      const fill = root.querySelector('.t3p-effort-fill');
      return {
        tier: root.getAttribute('data-tier'),
        fillOpacity: fill ? parseFloat(getComputedStyle(fill).opacity || '1') : -1,
      };
    }""")
    assert low_ev["tier"] == "low" and low_ev["fillOpacity"] == 0, low_ev
    if _save_shot("effort-low-dark.png", do_shots):
        panel.screenshot(path=str(SHOT_DIR / "effort-low-dark.png"))

    page.evaluate("() => { window.__t3pTest.host.storage.set('accentTone', 'cobalt'); window.__t3pTest.flush(); }")
    page.wait_for_timeout(60)
    page.set_viewport_size({"width": 1440, "height": 820})
    render(seven, lang="en")
    assert page.locator(".mock-effort-hd span[dir]").is_visible()
    assert page.locator(".t3p-effort-original").count() == 0 and not geometry()["clipped"]
    assert slider.get_attribute("aria-orientation") == "vertical"
    slider.focus()
    slider.press("ArrowDown")
    assert page.evaluate("window.__t3pEffortIdx") == 5
    slider.press("Home")
    assert page.evaluate("window.__t3pEffortIdx") == 0
    slider.press("ArrowDown")
    assert page.locator(".mock-effort-extra button").evaluate("el=>el===document.activeElement")
    page.keyboard.press("ArrowUp")
    assert slider.evaluate("el=>el===document.activeElement")
    slider.press("End")
    assert page.evaluate("window.__t3pEffortIdx") == 6
    render(four)
    track = page.locator(".t3p-effort-track").bounding_box()
    x = track["x"] + track["width"] / 2
    y = lambda n: track["y"] + track["height"] * (n + 0.5) / 4
    page.mouse.move(x, y(1))
    page.mouse.down()
    page.mouse.move(x, y(3), steps=8)
    assert page.evaluate("window.__t3pEffortIdx") == 2, "Drag preview must not commit early"
    page.mouse.up()
    assert page.evaluate("window.__t3pEffortIdx") == 0
    for i in range(4):
        page.mouse.click(x, y(i))
        assert page.evaluate("window.__t3pEffortIdx") == 3 - i
    render({**four, "disabled": True})
    assert slider.is_disabled() and page.locator(".t3p-effort-label:disabled").count() == 4
    render(case("Custom effort", "New model", ["Auto"], 0))
    assert slider.is_disabled() and geometry()["thumb"] < 0.5
    render(case("Custom effort", "Model-" + "X" * 28, ["Provider specific novel mode", "High"], 1))
    assert not geometry()["clipped"] and page.locator(".mock-effort-hd span[dir]").is_visible()
    page.evaluate("() => window.__t3pTest.showEffort(false)")
    assert page.locator("[data-t3p-effort-slider]").count() == 0
    print("EFFORT_PANEL_OK viewports=1440,1920,390 themes=light,dark")


def check_draft_vault(page, do_shots: bool) -> None:
    page.evaluate("""() => {
      const t=window.__t3pTest;
      t.setDark(false); t.setLang("zh");
      t.host.storage.set("draftAutoSave", false);
      t.host.storage.set("draftVault", Object.fromEntries(Array.from({length:12}, (_,i) =>
        ["old-"+i, {text:({0:"先核对版本和校验值，再打包。",11:"对比亮色和暗色下的按钮对齐",10:"检查精简模式的文字间距",9:"补充键盘操作的回归测试"})[i] || "示例草稿 "+i,
            at:Date.now()-(12-i)*60000, model:"6.3 Astra", pinned:i===0}])));
    }""")
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="context"]')
    rows = page.locator("[data-t3p-vault-key]")
    count = page.locator("[data-t3p-vault-count]")
    assert count.inner_text() == "5/5" and rows.count() == 5
    assert rows.first.get_attribute("data-t3p-vault-key") == "old-0"
    assert rows.last.get_attribute("data-t3p-vault-key") == "old-8"
    def vault():
        return page.evaluate("() => window.__t3pTest.host.storage.get('draftVault', {})")
    def compose(text):
        page.evaluate("s=>window.__t3pTest.host.composer.setText(s)", text)
    def text():
        return page.locator("#composer-input").input_value()

    assert len(vault()) == 12, "Opening a legacy vault must not delete user data"
    for version in (1, 2, 3, 4, 4):
        compose("整理发布记录，第 %d 版" % version)
        page.click("[data-t3p-vault-backup]")
    saved = vault()
    assert len(saved) == 5 and "old-0" in saved and "old-8" not in saved
    assert [v["text"] for v in saved["local:th-1"]["versions"]] == ["整理发布记录，第 %d 版" % i for i in (4, 3, 2)]
    assert rows.count() == 5 and count.inner_text() == "5/5"
    page.click('[data-t3p-vault-ver="1"]')
    page.click('[data-t3p-vault-replace="local:th-1"]')
    assert text() == "整理发布记录，第 3 版"
    page.click('[data-t3p-vault-append="local:th-1"]')
    assert text().count("第 3 版") == 2
    page.click('[data-t3p-vault-ver="0"]')
    rects = page.locator("[data-t3p-vault-replace]").evaluate_all("els => els.map(e=>e.getBoundingClientRect().right)")
    assert max(rects) - min(rects) < 0.5, f"Vault buttons misaligned: {rects}"
    if _save_shot("draft-vault-light.png", do_shots):
        page.locator("[data-t3p-vault-count]").evaluate("el=>el.scrollIntoView({block:'start'})")
        page.mouse.move(0, 0)
        page.wait_for_timeout(160)
        for theme in ("light", "dark"):
            page.evaluate("dark=>window.__t3pTest.setDark(dark)", theme == "dark")
            page.wait_for_timeout(180)
            page.locator('[data-t3p-mode="dock"]').screenshot(path=str(SHOT_DIR / f"draft-vault-{theme}.png"))
        page.evaluate("()=>window.__t3pTest.setDark(false)")
    for key in list(saved):
        if not saved[key]["pinned"]:
            page.click(f'[data-t3p-vault-pin="{key}"]')
    assert len(vault()) == 5 and all(row["pinned"] for row in vault().values())
    page.evaluate("""() => window.__t3pTest.setChat({threadKey:'local:th-6', threadId:'th-6', driver:'codex', model:'gpt-6.3-astra',
       context:{usedTokens:193000, maxTokens:200000, autoCompactThreshold:170000}})""")
    compose("不能丢掉的第六份草稿")
    page.click("[data-t3p-vault-backup]")
    assert "均已置顶" in page.locator("[data-t3p-toast]").inner_text()
    assert rows.count() == 5 and "local:th-6" not in vault()
    page.click("[data-t3p-dock-close]")
    page.click('[data-t3p-guard-action="compact"]')
    assert text() == "不能丢掉的第六份草稿"
    page.click('[data-t3p-vial-trigger="1"]')
    page.click('[data-t3p-action="compact"]')
    assert text() == "不能丢掉的第六份草稿"
    page.keyboard.press("Escape")
    page.evaluate("() => window.__t3pTest.commands['compact-safe'].run()")
    assert text() == "不能丢掉的第六份草稿"
    page.click('[data-t3p-header-trigger="1"]')
    page.locator('[data-t3p-vault-key="old-0"] .is-danger').click()
    assert rows.count() == 4 and count.inner_text() == "4/5" and len(vault()) == 4
    page.click("[data-t3p-dock-close]")
    page.evaluate("""async () => {
      const t=window.__t3pTest, st=t.host.storage, save=st.set;
      st.set=(k,v)=> k==="draftVault" ? Promise.reject(new Error("test write failure")) : save(k,v);
      await t.commands["compact-safe"].run();
      st.set=save;
    }""")
    assert "保存失败" in page.locator("[data-t3p-toast]").inner_text()
    assert text() == "不能丢掉的第六份草稿" and len(vault()) == 4
    page.evaluate("""async () => {
      const t=window.__t3pTest, st=t.host.storage, save=st.set;
      st.set=async (k,v)=> {
        if (k==="draftVault") t.host.composer.setText("保存中继续编辑");
        return save(k,v);
      };
      await t.commands["compact-safe"].run();
      st.set=save;
    }""")
    assert text() == "保存中继续编辑" and len(vault()) == 5
    page.evaluate("() => window.__t3pTest.commands['compact-safe'].run()")
    assert text() == "保存中继续编辑" and vault()["local:th-6"]["text"] == "保存中继续编辑"
    page.click('[data-t3p-header-trigger="1"]')
    assert rows.count() == 5 and count.inner_text() == "5/5"
    page.click("[data-t3p-dock-close]")
    # Verify 700ms rapid thread-switch draft anti-crosstalk guard
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.storage.set("draftAutoSave", true);
      t.host.storage.set("draftVault", {});
      t.setChat({ threadKey: "local:sw-a", threadId: "sw-a", working: false });
      t.flush();
    }""")
    page.wait_for_timeout(120)
    page.evaluate("""() => {
      const inp = document.getElementById("composer-input");
      inp.value = "thread A secret draft";
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }""")
    page.wait_for_timeout(150)
    page.evaluate("""() => {
      window.__t3pTest.setChat({ threadKey: "local:sw-b", threadId: "sw-b", working: false });
      window.__t3pTest.flush();
    }""")
    page.wait_for_timeout(850)
    sw_vault = vault()
    assert "local:sw-b" not in sw_vault, f"Draft from sw-a leaked into sw-b: {sw_vault}"
    print("DRAFT_VAULT_OK legacy=12 active=5 versions=3 pin/delete/restore/append/compact/write-failure/edited/anti-crosstalk")


def check_active_compaction(page) -> None:
    def sent():
        return page.evaluate("() => window.__t3pSent.slice()")

    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setDark(false); t.setLang("zh");
      t.setSendError(null); t.clearSent();
      t.host.storage.set("draftVault", {});
      t.host.storage.set("autoCompact", true);
      t.host.storage.set("guardThreshold", "85");
      t.setChat({
        threadKey: "local:th-1", threadId: "th-1", model: "gpt-6.3-astra", driver: "codex", projectId: null,
        working: false, compacting: false,
        context: { usedTokens: 176000, maxTokens: 200000, autoCompactThreshold: 170000 },
      });
      t.host.composer.setText("重要草稿不能被直发覆盖");
      t.flush();
    }""")
    page.wait_for_timeout(140)

    # 1. Manual compact on persisted thread sends 1 exact "/compact", backs up draft & leaves composer untouched
    page.click('[data-t3p-vial-trigger="1"]')
    page.wait_for_timeout(120)
    assert page.locator('[data-t3p-action="compact-alt"]').count() == 0
    page.click('[data-t3p-action="compact"]')
    page.wait_for_timeout(180)
    msgs = sent()
    assert len(msgs) == 1 and msgs[0]["threadId"] == "th-1" and msgs[0]["text"] == "/compact", msgs
    assert page.locator("#composer-input").input_value() == "重要草稿不能被直发覆盖"
    assert page.evaluate("() => Object.keys(window.__t3pTest.host.storage.get('draftVault', {})).includes('local:th-1')")

    # 2. Unsupported provider error (without projectId) shows toast on manual click and silently disables auto-compact on that thread
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setThreads([]);
      t.setSendError("ProviderCompactionUnsupportedError: This provider does not support /compact.");
      t.setChat({ threadKey: "local:th-2", threadId: "th-2", model: "gpt-5", driver: "codex", projectId: null, working: false });
      t.host.composer.setText("");
      t.flush();
    }""")
    page.wait_for_timeout(100)
    page.click('[data-t3p-vial-trigger="1"]')
    page.click('[data-t3p-action="compact"]')
    page.wait_for_timeout(180)
    assert "不支持 /compact" in page.locator('[data-t3p-toast="1"]').inner_text()
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setSendError(null);
      t.setChat({ working: true });
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(120)
    assert sent() == [], "Unsupported thread must not auto-compact"

    # 3. Default ON silent background auto-compact fires on turn completion >=85%, shows subtle pill, then receipt toast
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({
        threadKey: "local:th-3", threadId: "th-3", model: "gpt-5", driver: "codex", projectId: null,
        working: true, compacting: false,
        context: { usedTokens: 176000, maxTokens: 200000, autoCompactThreshold: 170000 },
      });
      t.host.composer.setText("草稿保持不动");
      t.flush();
    }""")
    page.wait_for_timeout(100)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(200)
    assert [m["text"] for m in sent()] == ["/compact"], sent()
    assert page.locator("#composer-input").input_value() == "草稿保持不动"
    assert page.locator('[data-t3p-bar-autocompact="1"]').is_visible()
    assert "自动压缩" in page.locator('[data-t3p-bar-autocompact="1"]').inner_text()

    # Same plateau must NOT re-trigger
    page.evaluate("() => { window.__t3pTest.setChat({ working: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(140)
    assert len(sent()) == 1, "Same plateau must not re-fire auto-compact"

    # Actual compaction drop (even slightly delayed after compacting=false) clears pill & shows freed % receipt toast
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(80)
    assert page.locator('[data-t3p-bar-autocompact="1"]').is_visible(), "Pill must persist briefly for delayed token drop"
    page.evaluate("""() => {
      window.__t3pTest.setChat({
        context: { usedTokens: 60000, maxTokens: 200000, autoCompactThreshold: 170000 },
      });
      window.__t3pTest.flush();
    }""")
    page.wait_for_timeout(180)
    assert page.locator('[data-t3p-bar-autocompact="1"]').count() == 0
    assert "释放" in page.locator('[data-t3p-toast="1"]').inner_text()

    # 4. Settings toggle OFF stops auto-compact cleanly
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="settings"]')
    assert page.locator('[data-t3p-set-compact-mode]').count() == 0
    page.click('[data-t3p-set-auto-compact="1"]')
    assert page.locator('[data-t3p-set-auto-compact="1"]').get_attribute("aria-checked") == "false"
    page.click('[data-t3p-dock-close="1"]')
    page.evaluate("() => { window.__t3pTest.clearSent(); window.__t3pTest.setChat({ working: true, context: { usedTokens: 186000, maxTokens: 200000, autoCompactThreshold: 170000 } }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(120)
    assert sent() == [], "Disabled autoCompact must not send"

    # 5. Astra P1/P2 regressions: draftAutoSave=false (incl. throwing getText), failed turn, full compact turn, async useThreads unsupported, delayed drop receipt, A->B(null)->C, snippet /compact, deferred failing send races (edited & null), manual backup cache sync, manual vs auto pill, API 11 threads, both-off hooks, onDispose
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.host.storage.set("draftVault", {});
      t.host.storage.set("draftAutoSave", false);
      t.host.storage.set("autoCompact", true);
      t.setGetTextThrow("editor unavailable");
      t.setChat({ threadKey: "local:th-no-save", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: true, error: null, compacting: false, context: { usedTokens: 176000, maxTokens: 200000 } });
      t.host.composer.setText("不应被保存的草稿");
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(160)
    page.evaluate("() => window.__t3pTest.setGetTextThrow(null)")
    assert len(sent()) == 1 and page.evaluate("() => Object.keys(window.__t3pTest.host.storage.get('draftVault', {})).length") == 0

    # Full-turn compaction (working,compacting): (true,true)->(true,false)->(false,false) sends 0 extra /compact
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:th-cmpturn", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: true, error: null, compacting: true, context: { usedTokens: 180000, maxTokens: 200000 } });
      t.flush();
    }""")
    page.wait_for_timeout(50)
    page.evaluate("() => { window.__t3pTest.setChat({ working: true, compacting: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(50)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false, compacting: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(140)
    assert sent() == [], f"Compaction turn must not send extra /compact: {sent()}"

    # Async useThreads lastError with structured _tag trips unsupported circuit breaker without ChatObserver update
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:th-async-unsup", threadId: "th-unsup", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false, context: { usedTokens: 186000, maxTokens: 200000 } });
      t.setThreads([
        { environmentId: "local", threadId: "th-unsup", projectId: "proj-1", title: "Unsup", model: "gpt-5", running: false, needs: false, lastError: { _tag: "ProviderCompactionUnsupportedError" } },
      ]);
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("() => { window.__t3pTest.setChat({ working: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(50)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(140)
    assert len(sent()) == 1 and sent()[0].get("newThread", {}).get("title") == "Unsup · 续", f"Structured async unsupported error must auto-route to lossless handoff instead of /compact: {sent()}"

    # Delayed 1-frame-late token drop (180000 -> 144000) still emits freed 20% receipt
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setThreads([]);
      t.host.composer.setText("");
      t.setChat({ threadKey: "local:th-delayed", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false, context: { usedTokens: 180000, maxTokens: 200000 } });
      t.flush();
      t.commands["compact-safe"].run();
    }""")
    page.wait_for_timeout(120)
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(50)
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(50)
    page.evaluate("() => { window.__t3pTest.setChat({ context: { usedTokens: 144000, maxTokens: 200000 } }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(120)
    delayed_toast = page.locator('[data-t3p-toast="1"]').inner_text()
    assert "20%" in delayed_toast, delayed_toast

    # Failed turn must NOT trigger auto-compact
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:th-fail", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: true, error: null, context: { usedTokens: 186000, maxTokens: 200000 } });
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false, error: 'timeout' }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(140)
    assert sent() == [], "Failed turn must not auto-compact"

    # A -> B (getText returns null) -> C must NOT leak A's draft into B
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.storage.set("draftVault", {});
      t.host.storage.set("draftAutoSave", true);
      t.setGetTextOverride("draft from A only");
      t.setChat({ threadKey: "local:leak-a", threadId: "leak-a", working: false, error: null });
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setGetTextOverride(null);
      t.setChat({ threadKey: "local:leak-b", threadId: "leak-b", working: false });
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setGetTextOverride(undefined);
      t.setChat({ threadKey: "local:leak-c", threadId: "leak-c", working: false });
      t.flush();
    }""")
    page.wait_for_timeout(200)
    leak_vault = page.evaluate("() => window.__t3pTest.host.storage.get('draftVault', {})")
    assert "local:leak-b" not in leak_vault, f"A's draft leaked into B: {leak_vault}"

    # Built-in /compact snippet routes through triggerCompact (backs up draft, sends /compact, keeps composer)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.host.storage.set("draftVault", {});
      t.setChat({ threadKey: "local:th-snip", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false });
      t.host.composer.setText("指令压缩不能丢的草稿");
      t.flush();
    }""")
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="snippets"]')
    page.locator('[data-t3p-tab-view="snippets"] .t3p-snip-card').first.locator('.t3p-snip-acts .t3p-btn').last.click()
    page.wait_for_timeout(180)
    assert [m["text"] for m in sent()] == ["/compact"]
    assert page.locator("#composer-input").input_value() == "指令压缩不能丢的草稿"

    # Deferred failing direct send: edit OR getText()=null AFTER send starts must NOT overwrite composer (P1-1, P2-new-4)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setSendError(null);
      t.setDeferredSend(true);
      t.setChat({ threadKey: "local:th-race-edit", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false });
      t.host.composer.setText("old draft");
      t.flush();
      t.commands["compact-safe"].run();
    }""")
    page.wait_for_timeout(100)
    assert page.evaluate("() => window.__t3pTest.getPendingSendCount()") == 1, "Deferred send must actually be in flight"
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.composer.setText("user kept typing");
      t.rejectPendingSend("Network down");
    }""")
    page.wait_for_timeout(160)
    assert page.locator("#composer-input").input_value() == "user kept typing", "Failed fallback overwrote newer text"

    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setChat({ threadKey: "local:th-race-null", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false });
      t.host.composer.setText("draft before null");
      t.flush();
      t.commands["compact-safe"].run();
    }""")
    page.wait_for_timeout(100)
    assert page.evaluate("() => window.__t3pTest.getPendingSendCount()") == 1
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.composer.setText("new draft hidden by null");
      t.setGetTextOverride(null);
      t.rejectPendingSend("Network down");
    }""")
    page.wait_for_timeout(160)
    page.evaluate("() => { window.__t3pTest.setGetTextOverride(undefined); window.__t3pTest.setDeferredSend(false); }")
    assert page.locator("#composer-input").input_value() == "new draft hidden by null", "Null getText allowed overwrite"

    # Manual backup B after observing A must NOT revert to [A, B] on thread switch (P2-new-2)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.storage.set("draftVault", {});
      t.host.storage.set("draftAutoSave", true);
      t.setChat({ threadKey: "local:th-bak-order", threadId: "th-1", model: "gemini-4-neon", working: false });
      t.host.composer.setText("draft A");
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="context"]')
    page.evaluate('() => window.__t3pTest.host.composer.setText("draft B")')
    page.locator('[data-t3p-vault-backup="1"]').click()
    page.wait_for_timeout(120)
    page.click('[data-t3p-dock-close="1"]')
    page.evaluate('() => { window.__t3pTest.setChat({ threadKey: "local:th-bak-next", threadId: "th-2" }); window.__t3pTest.flush(); }')
    page.wait_for_timeout(160)
    bak_versions = page.evaluate('() => (window.__t3pTest.host.storage.get("draftVault", {})["local:th-bak-order"]?.versions || []).map(v => v.text)')
    assert bak_versions and bak_versions[0] == "draft B", f"Stale A overwrote manual backup B: {bak_versions}"

    # Manual compaction with autoCompact=false must NOT display Auto-compact pill (P2-new-3)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.host.storage.set("autoCompact", false);
      t.host.composer.setText("");
      t.setChat({ threadKey: "local:th-manual-pill", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false });
      t.flush();
      t.commands["compact-safe"].run();
    }""")
    page.wait_for_timeout(120)
    assert page.locator('[data-t3p-bar-autocompact="1"]').count() == 0, "Manual compaction must not show Auto-compact pill"
    page.evaluate("() => window.__t3pTest.host.storage.set('autoCompact', true)")

    # API 11 ThreadsTab reads running/needs/runStatus/lastError/instanceId
    page.evaluate("""() => {
      window.__t3pTest.setThreads([
        { environmentId: "local", threadId: "api-1", projectId: "proj-1", title: "API11 running", instanceId: "dsh-acp", running: true, needs: false, updatedAt: "2026-12-30T10:00:00Z" },
        { environmentId: "local", threadId: "api-2", projectId: "proj-1", title: "API11 needs", instanceId: "codex", running: false, needs: true, updatedAt: "2026-12-30T10:01:00Z" },
        { environmentId: "local", threadId: "api-3", projectId: "proj-1", title: "API11 fail", instanceId: "antigravity", running: false, needs: false, runStatus: "failed", lastError: "boom", updatedAt: "2026-12-30T10:02:00Z" },
      ]);
      window.__t3pTest.flush();
    }""")
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="threads"]')
    page.wait_for_timeout(120)
    pills_txt = page.locator('[data-t3p-thread-pills="1"]').inner_text()
    assert "2" in pills_txt and "1" in pills_txt, pills_txt
    assert page.evaluate("() => window.__t3pTest.getDisposerCount() >= 1")
    page.click('[data-t3p-dock-close="1"]')

    # Toggling both vial and snippets off triggers 0 React hook errors
    page.evaluate("""() => {
      const t = window.__t3pTest;
      const m = t.host.storage.get("modules", {});
      t.host.storage.set("modules", { ...m, vial: false, snippets: false });
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      const m = t.host.storage.get("modules", {});
      t.host.storage.set("modules", { ...m, vial: true, snippets: true });
      t.flush();
    }""")

    page.evaluate("() => window.__t3pTest.host.storage.set('autoCompact', true)")

    # R3: truthy non-unsupported lastError must NOT mask unsupported error field (P1-6)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:th-dual-err", threadId: "th-dual", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false, context: { usedTokens: 186000, maxTokens: 200000 } });
      t.setThreads([
        { environmentId: "local", threadId: "th-dual", projectId: "proj-1", title: "DualErr", model: "gpt-5", running: false, needs: false, lastError: "transient network error", error: { error: { cause: { _tag: "ProviderCompactionUnsupportedError" } } } },
      ]);
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(40)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(120)
    assert len(sent()) == 1 and sent()[0].get("newThread", {}).get("title") == "DualErr · 续", f"error field must route to lossless handoff instead of /compact: {sent()}"

    # R3: compacting finishes BEFORE deferred send resolves, then next-frame drop 180000->144000 still emits 20% receipt (P2-2)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setThreads([]);
      t.setDeferredSend(true);
      t.host.composer.setText("");
      t.setChat({ threadKey: "local:th-pre-reg", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false, context: { usedTokens: 180000, maxTokens: 200000 } });
      t.flush();
      t.commands["compact-safe"].run();
    }""")
    page.wait_for_timeout(60)
    assert page.evaluate("() => window.__t3pTest.getPendingSendCount()") == 1
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: true }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(40)
    page.evaluate("() => { window.__t3pTest.setChat({ compacting: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(40)
    page.evaluate("() => window.__t3pTest.resolvePendingSend()")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ context: { usedTokens: 144000, maxTokens: 200000 } }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(100)
    pre_reg_toast = page.locator('[data-t3p-toast="1"]').inner_text()
    assert "20%" in pre_reg_toast, f"Pre-registered drop receipt lost: {pre_reg_toast}"
    assert page.locator('[data-t3p-bar-autocompact="1"]').count() == 0
    page.evaluate("() => window.__t3pTest.setDeferredSend(false)")

    # R3: pending manual backup B followed immediately by thread switch keeps B at index 0 (P2-new-2)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.storage.set("draftVault", {});
      t.host.storage.set("draftAutoSave", true);
      t.setChat({ threadKey: "local:th-race-bak", threadId: "th-1", model: "gemini-4-neon", working: false });
      t.host.composer.setText("stale A");
      t.flush();
    }""")
    page.wait_for_timeout(40)
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="context"]')
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.composer.setText("fresh B");
      document.querySelector('[data-t3p-vault-backup="1"]').click();
      t.setChat({ threadKey: "local:th-race-bak-2", threadId: "th-2" });
      t.flush();
    }""")
    page.wait_for_timeout(160)
    page.click('[data-t3p-dock-close="1"]')
    race_vers = page.evaluate('() => (window.__t3pTest.host.storage.get("draftVault", {})["local:th-race-bak"]?.versions || []).map(v => v.text)')
    assert race_vers and race_vers[0] == "fresh B", f"Pending backup B reverted to stale A: {race_vers}"

    # R3: getText() throwing after manual backup during compact does not reject (P2-new-6)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:th-bak-throw", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: false, error: null, compacting: false });
      t.host.composer.setText("safe draft");
      t.flush();
      const res = t.commands["compact-safe"].run();
      t.setGetTextThrow("detached");
      window.__t3pCompactThrowRes = res;
    }""")
    page.wait_for_timeout(120)
    res_obj = page.evaluate("async () => { const r = await window.__t3pCompactThrowRes; window.__t3pTest.setGetTextThrow(null); return r; }")
    assert res_obj and res_obj.get("ok") is False, res_obj

    # R3: autoCompact turned off right before send does not fire (P2-new-7)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.host.composer.setText("");
      t.host.storage.set("autoCompact", true);
      t.setChat({ threadKey: "local:th-cancel-auto", threadId: "th-1", model: "gpt-5", driver: "codex", projectId: null, working: true, error: null, compacting: false, context: { usedTokens: 186000, maxTokens: 200000 } });
      t.flush();
    }""")
    page.wait_for_timeout(40)
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.host.storage.set("autoCompact", false);
      t.setChat({ working: false });
      t.flush();
    }""")
    page.wait_for_timeout(120)
    assert sent() == [], f"Disabled autoCompact fired: {sent()}"
    page.evaluate("() => window.__t3pTest.host.storage.set('autoCompact', true)")

    print("SILENT_AUTO_COMPACTION_OK manual=exact auto=default-on+pill+receipt+plateau+unsupported+toggle+astra-p1p2-r3")


def check_context_engine_v0160(page) -> None:
    def sent():
        return page.evaluate("() => window.__t3pSent.slice()")

    # 1. Antigravity auto-handoff at >=85% turn-end spawns 0% newThread + opens it
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setDark(false); t.setLang("zh");
      t.clearSent();
      window.__t3pOpened = null;
      t.host.storage.set("autoCompact", true);
      t.host.storage.set("guardThreshold", "85");
      t.setThreads([{ environmentId: "local", threadId: "ag-1", projectId: "proj-1", title: "Prism Feature", instanceId: "antigravity", model: "gemini-4-neon", runtimeMode: "full-access" }]);
      t.setChat({ threadKey: "local:ag-1", threadId: "ag-1", projectId: "proj-1", driver: "antigravity", model: "gemini-4-neon", working: true, compacting: false, error: null, context: { usedTokens: 900000, maxTokens: 1000000 } });
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(260)
    msgs = sent()
    assert len(msgs) == 1 and msgs[0].get("newThread", {}).get("projectId") == "proj-1", msgs
    assert "· 续" in msgs[0]["newThread"]["title"], msgs[0]
    assert "上下文记忆胶囊" in msgs[0]["text"] and "t3_thread_read" in msgs[0]["text"], msgs[0]["text"][:160]
    opened = page.evaluate("() => window.__t3pOpened")
    assert opened and opened.get("threadId") == msgs[0]["threadId"], opened
    assert "接力" in page.locator('[data-t3p-toast="1"]').inner_text()

    # 2. Claude host-precompute cooperation does NOT send /compact or newThread at >=85%
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setChat({ threadKey: "local:cl-1", threadId: "cl-1", projectId: "proj-1", driver: "claude", model: "claude-sonnet-4", working: true, compacting: false, error: null, context: { usedTokens: 180000, maxTokens: 200000 } });
      t.flush();
    }""")
    page.wait_for_timeout(60)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(200)
    assert sent() == [], f"Claude host-precompute must not send /compact or handoff: {sent()}"

    # 3. Context X-Ray, Capsule preview/copy, Cross-Model Handoff & Checkpoint reinject/delete inside Dock
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="context"]')
    page.wait_for_timeout(260)
    assert page.locator('[data-t3p-xray="1"] .t3p-xray-seg').count() == 5, "X-Ray must render 5 slices"
    assert page.locator('[data-t3p-capsule-panel="1"]').is_visible()
    page.click('[data-t3p-capsule-preview="1"]')
    page.wait_for_timeout(200)
    assert "上下文记忆胶囊" in page.locator('[data-t3p-capsule-text="1"]').input_value()
    assert page.locator('[data-t3p-checkpoints="1"] .t3p-cp-item').count() >= 1
    first_cp = page.locator('[data-t3p-checkpoints="1"] .t3p-cp-item').first
    page.evaluate('() => window.__t3pTest.host.composer.setText("当前待保留草稿")')
    first_cp.locator('[data-t3p-cp-reinject]').click()
    page.wait_for_timeout(160)
    assert "当前待保留草稿" in page.locator("#composer-input").input_value() and "上下文记忆胶囊" in page.locator("#composer-input").input_value()

    # Cross-model handoff select -> Codex GPT-6.3 Astra
    page.evaluate("() => window.__t3pTest.clearSent()")
    page.select_option('[data-t3p-handoff-target="1"]', "codex||gpt-6.3-astra")
    page.click('[data-t3p-dock-handoff="1"]')
    page.wait_for_timeout(220)
    hm = sent()
    assert len(hm) == 1 and hm[0]["instanceId"] == "codex" and hm[0]["model"] == "gpt-6.3-astra" and hm[0].get("newThread"), hm

    # Delete checkpoint
    cp_before = page.locator('[data-t3p-checkpoints="1"] .t3p-cp-item').count()
    page.locator('[data-t3p-checkpoints="1"] [data-t3p-cp-del]').first.click()
    page.wait_for_timeout(180)
    assert page.locator('[data-t3p-checkpoints="1"] .t3p-cp-item').count() == cp_before - 1

    # v0.18.0: Project memory handoff banner + CCR expand/paginate/filter/prune/delete + post-handoff lineage & fold/restore
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setChat({ threadKey: "local:codex-sw", threadId: "codex-sw", projectId: "proj-1", driver: "codex", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 60000, maxTokens: 490200 } });
      t.host.composer.setText("草稿待保护");
      t.flush();
    }""")
    page.wait_for_timeout(240)
    pmem = page.locator('[data-t3p-pmem-card="1"]')
    assert pmem.is_visible() and pmem.get_attribute("data-t3p-pmem-switch") == "1", "Project memory card must auto-expand on engine switch"
    assert "Antigravity" in pmem.inner_text()
    pmem.locator('[data-t3p-pmem-inject="1"]').click()
    page.wait_for_timeout(180)
    inj_val = page.locator("#composer-input").input_value()
    assert "草稿待保护" in inj_val and "项目接棒记忆" in inj_val, inj_val[:120]
    pmem.locator('[data-t3p-pmem-toggle="1"]').click()
    page.wait_for_timeout(80)
    assert page.locator('[data-t3p-pmem-body="1"]').count() == 0
    pmem.locator('[data-t3p-pmem-toggle="1"]').click()
    page.wait_for_timeout(80)

    # Project memory single-item delete & 2-click inline clear
    del_btns = pmem.locator('[data-t3p-pmem-del="verified"]')
    assert del_btns.count() == 2, f"Expected 2 verified delete buttons, got {del_btns.count()}"
    del_btns.first.click()
    page.wait_for_timeout(140)
    assert pmem.locator('[data-t3p-pmem-del="verified"]').count() == 1, "Single-item delete must remove one verified item"
    clear_btn = pmem.locator('[data-t3p-pmem-clear="1"]')
    assert clear_btn.is_visible() and clear_btn.get_attribute("data-t3p-pmem-clear-armed") == "0"
    clear_btn.click()
    page.wait_for_timeout(80)
    assert clear_btn.get_attribute("data-t3p-pmem-clear-armed") == "1", "First click must arm confirm state"
    assert pmem.is_visible(), "First click must NOT clear memory"
    clear_btn.click()
    page.wait_for_timeout(160)
    assert page.locator('[data-t3p-pmem-card="1"]').count() == 0, "Second click must clear project memory"

    # CCR recent list, project filter, expand raw + load more, prune stale, delete single
    assert page.locator('[data-t3p-ccr-item]').count() == 2, "CCR must list recent blobs by default"
    page.locator('[data-t3p-ccr-expand="ccr-mock-1"]').click()
    page.wait_for_timeout(160)
    raw1 = page.locator('[data-t3p-ccr-raw="ccr-mock-1"]').inner_text()
    assert "ALPHA_CCR_LINE" in raw1 and len(raw1) >= 3900, f"Unexpected CCR raw slice len={len(raw1)}"
    page.locator('[data-t3p-ccr-more="ccr-mock-1"]').click()
    page.wait_for_timeout(160)
    raw2 = page.locator('[data-t3p-ccr-raw="ccr-mock-1"]').inner_text()
    assert len(raw2) > len(raw1), f"Expected More button to append next chunk: {len(raw1)} -> {len(raw2)}"
    page.select_option('[data-t3p-ccr-project="1"]', "proj-2")
    page.wait_for_timeout(140)
    assert page.locator('[data-t3p-ccr-item]').count() == 1
    page.locator('[data-t3p-ccr-prune="1"]').click()
    page.wait_for_timeout(180)
    assert page.locator('[data-t3p-ccr-item]').count() == 0, "Stale prune must remove >7d proj-2 blob"
    page.select_option('[data-t3p-ccr-project="1"]', "")
    page.wait_for_timeout(140)
    assert page.locator('[data-t3p-ccr-item="ccr-mock-1"]').is_visible()
    page.locator('[data-t3p-ccr-expand="ccr-mock-1"]').click()
    page.wait_for_timeout(140)
    page.locator('[data-t3p-ccr-del="ccr-mock-1"]').click()
    page.wait_for_timeout(160)
    assert page.locator('[data-t3p-ccr-item]').count() == 0, "Single delete must clear remaining blob"
    page.click('[data-t3p-dock-close="1"]')

    # Post-handoff interactive toast (原帖 + 收旧), hover-pause, Dock lineage bar, Threads 已接力 / 还原
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.clearSent();
      t.setThreads([
        { environmentId: "local", threadId: "ag-src", projectId: "proj-1", title: "Source Thread", instanceId: "antigravity", model: "gemini-4-neon", runtimeMode: "full-access", status: "idle" },
        { environmentId: "local", threadId: "other-th", projectId: "proj-1", title: "Other Thread", instanceId: "codex", model: "gpt-6.3-astra", runtimeMode: "full-access", status: "idle" },
      ]);
      t.setChat({ threadKey: "local:ag-src", threadId: "ag-src", projectId: "proj-1", driver: "antigravity", model: "gemini-4-neon", working: true, compacting: false, error: null, context: { usedTokens: 900000, maxTokens: 1000000 } });
      t.flush();
    }""")
    page.wait_for_timeout(80)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(280)
    toast = page.locator('[data-t3p-toast="1"]')
    assert toast.locator('[data-t3p-toast-jump-parent="1"]').is_visible()
    assert toast.locator('[data-t3p-toast-fold-parent="1"]').is_visible()
    toast.hover()
    toast.locator('[data-t3p-toast-fold-parent="1"]').click()
    page.wait_for_timeout(180)
    child_id = sent()[0]["threadId"]
    page.evaluate(f"""() => {{
      window.__t3pTest.setChat({{ threadKey: "local:{child_id}", threadId: "{child_id}", projectId: "proj-1", driver: "antigravity", model: "gemini-4-neon", working: false, context: {{ usedTokens: 8000, maxTokens: 1000000 }} }});
      window.__t3pTest.flush();
    }}""")
    page.click('[data-t3p-header-trigger="1"]')
    page.click('[data-t3p-tab="context"]')
    page.wait_for_timeout(180)
    assert page.locator('[data-t3p-lineage-bar="1"]').is_visible()
    page.locator('[data-t3p-lineage-jump="1"]').click()
    page.wait_for_timeout(80)
    assert page.evaluate("() => window.__t3pOpened?.threadId") == "ag-src"
    page.locator('[data-t3p-lineage-dismiss="1"]').click()
    page.wait_for_timeout(80)
    assert page.locator('[data-t3p-lineage-bar="1"]').count() == 0

    # Threads tab hides folded parent by default, exposes 已接力 1 button, and 还原 brings it back
    page.click('[data-t3p-tab="threads"]')
    page.wait_for_timeout(140)
    assert "Source Thread" not in page.locator('[data-t3p-tab-view="threads"]').inner_text()
    assert page.locator('[data-t3p-tab-view="threads"] .t3p-chips').count() == 0
    page.locator('[data-t3p-thread-folded="1"]').click()
    page.wait_for_timeout(120)
    assert "Source Thread" in page.locator('[data-t3p-tab-view="threads"]').inner_text()
    page.locator('[data-t3p-thread-unfold="ag-src"]').click()
    page.wait_for_timeout(120)
    assert page.locator('[data-t3p-thread-folded="1"]').count() == 0
    page.click('[data-t3p-dock-close="1"]')

    # 4. Estimated watermark "~XX%" renders cleanly when context is null
    page.evaluate("""() => {
      const t = window.__t3pTest;
      t.setTelemetry({ ok: true, turns: [], historyPoints: [], summary: { latestOrdinal: 0, estimatedUsedTokens: 64000, hasExactWindowUsage: false, compactionCount: 0 } });
      t.setChat({ threadKey: "local:dsh-est", threadId: "dsh-est", projectId: "proj-1", driver: "acpRegistry", model: "deepseek-v4.1-flash", working: true, compacting: false, context: null });
      t.flush();
    }""")
    page.wait_for_timeout(180)
    page.evaluate("() => { window.__t3pTest.setChat({ working: false }); window.__t3pTest.flush(); }")
    page.wait_for_timeout(260)
    pct_txt = page.locator('[data-t3p-vial-trigger="1"] .t3p-trigger-pct').inner_text().strip()
    assert pct_txt.startswith("~") and pct_txt.endswith("%"), f"Expected estimated ~XX% watermark, got {pct_txt!r}"
    print("CONTEXT_ENGINE_V0160_OK antigravity=auto-handoff claude=precompute xray=5slice cross-model=codex checkpoints=reinject+delete est=" + pct_txt)


def main() -> int:
    global SAVE_ALL_SHOTS
    SAVE_ALL_SHOTS = "--all-screenshots" in sys.argv
    do_shots = "--screenshots" in sys.argv or SAVE_ALL_SHOTS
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
            dpr = 2 if do_shots else 1
            ctx = browser.new_context(viewport={"width": 1160, "height": 760}, device_scale_factor=dpr)
            page = ctx.new_page()
            page.set_default_timeout(25000)
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))
            page.route("http://127.0.0.1:49997/**", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=HARNESS_HTML))
            page.goto("http://127.0.0.1:49997/")
            page.add_style_tag(content=css_txt)
            page.evaluate("(code) => new Function('host', \"'use strict';\\n\" + code)(window.__t3pTest.host)", web_js)
            page.wait_for_timeout(240)
            page.evaluate("() => window.__t3pTest.flush()")
            page.wait_for_timeout(240)

            check_effort_panel(page, do_shots)
            check_draft_vault(page, do_shots)
            check_active_compaction(page)
            check_context_engine_v0160(page)
            check_canvas_recovery(page)
            # Verify dispose() cleanly unsubscribes storage listeners and leaves zero errors (P2-1)
            assert page.evaluate("() => window.__t3pTest.getStoreSubCount() > 0")
            page.evaluate("() => window.__t3pTest.runDisposers()")
            assert page.evaluate("() => window.__t3pTest.getStoreSubCount() === 0"), "dispose() leaked storage subscribers"
            page.evaluate("() => window.__t3pTest.host.storage.set('draftAutoSave', false)")
            page.wait_for_timeout(60)
            assert not console_errors, f"Panel errors: {console_errors}"
            if "--panels-only" in sys.argv:
                return 0

            # Recreate the host after the edge cases so the main suite starts with clean settings.
            page.set_viewport_size({"width": 1160, "height": 760})
            page.reload()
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
            assert canvas_info and canvas_info["w"] == 16 * dpr and canvas_info["h"] == 22 * dpr and canvas_info["nonZero"] > (80 if dpr == 2 else 20), canvas_info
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
            page.locator('[data-t3p-draft-badge="1"]').wait_for(state="visible", timeout=2000)
            assert "tok" in page.locator('[data-t3p-draft-badge="1"]').inner_text()
            pill_box = page.locator('[data-t3p-draft-badge="1"]').bounding_box()
            assert pill_box and pill_box["y"] >= rim_box["y"] - 14 and pill_box["y"] + pill_box["height"] <= rim_box["y"] + 12 and pill_box["x"] + pill_box["width"] <= rim_box["x"] + rim_box["width"] + 1, (pill_box, rim_box)
            page.fill("#composer-input", "短草稿")
            page.locator('[data-t3p-draft-badge="1"]').wait_for(state="hidden", timeout=2000)
            assert page.locator('[data-t3p-draft-badge="1"]').count() == 1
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
            # Pause autoCompact for this banner UI check so the late usage jump from step 2 doesn't trigger immediate auto-handoff.
            page.evaluate("""() => {
              window.__t3pTest.host.storage.set('autoCompact', false);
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
            # Verify direct-child mounting (no wrapper div breaking T3's -17px seam rule) & ZERO clipping behind composer
            assert page.evaluate("""() => {
              const col = document.getElementById('slot-banner');
              const att = col && col.querySelector('[data-slot="composer-banner-attachment"]');
              return Boolean(col && att && att.parentElement === col && att.getAttribute('data-t3p-guard-banner') === '1');
            }"""), "ComposerBanner attachment must be a direct child of #slot-banner (no extra wrapper div)"
            comp_box = page.locator('[data-chat-composer-main-surface="true"]').bounding_box()
            title_box = page.locator('.mock-banner-title').bounding_box()
            cta_box = page.locator('[data-t3p-guard-action="compact"]').bounding_box()
            assert comp_box and title_box and cta_box, (comp_box, title_box, cta_box)
            assert title_box["y"] + title_box["height"] <= comp_box["y"] + 1, f"Banner title clipped behind composer: {title_box} vs {comp_box}"
            assert cta_box["y"] + cta_box["height"] <= comp_box["y"] + 1, f"Banner CTA clipped behind composer: {cta_box} vs {comp_box}"
            if _save_shot("banner-light.png", do_shots):
                page.mouse.move(10, 10)
                page.wait_for_timeout(120)
                page.screenshot(path=str(SHOT_DIR / "banner-light.png"))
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
            # Verify dismissal persisted in host.storage and clears automatically when context drops below threshold
            persisted_dis = page.evaluate("() => window.__t3pTest.host.storage.get('dismissedGuards', {})")
            assert "local:th-1" in persisted_dis and isinstance(persisted_dis["local:th-1"], dict), f"Dismissal must persist: {persisted_dis}"
            page.evaluate("""() => {
              window.__t3pTest.setChat({ context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 94400, outputTokens: 13918 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(120)
            assert "local:th-1" not in page.evaluate("() => window.__t3pTest.host.storage.get('dismissedGuards', {})"), "Dismissal must clear after dropping below threshold"
            # Verify working=true + autoCompact=true hides non-dual-risk banner and working=false shows clean copy
            page.evaluate("""() => {
              window.dispatchEvent(new CustomEvent('t3x:carrier-pulse', {
                detail: { updatedAt: Date.now(), carriers: { antigravity: { remPct: 80, label: 'Antigravity' } } }
              }));
              window.__t3pTest.host.storage.set('autoCompact', true);
              window.__t3pTest.setChat({ threadKey: 'local:th-banner-auto', threadId: 'th-banner-auto', working: true, context: { usedTokens: 180000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 160000, cachedInputTokens: 98000, outputTokens: 20000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-guard-banner="1"]').count() == 0, "Auto-compact working turn should suppress non-dual-risk banner"
            page.evaluate("""() => {
              window.__t3pTest.setChat({ threadKey: 'local:th-banner-idle', threadId: 'th-banner-idle', working: false, context: { usedTokens: 180000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 160000, cachedInputTokens: 98000, outputTokens: 20000 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(100)
            b_idle_txt = page.locator('[data-t3p-guard-banner="1"]').inner_text()
            assert "本轮结束后将自动压缩" in b_idle_txt and "建议先备份草稿" not in b_idle_txt, b_idle_txt
            page.evaluate("""() => {
              window.dispatchEvent(new CustomEvent('t3x:carrier-pulse', {
                detail: {
                  updatedAt: Date.now(),
                  carriers: { antigravity: { remPct: 12, label: 'Antigravity' }, codex: { remPct: 88, label: 'Codex' } },
                  bestAlternative: { id: 'codex', label: 'Codex', remPct: 88 },
                }
              }));
              window.__t3pTest.setChat({ threadKey: 'local:th-1', threadId: 'th-1', working: false, context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 94400, outputTokens: 13918 } });
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(140)

            # 5. Obsidian Cache-first inline telemetry strip (TTFT hidden by default) + 3-tier Optical Console Popover
            assert page.locator('[data-t3p-bar="1"]').is_visible()
            assert page.locator('[data-t3p-bar-speed="1"]').is_visible()
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 0, "TTFT chip must default OFF in bottom bar"
            assert page.locator('[data-t3p-bar-cache="1"]').is_visible()
            bar_txt = page.locator('[data-t3p-bar="1"]').inner_text()
            assert "5h" not in bar_txt.lower(), f"Bottom bar must NOT show 5h chip: {bar_txt}"
            # Verify 0fps ambient composer prism rim stays active even when pointer moves far away
            page.mouse.move(0, 0)
            page.wait_for_timeout(80)
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "ridge", "Scheme-A 0fps top optical ridge rim must stay active while idle"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-backdrop')") == "porcelain", "Default canvas backdrop must be porcelain blue (zero yellow)"
            assert page.locator('[data-t3p-bar="1"]').get_attribute("data-t3p-telem-mode") == "avg"
            spd_bar_txt = page.locator('[data-t3p-bar-speed="1"]').inner_text()
            assert "均速" in spd_bar_txt and "tok/s" in spd_bar_txt, spd_bar_txt
            cache_txt = page.locator('[data-t3p-bar-cache="1"]').inner_text()
            assert "命中率" in cache_txt and "%" in cache_txt and "均缓" not in cache_txt, cache_txt
            cache_title = page.locator('[data-t3p-bar-cache="1"]').get_attribute("title") or ""
            assert "平均缓存命中率" in cache_title and "一键切换" in cache_title, cache_title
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
            assert pop_box and 460 <= pop_box["width"] <= 488, pop_box
            assert pop_box["height"] <= 560, f"Expected compact popover <=560px tall with ledger & dual-window quota block, got: {pop_box['height']}"
            assert pop_box["y"] + pop_box["height"] <= rim_box["y"] + 2, f"Popover overlapped composer: pop_bottom={pop_box['y'] + pop_box['height']}, comp_top={rim_box['y']}"
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "vial"
            pop_theme = page.evaluate("""() => {
              const pop = document.querySelector('[data-t3p-popover="1"]');
              const hostEl = document.querySelector('[data-slot="composer-host"]');
              return { bg: pop ? getComputedStyle(pop).backgroundColor : null, insideHost: Boolean(hostEl && pop && hostEl.contains(pop)) };
            }""")
            assert pop_theme["bg"] == "rgb(255, 255, 255)", f"Expected crisp T3 white popover bg, got: {pop_theme}"
            assert pop_theme["insideHost"] is False, f"Popover must be hoisted out of composer-host stacking context: {pop_theme}"
            # Verify Big Card sits cleanly above host z-30 scroll-to-bottom button over 压缩
            z_hit = page.evaluate("""() => {
              const btn = document.querySelector('[data-t3p-action="compact"]');
              const r = btn.getBoundingClientRect();
              const cx = r.left + r.width / 2;
              const cy = r.top + r.height / 2;
              const mock = document.createElement('button');
              mock.id = 'mock-scroll-bottom';
              mock.textContent = '滚动到底部';
              mock.style.cssText = `position:fixed;left:${cx - 40}px;top:${cy - 14}px;width:80px;height:28px;z-index:30;`;
              document.body.appendChild(mock);
              const topEl = document.elementFromPoint(cx, cy);
              const ok = Boolean(topEl && topEl.closest('[data-t3p-action="compact"]'));
              mock.remove();
              return ok;
            }""")
            assert z_hit is True, "Big Card 压缩 button must sit above z-30 host scroll-to-bottom button"
            assert "上下文窗口" in page.locator('[data-t3p-popover="1"] .t3p-pop-topbar').inner_text()
            assert page.locator('[data-t3p-pop-gear="1"]').is_visible()
            assert "晶柱杯" in page.locator('[data-t3p-vial-mode-toggle="1"]').inner_text()
            # Default quotaScope="current" displays ONLY active Gemini pool (no auto-added tabs for other agents)
            qsec = page.locator('[data-t3p-pop-quota="1"]')
            assert qsec.is_visible(), "Dual-window passive host quota block must default ON in Big Card"
            assert "5h窗口" in qsec.inner_text() and "周额度" in qsec.inner_text(), qsec.inner_text()
            assert page.locator('[data-t3p-qmark="1"]').count() == 2, "Expected 2 vertical expected-remaining pace tick marks"
            assert page.locator('[data-t3p-qtab]').count() == 0, "Default quotaScope=current must not dump other agents' tabs"
            qtitle_check = page.evaluate("""() => {
              const t = document.querySelector('[data-t3p-pop-quota="1"] .t3p-q-title, [data-t3p-pop-quota="1"] .t3p-q-title-btn');
              return t ? { text: t.textContent.trim(), sw: t.scrollWidth, cw: t.clientWidth } : null;
            }""")
            assert qtitle_check and qtitle_check["text"] == "Gemini" and qtitle_check["sw"] <= qtitle_check["cw"] + 1, f"Quota title truncated: {qtitle_check}"
            # Verify dead-center thin-base Big Card hero tumbler (132x302px) inside original 132px left well and 4-column centered offline ledger
            page.wait_for_function("() => { const el = document.querySelector('[data-t3p-popover=\"1\"]'); return Boolean(el) && parseFloat(getComputedStyle(el).opacity) >= 0.999 && getComputedStyle(el).transform === 'none' || (el && parseFloat(getComputedStyle(el).opacity) >= 0.999 && el.getBoundingClientRect().width >= 475); }")
            well_box = page.locator('[data-t3p-popover="1"] [data-t3p-well="1"]').bounding_box()
            hero_box = page.locator('[data-t3p-popover="1"] [data-t3p-vial-canvas="hero"]').bounding_box()
            assert hero_box and hero_box["width"] >= 126 and hero_box["height"] >= 294, f"Expected centered crystal tumbler, got {hero_box}"
            assert well_box and abs((hero_box["x"] + hero_box["width"] * 0.5) - (well_box["x"] + well_box["width"] * 0.5)) <= 2.0, f"Hero tumbler not horizontally centered in well: hero={hero_box}, well={well_box}"
            assert well_box["y"] <= hero_box["y"] + 1 and hero_box["y"] + hero_box["height"] <= well_box["y"] + well_box["height"] + 1, f"Hero tumbler overflows well vertically: hero={hero_box}, well={well_box}"
            assert page.locator('[data-t3p-ledger="1"] .t3p-ledger-cell').count() == 4, "Offline efficiency ledger must show 4 cells"
            ledger_txt = page.locator('[data-t3p-ledger="1"]').inner_text()
            assert "累计省缓" in ledger_txt and "首字" in ledger_txt, f"Expected clarified ledger labels, got: {ledger_txt}"
            ledger_titles = page.evaluate("""() => Array.from(document.querySelectorAll('[data-t3p-ledger="1"] .t3p-ledger-cell')).map(el => el.getAttribute('title') || '')""")
            assert all(len(t) >= 8 for t in ledger_titles), f"Expected explanatory tooltips on all 4 ledger cells: {ledger_titles}"
            assert page.locator('.t3p-pop-head-acts [data-t3p-jump-quota="1"]').count() == 0, "Top bar must drop duplicate gauge icon"
            assert page.locator('[data-t3p-popover="1"] [data-t3p-pop-pct="1"]').inner_text().strip() == "66.0%"
            assert page.locator('[data-t3p-popover="1"] .t3p-badge').count() == 0
            assert page.locator('[data-t3p-popover="1"] [data-t3p-spark-mode]').count() == 0
            assert "交接" not in page.locator('[data-t3p-popover="1"]').inner_text()
            assert_no_arial("popover-vial")
            assert page.locator('[data-t3p-speed-strip="1"]').is_visible()
            strip_txt = page.locator('[data-t3p-speed-strip="1"]').inner_text()
            assert "首字" not in strip_txt, f"Big Card KPI strip must replace 首字 with 上下文: {strip_txt}"
            tps_txt = page.locator('[data-t3p-kpi-speed="1"]').inner_text()
            tps_m = re.search(r"([\d.]+)\s*tok/s", tps_txt)
            assert tps_m is not None and 20.0 <= float(tps_m.group(1)) < 400.0, f"Expected realistic TPS (20..400), got: {tps_txt}"
            assert "速率 · 均值" in tps_txt, f"Expected fixed session-mean TPS label, got: {tps_txt}"

            ctx_kpi_txt = page.locator('[data-t3p-kpi-context="1"]').inner_text()
            assert "上下文" in ctx_kpi_txt and "<1轮" in ctx_kpi_txt and "~0轮" not in ctx_kpi_txt, f"Expected <1轮 (not ~0轮), got: {ctx_kpi_txt}"

            cache_kpi_txt = page.locator('[data-t3p-kpi-cache="1"]').inner_text()
            assert "命中率 · 均值" in cache_kpi_txt and "实 " not in cache_kpi_txt, f"Expected single-value mean hit-rate KPI (no 实 sub-value), got: {cache_kpi_txt}"
            well_ft_txt = page.locator('[data-t3p-popover="1"] .t3p-pop-well-ft').inner_text().strip()
            assert "tok/s" in well_ft_txt and "IDLE" not in well_ft_txt, f"Expected persistent tok/s well footer even when idle, got: {well_ft_txt}"
            assert page.locator('[data-t3p-pop-dock="1"]').is_visible(), "Big Card must include a quick Dock shortcut button"
            # Verify KPI cells are horizontally centered
            kpi_align = page.evaluate("() => getComputedStyle(document.querySelector('[data-t3p-kpi-cache=\"1\"]')).alignItems")
            assert kpi_align == "center", f"Expected centered KPI cells, got align-items={kpi_align}"
            # Unified 1-click toggle: clicking KPI cache flips BOTH Big Card & bottom bar to live and back to avg
            assert page.locator('[data-t3p-bar="1"] .t3p-live-dot').count() == 0
            page.click('[data-t3p-kpi-cache="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-telem-mode") == "live"
            assert page.locator('[data-t3p-bar="1"]').get_attribute("data-t3p-telem-mode") == "live"
            assert page.locator('[data-t3p-popover="1"] .t3p-live-dot').count() >= 1 and page.locator('[data-t3p-bar="1"] .t3p-live-dot').count() >= 1
            assert "实时" in page.locator('[data-t3p-toast="1"]').inner_text(), "Live mode toggle must display confirmation toast"
            assert "速率 · 实时" in page.locator('[data-t3p-kpi-speed="1"]').inner_text()
            live_cache_txt = page.locator('[data-t3p-kpi-cache="1"]').inner_text()
            assert "命中率 · 实时" in live_cache_txt and "均 " not in live_cache_txt, f"Expected single-value live hit-rate KPI (no 均 sub-value), got: {live_cache_txt}"
            assert "实时" in page.locator('[data-t3p-bar-speed="1"]').inner_text()
            assert "命中率" in page.locator('[data-t3p-bar-cache="1"]').inner_text() and "均缓" not in page.locator('[data-t3p-bar-cache="1"]').inner_text()
            page.click('[data-t3p-bar-cache="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-telem-mode") == "avg"
            assert page.locator('[data-t3p-bar="1"]').get_attribute("data-t3p-telem-mode") == "avg"
            assert page.locator('[data-t3p-popover="1"] .t3p-live-dot').count() == 0 and page.locator('[data-t3p-bar="1"] .t3p-live-dot').count() == 0
            assert "均值" in page.locator('[data-t3p-toast="1"]').inner_text()
            assert "速率 · 均值" in page.locator('[data-t3p-kpi-speed="1"]').inner_text()
            assert "命中率" in page.locator('[data-t3p-bar-cache="1"]').inner_text()
            # v0.19.0 toolbar stray-dot & live-dot alignment check (flex items compute inline-flex -> flex)
            dot_css = page.evaluate("""() => {
              const trig = document.querySelector('[data-t3p-vial-trigger="1"]');
              const dim = document.querySelector('[data-t3p-bar-cache="1"] .t3p-bar-dim');
              return {
                trigBefore: trig ? getComputedStyle(trig, '::before').content : null,
                dimDisplay: dim ? getComputedStyle(dim).display : null,
              };
            }""")
            assert dot_css["trigBefore"] in ("none", '""', ""), f"Stray ::before dot detected on trigger: {dot_css}"
            assert dot_css["dimDisplay"] in ("flex", "inline-flex"), f"Expected flex/inline-flex on .t3p-bar-dim: {dot_css}"

            # Switch vial <-> bar mode and inline expand/collapse trend card
            page.click('[data-t3p-vial-mode-toggle="1"]')
            page.wait_for_timeout(160)
            bar_box = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-card-mode") == "bar"
            assert "极简长条" in page.locator('[data-t3p-vial-mode-toggle="1"]').inner_text()
            assert bar_box and 320 <= bar_box["width"] <= 350 and bar_box["height"] <= 590, bar_box
            # Temporarily switch quotaScope to "all" to verify 4-tab bar mode never overflows/truncates
            page.evaluate("() => { window.__t3pTest.host.storage.set('quotaScope', 'all'); window.__t3pTest.flush(); }")
            page.wait_for_timeout(80)
            page.click('[data-t3p-qtab="antigravity:claude"]')
            page.wait_for_timeout(60)
            q_ov = page.evaluate("""() => {
              const pop = document.querySelector('[data-t3p-popover="1"]');
              const hd = document.querySelector('[data-t3p-pop-quota="1"] .t3p-q-head');
              const t = document.querySelector('[data-t3p-pop-quota="1"] .t3p-q-title, [data-t3p-pop-quota="1"] .t3p-q-title-btn');
              return { psw: pop.scrollWidth, pcw: pop.clientWidth, hdH: hd ? hd.getBoundingClientRect().height : 0, tsw: t ? t.scrollWidth : 0, tcw: t ? t.clientWidth : 0 };
            }""")
            assert q_ov["psw"] <= q_ov["pcw"] + 1 and q_ov["hdH"] <= 64 and q_ov["tsw"] <= q_ov["tcw"] + 1, f"Bar-mode quota header overflowed/truncated: {q_ov}"
            page.click('[data-t3p-qtab="antigravity:gemini"]')
            page.wait_for_timeout(40)
            page.evaluate("() => { window.__t3pTest.host.storage.set('quotaScope', 'current'); window.__t3pTest.flush(); }")
            page.wait_for_timeout(40)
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

            # Verify clean v0.18.1 Big Card footer (slim 1-line engine strategy hint + auto pill toggle + single smart 压缩 button; no 接力/回灌 clutter)
            hint_el = page.locator('[data-t3p-popover="1"] [data-t3p-engine-hint="1"]')
            assert hint_el.count() == 1 and hint_el.is_visible(), "Engine strategy hint line must be visible on Antigravity/handoff engines"
            hint_txt = hint_el.inner_text().strip()
            assert "无损接力" in hint_txt, f"Expected Antigravity handoff strategy hint, got: {hint_txt}"
            hint_ov = page.evaluate("""() => { const pop = document.querySelector('[data-t3p-popover="1"]'); const h = document.querySelector('[data-t3p-popover="1"] [data-t3p-engine-hint="1"]'); return { psw: pop.scrollWidth, pcw: pop.clientWidth, hh: h ? h.getBoundingClientRect().height : 0 }; }""")
            assert hint_ov["psw"] <= hint_ov["pcw"] + 1 and 10 <= hint_ov["hh"] <= 28, f"Strategy hint overflowed or bloated: {hint_ov}"
            assert page.locator('[data-t3p-popover="1"] [data-t3p-action="handoff"]').count() == 0, "Handoff button must be removed from Big Card"
            assert page.locator('[data-t3p-popover="1"] [data-t3p-action="reinject"]').count() == 0, "Reinject button must be removed from Big Card"
            auto_pill = page.locator('[data-t3p-popover="1"] [data-t3p-pop-auto-toggle="1"]')
            assert auto_pill.is_visible() and "自动" in auto_pill.inner_text(), auto_pill.inner_text()
            auto_pill.click()
            page.wait_for_timeout(60)
            assert "手动" in auto_pill.inner_text(), auto_pill.inner_text()
            auto_pill.click()
            page.wait_for_timeout(60)
            assert "自动" in auto_pill.inner_text(), auto_pill.inner_text()
            assert page.locator('[data-t3p-popover="1"] [data-t3p-action="compact"]').inner_text().strip() == "接力", "Handoff-only engine primary button must clearly read '接力'"
            # Verify short-viewport scrolling keeps compact button reachable
            orig_vp = page.viewport_size
            page.set_viewport_size({"width": 1280, "height": 500})
            page.wait_for_timeout(120)
            scroll_check = page.evaluate("""() => {
              const pop = document.querySelector('[data-t3p-popover="1"]');
              const main = document.querySelector('[data-t3p-popover="1"] .t3p-pop-main');
              const csPop = getComputedStyle(pop);
              const csMain = getComputedStyle(main);
              return { popH: pop.getBoundingClientRect().height, ovY: csMain.overflowY, maxH: csPop.maxHeight };
            }""")
            assert scroll_check["popH"] <= 482 and scroll_check["ovY"] in ("auto", "scroll"), f"Popover failed short-viewport scroll guard: {scroll_check}"
            page.locator('[data-t3p-popover="1"] [data-t3p-action="compact"]').scroll_into_view_if_needed()
            assert page.locator('[data-t3p-popover="1"] [data-t3p-action="compact"]').is_visible()
            page.set_viewport_size(orig_vp or {"width": 1440, "height": 900})
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-pop-close="1"]').is_visible(), "Popover must include a visible × close button"
            assert page.locator('[data-t3p-pop-quota="1"] [data-t3p-jump-quota="1"]').is_visible()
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
            if _save_shot("vial-light.png", do_shots):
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
            spd_handle_box = page.locator('[data-t3p-kpi-context="1"]').bounding_box()
            spec_sec_box = page.locator('[data-t3p-sec-card="spectrum"]').bounding_box()
            assert spd_handle_box and spec_sec_box
            sx = spd_handle_box["x"] + spd_handle_box["width"] * 0.5
            sy = spd_handle_box["y"] + spd_handle_box["height"] * 0.5
            # First test Escape cancels active drag without reordering
            page.evaluate("""({x, y}) => {
              const target = document.querySelector('[data-t3p-kpi-context="1"]');
              target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 11, button: 0, clientX: x, clientY: y }));
            }""", {"x": sx, "y": sy})
            page.wait_for_function(
                "() => document.querySelector('[data-t3p-sec-card=\"speed\"]')?.getAttribute('data-t3p-dragging') === '1'",
                timeout=1500,
            )
            assert page.locator('[data-t3p-sec-card="speed"]').get_attribute("data-t3p-dragging") == "1"
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-popover="1"]').is_visible(), "Escape during drag must cancel drag, not close popover"
            assert page.locator('[data-t3p-sec-card]').first.get_attribute("data-t3p-sec-card") == "speed"
            # Now drag speed past spectrum and release to reorder
            ty = spec_sec_box["y"] + spec_sec_box["height"] + 12
            page.evaluate("""({x, y}) => {
              const target = document.querySelector('[data-t3p-kpi-context="1"]');
              target.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 12, button: 0, clientX: x, clientY: y }));
            }""", {"x": sx, "y": sy})
            page.wait_for_function(
                "() => document.querySelector('[data-t3p-sec-card=\"speed\"]')?.getAttribute('data-t3p-dragging') === '1'",
                timeout=1500,
            )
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

            # 5c. Gear icon opens Dock directly to the 5th Settings tab and flashes telemetry group
            page.click('[data-t3p-pop-gear="1"]')
            page.wait_for_timeout(200)
            assert page.locator('[data-t3p-popover="1"]').count() == 0
            assert page.locator('[data-t3p-mode="dock"]').is_visible()
            assert "active" in (page.locator('[data-t3p-tab="settings"]').get_attribute("class") or "")
            assert page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]').is_visible()
            assert page.locator('[data-t3p-set-group="telemetry"]').get_attribute("data-t3p-focus-flash") == "1", "Gear jump must highlight telemetry group"
            assert_no_arial("dock-settings")
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)
            # 5d. Big Card Dock shortcut opens Context Lab inside Dock directly
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            page.click('[data-t3p-pop-dock="1"]')
            page.wait_for_timeout(180)
            assert page.locator('[data-t3p-popover="1"]').count() == 0
            assert page.locator('[data-t3p-mode="dock"]').is_visible()
            assert page.locator('[data-t3p-tab-view="context"]').is_visible()
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)

            # 6. Smart-routed compact from Big Card (antigravity routes to 0-token capsule handoff)
            page.evaluate("() => window.__t3pTest.clearSent()")
            page.click('[data-t3p-action="compact"]')
            page.wait_for_timeout(220)
            s_msgs = page.evaluate("() => window.__t3pSent.slice()")
            assert len(s_msgs) == 1 and s_msgs[0].get("newThread", {}).get("projectId") == "proj-1" and "· 续" in s_msgs[0]["newThread"]["title"], s_msgs
            assert "上下文记忆胶囊" in s_msgs[0]["text"], s_msgs
            assert "接力" in page.locator('[data-t3p-toast="1"]').inner_text()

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
            assert page.locator('[data-t3p-dock-nav="1"]').is_visible(), "Scheme-A top segmented pill nav must be visible"
            assert page.locator('[data-t3p-dock-rail="1"]').count() == 0, "Legacy 44px right vertical rail must be removed"
            assert page.locator('[data-t3p-mod-btn="1"]').count() == 0, "Duplicate header module menu button must be removed"
            assert page.locator('[data-t3p-dock-nav="1"] [data-t3p-tab]').count() == 5, "Top pill nav must have 5 tabs incl. Settings"
            # Test hold-to-peek transparency button (👁)
            page.evaluate("""() => {
              const btn = document.querySelector('[data-t3p-dock-peek="1"]');
              btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 21 }));
            }""")
            page.wait_for_function(
                "() => { const d = document.querySelector('[data-t3p-mode=\"dock\"]'); return Boolean(d && d.classList.contains('is-peeking') && parseFloat(getComputedStyle(d).opacity) < 0.3); }",
                timeout=3000,
            )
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
            ov_light = page.evaluate("() => { const d = document.querySelector('[data-t3p-mode=\"dock\"]'); const b = d && d.querySelector('.t3p-modal-body'); return { dsw: d ? d.scrollWidth : 0, dcw: d ? d.clientWidth : 0, bsw: b ? b.scrollWidth : 0, bcw: b ? b.clientWidth : 0 }; }")
            assert ov_light["dsw"] <= ov_light["dcw"] + 1 and ov_light["bsw"] <= ov_light["bcw"] + 1, f"Dock light overflow: {ov_light}"
            if _save_shot("toolbox-light.png", do_shots):
                page.screenshot(path=str(SHOT_DIR / "toolbox-light.png"))
            page.evaluate("() => window.__t3pTest.setDark(true)")
            page.wait_for_timeout(240)
            ov_dark = page.evaluate("() => { const d = document.querySelector('[data-t3p-mode=\"dock\"]'); const b = d && d.querySelector('.t3p-modal-body'); return { dsw: d ? d.scrollWidth : 0, dcw: d ? d.clientWidth : 0, bsw: b ? b.scrollWidth : 0, bcw: b ? b.clientWidth : 0 }; }")
            assert ov_dark["dsw"] <= ov_dark["dcw"] + 1 and ov_dark["bsw"] <= ov_dark["bcw"] + 1, f"Dock dark overflow: {ov_dark}"
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "toolbox-dark.png"))
            page.evaluate("() => window.__t3pTest.setDark(false)")

            # Toggle Dock <-> Centered Modal <-> Wide check + visible modal × close button
            page.click('[data-t3p-dock-toggle="1"]')
            page.wait_for_timeout(320)
            assert page.locator('[data-t3p-mode="modal"]').is_visible()
            assert page.locator('[data-t3p-modal-close="1"]').is_visible(), "Modal must include a visible × close button"
            w0 = page.locator(".t3p-modal").bounding_box()["width"]
            page.click('[data-t3p-wide-btn="1"]')
            page.wait_for_function(
                "(w0) => { const m = document.querySelector('.t3p-modal'); return Boolean(m && m.getBoundingClientRect().width > w0 + 100); }",
                arg=w0,
                timeout=3000,
            )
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
            assert "/16" in page.locator('[data-t3p-selfcheck="1"]').inner_text(), "Radar self-check should show X/16 modules"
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

            # 9. Module disable + 6s Undo toast via refactored Settings tab (no duplicate header mod menu)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_timeout(120)
            # Optical ridge off -> unmounts canvas rim; back to ridge -> restores
            page.click('[data-t3p-set-rim-mode="off"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-prism-rim="1"]').count() == 0, "rim off did not unmount canvas rim"
            page.click('[data-t3p-set-rim-mode="ridge"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-prism-rim="1"]').count() >= 1, "rim ridge did not restore"
            # Expand standalone modules (13 deduplicated switches)
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-mod]').count() == 13, "Standalone modules must have exactly 13 deduplicated switches"
            page.click('[data-t3p-set-mod="codefold"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-code-bar="1"]').count() == 0, "codefold did not unmount"
            page.click('[data-t3p-undo="codefold"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-code-bar="1"]').count() >= 1, "codefold did not restore"
            # Opt-in Turn Bar mounts cleanly, hides while Dock is open, and clears right details card when Dock closes
            assert page.locator('[data-t3p-turnbar="1"]').count() == 0
            page.click('[data-t3p-set-mod="turnbar"]')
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
            page.wait_for_timeout(180)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_timeout(100)
            if page.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") != "true":
                page.click('[data-t3p-mods-toggle="1"]')
                page.wait_for_timeout(80)
            page.click('[data-t3p-set-mod="turnbar"]')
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
            modal_chrome = page.locator(".t3p-dock-head").inner_text() + " " + page.locator(".t3p-dock-nav").inner_text()
            assert not CJK_RE.findall(modal_chrome), f"CJK leak in English modal chrome: {modal_chrome}"

            # 11. Refactored 4-Group Settings, 5 Canvas Backdrops, section reorder, config IO & 390px overflow
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-toolbox="1"]').count() == 0
            page.evaluate("() => { window.__t3pTest.setLang('zh'); window.__t3pTest.setDark(true); window.__t3pTest.showSettings(true); }")
            page.wait_for_timeout(240)
            assert page.locator('[data-t3p-settings-preview="1"]').is_visible()
            for gname in ("appearance", "telemetry", "workflow", "system"):
                assert page.locator(f'[data-t3p-set-group="{gname}"]').is_visible(), f"Missing Settings group {gname}"
            assert page.locator('[data-t3p-config-io="1"]').is_visible()
            set_txt = page.locator('[data-t3p-settings="1"]').inner_text()
            for heading in ("01 /", "02 /", "03 /", "04 /", "05 /"):
                assert heading not in set_txt, f"Legacy slash heading {heading} must be removed from Settings"
            assert "实体试管" not in set_txt and "均缓" not in set_txt, "Legacy labels must be removed from Settings"
            # Expand collapsible section order & verify visible
            page.click('[data-t3p-sec-collapse="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-pop-sections="1"]').is_visible()
            # Test 4 neutral canvas backdrops (native default -> aurora -> grid -> native) + independent Eye-Care overlay + progressive disclosure
            assert page.locator('[data-t3p-set-jump-bar="1"] [data-t3p-set-jump]').count() == 4, "Quick-jump bar must have 4 pills"
            page.click('[data-t3p-set-jump="workflow"]')
            page.wait_for_timeout(40)
            assert "active" in (page.locator('[data-t3p-set-jump="workflow"]').get_attribute("class") or ""), "Clicked jump pill must activate"
            page.click('[data-t3p-set-jump="appearance"]')
            page.wait_for_timeout(40)
            assert page.locator('[data-t3p-bg-intensity-well="1"]').is_visible(), "Default porcelain backdrop must show intensity well"
            for bg_id in ("aurora", "grid", "native", "porcelain"):
                page.click(f'[data-t3p-set-backdrop="{bg_id}"]')
                page.wait_for_timeout(60)
                cur_attr = page.evaluate("() => document.documentElement.getAttribute('data-t3p-backdrop')")
                assert cur_attr == bg_id, f"Expected backdrop {bg_id}, got {cur_attr}"
                if bg_id in ("aurora", "grid", "porcelain"):
                    assert page.locator('[data-t3p-bg-intensity-well="1"]').is_visible(), f"{bg_id} must show intensity well"
                else:
                    assert page.locator('[data-t3p-bg-intensity-well="1"]').count() == 0, "native must hide intensity well"
            assert page.locator('[data-t3p-set-backdrop="paper"]').count() == 0, "Legacy yellow paper backdrop must be removed"
            assert page.locator('[data-t3p-eyecare-sub="1"]').count() == 0, "eyeCare off must collapse child sub-well"
            assert page.locator('[data-t3p-set-reading-polish="1"]').is_visible(), "readingPolish must remain independently visible"
            page.click('[data-t3p-set-eyecare="1"]')
            page.wait_for_timeout(50)
            assert page.locator('[data-t3p-eyecare-sub="1"]').is_visible(), "eyeCare on must reveal child sub-well"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-eyecare')") == "mist"
            for tint_id in ("ivory", "sage", "mist"):
                page.click(f'[data-t3p-set-eye-tint="{tint_id}"]')
                page.wait_for_timeout(40)
                assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-eyecare')") == tint_id
            page.click('[data-t3p-set-eyecare="1"]')
            page.wait_for_timeout(40)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-eyecare')") is None
            assert page.locator('[data-t3p-eyecare-sub="1"]').count() == 0, "eyeCare off must re-collapse child sub-well"
            # Focus mode Alt+Shift+Z shortcut toggles independent eye-care overlay cleanly
            page.keyboard.press("Alt+Shift+Z")
            page.wait_for_timeout(50)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-focus')") == "1"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-eyecare')") == "mist"
            page.keyboard.press("Alt+Shift+Z")
            page.wait_for_timeout(50)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-focus')") is None
            # Wallpaper controls + spec-compliant 4x4 RGB PNG (52-byte scanlines) + ALL 3 fixed overlays guard (P1-4, P2-8)
            import struct as _struct, zlib as _zlib
            def _png_chunk(ctype, payload):
                return _struct.pack(">I", len(payload)) + ctype + payload + _struct.pack(">I", _zlib.crc32(ctype + payload) & 0xFFFFFFFF)
            _ihdr = _struct.pack(">IIBBBBB", 4, 4, 8, 2, 0, 0, 0)
            _raw_scanlines = b"".join(b"\x00" + (b"\x7c\x3a\xed" * 4) for _ in range(4))
            assert len(_raw_scanlines) == 52
            tiny_png = b"\x89PNG\r\n\x1a\n" + _png_chunk(b"IHDR", _ihdr) + _png_chunk(b"IDAT", _zlib.compress(_raw_scanlines)) + _png_chunk(b"IEND", b"")
            # Temporarily enable turnbar so ALL 3 fixed overlays (.t3p-caret/.t3p-selbar/.t3p-turnbar) are mounted
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(60)
            tb_sw = page.locator('[data-t3p-set-mod="turnbar"]')
            assert tb_sw.is_visible()
            tb_sw.click()
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-backdrop="wallpaper"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-wallpaper-controls="1"]').is_visible()
            assert page.locator('[data-t3p-set-scrim="1"]').is_visible()
            page.set_input_files(
                '[data-t3p-set-wallpaper-file="1"]',
                {"name": "wp-test.png", "mimeType": "image/png", "buffer": tiny_png},
            )
            page.wait_for_function("() => { const bg = document.querySelector('[data-t3p-canvas-bg=\"1\"]'); return Boolean(bg) && getComputedStyle(bg).backgroundImage.includes('data:image/'); }")
            wp_pos = page.evaluate("""() => {
              const out = {};
              for (const sel of ['.t3p-caret', '.t3p-selbar', '.t3p-turnbar']) {
                const el = document.querySelector(sel);
                if (el) out[sel] = getComputedStyle(el).position;
              }
              return out;
            }""")
            assert set(wp_pos.keys()) == {".t3p-caret", ".t3p-selbar", ".t3p-turnbar"}, f"All 3 fixed overlays must be mounted for check: {wp_pos}"
            for sel, pos in wp_pos.items():
                assert pos == "fixed", f"Wallpaper mode broke fixed positioning on {sel}: {pos}"
            # Disable turnbar back to default off & collapse modules drawer
            tb_sw.click()
            page.wait_for_timeout(60)
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-set-wallpaper-clear="1"]').is_visible()
            # Separate Reset Appearance must reset tone/wallpaper WITHOUT re-enabling autoCompact (P1-7)
            ac_btn = page.locator('[data-t3p-set-auto-compact="1"]')
            assert ac_btn.get_attribute("aria-checked") == "true"
            ac_btn.click()
            page.wait_for_timeout(60)
            assert ac_btn.get_attribute("aria-checked") == "false"
            page.click('[data-t3p-set-tone="amber"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-reset-appearance="1"]').is_visible()
            page.click('[data-t3p-reset-appearance="1"]')
            page.wait_for_timeout(100)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-backdrop')") == "porcelain", "Reset appearance must restore porcelain blue backdrop"
            assert page.locator('[data-t3p-canvas-bg="1"]').count() == 0, "Reset appearance must clear wallpaper element"
            assert ac_btn.get_attribute("aria-checked") == "false", "Reset appearance must NOT reset autoCompact workflow toggle"
            assert page.locator('[data-t3p-set-tone="cobalt"]').get_attribute("aria-pressed") == "true" or "active" in (page.locator('[data-t3p-set-tone="cobalt"]').get_attribute("class") or "")
            # Restore autoCompact default before subsequent checks
            ac_btn.click()
            page.wait_for_timeout(60)
            assert ac_btn.get_attribute("aria-checked") == "true"
            assert_no_arial("settings")
            # Native resolution stage vial (72x165 CSS -> 144x330 @2x, no CSS scale transform)
            stage_vial = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]');
              const wrap = c ? c.closest('.t3p-stage-well') : null;
              return c ? { w: c.width, h: c.height, tf: getComputedStyle(c).transform, wtf: wrap ? getComputedStyle(wrap).transform : 'none' } : null;
            }""")
            assert stage_vial and stage_vial["w"] >= 70 * dpr and stage_vial["h"] >= 160 * dpr and stage_vial["tf"] == "none" and stage_vial["wtf"] == "none", stage_vial
            # Expand Advanced & toggle global interactive prism borders off & verify zero lit elements on hover
            page.click('[data-t3p-adv-toggle="1"]')
            page.wait_for_timeout(80)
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
            # Hover interactive button with prism borders enabled and verify ::after radial-gradient follows cursor (P2-8)
            glow_btn = page.locator('[data-t3p-cfg-export="1"]')
            assert glow_btn.is_visible()
            glow_btn.scroll_into_view_if_needed()
            page.wait_for_timeout(50)
            glow_box = glow_btn.bounding_box()
            assert glow_box
            page.mouse.move(glow_box["x"] + 6, glow_box["y"] + glow_box["height"] * 0.5)
            page.wait_for_timeout(90)
            bg_left = page.evaluate("""() => {
              const el = document.querySelector('[data-t3p-cfg-export="1"]');
              if (!el) return null;
              return { mx: el.style.getPropertyValue('--t3p-mx'), bg: getComputedStyle(el, '::after').backgroundImage };
            }""")
            page.mouse.move(glow_box["x"] + glow_box["width"] - 4, glow_box["y"] + glow_box["height"] * 0.5)
            page.wait_for_timeout(90)
            bg_right = page.evaluate("""() => {
              const el = document.querySelector('[data-t3p-cfg-export="1"]');
              if (!el) return null;
              return { mx: el.style.getPropertyValue('--t3p-mx'), bg: getComputedStyle(el, '::after').backgroundImage };
            }""")
            assert bg_left and bg_right and bg_left["mx"] != bg_right["mx"], f"Expected cursor tracking --t3p-mx change: {bg_left} vs {bg_right}"
            assert bg_left["bg"] and "radial-gradient" in bg_left["bg"] and bg_left["bg"] != bg_right["bg"], f"Expected ::after radial-gradient to track cursor instead of ancestor 50% 50%: {bg_left} vs {bg_right}"
            # Modules drawer defaults collapsed; expands on click
            assert page.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") == "false"
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") == "true"
            page.click('[data-t3p-mods-toggle="1"]')
            page.wait_for_timeout(80)
            # Standalone ⚡ button opt-in toggle (inside Advanced)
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
            assert "随引擎" in picker_txt and "翡翠" in picker_txt and "暖橙" in picker_txt and "紫晶" in picker_txt, picker_txt
            assert "⚡" not in page.locator('[data-t3p-settings="1"]').inner_text()
            page.click('[data-t3p-set-tone="platinum"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-vial-trigger="1"]').get_attribute("data-t3p-tone") == "platinum"
            preview_txt = page.locator('[data-t3p-settings-preview="1"]').inner_text()
            assert "翡翠" in preview_txt and "清瓷" in preview_txt, preview_txt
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
            # Settings search, modified filter pill & per-setting reset dot
            assert "已改" in page.locator('[data-t3p-set-modified="1"]').inner_text()
            page.fill('[data-t3p-set-search="1"]', "银玻")
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-row="rimMode"]').is_visible()
            assert page.locator('[data-t3p-set-row="canvasBackdrop"]').count() == 0
            page.fill('[data-t3p-set-search="1"]', "")
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-rim-mode="silver"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "silver"
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-rim-mode") == "silver"
            page.keyboard.press("Escape")
            page.wait_for_timeout(60)
            page.click('[data-t3p-set-rim-mode="off"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-rim-sub="1"]').count() == 0, "rimMode=off must collapse intensity & breath sub-well"
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-popover="1"]').get_attribute("data-t3p-rim-mode") == "off"
            page.keyboard.press("Escape")
            page.wait_for_timeout(60)
            page.click('[data-t3p-set-rim-mode="silver"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-rim-sub="1"]').is_visible(), "rimMode=silver must show intensity & breath sub-well"
            assert page.locator('[data-t3p-set-rim="vivid"]').inner_text().strip() == "强", "Intensity vivid label mismatch"
            page.click('[data-t3p-set-modified="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-row="rimMode"]').is_visible()
            assert page.locator('[data-t3p-set-row="canvasBackdrop"]').count() == 0
            page.click('[data-t3p-reset-key="rimMode"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-modified="1"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "ridge"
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
            # Toggling TTFT & rem ON in Settings reveals bottom-bar chips, then restore OFF
            page.click('[data-t3p-metric-pill="ttft"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 1, "Opt-in TTFT chip must appear when toggled on"
            page.click('[data-t3p-metric-pill="ttft"]')
            assert page.locator('[data-t3p-bar-rem="1"]').count() == 0
            page.click('[data-t3p-metric-pill="rem"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-bar-rem="1"]').count() == 1 and "余" in page.locator('[data-t3p-bar-rem="1"]').inner_text(), "Opt-in rem chip must appear when toggled on"
            page.click('[data-t3p-metric-pill="rem"]')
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
            # Switch quotaScope to "all" to exercise per-pool visibility toggle (hide Codex, min-1 guard, restore)
            page.click('[data-t3p-set-quota-scope="all"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-quota-pools="1"]').is_visible()
            page.click('[data-t3p-quota-pool="codex"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-qtab="codex"]').count() == 0, "Hidden Codex pool must disappear from Big Card tabs"
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            # Hide all others except gemini -> trying to hide gemini triggers min-1 toast
            pool_keys = page.evaluate("""() => [...document.querySelectorAll('[data-t3p-quota-pool]')].map(b => b.getAttribute('data-t3p-quota-pool'))""")
            for pk in pool_keys:
                if pk != "gemini" and "is-active" in (page.locator(f'[data-t3p-quota-pool="{pk}"]').get_attribute("class") or ""):
                    page.click(f'[data-t3p-quota-pool="{pk}"]')
                    page.wait_for_timeout(40)
            page.click('[data-t3p-quota-pool="gemini"]')
            page.wait_for_timeout(80)
            assert "is-active" in (page.locator('[data-t3p-quota-pool="gemini"]').get_attribute("class") or ""), "Min-1 quota pool guard failed"
            assert "至少保留 1 个池子" in page.locator('[data-t3p-toast="1"]').inner_text()
            for pk in pool_keys:
                if "is-active" not in (page.locator(f'[data-t3p-quota-pool="{pk}"]').get_attribute("class") or ""):
                    page.click(f'[data-t3p-quota-pool="{pk}"]')
                    page.wait_for_timeout(40)
            # Dual-window quota scope toggle (hide -> current restores single active pool)
            page.click('[data-t3p-set-quota-scope="hide"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            assert page.locator('[data-t3p-pop-quota="1"]').count() == 0, "Quota block must hide when scope=hide"
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.click('[data-t3p-set-quota-scope="current"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(140)
            quota_row = page.locator('[data-t3p-pop-quota="1"]')
            assert quota_row.is_visible()
            qt = quota_row.inner_text()
            assert "Gemini" in qt and "60%" in qt and "74%" in qt, qt
            page.keyboard.press("Escape")
            page.wait_for_timeout(60)
            # Scene presets (Focus -> silver ambient rim / Eco -> off / Ultra -> prism)
            page.click('[data-t3p-preset="focus"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "silver"
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "silver"
            page.click('[data-t3p-preset="eco"]')
            page.wait_for_timeout(80)
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "off"
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") is None
            page.click('[data-t3p-preset="ultra"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "ridge"
            assert page.locator('.t3p-stage-composer').get_attribute("data-rim-mode") == "ridge"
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
            assert page.locator('[data-t3p-set-auto-compact="1"]').get_attribute("aria-checked") == "false", "Disabling guard must turn auto-compact off (P2-1)"
            page.click('[data-t3p-set-auto-compact="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-set-auto-compact="1"]').get_attribute("aria-checked") == "true"
            assert "active" in (page.locator('[data-t3p-set-guard-th="85"]').get_attribute("class") or ""), "Enabling auto-compact while guard off must restore 85% (P2-1)"
            sd_btn = page.locator('[data-t3p-set-smart-distill="1"]')
            assert sd_btn.is_visible() and sd_btn.get_attribute("aria-checked") == "true", "v0.22.4 defaults smartDistill to true"
            sd_btn.click()
            page.wait_for_timeout(50)
            assert sd_btn.get_attribute("aria-checked") == "false"
            sd_btn.click()
            cb_btn = page.locator('[data-t3p-set-cache-break-opt="1"]')
            assert cb_btn.is_visible() and cb_btn.get_attribute("aria-checked") == "true", "v0.22.4 defaults cacheBreakOpportunistic to true"
            cb_btn.click()
            page.wait_for_timeout(50)
            assert cb_btn.get_attribute("aria-checked") == "false"
            cb_btn.click()
            page.click('[data-t3p-set-capsule-budget="rich"]')
            page.wait_for_timeout(50)
            assert "active" in (page.locator('[data-t3p-set-capsule-budget="rich"]').get_attribute("class") or "")
            page.click('[data-t3p-set-capsule-budget="auto"]')
            page.click('[data-t3p-mcp-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-mcp-setup="1"]').is_visible()
            assert page.locator('[data-t3p-mcp-copy-rules="1"]').is_visible(), "Expected AGENTS.md rules copy button inside MCP setup"
            page.click('[data-t3p-mcp-profile="full"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-mcp-profile="full"]').get_attribute("class") and "active" in page.locator('[data-t3p-mcp-profile="full"]').get_attribute("class")
            dock_ov = page.evaluate("""() => { const d = document.querySelector('[data-t3p-mode="dock"]'); return d ? { sw: d.scrollWidth, cw: d.clientWidth } : null; }""")
            if dock_ov:
                assert dock_ov["sw"] <= dock_ov["cw"] + 2, f"Dock settings horizontal overflow: {dock_ov}"
            page.click('[data-t3p-mcp-toggle="1"]')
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
            # Two-click safe inline reset confirmation (toggle smartDistill OFF first to prove click 1 keeps state and click 2 resets back to default ON)
            sd_btn.click()
            page.wait_for_timeout(50)
            assert sd_btn.get_attribute("aria-checked") == "false"
            assert page.locator('[data-t3p-cfg-reset="1"]').get_attribute("data-t3p-cfg-reset-armed") is None
            page.click('[data-t3p-cfg-reset="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-cfg-reset="1"]').get_attribute("data-t3p-cfg-reset-armed") == "1", "First click must arm reset confirm"
            assert page.locator('[data-t3p-cfg-reset="1"]').inner_text().strip() == "确认", "Armed reset label must be 2 chars: 确认"
            assert sd_btn.get_attribute("aria-checked") == "false", "First click must NOT wipe state yet"
            page.click('[data-t3p-cfg-reset="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-cfg-reset="1"]').get_attribute("data-t3p-cfg-reset-armed") is None, "Second click must disarm after reset"
            assert page.locator('[data-t3p-set-smart-distill="1"]').get_attribute("aria-checked") == "true", "Second click must reset defaults (smartDistill=true)"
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
            # Dock header wireframe icons (zero bare Chinese char "眼")
            assert page.locator('[data-t3p-dock-eyecare="1"] svg').count() == 1, "Dock eye-care button must use SVG icon"
            assert page.locator('[data-t3p-dock-eyecare="1"]').inner_text().strip() == "", "Dock eye-care button must not render bare text"
            assert page.locator('[data-t3p-dock-peek="1"] svg').count() == 1, "Dock peek button must use SVG icon"
            # 0 horizontal overflow in Dock Settings
            dock_ovf = page.evaluate("""() => {
              const b = document.querySelector('[data-t3p-mode="dock"] .t3p-modal-body');
              return b ? { sw: b.scrollWidth, cw: b.clientWidth } : null;
            }""")
            assert dock_ovf and dock_ovf["sw"] <= dock_ovf["cw"] + 1, f"Dock Settings horizontal overflow: {dock_ovf}"
            assert_no_arial("dock-settings")
            dock_stage = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-mode="dock"] [data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]');
              return c ? { w: c.width, h: c.height } : null;
            }""")
            assert dock_stage and dock_stage["w"] == 60 * dpr and dock_stage["h"] == 138 * dpr, f"Expected compact Dock stage {60 * dpr}x{138 * dpr} @{dpr}x, got: {dock_stage}"
            assert page.locator('[data-t3p-mode="dock"]').get_attribute("data-t3p-rim-mode") == "ridge"
            page.click('[data-t3p-set-rim-mode="silver"]')
            page.wait_for_timeout(60)
            assert page.locator('[data-t3p-mode="dock"]').get_attribute("data-t3p-rim-mode") == "silver"
            page.click('[data-t3p-set-rim-mode="ridge"]')
            page.wait_for_timeout(60)
            if _save_shot("effort-dock-settings.png", do_shots):
                page.screenshot(path=str(SHOT_DIR / "effort-dock-settings.png"))
            # Collapsible Dock preview stage toggle
            page.click('[data-t3p-stage-toggle="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-stage-collapsed="1"]').is_visible(), "Stage must collapse in Dock"
            assert page.locator('[data-t3p-mode="dock"] [data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]').count() == 0
            page.click('[data-t3p-stage-toggle="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-mode="dock"] [data-t3p-settings-preview="1"] [data-t3p-vial-canvas="hero"]').count() == 1
            # Disabling effortSlider cleanly unregisters composer.effort slot & increments modified count; re-enabling restores both
            import re as _re
            dock_set = page.locator('[data-t3p-mode="dock"]')
            mod_before = int(_re.search(r"\d+", dock_set.locator('[data-t3p-set-modified="1"]').inner_text()).group(0))
            dock_set.locator('[data-t3p-mods-toggle="1"]').click()
            page.wait_for_timeout(80)
            dock_set.locator('[data-t3p-set-mod="effortSlider"]').click()
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-effort-slider="1"]').count() == 0, "effortSlider did not unregister composer.effort"
            assert page.locator(".mock-effort-hd span[dir]").is_visible(), "Native header must return when disabled"
            mod_after = int(_re.search(r"\d+", dock_set.locator('[data-t3p-set-modified="1"]').inner_text()).group(0))
            assert mod_after == mod_before + 1, f"Standalone module diff must increment modified count ({mod_before} -> {mod_after})"
            dock_set.locator('[data-t3p-set-modified="1"]').click()
            page.wait_for_timeout(80)
            assert dock_set.locator('[data-t3p-set-mod="effortSlider"]').is_visible(), "Modified standalone module must show in modOnly view"
            dock_set.locator('[data-t3p-set-mod="effortSlider"]').click()
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-effort-slider="1"]').count() == 1, "effortSlider did not re-register composer.effort"
            dock_set.locator('[data-t3p-set-modified="1"]').click()
            page.wait_for_timeout(60)
            mod_restored = int(_re.search(r"\d+", dock_set.locator('[data-t3p-set-modified="1"]').inner_text()).group(0))
            assert mod_restored == mod_before, f"Restored module must revert modified count ({mod_restored} vs {mod_before})"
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
            if do_shots:
                page.evaluate("""() => {
                  const sh = document.querySelector('.mock-shell');
                  if (sh) sh.style.display = 'none';
                  document.body.style.justifyContent = 'flex-start';
                  document.body.style.alignItems = 'center';
                  window.scrollTo(0, 0);
                  window.dispatchEvent(new Event('resize'));
                }""")
                page.wait_for_timeout(240)
                assert_hero_painted(page, '#slot-settings [data-t3p-vial-canvas="hero"]')
                page.locator("[data-t3p-toast]").wait_for(state="hidden", timeout=5500)
                page.screenshot(path=str(SHOT_DIR / "settings-light.png"))
                page.evaluate("""() => {
                  const sh = document.querySelector('.mock-shell');
                  if (sh) sh.style.display = '';
                  document.body.style.justifyContent = '';
                  document.body.style.alignItems = '';
                  window.__t3pTest.showSettings(false);
                  window.__t3pTest.showEffort(true);
                  window.__t3pTest.flush();
                }""")
                page.wait_for_timeout(160)
                page.click('[data-t3p-header-trigger="1"]')
                page.wait_for_timeout(180)
                page.click('[data-t3p-tab="settings"]')
                page.wait_for_timeout(220)
                if _save_shot("effort-light.png", do_shots):
                    page.screenshot(path=str(SHOT_DIR / "effort-light.png"))
                page.click('[data-t3p-dock-close="1"]')
                page.evaluate("() => { window.__t3pTest.showEffort(false); window.__t3pTest.showSettings(true); window.__t3pTest.flush(); }")
                page.wait_for_timeout(120)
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
            assert narrow_pop and narrow_pop["height"] <= 560 and narrow_pop["x"] >= 0 and narrow_pop["x"] + narrow_pop["width"] <= 391, narrow_pop
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)

            # 12. 6-state WebGL2 jewel-glass showcase (Light & Dark rows)
            if do_shots:
                sp = browser.new_page(viewport={"width": 920, "height": 680}, device_scale_factor=2)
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
                        { label: "DeepSeek", sub: "38% · blue", hd: "38.0%", ctx: { usedTokens: 76000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 68000, cachedInputTokens: 46000, outputTokens: 8000 }, draft: "x".repeat(78000), working: true, compacting: false, hover: -1, draftFocus: true, tone: "cobalt", cellTone: "cobalt" },
                        { label: "Claude", sub: "54% · orange", hd: "54.0%", ctx: { usedTokens: 108000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 96000, cachedInputTokens: 62000, outputTokens: 12000 }, draft: "", working: true, compacting: false, hover: -1, draftFocus: false, tone: "amber", cellTone: "amber" },
                        { label: "Codex", sub: "62% · emerald", hd: "62.0%", ctx: { usedTokens: 124000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 112000, cachedInputTokens: 76000, outputTokens: 12000 }, draft: "", working: true, compacting: false, hover: 1, draftFocus: false, tone: "platinum", cellTone: "platinum" },
                        { label: "Gemini", sub: "70% · violet", hd: "70.0%", ctx: { usedTokens: 140000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 120000, cachedInputTokens: 70000, outputTokens: 20000 }, draft: "", working: true, compacting: false, hover: -1, draftFocus: false, tone: "iris", cellTone: "iris" },
                        { label: "Guard", sub: "92% · crimson", hd: "92.0%", ctx: { usedTokens: 184000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 162000, cachedInputTokens: 96000, outputTokens: 22000 }, draft: "", working: true, compacting: false, hover: -1, draftFocus: false, tone: "cobalt", cellTone: "critical" },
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
            assert "91%" in page.locator('[data-t3p-bar-cache="1"]').inner_text() and "命中率" in page.locator('[data-t3p-bar-cache="1"]').inner_text(), page.locator('[data-t3p-bar-cache="1"]').inner_text()
            assert "实时 96%" in (page.locator('[data-t3p-bar-cache="1"]').get_attribute("title") or ""), page.locator('[data-t3p-bar-cache="1"]').get_attribute("title")
            assert "均速" in page.locator('[data-t3p-bar-speed="1"]').inner_text() and "tok/s" in page.locator('[data-t3p-bar-speed="1"]').inner_text(), page.locator('[data-t3p-bar-speed="1"]').inner_text()
            assert page.locator('[data-t3p-bar-ttft="1"]').count() == 0
            # Clicking bottom-bar cache flips globally to live (96%) and back to avg (91%)
            page.click('[data-t3p-bar-cache="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar="1"]').get_attribute("data-t3p-telem-mode") == "live"
            assert "96%" in page.locator('[data-t3p-bar-cache="1"]').inner_text() and "命中率" in page.locator('[data-t3p-bar-cache="1"]').inner_text()
            assert "实时" in page.locator('[data-t3p-bar-speed="1"]').inner_text()
            page.click('[data-t3p-bar-cache="1"]')
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-bar="1"]').get_attribute("data-t3p-telem-mode") == "avg"
            assert "91%" in page.locator('[data-t3p-bar-cache="1"]').inner_text() and "命中率" in page.locator('[data-t3p-bar-cache="1"]').inner_text()
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(240)
            spec_inline = page.locator('[data-t3p-spec-inline="1"]')
            assert spec_inline.get_attribute("data-t3p-spectrum-est") == "1", "Antigravity spectrum must mark turn-derived"
            assert "~" in spec_inline.inner_text(), spec_inline.inner_text()
            assert "折算" in (spec_inline.get_attribute("title") or ""), spec_inline.get_attribute("title")
            assert page.locator('[data-t3p-sec-card="spectrum"] .t3p-spec-head').count() == 0, "Redundant spectrum header row must be removed"
            assert page.locator('[data-t3p-advisor="1"]').count() == 0, "Must stay calm without yellow advisor below 60%"
            assert "3 采样" in page.locator('[data-t3p-pop-trend-fold="1"]').inner_text(), page.locator('[data-t3p-pop-trend-fold="1"]').inner_text()
            if _save_shot("antigravity-telemetry-dark.png", do_shots):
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
            lab_cache_el = page.locator('[data-t3p-lab-cache="1"]')
            assert lab_cache_el.is_visible(), "Dock Context Lab must show Avg Cache KPI"
            kpi_txt = page.locator('[data-t3p-tab-view="context"] .t3p-kpi-strip.is-compact').inner_text()
            assert "首字" not in kpi_txt and "命中率" in kpi_txt and "均速" in kpi_txt, kpi_txt
            if _save_shot("dock-cache-kpi-dark.png", do_shots):
                page.screenshot(path=str(SHOT_DIR / "dock-cache-kpi-dark.png"))
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(80)

            # 14. v0.13.0 Preview screenshots (0fps ambient prism rim + Big Card dual-window quota block, Light & Dark)
            if do_shots:
                page.set_viewport_size({"width": 1160, "height": 760})
                page.evaluate("""() => {
                  window.__t3pTest.showSettings(false);
                  window.__t3pTest.setDark(false);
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
                page.mouse.move(0, 0)
                page.wait_for_timeout(200)
                rim_check = page.evaluate("""() => {
                  const shellEl = document.querySelector('[data-slot="composer-shell"]');
                  const hostEl = document.querySelector('[data-slot="composer-host"]');
                  const surf = document.querySelector('[data-chat-composer-main-surface="true"]');
                  const before = surf ? getComputedStyle(surf, '::before') : null;
                  const hostBefore = hostEl ? getComputedStyle(hostEl, '::before') : null;
                  const surfCs = surf ? getComputedStyle(surf) : null;
                  const shellCs = shellEl ? getComputedStyle(shellEl) : null;
                  return {
                    glassOpacity: shellCs ? shellCs.getPropertyValue('--glass-opacity').trim() : null,
                    hostElBg: hostEl ? getComputedStyle(hostEl).backgroundColor : null,
                    surfBg: surfCs ? surfCs.backgroundColor : null,
                    hostAttr: hostEl ? hostEl.getAttribute('data-t3p-composer-rim') : null,
                    hostBg: hostBefore ? hostBefore.backgroundColor : null,
                    hostMask: hostBefore ? hostBefore.maskImage : null,
                    surfAttr: surf ? surf.getAttribute('data-t3p-composer-rim') : null,
                    zIndex: before ? before.zIndex : null,
                    opacity: before ? parseFloat(before.opacity) : 0,
                  };
                }""")
                assert rim_check["glassOpacity"] == "100%", f"Expected forced 100% --glass-opacity on composer-shell: {rim_check}"
                assert rim_check["hostElBg"] and rim_check["hostElBg"].startswith("rgb("), f"Expected 100% opaque rgb(...) composer-host in light mode: {rim_check}"
                assert rim_check["surfBg"] and rim_check["surfBg"].startswith("rgb("), f"Expected 100% opaque rgb(...) composer surface in light mode: {rim_check}"
                assert rim_check["hostAttr"] is None, f"Rim must attach to inner main surface, not composer-host: {rim_check}"
                assert rim_check["hostBg"] and rim_check["hostBg"] != "rgba(0, 0, 0, 0)", f"composer-host::before opaque background must stay intact: {rim_check}"
                assert rim_check["hostMask"] == "none", f"composer-host::before must never be masked hollow: {rim_check}"
                assert rim_check["surfAttr"] == "ridge", f"Expected ridge rim on main surface: {rim_check}"
                assert rim_check["zIndex"] == "30", f"Expected z-index 30 on rim ::before: {rim_check}"
                assert rim_check["opacity"] >= 0.7, f"Expected opacity >= 0.7 on idle ridge rim: {rim_check}"

                # P1-5: Translucent host glass var must NEVER bleed through composer across all 5 backdrops & both themes
                import struct as _struct2, zlib as _zlib2, base64 as _b64
                def _png_chunk2(ctype, payload):
                    return _struct2.pack(">I", len(payload)) + ctype + payload + _struct2.pack(">I", _zlib2.crc32(ctype + payload) & 0xFFFFFFFF)
                _valid_png = b"\x89PNG\r\n\x1a\n" + _png_chunk2(b"IHDR", _struct2.pack(">IIBBBBB", 4, 4, 8, 2, 0, 0, 0)) + _png_chunk2(b"IDAT", _zlib2.compress(b"".join(b"\x00" + (b"\x7c\x3a\xed" * 4) for _ in range(4)))) + _png_chunk2(b"IEND", b"")
                _wp_data_uri = "data:image/png;base64," + _b64.b64encode(_valid_png).decode("ascii")
                page.evaluate("""(wpUri) => {
                  const st = document.createElement('style');
                  st.id = 't3p-translucent-host-test';
                  st.textContent = ':root { --chat-composer-glass-surface: rgba(255, 255, 255, 0.35); } html.dark, [data-theme="dark"] { --chat-composer-glass-surface: rgba(24, 25, 30, 0.35); }';
                  document.head.appendChild(st);
                  window.__t3pSavedWpUri = wpUri;
                }""", _wp_data_uri)
                for is_dark_bg, exp_rgb in ((False, "rgb(255, 255, 255)"), (True, "rgb(24, 25, 30)")):
                    page.evaluate(f"() => {{ window.__t3pTest.setDark({'true' if is_dark_bg else 'false'}); window.__t3pTest.flush(); }}")
                    page.wait_for_timeout(80)
                    for bg_id in ("native", "aurora", "grid", "wallpaper"):
                        page.evaluate("""([bgId, wpUri]) => {
                          document.documentElement.setAttribute('data-t3p-backdrop', bgId);
                          const old = document.querySelector('[data-t3p-canvas-bg="1"]');
                          if (bgId === 'wallpaper') {
                            if (!old) {
                              const el = document.createElement('div');
                              el.className = 't3p-canvas-bg';
                              el.setAttribute('data-t3p-canvas-bg', '1');
                              el.style.backgroundImage = 'url("' + wpUri + '")';
                              document.body.prepend(el);
                            }
                          } else if (old) {
                            old.remove();
                          }
                        }""", [bg_id, _wp_data_uri])
                        page.wait_for_timeout(40)
                        bgs = page.evaluate("""() => {
                          const h = document.querySelector('[data-slot="composer-host"]');
                          const s = document.querySelector('[data-chat-composer-main-surface="true"]');
                          return { hostBg: h ? getComputedStyle(h).backgroundColor : null, surfBg: s ? getComputedStyle(s).backgroundColor : null };
                        }""")
                        assert bgs["hostBg"] == exp_rgb and bgs["surfBg"] == exp_rgb, f"Translucent bleed in theme={is_dark_bg} bg={bg_id}: {bgs} != {exp_rgb}"
                page.evaluate("""() => {
                  const st = document.getElementById('t3p-translucent-host-test');
                  if (st) st.remove();
                  const old = document.querySelector('[data-t3p-canvas-bg="1"]');
                  if (old) old.remove();
                  document.documentElement.setAttribute('data-t3p-backdrop', 'native');
                  delete window.__t3pSavedWpUri;
                  window.__t3pTest.setDark(false);
                  window.__t3pTest.flush();
                }""")
                page.wait_for_timeout(120)

                # Regression guard: temporarily remove inner main-surface; host wrapper must NEVER receive the rim
                page.evaluate("""() => {
                  const surf = document.querySelector('[data-chat-composer-main-surface="true"]');
                  window.__t3pSavedHostParent = surf.parentNode;
                  window.__t3pSavedOrigSurf = surf;
                  surf.parentNode.removeChild(surf);
                }""")
                page.wait_for_timeout(80)
                host_attr_when_empty = page.evaluate("() => document.querySelector('[data-slot=\"composer-host\"]')?.getAttribute('data-t3p-composer-rim')")
                assert host_attr_when_empty is None, f"composer-host must NEVER receive data-t3p-composer-rim fallback, got {host_attr_when_empty}"

                # Restore inner main-surface inside composer-host and verify auto re-attach
                page.evaluate("""() => {
                  const surf = window.__t3pSavedOrigSurf;
                  surf.removeAttribute('data-t3p-composer-rim');
                  surf.removeAttribute('data-t3p-rim-intensity');
                  surf.removeAttribute('data-t3p-rim-state');
                  surf.removeAttribute('data-t3p-tone');
                  window.__t3pSavedHostParent.appendChild(surf);
                  delete window.__t3pSavedHostParent;
                  delete window.__t3pSavedOrigSurf;
                }""")
                page.wait_for_timeout(150)
                reattached = page.evaluate("() => document.querySelector('[data-chat-composer-main-surface=\"true\"]')?.getAttribute('data-t3p-composer-rim')")
                assert reattached == "ridge", f"Expected rim to auto re-attach after inner surface remount, got {reattached}"

                # Dynamic remount simulation (cloneNode replacement without hovering)
                page.evaluate("""() => {
                  const oldSurf = document.querySelector('[data-chat-composer-main-surface="true"]');
                  window.__t3pSavedOrigSurf = oldSurf;
                  const clone = oldSurf.cloneNode(true);
                  clone.removeAttribute('data-t3p-composer-rim');
                  clone.removeAttribute('data-t3p-rim-intensity');
                  clone.removeAttribute('data-t3p-rim-state');
                  clone.removeAttribute('data-t3p-tone');
                  oldSurf.parentNode.replaceChild(clone, oldSurf);
                }""")
                page.wait_for_timeout(150)
                reattached_clone = page.evaluate("() => document.querySelector('[data-chat-composer-main-surface=\"true\"]')?.getAttribute('data-t3p-composer-rim')")
                assert reattached_clone == "ridge", f"Expected rim to auto re-attach after clone remount, got {reattached_clone}"

                # Restore original mounted composer node so live toolbar listeners remain intact
                page.evaluate("""() => {
                  const clone = document.querySelector('[data-chat-composer-main-surface="true"]');
                  if (clone && window.__t3pSavedOrigSurf) {
                    clone.parentNode.replaceChild(window.__t3pSavedOrigSurf, clone);
                    delete window.__t3pSavedOrigSurf;
                  }
                }""")
                page.wait_for_timeout(120)
                assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "ridge"
                page.click('[data-t3p-vial-trigger="1"]')
                page.wait_for_function("() => { const el = document.querySelector('[data-t3p-popover=\"1\"]'); return Boolean(el) && parseFloat(getComputedStyle(el).opacity) >= 0.999; }")
                pop_op = page.evaluate("() => parseFloat(getComputedStyle(document.querySelector('[data-t3p-popover=\"1\"]')).opacity)")
                assert pop_op >= 0.999, f"Expected fully settled opaque popover before screenshot, got opacity={pop_op}"
                page.wait_for_timeout(120)
                if _save_shot("v013-composer-card-light.png", do_shots):
                    page.screenshot(path=str(SHOT_DIR / "v013-composer-card-light.png"))
                page.evaluate("() => { window.__t3pTest.setDark(true); window.__t3pTest.flush(); }")
                page.wait_for_timeout(260)
                dark_bg = page.evaluate("""() => {
                  const shellEl = document.querySelector('[data-slot="composer-shell"]');
                  const surf = document.querySelector('[data-chat-composer-main-surface="true"]');
                  const hostEl = document.querySelector('[data-slot="composer-host"]');
                  return {
                    glassOpacity: shellEl ? getComputedStyle(shellEl).getPropertyValue('--glass-opacity').trim() : null,
                    hostElBg: hostEl ? getComputedStyle(hostEl).backgroundColor : null,
                    surfBg: surf ? getComputedStyle(surf).backgroundColor : null,
                  };
                }""")
                assert dark_bg["glassOpacity"] == "100%" and dark_bg["hostElBg"] and dark_bg["hostElBg"].startswith("rgb(") and dark_bg["surfBg"] and dark_bg["surfBg"].startswith("rgb("), f"Expected 100% opaque rgb(...) composer surface in dark mode: {dark_bg}"
                if _save_shot("v013-composer-card-dark.png", do_shots):
                    page.screenshot(path=str(SHOT_DIR / "v013-composer-card-dark.png"))
                page.keyboard.press("Escape")
                page.wait_for_timeout(80)

            # ---------- v0.21.1 E2E: Home Studio 7-row Cal, Project Scope, Ceiling Avoidance, Plaque Align, Composer Surface, Warm Corner & Reasoning Translator ----------
            # Open Settings dock to test Cover Gallery, rims, quietDiff, effortStyle, homeStudioMode
            page.evaluate("() => { window.__t3pTest.setDark(false); window.__t3pTest.setChat({ working: false, context: { usedTokens: 0, maxTokens: 200000 } }); window.__t3pTest.flush(); }")
            page.wait_for_timeout(120)
            # Stash mock messages, code blocks, shell style & composer text to simulate a centered empty new chat
            page.evaluate("""() => {
              const conv = document.querySelector('[data-workspace-area="conversation"]') || document.querySelector('.mock-shell');
              if (conv) {
                window.__t3pSavedShellStyle = {
                  minHeight: conv.style.minHeight,
                  display: conv.style.display,
                  flexDirection: conv.style.flexDirection,
                  justifyContent: conv.style.justifyContent,
                  margin: conv.style.margin,
                };
                conv.style.minHeight = '680px';
                conv.style.display = 'flex';
                conv.style.flexDirection = 'column';
                conv.style.justifyContent = 'flex-end';
                conv.style.margin = '0 auto';
                window.__t3pMsgStash = [];
                const targets = Array.from(conv.querySelectorAll('.mock-user-msg, .mock-assistant-text, [data-message-role="user"], [data-message-role="assistant"], .mock-codeblock'));
                const seen = new Set();
                targets.forEach((n) => {
                  if (seen.has(n) || !n.parentNode) return;
                  seen.add(n);
                  window.__t3pMsgStash.push({ n, p: n.parentNode, nxt: n.nextSibling });
                });
                window.__t3pMsgStash.forEach(({ n }) => {
                  if (n.parentNode) n.parentNode.removeChild(n);
                });
              }
              const ci = document.getElementById('composer-input');
              if (ci) {
                window.__t3pSavedComposerVal = ci.value;
                ci.value = '';
                ci.dispatchEvent(new Event('input', { bubbles: true }));
              }
            }""")
            page.evaluate("() => { window.__t3pTest.setChat({ threadKey: 'empty-v21', threadId: 'empty-v21', projectId: 'proj-demo', working: false, context: { usedTokens: 0, maxTokens: 200000 } }); window.__t3pTest.flush(); }")
            page.wait_for_function("() => document.querySelectorAll('[data-t3p-home-studio=\"1\"] .t3p-hs-cell[data-lv=\"4\"]').length >= 1", timeout=6000)
            hs = page.locator('[data-t3p-home-studio="1"]')
            assert hs.is_visible(), "T3PHomeStudio must mount on empty chats"
            hs_box = hs.bounding_box()
            comp_box = page.locator('[data-chat-composer-main-surface="true"]').bounding_box()
            assert hs_box and comp_box and hs_box["y"] >= 50 and hs_box["y"] + hs_box["height"] <= comp_box["y"], f"Home Studio golden-center geometry failed: hs={hs_box} comp={comp_box}"
            assert hs.locator('[data-t3p-hs-kpis="1"] .t3p-hs-kpi').count() == 6, "Home Studio must show 6 KPI cards"
            kpi_style = hs.evaluate("""(el) => {
              const cells = Array.from(el.querySelectorAll('.t3p-hs-kpi'));
              const txt = el.querySelector('[data-t3p-hs-kpis="1"]')?.innerText || '';
              return { aligns: cells.map(c => getComputedStyle(c).textAlign), txt };
            }""")
            assert all(a == "center" for a in kpi_style["aligns"]), f"All 6 KPIs must be centered: {kpi_style['aligns']}"
            assert "仅本地" not in kpi_style["txt"], f"Duplicate '仅本地' labels must be replaced in KPI grid: {kpi_style['txt']}"
            assert page.locator('[data-t3p-plaque="1"]:visible').count() == 0, "Clean empty non-wallpaper Home Studio must hide floating plaque when Dock is closed"
            tile_count = hs.locator('[data-t3p-hs-grid="1"] .t3p-hs-cell:not(.is-pad)').count()
            assert 176 <= tile_count <= 182, f"Home Studio default 26w heatmap must render 176..182 Monday-aligned tiles, got {tile_count}"
            assert hs.locator('[data-t3p-hs-grid="1"] .t3p-hs-cell.is-pad').count() == 0, "Monday-aligned 26w grid must have zero dangling pad cells"
            sq_182 = hs.evaluate("""(el) => {
              const cells = Array.from(el.querySelectorAll('.t3p-hs-cell:not(.is-pad)'));
              const rects = cells.map(c => c.getBoundingClientRect());
              const first = rects[0];
              const last = rects[rects.length - 1];
              const minX = Math.min(...rects.map(r => r.left));
              const col0 = rects.filter(r => Math.abs(r.left - minX) < 1).length;
              return { fw: first.width, fh: first.height, lw: last.width, lh: last.height, col0 };
            }""")
            assert 0.95 <= sq_182["fw"] / sq_182["fh"] <= 1.05 and 10 <= sq_182["fw"] <= 18, f"182d tiles must be crisp 1:1 squares: {sq_182}"
            assert 0.95 <= sq_182["lw"] / sq_182["lh"] <= 1.05 and 10 <= sq_182["lw"] <= 18, f"182d last tile must be crisp 1:1 square: {sq_182}"
            assert sq_182["col0"] == 7, f"Leftmost column must be a full 7-row Monday-Sunday wall: {sq_182}"
            assert hs.locator('[data-t3p-hs-months="1"]').is_visible(), "Home Studio heatmap must show month ticks"
            assert hs.locator('[data-t3p-hs-legend="1"]').is_visible(), "Home Studio heatmap must show legend"
            assert hs.locator('[data-t3p-hs-scope="project"]').is_visible(), "Home Studio must show project scope toggle when projectId is set"
            assert "百年孤独" in hs.locator('[data-t3p-hs-metaphor="1"]').inner_text()
            hs.locator('[data-t3p-hs-range="7"]').click()
            page.wait_for_timeout(60)
            assert hs.locator('.t3p-hs-cell:not(.is-pad).is-dim').count() == tile_count - 7
            hs.locator('[data-t3p-hs-range="all"]').click()
            page.wait_for_timeout(60)
            # Test project scope switch
            hs.locator('[data-t3p-hs-scope="project"]').click()
            page.wait_for_timeout(120)
            assert "36" in hs.locator('[data-t3p-hs-kpis="1"]').inner_text()
            hs.locator('[data-t3p-hs-scope="all"]').click()
            page.wait_for_timeout(120)
            # Test click-to-pin heatmap day
            target_cell = hs.locator('.t3p-hs-cell:not(.is-pad)').last
            target_cell.click()
            page.wait_for_timeout(50)
            assert target_cell.get_attribute("aria-pressed") == "true"
            assert "已锁" in hs.locator('[data-t3p-hs-tip="1"]').inner_text()
            target_cell.click()
            page.wait_for_timeout(40)
            # Test ceiling avoidance against workspace-pills bar injected directly above composer
            page.evaluate("""() => {
              const comp = document.querySelector('[data-slot="composer-shell"]') || document.querySelector('[data-chat-composer-main-surface="true"]');
              if (comp && comp.parentNode) {
                const pills = document.createElement('div');
                pills.id = 'mock-ws-pills';
                pills.style.cssText = 'height: 36px; display: flex; align-items: center; gap: 8px; padding: 0 8px; margin-bottom: 6px;';
                pills.textContent = '这台电脑 · agent工作区 · 本地检出';
                comp.parentNode.insertBefore(pills, comp);
              }
            }""")
            page.wait_for_timeout(280)
            pills_box = page.locator('#mock-ws-pills').bounding_box()
            hs_box_pills = hs.bounding_box()
            assert pills_box and hs_box_pills and hs_box_pills["y"] + hs_box_pills["height"] <= pills_box["y"] + 2, f"Home Studio overlapped workspace pills bar: hs={hs_box_pills} pills={pills_box}"
            page.evaluate("() => document.getElementById('mock-ws-pills')?.remove()")
            page.wait_for_timeout(220)
            # Test conversation-pane resize re-centering (simulating sidebar collapse/expand)
            page.evaluate("""() => {
              const conv = document.querySelector('[data-workspace-area="conversation"]') || document.querySelector('.mock-shell');
              if (conv) {
                window.__t3pPrevMarginLeft = conv.style.marginLeft;
                window.__t3pPrevWidth = conv.style.width;
                conv.style.marginLeft = '180px';
                conv.style.width = '760px';
              }
            }""")
            page.wait_for_timeout(240)
            hs_r = hs.bounding_box()
            comp_r = page.locator('[data-chat-composer-main-surface="true"]').bounding_box()
            assert hs_r and comp_r and abs((hs_r["x"] + hs_r["width"] / 2) - (comp_r["x"] + comp_r["width"] / 2)) <= 3, f"Home Studio failed to re-center on pane resize: hs={hs_r} comp={comp_r}"
            page.evaluate("""() => {
              const conv = document.querySelector('[data-workspace-area="conversation"]') || document.querySelector('.mock-shell');
              if (conv) {
                conv.style.marginLeft = window.__t3pPrevMarginLeft || '';
                conv.style.width = window.__t3pPrevWidth || '';
                delete window.__t3pPrevMarginLeft;
                delete window.__t3pPrevWidth;
              }
            }""")
            page.wait_for_timeout(220)
            metaphor_1 = hs.locator('[data-t3p-hs-metaphor="1"]').inner_text()
            hs.locator('[data-t3p-hs-metaphor="1"]').click()
            metaphor_2 = hs.locator('[data-t3p-hs-metaphor="1"]').inner_text()
            assert metaphor_1 != metaphor_2 and "奥德赛" in metaphor_2, f"Metaphor click must cycle world classics: {metaphor_1} vs {metaphor_2}"
            hs.locator('[data-t3p-hs-tab="hub"]').click()
            page.wait_for_timeout(60)
            assert hs.locator('[data-t3p-hs-hub="1"]').is_visible()
            assert "本地缓存节省" in hs.locator('[data-t3p-hs-hub="1"]').inner_text()
            hs.locator('[data-t3p-hs-tab="overview"]').click()
            page.wait_for_timeout(60)
            hs.locator('.t3p-hs-cell:not(.is-pad)').last.hover()
            page.wait_for_timeout(60)
            assert "token" in hs.locator('[data-t3p-hs-tip="1"]').inner_text().lower()
            # Reset metaphor index back to 《百年孤独》 (6 world classics total -> 5 clicks from index 1)
            for _ in range(5):
                hs.locator('[data-t3p-hs-metaphor="1"]').click()
            page.wait_for_timeout(40)

            # Test Settings Cover Gallery, intensity subwell, composer surface, warm-corner, plaque alignment, 182d span, greeting name & reasoning translator
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-cover-gallery="1"]', timeout=4000)
            dock_set_v21 = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_v21.locator('[data-t3p-set-backdrop="ceramic"]').click()
            page.wait_for_timeout(120)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-backdrop')") == "ceramic"
            assert dock_set_v21.locator('[data-t3p-bg-intensity-well="1"]').is_visible(), "4 covers must expose intensity subwell"
            plaque = page.locator('[data-t3p-plaque="1"]')
            assert plaque.is_visible(), "Gallery plaque must appear on ceramic backdrop"
            conv_box = page.evaluate("""() => {
              const c = document.querySelector('[data-workspace-area="conversation"], .messages-timeline-scroll');
              return c ? c.getBoundingClientRect().left : 0;
            }""")
            plaque_box = plaque.bounding_box()
            assert plaque_box and plaque_box["x"] >= max(12, conv_box + 8), f"Plaque must align to conversation pane left edge: plaque={plaque_box} conv_left={conv_box}"
            plaque.dispatch_event("pointerdown")
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-admire')") == "1"
            page.evaluate("() => window.dispatchEvent(new PointerEvent('pointerup'))")
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-admire')") is None

            dock_set_v21.locator('[data-t3p-set-composer-surface="corner-tint"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-composer-surface')") == "corner-tint"
            dock_set_v21.locator('[data-t3p-set-composer-surface="frosted"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-composer-surface')") == "frosted"
            dock_set_v21.locator('[data-t3p-set-composer-surface="solid"]').click()
            dock_set_v21.locator('[data-t3p-set-rim-mode="warm-corner"]').click()
            page.wait_for_timeout(80)
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "warm-corner"
            dock_set_v21.locator('[data-t3p-set-rim-mode="prism-aura"]').click()
            page.wait_for_timeout(120)
            assert page.locator('[data-chat-composer-main-surface="true"]').get_attribute("data-t3p-composer-rim") == "prism-aura"
            assert page.locator('[data-t3p-stream-aura="1"]').get_attribute("data-horizon") == "1"
            dock_set_v21.locator('[data-t3p-set-heatmap-span="90"]').click()
            page.wait_for_timeout(80)
            c90 = page.locator('[data-t3p-home-studio="1"] .t3p-hs-cell:not(.is-pad)').count()
            assert 84 <= c90 <= 90, f"90d span must render 84..90 Monday-aligned tiles, got {c90}"
            sq_90 = page.locator('[data-t3p-home-studio="1"]').evaluate("""(el) => {
              const cells = Array.from(el.querySelectorAll('.t3p-hs-cell:not(.is-pad)'));
              const r = cells[0].getBoundingClientRect();
              return { w: r.width, h: r.height };
            }""")
            assert 0.95 <= sq_90["w"] / sq_90["h"] <= 1.05 and 10 <= sq_90["w"] <= 18, f"90d tiles must stay crisp 1:1 squares: {sq_90}"
            dock_set_v21.locator('[data-t3p-set-heatmap-span="182"]').click()
            page.wait_for_timeout(80)
            c182 = page.locator('[data-t3p-home-studio="1"] .t3p-hs-cell:not(.is-pad)').count()
            assert 176 <= c182 <= 182, f"182d span must restore 176..182 tiles, got {c182}"
            dock_set_v21.locator('[data-t3p-set-greeting-name="1"]').fill("Calla")
            page.wait_for_timeout(60)
            assert "Calla" in page.locator('[data-t3p-hs-greet="1"]').inner_text()
            dock_set_v21.locator('[data-t3p-set-greeting-name="1"]').fill("")
            dock_set_v21.locator('[data-t3p-set-effort-style="crystal"]').click()
            page.evaluate("() => { window.__t3pTest.showEffort(true); window.__t3pTest.flush(); }")
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-effort-slider="1"]').get_attribute("data-style") == "crystal"
            page.evaluate("() => { window.__t3pTest.showEffort(false); window.__t3pTest.flush(); }")
            page.wait_for_timeout(80)
            assert dock_set_v21.locator('[data-t3p-set-quiet-diff="1"]').get_attribute("aria-checked") == "true"
            dock_set_v21.locator('[data-t3p-set-quiet-diff="1"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-quiet-diff')") is None
            dock_set_v21.locator('[data-t3p-set-quiet-diff="1"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-quiet-diff')") == "1"
            # Verify Reading Polish subwell controls & attribute gating
            assert dock_set_v21.locator('[data-t3p-reading-sub="1"]').is_visible()
            dock_set_v21.locator('[data-t3p-set-reading-scale="comfort"]').click()
            dock_set_v21.locator('[data-t3p-set-reading-measure="focused"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-scale')") == "comfort"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-measure')") == "focused"
            dock_set_v21.locator('[data-t3p-set-reading-scale="large"]').click()
            page.wait_for_timeout(40)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-scale')") == "large"
            dock_set_v21.locator('[data-t3p-set-reading-polish="1"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-polish')") is None
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-scale')") is None
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-measure')") is None
            dock_set_v21.locator('[data-t3p-set-reading-polish="1"]').click()
            page.wait_for_timeout(60)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-polish')") == "1"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-scale')") == "large"
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-reading-measure')") == "focused"
            dock_set_v21.locator('[data-t3p-set-reading-scale="standard"]').click()
            dock_set_v21.locator('[data-t3p-set-reading-measure="wide"]').click()
            page.wait_for_timeout(40)
            dock_set_v21.locator('[data-t3p-set-radius="soft"]').click()
            page.wait_for_timeout(40)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-radius')") == "soft"
            dock_set_v21.locator('[data-t3p-set-bubble="prism"]').click()
            page.wait_for_timeout(40)
            assert page.evaluate("() => document.documentElement.getAttribute('data-t3p-user-bubble')") == "prism"
            dock_set_v21.locator('[data-t3p-set-radius="standard"]').click()
            dock_set_v21.locator('[data-t3p-set-bubble="native"]').click()
            # Test opt-in Reasoning Translator on REAL-HOST reasoning row
            if dock_set_v21.locator('[data-t3p-mods-toggle="1"]').get_attribute("aria-expanded") != "true":
                dock_set_v21.locator('[data-t3p-mods-toggle="1"]').click()
                page.wait_for_timeout(80)
            dock_set_v21.locator('[data-t3p-set-mod="thoughtTranslate"]').click()
            page.wait_for_timeout(80)
            assert dock_set_v21.locator('[data-t3p-tt-config="1"]').is_visible()
            page.evaluate("""() => {
              const t = document.createElement('div');
              t.setAttribute('data-timeline-row-kind', 'reasoning');
              t.id = 'mock-think-v21';
              const body = document.createTextNode('Checking the layout alignment and verifying zero regressions across components.');
              const mixed = document.createElement('div');
              mixed.id = 'mock-think-mixed';
              mixed.style.fontSize = '14px';
              mixed.appendChild(document.createTextNode('Mixed raw prose '));
              const hdrBtn = document.createElement('button');
              hdrBtn.type = 'button';
              hdrBtn.className = 'mock-hdr-btn';
              hdrBtn.textContent = 'Thought 3s';
              mixed.appendChild(hdrBtn);
              const sum = document.createElement('summary');
              sum.id = 'mock-think-summary';
              sum.appendChild(document.createTextNode('Summary 3s '));
              const sumBtn = document.createElement('button');
              sumBtn.type = 'button';
              sumBtn.className = 'mock-sum-btn';
              sumBtn.textContent = 'Copy';
              sum.appendChild(sumBtn);
              mixed.appendChild(sum);
              t.appendChild(mixed);
              t.appendChild(body);
              document.body.appendChild(t);
            }""")
            page.wait_for_selector('#mock-think-v21 [data-t3p-thought-zh="1"]', timeout=4000)
            assert "正在核对布局" in page.locator('#mock-think-v21 [data-t3p-thought-zh="1"]').inner_text()
            # Verify ZH-only mode keeps .t3p-thought-tag, .t3p-thought-text, Raw button & nested hdrBtn visible while hiding bare raw text in mixed wrappers
            dock_set_v21.locator('[data-t3p-tt-mode="zh"]').click()
            page.wait_for_timeout(80)
            zh_vis = page.evaluate("""() => {
              const box = document.querySelector('#mock-think-v21 [data-t3p-thought-zh="1"]');
              const tag = box?.querySelector('.t3p-thought-tag');
              const txt = box?.querySelector('.t3p-thought-text');
              const btn = box?.querySelector('.t3p-thought-raw-btn');
              const mixed = document.getElementById('mock-think-mixed');
              const hdrBtn = mixed?.querySelector('.mock-hdr-btn');
              const sum = document.getElementById('mock-think-summary');
              const sumBtn = sum?.querySelector('.mock-sum-btn');
              return {
                box: box ? getComputedStyle(box).display : 'missing',
                tag: tag ? getComputedStyle(tag).display : 'missing',
                txt: txt ? getComputedStyle(txt).display : 'missing',
                btn: btn ? getComputedStyle(btn).display : 'missing',
                rootFs: getComputedStyle(document.getElementById('mock-think-v21')).fontSize,
                mixedFs: mixed ? getComputedStyle(mixed).fontSize : 'missing',
                hdrBtnDisp: hdrBtn ? getComputedStyle(hdrBtn).display : 'missing',
                hdrBtnFs: hdrBtn ? getComputedStyle(hdrBtn).fontSize : 'missing',
                sumFs: sum ? getComputedStyle(sum).fontSize : 'missing',
                sumBtnFs: sumBtn ? getComputedStyle(sumBtn).fontSize : 'missing',
              };
            }""")
            assert (
                zh_vis["box"] != "none"
                and zh_vis["tag"] != "none"
                and zh_vis["txt"] != "none"
                and zh_vis["btn"] != "none"
                and zh_vis["rootFs"] == "0px"
                and zh_vis["mixedFs"] == "0px"
                and zh_vis["hdrBtnDisp"] != "none"
                and zh_vis["hdrBtnFs"] == "12px"
                and zh_vis["sumFs"] == "12px"
                and zh_vis["sumBtnFs"] == "12px"
            ), f"ZH-only visibility broken: {zh_vis}"
            dock_set_v21.locator('[data-t3p-tt-mode="bilingual"]').click()
            page.wait_for_timeout(40)
            dock_set_v21.locator('[data-t3p-set-mod="thoughtTranslate"]').click()
            page.wait_for_timeout(80)
            toast_txt = page.locator('[data-t3p-toast="1"]').inner_text() if page.locator('[data-t3p-toast="1"]').count() else ""
            assert "undefined" not in toast_txt, f"Toast leaked undefined label: {toast_txt}"
            assert page.locator('#mock-think-v21 [data-t3p-thought-zh="1"]').count() == 0
            page.evaluate("() => document.getElementById('mock-think-v21')?.remove()")

            # Close dock and capture crisp 2x Home Studio screenshots in Porcelain Light (corner-tint + warm-corner) & Obsidian Dark
            dock_set_v21.locator('[data-t3p-set-backdrop="porcelain"]').click()
            dock_set_v21.locator('[data-t3p-set-composer-surface="corner-tint"]').click()
            dock_set_v21.locator('[data-t3p-set-rim-mode="warm-corner"]').click()
            page.wait_for_timeout(120)
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(220)
            hs_hm4 = page.evaluate("""() => {
              const hm4 = document.querySelector('.t3p-hs-cell[data-lv="4"]');
              return hm4 ? getComputedStyle(hm4).backgroundColor : '';
            }""")
            assert hs_hm4 == "rgb(29, 78, 216)", f"Porcelain lv4 heatmap tile must be optical blue, got {hs_hm4}"
            page.locator('[data-t3p-hs-tab="hub"]').click()
            page.wait_for_timeout(80)
            hs_live = page.evaluate("""() => {
              const live = document.querySelector('.t3p-hs-live');
              return live ? getComputedStyle(live).color : '';
            }""")
            assert hs_live == "rgb(29, 78, 216)", f"Porcelain live badge must be optical blue, got {hs_live}"
            page.locator('[data-t3p-hs-tab="overview"]').click()
            page.wait_for_timeout(80)
            if do_shots:
                page.evaluate("() => { const s = document.createElement('style'); s.id = 't3p-shot-hide-toast'; s.textContent = '[data-t3p-toast=\"1\"] { display: none !important; }'; document.head.appendChild(s); }")
                page.screenshot(path=str(SHOT_DIR / "home-studio-light.png"))
                page.evaluate("() => document.getElementById('t3p-shot-hide-toast')?.remove()")
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-cover-gallery="1"]', timeout=4000)
            if do_shots:
                page.evaluate("() => { const s = document.createElement('style'); s.id = 't3p-shot-hide-toast'; s.textContent = '[data-t3p-toast=\"1\"] { display: none !important; }'; document.head.appendChild(s); }")
                page.screenshot(path=str(SHOT_DIR / "settings-light.png"))
                page.evaluate("() => document.getElementById('t3p-shot-hide-toast')?.remove()")
            dock_set_v21 = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_v21.locator('[data-t3p-set-backdrop="obsidian"]').click()
            dock_set_v21.locator('[data-t3p-set-rim-mode="prism-aura"]').click()
            page.evaluate("() => { window.__t3pTest.setDark(true); window.__t3pTest.flush(); }")
            page.wait_for_timeout(160)
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(240)
            if do_shots:
                page.evaluate("() => { const s = document.createElement('style'); s.id = 't3p-shot-hide-toast'; s.textContent = '[data-t3p-toast=\"1\"] { display: none !important; }'; document.head.appendChild(s); }")
                page.screenshot(path=str(SHOT_DIR / "home-studio-dark.png"))
                page.evaluate("() => document.getElementById('t3p-shot-hide-toast')?.remove()")

            # Test compact coexistence mode & restore defaults
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-set-home-mode="compact"]', timeout=4000)
            dock_set_v21 = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_v21.locator('[data-t3p-set-home-mode="compact"]').click()
            page.wait_for_timeout(100)
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-home-mode="compact"]').is_visible()
            page.locator('[data-t3p-hs-expand="1"]').click()
            page.wait_for_timeout(80)
            assert page.locator('[data-t3p-home-mode="full"]').is_visible()
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-set-home-mode="auto"]', timeout=4000)
            dock_set_v21 = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_v21.locator('[data-t3p-set-home-mode="auto"]').click()
            dock_set_v21.locator('[data-t3p-set-backdrop="native"]').click()
            dock_set_v21.locator('[data-t3p-set-composer-surface="solid"]').click()
            dock_set_v21.locator('[data-t3p-set-rim-mode="ridge"]').click()
            dock_set_v21.locator('[data-t3p-set-effort-style="starlight"]').click()
            page.click('[data-t3p-dock-close="1"]')
            page.evaluate("""() => {
              const conv = document.querySelector('[data-workspace-area="conversation"]') || document.querySelector('.mock-shell');
              if (conv && window.__t3pSavedShellStyle) {
                Object.assign(conv.style, window.__t3pSavedShellStyle);
                delete window.__t3pSavedShellStyle;
              }
              if (window.__t3pMsgStash) {
                for (let i = window.__t3pMsgStash.length - 1; i >= 0; i -= 1) {
                  const { n, p, nxt } = window.__t3pMsgStash[i];
                  if (nxt && nxt.parentNode === p) p.insertBefore(n, nxt);
                  else p.appendChild(n);
                }
                delete window.__t3pMsgStash;
              }
              const ci = document.getElementById('composer-input');
              if (ci && typeof window.__t3pSavedComposerVal === 'string') {
                ci.value = window.__t3pSavedComposerVal;
                ci.dispatchEvent(new Event('input', { bubbles: true }));
                delete window.__t3pSavedComposerVal;
              }
              window.__t3pTest.setDark(false);
              window.__t3pTest.flush();
            }""")
            page.wait_for_timeout(120)

            # Reading Experience Showcase check + 4th 2x screenshot (reading-polish-light.png)
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-set-reading-scale="comfort"]', timeout=4000)
            dock_set_rp = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_rp.locator('[data-t3p-set-reading-scale="comfort"]').click()
            dock_set_rp.locator('[data-t3p-set-reading-measure="focused"]').click()
            dock_set_rp.locator('[data-t3p-set-bubble="prism"]').click()
            if dock_set_rp.locator('[data-t3p-set-eyecare="1"]').get_attribute("aria-checked") != "true":
                dock_set_rp.locator('[data-t3p-set-eyecare="1"]').click()
            page.wait_for_timeout(60)
            if dock_set_rp.locator('[data-t3p-set-eye-tint="ivory"]').count() > 0:
                dock_set_rp.locator('[data-t3p-set-eye-tint="ivory"]').click()
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)
            page.evaluate("""() => {
              const shell = document.querySelector('.mock-shell');
              if (!shell) return;
              window.__t3pRpSavedShell = Array.from(shell.children).map((el) => ({ el, display: el.style.display }));
              const compStack = shell.querySelector('.mock-composer-stack');
              Array.from(shell.children).forEach((el) => {
                if (el !== compStack) el.style.display = 'none';
              });
              const wrap = document.createElement('div');
              wrap.id = 't3p-reading-showcase';
              wrap.style.cssText = 'display:flex;flex-direction:column;gap:12px;margin-bottom:14px;';
              wrap.innerHTML = `
                <div class="mock-user-msg" data-message-role="user">帮我看看阅读精排升级后的中文长文、数字表格、静谧 Diff 和单波浪线防误删效果</div>
                <div data-timeline-row-kind="work" style="border:1px solid #cbd5e1;border-radius:8px;padding:6px 10px;font-size:12px;color:#64748b;">已完成样式与无头浏览器实测 · 3 处改动</div>
                <div class="chat-markdown" id="t3p-rp-md" style="color:inherit;">
                  <h2>阅读体验与核心结论</h2>
                  <p>本次在 <code>prism.css</code> 中启用原生 <code>text-autospace</code> 与 <code>line-height: 1.72</code>，中英文混排时自动留出舒适微距，缓存节省率维持在 <del id="t3p-rp-tilde">45%</del> 到 60% 区间，且不再误标删除线；<a href="#reading-demo">查看对照说明</a>。</p>
                  <blockquote><strong>黄金行宽策略：</strong>正文段落与标题收束在 <code>72ch</code> 内减轻眼球扫视负担，而宽表格与代码块自动突破容器保持全宽可读。</blockquote>
                  <table>
                    <thead><tr><th>指标项</th><th>旧版默认</th><th>v0.22.0 精排</th><th>收益</th></tr></thead>
                    <tbody>
                      <tr><td>正文行距</td><td>1.50</td><td>1.72</td><td>+14.7%</td></tr>
                      <tr><td>中文数字列</td><td>比例宽</td><td>等宽对齐</td><td>零错位</td></tr>
                      <tr><td>代码块字号</td><td>随正文放大</td><td>独立 13px</td><td>更利落</td></tr>
                    </tbody>
                  </table>
                  <pre style="margin:8px 0 0;padding:10px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.28);background:rgba(15,23,42,0.03);overflow-x:auto;"><code><span data-line-type="change-deletion" style="display:block;padding:1px 8px;">- .chat-markdown { max-width: 72ch; /* 会连同宽表格和代码块一起压窄 */ }</span><span data-line-type="change-addition" style="display:block;padding:1px 8px;">+ .chat-markdown:not([data-side-chat-pane] *) > :is(p, ul, ol, blockquote, h1, h2, h3, h4, hr) { max-width: 72ch; }</span></code></pre>
                  <ul id="t3p-rp-nested-ul" style="margin:8px 0 0;padding-left:18px;display:none;"><li><pre id="t3p-rp-nested-pre">nested</pre></li></ul>
                  <blockquote id="t3p-rp-nested-bq" style="display:none;"><table id="t3p-rp-nested-tbl"><tr><td>nested</td></tr></table></blockquote>
                </div>
                <div data-side-chat-pane="1" id="t3p-rp-sidechat" style="display:none;"><div class="chat-markdown" id="t3p-rp-sc-md" style="font-size:13px;"><p id="t3p-rp-sc-p">Side chat</p></div></div>`;
              shell.insertBefore(wrap, compStack);
            }""")
            page.wait_for_timeout(240)
            rp_check = page.evaluate("""() => {
              const md = document.getElementById('t3p-rp-md');
              const p = md?.querySelector('p');
              const a = md?.querySelector('a');
              const tbl = md?.querySelector('table');
              const pre = md?.querySelector('pre');
              const td = md?.querySelector('td');
              const nestedUl = document.getElementById('t3p-rp-nested-ul');
              const nestedBq = document.getElementById('t3p-rp-nested-bq');
              const scP = document.getElementById('t3p-rp-sc-p');
              const tilde = document.getElementById('t3p-rp-tilde');
              return {
                pFs: p ? getComputedStyle(p).fontSize : '',
                pMaxW: p ? getComputedStyle(p).maxWidth : '',
                aDeco: a ? getComputedStyle(a).textDecorationLine : '',
                tblMaxW: tbl ? getComputedStyle(tbl).maxWidth : '',
                preMaxW: pre ? getComputedStyle(pre).maxWidth : '',
                nestedUlMaxW: nestedUl ? getComputedStyle(nestedUl).maxWidth : '',
                nestedBqMaxW: nestedBq ? getComputedStyle(nestedBq).maxWidth : '',
                scPFs: scP ? getComputedStyle(scP).fontSize : '',
                tdFvn: td ? getComputedStyle(td).fontVariantNumeric : '',
                tildeFixed: tilde ? tilde.getAttribute('data-t3p-tilde-fixed') : null,
                sw: document.documentElement.scrollWidth,
                iw: window.innerWidth,
              };
            }""")
            assert rp_check["pFs"] == "15px", f"Comfort reading scale expected 15px: {rp_check}"
            assert rp_check["pMaxW"] not in ("none", "", "100%"), f"Focused measure must constrain paragraph maxWidth: {rp_check}"
            assert "underline" in rp_check["aDeco"], f"Links must restore underline: {rp_check}"
            assert rp_check["tblMaxW"] == "100%" and rp_check["preMaxW"] == "none", f"Table & pre must break out beyond 72ch: {rp_check}"
            assert rp_check["nestedUlMaxW"] == "none" and rp_check["nestedBqMaxW"] == "none", f"Nested ul/blockquote with pre/table must break out of 72ch: {rp_check}"
            assert rp_check["scPFs"] == "13px", f"Side-chat markdown must be excluded from readingScale: {rp_check}"
            assert "tabular-nums" in rp_check["tdFvn"], f"Table cells must use tabular-nums: {rp_check}"
            assert rp_check["tildeFixed"] == "1", f"Single-tilde numeric range must be protected: {rp_check}"
            assert rp_check["sw"] <= rp_check["iw"] + 1, f"Reading showcase overflow: {rp_check}"
            if do_shots:
                page.evaluate("() => { const s = document.createElement('style'); s.id = 't3p-shot-hide-toast'; s.textContent = '[data-t3p-toast=\"1\"] { display: none !important; }'; document.head.appendChild(s); }")
                page.screenshot(path=str(SHOT_DIR / "reading-polish-light.png"))
                page.evaluate("() => document.getElementById('t3p-shot-hide-toast')?.remove()")
            page.evaluate("""() => {
              document.getElementById('t3p-reading-showcase')?.remove();
              if (window.__t3pRpSavedShell) {
                window.__t3pRpSavedShell.forEach(({ el, display }) => { el.style.display = display; });
                delete window.__t3pRpSavedShell;
              }
            }""")
            page.click('[data-t3p-header-trigger="1"]')
            page.wait_for_selector('[data-t3p-tab="settings"]', timeout=4000)
            page.click('[data-t3p-tab="settings"]')
            page.wait_for_selector('[data-t3p-set-reading-scale="standard"]', timeout=4000)
            dock_set_rp = page.locator('[data-t3p-mode="dock"] [data-t3p-settings="1"]')
            dock_set_rp.locator('[data-t3p-set-reading-scale="standard"]').click()
            dock_set_rp.locator('[data-t3p-set-reading-measure="wide"]').click()
            dock_set_rp.locator('[data-t3p-set-bubble="native"]').click()
            if dock_set_rp.locator('[data-t3p-set-eyecare="1"]').get_attribute("aria-checked") == "true":
                dock_set_rp.locator('[data-t3p-set-eyecare="1"]').click()
            page.click('[data-t3p-dock-close="1"]')
            page.wait_for_timeout(120)

            # Real T3 DOM checks: (a) dual -17px attached banner zero-clipping & transparent host, (b) empty-draft composer docking
            real_dom_page = browser.new_page(viewport={"width": 1280, "height": 720})
            try:
                prism_css_txt = (ROOT / "prism.css").read_text(encoding="utf-8")
                real_dom_html = f"""<!doctype html><html class="dark" data-t3p-backdrop="obsidian" data-t3p-home-dock="1"><head><meta charset="utf-8">
<style>
  * {{ box-sizing: border-box; }}
  body {{ margin: 0; background: #111; color: #eee; font-family: system-ui, sans-serif; }}
  .t3-overlay {{ position: fixed; inset: 0; display: flex; flex-direction: column; }}
  .t3-overlay::before {{ content: ""; display: block; flex-basis: max(0px, calc(50% - 5rem)); }}
  .t3-stack {{ position: relative; margin: 0 auto; width: 760px; }}
  .t3-bottom-full {{ position: absolute; left: 0; right: 0; bottom: 100%; }}
  .t3-bottom-full > div {{ padding-bottom: 16px; text-align: center; }}
  .t3-banner-outer {{ margin-bottom: -17px; }}
  .t3-banner-col {{ display: flex; flex-direction: column; }}
  .t3-banner-inner {{ margin-bottom: -17px; position: relative; }}
  .t3-banner-surface {{ padding: 5px 8px; --chat-composer-attachment-overlap: calc(1rem + 1px); position: relative; }}
  .t3-banner-surface::before {{ content: ""; position: absolute; inset: 0; border-radius: 16px 16px 0 0; border: 1px solid rgba(245,158,11,.35); -webkit-mask-image: linear-gradient(to top, transparent 16px, black 16px); mask-image: linear-gradient(to top, transparent 16px, black 16px); }}
  .t3-banner-surface::after {{ content: ""; display: block; height: var(--chat-composer-attachment-overlap); }}
  .t3-banner-row {{ display: flex; align-items: center; justify-content: space-between; min-height: 24px; }}
</style>
<style>{prism_css_txt}</style>
</head><body>
  <div id="banner-case" data-slot="composer-shell" style="width:760px;margin:40px auto;">
    <div data-slot="composer-host" id="bhost">
      <div class="t3-banner-outer" data-slot="composer-banner-attachment" id="bdock">
        <div class="t3-banner-col">
          <div class="t3-banner-inner" data-slot="composer-banner-attachment" data-t3p-guard-banner="1" id="binner">
            <div class="t3-banner-surface" data-composer-banner-surface="attached" data-slot="composer-banner" data-variant="warning">
              <div class="t3-banner-row" data-composer-banner-row="true" id="brow">
                <span>上下文已达 89.0% 建议提前备份草稿并压缩</span>
                <button class="t3p-banner-cta" type="button">压缩</button>
              </div>
            </div>
          </div>
          <div id="bsibling" style="height:2px;"></div>
        </div>
      </div>
      <div data-chat-composer-main-surface="true" data-t3p-composer-rim="ridge" id="bmain" style="height:100px;">Composer</div>
    </div>
  </div>
  <div class="t3-overlay inset-0" data-chat-composer-overlay="true" id="doverlay">
    <div class="t3-stack" data-chat-composer-stack="true">
      <div class="bottom-full t3-bottom-full">
        <div>
          <div class="group/draft-hero" id="dhero"><h1>要在 T3总控与公共区 中构建什么？</h1></div>
          <button type="button" id="dnoproj">或不使用项目开始</button>
        </div>
      </div>
      <div data-chat-composer-main-surface="true" id="dcomp" style="height:110px;background:#1e1f26;">Draft Composer</div>
    </div>
  </div>
</body></html>"""
                real_dom_page.set_content(real_dom_html)
                rd = real_dom_page.evaluate("""() => {
                  const row = document.getElementById('brow');
                  const main = document.getElementById('bmain');
                  const host = document.getElementById('bhost');
                  const inner = document.getElementById('binner');
                  const dock = document.getElementById('bdock');
                  const hero = document.getElementById('dhero');
                  const noproj = document.getElementById('dnoproj');
                  const dcomp = document.getElementById('dcomp');
                  const surf = inner.querySelector('[data-slot="composer-banner"]');
                  return {
                    gap: main.getBoundingClientRect().top - row.getBoundingClientRect().bottom,
                    dockMb: getComputedStyle(dock).marginBottom,
                    innerMb: getComputedStyle(inner).marginBottom,
                    afterH: getComputedStyle(surf, '::after').height,
                    hostBg: getComputedStyle(host).backgroundColor,
                    heroDisplay: getComputedStyle(hero).display,
                    noprojVisible: getComputedStyle(noproj).display !== 'none' && noproj.getBoundingClientRect().height > 0,
                    dcompTop: dcomp.getBoundingClientRect().top,
                  };
                }""")
                assert rd["gap"] >= 4, f"Real T3 banner clipped behind composer: {rd}"
                assert rd["dockMb"] == "6px" and rd["innerMb"] == "0px" and rd["afterH"] == "0px", f"Banner tuck not cancelled: {rd}"
                assert rd["hostBg"] in ("rgba(0, 0, 0, 0)", "transparent"), f"Outer composer-host must not paint side shelf: {rd}"
                assert rd["heroDisplay"] == "none" and rd["noprojVisible"], f"Draft hero/noproj visibility wrong: {rd}"
                assert rd["dcompTop"] > 520, f"Empty-draft composer did not dock near bottom: {rd}"
                # Dual-banner check: adding a sibling native banner below Prism Guard keeps outer dock flush (-17px) & inner gap 6px
                dual = real_dom_page.evaluate("""() => {
                  const sib = document.getElementById('bsibling');
                  sib.setAttribute('data-slot', 'composer-banner-attachment');
                  const inner = document.getElementById('binner');
                  const dock = document.getElementById('bdock');
                  return { dockMb: getComputedStyle(dock).marginBottom, innerMb: getComputedStyle(inner).marginBottom };
                }""")
                assert dual["dockMb"] == "-17px" and dual["innerMb"] == "6px", f"Dual-banner CSS tuck wrong: {dual}"
            finally:
                real_dom_page.close()

            # v0.22.0 reading upgrades E2E: code line-number gutter (excluded from copy), wide-table scroll wrapper, outline (>=3 headings) & Alt+Shift+F find
            page.evaluate("""() => {
              const shell = document.querySelector('.mock-shell');
              const box = document.createElement('div');
              box.id = 'v22-e2e-box';
              box.innerHTML = `
                <div class="chat-markdown" id="v22-md">
                  <h1>概览标题一</h1><h2>小节标题二</h2><h3>细节标题三</h3>
                  <div style="width:200px;overflow-x:auto;" id="v22-tbl-wrap"><table style="width:420px;"><tr><td>AlphaSymbol</td><td>Beta</td></tr></table></div>
                </div>
                <div class="mock-codeblock" id="v22-code"><pre>const a = 1;\nconst b = 2;\nconst c = 3;\nconst d = 4;\nconst e = 5;\nconst f = 6;\nconst alphaCode = a + b;</pre></div>`;
              shell.appendChild(box);
            }""")
            page.wait_for_function("() => Boolean(document.querySelector('#v22-code [data-t3p-code-gutter=\"1\"]')) && Boolean(document.querySelector('[data-t3p-outline-pill=\"1\"]'))", timeout=4000)
            v22_tbl = page.locator("#v22-tbl-wrap").get_attribute("data-t3p-table-scroll")
            assert v22_tbl == "1", f"Wide table must be marked data-t3p-table-scroll=1, got {v22_tbl}"
            page.keyboard.press("Alt+Shift+F")
            page.wait_for_selector('[data-t3p-findbar="1"]:not([hidden])', timeout=3000)
            page.fill('[data-t3p-find-input="1"]', "alpha")
            page.wait_for_timeout(160)
            cnt_all = page.locator('[data-t3p-find-count="1"]').inner_text()
            assert cnt_all.startswith("1/2"), f"Expected 1/2 matches across table+code, got {cnt_all}"
            page.click('[data-t3p-find-code="1"]')
            page.wait_for_timeout(100)
            cnt_code = page.locator('[data-t3p-find-count="1"]').inner_text()
            assert cnt_code == "1/1", f"Expected 1/1 match in code-only mode, got {cnt_code}"
            page.locator('[data-t3p-find-input="1"]').press("Escape")
            page.wait_for_timeout(80)
            assert not page.locator('[data-t3p-findbar="1"]').is_visible()
            page.evaluate("() => document.getElementById('v22-e2e-box')?.remove()")

            assert page.locator('[role="tabpanel"]').count() >= 1 or page.locator('[data-t3p-header-trigger="1"]').count() >= 1
            assert not console_errors, f"Console errors: {console_errors}"
            print(f"ALL_PRISM_UI_E2E_OK v={REPO_VERSION}")
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

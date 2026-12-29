"""Playwright headless Chromium E2E & 2x screenshot suite for T3 Prism v0.1.0."""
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
<title>T3 Prism Harness</title>
<style>
  :root {
    --background: #f8fafc;
    --card: #ffffff;
    --popover: #ffffff;
    --muted: rgba(15, 23, 42, 0.045);
    --foreground: #0f172a;
    --muted-foreground: #64748b;
    --border: rgba(15, 23, 42, 0.11);
  }
  .dark {
    --background: #0d1117;
    --card: #141922;
    --popover: #161b24;
    --muted: rgba(255, 255, 255, 0.06);
    --foreground: #f1f5f9;
    --muted-foreground: #94a3b8;
    --border: rgba(255, 255, 255, 0.11);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0;
    min-height: 100vh;
    background: var(--background);
    color: var(--foreground);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
    padding-bottom: 42px;
  }
  .mock-shell {
    width: min(760px, calc(100vw - 24px));
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .mock-msg {
    align-self: flex-end;
    max-width: 72%;
    padding: 10px 14px;
    border-radius: 14px;
    background: var(--card);
    border: 1px solid var(--border);
    font-size: 13px;
    line-height: 1.5;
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
  .mock-left {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--muted-foreground);
  }
  .mock-chip {
    padding: 3px 8px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--muted);
    font-size: 11.5px;
    color: var(--foreground);
  }
  .mock-right {
    display: flex;
    align-items: center;
    gap: 6px;
  }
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
  .vial-strip {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    justify-content: flex-end;
    align-items: center;
    padding: 8px 12px;
    border-radius: 12px;
    background: var(--card);
    border: 1px solid var(--border);
    font-size: 11.5px;
    color: var(--muted-foreground);
  }
</style>
</head>
<body>
  <div class="mock-shell">
    <div id="scenario-note" class="mock-msg">已接入物理流体上下文瓶 — 悬停查看 Token 构成，点击执行安全压缩 / 交接 / 打开工具箱</div>
    <div id="states-preview" class="vial-strip" style="display:none"></div>
    <div class="mock-composer">
      <textarea id="composer-input" class="mock-textarea" placeholder="给当前会话发消息…">帮我把这次上下文瓶的浅水波浪和草稿备份逻辑验证完</textarea>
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
    // Tiny React-compatible runtime sufficient for deterministic E2E testing of T3 Prism.
    (function () {
      const FRAG = Symbol("Fragment");
      let activeComp = null;
      let renderScheduled = false;
      const rootStates = new Map();
      let visitedCompKeys = new Set();

      const SVG_TAGS = new Set(["svg", "polygon", "line", "path", "circle", "rect", "g"]);
      const ATTR_MAP = {
        strokeWidth: "stroke-width",
        strokeLinecap: "stroke-linecap",
        strokeLinejoin: "stroke-linejoin",
        strokeOpacity: "stroke-opacity",
        strokeDasharray: "stroke-dasharray",
        fillOpacity: "fill-opacity",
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
        // Remove stale attributes/listeners/styles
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
            if (!hasNext) {
              if (isSvg) el.removeAttribute("class");
              else el.className = "";
            }
          } else if (k === "style" && oldV && typeof oldV === "object") {
            const nextStyle = nextProps.style || {};
            for (const sk of Object.keys(oldV)) {
              if (!Object.prototype.hasOwnProperty.call(nextStyle, sk) || nextStyle[sk] == null) {
                if (sk.startsWith("--")) el.style.removeProperty(sk);
                else el.style[sk] = "";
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
        // Apply new/updated props
        for (const [k, v] of Object.entries(nextProps)) {
          if (k === "key" || k === "children" || v === undefined || v === null || v === false) continue;
          if (k === "ref") {
            if (typeof v === "function") v(el);
            else if (v && typeof v === "object") v.current = el;
          } else if (k === "className") {
            const s = String(v);
            if (isSvg) { if (el.getAttribute("class") !== s) el.setAttribute("class", s); }
            else if (el.className !== s) el.className = s;
          } else if (k === "style" && typeof v === "object") {
            for (const [sk, sv] of Object.entries(v)) {
              if (sv !== undefined && sv !== null) {
                if (sk.startsWith("--")) el.style.setProperty(sk, String(sv));
                else el.style[sk] = sv;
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
          if (!cur) {
            parent.appendChild(createDomFromSpec(spec));
            continue;
          }
          if (spec.kind === "text") {
            if (cur.nodeType === 3) {
              if (cur.nodeValue !== spec.text) cur.nodeValue = spec.text;
            } else {
              parent.replaceChild(document.createTextNode(spec.text), cur);
            }
            continue;
          }
          const tag = spec.vnode.type;
          const isSvg = SVG_TAGS.has(tag);
          const sameTag = cur.nodeType === 1 && cur.localName === tag.toLowerCase() && (isSvg ? cur.namespaceURI === "http://www.w3.org/2000/svg" : cur.namespaceURI !== "http://www.w3.org/2000/svg");
          if (!sameTag) {
            parent.replaceChild(createDomFromSpec(spec), cur);
            continue;
          }
          applyProps(cur, spec.vnode.props || {}, isSvg);
          const kids = [];
          spec.vnode.children.forEach((c, j) => expandToNodes(c, spec.keyPath + "/" + j + (c && c.props && c.props.key != null ? "@" + c.props.key : ""), kids));
          patchChildren(cur, kids);
        }
        while (parent.childNodes.length > len) {
          parent.removeChild(parent.lastChild);
        }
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
            if (!Object.is(slot.val, val)) {
              slot.val = val;
              scheduleRender();
            }
          };
          return [slot.val, setState];
        },
        useMemo(fn, deps) {
          const c = activeComp;
          const idx = c.idx++;
          const prev = c.inst.hooks[idx];
          if (!prev || !depsEqual(prev.deps, deps)) {
            c.inst.hooks[idx] = { deps, val: fn() };
          }
          return c.inst.hooks[idx].val;
        },
        useCallback(fn, deps) {
          return React.useMemo(() => fn, deps);
        },
        useEffect(fn, deps) {
          const c = activeComp;
          const idx = c.idx++;
          const prev = c.inst.hooks[idx];
          if (!prev || !deps || !depsEqual(prev.deps, deps)) {
            pendingEffects.push({ inst: c.inst, idx, fn, deps });
          }
        },
      };

      const slots = { "chat.overlay": [], "composer.toolbar": [], app: [] };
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
        working: true,
        compacting: false,
        awaiting: null,
        error: null,
        context: {
          usedTokens: 132000,
          maxTokens: 200000,
          autoCompactThreshold: 170000,
          inputTokens: 118000,
          cachedInputTokens: 78000,
          outputTokens: 14000,
        },
      };

      window.__t3pOpened = null;
      const mockThreads = [
        { environmentId: "local", threadId: "th-2", projectId: "proj-1", title: "Review release notes before tag", status: "waiting", awaiting: true, model: "gpt-5", updatedAt: "2026-12-29T14:55:00Z" },
        { environmentId: "local", threadId: "th-1", projectId: "proj-1", title: "T3 Prism fluid vial polish", status: "running", working: true, model: "gemini-4-neon", updatedAt: "2026-12-29T14:58:00Z" },
        { environmentId: "local", threadId: "th-3", projectId: "proj-2", title: "Idle documentation cleanup", status: "idle", model: "deepseek-v4.1-flash", updatedAt: "2026-12-29T12:00:00Z" },
      ];
      const mockProjects = [
        { environmentId: "local", projectId: "proj-1", title: "T3 Workspace" },
        { environmentId: "local", projectId: "proj-2", title: "Docs" },
      ];
      const mockSnapshot = {
        checkedAt: "2026-12-29T15:00:00.000Z",
        platform: "win32",
        skills: { agents: { count: 3, names: ["ui-polish", "token-saver", "sqlite-readonly"] }, dsh: { count: 1, names: ["t3-dsh-bridge"] }, total: 4 },
        workflows: { count: 2, files: ["daily-audit.ts", "release-check.ts"] },
        mcp: { count: 2, enabledCount: 2, servers: [{ name: "context7", enabled: true }, { name: "sqlite_readonly", enabled: true }] },
        repos: [
          { name: "t3code-prism", root: "/w/t3code-prism", branch: "main", dirtyCount: 0, untrackedCount: 0, ahead: 1, behind: 0, ok: true },
          { name: "dsh-ui-claude", root: "/w/dsh-ui-claude", branch: "main", dirtyCount: 2, untrackedCount: 1, ahead: 0, behind: 0, ok: true },
        ],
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
        },
        commands: {
          register(cmd) { commands[cmd.id] = cmd; },
        },
        settings(Comp) { settingsComp = Comp; },
        storage: {
          get: (k, fb) => (store.has(k) ? store.get(k) : fb),
          set: (k, v) => {
            store.set(k, v);
            (storeSubs.get(k) || []).forEach((fn) => fn(v));
            return Promise.resolve();
          },
          subscribe: (k, fn) => {
            if (!storeSubs.has(k)) storeSubs.set(k, []);
            storeSubs.get(k).push(fn);
            return () => {};
          },
        },
        composer: {
          getText: () => document.getElementById("composer-input").value,
          setText: (t) => { document.getElementById("composer-input").value = String(t); return true; },
          insert: (t) => {
            const el = document.getElementById("composer-input");
            el.value = el.value ? el.value + "\n" + String(t) : String(t);
            return true;
          },
          focus: () => document.getElementById("composer-input").focus(),
        },
        agent: {
          useThreads: () => mockThreads,
          useProjects: () => mockProjects,
          open: (ref) => { window.__t3pOpened = ref; },
        },
        server: {
          call: async (name) => (name === "ping" ? { ok: true, version: "0.1.0", platform: "win32" } : mockSnapshot),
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
        mountSlot("slot-toolbar", slots["composer.toolbar"], {});
        mountSlot("slot-app", slots.app, {});
        if (settingsComp && document.getElementById("slot-settings").style.display !== "none") {
          mountSlot("slot-settings", [settingsComp], {});
        }
        for (const [k, inst] of [...rootStates.entries()]) {
          if (!visitedCompKeys.has(k)) {
            for (const hk of inst.hooks) {
              if (hk && typeof hk.cleanup === "function") {
                try { hk.cleanup(); } catch {}
              }
            }
            rootStates.delete(k);
          }
        }
        const runList = pendingEffects.splice(0);
        for (const ef of runList) {
          const prev = ef.inst.hooks[ef.idx];
          if (prev && typeof prev.cleanup === "function") {
            try { prev.cleanup(); } catch {}
          }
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
        flush: flushRender,
        store,
      };
    })();
  </script>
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

    console_errors: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            ctx = browser.new_context(viewport={"width": 980, "height": 680}, device_scale_factor=2)
            page = ctx.new_page()
            page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
            page.on("pageerror", lambda e: console_errors.append(str(e)))
            page.route("http://127.0.0.1:49997/**", lambda r: r.fulfill(status=200, content_type="text/html; charset=utf-8", body=HARNESS_HTML))
            page.goto("http://127.0.0.1:49997/")
            page.add_style_tag(content=css_txt)
            page.evaluate("(code) => new Function('host', \"'use strict';\\n\" + code)(window.__t3pTest.host)", web_js)
            page.wait_for_timeout(120)
            page.evaluate("() => window.__t3pTest.flush()")
            page.wait_for_timeout(80)

            # 1. Verify Canvas renders real non-empty pixels
            canvas_px = page.evaluate("""() => {
              const c = document.querySelector('[data-t3p-vial-canvas="mini"]');
              if (!c) return 0;
              const ctx = c.getContext('2d');
              const d = ctx.getImageData(0, 0, c.width, c.height).data;
              let nonZero = 0;
              for (let i = 3; i < d.length; i += 4) if (d[i] > 10) nonZero++;
              return nonZero;
            }""")
            assert canvas_px > 50, f"Expected visible vial canvas pixels, got {canvas_px}"

            # 2. Seed a couple more context samples so sparkline & avgTurnDelta are real
            page.evaluate("""() => {
              const t = window.__t3pTest;
              t.setChat({ context: { usedTokens: 96000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 86000, cachedInputTokens: 54000, outputTokens: 10000 } });
              t.flush();
              t.setChat({ context: { usedTokens: 114000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 102000, cachedInputTokens: 68000, outputTokens: 12000 } });
              t.flush();
              t.setChat({ context: { usedTokens: 132000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 118000, cachedInputTokens: 78000, outputTokens: 14000 } });
              t.flush();
            }""")
            page.wait_for_timeout(180)

            # Check computed font is not Arial fallback
            font_fam = page.evaluate("() => getComputedStyle(document.querySelector('[data-t3p-vial-trigger]')).fontFamily")
            assert font_fam.lower().strip() != "arial", f"Unexpected Arial fallback: {font_fam}"

            # 3. Hover HUD appears & stays inside viewport
            page.hover('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(120)
            hud_box = page.locator('[data-t3p-hud="1"]').bounding_box()
            assert hud_box and hud_box["x"] >= 0 and hud_box["y"] >= 0 and hud_box["x"] + hud_box["width"] <= 980
            page.mouse.move(10, 10)
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-hud="1"]').count() == 0, "Hover HUD must close on mouse leave"

            # 4. Click Governance Popover + light screenshot
            page.click('[data-t3p-vial-trigger="1"]')
            page.wait_for_timeout(260)
            pop_box = page.locator('[data-t3p-popover="1"]').bounding_box()
            assert pop_box and pop_box["x"] >= 0 and pop_box["y"] >= 0 and pop_box["x"] + pop_box["width"] <= 980
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "vial-light.png"))

            # Dark vial popover screenshot
            page.evaluate("() => window.__t3pTest.setDark(true)")
            page.wait_for_timeout(180)
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "vial-dark.png"))
            page.evaluate("() => window.__t3pTest.setDark(false)")

            # 5. Draft-safe /compact backup
            page.click('[data-t3p-action="compact"]')
            page.wait_for_timeout(120)
            assert page.locator("#composer-input").input_value() == "/compact"
            toast_txt = page.locator('[data-t3p-toast="1"]').inner_text()
            assert "备份" in toast_txt, f"Expected draft backup toast, got: {toast_txt}"

            # 6. Open Toolbox (via command, simulating Mod+Alt+P)
            page.evaluate("() => window.__t3pTest.commands['open-toolbox'].run()")
            page.wait_for_timeout(220)
            assert page.locator('[data-t3p-toolbox="1"]').is_visible()
            assert page.locator('[data-t3p-tab-view="context"]').is_visible()
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "toolbox-light.png"))
            page.evaluate("() => window.__t3pTest.setDark(true)")
            page.wait_for_timeout(160)
            if do_shots:
                page.screenshot(path=str(SHOT_DIR / "toolbox-dark.png"))
            page.evaluate("() => window.__t3pTest.setDark(false)")

            # Check Snippets, Threads, Radar tabs
            for tab_id in ("snippets", "threads", "radar"):
                page.click(f'[data-t3p-tab="{tab_id}"]')
                page.wait_for_timeout(140)
                assert page.locator(f'[data-t3p-tab-view="{tab_id}"]').is_visible()

            radar_txt = page.locator('[data-t3p-tab-view="radar"]').inner_text()
            assert "context7" in radar_txt and "t3code-prism" in radar_txt

            # 7. Module disable + 6s Undo toast
            page.click('[data-t3p-mod-btn="1"]')
            page.wait_for_timeout(80)
            page.click('[data-t3p-mod-toggle="vial"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-vial-trigger="1"]').count() == 0
            assert page.locator('[data-t3p-undo="vial"]').is_visible()
            page.click('[data-t3p-undo="vial"]')
            page.wait_for_timeout(100)
            assert page.locator('[data-t3p-vial-trigger="1"]').count() == 1

            # 8. English mode ZERO CJK leak across Toolbox tabs & Vial HUD
            page.evaluate("() => window.__t3pTest.setLang('en')")
            page.wait_for_timeout(120)
            for tab_id in ("context", "snippets", "threads", "radar"):
                page.click(f'[data-t3p-tab="{tab_id}"]')
                page.wait_for_timeout(120)
                txt = page.locator('[data-t3p-tab-view="' + tab_id + '"]').inner_text()
                # Ignore mock composer text / mock thread titles (already English) & mock draft text
                if tab_id == "context":
                    # Check hero + stat grid + headers (skip user-written Chinese draft preview in vault)
                    txt = page.locator('.t3p-ctx-hero').inner_text() + " " + page.locator('.t3p-metrics-grid').inner_text()
                leaks = CJK_RE.findall(txt)
                assert not leaks, f"CJK leak in English {tab_id}: {txt[:200]}"
            modal_chrome = page.locator(".t3p-modal-head").inner_text() + " " + page.locator(".t3p-modal-foot").inner_text()
            assert not CJK_RE.findall(modal_chrome), f"CJK leak in English modal chrome: {modal_chrome}"

            # 9. Overflow check (desktop & narrow)
            overflow_desktop = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1")
            assert not overflow_desktop, "Horizontal overflow on desktop"
            page.set_viewport_size({"width": 390, "height": 740})
            page.wait_for_timeout(120)
            overflow_mobile = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth + 1")
            assert not overflow_mobile, "Horizontal overflow on narrow viewport"

            # 10. Null / empty context graceful standby
            page.keyboard.press("Escape")
            page.wait_for_timeout(80)
            page.evaluate("() => window.__t3pTest.setChat({ context: null, working: false, compacting: false })")
            page.wait_for_timeout(120)
            assert page.locator('[data-t3p-vial-trigger="1"]').inner_text().strip() == "—"

            # 11. Zero console errors
            assert not console_errors, f"Console errors: {console_errors}"
            print("ALL_PRISM_UI_E2E_OK")
        finally:
            browser.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

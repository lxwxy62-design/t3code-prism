// T3 Prism v0.15.0 — Clean-room MIT micro-enhancements & atmospheric canvas backdrop controller.
// Interactive optical prism border engine, smooth caret, 5-step CSS.highlights ink feathering,
// live stream TTFT/TPS meter, smart Turn Bar, selection mini-bar, focus guard & sticky code folding.

const T3P_EDITOR_SEL = '[data-testid="composer-editor"], .composer-tiptap, .mock-textarea, [data-chat-composer-main-surface="true"] [contenteditable="true"]';
const T3P_CONV_SEL = '[data-workspace-area="conversation"], .messages-timeline-scroll, .mock-shell';
const T3P_USER_TURN_SEL = '[data-message-role="user"], .mock-user-msg';
const T3P_ASSIST_SEL = '.chat-markdown, .mock-assistant-text';
const T3P_MSG_SEL = '[data-message-role], .chat-markdown, [data-user-message-bubble], .mock-msg, .mock-assistant-text';
const T3P_CODE_SEL = '.chat-markdown-codeblock, .mock-codeblock';

function t3pFindEditor() {
  return document.querySelector(T3P_EDITOR_SEL);
}

// ---------- V6-a: Smooth Damped Optical Typing Caret ----------
function t3pCreateSmoothCaret(options) {
  const el = document.createElement("div");
  el.className = "t3p-caret";
  el.setAttribute("data-t3p-smooth-caret", "1");
  el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);

  let raf = 0;
  let pendingRaf = 0;
  let sleepTimer = 0;
  let disposed = false;
  let visible = false;
  let curX = 0;
  let curY = 0;
  let tgtX = 0;
  let tgtY = 0;
  let tgtH = 18;
  let accent = "cobalt";
  let sensitivity = "normal";
  let activeCaretEl = null;

  const clearCaretAttr = (target) => {
    const node = target || activeCaretEl;
    if (node && node.removeAttribute) node.removeAttribute("data-t3p-caret-active");
    if (!target || target === activeCaretEl) activeCaretEl = null;
  };

  const hide = () => {
    visible = false;
    el.style.opacity = "0";
    if (sleepTimer) {
      window.clearTimeout(sleepTimer);
      sleepTimer = 0;
    }
    clearCaretAttr();
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (pendingRaf) {
      window.cancelAnimationFrame(pendingRaf);
      pendingRaf = 0;
    }
  };

  const measureTextarea = (ta) => {
    const pos = typeof ta.selectionStart === "number" ? ta.selectionStart : ta.value.length;
    const cs = window.getComputedStyle(ta);
    const mirror = document.createElement("div");
    for (const k of [
      "fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight",
      "textTransform", "wordSpacing", "textIndent", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
      "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing", "whiteSpace",
    ]) {
      mirror.style[k] = cs[k];
    }
    mirror.style.position = "fixed";
    mirror.style.left = "-9999px";
    mirror.style.top = "0";
    mirror.style.visibility = "hidden";
    mirror.style.whiteSpace = "pre-wrap";
    mirror.style.overflowWrap = "break-word";
    mirror.style.width = ta.clientWidth + "px";
    mirror.textContent = ta.value.slice(0, pos);
    const mark = document.createElement("span");
    mark.textContent = ta.value.slice(pos, pos + 1) || ".";
    mirror.appendChild(mark);
    document.body.appendChild(mirror);
    const rTa = ta.getBoundingClientRect();
    const rM = mark.getBoundingClientRect();
    const rBase = mirror.getBoundingClientRect();
    document.body.removeChild(mirror);
    const lh = parseFloat(cs.lineHeight) || Math.round((parseFloat(cs.fontSize) || 14) * 1.4);
    return {
      x: rTa.left + (rM.left - rBase.left) - ta.scrollLeft,
      y: rTa.top + (rM.top - rBase.top) - ta.scrollTop,
      h: Math.max(12, Math.min(26, lh)),
    };
  };

  const measureCaret = () => {
    const active = document.activeElement;
    if (!active || !active.matches || !active.matches(T3P_EDITOR_SEL)) return null;
    if (active.tagName === "TEXTAREA" || active.tagName === "INPUT") return measureTextarea(active);
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(true);
    const rects = range.getClientRects();
    if (rects && rects.length) {
      const r = rects[0];
      return { x: r.left, y: r.top, h: Math.max(12, Math.min(28, r.height || 18)) };
    }
    const r2 = active.getBoundingClientRect();
    return { x: r2.left + 8, y: r2.top + 8, h: 18 };
  };

  const tick = () => {
    raf = 0;
    if (disposed || !visible || sensitivity === "static") return;
    const k = sensitivity === "soft" ? 0.22 : 0.34;
    curX += (tgtX - curX) * k;
    curY += (tgtY - curY) * k;
    el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
    el.style.height = tgtH.toFixed(1) + "px";
    if (Math.hypot(tgtX - curX, tgtY - curY) > 0.35) {
      raf = window.requestAnimationFrame(tick);
    }
  };

  const update = () => {
    if (disposed || document.hidden || sensitivity === "static") {
      hide();
      return;
    }
    const m = measureCaret();
    if (!m) {
      hide();
      return;
    }
    tgtX = m.x;
    tgtY = m.y;
    tgtH = m.h;
    el.setAttribute("data-tone", accent);
    if (!visible) {
      curX = tgtX;
      curY = tgtY;
      visible = true;
      el.style.transform = `translate3d(${curX.toFixed(1)}px, ${curY.toFixed(1)}px, 0)`;
      el.style.height = tgtH.toFixed(1) + "px";
    }
    el.style.opacity = "1";
    const focused = document.activeElement;
    if (activeCaretEl && activeCaretEl !== focused) clearCaretAttr(activeCaretEl);
    if (focused && focused.matches && focused.matches(T3P_EDITOR_SEL)) {
      activeCaretEl = focused;
      focused.setAttribute("data-t3p-caret-active", "1");
    }
    if (!raf) raf = window.requestAnimationFrame(tick);
    if (sleepTimer) window.clearTimeout(sleepTimer);
    sleepTimer = window.setTimeout(() => {
      if (!disposed) {
        el.style.opacity = "0";
        clearCaretAttr();
      }
      sleepTimer = 0;
    }, 650);
  };

  const onEvt = () => {
    if (disposed) return;
    if (options && typeof options.shouldRun === "function" && !options.shouldRun()) return;
    if (pendingRaf) return;
    pendingRaf = window.requestAnimationFrame(() => {
      pendingRaf = 0;
      update();
    });
  };

  document.addEventListener("input", onEvt, true);
  document.addEventListener("keyup", onEvt, true);
  document.addEventListener("click", onEvt, true);
  document.addEventListener("focusout", hide, true);

  return {
    updateState(next) {
      if (!next) return;
      if (next.accentTone) accent = next.accentTone;
      if (next.sensitivity) sensitivity = next.sensitivity;
      if (sensitivity === "static") hide();
    },
    dispose() {
      disposed = true;
      if (sleepTimer) window.clearTimeout(sleepTimer);
      hide();
      document.removeEventListener("input", onEvt, true);
      document.removeEventListener("keyup", onEvt, true);
      document.removeEventListener("click", onEvt, true);
      document.removeEventListener("focusout", hide, true);
      el.remove();
    },
  };
}

// ---------- V6-b: 5-Step Ink Streaming Feather (CSS.highlights, 0 DOM nodes) ----------
function t3pCreateStreamFeather() {
  const supported = typeof CSS !== "undefined" && Boolean(CSS.highlights) && typeof Highlight === "function";
  const names = ["t3p-ink-0", "t3p-ink-1", "t3p-ink-2", "t3p-ink-3", "t3p-ink-4"];
  let active = []; // { range, born }
  let mo = null;
  let timer = 0;
  let working = false;
  let disposed = false;

  const clearAll = () => {
    active = [];
    if (supported) {
      for (const n of names) {
        try { CSS.highlights.delete(n); } catch {}
      }
    }
    if (timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  const stepHighlights = () => {
    if (!supported || disposed) return;
    const now = performance.now();
    const buckets = names.map(() => []);
    const next = [];
    for (const item of active) {
      const age = now - item.born;
      if (age >= 320) continue;
      const idx = Math.min(4, Math.max(0, Math.floor((age / 320) * 5)));
      buckets[idx].push(item.range);
      next.push(item);
    }
    active = next;
    for (let i = 0; i < 5; i += 1) {
      try {
        if (buckets[i].length) CSS.highlights.set(names[i], new Highlight(...buckets[i]));
        else CSS.highlights.delete(names[i]);
      } catch {}
    }
    if (!active.length && timer) {
      window.clearInterval(timer);
      timer = 0;
    }
  };

  const pushNodeRange = (node) => {
    if (!supported || !working || disposed || !node || node.nodeType !== 3) return;
    const len = node.nodeValue ? node.nodeValue.length : 0;
    if (len < 2) return;
    const r = document.createRange();
    try {
      r.setStart(node, Math.max(0, len - 24));
      r.setEnd(node, len);
      active.push({ range: r, born: performance.now() });
      if (active.length > 36) active.shift();
      if (!timer) timer = window.setInterval(stepHighlights, 64);
    } catch {}
  };

  const ensureObserver = () => {
    if (!supported || mo || typeof MutationObserver !== "function") return;
    mo = new MutationObserver((recs) => {
      if (!working || disposed) return;
      for (const rec of recs) {
        if (rec.type === "characterData") {
          const par = rec.target && rec.target.parentElement;
          if (par && par.closest && par.closest(T3P_ASSIST_SEL)) pushNodeRange(rec.target);
        } else if (rec.type === "childList" && rec.addedNodes) {
          for (const n of rec.addedNodes) {
            if (n.nodeType === 3) {
              const par = n.parentElement;
              if (par && par.closest && par.closest(T3P_ASSIST_SEL)) pushNodeRange(n);
            } else if (n.nodeType === 1 && n.closest && n.closest(T3P_ASSIST_SEL) && n.lastChild && n.lastChild.nodeType === 3) {
              pushNodeRange(n.lastChild);
            }
          }
        }
      }
    });
    const hostArea = document.querySelector(T3P_CONV_SEL) || document.body;
    mo.observe(hostArea, { childList: true, characterData: true, subtree: true });
  };

  return {
    updateState(next) {
      const nextWork = Boolean(next && next.working && next.sensitivity !== "static");
      if (nextWork === working) return;
      working = nextWork;
      if (working) ensureObserver();
      else {
        clearAll();
        if (mo) {
          mo.disconnect();
          mo = null;
        }
      }
    },
    dispose() {
      disposed = true;
      working = false;
      clearAll();
      if (mo) {
        mo.disconnect();
        mo = null;
      }
    },
  };
}

// ---------- F2: Floating Right-Edge Turn Navigation Rail ----------
function t3pCreateTurnBar(options) {
  const nav = document.createElement("nav");
  nav.className = "t3p-turnbar";
  nav.setAttribute("data-t3p-turnbar", "1");
  nav.setAttribute("aria-label", "Conversation turns");
  nav.hidden = true;
  document.body.appendChild(nav);

  let disposed = false;
  let mo = null;
  let ro = null;
  let timer = 0;
  let nodes = [];
  let activeIdx = -1;
  let dockOffsetPx = 12;
  let hiddenByOverlay = false;

  const updateOffset = () => {
    let rightPx = Math.max(10, dockOffsetPx);
    const vw = window.innerWidth || document.documentElement.clientWidth || 0;
    if (vw > 0) {
      const conv = document.querySelector(T3P_CONV_SEL);
      if (conv && conv.getBoundingClientRect) {
        const cr = conv.getBoundingClientRect();
        if (cr.width > 120 && cr.right > 0 && cr.right <= vw + 2) {
          const convGap = Math.round(vw - cr.right) + 10;
          rightPx = Math.max(rightPx, convGap);
        }
      }
      const panels = document.querySelectorAll('[data-thread-details-card], [data-t3x-quota-slot="details"]');
      for (const panel of panels) {
        if (!panel || !panel.getBoundingClientRect) continue;
        const rr = panel.getBoundingClientRect();
        if (rr.width > 40 && rr.height > 40 && rr.right >= vw - 48 && rr.left > vw * 0.45) {
          const cardGap = Math.round(vw - rr.left) + 10;
          rightPx = Math.max(rightPx, cardGap);
        }
      }
      rightPx = Math.min(rightPx, Math.max(10, vw - 40));
    }
    nav.style.right = rightPx + "px";
  };

  const renderTicks = () => {
    if (disposed) return;
    if (hiddenByOverlay) {
      nav.hidden = true;
      return;
    }
    const scope = document.querySelector(T3P_CONV_SEL) || document;
    nodes = Array.from(scope.querySelectorAll(T3P_USER_TURN_SEL)).filter(
      (n) => n.offsetParent !== null && !n.closest(".t3p-dock, .t3p-modal, .t3p-popover")
    );
    if (nodes.length < 2) {
      nav.hidden = true;
      nav.innerHTML = "";
      return;
    }
    nav.hidden = false;
    updateOffset();
    const midY = window.innerHeight * 0.42;
    let bestIdx = 0;
    let bestDist = Infinity;
    nodes.forEach((n, i) => {
      const r = n.getBoundingClientRect();
      const d = Math.abs(r.top - midY);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    activeIdx = bestIdx;

    nav.innerHTML = "";
    const tr = (options && options.tr) || ((zh) => zh);
    nodes.slice(0, 28).forEach((n, i) => {
      const txt = String(n.textContent || "").replace(/\s+/g, " ").trim().slice(0, 38) || tr(`第 ${i + 1} 轮`, `Turn ${i + 1}`);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "t3p-turn-tick" + (i === activeIdx ? " is-active" : "");
      btn.setAttribute("data-t3p-turn-idx", String(i));
      btn.setAttribute("aria-label", `#${i + 1} ${txt}`);
      const tip = document.createElement("span");
      tip.className = "t3p-turn-tip";
      tip.textContent = `#${i + 1} · ${txt}`;
      btn.appendChild(tip);
      btn.addEventListener("click", () => {
        try {
          n.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch {
          n.scrollIntoView();
        }
        activeIdx = i;
        nav.querySelectorAll(".t3p-turn-tick").forEach((b, j) => b.classList.toggle("is-active", j === i));
      });
      nav.appendChild(btn);
    });
  };

  const schedule = () => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      renderTicks();
    }, 180);
  };

  if (typeof MutationObserver === "function") {
    mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
  }
  if (typeof ResizeObserver === "function") {
    ro = new ResizeObserver(schedule);
    ro.observe(document.body);
    const convInit = document.querySelector(T3P_CONV_SEL);
    if (convInit) ro.observe(convInit);
  }
  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  renderTicks();

  return {
    updateState(next) {
      if (next && typeof next.accentTone === "string") {
        nav.setAttribute("data-t3p-tone", next.accentTone);
      }
      if (next && typeof next.dockOffsetPx === "number") {
        dockOffsetPx = next.dockOffsetPx;
        updateOffset();
      }
      if (next && typeof next.hiddenByOverlay === "boolean") {
        hiddenByOverlay = next.hiddenByOverlay;
        if (hiddenByOverlay) {
          nav.hidden = true;
          return;
        }
      }
      renderTicks();
    },
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      if (mo) mo.disconnect();
      if (ro) ro.disconnect();
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      nav.remove();
    },
  };
}

// ---------- F3: Selection Mini Action Bar (Ask / Save Snippet / Copy) ----------
function t3pCreateSelectionBar(options) {
  const bar = document.createElement("div");
  bar.className = "t3p-selbar";
  bar.setAttribute("data-t3p-selbar", "1");
  bar.hidden = true;
  document.body.appendChild(bar);

  let disposed = false;
  let currentText = "";

  const hide = () => {
    bar.hidden = true;
    currentText = "";
  };

  const buildButtons = () => {
    const tr = (options && options.tr) || ((zh) => zh);
    bar.innerHTML = "";
    const actions = [
      ["ask", tr("追问", "Ask"), () => options?.onAsk?.(currentText)],
      ["save", tr("存条", "Save"), () => options?.onSaveSnippet?.(currentText)],
      ["copy", tr("复制", "Copy"), () => options?.onCopy?.(currentText)],
    ];
    for (const [id, label, handler] of actions) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "t3p-sel-btn";
      btn.setAttribute("data-t3p-sel-act", id);
      btn.textContent = label;
      btn.addEventListener("mousedown", (ev) => ev.preventDefault());
      btn.addEventListener("click", () => {
        if (currentText) handler();
        hide();
        try { window.getSelection()?.removeAllRanges(); } catch {}
      });
      bar.appendChild(btn);
    }
  };

  const checkSelection = (ev) => {
    if (disposed) return;
    if (
      ev &&
      ev.target &&
      ev.target.closest &&
      ev.target.closest('[data-t3p-vial-trigger="1"], [data-t3p-quick-snip-btn="1"], [data-t3p-popover="1"], [data-t3p-quick-snips="1"], .t3p-dock, .t3p-modal')
    ) {
      hide();
      return;
    }
    if (document.querySelector('[data-t3p-popover="1"], [data-t3p-quick-snips="1"], .t3p-backdrop')) {
      hide();
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) {
      hide();
      return;
    }
    const text = String(sel.toString() || "").trim();
    if (text.length < 4) {
      hide();
      return;
    }
    const range = sel.getRangeAt(0);
    const anc = range.commonAncestorContainer;
    const el = anc && anc.nodeType === 1 ? anc : anc?.parentElement;
    if (!el || el.closest("input, textarea, [contenteditable='true'], .t3p-dock, .t3p-modal, .t3p-popover, .t3p-selbar")) {
      hide();
      return;
    }
    if (!el.closest(T3P_MSG_SEL)) {
      hide();
      return;
    }
    const rect = range.getBoundingClientRect();
    if (rect.width < 2 && rect.height < 2) {
      hide();
      return;
    }
    currentText = text.slice(0, 4000);
    buildButtons();
    bar.hidden = false;
    const bw = 152;
    const left = t3pClamp(rect.left + rect.width * 0.5 - bw * 0.5, 8, Math.max(8, window.innerWidth - bw - 8));
    const top = rect.top > 48 ? rect.top - 40 : Math.min(window.innerHeight - 44, rect.bottom + 8);
    bar.style.left = Math.round(left) + "px";
    bar.style.top = Math.round(top) + "px";
  };

  const onMouseDown = (ev) => {
    if (bar.contains(ev.target)) return;
    if (ev.target && ev.target.closest && ev.target.closest('[data-t3p-vial-trigger="1"], [data-t3p-quick-snip-btn="1"]')) {
      hide();
      return;
    }
    hide();
  };
  const onKeyDown = (ev) => {
    if (ev.key === "Escape") hide();
  };

  document.addEventListener("mouseup", checkSelection, true);
  document.addEventListener("keyup", checkSelection, true);
  document.addEventListener("mousedown", onMouseDown, true);
  document.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("scroll", hide, { capture: true, passive: true });

  return {
    updateState() {},
    dispose() {
      disposed = true;
      hide();
      document.removeEventListener("mouseup", checkSelection, true);
      document.removeEventListener("keyup", checkSelection, true);
      document.removeEventListener("mousedown", onMouseDown, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", hide, { capture: true });
      bar.remove();
    },
  };
}

// ---------- F4: Streaming Focus Guard & Debounced Draft Auto-Persist ----------
function t3pCreateFocusGuard(options) {
  let working = false;
  let userLeft = false;
  let persistTimer = 0;
  let focusTimer = 0;
  let lastEditor = null;
  let disposed = false;
  const readKey = () =>
    (options && typeof options.getThreadKey === "function" ? options.getThreadKey() : options?.threadKey) || "__global__";
  let activeThreadKey = readKey();

  const clearPersistTimer = () => {
    if (persistTimer) {
      window.clearTimeout(persistTimer);
      persistTimer = 0;
    }
  };

  const onPointerDown = (ev) => {
    const t = ev.target;
    if (t && t.matches && t.matches(T3P_EDITOR_SEL)) {
      userLeft = false;
      lastEditor = t;
    } else if (t && t.closest && t.closest('button, a, input, select, textarea, [role="dialog"], [role="menu"], .t3p-dock, .t3p-modal, .t3p-popover')) {
      userLeft = true;
    }
  };

  const onFocusIn = (ev) => {
    if (ev.target && ev.target.matches && ev.target.matches(T3P_EDITOR_SEL)) {
      userLeft = false;
      lastEditor = ev.target;
    }
  };

  const onFocusOut = (ev) => {
    if (!working || userLeft || disposed) return;
    if (!ev.target || !ev.target.matches || !ev.target.matches(T3P_EDITOR_SEL)) return;
    const editor = ev.target;
    if (focusTimer) window.clearTimeout(focusTimer);
    focusTimer = window.setTimeout(() => {
      focusTimer = 0;
      if (disposed || !working || userLeft) return;
      if (document.activeElement === document.body && editor.isConnected) {
        try { editor.focus({ preventScroll: true }); } catch {}
      }
    }, 30);
  };

  const onInput = (ev) => {
    if (disposed || !ev.target || !ev.target.matches || !ev.target.matches(T3P_EDITOR_SEL)) return;
    clearPersistTimer();
    const capturedKey = readKey();
    const el = ev.target;
    persistTimer = window.setTimeout(() => {
      persistTimer = 0;
      if (disposed || !options || typeof options.onDraftPersist !== "function") return;
      const curKey = readKey();
      if (curKey !== capturedKey || !el.isConnected) return;
      const txt = el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value : el.textContent;
      if (typeof txt === "string" && txt.trim()) options.onDraftPersist(txt, capturedKey);
    }, 700);
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);
  document.addEventListener("input", onInput, true);

  return {
    updateState(next) {
      working = Boolean(next && next.working);
      if (next && next.threadKey && next.threadKey !== activeThreadKey) {
        activeThreadKey = next.threadKey;
        clearPersistTimer();
      }
    },
    getLastEditor: () => lastEditor || t3pFindEditor(),
    dispose() {
      disposed = true;
      clearPersistTimer();
      if (focusTimer) {
        window.clearTimeout(focusTimer);
        focusTimer = 0;
      }
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("focusout", onFocusOut, true);
      document.removeEventListener("input", onInput, true);
    },
  };
}

// ---------- F5: Sticky Header & Fold Toggle for Long Code Blocks (Zero Color Override) ----------
function t3pCreateCodeFold(options) {
  let mo = null;
  let timer = 0;
  let disposed = false;
  const injected = new Set();

  const scan = () => {
    if (disposed) return;
    const tr = (options && options.tr) || ((zh) => zh);
    const blocks = document.querySelectorAll(T3P_CODE_SEL);
    for (const blk of blocks) {
      if (blk.querySelector("[data-t3p-code-bar='1']")) continue;
      const pre = blk.tagName === "PRE" ? blk : blk.querySelector("pre") || blk;
      const text = String(pre.textContent || "");
      const lineCount = text.split("\n").length;
      if (lineCount < 18) continue;

      const bar = document.createElement("div");
      bar.className = "t3p-code-bar";
      bar.setAttribute("data-t3p-code-bar", "1");

      const meta = document.createElement("span");
      meta.className = "t3p-code-meta t3p-mono";
      meta.textContent = tr(`${lineCount} 行`, `${lineCount} lines`);

      const right = document.createElement("span");
      right.className = "t3p-code-acts";

      const foldBtn = document.createElement("button");
      foldBtn.type = "button";
      foldBtn.className = "t3p-code-btn";
      foldBtn.setAttribute("data-t3p-code-fold", "1");
      foldBtn.textContent = tr("折叠", "Fold");
      foldBtn.addEventListener("click", () => {
        const folded = blk.classList.toggle("t3p-code-folded");
        foldBtn.textContent = folded ? tr("展开", "Expand") : tr("折叠", "Fold");
      });

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "t3p-code-btn";
      copyBtn.textContent = tr("复制", "Copy");
      copyBtn.addEventListener("click", () => {
        options?.onCopy?.(text);
      });

      right.appendChild(foldBtn);
      right.appendChild(copyBtn);
      bar.appendChild(meta);
      bar.appendChild(right);
      blk.insertBefore(bar, blk.firstChild);
      injected.add(bar);
    }
  };

  const schedule = () => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      scan();
    }, 450);
  };

  if (typeof MutationObserver === "function") {
    mo = new MutationObserver(schedule);
    const scope = document.querySelector(T3P_CONV_SEL) || document.body;
    mo.observe(scope, { childList: true, subtree: true });
  }
  scan();

  return {
    updateState() {
      schedule();
    },
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      if (mo) mo.disconnect();
      for (const bar of injected) {
        bar.parentElement?.classList.remove("t3p-code-folded");
        bar.remove();
      }
      injected.clear();
    },
  };
}

// ---------- V6-c: Invisible Composer Soft-Budget Token Pill (Hidden when < 120 chars) ----------
function t3pCreateDraftBadge(options) {
  const pill = document.createElement("div");
  pill.className = "t3p-draft-pill t3p-mono t3p-num";
  pill.setAttribute("data-t3p-draft-badge", "1");
  pill.setAttribute("aria-hidden", "true");
  pill.hidden = true;
  document.body.appendChild(pill);

  let disposed = false;
  let timer = 0;

  const readText = () => {
    try {
      if (options && typeof options.getText === "function") {
        const val = options.getText();
        if (typeof val === "string") return val;
      }
    } catch {}
    const ed = t3pFindEditor();
    if (!ed) return "";
    return ed.tagName === "TEXTAREA" || ed.tagName === "INPUT" ? String(ed.value || "") : String(ed.textContent || "");
  };

  const render = () => {
    if (disposed || document.hidden || document.querySelector('[data-t3p-popover="1"], [data-t3p-quick-snips="1"], .t3p-backdrop')) {
      pill.hidden = true;
      return;
    }
    const text = readText();
    if (text.trim().length < 120) {
      pill.hidden = true;
      return;
    }
    const comp =
      (options && typeof options.getComposer === "function" ? options.getComposer() : null) ||
      document.querySelector('[data-chat-composer-main-surface="true"], .mock-composer');
    if (!comp || !comp.isConnected) {
      pill.hidden = true;
      return;
    }
    const rect = comp.getBoundingClientRect();
    if (rect.width < 120 || rect.height < 40) {
      pill.hidden = true;
      return;
    }
    const tr = (options && options.tr) || ((zh) => zh);
    const { draftEstTokens } = t3pEstimateDraftTokens(text);
    let tier = "ok";
    let capLabel = "≤200";
    if (draftEstTokens > 1000) {
      tier = "danger";
      capLabel = tr("超预算", "over 1K");
    } else if (draftEstTokens > 500) {
      tier = "warn";
      capLabel = "≤1000";
    } else if (draftEstTokens > 200) {
      tier = "mid";
      capLabel = "≤500";
    }
    pill.className = `t3p-draft-pill t3p-mono t3p-num is-${tier}`;
    pill.textContent = `~${draftEstTokens} tok · ${capLabel}`;
    pill.style.left = Math.round(Math.max(rect.left + 12, rect.right - 122)) + "px";
    pill.style.top = Math.round(Math.max(8, rect.top - 10)) + "px";
    pill.hidden = false;
  };

  const schedule = () => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      render();
    }, 90);
  };

  document.addEventListener("input", schedule, true);
  document.addEventListener("focusin", schedule, true);
  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  render();

  return {
    updateState() {
      schedule();
    },
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("input", schedule, true);
      document.removeEventListener("focusin", schedule, true);
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", schedule);
      pill.remove();
    },
  };
}

// ---------- V7: Global Interactive Optical Prism Border Engine (0fps idle) ----------
const T3P_PRISM_INTERACTIVE_SEL =
  ".t3p-btn, .t3p-icon-btn, .t3p-header-trigger, .t3p-chip, .t3p-summary-pill, .t3p-seg-btn, " +
  ".t3p-snip-card, .t3p-thread-row, .t3p-repo-row, .t3p-vault-item, .t3p-stat-card, " +
  ".t3p-set-card, .t3p-swatch-tile, .t3p-qs-item, .t3p-kpi-cell, .t3p-fold-card, " +
  ".t3p-code-btn, .t3p-sel-btn";

function t3pCreatePrismBorderEngine() {
  let enabled = true;
  let sensitivity = "normal";
  let intensity = "standard";
  let disposed = false;
  let raf = 0;
  let ptrX = -9999;
  let ptrY = -9999;
  const lit = new Set();
  const pressTimers = new Map();

  const reduced = () => {
    try {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  };

  const clearEl = (el) => {
    if (!el) return;
    el.removeAttribute("data-t3p-prism-lit");
    el.style.removeProperty("--t3p-mx");
    el.style.removeProperty("--t3p-my");
    el.style.removeProperty("--t3p-prox");
  };

  const clearAll = () => {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    for (const el of lit) clearEl(el);
    lit.clear();
  };

  const scaleOf = () => {
    const s = sensitivity === "soft" ? 0.65 : 1.0;
    const i = intensity === "soft" ? 0.68 : intensity === "vivid" ? 1.28 : 1.0;
    return s * i;
  };

  const frame = () => {
    raf = 0;
    if (disposed || document.hidden || !enabled || sensitivity === "static" || reduced() || ptrX < -1000) {
      clearAll();
      return;
    }
    const maxDist = 115;
    const mult = scaleOf();
    const nextLit = new Set();
    const hasSurface = Boolean(
      document.querySelector(".t3p-popover, .t3p-dock, .t3p-modal, .t3p-quick-snips, .t3p-speed-card, .t3p-settings, .t3p-selbar, .t3p-code-bar")
    );
    const nodes = hasSurface
      ? document.querySelectorAll(T3P_PRISM_INTERACTIVE_SEL)
      : document.querySelectorAll('[data-t3p-header-trigger="1"]');

    for (let k = 0; k < nodes.length; k += 1) {
      const el = nodes[k];
      if (!el || el.hidden || el.offsetParent === null) {
        if (lit.has(el)) clearEl(el);
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 12 || r.height < 12) continue;
      const dx = ptrX < r.left ? r.left - ptrX : ptrX > r.right ? ptrX - r.right : 0;
      const dy = ptrY < r.top ? r.top - ptrY : ptrY > r.bottom ? ptrY - r.bottom : 0;
      const dist = Math.hypot(dx, dy);
      if (dist > maxDist) continue;
      const inside = dist <= 0.5;
      const prox = Math.min(1, (inside ? 1 : Math.pow(1 - dist / maxDist, 2.0)) * mult);
      if (prox <= 0.02) continue;
      el.setAttribute("data-t3p-prism-lit", "1");
      el.style.setProperty("--t3p-mx", (ptrX - r.left).toFixed(1) + "px");
      el.style.setProperty("--t3p-my", (ptrY - r.top).toFixed(1) + "px");
      el.style.setProperty("--t3p-prox", prox.toFixed(3));
      nextLit.add(el);
    }

    for (const prev of lit) {
      if (!nextLit.has(prev)) clearEl(prev);
    }
    lit.clear();
    for (const n of nextLit) lit.add(n);
  };

  const schedule = () => {
    if (disposed || raf || !enabled || sensitivity === "static" || reduced()) return;
    raf = window.requestAnimationFrame(frame);
  };

  const onMove = (ev) => {
    ptrX = ev.clientX;
    ptrY = ev.clientY;
    schedule();
  };

  const onLeave = () => {
    ptrX = -9999;
    ptrY = -9999;
    clearAll();
  };

  const onDown = (ev) => {
    if (disposed || !enabled || sensitivity === "static" || reduced()) return;
    const t = ev.target && ev.target.closest ? ev.target.closest(T3P_PRISM_INTERACTIVE_SEL) : null;
    if (!t) return;
    const r = t.getBoundingClientRect();
    t.style.setProperty("--t3p-px", (ev.clientX - r.left).toFixed(1) + "px");
    t.style.setProperty("--t3p-py", (ev.clientY - r.top).toFixed(1) + "px");
    t.setAttribute("data-t3p-prism-press", "1");
    const prevT = pressTimers.get(t);
    if (prevT) window.clearTimeout(prevT);
    const tid = window.setTimeout(() => {
      pressTimers.delete(t);
      t.removeAttribute("data-t3p-prism-press");
    }, 180);
    pressTimers.set(t, tid);
  };

  const onVis = () => {
    if (document.hidden) clearAll();
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerleave", onLeave, { passive: true });
  window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
  document.addEventListener("visibilitychange", onVis);

  return {
    updateState(next) {
      if (!next) return;
      if (typeof next.enabled === "boolean") enabled = next.enabled;
      if (next.sensitivity) sensitivity = next.sensitivity;
      if (next.intensity) intensity = next.intensity;
      if (!enabled || sensitivity === "static" || reduced()) clearAll();
      else if (ptrX > -1000) schedule();
    },
    dispose() {
      disposed = true;
      clearAll();
      for (const [el, tid] of pressTimers.entries()) {
        window.clearTimeout(tid);
        el.removeAttribute("data-t3p-prism-press");
      }
      pressTimers.clear();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}

// ---------- V8: Subtle Streaming Conversation Aura (0fps idle) ----------
function t3pCreateStreamAura(options) {
  const el = document.createElement("div");
  el.className = "t3p-stream-aura";
  el.setAttribute("data-t3p-stream-aura", "1");
  el.setAttribute("aria-hidden", "true");
  el.style.display = "none";
  document.body.appendChild(el);

  let disposed = false;
  let state = { working: false, isDark: true, accentTone: "cobalt", intensity: "standard", sensitivity: "normal" };
  const reduced = () => {
    try { return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { return false; }
  };

  const getComp = () => {
    if (options && typeof options.getComposer === "function") {
      const c = options.getComposer();
      if (c && c.isConnected) {
        const inner = c.matches?.('[data-chat-composer-main-surface="true"]')
          ? c
          : c.querySelector?.('[data-chat-composer-main-surface="true"]');
        if (inner && inner.isConnected) return inner;
        return c;
      }
    }
    return document.querySelector('[data-chat-composer-main-surface="true"], [data-slot="composer-host"], .mock-composer');
  };

  const sync = () => {
    if (disposed || document.hidden || !state.working || state.sensitivity === "static" || reduced()) {
      el.style.display = "none";
      return;
    }
    const comp = getComp();
    if (!comp || !comp.getBoundingClientRect) {
      el.style.display = "none";
      return;
    }
    const r = comp.getBoundingClientRect();
    if (r.width < 60 || r.height < 24) {
      el.style.display = "none";
      return;
    }
    el.setAttribute("data-t3p-tone", state.accentTone || "cobalt");
    el.setAttribute("data-intensity", state.intensity || "standard");
    el.style.left = Math.round(r.left) + "px";
    el.style.top = Math.round(Math.max(0, r.top - 36)) + "px";
    el.style.width = Math.round(r.width) + "px";
    el.style.display = "block";
  };

  window.addEventListener("resize", sync, { passive: true });
  window.addEventListener("scroll", sync, { capture: true, passive: true });
  document.addEventListener("visibilitychange", sync);

  return {
    updateState(next) {
      state = { ...state, ...(next || {}) };
      sync();
    },
    dispose() {
      disposed = true;
      window.removeEventListener("resize", sync);
      window.removeEventListener("scroll", sync, { capture: true });
      document.removeEventListener("visibilitychange", sync);
      el.remove();
    },
  };
}

// ---------- V9: Live DOM Stream TTFT & TPS Meter (active ONLY while working & visible) ----------
const T3P_STREAM_TEXT_SEL = '.chat-markdown, .mock-assistant-text, [data-message-role="assistant"], [data-turn-item-type="reasoning"]';
const T3P_STREAM_TOOL_SEL = '[data-turn-item-type]:not([data-turn-item-type="assistant_message"]):not([data-turn-item-type="reasoning"]), [data-tool-call], .tool-activity-row';

function t3pCreateStreamMeter(options) {
  const onTick = options && typeof options.onTick === "function" ? options.onTick : null;
  const onFinish = options && typeof options.onFinish === "function" ? options.onFinish : null;

  let mo = null;
  let raf = 0;
  let disposed = false;
  let working = false;
  let threadKey = "__global__";
  let lastLen = 0;
  let turnStartMs = 0;
  let firstChunkMs = null;
  let toolSeenBeforeText = false;
  let ttftSec = null;
  let activeStreamSec = 0;
  let lastDeltaMs = 0;
  let estTokens = 0;
  let lastEmitMs = 0;
  let pendingTailText = "";

  const measureTotalLen = () => {
    const scope = document.querySelector(T3P_CONV_SEL) || document;
    const nodes = scope.querySelectorAll(T3P_STREAM_TEXT_SEL);
    let total = 0;
    for (const el of nodes) {
      if (!el || (el.closest && el.closest(".t3p-dock, .t3p-modal, .t3p-popover"))) continue;
      // Avoid double-counting nested role="assistant" wrapping .chat-markdown
      if (el.parentElement && el.parentElement.closest && el.parentElement.closest(T3P_STREAM_TEXT_SEL)) continue;
      total += (el.textContent || "").length;
    }
    return total;
  };

  const detach = () => {
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    if (mo) {
      mo.disconnect();
      mo = null;
    }
  };

  const estimateDelta = (deltaChars, sampleText) => {
    if (deltaChars <= 0) return 0;
    if (sampleText && typeof t3pEstimateDraftTokens === "function") {
      const s = sampleText.slice(-Math.min(400, sampleText.length));
      const est = t3pEstimateDraftTokens(s);
      if (est.draftChars > 0) {
        return Math.max(1, Math.round((est.draftEstTokens / est.draftChars) * deltaChars));
      }
    }
    return Math.max(1, Math.ceil(deltaChars * 0.52));
  };

  const processChanges = () => {
    raf = 0;
    if (disposed || !working || document.hidden) {
      pendingTailText = "";
      return;
    }
    const now = Date.now();
    const curLen = measureTotalLen();
    if (curLen > lastLen) {
      const deltaChars = curLen - lastLen;
      lastLen = curLen;
      const deltaTok = estimateDelta(deltaChars, pendingTailText);
      pendingTailText = "";
      if (firstChunkMs === null && turnStartMs > 0) {
        firstChunkMs = now;
        const diff = (firstChunkMs - turnStartMs) / 1000;
        if (diff >= 0.05 && diff <= 60) ttftSec = Number(diff.toFixed(2));
      }
      if (lastDeltaMs > 0) {
        const gapSec = (now - lastDeltaMs) / 1000;
        activeStreamSec += gapSec <= 1.5 ? Math.max(0.02, gapSec) : 0.15;
      } else {
        activeStreamSec += 0.15;
      }
      lastDeltaMs = now;
      estTokens += deltaTok;
      if (onTick && now - lastEmitMs >= 250) {
        lastEmitMs = now;
        onTick({ threadKey, ttftSec, estTokens, activeStreamSec, nowMs: now });
      }
    } else {
      pendingTailText = "";
      if (curLen < lastLen) lastLen = curLen;
    }
  };

  const scheduleCheck = () => {
    if (disposed || !working || document.hidden || raf) return;
    raf = window.requestAnimationFrame(processChanges);
  };

  const attach = () => {
    detach();
    if (typeof MutationObserver !== "function" || document.hidden) return;
    const scope = document.querySelector(T3P_CONV_SEL) || document.body;
    mo = new MutationObserver((recs) => {
      if (!working || disposed || document.hidden) return;
      let hit = false;
      for (const rec of recs) {
        if (rec.type === "characterData") {
          const par = rec.target && rec.target.parentElement;
          if (par && par.closest && par.closest(T3P_STREAM_TEXT_SEL)) {
            pendingTailText = String(rec.target.nodeValue || "").slice(-240);
            hit = true;
          }
        } else if (rec.type === "childList" && rec.addedNodes) {
          for (const n of rec.addedNodes) {
            if (
              n.nodeType === 1 &&
              firstChunkMs === null &&
              !toolSeenBeforeText &&
              (n.matches?.(T3P_STREAM_TOOL_SEL) || n.querySelector?.(T3P_STREAM_TOOL_SEL))
            ) {
              toolSeenBeforeText = true;
              const diff = (Date.now() - turnStartMs) / 1000;
              if (turnStartMs > 0 && diff >= 0.05 && diff <= 30) {
                firstChunkMs = Date.now();
                ttftSec = Number(diff.toFixed(2));
              } else {
                // Sentinel: tool started after >30s — prevent later post-tool reply from inflating TTFT.
                firstChunkMs = -1;
              }
            }
            if (n.nodeType === 3 && n.parentElement?.closest?.(T3P_STREAM_TEXT_SEL)) {
              pendingTailText = String(n.nodeValue || "").slice(-240);
              hit = true;
            } else if (n.nodeType === 1 && (n.matches?.(T3P_STREAM_TEXT_SEL) || n.closest?.(T3P_STREAM_TEXT_SEL) || n.querySelector?.(T3P_STREAM_TEXT_SEL))) {
              pendingTailText = String(n.textContent || "").slice(-240);
              hit = true;
            }
          }
        }
      }
      if (hit) scheduleCheck();
    });
    mo.observe(scope, { childList: true, characterData: true, subtree: true });
  };

  const resetTurn = (nextKey) => {
    threadKey = nextKey || "__global__";
    lastLen = measureTotalLen();
    turnStartMs = Date.now();
    firstChunkMs = null;
    toolSeenBeforeText = false;
    ttftSec = null;
    activeStreamSec = 0;
    lastDeltaMs = 0;
    estTokens = 0;
    lastEmitMs = 0;
    pendingTailText = "";
  };

  const onVis = () => {
    if (document.hidden) {
      detach();
      lastDeltaMs = 0;
    } else if (working && !disposed) {
      lastLen = measureTotalLen();
      attach();
    }
  };
  document.addEventListener("visibilitychange", onVis);

  return {
    updateState(next) {
      const nextWork = Boolean(next && next.working);
      const nextKey = (next && next.threadKey) || "__global__";
      if (nextWork && (!working || nextKey !== threadKey)) {
        working = true;
        resetTurn(nextKey);
        attach();
        return;
      }
      if (!nextWork && working) {
        if (!document.hidden) processChanges();
        working = false;
        detach();
        if (onFinish && (estTokens > 0 || firstChunkMs !== null)) {
          onFinish({ threadKey, ttftSec, estTokens, activeStreamSec, nowMs: Date.now() });
        }
        return;
      }
      threadKey = nextKey;
    },
    dispose() {
      disposed = true;
      working = false;
      detach();
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}

// ---------- V15: Atmospheric Canvas Backdrop & Optional Local Wallpaper Scrim (0fps idle) ----------
const T3P_SAFE_WALLPAPER_RE = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;

function t3pCreateCanvasBackdrop() {
  let bgEl = null;
  let lastImg = "";

  const clearAttrs = () => {
    if (typeof document === "undefined" || !document.documentElement) return;
    const root = document.documentElement;
    root.removeAttribute("data-t3p-backdrop");
    root.removeAttribute("data-t3p-backdrop-intensity");
    root.removeAttribute("data-t3p-backdrop-tone");
    root.style.removeProperty("--t3p-scrim-alpha");
  };

  const removeBgEl = () => {
    if (bgEl && bgEl.parentNode) bgEl.parentNode.removeChild(bgEl);
    bgEl = null;
    lastImg = "";
  };

  const apply = (opts) => {
    if (typeof document === "undefined" || !document.documentElement) return;
    const root = document.documentElement;
    const rawBg = opts && opts.backdrop;
    const backdrop = ["paper", "aurora", "grid", "native", "wallpaper"].includes(rawBg) ? rawBg : "paper";
    const intensity = ["soft", "standard", "vivid"].includes(opts && opts.intensity) ? opts.intensity : "standard";
    const tone = opts && opts.accentTone ? String(opts.accentTone) : "cobalt";
    const rawScrim = Number(opts && opts.scrim);
    const scrim = Number.isFinite(rawScrim) ? Math.round(t3pClamp(rawScrim, 40, 95)) : 80;
    const rawData = typeof (opts && opts.wallpaperData) === "string" ? opts.wallpaperData.trim() : "";
    const validImg = rawData.length <= 1_400_000 && T3P_SAFE_WALLPAPER_RE.test(rawData) ? rawData : "";

    if (backdrop === "native") {
      clearAttrs();
      removeBgEl();
      return;
    }

    const effective = backdrop === "wallpaper" && !validImg ? "paper" : backdrop;
    root.setAttribute("data-t3p-backdrop", effective);
    root.setAttribute("data-t3p-backdrop-intensity", intensity);
    root.setAttribute("data-t3p-backdrop-tone", tone);
    root.style.setProperty("--t3p-scrim-alpha", (scrim / 100).toFixed(2));

    if (effective === "wallpaper" && validImg && document.body) {
      if (!bgEl || !bgEl.isConnected) {
        bgEl = document.createElement("div");
        bgEl.className = "t3p-canvas-bg";
        bgEl.setAttribute("data-t3p-canvas-bg", "1");
        bgEl.setAttribute("aria-hidden", "true");
        document.body.prepend(bgEl);
      }
      if (lastImg !== validImg) {
        bgEl.style.backgroundImage = `url("${validImg}")`;
        lastImg = validImg;
      }
    } else {
      removeBgEl();
    }
  };

  return {
    updateState(next) {
      apply(next || {});
    },
    dispose() {
      clearAttrs();
      removeBgEl();
    },
  };
}

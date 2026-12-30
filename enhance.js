// T3 Prism v0.7.1 — Clean-room MIT micro-enhancements (zero global theme hijacking).
// Smooth caret, 5-step CSS.highlights ink feathering, smart Turn Bar, selection mini-bar,
// streaming focus guard + debounced draft persist, sticky long-code folding & invisible soft-budget draft pill.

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

  const hide = () => {
    visible = false;
    el.style.opacity = "0";
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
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
    if (!raf) raf = window.requestAnimationFrame(tick);
    if (sleepTimer) window.clearTimeout(sleepTimer);
    sleepTimer = window.setTimeout(() => {
      if (!disposed) el.style.opacity = "0";
      sleepTimer = 0;
    }, 650);
  };

  const onEvt = () => {
    if (options && typeof options.shouldRun === "function" && !options.shouldRun()) return;
    window.requestAnimationFrame(update);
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
  let timer = 0;
  let nodes = [];
  let activeIdx = -1;
  let dockOffsetPx = 12;
  let hiddenByOverlay = false;

  const updateOffset = () => {
    nav.style.right = Math.max(10, dockOffsetPx) + "px";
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

  const checkSelection = () => {
    if (disposed) return;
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
  let lastEditor = null;
  let disposed = false;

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
    window.setTimeout(() => {
      if (disposed || !working || userLeft) return;
      if (document.activeElement === document.body && editor.isConnected) {
        try { editor.focus({ preventScroll: true }); } catch {}
      }
    }, 30);
  };

  const onInput = (ev) => {
    if (disposed || !ev.target || !ev.target.matches || !ev.target.matches(T3P_EDITOR_SEL)) return;
    if (persistTimer) window.clearTimeout(persistTimer);
    persistTimer = window.setTimeout(() => {
      persistTimer = 0;
      if (disposed || !options || typeof options.onDraftPersist !== "function") return;
      const el = ev.target;
      const txt = el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value : el.textContent;
      if (typeof txt === "string" && txt.trim()) options.onDraftPersist(txt);
    }, 700);
  };

  document.addEventListener("pointerdown", onPointerDown, true);
  document.addEventListener("focusin", onFocusIn, true);
  document.addEventListener("focusout", onFocusOut, true);
  document.addEventListener("input", onInput, true);

  return {
    updateState(next) {
      working = Boolean(next && next.working);
    },
    getLastEditor: () => lastEditor || t3pFindEditor(),
    dispose() {
      disposed = true;
      if (persistTimer) window.clearTimeout(persistTimer);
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
    }, 200);
  };

  if (typeof MutationObserver === "function") {
    mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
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
    if (disposed || document.hidden) {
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
    pill.style.left = Math.round(Math.max(8, rect.right - 122)) + "px";
    pill.style.top = Math.round(Math.max(8, rect.top - 24)) + "px";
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

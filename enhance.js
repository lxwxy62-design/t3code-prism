// T3 Prism v0.22.5 — Clean-room MIT micro-enhancements & atmospheric canvas backdrop controller.
// Interactive optical prism border engine, smooth caret, 5-step CSS.highlights ink feathering,
// live stream TTFT/TPS meter, smart Turn Bar, selection mini-bar, focus guard, sticky code folding,
// conversation-aware zero-occlusion layout bounds, code line numbers, wide-table shadows,
// floating reply heading outline & in-page CSS.highlights keyword finder.

const T3P_EDITOR_SEL = '[data-testid="composer-editor"], .composer-tiptap, .mock-textarea, [data-chat-composer-main-surface="true"] [contenteditable="true"]';
const T3P_CONV_SEL = '[data-workspace-area="conversation"], [data-chat-column]:not([data-chat-column-maximized-away="true"]), .messages-timeline-scroll, .mock-shell';
const T3P_USER_TURN_SEL = '[data-message-role="user"], .mock-user-msg';
const T3P_ASSIST_SEL = '.chat-markdown, .mock-assistant-text';
const T3P_MSG_SEL = '[data-message-role], .chat-markdown, [data-user-message-bubble], .mock-msg, .mock-assistant-text';
const T3P_CODE_SEL = '.chat-markdown-codeblock, .mock-codeblock';

function t3pVisRect(el, ignoreOpacity) {
  if (!el || !el.isConnected || typeof el.getBoundingClientRect !== "function") return null;
  try {
    const cs = typeof window.getComputedStyle === "function" ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === "none" || cs.visibility === "hidden" || (!ignoreOpacity && parseFloat(cs.opacity) <= 0.01))) return null;
  } catch {}
  const r = el.getBoundingClientRect();
  return r && r.width > 0.5 && r.height > 0.5 ? r : null;
}

function t3pFirstVis(sel, excludeSel, ignoreOpacity) {
  if (typeof document === "undefined" || !document.querySelectorAll) return { el: null, rect: null };
  const list = document.querySelectorAll(sel);
  for (let i = 0; i < list.length; i++) {
    const el = list[i];
    if (!el || (excludeSel && el.closest?.(excludeSel))) continue;
    const rect = t3pVisRect(el, ignoreOpacity);
    if (rect) return { el, rect };
  }
  return { el: null, rect: null };
}

function t3pGetConversationBounds() {
  const vw = Math.max(240, Number(window.innerWidth || document.documentElement?.clientWidth) || 1024);
  const vh = Math.max(200, Number(window.innerHeight || document.documentElement?.clientHeight) || 768);
  let convPick = t3pFirstVis('[data-workspace-area="conversation"]', "[data-side-chat-pane]");
  if (!convPick.el) convPick = t3pFirstVis('[data-chat-column]:not([data-chat-column-maximized-away="true"])', "[data-side-chat-pane]");
  if (!convPick.el) convPick = t3pFirstVis(".messages-timeline-scroll", "[data-side-chat-pane]");
  if (!convPick.el) convPick = t3pFirstVis(".mock-shell", "[data-side-chat-pane]");
  const conv = convPick.el;
  const convR = convPick.rect;
  const dockR = t3pFirstVis(".t3p-dock", null, true).rect;
  const popR = t3pFirstVis('[data-t3p-popover="1"], .t3p-popover, [data-t3p-quick-snips="1"]', null, true).rect;
  const modalOpen = Boolean(t3pFirstVis(".t3p-backdrop", null, true).el);
  const compPick = t3pFirstVis('[data-chat-composer-main-surface="true"], [data-slot="composer-shell"], .mock-composer', "[data-side-chat-pane]");
  const compEl = compPick.el;
  const compR = compPick.rect;
  const findR = t3pFirstVis('[data-t3p-findbar="1"]').rect;
  const tbR = t3pFirstVis('.mock-header, [data-testid="chat-header"], [data-chat-header], header').rect;
  const topbarB = tbR && tbR.top < 24 && tbR.height <= 96 ? tbR.bottom : 44;
  const left = convR ? Math.max(0, convR.left) : 0;
  const right = convR ? Math.min(vw, convR.right) : vw;
  let effRight = dockR && dockR.left < right && dockR.left > left ? dockR.left : right;
  // Clamp around real-host floating right-hand Details / Quota card inside the chat column
  if (conv && typeof conv.querySelectorAll === "function" && typeof window.getComputedStyle === "function") {
    const cands = conv.querySelectorAll('[data-workspace-area="details"], [data-right-panel], [style*="position"], .fixed, .absolute, aside, section');
    for (let i = 0; i < cands.length; i++) {
      const fEl = cands[i];
      if (!fEl || fEl === compEl || fEl.closest?.(".t3p-dock, .t3p-popover, .t3p-modal, .t3p-home-studio, .t3p-basket, .t3p-turnbar, .t3p-outline, .t3p-findbar, .t3p-plaque, [data-chat-composer-overlay], [data-chat-composer-main-surface], [data-slot=\"composer-shell\"], [data-t3p-guard-banner], [data-slot=\"composer-banner\"], [data-side-chat-pane]")) continue;
      if (fEl.getAttribute?.("role") === "dialog" || fEl.getAttribute?.("aria-modal") === "true") continue;
      const cs = window.getComputedStyle(fEl);
      if (!cs || cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) <= 0.01) continue;
      if (cs.position !== "fixed" && cs.position !== "absolute") continue;
      const fr = fEl.getBoundingClientRect();
      if (!fr || fr.width < 160 || fr.width > 420 || fr.height < 100) continue;
      if (fr.right >= right - 40 && fr.left > left + 360) {
        effRight = Math.min(effRight, fr.left - 8);
      }
    }
  }
  const width = Math.max(0, effRight - left);
  let guardR = null;
  if (typeof document !== "undefined" && document.querySelectorAll) {
    const guards = document.querySelectorAll('[data-t3p-guard-banner="1"] [data-composer-banner-surface="attached"], [data-t3p-guard-banner="1"]');
    for (let i = 0; i < guards.length; i++) {
      const gEl = guards[i];
      if (!gEl || gEl.closest?.("[data-side-chat-pane]")) continue;
      const gr = t3pVisRect(gEl);
      if (gr && gr.right > left && gr.left < right) {
        guardR = gr;
        break;
      }
    }
  }
  let bannerTop = null;
  if (typeof document !== "undefined" && document.querySelectorAll) {
    const banners = document.querySelectorAll('[data-t3p-guard-banner="1"], [data-slot="composer-banner"]');
    for (let i = 0; i < banners.length; i++) {
      const bEl = banners[i];
      if (!bEl || bEl.closest?.("[data-side-chat-pane]")) continue;
      const br = t3pVisRect(bEl);
      if (br && br.right > left && br.left < right && (bannerTop === null || br.top < bannerTop)) {
        bannerTop = br.top;
      }
    }
  }
  return { vw, vh, conv, left, right, effRight, width, compEl, compR, guardR, bannerTop, findR, topbarB, dockR, popR, modalOpen };
}

function t3pFindEditor() {
  return t3pFirstVis(T3P_EDITOR_SEL, "[data-side-chat-pane]").el || document.querySelector(T3P_EDITOR_SEL);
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
  let latestNodes = [];
  let activeIdx = -1;
  let lastRenderSig = "";
  let dockOffsetPx = 12;
  let hiddenByOverlay = false;

  const isScrollable = (el) => {
    if (!el || !(el.scrollHeight > el.clientHeight + 4) || typeof el.scrollTo !== "function") return false;
    try {
      const cs = typeof window.getComputedStyle === "function" ? window.getComputedStyle(el) : null;
      if (cs) {
        const oy = String(cs.overflowY || cs.overflow || "").toLowerCase();
        if (oy && oy !== "auto" && oy !== "scroll" && oy !== "overlay") return false;
      }
    } catch {}
    return true;
  };
  const domDepth = (el) => {
    let d = 0;
    let p = el;
    while (p && p.parentElement) {
      d += 1;
      p = p.parentElement;
    }
    return d;
  };
  const findScrollContainer = (liveNodes) => {
    const anchor = liveNodes && liveNodes.length ? liveNodes[liveNodes.length - 1] : null;
    let cur = anchor ? anchor.parentElement : null;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (isScrollable(cur)) return cur;
      cur = cur.parentElement;
    }
    const cands = Array.from(document.querySelectorAll(T3P_CONV_SEL)).filter(isScrollable);
    if (cands.length > 0) {
      cands.sort((a, b) => domDepth(b) - domDepth(a));
      return cands[0];
    }
    return null;
  };
  const collectNodes = () => {
    const scope = t3pGetConversationBounds().conv || document;
    return Array.from(scope.querySelectorAll(T3P_USER_TURN_SEL)).filter(
      (n) => n.offsetParent !== null && !n.closest(".t3p-dock, .t3p-modal, .t3p-popover")
    );
  };

  const updateOffset = () => {
    const b = t3pGetConversationBounds();
    let rightPx = Math.max(10, dockOffsetPx, Math.round(b.vw - b.effRight) + 10);
    const panels = document.querySelectorAll('[data-thread-details-card], [data-t3x-quota-slot="details"]');
    for (const panel of panels) {
      const rr = t3pVisRect(panel);
      if (rr && rr.width > 40 && rr.height > 40 && rr.right >= b.vw - 48 && rr.left > b.vw * 0.45) {
        rightPx = Math.max(rightPx, Math.round(b.vw - rr.left) + 10);
      }
    }
    rightPx = Math.min(rightPx, Math.max(10, b.vw - 40));
    nav.style.right = rightPx + "px";
    return b;
  };

  let observedConv = null;
  const syncConvObserver = (convEl) => {
    if (!ro || !convEl || convEl === observedConv) return;
    observedConv = convEl;
    try { ro.observe(convEl); } catch {}
  };

  const shouldHideForOverlays = (b) => {
    if (hiddenByOverlay || b.modalOpen) return true;
    if (b.popR && b.popR.right > b.effRight - 56) return true;
    return false;
  };

  const renderTicks = () => {
    if (disposed) return;
    const b = updateOffset();
    syncConvObserver(b.conv);
    if (shouldHideForOverlays(b)) {
      nav.hidden = true;
      return;
    }
    nodes = collectNodes();
    latestNodes = nodes;
    if (nodes.length < 2) {
      latestNodes = [];
      lastRenderSig = "";
      nav.hidden = true;
      nav.innerHTML = "";
      return;
    }
    nav.hidden = false;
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

    const tr = (options && options.tr) || ((zh) => zh);
    const items = nodes.slice(0, 28);
    const sig = `${nodes.length}|${activeIdx}|${items.map((n, i) => String(n.textContent || "").replace(/\s+/g, " ").trim().slice(0, 18) || i).join("§")}`;
    if (sig === lastRenderSig) return;
    lastRenderSig = sig;

    nav.innerHTML = "";
    const dir = document.createElement("div");
    dir.className = "t3p-turn-dir";
    dir.setAttribute("data-t3p-turn-dir", "1");
    const dirHd = document.createElement("div");
    dirHd.className = "t3p-turn-dir-hd";
    const hdTitle = document.createElement("span");
    hdTitle.textContent = tr(`轮次 · ${nodes.length}`, `Turns · ${nodes.length}`);
    const hdActs = document.createElement("span");
    hdActs.className = "t3p-turn-dir-acts";
    const jumpTop = document.createElement("button");
    jumpTop.type = "button";
    jumpTop.setAttribute("data-t3p-turn-top", "1");
    jumpTop.textContent = tr("跳顶", "Top");
    jumpTop.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const liveNodes = collectNodes();
      const convEl = findScrollContainer(liveNodes);
      if (convEl) {
        convEl.scrollTo({ top: 0, behavior: "smooth" });
      } else if (liveNodes[0]) {
        try { liveNodes[0].scrollIntoView({ behavior: "smooth", block: "start" }); } catch { liveNodes[0].scrollIntoView(); }
      }
    });
    const jumpBot = document.createElement("button");
    jumpBot.type = "button";
    jumpBot.setAttribute("data-t3p-turn-bot", "1");
    jumpBot.textContent = tr("跳底", "End");
    jumpBot.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const liveNodes = collectNodes();
      const convEl = findScrollContainer(liveNodes);
      if (convEl) {
        convEl.scrollTo({ top: convEl.scrollHeight, behavior: "smooth" });
      } else {
        const msgs = Array.from(document.querySelectorAll(T3P_MSG_SEL)).filter(
          (m) => m.offsetParent !== null && !m.closest(".t3p-dock, .t3p-modal, .t3p-popover")
        );
        const last = msgs.length ? msgs[msgs.length - 1] : liveNodes[liveNodes.length - 1];
        if (last) {
          try { last.scrollIntoView({ behavior: "smooth", block: "end" }); } catch { last.scrollIntoView(); }
        }
      }
    });
    hdActs.appendChild(jumpTop);
    hdActs.appendChild(jumpBot);
    dirHd.appendChild(hdTitle);
    dirHd.appendChild(hdActs);
    dir.appendChild(dirHd);

    items.forEach((n, i) => {
      const txt = String(n.textContent || "").replace(/\s+/g, " ").trim().slice(0, 18) || tr(`第 ${i + 1} 轮`, `Turn ${i + 1}`);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "t3p-turn-tick" + (i === activeIdx ? " is-active" : "");
      btn.setAttribute("data-t3p-turn-idx", String(i));
      btn.setAttribute("aria-label", `#${i + 1} ${txt}`);
      btn.setAttribute("title", `#${i + 1} ${txt} (Alt+↑/↓)`);
      btn.addEventListener("click", () => {
        const target = collectNodes()[i] || latestNodes[i];
        if (!target) return;
        try {
          target.scrollIntoView({ behavior: "smooth", block: "center" });
        } catch {
          target.scrollIntoView();
        }
        activeIdx = i;
        nav.querySelectorAll(".t3p-turn-tick").forEach((b, j) => b.classList.toggle("is-active", j === i));
        dir.querySelectorAll(".t3p-turn-dir-item").forEach((b, j) => b.classList.toggle("is-active", j === i));
      });
      nav.appendChild(btn);

      const dBtn = document.createElement("button");
      dBtn.type = "button";
      dBtn.className = "t3p-turn-dir-item" + (i === activeIdx ? " is-active" : "");
      dBtn.setAttribute("data-t3p-turn-dir-idx", String(i));
      const dot = document.createElement("i");
      dot.className = "t3p-turn-dir-dot";
      const lbl = document.createElement("span");
      lbl.textContent = `${i + 1}. ${txt}`;
      dBtn.appendChild(dot);
      dBtn.appendChild(lbl);
      dBtn.addEventListener("click", () => btn.click());
      dir.appendChild(dBtn);
    });
    nav.appendChild(dir);
  };

  const schedule = () => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      renderTicks();
    }, 180);
  };

  if (typeof MutationObserver === "function") {
    mo = new MutationObserver((records) => {
      // Ignore self-mutations inside nav to prevent 180ms rebuild loops.
      if (Array.isArray(records) && records.length > 0 && records.every((r) => nav.contains(r.target))) return;
      schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  const onResizeOrRo = () => {
    if (disposed) return;
    const b = updateOffset();
    syncConvObserver(b.conv);
    if (shouldHideForOverlays(b)) {
      nav.hidden = true;
    } else if (latestNodes.length >= 2) {
      nav.hidden = false;
    }
    schedule();
  };
  if (typeof ResizeObserver === "function") {
    ro = new ResizeObserver(onResizeOrRo);
    ro.observe(document.body);
    const convInit = document.querySelector(T3P_CONV_SEL);
    if (convInit) {
      observedConv = convInit;
      ro.observe(convInit);
    }
  }
  const onKeyNav = (ev) => {
    if (disposed || hiddenByOverlay || !ev || ev.defaultPrevented || ev.isComposing || ev.keyCode === 229) return;
    if (!ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
    if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
    const isEditableOrControl = (el) => {
      if (!el) return false;
      const tag = String(el.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "OPTION" || tag === "BUTTON" || tag === "A") return true;
      if (el.isContentEditable) return true;
      if (typeof el.closest === "function") {
        if (el.closest("input, textarea, select, option, button, a, [contenteditable='true'], [contenteditable=''], [role='textbox'], [role='combobox'], [role='listbox'], [role='menu'], [role='menubar'], [role='slider'], [role='dialog'], [role='button'], [role='tree'], [role='treeitem'], [role='grid'], [role='gridcell'], [role='spinbutton'], [role='tab'], [role='tablist'], [role='menuitem'], [role='option'], [role='switch'], [role='checkbox'], [role='radio'], [role='link'], .ProseMirror, .tiptap, .cm-editor, .monaco-editor, .t3p-dock, .t3p-modal, .t3p-popover")) return true;
      }
      return false;
    };
    if (isEditableOrControl(ev.target) || isEditableOrControl(document.activeElement)) return;
    const nodes = collectNodes();
    if (!nodes.length) return;
    ev.preventDefault?.();
    const delta = ev.key === "ArrowUp" ? -1 : 1;
    const nextIdx = Math.max(0, Math.min(nodes.length - 1, activeIdx + delta));
    const target = nodes[nextIdx];
    if (!target) return;
    activeIdx = nextIdx;
    try { target.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { target.scrollIntoView(); }
    nav.querySelectorAll(".t3p-turn-tick").forEach((b, j) => b.classList.toggle("is-active", j === nextIdx));
    nav.querySelectorAll(".t3p-turn-dir-item").forEach((b, j) => b.classList.toggle("is-active", j === nextIdx));
  };

  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", onResizeOrRo, { passive: true });
  window.addEventListener("keydown", onKeyNav);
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
      observedConv = null;
      window.removeEventListener("scroll", schedule, { capture: true });
      window.removeEventListener("resize", onResizeOrRo);
      window.removeEventListener("keydown", onKeyNav);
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
      ["note", tr("批注", "Note"), () => options?.onAddNote?.(currentText)],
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
    const bw = 204;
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

// ---------- F5: Sticky Header, Fold Toggle, Line Numbers & Wide Table Shadows ----------
function t3pCreateCodeFold(options) {
  let mo = null;
  let rootMo = null;
  let timer = 0;
  let disposed = false;
  let lineNumbers = options && options.lineNumbers !== undefined ? Boolean(options.lineNumbers) : true;
  const injected = new Map();
  const injectedGutters = new Set();
  const injectedBodies = new Set();
  const bodyOwners = new Map();
  const gutterBlocks = new Set();
  const tableStates = new Map();

  const findBlockBar = (blk) => {
    for (const [bar, owner] of injected) {
      if (owner === blk && bar && bar.isConnected) return bar;
    }
    const inner = blk.querySelector?.("[data-t3p-code-bar='1']");
    if (inner) return inner;
    if (blk.tagName === "PRE") {
      const anchor = blk.parentElement?.getAttribute?.("data-t3p-code-body") === "1" ? blk.parentElement : blk;
      const prev = anchor.previousElementSibling;
      if (prev && prev.getAttribute?.("data-t3p-code-bar") === "1") return prev;
    }
    return null;
  };

  const isHiddenAncestor = (el) => {
    if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") return false;
    let cur = el;
    let depth = 0;
    while (cur && depth < 16) {
      try {
        const cs = window.getComputedStyle(cur);
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) return true;
      } catch {}
      cur = cur.parentElement;
      depth += 1;
    }
    return false;
  };

  const syncGutterMetrics = (gutter, pre) => {
    if (!gutter || !pre || !gutter.style) return;
    if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") return;
    try {
      const codeEl = pre.querySelector?.("code") || pre;
      const codeCs = window.getComputedStyle(codeEl);
      const preCs = window.getComputedStyle(pre);
      if (codeCs) {
        if (codeCs.fontSize) gutter.style.fontSize = codeCs.fontSize;
        if (codeCs.lineHeight) gutter.style.lineHeight = codeCs.lineHeight;
        if (codeCs.fontFamily) gutter.style.fontFamily = codeCs.fontFamily;
      }
      if (preCs) {
        if (preCs.paddingTop) gutter.style.paddingTop = preCs.paddingTop;
        if (preCs.paddingBottom) gutter.style.paddingBottom = preCs.paddingBottom;
      }
    } catch {}
  };

  const findCodeBody = (blk, pre) => {
    const pp = pre && pre.parentElement;
    if (pp && pp.getAttribute?.("data-t3p-code-body") === "1") return pp;
    return blk?.querySelector?.("[data-t3p-code-body='1']") || null;
  };

  const unwrapCodeBody = (body, blk, clearFold = false) => {
    if (!body) return;
    const owner = blk || bodyOwners.get(body) || body.parentElement;
    const parent = body.parentElement;
    const innerPre = body.querySelector?.("pre") || null;
    if (parent && innerPre && typeof parent.insertBefore === "function") {
      parent.insertBefore(innerPre, body);
      innerPre.classList?.remove?.("has-t3p-gutter");
      if (clearFold) innerPre.classList?.remove?.("t3p-code-folded");
    }
    body.remove?.();
    injectedBodies.delete(body);
    bodyOwners.delete(body);
    owner?.classList?.remove?.("has-t3p-gutter");
    if (clearFold) owner?.classList?.remove?.("t3p-code-folded");
    if (owner) gutterBlocks.delete(owner);
  };

  const updateTableShadow = (wrap) => {
    if (!wrap || !wrap.isConnected) return;
    const maxScroll = wrap.scrollWidth - wrap.clientWidth;
    if (maxScroll > 4) {
      wrap.setAttribute("data-t3p-table-scroll", "1");
      if (wrap.scrollLeft > 2) wrap.setAttribute("data-t3p-scroll-l", "1");
      else wrap.removeAttribute("data-t3p-scroll-l");
      if (wrap.scrollLeft < maxScroll - 2) wrap.setAttribute("data-t3p-scroll-r", "1");
      else wrap.removeAttribute("data-t3p-scroll-r");
    } else {
      wrap.removeAttribute("data-t3p-scroll-l");
      wrap.removeAttribute("data-t3p-scroll-r");
    }
  };

  const syncLineNumbers = (blk, pre, lineCount) => {
    const body = findCodeBody(blk, pre);
    const existing = (body || blk).querySelector?.("[data-t3p-code-gutter='1']") || null;
    if (!lineNumbers || lineCount < 6) {
      if (existing) {
        injectedGutters.delete(existing);
        existing.remove?.();
      }
      blk.classList?.remove?.("has-t3p-gutter");
      gutterBlocks.delete(blk);
      if (body) unwrapCodeBody(body, blk, false);
      return;
    }
    if (existing && existing.dataset && existing.dataset.lines === String(lineCount)) {
      syncGutterMetrics(existing, pre);
      return;
    }
    if (existing) {
      injectedGutters.delete(existing);
      existing.remove?.();
    }
    const preParent = pre && pre.parentElement;
    if (!pre || !preParent || typeof preParent.insertBefore !== "function") return;
    const gutter = document.createElement("div");
    gutter.className = "t3p-code-gutter t3p-mono";
    gutter.setAttribute("data-t3p-code-gutter", "1");
    gutter.setAttribute("aria-hidden", "true");
    if (gutter.dataset) gutter.dataset.lines = String(lineCount);
    gutter.textContent = Array.from({ length: lineCount }, (_, i) => String(i + 1)).join("\n");
    if (preParent.getAttribute?.("data-t3p-code-body") === "1") {
      preParent.insertBefore(gutter, pre);
      injectedBodies.add(preParent);
      bodyOwners.set(preParent, blk);
    } else {
      const wrap = document.createElement("div");
      wrap.className = "t3p-code-body";
      wrap.setAttribute("data-t3p-code-body", "1");
      preParent.insertBefore(wrap, pre);
      wrap.appendChild(gutter);
      wrap.appendChild(pre);
      injectedBodies.add(wrap);
      bodyOwners.set(wrap, blk);
    }
    syncGutterMetrics(gutter, pre);
    blk.classList?.add?.("has-t3p-gutter");
    gutterBlocks.add(blk);
    injectedGutters.add(gutter);
  };

  const scan = () => {
    if (disposed) return;
    for (const [bar] of injected) {
      if (!bar || !bar.isConnected) injected.delete(bar);
    }
    for (const g of injectedGutters) {
      if (!g || !g.isConnected) injectedGutters.delete(g);
    }
    for (const b of injectedBodies) {
      if (!b || !b.isConnected) {
        injectedBodies.delete(b);
        bodyOwners.delete(b);
      }
    }
    for (const blkNode of gutterBlocks) {
      if (!blkNode || !blkNode.isConnected) gutterBlocks.delete(blkNode);
    }
    for (const [wrap, onScroll] of tableStates) {
      if (!wrap || !wrap.isConnected) {
        try { wrap?.removeEventListener?.("scroll", onScroll); } catch {}
        tableStates.delete(wrap);
      } else {
        updateTableShadow(wrap);
      }
    }
    const tr = (options && options.tr) || ((zh) => zh);
    const blocks = document.querySelectorAll(T3P_CODE_SEL);
    for (const blk of blocks) {
      if (!blk || blk.closest?.(".t3p-dock, .t3p-modal, .t3p-popover, [data-side-chat-pane]")) continue;
      if (isHiddenAncestor(blk)) continue;
      const pre = blk.tagName === "PRE" ? blk : blk.querySelector("pre") || blk;
      const clonePre = pre.cloneNode(true);
      clonePre.querySelectorAll?.("[data-t3p-code-bar='1'], [data-t3p-code-gutter='1']").forEach((n) => n.remove());
      const rawText = String(clonePre.textContent || "");
      const lineCount = rawText.replace(/\n$/, "").split("\n").length;

      if (lineCount >= 6) {
        syncLineNumbers(blk, pre, lineCount);
      } else {
        syncLineNumbers(blk, pre, 0);
      }

      if (findBlockBar(blk)) continue;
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
        const livePre = blk.tagName === "PRE" ? blk : blk.querySelector("pre") || blk;
        const clone = livePre.cloneNode(true);
        clone.querySelectorAll?.("[data-t3p-code-bar='1'], [data-t3p-code-gutter='1']").forEach((n) => n.remove());
        options?.onCopy?.(String(clone.textContent || ""));
      });

      right.appendChild(foldBtn);
      right.appendChild(copyBtn);
      bar.appendChild(meta);
      bar.appendChild(right);
      if (blk.tagName === "PRE") {
        const anchor = blk.parentElement?.getAttribute?.("data-t3p-code-body") === "1" ? blk.parentElement : blk;
        anchor.parentElement?.insertBefore?.(bar, anchor);
      } else {
        blk.insertBefore(bar, blk.firstChild);
      }
      injected.set(bar, blk);
    }

    const scope = t3pGetConversationBounds().conv || document;
    const tables = scope.querySelectorAll ? scope.querySelectorAll("table") : [];
    for (const tbl of tables) {
      if (tbl.closest?.(".t3p-dock, .t3p-modal, .t3p-popover, [data-side-chat-pane]")) continue;
      if (isHiddenAncestor(tbl)) continue;
      const parent = tbl.parentElement;
      if (!parent || parent === document.body) continue;
      let wrap = parent;
      if (!tableStates.has(wrap)) {
        wrap.setAttribute("data-t3p-table-scroll", "1");
        const onScroll = () => updateTableShadow(wrap);
        wrap.addEventListener("scroll", onScroll, { passive: true });
        tableStates.set(wrap, onScroll);
      }
      updateTableShadow(wrap);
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
    const isOwnNode = (n) => Boolean(n && (injected.has(n) || injectedGutters.has(n) || injectedBodies.has(n)));
    mo = new MutationObserver((recs) => {
      if (
        Array.isArray(recs) &&
        recs.length > 0 &&
        recs.every((r) => {
          const t = r.target;
          if (isOwnNode(t) || Boolean(t?.closest?.(".t3p-dock, .t3p-popover, .t3p-outline, .t3p-findbar"))) return true;
          if (r.type === "childList") {
            const added = r.addedNodes ? Array.from(r.addedNodes) : [];
            const removed = r.removedNodes ? Array.from(r.removedNodes) : [];
            if ((added.length || removed.length) && added.every(isOwnNode) && removed.every(isOwnNode)) return true;
          }
          return false;
        })
      ) {
        return;
      }
      schedule();
    });
    const scope = document.body || t3pGetConversationBounds().conv || document;
    mo.observe(scope, { childList: true, subtree: true });
    if (document.documentElement) {
      rootMo = new MutationObserver(() => {
        for (const g of injectedGutters) {
          const body = g.parentElement;
          const pre = body?.getAttribute?.("data-t3p-code-body") === "1" ? body.querySelector?.("pre") : g.nextElementSibling;
          if (pre) syncGutterMetrics(g, pre);
        }
      });
      rootMo.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-t3p-reading-scale", "data-t3p-reading-polish", "data-t3p-code-font"],
      });
    }
  }
  window.addEventListener("resize", schedule, { passive: true });
  scan();

  return {
    updateState(next) {
      if (next && typeof next.lineNumbers === "boolean" && next.lineNumbers !== lineNumbers) {
        lineNumbers = next.lineNumbers;
        scan();
        return;
      }
      schedule();
    },
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      if (mo) { mo.disconnect(); mo = null; }
      if (rootMo) { rootMo.disconnect(); rootMo = null; }
      window.removeEventListener("resize", schedule);
      for (const g of injectedGutters) {
        g.remove?.();
      }
      injectedGutters.clear();
      for (const body of Array.from(injectedBodies)) {
        unwrapCodeBody(body, bodyOwners.get(body) || body.parentElement, true);
      }
      injectedBodies.clear();
      bodyOwners.clear();
      for (const blkNode of gutterBlocks) {
        blkNode?.classList?.remove?.("has-t3p-gutter");
      }
      gutterBlocks.clear();
      for (const [bar, ownerBlk] of injected) {
        ownerBlk?.classList?.remove?.("t3p-code-folded");
        bar.parentElement?.classList?.remove?.("t3p-code-folded");
        bar.remove?.();
      }
      injected.clear();
      for (const [wrap, onScroll] of tableStates) {
        try { wrap.removeEventListener("scroll", onScroll); } catch {}
        wrap.removeAttribute?.("data-t3p-table-scroll");
        wrap.removeAttribute?.("data-t3p-scroll-l");
        wrap.removeAttribute?.("data-t3p-scroll-r");
      }
      tableStates.clear();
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
    const rawComp = options && typeof options.getComposer === "function" ? options.getComposer() : null;
    const innerMain =
      rawComp && typeof rawComp.querySelector === "function"
        ? rawComp.querySelector('[data-chat-composer-main-surface="true"]')
        : null;
    const comp =
      (innerMain && t3pVisRect(innerMain) ? innerMain : null) ||
      t3pFirstVis('[data-chat-composer-main-surface="true"]', "[data-side-chat-pane]").el ||
      (rawComp && t3pVisRect(rawComp) ? rawComp : null) ||
      t3pFirstVis(".mock-composer", "[data-side-chat-pane]").el;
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
    let hasGuardAbove = false;
    const bannerEls = document.querySelectorAll('[data-t3p-guard-banner="1"], [data-slot="composer-banner"]');
    for (let i = 0; i < bannerEls.length; i++) {
      const bEl = bannerEls[i];
      if (!bEl || bEl.closest?.("[data-side-chat-pane]")) continue;
      const bR = t3pVisRect(bEl);
      if (bR && bR.right > rect.left && bR.left < rect.right && bR.bottom > rect.top - 26 && bR.top < rect.top + 8) {
        hasGuardAbove = true;
        break;
      }
    }
    pill.className = `t3p-draft-pill t3p-mono t3p-num is-${tier}` + (hasGuardAbove ? " is-inset" : "");
    pill.textContent = `~${draftEstTokens} tok · ${capLabel}`;
    pill.style.left = Math.round(Math.max(rect.left + 12, rect.right - 122)) + "px";
    pill.style.top = hasGuardAbove ? Math.round(rect.top + 6) + "px" : Math.round(Math.max(8, rect.top - 10)) + "px";
    pill.hidden = false;
  };

  let mo = null;
  let ro = null;
  let observedComp = null;
  let observedShell = null;
  const syncObs = () => {
    if (typeof ResizeObserver !== "function" || disposed) return;
    const rawComp = options && typeof options.getComposer === "function" ? options.getComposer() : null;
    const innerMain = rawComp && typeof rawComp.querySelector === "function" ? rawComp.querySelector('[data-chat-composer-main-surface="true"]') : null;
    const compEl = (innerMain && t3pVisRect(innerMain) ? innerMain : null) || t3pFirstVis('[data-chat-composer-main-surface="true"]', "[data-side-chat-pane]").el || rawComp;
    const shellEl = compEl?.closest?.('[data-slot="composer-shell"]') || null;
    if (compEl === observedComp && shellEl === observedShell) return;
    if (ro) ro.disconnect();
    observedComp = compEl;
    observedShell = shellEl;
    if (compEl || shellEl) {
      ro = new ResizeObserver(schedule);
      if (compEl) ro.observe(compEl);
      if (shellEl && shellEl !== compEl) ro.observe(shellEl);
    } else {
      ro = null;
    }
  };

  const schedule = () => {
    if (timer || disposed) return;
    timer = window.setTimeout(() => {
      timer = 0;
      render();
      syncObs();
    }, 90);
  };

  if (typeof MutationObserver === "function" && document.body) {
    mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.length > 0 && recs.every((r) => pill.contains?.(r.target))) return;
      if (!pill.hidden || readText().trim().length >= 120) schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener("input", schedule, true);
  document.addEventListener("focusin", schedule, true);
  window.addEventListener("scroll", schedule, { capture: true, passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  render();
  syncObs();

  return {
    updateState() {
      schedule();
    },
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      if (mo) { mo.disconnect(); mo = null; }
      if (ro) { ro.disconnect(); ro = null; }
      observedComp = null;
      observedShell = null;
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
  let state = { working: false, compacting: false, critical: false, confirm: false, rimMode: "ridge", isDark: true, accentTone: "cobalt", intensity: "standard", sensitivity: "normal" };
  const reduced = () => {
    try { return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { return false; }
  };

  const getComp = () => {
    if (options && typeof options.getComposer === "function") {
      const c = options.getComposer();
      if (c && c.isConnected && !c.closest?.("[data-side-chat-pane]")) {
        const inner = c.matches?.('[data-chat-composer-main-surface="true"]')
          ? c
          : c.querySelector?.('[data-chat-composer-main-surface="true"]');
        if (inner && inner.isConnected) return inner;
        return c;
      }
    }
    const candidates = document.querySelectorAll('[data-chat-composer-main-surface="true"], [data-slot="composer-host"], .mock-composer');
    for (const c of candidates) {
      if (c && c.isConnected && !c.closest?.("[data-side-chat-pane]")) return c;
    }
    return null;
  };

  const sync = () => {
    const horizonMode = state.rimMode === "horizon-aura" || state.rimMode === "prism-aura";
    if (disposed || document.hidden || (!state.working && !horizonMode) || state.sensitivity === "static" || reduced()) {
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
    const semantic = state.compacting
      ? "compacting"
      : state.critical
      ? "critical"
      : state.confirm
      ? "confirm"
      : state.working
      ? "running"
      : "idle";
    el.setAttribute("data-t3p-tone", state.accentTone || "cobalt");
    el.setAttribute("data-intensity", state.intensity || "standard");
    el.setAttribute("data-semantic", semantic);
    el.setAttribute("data-horizon", horizonMode ? "1" : "0");
    if (horizonMode) {
      el.style.left = Math.round(Math.max(0, r.left - 24)) + "px";
      el.style.top = Math.round(Math.max(0, r.bottom - 52)) + "px";
      el.style.width = Math.round(r.width + 48) + "px";
    } else {
      el.style.left = Math.round(r.left) + "px";
      el.style.top = Math.round(Math.max(0, r.top - 36)) + "px";
      el.style.width = Math.round(r.width) + "px";
    }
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

  let activeTurnRoot = null;
  const measureActiveLen = () => {
    const scope = document.querySelector(T3P_CONV_SEL) || document;
    if (!activeTurnRoot || !activeTurnRoot.isConnected) {
      const nodes = scope.querySelectorAll(T3P_STREAM_TEXT_SEL);
      let candidate = null;
      for (let i = nodes.length - 1; i >= 0; i -= 1) {
        const el = nodes[i];
        if (!el || (el.closest && el.closest(".t3p-dock, .t3p-modal, .t3p-popover"))) continue;
        if (el.parentElement && el.parentElement.closest && el.parentElement.closest(T3P_STREAM_TEXT_SEL)) continue;
        candidate = el;
        break;
      }
      activeTurnRoot = candidate;
      if (!activeTurnRoot) return { len: 0, reset: false };
      return { len: (activeTurnRoot.textContent || "").length, reset: true };
    }
    return { len: (activeTurnRoot.textContent || "").length, reset: false };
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
    const measured = measureActiveLen();
    if (measured.reset) {
      lastLen = measured.len;
      pendingTailText = "";
      return;
    }
    const curLen = measured.len;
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
    activeTurnRoot = null;
    lastLen = measureActiveLen().len;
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
      activeTurnRoot = null;
      lastLen = measureActiveLen().len;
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

function t3pResolveEffectiveBackdrop(rawBackdrop, wallpaperData) {
  const backdrop = ["native", "aurora", "grid", "wallpaper", "porcelain", "ceramic", "obsidian", "mica"].includes(rawBackdrop)
    ? rawBackdrop
    : "native";
  if (backdrop !== "wallpaper") return backdrop;
  const rawData = typeof wallpaperData === "string" ? wallpaperData.trim() : "";
  return rawData.length <= 1_400_000 && T3P_SAFE_WALLPAPER_RE.test(rawData) ? "wallpaper" : "native";
}

function t3pCreateCanvasBackdrop() {
  let bgEl = null;
  let lastImg = "";

  const clearAttrs = () => {
    if (typeof document === "undefined" || !document.documentElement) return;
    const root = document.documentElement;
    root.removeAttribute("data-t3p-backdrop");
    root.removeAttribute("data-t3p-backdrop-intensity");
    root.removeAttribute("data-t3p-backdrop-tone");
    root.removeAttribute("data-t3p-composer-surface");
    root.removeAttribute("data-t3p-eyecare");
    root.removeAttribute("data-t3p-soft-ink");
    root.removeAttribute("data-t3p-reading-polish");
    root.removeAttribute("data-t3p-reading-scale");
    root.removeAttribute("data-t3p-reading-measure");
    root.removeAttribute("data-t3p-quiet-diff");
    root.removeAttribute("data-t3p-quiet-steps");
    root.removeAttribute("data-t3p-radius");
    root.removeAttribute("data-t3p-code-font");
    root.removeAttribute("data-t3p-ligatures");
    root.removeAttribute("data-t3p-user-bubble");
    root.removeAttribute("data-t3p-focus");
    root.removeAttribute("data-t3p-custom-accent");
    root.style.removeProperty("--t3p-scrim-alpha");
    root.style.removeProperty("--t3p-composer-scrim-alpha");
    root.style.removeProperty("--t3p-composer-bg-img");
    root.style.removeProperty("--t3p-custom-accent");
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
    const backdrop = ["native", "aurora", "grid", "wallpaper", "porcelain", "ceramic", "obsidian", "mica"].includes(rawBg) ? rawBg : "native";
    const intensity = ["soft", "standard", "vivid"].includes(opts && opts.intensity) ? opts.intensity : "standard";
    const tone = opts && opts.accentTone ? String(opts.accentTone) : "cobalt";
    const rawScrim = Number(opts && opts.scrim);
    const scrim = Number.isFinite(rawScrim) ? Math.round(t3pClamp(rawScrim, 40, 95)) : 80;
    const rawData = typeof (opts && opts.wallpaperData) === "string" ? opts.wallpaperData.trim() : "";
    const validImg = rawData.length <= 1_400_000 && T3P_SAFE_WALLPAPER_RE.test(rawData) ? rawData : "";
    const eyeCare = Boolean(opts && opts.eyeCare);
    const eyeTint = ["sage", "mist", "ivory"].includes(opts && opts.eyeCareTint) ? opts.eyeCareTint : "mist";
    const softInk = opts?.eyeCareSoftInk !== false;
    const readingPolish = opts?.readingPolish !== false;
    const quietDiff = opts?.quietDiff !== false;
    const focusMode = Boolean(opts && opts.focusMode);
    const customAccent = typeof opts?.customAccent === "string" && /^#[0-9a-fA-F]{6}$/.test(opts.customAccent) ? opts.customAccent : "";

    if (eyeCare) root.setAttribute("data-t3p-eyecare", eyeTint);
    else root.removeAttribute("data-t3p-eyecare");
    if (eyeCare && softInk) root.setAttribute("data-t3p-soft-ink", "1");
    else root.removeAttribute("data-t3p-soft-ink");
    if (readingPolish) root.setAttribute("data-t3p-reading-polish", "1");
    else root.removeAttribute("data-t3p-reading-polish");
    const readingScale = ["standard", "comfort", "large"].includes(opts?.readingScale) ? opts.readingScale : "standard";
    const readingMeasure = opts?.readingMeasure === "focused" ? "focused" : "wide";
    if (readingPolish && readingScale !== "standard") root.setAttribute("data-t3p-reading-scale", readingScale);
    else root.removeAttribute("data-t3p-reading-scale");
    if (readingPolish && readingMeasure === "focused") root.setAttribute("data-t3p-reading-measure", "focused");
    else root.removeAttribute("data-t3p-reading-measure");
    if (quietDiff) root.setAttribute("data-t3p-quiet-diff", "1");
    else root.removeAttribute("data-t3p-quiet-diff");
    const quietSteps = opts?.quietSteps !== false;
    if (quietSteps) root.setAttribute("data-t3p-quiet-steps", "1");
    else root.removeAttribute("data-t3p-quiet-steps");
    const uiRadius = ["compact", "standard", "soft"].includes(opts?.uiRadius) ? opts.uiRadius : "standard";
    if (uiRadius !== "standard") root.setAttribute("data-t3p-radius", uiRadius);
    else root.removeAttribute("data-t3p-radius");
    const codeFont = ["default", "cascadia", "jetbrains", "fira"].includes(opts?.codeFont) ? opts.codeFont : "default";
    if (codeFont !== "default") root.setAttribute("data-t3p-code-font", codeFont);
    else root.removeAttribute("data-t3p-code-font");
    if (opts?.codeLigatures === false) root.setAttribute("data-t3p-ligatures", "off");
    else root.removeAttribute("data-t3p-ligatures");
    const userBubbleStyle = ["native", "soft", "prism"].includes(opts?.userBubbleStyle) ? opts.userBubbleStyle : "native";
    if (userBubbleStyle !== "native") root.setAttribute("data-t3p-user-bubble", userBubbleStyle);
    else root.removeAttribute("data-t3p-user-bubble");
    if (focusMode) root.setAttribute("data-t3p-focus", "1");
    else root.removeAttribute("data-t3p-focus");
    if (customAccent) {
      root.setAttribute("data-t3p-custom-accent", "1");
      root.style.setProperty("--t3p-custom-accent", customAccent);
    } else {
      root.removeAttribute("data-t3p-custom-accent");
      root.style.removeProperty("--t3p-custom-accent");
    }

    const effective = t3pResolveEffectiveBackdrop(rawBg, rawData);
    root.setAttribute("data-t3p-backdrop", effective);
    root.setAttribute("data-t3p-backdrop-intensity", intensity);
    root.setAttribute("data-t3p-backdrop-tone", tone);
    root.style.setProperty("--t3p-scrim-alpha", (scrim / 100).toFixed(2));

    const rawSurface = String(opts?.composerSurface || "solid");
    const rawCompImg = typeof opts?.composerBgData === "string" ? opts.composerBgData.trim() : "";
    const validCompImg = rawCompImg.length <= 900_000 && T3P_SAFE_WALLPAPER_RE.test(rawCompImg) ? rawCompImg : "";
    const effSurface =
      rawSurface === "image"
        ? validCompImg
          ? "image"
          : "solid"
        : ["corner-tint", "frosted"].includes(rawSurface)
        ? rawSurface
        : "solid";
    const rawCompScrim = Number(opts?.composerBgScrim);
    const compScrim = Number.isFinite(rawCompScrim) ? Math.round(t3pClamp(rawCompScrim, 55, 92)) : 78;
    root.setAttribute("data-t3p-composer-surface", effSurface);
    root.style.setProperty("--t3p-composer-scrim-alpha", (compScrim / 100).toFixed(2));
    if (effSurface === "image" && validCompImg) {
      root.style.setProperty("--t3p-composer-bg-img", `url("${validCompImg}")`);
    } else {
      root.style.removeProperty("--t3p-composer-bg-img");
    }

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

// ---------- V16: Minimalist Bottom-Left Gallery Plaque (Hold-to-Peek 220ms chrome fade) ----------
function t3pCreateGalleryPlaque(options) {
  const pill = document.createElement("button");
  pill.type = "button";
  pill.className = "t3p-plaque";
  pill.setAttribute("data-t3p-plaque", "1");
  pill.hidden = true;
  document.body.appendChild(pill);

  let disposed = false;
  let admiring = false;
  let wantVisible = false;
  let currentBg = "native";
  let convRo = null;
  let bodyMo = null;
  let moTimer = 0;
  let observedConv = null;
  let observedComp = null;
  let observedHs = null;
  const syncResizeObservers = (convEl, compEl, hsEl) => {
    if (typeof ResizeObserver !== "function") return;
    if (convEl === observedConv && compEl === observedComp && hsEl === observedHs) return;
    if (convRo) convRo.disconnect();
    observedConv = convEl;
    observedComp = compEl;
    observedHs = hsEl;
    if (convEl || compEl || hsEl) {
      convRo = new ResizeObserver(alignToConversation);
      if (convEl) convRo.observe(convEl);
      if (compEl && compEl !== convEl) convRo.observe(compEl);
      if (hsEl && hsEl !== convEl && hsEl !== compEl) convRo.observe(hsEl);
    } else {
      convRo = null;
    }
  };
  const setAdmire = (on) => {
    if ((on && disposed) || typeof document === "undefined" || !document.documentElement) return;
    admiring = Boolean(on);
    if (admiring) document.documentElement.setAttribute("data-t3p-admire", "1");
    else document.documentElement.removeAttribute("data-t3p-admire");
  };

  const renderLabel = (compact) => {
    const tr = (options && options.tr) || ((zh) => zh);
    const names = {
      porcelain: tr("清瓷光晕 · 按住透视", "Porcelain · Hold to peek"),
      ceramic: tr("暖陶书房 · 按住透视", "Ceramic · Hold to peek"),
      obsidian: tr("曜石紫晶 · 按住透视", "Obsidian · Hold to peek"),
      mica: tr("液态云母 · 按住透视", "Liquid Mica · Hold to peek"),
      aurora: tr("极光薄雾 · 按住透视", "Aurora · Hold to peek"),
      grid: tr("精密晶格 · 按住透视", "Optic Grid · Hold to peek"),
      wallpaper: tr("壁纸透视 · 按住欣赏", "Wallpaper · Hold to peek"),
    };
    const dotColors = {
      porcelain: "#2563eb",
      ceramic: "#cc785c",
      obsidian: "#8b5cf6",
      mica: "#3b82f6",
      aurora: "#0d9488",
      grid: "#0ea5e9",
      wallpaper: "#64748b",
    };
    const full = names[currentBg] || names.wallpaper;
    pill.textContent = "";
    const dot = document.createElement("i");
    dot.className = "t3p-plaque-dot";
    dot.style.background = dotColors[currentBg] || "#64748b";
    const txt = document.createElement("span");
    txt.textContent = compact ? tr("透视", "Peek") : full;
    pill.appendChild(dot);
    pill.appendChild(txt);
    pill.setAttribute("aria-label", full);
    pill.setAttribute("data-t3p-plaque-compact", compact ? "1" : "0");
  };

  const alignToConversation = () => {
    if (disposed || typeof document === "undefined") return;
    if (!wantVisible) {
      if (admiring) setAdmire(false);
      pill.hidden = true;
      return;
    }
    const b = t3pGetConversationBounds();
    const hsPick = t3pFirstVis('[data-t3p-home-studio="1"]');
    const hsEl = hsPick.el;
    const hsR = hsPick.rect;
    const hsGreetR = hsEl ? t3pVisRect(hsEl.querySelector('[data-t3p-hs-greet="1"]')) : null;
    const hsCardR = hsEl ? t3pVisRect(hsEl.querySelector('.t3p-hs-card')) : null;
    syncResizeObservers(b.conv, b.compEl, hsEl);
    const hitsRect = (ax1, ay1, ax2, ay2, r, pad = 6) =>
      Boolean(r && ax1 < r.right + pad && ax2 > r.left - pad && ay1 < r.bottom + pad && ay2 > r.top - pad);
    const hitsHomeStudio = (ax1, ay1, ax2, ay2) =>
      hitsRect(ax1, ay1, ax2, ay2, hsR, 6) ||
      hitsRect(ax1, ay1, ax2, ay2, hsGreetR, 6) ||
      hitsRect(ax1, ay1, ax2, ay2, hsCardR, 6);
    const hidePlaque = () => {
      if (admiring) setAdmire(false);
      pill.hidden = true;
    };
    if (b.modalOpen || (b.dockR && (b.vw < 720 || b.dockR.left < b.left + 170)) || (hsEl && !b.dockR && currentBg !== "wallpaper")) {
      hidePlaque();
      return;
    }
    const leftPx = Math.round(Math.max(14, b.left + 14));
    const defaultW = 168;
    const defTop = b.vh - 40;
    const defBot = b.vh - 14;
    const botBlocked =
      hitsRect(leftPx, defTop, leftPx + defaultW, defBot, b.compR, 8) ||
      hitsHomeStudio(leftPx, defTop, leftPx + defaultW, defBot);
    const compact = botBlocked && b.width < 760;
    const estW = compact ? 104 : 186;
    let topPx = Math.round(Math.max(52, b.topbarB + 8));
    if (botBlocked) {
      if (b.findR && b.findR.left < leftPx + estW) {
        topPx = Math.round(Math.max(topPx, b.findR.bottom + 8));
      }
      if (
        (b.width < 520 && b.findR && b.compR && b.findR.bottom + 42 > b.compR.top) ||
        hitsHomeStudio(leftPx, topPx, leftPx + estW, topPx + 28) ||
        hitsRect(leftPx, topPx, leftPx + estW, topPx + 28, b.compR, 8)
      ) {
        hidePlaque();
        return;
      }
    }
    const pqTop = botBlocked ? topPx : defTop;
    const pqBot = botBlocked ? topPx + 28 : defBot;
    if (hitsRect(leftPx, pqTop, leftPx + estW, pqBot, b.popR, 8)) {
      hidePlaque();
      return;
    }
    renderLabel(compact);
    pill.style.left = leftPx + "px";
    if (botBlocked) {
      pill.style.top = topPx + "px";
      pill.style.bottom = "auto";
    } else {
      pill.style.top = "auto";
      pill.style.bottom = "14px";
    }
    pill.hidden = false;
    const pr = typeof pill.getBoundingClientRect === "function" ? pill.getBoundingClientRect() : null;
    if (
      pr &&
      pr.width > 0.5 &&
      pr.height > 0.5 &&
      (hitsRect(pr.left, pr.top, pr.right, pr.bottom, b.compR, 4) ||
        hitsRect(pr.left, pr.top, pr.right, pr.bottom, b.popR, 4) ||
        hitsHomeStudio(pr.left, pr.top, pr.right, pr.bottom))
    ) {
      hidePlaque();
      return;
    }
  };

  if (typeof MutationObserver === "function" && document.body) {
    bodyMo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.length > 0 && recs.every((r) => pill.contains(r.target))) return;
      if (moTimer) return;
      moTimer = window.setTimeout(() => { moTimer = 0; alignToConversation(); }, 120);
    });
    bodyMo.observe(document.body, { childList: true, subtree: true });
  }

  const onDown = (ev) => {
    if (ev && ev.pointerType === "mouse" && ev.button !== 0) return;
    ev?.preventDefault?.();
    setAdmire(true);
  };
  const onUp = () => {
    if (admiring) setAdmire(false);
  };

  pill.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  window.addEventListener("resize", alignToConversation, { passive: true });
  window.addEventListener("t3p-overlay-layout", alignToConversation);
  window.addEventListener("blur", onUp);

  return {
    updateState(next) {
      if (disposed) return;
      const bg = String(next?.backdrop || "native");
      currentBg = bg;
      const plaqueBgs = new Set(["porcelain", "ceramic", "obsidian", "mica", "aurora", "grid", "wallpaper"]);
      wantVisible = !next?.focusMode && plaqueBgs.has(bg);
      alignToConversation();
    },
    dispose() {
      setAdmire(false);
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.removeAttribute("data-t3p-admire");
      }
      disposed = true;
      if (moTimer) { window.clearTimeout(moTimer); moTimer = 0; }
      if (bodyMo) { bodyMo.disconnect(); bodyMo = null; }
      if (convRo) {
        convRo.disconnect();
        convRo = null;
      }
      observedConv = null;
      observedComp = null;
      observedHs = null;
      pill.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      window.removeEventListener("resize", alignToConversation);
      window.removeEventListener("t3p-overlay-layout", alignToConversation);
      window.removeEventListener("blur", onUp);
      pill.remove();
    },
  };
}

// ---------- V17: Clean-Room Annotation Basket (collect multiple review notes, insert once) ----------
function t3pCreateAnnotationBasket(options) {
  const MAX_ITEMS = 12;
  const MAX_QUOTE = 600;
  let disposed = false;
  let open = false;
  let seq = 0;
  const items = [];
  const tr = () => (options && typeof options.tr === "function" ? options.tr : (zh) => zh);

  const root = document.createElement("div");
  root.className = "t3p-basket";
  root.setAttribute("data-t3p-basket", "1");
  root.hidden = true;
  document.body.appendChild(root);

  let ro = null;
  let mo = null;
  let moTimer = 0;
  let observedConv = null;
  let observedComp = null;
  let observedHs = null;
  const syncResizeObservers = (convEl, compEl, hsEl) => {
    if (typeof ResizeObserver !== "function") return;
    if (convEl === observedConv && compEl === observedComp && hsEl === observedHs) return;
    if (convRo) convRo.disconnect();
    observedConv = convEl;
    observedComp = compEl;
    observedHs = hsEl;
    if (convEl || compEl || hsEl) {
      convRo = new ResizeObserver(alignToConversation);
      if (convEl) convRo.observe(convEl);
      if (compEl && compEl !== convEl) convRo.observe(compEl);
      if (hsEl && hsEl !== convEl && hsEl !== compEl) convRo.observe(hsEl);
    } else {
      convRo = null;
    }
  };

  const alignBasket = () => {
    if (disposed || !items.length) return;
    const b = t3pGetConversationBounds();
    if (b.modalOpen || b.popR || (b.dockR && b.vw < 720)) {
      root.style.visibility = "hidden";
      root.style.pointerEvents = "none";
      return;
    }
    root.style.visibility = "";
    root.style.pointerEvents = "";
    let rightPx = Math.max(12, Math.round(b.vw - b.effRight) + 14);
    const basketW = open ? 320 : 96;
    let bottomPx = 88;
    if (b.compR && b.effRight - 14 - basketW < b.compR.right + 12) {
      const ceilingTop = Math.min(b.compR.top, b.bannerTop !== null ? b.bannerTop : b.compR.top);
      bottomPx = Math.max(88, Math.round(b.vh - ceilingTop + 12));
    }
    bottomPx = Math.min(bottomPx, Math.max(88, b.vh - 96));
    const bkBot = b.vh - bottomPx;
    const outlineR = t3pFirstVis('[data-t3p-outline="1"]').rect;
    const findBotEdge = b.findR ? b.findR.bottom + 8 : 0;
    const outlineTopMin = Math.max(52, b.topbarB + 8, findBotEdge);
    const outlineEffBot = outlineR ? Math.max(outlineR.bottom, outlineTopMin + outlineR.height) : 0;
    const rightColUpper = Math.max(b.topbarB + 8, findBotEdge, outlineEffBot ? outlineEffBot + 10 : 0);
    const availRight = bkBot - rightColUpper - 46;
    const panelEl = root.querySelector?.('[data-t3p-basket-panel="1"]') || null;
    if (open && outlineR && availRight < 150 && outlineR.left - b.left > 330) {
      rightPx = Math.max(rightPx, Math.round(b.vw - outlineR.left) + 12);
      const bkRightEdge = b.vw - rightPx;
      const leftColUpper = Math.max(b.topbarB + 8, b.findR && b.findR.left < bkRightEdge ? b.findR.bottom + 8 : 0);
      if (panelEl) {
        panelEl.style.maxHeight = Math.max(96, Math.min(360, bkBot - leftColUpper - 48)) + "px";
      }
    } else if (panelEl) {
      panelEl.style.maxHeight = Math.max(96, Math.min(360, availRight)) + "px";
    }
    const tbR = t3pFirstVis('[data-t3p-turnbar="1"]').rect;
    if (tbR) {
      const measuredH = root.getBoundingClientRect ? root.getBoundingClientRect().height : 0;
      const bkH = Math.max(40, Math.round(measuredH > 0 ? measuredH : open ? 220 : 40));
      const bkTop = bkBot - bkH;
      const bkLeftEdge = b.vw - rightPx - basketW;
      const bkRightEdge = b.vw - rightPx;
      if (bkTop < tbR.bottom + 8 && bkBot > tbR.top - 8 && bkLeftEdge < tbR.right + 8 && bkRightEdge > tbR.left - 8) {
        rightPx = Math.max(rightPx, Math.round(b.vw - tbR.left) + 10);
      }
    }
    root.style.right = rightPx + "px";
    root.style.bottom = bottomPx + "px";
    if (typeof ResizeObserver === "function" && (b.conv !== observedConv || b.compEl !== observedComp)) {
      if (ro) ro.disconnect();
      observedConv = b.conv;
      observedComp = b.compEl;
      if (b.conv || b.compEl) {
        ro = new ResizeObserver(alignBasket);
        if (b.conv) ro.observe(b.conv);
        if (b.compEl && b.compEl !== b.conv) ro.observe(b.compEl);
      } else {
        ro = null;
      }
    }
  };

  const formatMarkdown = () => {
    const t = tr();
    const lines = [t("以下是我的集中修改意见：", "Here are my batched review notes:")];
    items.forEach((it, idx) => {
      const q = it.quote.replace(/\r?\n/g, " ").trim();
      lines.push("");
      lines.push(`${idx + 1}. > ${q}`);
      lines.push(`   ${it.note.trim() || t("请优化此处。", "Please refine this part.")}`);
    });
    return lines.join("\n") + "\n";
  };

  const render = () => {
    if (disposed) return;
    if (!items.length) {
      open = false;
      root.hidden = true;
      root.textContent = "";
      return;
    }
    root.hidden = false;
    root.textContent = "";
    const t = tr();
    if (open) {
      const panel = document.createElement("div");
      panel.className = "t3p-basket-panel";
      panel.setAttribute("data-t3p-basket-panel", "1");

      const hd = document.createElement("div");
      hd.className = "t3p-basket-hd";
      const title = document.createElement("strong");
      title.textContent = t(`批注篮 · ${items.length}`, `Notes · ${items.length}`);
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "t3p-basket-icon";
      closeBtn.textContent = "×";
      closeBtn.setAttribute("aria-label", t("收起", "Close"));
      closeBtn.addEventListener("click", () => { open = false; render(); try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {} });
      hd.appendChild(title);
      hd.appendChild(closeBtn);
      panel.appendChild(hd);

      const list = document.createElement("div");
      list.className = "t3p-basket-list";
      items.forEach((it) => {
        const row = document.createElement("div");
        row.className = "t3p-basket-item";
        const top = document.createElement("div");
        top.className = "t3p-basket-quote-row";
        const q = document.createElement("span");
        q.className = "t3p-basket-quote";
        q.textContent = it.quote.replace(/\s+/g, " ").slice(0, 120);
        const del = document.createElement("button");
        del.type = "button";
        del.className = "t3p-basket-icon";
        del.textContent = "×";
        del.setAttribute("data-t3p-basket-del", String(it.id));
        del.setAttribute("aria-label", t("删除", "Remove"));
        del.addEventListener("click", () => {
          const i = items.findIndex((x) => x.id === it.id);
          if (i >= 0) items.splice(i, 1);
          render();
        });
        top.appendChild(q);
        top.appendChild(del);

        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "t3p-basket-input";
        inp.placeholder = t("写下修改意见…", "Add note…");
        inp.value = it.note;
        inp.maxLength = 400;
        inp.addEventListener("input", () => { it.note = inp.value; });
        row.appendChild(top);
        row.appendChild(inp);
        list.appendChild(row);
      });
      panel.appendChild(list);

      const ft = document.createElement("div");
      ft.className = "t3p-basket-ft";
      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "t3p-btn t3p-btn-sm t3p-btn-ghost";
      clearBtn.setAttribute("data-t3p-basket-clear", "1");
      clearBtn.textContent = t("清空", "Clear");
      clearBtn.addEventListener("click", () => {
        items.length = 0;
        render();
      });
      const insBtn = document.createElement("button");
      insBtn.type = "button";
      insBtn.className = "t3p-btn t3p-btn-sm t3p-btn-pri";
      insBtn.setAttribute("data-t3p-basket-insert", "1");
      insBtn.textContent = t("填入", "Insert");
      insBtn.addEventListener("click", () => {
        const md = formatMarkdown();
        const ok = options?.onInsert ? options.onInsert(md) : false;
        if (ok !== false) {
          items.length = 0;
          open = false;
          render();
          options?.notify?.(t("已打包填入输入框", "Notes inserted into composer"));
        }
      });
      ft.appendChild(clearBtn);
      ft.appendChild(insBtn);
      panel.appendChild(ft);
      root.appendChild(panel);
    }

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "t3p-basket-pill";
    pill.setAttribute("data-t3p-basket-pill", "1");
    pill.textContent = t(`批注篮 · ${items.length}`, `Notes · ${items.length}`);
    pill.addEventListener("click", () => { open = !open; render(); try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {} });
    root.appendChild(pill);
    alignBasket();
  };

  const onKey = (ev) => {
    if (open && ev && ev.key === "Escape") {
      open = false;
      render();
      try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {}
    }
  };
  const onResize = () => alignBasket();
  if (typeof MutationObserver === "function" && document.body) {
    mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.length > 0 && recs.every((r) => root.contains(r.target))) return;
      if (!items.length || moTimer) return;
      moTimer = window.setTimeout(() => { moTimer = 0; alignBasket(); }, 120);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", onResize, { passive: true });
  window.addEventListener("t3p-overlay-layout", onResize);

  return {
    add(rawQuote) {
      if (disposed) return false;
      const quote = String(rawQuote || "").trim().slice(0, MAX_QUOTE);
      if (!quote) return false;
      if (items.length >= MAX_ITEMS) {
        options?.notify?.(tr()(`批注篮最多保留 ${MAX_ITEMS} 条`, `Notes basket limit (${MAX_ITEMS}) reached`));
        open = true;
        render();
        return false;
      }
      items.push({ id: ++seq, quote, note: "" });
      open = true;
      render();
      options?.notify?.(tr()(`已加入批注篮（${items.length}/${MAX_ITEMS}）`, `Added to notes (${items.length}/${MAX_ITEMS})`));
      return true;
    },
    getCount() {
      return items.length;
    },
    refreshLang() {
      if (items.length) render();
    },
    dispose() {
      disposed = true;
      items.length = 0;
      if (moTimer) { window.clearTimeout(moTimer); moTimer = 0; }
      if (mo) { mo.disconnect(); mo = null; }
      if (ro) { ro.disconnect(); ro = null; }
      observedConv = null;
      observedComp = null;
      observedHs = null;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("t3p-overlay-layout", onResize);
      root.remove();
    },
  };
}

// ---------- V18: Single-Tilde Numeric Range Guard (prevents ~45%..~60% false <del>) ----------
const T3P_TILDE_NUM_RE = /^\s*[$¥€£+-]?\d[\d.,]*\s*(?:%|k|m|b|ms|s|px|rem|em|gb|mb|kb|万|亿|倍|天|小时|分钟|秒|元|刀)?(?:\s*(?:to|and|or|到|至|-|–|—|~|～)\s*[$¥€£+-]?\d?[\d.,]*\s*(?:%|k|m|b|ms|s|px|rem|em|gb|mb|kb|万|亿|倍|天|小时|分钟|秒|元|刀)?)?\s*$/i;
const T3P_TILDE_LEAD_RE = /^\s*[$¥€£+-]?\d[\d.,]*\s*%?\s*(?:到|至|to|and|–|-)\s*$/i;

function t3pCreateSingleTildeGuard() {
  let disposed = false;
  let timer = 0;
  let mo = null;

  const isTildeCandidate = (el) => {
    if (!el || !el.parentNode) return false;
    if (el.closest && el.closest("pre, code, .t3p-dock, .t3p-modal")) return false;
    if (el.children && el.children.length > 0) return false;
    const txt = String(el.textContent || "");
    if (!txt || txt.length > 48) return false;
    return T3P_TILDE_NUM_RE.test(txt) || T3P_TILDE_LEAD_RE.test(txt);
  };

  const scan = () => {
    if (disposed || typeof document === "undefined" || !document.querySelectorAll) return;
    const dels = document.querySelectorAll(".chat-markdown del, .chat-markdown s, .mock-assistant-text del, .mock-assistant-text s");
    const validMarked = new Set();
    for (const el of dels) {
      if (isTildeCandidate(el)) {
        el.classList.add("t3p-tilde-fixed");
        el.setAttribute("data-t3p-tilde-fixed", "1");
        validMarked.add(el);
      } else if (el.getAttribute("data-t3p-tilde-fixed") === "1") {
        el.removeAttribute("data-t3p-tilde-fixed");
        el.classList.remove("t3p-tilde-fixed");
      }
    }
    const marked = document.querySelectorAll('[data-t3p-tilde-fixed="1"]');
    for (const el of marked) {
      if (!validMarked.has(el)) {
        el.removeAttribute("data-t3p-tilde-fixed");
        el.classList.remove("t3p-tilde-fixed");
      }
    }
  };

  const schedule = () => {
    if (disposed || timer) return;
    timer = window.setTimeout(() => { timer = 0; scan(); }, 180);
  };

  scan();
  if (typeof MutationObserver === "function" && document.body) {
    mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.every((r) => r.target && r.target.closest && r.target.closest(".t3p-dock, .t3p-modal, .t3p-home-studio"))) return;
      schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  return {
    scan,
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      mo?.disconnect();
      if (typeof document !== "undefined" && document.querySelectorAll) {
        document.querySelectorAll('[data-t3p-tilde-fixed="1"]').forEach((el) => {
          el.removeAttribute("data-t3p-tilde-fixed");
          el.classList.remove("t3p-tilde-fixed");
        });
      }
    },
  };
}

// ---------- V19: Windows Smooth Middle-Button Cruise Autoscroll (opt-in, 0fps idle) ----------
function t3pCreateMiddleAutoScroll() {
  let disposed = false;
  let active = false;
  let raf = 0;
  let originX = 0;
  let originY = 0;
  let curY = 0;
  let scroller = null;
  let lastTs = 0;
  let marker = null;

  const findScroller = (start) => {
    let el = start;
    while (el && el !== document.body && el !== document.documentElement) {
      if (typeof getComputedStyle === "function") {
        const cs = getComputedStyle(el);
        const oy = cs?.overflowY || "";
        if ((oy === "auto" || oy === "scroll" || oy === "overlay") && el.scrollHeight > el.clientHeight + 8) {
          return el;
        }
      }
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  };

  const stop = () => {
    active = false;
    if (raf) {
      window.cancelAnimationFrame(raf);
      raf = 0;
    }
    scroller = null;
    lastTs = 0;
    if (marker && marker.parentNode) marker.parentNode.removeChild(marker);
    marker = null;
  };

  const step = (ts) => {
    if (!active || disposed || !scroller) { stop(); return; }
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const dy = curY - originY;
    const abs = Math.abs(dy);
    if (abs > 10) {
      const norm = Math.min(1, (abs - 10) / 180);
      const speed = (dy > 0 ? 1 : -1) * (40 + 1800 * norm * norm * norm);
      try {
        scroller.scrollTop += speed * dt;
      } catch {}
    }
    raf = window.requestAnimationFrame(step);
  };

  const onDown = (ev) => {
    if (disposed || !ev) return;
    if (active) {
      ev.preventDefault?.();
      stop();
      return;
    }
    if (ev.button !== 1) return;
    const tgt = ev.target;
    if (tgt && tgt.closest && tgt.closest("a, button, input, textarea, select, [contenteditable='true'], .t3p-dock, .t3p-modal, .t3p-popover")) return;
    ev.preventDefault?.();
    scroller = findScroller(tgt);
    if (!scroller) return;
    originX = ev.clientX;
    originY = ev.clientY;
    curY = ev.clientY;
    active = true;
    marker = document.createElement("div");
    marker.className = "t3p-midscroll-dot";
    marker.setAttribute("data-t3p-midscroll", "1");
    marker.style.left = Math.round(originX - 12) + "px";
    marker.style.top = Math.round(originY - 12) + "px";
    document.body.appendChild(marker);
    lastTs = 0;
    raf = window.requestAnimationFrame(step);
  };
  const onMove = (ev) => { if (active && ev) curY = ev.clientY; };
  const onKey = (ev) => { if (active && ev && ev.key === "Escape") stop(); };
  const onHide = () => { if (active) stop(); };

  window.addEventListener("mousedown", onDown, true);
  window.addEventListener("mousemove", onMove, { passive: true });
  window.addEventListener("keydown", onKey);
  window.addEventListener("blur", onHide);
  document.addEventListener("visibilitychange", onHide);

  return {
    stop,
    isActive: () => active,
    dispose() {
      disposed = true;
      stop();
      window.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("blur", onHide);
      document.removeEventListener("visibilitychange", onHide);
    },
  };
}

// ---------- V20: Opt-In English Reasoning Translator (zero DOM innerHTML, zero idle work) ----------
const T3P_THOUGHT_SEL = '[data-timeline-row-kind="reasoning"], [data-timeline-row-kind="thinking"], [data-turn-item-type="reasoning"], .mock-thinking-block';

function t3pCreateThoughtTranslator(options) {
  let disposed = false;
  let timer = 0;
  let mo = null;
  let mode = "bilingual";
  const inFlight = new WeakSet();
  const translatedNodes = new WeakMap();
  const reqSeqMap = new WeakMap();
  const tr = () => (options && typeof options.tr === "function" ? options.tr : (zh) => zh);

  const extractRaw = (el) => {
    const clone = el.cloneNode(true);
    clone.querySelectorAll?.(".t3p-thought-zh, .t3p-thought-raw-btn, button, [role='button'], summary").forEach((n) => n.remove());
    return String(clone.textContent || "").trim();
  };

  const clearTranslation = (el) => {
    if (!el) return;
    el.querySelectorAll?.(".t3p-thought-zh").forEach((n) => n.remove());
    el.classList?.remove("t3p-thought-zh-only");
    el.classList?.remove("is-showing-raw");
    translatedNodes.delete(el);
  };

  const isMostlyEnglish = (txt) => {
    const s = String(txt || "").trim();
    if (s.length < 20) return false;
    const latin = (s.match(/[A-Za-z]/g) || []).length;
    const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
    const total = Math.max(1, s.length);
    return latin / total >= 0.45 && cjk / total < 0.15;
  };

  const applyMode = (el, zhWrap, rawText) => {
    if (!el || !zhWrap) return;
    const prevToggle = el.querySelector(".t3p-thought-raw-btn");
    if (prevToggle) prevToggle.remove();
    const isZhOnly = mode === "zh";
    el.classList.toggle("t3p-thought-zh-only", isZhOnly);
    if (isZhOnly) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "t3p-thought-raw-btn";
      btn.setAttribute("data-t3p-thought-toggle", "1");
      btn.textContent = tr()("原文", "Raw");
      btn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const showRaw = el.classList.toggle("is-showing-raw");
        btn.textContent = showRaw ? tr()("收起", "Hide") : tr()("原文", "Raw");
      });
      zhWrap.appendChild(btn);
    }
    zhWrap.setAttribute("data-t3p-src-len", String(rawText.length));
  };

  const translateOne = async (el) => {
    if (disposed || !el || !el.isConnected) return;
    const rawText = extractRaw(el);
    if (!isMostlyEnglish(rawText)) {
      reqSeqMap.set(el, (reqSeqMap.get(el) || 0) + 1);
      clearTranslation(el);
      return;
    }
    const existing = el.querySelector(".t3p-thought-zh");
    const prev = translatedNodes.get(el);
    if (existing && prev && prev.src === rawText) {
      applyMode(el, existing, rawText);
      return;
    }
    if (existing || (prev && prev.src !== rawText)) {
      clearTranslation(el);
    }
    if (inFlight.has(el)) return;
    if (!options || typeof options.translate !== "function") return;
    const seq = (reqSeqMap.get(el) || 0) + 1;
    reqSeqMap.set(el, seq);
    inFlight.add(el);
    try {
      const res = await options.translate(rawText);
      if (disposed || !el.isConnected || reqSeqMap.get(el) !== seq) return;
      const latestRaw = extractRaw(el);
      if (!isMostlyEnglish(latestRaw)) {
        clearTranslation(el);
        return;
      }
      if (latestRaw !== rawText) {
        clearTranslation(el);
        return;
      }
      if (!res || !res.ok || !res.text) return;
      let box = el.querySelector(".t3p-thought-zh");
      if (!box) {
        box = document.createElement("div");
        box.className = "t3p-thought-zh";
        box.setAttribute("data-t3p-thought-zh", "1");
        el.appendChild(box);
      }
      box.textContent = "";
      const tag = document.createElement("span");
      tag.className = "t3p-thought-tag";
      tag.textContent = tr()("译", "ZH");
      const body = document.createElement("span");
      body.className = "t3p-thought-text";
      body.textContent = String(res.text);
      box.appendChild(tag);
      box.appendChild(body);
      translatedNodes.set(el, { src: rawText });
      applyMode(el, box, rawText);
    } finally {
      inFlight.delete(el);
      const invalidated = reqSeqMap.get(el) !== seq;
      if (!disposed && el.isConnected) {
        const curRaw = extractRaw(el);
        const curPrev = translatedNodes.get(el);
        if (!isMostlyEnglish(curRaw)) {
          clearTranslation(el);
        } else if ((!curPrev || curPrev.src !== curRaw) && (curRaw !== rawText || invalidated)) {
          schedule();
        }
      }
    }
  };

  const scan = () => {
    if (disposed || typeof document === "undefined" || !document.querySelectorAll) return;
    const els = document.querySelectorAll(T3P_THOUGHT_SEL);
    for (const el of els) {
      if (!el || (el.closest && el.closest(".t3p-dock, .t3p-modal, .t3p-home-studio"))) continue;
      if (el.parentElement && el.parentElement.closest && el.parentElement.closest(T3P_THOUGHT_SEL)) continue;
      void translateOne(el);
    }
  };

  const schedule = () => {
    if (disposed || timer) return;
    timer = window.setTimeout(() => { timer = 0; scan(); }, 650);
  };

  schedule();
  if (typeof MutationObserver === "function" && document.body) {
    mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.every((r) => r.target && r.target.closest && r.target.closest(".t3p-thought-zh, .t3p-dock, .t3p-modal"))) return;
      schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  return {
    updateState(next) {
      const nextMode = next?.mode === "zh" ? "zh" : "bilingual";
      if (nextMode !== mode) {
        mode = nextMode;
        document.querySelectorAll(T3P_THOUGHT_SEL).forEach((el) => {
          if (el.parentElement && el.parentElement.closest && el.parentElement.closest(T3P_THOUGHT_SEL)) return;
          const box = el.querySelector(".t3p-thought-zh");
          const prev = translatedNodes.get(el);
          if (box && prev) applyMode(el, box, prev.src);
        });
      }
      if (next?.trigger) schedule();
    },
    scanNow: scan,
    dispose() {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      mo?.disconnect();
      document.querySelectorAll(".t3p-thought-zh").forEach((n) => n.remove());
      document.querySelectorAll(".t3p-thought-zh-only, .is-showing-raw").forEach((n) => {
        n.classList.remove("t3p-thought-zh-only");
        n.classList.remove("is-showing-raw");
      });
    },
  };
}

// ---------- V22-a: Floating Reply Heading Outline (h1-h3, zero innerHTML) ----------
function t3pCreateReplyOutline(options) {
  let disposed = false;
  let open = false;
  let timer = 0;
  let mo = null;
  let ro = null;
  let observedConv = null;
  let headings = [];
  let lastSig = "";
  const tr = () => (options && typeof options.tr === "function" ? options.tr : (zh) => zh);

  const root = document.createElement("div");
  root.className = "t3p-outline";
  root.setAttribute("data-t3p-outline", "1");
  root.hidden = true;
  document.body?.appendChild?.(root);

  const collectHeadings = () => {
    const scope = t3pGetConversationBounds().conv || document;
    const raw = scope.querySelectorAll ? scope.querySelectorAll(".chat-markdown h1, .chat-markdown h2, .chat-markdown h3, .mock-assistant-text h1, .mock-assistant-text h2, .mock-assistant-text h3, [data-message-role='assistant'] h1, [data-message-role='assistant'] h2, [data-message-role='assistant'] h3") : [];
    const seen = new Set();
    const out = [];
    for (const el of raw) {
      if (!el || seen.has(el)) continue;
      if (el.closest?.(".t3p-dock, .t3p-modal, .t3p-popover, .t3p-home-studio, [data-side-chat-pane]")) continue;
      const text = String(el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 64);
      if (!text) continue;
      seen.add(el);
      const lvl = Math.min(3, Math.max(1, Number(String(el.tagName || "H2").slice(1)) || 2));
      out.push({ el, text, lvl });
      if (out.length >= 36) break;
    }
    return out;
  };

  const alignOutline = () => {
    if (disposed || !headings.length) return;
    const b = t3pGetConversationBounds();
    if (b.width < 560 || b.modalOpen || b.popR || (b.dockR && b.width < 680)) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    const topPx = Math.round(Math.max(52, b.topbarB + 8, b.findR ? b.findR.bottom + 8 : 0));
    root.style.top = topPx + "px";
    root.style.right = Math.max(12, Math.round(b.vw - b.effRight) + 14) + "px";
    const panelEl = root.querySelector?.('[data-t3p-outline-panel="1"]') || null;
    if (panelEl) {
      const floorY = Math.min(b.vh - 16, b.compR ? b.compR.top - 12 : b.vh, b.bannerTop !== null ? b.bannerTop - 12 : b.vh);
      panelEl.style.maxHeight = Math.max(96, Math.min(280, Math.round(floorY - topPx - 46))) + "px";
    }
    if (typeof ResizeObserver === "function" && b.conv !== observedConv) {
      if (ro) ro.disconnect();
      observedConv = b.conv;
      if (b.conv) {
        ro = new ResizeObserver(alignOutline);
        ro.observe(b.conv);
      } else {
        ro = null;
      }
    }
  };

  const render = (force = false) => {
    if (disposed) return;
    headings = collectHeadings();
    if (headings.length < 3) {
      open = false;
      lastSig = "";
      root.hidden = true;
      root.textContent = "";
      return;
    }
    const sig = `${open ? 1 : 0}|${headings.map((x) => `${x.lvl}:${x.text}`).join("§")}`;
    if (!force && sig === lastSig) {
      alignOutline();
      return;
    }
    lastSig = sig;
    root.textContent = "";
    const t = tr();

    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "t3p-outline-pill" + (open ? " is-open" : "");
    pill.setAttribute("data-t3p-outline-pill", "1");
    pill.setAttribute("aria-expanded", open ? "true" : "false");
    pill.textContent = t(`大纲 · ${headings.length}`, `Outline · ${headings.length}`);
    pill.addEventListener("click", () => { open = !open; render(true); try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {} });
    root.appendChild(pill);

    if (open) {
      const panel = document.createElement("div");
      panel.className = "t3p-outline-panel";
      panel.setAttribute("data-t3p-outline-panel", "1");

      const hd = document.createElement("div");
      hd.className = "t3p-outline-hd";
      const hdLbl = document.createElement("span");
      hdLbl.textContent = t("本页标题", "Headings");
      hd.appendChild(hdLbl);
      if (typeof options?.onOpenFind === "function") {
        const findBtn = document.createElement("button");
        findBtn.type = "button";
        findBtn.className = "t3p-outline-act";
        findBtn.setAttribute("data-t3p-outline-find", "1");
        findBtn.textContent = t("查找", "Find");
        findBtn.addEventListener("click", (ev) => {
          ev.stopPropagation?.();
          open = false;
          render(true);
          options.onOpenFind();
        });
        hd.appendChild(findBtn);
      }
      panel.appendChild(hd);

      const list = document.createElement("div");
      list.className = "t3p-outline-list";
      headings.forEach((hdItem, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `t3p-outline-item is-h${hdItem.lvl}`;
        btn.setAttribute("data-t3p-outline-idx", String(idx));
        btn.textContent = hdItem.text;
        btn.title = hdItem.text;
        btn.addEventListener("click", () => {
          const live = collectHeadings()[idx]?.el || hdItem.el;
          if (live && typeof live.scrollIntoView === "function") {
            try { live.scrollIntoView({ behavior: "smooth", block: "start" }); } catch { live.scrollIntoView(); }
          }
          open = false;
          render(true);
        });
        list.appendChild(btn);
      });
      panel.appendChild(list);
      root.appendChild(panel);
    }
    alignOutline();
  };

  const schedule = () => {
    if (disposed || timer) return;
    timer = window.setTimeout(() => { timer = 0; render(false); }, 280);
  };
  const onDocClick = (ev) => {
    if (open && ev?.target && root.contains && !root.contains(ev.target)) {
      open = false;
      render(true);
    }
  };
  const onKey = (ev) => {
    if (open && ev?.key === "Escape") {
      open = false;
      render(true);
    }
  };
  const onResize = () => alignOutline();

  if (typeof MutationObserver === "function" && document.body) {
    mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.length > 0 && recs.every((r) => root.contains?.(r.target))) return;
      schedule();
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }
  document.addEventListener?.("pointerdown", onDocClick, true);
  window.addEventListener?.("keydown", onKey);
  window.addEventListener?.("resize", onResize, { passive: true });
  window.addEventListener?.("t3p-overlay-layout", onResize);
  render(true);

  return {
    updateState() {
      schedule();
    },
    refreshLang() {
      if (headings.length >= 3) render(true);
    },
    dispose() {
      disposed = true;
      if (timer) { window.clearTimeout(timer); timer = 0; }
      if (mo) { mo.disconnect(); mo = null; }
      if (ro) { ro.disconnect(); ro = null; }
      observedConv = null;
      document.removeEventListener?.("pointerdown", onDocClick, true);
      window.removeEventListener?.("keydown", onKey);
      window.removeEventListener?.("resize", onResize);
      window.removeEventListener?.("t3p-overlay-layout", onResize);
      root.remove?.();
    },
  };
}

// ---------- V22-b: In-Page Keyword & Code-Symbol Highlighter (CSS.highlights, zero DOM mutation) ----------
function t3pCreateInPageFind(options) {
  const MAX_MATCHES = 300;
  const HL_ALL = "t3p-find";
  const HL_CUR = "t3p-find-cur";
  let disposed = false;
  let isOpen = false;
  let codeOnly = false;
  let query = "";
  let matches = [];
  let curIdx = -1;
  let timer = 0;
  const tr = () => (options && typeof options.tr === "function" ? options.tr : (zh) => zh);

  const bar = document.createElement("div");
  bar.className = "t3p-findbar";
  bar.setAttribute("data-t3p-findbar", "1");
  bar.setAttribute("role", "search");
  bar.hidden = true;

  const input = document.createElement("input");
  input.type = "search";
  input.className = "t3p-find-input";
  input.setAttribute("data-t3p-find-input", "1");

  const codeBtn = document.createElement("button");
  codeBtn.type = "button";
  codeBtn.className = "t3p-find-btn t3p-find-code";
  codeBtn.setAttribute("data-t3p-find-code", "1");

  const countEl = document.createElement("span");
  countEl.className = "t3p-find-count t3p-mono t3p-num";
  countEl.setAttribute("data-t3p-find-count", "1");

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "t3p-find-btn";
  prevBtn.setAttribute("data-t3p-find-prev", "1");
  prevBtn.textContent = "↑";

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "t3p-find-btn";
  nextBtn.setAttribute("data-t3p-find-next", "1");
  nextBtn.textContent = "↓";

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "t3p-find-btn";
  closeBtn.setAttribute("data-t3p-find-close", "1");
  closeBtn.textContent = "×";

  bar.appendChild(input);
  bar.appendChild(codeBtn);
  bar.appendChild(countEl);
  bar.appendChild(prevBtn);
  bar.appendChild(nextBtn);
  bar.appendChild(closeBtn);
  document.body?.appendChild?.(bar);

  const hasHighlights = () =>
    typeof CSS !== "undefined" && Boolean(CSS.highlights) && typeof Highlight === "function";

  const clearHighlights = () => {
    if (hasHighlights()) {
      try { CSS.highlights.delete(HL_ALL); } catch {}
      try { CSS.highlights.delete(HL_CUR); } catch {}
    }
  };

  const syncLabels = () => {
    const t = tr();
    input.placeholder = t("查找对话或代码…", "Find in chat or code…");
    input.setAttribute("aria-label", t("页内查找", "In-page find"));
    codeBtn.textContent = t("仅代码", "Code");
    codeBtn.setAttribute("aria-pressed", codeOnly ? "true" : "false");
    codeBtn.classList.toggle("is-on", codeOnly);
    prevBtn.setAttribute("aria-label", t("上一处", "Previous match"));
    nextBtn.setAttribute("aria-label", t("下一处", "Next match"));
    closeBtn.setAttribute("aria-label", t("关闭", "Close"));
  };

  let ro = null;
  let observedConv = null;
  const alignBar = () => {
    if (disposed || !isOpen) return;
    const b = t3pGetConversationBounds();
    const maxW = Math.max(240, Math.min(390, b.width - 24));
    bar.style.maxWidth = Math.round(maxW) + "px";
    bar.style.top = Math.round(Math.max(52, b.topbarB + 8)) + "px";
    const rightPx = Math.max(12, Math.round(b.vw - b.effRight) + 12);
    bar.style.right = rightPx + "px";
    if (typeof ResizeObserver === "function" && b.conv !== observedConv) {
      if (ro) ro.disconnect();
      observedConv = b.conv;
      if (b.conv) {
        ro = new ResizeObserver(alignBar);
        ro.observe(b.conv);
      } else {
        ro = null;
      }
    }
  };

  const applyHighlights = () => {
    if (!query) {
      countEl.textContent = "";
      clearHighlights();
      return;
    }
    const cappedSuffix = matches.length >= MAX_MATCHES ? "+" : "";
    countEl.textContent = matches.length ? `${curIdx + 1}/${matches.length}${cappedSuffix}` : "0/0";
    if (!hasHighlights()) return;
    clearHighlights();
    if (!matches.length) return;
    const allRanges = [];
    let curRange = null;
    matches.forEach((m, i) => {
      try {
        const r = document.createRange();
        r.setStart(m.node, m.start);
        r.setEnd(m.node, m.end);
        if (i === curIdx) curRange = r;
        else allRanges.push(r);
      } catch {}
    });
    if (allRanges.length) {
      try { CSS.highlights.set(HL_ALL, new Highlight(...allRanges)); } catch {}
    }
    if (curRange) {
      try { CSS.highlights.set(HL_CUR, new Highlight(curRange)); } catch {}
    }
  };

  const scrollToActive = () => {
    if (curIdx < 0 || !matches[curIdx]) return;
    const node = matches[curIdx].node;
    const hostEl = node?.parentElement || null;
    if (hostEl && typeof hostEl.scrollIntoView === "function") {
      try { hostEl.scrollIntoView({ behavior: "smooth", block: "center" }); } catch { hostEl.scrollIntoView(); }
    }
  };

  const runSearch = (keepIndex = false) => {
    if (disposed || !isOpen) return;
    matches = [];
    const q = query.trim().toLowerCase();
    if (!q || typeof document.createTreeWalker !== "function" || typeof NodeFilter === "undefined") {
      curIdx = -1;
      applyHighlights();
      return;
    }
    const scope = t3pGetConversationBounds().conv || document.body;
    const roots = scope?.querySelectorAll
      ? scope.querySelectorAll(".chat-markdown, [data-message-role], .mock-user-msg, .mock-assistant-text, .mock-codeblock")
      : [];
    const seenNodes = new Set();
    for (const rootEl of roots) {
      if (!rootEl || rootEl.closest?.(".t3p-dock, .t3p-modal, .t3p-popover, .t3p-home-studio, [data-side-chat-pane]")) continue;
      const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
      let node = walker.nextNode();
      while (node && matches.length < MAX_MATCHES) {
        if (!seenNodes.has(node)) {
          seenNodes.add(node);
          const p = node.parentElement;
          if (
            p &&
            !p.closest?.(".t3p-findbar, .t3p-outline, .t3p-basket, .t3p-turnbar, .t3p-plaque, .t3p-code-bar, [data-t3p-code-gutter='1'], input, textarea, script, style") &&
            (!codeOnly || Boolean(p.closest?.("code, pre")))
          ) {
            const txt = String(node.nodeValue || "").toLowerCase();
            let pos = 0;
            while (pos < txt.length && matches.length < MAX_MATCHES) {
              const hit = txt.indexOf(q, pos);
              if (hit < 0) break;
              matches.push({ node, start: hit, end: hit + q.length });
              pos = hit + q.length;
            }
          }
        }
        node = walker.nextNode();
      }
      if (matches.length >= MAX_MATCHES) break;
    }
    if (!matches.length) curIdx = -1;
    else if (!keepIndex || curIdx < 0 || curIdx >= matches.length) curIdx = 0;
    applyHighlights();
    if (matches.length) scrollToActive();
  };

  const step = (delta) => {
    if (!matches.length) return;
    curIdx = (curIdx + delta + matches.length) % matches.length;
    applyHighlights();
    scrollToActive();
  };

  const openBar = () => {
    if (disposed) return;
    isOpen = true;
    syncLabels();
    bar.hidden = false;
    alignBar();
    try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {}
    input.focus?.();
    input.select?.();
    if (query.trim()) runSearch(true);
  };

  const closeBar = () => {
    isOpen = false;
    if (timer) { window.clearTimeout(timer); timer = 0; }
    bar.hidden = true;
    matches = [];
    curIdx = -1;
    clearHighlights();
    try { window.dispatchEvent?.(new Event("t3p-overlay-layout")); } catch {}
  };

  const onInput = () => {
    if (disposed || !isOpen) return;
    query = String(input.value || "");
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = 0;
      if (disposed || !isOpen) return;
      runSearch(false);
    }, 80);
  };
  const onInputKey = (ev) => {
    if (ev.key === "Enter") {
      ev.preventDefault?.();
      step(ev.shiftKey ? -1 : 1);
    } else if (ev.key === "Escape") {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      closeBar();
    }
  };
  const onCodeToggle = () => {
    codeOnly = !codeOnly;
    syncLabels();
    runSearch(false);
  };
  const onPrev = () => step(-1);
  const onNext = () => step(1);
  const onResize = () => alignBar();

  input.addEventListener?.("input", onInput);
  input.addEventListener?.("keydown", onInputKey);
  codeBtn.addEventListener?.("click", onCodeToggle);
  prevBtn.addEventListener?.("click", onPrev);
  nextBtn.addEventListener?.("click", onNext);
  closeBtn.addEventListener?.("click", closeBar);
  window.addEventListener?.("resize", onResize, { passive: true });
  syncLabels();

  return {
    open: openBar,
    close: closeBar,
    isOpen: () => isOpen,
    refreshLang() { syncLabels(); },
    dispose() {
      disposed = true;
      if (timer) { window.clearTimeout(timer); timer = 0; }
      if (ro) { ro.disconnect(); ro = null; }
      observedConv = null;
      clearHighlights();
      input.removeEventListener?.("input", onInput);
      input.removeEventListener?.("keydown", onInputKey);
      codeBtn.removeEventListener?.("click", onCodeToggle);
      prevBtn.removeEventListener?.("click", onPrev);
      nextBtn.removeEventListener?.("click", onNext);
      closeBtn.removeEventListener?.("click", closeBar);
      window.removeEventListener?.("resize", onResize);
      bar.remove?.();
    },
  };
}

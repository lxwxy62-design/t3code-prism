// T3 Prism v0.22.4 — Pure-English carrier-matched Starlight Energy Reasoning Effort Slider (composer.effort replace slot).
// Loaded in strict mode after toolbox.js and before settings.js. Zero external dependencies.

function t3pComputeEffortMetrics(index, count) {
  const n = Math.max(0, Math.trunc(Number(count)) || 0);
  const idx = n <= 0 ? 0 : Math.max(0, Math.min(n - 1, Math.trunc(Number(index)) || 0));
  const pos = n <= 1 ? 0.5 : idx / (n - 1);
  const tier = n <= 1 || idx === 0 ? "low" : pos >= 0.72 || idx === n - 1 ? "high" : "mid";
  const starOpacity = tier === "low" ? 0 : tier === "high" ? 1 : Number((0.35 + pos * 0.45).toFixed(2));
  return { count: n, index: idx, pos, tier, starOpacity };
}

function t3pEffortPosFromY(clientY, rect, count) {
  const n = Math.max(0, Math.trunc(Number(count)) || 0);
  if (!rect || !rect.height || n <= 1) return 0.5;
  const cap = rect.height / (2 * n);
  const span = Math.max(1, rect.height - 2 * cap);
  return t3pClamp((rect.bottom - cap - clientY) / span, 0, 1);
}

function t3pReadPickerModelName(node) {
  if (!node || typeof node.closest !== "function") return "";
  const panel = node.closest("[data-model-picker-effort]");
  if (!panel) return "";
  const sub = panel.querySelector(':scope > div:first-child > div > span[dir="auto"] + span');
  return sub ? String(sub.textContent || "").trim() : "";
}

const T3P_EFFORT_CJK_RE = /[\u1100-\u11ff\u2e80-\u2eff\u3000-\u303f\u3040-\u30ff\u3130-\u318f\u31f0-\u31ff\u3400-\u4dbf\u4e00-\u9fff\ua960-\ua97f\uac00-\ud7ff\uf900-\ufaff\uff00-\uffef]|\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u;
const T3P_EFFORT_EN = new Map([
  ["on", "On"],
  ["\u5f00", "On"],
  ["\u5f00\u542f", "On"],
  ["off", "Off"],
  ["\u5173", "Off"],
  ["\u5173\u95ed", "Off"],
  ["provider-default", "Provider default"],
  ["provider default", "Provider default"],
  ["\u8ddf\u968f\u63d0\u4f9b\u65b9", "Provider default"],
  ["default", "Default"],
  ["\u9ed8\u8ba4", "Default"],
  ["minimal", "Minimal"],
  ["\u6700\u4f4e", "Minimal"],
  ["low", "Low"],
  ["\u4f4e", "Low"],
  ["medium", "Medium"],
  ["\u4e2d", "Medium"],
  ["high", "High"],
  ["\u9ad8", "High"],
  ["xhigh", "Extra High"],
  ["extra-high", "Extra High"],
  ["extra high", "Extra High"],
  ["\u6781\u9ad8", "Extra High"],
  ["max", "Max"],
  ["\u6700\u5927", "Max"],
  ["ultra", "Ultra"],
  ["\u8d85\u5f3a", "Ultra"],
  ["persistent", "Persistent"],
  ["\u6301\u7eed", "Persistent"],
]);

function t3pEffortEnglishLabel(step) {
  const rawLabel = String(step?.label || "").trim();
  const rawId = String(step?.id || "").trim();
  const byLabel = T3P_EFFORT_EN.get(rawLabel.toLowerCase());
  const byId = T3P_EFFORT_EN.get(rawId.toLowerCase());
  if (rawLabel && !T3P_EFFORT_CJK_RE.test(rawLabel)) return rawLabel;
  if (byLabel) return byLabel;
  if (byId) return byId;
  if (rawId && !T3P_EFFORT_CJK_RE.test(rawId)) {
    return rawId
      .replace(/[-_]+/g, " ")
      .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
  }
  return rawLabel || rawId ? "Custom" : "Default";
}

function t3pEffortEnglishHint(rawHint) {
  const s = String(rawHint || "").trim();
  if (!s || T3P_EFFORT_CJK_RE.test(s)) return "";
  return s;
}

function T3PPrismEffortSlider({ host, useStore, label, steps, activeIndex, disabled, select }) {
  const { React, h } = host;
  const snap = useStore();
  const rootRef = React.useRef(null);
  const trackRef = React.useRef(null);
  const inputRef = React.useRef(null);
  const dragState = React.useRef({ pointerId: null, startY: 0, moved: false });
  const [dragPos, setDragPos] = React.useState(null);
  const [pickedModel, setPickedModel] = React.useState("");

  React.useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl || typeof rootEl.closest !== "function") return undefined;
    const panel = rootEl.closest("[data-model-picker-effort]");
    const sync = () => {
      const next = t3pReadPickerModelName(rootEl);
      setPickedModel((prev) => (prev === next ? prev : next));
    };
    sync();
    if (!panel || typeof MutationObserver !== "function") return undefined;
    const header = panel.firstElementChild;
    if (!header) return undefined;
    const mo = new MutationObserver(sync);
    mo.observe(header, { childList: true, characterData: true, subtree: true });
    return () => mo.disconnect();
  }, [steps, activeIndex]);

  const resolvedTone = t3pResolveCarrierTone(
    snap.accentTone,
    pickedModel ? "" : snap.active?.driver,
    pickedModel || snap.active?.model
  );
  const list = Array.isArray(steps) && steps.length ? steps : [];
  const n = list.length;
  const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
  const isZh = lang !== "en";
  const isReasoning = /^(reasoning( effort)?|effort|\u63a8\u7406\u5f3a\u5ea6)$/i.test(String(label || "").trim());
  const rawHeading = String(label || "").trim();
  const heading = isReasoning || !rawHeading || T3P_EFFORT_CJK_RE.test(rawHeading) ? "Reasoning effort" : rawHeading;
  const a11yHeading = isReasoning && isZh ? "\u63a8\u7406\u5f3a\u5ea6" : heading;
  // Always keep provider step order and IDs, normalizing display labels to pure English.
  const nameOf = (step) => t3pEffortEnglishLabel(step);
  const index = Math.max(0, Math.min(Math.max(0, n - 1), Math.trunc(Number(activeIndex)) || 0));

  const posAt = (i) => (n <= 1 ? 0.5 : i / (n - 1));
  const idxFromPos = (p) => (n <= 1 ? 0 : Math.round(t3pClamp(p, 0, 1) * (n - 1)));
  const activeDragPos = disabled ? null : dragPos;
  const dragging = activeDragPos !== null;
  const pos = dragging ? activeDragPos : posAt(index);
  const displayIndex = dragging ? idxFromPos(pos) : index;
  const energy = t3pComputeEffortMetrics(displayIndex, n);
  const dragStars = energy.tier === "low" ? 0 : energy.tier === "high" ? 1 : Number((0.35 + pos * 0.45).toFixed(2));
  const locked = !!disabled || n < 2 || typeof select !== "function";
  const commit = (i) => {
    if (!locked && Number.isInteger(i) && i >= 0 && i < n && i !== index) select(i);
  };

  React.useEffect(() => {
    const onKey = (ev) => {
      if (ev.target !== inputRef.current || ev.altKey || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      const val = Number(ev.target.value);
      if ((ev.key === "ArrowUp" && val < n - 1) || (ev.key === "ArrowDown" && val > 0)) ev.stopPropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [n]);

  const readDragPos = (clientY) => t3pEffortPosFromY(clientY, trackRef.current?.getBoundingClientRect?.(), n);

  const onPtrDown = (ev) => {
    if (locked || (ev.pointerType === "mouse" && ev.button !== 0) || dragState.current.pointerId != null) return;
    try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch { return; }
    ev.preventDefault();
    ev.currentTarget.focus?.({ preventScroll: true });
    dragState.current = { pointerId: ev.pointerId, startY: ev.clientY, moved: false };
  };
  const onPtrMove = (ev) => {
    const d = dragState.current;
    if (d.pointerId !== ev.pointerId) return;
    if (!d.moved && Math.abs(ev.clientY - d.startY) >= 2) d.moved = true;
    if (d.moved) setDragPos(readDragPos(ev.clientY));
  };
  const onPtrUp = (ev) => {
    const d = dragState.current;
    if (d.pointerId !== ev.pointerId) return;
    d.pointerId = null;
    const target = idxFromPos(readDragPos(ev.clientY));
    setDragPos(null);
    commit(target);
  };
  const onPtrCancel = (ev) => {
    if (dragState.current.pointerId !== ev.pointerId) return;
    dragState.current.pointerId = null;
    setDragPos(null);
  };

  const curStep = list[displayIndex] || {};
  const hint = t3pEffortEnglishHint(curStep.description);
  const spoken = [nameOf(curStep), curStep.isDefault && "default"].filter(Boolean).join(" · ");
  const rawStyle = String(snap.effortStyle || "starlight").toLowerCase();
  const modelForStyle = String(pickedModel || snap.active?.model || "");
  const resolvedStyle =
    rawStyle === "crystal"
      ? "crystal"
      : rawStyle === "auto" && /orchestrator|\bauto\b/i.test(modelForStyle)
      ? "crystal"
      : "starlight";
  if (!n) return null;

  return h(
    "div",
    {
      ref: rootRef,
      className: "t3p-effort",
      "data-t3p-effort-slider": "1",
      "data-t3p-tone": resolvedTone,
      "data-style": resolvedStyle,
      "data-tier": energy.tier,
      "data-motion": snap.vialSensitivity,
      "data-disabled": locked ? "true" : undefined,
      style: {
        "--t3p-eff-count": n,
        "--t3p-eff-pos": pos,
        "--t3p-eff-stars": String(dragging ? dragStars : energy.starOpacity),
      },
    },
    h(
      "div",
      { className: "t3p-effort-body" },
      h(
        "div",
        { ref: trackRef, className: "t3p-effort-track", "data-dragging": dragging ? "true" : undefined },
        h(
          "div",
          { className: "t3p-effort-rail", "aria-hidden": "true" },
          h(
            "div",
            { className: "t3p-effort-fill" },
            h("span", { className: "t3p-effort-stars t3p-effort-stars-a", "aria-hidden": "true" }),
            h("span", { className: "t3p-effort-stars t3p-effort-stars-b", "aria-hidden": "true" }),
            h("span", { className: "t3p-effort-sheen", "aria-hidden": "true" })
          )
        ),
        list.map((s, i) =>
          h("span", {
            key: s.id || i,
            className: "t3p-effort-dot" + (i === displayIndex ? " is-active" : i < displayIndex ? " is-filled" : ""),
            style: { "--t3p-dot-pos": posAt(i) },
          })
        ),
        h("div", { className: "t3p-effort-pointer", "aria-hidden": "true" }, h("div", { className: "t3p-effort-thumb" })),
        h("input", {
          ref: inputRef,
          type: "range",
          className: "t3p-effort-input",
          min: 0,
          max: Math.max(0, n - 1),
          step: 1,
          value: displayIndex,
          disabled: locked,
          "aria-orientation": "vertical",
          "aria-label": a11yHeading,
          "aria-valuetext": spoken,
          "data-effort-row": "true",
          "data-effort-level": nameOf(curStep),
          onChange: (ev) => commit(Number(ev.target.value)),
          onPointerDown: onPtrDown,
          onPointerMove: onPtrMove,
          onPointerUp: onPtrUp,
          onPointerCancel: onPtrCancel,
          onLostPointerCapture: onPtrCancel,
        })
      ),
      h(
        "div",
        { className: "t3p-effort-labels" },
        list.map((s, i) =>
          h(
            "button",
            {
              key: s.id || i,
              className: "t3p-effort-label" + (i === displayIndex ? " is-active" : ""),
              "data-t3p-effort-step": String(s.id || i),
              type: "button",
              tabIndex: -1,
              disabled: locked,
              "aria-pressed": i === displayIndex ? "true" : "false",
              style: { gridRow: String(n - i) },
              onClick: () => { inputRef.current?.focus?.({ preventScroll: true }); commit(i); },
            },
            h("span", { className: "t3p-effort-name" }, nameOf(s)),
            s.isDefault ? h("span", { className: "t3p-effort-default" }, "Default") : null
          )
        )
      )
    ),
    hint ? h("p", { className: "t3p-effort-hint" }, hint) : null
  );
}

// T3 Prism v0.22.4 — Scheme-A flat-bottom crystal cup, global Hit Rate terminology,
// dual-window passive host quota block, DB/stream telemetry & 280ms big card (MIT).

function T3PIcon({ h, name, size = 14, color = "currentColor" }) {
  const strokeProps = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 1.75,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    style: { flexShrink: 0, display: "block" },
  };
  switch (name) {
    case "prism":
      return h(
        "svg",
        strokeProps,
        h("path", { d: "M4.8 5.2 8.2 3.2h7.6l3.4 2-.9 13.5-3.3 2.1H9l-3.3-2.1Z" }),
        h("path", { d: "m4.8 5.2 3.4 1.9h7.6l3.4-1.9M8.2 7.1l.8 13.7m6.8-13.7-.8 13.7" }),
        h("path", { d: "m5.5 12.2 3.1 1.6h6.8l3.1-1.6-.6 6.1-2.9 1.6H9l-2.9-1.6Z", fill: "currentColor", fillOpacity: "0.28", stroke: "none" })
      );
    case "backdrop":
      return h(
        "svg",
        strokeProps,
        h("rect", { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5 }),
        h("circle", { cx: 8.5, cy: 9.5, r: 1.6 }),
        h("path", { d: "m4 17 5-4.5 3.5 3 2.5-2.2 5 3.7" })
      );
    case "zap":
      return h("svg", strokeProps, h("polygon", { points: "13 2 4 14 11 14 10 22 20 10 13 10 13 2" }));
    case "compact":
      return h("svg", strokeProps, h("path", { d: "M4 14h6v6" }), h("path", { d: "M20 10h-6V4" }), h("path", { d: "M14 10l7-7" }), h("path", { d: "M3 21l7-7" }));
    case "vial":
      return h("svg", strokeProps, h("rect", { x: 8.5, y: 3, width: 7, height: 18, rx: 3.5 }), h("line", { x1: 8.5, y1: 13, x2: 15.5, y2: 13 }));
    case "bar":
      return h("svg", strokeProps, h("rect", { x: 3, y: 8.5, width: 18, height: 7, rx: 3.5 }), h("line", { x1: 12, y1: 8.5, x2: 12, y2: 15.5 }));
    case "chevron":
      return h("svg", strokeProps, h("polyline", { points: "9 18 15 12 9 6" }));
    case "append":
      return h("svg", strokeProps, h("path", { d: "M5 12h14" }), h("path", { d: "M13 6l6 6-6 6" }));
    case "dock":
      return h("svg", strokeProps, h("rect", { x: 3, y: 4, width: 18, height: 16, rx: 2 }), h("line", { x1: 15, y1: 4, x2: 15, y2: 20 }));
    case "center":
      return h("svg", strokeProps, h("rect", { x: 5, y: 5, width: 14, height: 14, rx: 2 }), h("rect", { x: 8.5, y: 8.5, width: 7, height: 7, rx: 1 }));
    case "sliders":
      return h("svg", strokeProps, h("line", { x1: 4, y1: 7, x2: 20, y2: 7 }), h("line", { x1: 4, y1: 17, x2: 20, y2: 17 }), h("circle", { cx: 9, cy: 7, r: 2.2 }), h("circle", { cx: 15, cy: 17, r: 2.2 }));
    case "close":
      return h("svg", strokeProps, h("line", { x1: 6, y1: 6, x2: 18, y2: 18 }), h("line", { x1: 18, y1: 6, x2: 6, y2: 18 }));
    case "flask":
      return h("svg", strokeProps, h("path", { d: "M9 3h6" }), h("path", { d: "M10 3v6.5L5.2 18.2A2 2 0 0 0 7 21h10a2 2 0 0 0 1.8-2.8L14 9.5V3" }), h("line", { x1: 7.5, y1: 15, x2: 16.5, y2: 15 }));
    case "threads":
      return h("svg", strokeProps, h("path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" }));
    case "radar":
      return h("svg", strokeProps, h("circle", { cx: 12, cy: 12, r: 9 }), h("circle", { cx: 12, cy: 12, r: 4 }), h("line", { x1: 12, y1: 12, x2: 18.3, y2: 5.7 }));
    case "copy":
      return h("svg", strokeProps, h("rect", { x: 9, y: 9, width: 11, height: 11, rx: 2 }), h("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }));
    case "pin":
      return h("svg", strokeProps, h("path", { d: "M12 17v5" }), h("path", { d: "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 0-2H8a1 1 0 0 0 0 2h1z" }));
    case "quota":
      return h("svg", strokeProps, h("path", { d: "M12 14l4-4" }), h("path", { d: "M3.34 19a10 10 0 1 1 17.32 0" }));
    case "bolt":
      return h("svg", strokeProps, h("polygon", { points: "13 2 3 14 12 14 11 22 21 10 12 10 13 2" }));
    case "download":
      return h("svg", strokeProps, h("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }), h("polyline", { points: "7 10 12 15 17 10" }), h("line", { x1: 12, y1: 15, x2: 12, y2: 3 }));
    case "upload":
      return h("svg", strokeProps, h("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }), h("polyline", { points: "17 8 12 3 7 8" }), h("line", { x1: 12, y1: 3, x2: 12, y2: 15 }));
    case "reset":
      return h("svg", strokeProps, h("path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }), h("polyline", { points: "3 3 3 8 8 8" }));
    case "gear":
      return h(
        "svg",
        strokeProps,
        h("circle", { cx: 12, cy: 12, r: 3.1 }),
        h("path", { d: "M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" })
      );
    case "eye":
      return h(
        "svg",
        strokeProps,
        h("path", { d: "M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" }),
        h("circle", { cx: 12, cy: 12, r: 3 })
      );
    case "eyecare":
      return h(
        "svg",
        strokeProps,
        h("path", { d: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" }),
        h("path", { d: "M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" })
      );
    case "chevronDown":
      return h("svg", strokeProps, h("polyline", { points: "6 9 12 15 18 9" }));
    default:
      return h("svg", strokeProps, h("circle", { cx: 12, cy: 12, r: 6 }));
  }
}

function t3pIsDarkMode() {
  if (typeof document === "undefined") return false;
  const root = document.documentElement;
  if (root.classList.contains("dark") || root.getAttribute("data-theme") === "dark") return true;
  if (root.classList.contains("light") || root.getAttribute("data-theme") === "light") return false;
  try {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  } catch {
    return false;
  }
}

function t3pUseDarkMode(React) {
  const [dark, setDark] = React.useState(() => t3pIsDarkMode());
  React.useEffect(() => {
    const sync = () => setDark(t3pIsDarkMode());
    sync();
    let mo = null;
    if (typeof MutationObserver === "function" && typeof document !== "undefined" && document.documentElement) {
      mo = new MutationObserver(sync);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    }
    let mq = null;
    try {
      mq = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)");
      if (mq && mq.addEventListener) mq.addEventListener("change", sync);
    } catch {}
    return () => {
      try { mo?.disconnect(); } catch {}
      try { mq?.removeEventListener?.("change", sync); } catch {}
    };
  }, []);
  return dark;
}

function t3pSliceToIndex(sliceKey) {
  if (sliceKey === "uncached") return 0;
  if (sliceKey === "cached") return 1;
  if (sliceKey === "output") return 2;
  return -1;
}

function t3pClampPos(rect, popW, popH, gap) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const margin = 8;
  const effW = Math.min(popW, Math.max(240, vw - margin * 2));
  let left = rect.right - effW;
  if (left < margin) left = margin;
  if (left + effW > vw - margin) left = Math.max(margin, vw - margin - effW);
  let top = rect.top - popH - gap;
  if (top < margin) top = Math.min(vh - margin - popH, rect.bottom + gap);
  if (top < margin) top = margin;
  return { left: Math.round(left), top: Math.round(top) };
}

function t3pStatusWord(metrics, working, compacting, tr) {
  const say = typeof tr === "function" ? tr : (zh, en) => en;
  if (compacting) return say("压缩中", "Compacting");
  if (!metrics.hasData) return say("待命", "Standby");
  if (metrics.critical) return say("预警", "Guard");
  if (working) return say("输出中", "Streaming");
  return say("空闲", "Idle");
}

function T3PVialCanvas(props) {
  const {
    h,
    React,
    metrics,
    working,
    compacting,
    sensitivity,
    variant,
    vialStyle,
    isDark,
    accentTone,
    stirSignal,
    sloshImpulse,
    hoveredSlice,
    draftFocus,
    interactive,
    onRendererMode,
  } = props;

  const isHero = variant === "hero";
  const miniStyle = vialStyle === "capsule" ? "capsule" : vialStyle === "ring" ? "ring" : "tube";
  const cssW = isHero ? (props.heroW || 96) : miniStyle === "capsule" ? 22 : miniStyle === "ring" ? 16 : 16;
  const cssH = isHero ? (props.heroH || 220) : miniStyle === "capsule" ? 7 : miniStyle === "ring" ? 16 : 22;

  const [glGen, setGlGen] = React.useState(0);
  const canvasRef = React.useRef(null);
  const opticalRef = React.useRef(null);
  const simRef = React.useRef(null);
  const rafRef = React.useRef(0);
  const propsRef = React.useRef(props);
  const parallaxRef = React.useRef({ x: 0, y: 0 });
  const lastFrameRef = React.useRef(0);
  const lastSloshTickRef = React.useRef(0);
  const initializedRef = React.useRef(false);

  propsRef.current = props;
  if (!simRef.current) simRef.current = t3pCreateWaterSim(isHero ? 24 : 16);

  const [reducedMotion, setReducedMotion] = React.useState(() => {
    try {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  });
  React.useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = (e) => setReducedMotion(Boolean(e?.matches));
    setReducedMotion(Boolean(mq.matches));
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    }
    if (typeof mq.addListener === "function") {
      mq.addListener(onChange);
      return () => mq.removeListener(onChange);
    }
  }, []);

  const buildVisualState = React.useCallback((p) => {
    const m = p.metrics;
    const hW = p.heroW || 96;
    const hH = p.heroH || 220;
    const rawGuard = p.guardThreshold;
    let effectiveCompactPct = m && Number.isFinite(m.compactPct) ? m.compactPct : -1;
    if (rawGuard === "off") {
      effectiveCompactPct = -1;
    } else if (rawGuard !== undefined && rawGuard !== null && rawGuard !== "") {
      const gn = Number(rawGuard);
      if (Number.isFinite(gn) && gn >= 50 && gn <= 98) effectiveCompactPct = gn;
    }
    return {
      isDark: Boolean(p.isDark),
      hasData: Boolean(m && m.hasData),
      working: Boolean(p.working),
      maxTokens: m && m.maxTokens ? m.maxTokens : 200000,
      compactPct: effectiveCompactPct,
      draftFill: m && m.draftFill !== null ? m.draftFill : -1,
      draftFocus: Boolean(p.draftFocus),
      critical: Boolean(m && m.critical && !p.compacting),
      compacting: Boolean(p.compacting),
      accentTone: p.accentTone || "cobalt",
      vialStyle: p.vialStyle || "capsule",
      hoverSliceIndex: t3pSliceToIndex(p.hoveredSlice),
      ratios: m && Array.isArray(m.ratios) ? m.ratios : [0.3, 0.5, 0.2],
      parallaxX: parallaxRef.current.x,
      parallaxY: parallaxRef.current.y,
      cssW: hW,
      cssH: hH,
    };
  }, []);

  const renderOnce = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const p = propsRef.current;
    const simState = simRef.current.getState();
    const vState = buildVisualState(p);
    if (isHero) {
      if (!opticalRef.current) {
        opticalRef.current = t3pMountOpticalVial(canvas, {
          cssW: vState.cssW,
          cssH: vState.cssH,
          force2d: glGen >= 2,
          onContextLost: () => setGlGen((n) => (n < 2 ? n + 1 : n)),
        });
        if (typeof p.onRendererMode === "function") {
          const mode = opticalRef.current.getRendererMode();
          Promise.resolve().then(() => p.onRendererMode(mode));
        }
      }
      opticalRef.current.render(simState, vState);
    } else {
      t3pDrawMiniVial(canvas, simState, vState);
    }
  }, [isHero, buildVisualState, glGen]);

  const startLoop = React.useCallback(() => {
    if (rafRef.current) return;
    lastFrameRef.current = 0;
    const tick = (now) => {
      const p = propsRef.current;
      const dt = lastFrameRef.current ? (now - lastFrameRef.current) / 1000 : 0.016;
      lastFrameRef.current = now;
      const sim = simRef.current;
      sim.step(dt, {
        working: p.working,
        compacting: p.compacting,
        reducedMotion,
        sensitivity: p.sensitivity,
      });
      renderOnce();
      if (reducedMotion || p.sensitivity === "static" || (!p.working && !p.compacting && sim.isSettled())) {
        rafRef.current = 0;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [renderOnce, reducedMotion]);

  React.useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (opticalRef.current) {
        opticalRef.current.dispose();
        opticalRef.current = null;
      }
    };
  }, [glGen, isHero]);

  React.useEffect(() => {
    const sim = simRef.current;
    const target = metrics.hasData ? metrics.fill : 0.065;
    sim.setTargetLevel(target, { initial: !initializedRef.current, reducedMotion: reducedMotion || sensitivity === "static" });
    initializedRef.current = true;
    renderOnce();
    if (!reducedMotion && sensitivity !== "static") startLoop();
  }, [
    metrics.hasData,
    metrics.fill,
    metrics.draftFill,
    metrics.critical,
    metrics.compactPct,
    metrics.maxTokens,
    hoveredSlice,
    draftFocus,
    accentTone,
    vialStyle,
    props.guardThreshold,
    working,
    compacting,
    sensitivity,
    isDark,
    cssW,
    cssH,
    stirSignal,
    reducedMotion,
    glGen,
    renderOnce,
    startLoop,
  ]);

  React.useEffect(() => {
    if (!sloshImpulse || !sloshImpulse.tick || sloshImpulse.tick === lastSloshTickRef.current) return;
    lastSloshTickRef.current = sloshImpulse.tick;
    if (reducedMotion || sensitivity === "static") return;
    simRef.current.slosh(sloshImpulse.impulse || 0.65);
    startLoop();
  }, [sloshImpulse, reducedMotion, sensitivity, startLoop]);

  const handlePointerMove = React.useCallback(
    (ev) => {
      if (!isHero || reducedMotion || sensitivity === "static") return;
      const el = canvasRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const normX = r.width > 0 ? t3pClamp((ev.clientX - r.left) / r.width, 0, 1) : 0.5;
      const normY = r.height > 0 ? t3pClamp((ev.clientY - r.top) / r.height, 0, 1) : 0.5;
      parallaxRef.current = { x: (normX - 0.5) * 2.7, y: (normY - 0.5) * 1.9 };
      simRef.current.stir(normX, (ev.movementX || 2) * 0.25);
      startLoop();
    },
    [isHero, reducedMotion, sensitivity, startLoop]
  );

  const handlePointerLeave = React.useCallback(() => {
    if (!isHero) return;
    parallaxRef.current = { x: 0, y: 0 };
    renderOnce();
  }, [isHero, renderOnce]);

  const handlePointerDown = React.useCallback(
    (ev) => {
      if (!interactive || reducedMotion || sensitivity === "static") return;
      const el = canvasRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const normX = r.width > 0 ? (ev.clientX - r.left) / r.width : 0.5;
      simRef.current.poke(normX, 0.92);
      simRef.current.slosh(normX >= 0.5 ? 0.85 : -0.85);
      startLoop();
    },
    [interactive, reducedMotion, sensitivity, startLoop]
  );

  return h("canvas", {
    key: isHero ? "hero-" + glGen : "mini",
    ref: canvasRef,
    className: isHero ? "t3p-canvas-hero" + (interactive ? " is-interactive" : "") : "t3p-canvas-mini",
    style: { width: cssW + "px", height: cssH + "px" },
    onPointerMove: handlePointerMove,
    onPointerLeave: handlePointerLeave,
    onPointerDown: handlePointerDown,
    "aria-hidden": "true",
    "data-t3p-vial-canvas": variant,
  });
}

function T3PSparkline({ h, points, maxTokens, compactAt, tone, height = 38, width = 264, showAxis = false, mode = "cumulative", hoveredIdx = null, onHoverIdx = null }) {
  const w = width;
  const padX = showAxis ? 46 : 6;
  const padRight = 6;
  const padY = 6;
  const list = Array.isArray(points) ? points.filter((p) => p && Number.isFinite(p.tokens)) : [];
  const strokeColor =
    tone === "danger" ? "#e11d48" : tone === "compacting" ? "#a78bfa" : "var(--t3p-hue-mid)";

  if (list.length < 2) {
    return h(
      "svg",
      { className: "t3p-spark", viewBox: `0 0 ${w} ${height}`, style: { height: height + "px" }, "data-t3p-spark-mode": mode },
      h("line", { x1: padX, x2: w - padRight, y1: height * 0.55, y2: height * 0.55, stroke: "currentColor", strokeOpacity: 0.2, strokeDasharray: "3 3" })
    );
  }

  const innerW = w - padX - padRight;
  const innerH = height - padY * 2;

  if (mode === "delta") {
    const deltas = [];
    for (let i = 1; i < list.length; i += 1) {
      deltas.push({
        diff: list[i].tokens - list[i - 1].tokens,
        compacted: Boolean(list[i].compacted),
      });
    }
    const posDeltas = deltas.filter((d) => d.diff > 0).map((d) => d.diff);
    const avgPos = posDeltas.length ? posDeltas.reduce((a, b) => a + b, 0) / posDeltas.length : 1;
    const maxAbs = Math.max(...deltas.map((d) => Math.abs(d.diff)), 1);
    const hasNeg = deltas.some((d) => d.diff < 0);
    const baseLineY = hasNeg ? padY + innerH * 0.68 : height - padY;
    const posSpace = baseLineY - padY;
    const negSpace = height - padY - baseLineY;
    const barSlot = innerW / Math.max(1, deltas.length);
    const barW = Math.max(3, Math.min(18, barSlot * 0.66));

    return h(
      "svg",
      {
        className: "t3p-spark",
        viewBox: `0 0 ${w} ${height}`,
        style: { height: height + "px" },
        "data-t3p-spark-mode": "delta",
        onMouseLeave: onHoverIdx ? () => onHoverIdx(null) : undefined,
      },
      h("line", { x1: padX, x2: w - padRight, y1: baseLineY.toFixed(1), y2: baseLineY.toFixed(1), stroke: "currentColor", strokeOpacity: 0.22, strokeWidth: 1 }),
      showAxis ? h("text", { x: 4, y: padY + 7, fontSize: 11, fill: "currentColor" }, "+" + t3pFmtTok(maxAbs)) : null,
      deltas.map((d, idx) => {
        const cx = padX + idx * barSlot + barSlot * 0.5;
        const x = cx - barW * 0.5;
        const isNeg = d.diff < 0;
        const mag = Math.max(2, (Math.abs(d.diff) / maxAbs) * (isNeg ? Math.max(4, negSpace) : posSpace));
        const y = isNeg ? baseLineY : baseLineY - mag;
        const fill = isNeg || d.compacted ? "#a78bfa" : d.diff > avgPos * 1.8 && posDeltas.length >= 2 ? "#f59e0b" : "var(--t3p-hue-mid)";
        const isHov = hoveredIdx === idx + 1;
        const signed = typeof t3pFmtSignedTok === "function" ? t3pFmtSignedTok(d.diff) : (isNeg ? "-" + t3pFmtTok(Math.abs(d.diff)) : "+" + t3pFmtTok(d.diff));
        const tip = `${signed}${d.compacted ? " (compact)" : ""}`;
        return h(
          "g",
          { key: idx },
          h(
            "rect",
            { x: x.toFixed(1), y: y.toFixed(1), width: barW.toFixed(1), height: mag.toFixed(1), rx: 1.5, fill, fillOpacity: isHov ? 1 : hoveredIdx !== null ? 0.48 : 0.84, "data-t3p-delta-bar": idx },
            h("title", null, tip)
          ),
          onHoverIdx
            ? h("rect", {
                x: (padX + idx * barSlot).toFixed(1),
                y: 0,
                width: barSlot.toFixed(1),
                height,
                fill: "transparent",
                "data-t3p-spark-hit": idx + 1,
                onMouseEnter: () => onHoverIdx(idx + 1),
              })
            : null
        );
      })
    );
  }

  const maxData = Math.max(...list.map((p) => p.tokens), 1);
  const topVal = Math.max(maxTokens && maxTokens > 0 ? maxTokens : 0, maxData * 1.12, compactAt && compactAt > 0 ? compactAt * 1.05 : 0);
  const coords = list.map((p, idx) => [
    padX + (idx / (list.length - 1)) * innerW,
    padY + innerH - t3pClamp(p.tokens / topVal, 0, 1) * innerH,
    Boolean(p.compacted),
  ]);
  const lineD = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${coords[coords.length - 1][0].toFixed(1)},${height - padY} L${coords[0][0].toFixed(1)},${height - padY} Z`;
  const compactY = compactAt && compactAt > 0 && compactAt <= topVal ? padY + innerH - (compactAt / topVal) * innerH : null;
  const hitSlot = innerW / Math.max(1, coords.length - 1);
  const hovPt = hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < coords.length ? coords[hoveredIdx] : null;

  return h(
    "svg",
    {
      className: "t3p-spark",
      viewBox: `0 0 ${w} ${height}`,
      style: { height: height + "px" },
      "data-t3p-spark-mode": "cumulative",
      onMouseLeave: onHoverIdx ? () => onHoverIdx(null) : undefined,
    },
    showAxis && (compactY === null || compactY > padY + 16)
      ? h("text", { x: 4, y: padY + 7, fontSize: 11, fill: "currentColor" }, t3pFmtTok(topVal))
      : null,
    compactY !== null
      ? h("line", { x1: padX, x2: w - padRight, y1: compactY.toFixed(1), y2: compactY.toFixed(1), stroke: "#fbbf24", strokeOpacity: 0.48, strokeWidth: 1, strokeDasharray: "3 3" })
      : null,
    showAxis && compactY !== null
      ? h("text", { x: 4, y: Math.max(padY + 9, Math.min(height - 4, compactY + 3)).toFixed(1), fontSize: 11, fill: "var(--t3p-warn)" }, t3pFmtTok(compactAt))
      : null,
    h("path", { d: areaD, fill: strokeColor, fillOpacity: 0.14 }),
    h("path", { d: lineD, fill: "none", stroke: strokeColor, strokeWidth: 1.65, strokeLinecap: "round", strokeLinejoin: "round" }),
    coords.map((c, idx) => (c[2] ? h("circle", { key: "cmp-" + idx, cx: c[0].toFixed(1), cy: c[1].toFixed(1), r: 2.6, fill: "#a78bfa", "data-t3p-compact-dot": "1" }) : null)),
    hovPt
      ? h(
          "g",
          { pointerEvents: "none" },
          h("line", { x1: hovPt[0].toFixed(1), x2: hovPt[0].toFixed(1), y1: padY, y2: height - padY, stroke: "var(--t3p-hue-ice)", strokeOpacity: 0.48, strokeWidth: 1, strokeDasharray: "2 2" }),
          h("circle", { cx: hovPt[0].toFixed(1), cy: hovPt[1].toFixed(1), r: 5.5, fill: strokeColor, fillOpacity: 0.22 }),
          h("circle", { cx: hovPt[0].toFixed(1), cy: hovPt[1].toFixed(1), r: 3.1, fill: strokeColor })
        )
      : h("circle", { cx: coords[coords.length - 1][0].toFixed(1), cy: coords[coords.length - 1][1].toFixed(1), r: 2.8, fill: strokeColor }),
    onHoverIdx
      ? coords.map((c, idx) =>
          h("rect", {
            key: "hit-" + idx,
            x: Math.max(padX, c[0] - hitSlot * 0.5).toFixed(1),
            y: 0,
            width: hitSlot.toFixed(1),
            height,
            fill: "transparent",
            "data-t3p-spark-hit": idx,
            onMouseEnter: () => onHoverIdx(idx),
          })
        )
      : null
  );
}

function T3PSegBar({ h, metrics, compacting, hoveredSlice, onHoverSlice }) {
  const seg = metrics.segments;
  const uPct = (seg.uncached * 100).toFixed(2) + "%";
  const cPct = (seg.cached * 100).toFixed(2) + "%";
  const oPct = (seg.output * 100).toFixed(2) + "%";
  const cls = "t3p-segbar" + (metrics.critical ? " t3p-seg-crit" : compacting ? " t3p-seg-comp" : "");
  const alphaFor = (name) => (!hoveredSlice || hoveredSlice === name ? 1 : 0.28);

  return h(
    "div",
    { className: cls, onMouseLeave: onHoverSlice ? () => onHoverSlice(null) : undefined, "aria-hidden": "true" },
    h("div", { className: "t3p-seg-uncached", style: { width: uPct, opacity: alphaFor("uncached") }, onMouseEnter: onHoverSlice ? () => onHoverSlice("uncached") : undefined, "data-t3p-slice-seg": "uncached" }),
    h("div", { className: "t3p-seg-cached", style: { width: cPct, opacity: alphaFor("cached") }, onMouseEnter: onHoverSlice ? () => onHoverSlice("cached") : undefined, "data-t3p-slice-seg": "cached" }),
    h("div", { className: "t3p-seg-output", style: { width: oPct, opacity: alphaFor("output") }, onMouseEnter: onHoverSlice ? () => onHoverSlice("output") : undefined, "data-t3p-slice-seg": "output" }),
    metrics.compactPct !== null ? h("div", { className: "t3p-seg-mark", style: { left: metrics.compactPct.toFixed(1) + "%" } }) : null
  );
}

function T3PVialPopovers({
  host,
  modules,
  toolbarTelemetry = true,
  toolbarMetrics,
  telemetryMode = "avg",
  setTelemetryMode,
  toggleTelemetryMode,
  speedCardEnabled = false,
  guardThreshold = "85",
  autoCompact = true,
  setAutoCompact,
  showQuotaRow = false,
  quotaScope = "current",
  hiddenQuotaGroups = [],
  rimMode = "prism",
  vialStyle,
  vialSensitivity,
  accentTone,
  resolvedTone,
  popoverSections,
  setPopoverSections,
  popCardMode: savedPopCardMode,
  setPopCardMode,
  popTrendOpen: savedPopTrendOpen,
  setPopTrendOpen,
  carrierPulse,
  activeCarrier,
  onRendererMode,
  useChatSnapshot,
  activeOverlay = null,
  setActiveOverlay,
  closeOverlays,
  overlayAnchors,
  openToolbox,
  openSettings,
  autoCompactByThread = null,
  handoffInFlight = null,
  autoHandoffDoneByThread = null,
  unsupportedCompactByThread = null,
  lastAutoCompactStatusByThread = null,
  triggerCompact,
  triggerHandoff,
  reinjectCheckpoint,
  saveDraftSnapshot,
  restoreDraft,
  notify,
  tr,
  isZh,
  shortcutLabel,
}) {
  const { React, h } = host;
  const snap = useChatSnapshot();
  const isDark = t3pUseDarkMode(React);
  const popRef = React.useRef(null);
  const snipPopRef = React.useRef(null);
  const speedCardRef = React.useRef(null);
  const secRefs = React.useRef({});
  const dragRef = React.useRef({ active: false, lastX: 0 });
  const secDragRef = React.useRef({ timer: 0, pointerId: null, id: null, startX: 0, startY: 0, active: false, dropIdx: null });
  const open = activeOverlay === "popover";
  const snipOpen = activeOverlay === "snips";
  const speedOpen = activeOverlay === "speed";
  const setOpen = (v) => {
    if (typeof setActiveOverlay !== "function") return;
    const next = typeof v === "function" ? v(open) : v;
    if (next) setActiveOverlay("popover");
    else if (open) setActiveOverlay(null);
  };
  const setSnipOpen = (v) => {
    if (typeof setActiveOverlay !== "function") return;
    const next = typeof v === "function" ? v(snipOpen) : v;
    if (next) setActiveOverlay("snips");
    else if (snipOpen) setActiveOverlay(null);
  };
  const setSpeedOpen = (v) => {
    if (typeof setActiveOverlay !== "function") return;
    const next = typeof v === "function" ? v(speedOpen) : v;
    if (next) setActiveOverlay("speed");
    else if (speedOpen) setActiveOverlay(null);
  };
  const getVialBtn = React.useCallback(
    () => (overlayAnchors && overlayAnchors.vialBtn && overlayAnchors.vialBtn.isConnected ? overlayAnchors.vialBtn : document.querySelector('[data-t3p-vial-trigger="1"]')),
    [overlayAnchors]
  );
  const getSnipBtn = React.useCallback(
    () => (overlayAnchors && overlayAnchors.snipBtn && overlayAnchors.snipBtn.isConnected ? overlayAnchors.snipBtn : document.querySelector('[data-t3p-quick-snip-btn="1"]')),
    [overlayAnchors]
  );
  const [speedPos, setSpeedPos] = React.useState({ left: 0, top: 0 });
  const [armSecId, setArmSecId] = React.useState(null);
  const [dragSecId, setDragSecId] = React.useState(null);
  const [dragSecDy, setDragSecDy] = React.useState(0);
  const [dropSecIdx, setDropSecIdx] = React.useState(null);
  const [localCardMode, setLocalCardMode] = React.useState("vial"); // "vial" | "bar"
  const [localTrendOpen, setLocalTrendOpen] = React.useState(false);
  const cardViewMode = savedPopCardMode !== undefined ? (savedPopCardMode === "bar" ? "bar" : "vial") : localCardMode;
  const toggleCardViewMode = () => {
    const next = cardViewMode === "vial" ? "bar" : "vial";
    if (typeof setPopCardMode === "function") setPopCardMode(next);
    else setLocalCardMode(next);
  };
  const [popScrubIdx, setPopScrubIdx] = React.useState(null);
  const [vw, setVw] = React.useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));
  const [trendMode, setTrendMode] = React.useState("cumulative"); // "cumulative" | "delta"
  const [selectedQuotaGroupId, setSelectedQuotaGroupId] = React.useState(null);
  const [hoveredSlice, setHoveredSlice] = React.useState(null);
  const [draftFocus, setDraftFocus] = React.useState(false);
  const [activeSnipIdx, setActiveSnipIdx] = React.useState(0);
  const [stirTick, setStirTick] = React.useState(0);
  const [compactBusy, setCompactBusy] = React.useState(false);
  const [sloshImpulse, setSloshImpulse] = React.useState({ tick: 0, impulse: 0 });
  const [pos, setPos] = React.useState({ left: 0, top: 0 });
  const [snipPos, setSnipPos] = React.useState({ left: 0, top: 0 });
  const [draftText, setDraftText] = React.useState("");
  const effTone = resolvedTone || accentTone || "cobalt";

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const isNarrow = vw <= 460;
  const effCardMode = isNarrow ? "bar" : cardViewMode;
  const popWidth = effCardMode === "vial" ? 476 : 344;

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const threadTelemetry = (snap.telemetryByThread && snap.telemetryByThread[threadKey]) || null;
  const history = snap.historyByThread[threadKey] || [];
  const compactions = (snap.compactionsByThread && snap.compactionsByThread[threadKey]) || [];
  const routeInfo = (snap.routeByThread && snap.routeByThread[threadKey]) || null;
  const savedDraft = snap.draftVault[threadKey] || null;
  const speed = snap.speedStats || {};
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");

  const sectionsList =
    Array.isArray(popoverSections) && popoverSections.length
      ? popoverSections
      : [{ id: "speed", visible: true }, { id: "spectrum", visible: true }, { id: "trend", visible: false }];
  const trendCfgVisible = Boolean((sectionsList.find((s) => s.id === "trend") || {}).visible);
  const trendExpanded = savedPopTrendOpen !== undefined ? Boolean(savedPopTrendOpen) : Boolean(trendCfgVisible || localTrendOpen);
  const togglePopTrend = () => {
    const next = !trendExpanded;
    if (typeof setPopTrendOpen === "function") setPopTrendOpen(next);
    else setLocalTrendOpen(next);
  };

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText, { model: modelLabel, guardThreshold, telemetry: threadTelemetry }),
    [state?.context, history, draftText, modelLabel, guardThreshold, threadTelemetry]
  );

  const advisor = React.useMemo(
    () => t3pAdviseContext(metrics, speed, routeInfo, carrierPulse, activeCarrier, tr),
    [metrics, speed, routeInfo, carrierPulse, activeCarrier, tr]
  );

  const readDraft = React.useCallback(() => {
    try {
      const txt = host.composer && typeof host.composer.getText === "function" ? host.composer.getText() : "";
      setDraftText(typeof txt === "string" ? txt : "");
    } catch {
      setDraftText("");
    }
  }, [host]);

  const getAnchorRect = React.useCallback((el) => {
    const btnRect = el.getBoundingClientRect();
    let topEdge = btnRect.top;
    let compEl = null;
    try {
      const hostComp = host.dom && typeof host.dom.composer === "function" ? host.dom.composer() : null;
      compEl =
        (hostComp && (hostComp.matches?.('[data-chat-composer-main-surface="true"]') ? hostComp : hostComp.querySelector?.('[data-chat-composer-main-surface="true"]') || hostComp)) ||
        (el.closest ? el.closest('[data-chat-composer-main-surface="true"], [data-slot="composer-host"], .mock-composer') : null);
    } catch {}
    if (compEl && compEl.getBoundingClientRect) {
      const compRect = compEl.getBoundingClientRect();
      if (compRect.height > 20) topEdge = Math.min(topEdge, compRect.top);
    }
    try {
      const bannerEl = document.querySelector('[data-t3p-guard-banner="1"]');
      if (bannerEl && bannerEl.getBoundingClientRect) {
        const bRect = bannerEl.getBoundingClientRect();
        if (bRect.height > 8) topEdge = Math.min(topEdge, bRect.top);
      }
    } catch {}
    return {
      left: btnRect.left,
      right: btnRect.right,
      top: topEdge,
      bottom: btnRect.bottom,
    };
  }, [host]);

  React.useEffect(() => {
    setSelectedQuotaGroupId(null);
  }, [threadKey, open]);

  const limitGroups = React.useMemo(
    () =>
      typeof t3pNormalizeLimitGroups === "function"
        ? t3pNormalizeLimitGroups(snap.hostLimits, carrierPulse, Date.now())
        : [],
    [snap.hostLimits, carrierPulse]
  );
  const hiddenQuotaKey = Array.isArray(hiddenQuotaGroups) ? hiddenQuotaGroups.join(",") : "";
  const visibleLimitGroups = React.useMemo(() => {
    if (!hiddenQuotaKey) return limitGroups;
    const hiddenSet = new Set(hiddenQuotaKey.split(",").filter(Boolean));
    return limitGroups.filter(
      (g) => !hiddenSet.has(String(g.poolKey || g.tabLabel || g.id || "").toLowerCase())
    );
  }, [limitGroups, hiddenQuotaKey]);
  const activeQuotaGroup = React.useMemo(
    () =>
      showQuotaRow && quotaScope !== "hide" && typeof t3pPickActiveLimitGroup === "function"
        ? t3pPickActiveLimitGroup(
            visibleLimitGroups,
            quotaScope === "all" ? selectedQuotaGroupId : null,
            state?.driver,
            state?.model,
            quotaScope === "current"
          )
        : null,
    [showQuotaRow, quotaScope, visibleLimitGroups, selectedQuotaGroupId, state?.driver, state?.model]
  );

  React.useEffect(() => {
    if (!open) return;
    readDraft();
    const el = getVialBtn();
    if (!el) return;
    const estH = Math.max(396, (activeQuotaGroup ? 90 : 0) + (trendExpanded ? 390 : 330));
    setPos(t3pClampPos(getAnchorRect(el), popWidth, estH, 10));
    const raf = window.requestAnimationFrame(() => {
      const pop = popRef.current;
      const btn = getVialBtn();
      if (!pop || !btn) return;
      const realH = pop.offsetHeight || estH;
      const realW = pop.offsetWidth || popWidth;
      setPos(t3pClampPos(getAnchorRect(btn), realW, realH, 10));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, popWidth, trendExpanded, activeQuotaGroup, metrics.shouldGuard, advisor?.level, readDraft, getAnchorRect, getVialBtn]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onClosePop = () => {
      if (typeof closeOverlays === "function") closeOverlays();
    };
    window.addEventListener("t3p:close-popover", onClosePop);
    return () => window.removeEventListener("t3p:close-popover", onClosePop);
  }, [closeOverlays]);

  React.useEffect(() => {
    if (!speedCardEnabled && speedOpen) setSpeedOpen(false);
  }, [speedCardEnabled, speedOpen]);

  React.useEffect(() => {
    if (!speedOpen) return;
    const el = getVialBtn();
    if (!el) return;
    setSpeedPos(t3pClampPos(getAnchorRect(el), 264, 212, 10));
    const raf = window.requestAnimationFrame(() => {
      const sc = speedCardRef.current;
      const btn = getVialBtn();
      if (!sc || !btn) return;
      setSpeedPos(t3pClampPos(getAnchorRect(btn), sc.offsetWidth || 264, sc.offsetHeight || 212, 10));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [speedOpen, getAnchorRect, getVialBtn]);

  const cancelSecDrag = React.useCallback(() => {
    const d = secDragRef.current;
    if (d.timer) {
      window.clearTimeout(d.timer);
      d.timer = 0;
    }
    d.pointerId = null;
    d.id = null;
    d.active = false;
    d.dropIdx = null;
    setArmSecId(null);
    setDragSecId(null);
    setDragSecDy(0);
    setDropSecIdx(null);
  }, []);

  const commitSecDrag = React.useCallback(() => {
    const d = secDragRef.current;
    const draggedId = d.id;
    const targetIdx = d.dropIdx;
    const wasActive = d.active;
    cancelSecDrag();
    if (!wasActive || !draggedId || targetIdx === null || typeof setPopoverSections !== "function") return;
    const curList = [...sectionsList];
    const fromIdx = curList.findIndex((s) => s.id === draggedId);
    if (fromIdx < 0) return;
    const [moved] = curList.splice(fromIdx, 1);
    const insIdx = t3pClamp(targetIdx, 0, curList.length);
    curList.splice(insIdx, 0, moved);
    const changed = curList.some((s, i) => s.id !== sectionsList[i]?.id);
    if (changed) setPopoverSections(curList);
  }, [cancelSecDrag, sectionsList, setPopoverSections]);

  const startSecPress = React.useCallback(
    (secId, ev) => {
      if (!open || sectionsList.length < 2 || typeof setPopoverSections !== "function") return;
      if (ev.button != null && ev.button !== 0 && ev.pointerType !== "touch") return;
      if (ev.target && ev.target.closest && ev.target.closest("button, a, input, select, [data-t3p-spark-hit]")) return;
      cancelSecDrag();
      const d = secDragRef.current;
      d.pointerId = ev.pointerId;
      d.id = secId;
      d.startX = ev.clientX || 0;
      d.startY = ev.clientY || 0;
      d.active = false;
      d.dropIdx = null;
      setArmSecId(secId);
      d.timer = window.setTimeout(() => {
        d.timer = 0;
        if (d.id !== secId) return;
        d.active = true;
        setArmSecId(null);
        setDragSecId(secId);
        setDragSecDy(0);
        const curIdx = sectionsList.findIndex((s) => s.id === secId);
        d.dropIdx = curIdx >= 0 ? curIdx : null;
        setDropSecIdx(d.dropIdx);
      }, 280);
    },
    [open, sectionsList, setPopoverSections, cancelSecDrag]
  );

  React.useEffect(() => () => cancelSecDrag(), [cancelSecDrag]);

  const quickList = [...(Array.isArray(snap.customSnippets) ? snap.customSnippets.slice(0, 2) : []), ...T3P_DEFAULT_SNIPPETS].slice(0, 7);

  React.useEffect(() => {
    if (!snipOpen) return;
    setActiveSnipIdx(0);
    const el = getSnipBtn() || getVialBtn();
    if (!el) return;
    setSnipPos(t3pClampPos(getAnchorRect(el), 268, 260, 10));
  }, [snipOpen, getAnchorRect, getSnipBtn, getVialBtn]);

  React.useEffect(() => {
    if (!open && !snipOpen && !speedOpen) {
      setHoveredSlice(null);
      setDraftFocus(false);
      setPopScrubIdx(null);
      cancelSecDrag();
      return;
    }
    const onDown = (ev) => {
      const vialBtn = getVialBtn();
      const snipBtn = getSnipBtn();
      if (popRef.current && popRef.current.contains(ev.target)) return;
      if (vialBtn && vialBtn.contains(ev.target)) return;
      if (snipPopRef.current && snipPopRef.current.contains(ev.target)) return;
      if (snipBtn && snipBtn.contains(ev.target)) return;
      if (speedCardRef.current && speedCardRef.current.contains(ev.target)) return;
      if (ev.target && ev.target.closest && ev.target.closest('[data-t3p-bar-speed="1"], [data-t3p-bar-ttft="1"], [data-t3p-bar-cache="1"], [data-t3p-bar-rem="1"], [data-t3p-bar-tokens="1"]')) return;
      if (typeof closeOverlays === "function") closeOverlays();
      cancelSecDrag();
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (secDragRef.current.active || secDragRef.current.id) {
          ev.preventDefault();
          cancelSecDrag();
          return;
        }
        if (typeof closeOverlays === "function") closeOverlays();
        return;
      }
      if (snipOpen && quickList.length > 0) {
        if (ev.isComposing || ev.keyCode === 229 || ev.ctrlKey || ev.metaKey || ev.altKey) return;
        const tgt = ev.target;
        const inPop = Boolean(snipPopRef.current && tgt && snipPopRef.current.contains(tgt));
        const tag = tgt && tgt.tagName ? String(tgt.tagName).toLowerCase() : "";
        const isEditable = Boolean(tag === "input" || tag === "textarea" || tag === "select" || tgt?.isContentEditable);
        if (isEditable && !inPop) return;
        if (ev.key === "ArrowDown") {
          ev.preventDefault();
          setActiveSnipIdx((i) => (i + 1) % quickList.length);
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          setActiveSnipIdx((i) => (i - 1 + quickList.length) % quickList.length);
        } else if (ev.key === "Enter") {
          if (tag === "button" && inPop) return;
          if (!inPop && tgt && tgt !== document.body && tgt !== document.documentElement) return;
          ev.preventDefault();
          const chosen = quickList[Math.min(activeSnipIdx, quickList.length - 1)];
          if (chosen) onInsertQuick(chosen);
        }
      }
    };
    const onWinMove = (ev) => {
      if (dragRef.current.active) {
        const dx = (ev.clientX || 0) - dragRef.current.lastX;
        dragRef.current.lastX = ev.clientX || 0;
        if (Math.abs(dx) >= 3) {
          setSloshImpulse({ tick: Date.now() + Math.random(), impulse: t3pClamp(dx * 0.08, -1.2, 1.2) });
        }
      }
      const d = secDragRef.current;
      if (d.id && (d.pointerId === null || ev.pointerId === d.pointerId)) {
        const dy = (ev.clientY || 0) - d.startY;
        const dx = (ev.clientX || 0) - d.startX;
        if (!d.active) {
          if (Math.hypot(dx, dy) > 6) cancelSecDrag();
          return;
        }
        setDragSecDy(t3pClamp(dy, -180, 180));
        const ptrY = ev.clientY || 0;
        const others = sectionsList.filter((s) => s.id !== d.id);
        let idx = others.length;
        for (let i = 0; i < others.length; i += 1) {
          const el = secRefs.current[others[i].id];
          if (!el || !el.getBoundingClientRect) continue;
          const r = el.getBoundingClientRect();
          if (ptrY < r.top + r.height * 0.5) {
            idx = i;
            break;
          }
        }
        d.dropIdx = idx;
        setDropSecIdx(idx);
      }
    };
    const onWinUp = (ev) => {
      dragRef.current.active = false;
      const d = secDragRef.current;
      if (d.id && (d.pointerId === null || ev.pointerId === d.pointerId)) {
        if (d.active) commitSecDrag();
        else cancelSecDrag();
      }
    };
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("pointermove", onWinMove, true);
    window.addEventListener("pointerup", onWinUp, true);
    window.addEventListener("pointercancel", onWinUp, true);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointermove", onWinMove, true);
      window.removeEventListener("pointerup", onWinUp, true);
      window.removeEventListener("pointercancel", onWinUp, true);
    };
  }, [open, snipOpen, speedOpen, activeSnipIdx, quickList.length, sectionsList, cancelSecDrag, commitSecDrag]);

  if (!modules.vial && !modules.snippets) return null;

  const effStyle = vialStyle === "capsule" ? "capsule" : vialStyle === "ring" ? "ring" : "tube";
  const autoEntry = autoCompactByThread && autoCompactByThread[threadKey];
  const isAutoActive = Boolean(autoEntry && autoEntry.active && autoEntry.isAuto);
  const isAutoCompacting = Boolean(compacting || (autoEntry && autoEntry.active));
  const statusWord = t3pStatusWord(metrics, working, isAutoCompacting, tr);
  const isLive = telemetryMode === "live";
  const shownTpsVal = isLive
    ? speed.latestTps ?? speed.windowTps ?? speed.sessionTps ?? speed.avgTps
    : speed.sessionTps ?? speed.avgTps ?? speed.windowTps ?? speed.latestTps;
  const tpsHeadLabel = isLive ? tr("速率 · 实时", "TPS · Live") : tr("速率 · 均值", "TPS · Avg");
  const footWord = isAutoCompacting
    ? isAutoActive
      ? tr("自动压缩中", "Auto-compacting")
      : tr("压缩中", "Compacting")
    : shownTpsVal
    ? t3pFmtRate(shownTpsVal, true) + " tok/s"
    : statusWord;
  const latestCache = speed.latestCacheHitPct ?? metrics.cacheHitPct;
  const avgCache = speed.avgCacheHitPct ?? latestCache;
  const shownCachePct = isLive ? (latestCache ?? avgCache) : (avgCache ?? latestCache);
  const altCachePct = isLive ? avgCache : latestCache;
  const cacheHeadLabel = isLive ? tr("命中率 · 实时", "Hit Rate · Live") : tr("命中率 · 均值", "Hit Rate · Avg");
  const hitToneCls =
    shownCachePct === null
      ? ""
      : speed.latestBreak || shownCachePct < 30
      ? " is-hit-warn"
      : shownCachePct >= 85
      ? " is-hit-good"
      : "";
  const maxPrefix = metrics.isEstimatedMax ? "~" : "";
  const freePct = metrics.pctRounded !== null ? Math.max(0, 100 - metrics.pctRounded) : null;
  const remTokens = metrics.hasData && metrics.maxTokens > 0 ? Math.max(0, metrics.maxTokens - metrics.usedTokens) : null;
  const ctxSubWarn = metrics.estTurnsLeft === 0;
  const ctxSubText =
    metrics.estTurnsLeft === 0
      ? tr("<1轮", "<1t")
      : metrics.estTurnsLeft !== null
      ? tr(`~${metrics.estTurnsLeft}轮`, `~${metrics.estTurnsLeft}t`)
      : metrics.avgTurnDelta !== null && metrics.avgTurnDelta > 0
      ? tr(`+${t3pFmtTok(metrics.avgTurnDelta)}/轮`, `+${t3pFmtTok(metrics.avgTurnDelta)}/t`)
      : freePct !== null
      ? tr(`余 ${freePct}%`, `${freePct}%`)
      : null;

  const isHandoffBusy = Boolean(handoffInFlight && handoffInFlight[threadKey]);
  const actionBusy = Boolean(compactBusy || isAutoCompacting || isHandoffBusy);
  const runCompact = async () => {
    if (typeof triggerCompact !== "function" || actionBusy) return;
    setCompactBusy(true);
    try {
      const res = await triggerCompact({ source: "popover" });
      if (res && res.ok) {
        setOpen(false);
        setStirTick((n) => n + 1);
      }
    } catch {} finally {
      setCompactBusy(false);
    }
  };
  const runHandoff = async () => {
    if (typeof triggerCompact !== "function" || actionBusy) return;
    setCompactBusy(true);
    try {
      const res = await triggerCompact({ source: "popover", mode: "handoff" });
      if (res && res.ok) {
        setOpen(false);
        setStirTick((n) => n + 1);
      }
    } catch {} finally {
      setCompactBusy(false);
    }
  };

  const popStrategy =
    typeof t3pResolveCompactionStrategy === "function"
      ? t3pResolveCompactionStrategy({
          driver: state?.driver,
          model: state?.model,
          compactionCount: threadTelemetry?.compactionCount || 0,
          unsupported: Boolean(unsupportedCompactByThread && unsupportedCompactByThread[threadKey]),
        })
      : { track: "native-compact", reason: "native", suggestHandoff: false, compactionCount: 0 };
  const engineHintText =
    popStrategy.reason === "compaction-decay-handoff"
      ? tr(`已压缩 ${popStrategy.compactionCount} 次 · 自动无损接力`, `Compacted ${popStrategy.compactionCount}x · auto handoff`)
      : popStrategy.reason === "unsupported-native"
      ? tr("引擎不支持 /compact · 自动无损接力", "No /compact · auto lossless handoff")
      : popStrategy.track === "handoff"
      ? tr("无损接力 · 0% 满血新会话", "Lossless handoff · fresh 0% thread")
      : popStrategy.track === "host-precompute"
      ? tr("宿主预压协同 · 压前自动存快照", "Host precompute · auto snapshot")
      : tr("原地压缩 · 压前自动存快照", "Native /compact · auto snapshot");

  const onJumpQuota = () => {
    try {
      window.dispatchEvent(new CustomEvent("t3x:focus-carrier-panel"));
    } catch {}
    setOpen(false);
  };

  const onInsertQuick = async (item) => {
    const body = item.builtin ? (isZh ? item.bodyZh : item.bodyEn) : item.body;
    const text = t3pInterpolateSnippet(body, { ...metrics, model: modelLabel });
    try {
      if (text.trim().toLowerCase() === "/compact" && typeof triggerCompact === "function") {
        try {
          await triggerCompact({ source: "snippet" });
        } catch {}
        setSnipOpen(false);
        return;
      }
      const ok = item.replaceAll ? host.composer?.setText?.(text) : host.composer?.insert?.(text);
      if (ok) {
        host.composer?.focus?.();
        notify(tr(`已插入「${item.builtin ? (isZh ? item.titleZh : item.titleEn) : item.title}」`, `Inserted "${item.builtin ? (isZh ? item.titleZh : item.titleEn) : item.title}"`));
      }
    } catch {}
    setSnipOpen(false);
  };

  const sliceReadout = hoveredSlice && metrics.slices && metrics.slices[hoveredSlice] ? metrics.slices[hoveredSlice] : null;
  const sliceNames = { uncached: tr("未缓存输入", "Uncached"), cached: tr("缓存命中", "Cached"), output: tr("输出 Token", "Output") };
  const lastCompact = compactions.length ? compactions[compactions.length - 1] : null;

  const popScrubPt = popScrubIdx !== null && popScrubIdx >= 0 && popScrubIdx < history.length ? history[popScrubIdx] : null;
  const popScrubPrev = popScrubPt && popScrubIdx > 0 ? history[popScrubIdx - 1] : null;
  const popScrubDelta =
    popScrubPt && popScrubPrev && Number.isFinite(popScrubPt.tokens) && Number.isFinite(popScrubPrev.tokens)
      ? popScrubPt.tokens - popScrubPrev.tokens
      : null;
  const popScrubTxt = popScrubPt
    ? tr(
        `第 ${popScrubIdx + 1} 轮 · ${t3pFmtTok(popScrubPt.tokens)}${popScrubDelta !== null ? ` (${t3pFmtSignedTok(popScrubDelta)})` : ""}`,
        `T${popScrubIdx + 1} · ${t3pFmtTok(popScrubPt.tokens)}${popScrubDelta !== null ? ` (${t3pFmtSignedTok(popScrubDelta)})` : ""}`
      )
    : null;

  const renderSection = (sec) => {
    if (!sec) return null;
    if (sec.id === "speed") {
      if (!sec.visible) return null;
      const hasFiltered = shownTpsVal !== null && shownTpsVal > 0 && speed.filteredCount > 0;
      const tpsParts = [];
      if (speed.sessionTps !== null && speed.sessionTps !== undefined) tpsParts.push(tr(`均值 ${t3pFmtRate(speed.sessionTps)}`, `Avg ${t3pFmtRate(speed.sessionTps)}`));
      if (speed.windowTps !== null && speed.windowTps !== undefined) tpsParts.push(tr(`5轮 ${t3pFmtRate(speed.windowTps)}`, `5T ${t3pFmtRate(speed.windowTps)}`));
      if (speed.latestTps !== null && speed.latestTps !== undefined) tpsParts.push(tr(`最近 ${t3pFmtRate(speed.latestTps)}`, `Last ${t3pFmtRate(speed.latestTps)}`));
      if (hasFiltered) tpsParts.push(tr(`已过滤 ${speed.filteredCount} 次突发`, `filtered ${speed.filteredCount} burst(s)`));
      const tpsTipBase = tpsParts.length ? tpsParts.join(" · ") : tr("会话平均输出速率", "Session average output speed");
      const tpsTip =
        tpsTipBase +
        tr(" · 点击一键切换全局均值/实时", " · Click to toggle avg/live globally");
      const ctxTip = metrics.hasData
        ? tr(
            `剩余可用 ${t3pFmtTok(remTokens)} (余 ${freePct ?? 0}%) · 已用 ${t3pFmtTok(metrics.usedTokens)} / ${maxPrefix}${t3pFmtTok(metrics.maxTokens)}${metrics.estTurnsLeft === 0 ? " · 预计不足 1 轮" : metrics.estTurnsLeft !== null ? ` · 预计还可聊约 ${metrics.estTurnsLeft} 轮` : ""}${speed.ttftSec !== null ? ` · 最近首字 ${t3pFmtSec(speed.ttftSec)}` : ""}`,
            `${t3pFmtTok(remTokens)} left (${freePct ?? 0}%) · ${t3pFmtTok(metrics.usedTokens)} / ${maxPrefix}${t3pFmtTok(metrics.maxTokens)}${metrics.estTurnsLeft === 0 ? " · <1 turn left" : metrics.estTurnsLeft !== null ? ` · ~${metrics.estTurnsLeft} turns left` : ""}${speed.ttftSec !== null ? ` · last TTFT ${t3pFmtSec(speed.ttftSec)}` : ""}`
          )
        : tr("当前会话上下文剩余容量", "Remaining context window headroom");
      const cacheTipBase =
        avgCache !== null
          ? tr(
              `Token 加权均值 ${avgCache}%${latestCache !== null ? ` · 实时 ${latestCache}%` : ""}${speed.savedTokens > 0 ? ` · 累计已省 ${t3pFmtTok(speed.savedTokens)}` : ""}`,
              `Token-weighted avg ${avgCache}%${latestCache !== null ? ` · live ${latestCache}%` : ""}${speed.savedTokens > 0 ? ` · saved ${t3pFmtTok(speed.savedTokens)}` : ""}`
            )
          : tr("Token 加权平均缓存命中率", "Token-weighted average cache hit");
      const cacheTip =
        cacheTipBase +
        tr(" · 点击一键切换全局均值/实时", " · Click to toggle avg/live globally");
      return h(
        "div",
        { key: "sec-speed", className: "t3p-pop-sec is-kpi" },
        h(
          "div",
          { className: "t3p-kpi-strip", "data-t3p-speed-strip": "1", "data-t3p-telem-mode": isLive ? "live" : "avg" },
          h(
            "button",
            {
              type: "button",
              className: "t3p-kpi-cell" + (hasFiltered ? " has-filter" : ""),
              "data-t3p-kpi-speed": "1",
              onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
              title: tpsTip,
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, tpsHeadLabel, h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄")),
            h("span", { className: "t3p-kpi-val t3p-mono t3p-num" }, shownTpsVal ? t3pFmtRate(shownTpsVal, true) : "—", shownTpsVal ? h("small", null, "tok/s") : null)
          ),
          h(
            "div",
            {
              className: "t3p-kpi-cell",
              "data-t3p-kpi-context": "1",
              title: ctxTip,
            },
            h("span", { className: "t3p-kpi-lbl" }, tr("上下文", "Context")),
            h("span", { className: "t3p-kpi-val t3p-mono t3p-num" }, remTokens !== null ? t3pFmtTok(remTokens) : "—", ctxSubText ? h("small", { className: ctxSubWarn ? "is-warn" : undefined }, ctxSubText) : null)
          ),
          h(
            "button",
            {
              type: "button",
              className: "t3p-kpi-cell" + hitToneCls,
              "data-t3p-kpi-cache": "1",
              "data-warn": speed.latestBreak || (shownCachePct !== null && shownCachePct < 30) ? "1" : "0",
              onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
              title: cacheTip,
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, cacheHeadLabel),
            h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄"),
            h(
              "span",
              { className: "t3p-kpi-val t3p-mono t3p-num" },
              shownCachePct !== null ? shownCachePct + "%" : "—"
            )
          )
        )
      );
    }
    if (sec.id === "spectrum") {
      if (!sec.visible) return null;
      const specEst = Boolean(metrics.spectrumEstimated);
      const specPrefix = specEst ? "~" : "";
      const specTitle = specEst
        ? tr("当前引擎仅上报窗口总量，按最近已完成轮次真实缓存率与输出量折算", "Window total only; proportioned from latest turn cache hit & output")
        : metrics.compactAt
        ? tr(`自动压缩线 ${t3pFmtTok(metrics.compactAt)}`, `Auto-compact line ${t3pFmtTok(metrics.compactAt)}`)
        : undefined;
      return h(
        "div",
        { key: "sec-spectrum", className: "t3p-pop-sec is-spec", title: specTitle },
        h(T3PSegBar, { h, metrics, compacting, hoveredSlice, onHoverSlice: setHoveredSlice }),
        h(
          "div",
          {
            className: "t3p-spec-inline" + (compacting ? " is-comp" : metrics.critical ? " is-crit" : ""),
            "data-t3p-spec-inline": "1",
            "data-t3p-spectrum-est": specEst ? "1" : "0",
            title: specTitle,
            onMouseLeave: () => { setHoveredSlice(null); setDraftFocus(false); },
          },
          sliceReadout
            ? h(
                "div",
                { className: "t3p-spec-focus t3p-mono t3p-num", "data-t3p-slice-focus": hoveredSlice },
                h("span", { className: "t3p-swatch is-" + hoveredSlice }),
                h("span", null, `${sliceNames[hoveredSlice]} · ${specPrefix}${t3pFmtTok(sliceReadout.tokens)} (${sliceReadout.pct}%)`)
              )
            : [
                ["uncached", tr("未缓存", "Uncached"), specPrefix + t3pFmtTok(metrics.slices.uncached.tokens)],
                ["cached", tr("缓存", "Cached"), specPrefix + t3pFmtTok(metrics.slices.cached.tokens)],
                ["output", tr("输出", "Output"), specPrefix + t3pFmtTok(metrics.slices.output.tokens)],
              ].map(([key, label, tokStr]) =>
                h(
                  "button",
                  {
                    key,
                    type: "button",
                    className: "t3p-spec-dot-btn",
                    "data-t3p-slice": key,
                    onMouseEnter: () => { setDraftFocus(false); setHoveredSlice(key); },
                    onFocus: () => { setDraftFocus(false); setHoveredSlice(key); },
                  },
                  h("span", { className: "t3p-swatch is-" + key }),
                  h("span", { className: "t3p-spec-dot-lbl" }, label),
                  h("span", { className: "t3p-spec-dot-val t3p-mono t3p-num" }, tokStr)
                )
              )
        )
      );
    }
    if (sec.id === "trend") {
      return h(
        "div",
        { key: "sec-trend", className: "t3p-pop-sec is-fold" },
        h(
          "div",
          { className: "t3p-pop-fold-hd" },
          h(
            "button",
            {
              type: "button",
              className: "t3p-fold-toggle",
              "data-t3p-pop-trend-fold": "1",
              "aria-expanded": trendExpanded ? "true" : "false",
              onClick: togglePopTrend,
            },
            h("span", { className: "t3p-fold-chev" + (trendExpanded ? " is-open" : "") }, h(T3PIcon, { h, name: "chevron", size: 11 })),
            h("span", null, tr("会话趋势", "Trend")),
            lastCompact ? h("span", { className: "t3p-compact-chip t3p-mono t3p-num", "data-t3p-compact-chip": "1" }, tr(`省 ${lastCompact.savedPct}%`, `-${lastCompact.savedPct}%`)) : null,
            popScrubTxt
              ? h("span", { className: "t3p-spark-readout t3p-mono t3p-num", "data-t3p-pop-scrub": "1" }, popScrubTxt)
              : h("span", { className: "t3p-fold-meta t3p-mono t3p-num" }, tr(`${history.length} 采样`, `${history.length} pts`))
          ),
          trendExpanded
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-mode-link",
                  "data-t3p-trend-toggle": "1",
                  onClick: () => setTrendMode((m) => (m === "cumulative" ? "delta" : "cumulative")),
                  title: tr("点击切换累计曲线 / 单轮增量柱图", "Click to toggle cumulative line / step-delta bars"),
                },
                trendMode === "delta" ? tr("增量 ↻", "Delta ↻") : tr("累计 ↻", "Line ↻")
              )
            : null
        ),
        trendExpanded
          ? h(
              "div",
              {
                className: "t3p-spark-click",
                style: { marginTop: "6px" },
                onClick: () => setTrendMode((m) => (m === "cumulative" ? "delta" : "cumulative")),
                title: tr("点击切换累计 / 增量", "Toggle line / delta"),
              },
              h(T3PSparkline, {
                h,
                points: history,
                maxTokens: metrics.maxTokens,
                compactAt: metrics.compactAt,
                tone: compacting ? "compacting" : metrics.critical ? "danger" : metrics.tone,
                height: 44,
                width: effCardMode === "vial" ? 302 : 298,
                mode: trendMode,
                hoveredIdx: popScrubIdx,
                onHoverIdx: setPopScrubIdx,
              })
            )
          : null
      );
    }
    return null;
  };

  const quickSnipPop =
    snipOpen && modules.snippets
      ? h(
          "div",
          { ref: snipPopRef, className: "t3p-quick-snips", style: { left: snipPos.left + "px", top: snipPos.top + "px" }, role: "menu", "data-t3p-quick-snips": "1" },
          h(
            "div",
            { className: "t3p-qs-head" },
            h("span", { style: { display: "inline-flex", alignItems: "center", gap: "5px", fontWeight: 600 } }, h(T3PIcon, { h, name: "zap", size: 12 }), tr("极速指令", "Quick Snippets")),
            h("button", { type: "button", className: "t3p-btn-link", onClick: () => { setSnipOpen(false); openToolbox("snippets"); } }, tr("管理", "Manage"))
          ),
          h(
            "div",
            { className: "t3p-qs-list" },
            quickList.map((item, idx) =>
              h(
                "button",
                {
                  key: item.id,
                  type: "button",
                  className: "t3p-qs-item" + (idx === activeSnipIdx ? " is-selected" : ""),
                  "data-t3p-qs-idx": idx,
                  onMouseEnter: () => setActiveSnipIdx(idx),
                  onClick: () => onInsertQuick(item),
                },
                h("span", { className: "t3p-qs-title" }, item.builtin ? (isZh ? item.titleZh : item.titleEn) : item.title),
                h("span", { className: "t3p-qs-tag" }, item.budgetTok ? `≤${item.budgetTok}` : item.builtin ? tr("内置", "Built-in") : tr("自定", "Custom"))
              )
            )
          )
        )
      : null;

  const metricsSet = new Set(
    Array.isArray(toolbarMetrics) && toolbarMetrics.length
      ? toolbarMetrics
      : ["speed", "cache", "context"]
  );
  const hasJump = Boolean(carrierPulse);
  const autoEntryActive = Boolean(autoCompactByThread && autoCompactByThread[threadKey]?.active);
  const isHandedOff = Boolean(autoHandoffDoneByThread && autoHandoffDoneByThread[threadKey]);
  const activePulseInfo = carrierPulse && carrierPulse.carriers && activeCarrier ? carrierPulse.carriers[activeCarrier] : null;
  const altCarrier = typeof t3pPickAlternativeCarrier === "function" ? t3pPickAlternativeCarrier(carrierPulse, activeCarrier) : null;
  const isDualRiskNow = Boolean(activePulseInfo && t3pFinite(activePulseInfo.remPct) !== null && activePulseInfo.remPct < 20 && altCarrier);
  const guardDismissed = typeof t3pIsGuardDismissed === "function"
    ? t3pIsGuardDismissed(snap.dismissedGuards && snap.dismissedGuards[threadKey], metrics)
    : Boolean(snap.dismissedGuards && snap.dismissedGuards[threadKey]);
  const guardBannerVisible = Boolean(
    modules.guard &&
      !compacting &&
      !autoEntryActive &&
      !isHandoffBusy &&
      !isHandedOff &&
      !(autoCompact && working && !isDualRiskNow) &&
      metrics.shouldGuard &&
      !guardDismissed
  );
  const lastAutoStatus = (lastAutoCompactStatusByThread && lastAutoCompactStatusByThread[threadKey]) || null;
  const showAutoFailHint = Boolean(
    !guardBannerVisible &&
      autoCompact &&
      guardThreshold !== "off" &&
      metrics.autoCompactReached &&
      lastAutoStatus &&
      !lastAutoStatus.ok &&
      lastAutoStatus.reason
  );
  const showQuietAdvisor = Boolean(!guardBannerVisible && (showAutoFailHint || (advisor && (advisor.level === "danger" || advisor.level === "warn"))));
  const pctHeroText = sliceReadout ? sliceReadout.pct + "%" : metrics.hasData ? metrics.pctExact : "—";
  const heroSubText = sliceReadout
    ? `${sliceNames[hoveredSlice]} · ${t3pFmtTok(sliceReadout.tokens)}`
    : metrics.hasData && freePct !== null
    ? tr(`已用 · 余 ${freePct}%`, `used · ${freePct}% free`)
    : tr("等待上下文上报", "Standby");

  const quotaStatusText = {
    ok: tr("充裕", "Healthy"),
    tight: tr("余量偏紧", "Tight"),
    low: tr("额度偏低", "Low"),
    idle: tr("待命", "Idle"),
  };
  const winLabelOf = (w) => {
    if (w.customLabel) return w.customLabel;
    if (w.kind === "weekly") return tr("周额度", "Weekly");
    return tr("5h窗口", "5h Win");
  };
  const paceLabelOf = (pace) =>
    pace === "ahead" ? tr("偏快", "Fast") : pace === "under" ? tr("偏慢", "Slow") : tr("正常", "On pace");

  const onResetSecOrder = () => {
    if (typeof setPopoverSections === "function") {
      setPopoverSections([
        { id: "speed", visible: true },
        { id: "spectrum", visible: true },
        { id: "trend", visible: false },
      ]);
      notify(tr("已还原区块顺序", "Section order reset"));
    }
  };

  const renderDraggableSection = (sec, idx) => {
    const inner = renderSection(sec);
    if (!inner) return null;
    const isArm = armSecId === sec.id;
    const isDrag = dragSecId === sec.id;
    const otherList = dragSecId ? sectionsList.filter((s) => s.id !== dragSecId) : [];
    const otherPos = otherList.findIndex((s) => s.id === sec.id);
    const showLineBefore = Boolean(dragSecId && !isDrag && dropSecIdx !== null && otherPos === dropSecIdx);
    const showLineAfter = Boolean(dragSecId && !isDrag && dropSecIdx !== null && otherPos === otherList.length - 1 && dropSecIdx === otherList.length);
    return h(
      "div",
      {
        key: "wrap-" + sec.id,
        ref: (el) => { if (el) secRefs.current[sec.id] = el; else delete secRefs.current[sec.id]; },
        className: "t3p-pop-sec-wrap" + (isArm ? " is-arm" : "") + (isDrag ? " is-dragging" : ""),
        style: isDrag ? { transform: `translate3d(0, ${dragSecDy.toFixed(1)}px, 0) scale(1.015)` } : undefined,
        "data-t3p-sec-card": sec.id,
        "data-t3p-drag-arm": isArm ? "1" : "0",
        "data-t3p-dragging": isDrag ? "1" : "0",
        "data-t3p-sec-idx": String(idx),
        title: tr("长按 0.3 秒上下拖动排序（Esc 取消）", "Hold 280ms to drag & reorder (Esc cancels)"),
        onPointerDown: (ev) => startSecPress(sec.id, ev),
      },
      showLineBefore ? h("div", { className: "t3p-pop-drop-line is-top", "data-t3p-drop-line": "1" }) : null,
      h("span", { className: "t3p-sec-grip", "aria-hidden": "true" }, "⋮⋮"),
      inner,
      showLineAfter ? h("div", { className: "t3p-pop-drop-line is-bot", "data-t3p-drop-line": "1" }) : null
    );
  };

  const speedCardPop =
    speedCardEnabled && speedOpen && modules.vial
      ? h(
          "div",
          {
            ref: speedCardRef,
            className: "t3p-speed-card",
            style: { left: speedPos.left + "px", top: speedPos.top + "px" },
            role: "dialog",
            "aria-label": tr("独立速率小窗", "Standalone speed card"),
            "data-t3p-speed-card": "1",
            "data-t3p-tone": effTone,
          },
          h(
            "div",
            { className: "t3p-speed-head" },
            h("span", { className: "t3p-speed-title" }, tr("吞吐速率", "Throughput")),
            h(
              "div",
              { className: "t3p-speed-head-acts" },
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-mode-link",
                  "data-t3p-speed-mode-toggle": "1",
                  onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
                  title: tr("一键切换全局均值/实时", "Toggle avg/live globally"),
                },
                isLive ? tr("实时 ⇄", "Live ⇄") : tr("均值 ⇄", "Avg ⇄")
              ),
              h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-speed-close": "1", onClick: () => setSpeedOpen(false), "aria-label": tr("关闭", "Close"), title: tr("关闭 (Esc)", "Close (Esc)") }, h(T3PIcon, { h, name: "close", size: 12 }))
            )
          ),
          h(
            "dl",
            { className: "t3p-speed-dl t3p-num" },
            h("dt", { className: "is-pick", "data-active": isLive ? "1" : "0", onClick: () => setTelemetryMode && setTelemetryMode("live") }, tr("最近速率", "Latest TPS")),
            h("dd", { className: "t3p-mono is-pick", "data-active": isLive ? "1" : "0", onClick: () => setTelemetryMode && setTelemetryMode("live") }, speed.latestTps ? t3pFmtRate(speed.latestTps) : "—"),
            h("dt", null, tr("5 轮滑窗", "5-turn window")),
            h("dd", { className: "t3p-mono" }, speed.windowTps ? t3pFmtRate(speed.windowTps) : "—"),
            h("dt", { className: "is-pick", "data-active": !isLive ? "1" : "0", onClick: () => setTelemetryMode && setTelemetryMode("avg") }, tr("全程均值", "Session avg")),
            h("dd", { className: "t3p-mono is-pick", "data-active": !isLive ? "1" : "0", onClick: () => setTelemetryMode && setTelemetryMode("avg") }, speed.sessionTps ? t3pFmtRate(speed.sessionTps) : "—"),
            h("dt", null, tr("首字延迟", "TTFT")),
            h("dd", { className: "t3p-mono" }, speed.ttftSec !== null ? t3pFmtSec(speed.ttftSec) : "—"),
            h("dt", null, tr("命中率", "Hit rate")),
            h("dd", { className: "t3p-mono", "data-warn": speed.latestBreak ? "1" : "0" }, shownCachePct !== null ? `${shownCachePct}%` : "—")
          )
        )
      : null;

  const popover =
    open && modules.vial
      ? h(
          "div",
          {
            ref: popRef,
            className: "t3p-popover" + (effCardMode === "bar" ? " is-bar-mode" : ""),
            style: { left: pos.left + "px", top: pos.top + "px", width: Math.min(popWidth, Math.max(240, vw - 16)) + "px" },
            role: "dialog",
            "aria-label": tr("上下文窗口", "Context Window"),
            "data-t3p-popover": "1",
            "data-t3p-card-mode": effCardMode,
            "data-t3p-telem-mode": isLive ? "live" : "avg",
            "data-t3p-rim-mode": rimMode || "prism",
            "data-t3p-tone": effTone,
          },
          effCardMode === "vial"
            ? h(
                "aside",
                { className: "t3p-pop-well", "data-t3p-well": "1" },
                h(
                  "div",
                  { className: "t3p-pop-well-hd t3p-num" },
                  h("span", { className: "t3p-well-max" }, metrics.maxTokens ? maxPrefix + t3pFmtTok(metrics.maxTokens) : "CTX")
                ),
                h(
                  "div",
                  { className: "t3p-pop-well-slot" },
                  h(T3PVialCanvas, { h, React, metrics, working, compacting, sensitivity: vialSensitivity, variant: "hero", heroW: 132, heroH: 302, vialStyle: effStyle, guardThreshold, isDark, accentTone: effTone, stirSignal: stirTick, sloshImpulse, hoveredSlice, draftFocus, interactive: true, onRendererMode })
                ),
                h("div", { className: "t3p-pop-well-ft t3p-mono" + (compacting ? " is-comp" : metrics.critical ? " is-crit" : "") }, footWord)
              )
            : null,
          h(
            "div",
            { className: "t3p-pop-main" + (dragSecId ? " is-sec-dragging" : "") },
            h(
              "div",
              {
                className: "t3p-pop-sec t3p-pop-drag",
                "data-t3p-drag-header": "1",
                title: effCardMode === "vial" ? tr("按住左右拖动可摇晃瓶内液体", "Drag horizontally to slosh liquid") : undefined,
                onPointerDown: (ev) => {
                  if (effCardMode !== "vial") return;
                  if (ev.target && ev.target.closest && ev.target.closest("button")) return;
                  dragRef.current = { active: true, lastX: ev.clientX || 0 };
                },
              },
              h(
                "div",
                { className: "t3p-pop-topbar" },
                h("span", { className: "t3p-pop-title" }, tr("上下文窗口", "Context Window")),
                h(
                  "div",
                  { className: "t3p-pop-head-acts" },
                  h("button", {
                    type: "button",
                    className: "t3p-icon-btn",
                    "data-t3p-pop-dock": "1",
                    onClick: () => {
                      setOpen(false);
                      openToolbox("context");
                    },
                    "aria-label": tr("打开棱镜工具箱", "Open Prism Dock"),
                    title: tr("打开棱镜工具箱", "Open Prism Dock"),
                  }, h(T3PIcon, { h, name: "dock", size: 13.5 })),
                  h("button", {
                    type: "button",
                    className: "t3p-icon-btn",
                    "data-t3p-pop-gear": "1",
                    onClick: (ev) => {
                      if (ev && ev.shiftKey) {
                        onResetSecOrder();
                        return;
                      }
                      setOpen(false);
                      if (typeof openSettings === "function") openSettings("telemetry");
                      else openToolbox("settings");
                    },
                    "aria-label": tr("遥测设置", "Telemetry settings"),
                    title: tr("遥测设置（Shift+点击还原排序）", "Telemetry settings (Shift+click resets order)"),
                  }, h(T3PIcon, { h, name: "gear", size: 13.5 })),
                  !isNarrow
                    ? h(
                        "button",
                        {
                          type: "button",
                          className: "t3p-mode-pill",
                          "data-t3p-vial-mode-toggle": "1",
                          onClick: toggleCardViewMode,
                          "aria-label": effCardMode === "vial" ? tr("极简长条", "Bar view") : tr("晶柱杯", "Crystal view"),
                          title: effCardMode === "vial" ? tr("切换为极简长条卡", "Switch to compact bar view") : tr("切换为晶柱杯卡", "Switch to crystal cup view"),
                        },
                        h("span", { className: "t3p-mode-dot", "aria-hidden": "true" }),
                        h("span", null, effCardMode === "vial" ? tr("晶柱杯", "Crystal") : tr("极简长条", "Bar"))
                      )
                    : null,
                  h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-pop-close": "1", onClick: () => setOpen(false), "aria-label": tr("关闭", "Close"), title: tr("关闭 (Esc)", "Close (Esc)") }, h(T3PIcon, { h, name: "close", size: 14 }))
                )
              ),
              h(
                "div",
                { className: "t3p-pop-hero-row" },
                h(
                  "div",
                  { className: "t3p-pop-hero-l" },
                  h("span", { className: "t3p-pop-pct t3p-num" + (metrics.critical ? " is-crit" : compacting ? " is-comp" : ""), "data-t3p-pop-pct": "1" }, pctHeroText),
                  h("span", { className: "t3p-pop-pct-sub t3p-num" }, heroSubText)
                ),
                h("span", { className: "t3p-pop-cap t3p-mono t3p-num" }, metrics.hasData ? `${t3pFmtTok(metrics.usedTokens)} / ${maxPrefix}${t3pFmtTok(metrics.maxTokens)}` : "—")
              ),
              h(
                "div",
                { className: "t3p-pop-model-row", title: modelLabel },
                h("span", { className: "t3p-dot " + (compacting ? "compacting" : metrics.critical ? "danger" : metrics.tone) }),
                h("span", { className: "t3p-pop-model-name" }, modelLabel),
                routeInfo && routeInfo.switched
                  ? h("span", { className: "t3p-route-shift", "data-t3p-route-shift": "1", title: tr(`已切换 ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`, `Switched ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`) }, h(T3PIcon, { h, name: "bolt", size: 10, color: "#fbbf24" }))
                  : null
              ),
              showQuietAdvisor
                ? h(
                    "div",
                    { className: "t3p-advisor-inline is-" + (showAutoFailHint ? "warn" : advisor.level), "data-t3p-advisor": "1" },
                    showAutoFailHint
                      ? tr(`自动压缩未触发：${t3pAutoCompactReasonLabel(lastAutoStatus.reason, tr)}`, `Auto-compact skipped: ${t3pAutoCompactReasonLabel(lastAutoStatus.reason, tr)}`)
                      : advisor.text
                  )
                : null
            ),
            sectionsList.map(renderDraggableSection),
            (() => {
              const ccrSavedTok = Math.max(0, Number(snap?.ccrStats?.totalSavedTokens) || 0);
              const compactFreedTok = compactions.reduce(
                (sum, c) => sum + Math.max(0, Number(c?.freedTokens || c?.savedTokens || ((Number(c?.fromTokens) || 0) - (Number(c?.toTokens) || 0))) || 0),
                0
              );
              const cacheSavedTok = Math.max(0, Number(speed.savedTokens) || 0);
              const savedBreakdownZh = [
                cacheSavedTok > 0 ? `缓存命中省 ${t3pFmtTok(cacheSavedTok)}` : "",
                ccrSavedTok > 0 ? `CCR 拦截省 ~${t3pFmtTok(ccrSavedTok)}` : "",
                compactFreedTok > 0 ? `压缩回落省 ~${t3pFmtTok(compactFreedTok)}` : "",
              ].filter(Boolean).join(" · ");
              const savedBreakdownEn = [
                cacheSavedTok > 0 ? `Cache saved ${t3pFmtTok(cacheSavedTok)}` : "",
                ccrSavedTok > 0 ? `CCR saved ~${t3pFmtTok(ccrSavedTok)}` : "",
                compactFreedTok > 0 ? `Compact freed ~${t3pFmtTok(compactFreedTok)}` : "",
              ].filter(Boolean).join(" · ");
              return h(
                "div",
                { className: "t3p-ledger", "data-t3p-ledger": "1" },
                h(
                  "div",
                  { className: "t3p-ledger-hd" },
                  h("span", null, tr("离线效能小账本", "Offline Ledger")),
                  ccrSavedTok > 0
                    ? h("span", { className: "t3p-ledger-tag", "data-t3p-ledger-ccr": "1", title: tr(`CCR 已拦截并可逆压缩约 ${t3pFmtTok(ccrSavedTok)} tokens`, `CCR intercepted ~${t3pFmtTok(ccrSavedTok)} reversible tokens`) }, tr(`CCR 省 ~${t3pFmtTok(ccrSavedTok)} · 仅本机`, `CCR ~${t3pFmtTok(ccrSavedTok)} · Local`))
                    : h("span", { className: "t3p-ledger-tag" }, tr("独立 · 零外发", "Local only"))
                ),
                h(
                  "div",
                  { className: "t3p-ledger-grid t3p-num" },
                  h(
                    "div",
                    {
                      className: "t3p-ledger-cell",
                      title:
                        savedBreakdownZh
                          ? tr(
                              `本机累计节省明细：${savedBreakdownZh}（上方色条为当前单帧窗口占比）`,
                              `Local savings breakdown: ${savedBreakdownEn} (bar above shows current window snapshot)`
                            )
                          : tr("本会话多步累计命中缓存节省量（上方色条为当前单帧窗口占比）", "Cumulative session cache savings across steps (bar above shows current window snapshot)"),
                    },
                    h("strong", null, cacheSavedTok > 0 ? t3pFmtTok(cacheSavedTok) : "—"),
                    h("span", null, tr("累计省缓", "Total Saved"))
                  ),
                  h(
                    "div",
                    {
                      className: "t3p-ledger-cell",
                      title:
                        compactFreedTok > 0
                          ? tr(`本会话累计触发压缩或接力次数（累计释放 ~${t3pFmtTok(compactFreedTok)} tokens）`, `Total compaction or handoff count (~${t3pFmtTok(compactFreedTok)} tokens freed)`)
                          : tr("本会话累计触发压缩或接力次数", "Total compaction or handoff count in this thread"),
                    },
                    h(
                      "strong",
                      null,
                      (() => {
                        const cnt =
                          threadTelemetry &&
                          threadTelemetry.compactionCount !== undefined &&
                          threadTelemetry.compactionCount !== null &&
                          Number.isFinite(Number(threadTelemetry.compactionCount))
                            ? Math.max(0, Math.round(Number(threadTelemetry.compactionCount)))
                            : compactions.length;
                        return tr(`${cnt} 次`, String(cnt));
                      })()
                    ),
                    h("span", null, tr("压缩", "Compacts"))
                  ),
                  h(
                    "div",
                    {
                      className: "t3p-ledger-cell",
                      title:
                        speed.ttftSec !== null
                          ? tr(`最近已完成回合首字延迟 ${t3pFmtSec(speed.ttftSec)}（含工具调用回合的首响应计时）`, `Latest completed turn TTFT ${t3pFmtSec(speed.ttftSec)} (includes first model response on tool turns)`)
                          : tr("最近已完成回合首字延迟（等待回合上报）", "Latest completed turn time to first token (awaiting turn data)"),
                    },
                    h("strong", null, speed.ttftSec !== null ? t3pFmtSec(speed.ttftSec) : "—"),
                    h("span", null, tr("首字", "TTFT"))
                  ),
                  h(
                    "div",
                    {
                      className: "t3p-ledger-cell",
                      title: tr("所有统计均在本机只读计算，零外部上报", "Computed locally read-only with zero external telemetry"),
                    },
                    h("strong", { className: "is-hit-good" }, tr("离线", "Local")),
                    h("span", null, tr("仅本机", "Private"))
                  )
                )
              );
            })(),
            activeQuotaGroup
              ? h(
                  "div",
                  {
                    className: "t3p-q-sec",
                    "data-t3p-pop-quota": "1",
                    "data-t3p-quota-group": activeQuotaGroup.id,
                  },
                  h(
                    "div",
                    { className: "t3p-q-head" },
                    h(
                      "div",
                      { className: "t3p-q-title-wrap" },
                      hasJump
                        ? h(
                            "button",
                            {
                              type: "button",
                              className: "t3p-q-title-btn",
                              "data-t3p-jump-quota": "1",
                              onClick: onJumpQuota,
                              title:
                                activeQuotaGroup.rawName && activeQuotaGroup.rawName !== activeQuotaGroup.title
                                  ? tr(
                                      `点击定位右侧额度面板（${activeQuotaGroup.rawName}）`,
                                      `Click to focus quota panel (${activeQuotaGroup.rawName})`
                                    )
                                  : tr("点击定位右侧额度面板", "Click to focus quota panel"),
                            },
                            activeQuotaGroup.title
                          )
                        : h(
                            "span",
                            {
                              className: "t3p-q-title",
                              title:
                                activeQuotaGroup.rawName && activeQuotaGroup.rawName !== activeQuotaGroup.title
                                  ? activeQuotaGroup.rawName
                                  : undefined,
                            },
                            activeQuotaGroup.title
                          ),
                      h(
                        "span",
                        {
                          className: "t3p-q-badge is-" + activeQuotaGroup.status,
                          "data-status": activeQuotaGroup.status,
                        },
                        quotaStatusText[activeQuotaGroup.status] || quotaStatusText.idle
                      )
                    ),
                    quotaScope === "all" && visibleLimitGroups.length > 1
                      ? h(
                          "div",
                          { className: "t3p-q-tabs", role: "group", "aria-label": tr("切换配额池", "Switch quota pool") },
                          visibleLimitGroups.map((g) => {
                            const active = g.id === activeQuotaGroup.id;
                            return h(
                              "button",
                              {
                                key: g.id,
                                type: "button",
                                className: "t3p-q-tab" + (active ? " is-active" : ""),
                                "data-t3p-qtab": g.id,
                                "aria-pressed": active ? "true" : "false",
                                title: g.rawName && g.rawName !== g.tabLabel ? g.rawName : undefined,
                                onClick: () => setSelectedQuotaGroupId(g.id),
                              },
                              g.tabLabel
                            );
                          })
                        )
                      : null
                  ),
                  h(
                    "div",
                    { className: "t3p-q-rows" },
                    activeQuotaGroup.windows.map((w, wIdx) => {
                      const etaText =
                        w.etaMs !== null && typeof t3pFmtQuotaEta === "function"
                          ? t3pFmtQuotaEta(w.etaMs, tr)
                          : "";
                      const tip =
                        w.expectedPct !== null
                          ? tr(
                              `应余 ${w.expectedPct}% · ${paceLabelOf(w.pace)}${etaText ? ` · ${etaText}后重置` : ""}`,
                              `Exp ${w.expectedPct}% · ${paceLabelOf(w.pace)}${etaText ? ` · resets in ${etaText}` : ""}`
                            )
                          : etaText
                          ? tr(`${etaText}后重置`, `Resets in ${etaText}`)
                          : undefined;
                      return h(
                        "div",
                        {
                          key: `${w.id}:${wIdx}`,
                          className: "t3p-q-row",
                          "data-t3p-qwin": w.kind,
                          title: tip,
                        },
                        h("span", { className: "t3p-q-lbl" }, winLabelOf(w)),
                        h(
                          "div",
                          { className: "t3p-q-track" },
                          h("i", {
                            className: "t3p-q-fill is-" + w.severity,
                            style: { width: w.remPct + "%" },
                          }),
                          w.expectedPct !== null
                            ? h("i", {
                                className: "t3p-q-mark",
                                "data-t3p-qmark": "1",
                                style: { left: w.expectedPct + "%" },
                                "aria-hidden": "true",
                              })
                            : null
                        ),
                        h(
                          "span",
                          { className: "t3p-q-val t3p-mono t3p-num is-" + w.severity },
                          `${w.remPct}%`,
                          etaText ? h("span", { className: "t3p-q-eta" }, ` · ${etaText}`) : null
                        )
                      );
                    })
                  )
                )
              : null,
            engineHintText
              ? h(
                  "div",
                  {
                    className: "t3p-engine-hint" + (popStrategy.suggestHandoff ? " is-handoff" : ""),
                    "data-t3p-engine-hint": "1",
                    title: engineHintText,
                  },
                  h("span", { className: "t3p-engine-hint-dot", "aria-hidden": "true" }),
                  h("span", null, engineHintText)
                )
              : null,
            h(
              "div",
              { className: "t3p-pop-actions" },
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-auto-pill t3p-num" + (autoCompact && guardThreshold !== "off" ? " is-on" : ""),
                  "data-t3p-pop-auto-toggle": "1",
                  "aria-pressed": autoCompact && guardThreshold !== "off" ? "true" : "false",
                  title:
                    autoCompact && guardThreshold !== "off"
                      ? tr(`自动守护已开：${Math.max(50, Number(guardThreshold) - 15)}% 静默预沉淀 · ${guardThreshold}% 自动压缩或 0% 满血续接（点击切换）`, `Auto guard on: ${Math.max(50, Number(guardThreshold) - 15)}% pre-distill · ${guardThreshold}% auto-compact/handoff`)
                      : tr("点击开启全自动无损压缩与续接守护", "Click to enable automatic compaction & handoff"),
                  onClick: () => setAutoCompact && setAutoCompact(!(autoCompact && guardThreshold !== "off")),
                },
                h("span", { className: "t3p-auto-dot", "aria-hidden": "true" }),
                h(
                  "span",
                  null,
                  autoCompact && guardThreshold !== "off"
                    ? tr(`自动 · ${guardThreshold}%`, `Auto · ${guardThreshold}%`)
                    : tr("手动", "Manual")
                )
              ),
              h(
                "div",
                { className: "t3p-pop-actions-r" },
                savedDraft
                  ? h("button", { type: "button", className: "t3p-pop-restore", "data-t3p-pop-restore": "1", onClick: () => { restoreDraft(savedDraft.text, "replace"); setOpen(false); } }, tr("恢复", "Restore"))
                  : null,
                popStrategy.track !== "handoff"
                  ? h("button", { type: "button", className: "t3p-btn", disabled: actionBusy, onClick: runHandoff, "data-t3p-action": "handoff", title: tr("0% 满血无损新开会话并带走记忆胶囊", "Start fresh 0% thread with lossless capsule") }, tr("接力", "Handoff"))
                  : null,
                h(
                  "button",
                  {
                    type: "button",
                    className: "t3p-btn t3p-btn-primary",
                    disabled: actionBusy,
                    onClick: runCompact,
                    "data-t3p-action": "compact",
                    title: tr("按当前引擎自动选择原地压缩或无损接力（Ctrl+Alt+K）", "Smart compact or lossless handoff for current engine (Ctrl+Alt+K)"),
                  },
                  h(T3PIcon, { h, name: "compact", size: 12 }),
                  actionBusy
                    ? popStrategy.track === "handoff"
                      ? tr("接力中…", "Handing off…")
                      : tr("压缩中…", "Compacting…")
                    : popStrategy.track === "handoff"
                    ? tr("接力", "Handoff")
                    : tr("压缩", "Compact")
                )
              )
            )
          )
        )
      : null;

  return h(
    React.Fragment,
    null,
    speedCardPop,
    quickSnipPop,
    popover
  );
}

function T3PVialToolbarWidget({
  host,
  modules,
  showQuickSnipBtn,
  toolbarTelemetry = true,
  toolbarMetrics,
  telemetryMode = "avg",
  toggleTelemetryMode,
  speedCardEnabled = false,
  guardThreshold = "85",
  autoCompactByThread = null,
  vialStyle,
  vialSensitivity,
  accentTone,
  resolvedTone,
  activeOverlay = null,
  toggleOverlay,
  triggerCompact,
  overlayAnchors,
  useChatSnapshot,
  tr,
}) {
  const { React, h } = host;
  const snap = useChatSnapshot();
  const isDark = t3pUseDarkMode(React);
  const btnRef = React.useRef(null);
  const snipBtnRef = React.useRef(null);
  const [vw, setVw] = React.useState(() => (typeof window !== "undefined" ? window.innerWidth : 1280));
  const [stirTick, setStirTick] = React.useState(0);
  const effTone = resolvedTone || accentTone || "cobalt";

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  React.useEffect(() => {
    if (!overlayAnchors) return undefined;
    overlayAnchors.vialBtn = btnRef.current;
    overlayAnchors.snipBtn = snipBtnRef.current;
    return () => {
      if (overlayAnchors.vialBtn === btnRef.current) overlayAnchors.vialBtn = null;
      if (overlayAnchors.snipBtn === snipBtnRef.current) overlayAnchors.snipBtn = null;
    };
  }, [overlayAnchors, showQuickSnipBtn, modules.vial, modules.snippets]);

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const threadTelemetry = (snap.telemetryByThread && snap.telemetryByThread[threadKey]) || null;
  const history = snap.historyByThread[threadKey] || [];
  const routeInfo = (snap.routeByThread && snap.routeByThread[threadKey]) || null;
  const speed = snap.speedStats || {};
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, "", { model: modelLabel, guardThreshold, telemetry: threadTelemetry }),
    [state?.context, history, modelLabel, guardThreshold, threadTelemetry]
  );

  if (!modules.vial && !modules.snippets) return null;

  const effStyle = vialStyle === "capsule" ? "capsule" : vialStyle === "ring" ? "ring" : "tube";
  const autoEntry = autoCompactByThread && autoCompactByThread[threadKey];
  const isAutoActive = Boolean(autoEntry && autoEntry.active && autoEntry.isAuto);
  const isAutoCompacting = Boolean(compacting || (autoEntry && autoEntry.active));
  const toneCls = isAutoCompacting ? "is-compacting" : metrics.critical ? "is-danger" : "";
  const pctPrefix = metrics.isEstimatedUsage ? "~" : "";
  const badgeText = isAutoCompacting ? tr("压缩", "Cmp") : metrics.hasData && metrics.pctRounded !== null ? pctPrefix + metrics.pctRounded + "%" : "—";
  const isLive = telemetryMode === "live";
  const shownTpsVal = isLive
    ? speed.latestTps ?? speed.windowTps ?? speed.sessionTps ?? speed.avgTps
    : speed.sessionTps ?? speed.avgTps ?? speed.windowTps ?? speed.latestTps;
  const latestCache = speed.latestCacheHitPct ?? metrics.cacheHitPct;
  const avgCache = speed.avgCacheHitPct ?? latestCache;
  const shownCachePct = isLive ? (latestCache ?? avgCache) : (avgCache ?? latestCache);
  const altCachePct = isLive ? avgCache : latestCache;
  const remTokens = metrics.hasData && metrics.maxTokens > 0 ? Math.max(0, metrics.maxTokens - metrics.usedTokens) : null;
  const metricsSet = new Set(
    Array.isArray(toolbarMetrics) && toolbarMetrics.length
      ? toolbarMetrics
      : ["speed", "cache", "context"]
  );
  const open = activeOverlay === "popover";
  const snipOpen = activeOverlay === "snips";

  return h(
    React.Fragment,
    null,
    modules.snippets && showQuickSnipBtn
      ? h(
          "button",
          {
            ref: snipBtnRef,
            type: "button",
            className: "t3p-trigger t3p-trigger-icon",
            "aria-expanded": snipOpen ? "true" : "false",
            "aria-label": tr("极速指令", "Quick snippets"),
            "data-t3p-quick-snip-btn": "1",
            onClick: () => toggleOverlay && toggleOverlay("snips"),
          },
          h(T3PIcon, { h, name: "zap", size: 13 })
        )
      : null,
    modules.vial
      ? h(
          "div",
          { className: "t3p-bar", "data-t3p-bar": "1", "data-t3p-telem-mode": isLive ? "live" : "avg" },
          toolbarTelemetry && metricsSet.has("speed") && shownTpsVal !== null && vw >= 540
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-bar-chip t3p-num",
                  "data-t3p-bar-speed": "1",
                  onClick: () => {
                    if (speedCardEnabled) {
                      toggleOverlay && toggleOverlay("speed");
                    } else if (toggleTelemetryMode) {
                      toggleTelemetryMode();
                    }
                  },
                  title: speedCardEnabled
                    ? isLive
                      ? tr("当前为实时速率（点击展开独立速率小窗）", "Live TPS (toggle standalone speed card)")
                      : tr("当前为会话均值速率（点击展开独立速率小窗）", "Session average TPS (toggle standalone speed card)")
                    : isLive
                    ? tr("当前为实时速率（点击一键切回全局均值）", "Live TPS (click to switch all back to average)")
                    : tr("当前为会话均值速率（点击一键切换全局实时）", "Session average TPS (click to switch all to live)"),
                },
                h("span", { className: "t3p-bar-dim" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, isLive ? tr("实时", "Live") : tr("均速", "Avg")),
                h("strong", null, t3pFmtRate(shownTpsVal, true)),
                h("span", { className: "t3p-bar-dim" }, "tok/s")
              )
            : null,
          toolbarTelemetry && metricsSet.has("ttft") && speed.ttftSec !== null && vw >= 680
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-bar-chip t3p-num",
                  "data-t3p-bar-ttft": "1",
                  onClick: () => toggleOverlay && toggleOverlay(speedCardEnabled ? "speed" : "popover"),
                  title: speedCardEnabled
                    ? tr("首字延迟（点击展开独立速率小窗）", "Time to first token (toggle speed card)")
                    : tr("首字延迟（点击打开控制台）", "Time to first token (click for console)"),
                },
                h("span", { className: "t3p-bar-dim" }, tr("首字", "TTFT")),
                h("strong", null, t3pFmtSec(speed.ttftSec))
              )
            : null,
          toolbarTelemetry && metricsSet.has("cache") && shownCachePct !== null && vw >= 480
            ? h(
                "button",
                {
                  type: "button",
                  className:
                    "t3p-bar-chip t3p-num" +
                    (speed.latestBreak || shownCachePct < 30 ? " is-hit-warn" : shownCachePct >= 85 ? " is-hit-good" : ""),
                  "data-t3p-bar-cache": "1",
                  "data-warn": speed.latestBreak || shownCachePct < 30 ? "1" : "0",
                  onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
                  title:
                    altCachePct !== null
                      ? isLive
                        ? tr(`实时缓存命中率 ${shownCachePct}%（均值 ${altCachePct}%）· 点击一键切回全局均值`, `Live cache hit ${shownCachePct}% (avg ${altCachePct}%) · Click to switch all to average`)
                        : tr(`平均缓存命中率 ${shownCachePct}%（实时 ${altCachePct}%）· 点击一键切换全局实时`, `Average cache hit ${shownCachePct}% (live ${altCachePct}%) · Click to switch all to live`)
                      : isLive
                      ? tr(`实时缓存命中率 ${shownCachePct}% · 点击一键切回全局均值`, `Live cache hit ${shownCachePct}% · Click to switch all to average`)
                      : tr(`平均缓存命中率 ${shownCachePct}% · 点击一键切换全局实时`, `Average cache hit ${shownCachePct}% · Click to switch all to live`),
                },
                h("span", { className: "t3p-bar-dim" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, tr("命中率", "Hit Rate")),
                h("strong", null, shownCachePct + "%")
              )
            : null,
          toolbarTelemetry && metricsSet.has("rem") && remTokens !== null && vw >= 580
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-bar-chip t3p-num",
                  "data-t3p-bar-rem": "1",
                  onClick: () => toggleOverlay && toggleOverlay("popover"),
                  title: tr(
                    `剩余可用上下文 ${t3pFmtTok(remTokens)} tokens（点击打开控制台）`,
                    `Remaining context headroom ${t3pFmtTok(remTokens)} tokens (click for console)`
                  ),
                },
                h("span", { className: "t3p-bar-dim" }, tr("余", "Left")),
                h("strong", null, t3pFmtTok(remTokens))
              )
            : null,
          toolbarTelemetry && metricsSet.has("tokens") && metrics.hasData && vw >= 620
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-bar-chip t3p-num",
                  "data-t3p-bar-tokens": "1",
                  onClick: () => toggleOverlay && toggleOverlay("popover"),
                  title: tr("当前已用 Token（点击打开控制台）", "Used tokens (click for console)"),
                },
                h("strong", null, t3pFmtTok(metrics.usedTokens))
              )
            : null,
            isAutoActive
            ? h(
                "span",
                { className: "t3p-bar-autocompact", "data-t3p-bar-autocompact": "1", role: "status", "aria-live": "polite" },
                h("span", { className: "t3p-bar-autocompact-dot", "aria-hidden": "true" }),
                tr("自动压缩", "Auto-compact")
              )
            : snap.handoffInFlight?.[threadKey]
            ? h(
                "span",
                { className: "t3p-bar-autocompact", "data-t3p-bar-autohandoff": "1", role: "status", "aria-live": "polite" },
                h("span", { className: "t3p-bar-autocompact-dot", "aria-hidden": "true" }),
                tr("自动接力", "Handoff")
              )
            : null,
          h(
            "button",
            {
              ref: btnRef,
              type: "button",
              className: "t3p-trigger " + toneCls + (effStyle === "tube" ? " is-tube" : ""),
              "aria-expanded": open ? "true" : "false",
              "aria-label": tr("上下文水杯", "Context vial"),
              "data-t3p-vial-trigger": "1",
              "data-t3p-style": effStyle,
              "data-t3p-tone": effTone,
              onMouseEnter: () => setStirTick((n) => n + 1),
              onContextMenu: (ev) => {
                if (!modules.snippets) return;
                ev.preventDefault();
                toggleOverlay && toggleOverlay("snips");
              },
              title: tr("点击查看上下文 · Alt+点击一键压缩 · Ctrl+Alt+K", "Click for console · Alt+Click quick compact · Ctrl+Alt+K"),
              onClick: (ev) => {
                if (ev && ev.altKey && typeof triggerCompact === "function") {
                  void Promise.resolve(triggerCompact({ source: "toolbar-alt" })).catch(() => {});
                  return;
                }
                toggleOverlay && toggleOverlay("popover");
              },
            },
            h(T3PVialCanvas, { h, React, metrics, working, compacting, sensitivity: vialSensitivity, variant: "mini", vialStyle: effStyle, isDark, accentTone: effTone, stirSignal: stirTick, hoveredSlice: null, interactive: false }),
            metricsSet.has("context") ? h("span", { className: "t3p-trigger-pct t3p-num" }, badgeText) : null,
            routeInfo && routeInfo.switched
              ? h("span", { className: "t3p-bar-route", "data-t3p-bar-route": "1", title: tr(`已切换 ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`, `Switched ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`) }, "⚡")
              : null
          )
        )
      : null
  );
}

function t3pAutoCompactReasonLabel(reason, tr) {
  switch (reason) {
    case "capsule-rpc-failed": return tr("读取上下文超时", "capsule timeout");
    case "checkpoint-save-failed": return tr("检查点保存失败", "checkpoint failed");
    case "empty-context": return tr("无有效对话", "empty context");
    case "thread-config-changed": return tr("会话配置已变", "thread changed");
    case "no-matching-provider": return tr("原引擎不可用", "provider unavailable");
    case "runtime-mode-blocked": return tr("权限不兼容", "mode mismatch");
    case "cannot-spawn":
    case "cannot-send": return tr("会话未就绪", "thread not ready");
    case "unsupported": return tr("不支持压缩", "unsupported");
    case "timeout": return tr("请求超时", "timed out");
    case "empty-capsule": return tr("胶囊为空", "empty capsule");
    case "error": return tr("执行异常", "execution error");
    default: return String(reason || "unknown");
  }
}

function T3PContextGuardBanner({
  host,
  modules,
  snap,
  guardThreshold = "85",
  autoCompact = true,
  autoCompactByThread = null,
  handoffInFlight = null,
  autoHandoffDone = null,
  lastAutoStatus = null,
  triggerCompact,
  carrierPulse,
  activeCarrier,
  dismissedGuards,
  dismissGuard,
  tr,
}) {
  const { React, h } = host;
  const actionsRef = React.useRef(null);
  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");
  const threadTelemetry = (snap.telemetryByThread && snap.telemetryByThread[threadKey]) || null;
  const metrics = t3pComputeContextMetrics(state?.context || null, snap.historyByThread[threadKey] || [], "", { model: modelLabel, guardThreshold, telemetry: threadTelemetry });

  const activeInfo = carrierPulse && carrierPulse.carriers && activeCarrier ? carrierPulse.carriers[activeCarrier] : null;
  const alt = typeof t3pPickAlternativeCarrier === "function" ? t3pPickAlternativeCarrier(carrierPulse, activeCarrier) : null;
  const isDualRisk = Boolean(activeInfo && t3pFinite(activeInfo.remPct) !== null && activeInfo.remPct < 20 && alt);
  const autoBusy = Boolean(autoCompactByThread && autoCompactByThread[threadKey]?.active);
  const handoffBusy = Boolean(handoffInFlight && handoffInFlight[threadKey]);
  const alreadyHandedOff = Boolean(autoHandoffDone && autoHandoffDone[threadKey]);
  const dismissed = typeof t3pIsGuardDismissed === "function"
    ? t3pIsGuardDismissed(dismissedGuards && dismissedGuards[threadKey], metrics)
    : Boolean(dismissedGuards && dismissedGuards[threadKey]);
  const visible = Boolean(
    modules.guard &&
      state &&
      !state.compacting &&
      !autoBusy &&
      !handoffBusy &&
      !alreadyHandedOff &&
      !(autoCompact && state.working && !isDualRisk) &&
      metrics.shouldGuard &&
      !dismissed
  );
  const useNativeBanner = Boolean(host.ui && typeof host.ui.ComposerBanner === "function");

  React.useEffect(() => {
    if (!useNativeBanner || !visible) return undefined;
    const node = actionsRef.current;
    if (!node || typeof node.closest !== "function") return undefined;
    const hostBanner = node.closest('[data-slot="composer-banner-attachment"]') || node.closest('[data-composer-banner-surface]');
    if (!hostBanner) return undefined;
    hostBanner.setAttribute("data-t3p-guard-banner", "1");
    hostBanner.setAttribute("data-t3p-dual-risk", isDualRisk ? "1" : "0");
    return () => {
      hostBanner.removeAttribute("data-t3p-guard-banner");
      hostBanner.removeAttribute("data-t3p-dual-risk");
    };
  }, [useNativeBanner, visible, isDualRisk, threadKey]);

  if (!visible) return null;

  const variant = isDualRisk || (metrics.pct !== null && metrics.pct >= 95) ? "error" : "warning";
  const title = isDualRisk
    ? tr(`双风险预警 · 上下文 ${metrics.pctExact}`, `Dual Risk · Context ${metrics.pctExact}`)
    : tr(`上下文已达 ${metrics.pctExact}`, `Context at ${metrics.pctExact}`);
  const desc = isDualRisk
    ? tr(
        `当前引擎余量仅 ${activeInfo.remPct}%，建议先备份草稿并切换至 ${alt.label}（余 ${alt.remPct}%）。`,
        `Active engine at ${activeInfo.remPct}% left — back up draft and switch to ${alt.label} (${alt.remPct}% left).`
      )
    : autoCompact
    ? lastAutoStatus && !lastAutoStatus.ok && lastAutoStatus.reason
      ? tr(
          `自动压缩未触发（${t3pAutoCompactReasonLabel(lastAutoStatus.reason, tr)}），可点右侧立即处理。`,
          `Auto-compact did not run (${t3pAutoCompactReasonLabel(lastAutoStatus.reason, tr)}); click Compact to proceed.`
        )
      : tr("本轮结束后将自动压缩，也可立即处理。", "Auto-compact runs after this turn, or compact now.")
    : tr("上下文接近上限，点击压缩将自动备份草稿。", "Context is nearly full. Compact backs up your draft first.");

  const bannerStrat =
    typeof t3pResolveCompactionStrategy === "function"
      ? t3pResolveCompactionStrategy({
          driver: state?.driver,
          model: state?.model,
          compactionCount: threadTelemetry?.compactionCount || 0,
          unsupported: Boolean(snap?.unsupportedCompactByThread && snap.unsupportedCompactByThread[threadKey]),
        })
      : { track: "native-compact", suggestHandoff: false };
  const onCompact = () => {
    if (typeof triggerCompact === "function") {
      void Promise.resolve(triggerCompact({ source: "banner" })).catch(() => {});
    }
  };
  const onHandoff = () => {
    if (typeof triggerCompact === "function") {
      void Promise.resolve(triggerCompact({ source: "banner", mode: "handoff" })).catch(() => {});
    }
  };

  const actions = h(
    "span",
    { ref: actionsRef, style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
    bannerStrat.track !== "handoff"
      ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onHandoff, "data-t3p-guard-action": "handoff" }, tr("接力", "Handoff"))
      : null,
    h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary t3p-banner-cta", onClick: onCompact, "data-t3p-guard-action": "compact" }, bannerStrat.track === "handoff" ? tr("接力", "Handoff") : tr("压缩", "Compact"))
  );

  if (useNativeBanner) {
    return h(host.ui.ComposerBanner, {
      variant,
      icon: h(T3PIcon, { h, name: "prism", size: 15 }),
      title,
      description: desc,
      actions,
      dismissLabel: tr("忽略提醒", "Dismiss warning"),
      onDismiss: () => dismissGuard(threadKey, metrics),
    });
  }

  return h(
    "div",
    { className: "t3p-banner is-" + variant, role: "alert", "data-t3p-guard-banner": "1", "data-t3p-dual-risk": isDualRisk ? "1" : "0" },
    h("div", { className: "t3p-banner-main" }, h(T3PIcon, { h, name: "prism", size: 15 }), h("strong", null, title), h("span", { className: "t3p-banner-desc" }, desc)),
    h("div", { className: "t3p-banner-actions" }, actions, h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: () => dismissGuard(threadKey, metrics), "aria-label": tr("忽略提醒", "Dismiss warning"), "data-t3p-guard-dismiss": "1" }, h(T3PIcon, { h, name: "close", size: 13 })))
  );
}

// ---------- v0.22.2 Clean-Room Home Studio (Empty-Chat Only, Zero Quota Coupling) ----------
function t3pTruncateGraphemes(raw, maxCount = 24) {
  let s = String(raw || "").slice(0, 1024).replace(/[\uD800-\uDBFF]$/, "");
  if (typeof s.toWellFormed === "function") s = s.toWellFormed();
  s = s.replace(/[\r\n\t<>]/g, "").trim();
  if (!s) return "";
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    const segs = [];
    for (const part of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)) {
      segs.push(part.segment);
      if (segs.length >= maxCount) break;
    }
    return segs.join("");
  }
  return Array.from(s).slice(0, maxCount).join("");
}

function t3pHomeGreeting(hour, isZh, rawName = "") {
  const h = Number(hour);
  const name = t3pTruncateGraphemes(rawName, 24);
  if (isZh) {
    if (h >= 5 && h < 8) return name ? `清晨好，${name}，接下来做什么？` : "清晨好，接下来做什么？";
    if (h >= 8 && h < 11) return name ? `上午好，${name}，接下来做什么？` : "上午好，接下来做什么？";
    if (h >= 11 && h < 13) return name ? `中午好，${name}，接下来做什么？` : "中午好，接下来做什么？";
    if (h >= 13 && h < 18) return name ? `下午好，${name}，接下来做什么？` : "下午好，接下来做什么？";
    if (h >= 18 && h < 23) return name ? `晚上好，${name}，接下来做什么？` : "晚上好，接下来做什么？";
    return name ? `夜深了，${name}，记得早点休息` : "夜深了，记得早点休息";
  }
  if (h >= 5 && h < 12) return name ? `Good morning, ${name} — what's next?` : "Good morning — what's next?";
  if (h >= 12 && h < 18) return name ? `Good afternoon, ${name} — what's next?` : "Good afternoon — what's next?";
  if (h >= 18 && h < 23) return name ? `Good evening, ${name} — what's next?` : "Good evening — what's next?";
  return name ? `Late night session, ${name} — pace yourself` : "Late night session — pace yourself";
}

function t3pHomeMetaphor(tokens, idx, isZh) {
  const safeTok = Math.max(0, Number(tokens) || 0);
  const classicsZh = [
    ["《百年孤独》", 260000],
    ["《奥德赛》", 160000],
    ["《战争与和平》", 760000],
    ["《堂吉诃德》", 520000],
    ["《沙丘》", 250000],
    ["《指环王》", 620000],
  ];
  const classicsEn = [
    ["One Hundred Years of Solitude", 260000],
    ["The Odyssey", 160000],
    ["War and Peace", 760000],
    ["Don Quixote", 520000],
    ["Dune", 250000],
    ["The Lord of the Rings", 620000],
  ];
  const list = isZh ? classicsZh : classicsEn;
  const [title, unitTok] = list[Math.abs(Math.trunc(Number(idx) || 0)) % list.length];
  const count = safeTok <= 0 ? "0" : safeTok / unitTok >= 10 ? String(Math.round(safeTok / unitTok)) : Math.max(0.1, safeTok / unitTok).toFixed(1);
  return isZh ? `Token 用量约合 ${count} 本${title}` : `~${count}x ${title} in token volume`;
}

function t3pFmtBytes(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  if (n >= 1024) return `${Math.round(n / 1024)} KB`;
  return `${n} B`;
}

function t3pFindVisibleConv() {
  if (typeof document === "undefined" || !document.querySelectorAll) return null;
  const sels = ['[data-workspace-area="conversation"]', "[data-chat-column]", ".messages-timeline-scroll", ".mock-shell"];
  for (const sel of sels) {
    const list = document.querySelectorAll(sel);
    for (const el of list) {
      if (!el || !el.isConnected || el.closest?.("[data-side-chat-pane]")) continue;
      if (el.getAttribute?.("data-chat-column-maximized-away") === "true") continue;
      const cs = typeof getComputedStyle === "function" ? getComputedStyle(el) : null;
      if (cs && (cs.display === "none" || cs.visibility === "hidden")) continue;
      const r = typeof el.getBoundingClientRect === "function" ? el.getBoundingClientRect() : null;
      if (r && (r.width <= 0.5 || r.height <= 0.5)) continue;
      return el;
    }
  }
  return null;
}

function t3pHasExternalEmptyCard(compTop, compRect) {
  if (typeof document === "undefined" || !document.body) return false;
  const scope = t3pFindVisibleConv() || document.body;
  if (!scope || typeof scope.querySelectorAll !== "function") return false;
  const ignoreAnc = ".t3p-home-studio, .t3p-dock, .t3p-modal, .t3p-popover, [data-slot='composer-shell'], [data-chat-composer-form='true'], [data-side-chat-pane], [data-workspace-area='details'], [data-slot='popover-popup'], [data-slot='sheet-popup'], [data-slot='sidebar'], [data-right-panel], [role='dialog'], [aria-modal='true']";
  const candidates = scope.querySelectorAll('[data-overview-panel], [data-empty-overview], [data-home-dashboard], [data-stats-overview], [data-timeline-row-kind="home-widget"]');
  for (const el of candidates) {
    if (!el || el.hidden || el.closest(ignoreAnc)) continue;
    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    if (r && r.width > 120 && r.height > 80) return true;
  }
  const limitBottom = Number.isFinite(compTop) && compTop > 120 ? compTop + 20 : 9999;
  const hasCompCol = Boolean(compRect && Number.isFinite(compRect.left) && Number.isFinite(compRect.width) && compRect.width > 0);
  const colL = hasCompCol ? compRect.left : 0;
  const colR = hasCompCol ? compRect.left + compRect.width : 0;
  const genericCards = scope.querySelectorAll('section, article, [role="region"], [data-slot="card"], [class*="card"], [class*="overview"]');
  for (const el of genericCards) {
    if (!el || el.hidden || el.closest(ignoreAnc)) continue;
    const r = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    if (!r || r.width < 220 || r.width > 900 || r.height < 140 || r.height > 540 || r.top < 40 || r.bottom > limitBottom) continue;
    if (hasCompCol && (r.right <= colL + 24 || r.left >= colR - 24)) continue;
    const cs = typeof getComputedStyle === "function" ? getComputedStyle(el) : null;
    if (cs && (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.1)) continue;
    const hasBg = cs && cs.backgroundColor && !/rgba\(\s*0,\s*0,\s*0,\s*0\s*\)|^transparent$/i.test(cs.backgroundColor.trim());
    const hasBorder = cs && (parseFloat(cs.borderTopWidth || "0") >= 1 || parseFloat(cs.borderBottomWidth || "0") >= 1);
    if (hasBg || hasBorder) return true;
  }
  return false;
}

function t3pMeasureComposerCeiling(el, baseTop) {
  let ceiling = baseTop;
  if (!el || typeof el.getBoundingClientRect !== "function") return ceiling;
  const seen = new Set();
  const anchors = [];
  const shell = el.closest?.('[data-slot="composer-shell"]');
  const form = el.closest?.('[data-chat-composer-form="true"]');
  if (form) anchors.push(form);
  if (shell && shell !== form) anchors.push(shell);
  anchors.push(el);
  for (const a of anchors) {
    if (!a || seen.has(a)) continue;
    seen.add(a);
    const ar = a.getBoundingClientRect ? a.getBoundingClientRect() : null;
    if (ar && ar.height > 0 && ar.top >= 48 && ar.top < ceiling && ar.top >= baseTop - 160) {
      ceiling = ar.top;
    }
    let sib = a.previousElementSibling;
    let steps = 0;
    while (sib && steps < 3) {
      steps += 1;
      if (sib.closest?.(".t3p-home-studio, .t3p-dock, .t3p-modal, .t3p-popover")) {
        sib = sib.previousElementSibling;
        continue;
      }
      const sr = sib.getBoundingClientRect ? sib.getBoundingClientRect() : null;
      const cs = typeof getComputedStyle === "function" ? getComputedStyle(sib) : null;
      const hidden = Boolean(sib.hidden || (cs && (cs.display === "none" || cs.visibility === "hidden")));
      if (!hidden && sr && sr.width >= 100 && sr.height >= 16 && sr.height <= 160 && sr.bottom <= baseTop + 12 && sr.top >= 48) {
        if (sr.top < baseTop - 220) break;
        if (sr.top < ceiling) ceiling = sr.top;
      } else if (!hidden && sr && sr.height > 160) {
        break;
      }
      sib = sib.previousElementSibling;
    }
  }
  const stackEl = el.closest?.('[data-chat-composer-stack="true"]');
  if (stackEl && typeof stackEl.querySelectorAll === "function") {
    const heroes = stackEl.querySelectorAll(":scope > .bottom-full");
    for (const hero of heroes) {
      if (!hero || !hero.isConnected || hero.hidden) continue;
      const cs = typeof getComputedStyle === "function" ? getComputedStyle(hero) : null;
      if (cs && (cs.display === "none" || cs.visibility === "hidden")) continue;
      const sr = hero.getBoundingClientRect ? hero.getBoundingClientRect() : null;
      if (sr && sr.width >= 60 && sr.height >= 12 && sr.height <= 160 && sr.bottom <= baseTop + 12 && sr.top >= 48 && sr.top >= baseTop - 220) {
        if (sr.top < ceiling) ceiling = sr.top;
      }
    }
  }
  return ceiling;
}

function t3pPadCalendarDays(dayList) {
  if (!Array.isArray(dayList) || !dayList.length) return [];
  const first = dayList[0];
  const dt = first && typeof first.date === "string" ? new Date(first.date + "T00:00:00") : null;
  const jsDay = dt && Number.isFinite(dt.getTime()) ? dt.getDay() : 1; // 0=Sun..6=Sat
  const monOffset = (jsDay + 6) % 7; // Mon=0..Sun=6
  if (dayList.length >= 28 && monOffset > 0) {
    const skip = (7 - monOffset) % 7;
    if (skip > 0 && dayList.length - skip >= 21) return dayList.slice(skip);
  }
  const pads = Array.from({ length: monOffset }, (_, i) => ({ pad: true, key: `pad-${i}` }));
  return [...pads, ...dayList];
}

function t3pBuildMonthTicks(gridDays, numeric = false) {
  if (!Array.isArray(gridDays) || !gridDays.length) return [];
  const names = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const colCount = Math.ceil(gridDays.length / 7);
  const out = new Array(colCount).fill("");
  let prevM = -1;
  let lastShown = -99;
  for (let c = 0; c < colCount; c += 1) {
    let sample = null;
    for (let r = 0; r < 7; r += 1) {
      const item = gridDays[c * 7 + r];
      if (item && !item.pad && typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
        sample = item.date;
        break;
      }
    }
    if (!sample) continue;
    const m = Number(sample.slice(5, 7));
    if (m < 1 || m > 12) continue;
    if (c === 0 || (m !== prevM && c - lastShown >= 3)) {
      out[c] = numeric ? String(m).padStart(2, "0") : names[m - 1];
      lastShown = c;
    }
    prevM = m;
  }
  return out;
}

function T3PHomeStudio({ host, snap, fetchHomeStudioStats, resolveActiveProjectInfo, pruneCcrCache, openToolbox, notify, tr }) {
  const { React, h } = host;
  const anchorRef = React.useRef(null);
  const [hsTab, setHsTab] = React.useState("overview");
  const [rangeKey, setRangeKey] = React.useState("all");
  const [scopeMode, setScopeMode] = React.useState("all");
  const [metaIdx, setMetaIdx] = React.useState(0);
  const [hoveredDay, setHoveredDay] = React.useState(null);
  const [pinnedDay, setPinnedDay] = React.useState(null);
  const [extFound, setExtFound] = React.useState(false);
  const [manualExpand, setManualExpand] = React.useState(false);
  const [cleaning, setCleaning] = React.useState(false);
  const [isEmptyDom, setIsEmptyDom] = React.useState(true);
  const [compRect, setCompRect] = React.useState(null);
  const [cardHeightByBucket, setCardHeightByBucket] = React.useState({});
  const lastStatsVerRef = React.useRef(snap?.homeStudioStatsVersion || 0);

  const isZh = typeof host.useLang === "function" ? host.useLang() !== "en" : true;
  const mode = String(snap?.homeStudioMode || "auto");
  const spanDays = String(snap?.homeHeatmapSpan || "182") === "90" ? 90 : 182;
  const vwBucket = Math.max(280, Number(typeof window !== "undefined" ? window.innerWidth : 1024) || 1024);
  const heightBucket = `${vwBucket < 520 ? "n" : "w"}:${spanDays}`;
  const cardHeight = Number(cardHeightByBucket[heightBucket]) || (vwBucket < 520 ? 529 : 412);
  const greetingName = String(snap?.homeGreetingName || "");
  const active = snap?.active || null;
  const activePid = String(active?.projectId || "").trim();
  const effScope = scopeMode === "project" && activePid ? "project" : "all";
  const projInfo = React.useMemo(
    () => (effScope === "project" && typeof resolveActiveProjectInfo === "function" ? resolveActiveProjectInfo(active) : null),
    [effScope, active?.projectId, active?.threadId, active?.threadKey, active?.environmentId, active?.worktreePath, active?.worktree_path, snap?.projectsRev]
  );
  const normScopeWs = (raw) => {
    let s = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
    while (s.length > 1 && s.endsWith("/") && !/^[A-Za-z]:\/$/.test(s)) s = s.slice(0, -1);
    if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
    return s;
  };
  const desiredScopeTag =
    effScope === "project" && activePid
      ? typeof t3pBuildHomeScopeTag === "function"
        ? t3pBuildHomeScopeTag(activePid, projInfo?.workspaceRoot || "", projInfo?.projectKey || "")
        : `project:${activePid}::${normScopeWs(projInfo?.workspaceRoot) || String(projInfo?.projectKey || "").trim().toLowerCase()}`
      : "all";
  const latestScopeRef = React.useRef({
    scope: effScope,
    projectId: effScope === "project" ? activePid : "",
    projectKey: effScope === "project" ? projInfo?.projectKey || "" : "",
    workspaceRoot: effScope === "project" ? projInfo?.workspaceRoot || "" : "",
  });
  latestScopeRef.current = {
    scope: effScope,
    projectId: effScope === "project" ? activePid : "",
    projectKey: effScope === "project" ? projInfo?.projectKey || "" : "",
    workspaceRoot: effScope === "project" ? projInfo?.workspaceRoot || "" : "",
  };
  const localMachineEnv = String(snap?.localEnvironmentId || "").trim().toLowerCase();
  const envIdRaw = String(active?.environmentId || "local").trim();
  const envIdLower = envIdRaw.toLowerCase();
  const isLocalEnv = !envIdLower || envIdLower === "local" || Boolean(localMachineEnv && envIdLower === localMachineEnv);
  const effectiveEnvId = isLocalEnv ? "local" : envIdRaw;
  const usedTok = Number(active?.context?.usedTokens) || 0;
  const enabled = Boolean(active && isLocalEnv && snap?.modules?.homeStudio !== false && mode !== "off" && !active?.working && usedTok <= 0 && !snap?.focusMode);

  React.useEffect(() => {
    setManualExpand(false);
  }, [active?.threadKey, mode, activePid]);

  React.useEffect(() => {
    setHoveredDay(null);
    setPinnedDay(null);
  }, [active?.threadKey, mode, effScope, activePid]);

  React.useEffect(() => {
    const activeList = spanDays === 182 ? snap?.homeStudioStats?.days182 : snap?.homeStudioStats?.days;
    if (Array.isArray(activeList) && activeList.length === spanDays) {
      const padded = t3pPadCalendarDays(activeList);
      const byDate = new Map();
      for (const d of padded) {
        if (d && !d.pad && d.date) byDate.set(d.date, d);
      }
      setPinnedDay((prev) => (prev && byDate.has(prev.date) ? byDate.get(prev.date) : null));
      setHoveredDay((prev) => (prev && byDate.has(prev.date) ? byDate.get(prev.date) : null));
      return;
    }
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    d0.setDate(d0.getDate() - (spanDays - 1));
    const cutoff = `${d0.getFullYear()}-${String(d0.getMonth() + 1).padStart(2, "0")}-${String(d0.getDate()).padStart(2, "0")}`;
    setPinnedDay((prev) => (prev && prev.date >= cutoff ? prev : null));
    setHoveredDay((prev) => (prev && prev.date >= cutoff ? prev : null));
  }, [spanDays, snap?.homeStudioStats, snap?.homeStudioStatsScope]);

  React.useEffect(() => {
    if (!enabled) {
      setCompRect(null);
      return undefined;
    }
    const findComposer = () => {
      const isVisComposer = (c) => {
        if (!c || !c.isConnected || c.closest?.("[data-side-chat-pane]")) return false;
        const cs = typeof getComputedStyle === "function" ? getComputedStyle(c) : null;
        if (cs && (cs.display === "none" || cs.visibility === "hidden")) return false;
        const r = typeof c.getBoundingClientRect === "function" ? c.getBoundingClientRect() : null;
        return Boolean(r && r.width > 0.5 && r.height > 0.5);
      };
      let el = null;
      try {
        if (typeof host.dom?.composer === "function") {
          const cand = host.dom.composer();
          if (isVisComposer(cand)) el = cand;
        }
      } catch {}
      if (!el) {
        const cands = document.querySelectorAll('[data-chat-composer-main-surface="true"], [data-slot="composer-host"], .mock-composer');
        for (const c of cands) {
          if (isVisComposer(c)) { el = c; break; }
        }
      }
      return el;
    };
    const measureComposer = () => {
      const el = findComposer();
      if (!el || typeof el.getBoundingClientRect !== "function") {
        setCompRect(null);
        return null;
      }
      const overlayEl = el.closest?.('[data-chat-composer-overlay="true"]');
      const stackEl = el.closest?.('[data-chat-composer-stack="true"]');
      const hasCenteredOverlay = Boolean(
        (overlayEl && overlayEl.classList && overlayEl.classList.contains("inset-0")) ||
        (stackEl && stackEl.querySelector && stackEl.querySelector('.group\\/draft-hero, .bottom-full'))
      );
      const r = el.getBoundingClientRect();
      const ceilingTop = t3pMeasureComposerCeiling(el, r.top);
      const vwNow = Math.max(280, Number(window.innerWidth) || 1024);
      const convEl = t3pFindVisibleConv();
      const convR = convEl && typeof convEl.getBoundingClientRect === "function" ? convEl.getBoundingClientRect() : null;
      let laneLeft = convR && convR.width >= 200 ? Math.max(12, convR.left + 12) : 12;
      let laneRight = convR && convR.width >= 200 ? Math.min(vwNow - 12, convR.right - 12) : vwNow - 12;
      if (typeof document !== "undefined" && typeof document.querySelectorAll === "function") {
        const rightCards = document.querySelectorAll('[data-workspace-area="details"], .t3p-dock, [data-right-panel]');
        for (const rc of rightCards) {
          if (!rc || !rc.isConnected || rc.hidden) continue;
          const rcs = typeof getComputedStyle === "function" ? getComputedStyle(rc) : null;
          if (rcs && (rcs.display === "none" || rcs.visibility === "hidden" || Number(rcs.opacity) < 0.1)) continue;
          const dr = typeof rc.getBoundingClientRect === "function" ? rc.getBoundingClientRect() : null;
          if (!dr || dr.width < 160 || dr.height < 120) continue;
          if (dr.left > laneLeft + 260 && dr.left < laneRight && dr.top < ceilingTop) {
            laneRight = Math.min(laneRight, Math.round(dr.left - 12));
          }
        }
      }
      const next = { left: r.left, width: r.width, top: r.top, ceilingTop, height: r.height, hasCenteredOverlay, laneLeft, laneRight };
      setCompRect((prev) =>
        prev &&
        Math.abs(prev.left - next.left) < 0.5 &&
        Math.abs(prev.width - next.width) < 0.5 &&
        Math.abs(prev.top - next.top) < 0.5 &&
        Math.abs(prev.ceilingTop - next.ceilingTop) < 0.5 &&
        Math.abs(prev.height - next.height) < 0.5 &&
        Math.abs((prev.laneLeft ?? 12) - next.laneLeft) < 0.5 &&
        Math.abs((prev.laneRight ?? vwNow - 12) - next.laneRight) < 0.5 &&
        prev.hasCenteredOverlay === next.hasCenteredOverlay
          ? prev
          : next
      );
      return { el, ceilingTop, rect: next };
    };
    let ro = null;
    let observedComp = null;
    let observedConv = null;
    const syncObservers = (compEl) => {
      if (typeof ResizeObserver !== "function") return;
      const convEl = t3pFindVisibleConv();
      if (compEl === observedComp && convEl === observedConv) return;
      if (ro) ro.disconnect();
      observedComp = compEl;
      observedConv = convEl;
      if (compEl || convEl) {
        ro = new ResizeObserver(() => { measureComposer(); });
        if (compEl) ro.observe(compEl);
        if (convEl && convEl !== compEl) ro.observe(convEl);
      } else {
        ro = null;
      }
    };
    const checkEmpty = () => {
      const scope = t3pFindVisibleConv();
      if (!scope) {
        setIsEmptyDom(true);
      } else {
        const msgs = scope.querySelectorAll('[data-message-role="user"], [data-message-role="assistant"], .mock-user-msg, .mock-assistant-text');
        let realCount = 0;
        for (const m of msgs) {
          if (!m || m.closest(".t3p-home-studio, .t3p-dock, .t3p-modal, .t3p-popover, [data-side-chat-pane]")) continue;
          const cs = typeof getComputedStyle === "function" ? getComputedStyle(m) : null;
          if (cs && (cs.display === "none" || cs.visibility === "hidden")) continue;
          realCount += 1;
        }
        setIsEmptyDom(realCount === 0);
      }
      const measured = measureComposer();
      if (mode === "auto") {
        setExtFound(t3pHasExternalEmptyCard(measured ? measured.ceilingTop : undefined, measured ? measured.rect : undefined));
      } else {
        setExtFound(false);
      }
      syncObservers(measured ? measured.el : null);
    };
    const onResize = () => { measureComposer(); };
    window.addEventListener("resize", onResize);
    checkEmpty();
    if (typeof MutationObserver !== "function") {
      return () => {
        window.removeEventListener("resize", onResize);
        if (ro) ro.disconnect();
      };
    }
    const target = document.body;
    let tid = 0;
    const mo = new MutationObserver((recs) => {
      if (Array.isArray(recs) && recs.length > 0 && recs.every((r) => anchorRef.current && anchorRef.current.contains(r.target))) return;
      if (tid) return;
      tid = window.setTimeout(() => { tid = 0; checkEmpty(); }, 180);
    });
    mo.observe(target, { childList: true, subtree: true });
    return () => {
      window.removeEventListener("resize", onResize);
      if (ro) ro.disconnect();
      if (tid) window.clearTimeout(tid);
      mo.disconnect();
    };
  }, [enabled, mode, active?.threadKey]);

  const hasComp = Boolean(compRect && compRect.width >= 200 && compRect.height >= 24 && compRect.top >= 88);
  const shouldDockComposer = Boolean(
    enabled &&
      isEmptyDom &&
      hasComp &&
      mode !== "compact" &&
      !extFound &&
      compRect?.hasCenteredOverlay
  );

  React.useEffect(() => {
    if (typeof document === "undefined" || typeof document.documentElement?.removeAttribute !== "function") return undefined;
    if (!shouldDockComposer) {
      document.documentElement.removeAttribute("data-t3p-home-dock");
      return undefined;
    }
    document.documentElement.setAttribute?.("data-t3p-home-dock", "1");
    let rafId = 0;
    let settleTid = 0;
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        if (typeof Event === "function") window.dispatchEvent(new Event("resize"));
      });
    }
    if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
      settleTid = window.setTimeout(() => {
        settleTid = 0;
        if (typeof Event === "function") window.dispatchEvent(new Event("resize"));
      }, 120);
    }
    return () => {
      if (rafId && typeof window !== "undefined" && typeof window.cancelAnimationFrame === "function") {
        window.cancelAnimationFrame(rafId);
      }
      if (settleTid && typeof window !== "undefined" && typeof window.clearTimeout === "function") {
        window.clearTimeout(settleTid);
      }
      document.documentElement.removeAttribute?.("data-t3p-home-dock");
    };
  }, [shouldDockComposer]);

  React.useEffect(() => {
    const el = anchorRef.current;
    if (!el || typeof ResizeObserver !== "function") return undefined;
    if (el.getAttribute("data-t3p-home-mode") !== "full") return undefined;
    const measureCard = () => {
      const hVal = el.offsetHeight || (el.getBoundingClientRect ? el.getBoundingClientRect().height : 0);
      if (hVal >= 180 && hVal <= 760) {
        setCardHeightByBucket((prev) =>
          Math.abs((Number(prev[heightBucket]) || 0) - hVal) < 2
            ? prev
            : { ...prev, [heightBucket]: Math.round(hVal) }
        );
      }
    };
    measureCard();
    const ro = new ResizeObserver(measureCard);
    ro.observe(el);
    return () => ro.disconnect();
  }, [enabled, isEmptyDom, hasComp, hsTab, spanDays, mode, manualExpand, extFound, heightBucket]);

  React.useEffect(() => {
    if (!enabled || !isEmptyDom || !isLocalEnv || typeof fetchHomeStudioStats !== "function") return;
    const curVer = snap.homeStudioStatsVersion || 0;
    const verChanged = lastStatsVerRef.current !== curVer;
    lastStatsVerRef.current = curVer;
    void fetchHomeStudioStats(verChanged, {
      scope: effScope,
      projectId: effScope === "project" ? activePid : "",
      projectKey: effScope === "project" ? projInfo?.projectKey || "" : "",
      workspaceRoot: effScope === "project" ? projInfo?.workspaceRoot || "" : "",
    });
  }, [enabled, isEmptyDom, isLocalEnv, active?.threadKey, desiredScopeTag, snap.homeStudioStatsVersion]);

  React.useEffect(() => {
    if (typeof window === "undefined" || typeof Event !== "function") return undefined;
    const fire = () => {
      try { window.dispatchEvent(new Event("t3p-overlay-layout")); } catch {}
    };
    fire();
    let rafId = 0;
    if (typeof window.requestAnimationFrame === "function") {
      rafId = window.requestAnimationFrame(() => { rafId = 0; fire(); });
    }
    return () => {
      if (rafId && typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(rafId);
      fire();
    };
  }, [enabled, isEmptyDom, hasComp, hsTab, spanDays, mode, manualExpand, extFound, heightBucket, compRect?.top, compRect?.ceilingTop, compRect?.width, compRect?.left, shouldDockComposer]);

  if (!enabled || !isEmptyDom || !active || !hasComp) {
    return null;
  }

  const stats = (snap?.homeStudioStatsScope || "all") === desiredScopeTag ? snap?.homeStudioStats || null : null;
  const makeEmptyDays = (count) =>
    Array.from({ length: count }, (_, idx) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (count - 1 - idx));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return { date: key, turns: 0, threads: 0, tokens: 0, cachedTokens: 0, inputTokens: 0 };
    });
  const days = spanDays === 182
    ? Array.isArray(stats?.days182) && stats.days182.length === 182
      ? stats.days182
      : makeEmptyDays(182)
    : Array.isArray(stats?.days) && stats.days.length === 90
    ? stats.days
    : makeEmptyDays(90);
  const paddedDays = t3pPadCalendarDays(days);
  const dayByDate = new Map();
  for (const d of paddedDays) {
    if (d && !d.pad && d.date) dayByDate.set(d.date, d);
  }
  const activePinnedDay = pinnedDay && dayByDate.has(pinnedDay.date) ? dayByDate.get(pinnedDay.date) : null;
  const activeHoveredDay = hoveredDay && dayByDate.has(hoveredDay.date) ? dayByDate.get(hoveredDay.date) : null;

  const totals = stats?.totals || {
    all: { tokens: 0, cachedTokens: 0, inputTokens: 0, cacheHitPct: null, threads: 0, turns: 0, activeDays: 0, completedTasks: 0, topModel: "" },
    d30: { tokens: 0, cachedTokens: 0, inputTokens: 0, cacheHitPct: null, threads: 0, turns: 0, activeDays: 0, completedTasks: 0, topModel: "" },
    d7: { tokens: 0, cachedTokens: 0, inputTokens: 0, cacheHitPct: null, threads: 0, turns: 0, activeDays: 0, completedTasks: 0, topModel: "" },
  };
  const scopeTotals = rangeKey === "7" ? totals.d7 : rangeKey === "30" ? totals.d30 : totals.all;
  const maxDayTok = days.reduce((mx, d) => Math.max(mx, Number(d?.tokens) || 0), 0);
  const levelOf = (tok) => {
    const v = Math.max(0, Number(tok) || 0);
    if (v <= 0 || maxDayTok <= 0) return 0;
    const ratio = v / maxDayTok;
    if (ratio < 0.22) return 1;
    if (ratio < 0.48) return 2;
    if (ratio < 0.76) return 3;
    return 4;
  };
  const rangeDays = rangeKey === "7" ? 7 : rangeKey === "30" ? 30 : spanDays;
  const greeting = t3pHomeGreeting(new Date().getHours(), isZh, greetingName);
  const hub = stats?.prismHub || { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0 };
  const streak = Math.max(0, Number(stats?.streakDays) || 0);
  const pkStart = String(stats?.peakHourStart ?? 20).padStart(2, "0");
  const pkEnd = String(stats?.peakHourEnd ?? 23).padStart(2, "0");
  const dbStatus = String(stats?.dbStatus || (stats && stats.ok === false ? "error" : "ok"));
  const statsLoading = !stats;
  const statsFailed = Boolean(stats && (stats.ok === false || dbStatus === "error"));
  const statsMissing = Boolean(stats && dbStatus === "missing");
  const statsPartial = Boolean(stats && dbStatus === "partial");
  const partialSet = new Set(Array.isArray(stats?.partialErrors) ? stats.partialErrors : []);
  const projectFilterUnsupported = Boolean(statsPartial && partialSet.has("project_filter_unsupported"));
  const statsUnavailable = statsLoading || statsFailed || statsMissing || projectFilterUnsupported;
  const threadsPartialMissing = statsPartial && partialSet.has("threads_query_failed");
  const runsPartialMissing = statsPartial && partialSet.has("runs_query_failed");
  const hasActivity = Boolean(stats && stats.ok !== false && !projectFilterUnsupported && stats.hasActivity);
  const statusNotice = statsLoading
    ? tr("正在读取本地统计…", "Loading local stats…")
    : statsFailed
    ? tr("本地统计暂不可用", "Local stats unavailable")
    : statsMissing
    ? tr("暂未发现本地库", "Local DB not found")
    : projectFilterUnsupported
    ? tr("当前库暂不支持按项目筛选", "Per-project filter unsupported on this DB")
    : statsPartial
    ? tr("部分统计缺失", "Partial local stats")
    : "";
  const isTruncated = Boolean(stats?.truncated);
  const vw = Math.max(280, Number(window.innerWidth) || 1024);
  const laneL = Number.isFinite(compRect.laneLeft) ? compRect.laneLeft : 12;
  const laneR = Number.isFinite(compRect.laneRight) && compRect.laneRight > laneL + 200 ? compRect.laneRight : vw - 12;
  const laneSpan = Math.max(240, laneR - laneL);
  const clampedW = Math.round(Math.min(Math.max(compRect.width, 320), 544, laneSpan));
  const rawCenter = compRect.left + compRect.width / 2;
  const clampedLeft = Math.round(Math.max(laneL + clampedW / 2, Math.min(laneR - clampedW / 2, rawCenter)));
  const topSafe = 58;
  const ceiling = Number.isFinite(compRect.ceilingTop) ? compRect.ceilingTop : compRect.top;
  const safeBottomY = Math.round(ceiling - 16);
  const rawAvailH = Math.max(0, safeBottomY - topSafe);
  if (rawAvailH < 48) {
    return null;
  }
  const canExpandFull = rawAvailH >= 200;
  const effectiveExpand = manualExpand && canExpandFull;
  const estH = cardHeight || (vw < 520 ? 529 : 412);
  const showCompact = !effectiveExpand && (mode === "compact" || !canExpandFull || (mode === "auto" && (extFound || rawAvailH < Math.max(240, Math.min(estH, 540) + 12))));
  const clampedCardH = Math.min(estH, rawAvailH);
  const goldenTop = Math.round(topSafe + Math.max(0, (rawAvailH - clampedCardH) * 0.44));
  const fullMaxH = Math.max(0, Math.floor(safeBottomY - goldenTop));
  const anchorStyle = {
    left: clampedLeft + "px",
    width: clampedW + "px",
    ...(showCompact && extFound
      ? { top: "56px", bottom: "auto", maxHeight: Math.floor(rawAvailH) + "px" }
      : showCompact
      ? { bottom: Math.round(Math.max(12, window.innerHeight - safeBottomY)) + "px", maxHeight: Math.floor(rawAvailH) + "px" }
      : { top: goldenTop + "px", bottom: "auto", maxHeight: fullMaxH + "px" }),
  };
  const ccrPct = Math.max(0, Math.min(100, Number(hub.ccrSavedPct) || 0));
  const hitPct = scopeTotals.cacheHitPct !== null && scopeTotals.cacheHitPct !== undefined ? Number(scopeTotals.cacheHitPct) : null;
  const memPct = Math.min(100, Math.round((Math.min(12, Number(hub.memoryCount) || 0) / 12) * 100));
  const autoHandoffCount = Object.keys(snap?.handoffLinks || {}).length;
  const activeTone = t3pResolveCarrierTone(snap?.accentTone || "auto", active?.driver, active?.model);
  const activeDaysVal = Number.isFinite(Number(scopeTotals.activeDays)) ? Number(scopeTotals.activeDays) : streak;
  const focusedDay = activeHoveredDay || activePinnedDay;

  const onCleanCache = async () => {
    if (!isLocalEnv || cleaning || typeof pruneCcrCache !== "function") return;
    setCleaning(true);
    try {
      const prunePayload =
        effScope === "project"
          ? {
              mode: "age",
              maxAgeDays: 7,
              environmentId: effectiveEnvId,
              scope: "project",
              projectId: activePid,
              projectKey: projInfo?.projectKey || "",
              workspaceRoot: projInfo?.workspaceRoot || "",
            }
          : { mode: "age", maxAgeDays: 7, environmentId: effectiveEnvId };
      const res = await pruneCcrCache(prunePayload);
      if (res && res.ok && typeof fetchHomeStudioStats === "function") {
        void fetchHomeStudioStats(true, latestScopeRef.current);
      }
      const cnt = Number(res?.deletedCount) || 0;
      notify?.(
        res && res.ok
          ? cnt > 0
            ? tr(`已清理 ${cnt} 条过期缓存`, `Pruned ${cnt} stale entries`)
            : tr("没有超过 7 天的过期缓存", "No stale entries older than 7d")
          : tr("清理失败，请稍后重试", "Prune failed, try again")
      );
    } finally {
      setCleaning(false);
    }
  };

  const curBackdrop =
    typeof t3pResolveEffectiveBackdrop === "function"
      ? t3pResolveEffectiveBackdrop(snap?.canvasBackdrop, snap?.wallpaperData)
      : snap?.canvasBackdrop === "wallpaper" &&
        !(typeof snap?.wallpaperData === "string" && /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/.test(snap.wallpaperData.trim()))
      ? "native"
      : String(snap?.canvasBackdrop || "native");
  const hubError = Boolean(statsLoading || statsFailed || hub.ccrError);
  const hubMissing = !hubError && Boolean(hub.ccrMissing);
  if (showCompact) {
    const compactText = statsUnavailable
      ? statusNotice
      : statsPartial
      ? tr(`部分统计缺失${isTruncated ? " · 近 1 万轮" : ""}`, `Partial stats${isTruncated ? " · Last 10k" : ""}`)
      : tr(
          `近 30 天 ${t3pFmtTok(totals.d30.tokens)}${isTruncated ? " (近 1 万轮)" : ""} · 连续 ${streak} 天 · 缓存${hubError ? " —" : hubMissing ? " 未启用" : `省 ${ccrPct}%`}`,
          `30d ${t3pFmtTok(totals.d30.tokens)}${isTruncated ? " (10k)" : ""} · ${streak}d streak · Cache ${hubError ? "—" : hubMissing ? "unused" : `${ccrPct}%`}`
        );
    return h(
      "div",
      {
        ref: anchorRef,
        className: "t3p-home-studio is-compact",
        "data-t3p-home-studio": "1",
        "data-t3p-home-mode": "compact",
        "data-t3p-hs-backdrop": curBackdrop,
        "data-t3p-tone": activeTone,
        style: anchorStyle,
      },
      h("span", { className: "t3p-hs-compact-greet" }, greeting),
      h("span", { className: "t3p-hs-compact-stats t3p-num" }, compactText),
      canExpandFull
        ? h(
            "button",
            {
              type: "button",
              className: "t3p-hs-chip",
              "data-t3p-hs-expand": "1",
              onClick: () => setManualExpand(true),
            },
            tr("展开", "Expand")
          )
        : null
    );
  }

  const t3pFmtInt = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");
  const kpis = statsUnavailable
    ? [
        [tr("会话数", "Threads"), "—", "—"],
        [tr("轮次数", "Turns"), "—", "—"],
        [tr("Token 总量", "Total Tokens"), "—", "—"],
        [tr("活跃天数", "Active Days"), "—", "—"],
        [tr("缓存命中率", "Cache Hit"), "—", "—"],
        [tr("主力模型", "Top Model"), "—", "—"],
      ]
    : [
        [tr("会话数", "Threads"), threadsPartialMissing ? "—" : t3pFmtInt(scopeTotals.threads), runsPartialMissing ? tr("任务统计缺失", "Tasks unavailable") : tr(`完成 ${t3pFmtInt(scopeTotals.completedTasks)} 项`, `${t3pFmtInt(scopeTotals.completedTasks)} done`)],
        [tr("轮次数", "Turns"), t3pFmtInt(scopeTotals.turns), isTruncated ? tr("近 1 万轮", "Last 10k") : scopeTotals.threads > 0 && scopeTotals.turns > 0 ? tr(`均 ${(scopeTotals.turns / scopeTotals.threads).toFixed(1)} 轮/会话`, `${(scopeTotals.turns / scopeTotals.threads).toFixed(1)}/thread`) : effScope === "project" ? tr("当前项目", "Project") : "—"],
        [tr("Token 总量", "Total Tokens"), t3pFmtTok(scopeTotals.tokens), scopeTotals.turns > 0 && scopeTotals.tokens > 0 ? tr(`均 ${t3pFmtTok(Math.round(scopeTotals.tokens / scopeTotals.turns))}/轮`, `${t3pFmtTok(Math.round(scopeTotals.tokens / scopeTotals.turns))}/turn`) : effScope === "project" ? tr("当前项目", "Project") : "—"],
        [tr("活跃天数", "Active Days"), t3pFmtInt(activeDaysVal), tr(`连续 ${streak} 天`, `${streak}d streak`)],
        [tr("缓存命中率", "Cache Hit"), hitPct === null ? "—" : `${hitPct}%`, hitPct === null ? "—" : hitPct >= 85 ? tr("命中极佳", "Excellent") : hitPct >= 60 ? tr("命中良好", "Good") : tr("偏低", "Low hit")],
        [tr("主力模型", "Top Model"), scopeTotals.topModel || "—", hasActivity ? tr(`高峰 ${pkStart}–${pkEnd}`, `Peak ${pkStart}–${pkEnd}`) : "—"],
      ];

  const projBadgeLabel = effScope === "project" ? String(projInfo?.projectTitle || projInfo?.projectKey || activePid || "").trim() : "";
  const monthTicks = statsUnavailable ? [] : t3pBuildMonthTicks(paddedDays, curBackdrop === "grid");
  const spanTag = rangeKey === "7" ? "7D" : rangeKey === "30" ? "30D" : spanDays === 182 ? "6M" : "90D";
  const scopeMicroTag = `${effScope === "project" ? "PROJECT" : "LOCAL"} · ${spanTag}${isTruncated ? " · 10K" : ""}`;

  return h(
    "section",
    {
      ref: anchorRef,
      className: "t3p-home-studio",
      "data-t3p-home-studio": "1",
      "data-t3p-home-mode": "full",
      "data-t3p-hs-backdrop": curBackdrop,
      "data-t3p-tone": activeTone,
      "aria-label": tr("空会话工作台概览", "Home Studio"),
      style: anchorStyle,
    },
    h(
      "div",
      { className: "t3p-hs-ext-greet", "data-t3p-hs-greet": "1" },
      h(
        "span",
        { className: "t3p-hs-ext-left" },
        h(
          "span",
          { className: "t3p-hs-mark", "aria-hidden": "true" },
          h(
            "svg",
            { viewBox: "0 0 24 24", width: 17, height: 17, fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" },
            h("path", { d: "M12 2L20 9.5L12 22L4 9.5L12 2Z" }),
            h("path", { d: "M4 9.5H20M12 2V22", strokeOpacity: "0.48" })
          )
        ),
        h("h2", { className: "t3p-hs-greet" }, greeting)
      ),
      projBadgeLabel
        ? h(
            "span",
            {
              className: "t3p-hs-proj-pill t3p-mono",
              "data-t3p-hs-proj-id": "1",
              title: projInfo?.workspaceRoot || projInfo?.projectKey || activePid || projBadgeLabel,
            },
            projBadgeLabel
          )
        : null
    ),
    h(
      "div",
      { className: "t3p-hs-card" },
      h(
        "div",
        { className: "t3p-hs-topbar" },
        h(
          "div",
          { className: "t3p-hs-tabs", role: "tablist", "aria-label": tr("工作台视图", "Studio view") },
          [["overview", tr("概览", "Overview")], ["hub", tr("压缩中枢", "Context Hub")]].map(([tk, label]) =>
            h(
              "button",
              {
                key: tk,
                type: "button",
                role: "tab",
                "aria-selected": hsTab === tk ? "true" : "false",
                className: "t3p-hs-tab" + (hsTab === tk ? " is-on" : ""),
                "data-t3p-hs-tab": tk,
                onClick: () => setHsTab(tk),
              },
              label
            )
          )
        ),
        h(
          "div",
          { className: "t3p-hs-topbar-r" },
          activePid
            ? h(
                "div",
                { className: "t3p-hs-ranges t3p-hs-scope", role: "group", "aria-label": tr("项目范围", "Project scope") },
                [["all", tr("全部", "All")], ["project", tr("本项目", "Project")]].map(([sk, label]) =>
                  h(
                    "button",
                    {
                      key: sk,
                      type: "button",
                      className: "t3p-hs-range-btn" + (effScope === sk ? " is-on" : ""),
                      "data-t3p-hs-scope": sk,
                      onClick: () => setScopeMode(sk),
                    },
                    label
                  )
                )
              )
            : null,
          hsTab === "overview"
            ? h(
                "div",
                { className: "t3p-hs-ranges", role: "group", "aria-label": tr("统计范围", "Range") },
                [["all", tr("全部", "All")], ["30", tr("30 天", "30d")], ["7", tr("7 天", "7d")]].map(([rk, label]) =>
                  h(
                    "button",
                    {
                      key: rk,
                      type: "button",
                      className: "t3p-hs-range-btn" + (rangeKey === rk ? " is-on" : ""),
                      "data-t3p-hs-range": rk,
                      onClick: () => setRangeKey(rk),
                    },
                    label
                  )
                )
              )
            : h("span", { className: "t3p-hs-live" }, tr("● 本地", "● Local")),
          manualExpand
            ? h(
                "button",
                {
                  type: "button",
                  className: "t3p-hs-chip",
                  "data-t3p-hs-collapse": "1",
                  onClick: () => setManualExpand(false),
                },
                tr("收起", "Fold")
              )
            : null
        )
      ),
      hsTab === "overview"
        ? h(
            "div",
            { className: "t3p-hs-overview" },
            h(
              "div",
              { className: "t3p-hs-kpi-grid", "data-t3p-hs-kpis": "1" },
              kpis.map(([lbl, val, sub]) =>
                h(
                  "div",
                  { key: lbl, className: "t3p-hs-kpi" },
                  h("span", { className: "t3p-hs-kpi-lbl" }, lbl),
                  h("strong", { className: "t3p-hs-kpi-val t3p-num" }, val),
                  h("span", { className: "t3p-hs-kpi-sub" }, sub)
                )
              )
            ),
            statsUnavailable
              ? h("div", { className: "t3p-hs-empty", "data-t3p-hs-empty": "1" }, statusNotice)
              : h(
                  "div",
                  { className: "t3p-hs-cal-wrap" },
                  h(
                    "div",
                    {
                      className: "t3p-hs-months t3p-mono" + (spanDays === 182 ? " is-182" : " is-90"),
                      "data-t3p-hs-months": "1",
                      "aria-hidden": "true",
                      style: spanDays === 182 && monthTicks.length ? { gridTemplateColumns: `repeat(${monthTicks.length}, minmax(0, 1fr))` } : undefined,
                    },
                    monthTicks.map((lbl, idx) => h("span", { key: idx }, lbl))
                  ),
                  h(
                    "div",
                    {
                      className: "t3p-hs-grid is-cal" + (spanDays === 182 ? " is-182" : " is-90"),
                      "data-t3p-hs-grid": "1",
                      "data-t3p-hs-span": String(spanDays),
                      onMouseLeave: () => setHoveredDay(null),
                    },
                    paddedDays.map((d) => {
                      if (d.pad) {
                        return h("span", { key: d.key, className: "t3p-hs-cell is-pad", "aria-hidden": "true" });
                      }
                      const dayIdx = days.indexOf(d);
                      const offset = days.length - 1 - dayIdx;
                      const lv = levelOf(d.tokens);
                      const dim = offset >= rangeDays;
                      const isPinned = Boolean(activePinnedDay && activePinnedDay.date === d.date);
                      const ariaTxt = tr(
                        `${d.date} · ${d.turns} 轮 · ${t3pFmtTok(d.tokens)} Token`,
                        `${d.date} · ${d.turns} turns · ${t3pFmtTok(d.tokens)} tokens`
                      );
                      const togglePin = () => setPinnedDay((prev) => (prev && prev.date === d.date ? null : d));
                      return h("button", {
                        key: d.date,
                        type: "button",
                        className: "t3p-hs-cell" + (dim ? " is-dim" : "") + (isPinned ? " is-pinned" : ""),
                        "data-lv": String(lv),
                        "data-date": d.date,
                        "aria-label": ariaTxt,
                        title: ariaTxt,
                        "aria-pressed": isPinned ? "true" : "false",
                        tabIndex: 0,
                        onMouseEnter: () => setHoveredDay(d),
                        onFocus: () => setHoveredDay(d),
                        onBlur: () => setHoveredDay((prev) => (prev && prev.date === d.date ? null : prev)),
                        onClick: togglePin,
                        onKeyDown: (ev) => {
                          if (ev.key === "Escape") { setPinnedDay(null); setHoveredDay(null); }
                        },
                      });
                    })
                  )
                ),
            h(
              "div",
              { className: "t3p-hs-tip t3p-mono t3p-num", "data-t3p-hs-tip": "1" },
              h(
                "span",
                null,
                !statsUnavailable && focusedDay
                  ? tr(
                      `${focusedDay.date} · ${focusedDay.threads} 会话 · ${t3pFmtTok(focusedDay.tokens)} Token${activePinnedDay && activePinnedDay.date === focusedDay.date ? "（已锁）" : ""}`,
                      `${focusedDay.date} · ${focusedDay.threads} chats · ${t3pFmtTok(focusedDay.tokens)} tok${activePinnedDay && activePinnedDay.date === focusedDay.date ? " (pinned)" : ""}`
                    )
                  : statusNotice || tr("悬停或点击方格查看当天本地统计", "Hover or click a tile for daily stats")
              ),
              h(
                "span",
                { className: "t3p-hs-tip-r" },
                !statsUnavailable
                  ? h(
                      "span",
                      { className: "t3p-hs-legend", "data-t3p-hs-legend": "1", "aria-hidden": "true" },
                      h("span", null, tr("少", "Less")),
                      [0, 1, 2, 3, 4].map((lv) => h("i", { key: lv, className: "t3p-hs-swatch", "data-lv": String(lv) })),
                      h("span", null, tr("多", "More"))
                    )
                  : null,
                h(
                  "span",
                  null,
                  statsUnavailable ? "—" : scopeMicroTag
                )
              )
            ),
            h(
              "button",
              {
                type: "button",
                className: "t3p-hs-metaphor t3p-num",
                "data-t3p-hs-metaphor": "1",
                disabled: statsUnavailable,
                title: statsUnavailable ? statusNotice : tr("点击切换典籍比喻", "Click to cycle literary metaphor"),
                onClick: () => { if (!statsUnavailable) setMetaIdx((v) => (v + 1) % 6); },
              },
              h("span", { className: "t3p-hs-metaphor-dot", "aria-hidden": "true" }),
              statsUnavailable
                ? statusNotice
                : hasActivity
                ? t3pHomeMetaphor(scopeTotals.tokens, metaIdx, isZh)
                : tr("发第一条消息即可点亮轨迹", "Send a message to light up your map")
            )
          )
        : h(
            "div",
            { className: "t3p-hs-hub", "data-t3p-hs-hub": "1" },
            h(
              "div",
              { className: "t3p-hs-bars" },
              h(
                "div",
                { className: "t3p-hs-bar-item" },
                h(
                  "div",
                  { className: "t3p-hs-bar-top" },
                  h("span", null, tr("本地缓存节省", "Local Cache Saved")),
                  h(
                    "span",
                    { className: "t3p-mono t3p-num" },
                    hubError ? "—" : hubMissing ? tr("未启用", "Unused") : `${ccrPct}%`,
                    !hubError && !hubMissing && hub.ccrSavedTokens > 0
                      ? h("i", null, tr(` 省 ${t3pFmtTok(hub.ccrSavedTokens)}`, ` ${t3pFmtTok(hub.ccrSavedTokens)}`))
                      : null
                  )
                ),
                h("div", { className: "t3p-hs-track" }, h("div", { className: "t3p-hs-fill is-1", style: { width: `${hubError || hubMissing ? 0 : Math.max(0, Math.min(100, ccrPct))}%` } }))
              ),
              h(
                "div",
                { className: "t3p-hs-bar-item" },
                h(
                  "div",
                  { className: "t3p-hs-bar-top" },
                  h("span", null, tr("本地缓存命中", "Cache Hit Rate")),
                  h("span", { className: "t3p-mono t3p-num" }, !statsUnavailable && hitPct !== null ? `${hitPct}%` : "—")
                ),
                h("div", { className: "t3p-hs-track" }, h("div", { className: "t3p-hs-fill is-2", style: { width: `${!statsUnavailable && hitPct !== null ? Math.max(0, Math.min(100, hitPct)) : 0}%` } }))
              ),
              h(
                "div",
                { className: "t3p-hs-bar-item" },
                h(
                  "div",
                  { className: "t3p-hs-bar-top" },
                  h("span", null, tr("跨引擎项目记忆", "Project Memory")),
                  h("span", { className: "t3p-mono t3p-num" }, hubError || hubMissing ? "—" : tr(`${hub.memoryCount} 项`, `${hub.memoryCount} items`))
                ),
                h("div", { className: "t3p-hs-track" }, h("div", { className: "t3p-hs-fill is-3", style: { width: `${hubError || hubMissing ? 0 : memPct}%` } }))
              )
            ),
            h(
              "div",
              { className: "t3p-hs-foot t3p-num" },
              h(
                "div",
                { className: "t3p-hs-foot-row" },
                h("span", null, tr(`近期接力记录 ${autoHandoffCount} 条`, `Recent handoffs: ${autoHandoffCount}`)),
                h("button", { type: "button", className: "t3p-hs-chip", "data-t3p-hs-open-context": "1", onClick: () => openToolbox && openToolbox("context") }, tr("详情", "Open"))
              ),
              h(
                "div",
                { className: "t3p-hs-foot-row" },
                h(
                  "span",
                  null,
                  hubError
                    ? tr("缓存统计暂不可用", "Cache stats unavailable")
                    : hubMissing
                    ? tr("尚无缓存库", "No cache DB yet")
                    : tr(`本地缓存 ${t3pFmtBytes(hub.ccrDbBytes)}`, `Cache ${t3pFmtBytes(hub.ccrDbBytes)}`)
                ),
                h("button", { type: "button", className: "t3p-hs-chip", "data-t3p-hs-clean": "1", disabled: cleaning || hubError || hubMissing, onClick: onCleanCache }, cleaning ? tr("清理中", "…") : tr("清理", "Prune"))
              )
            )
          )
    )
  );
}

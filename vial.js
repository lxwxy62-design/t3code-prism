// T3 Prism v0.15.0 — Scheme-A flat-bottom crystal cup, global Hit Rate terminology,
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
  const cssW = isHero ? (props.heroW || 96) : miniStyle === "capsule" ? 22 : miniStyle === "ring" ? 16 : 15;
  const cssH = isHero ? (props.heroH || 220) : miniStyle === "capsule" ? 7 : miniStyle === "ring" ? 16 : 21;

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

  const reducedMotion = React.useMemo(() => {
    try {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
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
  showQuotaRow = false,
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
  triggerCompact,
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

  const isNarrow = vw < 460;
  const effCardMode = isNarrow ? "bar" : cardViewMode;
  const popWidth = effCardMode === "vial" ? 448 : 336;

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
      showQuotaRow && typeof t3pPickActiveLimitGroup === "function"
        ? t3pPickActiveLimitGroup(visibleLimitGroups, selectedQuotaGroupId, state?.driver, state?.model)
        : null,
    [showQuotaRow, visibleLimitGroups, selectedQuotaGroupId, state?.driver, state?.model]
  );

  React.useEffect(() => {
    if (!open) return;
    readDraft();
    const el = getVialBtn();
    if (!el) return;
    const estH = (activeQuotaGroup ? 76 : 0) + (trendExpanded ? 360 : 300);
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
        if (ev.key === "ArrowDown") {
          ev.preventDefault();
          setActiveSnipIdx((i) => (i + 1) % quickList.length);
        } else if (ev.key === "ArrowUp") {
          ev.preventDefault();
          setActiveSnipIdx((i) => (i - 1 + quickList.length) % quickList.length);
        } else if (ev.key === "Enter") {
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
  const cacheSubLabel =
    altCachePct !== null
      ? isLive
        ? tr(`均 ${altCachePct}%`, `avg ${altCachePct}%`)
        : tr(`实 ${altCachePct}%`, `live ${altCachePct}%`)
      : null;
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

  const runCompact = async () => {
    if (typeof triggerCompact !== "function") return;
    try {
      const res = await triggerCompact({ source: "popover" });
      if (res && res.ok) {
        setOpen(false);
        setStirTick((n) => n + 1);
      }
    } catch {}
  };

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
              className: "t3p-kpi-cell",
              "data-t3p-kpi-cache": "1",
              "data-warn": speed.latestBreak ? "1" : "0",
              onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
              title: cacheTip,
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, cacheHeadLabel, h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄")),
            h(
              "span",
              { className: "t3p-kpi-val t3p-mono t3p-num" },
              shownCachePct !== null ? shownCachePct + "%" : "—",
              shownCachePct !== null && cacheSubLabel ? h("small", null, cacheSubLabel) : null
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
  const guardBannerVisible = Boolean(
    modules.guard &&
      !compacting &&
      metrics.shouldGuard &&
      !(snap.dismissedGuards && snap.dismissedGuards[threadKey])
  );
  const showQuietAdvisor = Boolean(!guardBannerVisible && advisor && (advisor.level === "danger" || advisor.level === "warn"));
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
                  h(T3PVialCanvas, { h, React, metrics, working, compacting, sensitivity: vialSensitivity, variant: "hero", heroW: 92, heroH: 186, vialStyle: effStyle, guardThreshold, isDark, accentTone: effTone, stirSignal: stirTick, sloshImpulse, hoveredSlice, draftFocus, interactive: true, onRendererMode })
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
              showQuietAdvisor ? h("div", { className: "t3p-advisor-inline is-" + advisor.level, "data-t3p-advisor": "1" }, advisor.text) : null
            ),
            sectionsList.map(renderDraggableSection),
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
                    visibleLimitGroups.length > 1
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
            h(
              "div",
              { className: "t3p-pop-actions" },
              h("button", { type: "button", className: "t3p-btn t3p-btn-primary", onClick: runCompact, "data-t3p-action": "compact" }, h(T3PIcon, { h, name: "compact", size: 12 }), tr("压缩", "Compact")),
              savedDraft
                ? h("button", { type: "button", className: "t3p-pop-restore", "data-t3p-pop-restore": "1", onClick: () => { restoreDraft(savedDraft.text, "replace"); setOpen(false); } }, tr("恢复", "Restore"))
                : null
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
  const badgeText = isAutoCompacting ? tr("压缩", "Cmp") : metrics.hasData && metrics.pctRounded !== null ? metrics.pctRounded + "%" : "—";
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
                  className: "t3p-bar-chip t3p-num",
                  "data-t3p-bar-cache": "1",
                  "data-warn": speed.latestBreak ? "1" : "0",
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
              onClick: () => toggleOverlay && toggleOverlay("popover"),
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

function T3PContextGuardBanner({ host, modules, snap, guardThreshold = "85", triggerCompact, carrierPulse, activeCarrier, dismissedGuards, dismissGuard, tr }) {
  const { h } = host;
  if (!modules.guard) return null;
  const state = snap.active;
  if (!state || state.compacting) return null;
  const threadKey = state.threadKey || "__global__";
  if (dismissedGuards && dismissedGuards[threadKey]) return null;

  const modelLabel = state.model || state.driver || tr("当前会话", "Active thread");
  const threadTelemetry = (snap.telemetryByThread && snap.telemetryByThread[threadKey]) || null;
  const metrics = t3pComputeContextMetrics(state.context || null, snap.historyByThread[threadKey] || [], "", { model: modelLabel, guardThreshold, telemetry: threadTelemetry });
  if (!metrics.shouldGuard) return null;

  const activeInfo = carrierPulse && carrierPulse.carriers && activeCarrier ? carrierPulse.carriers[activeCarrier] : null;
  const alt = typeof t3pPickAlternativeCarrier === "function" ? t3pPickAlternativeCarrier(carrierPulse, activeCarrier) : null;
  const isDualRisk = Boolean(activeInfo && t3pFinite(activeInfo.remPct) !== null && activeInfo.remPct < 20 && alt);

  const variant = isDualRisk || (metrics.pct !== null && metrics.pct >= 95) ? "error" : "warning";
  const title = isDualRisk
    ? tr(`双风险预警 · 上下文 ${metrics.pctExact}`, `Dual Risk · Context ${metrics.pctExact}`)
    : tr(`上下文已达 ${metrics.pctExact}`, `Context at ${metrics.pctExact}`);
  const desc = isDualRisk
    ? tr(
        `当前引擎余量仅 ${activeInfo.remPct}%，建议先备份草稿并切换至 ${alt.label}（余 ${alt.remPct}%）。`,
        `Active engine at ${activeInfo.remPct}% left — back up draft and switch to ${alt.label} (${alt.remPct}% left).`
      )
    : metrics.tokensToCompact !== null && metrics.tokensToCompact > 0
    ? tr(`距自动压缩线约剩 ${t3pFmtTok(metrics.tokensToCompact)} tokens，建议提前备份草稿并压缩。`, `${t3pFmtTok(metrics.tokensToCompact)} tokens before auto-compact. Back up draft and compact safely.`)
    : tr("上下文接近上限，建议先备份草稿再执行压缩。", "Context is nearly full. Back up your draft and compact safely.");

  const onCompact = () => {
    if (typeof triggerCompact === "function") {
      void Promise.resolve(triggerCompact({ source: "banner" })).catch(() => {});
    }
  };

  const actions = h(
    "span",
    { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
    h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: onCompact, "data-t3p-guard-action": "compact" }, tr("压缩", "Compact"))
  );

  if (host.ui && typeof host.ui.ComposerBanner === "function") {
    return h(
      "div",
      { "data-t3p-guard-banner": "1", "data-t3p-dual-risk": isDualRisk ? "1" : "0" },
      h(host.ui.ComposerBanner, {
        variant,
        icon: h(T3PIcon, { h, name: "prism", size: 15 }),
        title,
        description: desc,
        actions,
        dismissLabel: tr("忽略提醒", "Dismiss warning"),
        onDismiss: () => dismissGuard(threadKey),
      })
    );
  }

  return h(
    "div",
    { className: "t3p-banner is-" + variant, role: "alert", "data-t3p-guard-banner": "1", "data-t3p-dual-risk": isDualRisk ? "1" : "0" },
    h("div", { className: "t3p-banner-main" }, h(T3PIcon, { h, name: "prism", size: 15 }), h("strong", null, title), h("span", { className: "t3p-banner-desc" }, desc)),
    h("div", { className: "t3p-banner-actions" }, actions, h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: () => dismissGuard(threadKey), "aria-label": tr("忽略提醒", "Dismiss warning"), "data-t3p-guard-dismiss": "1" }, h(T3PIcon, { h, name: "close", size: 13 })))
  );
}

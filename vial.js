// T3 Prism v0.8.0 — Gallery whitespace popover (1 divider), sparkline scrub & keyboard quick snippets (MIT).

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
      return h("svg", strokeProps, h("polygon", { points: "12 3 21 19 3 19" }), h("line", { x1: 12, y1: 3, x2: 12, y2: 19 }), h("line", { x1: 12, y1: 12, x2: 17.5, y2: 19 }));
    case "zap":
      return h("svg", strokeProps, h("polygon", { points: "13 2 4 14 11 14 10 22 20 10 13 10 13 2" }));
    case "compact":
      return h("svg", strokeProps, h("path", { d: "M4 14h6v6" }), h("path", { d: "M20 10h-6V4" }), h("path", { d: "M14 10l7-7" }), h("path", { d: "M3 21l7-7" }));
    case "handoff":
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
    case "expand":
      return h("svg", strokeProps, h("path", { d: "M15 3h6v6" }), h("path", { d: "M9 21H3v-6" }), h("path", { d: "M21 3l-7 7" }), h("path", { d: "M3 21l7-7" }));
    case "pin":
      return h("svg", strokeProps, h("path", { d: "M12 17v5" }), h("path", { d: "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a1 1 0 0 0 0-2H8a1 1 0 0 0 0 2h1z" }));
    case "quota":
      return h("svg", strokeProps, h("path", { d: "M12 14l4-4" }), h("path", { d: "M3.34 19a10 10 0 1 1 17.32 0" }));
    case "bars":
      return h("svg", strokeProps, h("line", { x1: 6, y1: 20, x2: 6, y2: 14 }), h("line", { x1: 12, y1: 20, x2: 12, y2: 6 }), h("line", { x1: 18, y1: 20, x2: 18, y2: 10 }));
    case "curve":
      return h("svg", strokeProps, h("polyline", { points: "3 17 9 11 13 14 21 6" }));
    case "bolt":
      return h("svg", strokeProps, h("polygon", { points: "13 2 3 14 12 14 11 22 21 10 12 10 13 2" }));
    case "download":
      return h("svg", strokeProps, h("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }), h("polyline", { points: "7 10 12 15 17 10" }), h("line", { x1: 12, y1: 15, x2: 12, y2: 3 }));
    case "upload":
      return h("svg", strokeProps, h("path", { d: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" }), h("polyline", { points: "17 8 12 3 7 8" }), h("line", { x1: 12, y1: 3, x2: 12, y2: 15 }));
    case "reset":
      return h("svg", strokeProps, h("path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }), h("polyline", { points: "3 3 3 8 8 8" }));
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

function t3pStatusWord(metrics, working, compacting) {
  if (compacting) return "COMPACTING";
  if (!metrics.hasData) return "STANDBY";
  if (metrics.critical) return "GUARD";
  if (working) return "STREAMING";
  return "IDLE";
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
  const miniStyle = vialStyle === "tube" ? "tube" : vialStyle === "ring" ? "ring" : "capsule";
  const cssW = isHero ? (props.heroW || 96) : miniStyle === "capsule" ? 26 : miniStyle === "ring" ? 18 : 16;
  const cssH = isHero ? (props.heroH || 220) : miniStyle === "capsule" ? 13 : miniStyle === "ring" ? 18 : 22;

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
    return {
      isDark: Boolean(p.isDark),
      hasData: Boolean(m && m.hasData),
      working: Boolean(p.working),
      maxTokens: m && m.maxTokens ? m.maxTokens : 200000,
      compactPct: m && Number.isFinite(m.compactPct) ? m.compactPct : -1,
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
        opticalRef.current = t3pMountOpticalVial(canvas);
        if (typeof p.onRendererMode === "function") {
          const mode = opticalRef.current.getRendererMode();
          Promise.resolve().then(() => p.onRendererMode(mode));
        }
      }
      opticalRef.current.render(simState, vState);
    } else {
      t3pDrawMiniVial(canvas, simState, vState);
    }
  }, [isHero, buildVisualState]);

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
    working,
    compacting,
    sensitivity,
    isDark,
    stirSignal,
    reducedMotion,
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
  }, []);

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
  const padX = showAxis ? 34 : 6;
  const padRight = 6;
  const padY = 6;
  const list = Array.isArray(points) ? points.filter((p) => p && Number.isFinite(p.tokens)) : [];
  const strokeColor =
    tone === "danger" ? "#f59e0b" : tone === "warn" ? "var(--t3p-hue-mid)" : tone === "compacting" ? "#a78bfa" : "var(--t3p-hue-mid)";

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
      showAxis ? h("text", { x: 4, y: padY + 5, fontSize: 8.5, fill: "currentColor", opacity: 0.5 }, "+" + t3pFmtTok(maxAbs)) : null,
      deltas.map((d, idx) => {
        const cx = padX + idx * barSlot + barSlot * 0.5;
        const x = cx - barW * 0.5;
        const isNeg = d.diff < 0;
        const mag = Math.max(2, (Math.abs(d.diff) / maxAbs) * (isNeg ? Math.max(4, negSpace) : posSpace));
        const y = isNeg ? baseLineY : baseLineY - mag;
        const fill = isNeg || d.compacted ? "#a78bfa" : d.diff > avgPos * 1.8 && posDeltas.length >= 2 ? "#f59e0b" : "var(--t3p-hue-mid)";
        const isHov = hoveredIdx === idx + 1;
        const tip = isNeg ? `${t3pFmtTok(d.diff)}${d.compacted ? " (compact)" : ""}` : `+${t3pFmtTok(d.diff)}`;
        return h(
          "g",
          { key: idx },
          h(
            "rect",
            { x: x.toFixed(1), y: y.toFixed(1), width: barW.toFixed(1), height: mag.toFixed(1), rx: 1.5, fill, fillOpacity: isHov ? 1 : hoveredIdx !== null ? 0.48 : 0.82, "data-t3p-delta-bar": idx },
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
    showAxis && (compactY === null || compactY > padY + 14)
      ? h("text", { x: 4, y: padY + 4, fontSize: 9, fill: "currentColor", opacity: 0.5 }, t3pFmtTok(topVal))
      : null,
    compactY !== null
      ? h("line", { x1: padX, x2: w - padRight, y1: compactY.toFixed(1), y2: compactY.toFixed(1), stroke: "#fbbf24", strokeOpacity: 0.42, strokeWidth: 1, strokeDasharray: "3 3" })
      : null,
    showAxis && compactY !== null
      ? h("text", { x: 4, y: Math.min(height - 3, compactY + 3).toFixed(1), fontSize: 8.5, fill: "#fbbf24", opacity: 0.85 }, t3pFmtTok(compactAt))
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

function t3pBuildHandoffText(tpl, metrics, modelLabel, carrierPulse, activeCarrier, tr) {
  let body = t3pInterpolateSnippet(tpl, { ...metrics, model: modelLabel });
  const activeInfo = carrierPulse && carrierPulse.carriers && activeCarrier ? carrierPulse.carriers[activeCarrier] : null;
  const alt = typeof t3pPickAlternativeCarrier === "function" ? t3pPickAlternativeCarrier(carrierPulse, activeCarrier) : null;
  if (activeInfo && t3pFinite(activeInfo.remPct) !== null && activeInfo.remPct < 25 && alt) {
    body += "\n" + tr(
      `建议接力引擎：${alt.label}（当前余量 ${alt.remPct}%）`,
      `Recommended next engine: ${alt.label} (${alt.remPct}% remaining)`
    );
  }
  return body;
}

function T3PVialToolbarWidget({
  host,
  modules,
  showQuickSnipBtn,
  vialStyle,
  vialSensitivity,
  accentTone,
  resolvedTone,
  popoverSections,
  carrierPulse,
  activeCarrier,
  onRendererMode,
  useChatSnapshot,
  openToolbox,
  saveDraftSnapshot,
  restoreDraft,
  notify,
  tr,
  isZh,
  shortcutLabel,
}) {
  const { React, h } = host;
  const snap = useChatSnapshot();
  const btnRef = React.useRef(null);
  const snipBtnRef = React.useRef(null);
  const popRef = React.useRef(null);
  const snipPopRef = React.useRef(null);
  const dragRef = React.useRef({ active: false, lastX: 0 });
  const [hovered, setHovered] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [snipOpen, setSnipOpen] = React.useState(false);
  const [cacheMode, setCacheMode] = React.useState("latest"); // "latest" | "avg"
  const [tpsMode, setTpsMode] = React.useState("live"); // "live" | "window" | "session"
  const [trendMode, setTrendMode] = React.useState("cumulative"); // "cumulative" | "delta"
  const [hoveredSlice, setHoveredSlice] = React.useState(null);
  const [draftFocus, setDraftFocus] = React.useState(false);
  const [activeSnipIdx, setActiveSnipIdx] = React.useState(0);
  const [stirTick, setStirTick] = React.useState(0);
  const [sloshImpulse, setSloshImpulse] = React.useState({ tick: 0, impulse: 0 });
  const [pos, setPos] = React.useState({ left: 0, top: 0 });
  const [snipPos, setSnipPos] = React.useState({ left: 0, top: 0 });
  const [draftText, setDraftText] = React.useState("");
  const isDark = t3pIsDarkMode();
  const effTone = resolvedTone || accentTone || "cobalt";

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const history = snap.historyByThread[threadKey] || [];
  const compactions = (snap.compactionsByThread && snap.compactionsByThread[threadKey]) || [];
  const routeInfo = (snap.routeByThread && snap.routeByThread[threadKey]) || null;
  const savedDraft = snap.draftVault[threadKey] || null;
  const speed = snap.speedStats || {};
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText, { model: modelLabel }),
    [state?.context, history, draftText, modelLabel]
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
    let compEl = null;
    try {
      compEl = (host.dom && typeof host.dom.composer === "function" ? host.dom.composer() : null) ||
        (el.closest ? el.closest('[data-chat-composer-main-surface="true"], .mock-composer') : null);
    } catch {}
    if (compEl && compEl.getBoundingClientRect) {
      const compRect = compEl.getBoundingClientRect();
      if (compRect.height > 20) {
        return {
          left: btnRect.left,
          right: btnRect.right,
          top: Math.min(btnRect.top, compRect.top),
          bottom: btnRect.bottom,
        };
      }
    }
    return btnRect;
  }, [host]);

  React.useEffect(() => {
    if (!hovered && !open) return;
    readDraft();
    const el = btnRef.current;
    if (!el) return;
    setPos(t3pClampPos(getAnchorRect(el), open ? 408 : 262, open ? 310 : 178, 10));
    if (!open) return;
    const raf = window.requestAnimationFrame(() => {
      const pop = popRef.current;
      const btn = btnRef.current;
      if (!pop || !btn) return;
      const realH = pop.offsetHeight || 305;
      const realW = pop.offsetWidth || 408;
      setPos(t3pClampPos(getAnchorRect(btn), realW, realH, 10));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [hovered, open, readDraft, getAnchorRect]);

  const quickList = [...(Array.isArray(snap.customSnippets) ? snap.customSnippets.slice(0, 2) : []), ...T3P_DEFAULT_SNIPPETS].slice(0, 7);

  React.useEffect(() => {
    if (!snipOpen) return;
    setActiveSnipIdx(0);
    const el = snipBtnRef.current || btnRef.current;
    if (!el) return;
    setSnipPos(t3pClampPos(getAnchorRect(el), 268, 260, 10));
  }, [snipOpen, getAnchorRect]);

  React.useEffect(() => {
    if (!open && !snipOpen) {
      setHoveredSlice(null);
      setDraftFocus(false);
      return;
    }
    const onDown = (ev) => {
      if (popRef.current && popRef.current.contains(ev.target)) return;
      if (btnRef.current && btnRef.current.contains(ev.target)) return;
      if (snipPopRef.current && snipPopRef.current.contains(ev.target)) return;
      if (snipBtnRef.current && snipBtnRef.current.contains(ev.target)) return;
      setOpen(false);
      setSnipOpen(false);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        setOpen(false);
        setSnipOpen(false);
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
      if (!dragRef.current.active) return;
      const dx = (ev.clientX || 0) - dragRef.current.lastX;
      dragRef.current.lastX = ev.clientX || 0;
      if (Math.abs(dx) >= 3) {
        setSloshImpulse({ tick: Date.now() + Math.random(), impulse: t3pClamp(dx * 0.08, -1.2, 1.2) });
      }
    };
    const onWinUp = () => { dragRef.current.active = false; };
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("pointermove", onWinMove, true);
    window.addEventListener("pointerup", onWinUp, true);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointermove", onWinMove, true);
      window.removeEventListener("pointerup", onWinUp, true);
    };
  }, [open, snipOpen, activeSnipIdx, quickList.length]);

  if (!modules.vial && !modules.snippets) return null;

  const effStyle = vialStyle === "tube" ? "tube" : vialStyle === "ring" ? "ring" : "capsule";
  const toneCls = compacting ? "is-compacting" : metrics.critical ? "is-danger" : "";
  const badgeText = compacting ? tr("压缩", "Cmp") : metrics.hasData && metrics.pctRounded !== null ? metrics.pctRounded + "%" : "—";
  const statusWord = t3pStatusWord(metrics, working, compacting);
  const shownTpsVal =
    tpsMode === "window"
      ? speed.windowTps ?? speed.latestTps
      : tpsMode === "session"
      ? speed.sessionTps ?? speed.latestTps
      : speed.latestTps;
  const tpsLabel =
    tpsMode === "window"
      ? tr(`5轮 ${t3pFmtRate(shownTpsVal)}`, `5T ${t3pFmtRate(shownTpsVal)}`)
      : tpsMode === "session"
      ? tr(`会话 ${t3pFmtRate(shownTpsVal)}`, `Avg ${t3pFmtRate(shownTpsVal)}`)
      : `TPS ${t3pFmtRate(shownTpsVal)}`;
  const footWord = working && shownTpsVal ? t3pFmtRate(shownTpsVal) : statusWord;
  const shownCachePct =
    cacheMode === "avg" && speed.avgCacheHitPct !== null && speed.avgCacheHitPct !== undefined
      ? speed.avgCacheHitPct
      : speed.latestCacheHitPct ?? metrics.cacheHitPct;
  const maxPrefix = metrics.isEstimatedMax ? "~" : "";

  const onCompact = () => {
    try {
      const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
      if (cur.trim() && cur.trim() !== "/compact") {
        saveDraftSnapshot(threadKey, cur, modelLabel);
        notify(tr("已备份当前草稿，再填入 /compact", "Draft backed up before inserting /compact"));
      }
      const ok = host.composer && host.composer.setText ? host.composer.setText("/compact") : false;
      if (ok && host.composer.focus) host.composer.focus();
      if (!ok) notify(tr("当前输入框不可写入", "Composer is not editable right now"));
      setOpen(false);
      setStirTick((n) => n + 1);
    } catch {
      notify(tr("填入 /compact 失败", "Could not insert /compact"));
    }
  };

  const onHandoff = () => {
    const tpl = tr(T3P_DEFAULT_SNIPPETS[1].bodyZh, T3P_DEFAULT_SNIPPETS[1].bodyEn);
    const text = t3pBuildHandoffText(tpl, metrics, modelLabel, carrierPulse, activeCarrier, tr);
    try {
      const ok = host.composer && host.composer.insert ? host.composer.insert(text) : false;
      if (ok && host.composer.focus) host.composer.focus();
      if (!ok) notify(tr("未能插入交接指令", "Could not insert handoff prompt"));
      setOpen(false);
    } catch {
      notify(tr("未能插入交接指令", "Could not insert handoff prompt"));
    }
  };

  const onJumpQuota = () => {
    try {
      window.dispatchEvent(new CustomEvent("t3x:focus-carrier-panel"));
    } catch {}
    setOpen(false);
  };

  const onInsertQuick = (item) => {
    const body = item.builtin ? (isZh ? item.bodyZh : item.bodyEn) : item.body;
    const text = t3pInterpolateSnippet(body, { ...metrics, model: modelLabel });
    try {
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

  const sectionsList =
    Array.isArray(popoverSections) && popoverSections.length
      ? popoverSections
      : [{ id: "speed", visible: true }, { id: "spectrum", visible: true }, { id: "trend", visible: false }];
  const speedVisible = (sectionsList.find((s) => s.id === "speed") || { visible: true }).visible;

  const renderSection = (sec) => {
    if (!sec || !sec.visible) return null;
    if (sec.id === "speed") {
      return h(
        "div",
        { key: "sec-speed", className: "t3p-speed-strip t3p-mono t3p-num", "data-t3p-speed-strip": "1" },
        h("span", { className: "t3p-ttft-wrap" }, h("span", { className: "t3p-ttft-dot is-" + (speed.ttftTier || "none") }), `TTFT ${t3pFmtSec(speed.ttftSec)}`),
        h("span", { className: "t3p-sep" }, "·"),
        h(
          "button",
          {
            type: "button",
            className: "t3p-tps-toggle" + (speed.filteredCount > 0 ? " has-filter" : ""),
            "data-t3p-tps-toggle": "1",
            onClick: () => setTpsMode((m) => (m === "live" ? "window" : m === "window" ? "session" : "live")),
            title: speed.filteredCount > 0
              ? tr(`已过滤 ${speed.filteredCount} 次异常突发，点击切换 实时/5轮/会话`, `Filtered ${speed.filteredCount} burst(s); click to cycle live/5T/avg`)
              : tr("点击切换 实时 / 5轮加权 / 会话均值", "Click to cycle live / 5-turn / session avg"),
          },
          tpsLabel
        ),
        h("span", { className: "t3p-sep" }, "·"),
        h(
          "button",
          {
            type: "button",
            className: "t3p-cache-toggle",
            "data-t3p-cache-toggle": "1",
            onClick: () => setCacheMode((m) => (m === "latest" ? "avg" : "latest")),
            title: tr("点击切换本轮 / 会话平均缓存命中率", "Toggle latest vs average cache hit"),
          },
          shownCachePct !== null
            ? tr(`${cacheMode === "avg" ? "均" : "本"}缓存 ${shownCachePct}%`, `${cacheMode === "avg" ? "Avg" : "Hit"} ${shownCachePct}%`)
            : tr("缓存 —", "Hit —")
        )
      );
    }
    if (sec.id === "spectrum") {
      return h(
        "div",
        { key: "sec-spectrum", className: "t3p-pop-sec" },
        h("div", { className: "t3p-spec-head", style: { marginBottom: "5px" } }, h("span", null, tr("电离光谱", "Spectrum")), h("span", { className: "t3p-mono t3p-num" }, metrics.compactAt ? tr(`压缩线 ${t3pFmtTok(metrics.compactAt)}`, `cmp ${t3pFmtTok(metrics.compactAt)}`) : tr("光学试管", "Optical"))),
        h(T3PSegBar, { h, metrics, compacting, hoveredSlice, onHoverSlice: setHoveredSlice }),
        h(
          "div",
          { className: "t3p-spec-list", style: { marginTop: "6px" }, onMouseLeave: () => { setHoveredSlice(null); setDraftFocus(false); } },
          [
            ["uncached", tr("未缓存输入", "Uncached input"), t3pFmtTok(metrics.slices.uncached.tokens), metrics.slices.uncached.pct + "%"],
            ["cached", tr(`缓存${metrics.cacheHitPct !== null ? ` (${metrics.cacheHitPct}% 命中)` : ""}`, `Cached${metrics.cacheHitPct !== null ? ` (${metrics.cacheHitPct}% hit)` : ""}`), t3pFmtTok(metrics.slices.cached.tokens), metrics.slices.cached.pct + "%"],
            ["output", tr("输出 Token", "Output tokens"), t3pFmtTok(metrics.slices.output.tokens), metrics.slices.output.pct + "%"],
          ].map(([key, label, tokStr, pctStr]) =>
            h(
              "div",
              { key, className: "t3p-spec-row" + (hoveredSlice === key ? " is-active" : ""), onMouseEnter: () => { setDraftFocus(false); setHoveredSlice(key); }, "data-t3p-slice": key },
              h("span", { className: "t3p-spec-lbl" }, h("span", { className: "t3p-swatch is-" + key }), label),
              h("span", { className: "t3p-spec-val t3p-mono t3p-num" }, tokStr, h("span", { className: "t3p-spec-pct" }, pctStr))
            )
          )
        )
      );
    }
    if (sec.id === "trend") {
      return h(
        "div",
        { key: "sec-trend", className: "t3p-pop-sec" },
        h(
          "div",
          { className: "t3p-spark-hd", style: { marginBottom: "4px" } },
          h("span", { style: { display: "inline-flex", alignItems: "center", gap: "5px" } }, tr("会话趋势", "Trend"), lastCompact ? h("span", { className: "t3p-compact-chip t3p-mono t3p-num", "data-t3p-compact-chip": "1" }, tr(`省 ${lastCompact.savedPct}%`, `-${lastCompact.savedPct}%`)) : null),
          h(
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
        ),
        h(
          "div",
          { className: "t3p-spark-click", onClick: () => setTrendMode((m) => (m === "cumulative" ? "delta" : "cumulative")), title: tr("点击切换累计 / 增量", "Toggle line / delta") },
          h(T3PSparkline, { h, points: history, maxTokens: metrics.maxTokens, compactAt: metrics.compactAt, tone: compacting ? "compacting" : metrics.critical ? "danger" : metrics.tone, height: 34, width: 274, mode: trendMode })
        )
      );
    }
    return null;
  };

  const hud =
    hovered && !open && !snipOpen && modules.vial
      ? h(
          "div",
          { className: "t3p-hud", style: { left: pos.left + "px", top: pos.top + "px" }, role: "tooltip", "data-t3p-hud": "1" },
          h("div", { className: "t3p-hud-head" }, h("span", { className: "t3p-hud-title" }, modelLabel), h("span", { className: "t3p-num", style: { fontWeight: 700 } }, metrics.hasData ? metrics.pctExact : tr("待上报", "Standby"))),
          metrics.hasData
            ? h(
                "div",
                { className: "t3p-hud-grid" },
                h("span", null, tr("已用 / 上限", "Used / Max")),
                h("span", { className: "t3p-hud-val t3p-num" }, `${t3pFmtTok(metrics.usedTokens)} / ${maxPrefix}${t3pFmtTok(metrics.maxTokens)}`),
                speed.ttftSec !== null || shownTpsVal !== null ? h("span", null, tr("延迟 / 速率", "TTFT / TPS")) : null,
                speed.ttftSec !== null || shownTpsVal !== null ? h("span", { className: "t3p-hud-val t3p-mono t3p-num" }, `${t3pFmtSec(speed.ttftSec)} · ${t3pFmtRate(shownTpsVal)}`) : null,
                shownCachePct !== null ? h("span", null, tr("缓存命中", "Cache hit")) : null,
                shownCachePct !== null ? h("span", { className: "t3p-hud-val t3p-num" }, shownCachePct + "%") : null,
                metrics.estTurnsLeft !== null ? h("span", null, tr("预计可聊", "Est. turns")) : null,
                metrics.estTurnsLeft !== null ? h("span", { className: "t3p-hud-val t3p-num" }, tr(`约 ${metrics.estTurnsLeft} 轮`, `~${metrics.estTurnsLeft}`)) : null
              )
            : h("div", { className: "t3p-hud-empty" }, tr("等待首轮响应上报上下文窗口。", "Waiting for first response context data.")),
          h("div", { className: "t3p-hud-foot" }, h("span", { className: "t3p-num" }, metrics.draftEstTokens > 0 ? tr(`草稿 +${metrics.draftEstTokens} tok`, `Draft +${metrics.draftEstTokens} tok`) : showQuickSnipBtn ? tr("点击展开控制台", "Click for console") : tr("左键控制台 · 右键指令", "Click console · Right-click snippets")), h("span", { className: "t3p-kbd" }, shortcutLabel))
        )
      : null;

  const quickSnipPop =
    snipOpen && modules.snippets
      ? h(
          "div",
          { ref: snipPopRef, className: "t3p-quick-snips", style: { left: snipPos.left + "px", top: snipPos.top + "px" }, role: "menu", "data-t3p-quick-snips": "1" },
          h(
            "div",
            { className: "t3p-qs-head" },
            h("span", { style: { display: "inline-flex", alignItems: "center", gap: "5px", fontWeight: 600 } }, h(T3PIcon, { h, name: "zap", size: 12, color: "var(--t3p-accent)" }), tr("极速指令", "Quick Snippets")),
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

  const bodySections = sectionsList.filter((s) => s.id !== "speed");
  const hasJump = Boolean(carrierPulse);
  const showQuietAdvisor = Boolean(advisor && (advisor.level === "danger" || advisor.level === "warn"));

  const popover =
    open && modules.vial
      ? h(
          "div",
          { ref: popRef, className: "t3p-popover", style: { left: pos.left + "px", top: pos.top + "px" }, role: "dialog", "aria-label": tr("上下文光学控制台", "Context optical console"), "data-t3p-popover": "1", "data-t3p-tone": effTone },
          h(
            "aside",
            { className: "t3p-pop-well", "data-t3p-well": "1" },
            h("div", { className: "t3p-pop-well-hd t3p-num" }, h("span", { className: "t3p-well-max" }, metrics.maxTokens ? maxPrefix + t3pFmtTok(metrics.maxTokens) : "CTX"), h("strong", { className: "t3p-well-pct" + (metrics.critical ? " is-crit" : compacting ? " is-comp" : "") }, metrics.hasData ? metrics.pctExact : "—")),
            h(
              "div",
              { className: "t3p-pop-well-slot" },
              h(T3PVialCanvas, { h, React, metrics, working, compacting, sensitivity: vialSensitivity, variant: "hero", heroW: 92, heroH: 204, vialStyle: effStyle, isDark, accentTone: effTone, stirSignal: stirTick, sloshImpulse, hoveredSlice, draftFocus, interactive: true, onRendererMode })
            ),
            h("div", { className: "t3p-pop-well-ft t3p-mono" + (compacting ? " is-comp" : metrics.critical ? " is-crit" : "") }, footWord)
          ),
          h(
            "div",
            { className: "t3p-pop-main" },
            h(
              "div",
              {
                className: "t3p-pop-sec t3p-pop-drag",
                "data-t3p-drag-header": "1",
                title: tr("按住左右拖动可摇晃瓶内液体", "Drag horizontally to slosh liquid"),
                onPointerDown: (ev) => {
                  if (ev.target && ev.target.closest && ev.target.closest("button")) return;
                  dragRef.current = { active: true, lastX: ev.clientX || 0 };
                },
              },
              h(
                "div",
                { className: "t3p-pop-head" },
                h("div", { className: "t3p-pop-model" }, h("span", { className: "t3p-dot " + (compacting ? "compacting" : metrics.critical ? "danger" : metrics.tone) }), h("span", null, sliceReadout ? `${sliceNames[hoveredSlice]} · ${t3pFmtTok(sliceReadout.tokens)}` : modelLabel), routeInfo && routeInfo.switched ? h("span", { className: "t3p-route-shift", "data-t3p-route-shift": "1", title: tr(`已切换 ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`, `Switched ${routeInfo.lastSwitch?.from || ""} → ${routeInfo.lastSwitch?.to || ""}`) }, h(T3PIcon, { h, name: "bolt", size: 10, color: "#fbbf24" })) : null),
                h(
                  "div",
                  { style: { display: "inline-flex", alignItems: "center", gap: "3px", flexShrink: 0 } },
                  speed.latestBreak
                    ? h("span", { className: "t3p-warn-chip t3p-num", "data-t3p-cache-break": "1" }, tr(`断层 ${speed.latestBreak.fromPct}→${speed.latestBreak.toPct}%`, `Break ${speed.latestBreak.fromPct}→${speed.latestBreak.toPct}%`))
                    : (sliceReadout || working || compacting || metrics.critical)
                    ? h("span", { className: "t3p-badge " + (compacting ? "is-comp" : metrics.critical ? "is-crit" : "") }, sliceReadout ? sliceReadout.pct + "%" : statusWord)
                    : null,
                  hasJump
                    ? h("button", { type: "button", className: "t3p-icon-btn", onClick: onJumpQuota, "data-t3p-jump-quota": "1", "aria-label": tr("定位额度面板", "Jump to quota panel"), title: tr("定位额度面板", "Jump to quota panel") }, h(T3PIcon, { h, name: "quota", size: 13 }))
                    : null,
                  h("button", { type: "button", className: "t3p-icon-btn", onClick: () => { setOpen(false); setHovered(false); openToolbox("context"); }, "data-t3p-action": "toolbox", "aria-label": tr("打开棱镜抽屉", "Open Prism Dock"), title: tr("打开棱镜抽屉", "Open Prism Dock") }, h(T3PIcon, { h, name: "dock", size: 13 }))
                )
              ),
              speedVisible ? renderSection({ id: "speed", visible: true }) : null,
              h(
                "div",
                { className: "t3p-pop-sub t3p-mono t3p-num" },
                metrics.hasData
                  ? `${t3pFmtTok(metrics.usedTokens)} / ${maxPrefix}${t3pFmtTok(metrics.maxTokens)}` +
                      (metrics.remainingTokens !== null ? tr(` · 余 ${t3pFmtTok(metrics.remainingTokens)}`, ` · left ${t3pFmtTok(metrics.remainingTokens)}`) : "") +
                      (metrics.estTurnsLeft !== null ? tr(` · ~${metrics.estTurnsLeft} 轮`, ` · ~${metrics.estTurnsLeft}t`) : "")
                  : tr("等待首轮上下文窗口数据", "Waiting for context window")
              ),
              showQuietAdvisor ? h("div", { className: "t3p-advisor-inline is-" + advisor.level, "data-t3p-advisor": "1" }, advisor.text) : null
            ),
            bodySections.map(renderSection),
            h(
              "div",
              { className: "t3p-pop-actions" },
              h("button", { type: "button", className: "t3p-btn t3p-btn-primary", onClick: onCompact, "data-t3p-action": "compact" }, h(T3PIcon, { h, name: "compact", size: 12 }), tr("压缩", "Compact")),
              h("button", { type: "button", className: "t3p-btn", onClick: onHandoff, "data-t3p-action": "handoff" }, h(T3PIcon, { h, name: "handoff", size: 12 }), tr("交接", "Handoff")),
              savedDraft
                ? h("button", { type: "button", className: "t3p-pop-restore", "data-t3p-pop-restore": "1", onClick: () => { restoreDraft(savedDraft.text, "replace"); setOpen(false); } }, tr("恢复草稿", "Restore"))
                : null
            )
          )
        )
      : null;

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
            onClick: () => { setOpen(false); setSnipOpen((v) => !v); },
          },
          h(T3PIcon, { h, name: "zap", size: 13 })
        )
      : null,
    modules.vial
      ? h(
          "button",
          {
            ref: btnRef,
            type: "button",
            className: "t3p-trigger " + toneCls + (effStyle === "tube" ? " is-tube" : ""),
            "aria-expanded": open ? "true" : "false",
            "aria-label": tr("上下文瓶", "Context vial"),
            "data-t3p-vial-trigger": "1",
            "data-t3p-style": effStyle,
            "data-t3p-tone": effTone,
            onMouseEnter: () => { setHovered(true); setStirTick((n) => n + 1); },
            onMouseLeave: () => setHovered(false),
            onFocus: () => setHovered(true),
            onBlur: () => setHovered(false),
            onContextMenu: (ev) => {
              if (!modules.snippets) return;
              ev.preventDefault();
              setOpen(false);
              setSnipOpen((v) => !v);
            },
            onClick: () => { setSnipOpen(false); setOpen((v) => !v); },
          },
          h(T3PVialCanvas, { h, React, metrics, working, compacting, sensitivity: vialSensitivity, variant: "mini", vialStyle: effStyle, isDark, accentTone: effTone, stirSignal: stirTick, hoveredSlice, interactive: false }),
          effStyle === "tube" ? null : h("span", { className: "t3p-trigger-pct t3p-num" }, badgeText)
        )
      : null,
    hud,
    quickSnipPop,
    popover
  );
}

function T3PContextGuardBanner({ host, modules, snap, carrierPulse, activeCarrier, dismissedGuards, dismissGuard, saveDraftSnapshot, notify, tr }) {
  const { h } = host;
  if (!modules.guard) return null;
  const state = snap.active;
  if (!state || state.compacting) return null;
  const threadKey = state.threadKey || "__global__";
  if (dismissedGuards && dismissedGuards[threadKey]) return null;

  const modelLabel = state.model || state.driver || tr("当前会话", "Active thread");
  const metrics = t3pComputeContextMetrics(state.context || null, snap.historyByThread[threadKey] || [], "", { model: modelLabel });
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
        `当前引擎余量仅 ${activeInfo.remPct}%，建议立刻交接至 ${alt.label}（余 ${alt.remPct}%）并备份草稿。`,
        `Active engine at ${activeInfo.remPct}% left — back up & hand off to ${alt.label} (${alt.remPct}% left).`
      )
    : metrics.tokensToCompact !== null && metrics.tokensToCompact > 0
    ? tr(`距自动压缩线约剩 ${t3pFmtTok(metrics.tokensToCompact)} tokens，建议提前备份草稿并压缩。`, `${t3pFmtTok(metrics.tokensToCompact)} tokens before auto-compact. Back up draft and compact safely.`)
    : tr("上下文接近上限，建议先备份草稿并执行压缩或交接。", "Context is nearly full. Compact safely or write a handoff summary.");

  const onCompact = () => {
    try {
      const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
      if (cur.trim() && cur.trim() !== "/compact") {
        saveDraftSnapshot(threadKey, cur, modelLabel);
        notify(tr("已备份当前草稿，再填入 /compact", "Draft backed up before inserting /compact"));
      }
      if (host.composer && host.composer.setText) {
        host.composer.setText("/compact");
        if (host.composer.focus) host.composer.focus();
      }
    } catch {
      notify(tr("填入 /compact 失败", "Could not insert /compact"));
    }
  };

  const onHandoff = () => {
    const tpl = tr(T3P_DEFAULT_SNIPPETS[1].bodyZh, T3P_DEFAULT_SNIPPETS[1].bodyEn);
    const text = t3pBuildHandoffText(tpl, metrics, modelLabel, carrierPulse, activeCarrier, tr);
    try {
      if (host.composer && host.composer.insert) {
        host.composer.insert(text);
        if (host.composer.focus) host.composer.focus();
      }
    } catch {}
  };

  const actions = h(
    "span",
    { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
    h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: onCompact, "data-t3p-guard-action": "compact" }, tr("压缩", "Compact")),
    h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onHandoff, "data-t3p-guard-action": "handoff" }, tr("交接", "Handoff"))
  );

  if (host.ui && typeof host.ui.ComposerBanner === "function") {
    return h(
      "div",
      { "data-t3p-guard-banner": "1", "data-t3p-dual-risk": isDualRisk ? "1" : "0" },
      h(host.ui.ComposerBanner, {
        variant,
        icon: h(T3PIcon, { h, name: "prism", size: 15, color: "var(--t3p-accent)" }),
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
    h("div", { className: "t3p-banner-main" }, h(T3PIcon, { h, name: "prism", size: 15, color: "var(--t3p-accent)" }), h("strong", null, title), h("span", { className: "t3p-banner-desc" }, desc)),
    h("div", { className: "t3p-banner-actions" }, actions, h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: () => dismissGuard(threadKey), "aria-label": tr("忽略提醒", "Dismiss warning"), "data-t3p-guard-dismiss": "1" }, h(T3PIcon, { h, name: "close", size: 13 })))
  );
}

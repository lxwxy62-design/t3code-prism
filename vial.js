// T3 Prism v0.1.0 — Physics fluid context vial, hover HUD & governance popover (MIT).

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

function t3pTonePalette(tone, isDark) {
  if (tone === "compacting") {
    return {
      top: isDark ? "#c4b5fd" : "#a78bfa",
      bottom: isDark ? "#6d28d9" : "#7c3aed",
      foam: isDark ? "rgba(237, 233, 254, 0.85)" : "rgba(255, 255, 255, 0.8)",
      glow: "rgba(139, 92, 246, 0.35)",
      stroke: isDark ? "rgba(196, 181, 253, 0.52)" : "rgba(124, 58, 237, 0.45)",
    };
  }
  if (tone === "danger") {
    return {
      top: isDark ? "#fca5a5" : "#fb7185",
      bottom: isDark ? "#dc2626" : "#ef4444",
      foam: "rgba(255, 241, 242, 0.82)",
      glow: "rgba(239, 68, 68, 0.32)",
      stroke: isDark ? "rgba(248, 113, 113, 0.52)" : "rgba(220, 38, 38, 0.42)",
    };
  }
  if (tone === "warn") {
    return {
      top: isDark ? "#fde68a" : "#fbbf24",
      bottom: isDark ? "#d97706" : "#f59e0b",
      foam: "rgba(255, 251, 235, 0.82)",
      glow: "rgba(245, 158, 11, 0.28)",
      stroke: isDark ? "rgba(251, 191, 36, 0.48)" : "rgba(217, 119, 6, 0.38)",
    };
  }
  if (tone === "cool") {
    return {
      top: isDark ? "#7dd3fc" : "#38bdf8",
      bottom: isDark ? "#0284c7" : "#0ea5e9",
      foam: "rgba(240, 249, 255, 0.86)",
      glow: "rgba(14, 165, 233, 0.28)",
      stroke: isDark ? "rgba(148, 163, 184, 0.42)" : "rgba(15, 23, 42, 0.24)",
    };
  }
  return {
    top: isDark ? "rgba(148, 163, 184, 0.38)" : "rgba(100, 116, 139, 0.26)",
    bottom: isDark ? "rgba(100, 116, 139, 0.2)" : "rgba(100, 116, 139, 0.14)",
    foam: isDark ? "rgba(226, 232, 240, 0.32)" : "rgba(148, 163, 184, 0.36)",
    glow: "transparent",
    stroke: isDark ? "rgba(148, 163, 184, 0.34)" : "rgba(15, 23, 42, 0.2)",
  };
}

function t3pDrawRoundedVessel(ctx, x, y, w, h, variant) {
  ctx.beginPath();
  if (variant === "hero") {
    const neckW = w * 0.44;
    const neckX = x + (w - neckW) * 0.5;
    const neckH = h * 0.13;
    const shoulderY = y + neckH + h * 0.12;
    const r = w * 0.22;
    ctx.moveTo(neckX, y + 2);
    ctx.lineTo(neckX + neckW, y + 2);
    ctx.lineTo(neckX + neckW, y + neckH);
    ctx.quadraticCurveTo(x + w, y + neckH + 2, x + w, shoulderY);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, shoulderY);
    ctx.quadraticCurveTo(x, y + neckH + 2, neckX, y + neckH);
    ctx.closePath();
    return;
  }
  const r = Math.min(w * 0.36, h * 0.28);
  const topR = Math.min(w * 0.28, h * 0.2);
  ctx.moveTo(x + topR, y);
  ctx.lineTo(x + w - topR, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + topR);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + topR);
  ctx.quadraticCurveTo(x, y, x + topR, y);
  ctx.closePath();
}

function t3pClampPos(rect, popW, popH, gap) {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const margin = 8;
  let left = rect.right - popW;
  if (left < margin) left = margin;
  if (left + popW > vw - margin) left = Math.max(margin, vw - margin - popW);
  let top = rect.top - popH - gap;
  if (top < margin) {
    top = Math.min(vh - margin - popH, rect.bottom + gap);
  }
  if (top < margin) top = margin;
  return { left: Math.round(left), top: Math.round(top) };
}

function T3PVialCanvas(props) {
  const { h, React, metrics, working, compacting, sensitivity, variant, isDark, stirSignal } = props;
  const isHero = variant === "hero";
  const cssW = isHero ? 72 : 24;
  const cssH = isHero ? 92 : 22;

  const canvasRef = React.useRef(null);
  const simRef = React.useRef(null);
  const rafRef = React.useRef(0);
  const propsRef = React.useRef(props);
  const lastFrameRef = React.useRef(0);
  const initializedRef = React.useRef(false);

  propsRef.current = props;
  if (!simRef.current) simRef.current = t3pCreateWaterSim(isHero ? 26 : 16);

  const reducedMotion = React.useMemo(() => {
    try {
      return typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  }, []);

  const drawFrame = React.useCallback((simState) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const p = propsRef.current;
    const m = p.metrics;
    const dark = Boolean(p.isDark);
    const tone = p.compacting ? "compacting" : m.tone;
    const pal = t3pTonePalette(tone, dark);

    const dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    // Subtle squeeze deformation when compacting.
    const sq = simState.squeeze * 0.08;
    const cx = cssW * 0.5;
    const cy = cssH * 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1 - sq, 1 + sq * 0.65);
    ctx.translate(-cx, -cy);

    const padX = isHero ? 6 : 3;
    const padTop = isHero ? 4 : 2.5;
    const padBot = isHero ? 4 : 2;
    const vW = cssW - padX * 2;
    const vH = cssH - padTop - padBot;

    // Glass body backdrop.
    t3pDrawRoundedVessel(ctx, padX, padTop, vW, vH, variant);
    const bgGrad = ctx.createLinearGradient(padX, padTop, padX + vW, padTop + vH);
    if (dark) {
      bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.07)");
      bgGrad.addColorStop(1, "rgba(15, 23, 42, 0.25)");
    } else {
      bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.85)");
      bgGrad.addColorStop(1, "rgba(226, 232, 240, 0.38)");
    }
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Clip interior cavity for liquid, cache sheen, droplets, bubbles & threshold line.
    ctx.save();
    t3pDrawRoundedVessel(ctx, padX + 0.8, padTop + 0.8, vW - 1.6, vH - 1.6, variant);
    ctx.clip();

    const effectiveLevel = m.hasData ? Math.max(0.06, simState.level) : 0.1;
    const baseSurfaceY = padTop + vH * (1 - effectiveLevel);
    const ampPx = isHero ? 10 : 4.2;
    const cols = simState.columns;

    // Liquid polygon.
    ctx.beginPath();
    ctx.moveTo(padX - 1, padTop + vH + 2);
    for (let i = 0; i < cols; i += 1) {
      const tx = i / (cols - 1);
      const px = padX + tx * vW;
      const py = baseSurfaceY + simState.heights[i] * ampPx;
      if (i === 0) {
        ctx.lineTo(px, py);
      } else {
        const prevX = padX + ((i - 1) / (cols - 1)) * vW;
        const prevY = baseSurfaceY + simState.heights[i - 1] * ampPx;
        ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
      }
    }
    ctx.lineTo(padX + vW + 1, baseSurfaceY + simState.heights[cols - 1] * ampPx);
    ctx.lineTo(padX + vW + 1, padTop + vH + 2);
    ctx.closePath();

    const liqGrad = ctx.createLinearGradient(0, baseSurfaceY - 2, 0, padTop + vH);
    liqGrad.addColorStop(0, pal.top);
    liqGrad.addColorStop(1, pal.bottom);
    ctx.fillStyle = liqGrad;
    if (p.compacting) {
      ctx.globalAlpha = 0.78 + Math.sin(simState.compactPhase) * 0.18;
    } else {
      ctx.globalAlpha = m.hasData ? 0.92 : 0.72;
    }
    ctx.fill();
    ctx.globalAlpha = 1;

    // Subtle emerald cache sheen at bottom when cache hit rate >= 50%.
    if (m.hasData && m.cacheHitPct !== null && m.cacheHitPct >= 50 && !p.compacting && tone !== "danger") {
      const cacheH = Math.min(vH * effectiveLevel * 0.45, isHero ? 20 : 6);
      const cacheGrad = ctx.createLinearGradient(0, padTop + vH - cacheH, 0, padTop + vH);
      cacheGrad.addColorStop(0, "rgba(16, 185, 129, 0)");
      cacheGrad.addColorStop(1, "rgba(16, 185, 129, 0.48)");
      ctx.fillStyle = cacheGrad;
      ctx.fillRect(padX, padTop + vH - cacheH, vW, cacheH);
    }

    // Crisp curved meniscus highlight on the liquid surface.
    ctx.beginPath();
    for (let i = 0; i < cols; i += 1) {
      const px = padX + (i / (cols - 1)) * vW;
      const py = baseSurfaceY + simState.heights[i] * ampPx;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = pal.foam;
    ctx.lineWidth = isHero ? 1.8 : 1.05;
    ctx.stroke();

    // Rising micro-bubbles.
    for (let i = 0; i < simState.bubbles.length; i += 1) {
      const b = simState.bubbles[i];
      const bx = padX + b.x * vW;
      const by = padTop + b.y * vH;
      if (by > baseSurfaceY + 1) {
        ctx.beginPath();
        ctx.arc(bx, by, Math.max(0.8, b.r * (isHero ? vW * 0.7 : vW * 0.85)), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${b.alpha.toFixed(2)})`;
        ctx.fill();
      }
    }

    // Incoming droplets.
    for (let i = 0; i < simState.droplets.length; i += 1) {
      const d = simState.droplets[i];
      const dx = padX + d.x * vW;
      const dy = padTop + d.y * vH;
      ctx.beginPath();
      ctx.arc(dx, dy, isHero ? 2.2 : 1.15, 0, Math.PI * 2);
      ctx.fillStyle = pal.top;
      ctx.fill();
    }

    // Fine dashed auto-compact threshold mark.
    if (m.compactPct !== null && m.compactPct > 5 && m.compactPct < 99) {
      const markY = padTop + vH * (1 - m.compactPct / 100);
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash(isHero ? [3, 2.5] : [1.8, 1.8]);
      ctx.moveTo(padX + 1, markY);
      ctx.lineTo(padX + vW - 1, markY);
      ctx.strokeStyle = dark ? "rgba(248, 250, 252, 0.55)" : "rgba(15, 23, 42, 0.48)";
      ctx.lineWidth = isHero ? 1.1 : 0.85;
      ctx.stroke();
      ctx.restore();
    }

    // Left glass vertical specular reflection.
    const specGrad = ctx.createLinearGradient(padX, 0, padX + vW * 0.36, 0);
    specGrad.addColorStop(0, dark ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.72)");
    specGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = specGrad;
    ctx.fillRect(padX + (isHero ? 5 : 2.2), padTop + (isHero ? 14 : 3), isHero ? 6 : 2.2, vH - (isHero ? 24 : 7));

    ctx.restore();

    // Outer glass rim stroke.
    t3pDrawRoundedVessel(ctx, padX, padTop, vW, vH, variant);
    ctx.strokeStyle = pal.stroke;
    ctx.lineWidth = isHero ? 1.35 : 1.05;
    ctx.stroke();

    // Hero stopper cap line.
    if (isHero) {
      const capW = vW * 0.48;
      const capX = padX + (vW - capW) * 0.5;
      ctx.fillStyle = dark ? "rgba(148, 163, 184, 0.3)" : "rgba(15, 23, 42, 0.14)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(capX, padTop - 2, capW, 4, 2);
      else ctx.rect(capX, padTop - 2, capW, 4);
      ctx.fill();
    }

    ctx.restore();
  }, [cssW, cssH, isHero, variant]);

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
      drawFrame(sim.getState());
      if (reducedMotion || p.sensitivity === "static" || (!p.working && !p.compacting && sim.isSettled())) {
        rafRef.current = 0;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };
    rafRef.current = window.requestAnimationFrame(tick);
  }, [drawFrame, reducedMotion]);

  React.useEffect(() => {
    const sim = simRef.current;
    const target = metrics.hasData ? metrics.fill : 0.1;
    sim.setTargetLevel(target, { initial: !initializedRef.current, reducedMotion: reducedMotion || sensitivity === "static" });
    initializedRef.current = true;
    drawFrame(sim.getState());
    if (!reducedMotion && sensitivity !== "static") startLoop();
  }, [metrics.hasData, metrics.fill, working, compacting, sensitivity, isDark, stirSignal, reducedMotion, drawFrame, startLoop]);

  React.useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, []);

  const handlePointerMove = React.useCallback((ev) => {
    if (reducedMotion || sensitivity === "static") return;
    const el = canvasRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const normX = r.width > 0 ? (ev.clientX - r.left) / r.width : 0.5;
    simRef.current.stir(normX, (ev.movementX || 2) * 0.25);
    startLoop();
  }, [reducedMotion, sensitivity, startLoop]);

  return h("canvas", {
    ref: canvasRef,
    className: isHero ? "t3p-canvas-hero" : "t3p-canvas-mini",
    style: { width: cssW + "px", height: cssH + "px" },
    onPointerMove: handlePointerMove,
    "aria-hidden": "true",
    "data-t3p-vial-canvas": variant,
  });
}

function T3PSparkline({ h, points, maxTokens, compactAt, tone, height = 44, width = 272 }) {
  const w = width;
  const padX = 8;
  const padY = 8;
  const list = Array.isArray(points) ? points.filter((p) => p && Number.isFinite(p.tokens)) : [];
  const strokeColor =
    tone === "danger" ? "#ef4444" : tone === "warn" ? "#f59e0b" : tone === "compacting" ? "#8b5cf6" : "#0ea5e9";

  if (list.length < 2) {
    return h(
      "svg",
      { className: "t3p-spark", viewBox: `0 0 ${w} ${height}`, style: { height: height + "px" } },
      h("line", {
        x1: padX,
        x2: w - padX,
        y1: height * 0.55,
        y2: height * 0.55,
        stroke: "currentColor",
        strokeOpacity: 0.2,
        strokeDasharray: "3 3",
      })
    );
  }

  const maxData = Math.max(...list.map((p) => p.tokens), 1);
  const topVal = Math.max(maxTokens && maxTokens > 0 ? maxTokens : 0, maxData * 1.12, compactAt && compactAt > 0 ? compactAt * 1.05 : 0);
  const innerW = w - padX * 2;
  const innerH = height - padY * 2;

  const coords = list.map((p, idx) => {
    const x = padX + (idx / (list.length - 1)) * innerW;
    const y = padY + innerH - t3pClamp(p.tokens / topVal, 0, 1) * innerH;
    return [x, y];
  });
  const lineD = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c[0].toFixed(1)},${c[1].toFixed(1)}`).join(" ");
  const areaD = `${lineD} L${coords[coords.length - 1][0].toFixed(1)},${height - padY} L${coords[0][0].toFixed(1)},${height - padY} Z`;
  const compactY = compactAt && compactAt > 0 && compactAt <= topVal ? padY + innerH - (compactAt / topVal) * innerH : null;

  return h(
    "svg",
    { className: "t3p-spark", viewBox: `0 0 ${w} ${height}`, style: { height: height + "px" } },
    compactY !== null
      ? h("line", {
          x1: padX,
          x2: w - padX,
          y1: compactY.toFixed(1),
          y2: compactY.toFixed(1),
          stroke: "currentColor",
          strokeOpacity: 0.35,
          strokeWidth: 1,
          strokeDasharray: "4 3",
        })
      : null,
    h("path", { d: areaD, fill: strokeColor, fillOpacity: 0.14 }),
    h("path", { d: lineD, fill: "none", stroke: strokeColor, strokeWidth: 1.85, strokeLinecap: "round", strokeLinejoin: "round" }),
    h("circle", { cx: coords[coords.length - 1][0].toFixed(1), cy: coords[coords.length - 1][1].toFixed(1), r: 3.1, fill: strokeColor })
  );
}

function T3PSegBar({ h, metrics, compacting }) {
  const seg = metrics.segments;
  const uPct = (seg.uncached * 100).toFixed(2) + "%";
  const cPct = (seg.cached * 100).toFixed(2) + "%";
  const oPct = (seg.output * 100).toFixed(2) + "%";
  const cls = "t3p-segbar" + (metrics.tone === "warn" ? " t3p-seg-warn" : metrics.tone === "danger" ? " t3p-seg-danger" : "");
  return h(
    "div",
    { className: cls, "aria-hidden": "true" },
    h("div", { className: "t3p-seg-uncached", style: { width: uPct, background: compacting ? "#8b5cf6" : undefined } }),
    h("div", { className: "t3p-seg-cached", style: { width: cPct } }),
    h("div", { className: "t3p-seg-output", style: { width: oPct } }),
    metrics.compactPct !== null ? h("div", { className: "t3p-seg-mark", style: { left: metrics.compactPct.toFixed(1) + "%" } }) : null
  );
}

function T3PVialToolbarWidget({
  host,
  modules,
  vialSensitivity,
  useChatSnapshot,
  openToolbox,
  saveDraftSnapshot,
  restoreDraft,
  notify,
  tr,
  shortcutLabel,
}) {
  const { React, h } = host;
  const snap = useChatSnapshot();
  const btnRef = React.useRef(null);
  const popRef = React.useRef(null);
  const [hovered, setHovered] = React.useState(false);
  const [open, setOpen] = React.useState(false);
  const [stirTick, setStirTick] = React.useState(0);
  const [pos, setPos] = React.useState({ left: 0, top: 0 });
  const [draftText, setDraftText] = React.useState("");
  const isDark = t3pIsDarkMode();

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const history = snap.historyByThread[threadKey] || [];
  const savedDraft = snap.draftVault[threadKey] || null;
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText),
    [state?.context, history, draftText]
  );

  const readDraft = React.useCallback(() => {
    try {
      const txt = host.composer && typeof host.composer.getText === "function" ? host.composer.getText() : "";
      setDraftText(typeof txt === "string" ? txt : "");
    } catch {
      setDraftText("");
    }
  }, [host]);

  React.useEffect(() => {
    if (!hovered && !open) return;
    readDraft();
    const el = btnRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos(t3pClampPos(rect, open ? 296 : 256, open ? 268 : 176, 8));
  }, [hovered, open, readDraft]);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (ev) => {
      if (popRef.current && popRef.current.contains(ev.target)) return;
      if (btnRef.current && btnRef.current.contains(ev.target)) return;
      setOpen(false);
    };
    const onKey = (ev) => {
      if (ev.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  if (!modules.vial) return null;

  const toneCls = compacting ? "is-compacting" : metrics.tone === "danger" ? "is-danger" : metrics.tone === "warn" ? "is-warn" : "";
  const badgeText = compacting ? tr("压缩", "Cmp") : metrics.hasData && metrics.pctRounded !== null ? metrics.pctRounded + "%" : "—";

  const onCompact = () => {
    try {
      const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
      if (cur.trim() && cur.trim() !== "/compact") {
        saveDraftSnapshot(threadKey, cur, modelLabel);
        notify(tr("已备份当前草稿，再填入 /compact", "Draft backed up before inserting /compact"));
      }
      const ok = host.composer && host.composer.setText ? host.composer.setText("/compact") : false;
      if (ok && host.composer.focus) host.composer.focus();
      if (!ok) notify(tr("当前输入框不可写入（可能正在回答提问）", "Composer is locked while answering a prompt"));
      setOpen(false);
      setStirTick((n) => n + 1);
    } catch {
      notify(tr("填入 /compact 失败", "Could not insert /compact"));
    }
  };

  const onHandoff = () => {
    const tpl = tr(T3P_DEFAULT_SNIPPETS[1].bodyZh, T3P_DEFAULT_SNIPPETS[1].bodyEn);
    const text = t3pInterpolateSnippet(tpl, { ...metrics, model: modelLabel });
    try {
      const ok = host.composer && host.composer.insert ? host.composer.insert(text) : false;
      if (ok && host.composer.focus) host.composer.focus();
      if (!ok) notify(tr("未能插入交接指令", "Could not insert handoff prompt"));
      setOpen(false);
    } catch {
      notify(tr("未能插入交接指令", "Could not insert handoff prompt"));
    }
  };

  const onOpenBox = () => {
    setOpen(false);
    setHovered(false);
    openToolbox("context");
  };

  const onRestoreSaved = () => {
    if (!savedDraft) return;
    restoreDraft(savedDraft.text);
    setOpen(false);
  };

  const hud =
    hovered && !open
      ? h(
          "div",
          {
            className: "t3p-hud",
            style: { left: pos.left + "px", top: pos.top + "px" },
            role: "tooltip",
            "data-t3p-hud": "1",
          },
          h(
            "div",
            { className: "t3p-hud-head" },
            h("span", { className: "t3p-hud-title" }, modelLabel),
            h("span", { className: "t3p-num", style: { fontWeight: 700 } }, metrics.hasData ? t3pFmtPct(metrics.pct) : tr("待上报", "Standby"))
          ),
          metrics.hasData
            ? h(
                "div",
                { className: "t3p-hud-grid" },
                h("span", null, tr("已用 / 上限", "Used / Max")),
                h("span", { className: "t3p-hud-val t3p-num" }, `${t3pFmtTok(metrics.usedTokens)} / ${t3pFmtTok(metrics.maxTokens)}`),
                metrics.inputTokens !== null ? h("span", null, tr("输入 / 缓存", "Input / Cache")) : null,
                metrics.inputTokens !== null
                  ? h(
                      "span",
                      { className: "t3p-hud-val t3p-num" },
                      `${t3pFmtTok(metrics.inputTokens)}${metrics.cacheHitPct !== null ? ` (${metrics.cacheHitPct}%)` : ""}`
                    )
                  : null,
                metrics.outputTokens !== null ? h("span", null, tr("输出 Token", "Output tokens")) : null,
                metrics.outputTokens !== null ? h("span", { className: "t3p-hud-val t3p-num" }, t3pFmtTok(metrics.outputTokens)) : null,
                metrics.tokensToCompact !== null ? h("span", null, tr("距压缩线", "To compact")) : null,
                metrics.tokensToCompact !== null ? h("span", { className: "t3p-hud-val t3p-num" }, t3pFmtTok(metrics.tokensToCompact)) : null,
                metrics.estTurnsLeft !== null ? h("span", null, tr("预计可聊", "Est. turns left")) : null,
                metrics.estTurnsLeft !== null ? h("span", { className: "t3p-hud-val t3p-num" }, tr(`约 ${metrics.estTurnsLeft} 轮`, `~${metrics.estTurnsLeft}`)) : null
              )
            : h(
                "div",
                { className: "t3p-hud-empty" },
                tr("等待首轮响应，或当前驱动暂未上报上下文窗口。", "Waiting for first turn, or this driver does not report context window yet.")
              ),
          h(
            "div",
            { className: "t3p-hud-foot" },
            h(
              "span",
              { className: "t3p-num" },
              metrics.draftChars > 0
                ? tr(`草稿 ${metrics.draftChars} 字 · ~${metrics.draftEstTokens} tok`, `Draft ${metrics.draftChars} chars · ~${metrics.draftEstTokens} tok`)
                : tr("点击查看治理面板", "Click for actions")
            ),
            h("span", { className: "t3p-kbd" }, shortcutLabel)
          )
        )
      : null;

  const popover = open
    ? h(
        "div",
        {
          ref: popRef,
          className: "t3p-popover",
          style: { left: pos.left + "px", top: pos.top + "px" },
          role: "dialog",
          "aria-label": tr("上下文治理", "Context actions"),
          "data-t3p-popover": "1",
        },
        h(
          "div",
          { className: "t3p-pop-head" },
          h(
            "div",
            { className: "t3p-pop-model" },
            h("span", { className: "t3p-dot " + (compacting ? "compacting" : metrics.tone) }),
            h("span", null, modelLabel)
          ),
          h("span", { className: "t3p-pop-pct t3p-num" }, metrics.hasData ? t3pFmtPct(metrics.pct) : tr("待上报", "Standby"))
        ),
        h(T3PSegBar, { h, metrics, compacting }),
        h(
          "div",
          { className: "t3p-legend t3p-num" },
          h("span", { className: "t3p-legend-item" }, h("span", { className: "t3p-swatch", style: { background: "#0ea5e9" } }), tr(`输入 ${t3pFmtTok(metrics.inputTokens)}`, `In ${t3pFmtTok(metrics.inputTokens)}`)),
          h(
            "span",
            { className: "t3p-legend-item" },
            h("span", { className: "t3p-swatch", style: { background: "#10b981" } }),
            tr(
              `缓存 ${metrics.cacheHitPct !== null ? metrics.cacheHitPct + "%" : "—"}`,
              `Cache ${metrics.cacheHitPct !== null ? metrics.cacheHitPct + "%" : "—"}`
            )
          ),
          h("span", { className: "t3p-legend-item" }, h("span", { className: "t3p-swatch", style: { background: "#8b5cf6" } }), tr(`输出 ${t3pFmtTok(metrics.outputTokens)}`, `Out ${t3pFmtTok(metrics.outputTokens)}`)),
          metrics.remainingTokens !== null
            ? h("span", { className: "t3p-legend-item" }, tr(`余量 ${t3pFmtTok(metrics.remainingTokens)}`, `Left ${t3pFmtTok(metrics.remainingTokens)}`))
            : null
        ),
        h(T3PSparkline, { h, points: history, maxTokens: metrics.maxTokens, compactAt: metrics.compactAt, tone: compacting ? "compacting" : metrics.tone, height: 42, width: 272 }),
        savedDraft
          ? h(
              "div",
              { className: "t3p-draft-hint" },
              h("span", null, tr(`已备份草稿 · ${savedDraft.text.length} 字`, `Saved draft · ${savedDraft.text.length} chars`)),
              h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onRestoreSaved }, tr("恢复", "Restore"))
            )
          : null,
        h(
          "div",
          { className: "t3p-pop-actions" },
          h("button", { type: "button", className: "t3p-btn t3p-btn-primary", onClick: onCompact, "data-t3p-action": "compact" }, tr("压缩", "Compact")),
          h("button", { type: "button", className: "t3p-btn", onClick: onHandoff, "data-t3p-action": "handoff" }, tr("交接", "Handoff")),
          h("button", { type: "button", className: "t3p-btn", onClick: onOpenBox, "data-t3p-action": "toolbox" }, tr("工具箱", "Toolbox"))
        )
      )
    : null;

  return h(
    React.Fragment,
    null,
    h(
      "button",
      {
        ref: btnRef,
        type: "button",
        className: "t3p-trigger " + toneCls,
        "aria-expanded": open ? "true" : "false",
        "aria-label": tr("上下文瓶", "Context vial"),
        "data-t3p-vial-trigger": "1",
        onMouseEnter: () => {
          setHovered(true);
          setStirTick((n) => n + 1);
        },
        onMouseLeave: () => setHovered(false),
        onFocus: () => setHovered(true),
        onBlur: () => setHovered(false),
        onClick: () => setOpen((v) => !v),
      },
      h(T3PVialCanvas, {
        h,
        React,
        metrics,
        working,
        compacting,
        sensitivity: vialSensitivity,
        variant: "mini",
        isDark,
        stirSignal: stirTick,
      }),
      h("span", { className: "t3p-trigger-pct t3p-num" }, badgeText)
    ),
    hud,
    popover
  );
}

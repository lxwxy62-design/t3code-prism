// T3 Prism v0.2.0 — Slender optical glass vial, 3-layer stratified fluid, ghost draft meniscus & Context Guard (MIT).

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
      back: isDark ? "rgba(109, 40, 217, 0.55)" : "rgba(124, 58, 237, 0.36)",
      foam: isDark ? "rgba(237, 233, 254, 0.92)" : "rgba(255, 255, 255, 0.88)",
      caustic: "rgba(167, 139, 250, 0.38)",
      stroke: isDark ? "rgba(196, 181, 253, 0.56)" : "rgba(124, 58, 237, 0.48)",
    };
  }
  if (tone === "danger") {
    return {
      top: isDark ? "#fca5a5" : "#fb7185",
      bottom: isDark ? "#b91c1c" : "#ef4444",
      back: isDark ? "rgba(153, 27, 27, 0.55)" : "rgba(220, 38, 38, 0.34)",
      foam: "rgba(255, 241, 242, 0.9)",
      caustic: "rgba(248, 113, 113, 0.38)",
      stroke: isDark ? "rgba(248, 113, 113, 0.58)" : "rgba(220, 38, 38, 0.48)",
    };
  }
  if (tone === "warn") {
    return {
      top: isDark ? "#fde68a" : "#fbbf24",
      bottom: isDark ? "#b45309" : "#f59e0b",
      back: isDark ? "rgba(180, 83, 9, 0.5)" : "rgba(217, 119, 6, 0.32)",
      foam: "rgba(255, 251, 235, 0.9)",
      caustic: "rgba(251, 191, 36, 0.34)",
      stroke: isDark ? "rgba(251, 191, 36, 0.5)" : "rgba(217, 119, 6, 0.42)",
    };
  }
  if (tone === "cool") {
    return {
      top: isDark ? "#7dd3fc" : "#38bdf8",
      bottom: isDark ? "#0369a1" : "#0ea5e9",
      back: isDark ? "rgba(3, 105, 161, 0.5)" : "rgba(14, 165, 233, 0.3)",
      foam: "rgba(240, 249, 255, 0.94)",
      caustic: "rgba(56, 189, 248, 0.35)",
      stroke: isDark ? "rgba(148, 163, 184, 0.46)" : "rgba(15, 23, 42, 0.24)",
    };
  }
  return {
    top: isDark ? "rgba(148, 163, 184, 0.42)" : "rgba(100, 116, 139, 0.28)",
    bottom: isDark ? "rgba(71, 85, 105, 0.24)" : "rgba(100, 116, 139, 0.14)",
    back: isDark ? "rgba(71, 85, 105, 0.2)" : "rgba(100, 116, 139, 0.12)",
    foam: isDark ? "rgba(226, 232, 240, 0.4)" : "rgba(148, 163, 184, 0.4)",
    caustic: "transparent",
    stroke: isDark ? "rgba(148, 163, 184, 0.36)" : "rgba(15, 23, 42, 0.2)",
  };
}

function t3pDrawVesselPath(ctx, x, y, w, h, variant) {
  ctx.beginPath();
  if (variant === "hero") {
    // Tall slender laboratory test vial with rounded shoulder, narrow lip, and rounded base.
    const lipW = w * 0.62;
    const lipX = x + (w - lipW) * 0.5;
    const neckH = h * 0.085;
    const shoulderY = y + neckH + h * 0.09;
    const r = Math.min(w * 0.44, h * 0.16);
    ctx.moveTo(lipX, y + 1.5);
    ctx.lineTo(lipX + lipW, y + 1.5);
    ctx.lineTo(lipX + lipW, y + neckH);
    ctx.quadraticCurveTo(x + w, y + neckH + 2, x + w, shoulderY);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, shoulderY);
    ctx.quadraticCurveTo(x, y + neckH + 2, lipX, y + neckH);
    ctx.closePath();
    return;
  }
  // Slender capsule cylinder for toolbar mini vial (18x24px).
  const rBot = w * 0.48;
  const rTop = w * 0.24;
  ctx.moveTo(x + rTop, y);
  ctx.lineTo(x + w - rTop, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rTop);
  ctx.lineTo(x + w, y + h - rBot);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rBot, y + h);
  ctx.lineTo(x + rBot, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rBot);
  ctx.lineTo(x, y + rTop);
  ctx.quadraticCurveTo(x, y, x + rTop, y);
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
  const { h, React, metrics, working, compacting, sensitivity, variant, isDark, stirSignal, hoveredSlice, interactive } = props;
  const isHero = variant === "hero";
  const cssW = isHero ? 76 : 18;
  const cssH = isHero ? 146 : 24;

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

  const drawFrame = React.useCallback(
    (simState) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const p = propsRef.current;
      const m = p.metrics;
      const dark = Boolean(p.isDark);
      const tone = p.compacting ? "compacting" : m.tone;
      const pal = t3pTonePalette(tone, dark);
      const sliceKey = p.hoveredSlice || null;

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

      const sq = simState.squeeze * 0.085;
      const cx = cssW * 0.5;
      const cy = cssH * 0.5;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1 - sq, 1 + sq * 0.55);
      ctx.translate(-cx, -cy);

      const padX = isHero ? 12 : 2.5;
      const padTop = isHero ? 10 : 2.5;
      const padBot = isHero ? 10 : 2;
      const vW = cssW - padX * 2;
      const vH = cssH - padTop - padBot;

      // Subtle optical ambient caustic glow under rounded bottom.
      if (m.hasData && pal.caustic !== "transparent") {
        const gR = isHero ? vW * 0.56 : vW * 0.62;
        const cGrad = ctx.createRadialGradient(cx, padTop + vH - (isHero ? 4 : 1), 1, cx, padTop + vH + (isHero ? 3 : 1), gR);
        cGrad.addColorStop(0, pal.caustic);
        cGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = cGrad;
        ctx.fillRect(0, padTop + vH - (isHero ? 16 : 6), cssW, isHero ? 26 : 9);
      }

      // Outer frosted glass cavity.
      t3pDrawVesselPath(ctx, padX, padTop, vW, vH, variant);
      const bgGrad = ctx.createLinearGradient(padX, padTop, padX + vW, padTop + vH);
      if (dark) {
        bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.09)");
        bgGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.16)");
        bgGrad.addColorStop(1, "rgba(15, 23, 42, 0.36)");
      } else {
        bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        bgGrad.addColorStop(0.5, "rgba(241, 245, 249, 0.55)");
        bgGrad.addColorStop(1, "rgba(203, 213, 225, 0.44)");
      }
      ctx.fillStyle = bgGrad;
      ctx.fill();

      // Clip interior for back wave, stratified liquid, wet-walls, droplets, bubbles & meniscus lines.
      ctx.save();
      t3pDrawVesselPath(ctx, padX + 1, padTop + 1, vW - 2, vH - 2, variant);
      ctx.clip();

      const effectiveLevel = m.hasData ? Math.max(0.06, simState.level) : 0.1;
      const baseSurfaceY = padTop + vH * (1 - effectiveLevel);
      const ampPx = isHero ? 13 : 4.2;
      const cols = simState.columns;
      const tiltSlope = Math.tan(simState.tiltAngle || 0) * (vW * 0.5);

      const waveYAt = (i) => {
        const tx = i / (cols - 1);
        const normX = tx * 2 - 1;
        return baseSurfaceY + tiltSlope * normX + simState.heights[i] * ampPx;
      };

      // Back translucent surface wave for true 3D cylinder depth.
      if (m.hasData) {
        ctx.beginPath();
        ctx.moveTo(padX - 1, padTop + vH + 2);
        for (let i = 0; i < cols; i += 1) {
          const tx = i / (cols - 1);
          const px = padX + tx * vW;
          const bOff = Math.sin(tx * Math.PI * 2 + simState.backPhase) * (isHero ? 1.8 : 0.65);
          const py = baseSurfaceY - tiltSlope * (tx * 2 - 1) * 0.55 - (isHero ? 3 : 0.9) + bOff - simState.heights[i] * ampPx * 0.35;
          if (i === 0) ctx.lineTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.lineTo(padX + vW + 1, padTop + vH + 2);
        ctx.closePath();
        ctx.fillStyle = pal.back;
        ctx.fill();
      }

      // Main front liquid wave clipping path.
      const buildFrontLiquid = () => {
        ctx.beginPath();
        ctx.moveTo(padX - 1, padTop + vH + 2);
        for (let i = 0; i < cols; i += 1) {
          const px = padX + (i / (cols - 1)) * vW;
          const py = waveYAt(i);
          if (i === 0) ctx.lineTo(px, py);
          else {
            const prevX = padX + ((i - 1) / (cols - 1)) * vW;
            const prevY = waveYAt(i - 1);
            ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
          }
        }
        ctx.lineTo(padX + vW + 1, waveYAt(cols - 1));
        ctx.lineTo(padX + vW + 1, padTop + vH + 2);
        ctx.closePath();
      };

      ctx.save();
      buildFrontLiquid();
      ctx.clip();

      const seg = m.segments;
      const totalSeg = (seg.cached || 0) + (seg.uncached || 0) + (seg.output || 0);
      const liquidTopY = Math.max(padTop, baseSurfaceY - (isHero ? 8 : 3));
      const liquidH = Math.max(4, padTop + vH - liquidTopY);

      if (m.hasData && totalSeg > 0 && !p.compacting) {
        // 3-layer stratified optical fluid (bottom cached -> middle core/uncached -> upper output crest).
        const rCached = (seg.cached || 0) / totalSeg;
        const rOutput = (seg.output || 0) / totalSeg;
        const hCached = liquidH * rCached;
        const hOutput = Math.max(isHero && rOutput > 0.01 ? 4 : 0, liquidH * rOutput);
        const hUncached = Math.max(0, liquidH - hCached - hOutput);

        const dimAlpha = (name) => (!sliceKey ? 1 : sliceKey === name ? 1 : 0.24);

        // Base core gradient (uncached input).
        ctx.globalAlpha = 0.94 * dimAlpha("uncached");
        const coreGrad = ctx.createLinearGradient(0, liquidTopY, 0, padTop + vH);
        coreGrad.addColorStop(0, pal.top);
        coreGrad.addColorStop(1, pal.bottom);
        ctx.fillStyle = coreGrad;
        ctx.fillRect(padX - 1, liquidTopY + hOutput - 1, vW + 2, hUncached + hCached + 4);

        // Bottom emerald cache band.
        if (hCached > 0.8) {
          ctx.globalAlpha = (sliceKey === "cached" ? 0.96 : 0.62) * dimAlpha("cached");
          const cacheGrad = ctx.createLinearGradient(0, padTop + vH - hCached, 0, padTop + vH);
          cacheGrad.addColorStop(0, isDark ? "rgba(52, 211, 153, 0.78)" : "rgba(16, 185, 129, 0.72)");
          cacheGrad.addColorStop(1, isDark ? "rgba(4, 120, 87, 0.9)" : "rgba(5, 150, 105, 0.85)");
          ctx.fillStyle = cacheGrad;
          ctx.fillRect(padX - 1, padTop + vH - hCached, vW + 2, hCached + 2);
          if (sliceKey === "cached") {
            ctx.strokeStyle = "rgba(167, 243, 208, 0.95)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(padX, padTop + vH - hCached);
            ctx.lineTo(padX + vW, padTop + vH - hCached);
            ctx.stroke();
          }
        }

        // Upper prism-violet output crest.
        if (hOutput > 0.8) {
          ctx.globalAlpha = (sliceKey === "output" ? 0.98 : 0.68) * dimAlpha("output");
          const outGrad = ctx.createLinearGradient(0, liquidTopY, 0, liquidTopY + hOutput);
          outGrad.addColorStop(0, isDark ? "#c4b5fd" : "#a78bfa");
          outGrad.addColorStop(1, isDark ? "rgba(124, 58, 237, 0.82)" : "rgba(139, 92, 246, 0.78)");
          ctx.fillStyle = outGrad;
          ctx.fillRect(padX - 1, liquidTopY - 2, vW + 2, hOutput + 3);
        }
        ctx.globalAlpha = 1;
      } else {
        const liqGrad = ctx.createLinearGradient(0, liquidTopY, 0, padTop + vH);
        liqGrad.addColorStop(0, pal.top);
        liqGrad.addColorStop(1, pal.bottom);
        ctx.fillStyle = liqGrad;
        ctx.globalAlpha = p.compacting ? 0.76 + Math.sin(simState.compactPhase) * 0.2 : m.hasData ? 0.92 : 0.7;
        ctx.fillRect(padX - 1, liquidTopY - 2, vW + 2, liquidH + 4);
        ctx.globalAlpha = 1;
      }

      // Inner bottom caustic sheen inside liquid base.
      if (m.hasData && isHero) {
        const botGlow = ctx.createRadialGradient(cx, padTop + vH - 4, 2, cx, padTop + vH - 4, vW * 0.45);
        botGlow.addColorStop(0, "rgba(255,255,255,0.28)");
        botGlow.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = botGlow;
        ctx.fillRect(padX, padTop + vH - 22, vW, 22);
      }

      ctx.restore(); // end liquid clip

      // Wet-wall meniscus cling trails along inner left/right walls.
      if (isHero && (simState.wetLeft > 0.006 || simState.wetRight > 0.006)) {
        ctx.strokeStyle = pal.foam;
        ctx.lineWidth = 1.6;
        ctx.lineCap = "round";
        if (simState.wetLeft > 0.006) {
          ctx.globalAlpha = Math.min(0.6, simState.wetLeft * 4.5);
          ctx.beginPath();
          ctx.moveTo(padX + 2.2, waveYAt(0));
          ctx.lineTo(padX + 2.2, waveYAt(0) - simState.wetLeft * vH * 0.55);
          ctx.stroke();
        }
        if (simState.wetRight > 0.006) {
          ctx.globalAlpha = Math.min(0.6, simState.wetRight * 4.5);
          ctx.beginPath();
          ctx.moveTo(padX + vW - 2.2, waveYAt(cols - 1));
          ctx.lineTo(padX + vW - 2.2, waveYAt(cols - 1) - simState.wetRight * vH * 0.55);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // Crisp curved meniscus highlight along front liquid wave.
      ctx.beginPath();
      for (let i = 0; i < cols; i += 1) {
        const px = padX + (i / (cols - 1)) * vW;
        const py = waveYAt(i);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = pal.foam;
      ctx.lineWidth = isHero ? 2.0 : 1.1;
      ctx.stroke();

      // Ghost draft meniscus preview line (shows live unsent draft impact).
      if (m.hasData && m.draftFill !== null && m.draftFill > m.fill + 0.008) {
        const ghostY = padTop + vH * (1 - m.draftFill);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash(isHero ? [3.5, 2.5] : [1.8, 1.8]);
        ctx.moveTo(padX + 1.5, ghostY);
        ctx.lineTo(padX + vW - 1.5, ghostY);
        ctx.strokeStyle = dark ? "rgba(125, 211, 252, 0.85)" : "rgba(2, 132, 199, 0.78)";
        ctx.lineWidth = isHero ? 1.35 : 0.9;
        ctx.stroke();
        ctx.restore();
      }

      // Hanging pendant ceiling teardrop when agent is working.
      if (isHero && simState.pendantProgress > 0.04) {
        const pg = simState.pendantProgress;
        const dropR = 1.6 + pg * 3.1;
        ctx.fillStyle = pal.top;
        ctx.beginPath();
        ctx.moveTo(cx - dropR * 0.9, padTop + 14);
        ctx.quadraticCurveTo(cx, padTop + 14 + dropR * 2.5, cx + dropR * 0.9, padTop + 14);
        ctx.closePath();
        ctx.fill();
      }

      // Falling droplets.
      for (let i = 0; i < simState.droplets.length; i += 1) {
        const d = simState.droplets[i];
        const dx = padX + d.x * vW;
        const dy = padTop + d.y * vH;
        const r = isHero ? 2.6 : 1.1;
        ctx.fillStyle = pal.top;
        ctx.beginPath();
        ctx.ellipse(dx, dy, r * 0.85, r * 1.25, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Glossy rising micro-bubbles.
      for (let i = 0; i < simState.bubbles.length; i += 1) {
        const b = simState.bubbles[i];
        const bx = padX + b.x * vW;
        const by = padTop + b.y * vH;
        if (by > baseSurfaceY + 1) {
          const br = Math.max(0.75, b.r * (isHero ? vW * 0.65 : vW * 0.85));
          ctx.beginPath();
          ctx.arc(bx, by, br, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.55).toFixed(2)})`;
          ctx.fill();
          ctx.strokeStyle = `rgba(255, 255, 255, ${b.alpha.toFixed(2)})`;
          ctx.lineWidth = isHero ? 0.8 : 0.45;
          ctx.stroke();
        }
      }

      // Fine dashed auto-compact threshold line.
      if (m.compactPct !== null && m.compactPct > 5 && m.compactPct < 99) {
        const markY = padTop + vH * (1 - m.compactPct / 100);
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash(isHero ? [3.5, 2.5] : [1.8, 1.8]);
        ctx.moveTo(padX + 1.5, markY);
        ctx.lineTo(padX + vW - 1.5, markY);
        ctx.strokeStyle = dark ? "rgba(248, 250, 252, 0.55)" : "rgba(15, 23, 42, 0.48)";
        ctx.lineWidth = isHero ? 1.15 : 0.85;
        ctx.stroke();
        ctx.restore();
      }

      // Twin vertical optical glass specular highlights + inner right wall refraction shadow.
      const specGrad = ctx.createLinearGradient(padX, 0, padX + vW * 0.34, 0);
      specGrad.addColorStop(0, dark ? "rgba(255,255,255,0.24)" : "rgba(255,255,255,0.82)");
      specGrad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = specGrad;
      ctx.fillRect(padX + (isHero ? 6 : 2), padTop + (isHero ? 26 : 4), isHero ? 7 : 2.1, vH - (isHero ? 42 : 8));

      const rightShade = ctx.createLinearGradient(padX + vW * 0.78, 0, padX + vW, 0);
      rightShade.addColorStop(0, "rgba(0,0,0,0)");
      rightShade.addColorStop(1, dark ? "rgba(255,255,255,0.1)" : "rgba(15,23,42,0.09)");
      ctx.fillStyle = rightShade;
      ctx.fillRect(padX + vW * 0.78, padTop + 4, vW * 0.22, vH - 8);

      ctx.restore(); // end glass clip

      // Outer glass rim stroke.
      t3pDrawVesselPath(ctx, padX, padTop, vW, vH, variant);
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = isHero ? 1.4 : 1.05;
      ctx.stroke();

      // Laboratory glass lip / stopper rim on Hero vial.
      if (isHero) {
        const capW = vW * 0.68;
        const capX = padX + (vW - capW) * 0.5;
        ctx.fillStyle = dark ? "rgba(226, 232, 240, 0.22)" : "rgba(15, 23, 42, 0.12)";
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(capX, padTop - 2.5, capW, 5.5, 2.75);
        else ctx.rect(capX, padTop - 2.5, capW, 5.5);
        ctx.fill();
        ctx.strokeStyle = pal.stroke;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      ctx.restore();
    },
    [cssW, cssH, isHero, variant]
  );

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
  }, [metrics.hasData, metrics.fill, metrics.draftFill, hoveredSlice, working, compacting, sensitivity, isDark, stirSignal, reducedMotion, drawFrame, startLoop]);

  React.useEffect(() => {
    return () => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
    };
  }, []);

  const handlePointerMove = React.useCallback(
    (ev) => {
      if (reducedMotion || sensitivity === "static") return;
      const el = canvasRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const normX = r.width > 0 ? (ev.clientX - r.left) / r.width : 0.5;
      simRef.current.stir(normX, (ev.movementX || 2) * 0.25);
      startLoop();
    },
    [reducedMotion, sensitivity, startLoop]
  );

  const handleClick = React.useCallback(
    (ev) => {
      if (!interactive || reducedMotion || sensitivity === "static") return;
      const el = canvasRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const normX = r.width > 0 ? (ev.clientX - r.left) / r.width : 0.5;
      simRef.current.poke(normX, 0.85);
      startLoop();
    },
    [interactive, reducedMotion, sensitivity, startLoop]
  );

  return h("canvas", {
    ref: canvasRef,
    className: isHero ? "t3p-canvas-hero" + (interactive ? " is-interactive" : "") : "t3p-canvas-mini",
    style: { width: cssW + "px", height: cssH + "px" },
    onPointerMove: handlePointerMove,
    onClick: handleClick,
    "aria-hidden": "true",
    "data-t3p-vial-canvas": variant,
  });
}

function T3PSparkline({ h, points, maxTokens, compactAt, tone, height = 44, width = 272, showAxis = false }) {
  const w = width;
  const padX = showAxis ? 34 : 8;
  const padRight = 8;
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
        x2: w - padRight,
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
  const innerW = w - padX - padRight;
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
    showAxis && (compactY === null || compactY > padY + 14)
      ? h("text", { x: 4, y: padY + 4, fontSize: 9, fill: "currentColor", opacity: 0.52 }, t3pFmtTok(topVal))
      : null,
    compactY !== null
      ? h("line", {
          x1: padX,
          x2: w - padRight,
          y1: compactY.toFixed(1),
          y2: compactY.toFixed(1),
          stroke: "currentColor",
          strokeOpacity: 0.35,
          strokeWidth: 1,
          strokeDasharray: "4 3",
        })
      : null,
    showAxis && compactY !== null
      ? h("text", { x: 4, y: Math.min(height - 4, compactY + 3.5).toFixed(1), fontSize: 8.5, fill: strokeColor, opacity: 0.85 }, t3pFmtTok(compactAt))
      : null,
    h("path", { d: areaD, fill: strokeColor, fillOpacity: 0.14 }),
    h("path", { d: lineD, fill: "none", stroke: strokeColor, strokeWidth: 1.85, strokeLinecap: "round", strokeLinejoin: "round" }),
    h("circle", { cx: coords[coords.length - 1][0].toFixed(1), cy: coords[coords.length - 1][1].toFixed(1), r: 3.1, fill: strokeColor })
  );
}

function T3PSegBar({ h, metrics, compacting, hoveredSlice, onHoverSlice }) {
  const seg = metrics.segments;
  const uPct = (seg.uncached * 100).toFixed(2) + "%";
  const cPct = (seg.cached * 100).toFixed(2) + "%";
  const oPct = (seg.output * 100).toFixed(2) + "%";
  const cls = "t3p-segbar" + (metrics.tone === "warn" ? " t3p-seg-warn" : metrics.tone === "danger" ? " t3p-seg-danger" : "");
  const alphaFor = (name) => (!hoveredSlice || hoveredSlice === name ? 1 : 0.25);

  return h(
    "div",
    { className: cls, onMouseLeave: onHoverSlice ? () => onHoverSlice(null) : undefined, "aria-hidden": "true" },
    h("div", {
      className: "t3p-seg-uncached",
      style: { width: uPct, background: compacting ? "#8b5cf6" : undefined, opacity: alphaFor("uncached") },
      onMouseEnter: onHoverSlice ? () => onHoverSlice("uncached") : undefined,
      "data-t3p-slice-seg": "uncached",
    }),
    h("div", {
      className: "t3p-seg-cached",
      style: { width: cPct, opacity: alphaFor("cached") },
      onMouseEnter: onHoverSlice ? () => onHoverSlice("cached") : undefined,
      "data-t3p-slice-seg": "cached",
    }),
    h("div", {
      className: "t3p-seg-output",
      style: { width: oPct, opacity: alphaFor("output") },
      onMouseEnter: onHoverSlice ? () => onHoverSlice("output") : undefined,
      "data-t3p-slice-seg": "output",
    }),
    metrics.compactPct !== null ? h("div", { className: "t3p-seg-mark", style: { left: metrics.compactPct.toFixed(1) + "%" } }) : null
  );
}

function T3PVialToolbarWidget({
  host,
  modules,
  vialStyle,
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
  const [hoveredSlice, setHoveredSlice] = React.useState(null);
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
    setPos(t3pClampPos(rect, open ? 320 : 262, open ? 268 : 186, 8));
  }, [hovered, open, readDraft]);

  React.useEffect(() => {
    if (!open) {
      setHoveredSlice(null);
      return;
    }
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
  const isTubeOnly = vialStyle === "tube";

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

  const sliceReadout = hoveredSlice && metrics.slices && metrics.slices[hoveredSlice] ? metrics.slices[hoveredSlice] : null;
  const sliceNames = {
    uncached: tr("未缓存输入", "Uncached"),
    cached: tr("缓存命中", "Cached"),
    output: tr("输出 Token", "Output"),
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
            h("span", null, sliceReadout ? `${sliceNames[hoveredSlice]} · ${t3pFmtTok(sliceReadout.tokens)}` : modelLabel)
          ),
          h("span", { className: "t3p-pop-pct t3p-num" }, sliceReadout ? sliceReadout.pct + "%" : metrics.hasData ? t3pFmtPct(metrics.pct) : tr("待上报", "Standby"))
        ),
        h(T3PSegBar, { h, metrics, compacting, hoveredSlice, onHoverSlice: setHoveredSlice }),
        h(
          "div",
          { className: "t3p-legend t3p-num", onMouseLeave: () => setHoveredSlice(null) },
          h(
            "span",
            {
              className: "t3p-legend-item" + (hoveredSlice === "uncached" ? " is-active" : ""),
              onMouseEnter: () => setHoveredSlice("uncached"),
              "data-t3p-slice": "uncached",
            },
            h("span", { className: "t3p-swatch", style: { background: "#0ea5e9" } }),
            tr(`输入 ${t3pFmtTok(metrics.inputTokens)}`, `In ${t3pFmtTok(metrics.inputTokens)}`)
          ),
          h(
            "span",
            {
              className: "t3p-legend-item" + (hoveredSlice === "cached" ? " is-active" : ""),
              onMouseEnter: () => setHoveredSlice("cached"),
              "data-t3p-slice": "cached",
            },
            h("span", { className: "t3p-swatch", style: { background: "#10b981" } }),
            tr(
              `缓存 ${metrics.cacheHitPct !== null ? metrics.cacheHitPct + "%" : "—"}`,
              `Cache ${metrics.cacheHitPct !== null ? metrics.cacheHitPct + "%" : "—"}`
            )
          ),
          h(
            "span",
            {
              className: "t3p-legend-item" + (hoveredSlice === "output" ? " is-active" : ""),
              onMouseEnter: () => setHoveredSlice("output"),
              "data-t3p-slice": "output",
            },
            h("span", { className: "t3p-swatch", style: { background: "#8b5cf6" } }),
            tr(`输出 ${t3pFmtTok(metrics.outputTokens)}`, `Out ${t3pFmtTok(metrics.outputTokens)}`)
          ),
          metrics.remainingTokens !== null
            ? h("span", { className: "t3p-legend-item" }, tr(`余量 ${t3pFmtTok(metrics.remainingTokens)}`, `Left ${t3pFmtTok(metrics.remainingTokens)}`))
            : null
        ),
        h(T3PSparkline, { h, points: history, maxTokens: metrics.maxTokens, compactAt: metrics.compactAt, tone: compacting ? "compacting" : metrics.tone, height: 42, width: 296 }),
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
        className: "t3p-trigger " + toneCls + (isTubeOnly ? " is-tube" : ""),
        "aria-expanded": open ? "true" : "false",
        "aria-label": tr("上下文瓶", "Context vial"),
        "data-t3p-vial-trigger": "1",
        "data-t3p-style": isTubeOnly ? "tube" : "pill",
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
        hoveredSlice,
        interactive: false,
      }),
      isTubeOnly ? null : h("span", { className: "t3p-trigger-pct t3p-num" }, badgeText)
    ),
    hud,
    popover
  );
}

function T3PContextGuardBanner({ host, modules, snap, dismissedGuards, dismissGuard, saveDraftSnapshot, notify, tr }) {
  const { h } = host;
  if (!modules.guard) return null;
  const state = snap.active;
  if (!state || state.compacting) return null;
  const threadKey = state.threadKey || "__global__";
  if (dismissedGuards && dismissedGuards[threadKey]) return null;

  const metrics = t3pComputeContextMetrics(state.context || null, snap.historyByThread[threadKey] || [], "");
  if (!metrics.shouldGuard) return null;

  const variant = metrics.pct !== null && metrics.pct >= 95 ? "error" : "warning";
  const modelLabel = state.model || state.driver || tr("当前会话", "Active thread");
  const title = tr(
    `上下文已达 ${t3pFmtPct(metrics.pct)}`,
    `Context at ${t3pFmtPct(metrics.pct)}`
  );
  const desc = metrics.tokensToCompact !== null && metrics.tokensToCompact > 0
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
    const text = t3pInterpolateSnippet(tpl, { ...metrics, model: modelLabel });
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
      { "data-t3p-guard-banner": "1" },
      h(host.ui.ComposerBanner, {
        variant,
        icon: h(T3PPrismIcon, { h, size: 15 }),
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
    { className: "t3p-banner is-" + variant, role: "alert", "data-t3p-guard-banner": "1" },
    h("div", { className: "t3p-banner-main" }, h(T3PPrismIcon, { h, size: 15 }), h("strong", null, title), h("span", { className: "t3p-banner-desc" }, desc)),
    h(
      "div",
      { className: "t3p-banner-actions" },
      actions,
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: () => dismissGuard(threadKey), "aria-label": tr("忽略提醒", "Dismiss warning"), "data-t3p-guard-dismiss": "1" }, "✕")
    )
  );
}

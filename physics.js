// T3 Prism v0.2.0 — Fixed-timestep 120Hz hydrodynamics, context metrics & snippet helpers.
// Clean-room MIT implementation. Loaded before vial.js, toolbox.js, and web.js in strict mode.
// Zero browser globals required so Node unit tests can evaluate this file directly via node:vm.

const T3P_DEFAULT_COLUMNS = 24;
const T3P_FIXED_DT = 1 / 120;
const T3P_MAX_SUBSTEPS = 8;
const T3P_MAX_BUBBLES = 10;
const T3P_MAX_DROPLETS = 5;

const T3P_DEFAULT_SNIPPETS = [
  {
    id: "compact",
    category: "context",
    titleZh: "压缩上下文",
    titleEn: "Compact",
    descZh: "触发当前会话上下文压缩，保持关键决策与进度",
    descEn: "Trigger context compaction while retaining key decisions",
    bodyZh: "/compact",
    bodyEn: "/compact",
    replaceAll: true,
    builtin: true,
  },
  {
    id: "handoff",
    category: "context",
    titleZh: "生成交接卡",
    titleEn: "Handoff",
    descZh: "整理已完成项、改动路径、验证证据与下一步（当前 {context_pct}）",
    descEn: "Summarize progress, changed paths, proof, and next steps ({context_pct})",
    bodyZh:
      "请整理一份简洁准确的交接摘要（当前上下文约 {context_pct}，{used_tokens}/{max_tokens}）：\n1. 已完成项与改动文件路径\n2. 已运行验证与真实结果\n3. 风险/阻塞与尚未完成步骤\n4. 下一步可直接执行的精确指令",
    bodyEn:
      "Please write a concise, accurate handoff summary (context ~{context_pct}, {used_tokens}/{max_tokens}):\n1. Completed items and changed file paths\n2. Verification commands run and exact results\n3. Risks, blockers, and remaining work\n4. Exact next step ready to execute immediately",
    builtin: true,
  },
  {
    id: "root-cause",
    category: "debug",
    titleZh: "两轮根因排障",
    titleEn: "Root Cause",
    descZh: "禁止叠补丁，先复现并定位最小根因再修复",
    descEn: "Reproduce and isolate root cause before patching",
    bodyZh:
      "请先复现并定位根因，不要直接叠补丁：\n- 列出最小复现步骤与报错证据\n- 明确是哪一层（状态/接口/边界条件/异步）出错\n- 给出最小修改方案，并在修改后附验证结果",
    bodyEn:
      "Reproduce and isolate the root cause before patching:\n- State minimal repro steps and exact error evidence\n- Identify the failing layer (state/API/boundary/async)\n- Apply the minimal fix and attach verification output",
    builtin: true,
  },
  {
    id: "minimal-diff",
    category: "review",
    titleZh: "最小改动审阅",
    titleEn: "Diff Audit",
    descZh: "仅审阅本次 diff：查 P0/P1 缺陷、越界修改与冗余",
    descEn: "Audit current diff for P0/P1 bugs, scope drift, and bloat",
    bodyZh:
      "请仅审阅当前未提交或本轮改动，重点检查：\n1. P0/P1 功能或安全缺陷（空值、并发、异常吞没、泄密）\n2. 是否修改了无关文件或引入冗余抽象\n3. 按 file:line 列出具体结论与修复建议",
    bodyEn:
      "Audit only the current changes and report by file:line:\n1. P0/P1 correctness or security bugs (nulls, races, swallowed errors, leaks)\n2. Unrelated file edits or unnecessary abstractions\n3. Concrete minimal fix suggestions",
    builtin: true,
  },
  {
    id: "dual-proof",
    category: "verify",
    titleZh: "双证验收收口",
    titleEn: "Dual Proof",
    descZh: "区分静态校验与实机验证，列出证据位置",
    descEn: "Separate static checks from runtime proof with paths",
    bodyZh:
      "请做交付前双证验收并简洁汇总：\n- 静态证据：语法检查、单测、类型/构建输出\n- 实机证据：真实运行/交互/截图或日志结果\n- 明确标出仍未验证的边界项，不要把模拟当实机",
    bodyEn:
      "Run pre-delivery dual-proof verification and summarize concisely:\n- Static proof: lint, syntax, unit tests, build output\n- Runtime proof: live execution, UI interaction, logs/screenshots\n- Explicitly note anything still unverified",
    builtin: true,
  },
  {
    id: "concise-reply",
    category: "workflow",
    titleZh: "结论先行精简",
    titleEn: "TL;DR First",
    descZh: "让回答直奔结论、路径与结果，省下上下文空间",
    descEn: "Lead with conclusion, paths, and results to save context",
    bodyZh:
      "请结论先行，用简洁中文汇报：只保留关键改动路径、命令结果与待我决定的选项（当前上下文 {used_tokens} / {max_tokens}）。",
    bodyEn:
      "Lead with the conclusion and keep it concise: changed paths, command results, and open decisions only (context {used_tokens} / {max_tokens}).",
    builtin: true,
  },
];

function t3pFinite(v) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function t3pClamp(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function t3pFmtTok(n) {
  const num = t3pFinite(n);
  if (num === null || num < 0) return "—";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(num >= 10_000_000 ? 0 : 1) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(num >= 100_000 ? 0 : 1) + "K";
  return String(Math.round(num));
}

function t3pFmtPct(n) {
  const num = t3pFinite(n);
  if (num === null) return "—";
  return Math.round(t3pClamp(num, 0, 100)) + "%";
}

function t3pEstimateDraftTokens(text) {
  if (typeof text !== "string" || !text.length) return { draftChars: 0, draftEstTokens: 0 };
  const chars = text.length;
  const cjk = (text.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
  const nonCjk = Math.max(0, chars - cjk);
  const est = Math.ceil(cjk * 1.15 + nonCjk / 3.6);
  return { draftChars: chars, draftEstTokens: est };
}

function t3pComputeContextMetrics(context, history, draftText) {
  const draft = t3pEstimateDraftTokens(draftText);
  const ctx = context && typeof context === "object" ? context : null;
  const used = t3pFinite(ctx?.usedTokens);
  const max = t3pFinite(ctx?.maxTokens);
  const validMax = max !== null && max > 0 ? max : null;
  const compactAtRaw = t3pFinite(ctx?.autoCompactThreshold);
  const compactAt = compactAtRaw !== null && compactAtRaw > 0 ? compactAtRaw : null;
  const inputRaw = t3pFinite(ctx?.inputTokens);
  const cachedRaw = t3pFinite(ctx?.cachedInputTokens);
  const outputRaw = t3pFinite(ctx?.outputTokens);

  const hasData = used !== null && used >= 0 && (validMax !== null || used > 0);
  let pct = null;
  if (validMax !== null && used !== null) {
    pct = t3pClamp((used / validMax) * 100, 0, 100);
  } else if (t3pFinite(ctx?.usedPercentage) !== null && hasData) {
    pct = t3pClamp(ctx.usedPercentage, 0, 100);
  }

  const compactPct =
    validMax !== null && compactAt !== null && compactAt < validMax ? t3pClamp((compactAt / validMax) * 100, 5, 99) : null;
  const compactTarget = compactAt !== null && validMax !== null ? Math.min(compactAt, validMax) : compactAt ?? validMax;
  const tokensToCompact = used !== null && compactTarget !== null ? Math.max(0, Math.round(compactTarget - used)) : null;
  const remainingTokens = used !== null && validMax !== null ? Math.max(0, Math.round(validMax - used)) : null;

  const inputTokens = inputRaw !== null && inputRaw >= 0 ? Math.round(inputRaw) : null;
  const cachedInputTokens = cachedRaw !== null && cachedRaw >= 0 ? Math.round(cachedRaw) : null;
  const outputTokens = outputRaw !== null && outputRaw >= 0 ? Math.round(outputRaw) : null;

  let cacheHitPct = null;
  if (inputTokens !== null && inputTokens > 0 && cachedInputTokens !== null) {
    cacheHitPct = Math.round(t3pClamp((cachedInputTokens / inputTokens) * 100, 0, 100));
  }

  // Average positive turn growth only from real monotonic increments (>= 2 points & >= 1 delta).
  let avgTurnDelta = null;
  let estTurnsLeft = null;
  if (Array.isArray(history) && history.length >= 2) {
    const deltas = [];
    for (let i = 1; i < history.length; i += 1) {
      const prev = t3pFinite(history[i - 1]?.tokens);
      const cur = t3pFinite(history[i]?.tokens);
      if (prev !== null && cur !== null && cur > prev) {
        deltas.push(cur - prev);
      }
    }
    if (deltas.length >= 1) {
      const sum = deltas.reduce((a, b) => a + b, 0);
      avgTurnDelta = Math.round(sum / deltas.length);
      if (avgTurnDelta > 0 && tokensToCompact !== null) {
        estTurnsLeft = Math.max(0, Math.floor(tokensToCompact / avgTurnDelta));
      }
    }
  }

  const fill = pct !== null ? t3pClamp(pct / 100, 0, 1) : 0;
  const nearCompact = compactPct !== null && pct !== null && pct >= compactPct - 6;
  const shouldGuard = Boolean(
    hasData && pct !== null && (pct >= 88 || (compactPct !== null && pct >= compactPct - 2))
  );

  let tone = "idle";
  if (hasData) {
    if (pct !== null && (pct >= 80 || nearCompact)) tone = "danger";
    else if (pct !== null && pct >= 60) tone = "warn";
    else tone = "cool";
  }

  // Exact slice breakdown (tokens + %) for stratified 3-layer optical rendering & hover inspection.
  const denom = validMax !== null ? validMax : used !== null && used > 0 ? used : 1;
  let uncachedTokens = 0;
  let cachedSliceTokens = 0;
  let outputSliceTokens = 0;
  let uncachedPart = 0;
  let cachedPart = 0;
  let outputPart = 0;
  if (hasData && used !== null) {
    if (inputTokens !== null || outputTokens !== null) {
      const c = Math.min(cachedInputTokens ?? 0, inputTokens ?? 0);
      const u = Math.max(0, (inputTokens ?? 0) - c);
      const o = Math.max(0, outputTokens ?? 0);
      const sum = u + c + o;
      uncachedTokens = Math.round(u);
      cachedSliceTokens = Math.round(c);
      outputSliceTokens = Math.round(o);
      if (sum > 0) {
        const scale = used > 0 && sum > used ? used / sum : 1;
        uncachedPart = (u * scale) / denom;
        cachedPart = (c * scale) / denom;
        outputPart = (o * scale) / denom;
      } else {
        uncachedTokens = Math.round(used);
        uncachedPart = used / denom;
      }
    } else {
      uncachedTokens = Math.round(used);
      uncachedPart = used / denom;
    }
  }

  const pctWithDraft =
    validMax !== null && used !== null ? t3pClamp(((used + draft.draftEstTokens) / validMax) * 100, 0, 100) : pct;
  const draftFill =
    hasData && validMax !== null && used !== null && draft.draftEstTokens > 0
      ? t3pClamp((used + draft.draftEstTokens) / validMax, 0, 1)
      : null;

  return {
    hasData,
    usedTokens: used !== null ? Math.round(used) : null,
    maxTokens: validMax !== null ? Math.round(validMax) : null,
    pct,
    pctRounded: pct !== null ? Math.round(pct) : null,
    pctWithDraft,
    fill,
    draftFill,
    shouldGuard,
    compactAt: compactAt !== null ? Math.round(compactAt) : null,
    compactPct,
    tokensToCompact,
    remainingTokens,
    inputTokens,
    cachedInputTokens,
    outputTokens,
    cacheHitPct,
    avgTurnDelta,
    estTurnsLeft,
    draftChars: draft.draftChars,
    draftEstTokens: draft.draftEstTokens,
    tone,
    segments: {
      uncached: t3pClamp(uncachedPart, 0, 1),
      cached: t3pClamp(cachedPart, 0, 1),
      output: t3pClamp(outputPart, 0, 1),
    },
    slices: {
      uncached: { tokens: uncachedTokens, pct: Math.round(t3pClamp(uncachedPart * 100, 0, 100)) },
      cached: { tokens: cachedSliceTokens, pct: Math.round(t3pClamp(cachedPart * 100, 0, 100)) },
      output: { tokens: outputSliceTokens, pct: Math.round(t3pClamp(outputPart * 100, 0, 100)) },
    },
  };
}

function t3pInterpolateSnippet(template, info) {
  const src = String(template || "");
  const m = info && typeof info === "object" ? info : {};
  const map = {
    model: m.model || "current model",
    context_pct: m.pctRounded !== null && m.pctRounded !== undefined ? m.pctRounded + "%" : "—",
    used_tokens: t3pFmtTok(m.usedTokens),
    max_tokens: t3pFmtTok(m.maxTokens),
    tokens_to_compact: t3pFmtTok(m.tokensToCompact),
  };
  return src.replace(/\{(model|context_pct|used_tokens|max_tokens|tokens_to_compact)\}/g, (_, k) => map[k]);
}

function t3pCreateWaterSim(columns = T3P_DEFAULT_COLUMNS) {
  const count = Math.max(8, Math.min(48, Math.floor(columns)));
  const heights = new Float32Array(count);
  const velocities = new Float32Array(count);
  const lDeltas = new Float32Array(count);
  const rDeltas = new Float32Array(count);

  // Tuned 120Hz shallow-water constants (stable under fixed sub-stepping).
  const waveTension = 42.0;
  const waveDamping = 2.65;
  const waveSpread = 16.0;
  const tiltOmega = 5.4;
  const tiltZeta = 0.28;

  let level = 0;
  let targetLevel = 0;
  let tiltAngle = 0; // radians, positive tilts right side downward
  let tiltVel = 0;
  let wetLeft = 0; // 0..0.24 peak wet film above resting meniscus
  let wetRight = 0;
  let pendantProgress = 0; // 0..1 hanging teardrop under the glass cap
  let dropCooldown = 0.35;
  let squeeze = 0;
  let compactPhase = 0;
  let prevCompacting = false;
  let quietTime = 0;
  let clock = 0;
  let backPhase = 0;
  let accumulator = 0;

  const bubbles = [];
  const droplets = [];
  let rngState = 1337;

  const rand = () => {
    rngState = (Math.imul(rngState, 1664525) + 1013904223) >>> 0;
    return rngState / 4294967296;
  };

  function splash(index, force) {
    const f = t3pClamp(Number(force) || 0, -4.5, 4.5);
    const idx = Math.max(0, Math.min(count - 1, Math.round(index)));
    velocities[idx] += f;
    if (idx > 0) velocities[idx - 1] += f * 0.52;
    if (idx < count - 1) velocities[idx + 1] += f * 0.52;
    quietTime = 0;
  }

  function slosh(impulse) {
    const imp = t3pClamp(Number(impulse) || 0, -1.6, 1.6);
    tiltVel += imp * 1.15;
    splash(imp >= 0 ? count - 2 : 1, Math.abs(imp) * 1.2);
    splash(imp >= 0 ? 1 : count - 2, -Math.abs(imp) * 0.9);
    quietTime = 0;
  }

  function stir(normX, velX) {
    const vx = t3pClamp(Number(velX) || 0, -1.6, 1.6);
    const idx = t3pClamp(normX, 0, 1) * (count - 1);
    const mag = Math.max(0.08, Math.abs(vx));
    const sign = vx >= 0 ? 1 : -1;
    splash(idx, -sign * mag * 0.95);
    const lead = Math.min(count - 1, Math.max(0, Math.round(idx + sign * 2)));
    splash(lead, sign * mag * 0.55);
    tiltVel += vx * 0.35;
    quietTime = 0;
  }

  function spawnBubbles(normX, n, boost) {
    const total = Math.max(1, Math.min(5, Math.floor(n || 1)));
    for (let i = 0; i < total; i += 1) {
      if (bubbles.length >= T3P_MAX_BUBBLES) bubbles.shift();
      bubbles.push({
        x: t3pClamp((normX ?? 0.5) + (rand() - 0.5) * 0.24, 0.14, 0.86),
        y: t3pClamp(1 - level + 0.08 + rand() * Math.max(0.06, level * 0.72), 0.15, 0.96),
        r: 0.022 + rand() * (boost ? 0.044 : 0.032),
        vy: (0.28 + rand() * 0.34) * (boost ? 1.45 : 1),
        wobble: rand() * Math.PI * 2,
        alpha: 0.42 + rand() * 0.42,
      });
    }
    quietTime = 0;
  }

  function poke(normX, strength = 0.75) {
    const nx = t3pClamp(Number(normX) || 0.5, 0.08, 0.92);
    const center = nx * (count - 1);
    const width = Math.max(2.2, count * 0.2);
    const s = t3pClamp(Number(strength) || 0.75, 0.15, 1.5);
    for (let i = 0; i < count; i += 1) {
      const d = Math.abs(i - center);
      if (d <= width) {
        const bell = 0.5 * (1 + Math.cos((d / width) * Math.PI));
        velocities[i] += bell * 2.15 * s;
      }
    }
    tiltVel += (nx - 0.5) * 1.4 * s;
    spawnBubbles(nx, 3, true);
    quietTime = 0;
  }

  function emitDroplet(normX) {
    if (droplets.length >= T3P_MAX_DROPLETS) droplets.shift();
    droplets.push({ x: t3pClamp(normX ?? 0.5, 0.24, 0.76), y: 0.06, vy: 0.08 });
    quietTime = 0;
  }

  function setTargetLevel(nextLevel, opts) {
    const clamped = t3pClamp(Number(nextLevel) || 0, 0, 1);
    const delta = clamped - targetLevel;
    const isInitial = Boolean(opts?.initial);
    targetLevel = clamped;
    if (isInitial) {
      level = clamped;
      return;
    }
    if (Math.abs(delta) >= 0.006) {
      const strength = t3pClamp(Math.abs(delta) * 2.6, 0.22, 1.25);
      slosh((rand() > 0.5 ? 1 : -1) * strength * 0.55);
      if (delta > 0.012 && !opts?.reducedMotion) emitDroplet(0.35 + rand() * 0.3);
      quietTime = 0;
    }
  }

  function subStep(dt, working, compacting, sens) {
    clock += dt;
    backPhase += dt * (working || compacting ? 2.8 : 1.1);

    // Smooth approach to target level & compacting squeeze.
    const levelDiff = targetLevel - level;
    level += levelDiff * Math.min(1, dt * 8.5);
    const targetSqueeze = compacting ? 1 : 0;
    squeeze += (targetSqueeze - squeeze) * Math.min(1, dt * 7.5);
    if (compacting) compactPhase += dt * 4.5;

    // Pendulum tilt spring inertia.
    const tiltAcc = -tiltOmega * tiltOmega * tiltAngle - 2 * tiltZeta * tiltOmega * tiltVel;
    tiltVel += tiltAcc * dt;
    tiltAngle = t3pClamp(tiltAngle + tiltVel * dt, -0.22, 0.22);

    // Gentle living swell while agent is working.
    if (working && targetLevel > 0.02) {
      const waveIdx = Math.floor(((Math.sin(clock * 2.1) + 1) * 0.5) * (count - 1));
      velocities[waveIdx] += Math.sin(clock * 3.7) * 0.65 * sens * dt * 8;
    }

    // 1D shallow-water spring-damper integration.
    for (let i = 0; i < count; i += 1) {
      const acc = -waveTension * heights[i] - waveDamping * velocities[i];
      velocities[i] += acc * dt;
      heights[i] = t3pClamp(heights[i] + velocities[i] * dt, -0.24, 0.24);
    }

    for (let pass = 0; pass < 2; pass += 1) {
      for (let i = 0; i < count; i += 1) {
        if (i > 0) {
          lDeltas[i] = waveSpread * (heights[i] - heights[i - 1]) * dt;
          velocities[i - 1] += lDeltas[i];
        }
        if (i < count - 1) {
          rDeltas[i] = waveSpread * (heights[i] - heights[i + 1]) * dt;
          velocities[i + 1] += rDeltas[i];
        }
      }
      for (let i = 0; i < count; i += 1) {
        if (i > 0) heights[i - 1] += lDeltas[i] * 0.35;
        if (i < count - 1) heights[i + 1] += rDeltas[i] * 0.35;
      }
    }

    // Wet-wall film trails peak at left/right glass wall excursion & slowly drain.
    const leftExc = Math.max(0, -heights[0] + Math.sin(tiltAngle) * 0.28);
    const rightExc = Math.max(0, -heights[count - 1] - Math.sin(tiltAngle) * 0.28);
    wetLeft = Math.max(Math.max(0, wetLeft - dt * 0.085), t3pClamp(leftExc, 0, 0.2));
    wetRight = Math.max(Math.max(0, wetRight - dt * 0.085), t3pClamp(rightExc, 0, 0.2));

    // Hanging pendant ceiling teardrop detaches periodically while working/compacting.
    if ((working || compacting) && level < 0.84) {
      if (dropCooldown > 0) {
        dropCooldown -= dt;
      } else {
        pendantProgress += dt * (compacting ? 1.55 : 0.72);
        if (pendantProgress >= 1) {
          pendantProgress = 0;
          dropCooldown = compacting ? 0.55 : 1.5 + rand() * 0.8;
          emitDroplet(0.46 + rand() * 0.08);
        }
      }
    } else {
      pendantProgress = Math.max(0, pendantProgress - dt * 2.2);
    }

    // Update falling droplets under gravity; splash & spawn 2 bubbles on impact.
    for (let i = droplets.length - 1; i >= 0; i -= 1) {
      const d = droplets[i];
      d.vy += 2.6 * dt;
      d.y += d.vy * dt;
      const surfaceY = 1 - level;
      if (d.y >= surfaceY) {
        splash(d.x * (count - 1), 1.35 * sens);
        spawnBubbles(d.x, 2, compacting);
        droplets.splice(i, 1);
      }
    }

    // Rising micro-bubbles during working or compacting.
    if ((working || compacting) && level > 0.08 && bubbles.length < T3P_MAX_BUBBLES) {
      const rate = compacting ? 5.2 : 1.9;
      if (rand() < rate * dt) {
        bubbles.push({
          x: 0.16 + rand() * 0.68,
          y: 0.94,
          r: 0.02 + rand() * 0.036,
          vy: (0.26 + rand() * 0.3) * (compacting ? 1.55 : 1),
          wobble: rand() * Math.PI * 2,
          alpha: 0.38 + rand() * 0.44,
        });
      }
    }

    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      b.y -= b.vy * dt;
      b.wobble += dt * 5.2;
      b.x = t3pClamp(b.x + Math.sin(b.wobble) * 0.045 * dt, 0.12, 0.88);
      if (b.y <= 1 - level + 0.02) {
        splash(b.x * (count - 1), -0.25 * sens);
        bubbles.splice(i, 1);
      }
    }
  }

  function step(dtRaw, opts) {
    const dt = t3pClamp(Number(dtRaw) || 0.016, 0.002, 0.05);
    const reduced = Boolean(opts?.reducedMotion);
    const working = Boolean(opts?.working);
    const compacting = Boolean(opts?.compacting);
    const sens = opts?.sensitivity === "soft" ? 0.55 : opts?.sensitivity === "static" ? 0 : 1;

    if (compacting && !prevCompacting) {
      slosh(0.95 * sens);
      quietTime = 0;
    } else if (!compacting && prevCompacting) {
      splash(count * 0.28, 1.9 * sens);
      splash(count * 0.72, 1.9 * sens);
      quietTime = 0;
    }
    prevCompacting = compacting;

    if (reduced || sens === 0) {
      heights.fill(0);
      velocities.fill(0);
      bubbles.length = 0;
      droplets.length = 0;
      pendantProgress = 0;
      tiltAngle = 0;
      tiltVel = 0;
      wetLeft = 0;
      wetRight = 0;
      level = targetLevel;
      squeeze = compacting ? 1 : 0;
      accumulator = 0;
      quietTime += dt;
      return;
    }

    accumulator += dt;
    let steps = 0;
    while (accumulator >= T3P_FIXED_DT && steps < T3P_MAX_SUBSTEPS) {
      subStep(T3P_FIXED_DT, working, compacting, sens);
      accumulator -= T3P_FIXED_DT;
      steps += 1;
    }
    if (steps >= T3P_MAX_SUBSTEPS) accumulator = 0;

    let energy =
      Math.abs(targetLevel - level) +
      Math.abs((compacting ? 1 : 0) - squeeze) +
      Math.abs(tiltAngle) +
      Math.abs(tiltVel) * 0.2 +
      wetLeft +
      wetRight +
      pendantProgress;
    for (let i = 0; i < count; i += 1) {
      energy += Math.abs(heights[i]) + Math.abs(velocities[i]) * 0.1;
    }
    if (energy < 0.008 && bubbles.length === 0 && droplets.length === 0 && !working && !compacting) {
      quietTime += dt;
    } else if (energy >= 0.008) {
      quietTime = 0;
    }
  }

  function isSettled() {
    return quietTime >= 1.6;
  }

  function getState() {
    return {
      columns: count,
      level,
      targetLevel,
      tiltAngle,
      tiltVel,
      wetLeft,
      wetRight,
      pendantProgress,
      squeeze,
      compactPhase,
      backPhase,
      heights,
      velocities,
      bubbles,
      droplets,
      quietTime,
      clock,
    };
  }

  return { splash, slosh, stir, poke, emitDroplet, spawnBubbles, setTargetLevel, step, isSettled, getState };
}

function t3pTruncateVault(vault, maxEntries = 12) {
  if (!vault || typeof vault !== "object") return {};
  const entries = Object.entries(vault).filter(([, v]) => v && typeof v.text === "string" && v.text.trim().length > 0);
  entries.sort((a, b) => (Number(b[1].at) || 0) - (Number(a[1].at) || 0));
  return Object.fromEntries(entries.slice(0, maxEntries));
}

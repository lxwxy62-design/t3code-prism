// T3 Prism v0.22.4 — Fixed-timestep 120Hz hydrodynamics, 4-layer rate-quality & cache-break telemetry,
// DB/stream telemetry hydration, passive host limits normalizer, persistent caches & Draft Vault v2.
// Clean-room MIT implementation. Loaded before shader.js, enhance.js, vial.js, toolbox.js, and web.js in strict mode.
// Zero browser globals required so Node unit tests can evaluate this file directly via node:vm.

const T3P_DEFAULT_COLUMNS = 24;
const T3P_FIXED_DT = 1 / 120;
const T3P_MAX_SUBSTEPS = 8;
const T3P_MAX_BUBBLES = 10;
const T3P_MAX_DROPLETS = 5;

function t3pNormClientWs(raw) {
  let s = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
  while (s.length > 1 && s.endsWith("/") && !/^[A-Za-z]:\/$/.test(s)) s = s.slice(0, -1);
  if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
  return s;
}

function t3pHashStr16(str) {
  const s = String(str || "");
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b1 >>> 0;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, "0") + h2.toString(16).padStart(8, "0");
}

function t3pBuildHomeScopeTag(projectId, workspaceRoot = "", projectKey = "") {
  const pid = String(projectId || "").trim().slice(0, 128);
  if (!pid) return "all";
  const fullKey = t3pNormClientWs(workspaceRoot) || String(projectKey || "").trim().toLowerCase();
  const compact = fullKey.length <= 128 ? fullKey : `${fullKey.slice(0, 64)}~${t3pHashStr16(fullKey)}`;
  return `project:${pid}::${compact}`;
}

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
    id: "l2-dispatch",
    category: "multi",
    budgetTok: 500,
    titleZh: "L2/L3 派单卡",
    titleEn: "L2/L3 Dispatch",
    descZh: "结构化多 Agent 委派模板（目标/路径行号/边界/验收/待解项）",
    descEn: "Structured multi-agent handoff card (Goal/Paths/Bounds/Verify/Open)",
    bodyZh:
      "【派单目标】一句话说明要交付的结果（当前参考 {model} · {context_pct}）\n【涉及路径】file:line 范围，禁止改动无关文件\n【边界限制】禁止破坏现有行为/严禁泄密/保留已确认样式\n【验收标准】静态检查 + 实机测试命令与预期结果\n【已知结论】直接复用的事实，不要重复全仓搜索\n【待解项】完成后只回改动摘要、验证证据与阻塞",
    bodyEn:
      "[Goal] One-line deliverable ({model} · {context_pct})\n[Paths] Exact file:line targets; leave unrelated files untouched\n[Boundaries] Keep existing behavior intact; zero secret leaks\n[Acceptance] Static checks + live tests and expected output\n[Known Facts] Reuse verified facts without re-scanning\n[Open] Return only diff summary, proof paths, and blockers",
    builtin: true,
  },
  {
    id: "codex-audit",
    category: "multi",
    budgetTok: 300,
    titleZh: "Codex 清 P0/P1",
    titleEn: "P0/P1 Audit",
    descZh: "只读审阅改动，按 file:line 清零 P0/P1 隐患与越界修改",
    descEn: "Read-only diff review focused on P0/P1 defects by file:line",
    bodyZh:
      "请仅做只读审阅（不要直接改文件）：针对本轮改动清查 P0/P1 问题（空值、竞态、异常吞没、安全边界、性能退化、越界修改）。按 file:line 输出：严重度 / 证据 / 最小修复建议；无问题请直接写通过。",
    bodyEn:
      "Perform a read-only audit (do not edit files) of the current changes for P0/P1 issues (nulls, races, swallowed errors, security bounds, regressions, scope drift). Report by file:line: severity / evidence / minimal fix; otherwise state pass.",
    builtin: true,
  },
  {
    id: "root-cause",
    category: "debug",
    budgetTok: 500,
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
    budgetTok: 300,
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
    budgetTok: 200,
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

function t3pParsePositiveTokens(v) {
  const n = t3pFinite(v);
  return n !== null && n > 0 ? n : null;
}

function t3pClamp(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function t3pFmtTok(n) {
  const num = t3pFinite(n);
  if (num === null || num < 0) return "—";
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(num >= 100_000_000_000 ? 0 : num >= 10_000_000_000 ? 1 : 2) + "B";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(num >= 10_000_000 ? 0 : 1) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(num >= 100_000 ? 0 : 1) + "K";
  return String(Math.round(num));
}

function t3pFmtSignedTok(n) {
  const num = t3pFinite(n);
  if (num === null) return "—";
  if (num === 0) return "0";
  const sign = num > 0 ? "+" : "-";
  return sign + t3pFmtTok(Math.abs(num));
}

function t3pFmtPct(n) {
  const num = t3pFinite(n);
  if (num === null) return "—";
  return Math.round(t3pClamp(num, 0, 100)) + "%";
}

function t3pFormatScaleTick(tokens) {
  const num = t3pFinite(tokens);
  if (num === null || num <= 0) return "";
  if (num >= 1_000_000) {
    const m = num / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (num >= 10_000) {
    return `${Math.round(num / 1000)}k`;
  }
  if (num >= 1_000) {
    const k = Math.round(num / 100) / 10;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(Math.round(num));
}

function t3pFmtRate(tps, bare = false) {
  const num = t3pFinite(tps);
  if (num === null || num <= 0) return "—";
  const val = num.toFixed(1);
  return bare ? val : val + " t/s";
}

function t3pFmtSec(sec) {
  const num = t3pFinite(sec);
  if (num === null || num < 0) return "—";
  if (num >= 60) {
    const mins = Math.floor(num / 60);
    const rem = Math.round(num % 60);
    return rem === 60 ? `${mins + 1}m0s` : `${mins}m${rem}s`;
  }
  return num < 10 ? num.toFixed(2) + "s" : num.toFixed(1) + "s";
}

function t3pMedian(vals) {
  if (!vals.length) return 0;
  const sorted = [...vals].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
}

function t3pClassifyRate(rate, genSec, ttftSec, priorRates) {
  if (!Number.isFinite(rate) || rate <= 0) return "invalid";
  if (genSec < 1.0 && ttftSec !== null && ttftSec >= 2.0 && ttftSec / Math.max(0.05, genSec) >= 20) {
    return "short-tool-window";
  }
  if (rate > 2500) return "short-burst";
  if (genSec < 1.0 && rate > 800) return "short-burst";
  if (genSec < 0.5 && ttftSec !== null && genSec < (ttftSec + genSec) * 0.1) return "short-burst";
  if (Array.isArray(priorRates) && priorRates.length >= 5) {
    const med = t3pMedian(priorRates);
    const absDevs = priorRates.map((v) => Math.abs(v - med));
    const mad = t3pMedian(absDevs);
    const limit = Math.max(8 * med, med + 12 * mad);
    if (med > 0 && rate > limit) return "outlier";
  }
  return "ok";
}

function t3pWeightedTps(turns) {
  if (!Array.isArray(turns) || !turns.length) return null;
  let totalOut = 0;
  let totalSec = 0;
  for (const t of turns) {
    if (t && Number.isFinite(t.outTokens) && t.outTokens > 0 && Number.isFinite(t.genSec) && t.genSec > 0) {
      totalOut += t.outTokens;
      totalSec += t.genSec;
    }
  }
  if (totalSec <= 0 || totalOut <= 0) return null;
  return Number((totalOut / totalSec).toFixed(1));
}

function t3pInferModelMaxTokens(model) {
  const s = String(model || "").trim().toLowerCase();
  if (!s) return null;
  if (/gemini|neon|helium|antigravity|hydrogen|carbon/.test(s)) return 1_000_000;
  if (/claude|sonnet|opus|haiku/.test(s)) return 200_000;
  if (/gpt-?6|astra/.test(s)) return 490_200;
  if (/gpt-?5|codex|\bo3\b|\bo4\b|o3-|o4-/.test(s)) return 272_000;
  if (/gpt-?4|\bo1\b|o1-/.test(s)) return 128_000;
  if (/deepseek|qwen|kimi|moonshot|glm|zhipu|minimax/.test(s)) return 128_000;
  return null;
}

function t3pCarrierKey(driver, model) {
  const m = String(model || "").toLowerCase();
  const d = String(driver || "").toLowerCase();
  // Model-first resolution so e.g. Claude running inside Antigravity stays Claude Orange.
  if (/claude|sonnet|opus|haiku/.test(m)) return "claude";
  if (/deepseek|qwen|kimi|moonshot|glm|zhipu|minimax/.test(m)) return "dsh";
  if (/codex|gpt-|gpt\d|astra|\bo[134]\b/.test(m)) return "codex";
  if (/gemini|neon|helium|hydrogen|carbon|antigravity/.test(m)) return "antigravity";
  if (/claude|anthropic/.test(d)) return "claude";
  if (/dsh|opencode|workbuddy|\bacp\b/.test(d)) return "dsh";
  if (/codex|openai/.test(d)) return "codex";
  if (/antigravity|\bagy\b|gemini|google/.test(d)) return "antigravity";
  return "other";
}

function t3pResolveCarrierTone(accentPref, driver, model) {
  const pref = String(accentPref || "auto").toLowerCase();
  if (["cobalt", "platinum", "amber", "indigo", "iris", "mono"].includes(pref)) return pref;
  const key = t3pCarrierKey(driver, model);
  if (key === "dsh") return "cobalt";
  if (key === "claude") return "amber";
  if (key === "codex") return "platinum";
  if (key === "antigravity") return "iris";
  return "cobalt";
}

function t3pTrackRoute(prevRoute, driver, model, nowMs) {
  const d = String(driver || "").trim();
  const m = String(model || "").trim();
  const now = t3pFinite(nowMs) !== null ? nowMs : Date.now();
  if (!d && !m) return prevRoute || null;
  const label = m || d;
  if (!prevRoute || (!prevRoute.initialModel && !prevRoute.initialDriver)) {
    return {
      initialDriver: d,
      initialModel: m,
      currentDriver: d,
      currentModel: m,
      switched: false,
      switchCount: 0,
      lastSwitch: null,
    };
  }
  const prevLabel = prevRoute.currentModel || prevRoute.currentDriver;
  const changed = (m && prevRoute.currentModel && m !== prevRoute.currentModel) ||
    (d && prevRoute.currentDriver && d !== prevRoute.currentDriver);
  if (!changed) {
    if ((!prevRoute.currentModel && m) || (!prevRoute.currentDriver && d)) {
      return {
        ...prevRoute,
        currentDriver: d || prevRoute.currentDriver,
        currentModel: m || prevRoute.currentModel,
      };
    }
    return prevRoute;
  }
  return {
    ...prevRoute,
    currentDriver: d || prevRoute.currentDriver,
    currentModel: m || prevRoute.currentModel,
    switched: true,
    switchCount: (Number(prevRoute.switchCount) || 0) + 1,
    lastSwitch: { from: prevLabel, to: label, at: now },
  };
}

function t3pCreateSpeedTracker() {
  const byThread = new Map();

  function getOrInit(key) {
    if (!byThread.has(key)) {
      byThread.set(key, {
        wasWorking: false,
        turnStartMs: 0,
        startOut: 0,
        lastOut: 0,
        startUsed: 0,
        lastUsed: 0,
        ttftSec: null,
        latestTps: null,
        validTurns: [],
        rateWarning: null,
        filteredCount: 0,
        lastTurnSec: null,
        cacheSamples: [],
        latestCacheHitPct: null,
        prevCache: null,
        latestBreak: null,
        breakCount: 0,
        healthyCacheStreak: 0,
        savedTokens: 0,
        latestSavedTokens: null,
        uncachedRecompute: null,
        cacheTotalInput: 0,
        cacheTotalCached: 0,
        rounds: 0,
        lastModel: "",
        lastHydratedOrdinal: 0,
        lastTtftOrdinal: 0,
        lastTtftPrecision: 0,
        liveTtftAt: 0,
        liveTurnStartMs: 0,
        streamActiveTurn: false,
        liveTurnRecorded: false,
        telemetrySource: "none",
        liveTurnBaseOrdinal: 0,
      });
    }
    return byThread.get(key);
  }

  function applyCacheSample(s, inTok, cachedTok, modelStr, now) {
    if (modelStr) {
      if (s.lastModel && s.lastModel !== modelStr) {
        s.latestBreak = null;
        s.prevCache = null;
        s.healthyCacheStreak = 0;
      }
      s.lastModel = modelStr;
    }
    if (inTok === null || inTok <= 0 || cachedTok === null || cachedTok < 0) return false;
    const clampedCached = Math.min(cachedTok, inTok);
    const isDistinct =
      !s.prevCache || s.prevCache.input !== Math.round(inTok) || s.prevCache.cached !== Math.round(clampedCached);
    if (!isDistinct) return false;
    const hit = Math.round(t3pClamp((clampedCached / inTok) * 100, 0, 100));
    if (s.prevCache) {
      const bigDrop =
        s.prevCache.hitPct >= 50 &&
        hit <= s.prevCache.hitPct - 25 &&
        clampedCached < s.prevCache.cached * 0.9;
      const coldWipe = s.prevCache.cached >= 20000 && clampedCached === 0;
      if (bigDrop || coldWipe) {
        s.breakCount += 1;
        s.healthyCacheStreak = 0;
        s.latestBreak = {
          fromPct: s.prevCache.hitPct,
          toPct: hit,
          lostTokens: Math.max(0, Math.round(s.prevCache.cached - clampedCached)),
          severity: hit < 45 ? 2 : 1,
          at: now,
        };
      } else if (hit >= 75) {
        s.healthyCacheStreak += 1;
        s.latestBreak = null;
      } else if (hit >= 65) {
        s.healthyCacheStreak += 1;
        if (s.healthyCacheStreak >= 2) s.latestBreak = null;
      } else {
        s.healthyCacheStreak = 0;
      }
    } else if (hit >= 75) {
      s.latestBreak = null;
    }
    s.prevCache = { input: Math.round(inTok), cached: Math.round(clampedCached), hitPct: hit };
    s.latestCacheHitPct = hit;
    s.savedTokens += Math.round(clampedCached);
    s.latestSavedTokens = Math.round(clampedCached);
    s.cacheTotalInput += Math.round(inTok);
    s.cacheTotalCached += Math.round(clampedCached);
    s.uncachedRecompute = Math.max(0, Math.round(inTok - clampedCached));
    s.cacheSamples.push(hit);
    if (s.cacheSamples.length > 24) s.cacheSamples.shift();
    return true;
  }

  function observe({ threadKey, working, context, model, nowMs }) {
    const key = threadKey || "__global__";
    const s = getOrInit(key);
    const now = t3pFinite(nowMs) !== null ? nowMs : Date.now();
    const isWork = Boolean(working);
    const modelStr = typeof model === "string" ? model.trim() : "";
    const outTok = t3pFinite(context?.outputTokens);
    const usedTok = t3pFinite(context?.usedTokens);
    const inTok = t3pFinite(context?.inputTokens);
    const cachedTok = t3pFinite(context?.cachedInputTokens);

    // Cache hit tracking & Cache Break detection on distinct input/cached updates.
    if (applyCacheSample(s, inTok, cachedTok, modelStr, now) && s.telemetrySource === "none") {
      s.telemetrySource = "host";
    }

    if (isWork && !s.wasWorking) {
      s.turnStartMs = now;
      s.liveTurnStartMs = now;
      s.liveTurnBaseOrdinal = Math.max(s.lastHydratedOrdinal, s.lastTtftOrdinal);
      s.startOut = outTok !== null ? outTok : 0;
      s.lastOut = s.startOut;
      s.startUsed = usedTok !== null ? usedTok : 0;
      s.lastUsed = s.startUsed;
      s.ttftSec = null;
      s.liveTtftAt = 0;
      s.rateWarning = null;
      s.streamActiveTurn = true;
      s.liveTurnRecorded = false;
    }

    if (isWork && s.turnStartMs > 0) {
      const elapsedSec = (now - s.turnStartMs) / 1000;
      const dOut = outTok !== null ? outTok - s.startOut : 0;
      const dUsed = usedTok !== null ? usedTok - s.startUsed : 0;
      const growth = dOut > 0 ? dOut : dUsed > 0 ? dUsed : 0;
      if (growth > 0 && s.ttftSec === null && elapsedSec >= 0.05) {
        if ((dOut > 0 && elapsedSec <= 60) || (dOut <= 0 && elapsedSec <= 30)) {
          s.ttftSec = Number(t3pClamp(elapsedSec, 0.05, 60).toFixed(2));
          s.liveTtftAt = now;
        }
      }
      if (dOut >= 1 && elapsedSec >= 0.15) {
        const genSec = Math.max(0.25, elapsedSec - (s.ttftSec !== null ? Math.min(s.ttftSec, elapsedSec * 0.85) : 0));
        const rate = dOut / genSec;
        const cls = t3pClassifyRate(rate, genSec, s.ttftSec, s.validTurns.map((t) => t.tps));
        if (cls === "ok") {
          s.latestTps = Number(rate.toFixed(1));
          s.rateWarning = null;
          s.telemetrySource = "host";
        } else {
          s.rateWarning = cls;
        }
      }
      if (outTok !== null) s.lastOut = outTok;
      if (usedTok !== null) s.lastUsed = usedTok;
    }

    if (!isWork && s.wasWorking && s.turnStartMs > 0) {
      const elapsedSec = (now - s.turnStartMs) / 1000;
      const dOut = outTok !== null ? outTok - s.startOut : s.lastOut - s.startOut;
      if (elapsedSec >= 0.15) {
        s.lastTurnSec = Number(t3pClamp(elapsedSec, 0.05, 600).toFixed(2));
        if (dOut >= 1) {
          const genSec = Math.max(0.15, elapsedSec - (s.ttftSec !== null ? Math.min(s.ttftSec, elapsedSec * 0.85) : 0));
          const finalRate = dOut / genSec;
          const prior = s.validTurns.map((t) => t.tps);
          const cls = t3pClassifyRate(finalRate, genSec, s.ttftSec, prior);
          if (cls === "ok") {
            const rounded = Number(finalRate.toFixed(1));
            s.latestTps = rounded;
            s.rateWarning = null;
            s.liveTurnRecorded = true;
            s.telemetrySource = "host";
            s.validTurns.push({ tps: rounded, outTokens: Math.round(dOut), genSec, ttftSec: s.ttftSec, at: now, source: "host" });
            if (s.validTurns.length > 20) s.validTurns.shift();
          } else {
            s.rateWarning = cls;
            s.filteredCount += 1;
          }
        }
        s.rounds += 1;
      }
      s.turnStartMs = 0;
      s.streamActiveTurn = false;
    }

    s.wasWorking = isWork;
    return getStats(key);
  }

  function observeStream({ threadKey, ttftSec, estTokens, activeStreamSec, final, nowMs }) {
    const key = threadKey || "__global__";
    const s = getOrInit(key);
    // Only fill in when live host outputTokens did not already report a delta on this turn.
    if (s.lastOut > s.startOut) return getStats(key);
    const now = t3pFinite(nowMs) !== null ? nowMs : Date.now();
    const ttft = t3pFinite(ttftSec);
    if (ttft !== null && ttft >= 0.05 && ttft <= 60 && s.ttftSec === null) {
      s.ttftSec = Number(ttft.toFixed(2));
      s.liveTtftAt = now;
    }
    const toks = t3pFinite(estTokens);
    const genSec = t3pFinite(activeStreamSec);
    if (toks !== null && toks >= 15 && genSec !== null && genSec >= 0.4) {
      const rate = toks / genSec;
      const cls = t3pClassifyRate(rate, genSec, s.ttftSec, s.validTurns.map((t) => t.tps));
      if (cls === "ok") {
        const rounded = Number(rate.toFixed(1));
        s.latestTps = rounded;
        s.rateWarning = null;
        if (s.telemetrySource === "none") s.telemetrySource = "stream";
        if (final) {
          s.validTurns.push({
            tps: rounded,
            outTokens: Math.round(toks),
            genSec: Number(genSec.toFixed(2)),
            ttftSec: s.ttftSec,
            at: now,
            source: "stream",
          });
          if (s.validTurns.length > 20) s.validTurns.shift();
          if (!s.liveTurnRecorded && !s.wasWorking) s.rounds += 1;
          s.liveTurnRecorded = true;
          s.telemetrySource = "stream";
        }
      } else {
        s.rateWarning = cls;
        if (final) s.filteredCount += 1;
      }
    }
    return getStats(key);
  }

  function hydrateFromTelemetry(threadKey, telemetry) {
    const key = threadKey || "__global__";
    const s = getOrInit(key);
    if (!telemetry || !telemetry.ok || !Array.isArray(telemetry.turns)) return getStats(key);
    const ordered = [...telemetry.turns]
      .filter((t) => {
        if (!t || t3pFinite(t.ordinal) === null) return false;
        const dbPrec = t3pFinite(t.ttftPrecision) !== null ? t.ttftPrecision : (t.ttftSource === "model" ? 2 : t.ttftSource === "msg" ? 1 : 2);
        return t.ordinal > s.lastHydratedOrdinal || t.ordinal > s.lastTtftOrdinal || (t.ordinal === s.lastTtftOrdinal && dbPrec > s.lastTtftPrecision);
      })
      .sort((a, b) => a.ordinal - b.ordinal);
    let maxOrd = s.lastHydratedOrdinal;
    let validDbTurns = 0;

    for (const t of ordered) {
      const isNewTurn = t.ordinal > s.lastHydratedOrdinal;
      if (t.ordinal > maxOrd) maxOrd = t.ordinal;
      const rawTs = t3pFinite(t.completedAtMs);
      const hasTs = rawTs !== null;
      const ts = hasTs ? rawTs : Date.now();
      const modelStr = typeof t.model === "string" ? t.model.trim() : "";
      if (isNewTurn && t3pFinite(t.inputTokens) !== null && t.inputTokens > 0 && t3pFinite(t.cachedInputTokens) !== null) {
        if (applyCacheSample(s, t.inputTokens, t.cachedInputTokens, modelStr, ts) && s.telemetrySource === "none") {
          s.telemetrySource = "db";
        }
      }
      const dbTps = t3pFinite(t.tps);
      const dbOut = t3pFinite(t.outTokens);
      const dbGen = t3pFinite(t.genSec);
      const dbTtft = t3pFinite(t.ttftSec);
      const dbPrec = t3pFinite(t.ttftPrecision) !== null ? t.ttftPrecision : (t.ttftSource === "model" ? 2 : t.ttftSource === "msg" ? 1 : 2);
      const prevTailAt = s.validTurns.length ? s.validTurns[s.validTurns.length - 1]?.at || 0 : 0;
      const ordStrictlyAfterLiveBase = s.liveTurnBaseOrdinal <= 0 || t.ordinal > s.liveTurnBaseOrdinal;
      const matchesOrAfterLiveTurn =
        s.liveTtftAt === 0
          ? true
          : !hasTs || !ordStrictlyAfterLiveBase
          ? false
          : s.liveTurnStartMs > 0
          ? rawTs >= s.liveTurnStartMs
          : rawTs >= s.liveTtftAt;
      const isBetterSameOrd = t.ordinal === s.lastTtftOrdinal && dbPrec > s.lastTtftPrecision;
      if (
        (t.ordinal > s.lastTtftOrdinal || isBetterSameOrd) &&
        dbTtft !== null &&
        dbTtft >= 0.05 &&
        dbTtft <= 30 &&
        !s.streamActiveTurn &&
        (s.ttftSec === null || matchesOrAfterLiveTurn)
      ) {
        s.ttftSec = Number(dbTtft.toFixed(2));
        s.lastTtftOrdinal = t.ordinal;
        s.lastTtftPrecision = dbPrec;
        if (s.liveTurnBaseOrdinal > 0 && t.ordinal > s.liveTurnBaseOrdinal) {
          s.liveTurnBaseOrdinal = 0;
        }
      }
      if (isNewTurn && dbTps !== null && dbTps > 0 && dbOut !== null && dbOut > 0 && dbGen !== null && dbGen >= 0.4) {
        const cls = t3pClassifyRate(dbTps, dbGen, dbTtft, s.validTurns.map((v) => v.tps));
        if (cls === "ok") {
          const dupLive = s.validTurns.some(
            (v) => v && v.source !== "db" && t3pFinite(v.at) !== null && Math.abs(v.at - ts) < 15000
          );
          if (!dupLive) {
            const rounded = Number(dbTps.toFixed(1));
            s.validTurns.push({
              tps: rounded,
              outTokens: Math.round(dbOut),
              genSec: Number(dbGen.toFixed(2)),
              ttftSec: dbTtft,
              at: ts,
              source: "db",
            });
            if (s.validTurns.length > 20) s.validTurns.shift();
            if (s.latestTps === null || ts >= prevTailAt) {
              s.latestTps = rounded;
            }
            if (s.telemetrySource === "none") s.telemetrySource = "db";
          }
          validDbTurns += 1;
        }
      }
    }
    s.lastHydratedOrdinal = maxOrd;
    if (validDbTurns > s.rounds) s.rounds = validDbTurns;
    return getStats(key);
  }

  function exportCache() {
    const out = {};
    for (const [k, s] of byThread.entries()) {
      const updatedAt = s.validTurns.length
        ? s.validTurns[s.validTurns.length - 1].at || Date.now()
        : s.latestBreak?.at || 0;
      if (
        s.latestTps === null &&
        s.ttftSec === null &&
        s.latestCacheHitPct === null &&
        s.savedTokens <= 0 &&
        s.lastHydratedOrdinal <= 0
      ) {
        continue;
      }
      out[k] = {
        ttftSec: s.ttftSec,
        latestTps: s.latestTps,
        validTurns: s.validTurns.slice(-8),
        cacheSamples: s.cacheSamples.slice(-16),
        latestCacheHitPct: s.latestCacheHitPct,
        savedTokens: Math.round(s.savedTokens || 0),
        cacheTotalInput: Math.round(s.cacheTotalInput || 0),
        cacheTotalCached: Math.round(s.cacheTotalCached || 0),
        rounds: Math.round(s.rounds || 0),
        lastHydratedOrdinal: Math.round(s.lastHydratedOrdinal || 0),
        lastCacheSample: s.prevCache ? { input: s.prevCache.input, cached: s.prevCache.cached, hitPct: s.prevCache.hitPct } : null,
        telemetrySource: s.telemetrySource || "none",
        updatedAt: updatedAt || Date.now(),
      };
    }
    return t3pTrimSpeedCache(out, 20);
  }

  function importCache(savedCache) {
    const clean = t3pTrimSpeedCache(savedCache, 20);
    for (const [k, row] of Object.entries(clean)) {
      const s = getOrInit(k);
      if (s.ttftSec === null && t3pFinite(row.ttftSec) !== null) s.ttftSec = row.ttftSec;
      if (s.latestTps === null && t3pFinite(row.latestTps) !== null) s.latestTps = row.latestTps;
      if (!s.validTurns.length && Array.isArray(row.validTurns)) s.validTurns = row.validTurns.slice(-8);
      if (!s.cacheSamples.length && Array.isArray(row.cacheSamples)) s.cacheSamples = row.cacheSamples.slice(-16);
      if (s.latestCacheHitPct === null && t3pFinite(row.latestCacheHitPct) !== null) {
        s.latestCacheHitPct = row.latestCacheHitPct;
      }
      if (s.savedTokens === 0 && t3pFinite(row.savedTokens) !== null) s.savedTokens = row.savedTokens;
      if (s.cacheTotalInput === 0 && t3pFinite(row.cacheTotalInput) !== null && row.cacheTotalInput > 0) {
        s.cacheTotalInput = Math.round(row.cacheTotalInput);
      }
      if (s.cacheTotalCached === 0 && t3pFinite(row.cacheTotalCached) !== null && row.cacheTotalCached >= 0) {
        s.cacheTotalCached = Math.round(row.cacheTotalCached);
      }
      if (s.rounds === 0 && t3pFinite(row.rounds) !== null) s.rounds = row.rounds;
      if (s.lastHydratedOrdinal === 0 && t3pFinite(row.lastHydratedOrdinal) !== null) {
        s.lastHydratedOrdinal = row.lastHydratedOrdinal;
      }
      if (!s.prevCache && row.lastCacheSample && t3pFinite(row.lastCacheSample.input) !== null && t3pFinite(row.lastCacheSample.cached) !== null) {
        s.prevCache = {
          input: Math.round(row.lastCacheSample.input),
          cached: Math.round(row.lastCacheSample.cached),
          hitPct: t3pFinite(row.lastCacheSample.hitPct) ?? 0,
        };
      }
      if (s.telemetrySource === "none" && typeof row.telemetrySource === "string") {
        s.telemetrySource = row.telemetrySource;
      }
    }
  }

  function getStats(threadKey) {
    const s = byThread.get(threadKey || "__global__");
    if (!s) {
      return {
        ttftSec: null,
        ttftTier: "none",
        latestTps: null,
        windowTps: null,
        sessionTps: null,
        avgTps: null,
        rateWarning: null,
        filteredCount: 0,
        lastTurnSec: null,
        latestCacheHitPct: null,
        avgCacheHitPct: null,
        latestBreak: null,
        breakCount: 0,
        savedTokens: 0,
        latestSavedTokens: null,
        uncachedRecompute: null,
        rounds: 0,
        telemetrySource: "none",
      };
    }
    const windowTps = t3pWeightedTps(s.validTurns.slice(-5)) ?? s.latestTps;
    const sessionTps = t3pWeightedTps(s.validTurns) ?? s.latestTps;
    const avgCacheHitPct =
      s.cacheTotalInput > 0
        ? Math.round(t3pClamp((s.cacheTotalCached / s.cacheTotalInput) * 100, 0, 100))
        : s.cacheSamples.length
        ? Math.round(s.cacheSamples.reduce((a, b) => a + b, 0) / s.cacheSamples.length)
        : s.latestCacheHitPct;
    const ttftTier =
      s.ttftSec === null ? "none" : s.ttftSec < 1.0 ? "fast" : s.ttftSec <= 3.0 ? "mid" : "slow";
    return {
      ttftSec: s.ttftSec,
      ttftTier,
      latestTps: s.latestTps,
      windowTps,
      sessionTps,
      avgTps: sessionTps,
      rateWarning: s.rateWarning,
      filteredCount: s.filteredCount,
      lastTurnSec: s.lastTurnSec,
      latestCacheHitPct: s.latestCacheHitPct,
      avgCacheHitPct,
      latestBreak: s.latestBreak,
      breakCount: s.breakCount,
      savedTokens: s.savedTokens,
      latestSavedTokens: s.latestSavedTokens,
      uncachedRecompute: s.uncachedRecompute,
      rounds: s.rounds,
      telemetrySource: s.telemetrySource || "none",
    };
  }

  return { observe, observeStream, hydrateFromTelemetry, exportCache, importCache, getStats };
}

function t3pTrimHistoryCache(cache, maxThreads = 20, maxPoints = 40) {
  if (!cache || typeof cache !== "object" || Array.isArray(cache)) return {};
  const entries = [];
  for (const [k, rawList] of Object.entries(cache)) {
    if (!k || !Array.isArray(rawList)) continue;
    const clean = [];
    for (const pt of rawList) {
      const tok = t3pFinite(pt?.tokens);
      if (tok === null || tok < 0) continue;
      const at = t3pFinite(pt?.at) !== null ? Math.round(pt.at) : 0;
      const item = { tokens: Math.round(tok), at };
      if (pt?.compacted) item.compacted = true;
      if (pt?.isError) item.isError = true;
      clean.push(item);
    }
    if (!clean.length) continue;
    const sliced = clean.slice(-maxPoints);
    const newestAt = sliced[sliced.length - 1].at || 0;
    entries.push([k, sliced, newestAt]);
  }
  entries.sort((a, b) => b[2] - a[2]);
  return Object.fromEntries(entries.slice(0, maxThreads).map(([k, list]) => [k, list]));
}

function t3pMergeHistoryPoints(existing, incoming, maxPoints = 40) {
  const combined = [];
  for (const list of [existing, incoming]) {
    if (!Array.isArray(list)) continue;
    for (const pt of list) {
      const tok = t3pFinite(pt?.tokens);
      if (tok === null || tok < 0) continue;
      const item = { tokens: Math.round(tok), at: t3pFinite(pt?.at) !== null ? Math.round(pt.at) : 0 };
      if (pt?.compacted) item.compacted = true;
      if (pt?.isError) item.isError = true;
      combined.push(item);
    }
  }
  combined.sort((a, b) => a.at - b.at);
  const out = [];
  for (const pt of combined) {
    const tail = out.length ? out[out.length - 1] : null;
    if (tail && Math.abs(tail.tokens - pt.tokens) < 1) {
      if (pt.compacted) tail.compacted = true;
      if (pt.at > tail.at) tail.at = pt.at;
      continue;
    }
    if (tail && tail.at > 0 && pt.at > 0 && Math.abs(pt.at - tail.at) < 1000 && Math.abs(tail.tokens - pt.tokens) < 8) {
      continue;
    }
    out.push(pt);
  }
  return out.slice(-maxPoints);
}

function t3pTrimSpeedCache(cache, maxThreads = 20) {
  if (!cache || typeof cache !== "object" || Array.isArray(cache)) return {};
  const entries = [];
  for (const [k, row] of Object.entries(cache)) {
    if (!k || !row || typeof row !== "object") continue;
    const validTurns = Array.isArray(row.validTurns)
      ? row.validTurns
          .filter((t) => t && t3pFinite(t.tps) !== null && t.tps > 0 && t3pFinite(t.outTokens) !== null && t.outTokens > 0 && t3pFinite(t.genSec) !== null && t.genSec > 0)
          .slice(-8)
          .map((t) => ({
            tps: Number(t.tps.toFixed(1)),
            outTokens: Math.round(t.outTokens),
            genSec: Number(t.genSec.toFixed(2)),
            ttftSec: t3pFinite(t.ttftSec) !== null ? Number(t.ttftSec.toFixed(2)) : null,
            at: t3pFinite(t.at) !== null ? Math.round(t.at) : 0,
            source: typeof t.source === "string" ? t.source.slice(0, 12) : "db",
          }))
      : [];
    const cacheSamples = Array.isArray(row.cacheSamples)
      ? row.cacheSamples.filter((n) => t3pFinite(n) !== null).map((n) => Math.round(t3pClamp(n, 0, 100))).slice(-16)
      : [];
    const cleaned = {
      ttftSec: t3pFinite(row.ttftSec) !== null ? Number(row.ttftSec.toFixed(2)) : null,
      latestTps: t3pFinite(row.latestTps) !== null && row.latestTps > 0 ? Number(row.latestTps.toFixed(1)) : null,
      validTurns,
      cacheSamples,
      latestCacheHitPct: t3pFinite(row.latestCacheHitPct) !== null ? Math.round(t3pClamp(row.latestCacheHitPct, 0, 100)) : null,
      savedTokens: t3pFinite(row.savedTokens) !== null && row.savedTokens >= 0 ? Math.round(row.savedTokens) : 0,
      cacheTotalInput: t3pFinite(row.cacheTotalInput) !== null && row.cacheTotalInput >= 0 ? Math.round(row.cacheTotalInput) : 0,
      cacheTotalCached: t3pFinite(row.cacheTotalCached) !== null && row.cacheTotalCached >= 0 ? Math.round(row.cacheTotalCached) : 0,
      rounds: t3pFinite(row.rounds) !== null && row.rounds >= 0 ? Math.round(row.rounds) : 0,
      lastHydratedOrdinal: t3pFinite(row.lastHydratedOrdinal) !== null && row.lastHydratedOrdinal >= 0 ? Math.round(row.lastHydratedOrdinal) : 0,
      lastCacheSample:
        row.lastCacheSample &&
        t3pFinite(row.lastCacheSample.input) !== null &&
        t3pFinite(row.lastCacheSample.cached) !== null
          ? {
              input: Math.round(row.lastCacheSample.input),
              cached: Math.round(row.lastCacheSample.cached),
              hitPct: t3pFinite(row.lastCacheSample.hitPct) !== null ? Math.round(t3pClamp(row.lastCacheSample.hitPct, 0, 100)) : 0,
            }
          : null,
      telemetrySource: typeof row.telemetrySource === "string" ? row.telemetrySource.slice(0, 12) : "none",
      updatedAt: t3pFinite(row.updatedAt) !== null ? Math.round(row.updatedAt) : 0,
    };
    entries.push([k, cleaned, cleaned.updatedAt]);
  }
  entries.sort((a, b) => b[2] - a[2]);
  return Object.fromEntries(entries.slice(0, maxThreads).map(([k, val]) => [k, val]));
}

function t3pRecordHistoryPoint(prevHistory, prevCompactions, opts) {
  const hist = Array.isArray(prevHistory) ? prevHistory : [];
  const comps = Array.isArray(prevCompactions) ? prevCompactions : [];
  const used = t3pFinite(opts?.usedTokens);
  if (used === null || used < 0) {
    return { history: hist, compactions: comps, changed: false, compacted: false };
  }
  const rounded = Math.round(used);
  const now = t3pFinite(opts?.nowMs) !== null ? opts.nowMs : Date.now();
  const tail = hist.length ? hist[hist.length - 1] : null;
  if (tail && Math.abs(tail.tokens - rounded) < 1) {
    return { history: hist, compactions: comps, changed: false, compacted: false };
  }
  // Reject noisy trailing error-turn bloat so growth baseline stays accurate.
  if (opts?.error && tail && rounded > tail.tokens) {
    return { history: hist, compactions: comps, changed: false, compacted: false };
  }
  const pendingBase = t3pFinite(opts?.pendingCompactBase);
  const refBase = pendingBase !== null && pendingBase > 0 ? pendingBase : tail ? tail.tokens : null;
  // Require real non-zero drop or explicit compaction signal so transient 95K->0 glitches never log fake savings.
  const hasCompactEvidence = Boolean(opts?.wasCompacting || opts?.pendingCompactDrop);
  const bigDrop = tail && tail.tokens >= 20000 && (rounded > 0 || hasCompactEvidence) && rounded <= tail.tokens * 0.65;
  const finishDrop = Boolean(opts?.wasCompacting && !opts?.compacting && tail && rounded < tail.tokens * 0.85);
  const delayedDrop = Boolean(opts?.pendingCompactDrop && refBase !== null && rounded < refBase * 0.85);
  const compacted = Boolean(bigDrop || finishDrop || delayedDrop);
  const nextPoint = compacted ? { tokens: rounded, at: now, compacted: true } : { tokens: rounded, at: now };
  const nextHistory = [...hist, nextPoint].slice(-40);
  let nextComps = comps;
  if (compacted && (tail || delayedDrop)) {
    const beforeTok = delayedDrop && refBase !== null ? refBase : tail ? tail.tokens : rounded;
    if (beforeTok > 0) {
      const savedTokens = Math.max(0, Math.round(beforeTok - rounded));
      const savedPct = Math.round((savedTokens / beforeTok) * 100);
      nextComps = [...comps, { before: beforeTok, after: rounded, savedTokens, savedPct, at: now }].slice(-8);
    }
  }
  return { history: nextHistory, compactions: nextComps, changed: true, compacted };
}

function t3pEstimateDraftTokens(text) {
  if (typeof text !== "string" || !text.length) return { draftChars: 0, draftEstTokens: 0 };
  const chars = text.length;
  const cjk = (text.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
  const nonCjk = Math.max(0, chars - cjk);
  const est = Math.ceil(cjk * 1.15 + nonCjk / 3.6);
  return { draftChars: chars, draftEstTokens: est };
}

function t3pComputeContextMetrics(context, history, draftText, opts) {
  const draft = t3pEstimateDraftTokens(draftText);
  const ctx = context && typeof context === "object" ? context : null;
  const telEarly = opts && opts.telemetry && typeof opts.telemetry === "object" ? opts.telemetry : null;
  const hostPositive = t3pParsePositiveTokens(ctx?.usedTokens);
  const hostZero = t3pFinite(ctx?.usedTokens) === 0 ? 0 : null;
  const dbUsedRaw = hostPositive === null ? t3pParsePositiveTokens(telEarly?.latestWindowUsedTokens) : null;
  const hasDbUsed = dbUsedRaw !== null;
  const estUsedRaw = hostPositive === null && !hasDbUsed ? t3pParsePositiveTokens(telEarly?.estimatedUsedTokens) : null;
  const isEstimatedUsage = Boolean(hostPositive === null && !hasDbUsed && estUsedRaw !== null);
  const used = hostPositive !== null ? hostPositive : hasDbUsed ? dbUsedRaw : isEstimatedUsage ? estUsedRaw : hostZero;
  const rawMax = t3pFinite(ctx?.maxTokens);
  const hasHostMax = rawMax !== null && rawMax > 0;
  const dbMaxRaw = !hasHostMax ? t3pFinite(telEarly?.latestWindowMaxTokens) : null;
  const hasDbMax = dbMaxRaw !== null && dbMaxRaw > 0;
  const inferredMax =
    !hasHostMax && !hasDbMax && used !== null && used > 0
      ? t3pInferModelMaxTokens(opts?.model || ctx?.model || telEarly?.latestModel) || (isEstimatedUsage ? 128000 : null)
      : null;
  const validMax = hasHostMax ? rawMax : hasDbMax ? dbMaxRaw : inferredMax;
  const isEstimatedMax = Boolean(!hasHostMax && !hasDbMax && inferredMax !== null);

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

  // Average positive turn growth starting from the latest compaction marker (ignoring error points).
  let avgTurnDelta = null;
  let estTurnsLeft = null;
  if (Array.isArray(history) && history.length >= 2) {
    let startIdx = 0;
    for (let i = history.length - 1; i >= 0; i -= 1) {
      if (history[i] && history[i].compacted) {
        startIdx = i;
        break;
      }
    }
    const clean = history.slice(startIdx).filter((h) => h && !h.isError && t3pFinite(h.tokens) !== null);
    const deltas = [];
    for (let i = 1; i < clean.length; i += 1) {
      const prev = clean[i - 1].tokens;
      const cur = clean[i].tokens;
      if (cur > prev) deltas.push(cur - prev);
    }
    if (deltas.length >= 1) {
      const sum = deltas.reduce((a, b) => a + b, 0);
      avgTurnDelta = Math.round(sum / deltas.length);
      if (avgTurnDelta > 0 && tokensToCompact !== null) {
        estTurnsLeft = Math.max(0, Math.floor(tokensToCompact / avgTurnDelta));
      }
    }
  }

  const rawGuardTh = opts && Object.prototype.hasOwnProperty.call(opts, "guardThreshold") ? opts.guardThreshold : 85;
  const guardOff = rawGuardTh === "off" || rawGuardTh === false || rawGuardTh === null;
  const thNum = guardOff ? null : t3pClamp(Number(rawGuardTh) || 85, 50, 99);
  const fill = pct !== null ? t3pClamp(pct / 100, 0, 1) : 0;
  const nearCompact = compactPct !== null && pct !== null && pct >= compactPct - 6;
  const shouldGuard = Boolean(
    !guardOff &&
      hasData &&
      pct !== null &&
      ((thNum !== null && pct >= thNum) || (compactPct !== null && pct >= compactPct - 2))
  );
  // Silent background auto-compact respects ONLY the user's explicit guardThreshold line (e.g. 90% never fires early at 83%).
  const autoCompactReached = Boolean(
    !guardOff && hasData && pct !== null && thNum !== null && pct >= thNum
  );

  let tone = "idle";
  if (hasData) {
    if (pct !== null && (pct >= 80 || nearCompact)) tone = "danger";
    else if (pct !== null && pct >= 60) tone = "warn";
    else tone = "cool";
  }

  const denom = validMax !== null ? validMax : used !== null && used > 0 ? used : 1;
  let uncachedTokens = 0;
  let cachedSliceTokens = 0;
  let outputSliceTokens = 0;
  let uncachedPart = 0;
  let cachedPart = 0;
  let outputPart = 0;
  let spectrumEstimated = false;
  const tel = opts && opts.telemetry && typeof opts.telemetry === "object" ? opts.telemetry : null;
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
    } else if (tel && t3pFinite(tel.latestCacheHitPct) !== null) {
      const hitClamped = t3pClamp(tel.latestCacheHitPct, 0, 100);
      const estOut = Math.min(
        Math.round(used * 0.25),
        Math.max(0, Math.round(Number(tel.latestSingleReplyOutTokens) || 0))
      );
      const inBudget = Math.max(0, used - estOut);
      const estCached = Math.round(inBudget * (hitClamped / 100));
      const estUncached = Math.max(0, inBudget - estCached);
      uncachedTokens = estUncached;
      cachedSliceTokens = estCached;
      outputSliceTokens = estOut;
      uncachedPart = estUncached / denom;
      cachedPart = estCached / denom;
      outputPart = estOut / denom;
      if (cacheHitPct === null) cacheHitPct = Math.round(hitClamped);
      spectrumEstimated = true;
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

  const pctExact = pct !== null ? t3pClamp(pct, 0, 100).toFixed(1) + "%" : "—";
  const critical = Boolean(
    hasData && pct !== null && (pct >= 85 || (compactPct !== null && pct >= compactPct - 2))
  );

  return {
    hasData,
    usedTokens: used !== null ? Math.round(used) : null,
    maxTokens: validMax !== null ? Math.round(validMax) : null,
    isEstimatedUsage,
    isEstimatedMax,
    pct,
    pctRounded: pct !== null ? Math.round(pct) : null,
    pctExact,
    pctWithDraft,
    fill,
    draftFill,
    critical,
    shouldGuard,
    autoCompactReached,
    guardThreshold: thNum,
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
    spectrumEstimated,
    tone,
    ratios: [t3pClamp(uncachedPart, 0, 1), t3pClamp(cachedPart, 0, 1), t3pClamp(outputPart, 0, 1)],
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

function t3pIsGuardDismissed(entry, metrics) {
  if (!entry) return false;
  if (entry === true) return true;
  if (typeof entry !== "object") return false;
  const curPct = metrics && t3pFinite(metrics.pct);
  const disPct = t3pFinite(entry.pct);
  if (curPct !== null && curPct >= 95 && disPct !== null && disPct < 95 && curPct - disPct >= 5) {
    return false;
  }
  return true;
}

function t3pPickAlternativeCarrier(carrierPulse, activeCarrier) {
  if (!carrierPulse || typeof carrierPulse !== "object") return null;
  const best = carrierPulse.bestAlternative;
  if (best && best.id && best.id !== activeCarrier && t3pFinite(best.remPct) !== null && best.remPct >= 50) {
    return best;
  }
  const carriers = carrierPulse.carriers && typeof carrierPulse.carriers === "object" ? carrierPulse.carriers : null;
  if (!carriers) return null;
  let picked = null;
  for (const [id, info] of Object.entries(carriers)) {
    if (id === activeCarrier || !info || t3pFinite(info.remPct) === null || info.remPct < 50) continue;
    if (!picked || info.remPct > picked.remPct) picked = { id, label: String(info.label || id), remPct: info.remPct };
  }
  return picked;
}

function t3pAdviseContext(metrics, speed, routeInfo, carrierPulse, activeCarrier, tr) {
  if (!metrics || !metrics.hasData) return null;
  const say = typeof tr === "function" ? tr : (zh) => zh;
  const activeInfo =
    carrierPulse && carrierPulse.carriers && activeCarrier ? carrierPulse.carriers[activeCarrier] : null;
  const alt = t3pPickAlternativeCarrier(carrierPulse, activeCarrier);

  if (metrics.shouldGuard && activeInfo && t3pFinite(activeInfo.remPct) !== null && activeInfo.remPct < 20 && alt) {
    return {
      level: "danger",
      dualRisk: true,
      text: say(
        `双风险：上下文将满且当前余量 ${activeInfo.remPct}%，建议优先切换至 ${alt.label}（余 ${alt.remPct}%）`,
        `Dual risk: context full & ${activeInfo.remPct}% left — switch to ${alt.label} (${alt.remPct}%)`
      ),
    };
  }
  if (metrics.shouldGuard) {
    return {
      level: "danger",
      text: metrics.tokensToCompact !== null && metrics.tokensToCompact > 0
        ? say(`逼近压缩线（约剩 ${t3pFmtTok(metrics.tokensToCompact)}），建议先备份并压缩`, `Near compact (${t3pFmtTok(metrics.tokensToCompact)} left) — back up & compact`)
        : say("已近上下文上限，建议先备份草稿再压缩", "Near context cap — back up draft and compact"),
    };
  }
  if (speed && speed.latestBreak) {
    const b = speed.latestBreak;
    return {
      level: "warn",
      text: say(
        `缓存断层 ${b.fromPct}%→${b.toPct}%（重算 +${t3pFmtTok(b.lostTokens)}）`,
        `Cache break ${b.fromPct}%→${b.toPct}% (recompute +${t3pFmtTok(b.lostTokens)})`
      ),
    };
  }
  if (routeInfo && routeInfo.switched && routeInfo.lastSwitch) {
    return {
      level: "warn",
      text: say(
        `会话内已切换引擎：${routeInfo.lastSwitch.from} → ${routeInfo.lastSwitch.to}`,
        `Engine switched mid-thread: ${routeInfo.lastSwitch.from} → ${routeInfo.lastSwitch.to}`
      ),
    };
  }
  if ((metrics.pct === null || metrics.pct >= 60) && metrics.estTurnsLeft !== null && metrics.estTurnsLeft === 0) {
    return {
      level: "warn",
      text: say("余量不足 1 轮，建议先压缩或精简输出", "<1 turn left at current pace — compact or keep tight"),
    };
  }
  if ((metrics.pct === null || metrics.pct >= 60) && metrics.estTurnsLeft !== null && metrics.estTurnsLeft <= 4) {
    return {
      level: "warn",
      text: say(`按当前增速约还可聊 ${metrics.estTurnsLeft} 轮，建议精简输出`, `~${metrics.estTurnsLeft} turns left at current pace — keep replies tight`),
    };
  }
  const hit = speed && t3pFinite(speed.latestCacheHitPct) !== null ? speed.latestCacheHitPct : metrics.cacheHitPct;
  if (hit !== null && hit >= 75 && metrics.pct !== null && metrics.pct < 65) {
    return {
      level: "ok",
      text: say(`缓存健康 ${hit}% · 余量充裕（${t3pFmtTok(metrics.remainingTokens)}）`, `Healthy cache ${hit}% · headroom ${t3pFmtTok(metrics.remainingTokens)}`),
    };
  }
  return {
    level: "info",
    text: metrics.remainingTokens !== null
      ? say(`运行平稳 · 剩余可用 ${t3pFmtTok(metrics.remainingTokens)} tokens`, `Steady · ${t3pFmtTok(metrics.remainingTokens)} tokens remaining`)
      : say("运行平稳 · 等待上限上报", "Steady · waiting for max window"),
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

  const waveTension = 42.0;
  const waveDamping = 2.65;
  const waveSpread = 16.0;
  const tiltOmega = 5.4;
  const tiltZeta = 0.28;

  let level = 0;
  let targetLevel = 0;
  let tiltAngle = 0;
  let tiltVel = 0;
  let wetLeft = 0;
  let wetRight = 0;
  let pendantProgress = 0;
  let dropCooldown = 0.35;
  let squeeze = 0;
  let compactPhase = 0;
  let prevCompacting = false;
  let rippleAge = 1.0;
  let rippleX = 0;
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

  function triggerRipple(normX) {
    rippleAge = 0;
    rippleX = t3pClamp((t3pClamp(Number(normX) || 0.5, 0.08, 0.92) - 0.5) * 1.8, -0.82, 0.82);
    quietTime = 0;
  }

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
    triggerRipple(nx);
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
      if (!opts?.reducedMotion) {
        triggerRipple(0.38 + rand() * 0.24);
        if (delta > 0.012) emitDroplet(0.35 + rand() * 0.3);
      }
      quietTime = 0;
    }
  }

  function subStep(dt, working, compacting, sens) {
    clock += dt;
    backPhase += dt * (working || compacting ? 2.8 : 1.1);
    if (rippleAge < 1.0) rippleAge = Math.min(1.0, rippleAge + dt * 1.45);

    const levelDiff = targetLevel - level;
    level += levelDiff * Math.min(1, dt * 8.5);
    const targetSqueeze = compacting ? 1 : 0;
    squeeze += (targetSqueeze - squeeze) * Math.min(1, dt * 7.5);
    if (compacting) compactPhase += dt * 4.5;

    const tiltAcc = -tiltOmega * tiltOmega * tiltAngle - 2 * tiltZeta * tiltOmega * tiltVel;
    tiltVel += tiltAcc * dt;
    tiltAngle = t3pClamp(tiltAngle + tiltVel * dt, -0.22, 0.22);

    if (working && targetLevel > 0.02) {
      const waveIdx = Math.floor(((Math.sin(clock * 2.1) + 1) * 0.5) * (count - 1));
      velocities[waveIdx] += Math.sin(clock * 3.7) * 0.65 * sens * dt * 8;
    }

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

    const leftExc = Math.max(0, -heights[0] + Math.sin(tiltAngle) * 0.28);
    const rightExc = Math.max(0, -heights[count - 1] - Math.sin(tiltAngle) * 0.28);
    wetLeft = Math.max(Math.max(0, wetLeft - dt * 0.085), t3pClamp(leftExc, 0, 0.2));
    wetRight = Math.max(Math.max(0, wetRight - dt * 0.085), t3pClamp(rightExc, 0, 0.2));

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

    for (let i = droplets.length - 1; i >= 0; i -= 1) {
      const d = droplets[i];
      d.vy += 2.6 * dt;
      d.y += d.vy * dt;
      const surfaceY = 1 - level;
      if (d.y >= surfaceY) {
        splash(d.x * (count - 1), 1.35 * sens);
        spawnBubbles(d.x, 2, compacting);
        triggerRipple(d.x);
        droplets.splice(i, 1);
      }
    }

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
      triggerRipple(0.5);
    } else if (!compacting && prevCompacting) {
      splash(count * 0.28, 1.9 * sens);
      splash(count * 0.72, 1.9 * sens);
      triggerRipple(0.5);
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
      rippleAge = 1.0;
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
      pendantProgress +
      (rippleAge < 0.99 ? 0.1 : 0);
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
      rippleAge,
      rippleX,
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

const T3P_VAULT_LIMIT = 5;

function t3pNormalizeVaultEntry(entry) {
  if (!entry || typeof entry !== "object") return null;
  const rawText = typeof entry.text === "string" ? entry.text : "";
  const rawAt = Number(entry.at) || 0;
  const rawVersions = Array.isArray(entry.versions) ? entry.versions : [];
  const versions = [];
  for (const v of rawVersions) {
    if (v && typeof v.text === "string" && v.text.trim()) {
      versions.push({ text: v.text.slice(0, 20000), at: Number(v.at) || rawAt });
    }
  }
  if (!versions.length && rawText.trim()) {
    versions.push({ text: rawText.slice(0, 20000), at: rawAt });
  }
  if (!versions.length) return null;
  const deduped = [];
  for (const v of versions) {
    if (!deduped.some((old) => old.text === v.text)) deduped.push(v);
    if (deduped.length >= 3) break;
  }
  return {
    text: deduped[0].text,
    model: String(entry.model || ""),
    at: deduped[0].at || rawAt,
    pinned: Boolean(entry.pinned),
    versions: deduped,
  };
}

function t3pTruncateVault(vault, maxEntries = T3P_VAULT_LIMIT) {
  if (!vault || typeof vault !== "object") return {};
  const entries = [];
  for (const [key, raw] of Object.entries(vault)) {
    const norm = t3pNormalizeVaultEntry(raw);
    if (norm) entries.push([key, norm]);
  }
  entries.sort((a, b) => {
    if (a[1].pinned !== b[1].pinned) return a[1].pinned ? -1 : 1;
    return (Number(b[1].at) || 0) - (Number(a[1].at) || 0);
  });
  return Object.fromEntries(entries.slice(0, Math.min(T3P_VAULT_LIMIT, Math.max(0, maxEntries))));
}

function t3pSaveVaultVersion(vault, key, text, model, maxEntries = T3P_VAULT_LIMIT) {
  const current = t3pTruncateVault(vault, maxEntries);
  const cleaned = String(text || "");
  if (!cleaned.trim() || cleaned.trim() === "/compact") return { vault: current, saved: false, reason: "empty" };
  if (cleaned.length > 20000) return { vault: current, saved: false, reason: "too-long" };
  const targetKey = key || "__global__";
  const prev = Object.hasOwn(current, targetKey) ? current[targetKey] : null;
  if (prev && prev.text === cleaned) return { vault: current, saved: false, reason: "unchanged" };

  // A new save must win ties, including multiple changes within the same millisecond.
  const now = Math.max(Date.now(), ...Object.values(current).map((v) => v.at + 1));
  const nextEntry = {
    text: cleaned,
    model: String(model || prev?.model || ""),
    at: now,
    pinned: !!prev?.pinned,
    versions: [{ text: cleaned, at: now }, ...(prev?.versions || []).filter((v) => v.text !== cleaned)].slice(0, 3),
  };
  const next = t3pTruncateVault({ ...current, [targetKey]: nextEntry }, maxEntries);
  if (!Object.hasOwn(next, targetKey)) return { vault: current, saved: false, reason: "full" };
  return { vault: next, saved: true };
}

function t3pToggleVaultPin(vault, key, maxEntries = T3P_VAULT_LIMIT) {
  if (!vault || !vault[key]) return t3pTruncateVault(vault, maxEntries);
  const prev = t3pNormalizeVaultEntry(vault[key]);
  if (!prev) return t3pTruncateVault(vault, maxEntries);
  return t3pTruncateVault({ ...vault, [key]: { ...prev, pinned: !prev.pinned } }, maxEntries);
}

function t3pFmtQuotaEta(diffMs, tr) {
  const say = typeof tr === "function" ? tr : (zh) => zh;
  const ms = t3pFinite(diffMs);
  if (ms === null) return "";
  if (ms <= 0) return say("即将刷新", "Soon");
  const totalMin = Math.max(1, Math.round(ms / 60000));
  if (totalMin >= 1440) {
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    return hours > 0 ? `${days}d${hours}h` : `${days}d`;
  }
  if (totalMin >= 60) {
    const hours = Math.floor(totalMin / 60);
    const mins = totalMin % 60;
    return mins > 0 ? `${hours}h${mins}m` : `${hours}h`;
  }
  return `${totalMin}m`;
}

function t3pClassifyLimitWindowKind(w) {
  const k = String(w?.kind || "").toLowerCase();
  const id = String(w?.id || "").toLowerCase();
  const lbl = String(w?.label || "").toLowerCase();
  const hay = `${k} ${id} ${lbl}`;
  if (/weekly|7\s*d|周|week/.test(hay)) return "weekly";
  if (/5\s*h|5\s*小时|five[_-]?hour|rolling|session|primary|hour/.test(hay)) return "5h";
  return "other";
}

function t3pSeverityOfWindow(remPct, pace) {
  if (remPct <= 15) return "low";
  if (remPct <= 35 || pace === "ahead") return "tight";
  if (remPct < 100) return "ok";
  return "idle";
}

function t3pWorstLimitSeverity(windows) {
  const rank = { idle: 0, ok: 1, tight: 2, low: 3 };
  let best = "idle";
  for (const w of windows) {
    const sev = w?.severity || "idle";
    if ((rank[sev] || 0) > (rank[best] || 0)) best = sev;
  }
  return best;
}

function t3pBuildLimitWindow(raw, nowMs) {
  const rawRem = t3pFinite(raw?.remainingPercent);
  const remPct =
    rawRem !== null
      ? Math.round(t3pClamp(rawRem, 0, 100))
      : t3pFinite(raw?.usedPercent) !== null
      ? Math.round(t3pClamp(100 - raw.usedPercent, 0, 100))
      : null;
  if (remPct === null) return null;

  const accounts = Array.isArray(raw?.accounts) ? raw.accounts : [];
  let chosenAcc = null;
  for (const a of accounts) {
    if (!a || a.zeroCap) continue;
    if (!chosenAcc) {
      chosenAcc = a;
      continue;
    }
    const ar = t3pFinite(a.remainingPercent);
    const cr = t3pFinite(chosenAcc.remainingPercent);
    if (ar !== null && (cr === null || ar < cr)) chosenAcc = a;
  }
  const rawExp = chosenAcc ? t3pFinite(chosenAcc.timeLeftPercent) : null;
  const expectedPct = rawExp !== null ? Math.round(t3pClamp(rawExp, 0, 100)) : null;

  let resetsAtMs = null;
  for (const a of accounts) {
    if (!a || typeof a.resetsAt !== "string") continue;
    const ms = Date.parse(a.resetsAt);
    if (Number.isFinite(ms) && ms > 0 && (resetsAtMs === null || ms < resetsAtMs)) resetsAtMs = ms;
  }
  if (resetsAtMs === null && typeof raw?.refill?.at === "string") {
    const rm = Date.parse(raw.refill.at);
    if (Number.isFinite(rm) && rm > 0) resetsAtMs = rm;
  }

  let pace = ["ahead", "on", "under"].includes(raw?.pace) ? raw.pace : null;
  if (!pace && expectedPct !== null) {
    pace = remPct <= expectedPct - 8 ? "ahead" : remPct >= expectedPct + 8 ? "under" : "on";
  }
  const kind = t3pClassifyLimitWindowKind(raw);
  const rawLabel = typeof raw?.label === "string" ? raw.label.trim() : "";
  const severity = t3pSeverityOfWindow(remPct, pace);
  return {
    id: String(raw?.id || (rawLabel ? `${kind}-${rawLabel}` : `${kind}-${remPct}`)),
    kind,
    customLabel: kind === "other" && rawLabel ? rawLabel : "",
    rawLabel,
    remPct,
    expectedPct,
    resetsAtMs,
    etaMs: resetsAtMs !== null ? resetsAtMs - nowMs : null,
    pace: pace || "on",
    severity,
  };
}

function t3pPickTwoPrimaryWindows(list) {
  const order = { "5h": 0, weekly: 1, other: 2 };
  return [...list]
    .sort((a, b) => (order[a.kind] ?? 2) - (order[b.kind] ?? 2))
    .slice(0, 2);
}

function t3pShortTabLabel(driver, name, is3p) {
  if (is3p) return "Claude";
  const d = String(driver || "").toLowerCase();
  const n = String(name || "").toLowerCase();
  if (/dsh|opencode|deepseek/.test(`${d} ${n}`)) return "DSH";
  if (d === "antigravity" || /antigravity|gemini/.test(n)) return "Gemini";
  if (d === "claude" || /claude|anthropic/.test(n)) return "Claude";
  if (d === "codex" || /codex|openai|gpt/.test(n)) return "Codex";
  return String(name || driver || "Quota").trim().slice(0, 10) || "Quota";
}

const T3P_AGY_3P_RE = /\b3p\b|3p[-_]|agy_3p_|claude|sonnet|opus|haiku|gpt/i;

function t3pNormalizeLimitGroups(limitsData, carrierPulse, nowMs) {
  const now = t3pFinite(nowMs) !== null ? nowMs : Date.now();
  const out = [];
  const rawGroups = limitsData && Array.isArray(limitsData.groups) ? limitsData.groups : [];

  for (const g of rawGroups) {
    if (!g || typeof g !== "object") continue;
    const driver = typeof g.driver === "string" ? g.driver.toLowerCase() : "";
    const gName = String(g.name || g.id || driver || "Quota").trim();
    const rawWins = Array.isArray(g.windows)
      ? g.windows.filter((w) => {
          if (!w || typeof w !== "object") return false;
          const hay = `${w.id || ""} ${w.label || ""}`;
          return w.kind !== "balance" && !/余额|balance|credit/i.test(hay);
        })
      : [];
    if (!rawWins.length) continue;

    if (driver === "antigravity") {
      const gemWins = [];
      const clWins = [];
      for (const w of rawWins) {
        const hay = `${w.id || ""} ${w.label || ""}`;
        const built = t3pBuildLimitWindow(w, now);
        if (!built) continue;
        if (T3P_AGY_3P_RE.test(hay)) clWins.push(built);
        else gemWins.push(built);
      }
      if (gemWins.length) {
        out.push({
          id: "antigravity:gemini",
          driver: "antigravity",
          poolKey: "gemini",
          rawName: gName,
          title: "Gemini",
          tabLabel: "Gemini",
          status: t3pWorstLimitSeverity(gemWins),
          windows: gemWins,
          source: "host",
        });
      }
      if (clWins.length) {
        out.push({
          id: "antigravity:claude",
          driver: "antigravity",
          poolKey: "claude",
          rawName: gName,
          title: "Claude",
          tabLabel: "Claude",
          status: t3pWorstLimitSeverity(clWins),
          windows: clWins,
          source: "host",
        });
      }
      continue;
    }

    const builtWins = rawWins.map((w) => t3pBuildLimitWindow(w, now)).filter(Boolean);
    if (!builtWins.length) continue;
    const tabLabel = t3pShortTabLabel(driver, gName, false);
    out.push({
      id: String(g.id || driver || tabLabel.toLowerCase()),
      driver,
      poolKey: String(tabLabel || g.id || "").toLowerCase(),
      rawName: gName,
      title: tabLabel,
      tabLabel,
      status: t3pWorstLimitSeverity(builtWins),
      windows: builtWins,
      source: "host",
    });
  }

  if (!out.length && carrierPulse && carrierPulse.carriers && typeof carrierPulse.carriers === "object") {
    for (const [key, info] of Object.entries(carrierPulse.carriers)) {
      const rem = t3pFinite(info?.remPct);
      if (rem === null) continue;
      const remPct = Math.round(t3pClamp(rem, 0, 100));
      const label = String(info?.label || key).trim();
      const sev = t3pSeverityOfWindow(remPct, "on");
      const tabLabel = t3pShortTabLabel(key, label, false);
      out.push({
        id: `pulse:${key}`,
        driver: String(key).toLowerCase(),
        poolKey: String(tabLabel || key || "").toLowerCase(),
        rawName: label,
        title: tabLabel,
        tabLabel,
        status: sev,
        windows: [
          {
            id: `pulse-win-${key}`,
            kind: "5h",
            customLabel: "",
            rawLabel: "5h",
            remPct,
            expectedPct: null,
            resetsAtMs: null,
            etaMs: null,
            pace: "on",
            severity: sev,
          },
        ],
        source: "pulse",
      });
    }
  }

  const winKeyOf = (w) => {
    const k = String(w && w.kind ? w.kind : "").trim().toLowerCase();
    if (k && k !== "other") return k;
    const idPart = String(w?.id || "").trim().toLowerCase();
    const lblPart = String(w?.rawLabel || w?.customLabel || "").trim().toLowerCase();
    if (idPart || lblPart) return `${idPart}\u0000${lblPart}`;
    return "other";
  };

  const dedupMap = new Map();
  for (const g of out) {
    const key = String(g.tabLabel || g.id || "").trim().toLowerCase();
    const curNative = Boolean(g.driver);
    let bucket = dedupMap.get(key);
    if (!bucket) {
      const winMap = new Map();
      for (const w of g.windows || []) {
        if (!w) continue;
        const wk = winKeyOf(w);
        if (!winMap.has(wk)) winMap.set(wk, { win: w, native: curNative });
      }
      dedupMap.set(key, { base: g, native: curNative, winMap });
      continue;
    }
    if (curNative && !bucket.native) {
      bucket.base = g;
      bucket.native = true;
    } else if (curNative === bucket.native && (g.windows || []).length > bucket.winMap.size) {
      bucket.base = g;
    }
    for (const w of g.windows || []) {
      if (!w) continue;
      const wk = winKeyOf(w);
      const prevWin = bucket.winMap.get(wk);
      if (!prevWin || (curNative && !prevWin.native)) {
        bucket.winMap.set(wk, { win: w, native: curNative });
      }
    }
  }
  const tabOrder = { gemini: 0, claude: 1, codex: 2, dsh: 3 };
  const merged = [...dedupMap.values()].map((bucket) => {
    const pickedWins = t3pPickTwoPrimaryWindows([...bucket.winMap.values()].map((e) => e.win));
    const seenWinIds = new Set();
    const mergedWins = pickedWins.map((w, idx) => {
      const baseId = String(w.id || w.kind || "win").trim();
      let uniqId = baseId;
      if (seenWinIds.has(uniqId)) {
        uniqId = `${baseId}:${idx}`;
        let n = 2;
        while (seenWinIds.has(uniqId)) {
          uniqId = `${baseId}:${idx}-${n}`;
          n += 1;
        }
      }
      seenWinIds.add(uniqId);
      return uniqId === w.id ? w : { ...w, id: uniqId };
    });
    return {
      ...bucket.base,
      windows: mergedWins,
      status: t3pWorstLimitSeverity(mergedWins),
    };
  });
  const sorted = merged
    .map((g, idx) => ({ g, idx, rank: tabOrder[String(g.tabLabel || "").toLowerCase()] ?? 9 }))
    .sort((a, b) => a.rank - b.rank || a.idx - b.idx)
    .map((item) => item.g);
  const usedIds = new Set();
  return sorted.map((g, idx) => {
    let nextId = String(g.id || "").trim() || `pool:${g.poolKey || idx}`;
    if (usedIds.has(nextId)) {
      const baseId = `${nextId}:${g.poolKey || idx}`;
      let cand = baseId;
      let n = 2;
      while (usedIds.has(cand)) {
        cand = `${baseId}-${n}`;
        n += 1;
      }
      nextId = cand;
    }
    usedIds.add(nextId);
    return nextId === g.id ? g : { ...g, id: nextId };
  });
}

function t3pPickActiveLimitGroup(groups, selectedId, driver, model, strict = false) {
  if (!Array.isArray(groups) || !groups.length) return null;
  if (selectedId) {
    const exact = groups.find((g) => g && g.id === selectedId);
    if (exact) return exact;
  }
  const d = String(driver || "").trim().toLowerCase();
  const m = String(model || "").toLowerCase();
  const ANTIGRAVITY_DRIVERS = new Set(["antigravity", "antigravity-acp", "gemini", "google-antigravity"]);
  const CODEX_DRIVERS = new Set(["codex", "openai", "codex-cli", "openai-codex"]);
  const CLAUDE_DRIVERS = new Set(["claude", "claude-code", "anthropic"]);
  const DSH_DRIVERS = new Set(["dsh", "dsh-acp", "deepseek", "opencode", "opencode-go"]);
  if (d) {
    if (ANTIGRAVITY_DRIVERS.has(d)) {
      const isAgy3pModel = T3P_AGY_3P_RE.test(m);
      const agCl = groups.find((g) => g && g.id === "antigravity:claude") || null;
      const agGem = groups.find((g) => g && g.id === "antigravity:gemini") || null;
      const agGeneric = groups.find((g) => g && g.driver === "antigravity" && g.id !== "antigravity:claude" && g.id !== "antigravity:gemini") || null;
      if (isAgy3pModel) {
        return agCl || agGeneric || (strict ? null : agGem || groups[0]) || null;
      }
      return agGem || agGeneric || (strict ? null : agCl || groups[0]) || null;
    }
    const exactProv = groups.find((g) => {
      if (!g) return false;
      const gd = String(g.driver || "").toLowerCase();
      const gid = String(g.id || "").toLowerCase();
      const gp = String(g.poolKey || "").toLowerCase();
      return gid === d || gd === d || gp === d;
    });
    if (exactProv && !/claude|sonnet|opus|haiku/.test(m)) return exactProv;
    if (CODEX_DRIVERS.has(d)) {
      const cx = groups.find((g) => g && (g.driver === "codex" || /codex/i.test(g.tabLabel)));
      return cx || (strict ? null : groups[0]);
    }
    if (CLAUDE_DRIVERS.has(d)) {
      const cl = groups.find((g) => g && (g.driver === "claude" || /claude/i.test(g.tabLabel)));
      return cl || (strict ? null : groups[0]);
    }
    if (DSH_DRIVERS.has(d)) {
      const dsh = groups.find((g) => g && /dsh|deepseek/i.test(`${g.driver} ${g.tabLabel}`));
      return dsh || (strict ? null : groups[0]);
    }
    if (exactProv) return exactProv;
    if (strict) return null;
  }
  if (/claude|sonnet|opus|haiku/.test(m)) {
    const agCl = groups.find((g) => g && g.id === "antigravity:claude");
    if (d.includes("antigravity") && agCl) return agCl;
    const cl = groups.find((g) => g && (g.driver === "claude" || /claude/i.test(g.tabLabel)));
    if (cl) return cl;
  }
  if (/gemini|neon|helium|hydrogen|carbon/.test(m) || d.includes("antigravity")) {
    const gem = groups.find((g) => g && (g.id === "antigravity:gemini" || g.driver === "antigravity"));
    if (gem) return gem;
  }
  if (/codex|gpt|astra|\bo[134]\b/.test(`${d} ${m}`)) {
    const cx = groups.find((g) => g && (g.driver === "codex" || /codex/i.test(g.tabLabel)));
    if (cx) return cx;
  }
  if (/dsh|deepseek/.test(`${d} ${m}`)) {
    const dsh = groups.find((g) => g && /dsh|deepseek/i.test(`${g.driver} ${g.tabLabel}`));
    if (dsh) return dsh;
  }
  return strict ? null : groups[0];
}

// ---------- Silent Background Auto-Compaction helpers (pure, zero side effects) ----------
function t3pIsCompactUnsupportedError(err) {
  const parts = [];
  const seen = new Set();
  const PRIMITIVE_KEYS = ["name", "_tag", "code", "type", "message", "reason", "detail", "title", "summary"];
  const NESTED_KEYS = ["error", "cause", "data", "details", "errors", "originalError", "inner"];
  const visit = (v, depth) => {
    if (!v || depth > 6) return;
    if (typeof v === "string") {
      parts.push(v);
      return;
    }
    if (typeof v !== "object") return;
    if (seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v)) {
      const lim = Math.min(v.length, 16);
      for (let i = 0; i < lim; i += 1) visit(v[i], depth + 1);
      return;
    }
    for (const k of PRIMITIVE_KEYS) {
      const val = v[k];
      if (val != null && typeof val !== "object" && typeof val !== "function") parts.push(String(val));
    }
    for (const k of NESTED_KEYS) {
      if (v[k] && typeof v[k] === "object") visit(v[k], depth + 1);
      else if (typeof v[k] === "string") parts.push(v[k]);
    }
  };
  visit(err, 0);
  const msg = parts.join(" ");
  return /ProviderCompactionUnsupportedError|does not support \/compact|unsupported compaction/i.test(msg);
}

function t3pResolveCompactionStrategy(opts = {}) {
  const driverRaw = String(opts.driver || "").trim().toLowerCase();
  const modelRaw = String(opts.model || "").trim().toLowerCase();
  const compactionCount = Math.max(0, Number(opts.compactionCount) || 0);
  const unsupported = Boolean(opts.unsupported);
  const preferHandoff = Boolean(opts.preferHandoff);
  const hasHostAutoCompact =
    Boolean(opts.hasHostAutoCompact) ||
    /^claude(?:[-_]?agent|[-_]?code)?$/i.test(driverRaw) ||
    driverRaw === "opencode" ||
    driverRaw === "opencode2" ||
    driverRaw === "pi" ||
    /(?:^|[-_/])(?:claude|sonnet|opus|haiku)\b/i.test(modelRaw);

  if (preferHandoff || unsupported || compactionCount >= 2) {
    return {
      track: "handoff",
      reason: preferHandoff
        ? "user-preferred"
        : unsupported
        ? "unsupported-native"
        : "compaction-decay-handoff",
      suggestHandoff: true,
      compactionCount,
    };
  }
  if (driverRaw === "codex") {
    return {
      track: "native-compact",
      reason: "codex-native",
      suggestHandoff: false,
      compactionCount,
    };
  }
  if (hasHostAutoCompact && driverRaw !== "antigravity" && driverRaw !== "acpregistry" && driverRaw !== "dsh-acp") {
    return {
      track: "host-precompute",
      reason: "host-auto-compact",
      suggestHandoff: false,
      compactionCount,
    };
  }
  return {
    track: "handoff",
    reason: "acp-lossless-handoff",
    suggestHandoff: true,
    compactionCount,
  };
}

// >>> PRISM_REDACT_BEGIN (auto-synced from context-engine.mjs — do not edit directly)
const _t3pRedactEngine = (() => {
const _CRED_KEY_STEM = "(?:[A-Za-z][A-Za-z0-9_-]{0,32}[_-])?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)";
const _CRED_ALL_KEYS = `(?:${_CRED_KEY_STEM}|(?:proxy[_-])?authorization|(?:set[_-])?cookie|x[_-]api[_-]key|x[_-]auth[_-]token|x[_-]access[_-]token)`;
const _CRED_STRUCT_KEYS = `(?:${_CRED_ALL_KEYS}|(?:[A-Za-z][A-Za-z0-9_-]{0,32}[_-])?credentials?)`;
const _CRED_PROSE_KEYS = "(?:secret[ \\t]+access[ \\t]+key|access[ \\t]+key(?:[ \\t]+id)?|api[ \\t]+(?:key|token|secret)|access[ \\t]+token|refresh[ \\t]+token|auth[ \\t]+token|session[ \\t]+token|bearer[ \\t]+token|client[ \\t]+secret|private[ \\t]+key|secret[ \\t]+key)";
const _CRED_KV_KEYS = `(?:${_CRED_ALL_KEYS}|${_CRED_PROSE_KEYS})`;
const _CRED_KV_STRUCT_KEYS = `(?:${_CRED_STRUCT_KEYS}|${_CRED_PROSE_KEYS})`;
const _CRED_OBJ_KEY_ONLY_RE = new RegExp(`^${_CRED_KV_STRUCT_KEYS}$`, "i");
const _CRED_PWSH_FLAG_RE = /^-(?:(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|credential(?:s)?|bearer)$/i;
const _CRED_PWSH_FLAG_EQ_RE = /^(-(?:(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|credential(?:s)?|bearer)[:=])([\s\S]+)$/i;
const REDACT_AUTH_URI_USER_RE = /(\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\/\s:@"'`<>]+:)([^\/\s@"'`<>]+)(@)/gi;
const REDACT_AUTH_URI_ANON_RE = /(\b[a-z][a-z0-9+.-]{1,15}:\/\/:)([^\/\s@"'`<>]+)(@)/gi;
const REDACT_ENV_RE = new RegExp(String.raw`((?:\\[nrt]|\b)${_CRED_KEY_STEM}[ \t]*=[ \t]*)(?:("(?:\\[\s\S]|[^"\\\r\n]){1,}")|('(?:\\[\s\S]|[^'\\\r\n]){1,}')|([^\s"',;\x60}{\[\]\\]{3,}))`, "gi");
const _CLI_LONG_AUTH_RE = /^--(?:(?:[a-z0-9_-]*-)?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|user|proxy-user|auth|bearer|credentials)$/i;
const _CLI_LONG_AUTH_EQ_RE = /^(--(?:(?:[a-z0-9_-]*-)?(?:secret[_-]?access[_-]?key|access[_-]?key(?:[_-]?id)?|api[_-]?key|access[_-]?token|refresh[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key|password|passwd|pwd|token|secret)|user|proxy-user|auth|bearer|credentials|basic)=)([\s\S]+)$/i;
const _CLI_SHORT_U_RE = /^(-[a-tv-zA-TV-Z0-9]*[uU])(=)?([\s\S]*)$/;
const _ENV_PREFIX_RE = /^[A-Za-z_][A-Za-z0-9_]*=/;
const _CRED_KEY_ONLY_RE = new RegExp(`^${_CRED_KEY_STEM}$`, "i");
const _SHELL_WRAPPER_CMDS = new Set(["env", "sudo", "command", "nohup", "time", "exec", "timeout", "nice"]);
const _SHELL_LAUNCHERS = new Set(["powershell", "pwsh", "cmd", "bash", "sh", "zsh", "dash", "ksh", "ash"]);
const _NET_AUTH_CLIENTS = new Set(["curl", "wget", "httpie", "http", "https", "aria2c", "lftp", "ftp", "sftp", "psql", "mysql", "mariadb", "smbclient"]);
const _NON_AUTH_SHORT_U_CMDS = new Set(["git", "python", "python3", "py", "sort", "uniq", "grep", "rg", "findstr", "sed", "awk", "tee", "touch", "ls", "cp", "mv", "rm", "diff", "comm", "paste", "cut", "env", "printenv"]);

function _cliBaseCmd(tok) {
  const s = _unquoteShellWord(tok, false).trim();
  const parts = s.split(/[\\/]/);
  return (parts[parts.length - 1] || "").replace(/\.(?:exe|cmd|bat)$/i, "").toLowerCase();
}

function _stripTokQuotes(tok, inJsonStr) {
  const s = String(tok || "");
  if (inJsonStr && s.startsWith('\\"') && s.endsWith('\\"') && s.length >= 4) {
    let closedEarly = false;
    for (let i = 2; i < s.length - 2; i += 1) {
      if (s[i] === "\\" && s[i + 1] === '"') { closedEarly = true; break; }
      if (s[i] === "\\" && i + 1 < s.length - 2) i += 1;
    }
    if (!closedEarly) return { inner: s.slice(2, -2), quote: '\\"' };
  }
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    const q = s[0];
    if (s.length >= 2) {
      let closedEarly = false;
      for (let i = 1; i < s.length - 1; i += 1) {
        if (q === '"' && s[i] === "\\" && i + 1 < s.length - 1) { i += 1; continue; }
        if (s[i] === q) { closedEarly = true; break; }
      }
      if (!closedEarly) return { inner: s.slice(1, -1), quote: q };
    }
  }
  return { inner: s, quote: "" };
}

function _unquoteShellWord(tok, inJsonStr) {
  const s = String(tok || "");
  if (!s) return "";
  let out = "";
  let quote = "";
  let escDq = false;
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (escDq) {
      if (ch === "\\" && s[i + 1] === '"') { escDq = false; i += 1; continue; }
      if (ch === "\\" && i + 1 < s.length) { out += s[i + 1]; i += 1; continue; }
      out += ch;
      continue;
    }
    if (quote === "'") {
      if (ch === "'") { quote = ""; continue; }
      out += ch;
      continue;
    }
    if (quote === '"') {
      if (ch === '"') { quote = ""; continue; }
      if (ch === "\\" && i + 1 < s.length && (s[i + 1] === '"' || s[i + 1] === "\\" || s[i + 1] === "$" || s[i + 1] === "`")) {
        out += s[i + 1];
        i += 1;
        continue;
      }
      out += ch;
      continue;
    }
    if (inJsonStr && ch === "\\" && s[i + 1] === '"') { escDq = true; i += 1; continue; }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "\\" && i + 1 < s.length && !inJsonStr) { out += s[i + 1]; i += 1; continue; }
    out += ch;
  }
  return out;
}

function _unescapeDoubleQuotedShell(s) {
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "\\" && i + 1 < s.length && (s[i + 1] === "\\" || s[i + 1] === '"')) {
      out += s[i + 1];
      i += 1;
    } else {
      out += s[i];
    }
  }
  return out;
}

function _escapeDoubleQuotedShell(s) {
  return String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

function _wrapperOptionTakesArg(wrapperCmd, unqTok) {
  if (!wrapperCmd || !unqTok || !unqTok.startsWith("-") || unqTok === "--") return false;
  if (wrapperCmd === "sudo") return /^-[ABEHikKnPSVv]*[ugCDhprtTU]$/.test(unqTok) || /^--(?:user|group|chdir|host|prompt|role|type|command-timeout|other-user)$/i.test(unqTok);
  if (wrapperCmd === "env") return /^-[iv0]*[uCS]$/.test(unqTok) || /^--(?:unset|chdir|split-string)$/i.test(unqTok);
  if (wrapperCmd === "nice") return unqTok === "-n" || /^--adjustment$/i.test(unqTok);
  if (wrapperCmd === "timeout") return /^-[pv]*[ks]$/.test(unqTok) || /^--(?:kill-after|signal)$/i.test(unqTok);
  if (wrapperCmd === "time") return /^-p*[fo]$/.test(unqTok) || /^--(?:format|output)$/i.test(unqTok);
  if (wrapperCmd === "exec") return /^-[cl]*a$/.test(unqTok);
  return false;
}

function _isShellLauncherBodyFlag(cmdHead, unqTok) {
  if (!_SHELL_LAUNCHERS.has(cmdHead) || !unqTok) return false;
  if (cmdHead === "powershell" || cmdHead === "pwsh") return /^-(?:c|cmd|command)$/i.test(unqTok);
  if (cmdHead === "cmd") return /^\/[cksd]$/i.test(unqTok);
  return /^-[a-zA-Z]*c[a-zA-Z]*$/.test(unqTok);
}

function _isBenignCliVal(inner, isShortU) {
  if (!inner || inner === "[REDACTED]" || inner === "[REDACTED_PRIVATE_KEY]") return true;
  if (!isShortU && /^(?:true|false|null|none|undefined)$/i.test(inner)) return true;
  return false;
}

function _redactCliVal(rawVal, inJsonStr, isShortU) {
  let trail = "";
  let body = String(rawVal || "");
  while (body.length > 0 && (body.endsWith(",") || body.endsWith(")"))) {
    const ch = body[body.length - 1];
    if (ch === ")") {
      let opens = 0;
      let closes = 0;
      for (let pi = 0; pi < body.length; pi += 1) {
        if (body[pi] === "(") opens += 1;
        else if (body[pi] === ")") closes += 1;
      }
      if (closes <= opens) break;
    }
    if (ch === ",") {
      const qCheck = _stripTokQuotes(body, inJsonStr);
      if (!qCheck.quote) break;
    }
    trail = ch + trail;
    body = body.slice(0, -1);
  }
  const { inner, quote } = _stripTokQuotes(body, inJsonStr);
  const unq = quote ? inner : _unquoteShellWord(body, inJsonStr);
  if (_isBenignCliVal(unq, isShortU)) return rawVal;
  if (quote === '\\"') return `\\"[REDACTED]\\"${trail}`;
  if (quote === '"') return `"[REDACTED]"${trail}`;
  if (quote === "'") return `'[REDACTED]'${trail}`;
  return `[REDACTED]${trail}`;
}

function _readShellToken(s, start, inJsonStr) {
  const len = s.length;
  let i = start;
  const stack = [];
  while (i < len) {
    const ch = s[i];
    const top = stack.length ? stack[stack.length - 1] : "";
    if (!top) {
      if (inJsonStr && ch === '"') break;
      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r" || ch === ";" || ch === "|" || ch === "&" || ch === "(" || ch === ")") break;
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (inJsonStr && ch === "\\" && i + 1 < len) {
        const nxt = s[i + 1];
        if (nxt === "n" || nxt === "r" || nxt === "t") break;
        if (nxt === '"') { stack.push("escDq"); i += 2; continue; }
        i += 2;
        continue;
      }
      if (ch === '"') { stack.push("dq"); i += 1; continue; }
      if (ch === "'") { stack.push("sq"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { i += 2; continue; }
      i += 1;
      continue;
    }
    if (top === "sq") {
      if (inJsonStr && ch === "\\" && (s[i + 1] === "n" || s[i + 1] === "r")) break;
      if (ch === "'") { stack.pop(); i += 1; continue; }
      i += 1;
      continue;
    }
    if (top === "dq") {
      if (ch === '"') { stack.pop(); i += 1; continue; }
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) {
        if (inJsonStr && (s[i + 1] === "n" || s[i + 1] === "r")) break;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (top === "escDq") {
      if (ch === "\\" && s[i + 1] === "\\" && s[i + 2] === "\\" && s[i + 3] === '"') { i += 4; continue; }
      if (ch === "\\" && s[i + 1] === '"') { stack.pop(); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
      if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
      if (ch === "`") { stack.push("bt"); i += 1; continue; }
      if (ch === "\\" && i + 1 < len) {
        if (s[i + 1] === "n" || s[i + 1] === "r") break;
        i += 2;
        continue;
      }
      i += 1;
      continue;
    }
    if (top === "cmdSub") {
      if (ch === ")") { stack.pop(); i += 1; continue; }
      if (ch === "(") { stack.push("cmdSub"); i += 1; continue; }
    } else if (top === "paramExp") {
      if (ch === "}") { stack.pop(); i += 1; continue; }
      if (ch === "{") { stack.push("paramExp"); i += 1; continue; }
    } else if (top === "bt") {
      if (ch === "`") { stack.pop(); i += 1; continue; }
    }
    if (ch === "$" && s[i + 1] === "(") { stack.push("cmdSub"); i += 2; continue; }
    if (ch === "$" && s[i + 1] === "{") { stack.push("paramExp"); i += 2; continue; }
    if (ch === "`" && top !== "bt") { stack.push("bt"); i += 1; continue; }
    if (inJsonStr && ch === "\\" && s[i + 1] === '"') { stack.push("escDq"); i += 2; continue; }
    if (ch === '"') { stack.push("dq"); i += 1; continue; }
    if (ch === "'") { stack.push("sq"); i += 1; continue; }
    if (ch === "\\" && i + 1 < len) {
      if (inJsonStr && (s[i + 1] === "n" || s[i + 1] === "r")) break;
      i += 2;
      continue;
    }
    i += 1;
  }
  return i;
}

function _isLikelyLongFlag(tok) {
  const unq = _unquoteShellWord(tok, false);
  return unq === "--" || (/^--[a-z][a-z0-9-]*$/i.test(unq) && !unq.includes(":") && !unq.includes("="));
}

function _redactCommandSubsInToken(tok, depth, inJsonStr) {
  const s = String(tok || "");
  if (!s || depth > 3 || (!s.includes("$(") && !s.includes("`"))) return s;
  let out = "";
  let i = 0;
  const len = s.length;
  let quote = "";
  let escDq = false;
  let changed = false;
  while (i < len) {
    const ch = s[i];
    if (quote === "'") {
      out += ch;
      if (ch === "'") quote = "";
      i += 1;
      continue;
    }
    if (escDq) {
      if (ch === "\\" && s[i + 1] === '"') { out += '\\"'; escDq = false; i += 2; continue; }
      if (ch === "\\" && i + 1 < len && (s[i + 1] === "$" || s[i + 1] === "`" || s[i + 1] === "\\")) { out += s.slice(i, i + 2); i += 2; continue; }
    } else if (quote === '"') {
      if (ch === '"') { out += ch; quote = ""; i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { out += s.slice(i, i + 2); i += 2; continue; }
    } else {
      if (inJsonStr && ch === "\\" && s[i + 1] === '"') { out += '\\"'; escDq = true; i += 2; continue; }
      if (ch === '"' || ch === "'") { out += ch; quote = ch; i += 1; continue; }
      if (ch === "\\" && i + 1 < len) { out += s.slice(i, i + 2); i += 2; continue; }
    }
    if (ch === "$" && s[i + 1] === "(") {
      let j = i + 2;
      let pDepth = 1;
      let iq = "";
      while (j < len && pDepth > 0) {
        const c = s[j];
        if (iq === "'") {
          if (c === "'") iq = "";
          j += 1;
          continue;
        }
        if (iq === '"') {
          if (c === "\\" && j + 1 < len) { j += 2; continue; }
          if (c === '"') iq = "";
          j += 1;
          continue;
        }
        if (c === "\\" && j + 1 < len) { j += 2; continue; }
        if (c === '"' || c === "'") { iq = c; j += 1; continue; }
        if (c === "(") pDepth += 1;
        else if (c === ")") pDepth -= 1;
        j += 1;
      }
      if (pDepth === 0) {
        const inner = s.slice(i + 2, j - 1);
        const red = redactCliArgs(inner, depth + 1);
        if (red !== inner) changed = true;
        out += `$(${red})`;
        i = j;
        continue;
      }
      const inner = s.slice(i + 2);
      const red = redactCliArgs(inner, depth + 1);
      if (red !== inner) changed = true;
      out += `$(${red}`;
      i = len;
      continue;
    }
    if (ch === "`") {
      let j = i + 1;
      while (j < len) {
        if (s[j] === "\\" && j + 1 < len) { j += 2; continue; }
        if (s[j] === "`") break;
        j += 1;
      }
      const closed = j < len && s[j] === "`";
      const rawInner = s.slice(i + 1, j);
      const decoded = rawInner.replace(/\\([\\`$])/g, "$1");
      const red = redactCliArgs(decoded, depth + 1);
      if (red !== decoded) {
        changed = true;
        const reEsc = red.replace(/\\/g, "\\\\").replace(/`/g, "\\`");
        out += closed ? `\`${reEsc}\`` : `\`${reEsc}`;
      } else {
        out += closed ? s.slice(i, j + 1) : s.slice(i);
      }
      i = closed ? j + 1 : len;
      continue;
    }
    out += ch;
    i += 1;
  }
  return changed ? out : s;
}

function _redactArgvList(argv, depth) {
  let cmdHead = "";
  let wrapperMode = "";
  let wrapperSkipNext = 0;
  let wrapperNeedsDuration = false;
  let expectShellBody = false;
  let pendingFlag = null;
  let changed = false;
  const isWinDrivePath = (v) => /^[A-Za-z]:[\\/]/.test(v);
  const out = argv.map((rawEl) => {
    const tok = String(rawEl ?? "");
    if (expectShellBody) {
      expectShellBody = false;
      cmdHead = "";
      const redBody = redactCliArgs(tok, depth + 1);
      if (redBody !== tok) changed = true;
      return redBody;
    }
    if (pendingFlag) {
      const pf = pendingFlag;
      pendingFlag = null;
      if (pf.kind === "long") {
        if (!_isLikelyLongFlag(tok)) {
          if (!_isBenignCliVal(tok, false)) { changed = true; return "[REDACTED]"; }
          return tok;
        }
      } else {
        const skipWin = isWinDrivePath(tok) && !pf.isNetClient;
        if (!skipWin && (tok.includes(":") || (pf.isNetClient && !_isLikelyLongFlag(tok)))) {
          if (!_isBenignCliVal(tok, true)) { changed = true; return "[REDACTED]"; }
          return tok;
        }
      }
    }
    if (!cmdHead) {
      if (wrapperSkipNext > 0) {
        wrapperSkipNext -= 1;
        return tok;
      }
      if (wrapperMode) {
        if (tok === "--") { wrapperMode = ""; wrapperNeedsDuration = false; return tok; }
        if (tok.startsWith("-")) {
          if (_wrapperOptionTakesArg(wrapperMode, tok)) wrapperSkipNext = 1;
          return tok;
        }
        if (wrapperNeedsDuration && /^\d+(?:\.\d+)?[smhd]?$/i.test(tok)) {
          wrapperNeedsDuration = false;
          return tok;
        }
      }
      if (_ENV_PREFIX_RE.test(tok)) {
        const eqIdx = tok.indexOf("=");
        const k = tok.slice(0, eqIdx);
        const v = tok.slice(eqIdx + 1);
        if (_CRED_KEY_ONLY_RE.test(k) && !_isBenignCliVal(_unquoteShellWord(v, false), false)) {
          changed = true;
          return `${k}=${_redactCliVal(v, false, false)}`;
        }
        const sub = _redactCommandSubsInToken(tok, depth, false);
        if (sub !== tok) changed = true;
        return sub;
      }
      const base = _cliBaseCmd(tok);
      if (_SHELL_WRAPPER_CMDS.has(base)) {
        wrapperMode = base;
        wrapperNeedsDuration = base === "timeout";
        return tok;
      }
      if (base && !base.startsWith("-")) {
        cmdHead = base;
        wrapperMode = "";
        wrapperNeedsDuration = false;
      }
      return tok;
    }
    if (_isShellLauncherBodyFlag(cmdHead, tok)) {
      expectShellBody = true;
      return tok;
    }
    const eqMatch = _CLI_LONG_AUTH_EQ_RE.exec(tok) || _CRED_PWSH_FLAG_EQ_RE.exec(tok);
    if (eqMatch) {
      const redVal = _isBenignCliVal(eqMatch[2], false) ? eqMatch[2] : "[REDACTED]";
      if (redVal !== eqMatch[2]) changed = true;
      return `${eqMatch[1]}${redVal}`;
    }
    if (_CLI_LONG_AUTH_RE.test(tok) || _CRED_PWSH_FLAG_RE.test(tok)) {
      pendingFlag = { kind: "long", isNetClient: true };
      return tok;
    }
    const shortMatch = _CLI_SHORT_U_RE.exec(tok);
    if (shortMatch && !_NON_AUTH_SHORT_U_CMDS.has(cmdHead)) {
      const flagPart = shortMatch[1];
      const eqSign = shortMatch[2] || "";
      const restVal = shortMatch[3] || "";
      const isNetClient = _NET_AUTH_CLIENTS.has(cmdHead);
      if (eqSign) {
        if (restVal && !(isWinDrivePath(restVal) && !isNetClient) && !_isBenignCliVal(restVal, true)) {
          changed = true;
          return `${flagPart}=[REDACTED]`;
        }
      } else if (restVal) {
        if ((restVal.includes(":") || isNetClient) && !(isWinDrivePath(restVal) && !isNetClient) && !_isBenignCliVal(restVal, true)) {
          changed = true;
          return `${flagPart}[REDACTED]`;
        }
      } else {
        pendingFlag = { kind: "shortU", isNetClient };
        return tok;
      }
    }
    if (tok.includes(";") || tok.includes("|") || tok.includes("&") || tok.includes("\n") || tok.includes("$(") || tok.includes("`") || tok.includes("{") || tok.includes("[")) {
      const red = redactCliArgs(tok, depth + 1);
      if (red !== tok) changed = true;
      return red;
    }
    return tok;
  });
  return { out, changed };
}

function _skipJsonWs(s, pos) {
  let i = pos;
  while (i < s.length && (s[i] === " " || s[i] === "\t" || s[i] === "\n" || s[i] === "\r")) i += 1;
  return i;
}

function _scanJsonStrEnd(s, start) {
  let i = start + 1;
  while (i < s.length) {
    const ch = s[i];
    if (ch === "\\") { i += 2; continue; }
    if (ch === '"') return i + 1;
    i += 1;
  }
  return -1;
}

function _tryRedactJsonAt(s, start, depth, jsonDepth = 0, budget = { nodes: 0, maxNodes: 2048 }) {
  if (jsonDepth > 6 || !budget || budget.nodes >= budget.maxNodes) return null;
  budget.nodes += 1;
  const ch = s[start];
  if (ch !== "{" && ch !== "[") return null;
  if (ch === "{") {
    let i = _skipJsonWs(s, start + 1);
    let out = s.slice(start, i);
    let changed = false;
    if (s[i] === "}") return { end: i + 1, text: s.slice(start, i + 1), changed: false };
    while (i < s.length) {
      if (budget.nodes >= budget.maxNodes) return null;
      if (s[i] !== '"') return null;
      const kEnd = _scanJsonStrEnd(s, i);
      if (kEnd < 0) return null;
      let parsedKey = "";
      try { parsedKey = String(JSON.parse(s.slice(i, kEnd)) || ""); } catch { return null; }
      let j = _skipJsonWs(s, kEnd);
      if (s[j] !== ":") return null;
      const vStart = _skipJsonWs(s, j + 1);
      out += s.slice(i, vStart);
      const valRes = _tryRedactJsonValue(s, vStart, depth, jsonDepth + 1, budget);
      if (!valRes) return null;
      if (_CRED_OBJ_KEY_ONLY_RE.test(parsedKey)) {
        const rawVal = s.slice(vStart, valRes.end).trim();
        if (!/^(?:true|false|null|"?\[REDACTED(?:_PRIVATE_KEY)?\]"?)$/i.test(rawVal)) {
          out += '"[REDACTED]"';
          changed = true;
        } else {
          out += valRes.text;
          if (valRes.changed) changed = true;
        }
      } else {
        out += valRes.text;
        if (valRes.changed) changed = true;
      }
      const after = _skipJsonWs(s, valRes.end);
      out += s.slice(valRes.end, after);
      if (s[after] === "}") return { end: after + 1, text: out + "}", changed };
      if (s[after] !== ",") return null;
      const nxt = _skipJsonWs(s, after + 1);
      out += s.slice(after, nxt);
      i = nxt;
    }
    return null;
  }
  // Array '['
  let i = _skipJsonWs(s, start + 1);
  if (s[i] === "]") return { end: i + 1, text: s.slice(start, i + 1), changed: false };
  const slots = [];
  let allStrings = true;
  while (i < s.length) {
    if (budget.nodes >= budget.maxNodes) return null;
    const valRes = _tryRedactJsonValue(s, i, depth, jsonDepth + 1, budget);
    if (!valRes) return null;
    if (!valRes.isString) allStrings = false;
    const after = _skipJsonWs(s, valRes.end);
    slots.push({ start: i, end: valRes.end, after, raw: s.slice(i, valRes.end), res: valRes });
    if (s[after] === "]") {
      if (allStrings && slots.length >= 2) {
        const decoded = [];
        for (const sl of slots) {
          try { decoded.push(JSON.parse(sl.raw)); } catch { allStrings = false; break; }
        }
        if (allStrings) {
          const argvRes = _redactArgvList(decoded, depth);
          let anyChanged = argvRes.changed;
          let out = s.slice(start, slots[0].start);
          for (let si = 0; si < slots.length; si += 1) {
            const sl = slots[si];
            if (argvRes.out[si] !== decoded[si]) {
              out += JSON.stringify(argvRes.out[si]);
              anyChanged = true;
            } else {
              out += sl.res.text;
              if (sl.res.changed) anyChanged = true;
            }
            const nextStart = si + 1 < slots.length ? slots[si + 1].start : after + 1;
            out += s.slice(sl.end, nextStart);
          }
          return anyChanged
            ? { end: after + 1, text: out, changed: true }
            : { end: after + 1, text: s.slice(start, after + 1), changed: false };
        }
      }
      let out = s.slice(start, slots[0].start);
      let changed = false;
      for (let si = 0; si < slots.length; si += 1) {
        const sl = slots[si];
        out += sl.res.text;
        if (sl.res.changed) changed = true;
        const nextStart = si + 1 < slots.length ? slots[si + 1].start : after + 1;
        out += s.slice(sl.end, nextStart);
      }
      return { end: after + 1, text: out, changed };
    }
    if (s[after] !== ",") return null;
    i = _skipJsonWs(s, after + 1);
  }
  return null;
}

function _tryRedactJsonValue(s, start, depth, jsonDepth, budget) {
  const ch = s[start];
  if (ch === "{" || ch === "[") {
    const res = _tryRedactJsonAt(s, start, depth, jsonDepth, budget);
    return res ? { ...res, isString: false } : null;
  }
  if (ch === '"') {
    const end = _scanJsonStrEnd(s, start);
    if (end < 0) return null;
    const raw = s.slice(start, end);
    let decoded;
    try { decoded = JSON.parse(raw); } catch { return null; }
    const red = redactCliArgs(decoded, depth + 1);
    return { end, text: red === decoded ? raw : JSON.stringify(red), changed: red !== decoded, isString: true };
  }
  const primM = /^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/.exec(s.slice(start, start + 64));
  if (primM) {
    return { end: start + primM[0].length, text: primM[0], changed: false, isString: false };
  }
  return null;
}

function redactCliArgs(text, depth = 0) {
  const s = String(text ?? "");
  if (!s || depth > 3 || (!s.includes("-") && !s.includes("/") && !s.includes("$(") && !s.includes("`") && !s.includes("=") && !s.includes("{") && !s.includes("["))) return s;
  let out = "";
  let i = 0;
  const len = s.length;
  let inJsonStr = false;
  let cmdHead = "";
  let wrapperMode = "";
  let wrapperSkipNext = 0;
  let wrapperNeedsDuration = false;
  let prevNonWs = "";
  let expectShellBody = false;
  let pendingFlag = null; // { kind: "long" | "shortU", isNetClient: boolean }

  const isWinDrivePath = (v) => /^[A-Za-z]:[\\/]/.test(v);
  const resetCmdState = () => {
    cmdHead = "";
    wrapperMode = "";
    wrapperSkipNext = 0;
    wrapperNeedsDuration = false;
    expectShellBody = false;
    pendingFlag = null;
  };

  while (i < len) {
    const ch = s[i];
    if (inJsonStr && ch === '"') {
      out += ch;
      inJsonStr = false;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !pendingFlag && (ch === "{" || ch === "[")) {
      const jsonRes = _tryRedactJsonAt(s, i, depth, 0, { nodes: 0, maxNodes: 2048 });
      if (jsonRes) {
        out += jsonRes.text;
        prevNonWs = jsonRes.text[jsonRes.text.length - 1] || prevNonWs;
        i = jsonRes.end;
        continue;
      }
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && (ch === "{" || ch === "}" || ch === "[" || ch === "]" || ch === "," || ch === ":")) {
      out += ch;
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && ch === '"' && (prevNonWs === ":" || prevNonWs === "," || prevNonWs === "[")) {
      out += ch;
      inJsonStr = true;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && ch === '"' && prevNonWs === "{") {
      const kEnd = _scanJsonStrEnd(s, i);
      if (kEnd > i) {
        out += s.slice(i, kEnd);
        prevNonWs = '"';
        i = kEnd;
        continue;
      }
    }
    if (ch === ";" || ch === "|" || ch === "&" || ch === "\n" || ch === "\r" || ch === "(" || ch === ")") {
      out += ch;
      resetCmdState();
      prevNonWs = ch;
      i += 1;
      continue;
    }
    if (inJsonStr && ch === "\\" && i + 1 < len && (s[i + 1] === "n" || s[i + 1] === "r" || s[i + 1] === "t")) {
      out += s.slice(i, i + 2);
      if (s[i + 1] !== "t") resetCmdState();
      i += 2;
      continue;
    }
    if (ch === " " || ch === "\t") {
      out += ch;
      i += 1;
      continue;
    }
    const end = _readShellToken(s, i, inJsonStr);
    if (end <= i) {
      out += ch;
      prevNonWs = ch;
      i += 1;
      continue;
    }
    const tok = s.slice(i, end);
    const unqTok = _unquoteShellWord(tok, inJsonStr);
    const hadPrev = prevNonWs;
    i = end;
    prevNonWs = tok[tok.length - 1] || prevNonWs;

    if (!inJsonStr && !cmdHead && !pendingFlag && !wrapperMode && (hadPrev === ":" || hadPrev === "," || hadPrev === "[")) {
      if (/^(?:-?\d+(?:\.\d+)?|true|false|null)$/i.test(unqTok)) {
        out += tok;
        continue;
      }
    }

    if (expectShellBody) {
      expectShellBody = false;
      const unwrapped = _stripTokQuotes(tok, inJsonStr);
      if (unwrapped.quote) {
        const isDq = unwrapped.quote === '"';
        const decoded = isDq ? _unescapeDoubleQuotedShell(unwrapped.inner) : unwrapped.inner;
        const innerRed = redactCliArgs(decoded, depth + 1);
        if (innerRed === decoded) out += tok;
        else out += `${unwrapped.quote}${isDq ? _escapeDoubleQuotedShell(innerRed) : innerRed}${unwrapped.quote}`;
        resetCmdState();
        continue;
      }
      const decodedBare = _unquoteShellWord(tok, inJsonStr);
      const innerBareRed = redactCliArgs(decodedBare, depth + 1);
      if (innerBareRed !== decodedBare) {
        out += innerBareRed.replace(/\\/g, "\\\\").replace(/ /g, "\\ ").replace(/"/g, '\\"');
        resetCmdState();
        continue;
      }
      resetCmdState();
    }

    if (pendingFlag) {
      const pf = pendingFlag;
      pendingFlag = null;
      if (pf.kind === "long") {
        if (!_isLikelyLongFlag(tok)) {
          out += _redactCliVal(tok, inJsonStr, false);
          continue;
        }
      } else {
        const skipWin = isWinDrivePath(unqTok) && !pf.isNetClient;
        if (!skipWin && (unqTok.includes(":") || (pf.isNetClient && !_isLikelyLongFlag(tok)))) {
          out += _redactCliVal(tok, inJsonStr, true);
          continue;
        }
      }
    }

    if (!cmdHead) {
      if (wrapperSkipNext > 0) {
        wrapperSkipNext -= 1;
        out += tok;
        continue;
      }
      if (wrapperMode) {
        if (unqTok === "--") {
          wrapperMode = "";
          wrapperNeedsDuration = false;
          out += tok;
          continue;
        }
        if (unqTok.startsWith("-")) {
          if (_wrapperOptionTakesArg(wrapperMode, unqTok)) wrapperSkipNext = 1;
          out += tok;
          continue;
        }
        if (wrapperNeedsDuration && /^\d+(?:\.\d+)?[smhd]?$/i.test(unqTok)) {
          wrapperNeedsDuration = false;
          out += tok;
          continue;
        }
      }
      if (_ENV_PREFIX_RE.test(unqTok)) {
        const eqU = unqTok.indexOf("=");
        const envKey = unqTok.slice(0, eqU);
        const outerEnvQ = _stripTokQuotes(tok, inJsonStr);
        if (_CRED_KEY_ONLY_RE.test(envKey)) {
          const envBody = outerEnvQ.quote ? outerEnvQ.inner : tok;
          const eqRaw = envBody.indexOf("=");
          if (eqRaw > 0) {
            const rawVal = envBody.slice(eqRaw + 1);
            const redVal = _redactCliVal(rawVal, inJsonStr, false);
            out += outerEnvQ.quote ? `${outerEnvQ.quote}${envBody.slice(0, eqRaw + 1)}${redVal}${outerEnvQ.quote}` : `${envBody.slice(0, eqRaw + 1)}${redVal}`;
            continue;
          }
        }
        out += _redactCommandSubsInToken(tok, depth, inJsonStr);
        continue;
      }
      const base = _cliBaseCmd(tok);
      if (_SHELL_WRAPPER_CMDS.has(base)) {
        wrapperMode = base;
        wrapperNeedsDuration = base === "timeout";
        out += tok;
        continue;
      }
      if (base && !base.startsWith("-")) {
        cmdHead = base;
        wrapperMode = "";
        wrapperNeedsDuration = false;
      }
    } else if (_isShellLauncherBodyFlag(cmdHead, unqTok)) {
      expectShellBody = true;
      out += tok;
      continue;
    }

    const outerQ = _stripTokQuotes(tok, inJsonStr);
    const eqMatch = _CLI_LONG_AUTH_EQ_RE.exec(unqTok) || _CRED_PWSH_FLAG_EQ_RE.exec(unqTok);
    if (eqMatch) {
      const red = _isBenignCliVal(eqMatch[2], false) ? eqMatch[2] : "[REDACTED]";
      if (outerQ.quote && red !== eqMatch[2]) out += `${outerQ.quote}${eqMatch[1]}${red}${outerQ.quote}`;
      else if (red === eqMatch[2]) out += tok;
      else out += `${eqMatch[1]}${red}`;
      continue;
    }
    if (_CLI_LONG_AUTH_RE.test(unqTok) || _CRED_PWSH_FLAG_RE.test(unqTok)) {
      pendingFlag = { kind: "long", isNetClient: true };
      out += tok;
      continue;
    }
    const shortMatch = _CLI_SHORT_U_RE.exec(unqTok);
    if (shortMatch && !_NON_AUTH_SHORT_U_CMDS.has(cmdHead)) {
      const flagPart = shortMatch[1];
      const eqSign = shortMatch[2] || "";
      const restVal = shortMatch[3] || "";
      const isNetClient = _NET_AUTH_CLIENTS.has(cmdHead);
      if (eqSign) {
        if (restVal && !(isWinDrivePath(restVal) && !isNetClient)) {
          if (!_isBenignCliVal(restVal, true)) {
            out += outerQ.quote ? `${outerQ.quote}${flagPart}=[REDACTED]${outerQ.quote}` : `${flagPart}=[REDACTED]`;
          } else {
            out += tok;
          }
          continue;
        }
      } else if (restVal) {
        const hasQuotedOrColon = restVal.includes(":") || tok.includes('"') || tok.includes("'") || isNetClient;
        if (hasQuotedOrColon && !(isWinDrivePath(restVal) && !isNetClient)) {
          if (!_isBenignCliVal(restVal, true)) {
            out += outerQ.quote ? `${outerQ.quote}${flagPart}[REDACTED]${outerQ.quote}` : `${flagPart}[REDACTED]`;
          } else {
            out += tok;
          }
          continue;
        }
      } else {
        pendingFlag = { kind: "shortU", isNetClient };
        out += tok;
        continue;
      }
    }
    if (_ENV_PREFIX_RE.test(unqTok)) {
      const eqU = unqTok.indexOf("=");
      const envKey = unqTok.slice(0, eqU);
      if (_CRED_KEY_ONLY_RE.test(envKey)) {
        const envBody = outerQ.quote ? outerQ.inner : tok;
        const eqRaw = envBody.indexOf("=");
        if (eqRaw > 0) {
          const rawVal = envBody.slice(eqRaw + 1);
          const redVal = _redactCliVal(rawVal, inJsonStr, false);
          out += outerQ.quote ? `${outerQ.quote}${envBody.slice(0, eqRaw + 1)}${redVal}${outerQ.quote}` : `${envBody.slice(0, eqRaw + 1)}${redVal}`;
          continue;
        }
      }
    }
    out += _redactCommandSubsInToken(tok, depth, inJsonStr);
  }
  return out;
}
const REDACT_ASSIGN_ESC_RE = new RegExp(String.raw`((?:(?:^|[\s;|&("']|\\[nrt])--(?:[a-z0-9_-]*-)?|\\[nrt]|\b)${_CRED_KEY_STEM}[ \t]*=[ \t]*)\\"((?:\\\\\\\\|\\\\\\"|[^"\\\r\n]){1,})\\"`, "gi");
const REDACT_DJSON_STR_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\\")((?:\\\\\\\\|\\\\\\"|\\\\(?:\r\n|[^"\\])|[^"\\\r\n]){1,})(\\"|\\?$)`, "gi");
const REDACT_DJSON_ARR_KEY_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\[)`, "gi");
const REDACT_DJSON_OBJ_KEY_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*\{)`, "gi");
const REDACT_DJSON_NUM_RE = new RegExp(String.raw`(\\"${_CRED_KV_STRUCT_KEYS}\\"[ \t]*:[ \t]*)(-?\d+(?:\.\d+)?)\b`, "gi");
const REDACT_ARR_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*\[)((?:"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[^\]"'\x60])+)(\])`, "gi");
const REDACT_DQ_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*")((?:\\(?:\r\n|[\s\S])|[^"\\\r\n]){3,})("|\\?$|\\?\r?\n)`, "gi");
const REDACT_SQ_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*')((?:\\(?:\r\n|[\s\S])|[^'\\\r\n]){3,})('|\\?$|\\?\r?\n)`, "gi");
const REDACT_BT_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*\x60)((?:\\(?:\r\n|[\s\S])|[^\x60\\]){3,})(\x60|\\?$)`, "gi");
const REDACT_NUM_RE = new RegExp(String.raw`((?:["'])${_CRED_KV_KEYS}["'][ \t]*:[ \t]*)(-?\d+(?:\.\d+)?)\b`, "gi");
const REDACT_UNQUOTED_RE = new RegExp(String.raw`((?:["']|\b)${_CRED_KV_KEYS}["']?[ \t]*[:=][ \t]*)([^\s"',;\x60}{\[\]]{3,})`, "gi");
const _YAML_BLOCK_IND = String.raw`[|>](?:[+-]?\d|\d[+-]?|[+-])?`;
const _YAML_TRAIL_COMMENT = String.raw`(?:[ \t]*#[^\r\n]*)?`;
const _ML_KEY_HEADER_RE = new RegExp(String.raw`(?:^|[\s,{(\["'])${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");
const _ML_KEY_ONLY_LINE_RE = new RegExp(String.raw`^[ \t]*(?:-[ \t]+)?["']?${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(?:${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");
const _ML_JSON_KEY_ONLY_RE = new RegExp(String.raw`(?:^|[:,{\[\s])\\?"[ \t]*(?:-[ \t]+)?["']?${_CRED_KV_STRUCT_KEYS}["']?[ \t]*[:=][ \t]*(?:${_YAML_BLOCK_IND})?${_YAML_TRAIL_COMMENT}[ \t]*$`, "i");

function _redactMultilineIndentedSecrets(input) {
  if (!input || (!input.includes("\n") && !input.includes("\\n"))) return input;
  const YAML_BLOCK_LINE_RE = /^[|>](?:[+-]?\d|\d[+-]?|[+-])?(?:[ \t]*#.*)?$/;
  const YAML_SUB_KV_RE = /^([ \t]*(?:\\?"[^"\r\n]{1,64}\\?"|'[^'\r\n]{1,64}'|[A-Za-z0-9_.-](?:[A-Za-z0-9_ .-]{0,62}[A-Za-z0-9_.-])?)[ \t]*:(?:[ \t]+|$))(.*)$/;
  const isSafeLiteral = (v) =>
    !v || v === "[REDACTED]" || v === "[REDACTED_PRIVATE_KEY]" || /^(?:true|false|null|none|undefined)$/i.test(v);
  const splitYamlComment = (raw) => {
    let quote = "";
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (quote) {
        if (ch === "\\") { i += 1; continue; }
        if (ch === quote) quote = "";
        continue;
      }
      if (ch === '"' || ch === "'" || ch === "\x60") { quote = ch; continue; }
      if (ch === "#" && (i === 0 || raw[i - 1] === " " || raw[i - 1] === "\t")) {
        return { main: raw.slice(0, i), comment: raw.slice(i) };
      }
    }
    return { main: raw, comment: "" };
  };
  const splitEscapedJsonTail = (raw, openMode) => {
    if (!openMode) return { body: raw, jsonTail: "" };
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      if (ch === "\\") {
        let bs = 0;
        while (i + bs < raw.length && raw[i + bs] === "\\") bs += 1;
        if (i + bs < raw.length && raw[i + bs] === '"') {
          if (bs % 2 === 0) return { body: raw.slice(0, i + bs), jsonTail: raw.slice(i + bs) };
          if (openMode === 2 && bs % 4 === 1) {
            return { body: raw.slice(0, i + bs - 1), jsonTail: raw.slice(i + bs - 1) };
          }
          i += bs;
          continue;
        }
        i += bs - 1;
        continue;
      }
      if (ch === '"') return { body: raw.slice(0, i), jsonTail: raw.slice(i) };
    }
    return { body: raw, jsonTail: "" };
  };
  const maskQuotedOrScalar = (rawVal, escapeLevel) => {
    const { main, comment } = splitYamlComment(rawVal);
    const mTrim = main.match(/^([\s\S]*?)([ \t]*[,;]?)$/);
    const core = (mTrim ? mTrim[1] : main).trim();
    const trail = (mTrim ? mTrim[2] : "") + comment;
    if (!core || core === "{" || core === "[" || core === "}" || core === "]") return null;
    if (escapeLevel === 2 && core.startsWith('\\\\\\"') && core.endsWith('\\\\\\"') && core.length >= 8) {
      const inner = core.slice(4, -4);
      return isSafeLiteral(inner) ? null : `\\\\\\"[REDACTED]\\\\\\"${trail}`;
    }
    if (escapeLevel >= 1 && core.startsWith('\\"') && core.endsWith('\\"') && core.length >= 4) {
      const inner = core.slice(2, -2);
      return isSafeLiteral(inner) ? null : `\\"[REDACTED]\\"${trail}`;
    }
    if (core.startsWith('"') && core.endsWith('"') && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `"[REDACTED]"${trail}`;
    }
    if (core.startsWith("'") && core.endsWith("'") && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `'[REDACTED]'${trail}`;
    }
    if (core.startsWith("\x60") && core.endsWith("\x60") && core.length >= 2) {
      const inner = core.slice(1, -1);
      return isSafeLiteral(inner) ? null : `\x60[REDACTED]\x60${trail}`;
    }
    if (isSafeLiteral(core)) return null;
    return `[REDACTED]${trail}`;
  };
  const scanPass = (text, splitRe, escapeLevel) => {
    const isEscaped = escapeLevel > 0;
    const parts = text.split(splitRe);
    const lineCount = Math.ceil(parts.length / 2);
    let quoteModeAfter = null;
    if (isEscaped) {
      quoteModeAfter = new Uint8Array(lineCount);
      let inOuterQ = 0;
      let inInnerQ = 0;
      for (let li = 0; li < lineCount; li += 1) {
        const seg = parts[li * 2] || "";
        for (let c = 0; c < seg.length; c += 1) {
          const ch = seg[c];
          if (ch === "\\") {
            let bs = 0;
            while (c + bs < seg.length && seg[c + bs] === "\\") bs += 1;
            if (c + bs < seg.length && seg[c + bs] === '"') {
              if (bs % 2 === 0) {
                inOuterQ ^= 1;
                if (!inOuterQ) inInnerQ = 0;
              } else if (inOuterQ && bs % 4 === 1) {
                inInnerQ ^= 1;
              }
              c += bs;
              continue;
            }
            c += bs - 1;
            continue;
          }
          if (ch === '"') {
            inOuterQ ^= 1;
            if (!inOuterQ) inInnerQ = 0;
          }
        }
        quoteModeAfter[li] = inOuterQ ? (inInnerQ ? 2 : 1) : 0;
      }
    }
    let changed = false;
    for (let li = 0; li < lineCount; li += 1) {
      const idx = li * 2;
      const line = parts[idx];
      if (!line || line.length > 8192) continue;
      const hdr = line.match(_ML_KEY_HEADER_RE);
      if (!hdr) continue;
      const isBlockScalar = Boolean(hdr[1]);
      const isFullKeyOnly = _ML_KEY_ONLY_LINE_RE.test(line);
      const isKeyOnly = isFullKeyOnly || (isEscaped && _ML_JSON_KEY_ONLY_RE.test(line));
      const rawOpenMode = quoteModeAfter ? quoteModeAfter[li] : 0;
      const openMode = escapeLevel === 2 ? rawOpenMode : rawOpenMode > 0 ? 1 : 0;
      const seqHdrM = isFullKeyOnly ? line.match(/^[ \t]*-[ \t]+/) : null;
      const keyIndent = isEscaped && !isFullKeyOnly
        ? 0
        : seqHdrM
        ? seqHdrM[0].length
        : (line.match(/^[ \t]*/) || [""])[0].length;
      const minChildIndent = keyIndent > 0 ? keyIndent + 1 : 1;
      let nestedBlockMinIndent = -1;
      let nestedBlockSeenContent = false;
      let lastChildLi = li;
      for (let lj = li + 1; lj < lineCount; lj += 1) {
        const cIdx = lj * 2;
        const rawCLine = parts[cIdx];
        if (!rawCLine || !rawCLine.trim()) continue;
        const { body: cLine, jsonTail } = splitEscapedJsonTail(rawCLine, openMode);
        if (!cLine || !cLine.trim()) {
          if (jsonTail) break;
          continue;
        }
        const cIndentStr = (cLine.match(/^[ \t]*/) || [""])[0];
        const cIndent = cIndentStr.length;
        const trimmed = cLine.trim();
        if (nestedBlockMinIndent >= 0 && cIndent < nestedBlockMinIndent && !(trimmed.startsWith("#") && !nestedBlockSeenContent)) {
          nestedBlockMinIndent = -1;
          nestedBlockSeenContent = false;
        }
        if ((isBlockScalar || (nestedBlockMinIndent >= 0 && cIndent >= nestedBlockMinIndent)) && cIndent >= minChildIndent) {
          lastChildLi = lj;
          if (nestedBlockMinIndent >= 0) nestedBlockSeenContent = true;
          if (trimmed !== "[REDACTED]" && trimmed !== "[REDACTED_PRIVATE_KEY]") {
            parts[cIdx] = `${cIndentStr}[REDACTED]${jsonTail}`;
            changed = true;
          }
          if (jsonTail) break;
          continue;
        }
        if (trimmed.startsWith("#")) {
          if (jsonTail) break;
          continue;
        }
        const isSameIndentSeq = Boolean(isKeyOnly && !isBlockScalar && cIndent === keyIndent && /^-(?:[ \t]+|$)/.test(trimmed));
        if (cIndent < minChildIndent && !isSameIndentSeq) break;
        lastChildLi = lj;
        if (isKeyOnly) {
          if (trimmed === "{" || trimmed === "[" || trimmed === "}" || trimmed === "]" || trimmed === "}," || trimmed === "],") {
            if (jsonTail) break;
            continue;
          }
          const listM = cLine.match(/^([ \t]*-(?:[ \t]+|$))(.*)$/);
          if (listM) {
            let listPrefix = listM[1];
            let listRest = listM[2];
            while (/^-(?:[ \t]+|$)/.test(listRest)) {
              const nm = listRest.match(/^(-(?:[ \t]+|$))(.*)$/);
              if (!nm) break;
              listPrefix += nm[1];
              listRest = nm[2];
            }
            const listTrim = listRest.trim();
            if (!listTrim || listTrim.startsWith("#")) {
              if (jsonTail) break;
              continue;
            }
            if (YAML_BLOCK_LINE_RE.test(listTrim)) {
              nestedBlockMinIndent = cIndent + 1;
              nestedBlockSeenContent = false;
            } else {
              const listKvM = listRest.match(YAML_SUB_KV_RE);
              if (listKvM) {
                const vTrim = listKvM[2].trim();
                if (!vTrim || vTrim.startsWith("#")) {
                  if (jsonTail) break;
                  continue;
                }
                if (YAML_BLOCK_LINE_RE.test(vTrim)) {
                  nestedBlockMinIndent = cIndent + 1;
                  nestedBlockSeenContent = false;
                } else {
                  const masked = maskQuotedOrScalar(listKvM[2], escapeLevel);
                  if (masked !== null) {
                    parts[cIdx] = `${listPrefix}${listKvM[1]}${masked}${jsonTail}`;
                    changed = true;
                  }
                }
              } else {
                const masked = maskQuotedOrScalar(listRest, escapeLevel);
                if (masked !== null) {
                  parts[cIdx] = `${listPrefix}${masked}${jsonTail}`;
                  changed = true;
                }
              }
            }
            if (jsonTail) break;
            continue;
          }
          const subKvM = cLine.match(YAML_SUB_KV_RE);
          if (subKvM) {
            const vTrim = subKvM[2].trim();
            if (!vTrim || vTrim.startsWith("#")) {
              if (jsonTail) break;
              continue;
            }
            if (YAML_BLOCK_LINE_RE.test(vTrim)) {
              nestedBlockMinIndent = cIndent + 1;
              nestedBlockSeenContent = false;
            } else {
              const masked = maskQuotedOrScalar(subKvM[2], escapeLevel);
              if (masked !== null) {
                parts[cIdx] = `${subKvM[1]}${masked}${jsonTail}`;
                changed = true;
              }
            }
            if (jsonTail) break;
            continue;
          }
          const maskedLine = maskQuotedOrScalar(cLine.slice(cIndent), escapeLevel);
          if (maskedLine !== null) {
            parts[cIdx] = `${cIndentStr}${maskedLine}${jsonTail}`;
            changed = true;
          }
          if (jsonTail) break;
          continue;
        }
        // Case B: inline/prose header — only inspect immediately following non-empty, non-comment indented line for single token or quoted scalar
        const { main: mPart } = splitYamlComment(cLine.slice(cIndent));
        const mTrim = mPart.trim().replace(/[ \t]*[,;]$/, "").trim();
        const isQuotedOrSingle =
          /^"(?:\\[\s\S]|[^"\\])*"$/.test(mTrim) ||
          /^'(?:\\[\s\S]|[^'\\])*'$/.test(mTrim) ||
          /^\x60(?:\\[\s\S]|[^\x60\\])*\x60$/.test(mTrim) ||
          (isEscaped && /^\\"(?:\\[\s\S]|[^"\\])*\\"$/.test(mTrim)) ||
          (escapeLevel === 2 && /^\\\\\\"(?:\\[\s\S]|[^"\\])*\\\\\\"$/.test(mTrim)) ||
          /^[^\s"',;\x60}{\[\]]{3,}$/.test(mTrim);
        if (isQuotedOrSingle) {
          const masked = maskQuotedOrScalar(cLine.slice(cIndent), escapeLevel);
          if (masked !== null) {
            parts[cIdx] = `${cIndentStr}${masked}${jsonTail}`;
            changed = true;
          }
        }
        break;
      }
      if (isBlockScalar || isKeyOnly) li = lastChildLi;
    }
    return changed ? parts.join("") : text;
  };
  const runPerRealLine = (text, needle, splitRe, escapeLevel) => {
    if (!text.includes("\n")) return scanPass(text, splitRe, escapeLevel);
    const rParts = text.split(/(\r?\n)/);
    let rChanged = false;
    for (let i = 0; i < rParts.length; i += 2) {
      if (rParts[i] && rParts[i].includes(needle)) {
        const nextLine = scanPass(rParts[i], splitRe, escapeLevel);
        if (nextLine !== rParts[i]) {
          rParts[i] = nextLine;
          rChanged = true;
        }
      }
    }
    return rChanged ? rParts.join("") : text;
  };
  let out = input;
  if (out.includes("\n")) out = scanPass(out, /(\r?\n)/, 0);
  if (out.includes("\\n")) out = runPerRealLine(out, "\\n", /(?<!\\)((?:\\r)?\\n)/, 1);
  if (out.includes("\\\\n")) out = runPerRealLine(out, "\\\\n", /(?<!\\)((?:\\\\r)?\\\\n)/, 2);
  return out;
}

function _scanDjsonBalanced(input, startIdx, openCh, closeCh) {
  let i = startIdx;
  let depth = 1;
  let inStr = false;
  const lim = input.length;
  while (i < lim && depth > 0) {
    const ch = input[i];
    if (inStr) {
      if (ch === "\\") {
        let bs = 0;
        while (i + bs < lim && input[i + bs] === "\\") bs += 1;
        if (i + bs < lim && input[i + bs] === '"') {
          if (bs % 2 === 0) {
            i += bs;
            break;
          }
          if (bs % 4 === 1) {
            inStr = false;
          }
          i += bs + 1;
          continue;
        }
        i += bs;
        continue;
      }
      if (ch === '"') {
        break;
      }
      i += 1;
      continue;
    }
    if (ch === "\\") {
      let bs = 0;
      while (i + bs < lim && input[i + bs] === "\\") bs += 1;
      if (i + bs < lim && input[i + bs] === '"') {
        if (bs % 2 === 0) {
          i += bs;
          break;
        }
        if (bs % 4 === 1) inStr = true;
        i += bs + 1;
        continue;
      }
      i += bs;
      continue;
    }
    if (ch === '"') {
      break;
    }
    if (ch === openCh) depth += 1;
    else if (ch === closeCh) depth -= 1;
    i += 1;
  }
  return { end: i, depth };
}

function _redactBoundedDjsonArrays(input) {
  if (!input.includes("[") || !input.includes('\\"')) return input;
  REDACT_DJSON_ARR_KEY_RE.lastIndex = 0;
  let out = "";
  let pos = 0;
  let m;
  while ((m = REDACT_DJSON_ARR_KEY_RE.exec(input)) !== null) {
    const arrStart = m.index + m[0].length;
    const { end: i, depth } = _scanDjsonBalanced(input, arrStart, "[", "]");
    if (depth === 0) {
      const inner = input.slice(arrStart, i - 1);
      out += input.slice(pos, arrStart);
      out += inner.trim() === '\\"[REDACTED]\\"' ? inner : '\\"[REDACTED]\\"';
      out += "]";
      pos = i;
      REDACT_DJSON_ARR_KEY_RE.lastIndex = i;
    } else {
      out += input.slice(pos, arrStart);
      out += '\\"[REDACTED]\\"';
      pos = i;
      REDACT_DJSON_ARR_KEY_RE.lastIndex = i;
    }
  }
  return pos === 0 ? input : out + input.slice(pos);
}

function _redactBoundedDjsonObjects(input) {
  if (!input.includes("{") || !input.includes('\\"')) return input;
  REDACT_DJSON_OBJ_KEY_RE.lastIndex = 0;
  let out = "";
  let pos = 0;
  let m;
  while ((m = REDACT_DJSON_OBJ_KEY_RE.exec(input)) !== null) {
    const objStart = m.index + m[0].length - 1;
    const { end: i } = _scanDjsonBalanced(input, objStart + 1, "{", "}");
    out += input.slice(pos, objStart);
    out += '\\"[REDACTED]\\"';
    pos = i;
    REDACT_DJSON_OBJ_KEY_RE.lastIndex = i;
  }
  return pos === 0 ? input : out + input.slice(pos);
}

function _redactStructuredJsonSecrets(input) {
  if ((!input.includes("{") && !input.includes("[")) || input.length > 262144) return input;
  const isJsonEnvelope = (t) =>
    (t.startsWith("{") && t.endsWith("}")) ||
    (t.startsWith("[") && t.endsWith("]")) ||
    (t.startsWith('"') && t.endsWith('"') && t.length >= 4 && (t.includes("{") || t.includes("[") || t.includes('\\"')));
  const maybeJsonLike = (s) => {
    const t = s.trim();
    if (!t || t.length < 4 || t.length > 131072) return false;
    return isJsonEnvelope(t);
  };
  const redactOneJson = (raw) => {
    if (!raw || (!raw.includes("{") && !raw.includes("["))) return { ok: false, text: raw, changed: false };
    const trimmed = raw.trim();
    if (!isJsonEnvelope(trimmed)) return { ok: false, text: raw, changed: false };
    let parsed;
    try { parsed = JSON.parse(trimmed); } catch { return { ok: false, text: raw, changed: false }; }
    let changed = false;
    let nodes = 0;
    const walk = (v, depth) => {
      if (depth > 10 || nodes > 4096 || v === null) return v;
      if (typeof v === "string") {
        if (depth < 6 && maybeJsonLike(v)) {
          try {
            const sub = JSON.parse(v.trim());
            if (sub !== null && (typeof sub === "object" || typeof sub === "string")) {
              const prevChanged = changed;
              changed = false;
              const nextSub = walk(sub, depth + 1);
              const subMutated = changed;
              changed = prevChanged || subMutated;
              if (subMutated) return JSON.stringify(nextSub);
            }
          } catch {}
        }
        if (v.includes("\n") || v.includes("\\n")) {
          const ml = _redactMultilineIndentedSecrets(v);
          if (ml !== v) {
            changed = true;
            return ml;
          }
        }
        return v;
      }
      if (typeof v !== "object") return v;
      nodes += 1;
      if (Array.isArray(v)) {
        for (let i = 0; i < v.length; i += 1) v[i] = walk(v[i], depth + 1);
        return v;
      }
      for (const k of Object.keys(v)) {
        const val = v[k];
        if (_CRED_OBJ_KEY_ONLY_RE.test(k)) {
          if (val !== null && typeof val !== "boolean" && val !== "[REDACTED]" && val !== "[REDACTED_PRIVATE_KEY]") {
            v[k] = "[REDACTED]";
            changed = true;
          }
          continue;
        }
        if (val && (typeof val === "object" || typeof val === "string")) v[k] = walk(val, depth + 1);
      }
      return v;
    };
    parsed = walk(parsed, 0);
    if (!changed) return { ok: true, text: raw, changed: false };
    try {
      const lead = raw.slice(0, raw.indexOf(trimmed[0]));
      const tailIdx = raw.lastIndexOf(trimmed[trimmed.length - 1]);
      const tail = tailIdx >= 0 ? raw.slice(tailIdx + 1) : "";
      return { ok: true, text: lead + JSON.stringify(parsed) + tail, changed: true };
    } catch {
      return { ok: true, text: raw, changed: false };
    }
  };
  const redactEmbeddedJsonInLine = (line) => {
    if (!line || line.length > 131072 || (!line.includes("{") && !line.includes("["))) return line;
    let out = "";
    let changed = false;
    let parses = 0;
    const maxParses = 64;
    let containerScans = 0;
    const maxContainerScans = 32;
    let noMoreQuotes = false;
    let i = 0;
    while (i < line.length) {
      const ch = line[i];
      if (ch === '"' && !noMoreQuotes && parses < maxParses) {
        let j = i + 1;
        let closed = false;
        while (j < line.length) {
          const c = line[j];
          if (c === "\\") { j += 2; continue; }
          if (c === '"') { closed = true; break; }
          j += 1;
        }
        if (!closed) {
          noMoreQuotes = true;
          out += ch;
          i += 1;
          continue;
        }
        const endIdx = j + 1;
        const cand = line.slice(i, endIdx);
        if (cand.length >= 4 && (cand.includes("{") || cand.includes("[") || cand.includes('\\"'))) {
          parses += 1;
          const res = redactOneJson(cand);
          if (res.ok) {
            if (res.changed) changed = true;
            out += res.changed ? res.text : cand;
            i = endIdx;
            continue;
          }
        }
        out += cand;
        i = endIdx;
        continue;
      }
      if ((ch === "{" || ch === "[") && containerScans < maxContainerScans && parses < maxParses) {
        containerScans += 1;
        const openCh = ch;
        const closeCh = ch === "{" ? "}" : "]";
        let j = i + 1;
        let depth = 1;
        let inStr = false;
        while (j < line.length && depth > 0) {
          const c = line[j];
          if (inStr) {
            if (c === "\\") { j += 2; continue; }
            if (c === '"') inStr = false;
            j += 1;
            continue;
          }
          if (c === '"') { inStr = true; j += 1; continue; }
          if (c === openCh) depth += 1;
          else if (c === closeCh) depth -= 1;
          j += 1;
        }
        if (depth === 0) {
          const endIdx = j;
          const cand = line.slice(i, endIdx);
          parses += 1;
          const res = redactOneJson(cand);
          if (res.ok) {
            if (res.changed) changed = true;
            out += res.changed ? res.text : cand;
            i = endIdx;
            continue;
          }
        }
      }
      out += ch;
      i += 1;
    }
    return changed ? out : line;
  };
  const whole = redactOneJson(input);
  if (whole.ok) return whole.changed ? whole.text : input;
  if (!input.includes("\n")) return redactEmbeddedJsonInLine(input);
  const parts = input.split(/(\r?\n)/);
  const lineCount = Math.ceil(parts.length / 2);
  if (lineCount > 2048) return input;
  let anyChanged = false;
  for (let li = 0; li < lineCount; li += 1) {
    const idx = li * 2;
    const line = parts[idx];
    if (!line || (!line.includes("{") && !line.includes("["))) continue;
    const res = redactOneJson(line);
    if (res.ok) {
      if (res.changed) {
        parts[idx] = res.text;
        anyChanged = true;
      }
    } else {
      const emb = redactEmbeddedJsonInLine(line);
      if (emb !== line) {
        parts[idx] = emb;
        anyChanged = true;
      }
    }
  }
  return anyChanged ? parts.join("") : input;
}

function redactSecrets(text) {
  let out = String(text ?? "");
  if (!out) return "";
  // Complete OR truncated/unterminated PEM private keys
  out = out.replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)/g, "[REDACTED_PRIVATE_KEY]");
  // Whole-value recursive masking for structured JSON objects/arrays under sensitive keys (e.g. {"token":{"value":"..."}})
  out = _redactStructuredJsonSecrets(out);
  // Authenticated URIs (e.g. https://user:pass@host, postgres://:secret@host)
  out = out.replace(REDACT_AUTH_URI_USER_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : `${pre}[REDACTED]${at}`));
  out = out.replace(REDACT_AUTH_URI_ANON_RE, (m, pre, pass, at) => (pass === "[REDACTED]" ? m : `${pre}[REDACTED]${at}`));
  // Bearer / Basic auth headers (avoid matching --basic flag or swallowing next CLI flag)
  out = out.replace(/(?<![-\w])(Bearer|Basic)[ \t]+((?!-)[A-Za-z0-9._~+/=\[\]-]{3,})/gi, (m, scheme, val) =>
    val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${scheme} [REDACTED]`
  );
  out = out.replace(/\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{20,}|AIza[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{12,}|AKIA[0-9A-Z]{16})\b/g, "[REDACTED]");
  // Escaped-quote assignments & linear shell-argument redaction lexer (handles composite quotes, escapes, special chars, actual cmdHead)
  out = out.replace(REDACT_ASSIGN_ESC_RE, (m, pre, val) =>
    val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}\\"[REDACTED]\\"`
  );
  // Linear shell-argument redaction lexer MUST run before REDACT_ENV_RE so --password=$(echo MAGIC) and KEY=$(...) are consumed as complete tokens.
  out = redactCliArgs(out);
  // Prefixed environment variables (e.g. OPENAI_API_KEY=..., AWS_SECRET_ACCESS_KEY="...", GH_TOKEN='...')
  out = out.replace(REDACT_ENV_RE, (m, pre, dq, sq, bare) => {
    const inner = dq ? dq.slice(1, -1) : sq ? sq.slice(1, -1) : bare;
    if (inner === "[REDACTED]" || inner === "[REDACTED_PRIVATE_KEY]" || /^(?:true|false|null|none|undefined)$/i.test(inner)) return m;
    if (dq) return `${pre}"[REDACTED]"`;
    if (sq) return `${pre}'[REDACTED]'`;
    return `${pre}[REDACTED]`;
  });
  // Double-serialized JSON log secrets (including prefixed keys like OPENAI_API_KEY / AWS_SECRET_ACCESS_KEY)
  out = out.replace(REDACT_DJSON_STR_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf === '\\"' ? '\\"' : ""}`));
  out = _redactBoundedDjsonArrays(out);
  out = _redactBoundedDjsonObjects(out);
  out = out.replace(REDACT_DJSON_NUM_RE, '$1\\"[REDACTED]\\"');
  // Array-valued JSON/JS secrets (skip already-redacted KEY=[REDACTED] placeholders so JSON stays valid)
  out = out.replace(REDACT_ARR_RE, (m, pre, inner, suf) => {
    const t = inner.trim();
    return t === '"[REDACTED]"' || t === "REDACTED" || t === "REDACTED_PRIVATE_KEY" ? m : `${pre}"[REDACTED]"${suf}`;
  });
  // Double-quoted JSON/JS secrets (including prefixed keys like OPENAI_API_KEY / AWS_SECRET_ACCESS_KEY)
  out = out.replace(REDACT_DQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf.replace(/^\\/, "")}`));
  // Single-quoted JS secrets
  out = out.replace(REDACT_SQ_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf.replace(/^\\/, "")}`));
  // Backtick-quoted JS template secrets
  out = out.replace(REDACT_BT_RE, (m, pre, val, suf) => (val === "[REDACTED]" || val === "[REDACTED_PRIVATE_KEY]" ? m : `${pre}[REDACTED]${suf === "\x60" ? "\x60" : ""}`));
  // Multi-field Cookie / Set-Cookie / Authorization / Proxy-Authorization headers whose first field is quoted
  out = out.replace(
    /(\b(?:set-)?cookie[ \t]*:[ \t]*)(?:(?:"[^"\r\n]*"|'[^'\r\n]*'|\x60[^\x60\r\n]*\x60)[ \t]*;[^\r\n]+)/gi,
    "$1[REDACTED]"
  );
  out = out.replace(
    /(\b(?:proxy-)?authorization[ \t]*:[ \t]*)(?:(?:"[^"\r\n]*"|'[^'\r\n]*'|\x60[^\x60\r\n]*\x60)[ \t]*(?:;|[ \t]+)[^\r\n]+)/gi,
    "$1[REDACTED]"
  );
  // Full-line multi-field Cookie / Set-Cookie and non-Bearer Authorization / Proxy-Authorization headers
  out = out.replace(
    /(\b(?:set-)?cookie[ \t]*[:=][ \t]*)(?![ \t]*["'\x60])([^ \t\r\n][^\r\n]{2,})/gi,
    (m, pre, val) => (val.trim() === "[REDACTED]" ? m : `${pre}[REDACTED]`)
  );
  out = out.replace(
    /(\b(?:proxy-)?authorization[ \t]*:[ \t]*)(?![ \t]*["'\x60])([^ \t\r\n][^\r\n]{2,})/gi,
    (m, pre, val) => (/^(?:(?:Bearer|Basic)[ \t]+)?\[REDACTED\]$/i.test(val.trim()) ? m : `${pre}[REDACTED]`)
  );
  // Quoted-key numeric JSON secrets
  out = out.replace(REDACT_NUM_RE, '$1"[REDACTED]"');
  // Multiline indented secret blocks (e.g. YAML/prose token:\n  DEMO_CANARY, secret: |\n  ...)
  out = _redactMultilineIndentedSecrets(out);
  // Unquoted key=value or key: value forms
  out = out.replace(REDACT_UNQUOTED_RE, (m, pre, val, offset, full) =>
    val === "[REDACTED]" ||
    val === "[REDACTED_PRIVATE_KEY]" ||
    /^(?:\\[rn])+$/.test(val) ||
    /^(?:true|false|null|none|undefined)$/i.test(val) ||
    (/^(?:Bearer|Basic)$/i.test(val) && /^[ \t]+\[REDACTED\](?:[ \t]*$|[\r\n])/i.test(full.slice(offset + m.length)))
      ? m
      : `${pre}[REDACTED]`
  );
  return out;
}
  return { redactSecrets, redactCliArgs };
})();
function t3pRedactCliArgs(text, depth = 0) {
  return _t3pRedactEngine.redactCliArgs(text, depth);
}
function t3pRedactTitleSecrets(text) {
  return _t3pRedactEngine.redactSecrets(text);
}
// <<< PRISM_REDACT_END

function t3pNextHandoffTitle(rawTitle, lang = "zh") {
  const clean = t3pRedactTitleSecrets(String(rawTitle || "").trim()) || (lang === "en" ? "Session" : "会话");
  if (lang === "en") {
    const m = /^(.*?)\s*·\s*Cont\.(?:\s*(\d+))?$/i.exec(clean);
    if (m) {
      const next = m[2] ? Number(m[2]) + 1 : 2;
      return `${m[1].trim() || "Session"} · Cont. ${next}`;
    }
    return `${clean} · Cont.`;
  }
  const mZh = /^(.*?)\s*·\s*续(\d*)$/.exec(clean);
  if (mZh) {
    const next = mZh[2] ? Number(mZh[2]) + 1 : 2;
    return `${mZh[1].trim() || "会话"} · 续${next}`;
  }
  return `${clean} · 续`;
}

function t3pIsHandoffChildCoolingDown(opts = {}) {
  if (!opts || !opts.isPrismHandoffChild) return false;
  const createdAt = t3pFinite(opts.handoffChildCreatedAt);
  const rounds = t3pFinite(opts.handoffChildRounds);
  if (createdAt === null || rounds === null) return true;
  const nowMs = t3pFinite(opts.nowMs) ?? Date.now();
  const childCooldownMs = t3pFinite(opts.childCooldownMs) ?? 120000;
  const childMinRounds = t3pFinite(opts.childMinRounds) ?? 2;
  return nowMs - createdAt < childCooldownMs || rounds < childMinRounds;
}

function t3pResolveCapsuleBudgetChars(preset, maxTokens) {
  const p = String(preset || "auto").trim().toLowerCase();
  if (p === "compact") return 3200;
  if (p === "standard") return 4800;
  if (p === "rich") return 7200;
  const max = t3pFinite(maxTokens) ?? 0;
  if (max >= 400_000) return 7200;
  if (max > 0 && max <= 132_000) return 3400;
  return 4800;
}

function t3pShouldAutoCompact(opts = {}) {
  const track = opts && opts.track ? String(opts.track) : "native-compact";
  if (!opts || opts.enabled !== true) return { allow: false, reason: "disabled" };
  // Use raw unrounded pct for threshold decisions (rounding is strictly display-only).
  const rawPct = t3pFinite(opts.pct);
  const pct = rawPct !== null ? rawPct : t3pFinite(opts.pctRounded);
  const viaCacheBreak =
    opts.shouldGuard !== true &&
    opts.cacheBreakOpportunistic === true &&
    opts.hasRecentCacheBreak === true &&
    pct !== null &&
    pct >= 72;
  if (opts.shouldGuard !== true && !viaCacheBreak) return { allow: false, reason: "below-threshold" };
  if (opts.compacting) return { allow: false, reason: "compacting" };
  if (opts.working) return { allow: false, reason: "working" };
  if (opts.justFinishedTurn !== true) return { allow: false, reason: "not-turn-end" };
  if (!opts.hasThreadId) return { allow: false, reason: "no-thread" };
  if (!opts.hasModel) return { allow: false, reason: "no-model" };
  const used = t3pFinite(opts.usedTokens);
  if (used === null || used <= 0) return { allow: false, reason: "no-tokens" };
  const nowMs = t3pFinite(opts.nowMs) ?? Date.now();
  const lastAt = t3pFinite(opts.lastCompactAt) ?? 0;
  const cooldownMs = t3pFinite(opts.cooldownMs) ?? 600000;
  if (lastAt > 0 && nowMs - lastAt < cooldownMs) return { allow: false, reason: "cooldown" };
  const blockedAt = t3pFinite(opts.blockedAtTokens) ?? 0;
  const max = t3pFinite(opts.maxTokens) ?? 0;
  if (blockedAt > 0 && max > 0) {
    const minNext = blockedAt + Math.round(max * 0.05);
    if (used < minNext) return { allow: false, reason: "plateau" };
  }
  if (track === "host-precompute") {
    return { allow: false, precompactOnly: true, reason: "host-precompute" };
  }
  if (track === "handoff") {
    if (!opts.hasProjectId) return { allow: false, reason: "no-project" };
    if (t3pIsHandoffChildCoolingDown(opts)) return { allow: false, reason: "handoff-child-guard" };
    if (opts.alreadyHandedOff) return { allow: false, reason: "already-handed-off" };
    return { allow: true, track: "handoff", reason: viaCacheBreak ? "cache-break-handoff" : "ready-handoff" };
  }
  if (opts.unsupported) return { allow: false, reason: "unsupported" };
  return { allow: true, track: "native-compact", reason: viaCacheBreak ? "cache-break-compact" : "ready" };
}

const T3P_RUNTIME_MODE_ORDER = ["approval-required", "auto-accept-edits", "auto", "full-access"];

function t3pPickSafeHandoffRuntimeMode(origMode, allowedModes, opts = {}) {
  const manual = Boolean(opts && opts.manual);
  const orig = typeof origMode === "string" ? origMode.trim().toLowerCase() : "";
  const allowedRaw = Array.isArray(allowedModes)
    ? allowedModes.map((m) => String(m || "").trim().toLowerCase()).filter(Boolean)
    : [];
  const allowed = allowedRaw.filter((m) => T3P_RUNTIME_MODE_ORDER.includes(m));
  if (!orig) {
    if (!allowed.length) return "approval-required";
    const safest = T3P_RUNTIME_MODE_ORDER.find((m) => allowed.includes(m));
    if (!safest) return undefined;
    if (safest === "full-access") return manual ? "full-access" : undefined;
    return safest;
  }
  if (!allowed.length) {
    return T3P_RUNTIME_MODE_ORDER.includes(orig) ? orig : "approval-required";
  }
  if (allowed.includes(orig)) return orig;
  const origRank = T3P_RUNTIME_MODE_ORDER.indexOf(orig);
  if (origRank >= 0) {
    // Pick the most permissive allowed mode that does NOT exceed the original mode's privilege rank.
    for (let r = origRank; r >= 0; r -= 1) {
      if (allowed.includes(T3P_RUNTIME_MODE_ORDER[r])) return T3P_RUNTIME_MODE_ORDER[r];
    }
  }
  if (manual) {
    return T3P_RUNTIME_MODE_ORDER.find((m) => allowed.includes(m));
  }
  return undefined;
}

const T3P_SAFE_HEX_RE = /^#[0-9a-fA-F]{6}$/;

function t3pResolveDynamicAccentHex(driver, model, providers) {
  const list = Array.isArray(providers) ? providers : [];
  if (!list.length) return "";
  const d = String(driver || "").trim().toLowerCase();
  const m = String(model || "").trim().toLowerCase();
  const match =
    list.find((p) => {
      if (!p || typeof p !== "object" || p.enabled === false) return false;
      const pid = String(p.instanceId || "").trim().toLowerCase();
      const pd = String(p.driver || "").trim().toLowerCase();
      if (d && (pid === d || pd === d)) return true;
      if (m && Array.isArray(p.models)) {
        return p.models.some((x) => String(typeof x === "string" ? x : x?.slug || x?.id || "").trim().toLowerCase() === m);
      }
      return false;
    }) || null;
  const hex = typeof match?.accentColor === "string" ? match.accentColor.trim() : "";
  return T3P_SAFE_HEX_RE.test(hex) ? hex : "";
}

function t3pComputeXRayAdvice(xray, pctRounded, tr, opts = {}) {
  const cats = xray && Array.isArray(xray.categories) ? xray.categories : [];
  if (!cats.length || !(xray.totalEstimatedTokens > 0)) return null;
  const sorted = [...cats].filter((c) => c && c.tokens > 0).sort((a, b) => b.tokens - a.tokens);
  const top = sorted[0];
  if (!top) return null;
  const names = {
    user: tr("用户消息", "User messages"),
    assistant: tr("助手回复", "Assistant replies"),
    commands: tr("命令日志", "Command output"),
    tools: tr("工具返回", "Tool output"),
    reasoning: tr("推理记录", "Reasoning"),
  };
  const label = names[top.id] || top.id;
  const pctVal = Number.isFinite(pctRounded) ? pctRounded : 0;
  const isCritical = pctVal >= 70;
  const isSevere = pctVal >= 85;
  const topTok = typeof t3pFmtTok === "function" ? t3pFmtTok(top.tokens) : `${Math.round(top.tokens / 1000)}K`;
  const breakAt = t3pFinite(opts?.cacheBreakAt);
  const nowMs = t3pFinite(opts?.nowMs) ?? Date.now();
  const breakAgeSec = breakAt !== null ? (nowMs - breakAt) / 1000 : null;
  const freshBreak = Boolean(opts && opts.cacheBreak && (breakAgeSec === null || (breakAgeSec >= 0 && breakAgeSec <= 180)));
  if (isSevere) {
    return {
      level: "crit",
      topId: top.id,
      topPct: top.pct,
      ...(freshBreak ? { cacheBreakTiming: true } : {}),
      text: freshBreak
        ? tr(
            `${label} ${top.pct}% (~${topTok}) 且缓存刚断层，立即压缩/接力`,
            `${label} ${top.pct}% (~${topTok}) + cache break — compact now`
          )
        : tr(
            `${label} ${top.pct}% (~${topTok})，点「接力」满血续跑`,
            `${label} ${top.pct}% (~${topTok}) — hand off to 0%`
          ),
    };
  }
  if (freshBreak && pctVal >= 72) {
    return {
      level: "warn",
      topId: top.id,
      topPct: top.pct,
      cacheBreakTiming: true,
      text: tr(
        "缓存刚断层，此刻压缩/接力最省成本",
        "Cache just broke — ideal time to compact"
      ),
    };
  }
  const staleCount = Number(xray.staleReads) || 0;
  if (staleCount >= 2 && pctVal >= 55) {
    return {
      level: "warn",
      topId: top.id,
      topPct: top.pct,
      staleReads: staleCount,
      text: tr(
        `发现 ${staleCount} 处修改前旧读，压缩可立即回收`,
        `${staleCount} stale pre-edit reads — compact to reclaim`
      ),
    };
  }
  if (isCritical) {
    return {
      level: "warn",
      topId: top.id,
      topPct: top.pct,
      text: tr(
        `${label} ${top.pct}% (~${topTok})，点「接力」满血续跑`,
        `${label} ${top.pct}% (~${topTok}) — hand off to 0%`
      ),
    };
  }
  return {
    level: "info",
    topId: top.id,
    topPct: top.pct,
    text: tr(
      `最高：${label} ${top.pct}% (~${topTok})，容量健康`,
      `Top: ${label} ${top.pct}% (~${topTok}) — healthy`
    ),
  };
}

function t3pFormatProjectMemoryBrief(memory, lang = "zh") {
  if (!memory || typeof memory !== "object") return "";
  const isEn = lang === "en";
  const clean = (v, cap = 200) => {
    const raw = String(v ?? "").replace(/\s+/g, " ").trim();
    const redacted = typeof t3pRedactTitleSecrets === "function" ? t3pRedactTitleSecrets(raw) : raw;
    return redacted.slice(0, cap);
  };
  const projectKey = clean(memory.projectKey || "project", 80) || "project";
  const srcParts = [clean(memory.lastDriver, 32), clean(memory.lastModel, 64)].filter(Boolean);
  const srcLabel = srcParts.length ? srcParts.join(" / ") : isEn ? "previous agent" : "上一引擎";
  const branchStr = clean(memory.branch, 80);
  const updatedStr = clean(memory.updatedAt, 32);
  const lines = [
    isEn ? `# Project Handoff Memory · ${projectKey}` : `# 项目接棒记忆 · ${projectKey}`,
    isEn
      ? `> Source: \`${srcLabel}\`${branchStr ? ` · branch: \`${branchStr}\`` : ""}${updatedStr ? ` · ${updatedStr}` : ""}. Verify disk files before editing.`
      : `> 来源引擎：\`${srcLabel}\`${branchStr ? ` · 分支：\`${branchStr}\`` : ""}${updatedStr ? ` · ${updatedStr}` : ""}。修改前请先核对磁盘实盘。`,
  ];
  const goal = clean(memory.goal, 240);
  if (goal) {
    lines.push("", isEn ? `## Goal\n- ${goal}` : `## 目标\n- ${goal}`);
  }
  const addBullets = (zhTitle, enTitle, arr, max) => {
    const items = Array.isArray(arr) ? arr.map((x) => clean(x, 180)).filter(Boolean).slice(0, max) : [];
    if (!items.length) return;
    lines.push("", `## ${isEn ? enTitle : zhTitle}`, ...items.map((x) => `- ${x}`));
  };
  addBullets("已验证", "Verified", memory.verified, 6);
  addBullets("已排除死路", "Dead Ends", memory.deadEnds, 5);
  addBullets("待办", "Pending Todos", memory.todos, 6);
  const entities = Array.isArray(memory.lockedEntities)
    ? memory.lockedEntities.map((x) => clean(x, 80)).filter(Boolean).slice(0, 8)
    : [];
  if (entities.length) {
    lines.push("", `## ${isEn ? "Locked Entities" : "锁死事实"}`, `- ${entities.join(" · ")}`);
  }
  const refs = Array.isArray(memory.refIds)
    ? memory.refIds.map((x) => clean(x, 64)).filter(Boolean).slice(0, 4)
    : [];
  if (refs.length) {
    lines.push("", `## ${isEn ? "CCR Refs" : "CCR 原文指针"}`, `- ${refs.map((r) => `\`${r}\``).join(", ")}`);
  }
  return lines.join("\n");
}


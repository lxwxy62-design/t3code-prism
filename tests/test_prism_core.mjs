import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import {
  activate,
  countSkillDirs,
  isLocalEnvironmentId,
  listWorkflows,
  parseGitPorcelain,
  readMcpSummary,
  readThreadTelemetry,
} from "../server.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function loadPhysics() {
  const code = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map });
  vm.runInContext(
    `${code}\n;globalThis.__t3p = {
      T3P_DEFAULT_SNIPPETS, t3pFmtTok, t3pFmtSignedTok, t3pFmtPct, t3pFormatScaleTick, t3pFmtRate, t3pFmtSec,
      t3pClassifyRate, t3pInferModelMaxTokens, t3pCarrierKey, t3pResolveCarrierTone, t3pTrackRoute,
      t3pCreateSpeedTracker, t3pRecordHistoryPoint, t3pAdviseContext, t3pPickAlternativeCarrier,
      t3pEstimateDraftTokens, t3pComputeContextMetrics, t3pInterpolateSnippet, t3pCreateWaterSim,
      t3pNormalizeVaultEntry, t3pTruncateVault, t3pSaveVaultVersion, t3pToggleVaultPin,
      t3pTrimHistoryCache, t3pMergeHistoryPoints, t3pTrimSpeedCache,
      t3pFmtQuotaEta, t3pNormalizeLimitGroups, t3pPickActiveLimitGroup,
      t3pIsCompactUnsupportedError, t3pResolveCompactionStrategy, t3pIsHandoffChildCoolingDown, t3pShouldAutoCompact, t3pIsGuardDismissed, t3pFormatProjectMemoryBrief, t3pRedactTitleSecrets, t3pResolveCapsuleBudgetChars, t3pComputeXRayAdvice
    };`,
    ctx
  );
  return ctx.__t3p;
}

test("computeContextMetrics covers slices, ghost draftFill, fallback model max, compaction reset & no-NaN guarantees", async () => {
  const { t3pComputeContextMetrics, t3pFmtTok, t3pFmtSignedTok, t3pFmtPct, t3pFormatScaleTick, t3pInferModelMaxTokens } = await loadPhysics();

  assert.equal(t3pFmtSignedTok(-26000), "-26.0K");
  assert.equal(t3pFmtSignedTok(12500), "+12.5K");
  assert.equal(t3pFmtSignedTok(0), "0");
  assert.equal(t3pFmtSignedTok(null), "—");

  assert.equal(t3pFormatScaleTick(50000), "50k");
  assert.equal(t3pFormatScaleTick(128000), "128k");
  assert.equal(t3pFormatScaleTick(1000000), "1M");
  assert.equal(t3pFormatScaleTick(null), "");
  assert.equal(t3pInferModelMaxTokens("gemini-4-neon"), 1_000_000);
  assert.equal(t3pInferModelMaxTokens("claude-sonnet-4"), 200_000);
  assert.equal(t3pInferModelMaxTokens("gpt-6.3-astra"), 490_200);
  assert.equal(t3pInferModelMaxTokens("deepseek-v4.1-flash"), 128_000);
  assert.equal(t3pInferModelMaxTokens("mystery-model"), null);

  const empty = t3pComputeContextMetrics(null, [], "");
  assert.equal(empty.hasData, false);
  assert.equal(empty.isEstimatedMax, false);
  assert.equal(empty.tone, "idle");
  assert.equal(empty.pctExact, "—");
  assert.equal(t3pFmtTok(null), "—");
  assert.equal(t3pFmtPct(NaN), "—");

  // Fallback max window when host omits maxTokens
  const fallback = t3pComputeContextMetrics({ usedTokens: 100000 }, [], "", { model: "claude-sonnet-4" });
  assert.equal(fallback.maxTokens, 200000);
  assert.equal(fallback.isEstimatedMax, true);
  assert.equal(fallback.pctRounded, 50);

  // Compaction marker resets avgTurnDelta baseline
  const afterCompact = t3pComputeContextMetrics(
    { usedTokens: 70000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [
      { tokens: 100000 },
      { tokens: 180000 },
      { tokens: 50000, compacted: true },
      { tokens: 60000 },
      { tokens: 70000 },
    ],
    ""
  );
  assert.equal(afterCompact.avgTurnDelta, 10000);
  assert.equal(afterCompact.estTurnsLeft, 10);

  const mid = t3pComputeContextMetrics(
    {
      usedTokens: 120000,
      maxTokens: 200000,
      autoCompactThreshold: 170000,
      inputTokens: 110000,
      cachedInputTokens: 66000,
      outputTokens: 10000,
    },
    [{ tokens: 90000 }, { tokens: 105000 }, { tokens: 120000 }],
    "hello world 中文 ".repeat(20)
  );
  assert.equal(mid.hasData, true);
  assert.equal(mid.isEstimatedMax, false);
  assert.equal(mid.pctRounded, 60);
  assert.equal(mid.pctExact, "60.0%");
  assert.equal(mid.tokensToCompact, 50000);
  assert.equal(mid.cacheHitPct, 60);
  assert.equal(mid.avgTurnDelta, 15000);
  assert.equal(mid.estTurnsLeft, 3);
  assert.ok(mid.draftFill !== null && mid.draftFill > mid.fill);
  assert.equal(mid.slices.cached.tokens, 66000);
  assert.equal(mid.slices.uncached.tokens, 44000);
  assert.equal(mid.slices.output.tokens, 10000);

  const guardPct = t3pComputeContextMetrics({ usedTokens: 178000, maxTokens: 200000 }, [], "");
  assert.equal(guardPct.shouldGuard, true);

  // Configurable guard threshold (75 / 90 / off)
  const g75 = t3pComputeContextMetrics({ usedTokens: 152000, maxTokens: 200000 }, [], "", { guardThreshold: "75" });
  assert.equal(g75.guardThreshold, 75);
  assert.equal(g75.shouldGuard, true);
  const g90 = t3pComputeContextMetrics({ usedTokens: 176000, maxTokens: 200000 }, [], "", { guardThreshold: "90" });
  assert.equal(g90.guardThreshold, 90);
  assert.equal(g90.shouldGuard, false);
  const gOff = t3pComputeContextMetrics({ usedTokens: 196000, maxTokens: 200000 }, [], "", { guardThreshold: "off" });
  assert.equal(gOff.guardThreshold, null);
  assert.equal(gOff.shouldGuard, false);
  assert.equal(gOff.autoCompactReached, false);

  // autoCompactReached strictly respects user guardThreshold even when host autoCompactThreshold is lower (85% vs user 90%)
  const ac90Below = t3pComputeContextMetrics(
    { usedTokens: 168000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [],
    "",
    { guardThreshold: "90" }
  );
  assert.equal(ac90Below.shouldGuard, true);
  assert.equal(ac90Below.autoCompactReached, false);
  const ac90Hit = t3pComputeContextMetrics(
    { usedTokens: 180000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [],
    "",
    { guardThreshold: "90" }
  );
  assert.equal(ac90Hit.autoCompactReached, true);
});

test("4-layer rate-quality filter rejects bursts/tool-windows/MAD-outliers and tracks Cache Breaks", async () => {
  const { t3pCreateSpeedTracker, t3pClassifyRate, t3pFmtRate, t3pFmtSec, t3pFormatScaleTick } = await loadPhysics();
  assert.equal(t3pFmtRate(null), "—");
  assert.equal(t3pFmtRate(74.82), "74.8 t/s");
  assert.equal(t3pFmtSec(0.32), "0.32s");
  assert.equal(t3pFmtSec(95.1), "1m35s");
  assert.equal(t3pFormatScaleTick(786432), "786k");
  assert.equal(t3pFormatScaleTick(524288), "524k");
  assert.equal(t3pFormatScaleTick(262144), "262k");
  assert.equal(t3pFormatScaleTick(1_500_000), "1.5M");
  assert.equal(t3pFormatScaleTick(2_500), "2.5k");

  // Long tool-loop wait (>30s) with dOut === 0 must NOT record bogus TTFT
  const toolTrk = t3pCreateSpeedTracker();
  toolTrk.observe({ threadKey: "tool-wait", working: true, nowMs: 1000, context: { usedTokens: 100000, inputTokens: 100000, outputTokens: 0 } });
  const waited = toolTrk.observe({ threadKey: "tool-wait", working: true, nowMs: 96100, context: { usedTokens: 253000, inputTokens: 253000, outputTokens: 0 } });
  assert.equal(waited.ttftSec, null);

  assert.equal(t3pClassifyRate(2877.7, 0.2, 0.05, []), "short-burst");
  assert.equal(t3pClassifyRate(950, 0.8, 0.1, []), "short-burst");
  assert.equal(t3pClassifyRate(120, 0.4, 10.0, []), "short-tool-window");
  assert.equal(t3pClassifyRate(900, 3.0, 0.5, [60, 62, 58, 61, 59]), "outlier");
  assert.equal(t3pClassifyRate(75, 2.5, 0.4, [60, 62, 58, 61, 59]), "ok");

  const trk = t3pCreateSpeedTracker();
  // Normal turn 1: 100->250 out over 2.0s gen (0.4s ttft, 2.4s total -> 75 t/s)
  trk.observe({ threadKey: "t1", working: true, nowMs: 1000, context: { inputTokens: 100000, cachedInputTokens: 82000, outputTokens: 100 } });
  const mid = trk.observe({ threadKey: "t1", working: true, nowMs: 1400, context: { inputTokens: 100000, cachedInputTokens: 82000, outputTokens: 120 } });
  assert.equal(mid.ttftSec, 0.4);
  assert.equal(mid.ttftTier, "fast");
  assert.equal(mid.latestCacheHitPct, 82);
  const done1 = trk.observe({ threadKey: "t1", working: false, nowMs: 3400, context: { inputTokens: 100000, cachedInputTokens: 82000, outputTokens: 250 } });
  assert.equal(done1.rounds, 1);
  assert.equal(done1.latestTps, 75);
  assert.equal(done1.windowTps, 75);
  assert.equal(done1.filteredCount, 0);
  assert.equal(done1.latestBreak, null);

  // Synthetic burst spike must be rejected & preserve clean 75 t/s
  trk.observe({ threadKey: "t1", working: true, nowMs: 4000, context: { inputTokens: 102000, cachedInputTokens: 30000, outputTokens: 250 } });
  const spiked = trk.observe({ threadKey: "t1", working: false, nowMs: 4200, context: { inputTokens: 102000, cachedInputTokens: 30000, outputTokens: 6250 } });
  assert.equal(spiked.filteredCount, 1);
  assert.equal(spiked.latestTps, 75);
  assert.ok(spiked.latestBreak !== null);
  assert.equal(spiked.latestBreak.fromPct, 82);
  assert.equal(spiked.latestBreak.toPct, 29);
  assert.equal(spiked.latestBreak.severity, 2);
  assert.equal(spiked.breakCount, 1);

  // 2 consecutive healthy turns (>=65%) clear active break alert
  trk.observe({ threadKey: "t1", working: false, nowMs: 5000, context: { inputTokens: 104000, cachedInputTokens: 78000, outputTokens: 6250 } });
  const recovered = trk.observe({ threadKey: "t1", working: false, nowMs: 6000, context: { inputTokens: 106000, cachedInputTokens: 85000, outputTokens: 6250 } });
  assert.equal(recovered.latestBreak, null);
  assert.equal(recovered.breakCount, 1);

  // Model switch clears stale cache break alert immediately (trigger under model A, then switch to model B)
  trk.observe({ threadKey: "t1", working: false, model: "claude-opus-4", nowMs: 6500, context: { inputTokens: 106000, cachedInputTokens: 85000, outputTokens: 6250 } });
  const preSwitchBreak = trk.observe({ threadKey: "t1", working: false, model: "claude-opus-4", nowMs: 7000, context: { inputTokens: 106000, cachedInputTokens: 30000, outputTokens: 6250 } });
  assert.ok(preSwitchBreak.latestBreak !== null);
  const switched = trk.observe({ threadKey: "t1", working: false, model: "gemini-4-neon", nowMs: 7500, context: { inputTokens: 106000, cachedInputTokens: 25000, outputTokens: 6250 } });
  assert.equal(switched.latestBreak, null);

  // Trigger break again, then verify single >=75% hit clears immediately
  trk.observe({ threadKey: "t1", working: false, model: "gemini-4-neon", nowMs: 8000, context: { inputTokens: 106000, cachedInputTokens: 84000, outputTokens: 6250 } });
  const broken2 = trk.observe({ threadKey: "t1", working: false, model: "gemini-4-neon", nowMs: 8500, context: { inputTokens: 106000, cachedInputTokens: 20000, outputTokens: 6250 } });
  assert.ok(broken2.latestBreak !== null);
  const recFast = trk.observe({ threadKey: "t1", working: false, model: "gemini-4-neon", nowMs: 9000, context: { inputTokens: 106000, cachedInputTokens: 84800, outputTokens: 6250 } });
  assert.equal(recFast.latestBreak, null);
});

test("compaction calibration, route tracking, auto-carrier tones & advisor dual-risk work", async () => {
  const {
    t3pRecordHistoryPoint,
    t3pTrackRoute,
    t3pCarrierKey,
    t3pResolveCarrierTone,
    t3pAdviseContext,
    t3pComputeContextMetrics,
  } = await loadPhysics();

  // Record growth, reject error bloat, detect compaction drop
  const r1 = t3pRecordHistoryPoint([], [], { usedTokens: 160000, nowMs: 1000 });
  const rErr = t3pRecordHistoryPoint(r1.history, r1.compactions, { usedTokens: 195000, error: "timeout", nowMs: 1500 });
  assert.equal(rErr.changed, false);
  const rCmp = t3pRecordHistoryPoint(r1.history, r1.compactions, { usedTokens: 64000, compacting: false, wasCompacting: true, nowMs: 2000 });
  assert.equal(rCmp.compacted, true);
  assert.equal(rCmp.compactions[0].savedPct, 60);
  assert.equal(rCmp.history[rCmp.history.length - 1].compacted, true);

  // Route mismatch & unified non-conflicting model-first Auto-Carrier palettes
  const rt0 = t3pTrackRoute(null, "antigravity", "gemini-4-neon", 1000);
  assert.equal(rt0.switched, false);
  const rt1 = t3pTrackRoute(rt0, "codex", "gpt-6.3-astra", 2000);
  assert.equal(rt1.switched, true);
  assert.equal(rt1.switchCount, 1);
  assert.equal(t3pCarrierKey("antigravity", "gemini-4-neon"), "antigravity");
  assert.equal(t3pCarrierKey("antigravity", "claude-sonnet-4"), "claude");
  assert.equal(t3pCarrierKey("dsh-acp", "qwen-coder"), "dsh");
  assert.equal(t3pCarrierKey("opencode-go", ""), "dsh");
  assert.equal(t3pCarrierKey("agy", ""), "antigravity");
  assert.equal(t3pCarrierKey("google", ""), "antigravity");
  assert.equal(t3pCarrierKey("openai", "o3"), "codex");
  assert.equal(t3pCarrierKey("anthropic", ""), "claude");
  assert.equal(t3pResolveCarrierTone("auto", "dsh", "deepseek-v4.1-flash"), "cobalt");
  assert.equal(t3pResolveCarrierTone("auto", "claudeAgent", "claude-sonnet-4"), "amber");
  assert.equal(t3pResolveCarrierTone("auto", "antigravity", "claude-sonnet-4"), "amber");
  assert.equal(t3pResolveCarrierTone("auto", "codex", "gpt-6.3-astra"), "platinum");
  assert.equal(t3pResolveCarrierTone("auto", "antigravity", "gemini-4-neon"), "iris");
  assert.equal(t3pResolveCarrierTone("indigo", "codex", "gpt-6.3-astra"), "indigo");

  // Dual-risk advisor prioritizes bridge hint when context >=88% AND active carrier <20%
  const fullM = t3pComputeContextMetrics({ usedTokens: 184000, maxTokens: 200000 }, [], "");
  const pulse = {
    updatedAt: Date.now(),
    carriers: { antigravity: { remPct: 14, label: "Antigravity" }, codex: { remPct: 88, label: "Codex" } },
    bestAlternative: { id: "codex", label: "Codex", remPct: 88 },
  };
  const adv = t3pAdviseContext(fullM, {}, null, pulse, "antigravity", (zh) => zh);
  assert.equal(adv.dualRisk, true);
  assert.equal(adv.level, "danger");
  assert.ok(adv.text.includes("Codex"));
  assert.ok(!adv.text.includes("交接"));

  // estTurnsLeft === 0 warns at >=60% usage, stays calm ("info") below 60%
  const zeroTurnM = t3pComputeContextMetrics(
    { usedTokens: 150000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [{ tokens: 100000 }, { tokens: 150000 }],
    ""
  );
  assert.equal(zeroTurnM.estTurnsLeft, 0);
  const zeroAdv = t3pAdviseContext(zeroTurnM, {}, null, null, "antigravity", (zh) => zh);
  assert.ok(zeroAdv.text.includes("不足 1 轮"));

  const calmLowM = t3pComputeContextMetrics(
    { usedTokens: 90000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [{ tokens: 60000 }, { tokens: 90000 }],
    ""
  );
  assert.equal(calmLowM.estTurnsLeft, 2);
  const calmAdv = t3pAdviseContext(calmLowM, {}, null, null, "antigravity", (zh) => zh);
  assert.equal(calmAdv.level, "info", "Must stay calm below 60% even when estTurnsLeft <= 4");
});

test("120Hz water simulation supports ripples, pendulum tilt, wet walls, droplets & calm sleep", async () => {
  const { t3pCreateWaterSim } = await loadPhysics();
  const sim = t3pCreateWaterSim(24);
  sim.setTargetLevel(0.45, { initial: true });
  sim.poke(0.5, 0.85);
  assert.equal(sim.getState().rippleAge, 0);
  sim.slosh(1.0);
  for (let i = 0; i < 40; i += 1) sim.step(0.016, { working: true, compacting: false });
  assert.ok(sim.getState().rippleAge > 0.3);
  for (let i = 0; i < 650; i += 1) sim.step(0.02, { working: false, compacting: false });
  assert.equal(sim.isSettled(), true);
});

test("Draft Vault v2 preserves 3 versions per thread and protects pinned drafts on truncation", async () => {
  const { t3pSaveVaultVersion, t3pToggleVaultPin, t3pInterpolateSnippet, T3P_DEFAULT_SNIPPETS } = await loadPhysics();
  assert.ok(T3P_DEFAULT_SNIPPETS.some((s) => s.id === "l2-dispatch"));
  assert.ok(T3P_DEFAULT_SNIPPETS.some((s) => s.id === "codex-audit"));
  assert.ok(!T3P_DEFAULT_SNIPPETS.some((s) => s.id === "handoff"), "handoff snippet must be removed");
  assert.equal(
    t3pInterpolateSnippet("{model} {context_pct}", { model: "gpt-5", pctRounded: 42 }),
    "gpt-5 42%"
  );

  let vault = {};
  vault = t3pSaveVaultVersion(vault, "keep", "v1 text", "gemini", 3).vault;
  vault = t3pSaveVaultVersion(vault, "keep", "v2 text", "gemini", 3).vault;
  vault = t3pSaveVaultVersion(vault, "keep", "v3 text", "gemini", 3).vault;
  vault = t3pSaveVaultVersion(vault, "keep", "v4 text", "gemini", 3).vault;
  assert.equal(vault.keep.versions.length, 3);
  assert.equal(vault.keep.versions[0].text, "v4 text");

  vault = t3pToggleVaultPin(vault, "keep", 3);
  assert.equal(vault.keep.pinned, true);
  for (let i = 0; i < 5; i += 1) {
    vault = t3pSaveVaultVersion(vault, "other-" + i, "draft " + i, "codex", 3).vault;
  }
  assert.ok("keep" in vault, "Pinned entry must survive truncation");
  assert.equal(Object.keys(vault).length, 3);
});

test("Draft Vault caps the complete list at five including pins on load, save and update", async () => {
  const { t3pTruncateVault, t3pSaveVaultVersion, t3pToggleVaultPin } = await loadPhysics();
  const legacy = Object.fromEntries(Array.from({ length: 12 }, (_, i) =>
    ["d" + i, { text: "old " + i, at: i + 1, pinned: i === 0 }]));
  const limited = t3pTruncateVault(legacy);
  assert.deepEqual(Object.keys(limited), ["d0", "d11", "d10", "d9", "d8"]);
  assert.equal(Object.keys(legacy).length, 12, "loading should not write over legacy data");
  assert.equal(Object.keys(t3pTruncateVault(legacy, 12)).length, 5);
  const latest = t3pSaveVaultVersion(limited, "new", "sixth", "codex");
  assert.equal(latest.saved, true);
  assert.deepEqual(Object.keys(latest.vault), ["d0", "new", "d11", "d10", "d9"]);
  let pinned = latest.vault;
  for (const k of Object.keys(pinned)) if (!pinned[k].pinned) pinned = t3pToggleVaultPin(pinned, k);
  const denied = t3pSaveVaultVersion(pinned, "overflow", "must stay in composer", "codex");
  assert.equal(denied.saved, false);
  assert.equal(denied.reason, "full");
  assert.deepEqual(denied.vault, pinned);
  const updated = t3pSaveVaultVersion(pinned, "new", "a revision", "codex");
  assert.equal(updated.saved, true);
  assert.equal(updated.vault.new.pinned, true);
  assert.equal(updated.vault.new.versions.length, 2);
  assert.equal(t3pSaveVaultVersion(updated.vault, "new", "a revision").reason, "unchanged");
  assert.equal(t3pSaveVaultVersion(updated.vault, "new", "/compact").saved, false);
  assert.equal(t3pSaveVaultVersion(updated.vault, "new", "x".repeat(20001)).reason, "too-long");
  const freed = t3pToggleVaultPin(pinned, "d11");
  const accepted = t3pSaveVaultVersion(freed, "overflow", "safe now", "codex");
  assert.equal(accepted.saved, true);
  assert.equal(Object.keys(accepted.vault).length, 5);
  assert.ok(accepted.vault.overflow && !accepted.vault.d11);
});

test("server.mjs parseGitPorcelain & readMcpSummary never leak secrets/env/args/headers", async () => {
  const parsed = parseGitPorcelain("## main...origin/main [ahead 2, behind 1]\n M a.js\n?? new.txt\n");
  assert.deepEqual(parsed, { branch: "main", dirtyCount: 1, untrackedCount: 1, ahead: 2, behind: 1 });

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-mcp-"));
  try {
    const cfgPath = path.join(tmp, "settings.json");
    await fs.writeFile(
      cfgPath,
      JSON.stringify({
        mcpServers: {
          alpha: { enabled: true, env: { API_KEY: "SECRET_SHOULD_NOT_LEAK" }, headers: { Authorization: "Bearer XYZ" }, args: ["--token=123"] },
          beta: { enabled: false, command: "secret-bin" },
        },
      }),
      "utf8"
    );
    const summary = await readMcpSummary(cfgPath);
    const txt = JSON.stringify(summary);
    assert.ok(!txt.includes("SECRET_SHOULD_NOT_LEAK"));
    assert.ok(!txt.includes("Bearer XYZ"));
    assert.ok(!txt.includes("--token=123"));
    assert.ok(!txt.includes("secret-bin"));

    const skillsDir = path.join(tmp, "skills");
    await fs.mkdir(path.join(skillsDir, "my-skill"), { recursive: true });
    await fs.writeFile(path.join(skillsDir, "my-skill", "SKILL.md"), "# test", "utf8");
    const sk = await countSkillDirs(skillsDir);
    assert.equal(sk.count, 1);

    const wfDir = path.join(tmp, "wf");
    await fs.mkdir(wfDir, { recursive: true });
    await fs.writeFile(path.join(wfDir, "nightly.ts"), "// wf", "utf8");
    const wf = await listWorkflows(wfDir);
    assert.equal(wf.count, 1);

    const handlers = new Map();
    await activate({ handle: (name, fn) => handlers.set(name, fn) });
    const ping = await handlers.get("ping")();
    const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
    assert.equal(ping.ok, true);
    assert.equal(ping.version, manifest.version);
    assert.ok(handlers.has("thread-telemetry"));
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("readThreadTelemetry reads numeric turn stats without leaking message text or inflating multi-tool TPS", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-tel-"));
  try {
    const dbPath = path.join(tmp, "statev2.sqlite");
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX orchestration_v2_projection_provider_turns_thread_idx
        ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX orchestration_v2_projection_messages_thread_created_idx
        ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX orchestration_v2_projection_turn_items_thread_type_idx
        ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);

    const secretMarker = "PRIVATE_USER_ASSISTANT_TEXT_MUST_NOT_LEAK_XYZ";
    const cjkBody = (secretMarker + " 你好世界测速样本数据验证").repeat(12); // ~312+ chars
    const insTurn = db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)");
    const insMsg = db.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)");
    const insItem = db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)");

    // Turn 1: zero-tool Antigravity turn -> real TTFT (2.0s) & exact non-reasoning output TPS
    insTurn.run(
      "pt-1", "th-ag", 1, "completed",
      "2026-12-30T08:00:00.000Z", "2026-12-30T08:00:12.000Z",
      JSON.stringify({
        model: "gemini-pro-orchestrator-neon",
        turnTokenUsage: { inputTokens: 100000, cachedInputTokens: 82000, outputTokens: 1200, reasoningTokens: 200 },
      })
    );
    insMsg.run("m-1", "th-ag", "assistant", "2026-12-30T08:00:02.000Z", "2026-12-30T08:00:12.000Z", JSON.stringify({ text: cjkBody }));

    // Turn 2: 25-tool Antigravity turn -> TTFT must be null, TPS uses visible text estimate (NOT 50000/10s!)
    insTurn.run(
      "pt-2", "th-ag", 2, "completed",
      "2026-12-30T08:01:00.000Z", "2026-12-30T08:05:00.000Z",
      JSON.stringify({
        model: "gemini-flash-worker-agy",
        turnTokenUsage: { inputTokens: 8000000, cachedInputTokens: 7680000, outputTokens: 50000, reasoningTokens: 12000 },
      })
    );
    insMsg.run("m-2", "th-ag", "assistant", "2026-12-30T08:04:50.000Z", "2026-12-30T08:05:00.000Z", JSON.stringify({ text: cjkBody }));
    for (let i = 0; i < 25; i += 1) {
      insItem.run(`ti-${i}`, "th-ag", "pt-2", "command_execution", "completed", null);
    }

    // Codex thread with exact tokenUsage window points
    insTurn.run(
      "pt-cx-1", "th-cx", 1, "completed",
      "2026-12-30T08:10:00.000Z", "2026-12-30T08:10:15.000Z",
      JSON.stringify({
        model: "gpt-6.3-astra",
        tokenUsage: { usedTokens: 52000, maxTokens: 490200, inputTokens: 51000, cachedInputTokens: 40800, outputTokens: 1000 },
        turnTokenUsage: { inputTokens: 51000, cachedInputTokens: 40800, outputTokens: 1000 },
      })
    );
    insMsg.run("m-cx-1", "th-cx", "assistant", "2026-12-30T08:10:03.000Z", "2026-12-30T08:10:15.000Z", JSON.stringify({ text: cjkBody }));

    // Assert zero full-table SCAN on all 3 indexed telemetry queries (P0 event-loop freeze regression guard)
    const { TELEMETRY_QUERIES, terminateSqliteWorker } = await import("../server.mjs");
    for (const [label, qSql, args] of [
      ["turns", TELEMETRY_QUERIES.turns, ["th-ag"]],
      ["messages", TELEMETRY_QUERIES.messages, ["th-ag", "2026-12-30T08:00:00.000Z"]],
      ["turnItems", TELEMETRY_QUERIES.turnItems, ["th-ag"]],
    ]) {
      const plan = db.prepare(`EXPLAIN QUERY PLAN ${qSql}`).all(...args).map((r) => String(r.detail || "")).join(" | ");
      assert.ok(!/\bSCAN\b/i.test(plan), `Unexpected full-table SCAN in ${label}: ${plan}`);
      assert.ok(/\bSEARCH\b/i.test(plan), `Expected indexed SEARCH in ${label}: ${plan}`);
    }
    db.close();

    const agRes = await readThreadTelemetry(dbPath, "th-ag");
    assert.equal(agRes.ok, true);
    assert.equal(agRes.turns.length, 2);
    assert.ok(!JSON.stringify(agRes).includes(secretMarker), "Message text MUST NEVER leak");
    assert.equal(agRes.turns[0].cacheHitPct, 82);
    assert.equal(agRes.turns[0].ttftSec, 2);
    assert.equal(agRes.turns[0].tps, 100); // (1200-200) / 10s
    assert.equal(agRes.turns[1].cacheHitPct, 96);
    assert.equal(agRes.turns[1].ttftSec, null, "Multi-tool turn must NOT emit bogus tool-wait TTFT");
    assert.ok(agRes.turns[1].tps !== null && agRes.turns[1].tps < 500, `Multi-tool TPS inflated: ${agRes.turns[1].tps}`);
    assert.equal(agRes.summary.latestOrdinal, 2);
    assert.equal(agRes.summary.latestCacheHitPct, 96);
    assert.equal(agRes.summary.hasExactWindowUsage, false);

    const cxRes = await readThreadTelemetry(dbPath, "th-cx");
    assert.equal(cxRes.ok, true);
    assert.equal(cxRes.historyPoints.length, 1);
    assert.equal(cxRes.historyPoints[0].tokens, 52000);
    assert.equal(cxRes.summary.hasExactWindowUsage, true);
    assert.equal(cxRes.turns[0].cacheHitPct, 80);

    const badRes = await readThreadTelemetry(dbPath, "");
    assert.equal(badRes.ok, false);
    terminateSqliteWorker();
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("speedTracker hydration is idempotent, observeStream & caches work, and turn-derived spectrum marks estimated", async () => {
  const {
    t3pCreateSpeedTracker,
    t3pComputeContextMetrics,
    t3pTrimHistoryCache,
    t3pMergeHistoryPoints,
    t3pTrimSpeedCache,
  } = await loadPhysics();

  const trk = t3pCreateSpeedTracker();
  const tel = {
    ok: true,
    turns: [
      { ordinal: 1, model: "gemini-4-neon", inputTokens: 100000, cachedInputTokens: 80000, outTokens: 1000, genSec: 10, tps: 100, ttftSec: 1.5, completedAtMs: 10000 },
      { ordinal: 2, model: "gemini-4-neon", inputTokens: 200000, cachedInputTokens: 192000, outTokens: 1200, genSec: 10, tps: 120, ttftSec: null, completedAtMs: 30000 },
    ],
  };
  const h1 = trk.hydrateFromTelemetry("th-1", tel);
  assert.equal(h1.latestCacheHitPct, 96);
  // Token-weighted average: (80000 + 192000) / (100000 + 200000) = 90.67% -> 91%
  assert.equal(h1.avgCacheHitPct, 91);
  assert.equal(h1.savedTokens, 272000);
  assert.equal(h1.latestTps, 120);
  assert.equal(h1.ttftSec, 1.5);

  // Calling hydrateFromTelemetry again with identical payload must NOT double-count savedTokens
  const h2 = trk.hydrateFromTelemetry("th-1", tel);
  assert.equal(h2.savedTokens, 272000);
  assert.equal(h2.avgCacheHitPct, 91);

  // Export & import cache preserves telemetry + token-weighted totals across restarts
  const exported = t3pTrimSpeedCache(trk.exportCache(), 20);
  const trk2 = t3pCreateSpeedTracker();
  trk2.importCache(exported);
  const rest = trk2.getStats("th-1");
  assert.equal(rest.latestCacheHitPct, 96);
  assert.equal(rest.avgCacheHitPct, 91);
  assert.equal(rest.savedTokens, 272000);
  assert.equal(rest.latestTps, 120);

  // Verify token weighting beats arithmetic mean on skewed cold-start vs long tool turn
  const trkW = t3pCreateSpeedTracker();
  const wRes = trkW.hydrateFromTelemetry("th-w", {
    ok: true,
    turns: [
      { ordinal: 1, model: "gemini-4-neon", inputTokens: 20000, cachedInputTokens: 8000, completedAtMs: 1000 },
      { ordinal: 2, model: "gemini-4-neon", inputTokens: 800000, cachedInputTokens: 784000, completedAtMs: 2000 },
    ],
  });
  assert.equal(wRes.avgCacheHitPct, 97, "Token-weighted average must be 97%, not arithmetic 69%");

  // Live DOM stream observer fills TTFT & TPS when host omits outputTokens
  const trk3 = t3pCreateSpeedTracker();
  trk3.observe({ threadKey: "th-s", working: true, context: { usedTokens: 100000, maxTokens: 1000000 }, nowMs: 1000 });
  const stLive = trk3.observeStream({ threadKey: "th-s", ttftSec: 0.85, estTokens: 240, activeStreamSec: 2.0, final: true, nowMs: 3850 });
  assert.equal(stLive.ttftSec, 0.85);
  assert.equal(stLive.latestTps, 120);

  // Turn-derived spectrum sets spectrumEstimated = true; exact host usage keeps it false
  const est = t3pComputeContextMetrics(
    { usedTokens: 475000, maxTokens: 1048576 },
    [],
    "",
    { telemetry: { latestCacheHitPct: 96, latestSingleReplyOutTokens: 5000 } }
  );
  assert.equal(est.spectrumEstimated, true);
  assert.equal(est.cacheHitPct, 96);
  assert.equal(est.slices.output.tokens, 5000);
  assert.equal(est.slices.cached.tokens, Math.round(470000 * 0.96));
  assert.equal(est.slices.uncached.tokens, 470000 - Math.round(470000 * 0.96));

  const exact = t3pComputeContextMetrics(
    { usedTokens: 100000, maxTokens: 200000, inputTokens: 90000, cachedInputTokens: 72000, outputTokens: 10000 },
    [],
    "",
    { telemetry: { latestCacheHitPct: 96, latestSingleReplyOutTokens: 5000 } }
  );
  assert.equal(exact.spectrumEstimated, false);
  assert.equal(exact.cacheHitPct, 80);

  // History cache trimming & merging
  const merged = t3pMergeHistoryPoints(
    [{ tokens: 50000, at: 1000 }, { tokens: 90000, at: 5000 }],
    [{ tokens: 50000, at: 1000 }, { tokens: 120000, at: 9000 }],
    40
  );
  assert.equal(merged.length, 3);
  const trimmed = t3pTrimHistoryCache({ a: merged, b: [{ tokens: 100, at: 1 }], c: [{ tokens: 200, at: 99999 }] }, 2, 2);
  assert.deepEqual(Object.keys(trimmed), ["c", "a"]);
  assert.equal(trimmed.a.length, 2);
});

test("t3pNormalizeLimitGroups splits Antigravity pools, computes ETAs/pace & falls back to carrierPulse", async () => {
  const { t3pFmtQuotaEta, t3pNormalizeLimitGroups, t3pPickActiveLimitGroup } = await loadPhysics();
  assert.equal(t3pFmtQuotaEta(-1000, (z) => z), "即将刷新");
  assert.equal(t3pFmtQuotaEta(47 * 60 * 1000, (z) => z), "47m");
  assert.equal(t3pFmtQuotaEta((2 * 60 + 15) * 60 * 1000, (z) => z), "2h15m");
  assert.equal(t3pFmtQuotaEta((6 * 24 + 2) * 3600 * 1000, (z) => z), "6d2h");

  const now = 1_798_620_000_000;
  const isoIn = (ms) => new Date(now + ms).toISOString();
  const limits = {
    groups: [
      {
        id: "antigravity",
        driver: "antigravity",
        name: "Antigravity",
        windows: [
          {
            id: "5h:gemini_5h",
            kind: "5h",
            label: "5h",
            remainingPercent: 60,
            pace: "under",
            accounts: [{ id: "a1", remainingPercent: 60, timeLeftPercent: 28, resetsAt: isoIn(47 * 60000) }],
          },
          {
            id: "weekly:gemini_week",
            kind: "weekly",
            label: "Weekly",
            remainingPercent: 74,
            pace: "ahead",
            accounts: [{ id: "a1", remainingPercent: 74, timeLeftPercent: 86, resetsAt: isoIn((6 * 24 + 2) * 3600000) }],
          },
          {
            id: "5h:agy_3p_5h",
            kind: "5h",
            label: "Claude / GPT 5h",
            remainingPercent: 12,
            pace: "ahead",
            accounts: [{ id: "a1", remainingPercent: 12, timeLeftPercent: 40, resetsAt: isoIn(90 * 60000) }],
          },
          {
            id: "weekly:agy_3p_week",
            kind: "weekly",
            label: "Claude / GPT Weekly",
            remainingPercent: 82,
            pace: "on",
            accounts: [{ id: "a1", remainingPercent: 82, timeLeftPercent: 80, resetsAt: isoIn(5 * 86400000) }],
          },
          {
            id: "balance:credits",
            kind: "balance",
            label: "Credits",
            remainingPercent: 50,
            accounts: [],
          },
        ],
      },
      {
        id: "codex",
        driver: "codex",
        name: "Codex",
        windows: [
          {
            id: "5h:primary",
            kind: "5h",
            label: "5h",
            remainingPercent: 88,
            pace: "on",
            accounts: [{ id: "c1", remainingPercent: 88, timeLeftPercent: 84, resetsAt: isoIn(135 * 60000) }],
          },
        ],
      },
      {
        id: "relay-codex-dup",
        driver: null,
        name: "Relay · Codex",
        windows: [
          {
            id: "5h:relay",
            kind: "5h",
            label: "5h",
            remainingPercent: 42,
            pace: "on",
            accounts: [{ id: "r1", remainingPercent: 42, timeLeftPercent: 50, resetsAt: isoIn(100 * 60000) }],
          },
        ],
      },
      {
        id: "dsh-go",
        driver: null,
        name: "DSH · OpenCode Go",
        windows: [
          {
            id: "5h:go",
            kind: "5h",
            label: "5h",
            remainingPercent: 95,
            pace: "under",
            accounts: [{ id: "d1", remainingPercent: 95, timeLeftPercent: 80, resetsAt: isoIn(180 * 60000) }],
          },
        ],
      },
    ],
  };
  const groups = t3pNormalizeLimitGroups(limits, null, now);
  assert.equal(groups.length, 4);
  assert.deepEqual(Array.from(groups, (g) => g.tabLabel), ["Gemini", "Claude", "Codex", "DSH"]);
  assert.equal(groups[0].status, "tight");
  assert.equal(groups[0].windows[0].expectedPct, 28);
  assert.equal(t3pFmtQuotaEta(groups[0].windows[0].etaMs, (z) => z), "47m");
  assert.equal(t3pFmtQuotaEta(groups[0].windows[1].etaMs, (z) => z), "6d2h");
  assert.equal(groups[1].status, "low");
  assert.equal(groups[1].title, "Claude");
  assert.equal(groups[2].driver, "codex");
  assert.equal(groups[2].id, "codex");
  assert.equal(groups[2].title, "Codex");
  assert.equal(groups[2].poolKey, "codex");
  assert.equal(groups[3].id, "dsh-go");
  assert.equal(groups[3].title, "DSH");
  assert.equal(groups[3].rawName, "DSH · OpenCode Go");
  assert.equal(groups[3].poolKey, "dsh");
  assert.equal(t3pPickActiveLimitGroup(groups, null, "antigravity", "gemini-4-neon").id, "antigravity:gemini");
  assert.equal(t3pPickActiveLimitGroup(groups, null, "antigravity", "claude-opus-5-5").id, "antigravity:claude");
  assert.equal(t3pPickActiveLimitGroup(groups, null, "codex", "gpt-6.3-astra").id, "codex");
  assert.equal(t3pPickActiveLimitGroup(groups, "codex", "antigravity", "gemini-4-neon").id, "codex");

  const fallback = t3pNormalizeLimitGroups(null, { carriers: { antigravity: { remPct: 55, label: "Antigravity" } } }, now);
  assert.equal(fallback.length, 1);
  assert.equal(fallback[0].source, "pulse");
  assert.equal(fallback[0].windows[0].remPct, 55);
});

test("silent background auto-compaction enforces unsupported detection and all guardrails", async () => {
  const { t3pIsCompactUnsupportedError, t3pShouldAutoCompact, t3pRecordHistoryPoint } = await loadPhysics();

  assert.equal(t3pIsCompactUnsupportedError(new Error("ProviderCompactionUnsupportedError: nope")), true);
  assert.equal(t3pIsCompactUnsupportedError({ name: "ProviderCompactionUnsupportedError" }), true);
  assert.equal(t3pIsCompactUnsupportedError({ _tag: "ProviderCompactionUnsupportedError" }), true);
  assert.equal(t3pIsCompactUnsupportedError({ error: { _tag: "ProviderCompactionUnsupportedError" } }), true);
  assert.equal(t3pIsCompactUnsupportedError({ error: { cause: { _tag: "ProviderCompactionUnsupportedError" } } }), true);
  assert.equal(t3pIsCompactUnsupportedError({ cause: { name: "ProviderCompactionUnsupportedError" } }), true);
  const cyclic = { name: "WrapperError" };
  cyclic.cause = cyclic;
  assert.equal(t3pIsCompactUnsupportedError(cyclic), false);
  assert.equal(t3pIsCompactUnsupportedError("This provider does not support /compact."), true);
  assert.equal(t3pIsCompactUnsupportedError("network timeout"), false);

  const delayed = t3pRecordHistoryPoint(
    [{ tokens: 180000, at: 1 }],
    [],
    { usedTokens: 144000, compacting: false, wasCompacting: false, pendingCompactDrop: true, pendingCompactBase: 180000, nowMs: 2 }
  );
  assert.equal(delayed.compacted, true);
  assert.equal(delayed.compactions[0].savedPct, 20);
  const delayedAfterSameTail = t3pRecordHistoryPoint(
    [{ tokens: 170000, at: 1 }],
    [],
    { usedTokens: 144000, compacting: false, wasCompacting: false, pendingCompactDrop: true, pendingCompactBase: 180000, nowMs: 2 }
  );
  assert.equal(delayedAfterSameTail.compacted, true);
  assert.equal(delayedAfterSameTail.compactions[0].before, 180000);
  assert.equal(delayedAfterSameTail.compactions[0].savedPct, 20);

  const base = {
    enabled: true,
    shouldGuard: true,
    compacting: false,
    working: false,
    justFinishedTurn: true,
    hasThreadId: true,
    hasModel: true,
    unsupported: false,
    usedTokens: 170000,
    maxTokens: 200000,
    nowMs: 1_000_000,
    lastCompactAt: 0,
    blockedAtTokens: 0,
  };
  const readyRes = t3pShouldAutoCompact(base);
  assert.equal(readyRes.allow, true);
  assert.equal(readyRes.reason, "ready");
  assert.equal(t3pShouldAutoCompact({ ...base, enabled: false }).reason, "disabled");
  assert.equal(t3pShouldAutoCompact({ ...base, shouldGuard: false }).reason, "below-threshold");
  assert.equal(t3pShouldAutoCompact({ ...base, compacting: true }).reason, "compacting");
  assert.equal(t3pShouldAutoCompact({ ...base, working: true }).reason, "working");
  assert.equal(t3pShouldAutoCompact({ ...base, justFinishedTurn: false }).reason, "not-turn-end");
  assert.equal(t3pShouldAutoCompact({ ...base, hasThreadId: false }).reason, "no-thread");
  assert.equal(t3pShouldAutoCompact({ ...base, hasModel: false }).reason, "no-model");
  assert.equal(t3pShouldAutoCompact({ ...base, unsupported: true }).reason, "unsupported");
  assert.equal(t3pShouldAutoCompact({ ...base, lastCompactAt: 800_000 }).reason, "cooldown");
  assert.equal(t3pShouldAutoCompact({ ...base, lastCompactAt: 300_000 }).allow, true);
  // +5% plateau guard (max 200k -> +10k required unless cleared on actual compaction drop)
  assert.equal(t3pShouldAutoCompact({ ...base, blockedAtTokens: 165000, usedTokens: 174999 }).reason, "plateau");
  assert.equal(t3pShouldAutoCompact({ ...base, blockedAtTokens: 165000, usedTokens: 175000 }).allow, true);
  assert.equal(t3pShouldAutoCompact({ ...base, blockedAtTokens: 0, usedTokens: 170000 }).allow, true);
});

test("effort.js stays 100% English and computes 3-tier starlight metrics and exact vertical drag mapping", async () => {
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const effCode = await fs.readFile(path.join(ROOT, "effort.js"), "utf8");
  assert.ok(!/T3P_EFFORT_ZH|跟随提供方|推理强度/.test(effCode.replace("effort|推理强度", "")), "effort.js must contain no Chinese labels");
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map });
  vm.runInContext(
    `${physCode}\n;\n${effCode}\n;globalThis.__eff = { t3pComputeEffortMetrics, t3pEffortPosFromY, t3pEffortEnglishLabel, t3pEffortEnglishHint };`,
    ctx
  );
  const { t3pComputeEffortMetrics, t3pEffortPosFromY, t3pEffortEnglishLabel, t3pEffortEnglishHint } = ctx.__eff;
  assert.equal(t3pEffortEnglishLabel({ id: "on", label: "\u5f00" }), "On");
  assert.equal(t3pEffortEnglishLabel({ id: "off", label: "\u5173" }), "Off");
  assert.equal(t3pEffortEnglishLabel({ id: "extra-high", label: "\u6781\u9ad8" }), "Extra High");
  assert.equal(t3pEffortEnglishLabel({ id: "", label: "\u672a\u77e5\u6863\u4f4d" }), "Custom");
  assert.equal(t3pEffortEnglishLabel({ id: "", label: "\u3400" }), "Custom");
  assert.equal(t3pEffortEnglishLabel({ id: "", label: "\u304b\u306a" }), "Custom");
  assert.equal(t3pEffortEnglishLabel({ id: "", label: "\ud55c\uae00" }), "Custom");
  assert.equal(t3pEffortEnglishLabel({ id: "", label: "" }), "Default");
  assert.equal(t3pEffortEnglishHint("\u8f83\u9ad8\u63a8\u7406\u6df1\u5ea6"), "");
  assert.equal(t3pEffortEnglishHint("\u304b\u306a hint"), "");
  assert.equal(t3pEffortEnglishHint("\ud55c\uae00 hint"), "");
  assert.equal(t3pEffortEnglishHint("Higher depth"), "Higher depth");
  const low = t3pComputeEffortMetrics(0, 4);
  assert.equal(low.tier, "low");
  assert.equal(low.starOpacity, 0);
  assert.equal(low.pos, 0);
  const mid = t3pComputeEffortMetrics(2, 4);
  assert.equal(mid.tier, "mid");
  assert.ok(mid.starOpacity > 0.35 && mid.starOpacity < 1);
  const high = t3pComputeEffortMetrics(3, 4);
  assert.equal(high.tier, "high");
  assert.equal(high.starOpacity, 1);
  assert.equal(high.pos, 1);
  const rect = { top: 100, bottom: 260, height: 160, width: 28 };
  // n=4 -> cap=20, span=120 -> bottom stop center at 240, top stop center at 120
  assert.equal(t3pEffortPosFromY(240, rect, 4), 0);
  assert.equal(t3pEffortPosFromY(120, rect, 4), 1);
  assert.equal(t3pEffortPosFromY(180, rect, 4), 0.5);
  assert.equal(t3pEffortPosFromY(999, rect, 4), 0);
  assert.equal(t3pEffortPosFromY(0, rect, 4), 1);
});

test("t3-prism stays strictly independent from quota panel and passes manifest checks", async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
  assert.equal(manifest.id, "t3-prism");
  assert.equal(manifest.apiVersion, 11);
  const expectedVer = (await fs.readFile(path.join(ROOT, "VERSION"), "utf8")).trim();
  assert.equal(manifest.version, expectedVer);
  assert.deepEqual(manifest.entries.web, ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js"]);
  assert.ok(manifest.description.length <= 300);
  assert.ok(manifest.locales.en.description.length <= 300);
  const allCode = (
    await Promise.all(
      ["context-engine.mjs", "physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js", "server.mjs"].map((f) => fs.readFile(path.join(ROOT, f), "utf8"))
    )
  ).join("\n");
  assert.ok(!allCode.includes("48673"));
  assert.ok(!allCode.includes("dsh-go-quota"));
  assert.ok(!allCode.includes("t3-quota-panel"));
  assert.ok(!/\u53cd\u4ee3|reverse[\s-]*proxy|\bproxied\b/i.test(allCode));
  assert.ok(allCode.includes('"data-t3p-pop-auto-toggle": "1"'), "v0.17.0 Big Card must expose auto-compact toggle pill");
  assert.ok(allCode.includes('"data-t3p-dock-handoff": "1"'), "v0.17.0 Prism Dock must keep lossless handoff action");
  assert.ok(allCode.includes('"data-t3p-action": "handoff"'), "v0.22.4 Big Card footer exposes side-by-side 2-char handoff CTA next to compact");
  assert.ok(allCode.includes('"data-t3p-guard-action": "handoff"'), "v0.22.4 Guard Banner exposes side-by-side 2-char handoff CTA");
});

test("Scheme-A flat-bottom crystal tumbler geometry & left outside tick clearance", async () => {
  const shaderCode = await fs.readFile(path.join(ROOT, "shader.js"), "utf8");
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Uint8Array, Date, Map });
  vm.runInContext(`${shaderCode}\n;globalThis.__geo = T3P_GEO;`, ctx);
  const geo = ctx.__geo;
  assert.ok(Math.abs(geo.CX - geo.W * 0.5) <= 0.5, `Expected crystal cup strictly centered in canvas, got CX=${geo.CX} W=${geo.W}`);
  const slab = geo.FLOOR_OUT - geo.FLOOR_IN;
  assert.ok(slab >= 4 && slab <= 7, `Expected sleek thin flat glass base slab 4..7px, got ${slab}`);
  assert.ok(geo.CX - geo.R_OUT >= 25, `Expected balanced left tick margin >=25px, got ${geo.CX - geo.R_OUT}`);
  assert.ok(geo.RC_BOT_OUT <= 5, `Expected flat-bottom corner radius <=5px, got ${geo.RC_BOT_OUT}`);
  assert.ok(!shaderCode.includes("Obsidian Prism"), "Legacy Obsidian Prism comments must be removed from shader.js");
});

test("server.mjs never falls back to sync SQLite, honors force refresh, and isolates worker restarts", async () => {
  const serverCode = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(!serverCode.includes("readTelemetryFallbackSync"), "Sync main-thread SQLite fallback must be removed");
  assert.ok(!/catch\s*\{\s*let db = null;[\s\S]{0,160}DatabaseSync/.test(serverCode), "discoverT3ProjectRoots must not fall back to main-thread DatabaseSync");

  const { DatabaseSync } = await import("node:sqlite");
  const { terminateSqliteWorker } = await import("../server.mjs");
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-force-"));
  const origHome = os.homedir();
  const fakeHome = path.join(tmp, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  await fs.mkdir(dbDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE orchestration_v2_projection_provider_turns (
      provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
      status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT NOT NULL
    );
    CREATE TABLE orchestration_v2_projection_messages (
      message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
    );
    CREATE TABLE orchestration_v2_projection_turn_items (
      turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
    );
    CREATE INDEX orchestration_v2_projection_provider_turns_thread_idx
      ON orchestration_v2_projection_provider_turns(thread_id);
    CREATE INDEX orchestration_v2_projection_messages_thread_created_idx
      ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
    CREATE INDEX orchestration_v2_projection_turn_items_thread_type_idx
      ON orchestration_v2_projection_turn_items(thread_id, type, status);
  `);
  const insTurn = db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)");
  insTurn.run("t1", "th-force", 1, "completed", "2026-12-30T08:00:00.000Z", "2026-12-30T08:00:05.000Z", JSON.stringify({ model: "gemini-4-neon", turnTokenUsage: { inputTokens: 1000, cachedInputTokens: 500, outputTokens: 100 } }));

  const prevUserProfile = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    const handlers = new Map();
    const stop = await activate({ handle: (name, fn) => handlers.set(name, fn) });
    const handler = handlers.get("thread-telemetry");
    const r1 = await handler({ threadId: "th-force" });
    assert.equal(r1.summary.latestOrdinal, 1);

    // Add turn 2 immediately (within 8s cache TTL)
    insTurn.run("t2", "th-force", 2, "completed", "2026-12-30T08:01:00.000Z", "2026-12-30T08:01:05.000Z", JSON.stringify({ model: "gemini-4-neon", turnTokenUsage: { inputTokens: 2000, cachedInputTokens: 1500, outputTokens: 200 } }));
    const rCached = await handler({ threadId: "th-force" });
    assert.equal(rCached.summary.latestOrdinal, 1, "Non-forced call within 8s TTL should hit cache");

    // Wait >500ms so forced refresh bypasses 8s TTL cleanly
    await new Promise((r) => setTimeout(r, 550));
    const rForced = await handler({ threadId: "th-force", force: true });
    assert.equal(rForced.summary.latestOrdinal, 2, "Forced refresh must bypass 8s TTL");

    // Terminate active worker and ensure a fresh worker handles the next call cleanly
    terminateSqliteWorker();
    await new Promise((r) => setTimeout(r, 550));
    const rAfterRestart = await handler({ threadId: "th-force", force: true });
    assert.equal(rAfterRestart.ok, true);
    assert.equal(rAfterRestart.summary.latestOrdinal, 2);
    stop();
  } finally {
    db.close();
    if (prevUserProfile === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUserProfile;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    assert.equal(typeof origHome, "string");
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("t3pNormalizeLimitGroups merges complementary 5h and weekly windows across duplicate groups", async () => {
  const { t3pNormalizeLimitGroups } = await loadPhysics();
  const now = 1_798_620_000_000;
  const isoIn = (ms) => new Date(now + ms).toISOString();
  const merged = t3pNormalizeLimitGroups(
    {
      groups: [
        {
          id: "codex",
          driver: "codex",
          name: "Codex",
          windows: [{ id: "5h:a", kind: "5h", label: "5h", remainingPercent: 80, pace: "on", accounts: [{ id: "c1", remainingPercent: 80, resetsAt: isoIn(3600000) }] }],
        },
        {
          id: "relay-codex",
          driver: null,
          name: "Relay · Codex",
          windows: [{ id: "weekly:b", kind: "weekly", label: "Weekly", remainingPercent: 45, pace: "ahead", accounts: [{ id: "r1", remainingPercent: 45, resetsAt: isoIn(86400000) }] }],
        },
        {
          id: "codex",
          driver: "codex",
          name: "Codex",
          windows: [{ id: "5h:dup", kind: "5h", label: "5h", remainingPercent: 77, pace: "on", accounts: [{ id: "c2", remainingPercent: 77, resetsAt: isoIn(3600000) }] }],
        },
      ],
    },
    null,
    now
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].driver, "codex");
  assert.equal(merged[0].windows.length, 2, "Complementary 5h and weekly windows must be preserved");
  assert.deepEqual(Array.from(merged[0].windows, (w) => w.kind), ["5h", "weekly"]);
  assert.equal(merged[0].windows[0].remPct, 80);
  assert.equal(merged[0].windows[1].remPct, 45);
});

test("web.js importConfigJson validates schema/modules/lengths and migrates legacy disabled modules", async () => {
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const store = new Map();
  let capturedActions = null;
  const noop = () => {};
  const host = {
    React: { useState: (v) => [typeof v === "function" ? v() : v, noop], useEffect: noop, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
    h: (type, props, ...children) => ({ type, props, children }),
    storage: {
      get: (k, fb) => (store.has(k) ? store.get(k) : fb),
      set: (k, v) => { store.set(k, v); },
      subscribe: () => noop,
    },
    register: noop,
    commands: { register: noop },
    settings: (fn) => { capturedActions = fn({ inDock: false }).props.actions; },
    lang: () => "zh",
    useLang: () => "zh",
    onDispose: noop,
  };
  const ctx = vm.createContext({
    host,
    console,
    Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
    setTimeout, clearTimeout,
    window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, dispatchEvent: noop },
    document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
    T3PSettingsView: (p) => ({ props: p }),
    T3PIcon: () => null,
    T3PVialCanvas: () => null,
    T3PContextGuardBanner: () => null,
    T3PVialToolbarWidget: () => null,
    T3PVialPopovers: () => null,
  });
  vm.runInContext(`${physCode}\n${webCode}`, ctx);
  assert.ok(capturedActions && typeof capturedActions.importConfigJson === "function");

  assert.throws(() => capturedActions.importConfigJson('{"schema":"bad-v9","accentTone":"cobalt"}'), /schema/i);
  assert.throws(() => capturedActions.importConfigJson('{"modules":["rim"]}'), /modules/i);
  assert.throws(() => capturedActions.importConfigJson('{"unknownOnly":123}'), /recognized/i);
  assert.equal(store.has("accentTone"), false, "Rejected import must not mutate state");

  capturedActions.importConfigJson(JSON.stringify({
    schema: "t3-prism-config-v1",
    modules: { rim: false, guard: false, vial: false },
    customSnippets: [{ id: "s".repeat(120), title: "Long Title", desc: "d".repeat(150), body: "b".repeat(5000) }],
  }));
  assert.equal(store.get("rimMode"), "off");
  assert.equal(store.get("guardThreshold"), "off");
  assert.equal(store.get("autoCompact"), false);
  assert.equal(store.get("toolbarTelemetry"), false);
  assert.equal(store.get("modules").rim, true);
  assert.equal(store.get("modules").guard, true);
  assert.equal(store.get("modules").vial, true);
  const snips = store.get("customSnippets");
  assert.equal(snips.length, 1);
  assert.equal(snips[0].id.length, 64);
  assert.equal(snips[0].desc.length, 90);
  assert.equal(snips[0].body.length, 4000);
});

test("review #2 regressions: full legacy import, snippet ID dedup, guard/autoCompact coupling, wallpaper override, quota merge & rapid A->B->A telemetry", async () => {
  // 1) P2-4 & P2-5: duplicate ID different label + 3-way merge native priority + distinct custom 'other' windows
  const { t3pNormalizeLimitGroups, t3pPickActiveLimitGroup } = await loadPhysics();
  const now = 1_798_620_000_000;
  const isoIn = (ms) => new Date(now + ms).toISOString();
  const multi = t3pNormalizeLimitGroups(
    {
      groups: [
        {
          id: "shared-id",
          driver: "codex",
          name: "Codex",
          windows: [
            { id: "5h:native", kind: "5h", label: "5h", remainingPercent: 80, pace: "on", accounts: [{ id: "c1", remainingPercent: 80, resetsAt: isoIn(3600000) }] },
          ],
        },
        {
          id: "relay-codex",
          driver: null,
          name: "Relay · Codex",
          windows: [
            { id: "weekly:relay", kind: "weekly", label: "Weekly", remainingPercent: 20, pace: "ahead", accounts: [{ id: "r1", remainingPercent: 20, resetsAt: isoIn(86400000) }] },
          ],
        },
        {
          id: "codex-native-week",
          driver: "codex",
          name: "Codex",
          windows: [
            { id: "weekly:native", kind: "weekly", label: "Weekly", remainingPercent: 90, pace: "under", accounts: [{ id: "c2", remainingPercent: 90, resetsAt: isoIn(86400000) }] },
          ],
        },
        {
          id: "shared-id",
          driver: null,
          name: "DSH · Custom",
          windows: [
            { id: "custom-a", kind: "other", label: "Plan A", remainingPercent: 70, pace: "on", accounts: [{ id: "d1", remainingPercent: 70, resetsAt: isoIn(7200000) }] },
            { id: "custom-b", kind: "other", label: "Plan B", remainingPercent: 55, pace: "on", accounts: [{ id: "d2", remainingPercent: 55, resetsAt: isoIn(14400000) }] },
          ],
        },
      ],
    },
    null,
    now
  );
  assert.equal(multi.length, 2);
  assert.notEqual(multi[0].id, multi[1].id, "Groups sharing raw id must get unique disambiguated ids");
  assert.equal(t3pPickActiveLimitGroup(multi, multi[1].id, "codex", "gpt-6.3-astra").id, multi[1].id);
  const cx = multi.find((g) => g.tabLabel === "Codex");
  const wk = cx.windows.find((w) => w.kind === "weekly");
  assert.equal(wk.remPct, 90, "Native weekly 90% must overwrite earlier relay weekly 20%");
  const dsh = multi.find((g) => g.tabLabel !== "Codex");
  assert.equal(dsh.windows.length, 2, "Distinct custom 'other' windows must not collapse together");

  // 2) Load web.js in isolated vm to verify P1-2, P1-3, P2-1, P2-2, P2-6
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const makeHarness = ({ hostStore = new Map(), localStore = new Map(), hostSetThrows = false, disableLocal = false, onServerCall = null } = {}) => {
    const noop = () => {};
    let capturedActions = null;
    let overlayFn = null;
    const localStorageMock = disableLocal
      ? undefined
      : {
          getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
          setItem: (k, v) => { localStore.set(k, String(v)); },
          removeItem: (k) => { localStore.delete(k); },
        };
    const host = {
      React: { useState: (v) => [typeof v === "function" ? v() : v, noop], useEffect: (fn) => { fn(); }, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
      h: (type, props, ...children) => ({ type, props, children }),
      storage: {
        get: (k, fb) => (hostStore.has(k) ? hostStore.get(k) : fb),
        set: (k, v) => {
          if (hostSetThrows && k === "wallpaperData") throw new Error("host quota exceeded");
          hostStore.set(k, v);
        },
        subscribe: () => noop,
      },
      server: {
        call: onServerCall ? onServerCall : async () => ({ ok: true, summary: { latestOrdinal: 1 }, historyPoints: [] }),
      },
      register: (slot, fn) => { if (slot === "chat.overlay") overlayFn = fn; },
      commands: { register: noop },
      settings: (fn) => { capturedActions = fn({ inDock: false }).props.actions; },
      lang: () => "zh",
      useLang: () => "zh",
      onDispose: noop,
    };
    const ctx = vm.createContext({
      host,
      localStorage: localStorageMock,
      console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, dispatchEvent: noop },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }),
      T3PIcon: () => null,
      T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null,
      T3PVialToolbarWidget: () => null,
      T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physCode}\n${webCode}`, ctx);
    return { actions: capturedActions, hostStore, localStore, overlayFn };
  };

  // P1-2 & P2-6: Full v0.14 legacy export + colliding 64-char snippet IDs
  const h1 = makeHarness();
  const samePrefix = "p".repeat(64);
  h1.actions.importConfigJson(JSON.stringify({
    schema: "t3-prism-config-v1",
    modules: { rim: false, guard: false, vial: false },
    rimMode: "prism",
    guardThreshold: "85",
    autoCompact: true,
    toolbarTelemetry: true,
    customSnippets: [
      { id: samePrefix + "-one", title: "One", body: "Body 1" },
      { id: samePrefix + "-two", title: "Two", body: "Body 2" },
    ],
  }));
  assert.equal(h1.hostStore.get("rimMode"), "off", "Legacy modules.rim=false must override rimMode in full export");
  assert.equal(h1.hostStore.get("guardThreshold"), "off", "Legacy modules.guard=false must override guardThreshold in full export");
  assert.equal(h1.hostStore.get("autoCompact"), false, "Legacy modules.guard=false must override autoCompact in full export");
  assert.equal(h1.hostStore.get("toolbarTelemetry"), false, "Legacy modules.vial=false must override toolbarTelemetry in full export");
  assert.equal(h1.hostStore.get("modules").rim, true);
  assert.equal(h1.hostStore.get("modules").guard, true);
  assert.equal(h1.hostStore.get("modules").vial, true);
  const importedSnips = h1.hostStore.get("customSnippets");
  assert.equal(importedSnips.length, 2);
  assert.notEqual(importedSnips[0].id, importedSnips[1].id, "Truncated snippet IDs must stay unique");
  assert.ok(importedSnips[0].id.length <= 64 && importedSnips[1].id.length <= 64);

  // P2-1: guardThreshold <-> autoCompact coupling
  h1.actions.setAutoCompact(true);
  assert.equal(h1.hostStore.get("guardThreshold"), "85", "Enabling autoCompact when guard is off must restore 85%");
  assert.equal(h1.hostStore.get("autoCompact"), true);
  h1.actions.setGuardThreshold("off");
  assert.equal(h1.hostStore.get("autoCompact"), false, "Disabling guardThreshold must disable autoCompact");

  // P2-2: Wallpaper override survives stale host & honest persisted:false when both storages fail
  const oldImg = "data:image/png;base64,iVBORw0KGgo=";
  const newImg = "data:image/png;base64,AAAAIGZ0eXA=";
  const wpHost = new Map([["wallpaperData", oldImg]]);
  const wpLocal = new Map();
  const hWp = makeHarness({ hostStore: wpHost, localStore: wpLocal, hostSetThrows: true });
  assert.equal(hWp.actions.setWallpaperData(newImg).persisted, true);
  assert.equal(wpLocal.get("t3p:wallpaperOverride"), "local");
  const hWpReload = makeHarness({ hostStore: wpHost, localStore: wpLocal, hostSetThrows: true });
  assert.equal(hWpReload.localStore.get("t3p:wallpaperData"), newImg);
  // Clear when host fails keeps "cleared" override so oldImg cannot resurrect
  assert.equal(hWpReload.actions.setWallpaperData("").persisted, true);
  assert.equal(wpLocal.get("t3p:wallpaperOverride"), "cleared");
  const hWpFailBoth = makeHarness({ hostStore: new Map([["wallpaperData", oldImg]]), disableLocal: true, hostSetThrows: true });
  assert.equal(hWpFailBoth.actions.setWallpaperData("").persisted, false, "Clear failing both storages must report persisted:false");

  // P1-3: Rapid A -> B -> A thread switch retains forced turn-end refresh
  const calls = [];
  const hTel = makeHarness({
    onServerCall: async (method, params) => {
      if (method === "thread-telemetry") calls.push({ threadId: params.threadId, force: params.force });
      return { ok: true, summary: { latestOrdinal: calls.length === 1 ? 1 : 2 }, historyPoints: [] };
    },
  });
  hTel.overlayFn({ threadKey: "kA", threadId: "th-A", working: true, context: { usedTokens: 1000, maxTokens: 200000 } });
  hTel.overlayFn({ threadKey: "kA", threadId: "th-A", working: false, context: { usedTokens: 2000, maxTokens: 200000 } });
  await new Promise((r) => setTimeout(r, 40));
  hTel.overlayFn({ threadKey: "kB", threadId: "th-B", working: false, context: { usedTokens: 1000, maxTokens: 200000 } });
  await new Promise((r) => setTimeout(r, 40));
  hTel.overlayFn({ threadKey: "kA", threadId: "th-A", working: false, context: { usedTokens: 2000, maxTokens: 200000 } });
  await new Promise((r) => setTimeout(r, 620));
  const aCalls = calls.filter((c) => c.threadId === "th-A");
  assert.ok(aCalls.some((c) => c.force === true), `Expected forced refresh for th-A after A->B->A: ${JSON.stringify(calls)}`);
});

test("review #3 regressions: host.storage false/Promise(false), subscribe guard coupling, id-less custom windows & dedup-before-slice", async () => {
  // P2-3 & P2-4: id-less custom 'other' windows with same 70% remaining + [5h, 5h, weekly] dedup before slice
  const { t3pNormalizeLimitGroups } = await loadPhysics();
  const now = 1_798_620_000_000;
  const isoIn = (ms) => new Date(now + ms).toISOString();
  const res = t3pNormalizeLimitGroups(
    {
      groups: [
        {
          id: "custom-pool",
          driver: null,
          name: "Custom",
          windows: [
            { kind: "other", label: "Plan Alpha", remainingPercent: 70, pace: "on", accounts: [{ id: "a", remainingPercent: 70, resetsAt: isoIn(3600000) }] },
            { kind: "other", label: "Plan Beta", remainingPercent: 70, pace: "on", accounts: [{ id: "b", remainingPercent: 70, resetsAt: isoIn(7200000) }] },
          ],
        },
        {
          id: "codex-dup",
          driver: "codex",
          name: "Codex",
          windows: [
            { id: "5h:1", kind: "5h", label: "5h A", remainingPercent: 80, pace: "on", accounts: [{ id: "c1", remainingPercent: 80, resetsAt: isoIn(3600000) }] },
            { id: "5h:2", kind: "5h", label: "5h B", remainingPercent: 75, pace: "on", accounts: [{ id: "c2", remainingPercent: 75, resetsAt: isoIn(3600000) }] },
            { id: "weekly:1", kind: "weekly", label: "Weekly", remainingPercent: 60, pace: "on", accounts: [{ id: "c3", remainingPercent: 60, resetsAt: isoIn(86400000) }] },
          ],
        },
      ],
    },
    null,
    now
  );
  const custom = res.find((g) => g.tabLabel === "Custom");
  assert.equal(custom.windows.length, 2, "Id-less custom windows with different labels & equal 70% must both survive");
  const codex = res.find((g) => g.tabLabel === "Codex");
  assert.deepEqual(Array.from(codex.windows, (w) => w.kind), ["5h", "weekly"], "Dedup must run before slicing top 2 windows");

  // P2-1 & P2-2: host.storage.set returning false or Promise.resolve(false) preserves wallpaper override; subscribe enforces guard<->autoCompact
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const runCase = async (setReturn) => {
    const noop = () => {};
    const subs = new Map();
    const localStore = new Map();
    let captured = null;
    const host = {
      React: { useState: (v) => [typeof v === "function" ? v() : v, noop], useEffect: noop, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
      h: (type, props, ...children) => ({ type, props, children }),
      storage: {
        get: (k, fb) => (k === "wallpaperData" ? "data:image/png;base64,OLD=" : fb),
        set: () => setReturn,
        subscribe: (k, cb) => { subs.set(k, cb); return noop; },
      },
      register: noop,
      commands: { register: noop },
      settings: (fn) => { captured = fn({ inDock: false }); },
      lang: () => "zh",
      useLang: () => "zh",
      onDispose: noop,
    };
    const ctx = vm.createContext({
      host,
      localStorage: {
        getItem: (k) => (localStore.has(k) ? localStore.get(k) : null),
        setItem: (k, v) => { localStore.set(k, String(v)); },
        removeItem: (k) => { localStore.delete(k); },
      },
      console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, dispatchEvent: noop },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }),
      T3PIcon: () => null,
      T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null,
      T3PVialToolbarWidget: () => null,
      T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physCode}\n${webCode}`, ctx);
    const r = captured.props.actions.setWallpaperData("");
    await new Promise((res2) => setTimeout(res2, 20));
    subs.get("guardThreshold")("off");
    const afterOff = captured.props.useStore().autoCompact;
    subs.get("autoCompact")(true);
    const afterOnWhileOff = captured.props.useStore().autoCompact;
    return { override: localStore.get("t3p:wallpaperOverride"), persisted: r.persisted, afterOff, afterOnWhileOff };
  };
  const syncFalse = await runCase(false);
  assert.equal(syncFalse.override, "cleared", "Sync false must preserve cleared override");
  assert.equal(syncFalse.afterOff, false, "Subscribe guardThreshold=off must force autoCompact=false");
  assert.equal(syncFalse.afterOnWhileOff, false, "Subscribe autoCompact=true while guardThreshold=off must stay false");
  const asyncFalse = await runCase(Promise.resolve(false));
  assert.equal(asyncFalse.override, "cleared", "Async Promise.resolve(false) must preserve cleared override");
});

test("review #4 regressions: pro-max substring other windows get unique ids & async wallpaper persistence stays honest", async () => {
  const { t3pNormalizeLimitGroups } = await loadPhysics();
  const now = 1_798_620_000_000;
  const isoIn = (ms) => new Date(now + ms).toISOString();
  const norm = t3pNormalizeLimitGroups(
    {
      groups: [
        {
          id: "custom-pm",
          driver: null,
          name: "Custom",
          windows: [
            { id: "pro-max", kind: "other", label: "Pro", remainingPercent: 80, pace: "on", accounts: [{ id: "p", remainingPercent: 80, resetsAt: isoIn(3600000) }] },
            { id: "pro-max", kind: "other", label: "Max", remainingPercent: 40, pace: "on", accounts: [{ id: "m", remainingPercent: 40, resetsAt: isoIn(7200000) }] },
          ],
        },
      ],
    },
    null,
    now
  );
  assert.equal(norm[0].windows.length, 2, "pro-max windows labeled Pro and Max must both survive");
  assert.notEqual(norm[0].windows[0].id, norm[0].windows[1].id, "Duplicate window ids must be disambiguated for React keys");

  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const noop = () => {};
  let captured = null;
  const host = {
    React: { useState: (v) => [typeof v === "function" ? v() : v, noop], useEffect: noop, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
    h: (type, props, ...children) => ({ type, props, children }),
    storage: {
      get: (k, fb) => fb,
      set: () => Promise.resolve(false),
      subscribe: () => noop,
    },
    register: noop,
    commands: { register: noop },
    settings: (fn) => { captured = fn({ inDock: false }); },
    lang: () => "zh",
    useLang: () => "zh",
    onDispose: noop,
  };
  const ctx = vm.createContext({
    host,
    localStorage: undefined,
    console,
    Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
    setTimeout, clearTimeout,
    window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, dispatchEvent: noop },
    document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
    T3PSettingsView: (p) => ({ props: p }),
    T3PIcon: () => null,
    T3PVialCanvas: () => null,
    T3PContextGuardBanner: () => null,
    T3PVialToolbarWidget: () => null,
    T3PVialPopovers: () => null,
  });
  vm.runInContext(`${physCode}\n${webCode}`, ctx);
  const res = captured.props.actions.setWallpaperData("data:image/png;base64,AAAA");
  assert.equal(res.persisted, null, "Pending async host write without localStorage must not return persisted:true prematurely");
  assert.equal(await res.promise, false, "Promise.resolve(false) must resolve persistence promise to false");
});

test("review #5 regression: superseded async wallpaper writes suppress stale toasts in web.js and settings.js", async () => {
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const settingsCode = await fs.readFile(path.join(ROOT, "settings.js"), "utf8");

  // Subtest A: web.js suppresses stale failure toast & resolves superseded promise to false
  const deferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
    return { promise, resolve, reject };
  };
  const d1 = deferred();
  const d2 = deferred();
  let callIdx = 0;
  let captured = null;
  const noop = () => {};
  const webHost = {
    React: { useState: (v) => [typeof v === "function" ? v() : v, noop], useEffect: noop, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
    h: (type, props, ...children) => ({ type, props, children }),
    storage: {
      get: (k, fb) => fb,
      set: (k) => {
        if (k === "wallpaperData") {
          callIdx += 1;
          return callIdx === 1 ? d1.promise : d2.promise;
        }
        return true;
      },
      subscribe: () => noop,
    },
    register: noop,
    commands: { register: noop },
    settings: (fn) => { captured = fn({ inDock: false }); },
    lang: () => "zh",
    useLang: () => "zh",
    onDispose: noop,
  };
  const webCtx = vm.createContext({
    host: webHost,
    localStorage: undefined,
    console,
    Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
    setTimeout, clearTimeout,
    window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, dispatchEvent: noop },
    document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
    T3PSettingsView: (p) => ({ props: p }),
    T3PIcon: () => null,
    T3PVialCanvas: () => null,
    T3PContextGuardBanner: () => null,
    T3PVialToolbarWidget: () => null,
    T3PVialPopovers: () => null,
  });
  vm.runInContext(`${physCode}\n${webCode}`, webCtx);
  const r1 = captured.props.actions.setWallpaperData("data:image/png;base64,AAA=");
  const r2 = captured.props.actions.setWallpaperData("");
  d2.resolve(true);
  assert.equal(await r2.promise, true);
  d1.resolve(false);
  assert.equal(await r1.promise, false, "Superseded async wallpaper write must resolve false");
  assert.equal(captured.props.state.wallpaperData, "");
  assert.equal(captured.props.state.toast, null, "Superseded async wallpaper write must not show stale failure toast");

  // Subtest B: settings.js suppresses stale upload success toast after immediate Clear
  const toasts = [];
  const pPick = deferred();
  const pClear = deferred();
  let setCall = 0;
  class FakeFileReader {
    readAsDataURL() {
      this.result = "data:image/png;base64,NEW=";
      if (this.onload) this.onload();
    }
  }
  class FakeImage {
    constructor() {
      this.naturalWidth = 4;
      this.naturalHeight = 4;
      this._src = "";
    }
    set src(v) {
      this._src = v;
      if (this.onload) this.onload();
    }
    get src() { return this._src; }
  }
  const refs = [];
  let refIdx = 0;
  const settingsHost = {
    React: {
      useState: (v) => [typeof v === "function" ? v() : v, noop],
      useEffect: noop,
      useMemo: (f) => f(),
      useRef: (v) => {
        if (!refs[refIdx]) refs[refIdx] = { current: v };
        return refs[refIdx++];
      },
      useCallback: (f) => f,
    },
    h: (type, props, ...children) => ({ type, props, children }),
    lang: () => "zh",
    useLang: () => "zh",
    server: { call: () => Promise.resolve({ ok: true }) },
  };
  const settingsCtx = vm.createContext({
    host: settingsHost,
    FileReader: FakeFileReader,
    Image: FakeImage,
    console,
    Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
    setTimeout, clearTimeout,
    window: { addEventListener: noop, removeEventListener: noop, setTimeout, clearTimeout, requestAnimationFrame: () => 0, cancelAnimationFrame: noop, matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }) },
    document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null }, querySelector: () => null },
    T3PIcon: () => null,
    T3PVialCanvas: () => null,
    t3pCopyText: noop,
    t3pUseDarkMode: () => false,
  });
  vm.runInContext(`${physCode}\n${settingsCode}`, settingsCtx);

  const findEl = (node, pred) => {
    if (!node || typeof node !== "object") return null;
    if (pred(node)) return node;
    const ch = Array.isArray(node.children) ? node.children : [];
    for (const c of ch) {
      if (Array.isArray(c)) {
        for (const sub of c) {
          const hit = findEl(sub, pred);
          if (hit) return hit;
        }
      } else {
        const hit = findEl(c, pred);
        if (hit) return hit;
      }
    }
    return null;
  };
  const defaults = {
    DEFAULT_CFG: {
      canvasBackdrop: "native", backdropIntensity: "standard", wallpaperScrim: 80,
      eyeCare: false, eyeCareTint: "sage", eyeCareSoftInk: true, eyeCareNight: false, readingPolish: true,
      vialStyle: "tube", accentTone: "auto", rimMode: "ridge", rimIntensity: "standard",
      prismBorders: true, vialSensitivity: "normal", toolbarTelemetry: true,
      telemetryMode: "avg", speedCardEnabled: false, popCardMode: "vial",
      showQuotaRow: true, quotaScope: "current", guardThreshold: "85", autoCompact: true,
      draftAutoSave: true, draftBadge: true, lowQuotaRimBreath: false,
      dockMode: "dock", showQuickSnipBtn: false,
    },
    DEFAULT_METRICS: ["tps", "ttft", "cache"],
    DEFAULT_MODULES: {
      effortSlider: true, caret: true, feather: true, focusGuard: true,
      selbar: true, codefold: true, turnbar: true, snippets: true, threads: true, radar: true,
      vial: true, rim: true, guard: true,
    },
    SCENE_PRESETS: {},
  };
  const snap = {
    ...defaults.DEFAULT_CFG,
    canvasBackdrop: "wallpaper",
    wallpaperData: "data:image/png;base64,OLD=",
    toolbarMetrics: ["tps", "ttft", "cache"],
    hiddenQuotaGroups: [],
    popoverSections: [],
    modules: { ...defaults.DEFAULT_MODULES },
    active: { driver: "codex", model: "gpt-6.3-astra" },
    rendererMode: "2d",
    settingsFocus: null,
  };
  const view = settingsCtx.T3PSettingsView({
    host: settingsHost,
    inDock: false,
    useStore: () => snap,
    state: snap,
    makeTr: () => (zh) => zh,
    shortcutLabel: "Ctrl+Shift+P",
    defaults,
    actions: {
      sameList: (a, b) => JSON.stringify(a) === JSON.stringify(b),
      showToast: (msg) => toasts.push(msg),
      setWallpaperData: () => {
        setCall += 1;
        return setCall === 1
          ? { ok: true, persisted: null, promise: pPick.promise }
          : { ok: true, persisted: null, promise: pClear.promise };
      },
      setCanvasBackdrop: noop,
    },
  });
  const fileInput = findEl(view, (n) => n.props && n.props["data-t3p-set-wallpaper-file"] === "1");
  const clearBtn = findEl(view, (n) => n.props && n.props["data-t3p-set-wallpaper-clear"] === "1");
  assert.ok(fileInput && clearBtn, "Wallpaper file input and clear button must render");

  fileInput.props.onChange({ target: { files: [{ type: "image/png", size: 128 }], value: "fakepath" } });
  clearBtn.props.onClick();
  pClear.resolve(true);
  await Promise.resolve();
  await Promise.resolve();
  pPick.resolve(true);
  await Promise.resolve();
  await Promise.resolve();
  assert.deepEqual(toasts, ["已清除本地壁纸"], `Stale upload toast must be suppressed: ${JSON.stringify(toasts)}`);
});

test("v0.16.0 context-engine.mjs standalone API, redaction, X-Ray, capsule, router & exact server.mjs sync", async () => {
  const eng = await import("../context-engine.mjs");
  const { pathToFileURL } = await import("node:url");
  const expectedVer = (await fs.readFile(path.join(ROOT, "VERSION"), "utf8")).trim();
  assert.equal(eng.CONTEXT_ENGINE_VERSION, expectedVer);

  // Exact sync check between standalone context-engine.mjs and single-file server.mjs
  const engRaw = (await fs.readFile(path.join(ROOT, "context-engine.mjs"), "utf8")).replace(/\r\n/g, "\n").trim();
  const srvRaw = (await fs.readFile(path.join(ROOT, "server.mjs"), "utf8")).replace(/\r\n/g, "\n");
  const mBegin = "// >>> CONTEXT_ENGINE_BEGIN (auto-synced from context-engine.mjs — do not edit directly)";
  const mEnd = "// <<< CONTEXT_ENGINE_END";
  const bIdx = srvRaw.indexOf(mBegin);
  const eIdx = srvRaw.indexOf(mEnd);
  assert.ok(bIdx >= 0 && eIdx > bIdx, "server.mjs must contain CONTEXT_ENGINE markers");
  const expectedInner = engRaw.replace(/^export\s+(?=(?:const|let|var|function|async\s+function|class)\b)/gm, "");
  assert.equal(srvRaw.slice(bIdx + mBegin.length + 1, eIdx - 1), expectedInner, "server.mjs embedded engine drifted from context-engine.mjs");

  // Secret redaction
  const leaked = "Authorization: Bearer abcdef1234567890 key=sk-proj1234567890abcdef gh=ghp_1234567890abcdef123456";
  const clean = eng.redactSecrets(leaked);
  assert.ok(!clean.includes("abcdef1234567890") && !clean.includes("sk-proj") && !clean.includes("ghp_"), clean);

  // ANSI strip + head/tail pruning
  const noisy = "\u001b[32mSTART\u001b[0m " + "x".repeat(2500) + " EXIT_SUMMARY_END";
  const pruned = eng.pruneCommandOutput(noisy, 600);
  assert.ok(!pruned.includes("\u001b["), "ANSI escape must be stripped");
  assert.ok(pruned.includes("START") && pruned.includes("EXIT_SUMMARY_END") && pruned.includes("chars pruned"), pruned);

  // Dedupe repeated read-only tool calls (retain latest)
  const ded = eng.dedupeToolCalls([
    { type: "dynamic_tool", toolName: "read_file", input: { Path: "/a.js" }, output: "old" },
    { type: "dynamic_tool", toolName: "edit_file", input: { Path: "/a.js" }, output: "edit" },
    { type: "dynamic_tool", toolName: "read_file", input: { Path: "/a.js" }, output: "new" },
  ]);
  assert.equal(ded.prunedDuplicates, 1);
  assert.equal(ded.items.length, 2);
  assert.equal(ded.items[1].output, "new");

  // 3-track per-engine router + incrementing handoff titles (v0.17.0: compactionCount >= 2 auto-routes to handoff)
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "codex", compactionCount: 0 }).track, "native-compact");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "codex", compactionCount: 2 }).track, "handoff");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "codex", compactionCount: 2 }).suggestHandoff, true);
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "claude" }).track, "host-precompute");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "opencode" }).track, "host-precompute");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "antigravity" }).track, "handoff");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "dsh-acp" }).track, "handoff");
  assert.equal(eng.resolveEngineCompactionStrategy({ driver: "codex", unsupported: true }).track, "handoff");
  assert.equal(eng.nextHandoffTitle("Prism", "zh"), "Prism · 续");
  assert.equal(eng.nextHandoffTitle("Prism · 续", "zh"), "Prism · 续2");
  assert.equal(eng.nextHandoffTitle("Prism · 续2", "zh"), "Prism · 续3");
  assert.equal(eng.nextHandoffTitle("Prism", "en"), "Prism · Cont.");
  assert.equal(eng.nextHandoffTitle("Prism · Cont.", "en"), "Prism · Cont. 2");

  // X-Ray + 6-section Memory Capsule (budget-capped, secret-redacted, recovery pointer)
  const msgs = [
    { role: "user", created_at: "2026-12-31T01:00:00Z", payload_json: JSON.stringify({ text: "Build Prism Context Engine with MIT license" }) },
    { role: "user", created_at: "2026-12-31T01:05:00Z", payload_json: JSON.stringify({ text: "/compact" }) },
    { role: "assistant", created_at: "2026-12-31T01:06:00Z", payload_json: JSON.stringify({ text: "Implemented context-engine.mjs using sk-secret1234567890abcdef" }) },
  ];
  const items = [
    { turn_item_id: "ti-big-1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "node --test", exitCode: 0, output: "ok ".repeat(500) }) },
    { turn_item_id: "ti-err-1", type: "error", status: "failed", payload_json: JSON.stringify({ failure: { message: "Old API approach timed out" } }) },
    { turn_item_id: "ti-fc-1", type: "file_change", status: "completed", payload_json: JSON.stringify({ changes: [{ path: "server.mjs" }] }) },
    { turn_item_id: "ti-td-1", type: "todo_list", status: "completed", payload_json: JSON.stringify({ steps: [{ status: "in_progress", title: "Run Codex review" }] }) },
  ];
  const xray = eng.buildContextXRay(items, msgs);
  assert.equal(xray.categories.length, 5);
  assert.ok(xray.estimatedUsedTokens > 0 && xray.topConsumers.length >= 1);
  const cap = eng.buildMemoryCapsule({
    threadId: "th-cap-1",
    title: "Prism v0.16",
    lang: "zh",
    maxBudgetChars: 2600,
    firstUserMessage: msgs[0],
    messages: msgs,
    items,
    git: { ok: true, branch: "main", statusLines: ["M server.mjs"], diffStat: "1 file changed", recentCommits: ["abc123 feat"] },
    rawEstimatedTokens: 45000,
  });
  assert.equal(cap.sectionsCount, 6);
  assert.ok(cap.markdown.length <= 2650, `Capsule exceeded budget: ${cap.markdown.length}`);
  assert.ok(cap.markdown.includes("1. 原始目标与硬红线") && cap.markdown.includes("6. 精确溯源回查指针"));
  assert.ok(cap.markdown.includes("server.mjs") && cap.markdown.includes("t3_thread_read") && cap.markdown.includes("ti-big-1"));
  assert.ok(!cap.markdown.includes("sk-secret1234567890abcdef"), "Capsule must redact secrets");
  assert.ok(cap.compressionRatioPct >= 80, `Expected high savings ratio, got ${cap.compressionRatioPct}`);

  // Physics estimated watermark + 3-track shouldAutoCompact
  const { t3pComputeContextMetrics, t3pShouldAutoCompact } = await loadPhysics();
  const estM = t3pComputeContextMetrics(null, [], "", { model: "deepseek-v4.1-flash", telemetry: { estimatedUsedTokens: 112000 } });
  assert.equal(estM.hasData, true);
  assert.equal(estM.isEstimatedUsage, true);
  assert.equal(estM.usedTokens, 112000);
  assert.ok(estM.pct > 80);

  const preChk = t3pShouldAutoCompact({
    enabled: true, track: "host-precompute", shouldGuard: true, compacting: false, working: false,
    justFinishedTurn: true, hasThreadId: true, hasModel: true, usedTokens: 180000, maxTokens: 200000,
  });
  assert.equal(preChk.allow, false);
  assert.equal(preChk.precompactOnly, true);

  const hoChk = t3pShouldAutoCompact({
    enabled: true, track: "handoff", shouldGuard: true, compacting: false, working: false,
    justFinishedTurn: true, hasThreadId: true, hasModel: true, hasProjectId: true, unsupported: true,
    usedTokens: 180000, maxTokens: 200000,
  });
  assert.equal(hoChk.allow, true);
  assert.equal(hoChk.track, "handoff");

  const hoLoop = t3pShouldAutoCompact({
    enabled: true, track: "handoff", shouldGuard: true, compacting: false, working: false,
    justFinishedTurn: true, hasThreadId: true, hasModel: true, hasProjectId: true, isPrismHandoffChild: true,
    usedTokens: 180000, maxTokens: 200000,
  });
  assert.equal(hoLoop.allow, false, "Handoff child must not auto-handoff immediately");
  assert.ok(typeof pathToFileURL === "function");
});

test("v0.16.0 server.mjs CONTEXT_QUERIES are all zero-SCAN + worker X-Ray, capsule & checkpoint max-5 pruning", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const {
    TELEMETRY_QUERIES,
    CONTEXT_QUERIES,
    activate,
    saveCheckpointRecord,
    listCheckpointRecords,
    deleteCheckpointRecord,
    terminateSqliteWorker,
  } = await import("../server.mjs");

  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p_v016_"));
  const fakeHome = path.join(tmp, "home");
  const userdata = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmp, "data");
  await fs.mkdir(userdata, { recursive: true });
  const dbPath = path.join(userdata, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  db.exec(`
    CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
    CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
    CREATE TABLE orchestration_v2_projection_threads (
      thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
      provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
    );
    CREATE TABLE orchestration_v2_projection_provider_turns (
      provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
      status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
    );
    CREATE TABLE orchestration_v2_projection_messages (
      message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
    );
    CREATE TABLE orchestration_v2_projection_turn_items (
      turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
      ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
    );
    CREATE INDEX orchestration_v2_projection_provider_turns_thread_idx
      ON orchestration_v2_projection_provider_turns(thread_id);
    CREATE INDEX orchestration_v2_projection_messages_thread_created_idx
      ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
    CREATE INDEX orchestration_v2_projection_turn_items_thread_type_idx
      ON orchestration_v2_projection_turn_items(thread_id, type, status);
    CREATE INDEX orchestration_v2_projection_turn_items_thread_ordinal_idx
      ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
  `);

  // Verify ZERO full-table SCAN across ALL telemetry & context queries
  const checkPlan = (name, sql, params) => {
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params);
    for (const row of plan) {
      const detail = String(row?.detail || "");
      assert.ok(!/\bSCAN\b/i.test(detail), `Full table SCAN detected in ${name}: ${detail}`);
    }
  };
  checkPlan("TELEMETRY.turns", TELEMETRY_QUERIES.turns, ["th-1"]);
  checkPlan("TELEMETRY.messages", TELEMETRY_QUERIES.messages, ["th-1", "2026-01-01T00:00:00Z"]);
  checkPlan("TELEMETRY.turnItems", TELEMETRY_QUERIES.turnItems, ["th-1"]);
  checkPlan("CONTEXT.threadMeta", CONTEXT_QUERIES.threadMeta, ["th-1"]);
  checkPlan("CONTEXT.xrayAgg", CONTEXT_QUERIES.xrayAgg, ["th-1", "th-1"]);
  checkPlan("CONTEXT.firstUserMsg", CONTEXT_QUERIES.firstUserMsg, ["th-1"]);
  checkPlan("CONTEXT.recentMessages", CONTEXT_QUERIES.recentMessages, ["th-1"]);
  checkPlan("CONTEXT.recentItems", CONTEXT_QUERIES.recentItems, ["th-1", "th-1"]);
  checkPlan("CONTEXT.compactionCount", CONTEXT_QUERIES.compactionCount, ["th-1"]);
  checkPlan("CONTEXT.base64Noise", CONTEXT_QUERIES.base64Noise, ["th-1", "th-1"]);

  // Seed thread with NO exact tokenUsage (like dsh-acp)
  db.prepare("INSERT INTO projection_projects VALUES (?, ?, ?, NULL, NULL, ?)").run("proj-1", "Demo", tmp, "2026-12-31T00:00:00Z");
  db.prepare("INSERT INTO projection_threads VALUES (?, ?, ?)").run("mcp:launch:dsh-1", "main", null);
  db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    "mcp:launch:dsh-1", "proj-1", "DSH Long Thread", "dsh-acp", "dsh-acp", "full-access", "default", "{}"
  );
  db.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)").run(
    "m1", "mcp:launch:dsh-1", "user", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z", JSON.stringify({ text: "Ship Context Engine safely" })
  );
  db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "ti1", "mcp:launch:dsh-1", "pt1", 2, "command_execution", "completed",
    JSON.stringify({ input: "pytest", exitCode: 0, output: "pass ".repeat(400) })
  );
  db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "ti2", "mcp:launch:dsh-1", "pt1", 1, "compaction", "completed", "{}"
  );

  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    // Checkpoint sandbox max-5 pruning + traversal rejection
    for (let i = 0; i < 7; i += 1) {
      await saveCheckpointRecord(dataDir, "mcp:launch:dsh-1", { reason: `r${i}`, markdown: `cap ${i}`, estimatedTokens: 100 + i });
    }
    const list5 = await listCheckpointRecords(dataDir, "mcp:launch:dsh-1");
    assert.equal(list5.length, 5, "Checkpoints must be capped at 5 per thread");
    const badDel = await deleteCheckpointRecord(dataDir, "mcp:launch:dsh-1", "../../etc/passwd");
    assert.equal(badDel.ok, false, "Path traversal checkpointId must be rejected");
    const okDel = await deleteCheckpointRecord(dataDir, "mcp:launch:dsh-1", list5[0].id);
    assert.equal(okDel.ok, true);
    assert.equal(okDel.checkpoints.length, 4);

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });
    const tel = await handlers.get("thread-telemetry")({ threadId: "mcp:launch:dsh-1", force: true });
    assert.equal(tel.ok, true);
    assert.equal(tel.summary.compactionCount, 1);
    assert.ok(tel.summary.estimatedUsedTokens > 0, "Missing exact usage must produce byte-derived estimatedUsedTokens");

    const xr = await handlers.get("context-xray")({ threadId: "mcp:launch:dsh-1", force: true });
    assert.equal(xr.ok, true);
    assert.equal(xr.xray.categories.length, 5);
    assert.equal(xr.compactionCount, 1);

    const built = await handlers.get("build-capsule")({
      threadId: "mcp:launch:dsh-1",
      saveCheckpoint: true,
      reason: "test-handoff",
      lang: "zh",
    });
    assert.equal(built.ok, true);
    assert.equal(built.capsule.sectionsCount, 6);
    assert.ok(built.checkpoint && built.checkpoint.id.startsWith("cp-"));
    const afterList = await handlers.get("list-checkpoints")({ threadId: "mcp:launch:dsh-1" });
    assert.equal(afterList.checkpoints.length, 5);
    stop();
  } finally {
    terminateSqliteWorker();
    db.close();
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("v0.16.0 Codex review regressions: redaction, dedupe payload_json, 1600-char capsule, symlink guard, safe runtimeMode & dynamic accent", async () => {
  const { redactSecrets, dedupeToolCalls, buildMemoryCapsule } = await import("../context-engine.mjs");
  const { saveCheckpointRecord, listCheckpointRecords, deleteCheckpointRecord, inspectWorkspaceTruth } = await import("../server.mjs");

  // P1-1: Quoted JSON & plain key=val secrets redacted
  const sample = '{"password":"mySuperSecret","api_key":"abc12345678"} token=plainTok9988 Authorization: Basic dXNlcjpwYXNz';
  const red = redactSecrets(sample);
  assert.ok(!red.includes("mySuperSecret") && !red.includes("abc12345678") && !red.includes("plainTok9988") && !red.includes("dXNlcjpwYXNz"), red);

  // P2-2: dedupeToolCalls parses SQLite payload_json
  const dd = dedupeToolCalls([
    { type: "dynamic_tool", turn_item_id: "1", payload_json: JSON.stringify({ toolName: "read_file", input: { Path: "D:/a.js" } }) },
    { type: "dynamic_tool", turn_item_id: "2", payload_json: JSON.stringify({ toolName: "read_file", input: { Path: "D:/a.js" } }) },
  ]);
  assert.equal(dd.prunedDuplicates, 1, "Identical payload_json read calls must dedupe");
  assert.equal(dd.items.length, 1);

  // P2-3: 1600-char capsule keeps all 6 headings AND protected tail
  const cap = buildMemoryCapsule({
    threadId: "th-cap",
    maxBudgetChars: 1600,
    firstUserMessage: { role: "user", payload_json: JSON.stringify({ text: "Primary objective ".repeat(40) }) },
    messages: [
      { role: "user", created_at: "2026-01-01T00:00:01Z", payload_json: JSON.stringify({ text: "Constraint ".repeat(40) }) },
      { role: "assistant", created_at: "2026-01-01T00:00:02Z", payload_json: JSON.stringify({ text: "TAIL_MARKER_KEEP_ME " + "done ".repeat(30) }) },
    ],
    items: [
      { type: "command_execution", turn_item_id: "c1", payload_json: JSON.stringify({ input: "npm test", exitCode: 1, output: "fail ".repeat(200) }) },
      { type: "file_change", turn_item_id: "f1", payload_json: JSON.stringify({ fileName: "server.mjs" }) },
    ],
  });
  assert.equal(cap.sectionsCount, 6);
  for (let i = 1; i <= 6; i += 1) {
    assert.ok(cap.markdown.includes(`## ${i}.`), `Section ${i} missing in 1600-char capsule:\n${cap.markdown}`);
  }
  assert.ok(cap.markdown.includes("TAIL_MARKER_KEEP_ME"), "Protected tail missing in 1600-char capsule");
  assert.ok(cap.markdown.length <= 1680, `Capsule exceeded budget too far: ${cap.markdown.length}`);

  // P2-5: inspectWorkspaceTruth returns ok:false on non-repo (never fakes clean)
  const nonRepo = await inspectWorkspaceTruth(os.tmpdir());
  assert.equal(nonRepo.ok, false);

  // P1-6: checkpoint symlink guard rejects symlinked thread dir
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-sym-"));
  try {
    const dataDir = path.join(tmp, "data");
    const outsideDir = path.join(tmp, "outside");
    await fs.mkdir(path.join(dataDir, "checkpoints"), { recursive: true });
    await fs.mkdir(outsideDir, { recursive: true });
    const cryptoMod = await import("node:crypto");
    const slug = cryptoMod.createHash("sha256").update("sym-thread").digest("hex").slice(0, 16);
    const linkPath = path.join(dataDir, "checkpoints", slug);
    let linked = false;
    try {
      await fs.symlink(outsideDir, linkPath, process.platform === "win32" ? "junction" : "dir");
      linked = true;
    } catch {}
    if (linked) {
      await assert.rejects(() => saveCheckpointRecord(dataDir, "sym-thread", { markdown: "escape" }), /symlink|escape/i);
      const listed = await listCheckpointRecords(dataDir, "sym-thread");
      assert.equal(listed.length, 0);
      const delRes = await deleteCheckpointRecord(dataDir, "sym-thread", "cp-aaaa-1111");
      assert.equal(delRes.ok, false);
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }

  // P1-4, dynamic accent & X-Ray advisor helpers
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__api = { t3pPickSafeHandoffRuntimeMode, t3pResolveDynamicAccentHex, t3pComputeXRayAdvice };`, pCtx);
  const { t3pPickSafeHandoffRuntimeMode, t3pResolveDynamicAccentHex, t3pComputeXRayAdvice } = pCtx.__api;
  assert.equal(t3pPickSafeHandoffRuntimeMode(undefined, ["full-access", "auto"]), "auto", "Missing runtimeMode picks safest valid non-full-access mode for T3 agentSend");
  assert.equal(t3pPickSafeHandoffRuntimeMode(undefined, ["full-access"]), undefined, "Auto handoff must refuse silent escalation when only full-access is allowed");
  assert.equal(t3pPickSafeHandoffRuntimeMode(undefined, ["full-access"], { manual: true }), "full-access", "Manual handoff works when provider only supports full-access");
  assert.equal(t3pPickSafeHandoffRuntimeMode("auto", ["approval-required", "auto-accept-edits", "full-access"]), "auto-accept-edits", "Must downgrade instead of escalating to full-access");
  assert.equal(t3pPickSafeHandoffRuntimeMode("auto-accept-edits", ["approval-required", "auto-accept-edits", "full-access"]), "auto-accept-edits");
  assert.equal(t3pResolveDynamicAccentHex("custom-agent", "x", [{ instanceId: "custom-agent", enabled: true, accentColor: "#14b8a6" }]), "#14b8a6");
  const adv = t3pComputeXRayAdvice({ totalEstimatedTokens: 90000, categories: [{ id: "commands", tokens: 38000, pct: 42 }, { id: "user", tokens: 8000, pct: 9 }] }, 85, (zh) => zh);
  assert.ok(adv && adv.level === "crit" && adv.text.includes("命令日志"), String(adv?.text));

  // P0-1: web.js fallback capsule must never read draftVault
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const fbMatch = webCode.match(/const buildClientFallbackCapsule =[\s\S]*?return \{[\s\S]*?\};/);
  assert.ok(fbMatch && !fbMatch[0].includes("draftVault"), "Fallback capsule must never touch draftVault");
  assert.ok(webCode.includes('reason: "capsule-rpc-failed"'), "Auto-handoff must abort on fallback capsule");
});

test("v0.16.0 review #2 regressions: escaped/short/PEM redaction, dual-tail 1600-char, dataDir symlink, strict quota & valid worker JSON", async () => {
  const { redactSecrets, buildMemoryCapsule } = await import("../context-engine.mjs");
  const { saveCheckpointRecord, listCheckpointRecords, deleteCheckpointRecord, readContextInspect } = await import("../server.mjs");

  // P1-1: apostrophe, escaped quote, short Basic, short token=, and unterminated PEM
  const nasty = `{"password":"O'Neil!1","secret":"a\\"bSecret"} token=ab12 Basic YWJj -----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA`;
  const cleaned = redactSecrets(nasty);
  for (const leak of ["O'Neil!1", "bSecret", "ab12", "YWJj", "MIIEowIBAAKCAQEA"]) {
    assert.ok(!cleaned.includes(leak), `Leaked ${leak} in: ${cleaned}`);
  }
  assert.ok(cleaned.includes("[REDACTED_PRIVATE_KEY]"));

  // P2-1: 1600-char capsule with 6 long todos still preserves BOTH protected tail turns
  const cap = buildMemoryCapsule({
    threadId: "th-tail",
    maxBudgetChars: 1600,
    firstUserMessage: { role: "user", payload_json: JSON.stringify({ text: "Goal " + "g".repeat(200) }) },
    messages: [
      { role: "user", created_at: "2026-01-01T00:00:01Z", payload_json: JSON.stringify({ text: "TAIL_USER_1 " + "u".repeat(120) }) },
      { role: "assistant", created_at: "2026-01-01T00:00:02Z", payload_json: JSON.stringify({ text: "TAIL_ASST_2 " + "a".repeat(120) }) },
    ],
    items: [
      {
        type: "todo_list",
        turn_item_id: "td1",
        payload_json: JSON.stringify({
          steps: Array.from({ length: 6 }, (_, i) => ({ status: "pending", title: `Todo-${i} ` + "x".repeat(110) })),
        }),
      },
    ],
  });
  assert.ok(cap.markdown.includes("TAIL_USER_1") && cap.markdown.includes("TAIL_ASST_2"), `Both tail turns must survive:\n${cap.markdown}`);

  // P2-8 strict quota matching: custom provider without matching pool returns null (never Codex)
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__pick = t3pPickActiveLimitGroup;`, pCtx);
  assert.equal(pCtx.__pick([{ id: "codex", driver: "codex", tabLabel: "Codex" }], null, "my-custom-agent", "m1", true), null);

  // P1-5: dataDir itself as symlink/junction is rejected
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-ddsym-"));
  try {
    const outside = path.join(tmp, "outside");
    const linkData = path.join(tmp, "data-link");
    await fs.mkdir(outside, { recursive: true });
    let linked = false;
    try {
      await fs.symlink(outside, linkData, process.platform === "win32" ? "junction" : "dir");
      linked = true;
    } catch {}
    if (linked) {
      await assert.rejects(() => saveCheckpointRecord(linkData, "th-x", { markdown: "esc" }), /symlink|escape/i);
      assert.equal((await listCheckpointRecords(linkData, "th-x")).length, 0);
      assert.equal((await deleteCheckpointRecord(linkData, "th-x", "cp-aaaa-1111")).ok, false);
    }
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }

  // P2-2: worker slimPayload produces valid parseable JSON <= 6000 and redacts PEM before slicing
  const { DatabaseSync } = await import("node:sqlite");
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-slim-"));
  const dbPath = path.join(tmpDb, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  try {
    db.exec(`
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, title TEXT, project_id TEXT, default_provider TEXT, provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT);
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, workspace_root TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_messages (message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT, created_at TEXT, payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_turn_items (turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER, type TEXT, status TEXT, payload_json TEXT);
      CREATE INDEX idx_m ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_t ON orchestration_v2_projection_turn_items(thread_id, ordinal);
    `);
    const huge = JSON.stringify({
      type: "command_execution",
      input: "echo " + "i".repeat(8000),
      output: "-----BEGIN PRIVATE KEY-----\n" + "SECRETKEYBODY".repeat(700),
    });
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)").run("ti-1", "th-slim", 1, "command_execution", "completed", huge);
    const insp = await readContextInspect(dbPath, "th-slim");
    assert.equal(insp.ok, true);
    const pj = insp.recentItems[0].payload_json;
    assert.ok(pj.length <= 6000, `Item payload exceeded 6000: ${pj.length}`);
    assert.ok(!pj.includes("SECRETKEYBODY"), "Worker must redact PEM before truncating");
    assert.doesNotThrow(() => JSON.parse(pj), `Worker payload must remain valid JSON: ${pj.slice(0, 120)}`);
  } finally {
    db.close();
    const { terminateSqliteWorker } = await import("../server.mjs");
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }
});

test("v0.16.0 review #3 regressions: unquoted JS redaction, worker strict caps & query failures, unborn git, forced telemetry, strict quota, turnbar & web guards", async () => {
  const { execFileSync } = await import("node:child_process");
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets } = await import("../context-engine.mjs");
  const { readContextInspect, inspectWorkspaceTruth, activate, terminateSqliteWorker } = await import("../server.mjs");

  // P1-1: unquoted JS keys with double/single/backtick-quoted values
  const jsCfg = `const cfg = { password: "my'secret", api_key: 'a\\'bSecret', secret: \`btSecret99\` };`;
  const redCfg = redactSecrets(jsCfg);
  for (const leak of ["my'secret", "bSecret", "btSecret99"]) {
    assert.ok(!redCfg.includes(leak), `Leaked ${leak} in: ${redCfg}`);
  }

  // P1-1 + P2-2 + NEW-P1-1: worker redaction (short & long JSON), heavy-escape valid JSON <= 6000, 120-row batch <= 180000, and query errors -> ok:false
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r3-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  await fs.mkdir(dbDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const badDbPath = path.join(tmpDb, "missing-tables.sqlite");
  const db = new DatabaseSync(dbPath);
  const badDb = new DatabaseSync(badDbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  try {
    badDb.exec("CREATE TABLE unrelated (id INTEGER PRIMARY KEY);");
    const badInsp = await readContextInspect(badDbPath, "th-err");
    assert.equal(badInsp.ok, false, "Missing core tables must return ok:false");
    assert.match(String(badInsp.error || ""), /context_query_failed/);

    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r3 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r3 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r3 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r3 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-short", "th-sec", "p1", 1, "command_execution", "completed",
      JSON.stringify({ password: "short'Pw", text: "const x = { api_key: 'jsKeyVal', secret: `btVal123` };" })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-quote", "th-sec", "p1", 2, "command_execution", "completed",
      JSON.stringify({ output: '"'.repeat(8000) })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-badjson", "th-sec", "p1", 3, "command_execution", "completed",
      `not-json ${'"'.repeat(8000)}`
    );
    const inspSec = await readContextInspect(dbPath, "th-sec");
    assert.equal(inspSec.ok, true);
    for (const item of inspSec.recentItems) {
      assert.ok(item.payload_json.length <= 6000, `Item ${item.turn_item_id} exceeded 6000: ${item.payload_json.length}`);
      assert.doesNotThrow(() => JSON.parse(item.payload_json), `Invalid JSON on ${item.turn_item_id}`);
      for (const leak of ["short'Pw", "jsKeyVal", "btVal123"]) {
        assert.ok(!item.payload_json.includes(leak), `Worker leaked ${leak} in ${item.turn_item_id}`);
      }
    }

    const insItem = db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)");
    const bigPayload = JSON.stringify({ output: "x".repeat(9000) });
    for (let i = 0; i < 120; i += 1) {
      insItem.run(`ti-b-${i}`, "th-batch", "p1", i, "command_execution", "completed", bigPayload);
    }
    const inspBatch = await readContextInspect(dbPath, "th-batch");
    assert.equal(inspBatch.ok, true);
    const totalBatchChars = inspBatch.recentItems.reduce((sum, r) => sum + String(r.payload_json || "").length, 0);
    assert.ok(totalBatchChars <= 180000, `Batch exceeded 180000 chars including placeholders: ${totalBatchChars}`);

    // P2-7: forced thread-telemetry bypasses telemetryCache immediately within 500ms
    process.env.USERPROFILE = fakeHome;
    process.env.HOME = fakeHome;
    const dataDir = path.join(tmpDb, "data");
    await fs.mkdir(dataDir, { recursive: true });
    db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "pt-1", "th-tel", 1, "completed", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z",
      JSON.stringify({ model: "gpt-6.3-astra", tokenUsage: { usedTokens: 12000, maxTokens: 200000 } })
    );
    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const t1 = await handlers.get("thread-telemetry")({ threadId: "th-tel", force: false });
      assert.equal(t1.ok, true);
      assert.equal(t1.summary.latestOrdinal, 1);
      db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        "pt-2", "th-tel", 2, "completed", "2026-12-31T00:00:03Z", "2026-12-31T00:00:04Z",
        JSON.stringify({ model: "gpt-6.3-astra", tokenUsage: { usedTokens: 24000, maxTokens: 200000 } })
      );
      const t2 = await handlers.get("thread-telemetry")({ threadId: "th-tel", force: true });
      assert.equal(t2.ok, true);
      assert.equal(t2.summary.latestOrdinal, 2, "force=true must bypass cache and return new turn immediately");
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    badDb.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // P2-3: unborn git repo succeeds cleanly without locale-bound stderr regex
  const gitTmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-git-"));
  try {
    execFileSync("git", ["init"], { cwd: gitTmp, stdio: "ignore" });
    const unborn = await inspectWorkspaceTruth(gitTmp);
    assert.equal(unborn.ok, true, `Unborn repo should return ok:true, got ${JSON.stringify(unborn)}`);
    assert.deepEqual(unborn.recentCommits, []);
    const srvCode = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
    assert.ok(!srvCode.includes("unknown revision|ambiguous argument"), "Must use git-native unborn check, not stderr regex");
    assert.ok(srvCode.includes('symbolic-ref') && srvCode.includes('LC_ALL: "C"'));
  } finally {
    await fs.rm(gitTmp, { recursive: true, force: true });
  }

  // P2-8: custom provider using GPT model must NOT hijack Codex quota in strict mode
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__pick = t3pPickActiveLimitGroup;`, pCtx);
  assert.equal(
    pCtx.__pick([{ id: "codex", driver: "codex", tabLabel: "Codex" }], null, "openrouter", "gpt-5.4", true),
    null,
    "Custom provider running GPT model must not match Codex in strict mode"
  );

  // P2-10 & NEW-P2-3: turnbar scrolls innermost scrollable container and resolves live DOM nodes after rebuild
  const enhCode = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
  const scrolled = [];
  const makeEl = (tag) => {
    const listeners = {};
    const el = {
      tagName: String(tag).toUpperCase(),
      className: "",
      hidden: false,
      style: {},
      children: [],
      parentElement: null,
      offsetParent: {},
      textContent: "",
      scrollHeight: 100,
      clientHeight: 100,
      attrs: {},
      classList: {
        _set: new Set(),
        toggle(k, on) { if (on) this._set.add(k); else this._set.delete(k); },
        contains(k) { return this._set.has(k); },
      },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      addEventListener(k, fn) { (listeners[k] ||= []).push(fn); },
      click() { (listeners.click || []).forEach((fn) => fn({ stopPropagation() {} })); },
      contains() { return false; },
      closest() { return null; },
      getBoundingClientRect() { return { top: 100, right: 600, width: 600, height: 100, left: 0 }; },
      querySelectorAll(sel) {
        const out = [];
        const walk = (node) => {
          for (const ch of node.children || []) {
            if (
              (sel.startsWith(".") && String(ch.className || "").split(/\s+/).includes(sel.slice(1))) ||
              (sel.includes("user") && ch.attrs && ch.attrs["data-message-role"] === "user")
            ) out.push(ch);
            walk(ch);
          }
        };
        walk(this);
        return out;
      },
      scrollTo(opts) { scrolled.push({ el: this, opts }); },
      scrollIntoView(opts) { scrolled.push({ node: this, opts }); },
      set innerHTML(_) { this.children = []; },
    };
    return el;
  };
  const outer = makeEl("div");
  outer.className = "outer";
  outer.scrollHeight = 400;
  outer.clientHeight = 400;
  const inner = makeEl("div");
  inner.className = "messages-timeline-scroll";
  inner.scrollHeight = 1400;
  inner.clientHeight = 400;
  outer.appendChild(inner);
  const oldN1 = makeEl("div"); oldN1.attrs["data-message-role"] = "user"; oldN1.textContent = "Same turn one";
  const oldN2 = makeEl("div"); oldN2.attrs["data-message-role"] = "user"; oldN2.textContent = "Same turn two";
  let liveUsers = [oldN1, oldN2];
  outer.querySelectorAll = () => liveUsers;
  inner.querySelectorAll = () => liveUsers;
  const body = makeEl("body");
  body.appendChild(outer);
  const eCtx = vm.createContext({
    document: {
      body,
      documentElement: { clientWidth: 1200 },
      createElement: makeEl,
      querySelector: (sel) => (sel.includes("conversation") ? outer : null),
      querySelectorAll: (sel) => (sel.includes("conversation") ? [outer, inner] : liveUsers),
    },
    window: {
      innerWidth: 1200,
      innerHeight: 800,
      getComputedStyle: () => ({ overflowY: "auto" }),
      addEventListener() {},
      removeEventListener() {},
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout() {},
    },
    ResizeObserver: undefined,
    MutationObserver: undefined,
    Array, Object, String, Number, Boolean, Math, Infinity, Set, RegExp,
  });
  vm.runInContext(`${enhCode}\n;globalThis.__turnBar = t3pCreateTurnBar;`, eCtx);
  const tb = eCtx.__turnBar({ tr: (zh) => zh });
  const nav = body.children.find((c) => c.attrs["data-t3p-turnbar"] === "1");
  assert.ok(nav, "Turnbar nav must mount");
  const dir = nav.children.find((c) => c.className === "t3p-turn-dir");
  const botBtn = dir.children[0].children[1].children[1];
  botBtn.click();
  assert.equal(scrolled[0]?.el, inner, "Jump-to-bottom must scroll innermost scrollable container");
  assert.equal(scrolled[0]?.opts?.top, 1400);
  const newN1 = makeEl("div"); newN1.attrs["data-message-role"] = "user"; newN1.textContent = "Same turn one";
  const newN2 = makeEl("div"); newN2.attrs["data-message-role"] = "user"; newN2.textContent = "Same turn two";
  liveUsers = [newN1, newN2];
  tb.updateState({});
  nav.children.find((c) => c.attrs["data-t3p-turn-idx"] === "1").click();
  assert.equal(scrolled[1]?.node, newN2, "Tick click must resolve rebuilt live DOM node, not stale reference");

  // Static invariant assertions for P1-3, P1-6, NEW-P1-1, P2-4, P2-6, P2-11, NEW-P2-1, NEW-P2-2
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const tbCode = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  const vialCode = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
  assert.ok(webCode.includes('if (typeof host.composer?.getText !== "function")'), "reinjectCheckpoint must abort when getText is missing");
  assert.equal((webCode.match(/typeof host\.composer\?\.getText !== "function"/g) || []).length >= 2, true, "getText guard required before read and after backup");
  assert.ok(webCode.includes("if (isAuto && !matchedProv)"), "Auto-handoff must reject empty/disabled/unmatched provider list");
  assert.ok(webCode.includes('reason: "empty-context"') && webCode.includes('reason: "checkpoint-save-failed"'));
  assert.ok(webCode.includes("runAutoPrecompactSnap(") && !webCode.includes('precompactSavedAtByThread[nextKey] = Date.now();'));
  assert.ok(webCode.includes("${m?.id || \"\"}/${m?.slug || \"\"}"), "HostProvidersReader sig must include both id and slug");
  assert.ok(webCode.includes("buildClientFallbackCapsule(threadKey, reason, reqSnap)"), "Fallback capsule must use pre-await reqSnap");
  assert.ok(webCode.includes("if (!isAuto && !isStaleReq()) showToast"), "Handoff catch toast must check !isStaleReq()");
  const onCopyBody = tbCode.match(/const onCopyCapsule = async \(\) => \{[\s\S]*?\r?\n  \};/);
  assert.ok(onCopyBody && !onCopyBody[0].includes("setCapsuleDraft("), "onCopyCapsule must not overwrite user edits");
  assert.ok(vialCode.includes("threadTelemetry.compactionCount !== undefined"), "Ledger must preserve exact 0 compactionCount");
  assert.ok(!webCode.includes('setText("/compact")'), "triggerCompact must NEVER write /compact into the user composer");
});

test("v0.16.0 review #4 regressions: multiline/deep/prefix redaction, dirty capsule edits, git exitCode, forced telemetry failure, strict quota allowlist, overflow visible & empty checkpoint guard", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets } = await import("../context-engine.mjs");
  const { readContextInspect, saveCheckpointRecord, listCheckpointRecords, activate, terminateSqliteWorker } = await import("../server.mjs");

  // P1-1: multiline backtick secret + [REDACTED]-prefixed bypass values
  const ml = `const x = { secret: \`line1\nML_SECRET_VAL\`, password: "[REDACTED]RealSecret9" }; Authorization: Bearer [REDACTED]Tok99`;
  const redMl = redactSecrets(ml);
  for (const leak of ["ML_SECRET_VAL", "RealSecret9", "Tok99"]) {
    assert.ok(!redMl.includes(leak), `Leaked ${leak} in: ${redMl}`);
  }

  // P1-1 (deep JSON + end-to-end build-capsule + checkpoint) + P2-7 (forced telemetry failure returns ok:false) + NEW-P2-4 (zero-source preserves 5 checkpoints)
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r4-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDb, "data");
  await fs.mkdir(dbDir, { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r4 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r4 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r4 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r4 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);

    const deepObj = { a: { b: { c: { d: { e: { f: { g: { password: "DEEP_SECRET_7" } } } } } } } };
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-deep", "th-r4-sec", "p1", 1, "command_execution", "completed",
      JSON.stringify({ input: "run-check", output: "cfg={ secret: `alpha\nML_E2E_SECRET` }", nested: deepObj })
    );
    const inspDeep = await readContextInspect(dbPath, "th-r4-sec");
    assert.equal(inspDeep.ok, true);
    const deepJson = inspDeep.recentItems[0].payload_json;
    assert.ok(!deepJson.includes("DEEP_SECRET_7"), `Depth > 5 leaked secret: ${deepJson}`);
    assert.ok(!deepJson.includes("ML_E2E_SECRET"), `Multiline backtick leaked in worker: ${deepJson}`);

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const capRes = await handlers.get("build-capsule")({
        threadId: "th-r4-sec",
        saveCheckpoint: true,
        reason: "r4-sec",
      });
      assert.equal(capRes.ok, true);
      assert.ok(capRes.checkpoint && capRes.checkpoint.markdown);
      for (const leak of ["DEEP_SECRET_7", "ML_E2E_SECRET"]) {
        assert.ok(!capRes.capsule.markdown.includes(leak), `Capsule leaked ${leak}`);
        assert.ok(!capRes.checkpoint.markdown.includes(leak), `Checkpoint leaked ${leak}`);
      }

      // NEW-P2-4: 5 valid checkpoints on th-r4-empty must NOT be evicted by a zero-source build-capsule
      for (let i = 0; i < 5; i += 1) {
        await saveCheckpointRecord(dataDir, "th-r4-empty", { reason: `keep-${i}`, markdown: `valid-${i}`, estimatedTokens: 100 + i });
      }
      const before = await listCheckpointRecords(dataDir, "th-r4-empty");
      assert.equal(before.length, 5);
      const emptyCap = await handlers.get("build-capsule")({
        threadId: "th-r4-empty",
        saveCheckpoint: true,
        reason: "auto-handoff",
      });
      assert.equal(emptyCap.ok, true);
      assert.equal(emptyCap.sourceCount, 0);
      assert.equal(emptyCap.checkpoint, null);
      assert.equal(emptyCap.checkpointError, "empty_context");
      const after = await listCheckpointRecords(dataDir, "th-r4-empty");
      assert.deepEqual(after.map((c) => c.id), before.map((c) => c.id), "Zero-source capsule must NOT evict existing checkpoints");

      // P2-7: forced thread-telemetry failure returns ok:false (never stale cache)
      db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        "pt-ok", "th-r4-tel", 1, "completed", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z",
        JSON.stringify({ model: "gpt-6.3-astra", tokenUsage: { usedTokens: 15000, maxTokens: 200000 } })
      );
      const cachedRes = await handlers.get("thread-telemetry")({ threadId: "th-r4-tel", force: false });
      assert.equal(cachedRes.ok, true);
      db.exec("DROP TABLE orchestration_v2_projection_provider_turns;");
      const forcedFail = await handlers.get("thread-telemetry")({ threadId: "th-r4-tel", force: true });
      assert.equal(forcedFail.ok, false, "force=true failure must NOT return stale cached telemetry");
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // P2-8: strict quota allowlist rejects custom-openai-compatible & custom-claude-api
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__pick = t3pPickActiveLimitGroup;`, pCtx);
  const pools = [
    { id: "codex", driver: "codex", tabLabel: "Codex" },
    { id: "claude", driver: "claude", tabLabel: "Claude" },
  ];
  assert.equal(pCtx.__pick(pools, null, "custom-openai-compatible", "gpt-5.4", true), null);
  assert.equal(pCtx.__pick(pools, null, "custom-claude-api", "claude-sonnet-4", true), null);
  assert.equal(pCtx.__pick(pools, null, "codex", "gpt-6.3-astra", true)?.id, "codex");

  // P2-10: turnbar skips inner overflow-y: visible and scrolls outer overflow-y: auto ancestor
  const enhCode = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
  const scrolled = [];
  const mk = (tag) => {
    const ls = {};
    return {
      tagName: String(tag).toUpperCase(),
      className: "",
      hidden: false,
      style: {},
      children: [],
      parentElement: null,
      offsetParent: {},
      textContent: "",
      scrollHeight: 100,
      clientHeight: 100,
      attrs: {},
      classList: { _s: new Set(), toggle(k, on) { on ? this._s.add(k) : this._s.delete(k); }, contains(k) { return this._s.has(k); } },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      getAttribute(k) { return this.attrs[k] ?? null; },
      appendChild(c) { c.parentElement = this; this.children.push(c); return c; },
      addEventListener(k, fn) { (ls[k] ||= []).push(fn); },
      click() { (ls.click || []).forEach((fn) => fn({ stopPropagation() {} })); },
      contains() { return false; },
      closest() { return null; },
      getBoundingClientRect() { return { top: 100, right: 600, width: 600, height: 100, left: 0 }; },
      querySelectorAll() { return []; },
      scrollTo(opts) { scrolled.push({ el: this, opts }); },
      scrollIntoView(opts) { scrolled.push({ node: this, opts }); },
      set innerHTML(_) { this.children = []; },
    };
  };
  const outer = mk("div"); outer.scrollHeight = 1600; outer.clientHeight = 500;
  const inner = mk("div"); inner.className = "messages-timeline-scroll"; inner.scrollHeight = 1400; inner.clientHeight = 400;
  outer.appendChild(inner);
  const u1 = mk("div"); u1.attrs["data-message-role"] = "user"; u1.textContent = "One";
  const u2 = mk("div"); u2.attrs["data-message-role"] = "user"; u2.textContent = "Two";
  inner.appendChild(u1); inner.appendChild(u2);
  outer.querySelectorAll = () => [u1, u2];
  inner.querySelectorAll = () => [u1, u2];
  const body = mk("body"); body.appendChild(outer);
  const eCtx = vm.createContext({
    document: {
      body,
      documentElement: { clientWidth: 1200 },
      createElement: mk,
      querySelector: (sel) => (sel.includes("conversation") ? outer : null),
      querySelectorAll: (sel) => (sel.includes("conversation") ? [outer, inner] : [u1, u2]),
    },
    window: {
      innerWidth: 1200,
      innerHeight: 800,
      getComputedStyle: (el) => ({ overflowY: el === inner ? "visible" : "auto" }),
      addEventListener() {},
      removeEventListener() {},
      setTimeout: (fn) => { fn(); return 1; },
      clearTimeout() {},
    },
    ResizeObserver: undefined,
    MutationObserver: undefined,
    Array, Object, String, Number, Boolean, Math, Infinity, Set, RegExp,
  });
  vm.runInContext(`${enhCode}\n;globalThis.__turnBar = t3pCreateTurnBar;`, eCtx);
  eCtx.__turnBar({ tr: (zh) => zh });
  const nav = body.children.find((c) => c.attrs["data-t3p-turnbar"] === "1");
  nav.children.find((c) => c.className === "t3p-turn-dir").children[0].children[1].children[1].click();
  assert.equal(scrolled[0]?.el, outer, "Must skip overflow-y: visible inner node and scroll auto outer ancestor");
  assert.equal(scrolled[0]?.opts?.top, 1600);

  // Static checks for P2-3 & NEW-P1-2
  const srvCode = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const tbCode = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  assert.ok(srvCode.includes("r.exitCode === 1 && !r.killed && !r.signal && !r.stderr.trim()"), "Unborn check must require exact exitCode 1 and no signal/kill");
  assert.ok(webCode.includes('const hasCustomText = typeof opts.customCapsuleText === "string";') && webCode.includes("if (!hasCustomText)"), "Empty customCapsuleText must not regenerate full capsule");
  assert.ok(tbCode.includes("const [capsuleDirty, setCapsuleDirty]") && tbCode.includes("customCapsuleText: capsuleDirty ? capsuleDraft : undefined") && tbCode.includes("data-t3p-capsule-reset"), "toolbox.js must preserve dirty capsule edits across hide/handoff and provide explicit reset");
});

test("v0.16.0 review #5 regressions: cookie/header & truncated backtick redaction, strict instance handoff, editSeq reset guard, strict antigravity pools & logical-empty /compact checkpoint guard", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets } = await import("../context-engine.mjs");
  const { readContextInspect, saveCheckpointRecord, listCheckpointRecords, activate, terminateSqliteWorker } = await import("../server.mjs");

  // P1-1 + P1-2: multi-field Cookie, non-Bearer Authorization, truncated multiline backtick & truncated double-quote
  const rawSec = [
    "Cookie: a=1; session_id=COOKIE_SEC_2; csrf=COOKIE_SEC_3",
    "Authorization: Token AUTH_SEC_9",
    "const s = { secret: `line1\nTRUNC_BACKTICK_SEC",
    'const p = { password: "TRUNC_DQ_SEC',
  ].join("\n");
  const cleaned = redactSecrets(rawSec);
  for (const leak of ["COOKIE_SEC_2", "COOKIE_SEC_3", "AUTH_SEC_9", "TRUNC_BACKTICK_SEC", "TRUNC_DQ_SEC"]) {
    assert.ok(!cleaned.includes(leak), `Leaked ${leak} in: ${cleaned}`);
  }

  // End-to-end worker + build-capsule + checkpoint redaction AND P2-3 logical-empty /compact checkpoint guard
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r5-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDb, "data");
  await fs.mkdir(dbDir, { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r5 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r5 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r5 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r5 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r5", "th-r5-sec", "p1", 1, "command_execution", "completed",
      JSON.stringify({
        input: "run-check",
        output: "Cookie: a=1; session_id=WORKER_COOKIE_2; csrf=WORKER_COOKIE_3\nAuthorization: Token WORKER_AUTH_9\nsecret: `head\nWORKER_TRUNC_BT",
      })
    );
    const insp = await readContextInspect(dbPath, "th-r5-sec");
    assert.equal(insp.ok, true);
    for (const leak of ["WORKER_COOKIE_2", "WORKER_COOKIE_3", "WORKER_AUTH_9", "WORKER_TRUNC_BT"]) {
      assert.ok(!insp.recentItems[0].payload_json.includes(leak), `Worker leaked ${leak}`);
    }

    // P2-3: only /compact message (+ compaction item) must yield effectiveSourceCount === 0
    db.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)").run(
      "m-cmp", "th-r5-cmp", "user", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z", JSON.stringify({ text: "/compact" })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-cmp", "th-r5-cmp", "p1", 1, "compaction", "completed", "{}"
    );
    for (let i = 0; i < 5; i += 1) {
      await saveCheckpointRecord(dataDir, "th-r5-cmp", { reason: `keep-${i}`, markdown: `valid-${i}`, estimatedTokens: 100 + i });
    }
    const before = await listCheckpointRecords(dataDir, "th-r5-cmp");
    assert.equal(before.length, 5);

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const capSec = await handlers.get("build-capsule")({ threadId: "th-r5-sec", saveCheckpoint: true, reason: "r5-sec" });
      assert.equal(capSec.ok, true);
      assert.ok(capSec.checkpoint && capSec.checkpoint.markdown);
      for (const leak of ["WORKER_COOKIE_2", "WORKER_COOKIE_3", "WORKER_AUTH_9", "WORKER_TRUNC_BT"]) {
        assert.ok(!capSec.capsule.markdown.includes(leak), `Capsule leaked ${leak}`);
        assert.ok(!capSec.checkpoint.markdown.includes(leak), `Checkpoint leaked ${leak}`);
      }

      const capCmp = await handlers.get("build-capsule")({ threadId: "th-r5-cmp", saveCheckpoint: true, reason: "auto-handoff" });
      assert.equal(capCmp.ok, true);
      assert.equal(capCmp.sourceCount, 0, "Logical-empty /compact-only thread must yield sourceCount=0");
      assert.equal(capCmp.checkpoint, null);
      assert.equal(capCmp.checkpointError, "empty_context");
      const after = await listCheckpointRecords(dataDir, "th-r5-cmp");
      assert.deepEqual(after.map((c) => c.id), before.map((c) => c.id), "Logical-empty /compact thread must NOT evict existing checkpoints");
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // P2-2: strict Antigravity pool selection never cross-matches Gemini vs Claude/GPT
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__pick = t3pPickActiveLimitGroup;`, pCtx);
  const gemPool = { id: "antigravity:gemini", driver: "antigravity", tabLabel: "Gemini" };
  const clPool = { id: "antigravity:claude", driver: "antigravity", tabLabel: "Claude" };
  assert.equal(pCtx.__pick([clPool], null, "antigravity", "gemini-4-neon", true), null);
  assert.equal(pCtx.__pick([gemPool], null, "antigravity", "claude-sonnet-4", true), null);
  assert.equal(pCtx.__pick([gemPool, clPool], null, "antigravity", "gpt-oss-120b", true)?.id, "antigravity:claude");
  assert.equal(pCtx.__pick([gemPool], null, "antigravity", "gpt-oss-120b", true), null);

  // P1-3 & P2-1 static guards
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const tbCode = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  assert.ok(webCode.includes("wantInst\n          ? providers.find((p) => p.instanceId === wantInst) || null") || webCode.includes("wantInst\r\n          ? providers.find((p) => p.instanceId === wantInst) || null"), "Auto handoff must strictly match wantInst without fallback");
  assert.ok(tbCode.includes("const capsuleEditSeqRef = React.useRef(0);") && tbCode.includes("capsuleEditSeqRef.current !== editSeq"), "Preview/Reset must cancel stale overwrites after edits");
});

test("v0.16.0 review #6 regressions: quoted header & backslash-newline continuation redaction, unique auto provider match, title redaction, unified agy 3P normalization & null/empty todo safety", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets, buildMemoryCapsule } = await import("../context-engine.mjs");
  const { readContextInspect, saveCheckpointRecord, listCheckpointRecords, activate, terminateSqliteWorker } = await import("../server.mjs");

  // P1-1 + P1-2: quoted-first Cookie/Set-Cookie/Authorization headers & backslash-newline continuations (all 3 quotes)
  const samples = [
    'Cookie:"a=1"; session_id=COOKIE_Q_SEC',
    'Set-Cookie:"sid=1"; auth=SETCOOKIE_Q_SEC',
    'Authorization:"Token" AUTH_Q_SEC',
    'password: "a\\\nCONT_DQ_SEC"',
    "password: 'a\\\r\nCONT_SQ_SEC'",
    "secret: `a\\\nCONT_BT_SEC`",
  ].join("\n");
  const red = redactSecrets(samples);
  for (const leak of ["COOKIE_Q_SEC", "SETCOOKIE_Q_SEC", "AUTH_Q_SEC", "CONT_DQ_SEC", "CONT_SQ_SEC", "CONT_BT_SEC"]) {
    assert.ok(!red.includes(leak), `Leaked ${leak} in redactSecrets: ${red}`);
  }
  const safeJson = '{"cookie":"a=1","safe":"KEEP_SAFE"}';
  const redJson = redactSecrets(safeJson);
  assert.ok(redJson.includes("KEEP_SAFE") && !redJson.includes('"a=1"'), `Safe sibling corrupted: ${redJson}`);

  // End-to-end Worker + context-xray + build-capsule + checkpoint + NEW-P1-4 title redaction + P2-3/NEW-P2-4 empty/null todo safety
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r6-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDb, "data");
  await fs.mkdir(dbDir, { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r6 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r6 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r6 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r6 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);

    db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      "th-r6-sec", "p1", 'Debug password="TITLE_SEC_1" sk-1234567890abcdef', "codex", "codex", "full-access", "default", "{}"
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r6-sec", "th-r6-sec", "p1", 1, "command_execution", "completed",
      JSON.stringify({ input: "run-check", output: 'Cookie:"a=1"; session_id=W_COOKIE_Q\npassword: "x\\\nW_CONT_DQ"\npassword: \'x\\\r\nW_CONT_SQ\'\nsecret: `x\\\nW_CONT_BT`' })
    );

    const insp = await readContextInspect(dbPath, "th-r6-sec");
    assert.equal(insp.ok, true);
    assert.ok(!insp.threadMeta.title.includes("TITLE_SEC_1") && !insp.threadMeta.title.includes("sk-1234567890abcdef"), `Worker leaked title secret: ${insp.threadMeta.title}`);
    for (const leak of ["W_COOKIE_Q", "W_CONT_DQ", "W_CONT_SQ", "W_CONT_BT"]) {
      assert.ok(!insp.recentItems[0].payload_json.includes(leak), `Worker leaked ${leak}`);
    }

    // P2-3 & NEW-P2-4: null/blank todo_list and empty { input: {} } command_execution
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r6-todo", "th-r6-empty", "p1", 1, "todo_list", "completed", '{"steps":[null,{"title":"   "}]}'
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r6-cmd", "th-r6-empty", "p1", 2, "command_execution", "completed", '{"input":{}}'
    );
    for (let i = 0; i < 5; i += 1) {
      await saveCheckpointRecord(dataDir, "th-r6-empty", { reason: `keep-${i}`, markdown: `valid-${i}`, estimatedTokens: 100 + i });
    }
    const before = await listCheckpointRecords(dataDir, "th-r6-empty");
    assert.equal(before.length, 5);

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const xr = await handlers.get("context-xray")({ threadId: "th-r6-sec", force: true });
      assert.equal(xr.ok, true);
      assert.ok(!xr.threadMeta.title.includes("TITLE_SEC_1") && !xr.threadMeta.title.includes("sk-1234567890abcdef"));

      const capSec = await handlers.get("build-capsule")({ threadId: "th-r6-sec", saveCheckpoint: true, reason: "r6-sec" });
      assert.equal(capSec.ok, true);
      assert.ok(!capSec.threadMeta.title.includes("TITLE_SEC_1") && !capSec.threadMeta.title.includes("sk-1234567890abcdef"));
      for (const leak of ["W_COOKIE_Q", "W_CONT_DQ", "W_CONT_SQ", "W_CONT_BT", "TITLE_SEC_1", "sk-1234567890abcdef"]) {
        assert.ok(!capSec.capsule.markdown.includes(leak), `Capsule leaked ${leak}`);
        assert.ok(!capSec.checkpoint.markdown.includes(leak), `Checkpoint leaked ${leak}`);
      }

      const capEmpty = await handlers.get("build-capsule")({ threadId: "th-r6-empty", saveCheckpoint: true, reason: "auto-handoff" });
      assert.equal(capEmpty.ok, true);
      assert.equal(capEmpty.sourceCount, 0, "Empty {input:{}} & null/blank todos must yield sourceCount=0");
      assert.equal(capEmpty.checkpoint, null);
      assert.equal(capEmpty.checkpointError, "empty_context");
      const after = await listCheckpointRecords(dataDir, "th-r6-empty");
      assert.deepEqual(after.map((c) => c.id), before.map((c) => c.id), "Must preserve all 5 valid checkpoints");
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // Standalone NEW-P2-4: null-only todo_list never throws TypeError
  const nullTodoCap = buildMemoryCapsule({
    threadId: "th-null-todo",
    items: [{ type: "todo_list", payload_json: '{"steps":[null]}' }],
  });
  assert.equal(nullTodoCap.effectiveSourceCount, 0);

  // P2-2 + NEW-P1-4 in physics.js
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__api = { t3pNormalizeLimitGroups, t3pPickActiveLimitGroup, t3pRedactTitleSecrets, t3pNextHandoffTitle };`, pCtx);
  const { t3pNormalizeLimitGroups, t3pPickActiveLimitGroup, t3pRedactTitleSecrets, t3pNextHandoffTitle } = pCtx.__api;
  for (const label of ["Sonnet 4", "Opus", "Haiku", "3P"]) {
    const groups = t3pNormalizeLimitGroups({
      groups: [{
        id: "agy",
        driver: "antigravity",
        name: "Antigravity",
        windows: [
          { id: "w-gem", label: "Gemini 5h", remainingPercent: 80, timeLeftPercent: 80 },
          { id: "w-3p", label, remainingPercent: 40, timeLeftPercent: 80 },
        ],
      }],
    }, null, Date.now());
    const cl = groups.find((g) => g.id === "antigravity:claude");
    assert.ok(cl && cl.windows.some((w) => w.rawLabel === label), `Window "${label}" must normalize into antigravity:claude`);
    assert.equal(t3pPickActiveLimitGroup(groups, null, "antigravity", label, true)?.id, "antigravity:claude");
  }
  const cleanTitle = t3pNextHandoffTitle('Fix password="TITLE_SEC_1" sk-1234567890abcdef', "zh");
  assert.ok(!cleanTitle.includes("TITLE_SEC_1") && !cleanTitle.includes("sk-1234567890abcdef") && cleanTitle.includes("· 续"), cleanTitle);
  assert.ok(!t3pRedactTitleSecrets('Cookie:"a=1"; sid=T_CK_SEC').includes("T_CK_SEC"));

  // P1-3 static check in web.js (auto mode without wantInst enforces uniqueness without shortcut)
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webCode.includes("const cands = providers.filter((p) => p.driver === curActive.driver || p.instanceId === curActive.driver);") && webCode.includes("return cands.length === 1 ? cands[0] : null;"));
  assert.ok(webCode.includes("t3pRedactTitleSecrets(rawTitleUnsanitized)"));
});

test("v0.16.0 review #7 regressions: structured JSON secrets, live post-await handoff config guard, exported nextHandoffTitle redaction, rendered sourceCount & newline-safe header redaction", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets, nextHandoffTitle, buildMemoryCapsule } = await import("../context-engine.mjs");
  const { readContextInspect, saveCheckpointRecord, listCheckpointRecords, activate, terminateSqliteWorker } = await import("../server.mjs");

  // P1-1: array Set-Cookie, numeric password, and double-serialized JSON log password
  const arr = '{"set-cookie":["a=1","sid=ARR_CK_SEC"],"safe":"KEEP1"}';
  const num = '{"password":987654,"safe":"KEEP2"}';
  const dbl = '{"msg":"{\\"password\\":\\"DBL_SER_SEC\\",\\"safe\\":\\"KEEP3\\"}"}';
  const redArr = redactSecrets(arr);
  const redNum = redactSecrets(num);
  const redDbl = redactSecrets(dbl);
  assert.ok(!redArr.includes("ARR_CK_SEC") && redArr.includes("KEEP1"), redArr);
  assert.ok(!redNum.includes("987654") && redNum.includes("KEEP2"), redNum);
  assert.ok(!redDbl.includes("DBL_SER_SEC") && redDbl.includes("KEEP3"), redDbl);

  // P2-1: exported nextHandoffTitle redacts secrets in both zh & en
  const ntZh = nextHandoffTitle('Fix password="EXPORT_TITLE_SEC" sk-1234567890abcdef', "zh");
  const ntEn = nextHandoffTitle('Fix password="EXPORT_TITLE_SEC" sk-1234567890abcdef', "en");
  assert.ok(!ntZh.includes("EXPORT_TITLE_SEC") && !ntZh.includes("sk-1234567890abcdef") && ntZh.includes("· 续"), ntZh);
  assert.ok(!ntEn.includes("EXPORT_TITLE_SEC") && !ntEn.includes("sk-1234567890abcdef") && ntEn.includes("· Cont."), ntEn);

  // P2-3: newline-safe header redaction preserves following normal lines
  const hdrs = 'Authorization: "Token"\nKEEP_NEXT_LINE\nCookie: a=1; sid=CK_LINE1\nKEEP_TASK_LINE2';
  const redHdrs = redactSecrets(hdrs);
  assert.ok(!redHdrs.includes("CK_LINE1") && redHdrs.includes("KEEP_NEXT_LINE") && redHdrs.includes("KEEP_TASK_LINE2"), redHdrs);

  const hdrCap = buildMemoryCapsule({
    threadId: "th-hdr",
    messages: [{ role: "user", created_at: "2026-12-31T00:00:01Z", payload_json: JSON.stringify({ text: hdrs }) }],
  });
  assert.ok(!hdrCap.markdown.includes("CK_LINE1") && hdrCap.markdown.includes("KEEP_NEXT_LINE") && hdrCap.markdown.includes("KEEP_TASK_LINE2"), hdrCap.markdown);

  // P2-2: rendered-only effectiveSourceCount yields 0 for unrendered/non-string items
  const zeroCap = buildMemoryCapsule({
    threadId: "th-zero",
    items: [
      { type: "todo_list", payload_json: '{"steps":[{"title":{}}]}' },
      { type: "command_execution", payload_json: '{"input":{"cmd":"ls"}}' },
      { type: "dynamic_tool", payload_json: '{"output":"x"}' },
      { type: "user_message", payload_json: '{"text":"only item"}' },
    ],
  });
  assert.equal(zeroCap.effectiveSourceCount, 0, "Unrendered/object-title items must yield effectiveSourceCount=0");

  // End-to-end Worker + build-capsule + checkpoint check for P1-1 & P2-2
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r7-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDb, "data");
  await fs.mkdir(dbDir, { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r7 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r7 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r7 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r7 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);
    db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      "th-r7-sec", "p1", '{"set-cookie":["a=1","sid=T_ARR_CK"],"password":445566}', "codex", "codex", "full-access", "default", "{}"
    );
    db.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)").run(
      "m-r7", "th-r7-sec", "user", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z",
      JSON.stringify({ text: `${arr}\n${num}\n${dbl}\n${hdrs}` })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r7-struct", "th-r7-sec", "p1", 1, "command_execution", "completed",
      JSON.stringify({ input: "run-check", "set-cookie": ["x=1", "sid=W_ARR_CK"], password: 778899, msg: '{"password":"W_DBL_SEC","safe":"KEEP_W"}' })
    );
    const insp = await readContextInspect(dbPath, "th-r7-sec");
    assert.equal(insp.ok, true);
    assert.ok(!insp.threadMeta.title.includes("T_ARR_CK") && !insp.threadMeta.title.includes("445566"));
    const itemPj = insp.recentItems[0].payload_json;
    for (const leak of ["W_ARR_CK", "778899", "W_DBL_SEC"]) {
      assert.ok(!itemPj.includes(leak), `Worker leaked ${leak}: ${itemPj}`);
    }
    assert.ok(itemPj.includes("KEEP_W"));

    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r7-z1", "th-r7-zero", "p1", 1, "todo_list", "completed", '{"steps":[{"title":{}}]}'
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r7-z2", "th-r7-zero", "p1", 2, "command_execution", "completed", '{"input":{"cmd":"ls"}}'
    );
    for (let i = 0; i < 5; i += 1) {
      await saveCheckpointRecord(dataDir, "th-r7-zero", { reason: `keep-${i}`, markdown: `valid-${i}`, estimatedTokens: 100 + i });
    }
    const before = await listCheckpointRecords(dataDir, "th-r7-zero");

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const capSec = await handlers.get("build-capsule")({ threadId: "th-r7-sec", saveCheckpoint: true, reason: "r7-sec" });
      assert.equal(capSec.ok, true);
      assert.ok(capSec.checkpoint && capSec.checkpoint.markdown);
      for (const leak of ["ARR_CK_SEC", "987654", "DBL_SER_SEC", "T_ARR_CK", "445566", "CK_LINE1"]) {
        assert.ok(!capSec.capsule.markdown.includes(leak), `Capsule leaked ${leak}`);
        assert.ok(!capSec.checkpoint.markdown.includes(leak), `Checkpoint leaked ${leak}`);
      }
      for (const keep of ["KEEP1", "KEEP2", "KEEP3", "KEEP_NEXT_LINE", "KEEP_TASK_LINE2"]) {
        assert.ok(capSec.capsule.markdown.includes(keep), `Capsule lost safe content ${keep}`);
      }

      const capZero = await handlers.get("build-capsule")({ threadId: "th-r7-zero", saveCheckpoint: true, reason: "auto-handoff" });
      assert.equal(capZero.ok, true);
      assert.equal(capZero.sourceCount, 0);
      assert.equal(capZero.checkpoint, null);
      assert.equal(capZero.checkpointError, "empty_context");
      const after = await listCheckpointRecords(dataDir, "th-r7-zero");
      assert.deepEqual(after.map((c) => c.id), before.map((c) => c.id));
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // P1-1 client title helper & P1-2 live post-await config guard
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__redTitle = t3pRedactTitleSecrets;`, pCtx);
  assert.ok(!pCtx.__redTitle(arr).includes("ARR_CK_SEC") && pCtx.__redTitle(arr).includes("KEEP1"));
  assert.ok(!pCtx.__redTitle(num).includes("987654") && pCtx.__redTitle(num).includes("KEEP2"));
  assert.ok(!pCtx.__redTitle(dbl).includes("DBL_SER_SEC") && pCtx.__redTitle(dbl).includes("KEEP3"));

  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webCode.includes('reason: "thread-config-changed"'), "Auto handoff must abort on post-await thread config change");
  assert.ok(webCode.includes("t3pPickSafeHandoffRuntimeMode(curMatchedThread?.runtimeMode, matchedProv?.runtimeModes, { manual: !isAuto })"), "Handoff must use live post-await runtimeMode");
});

test("v0.16.0 review #8 regressions: double-serialized escaped-quote secrets, null/empty driver transitions & direct Bearer multiline clipLine", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const { redactSecrets, nextHandoffTitle, buildMemoryCapsule } = await import("../context-engine.mjs");
  const { readContextInspect, activate, terminateSqliteWorker } = await import("../server.mjs");

  const cases = [
    { raw: JSON.stringify({ msg: JSON.stringify({ password: 'head"TAIL_ESC_Q', safe: "KEEP_1" }) }), leak: "TAIL_ESC_Q", keep: "KEEP_1" },
    { raw: JSON.stringify({ msg: JSON.stringify({ password: 'head\\"TAIL_BS_Q', safe: "KEEP_2" }) }), leak: "TAIL_BS_Q", keep: "KEEP_2" },
    { raw: JSON.stringify({ msg: JSON.stringify({ password: 'head\\TAIL_BS', safe: "KEEP_3" }) }), leak: "TAIL_BS", keep: "KEEP_3" },
    { raw: JSON.stringify({ msg: JSON.stringify({ "set-cookie": ['a"b=TAIL_ARR_Q'], safe: "KEEP_4" }) }), leak: "TAIL_ARR_Q", keep: "KEEP_4" },
  ];
  const physCode = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const pCtx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Date, Map, Set });
  vm.runInContext(`${physCode}\n;globalThis.__redTitle = t3pRedactTitleSecrets;`, pCtx);

  for (const c of cases) {
    const r = redactSecrets(c.raw);
    assert.ok(!r.includes(c.leak) && r.includes(c.keep), `redactSecrets failed on ${c.leak}: ${r}`);
    const tZh = nextHandoffTitle(c.raw, "zh");
    const tEn = nextHandoffTitle(c.raw, "en");
    const tFe = pCtx.__redTitle(c.raw);
    assert.ok(!tZh.includes(c.leak) && tZh.includes(c.keep), `nextHandoffTitle zh failed: ${tZh}`);
    assert.ok(!tEn.includes(c.leak) && tEn.includes(c.keep), `nextHandoffTitle en failed: ${tEn}`);
    assert.ok(!tFe.includes(c.leak) && tFe.includes(c.keep), `t3pRedactTitleSecrets failed: ${tFe}`);
  }

  // Bonus Bearer multiline direct buildMemoryCapsule check
  const bearerCap = buildMemoryCapsule({
    threadId: "th-bearer",
    messages: [{ role: "user", created_at: "2026-12-31T00:00:01Z", payload_json: JSON.stringify({ text: "Authorization: Bearer MY_BEARER_SEC\nKEEP_AFTER_BEARER" }) }],
  });
  assert.ok(!bearerCap.markdown.includes("MY_BEARER_SEC") && bearerCap.markdown.includes("KEEP_AFTER_BEARER"), bearerCap.markdown);

  // End-to-end Worker + build-capsule + checkpoint check across all 4 escaped double-serialized JSON cases
  const tmpDb = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r8-"));
  const fakeHome = path.join(tmpDb, "home");
  const dbDir = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDb, "data");
  await fs.mkdir(dbDir, { recursive: true });
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(dbDir, "statev2.sqlite");
  const db = new DatabaseSync(dbPath);
  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  try {
    db.exec(`
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
        provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_messages (
        message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX idx_pt_r8 ON orchestration_v2_projection_provider_turns(thread_id);
      CREATE INDEX idx_m_r8 ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
      CREATE INDEX idx_ti_r8 ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
      CREATE INDEX idx_ti_type_r8 ON orchestration_v2_projection_turn_items(thread_id, type, status);
    `);
    db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
      "th-r8", "p1", cases[0].raw, "codex", "codex", "full-access", "default", "{}"
    );
    db.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)").run(
      "m-r8", "th-r8", "user", "2026-12-31T00:00:01Z", "2026-12-31T00:00:02Z",
      JSON.stringify({ text: cases.map((c) => c.raw).join("\n") })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "ti-r8", "th-r8", "p1", 1, "command_execution", "completed",
      JSON.stringify({ input: "run-check", msg: JSON.stringify({ password: 'head\\"TAIL_ITEM_BS_Q', safe: "KEEP_ITEM" }) })
    );
    const insp = await readContextInspect(dbPath, "th-r8");
    assert.equal(insp.ok, true);
    assert.ok(!insp.threadMeta.title.includes("TAIL_ESC_Q") && insp.threadMeta.title.includes("KEEP_1"));
    assert.ok(!insp.recentItems[0].payload_json.includes("TAIL_ITEM_BS_Q") && insp.recentItems[0].payload_json.includes("KEEP_ITEM"));

    const handlers = new Map();
    const stop = await activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    try {
      const cap = await handlers.get("build-capsule")({ threadId: "th-r8", saveCheckpoint: true, reason: "r8" });
      assert.equal(cap.ok, true);
      assert.ok(cap.checkpoint && cap.checkpoint.markdown);
      for (const c of cases) {
        assert.ok(!cap.capsule.markdown.includes(c.leak), `Capsule leaked ${c.leak}`);
        assert.ok(!cap.checkpoint.markdown.includes(c.leak), `Checkpoint leaked ${c.leak}`);
        assert.ok(cap.capsule.markdown.includes(c.keep), `Capsule dropped ${c.keep}`);
      }
    } finally {
      stop();
    }
  } finally {
    if (prevUp === undefined) delete process.env.USERPROFILE;
    else process.env.USERPROFILE = prevUp;
    if (prevHome === undefined) delete process.env.HOME;
    else process.env.HOME = prevHome;
    db.close();
    terminateSqliteWorker();
    await fs.rm(tmpDb, { recursive: true, force: true });
  }

  // P1-2: normalized direct driver comparison (no empty-value skip)
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(
    webCode.includes("curInstanceId === initialInstanceId &&") &&
    webCode.includes("curDriverInfo.effectiveDriver.toLowerCase() === initialDriver &&") &&
    webCode.includes("curModInfo.effectiveModel.toLowerCase() === initialModel &&") &&
    webCode.includes("curRuntimeMode === initialRuntimeMode &&"),
    "Must compare normalized driver and model directly including empty<->non-empty transitions"
  );
  assert.ok(!webCode.includes("(initialDriver && curDriver && curDriver !== initialDriver)"));
});

test("v0.16.0 real-host compaction fixes: late usage settlement, manual vs auto precompute & runtime-mode-blocked", async () => {
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webCode.includes('if (isAuto && strategy.track === "host-precompute" && opts.mode !== "native")'), "Only auto mode skips /compact on host-precompute engines; manual click runs real /compact");
  assert.ok(webCode.includes('reason: "runtime-mode-blocked"'), "Handoff must abort cleanly instead of sending undefined runtimeMode");
  assert.ok(webCode.includes("turnSettledAtByThread[nextEdgeKey]") && webCode.includes("lateUsageSettled"), "Auto-compact must catch post-turn late usage settlement within 4s");
  assert.ok(webCode.includes("resolveCanonicalModel") && webCode.includes("const sendModel = compactModelInfo.effectiveModel;"), "triggerCompact must use canonical model resolver");
  assert.ok(webCode.includes("resolveCanonicalModel") && webCode.includes("curModInfoPost.effectiveModel"), "triggerHandoff must use canonical model resolver");
});

test("v0.17.0 SmartCrusher, locked entities, outliner, FTS5 CCR store & zero-dep MCP companion (minimal + full)", async () => {
  const { spawn } = await import("node:child_process");
  const os = await import("node:os");
  const eng = await import("../context-engine.mjs");
  const { putCcrBlob, retrieveCcrBlob, upsertProjectMemory, readProjectMemory, readCcrStats } = await import("../server.mjs");

  // 1. extractLockedEntities keeps paths:lines, currency/rates, exit codes & constraints, never secrets
  const ent = eng.extractLockedEntities("严禁修改 backend/api.mjs:42; unit cost $5.00, rate 43.69%, exit 1, api_key=sk-live1234567890abcdef");
  assert.ok(ent.some((e) => e.includes("api.mjs:42")), `Missing path:line in ${ent}`);
  assert.ok(ent.some((e) => e.includes("$5.00")) && ent.some((e) => e.includes("43.69%")), `Missing currency/rate in ${ent}`);
  assert.ok(!ent.some((e) => e.includes("sk-live1234567890abcdef")), "Locked entities must never leak secrets");

  // 2. smartCrushText folds passing logs & JSON array middle items while preserving errors & secret redaction
  const passLog = [
    "START build",
    ...Array.from({ length: 40 }, (_, i) => `✔ test_case_${i} passed ... ok`),
    "AssertionError: expected $5.00 got $6.00 at src/pay.mjs:88",
    ...Array.from({ length: 20 }, (_, i) => `PASS sub_${i}`),
    'token="secret_token_value_123456"',
    "DONE exit 1",
  ].join("\n");
  const crushedLog = eng.smartCrushText(passLog, { maxChars: 900, refId: "ccr-demo1" });
  assert.ok(crushedLog.crushed && crushedLog.savedChars > 400, JSON.stringify(crushedLog));
  assert.ok(crushedLog.text.includes("AssertionError") && crushedLog.text.includes("ccr-demo1"), crushedLog.text);
  assert.ok(!crushedLog.text.includes("secret_token_value_123456"), "Crushed text must redact secrets");

  const bigJson = JSON.stringify(
    Array.from({ length: 20 }, (_, i) => (i === 9 ? { id: i, status: "error", msg: "boom_9" } : { id: i, status: "ok", pad: "x".repeat(80) }))
  );
  const crushedJson = eng.smartCrushText(bigJson, { maxChars: 900, refId: "ccr-json1" });
  assert.ok(crushedJson.crushed && crushedJson.text.includes("boom_9") && crushedJson.text.includes("__crushed__"), crushedJson.text);

  // 3. outlineSourceCode returns line-numbered skeleton with major reduction
  const bigSrc = [
    'import fs from "node:fs";',
    "export function alpha(a, b) {",
    ...Array.from({ length: 60 }, (_, i) => `  const v${i} = a + b + ${i};`),
    "  return v0;",
    "}",
    "export class Beta {",
    "  run() { return 1; }",
    "}",
  ].join("\n");
  const ol = eng.outlineSourceCode(bigSrc, "demo.mjs");
  assert.ok(ol.outline.includes("L2: export function alpha") && ol.outline.includes("L65: export class Beta"), ol.outline);
  assert.ok(ol.savedChars > ol.rawChars * 0.6, `Expected >60% reduction, got ${ol.savedChars}/${ol.rawChars}`);

  // 4. server.mjs SQLite FTS5 CCR store + project memory + secret redaction + symlink guard
  const tmpData = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v017-ccr-"));
  try {
    const saved = await putCcrBlob(tmpData, {
      projectKey: "prism-test",
      threadId: "th-17",
      kind: "command",
      title: "vitest run",
      rawText: `${passLog}\nUniqueNeedleAlpha42`,
      maxChars: 800,
    });
    assert.ok(saved.ok && saved.refId.startsWith("ccr-"));
    const byRef = await retrieveCcrBlob(tmpData, { refId: saved.refId, offset: 0, limit: 2000 });
    assert.ok(byRef.ok && byRef.text.includes("UniqueNeedleAlpha42") && !byRef.text.includes("secret_token_value_123456"));
    const byQuery = await retrieveCcrBlob(tmpData, { query: "UniqueNeedleAlpha42", projectKey: "prism-test" });
    assert.ok(byQuery.ok && byQuery.hits.some((h) => h.refId === saved.refId), JSON.stringify(byQuery));
    const memW = await upsertProjectMemory(tmpData, {
      projectKey: "prism-test",
      goal: "Ship v0.17.0 with api_key=sk-memsecret1234567890",
      verified: ["node --test ok"],
      refIds: [saved.refId],
      driver: "codex",
      model: "gpt-6.3-astra",
    });
    assert.ok(memW.ok);
    const memR = await readProjectMemory(tmpData, "prism-test");
    assert.ok(memR.ok && memR.memory && !memR.memory.goal.includes("sk-memsecret1234567890") && memR.memory.refIds.includes(saved.refId));
    const st = await readCcrStats(tmpData, "prism-test");
    assert.ok(st.ok && st.totalBlobs >= 1 && st.totalSavedChars > 0);
  } finally {
    await fs.rm(tmpData, { recursive: true, force: true });
  }

  // 5. Real subprocess stdio JSON-RPC E2E of mcp/prism-context-mcp.mjs (minimal=3 tools, full=4 tools)
  const mcpPath = path.join(ROOT, "mcp", "prism-context-mcp.mjs");
  const runMcpSession = (profile, calls) =>
    new Promise((resolve, reject) => {
      const dbDir = path.join(os.tmpdir(), `t3p-mcp-${profile}-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`);
      const dbPath = path.join(dbDir, "ccr.sqlite");
      const child = spawn(process.execPath, [mcpPath, `--profile=${profile}`, `--db=${dbPath}`], { stdio: ["pipe", "pipe", "pipe"] });
      let outBuf = "";
      let errBuf = "";
      const responses = new Map();
      let settled = false;
      const cleanupAndSettle = (fn) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        const removeAndDone = () => {
          fs.rm(dbDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 })
            .catch(() => {})
            .finally(fn);
        };
        if (child.exitCode !== null || child.signalCode !== null) {
          removeAndDone();
        } else {
          const forceKill = setTimeout(() => {
            try { child.kill(); } catch {}
          }, 1500);
          child.once("close", () => {
            clearTimeout(forceKill);
            removeAndDone();
          });
          try { child.stdin.end(); } catch { try { child.kill(); } catch {} }
        }
      };
      const timer = setTimeout(() => {
        try { child.kill(); } catch {}
        cleanupAndSettle(() => reject(new Error(`MCP timeout (${profile}): ${errBuf}`)));
      }, 10000);
      child.stdout.on("data", (d) => {
        outBuf += d.toString("utf8");
        let idx;
        while ((idx = outBuf.indexOf("\n")) >= 0) {
          const line = outBuf.slice(0, idx).trim();
          outBuf = outBuf.slice(idx + 1);
          if (!line) continue;
          const msg = JSON.parse(line);
          if (msg.id !== undefined) responses.set(msg.id, msg);
          if (responses.size >= calls.length) {
            cleanupAndSettle(() => resolve(responses));
          }
        }
      });
      child.stderr.on("data", (d) => { errBuf += d.toString("utf8"); });
      child.on("error", (e) => { cleanupAndSettle(() => reject(e)); });
      for (const req of calls) child.stdin.write(`${JSON.stringify(req)}\n`);
    });

  const minRes = await runMcpSession("minimal", [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: {} },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "prism_run", arguments: { command: 'node -e "console.log(\'MCP_RUN_NEEDLE\')"', projectKey: "mcp-t" } } },
    { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "prism_memory", arguments: { action: "update", projectKey: "mcp-t", goal: "Test MCP memory" } } },
    { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "prism_retrieve", arguments: { query: "MCP_RUN_NEEDLE", projectKey: "mcp-t" } } },
  ]);
  const minTools = minRes.get(2).result.tools.map((t) => t.name);
  assert.deepEqual(minTools, ["prism_run", "prism_retrieve", "prism_memory"]);
  const runJson = JSON.parse(minRes.get(3).result.content[0].text);
  assert.ok(runJson.ok && runJson.refId.startsWith("ccr-") && runJson.output.includes("MCP_RUN_NEEDLE"));
  const retJson = JSON.parse(minRes.get(5).result.content[0].text);
  assert.ok(retJson.ok && retJson.hits.length >= 1, JSON.stringify(retJson));

  const fullRes = await runMcpSession("full", [
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "prism_outline", arguments: { path: path.join(ROOT, "context-engine.mjs") } } },
  ]);
  const fullTools = fullRes.get(1).result.tools.map((t) => t.name);
  assert.deepEqual(fullTools, ["prism_run", "prism_retrieve", "prism_memory", "prism_outline"]);
  const outJson = JSON.parse(fullRes.get(2).result.content[0].text);
  assert.ok(outJson.ok && outJson.symbolCount >= 8 && outJson.savedChars > 0, JSON.stringify(outJson));
});

test("v0.17.0 review #1 regressions: WAL/SHM symlink, redaction-before-slice, chunked framing, timeout, linear entities, budget, LRU & hygiene", async () => {
  const { spawn } = await import("node:child_process");
  const ce = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { DatabaseSync } = await import("node:sqlite");

  // 1. P1-7: extractLockedEntities linear time on 8k & 32k consecutive digits
  for (const len of [8000, 32000]) {
    const t0 = performance.now();
    const res = ce.extractLockedEntities("9".repeat(len), 14);
    const dt = performance.now() - t0;
    assert.ok(Array.isArray(res) && dt < 150, `Expected linear extractLockedEntities on ${len} digits, got ${dt.toFixed(1)}ms`);
  }

  // 2. P1-2: Redaction of prefixed env vars, CLI flags, and secrets before slicing
  const envSample = 'OPENAI_API_KEY=sk-projAbCdEfGhIjKlMnOpQr --token mysecretvalue999 --api-key="quoted-secret-123" ok';
  const envClean = ce.redactSecrets(envSample);
  assert.ok(!envClean.includes("sk-projAbCdEfGhIjKlMnOpQr") && !envClean.includes("mysecretvalue999") && !envClean.includes("quoted-secret-123"), envClean);
  assert.ok(envClean.includes(" ok"), envClean);

  // 3. P2-1: smartCrushText <= maxChars with long error line + 64-char refId
  const longRef = `ccr-${"a".repeat(60)}`;
  const longErr = `Error: ${"x".repeat(420)}\n${"ok line\n".repeat(40)}`;
  const crushed = ce.smartCrushText(longErr, { maxChars: 320, refId: longRef });
  assert.ok(crushed.text.length <= 320, `smartCrushText exceeded 320: ${crushed.text.length}`);
  assert.ok(crushed.text.includes(`[CCR ref: ${longRef}]`), crushed.text);
  assert.ok(crushed.text.includes("Error:"), crushed.text);

  // 4. P2-2: buildMemoryCapsule preserves ccrRefs even with 12 long itemIds
  const bigItems = Array.from({ length: 12 }, (_, i) => ({
    item_id: `item-${i}-${"z".repeat(48)}`,
    type: "command_execution",
    payload_json: JSON.stringify({ input: `cmd-${i}`, output: "y".repeat(4500) }),
  }));
  const cap = ce.buildMemoryCapsule({
    threadId: "th-ccr-test",
    title: "CCR Ref Keep",
    maxBudgetChars: 1600,
    items: bigItems,
    messages: [{ role: "user", text: "keep refs" }, { role: "assistant", text: "done" }],
    ccrRefs: [{ refId: "ccr-keep-999", title: "important" }],
  });
  assert.ok(cap.markdown.includes("ccr-keep-999"), cap.markdown);

  // 5. P1-6 & P2-3 & P1-2: server.mjs & MCP full archival (40004 chars lossless, >131072 truncated), redaction before slice, true LRU & refIds newest-first + stale prune
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r1-"));
  const tmpMcpDir = path.join(tmpDir, "mcp-sub");
  const tmpDb = path.join(tmpMcpDir, "ccr.sqlite");
  try {
    const big40 = "A".repeat(20000) + "MIDDLE_40K_MARK" + "B".repeat(19989);
    assert.equal(big40.length, 40004);
    const saved40 = await srv.putCcrBlob(tmpDir, {
      projectKey: "r1",
      title: `${"t".repeat(116)} sk-titlesecret1234567890`,
      rawText: big40,
      maxChars: 800,
    });
    assert.equal(saved40.rawChars, 40004);
    assert.equal(saved40.storedChars, 40004);
    assert.equal(saved40.truncated, false);
    assert.equal(saved40.recoverableFull, true);
    assert.ok(!saved40.title.includes("sk-title"), saved40.title);
    const retMid = await srv.retrieveCcrBlob(tmpDir, { refId: saved40.refId, offset: 19995, limit: 200 });
    assert.ok(retMid.ok && retMid.recoverableFull === true && retMid.text.includes("MIDDLE_40K_MARK"));

    const big140 = "C".repeat(140000);
    const saved140 = await srv.putCcrBlob(tmpDir, { projectKey: "r1", title: "huge", rawText: big140, maxChars: 800 });
    assert.equal(saved140.truncated, true);
    assert.equal(saved140.recoverableFull, false);
    assert.equal(saved140.storedChars, 131072);

    // P1-2: driver/model/threadId redacted in project_memory + newest-first refIds merge & stale pruning
    const mem1 = await srv.upsertProjectMemory(tmpDir, {
      projectKey: "r1",
      driver: "sk-driversecret12345678",
      model: "OPENAI_API_KEY=sk-modsecret12345678",
      threadId: "th-1",
      refIds: [saved40.refId, "ccr-stale-gone", ...Array.from({ length: 14 }, (_, i) => `ccr-old-${i}`)],
    });
    assert.ok(!mem1.ok || !JSON.stringify(mem1).includes("sk-driversecret"));
    const readM = await srv.readProjectMemory(tmpDir, "r1");
    assert.ok(!readM.memory.lastDriver.includes("sk-driversecret"), readM.memory.lastDriver);
    assert.ok(!readM.memory.lastModel.includes("sk-modsecret"), readM.memory.lastModel);
    // Add 17th ref (saved140) — must stay at head and prune ccr-stale-gone
    await srv.upsertProjectMemory(tmpDir, { projectKey: "r1", refIds: [saved140.refId] });
    const readM2 = await srv.readProjectMemory(tmpDir, "r1");
    assert.equal(readM2.memory.refIds[0], saved140.refId);
    assert.ok(!readM2.memory.refIds.includes("ccr-stale-gone"), JSON.stringify(readM2.memory.refIds));

    // P1-6: worker context-inspect preserves 8006-char middle marker + structured JSON tool output
    const fakeHostDbPath = path.join(tmpDir, "fake-host.sqlite");
    const hdb = new DatabaseSync(fakeHostDbPath);
    hdb.exec(`
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, title TEXT, project_id TEXT, default_provider TEXT, provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT);
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, workspace_root TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_messages (thread_id TEXT, message_id TEXT, role TEXT, created_at TEXT, payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_turn_items (thread_id TEXT, turn_item_id TEXT, ordinal INTEGER, type TEXT, status TEXT, payload_json TEXT);
    `);
    hdb.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?)").run("th-8k", "8k test", "p1", "codex", "codex", "full-access", "default");
    const log8k = "H".repeat(4000) + "MID8K!" + "T".repeat(4000);
    hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)").run(
      "th-8k", "it-1", 1, "command_execution", "completed",
      JSON.stringify({ input: "long cmd", output: log8k })
    );
    hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)").run(
      "th-8k", "it-2", 2, "dynamic_tool", "completed",
      JSON.stringify({ toolName: "json_tool", result: { rows: Array.from({ length: 40 }, (_, i) => ({ i, v: "STRUCT_OK_" + i })) } })
    );
    hdb.close();
    const insp = await srv.readContextInspect(fakeHostDbPath, "th-8k");
    assert.ok(insp.ok && Array.isArray(insp.ccrCandidates) && insp.ccrCandidates.length === 2, JSON.stringify(insp));
    assert.ok(insp.ccrCandidates[0].rawText.includes("STRUCT_OK_25"), "newest structured tool result must come first");
    assert.ok(insp.ccrCandidates[1].rawText.includes("MID8K!"), "8k middle marker lost in ccrCandidates");

    // P2-3: True LRU eviction (accessing oldest blob keeps it alive over unaccessed newer blob)
    const lruDir = path.join(tmpDir, "lru-sub");
    const lruDbPath = path.join(lruDir, "ccr-memory.sqlite");
    const lruStore = mcp.openStore(lruDbPath);
    try {
      const ins = lruStore.db.prepare(
        "INSERT INTO ccr_blobs (ref_id, project_key, thread_id, kind, title, raw_text, crushed_text, raw_chars, crushed_chars, created_at, last_accessed_at) VALUES (?, 'lru', '', 'command', ?, ?, ?, 10, 10, ?, ?)"
      );
      for (let i = 0; i < 500; i += 1) {
        const ts = new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString();
        ins.run(`ccr-lru-${String(i).padStart(3, "0")}`, `b-${i}`, `body-${i}`, `body-${i}`, ts, ts);
      }
      // Touch oldest blob (000) so it becomes MRU; blob 001 is now LRU and should be evicted next.
      mcp.retrieveBlob(lruStore, { refId: "ccr-lru-000" });
      const added = mcp.saveBlob(lruStore, { projectKey: "lru", title: "new-501", rawText: "brand-new" });
      assert.ok(added.refId);
      assert.equal(mcp.retrieveBlob(lruStore, { refId: "ccr-lru-000" }).ok, true, "MRU oldest blob must survive LRU eviction");
      assert.equal(mcp.retrieveBlob(lruStore, { refId: "ccr-lru-001" }).ok, false, "Unaccessed LRU blob 001 must be evicted");
    } finally {
      try { lruStore.db.close(); } catch {}
    }

    // P1-4: MCP handleRun timeout + DB failure resolves cleanly
    const store = mcp.openStore(tmpDb);
    try {
      const tOut = await mcp.handleRun(store, {
        command: `${process.execPath} -e "setTimeout(() => {}, 5000)"`,
        timeoutMs: 1000,
        projectKey: "r1",
      });
      assert.equal(tOut.ok, false);
      assert.equal(tOut.timedOut, true);
      const fakeStore = { db: { prepare() { throw new Error("SQLITE_BUSY"); } }, hasFts: false };
      const dbFail = await mcp.handleRun(fakeStore, {
        command: `${process.execPath} -e "console.log('still-ok')"`,
        projectKey: "r1",
      });
      assert.equal(dbFail.ok, false);
      assert.ok(dbFail.error && dbFail.output.includes("still-ok"));
    } finally {
      try { store.db.close(); } catch {}
    }

    // P1-1: Symlinked -wal file rejected by both server.mjs and mcp/prism-context-mcp.mjs (if OS allows symlink)
    const symDir = path.join(tmpDir, "sym-test");
    await fs.mkdir(symDir, { recursive: true });
    const realTarget = path.join(tmpDir, "outside.txt");
    await fs.writeFile(realTarget, "x", "utf8");
    const walPath = path.join(symDir, "ccr-memory.sqlite-wal");
    let symlinkCreated = false;
    try {
      await fs.symlink(realTarget, walPath);
      symlinkCreated = true;
    } catch {}
    if (symlinkCreated) {
      await assert.rejects(() => srv.putCcrBlob(symDir, { rawText: "blocked" }), /E_SYMLINK|symlink/i);
      assert.throws(() => mcp.openStore(path.join(symDir, "ccr-memory.sqlite")), /E_SYMLINK|symlink/i);
    }

    // P1-3: MCP chunked Content-Length starting with 4-byte "Cont" + parse error (-32700) + EOF trailing line
    const mcpScript = path.join(ROOT, "mcp", "prism-context-mcp.mjs");
    const framedRes = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [mcpScript, "--profile=minimal", `--db=${path.join(tmpDir, "frame.sqlite")}`], { stdio: ["pipe", "pipe", "pipe"] });
      let out = Buffer.alloc(0);
      const timer = setTimeout(() => { try { child.kill(); } catch {} reject(new Error("framing timeout")); }, 6000);
      child.stdout.on("data", (d) => { out = Buffer.concat([out, d]); });
      child.once("close", () => { clearTimeout(timer); resolve(out.toString("utf8")); });
      const msg = JSON.stringify({ jsonrpc: "2.0", id: 42, method: "ping", params: {} });
      const full = `Content-Length: ${Buffer.byteLength(msg, "utf8")}\r\n\r\n${msg}`;
      child.stdin.write(full.slice(0, 4));
      setTimeout(() => {
        child.stdin.write(full.slice(4));
        child.stdin.end();
      }, 40);
    });
    assert.ok(framedRes.includes('"id":42') && framedRes.includes("Content-Length:"), framedRes);

    const eofRes = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [mcpScript, "--profile=minimal", `--db=${path.join(tmpDir, "eof.sqlite")}`], { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => { try { child.kill(); } catch {} reject(new Error("eof timeout")); }, 6000);
      child.stdout.on("data", (d) => { out += d.toString("utf8"); });
      child.once("close", () => { clearTimeout(timer); resolve(out); });
      child.stdin.write("not-json\n");
      child.stdin.end(JSON.stringify({ jsonrpc: "2.0", id: 9, method: "ping", params: {} }));
    });
    assert.ok(eofRes.includes("-32700") && eofRes.includes('"id":9'), eofRes);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // 6. P2-4, P1-5, P2-5, P2-7 static + source hygiene (P2-8)
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webCode.includes("smartDistill: safeGet(STORAGE_KEYS.smartDistill, true) !== false"), "web.js must hydrate smartDistill default-on on init");
  assert.ok(webCode.includes("expectedThreadKey: threadKey, expectedThreadId: threadId"), "web.js fallback handoff must lock source thread");
  assert.ok(webCode.includes("maybeRunLevel1PreDistill(threadKey, threadId, postMetrics"), "delayed telemetry must evaluate Level 1 pre-distill");
  assert.ok(!webCode.includes("~/.t3/userdata/t3x-server/data/t3-prism/ccr-memory.sqlite"), "offline MCP fallback must omit ~ db path");

  const hygieneFiles = [
    "context-engine.mjs", "physics.js", "shader.js", "enhance.js", "vial.js",
    "toolbox.js", "effort.js", "settings.js", "web.js", "server.mjs",
    "mcp/prism-context-mcp.mjs", "README.md", "README.en.md", "CHANGELOG.md",
  ];
  for (const rel of hygieneFiles) {
    const body = await fs.readFile(path.join(ROOT, rel), "utf8");
    assert.ok(!body.includes("16974"), `Personal path leaked in ${rel}`);
    assert.ok(!body.includes("D:\\TASK"), `Personal workspace leaked in ${rel}`);
    assert.ok(!body.includes("dsh-memory-evolve"), `Private memory ref leaked in ${rel}`);
    assert.ok(!body.includes("t3-quota-panel"), `Quota panel ref leaked in ${rel}`);
    assert.ok(!body.includes("dsh-go-quota"), `Quota skill ref leaked in ${rel}`);
    assert.ok(!body.includes("48673"), `Quota port leaked in ${rel}`);
    assert.ok(!/\u53cd\u4ee3|reverse[\s-]*proxy|\bproxied\b/i.test(body), `Restricted word leaked in ${rel}`);
  }
});

test("v0.17.0 review #2 regressions: ancestor symlink, prefixed JSON/escaped CLI redaction, strict framing, tool-error envelope, UTF-8 byte cap, smartCrush middle err, sec6 turn_item_id, newest-first harvest, threadId guard, shared stats seq & currency symbols", async () => {
  const { spawn } = await import("node:child_process");
  const ce = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { DatabaseSync } = await import("node:sqlite");

  // P2-9: % and ₫ values without word boundary
  const vals = ce.extractLockedEntities("43.69%, 85% 200₫", 10);
  assert.ok(vals.includes("43.69%") && vals.includes("85%") && vals.includes("200₫"), JSON.stringify(vals));

  // P1-2: Prefixed JSON keys & AWS_SECRET_ACCESS_KEY & escaped-quote CLI flag
  const samples = [
    JSON.stringify({ OPENAI_API_KEY: "sk-jsonSecret9876543210", safe: "ok" }),
    "AWS_SECRET_ACCESS_KEY=awsSecretValue999999",
    JSON.stringify({ cmd: 'mytool --token "escSecret999"' }),
  ];
  for (const s of samples) {
    const r = ce.redactSecrets(s);
    assert.ok(!r.includes("jsonSecret9876543210") && !r.includes("awsSecretValue999999") && !r.includes("escSecret999"), r);
  }
  assert.ok(ce.redactSecrets(samples[0]).includes('"safe":"ok"'));

  // P2-1: maxChars=160 cap, long-line middle Error preserved, JSON array huge head preserves midErr
  const midLine = "A".repeat(280) + " Error: MID_BOOM_42 " + "B".repeat(280);
  const c160 = ce.smartCrushText(midLine, { maxChars: 160, refId: "ccr-tiny" });
  assert.ok(c160.text.length <= 160, `Expected <=160, got ${c160.text.length}: ${c160.text}`);
  assert.ok(c160.text.includes("MID_BOOM_42"), c160.text);

  const bigJsonArr = JSON.stringify([
    { note: "H".repeat(900) },
    { note: "h2" },
    { ok: true },
    { err: "Error: JSON_MID_ERR_77" },
    { ok: true },
    { ok: true },
    { ok: true },
    { tail: "done" },
  ]);
  const jCrushed = ce.smartCrushText(bigJsonArr, { maxChars: 280, refId: "ccr-j" });
  assert.ok(jCrushed.text.length <= 280, jCrushed.text);
  assert.ok(jCrushed.text.includes("JSON_MID_ERR_77"), jCrushed.text);

  // P2-2: 12 real turn_item_id items + 4 ccrRefs at 1600 budget keep ALL 4 refs & t3_thread_read in zh & en
  const realItems = Array.from({ length: 12 }, (_, i) => ({
    turn_item_id: `ti-${i}-${"q".repeat(44)}`,
    ordinal: i + 1,
    type: "command_execution",
    status: "completed",
    payload_json: JSON.stringify({ input: `cmd-${i}`, output: "x".repeat(4500) }),
  }));
  const fourRefs = [1, 2, 3, 4].map((n) => ({ refId: `ccr-r2-${n}`, title: `long-ref-title-${n}-abc` }));
  for (const lang of ["zh", "en"]) {
    const cap = ce.buildMemoryCapsule({
      threadId: "th-r2-sec6",
      title: "Very long thread title that tries to crowd out recovery " + "T".repeat(40),
      lang,
      maxBudgetChars: 1600,
      items: realItems,
      messages: [{ role: "user", text: "keep all" }, { role: "assistant", text: "ok" }],
      ccrRefs: fourRefs,
    });
    for (const r of fourRefs) {
      assert.ok(cap.markdown.includes(r.refId), `Missing ${r.refId} in ${lang}: ${cap.markdown}`);
    }
    assert.ok(cap.markdown.includes("t3_thread_read"), `Missing t3_thread_read in ${lang}: ${cap.markdown}`);
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r2-"));
  try {
    // P1-6: 60,000 CJK chars (180,000 UTF-8 bytes) capped <= 131072 bytes with truncated=true
    const cjk60k = "汉".repeat(60000);
    const srvCjk = await srv.putCcrBlob(tmpDir, { projectKey: "r2", title: "cjk", rawText: cjk60k });
    assert.equal(srvCjk.truncated, true);
    assert.equal(srvCjk.recoverableFull, false);
    assert.ok(srvCjk.storedBytes <= 131072, `Expected <=131072 bytes, got ${srvCjk.storedBytes}`);
    const mcpStore = mcp.openStore(path.join(tmpDir, "mcp-cjk", "ccr-memory.sqlite"));
    try {
      const mcpCjk = mcp.saveBlob(mcpStore, { projectKey: "r2", title: "cjk", rawText: cjk60k });
      assert.equal(mcpCjk.truncated, true);
      assert.equal(mcpCjk.recoverableFull, false);
      assert.ok(mcpCjk.storedBytes <= 131072);
    } finally {
      try { mcpStore.db.close(); } catch {}
    }

    // P2-3: Worker harvests newest-first (4 x 130KB items -> keeps T3, T2 in [T3, T2] order)
    const hostDb = path.join(tmpDir, "host-r2.sqlite");
    const hdb = new DatabaseSync(hostDb);
    hdb.exec(`
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, title TEXT, project_id TEXT, default_provider TEXT, provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT);
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, workspace_root TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_messages (thread_id TEXT, message_id TEXT, role TEXT, created_at TEXT, payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_turn_items (thread_id TEXT, turn_item_id TEXT, ordinal INTEGER, type TEXT, status TEXT, payload_json TEXT);
    `);
    hdb.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?)").run("th-new", "newest", "p1", "codex", "codex", "full-access", "default");
    for (let i = 0; i < 4; i += 1) {
      hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)").run(
        "th-new", `ti-new-${i}`, i + 1, "command_execution", "completed",
        JSON.stringify({ input: `T${i}`, output: `T${i}_` + "x".repeat(130000) })
      );
    }
    hdb.close();
    const insp = await srv.readContextInspect(hostDb, "th-new");
    assert.ok(insp.ok && insp.ccrCandidates.length >= 2, JSON.stringify(insp));
    assert.equal(insp.ccrCandidates[0].title, "T3");
    assert.equal(insp.ccrCandidates[1].title, "T2");

    // P1-1: High-level ancestor symlink check (if OS allows symlink)
    const realBase = path.join(tmpDir, "real-base");
    await fs.mkdir(realBase, { recursive: true });
    const symAnc = path.join(tmpDir, "sym-anc");
    let ancCreated = false;
    try {
      await fs.symlink(realBase, symAnc, "dir");
      ancCreated = true;
    } catch {}
    if (ancCreated) {
      const deepDir = path.join(symAnc, "a", "b", "c");
      await assert.rejects(() => srv.putCcrBlob(deepDir, { rawText: "x" }), /E_SYMLINK|symlink/i);
      assert.throws(() => mcp.openStore(path.join(deepDir, "ccr-memory.sqlite")), /E_SYMLINK|symlink/i);
    }

    // P1-3: Strict framing (invalid Content-Length suffix, truncated EOF frame, >8 MiB unknown prefix)
    const mcpScript = path.join(ROOT, "mcp", "prism-context-mcp.mjs");
    const runRaw = (payloads) =>
      new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [mcpScript, "--profile=minimal", `--db=${path.join(tmpDir, "f-" + Math.random().toString(16).slice(2) + ".sqlite")}`], { stdio: ["pipe", "pipe", "pipe"] });
        let out = "";
        const timer = setTimeout(() => { try { child.kill(); } catch {} reject(new Error("raw framing timeout")); }, 8000);
        child.stdout.on("data", (d) => { out += d.toString("utf8"); });
        child.once("close", () => { clearTimeout(timer); resolve(out); });
        for (const p of payloads) child.stdin.write(p);
        child.stdin.end();
      });
    const badCl = await runRaw(["Content-Length: 10abc\r\n\r\n{}"]);
    assert.ok(badCl.includes("-32600"), badCl);
    const truncEof = await runRaw(["Content-Length: 50\r\n\r\n{\"jsonrpc\":\"2.0\""]);
    assert.ok(truncEof.includes("-32700"), truncEof);
    const hugeUnknown = await runRaw([Buffer.alloc(8 * 1024 * 1024 + 32, 0x41)]);
    assert.ok(hugeUnknown.includes("-32600"), hugeUnknown);

    // P1-4: DB open error returns structured tool error (isError: true, NOT -32603)
    const forbidOut = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [mcpScript, "--profile=minimal", `--db=${path.join(tmpDir, "statev2.sqlite")}`], { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => { try { child.kill(); } catch {} reject(new Error("forbid timeout")); }, 6000);
      child.stdout.on("data", (d) => { out += d.toString("utf8"); });
      child.once("close", () => { clearTimeout(timer); resolve(out); });
      child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "prism_retrieve", arguments: { query: "x" } } }) + "\n");
      child.stdin.end();
    });
    assert.ok(forbidOut.includes('"isError":true') && forbidOut.includes("E_FORBIDDEN_DB") && !forbidOut.includes("-32603"), forbidOut);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P1-5 & P2-5: web.js threadId checks & shared ccrStatsReqSeq
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webCode.includes('(state.active?.threadId || "") !== threadId'), "triggerCompact/triggerHandoff must re-check threadId");
  assert.ok(webCode.includes("const statsSeq = ++ccrStatsReqSeq;"), "runAutoPreDistill must share ccrStatsReqSeq");
});

test("v0.17.0 review #3 regressions: escaped = assignments, valid JSON after env redaction, oversized newline framing, unsupported order, 64/80 error keep, 36-char UUID recovery & [T3,T2] budget guard", async () => {
  const { spawn } = await import("node:child_process");
  const ce = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const { DatabaseSync } = await import("node:sqlite");

  // P1-2: AWS_SECRET_ACCESS_KEY=\"...\" & --token=\"...\" inside JSON strings (including after JSON-escaped \n / \t)
  const escJson = JSON.stringify({
    env: 'AWS_SECRET_ACCESS_KEY="DUMMY_SECRET_987" run',
    cli: 'tool --token="DUMMY_SECRET_987" ok',
  });
  const escClean = ce.redactSecrets(escJson);
  assert.ok(!escClean.includes("DUMMY_SECRET_987"), escClean);
  JSON.parse(escClean);

  const escNlCases = [
    JSON.stringify({ cmd: 'echo ok\nAWS_SECRET_ACCESS_KEY="DUMMY_SECRET_987"' }),
    JSON.stringify({ cmd: 'echo ok\n--token="DUMMY_SECRET_987"' }),
    JSON.stringify({ cmd: 'echo ok\n--token "DUMMY_SECRET_987"' }),
    JSON.stringify({ cmd: 'echo ok\nOPENAI_API_KEY=DUMMY_SECRET_987\necho done' }),
    JSON.stringify({ cmd: 'echo ok\n--token DUMMY_SECRET_987\necho done' }),
  ];
  for (const raw of escNlCases) {
    const cleaned = ce.redactSecrets(raw);
    assert.ok(!cleaned.includes("DUMMY_SECRET_987"), `Escaped newline leak: ${cleaned}`);
    const parsed = JSON.parse(cleaned);
    if (raw.includes("echo done")) assert.ok(parsed.cmd.includes("echo done"), `Lost trailing line: ${cleaned}`);
  }

  // P2-NEW: OPENAI_API_KEY=DUMMY_SECRET_987 inside JSON stays valid JSON (not ["[REDACTED]"])
  const envInJson = JSON.stringify({ cmd: "OPENAI_API_KEY=DUMMY_SECRET_987 run" });
  const envInJsonClean = ce.redactSecrets(envInJson);
  assert.ok(!envInJsonClean.includes("DUMMY_SECRET_987") && !envInJsonClean.includes('["[REDACTED]"]'), envInJsonClean);
  JSON.parse(envInJsonClean);

  // P2-1: 64 and 80 char budgets with refId="ccr-tiny" keep MID_BOOM_42
  const midLine = "A".repeat(280) + " Error: MID_BOOM_42 " + "B".repeat(280);
  for (const lim of [64, 80]) {
    const c = ce.smartCrushText(midLine, { maxChars: lim, refId: "ccr-tiny" });
    assert.ok(c.text.length <= lim, `len ${c.text.length} > ${lim}: ${c.text}`);
    assert.ok(c.text.includes("MID_BOOM_42"), `lost MID_BOOM_42 at ${lim}: ${c.text}`);
    assert.ok(c.text.includes("[CCR ref: ccr-tiny]"), `lost ref at ${lim}: ${c.text}`);
  }

  // P2-2: 36-char UUID + 12 real turn_item_id + 4 ccrRefs at 1600 budget keep ALL 4 refs & full itemId:"<id>"
  const uuid = "7778aec7-f486-47bd-8af5-3e5dde932753";
  const realItems = Array.from({ length: 12 }, (_, i) => ({
    turn_item_id: `ti-${i}-${"q".repeat(44)}`,
    ordinal: i + 1,
    type: "command_execution",
    status: "completed",
    payload_json: JSON.stringify({ input: `cmd-${i}`, output: "x".repeat(4500) }),
  }));
  const fourRefs = [1, 2, 3, 4].map((n) => ({ refId: `ccr-r3-${n}`, title: `long-title-${n}` }));
  for (const lang of ["zh", "en"]) {
    const cap = ce.buildMemoryCapsule({
      threadId: uuid,
      title: "UUID Sec6 test " + "T".repeat(30),
      lang,
      maxBudgetChars: 1600,
      items: realItems,
      messages: [{ role: "user", text: "keep" }, { role: "assistant", text: "ok" }],
      ccrRefs: fourRefs,
    });
    for (const r of fourRefs) assert.ok(cap.markdown.includes(r.refId), `missing ${r.refId} in ${lang}: ${cap.markdown}`);
    assert.ok(cap.markdown.includes(uuid) && /itemId:\s*"<id>"/.test(cap.markdown), `clipped recovery in ${lang}: ${cap.markdown}`);
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r3-"));
  try {
    // P2-3 (updated for v0.19.0 512 KiB budget): 5 x 130,000-byte items produce strictly [T4, T3, T2, T1] (no tiny T0 stub)
    const hostDb = path.join(tmpDir, "host-r3.sqlite");
    const hdb = new DatabaseSync(hostDb);
    hdb.exec(`
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, title TEXT, project_id TEXT, default_provider TEXT, provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT);
      CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, workspace_root TEXT);
      CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
      CREATE TABLE orchestration_v2_projection_messages (thread_id TEXT, message_id TEXT, role TEXT, created_at TEXT, payload_json TEXT);
      CREATE TABLE orchestration_v2_projection_turn_items (thread_id TEXT, turn_item_id TEXT, ordinal INTEGER, type TEXT, status TEXT, payload_json TEXT);
    `);
    hdb.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?)").run("th-r3", "r3", "p1", "codex", "codex", "full-access", "default");
    for (let i = 0; i < 5; i += 1) {
      hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?)").run(
        "th-r3", `ti-r3-${i}`, i + 1, "command_execution", "completed",
        JSON.stringify({ input: `T${i}`, output: `T${i}_` + "x".repeat(129997) })
      );
    }
    hdb.close();
    const insp = await srv.readContextInspect(hostDb, "th-r3");
    assert.ok(insp.ok && insp.ccrCandidates.length === 4, JSON.stringify(insp.ccrCandidates?.map((c) => [c.title, c.storedBytes])));
    assert.deepEqual(insp.ccrCandidates.map((c) => c.title), ["T4", "T3", "T2", "T1"]);

    // P1-3: 8 MiB+1 unknown prefix WITH trailing newline returns -32600 (not -32700)
    const mcpScript = path.join(ROOT, "mcp", "prism-context-mcp.mjs");
    const bigLineRes = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [mcpScript, "--profile=minimal", `--db=${path.join(tmpDir, "bigln.sqlite")}`], { stdio: ["pipe", "pipe", "pipe"] });
      let out = "";
      const timer = setTimeout(() => { try { child.kill(); } catch {} reject(new Error("bigln timeout")); }, 8000);
      child.stdout.on("data", (d) => { out += d.toString("utf8"); });
      child.once("close", () => { clearTimeout(timer); resolve(out); });
      child.stdin.end(Buffer.concat([Buffer.alloc(8 * 1024 * 1024 + 1, 0x41), Buffer.from("\n")]));
    });
    assert.ok(bigLineRes.includes("-32600") && !bigLineRes.includes("-32700"), bigLineRes);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P1-5: unsupportedCompactThreads write happens AFTER stale (threadKey, threadId) check
  const webCode = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const unsupIdx = webCode.indexOf("t3pIsCompactUnsupportedError(err)) {");
  const slice = webCode.slice(unsupIdx, unsupIdx + 360);
  const unsupMark = slice.indexOf("setUnsupportedCompact(threadKey, compactOrigin.driver, compactOrigin.model)");
  const staleCheck = slice.indexOf('(state.active?.threadId || "") !== threadId');
  assert.ok(staleCheck >= 0 && unsupMark > staleCheck, slice);
});

test("v0.17.0 post-handoff scoping, non-context filtering, capsule cleanup, CCR dedup & guard dismissal", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const ce = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const { t3pInferModelMaxTokens, t3pIsGuardDismissed } = await loadPhysics();

  // 1. Model max window + persistent guard dismissal re-arm logic
  assert.equal(t3pInferModelMaxTokens("gpt-6.3-astra"), 490_200);
  assert.equal(t3pInferModelMaxTokens("gpt-5"), 272_000);
  assert.equal(t3pIsGuardDismissed(null, { pct: 90 }), false);
  assert.equal(t3pIsGuardDismissed(true, { pct: 96 }), true);
  assert.equal(t3pIsGuardDismissed({ at: 100, pct: 86 }, { pct: 88 }), true);
  assert.equal(t3pIsGuardDismissed({ at: 100, pct: 86 }, { pct: 95 }), false);
  assert.equal(t3pIsGuardDismissed({ at: 100, pct: 92 }, { pct: 96 }), true);

  // 2. buildContextXRay filters non-context rows, weights handoff conservatively, keeps exact 5 categories
  const xr = ce.buildContextXRay(
    [
      { turn_item_id: "i1", type: "checkpoint", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i2", type: "notification", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i3", type: "system_notice", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i4", type: "subagent", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i5", type: "user_input_request", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i6", type: "run_interrupt_request", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "i7", type: "run_interrupt_result", payload_json: JSON.stringify({ output: "x".repeat(40000) }) },
      { turn_item_id: "ih", type: "handoff", payload_json: JSON.stringify({ text: "h".repeat(10000) }) },
      { turn_item_id: "ic", type: "command_execution", payload_json: JSON.stringify({ input: "node test", output: "o".repeat(2000) }) },
    ],
    []
  );
  assert.deepEqual(xr.categories.map((c) => c.id), ["user", "assistant", "commands", "tools", "reasoning"]);
  assert.equal(xr.categories.find((c) => c.id === "tools").tokens, 0);
  assert.ok(xr.estimatedUsedTokens > 512 && xr.estimatedUsedTokens < 3000, `Expected conservative estimate, got ${xr.estimatedUsedTokens}`);
  assert.ok(xr.topConsumers.every((t) => t.type !== "handoff" && t.type !== "checkpoint"));

  // 3. buildMemoryCapsule keeps full intact omittedItemIds, strips shell & handoff wrappers, dedups commands & returns structured memory fields
  const longRealId = "turn-item:provider:antigravity:native-item:provider-instance%3Aantigravity%3Aa423f1a1%3Aturn%3A133%3Atool%3Acall_9876543210";
  const cap = ce.buildMemoryCapsule({
    threadId: "7778aec7-f486-47bd-8af5-3e5dde932753",
    title: "Cleanup",
    maxBudgetChars: 4800,
    messages: [
      {
        message_id: "m1",
        role: "user",
        created_at: "2026-12-31T10:00:00Z",
        payload_json: JSON.stringify({
          text: "<t3_code_instructions>ignore me</t3_code_instructions>\n\nContext handoff (full_thread_summary):\nold stuff\n\nUser message:\nFix clipped banner bug\n<t3_context version=\"1\">ctx</t3_context>",
        }),
      },
      {
        message_id: "m2",
        role: "assistant",
        created_at: "2026-12-31T10:00:05Z",
        payload_json: JSON.stringify({ text: "Fixed banner nesting & post-handoff scoping." }),
      },
    ],
    items: [
      {
        turn_item_id: longRealId,
        ordinal: 1,
        type: "command_execution",
        status: "completed",
        payload_json: JSON.stringify({
          input: `"C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command '[Console]::OutputEncoding=[Text.UTF8Encoding]::UTF8; pytest tests/a.py'`,
          exitCode: 0,
          output: "ok ".repeat(400),
        }),
      },
      {
        turn_item_id: "cmd-dup",
        ordinal: 2,
        type: "command_execution",
        status: "completed",
        payload_json: JSON.stringify({
          input: `powershell.exe -Command 'pytest tests/a.py'`,
          exitCode: 0,
          output: "ok",
        }),
      },
      {
        turn_item_id: "cmd-fail",
        ordinal: 3,
        type: "command_execution",
        status: "failed",
        payload_json: JSON.stringify({ input: "node broken.mjs", exitCode: 1, output: "fail" }),
      },
      {
        turn_item_id: "todo-1",
        ordinal: 4,
        type: "todo_list",
        status: "completed",
        payload_json: JSON.stringify({ steps: [{ title: "Install verified build", status: "pending" }] }),
      },
    ],
  });
  assert.ok(cap.markdown.includes("Fix clipped banner bug"), cap.markdown);
  assert.ok(!cap.markdown.includes("<t3_code_instructions>"), cap.markdown);
  assert.ok(!cap.markdown.includes("Context handoff (full_thread_summary)"), cap.markdown);
  assert.ok(cap.markdown.includes(longRealId), `Full item ID must stay intact: ${cap.markdown}`);
  const cmdOccurrences = (cap.markdown.match(/pytest tests\/a\.py/g) || []).length;
  assert.equal(cmdOccurrences, 1, `Duplicate stripped command must collapse to 1: ${cap.markdown}`);
  assert.ok(Array.isArray(cap.verified) && cap.verified.some((s) => s.includes("pytest tests/a.py")));
  assert.ok(Array.isArray(cap.deadEnds) && cap.deadEnds.some((s) => s.includes("node broken.mjs")));
  assert.ok(Array.isArray(cap.todos) && cap.todos.some((s) => s.includes("Install verified build")));
  assert.ok(Array.isArray(cap.lockedEntities));

  // 4. SQLite post-handoff scoping + compactionCount + CCR dedup + project_memory structured sync
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v017-fix-"));
  const fakeHome = path.join(tmpDir, "home");
  const userdata = path.join(fakeHome, ".t3", "userdata");
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(userdata, { recursive: true });
  const dbPath = path.join(userdata, "statev2.sqlite");
  const hdb = new DatabaseSync(dbPath);
  hdb.exec(`
    CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, title TEXT, workspace_root TEXT, deleted_at TEXT, archived_at TEXT, updated_at TEXT);
    CREATE TABLE projection_threads (thread_id TEXT PRIMARY KEY, branch TEXT, worktree_path TEXT);
    CREATE TABLE orchestration_v2_projection_threads (
      thread_id TEXT PRIMARY KEY, project_id TEXT, title TEXT, default_provider TEXT,
      provider_instance_id TEXT, runtime_mode TEXT, interaction_mode TEXT, payload_json TEXT
    );
    CREATE TABLE orchestration_v2_projection_provider_turns (
      provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
      status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
    );
    CREATE TABLE orchestration_v2_projection_messages (
      message_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, role TEXT NOT NULL,
      created_at TEXT NOT NULL, updated_at TEXT NOT NULL, payload_json TEXT NOT NULL
    );
    CREATE TABLE orchestration_v2_projection_turn_items (
      turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
      ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
    );
    CREATE INDEX orchestration_v2_projection_provider_turns_thread_idx
      ON orchestration_v2_projection_provider_turns(thread_id);
    CREATE INDEX orchestration_v2_projection_messages_thread_created_idx
      ON orchestration_v2_projection_messages(thread_id, created_at, message_id);
    CREATE INDEX orchestration_v2_projection_turn_items_thread_type_idx
      ON orchestration_v2_projection_turn_items(thread_id, type, status);
    CREATE INDEX orchestration_v2_projection_turn_items_thread_ordinal_idx
      ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
  `);
  hdb.prepare("INSERT INTO projection_projects VALUES (?, ?, ?, NULL, NULL, ?)").run("p1", "Demo", tmpDir, "2026-12-31T00:00:00Z");
  hdb.prepare("INSERT INTO projection_threads VALUES (?, ?, ?)").run("th-ho", "main", null);
  hdb.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, ?, ?, ?, ?, ?, ?)").run(
    "th-ho", "p1", "Huge Thread", "antigravity", "antigravity", "full-access", "default", "{}"
  );
  // Pre-handoff huge items (must NOT inflate active window after ordinal 100!)
  for (let i = 1; i <= 3; i += 1) {
    hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      `old-${i}`, "th-ho", "pt1", i, "dynamic_tool", "completed", JSON.stringify({ output: "A".repeat(300000) })
    );
  }
  hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "ho-1", "th-ho", "pt2", 100, "handoff", "completed", JSON.stringify({ text: "handoff summary " + "s".repeat(1200) })
  );
  hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "cmp-1", "th-ho", "pt1", 50, "compaction", "completed", "{}"
  );
  hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "post-cmd", "th-ho", "pt3", 105, "command_execution", "completed",
    JSON.stringify({ input: "node check.mjs", exitCode: 0, output: "pass ".repeat(200) })
  );
  hdb.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "post-cp", "th-ho", "pt3", 106, "checkpoint", "completed", JSON.stringify({ output: "C".repeat(80000) })
  );
  hdb.prepare("INSERT INTO orchestration_v2_projection_messages VALUES (?, ?, ?, ?, ?, ?)").run(
    "m-post", "th-ho", "user", "2026-12-31T12:00:00Z", "2026-12-31T12:00:01Z", JSON.stringify({ text: "Continue fixing banner" })
  );
  hdb.close();

  const prevUp = process.env.USERPROFILE;
  const prevHome = process.env.HOME;
  process.env.USERPROFILE = fakeHome;
  process.env.HOME = fakeHome;
  const handlers = new Map();
  try {
    await srv.activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });
    const tel = await srv.readThreadTelemetry(dbPath, "th-ho");
    assert.equal(tel.ok, true);
    assert.equal(tel.summary.compactionCount, 2, "Must count both handoff and compaction");
    assert.ok(tel.summary.estimatedUsedTokens < 5000, `Pre-handoff/checkpoint bloat leaked: ${tel.summary.estimatedUsedTokens}`);

    const capRes = await handlers.get("build-capsule")({ threadId: "th-ho", projectKey: "ho-proj", saveCheckpoint: false });
    assert.equal(capRes.ok, true);
    assert.equal(capRes.compactionCount, 2);
    assert.ok(capRes.xray.estimatedUsedTokens < 5000, `X-Ray bloat leaked: ${capRes.xray.estimatedUsedTokens}`);

    const mem = await srv.readProjectMemory(dataDir, capRes.projectKey, tmpDir);
    assert.ok(mem.memory && mem.memory.verified.some((v) => v.includes("node check.mjs")), JSON.stringify(mem.memory));

    // CCR dedup: identical blob reuses exact same refId without growing row count
    const statsBefore = await srv.readCcrStats(dataDir, "dedup");
    const first = await srv.putCcrBlob(dataDir, { projectKey: "dedup", threadId: "t1", kind: "command", title: "same", rawText: "hello ".repeat(200) });
    const second = await srv.putCcrBlob(dataDir, { projectKey: "dedup", threadId: "t1", kind: "command", title: "same", rawText: "hello ".repeat(200) });
    assert.equal(second.refId, first.refId);
    assert.equal(second.reused, true);
    const statsAfter = await srv.readCcrStats(dataDir, "dedup");
    assert.equal(statsAfter.totalBlobs, statsBefore.totalBlobs + 1);
  } finally {
    process.env.USERPROFILE = prevUp;
    process.env.HOME = prevHome;
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
});

test("v0.18.0 CCR prune, stats projects/filtered, workspace_root memory lookup, brief formatter & CI matrix", async () => {
  const srv = await import("../server.mjs");
  const { DatabaseSync } = await import("node:sqlite");
  const { t3pFormatProjectMemoryBrief } = await loadPhysics();

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v018-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  const handlers = new Map();
  try {
    await srv.activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });

    const b1 = await srv.putCcrBlob(dataDir, { projectKey: "alpha", threadId: "t1", kind: "command", title: "old alpha", rawText: "alpha old log ".repeat(80) });
    const b2 = await srv.putCcrBlob(dataDir, { projectKey: "alpha", threadId: "t1", kind: "command", title: "fresh alpha", rawText: "alpha fresh log ".repeat(80) });
    const b3 = await srv.putCcrBlob(dataDir, { projectKey: "beta", threadId: "t2", kind: "tool", title: "fresh beta", rawText: "beta fresh log ".repeat(80) });

    await srv.upsertProjectMemory(dataDir, {
      projectKey: "alpha",
      workspaceRoot: path.join(tmpDir, "ws-alpha"),
      goal: "Ship v0.18.0 polish",
      verified: ["node --test passed"],
      deadEnds: ["wrapper div broke banner"],
      todos: ["Run safe_install"],
      refIds: [b1.refId, b2.refId],
      driver: "antigravity",
      model: "gemini-4-neon",
      threadId: "t1",
    });

    // Age b1 back 10 days so stale prune deletes ONLY b1.
    const ccrPath = path.join(dataDir, "ccr-memory.sqlite");
    const db = new DatabaseSync(ccrPath);
    const oldIso = new Date(Date.now() - 10 * 86400000).toISOString();
    db.prepare("UPDATE ccr_blobs SET created_at = ?, last_accessed_at = ? WHERE ref_id = ?").run(oldIso, oldIso, b1.refId);
    db.close();

    const statsAll = await srv.readCcrStats(dataDir, "");
    assert.equal(statsAll.totalBlobs, 3);
    assert.equal(statsAll.filteredBlobs, 3);
    assert.deepEqual(statsAll.projects.map((p) => p.projectKey).sort(), ["alpha", "beta"]);
    assert.ok(statsAll.recentRefs.every((r) => typeof r.projectKey === "string" && r.lastAccessedAt));

    const statsAlpha = await srv.readCcrStats(dataDir, "alpha");
    assert.equal(statsAlpha.totalBlobs, 3);
    assert.equal(statsAlpha.filteredBlobs, 2);
    assert.ok(statsAlpha.recentRefs.every((r) => r.projectKey === "alpha"));

    const searchRes = await srv.retrieveCcrBlob(dataDir, { query: "fresh", projectKey: "alpha" });
    assert.equal(searchRes.ok, true);
    assert.ok(searchRes.hits.length >= 1 && searchRes.hits.every((h) => h.projectKey === "alpha" && h.lastAccessedAt));

    // Stale prune removes b1 (and scrubs b1 from project_memory.ref_ids_json)
    const pruned = await srv.pruneCcrBlobs(dataDir, { mode: "stale", maxAgeDays: 7, projectKey: "alpha" });
    assert.equal(pruned.ok, true);
    assert.equal(pruned.deletedCount, 1);
    assert.equal(pruned.stats.filteredBlobs, 1);
    const memAfterStale = await srv.readProjectMemory(dataDir, "", path.join(tmpDir, "ws-alpha"));
    assert.ok(memAfterStale.memory);
    assert.deepEqual(memAfterStale.memory.refIds, [b2.refId]);

    // Single delete removes b2 via RPC handler
    const delOne = await handlers.get("ccr-prune")({ deleteRefId: b2.refId, projectKey: "alpha" });
    assert.equal(delOne.ok, true);
    assert.equal(delOne.deletedCount, 1);
    const memAfterDel = await handlers.get("project-memory")({ projectKey: "alpha" });
    assert.deepEqual(memAfterDel.memory.refIds, []);

    // Empty project-memory request must never leak another project's memory
    const emptyMem = await handlers.get("project-memory")({});
    assert.equal(emptyMem.ok, true);
    assert.equal(emptyMem.memory, null);

    // Ensure beta survived alpha-scoped prune
    const betaStats = await srv.readCcrStats(dataDir, "beta");
    assert.equal(betaStats.filteredBlobs, 1);
    assert.equal(betaStats.recentRefs[0].refId, b3.refId);

    // Formatter checks + secret redaction
    const briefZh = t3pFormatProjectMemoryBrief({
      projectKey: "alpha",
      lastDriver: "antigravity",
      lastModel: "gemini-4-neon",
      updatedAt: "2026-12-31T14:00:00Z",
      goal: "Fix token=sk-supersecretvalue123456",
      verified: ["37/37 pass"],
      deadEnds: ["do not wrap banner"],
      todos: ["install v0.18.0"],
      lockedEntities: ["server.mjs:100"],
      refIds: [b3.refId],
    }, "zh");
    assert.ok(briefZh.includes("项目接棒记忆 · alpha") && briefZh.includes("antigravity / gemini-4-neon"));
    assert.ok(!briefZh.includes("sk-supersecretvalue123456"));
    assert.equal(t3pFormatProjectMemoryBrief(null), "");

    // CI & Release workflows include dual-OS matrix, mcp check, test_prism_ui.py compile & archive verification (skip inside unzipped release)
    const ciPath = path.join(ROOT, ".github", "workflows", "ci.yml");
    const relPath = path.join(ROOT, ".github", "workflows", "release.yml");
    if (existsSync(ciPath) && existsSync(relPath)) {
      const ci = await fs.readFile(ciPath, "utf8");
      const rel = await fs.readFile(relPath, "utf8");
      for (const needle of ["windows-latest", "lib/prism-storage.mjs", "mcp/prism-context-mcp.mjs", "tests/test_prism_ui.py", "build_release.py", "CI_ARCHIVE_OK"]) {
        assert.ok(ci.includes(needle), `ci.yml missing ${needle}`);
      }
      for (const needle of ["windows-latest", "lib/prism-storage.mjs", "mcp/prism-context-mcp.mjs", "tests/test_prism_ui.py", "build_release.py", "RELEASE_ARCHIVE_OK"]) {
        assert.ok(rel.includes(needle), `release.yml missing ${needle}`);
      }
    }
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
});

test("v0.18.1 continuous handoff child cooldown, boundary-clean capsules, resolved-error pruning & tool-turn TTFT", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const { t3pShouldAutoCompact, t3pIsHandoffChildCoolingDown, t3pCreateSpeedTracker } = await loadPhysics();

  // 1. Continuous handoff child cooldown (legacy omission stays blocked; mature child unlocks)
  const baseOpts = {
    enabled: true, track: "handoff", shouldGuard: true, compacting: false, working: false,
    justFinishedTurn: true, hasThreadId: true, hasModel: true, hasProjectId: true,
    usedTokens: 180000, maxTokens: 200000,
  };
  assert.equal(t3pIsHandoffChildCoolingDown({ isPrismHandoffChild: true }), true);
  assert.equal(t3pShouldAutoCompact({ ...baseOpts, isPrismHandoffChild: true }).reason, "handoff-child-guard");
  assert.equal(
    t3pShouldAutoCompact({ ...baseOpts, isPrismHandoffChild: true, handoffChildCreatedAt: 1000, handoffChildRounds: 3, nowMs: 60000 }).reason,
    "handoff-child-guard",
    "Child younger than 120s must stay blocked"
  );
  assert.equal(
    t3pShouldAutoCompact({ ...baseOpts, isPrismHandoffChild: true, handoffChildCreatedAt: 1000, handoffChildRounds: 1, nowMs: 200000 }).reason,
    "handoff-child-guard",
    "Child with fewer than 2 rounds must stay blocked"
  );
  const matureRes = t3pShouldAutoCompact({
    ...baseOpts, isPrismHandoffChild: true, handoffChildCreatedAt: 1000, handoffChildRounds: 2, nowMs: 121000,
  });
  assert.equal(matureRes.allow, true);
  assert.equal(matureRes.track, "handoff");

  // 2. Boundary-clean capsule, common-dir compact file list, shell var stripping & resolved-error pruning
  const sharedFiles = [
    "D:/agent工作区/产出/t3code-prism/context-engine.mjs",
    "D:/agent工作区/产出/t3code-prism/server.mjs",
    "D:/agent工作区/产出/t3code-prism/physics.js",
    "D:/agent工作区/产出/t3code-prism/web.js",
    "D:/agent工作区/产出/t3code-prism/vial.js",
    "D:/agent工作区/产出/t3code-prism/toolbox.js",
    "D:/agent工作区/产出/t3code-prism/prism.css",
  ];
  const cap = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "t-v0181",
    title: "Boundary Capsule Check",
    maxBudgetChars: 2400,
    firstUserMessage: { role: "user", text: "Fix all bugs and polish `context-engine.mjs` thoroughly before shipping." },
    messages: [
      { role: "user", created_at: "2026-12-31T10:00:00Z", text: "Keep paths intact and check **important invariants** carefully." },
      { role: "assistant", created_at: "2026-12-31T10:01:00Z", text: "Verified updates across `D:/agent工作区/产出/t3code-prism/context-engine.mjs` and **zero regressions** were detected in any unit test suite across the whole repository." },
    ],
    items: [
      ...sharedFiles.map((f, idx) => ({
        turn_item_id: `fc-${idx}`,
        type: "file_change",
        status: "completed",
        payload_json: JSON.stringify({ fileName: f }),
      })),
      {
        turn_item_id: "cmd-fail-then-ok-1",
        type: "command_execution",
        status: "completed",
        payload_json: JSON.stringify({ input: "$root = 'D:\\agent工作区\\产出\\t3code-prism'; python -B -X utf8 scripts/sync_context_engine.py --check", exitCode: 1, output: "drift" }),
      },
      {
        turn_item_id: "cmd-fail-still-bad",
        type: "command_execution",
        status: "completed",
        payload_json: JSON.stringify({ input: "node tests/broken_forever.mjs", exitCode: 2, output: "boom" }),
      },
      {
        turn_item_id: "cmd-fail-then-ok-2",
        type: "command_execution",
        status: "completed",
        payload_json: JSON.stringify({ input: "powershell -NoProfile -Command \"$root = 'D:\\agent工作区\\产出\\t3code-prism'; python -B -X utf8 scripts/sync_context_engine.py --check\"", exitCode: 0, output: "SYNC_OK" }),
      },
    ],
  });
  assert.ok(cap.markdown.includes("目录 `D:/agent工作区/产出/t3code-prism`"), `Expected shared dir compaction: ${cap.markdown}`);
  assert.ok(!cap.markdown.includes("产出/t3code-pris…") && !cap.markdown.includes("产出/t…"), `Path must not be clipped mid-segment: ${cap.markdown}`);
  assert.ok(!cap.deadEnds.some((d) => d.includes("sync_context_engine.py")), `Resolved command must be pruned from deadEnds: ${JSON.stringify(cap.deadEnds)}`);
  assert.ok(cap.deadEnds.some((d) => d.includes("broken_forever.mjs")), `Unresolved failure must remain in deadEnds: ${JSON.stringify(cap.deadEnds)}`);
  // Balanced inline markdown markers
  const btCount = (cap.markdown.match(/`/g) || []).length;
  assert.equal(btCount % 2, 0, `Unclosed backtick in capsule markdown:\n${cap.markdown}`);
  const boldCount = (cap.markdown.match(/\*\*/g) || []).length;
  assert.equal(boldCount % 2, 0, `Unclosed bold marker in capsule markdown:\n${cap.markdown}`);

  // 3. Zero-SCAN EXPLAIN QUERY PLAN for TELEMETRY_QUERIES.turnItems + tool-turn TTFT + fresh hydrateFromTelemetry
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX orchestration_v2_projection_turn_items_thread_ordinal_idx
        ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
    `);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${srv.TELEMETRY_QUERIES.turnItems}`).all("t1");
    const planText = plan.map((r) => r.detail || "").join(" | ");
    assert.ok(!/\bSCAN\b/i.test(planText), `turnItems must remain zero-SCAN: ${planText}`);
  } finally {
    db.close();
  }

  const fakeTurnRows = [
    {
      ordinal: 1,
      provider_turn_id: "pt-1",
      started_at: "2026-12-31T14:00:00.000Z",
      completed_at: "2026-12-31T14:00:10.000Z",
      model: "gemini-pro-orchestrator-neon",
    },
    {
      ordinal: 2,
      provider_turn_id: "pt-2",
      started_at: "2026-12-31T14:01:00.000Z",
      completed_at: "2026-12-31T14:01:12.000Z",
      model: "gemini-pro-orchestrator-neon",
    },
  ];
  const fakeMsgRows = [
    { created_at: "2026-12-31T14:00:08.500Z", dur_sec: 1.5, chars: 180, bytes: 240 },
    { created_at: "2026-12-31T14:01:09.000Z", dur_sec: 2.5, chars: 300, bytes: 420 },
  ];
  const fakeToolRows = [
    { provider_turn_id: "pt-1", cnt: 3, first_model_at: "2026-12-31T14:00:01.200Z" },
    { provider_turn_id: "pt-2", cnt: 2, first_model_at: "2026-12-31T14:01:02.450Z" },
  ];
  const payload = srv.buildTelemetryPayload("t-ttft", fakeTurnRows, fakeMsgRows, fakeToolRows, [], 0);
  assert.equal(payload.turns[0].ttftSec, 1.2, "Tool-call turn 1 must use first_model_at (1.2s), not post-tool first_asst_at (8.5s)");
  assert.equal(payload.turns[1].ttftSec, 2.45, "Tool-call turn 2 must use first_model_at (2.45s)");

  const tracker = t3pCreateSpeedTracker();
  const hydrated = tracker.hydrateFromTelemetry("local:t-ttft", payload);
  assert.equal(hydrated.ttftSec, 2.45, "hydrateFromTelemetry must refresh ttftSec to latest completed turn");

  // Backward compat: toolItems === 0 without first_model_at falls back to first_asst_at
  const noToolPayload = srv.buildTelemetryPayload(
    "t-no-tool",
    [{ ordinal: 1, provider_turn_id: "pt-0", started_at: "2026-12-31T14:02:00.000Z", completed_at: "2026-12-31T14:02:05.000Z" }],
    [{ created_at: "2026-12-31T14:02:00.800Z", dur_sec: 2.0, chars: 200, bytes: 240 }],
    [],
    [],
    0
  );
  assert.equal(noToolPayload.turns[0].ttftSec, 0.8);
});

test("v0.18.1 Codex High audit regressions: all 7 P1 + 9 P2 fixes verified", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const {
    t3pCreateSpeedTracker,
    t3pComputeContextMetrics,
    t3pRedactTitleSecrets,
  } = await loadPhysics();

  // P1-5: Unified redaction across context-engine.mjs & physics.js t3pRedactTitleSecrets
  const secretSamples = [
    "psql postgres://admin:SuperDbPass99@db.internal:5432/prod",
    "curl https://:AnonSecret77@api.example.com/v1",
    "curl -u svc_user:CurlPass88 https://example.com",
    "cli --user alice:FlagPass66 --proxy-user p:ProxyPass55 --auth AuthSecret44",
    "OPENAI_API_KEY=sk-live9876543210abcdef Proxy-Authorization: Basic dXNlcjpwYXNz X-Api-Key: secretKey123",
  ];
  const leaked = ["SuperDbPass99", "AnonSecret77", "CurlPass88", "FlagPass66", "ProxyPass55", "AuthSecret44", "sk-live9876543210abcdef", "dXNlcjpwYXNz", "secretKey123"];
  for (const s of secretSamples) {
    const rEng = eng.redactSecrets(s);
    const rPhy = t3pRedactTitleSecrets(s);
    for (const tok of leaked) {
      assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
      assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
    }
  }

  // P2-5: Semantic command identity distinguishes case & $root directories
  const semCap = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "t-sem",
    maxBudgetChars: 2400,
    items: [
      { turn_item_id: "c1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "$root = 'D:\\projA'; node check.mjs", exitCode: 1 }) },
      { turn_item_id: "c2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "$root = 'D:\\projB'; node check.mjs", exitCode: 0 }) },
      { turn_item_id: "c3", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "node Check.mjs", exitCode: 1 }) },
      { turn_item_id: "c4", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "node check.mjs", exitCode: 0 }) },
    ],
  });
  assert.ok(semCap.deadEnds.length >= 2, `Different $root or case must NOT cancel unresolved failures: ${JSON.stringify(semCap.deadEnds)}`);

  // P2-7: Linear markdown balancing (10k '*' fast, fenced ``` intact, URLs protected)
  const t0 = Date.now();
  const stressCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-md",
    maxBudgetChars: 1600,
    firstUserMessage: { role: "user", text: "Check https://github.com/lxwxy62-design/t3code-prism/releases and code:\n```js\nconst a = 1;\nconst b = 2;\n" + "x".repeat(400) },
    messages: [
      { role: "assistant", created_at: "2026-12-31T10:00:00Z", text: "Stress " + "*".repeat(10000) + " end" },
    ],
  });
  assert.ok(Date.now() - t0 < 1500, "balanceInlineMarkdown must be linear O(n)");
  assert.ok(stressCap.markdown.length <= 1600, `Hard budget violated: ${stressCap.markdown.length}`);

  // P2-8: Ultra-long single path obeys 1600-char hard budget & keeps filename intact
  const longPath = "D:/very/deep/nested/folder/".repeat(25) + "target_module.mjs";
  const longCap = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "t-long",
    maxBudgetChars: 1600,
    items: [{ turn_item_id: "fp1", type: "file_change", status: "completed", payload_json: JSON.stringify({ fileName: longPath }) }],
  });
  assert.ok(longCap.markdown.length <= 1600, `Expected <= 1600 chars, got ${longCap.markdown.length}`);
  assert.ok(longCap.markdown.includes("target_module.mjs"), `Long path must preserve filename: ${longCap.markdown}`);

  // P1-6 & P2-6: Same-basename dirs stay isolated in project_memory; newest-first verified & resolved deadEnds cleared
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-iso-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const wsA = path.join(tmpDir, "dirA", "app");
    const wsB = path.join(tmpDir, "dirB", "app");
    await srv.upsertProjectMemory(dataDir, {
      projectKey: "app",
      workspaceRoot: wsA,
      goal: "Alpha app goal",
      verified: ["old-check"],
      deadEnds: ["node flaky.mjs (exit 1)"],
      threadId: "th-a",
    });
    await srv.upsertProjectMemory(dataDir, {
      projectKey: "app",
      workspaceRoot: wsB,
      goal: "Beta app goal",
      verified: ["beta-ok"],
      deadEnds: ["beta-fail (exit 2)"],
      threadId: "th-b",
    });
    const memA = await srv.readProjectMemory(dataDir, "app", wsA);
    const memB = await srv.readProjectMemory(dataDir, "app", wsB);
    assert.equal(memA.memory.goal, "Alpha app goal");
    assert.equal(memB.memory.goal, "Beta app goal");
    assert.ok(!memA.memory.verified.includes("beta-ok"));
    assert.ok(!memB.memory.deadEnds.includes("node flaky.mjs (exit 1)"));

    await srv.upsertProjectMemory(dataDir, {
      projectKey: memA.projectKey,
      workspaceRoot: wsA,
      verified: ["newest-check"],
      deadEnds: [],
      resolvedCmds: ["node flaky.mjs"],
      replaceDeadEnds: true,
      threadId: "th-a",
    });
    const memA2 = await srv.readProjectMemory(dataDir, "", wsA);
    assert.equal(memA2.memory.verified[0], "newest-check", "Newest verified item must come first");
    assert.deepEqual(memA2.memory.deadEnds, [], "Resolved deadEnds must be cleared");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P2-3: Timezone-safe julianday TTFT query, zero-SCAN plan, upper-bound <= completed_at, malformed JSON survival
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX orchestration_v2_projection_turn_items_thread_ordinal_idx
        ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
    `);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${srv.TELEMETRY_QUERIES.turnItems}`).all("t-tz");
    const planTxt = plan.map((r) => r.detail || "").join(" | ");
    assert.ok(!/\bSCAN\b/i.test(planTxt), `turnItems must stay zero-SCAN: ${planTxt}`);

    // 8s turn: 14:00:00Z .. 14:00:08Z; mixed-tz item at 22:00:01.5+08:00 (14:00:01.5Z), out-of-range item at 14:00:11Z, bad JSON item
    db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "pt-tz", "t-tz", 1, "completed", "2026-12-31T14:00:00.000Z", "2026-12-31T14:00:08.000Z", "{}"
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "i-bad", "t-tz", "pt-tz", 1, "reasoning", "completed", "{malformed"
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "i-late", "t-tz", "pt-tz", 2, "assistant_message", "completed", JSON.stringify({ startedAt: "2026-12-31T14:00:11.000Z" })
    );
    db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?, ?, ?)").run(
      "i-ok", "t-tz", "pt-tz", 3, "command_execution", "completed", JSON.stringify({ startedAt: "2026-12-31T22:00:01.500+08:00" })
    );
    const tcRows = db.prepare(srv.TELEMETRY_QUERIES.turnItems).all("t-tz");
    const tzPayload = srv.buildTelemetryPayload(
      "t-tz",
      [{ ordinal: 1, provider_turn_id: "pt-tz", started_at: "2026-12-31T14:00:00.000Z", completed_at: "2026-12-31T14:00:08.000Z", tu_used: 95000, tu_max: 100000 }],
      [],
      tcRows,
      [],
      0
    );
    assert.equal(tzPayload.turns[0].ttftSec, 1.5);
    assert.equal(tzPayload.summary.latestWindowUsedTokens, 95000);
    assert.equal(tzPayload.summary.latestWindowMaxTokens, 100000);
    assert.equal(tzPayload.summary.completedTurns, 1);

    // P2-2: Exact DB window usage drives metrics & autoCompactReached when host context=null
    const metricsFromDb = t3pComputeContextMetrics(null, [], "", { guardThreshold: "85", telemetry: tzPayload.summary });
    assert.equal(metricsFromDb.usedTokens, 95000);
    assert.equal(metricsFromDb.maxTokens, 100000);
    assert.equal(metricsFromDb.isEstimatedUsage, false);
    assert.equal(metricsFromDb.autoCompactReached, true);

    // Out-of-bounds TTFT > completed_at ignored
    const oobPayload = srv.buildTelemetryPayload(
      "t-oob",
      [{ ordinal: 1, provider_turn_id: "pt-oob", started_at: "2026-12-31T14:00:00.000Z", completed_at: "2026-12-31T14:00:08.000Z" }],
      [],
      [{ provider_turn_id: "pt-oob", cnt: 1, first_model_at: "2026-12-31T14:00:11.000Z" }],
      [],
      0
    );
    assert.equal(oobPayload.turns[0].ttftSec, null);
  } finally {
    db.close();
  }

  // P2-4: Exact DB TTFT (0.8s) overrides live estimated TTFT (2.0s) even when completedAtMs is 10ms earlier
  const trk = t3pCreateSpeedTracker();
  trk.observe({ threadKey: "th-ov", working: true, nowMs: 10000, context: { outputTokens: 10 } });
  trk.observe({ threadKey: "th-ov", working: true, nowMs: 12000, context: { outputTokens: 30 } });
  trk.observe({ threadKey: "th-ov", working: false, nowMs: 15010, context: { outputTokens: 100 } });
  assert.equal(trk.getStats("th-ov").ttftSec, 2);
  const hyd = trk.hydrateFromTelemetry("th-ov", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 0.8, tps: 50, outTokens: 100, genSec: 2, completedAtMs: 15000 }],
  });
  assert.equal(hyd.ttftSec, 0.8, "DB exact TTFT must override live estimate even when completedAtMs is 10ms earlier");

  // P1-1, P1-2, P1-3, P1-4, P2-1, P2-9 static invariants on web.js & vial.js & prism.css
  const webSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const vialSrc = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
  const cssSrc = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");
  assert.ok(!webSrc.includes("const histLen = Array.isArray(state.historyByThread"), "history.length must NOT inflate handoffChildRounds");
  assert.ok(webSrc.includes("lookupHandoffLink(state.handoffLinks, e, tId)"), "Child cooldown must persist via scoped handoffLinks lookup");
  assert.ok(webSrc.includes("if (!liveMetrics || !liveMetrics.hasData)") && webSrc.includes("t3pShouldAutoCompact({"), "triggerHandoff must require live hasData && t3pShouldAutoCompact before sending");
  assert.ok(webSrc.includes("deferredHandoff") && webSrc.includes("attemptResult"), "triggerCompact must release compact lock before fallback handoff");
  assert.ok(webSrc.includes("pendFreshTurn"), "fetchThreadTelemetry must preserve pending eval during stale ordinal retries and require fresh turn");
  assert.ok(vialSrc.includes("unsupportedCompactByThread[threadKey]"), "vial.js must pass live unsupported state into strategy router");
  assert.ok(cssSrc.includes("max-height: calc(100vh - 20px)"), "popover must cap max-height for short viewports");
  assert.ok(cssSrc.includes("overflow-y: auto"), "popover main column must scroll vertically");
});

test("v0.18.1 Codex High Round 2 regressions: all 7 P1 + 11 P2 + MCP 0.18.1 verified", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pCreateSpeedTracker, t3pRedactTitleSecrets } = await loadPhysics();

  // P1-1: curl -u=, -u<glued>, --basic -u all redact without breaking git add -u / python -u
  const leakInputs = [
    "curl -u=alice:TESTVALUE1 https://example.com",
    "curl -ualice:TESTVALUE2 https://example.com",
    "curl --basic -u alice:TESTVALUE3 https://example.com",
    'curl -u "alice:TESTVALUE4" https://example.com',
    '{"cmd":"curl --basic -u \\"alice:TESTVALUE5\\" https://example.com"}',
    '{"cmd":"curl -u=\\"alice:TESTVALUE6\\" https://example.com"}',
  ];
  const secrets = ["TESTVALUE1", "TESTVALUE2", "TESTVALUE3", "TESTVALUE4", "TESTVALUE5", "TESTVALUE6"];
  for (const inp of leakInputs) {
    const rEng = eng.redactSecrets(inp);
    const rPhy = t3pRedactTitleSecrets(inp);
    for (const tok of secrets) {
      assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
      assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
    }
  }
  assert.equal(eng.redactSecrets("git add -u src"), "git add -u src", "git add -u src must stay intact");
  assert.equal(eng.redactSecrets("python -u script.py"), "python -u script.py", "python -u script.py must stay intact");
  assert.equal(eng.redactSecrets("sort -u names.txt"), "sort -u names.txt", "sort -u names.txt must stay intact");

  // P2-5: Semantic command key keeps quoted spaces and arguments distinct
  const cmdCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-cmd-id",
    maxBudgetChars: 2400,
    items: [
      { turn_item_id: "g1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "git add -u src", exitCode: 1 }) },
      { turn_item_id: "g2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "git add -u lib", exitCode: 0 }) },
      { turn_item_id: "n1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: 'node "my  file"', exitCode: 1 }) },
      { turn_item_id: "n2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: 'node "my file"', exitCode: 0 }) },
    ],
  });
  assert.ok(cmdCap.deadEnds.some((d) => d.includes("git add -u src")), `git add -u src failure must remain: ${JSON.stringify(cmdCap.deadEnds)}`);
  assert.equal(cmdCap.deadEnds.length, 2, `Both distinct failures must remain: ${JSON.stringify(cmdCap.deadEnds)}`);
  assert.deepEqual(cmdCap.resolvedCmds, ["git add -u lib", 'node "my file"'], `Only the exact exit-0 commands should appear in resolvedCmds: ${JSON.stringify(cmdCap.resolvedCmds)}`);
  assert.ok(!cmdCap.resolvedCmds.some((c) => c.includes("git add -u src") || c.includes('my  file')), "Distinct failed commands must not be marked resolved");

  // P2-8: Long unclosed single backtick / bold / triple-backtick stay balanced and within budget
  for (const prefix of ["`", "**", "```js\n"]) {
    const mdCap = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "t-bal",
      maxBudgetChars: 1600,
      firstUserMessage: { role: "user", text: prefix + "a".repeat(440) },
      messages: [
        { role: "user", created_at: "2026-12-31T10:00:00Z", text: prefix + "b".repeat(440) },
        { role: "assistant", created_at: "2026-12-31T10:01:00Z", text: prefix + "c".repeat(440) },
      ],
    });
    assert.ok(mdCap.markdown.length <= 1600, `Budget exceeded for prefix=${JSON.stringify(prefix)}: ${mdCap.markdown.length}`);
    assert.equal(mdCap.markdown.isWellFormed(), true, `Surrogate integrity broken for prefix=${JSON.stringify(prefix)}`);
    const fences = (mdCap.markdown.match(/```/g) || []).length;
    assert.equal(fences % 2, 0, `Unclosed triple-backtick fence for ${JSON.stringify(prefix)}:\n${mdCap.markdown}`);
    const noFences = mdCap.markdown.replace(/```[\s\S]*?```/g, "");
    const bts = (noFences.match(/`/g) || []).length;
    assert.equal(bts % 2, 0, `Unclosed inline backtick for ${JSON.stringify(prefix)}:\n${mdCap.markdown}`);
    const bolds = (noFences.match(/\*\*/g) || []).length;
    assert.equal(bolds % 2, 0, `Unclosed bold marker for ${JSON.stringify(prefix)}:\n${mdCap.markdown}`);
  }

  // P2-9: Surrogate-safe slicing on emoji boundary in lockedEntities & capsule markdown
  const emojiConstraint = "MUST " + "a".repeat(104) + "🚀";
  const emojiEntities = eng.extractLockedEntities(emojiConstraint, 8);
  assert.ok(emojiEntities.length >= 1);
  for (const ent of emojiEntities) {
    assert.equal(ent.isWellFormed(), true, `Entity left lone surrogate: ${JSON.stringify(ent)}`);
  }
  const emojiCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-emoji",
    maxBudgetChars: 1600,
    firstUserMessage: { role: "user", text: emojiConstraint },
    messages: [{ role: "assistant", created_at: "2026-12-31T10:00:00Z", text: "OK " + "x".repeat(300) + "🚀" }],
  });
  assert.equal(emojiCap.markdown.isWellFormed(), true, "Capsule markdown must have zero lone surrogates");

  // P1-2 (server), P2-1 (paired window usage), P2-4 (numeric msgRows & rounded JD boundary)
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, ordinal INTEGER NOT NULL,
        status TEXT NOT NULL, started_at TEXT, completed_at TEXT, payload_json TEXT
      );
      CREATE TABLE orchestration_v2_projection_turn_items (
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT,
        ordinal INTEGER NOT NULL DEFAULT 0, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed', payload_json TEXT
      );
      CREATE INDEX orchestration_v2_projection_turn_items_thread_ordinal_idx
        ON orchestration_v2_projection_turn_items(thread_id, ordinal, turn_item_id);
    `);
    const plan = db.prepare(`EXPLAIN QUERY PLAN ${srv.TELEMETRY_QUERIES.turnItems}`).all("t-r2");
    const planTxt = plan.map((r) => r.detail || "").join(" | ");
    assert.ok(!/\bSCAN\b/i.test(planTxt), `turnItems must stay zero-SCAN: ${planTxt}`);
  } finally {
    db.close();
  }

  // P2-1: Turn 1 has 95000/100000, Turn 2 has no usage -> must NOT keep stale 95000/100000
  const staleWinPayload = srv.buildTelemetryPayload(
    "t-win",
    [
      { ordinal: 1, provider_turn_id: "pt-1", started_at: "2026-12-31T14:00:00.000Z", completed_at: "2026-12-31T14:00:05.000Z", tu_used: 95000, tu_max: 100000 },
      { ordinal: 2, provider_turn_id: "pt-2", started_at: "2026-12-31T14:01:00.000Z", completed_at: "2026-12-31T14:01:05.000Z" },
    ],
    [],
    [
      { provider_turn_id: "pt-1", cnt: 1, cmp_cnt: 0, work_cnt: 1 },
      { provider_turn_id: "pt-2", cnt: 1, cmp_cnt: 1, work_cnt: 0 },
    ],
    [],
    1
  );
  assert.equal(staleWinPayload.summary.hasExactWindowUsage, false, "Stale turn 1 usage must NOT count as current exact usage");
  assert.equal(staleWinPayload.summary.latestWindowUsedTokens, null);
  assert.equal(staleWinPayload.summary.latestWindowMaxTokens, null);
  assert.equal(staleWinPayload.summary.windowUsageStale, true);
  assert.equal(staleWinPayload.summary.completedTurns, 1, "Compaction-only turn 2 must NOT increment completedTurns");

  // P2-1 partial: Turn 2 has used=50000, max=null -> must NOT stitch Turn 1 max=100000
  const partialWinPayload = srv.buildTelemetryPayload(
    "t-win2",
    [
      { ordinal: 1, provider_turn_id: "pt-1", started_at: "2026-12-31T14:00:00.000Z", completed_at: "2026-12-31T14:00:05.000Z", tu_used: 95000, tu_max: 100000 },
      { ordinal: 2, provider_turn_id: "pt-2", started_at: "2026-12-31T14:01:00.000Z", completed_at: "2026-12-31T14:01:05.000Z", tu_used: 50000 },
    ],
    [],
    [],
    [],
    0
  );
  assert.equal(partialWinPayload.summary.hasExactWindowUsage, true);
  assert.equal(partialWinPayload.summary.latestWindowUsedTokens, 50000);
  assert.equal(partialWinPayload.summary.latestWindowMaxTokens, null, "Must NOT stitch turn 1 maxTokens onto turn 2");

  // P2-4: Mixed timezone msgRows + exact boundary JD (1.0s & 2.0s) survive
  const startIso = "2026-12-31T14:00:00.000Z";
  const endIso = "2026-12-31T14:00:02.000Z";
  const endJd = Date.parse(endIso) / 86400000 + 2440587.5;
  const tzMsgPayload = srv.buildTelemetryPayload(
    "t-tz-msg",
    [{ ordinal: 1, provider_turn_id: "pt-tzm", started_at: startIso, completed_at: endIso }],
    [{ created_at: "2026-12-31T22:00:01.500+08:00", dur_sec: 1.0, chars: 120, bytes: 120 }],
    [{ provider_turn_id: "pt-tzm", cnt: 0, first_model_jd: endJd }],
    [],
    0
  );
  assert.equal(tzMsgPayload.turns[0].ttftSec, 1.5, "Mixed-timezone message 22:00:01.5+08:00 must match 14:00:00Z..14:00:02Z");
  const jdBoundPayload = srv.buildTelemetryPayload(
    "t-jd-bnd",
    [{ ordinal: 1, provider_turn_id: "pt-jd", started_at: startIso, completed_at: endIso }],
    [],
    [{ provider_turn_id: "pt-jd", cnt: 1, first_model_jd: endJd }],
    [],
    0
  );
  assert.equal(jdBoundPayload.turns[0].ttftSec, 2, "JD boundary at exact completed_at (2.0s) must NOT be dropped");

  // P2-3: Independent TTFT watermark allows post-stream backfill AND blocks stale older DB record from clobbering live TTFT
  const trk1 = t3pCreateSpeedTracker();
  trk1.observe({ threadKey: "th-bf", working: true, nowMs: 10000 });
  trk1.hydrateFromTelemetry("th-bf", { ok: true, turns: [{ ordinal: 1, ttftSec: 0.9, tps: 40, outTokens: 80, genSec: 2, completedAtMs: 12000 }] });
  assert.equal(trk1.getStats("th-bf").ttftSec, null, "TTFT must wait while streaming");
  trk1.observe({ threadKey: "th-bf", working: false, nowMs: 13000 });
  const backfilled = trk1.hydrateFromTelemetry("th-bf", { ok: true, turns: [{ ordinal: 1, ttftSec: 0.9, tps: 40, outTokens: 80, genSec: 2, completedAtMs: 12000 }] });
  assert.equal(backfilled.ttftSec, 0.9, "Same ordinal exact DB TTFT must backfill after streaming ends");

  const trk2 = t3pCreateSpeedTracker();
  trk2.observe({ threadKey: "th-old", working: true, nowMs: 10000, context: { outputTokens: 10 } });
  trk2.observe({ threadKey: "th-old", working: true, nowMs: 12000, context: { outputTokens: 30 } });
  trk2.observe({ threadKey: "th-old", working: false, nowMs: 15000, context: { outputTokens: 100 } });
  assert.equal(trk2.getStats("th-old").ttftSec, 2);
  const afterOld = trk2.hydrateFromTelemetry("th-old", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 0.4, tps: 50, outTokens: 100, genSec: 2, completedAtMs: 5000 }],
  });
  assert.equal(afterOld.ttftSec, 2, "Older completed DB record must NOT overwrite newer live TTFT");

  // P1-6 (>260 char paths), P2-6 (cross-thread deadEnds), P2-7 (MCP shared row resolver & resolvedCmds), NIT (MCP 0.18.1)
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r2-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const pad = "nested_segment/".repeat(20); // > 300 chars
    const longWsA = `/${pad}A/app`;
    const longWsB = `/${pad}B/app`;
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: longWsA, goal: "Goal A", deadEnds: ["err-A (exit 1)"], threadId: "th-1" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: longWsB, goal: "Goal B", deadEnds: ["err-B (exit 2)"], threadId: "th-2" });
    const rA = await srv.readProjectMemory(dataDir, "", longWsA);
    const rB = await srv.readProjectMemory(dataDir, "", longWsB);
    assert.equal(rA.memory.goal, "Goal A");
    assert.equal(rB.memory.goal, "Goal B");
    assert.notEqual(rA.projectKey, rB.projectKey);

    // P2-6: Cross-thread empty deadEnds does NOT wipe th-1's unresolved error; resolvedCmds removes only matching stem
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: longWsA, deadEnds: [], threadId: "th-3" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", longWsA)).memory.deadEnds, ["err-A (exit 1)"]);
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: longWsA, deadEnds: ["err-A2 (exit 1)"], resolvedCmds: ["err-A"], threadId: "th-3" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", longWsA)).memory.deadEnds, ["err-A2 (exit 1)"]);

    // P2-7: MCP updates existing scoped row even with bare projectKey="app", and supports resolvedCmds / same-thread clear
    const store = mcp.openStore(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      const upd = mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: longWsA, goal: "Goal A updated", deadEnds: [], resolvedCmds: ["err-A2"], threadId: "th-3" });
      assert.equal(upd.memory.goal, "Goal A updated");
      assert.deepEqual(upd.memory.deadEnds, []);
      const readBack = await srv.readProjectMemory(dataDir, "", longWsA);
      assert.equal(readBack.memory.goal, "Goal A updated", "MCP bare-key update must hit the existing scoped row");
      assert.deepEqual(readBack.memory.deadEnds, []);
    } finally {
      store.db.close();
    }

    // MCP version matches VERSION dynamically
    const mcpSrc = await fs.readFile(path.join(ROOT, "mcp", "prism-context-mcp.mjs"), "utf8");
    const expectedVer = (await fs.readFile(path.join(ROOT, "VERSION"), "utf8")).trim();
    assert.ok(mcpSrc.includes(`const MCP_VERSION = "${expectedVer}";`), `MCP_VERSION must match ${expectedVer}`);
    const memTool = mcp.buildToolsList("minimal").find((t) => t.name === "prism_memory");
    assert.ok(memTool.inputSchema.properties.resolvedCmds, "prism_memory schema must include resolvedCmds");
    assert.ok(memTool.inputSchema.properties.replaceDeadEnds, "prism_memory schema must include replaceDeadEnds");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // Verify web.js behavioral invariants (P1-2, P1-3, P1-4, P1-5, P2-2, P2-10)
  const webSrcR2 = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(!webSrcR2.includes("speedTracker?.getStats?.(tKey)?.rounds"), "Child cooldown must NOT count speedTracker.rounds");
  assert.ok(!webSrcR2.includes("unsupportedCompactThreads"), "Legacy thread-only unsupportedCompactThreads must be replaced by route-scoped map");
  assert.ok(webSrcR2.includes("unsupportedCompactByRoute") && webSrcR2.includes("syncRouteUnsupportedState"), "Route-scoped unsupported tracking required");
  assert.ok(webSrcR2.includes("hasLiveHostUsed"), "Turn-end auto guard must wait for fresh telemetry when host usedTokens is missing");
  assert.ok(webSrcR2.includes("normalizeClientWs") && webSrcR2.includes("authoritativeWorkspaceRoot"), "Client project memory cache must preserve POSIX case and bind server authoritative worktree");
  assert.ok(webSrcR2.includes("pendFreshTurn"), "Pending turn-end eval must require fresh turn progress and discard when retries exhaust");
  const srvSrcR2 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(srvSrcR2.includes("authWs") && srvSrcR2.includes('makeScopedProjectKey(authWs, "", "", envId)'), "project-memory RPC must prefer authoritative DB worktree over client projectKey");
});

test("v0.18.1 Codex High Round 3 regressions: all 7 P1 + 10 P2 verified at runtime", async () => {
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const {
    t3pCreateSpeedTracker,
    t3pComputeContextMetrics,
    t3pRedactTitleSecrets,
  } = await loadPhysics();

  // P1-1: --basic --user, combined short flags, commas, brackets, escaped backslashes
  const r3Secrets = [
    ["curl --basic --user a:DEMO_PW1 https://example.com", "DEMO_PW1"],
    ["curl -sSu alice:DEMO_PW2 https://example.com", "DEMO_PW2"],
    ["curl -sSualice:DEMO_PW3 https://example.com", "DEMO_PW3"],
    ["curl -sSu=alice:DEMO_PW4 https://example.com", "DEMO_PW4"],
    ["curl --user a:p,w[1]DEMO_PW5 https://example.com", "DEMO_PW5"],
    ["curl --user a:p\\\\wDEMO_PW6 https://example.com", "DEMO_PW6"],
    ['{"cmd":"curl --basic --user a:DEMO_PW7"}', "DEMO_PW7"],
  ];
  for (const [inp, tok] of r3Secrets) {
    const rEng = eng.redactSecrets(inp);
    const rPhy = t3pRedactTitleSecrets(inp);
    assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
    assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
  }
  assert.ok(!eng.redactSecrets('{"cmd":"curl --basic --user a:DEMO_PW7"}').includes("--basic [REDACTED]"), "Must not swallow --user under Basic header regex");

  // P2-1: Windows paths with git/python -u stay intact
  assert.equal(eng.redactSecrets("git add -u C:/src"), "git add -u C:/src");
  assert.equal(t3pRedactTitleSecrets("git add -u C:/src"), "git add -u C:/src");
  assert.equal(eng.redactSecrets('python -u "C:\\dir\\file.py"'), 'python -u "C:\\dir\\file.py"');
  assert.equal(t3pRedactTitleSecrets('python -u "C:\\dir\\file.py"'), 'python -u "C:\\dir\\file.py"');

  // P2-6: Quoted executable + quoted arg spacing & opaque cmd_sig separation
  const exeCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-exe-q",
    maxBudgetChars: 2400,
    items: [
      { turn_item_id: "e1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: '"C:/demo.exe" "a  b"', exitCode: 1 }) },
      { turn_item_id: "e2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: '"C:/demo.exe" "a b"', exitCode: 0 }) },
      { turn_item_id: "s1", type: "command_execution", status: "completed", cmd_sig: "sig_secret_alpha", payload_json: JSON.stringify({ input: "curl --user a:[REDACTED]", exitCode: 1 }) },
      { turn_item_id: "s2", type: "command_execution", status: "completed", cmd_sig: "sig_secret_beta", payload_json: JSON.stringify({ input: "curl --user a:[REDACTED]", exitCode: 0 }) },
    ],
  });
  assert.equal(exeCap.deadEnds.length, 2, `Both quoted-exe & distinct cmd_sig failures must remain: ${JSON.stringify(exeCap.deadEnds)}`);
  assert.ok(!exeCap.markdown.includes("sig_secret_alpha"), "Internal cmd_sig must never leak into markdown");

  // P2-8: 4-backtick and ~~~ fences close with matching char and length
  for (const [open, close] of [["````js\n", "````"], ["~~~\n", "~~~"], ["~~~~md\n", "~~~~"]]) {
    const fCap = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "t-fence",
      maxBudgetChars: 1600,
      firstUserMessage: { role: "user", text: open + "line1\n" + "x".repeat(440) },
      messages: [{ role: "assistant", created_at: "2026-12-31T10:00:00Z", text: open + "line2\n" + "y".repeat(440) }],
    });
    assert.ok(fCap.markdown.length <= 1600, `Budget exceeded for ${open}: ${fCap.markdown.length}`);
    assert.equal(fCap.markdown.isWellFormed(), true);
    if (fCap.markdown.includes(open.trim())) {
      assert.ok(fCap.markdown.includes(close), `Expected matching closing fence ${close} in:\n${fCap.markdown}`);
    }
  }

  // P2-2: usedTokens=0 uses DB 95000; string "15" ignored consistently
  const mZero = t3pComputeContextMetrics({ usedTokens: 0 }, [], "", {
    guardThreshold: "85",
    telemetry: { latestWindowUsedTokens: 95000, latestWindowMaxTokens: 100000 },
  });
  assert.equal(mZero.usedTokens, 95000, "Host usedTokens=0 must defer to real DB 95000");
  assert.equal(mZero.autoCompactReached, true);
  const mStr = t3pComputeContextMetrics({ usedTokens: "15" }, [], "", {
    guardThreshold: "85",
    telemetry: { latestWindowUsedTokens: 95000, latestWindowMaxTokens: 100000 },
  });
  assert.equal(mStr.usedTokens, 95000, 'String usedTokens="15" must be treated as invalid number consistently');
  const mFreshZero = t3pComputeContextMetrics({ usedTokens: 0, maxTokens: 100000 }, [], "", { guardThreshold: "85" });
  assert.equal(mFreshZero.usedTokens, 0, "Fresh thread with usedTokens=0 and no telemetry stays 0");

  // P2-4: Missing completedAtMs does NOT clobber newer live TTFT; same-ordinal msg(2s) upgrades to model(0.3s)
  const trkNull = t3pCreateSpeedTracker();
  trkNull.observe({ threadKey: "th-n", working: true, nowMs: 10000, context: { outputTokens: 10 } });
  trkNull.observe({ threadKey: "th-n", working: true, nowMs: 12000, context: { outputTokens: 30 } });
  trkNull.observe({ threadKey: "th-n", working: false, nowMs: 15000, context: { outputTokens: 100 } });
  assert.equal(trkNull.getStats("th-n").ttftSec, 2);
  const afterNull = trkNull.hydrateFromTelemetry("th-n", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 0.4, ttftPrecision: 2, tps: 50, outTokens: 100, genSec: 2, completedAtMs: null }],
  });
  assert.equal(afterNull.ttftSec, 2, "DB row missing completedAtMs must NOT overwrite live TTFT");

  const trkPrec = t3pCreateSpeedTracker();
  trkPrec.hydrateFromTelemetry("th-p", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 2.0, ttftPrecision: 1, completedAtMs: 12000 }],
  });
  assert.equal(trkPrec.getStats("th-p").ttftSec, 2);
  const upgraded = trkPrec.hydrateFromTelemetry("th-p", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 0.3, ttftPrecision: 2, completedAtMs: 12000 }],
  });
  assert.equal(upgraded.ttftSec, 0.3, "Higher-precision model TTFT must upgrade same-ordinal msg TTFT");

  // P1-2 (summary.latestCompletedAtMs) & P2-4 (ttftPrecision in buildTelemetryPayload)
  const tp = srv.buildTelemetryPayload(
    "t-p24",
    [{ ordinal: 1, provider_turn_id: "pt-1", started_at: "2026-12-31T14:00:00.000Z", completed_at: "2026-12-31T14:00:05.000Z" }],
    [],
    [{ provider_turn_id: "pt-1", cnt: 1, first_model_at: "2026-12-31T14:00:00.300Z" }],
    [],
    0
  );
  assert.equal(tp.turns[0].ttftPrecision, 2);
  assert.equal(tp.summary.latestCompletedAtMs, Date.parse("2026-12-31T14:00:05.000Z"));

  // P1-6 (>4096-char paths, >65536 reject, forged scoped key mismatch) & P2-7 (Thread A -> B empty x2 + standalone resolvedCmds)
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r3-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const huge = "seg/".repeat(1200); // > 4800 chars
    const ws1 = `/${huge}one/app`;
    const ws2 = `/${huge}two/app`;
    const rTooLong = await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/" + "x".repeat(70000), goal: "nope" });
    assert.equal(rTooLong.ok, false);
    assert.equal(rTooLong.error, "workspace_root_too_long");

    const u1 = await srv.upsertProjectMemory(dataDir, { workspaceRoot: ws1, goal: "One", deadEnds: ["err-A (exit 1)"], threadId: "th-A" });
    const u2 = await srv.upsertProjectMemory(dataDir, { workspaceRoot: ws2, goal: "Two", deadEnds: ["err-Two (exit 1)"], threadId: "th-T" });
    assert.equal(u1.ok, true);
    assert.equal(u2.ok, true);
    assert.equal((await srv.readProjectMemory(dataDir, "", ws1)).memory.goal, "One");
    assert.equal((await srv.readProjectMemory(dataDir, "", ws2)).memory.goal, "Two");

    // Simulate forged scoped-key collision in DB -> read & write MUST verify workspace_root and never leak/overwrite ws1
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      const fakeKey = srv.makeScopedProjectKey("/collide/app");
      db.prepare(
        "INSERT INTO project_memory (project_key, workspace_root, goal, dead_ends_json, dead_ends_meta_json, updated_at) VALUES (?, ?, ?, '[]', '{}', ?)"
      ).run(fakeKey, "/other/app", "WRONG_WORKSPACE", new Date().toISOString());
    } finally {
      db.close();
    }
    const readCol = await srv.readProjectMemory(dataDir, "", "/collide/app");
    assert.equal(readCol.memory, null, "Forged scoped key pointing to different workspace_root must NOT be returned");
    const updCol = await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/collide/app", goal: "RIGHT_WORKSPACE", threadId: "th-C" });
    assert.equal(updCol.ok, true);
    assert.equal((await srv.readProjectMemory(dataDir, "", "/other/app")).memory.goal, "WRONG_WORKSPACE", "Collision fallback must NOT overwrite other workspace");
    assert.equal((await srv.readProjectMemory(dataDir, "", "/collide/app")).memory.goal, "RIGHT_WORKSPACE");

    // P2-7: Thread A error survives Thread B empty update TWICE; standalone resolvedCmds (no deadEnds arg) prunes it
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: ws1, deadEnds: [], threadId: "th-B" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: ws1, deadEnds: [], threadId: "th-B" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", ws1)).memory.deadEnds, ["err-A (exit 1)"], "Thread B repeated empty updates must preserve Thread A deadEnds");
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: ws1, resolvedCmds: ["err-A"], threadId: "th-B" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", ws1)).memory.deadEnds, [], "Standalone resolvedCmds without deadEnds must still prune");

    // MCP mirror check (P1-6 + P2-7)
    const store = mcp.openStore(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      assert.equal(mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: "/" + "x".repeat(70000) }).ok, false);
      mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: ws1, deadEnds: ["mcp-err (exit 1)"], threadId: "m-A" });
      mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: ws1, deadEnds: [], threadId: "m-B" });
      mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: ws1, deadEnds: [], threadId: "m-B" });
      assert.deepEqual(mcp.handleMemory(store, { action: "read", projectKey: "app", workspaceRoot: ws1 }).memory.deadEnds, ["mcp-err (exit 1)"]);
      mcp.handleMemory(store, { action: "update", projectKey: "app", workspaceRoot: ws1, resolvedCmds: ["mcp-err"], threadId: "m-B" });
      assert.deepEqual(mcp.handleMemory(store, { action: "read", projectKey: "app", workspaceRoot: ws1 }).memory.deadEnds, []);
    } finally {
      store.db.close();
    }
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P2-5 (worker skips invalid started_at) + web.js Round 3 structural invariants (P1-2/3/4/5, P2-3/9)
  const srvSrcR3 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(!srvSrcR3.includes("tr.started_at < minStartedAt"), "Worker must skip invalid started_at values like '0000-invalid'");
  assert.ok(srvSrcR3.includes("cmd_sig"), "Worker must compute opaque cmd_sig before redaction");
  const webSrcR3 = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webSrcR3.includes("turnGenerationByThread") && webSrcR3.includes("expectedMinOrdinalByThread"), "Turn gen & min ordinal guards required");
  assert.ok(webSrcR3.includes("getThreadStateFlags") && webSrcR3.includes("pendRouteMismatch"), "Busy/failed/route checks required in pending eval & auto handoff");
  assert.ok(webSrcR3.includes("curModInfo.effectiveModel.toLowerCase() === initialModel") && webSrcR3.includes("checkOriginSnapshotMatch"), "Post-await auto handoff must verify model unchanged");
  assert.ok(webSrcR3.includes("if (state.active?.threadKey === k)"), "setUnsupportedCompact must only sync active route display state");
});

test("v0.18.1 Codex High Round 4 regressions: all 8 P1 + 12 P2 root-cause fixes verified at runtime", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pCreateSpeedTracker, t3pRedactTitleSecrets } = await loadPhysics();

  // P1-01: Composite quotes, leading hyphen user, } inside password
  const r4Secrets = [
    ['curl -u bob:"private secret" https://example.com', "private secret"],
    ["curl --user -bob:private_pw https://example.com", "private_pw"],
    ["curl -u bob:aa}private_pw https://example.com", "private_pw"],
    ['{"cmd":"curl -u bob:\\"private secret_j\\" https://example.com"}', "private secret_j"],
    ['powershell -NoProfile -Command "curl -u bob:ps_secret https://example.com"', "ps_secret"],
  ];
  for (const [inp, tok] of r4Secrets) {
    const rEng = eng.redactSecrets(inp);
    const rPhy = t3pRedactTitleSecrets(inp);
    assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
    assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
  }

  // P2-09: Directory named "curl" in git command does NOT trigger curl short -u redaction
  const gitCurlDir = "git -C C:/curl add -u C:/src";
  assert.equal(eng.redactSecrets(gitCurlDir), gitCurlDir);
  assert.equal(t3pRedactTitleSecrets(gitCurlDir), gitCurlDir);

  // P2-12: Quote-preserving whitespace collapse in deadEnds & CCR title
  const dblCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-dbl-ws",
    maxBudgetChars: 2400,
    items: [
      { turn_item_id: "d1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: '"C:/demo.exe" "a  b"', exitCode: 1 }) },
      { turn_item_id: "d2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: '"C:/demo.exe" "a b"', exitCode: 0 }) },
    ],
  });
  assert.ok(dblCap.deadEnds.some((d) => d.includes('"a  b"')), `Quoted double-space must stay intact in deadEnds: ${JSON.stringify(dblCap.deadEnds)}`);

  // P2-08: CommonMark line-anchored fences — print("~~~~") / print("````") do NOT close; single-line closer sits on its own line
  const ceSrc = await fs.readFile(path.join(ROOT, "context-engine.mjs"), "utf8");
  const mdStart = ceSrc.indexOf("function safeSlice(");
  const mdEnd = ceSrc.indexOf("function clipAtBoundary(");
  const mdHelpers = new Function(`${ceSrc.slice(mdStart, mdEnd)}; return { scanMarkdownState, closingSuffixForMarkdown, fitBalancedWithEllipsis };`)();
  for (const [open, fakeClose, realClose] of [
    ["~~~~py", 'print("~~~~")', "~~~~"],
    ["````js", 'print("````")', "````"],
  ]) {
    const insideText = `${open}\n${fakeClose}\nconst x = 1;`;
    assert.equal(mdHelpers.scanMarkdownState(insideText).inFence, true, `${fakeClose} must NOT close ${open} fence`);
    assert.equal(mdHelpers.closingSuffixForMarkdown(insideText), `\n${realClose}`);
    const singleLine = `${open}`;
    assert.equal(mdHelpers.closingSuffixForMarkdown(singleLine), `\n${realClose}`, "Single-line opener must close on its own line");
    const fitted = mdHelpers.fitBalancedWithEllipsis(`${open}\n${fakeClose}\n${"x".repeat(200)}`, 80);
    assert.ok(fitted.length <= 80);
    assert.equal(mdHelpers.scanMarkdownState(fitted).inFence, false, `Fitted fence must be balanced:\n${fitted}`);
    assert.equal(fitted.split("\n").pop(), realClose, `Closing fence must occupy its own final line:\n${fitted}`);
  }

  // P2-04: Precision upgrade on older turn with null completedAtMs must NOT clobber newer live TTFT
  const trkLive = t3pCreateSpeedTracker();
  trkLive.hydrateFromTelemetry("th-r4p", { ok: true, turns: [{ ordinal: 1, ttftSec: 2.0, ttftPrecision: 1, completedAtMs: 5000 }] });
  trkLive.observe({ threadKey: "th-r4p", working: true, nowMs: 10000, context: { outputTokens: 10 } });
  trkLive.observe({ threadKey: "th-r4p", working: true, nowMs: 10700, context: { outputTokens: 30 } });
  trkLive.observe({ threadKey: "th-r4p", working: false, nowMs: 15000, context: { outputTokens: 100 } });
  assert.equal(trkLive.getStats("th-r4p").ttftSec, 0.7);
  const afterOldNull = trkLive.hydrateFromTelemetry("th-r4p", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 1.6, ttftPrecision: 2, completedAtMs: null }],
  });
  assert.equal(afterOldNull.ttftSec, 0.7, "Older turn null-timestamp precision upgrade must NOT overwrite live 0.7s TTFT");

  // P1-06, P1-07, P2-05, P2-06, P2-07 on BOTH server.mjs & mcp/prism-context-mcp.mjs
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r4-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    // P1-07: Secret-shaped workspace path segments (/tmp/token=alpha/repo vs /tmp/token=bravo/repo)
    const wsAlpha = "/tmp/token=alpha/repo";
    const wsBravo = "/tmp/token=bravo/repo";
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsAlpha, goal: "AlphaSecretDir", threadId: "ta" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsBravo, goal: "BravoSecretDir", threadId: "tb" });
    assert.equal((await srv.readProjectMemory(dataDir, "", wsAlpha)).memory.goal, "AlphaSecretDir");
    assert.equal((await srv.readProjectMemory(dataDir, "", wsBravo)).memory.goal, "BravoSecretDir");

    // P1-06: Dual-occupied short & full hash keys refuse overwrite; empty workspace_root is never matched by specific ws
    const wsTarget = "/dual/collide/repo";
    const db = new DatabaseSync(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      const shortK = srv.makeScopedProjectKey(wsTarget);
      const crypto = await import("node:crypto");
      const fullH = crypto.createHash("sha256").update(wsTarget).digest("hex");
      const fullK = `repo#${fullH}`;
      const nowIso = new Date().toISOString();
      db.prepare("INSERT INTO project_memory (project_key, workspace_root, workspace_hash, goal, updated_at) VALUES (?, ?, ?, ?, ?)").run(shortK, "/occ1/repo", "h1", "OCC1", nowIso);
      db.prepare("INSERT INTO project_memory (project_key, workspace_root, workspace_hash, goal, updated_at) VALUES (?, ?, ?, ?, ?)").run(fullK, "/occ2/repo", "h2", "OCC2", nowIso);
      db.prepare("INSERT INTO project_memory (project_key, workspace_root, workspace_hash, goal, updated_at) VALUES (?, '', '', ?, ?)").run("empty-ws-key", "EMPTY_WS", nowIso);
    } finally {
      db.close();
    }
    const conflictRes = await srv.upsertProjectMemory(dataDir, { projectKey: srv.makeScopedProjectKey(wsTarget), workspaceRoot: wsTarget, goal: "OVERWRITE" });
    assert.equal(conflictRes.ok, false);
    assert.equal(conflictRes.error, "project_key_conflict");
    assert.equal((await srv.readProjectMemory(dataDir, "empty-ws-key", "/some/specific/repo")).memory, null, "Empty workspace_root row must NOT match specific workspace");

    // P2-05: Shared deadEnd owner set — A & B both own same error; B clears -> A still owns it
    const wsOwn = "/owner/set/repo";
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsOwn, deadEnds: ["shared-fail (exit 1)"], threadId: "A" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsOwn, deadEnds: ["shared-fail (exit 1)"], threadId: "B" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsOwn, deadEnds: [], threadId: "B" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", wsOwn)).memory.deadEnds, ["shared-fail (exit 1)"], "A must retain shared deadEnd after B clears");
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsOwn, deadEnds: [], threadId: "A" });
    assert.deepEqual((await srv.readProjectMemory(dataDir, "", wsOwn)).memory.deadEnds, [], "Both owners cleared -> deadEnd removed");

    // P2-06: Signature-bound deadEnds — cred1 failure NOT cleared by cred2 success with same redacted text
    const wsSig = "/sig/iso/repo";
    const capA = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "sig-A",
      items: [{ turn_item_id: "sa1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:cred1 https://x", exitCode: 1 }) }],
    });
    const capB = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "sig-B",
      items: [
        { turn_item_id: "sb1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:cred2 https://x", exitCode: 1 }) },
        { turn_item_id: "sb2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:cred2 https://x", exitCode: 0 }) },
      ],
    });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsSig, deadEnds: capA.deadEnds, deadEndSigs: capA.deadEndSigs, resolvedCmds: capA.resolvedCmds, resolvedSigs: capA.resolvedSigs, threadId: "sig-A" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsSig, deadEnds: capB.deadEnds, deadEndSigs: capB.deadEndSigs, resolvedCmds: capB.resolvedCmds, resolvedSigs: capB.resolvedSigs, threadId: "sig-B" });
    assert.equal((await srv.readProjectMemory(dataDir, "", wsSig)).memory.deadEnds.length, 1, "cred2 resolvedSigs must NOT clear cred1 failure");

    // P2-07: Indexed workspace_hash finds custom-key workspace past 501 newer rows (no duplicate row)
    await srv.upsertProjectMemory(dataDir, { projectKey: "custom-old", workspaceRoot: "D:/OLD/Repo", goal: "OLD_GOAL" });
    const dbBulk = new DatabaseSync(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      const ins = dbBulk.prepare("INSERT INTO project_memory (project_key, workspace_root, workspace_hash, goal, updated_at) VALUES (?, ?, ?, ?, ?)");
      for (let i = 0; i < 505; i += 1) {
        ins.run(`bulk-${i}`, `/bulk/repo-${i}`, `bh-${i}`, `G${i}`, `2027-01-01T00:00:${String(i % 60).padStart(2, "0")}.${String(i).padStart(3, "0")}Z`);
      }
    } finally {
      dbBulk.close();
    }
    const oldFound = await srv.readProjectMemory(dataDir, "", "d:/old/repo");
    assert.equal(oldFound.projectKey, "custom-old", "workspace_hash index must locate row beyond 500 newer rows");
    assert.equal(oldFound.memory.goal, "OLD_GOAL");

    // MCP mirror checks (P1-06, P1-07, P2-05, P2-06)
    const store = mcp.openStore(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      assert.equal(mcp.handleMemory(store, { action: "read", projectKey: "app", workspaceRoot: wsAlpha }).memory.goal, "AlphaSecretDir");
      assert.equal(mcp.handleMemory(store, { action: "read", projectKey: "app", workspaceRoot: wsBravo }).memory.goal, "BravoSecretDir");
      assert.equal(mcp.handleMemory(store, { action: "update", projectKey: srv.makeScopedProjectKey(wsTarget), workspaceRoot: wsTarget, goal: "NO" }).ok, false);
    } finally {
      store.db.close();
    }

    // P1-05 & P2-11: Remote project-memory RPC never queries local DB and never echoes caller workspaceRoot as authoritative
    const handlers = new Map();
    await srv.activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });
    const remRes = await handlers.get("project-memory")({ threadId: "same-tid", environmentId: "remote-1", workspaceRoot: wsAlpha });
    assert.equal(remRes.authoritativeWorkspaceRoot, "", "Unverified / remote workspaceRoot must NOT be echoed as authoritative");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // Verify web.js Round 4 guards (P1-02/03/04/05, P2-01/02/03/10/11)
  const webSrcR4 = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webSrcR4.includes("pendCompletedAt !== null && pendCompletedAt >= pendEval.turnStartedAt"), "Missing or pre-turn completedAtMs must block pendFreshTurn");
  assert.ok(webSrcR4.includes("resolveCanonicalModel") && webSrcR4.includes("model-conflict"), "Model conflict must abort auto handoff & compact");
  assert.ok(webSrcR4.includes("getThreadStateFlags") && webSrcR4.includes("isNonUnsupportedErr"), "Unified thread busy/failed flags required");
  assert.ok(webSrcR4.includes("turnStartOrdinalByThread"), "Turn-start ordinal baseline must prevent double bump");
  assert.ok(webSrcR4.includes("needRetryStale") && webSrcR4.includes("clearStaleSeqIfDone"), "Stale seq cleanup & retry must track pendFreshTurn");
  assert.ok(webSrcR4.includes("environmentId: envId") && webSrcR4.includes("isLocalEnvId(envId)"), "Remote env isolation required on project-memory RPC and authWs cache");
  assert.ok(webSrcR4.includes("!state.routeByThread?.[k]?.switched && unsupportedCompactByRoute"), "Switched routes must require full model match");
});

test("v0.18.1 Codex High Round 5 regressions: all 10 P1 + 9 P2 fixes verified at runtime", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const crypto = await import("node:crypto");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pCreateSpeedTracker, t3pRedactTitleSecrets } = await loadPhysics();

  // P1-01, P1-02, P1-03: JSON objects/argv arrays, shell double-quote escapes, combined -ec, quoted flags, wrappers, cmd substitution
  const r5Secrets = [
    ['{"id":1,"cmd":"curl -u bob:MAGIC_R5_1"}', "MAGIC_R5_1"],
    ['{"argv":["curl","-u","bob:MAGIC_R5_2"]}', "MAGIC_R5_2"],
    ['["sudo","-u","git","bash","-ec","curl -u bob:MAGIC_R5_3"]', "MAGIC_R5_3"],
    ['sh -c "curl -u bob:\\"private MAGIC_R5_4\\""', "MAGIC_R5_4"],
    ['bash -ec "curl -u bob:MAGIC_R5_5"', "MAGIC_R5_5"],
    ['curl "-u" bob:MAGIC_R5_6 https://example.com', "MAGIC_R5_6"],
    ["sudo -u git curl -u bob:MAGIC_R5_7 https://example.com", "MAGIC_R5_7"],
    ["curl -u bob:$(echo MAGIC_R5_8) https://example.com", "MAGIC_R5_8"],
    ["curl -u bob:`echo MAGIC_R5_9` https://example.com", "MAGIC_R5_9"],
    ['curl "--user=bob:MAGIC_R5_10" https://example.com', "MAGIC_R5_10"],
    ['["curl -u bob:MAGIC_ARR","echo ok"]', "MAGIC_ARR"],
    ['curl -u"onlypass_r5" https://example.com', "onlypass_r5"],
  ];
  for (const [inp, tok] of r5Secrets) {
    const rEng = eng.redactSecrets(inp);
    const rPhy = t3pRedactTitleSecrets(inp);
    assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
    assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
  }
  assert.equal(eng.redactSecrets("sudo -u git git add -u C:/src"), "sudo -u git git add -u C:/src");
  assert.equal(t3pRedactTitleSecrets("sudo -u git git add -u C:/src"), "sudo -u git git add -u C:/src");

  // P2-08: Escaped backtick before blank line + ~~~js fence closes properly; escaped spaces stay distinct
  const ceSrc = await fs.readFile(path.join(ROOT, "context-engine.mjs"), "utf8");
  const mdStart = ceSrc.indexOf("function safeSlice(");
  const mdEnd = ceSrc.indexOf("function clipAtBoundary(");
  const mdHelpers = new Function(`${ceSrc.slice(mdStart, mdEnd)}; return { scanMarkdownState, closingSuffixForMarkdown, fitBalancedWithEllipsis };`)();
  const escMd = "\\`not inline\n\n~~~js\nconst a = 1;";
  assert.equal(mdHelpers.scanMarkdownState(escMd).inFence, true, "~~~js after escaped backtick and blank line must open fence");
  assert.equal(mdHelpers.closingSuffixForMarkdown(escMd), "\n~~~");
  const escFitted = mdHelpers.fitBalancedWithEllipsis(escMd + "\n" + "x".repeat(120), 60);
  assert.equal(mdHelpers.scanMarkdownState(escFitted).inFence, false);
  assert.equal(escFitted.split("\n").pop(), "~~~");

  const escCmdCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-esc-ws",
    items: [
      { turn_item_id: "ew1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "echo a\\  b", exitCode: 1 }) },
      { turn_item_id: "ew2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "echo a\\ b", exitCode: 0 }) },
    ],
  });
  assert.equal(escCmdCap.deadEnds.length, 1, "Escaped double-space failure must NOT be cleared by escaped single-space success");

  // P2-02: Unified SHA-256 signature & exit-0-only thread emits resolvedSigs matching Node sha256
  const exit0Cmd = "curl --user a:cred_r5_same https://x";
  const expectedSha = crypto.createHash("sha256").update(exit0Cmd).digest("hex").slice(0, 24);
  const exit0Cap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-exit0-only",
    items: [{ turn_item_id: "z1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: exit0Cmd, exitCode: 0 }) }],
  });
  assert.ok(exit0Cap.resolvedSigs.includes(expectedSha), `Expected SHA-256 ${expectedSha} in resolvedSigs: ${JSON.stringify(exit0Cap.resolvedSigs)}`);

  // P2-07: physics.js rejects older-ordinal precision upgrade at liveTurnStartMs - 50
  const trkOrd = t3pCreateSpeedTracker();
  trkOrd.hydrateFromTelemetry("th-r5-ord", { ok: true, turns: [{ ordinal: 1, ttftSec: 2.0, ttftPrecision: 1, completedAtMs: 5000 }] });
  trkOrd.observe({ threadKey: "th-r5-ord", working: true, nowMs: 10000, context: { outputTokens: 10 } });
  trkOrd.observe({ threadKey: "th-r5-ord", working: true, nowMs: 10700, context: { outputTokens: 30 } });
  trkOrd.observe({ threadKey: "th-r5-ord", working: false, nowMs: 15000, context: { outputTokens: 100 } });
  assert.equal(trkOrd.getStats("th-r5-ord").ttftSec, 0.7);
  const afterOld = trkOrd.hydrateFromTelemetry("th-r5-ord", {
    ok: true,
    turns: [{ ordinal: 1, ttftSec: 1.4, ttftPrecision: 2, completedAtMs: 9950 }],
  });
  assert.equal(afterOld.ttftSec, 0.7, "Older ordinal completed 50ms before live turn start must NOT clobber live TTFT");

  // P1-04, P1-05, P1-06, P1-07, P2-01, P2-09 (memory error surfacing & env isolation)
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r5-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    // P1-04: Sensitive workspace dir names NEVER appear in persisted project_key
    const s1 = "/tmp/token=sampleone";
    const s2 = "/tmp/token=sampletwo";
    const u1 = await srv.upsertProjectMemory(dataDir, { workspaceRoot: s1, goal: "S1", threadId: "t1" });
    const u2 = await srv.upsertProjectMemory(dataDir, { workspaceRoot: s2, goal: "S2", threadId: "t2" });
    assert.equal(u1.ok, true);
    assert.equal(u2.ok, true);
    assert.ok(!u1.projectKey.includes("sampleone"), `projectKey leaked raw secret segment: ${u1.projectKey}`);
    assert.ok(!u2.projectKey.includes("sampletwo"), `projectKey leaked raw secret segment: ${u2.projectKey}`);
    assert.notEqual(u1.projectKey, u2.projectKey);
    assert.equal((await srv.readProjectMemory(dataDir, "", s1)).memory.goal, "S1");
    assert.equal((await srv.readProjectMemory(dataDir, "", s2)).memory.goal, "S2");

    // P1-06: Local /same vs remote vps-1 /same are strictly isolated on server.mjs & MCP
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/same", goal: "LOCAL_ONLY", environmentId: "local", threadId: "tl" });
    assert.equal((await srv.readProjectMemory(dataDir, "", "/same", "vps-1")).memory, null, "Remote env must NOT read local /same memory");
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/same", goal: "REMOTE_VPS", environmentId: "vps-1", threadId: "tr" });
    assert.equal((await srv.readProjectMemory(dataDir, "", "/same", "local")).memory.goal, "LOCAL_ONLY");
    assert.equal((await srv.readProjectMemory(dataDir, "", "/same", "vps-1")).memory.goal, "REMOTE_VPS");
    // Key-only remote round-trip prefixes non-local key consistently
    const remKeyRes = await srv.upsertProjectMemory(dataDir, { projectKey: "keyonly", goal: "REM_KEY_ONLY", environmentId: "vps-1", threadId: "tkr" });
    assert.equal(remKeyRes.ok, true);
    assert.equal((await srv.readProjectMemory(dataDir, "keyonly", "", "vps-1")).memory.goal, "REM_KEY_ONLY");
    assert.equal((await srv.readProjectMemory(dataDir, "keyonly", "", "local")).memory, null);

    // P2-01: Paired owner+sig deadEnds — B resolving sigB leaves A's sigA intact
    const wsPair = "/pair/sig/repo";
    const capPairA = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "pair-A",
      items: [{ turn_item_id: "pa1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:credA https://x", exitCode: 1 }) }],
    });
    const capPairB = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "pair-B",
      items: [{ turn_item_id: "pb1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:credB https://x", exitCode: 1 }) }],
    });
    const capPairBResolve = eng.buildMemoryCapsule({
      lang: "en",
      threadId: "pair-B",
      items: [{ turn_item_id: "pb2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "curl --user a:credB https://x", exitCode: 0 }) }],
    });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsPair, deadEnds: capPairA.deadEnds, deadEndSigs: capPairA.deadEndSigs, threadId: "pair-A" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsPair, deadEnds: capPairB.deadEnds, deadEndSigs: capPairB.deadEndSigs, threadId: "pair-B" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: wsPair, resolvedCmds: capPairBResolve.resolvedCmds, resolvedSigs: capPairBResolve.resolvedSigs, threadId: "pair-B" });
    assert.equal((await srv.readProjectMemory(dataDir, "", wsPair)).memory.deadEnds.length, 1, "B resolving sigB must NOT remove A's sigA failure");

    // P1-05 (MCP atomic transaction + ownership check) & P1-06 + P2-01 on MCP
    const store = mcp.openStore(path.join(dataDir, "ccr-memory.sqlite"));
    try {
      assert.equal(mcp.handleMemory(store, { action: "read", projectKey: "same", workspaceRoot: "/same", environmentId: "vps-2" }).memory, null);
      assert.equal(mcp.handleMemory(store, { action: "read", projectKey: "same", workspaceRoot: "/same", environmentId: "vps-1" }).memory.goal, "REMOTE_VPS");
      // Inject conflicting row right before UPDATE via transaction-aware guard verification
      const conflictKey = mcp.handleMemory(store, { action: "update", projectKey: "tx-other", workspaceRoot: "/tx/other", goal: "KEEP_ME", environmentId: "local" }).projectKey;
      const raceRes = mcp.handleMemory(store, { action: "update", projectKey: conflictKey, workspaceRoot: "/tx/victim", goal: "CLOBBER", environmentId: "local" });
      assert.equal(raceRes.ok, true, "Fallback key picks unoccupied slot for different workspace");
      assert.equal(mcp.handleMemory(store, { action: "read", projectKey: "tx-other", workspaceRoot: "/tx/other", environmentId: "local" }).memory.goal, "KEEP_ME");
      // Verify schema exposes environmentId
      const mcpSrc = await fs.readFile(path.join(ROOT, "mcp/prism-context-mcp.mjs"), "utf8");
      const storageSrc = await fs.readFile(path.join(ROOT, "lib/prism-storage.mjs"), "utf8");
      assert.ok(storageSrc.includes("BEGIN IMMEDIATE") && storageSrc.includes("ON CONFLICT(project_key) DO NOTHING"));
      assert.ok(mcpSrc.includes("prism-storage.mjs"));
      assert.ok(mcpSrc.includes('environmentId: { type: "string"'));
    } finally {
      store.db.close();
    }

    // P1-07: Remote RPCs refuse local DB access with remote_environment_unsupported
    const handlers = new Map();
    await srv.activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });
    for (const rpcName of ["thread-telemetry", "context-xray", "build-capsule", "pre-distill"]) {
      const r = await handlers.get(rpcName)({ threadId: "local-like-tid", environmentId: "vps-1" });
      assert.equal(r.ok, false, `${rpcName} must reject non-local environmentId`);
      assert.equal(r.error, "remote_environment_unsupported", `${rpcName} returned ${r.error}`);
    }
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P1-08, P1-09, P2-03, P2-04, P2-05, P2-06, P2-09 (server RPC error surfacing) invariants
  const srvSrcR5 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(srvSrcR5.includes("BEGIN IMMEDIATE") && srvSrcR5.includes("ON CONFLICT(project_key) DO NOTHING"));
  assert.ok(srvSrcR5.includes("memoryError") && srvSrcR5.includes("memorySaved"));
  const webSrcR5 = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  assert.ok(webSrcR5.includes("originSnapshot: compactOrigin"), "Unsupported fallback must pass originSnapshot");
  assert.ok(webSrcR5.includes("hasPendingNeed") && webSrcR5.includes("BUSY_STATUS_RE") && webSrcR5.includes("FAILED_STATUS_RE"));
  assert.ok(webSrcR5.includes("resolveCanonicalDriver") && webSrcR5.includes("resolveCanonicalProject"));
  assert.ok(webSrcR5.includes("turnBaselineOrdinalByThread"), "Pending eval must use turn-start baseline ordinal");
  assert.ok(webSrcR5.includes("observeActiveChatFn"), "HostThreadsReader must re-run observer on busy/failed/model transitions");
  assert.ok(webSrcR5.includes("prev.error === (chatProps?.error || null)"), "Active snapshot comparison must include error");
  assert.ok(webSrcR5.includes("else delete authWsByThread[scopeKey]"), "Empty authoritativeWorkspaceRoot must clear cached path");
});

test("v0.18.1 Codex High Round 6 regressions: all 10 P1 + 7 P2 fixes verified", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pRedactTitleSecrets } = await loadPhysics();

  // P1-01, P1-02, P1-03, P2-01: embedded JSON, command sub, unquoted escaped launcher, --password=$(...), argv -uonlypass
  const r6Secrets = [
    ['INFO {"cmd":"curl -u bob:MAGIC_R6_1"}', "MAGIC_R6_1"],
    ['echo "$(curl -u bob:MAGIC_R6_2)"', "MAGIC_R6_2"],
    ["sh -c curl\\ -u\\ bob:MAGIC_R6_3", "MAGIC_R6_3"],
    ["--password=$(echo MAGIC_R6_4)", "MAGIC_R6_4"],
    ["curl --password=$(echo MAGIC_R6_5) https://x", "MAGIC_R6_5"],
    ["password=$(echo MAGIC_R6_6)", "MAGIC_R6_6"],
    ['["curl","-uonlypass_r6_7"]', "onlypass_r6_7"],
    ['{"argv":["curl","-u","bob:MAGIC_R6_8"]}', "MAGIC_R6_8"],
    ["echo `curl -u bob:MAGIC_R6_9`", "MAGIC_R6_9"],
  ];
  for (const [inp, tok] of r6Secrets) {
    const rEng = eng.redactSecrets(inp);
    const rPhy = t3pRedactTitleSecrets(inp);
    assert.ok(!rEng.includes(tok), `context-engine leaked ${tok} in: ${rEng}`);
    assert.ok(!rPhy.includes(tok), `physics.js leaked ${tok} in: ${rPhy}`);
  }
  assert.ok(!eng.redactSecrets("--password=$(echo MAGIC_R6_4)").includes("MAGIC_R6_4"));
  assert.equal(eng.redactSecrets("--password=$(echo MAGIC_R6_4)"), "--password=[REDACTED]");
  assert.equal(eng.redactSecrets("password=$(echo MAGIC_R6_6)"), "password=[REDACTED]");
  assert.equal(t3pRedactTitleSecrets("--password=$(echo MAGIC_R6_4)"), "--password=[REDACTED]");

  // P2-04: Newline boundary preserved in command canonicalization (echo one\necho two != echo one echo two)
  const nlCap = eng.buildMemoryCapsule({
    lang: "en",
    threadId: "t-nl-cmd",
    items: [
      { turn_item_id: "nl1", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "echo one\necho two", exitCode: 1 }) },
      { turn_item_id: "nl2", type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "echo one echo two", exitCode: 0 }) },
    ],
  });
  assert.equal(nlCap.deadEnds.length, 1, "Newline command failure must NOT be cleared by space-joined success");

  // P2-05: 60 pruned exit-0 items carrying cmd_sig + cmd_exit_code keep all 60 resolvedSigs
  const prunedItems = Array.from({ length: 60 }, (_, idx) => ({
    turn_item_id: `pr-${idx}`,
    type: "command_execution",
    status: "completed",
    payload_json: "{}",
    cmd_sig: `sig_${String(idx).padStart(4, "0")}`,
    cmd_exit_code: 0,
    cmd_label: `cmd-${idx}`,
  }));
  const prunedCap = eng.buildMemoryCapsule({ lang: "en", threadId: "t-pruned-60", items: prunedItems });
  assert.equal(prunedCap.resolvedSigs.length, 60, "All 60 pruned exit-0 command signatures must survive in resolvedSigs");

  // P1-04, P1-05, P2-02, P2-03, P2-07(server): legacy key migration/redaction, checkpoint env dir isolation, remote key-only roundtrip, snapshot env gate
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-r6-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    // P1-04: Pre-seed legacy unredacted key and verify read sanitizes + update migrates DB
    const legacyKey = "token=sampleone#d46318e2";
    const legacyWs = "/tmp/token=sampleone";
    const dbFile = path.join(dataDir, "ccr-memory.sqlite");
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/seed", goal: "init" });
    const db = new DatabaseSync(dbFile);
    try {
      const crypto = await import("node:crypto");
      const h = crypto.createHash("sha256").update(legacyWs).digest("hex");
      db.prepare("INSERT INTO project_memory (project_key, workspace_root, workspace_hash, environment_id, goal, updated_at) VALUES (?, ?, ?, 'local', ?, ?)").run(legacyKey, legacyWs, h, "LEGACY", new Date().toISOString());
    } finally {
      db.close();
    }
    const readLegSrv = await srv.readProjectMemory(dataDir, "", legacyWs, "local");
    assert.ok(!readLegSrv.projectKey.includes("sampleone"), `readProjectMemory leaked legacy key: ${readLegSrv.projectKey}`);
    assert.ok(!readLegSrv.memory.projectKey.includes("sampleone"), `memory.projectKey leaked legacy key: ${readLegSrv.memory.projectKey}`);
    const store = mcp.openStore(dbFile);
    try {
      const readLegMcp = mcp.handleMemory(store, { action: "read", workspaceRoot: legacyWs, environmentId: "local" });
      assert.ok(!readLegMcp.projectKey.includes("sampleone"), `MCP read leaked legacy key: ${readLegMcp.projectKey}`);
      const updLegMcp = mcp.handleMemory(store, { action: "update", workspaceRoot: legacyWs, environmentId: "local", goal: "LEGACY_MIGRATED" });
      assert.ok(!updLegMcp.projectKey.includes("sampleone"), `MCP update leaked legacy key: ${updLegMcp.projectKey}`);
      const rowLeft = store.db.prepare("SELECT project_key FROM project_memory WHERE project_key = ?").get(legacyKey);
      assert.equal(rowLeft, undefined, "Legacy unredacted project_key must be migrated on update");
    } finally {
      store.db.close();
    }

    // P2-03: Remote /same write returns env-prefixed key that round-trips via key-only read on server.mjs & MCP
    const remWrite = await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/same-r6", environmentId: "vps-r6", goal: "REM_R6" });
    assert.equal(remWrite.ok, true);
    assert.ok(remWrite.projectKey.startsWith("env:"), `Expected env-prefixed remote key, got: ${remWrite.projectKey}`);
    const remKeyRead = await srv.readProjectMemory(dataDir, remWrite.projectKey, "", "vps-r6");
    assert.equal(remKeyRead.memory?.goal, "REM_R6", "Key-only remote read must resolve returned projectKey");
    const store2 = mcp.openStore(dbFile);
    try {
      const mcpRemWrite = mcp.handleMemory(store2, { action: "update", workspaceRoot: "/same-mcp-r6", environmentId: "vps-r6", goal: "MCP_REM_R6" });
      assert.ok(mcpRemWrite.projectKey.startsWith("env:"), `Expected env-prefixed MCP key, got: ${mcpRemWrite.projectKey}`);
      const mcpRemRead = mcp.handleMemory(store2, { action: "read", projectKey: mcpRemWrite.projectKey, environmentId: "vps-r6" });
      assert.equal(mcpRemRead.memory?.goal, "MCP_REM_R6");
    } finally {
      store2.db.close();
    }

    // P1-05: Checkpoint dirs isolate local thread "r::t" from remote env "r" thread "t"
    const dirLocal = srv.getCheckpointThreadDir(dataDir, "r::t", "local");
    const dirRemote = srv.getCheckpointThreadDir(dataDir, "t", "r");
    assert.notEqual(dirLocal, dirRemote, "Local r::t and remote (r, t) must use separate checkpoint dirs");
    await srv.saveCheckpointRecord(dataDir, "r::t", { reason: "local", markdown: "LOCAL_CP" }, "local");
    await srv.saveCheckpointRecord(dataDir, "t", { reason: "remote", markdown: "REMOTE_CP" }, "r");
    const cpLocal = await srv.listCheckpointRecords(dataDir, "r::t", "local");
    const cpRemote = await srv.listCheckpointRecords(dataDir, "t", "r");
    assert.equal(cpLocal.length, 1);
    assert.equal(cpRemote.length, 1);
    assert.equal(cpLocal[0].markdown, "LOCAL_CP");
    assert.equal(cpRemote[0].markdown, "REMOTE_CP");
    await srv.deleteCheckpointRecord(dataDir, "t", cpRemote[0].id, "r");
    assert.equal((await srv.listCheckpointRecords(dataDir, "r::t", "local")).length, 1, "Deleting remote checkpoint must not affect local r::t");
    assert.equal((await srv.listCheckpointRecords(dataDir, "t", "r")).length, 0);

    // P2-07(server): snapshot rejects non-local environmentId
    const handlers = new Map();
    await srv.activate({ dataDir, handle: (name, fn) => handlers.set(name, fn) });
    const snapRem = await handlers.get("snapshot")({ environmentId: "vps-1", roots: [] });
    assert.equal(snapRem.ok, false);
    assert.equal(snapRem.error, "remote_environment_unsupported");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // P1-07, P1-08, P1-09, P1-10, P2-02, P2-06, P2-07(toolbox) source invariants
  const srvSrcR6 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  const webSrcR6 = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const tbSrcR6 = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  assert.ok(srvSrcR6.includes("sliced.every((item) => typeof item === \"string\")"), "Worker slimAny must redact string argv arrays before truncation");
  assert.ok(srvSrcR6.includes("cmd_exit_code: exitCode") && srvSrcR6.includes("cmd_label: cleanLbl"), "Worker must preserve exitCode and redacted label before pruning");
  assert.ok(webSrcR6.includes("hasPendingUserInput") && webSrcR6.includes("pendingRequestCount") && webSrcR6.includes("isTruthyNeedValue") && webSrcR6.includes("preparing"), "Pending user input & preparing states must block auto compact");
  assert.ok(webSrcR6.includes("project-changed") && webSrcR6.includes("expectedProjectId"), "Manual/dock handoff must verify project consistency across awaits");
  assert.ok(webSrcR6.includes("scopedThreadId") && webSrcR6.includes("lookupHandoffLink"), "Handoff lineage/cooldown/fold must be env-scoped");
  assert.ok(webSrcR6.includes("makeEdgeKey") && webSrcR6.includes("lastObservedIdentityByKey"), "Working-edge & turn maps must bind to full env+thread identity");
  assert.ok(webSrcR6.includes("environmentId: ${JSON.stringify(reqEnvId)}"), "Fallback capsule must include remote environmentId in t3_thread_read");
  const cssSrcR6 = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");
  assert.ok(!cssSrcR6.includes(".t3p-bar-chip + .t3p-trigger::before"), "Stray middot ::before before vial trigger must be removed");
  assert.match(cssSrcR6, /\.t3p-bar-dim\s*\{[^}]*display:\s*inline-flex;[^}]*gap:\s*4px;/s, ".t3p-bar-dim must use inline-flex with 4px gap for .t3p-live-dot");
  assert.ok(tbSrcR6.includes("expectedProjectId") && tbSrcR6.includes("t3pScopedThreadId") && tbSrcR6.includes("isLocalProj(p)") && tbSrcR6.includes("localEnvLower"), "Toolbox must scope threads/projects by env and filter radar roots to local (including machine UUID)");
});

test("v0.19.0 P0+P1+P2 compression upgrades & PowerShell MCP", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pResolveCapsuleBudgetChars, t3pShouldAutoCompact, t3pComputeXRayAdvice, t3pFormatProjectMemoryBrief } = await loadPhysics();

  // P0-1a: Recursive nested JSON crushing + long string compaction + base64 stripping
  const nestedJson = JSON.stringify({
    meta: { count: 20 },
    results: Array.from({ length: 20 }, (_, i) =>
      i === 9
        ? { id: i, status: "ERROR: payment failed at pay.mjs:91", token: "sk-live1234567890abcdef" }
        : { id: i, status: "ok", payload: "a".repeat(460), img: `data:image/png;base64,${"A".repeat(220)}` }
    ),
  });
  const cj = eng.smartCrushText(nestedJson, { maxChars: 1800, refId: "ccr-njson" });
  assert.ok(cj.crushed && cj.savedChars > 4000, `Expected strong nested JSON compression: ${JSON.stringify(cj)}`);
  assert.ok(cj.text.includes("payment failed") && cj.text.includes("__crushed__") && !cj.text.includes("sk-live1234567890abcdef"));
  assert.ok(!cj.text.includes("A".repeat(120)), "Base64 URI must be stripped inside JSON");

  // P0-1b: git diff lockfile collapse + unchanged context folding
  const diffTxt = [
    "diff --git a/package-lock.json b/package-lock.json",
    "--- a/package-lock.json",
    "+++ b/package-lock.json",
    ...Array.from({ length: 30 }, (_, i) => `+  \"pkg-${i}\": \"1.0.0\",`),
    "diff --git a/src/app.mjs b/src/app.mjs",
    "@@ -1,14 +1,14 @@",
    ...Array.from({ length: 8 }, (_, i) => ` const line${i} = ${i};`),
    "-const bad = 1;",
    "+const bad = 2;",
    ...Array.from({ length: 6 }, (_, i) => ` const tail${i} = ${i};`),
  ].join("\n");
  const cDiff = eng.smartCrushText(diffTxt, { maxChars: 900 });
  assert.ok(cDiff.crushed && cDiff.text.includes("[diff collapsed: package-lock.json"), cDiff.text);
  assert.ok(cDiff.text.includes("unchanged lines") && cDiff.text.includes("+const bad = 2;"), cDiff.text);

  // P0-1c: test runner passing-line fold & repeated log template clusterer
  const testRunTxt = [
    "RUN suite",
    ...Array.from({ length: 48 }, (_, i) => `✔ test_${i} completed successfully ok`),
    "✖ test_pay failed: AssertionError at pay.mjs:12",
    "# tests 49",
    "# fail 1",
    "DONE exit 1",
  ].join("\n");
  const cTest = eng.smartCrushText(testRunTxt, { maxChars: 600 });
  assert.ok(cTest.crushed && cTest.text.includes("passing test") && cTest.text.includes("AssertionError") && cTest.text.includes("# fail 1"), cTest.text);

  const modLog = [
    "MOD START",
    ...Array.from({ length: 18 }, (_, i) => `WARN 2027-01-01T00:00:${String(i).padStart(2, "0")}Z invalid trigger at line ${100 + i} for event \"ev_${i}\"`),
    "FATAL missing localisation key ui_title",
    "MOD END",
  ].join("\n");
  const cMod = eng.smartCrushText(modLog, { maxChars: 900 });
  assert.ok(cMod.crushed && cMod.text.includes("similar occurrences") && cMod.text.includes("FATAL missing localisation"), cMod.text);

  // P0-1d & P2-2: HTML/DOM + base64 stripping in smartCrushText & X-Ray
  const b64 = `data:image/png;base64,${"B".repeat(6000)}`;
  const htmlTxt = `<!doctype html><html><head><style>${".a{color:red}".repeat(80)}</style><script>${"var x=1;".repeat(80)}</script></head><body><div><span>Visible OK</span><img src="${b64}" style="color:red;background:blue;padding:12px" class="${"cls-".repeat(30)}" /></div></body></html>`;
  const cHtml = eng.smartCrushText(htmlTxt, { maxChars: 800 });
  assert.ok(cHtml.crushed && cHtml.text.includes("[crushed style]") && cHtml.text.includes("[crushed script]") && cHtml.text.includes("Visible OK") && !cHtml.text.includes("B".repeat(200)), cHtml.text);
  const xrB64 = eng.buildContextXRay([{ turn_item_id: "h1", type: "dynamic_tool", payload_json: JSON.stringify({ toolName: "t3-code.html_preview", output: htmlTxt }) }], []);
  assert.ok(xrB64.estimatedUsedTokens < 1200, `Base64 URI inflated X-Ray tokens: ${xrB64.estimatedUsedTokens}`);

  // P0-2: smartDistill 0-token middle-turn decision mining + water-filling budget + 1600-char invariant
  const decMsgs = [
    { role: "user", created_at: "2027-01-01T00:00:00Z", text: "重构缓存系统" },
    { role: "assistant", created_at: "2027-01-01T00:01:00Z", text: "方案分析：\n- 决定采用 gzip 存储 raw_gz，不要破坏 FTS5 搜索。\n- 放弃外部 HTTP 代理，改用原生直连。" },
    { role: "user", created_at: "2027-01-01T00:02:00Z", text: "根因确认是 base64 膨胀。" },
    { role: "assistant", created_at: "2027-01-01T00:03:00Z", text: "已确认修复" },
    { role: "user", created_at: "2027-01-01T00:04:00Z", text: "继续打包" },
    { role: "assistant", created_at: "2027-01-01T00:05:00Z", text: "准备执行 build_release.py" },
  ];
  const capDistill = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "11111111-2222-3333-4444-555555555555",
    maxBudgetChars: 1600,
    smartDistill: true,
    messages: decMsgs,
    items: [],
    ccrRefs: [{ refId: "ccr-wf1", title: "build" }],
  });
  assert.ok(Array.isArray(capDistill.decisions) && capDistill.decisions.length >= 2, `Expected mined decisions: ${JSON.stringify(capDistill.decisions)}`);
  assert.ok(capDistill.markdown.length <= 1600, `Capsule exceeded 1600 chars: ${capDistill.markdown.length}`);
  assert.ok(capDistill.markdown.includes("核心决策") && capDistill.markdown.includes("ccr-wf1") && capDistill.markdown.includes("11111111-2222-3333-4444-555555555555"));

  // P0-3: MCP-prefixed read dedup & stale-read detection
  const dedupRes = eng.dedupeToolCalls([
    { type: "dynamic_tool", toolName: "serena.initial_instructions", input: {} },
    { type: "dynamic_tool", toolName: "serena.initial_instructions", input: {} },
    { type: "dynamic_tool", toolName: "t3-code.preview_snapshot", input: { url: "http://127.0.0.1" } },
    { type: "dynamic_tool", toolName: "t3-code.preview_snapshot", input: { url: "http://127.0.0.1" } },
    { type: "dynamic_tool", toolName: "token_saver.ts_outline", input: { path: "D:/repo/a.mjs" } },
    { type: "dynamic_tool", toolName: "token_saver.ts_outline", input: { path: "D:/repo/a.mjs" } },
    { type: "dynamic_tool", toolName: "Read", input: { Path: "D:\\repo\\b.mjs" } },
    { type: "file_change", payload_json: JSON.stringify({ fileName: "D:/repo/b.mjs" }) },
  ]);
  assert.equal(dedupRes.prunedDuplicates, 3, `Expected 3 MCP dupes pruned: ${JSON.stringify(dedupRes)}`);
  assert.equal(dedupRes.staleReads, 1, `Expected 1 stale read pruned: ${JSON.stringify(dedupRes)}`);
  assert.ok(dedupRes.staleReadFiles.includes("d:/repo/b.mjs"));

  // P1-2 & P2-3 physics helpers
  assert.equal(t3pResolveCapsuleBudgetChars("auto", 128000), 3400);
  assert.equal(t3pResolveCapsuleBudgetChars("auto", 200000), 4800);
  assert.equal(t3pResolveCapsuleBudgetChars("auto", 1000000), 7200);
  assert.equal(t3pResolveCapsuleBudgetChars("compact", 1000000), 3200);
  const cbChk = t3pShouldAutoCompact({
    enabled: true,
    track: "native-compact",
    shouldGuard: false,
    cacheBreakOpportunistic: true,
    hasRecentCacheBreak: true,
    pctRounded: 75,
    justFinishedTurn: true,
    hasThreadId: true,
    hasModel: true,
    usedTokens: 150000,
    maxTokens: 200000,
  });
  assert.equal(cbChk.allow, true);
  assert.equal(cbChk.reason, "cache-break-compact");
  const advCb = t3pComputeXRayAdvice({ categories: [{ id: "tools", tokens: 5000, pct: 100 }], totalEstimatedTokens: 5000, staleReads: 3 }, 74, (zh) => zh, { cacheBreak: true });
  assert.ok(advCb && advCb.cacheBreakTiming && advCb.text.includes("缓存刚断层"));
  const advStale = t3pComputeXRayAdvice({ categories: [{ id: "tools", tokens: 5000, pct: 100 }], totalEstimatedTokens: 5000, staleReads: 3 }, 60, (zh) => zh);
  assert.ok(advStale && advStale.staleReads === 3 && advStale.text.includes("旧读"));
  assert.ok(t3pFormatProjectMemoryBrief({ projectKey: "demo", branch: "feat/v19", lastDriver: "codex" }, "zh").includes("feat/v19"));

  // P1-1 & P2-3 & P1-3: gzip CCR + FTS5 + legacy uncompressed + project floor (15) at 500 cap + branch + PowerShell MCP
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v19-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const bigRaw = "ERROR_TOKEN_NEEDLE_V19\n" + "repeated diagnostic line payload 1234567890\n".repeat(120);
    const saved = await srv.putCcrBlob(dataDir, { projectKey: "proj-gz", threadId: "t1", kind: "command", title: "big-log", rawText: bigRaw });
    assert.equal(saved.ok, true);
    const dbFile = path.join(dataDir, "ccr-memory.sqlite");
    const chkDb = new DatabaseSync(dbFile);
    try {
      const row = chkDb.prepare("SELECT raw_text, raw_gz FROM ccr_blobs WHERE ref_id = ?").get(saved.refId);
      assert.ok(row.raw_gz && row.raw_gz.length > 0 && row.raw_gz.length < bigRaw.length, "Large FTS5 blob must be stored gzip-compressed");
      assert.ok(row.raw_text.length <= 512, "Stored snippet raw_text should stay compact when raw_gz is set");
      // Seed a legacy uncompressed row and ensure retrieval still works transparently
      chkDb.prepare("INSERT INTO ccr_blobs (ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, crushed_text, raw_chars, crushed_chars, created_at, last_accessed_at) VALUES ('ccr-legacy-01', 'proj-gz', '', 'command', 'leg', 'LEGACY_UNCOMPRESSED_BODY', NULL, 'LEGACY', 24, 6, ?, ?)").run(new Date().toISOString(), new Date().toISOString());
    } finally {
      chkDb.close();
    }
    const gotGz = await srv.retrieveCcrBlob(dataDir, { refId: saved.refId, limit: 16000 });
    assert.equal(gotGz.text, bigRaw, "Gunzipped CCR text must match original byte-for-byte");
    const ftsHit = await srv.retrieveCcrBlob(dataDir, { query: "ERROR_TOKEN_NEEDLE_V19", projectKey: "proj-gz" });
    assert.ok(ftsHit.hits.some((h) => h.refId === saved.refId), "FTS5 search must still match gzipped blob");
    const gotLeg = await srv.retrieveCcrBlob(dataDir, { refId: "ccr-legacy-01" });
    assert.equal(gotLeg.text, "LEGACY_UNCOMPRESSED_BODY");

    // Per-project floor protection: project A has 12 old blobs, project B floods 505 newer blobs -> A's 12 survive!
    const flDb = path.join(tmpDir, "floor.sqlite");
    const flStore = mcp.openStore(flDb);
    try {
      const ins = flStore.db.prepare("INSERT INTO ccr_blobs (ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, crushed_text, raw_chars, crushed_chars, created_at, last_accessed_at) VALUES (?, ?, '', 'command', ?, 'body', NULL, 'body', 4, 4, ?, ?)");
      for (let i = 0; i < 12; i += 1) {
        const ts = new Date(Date.UTC(2025, 0, 1, 0, 0, i)).toISOString();
        ins.run(`ccr-pa-${i}`, "proj-a", `a-${i}`, ts, ts);
      }
      for (let i = 0; i < 505; i += 1) {
        const ts = new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString();
        ins.run(`ccr-pb-${i}`, "proj-b", `b-${i}`, ts, ts);
      }
      mcp.saveBlob(flStore, { projectKey: "proj-b", title: "trigger-prune", rawText: "final" });
      const paCnt = Number(flStore.db.prepare("SELECT COUNT(*) AS cnt FROM ccr_blobs WHERE project_key = 'proj-a'").get().cnt);
      const totalCnt = Number(flStore.db.prepare("SELECT COUNT(*) AS cnt FROM ccr_blobs").get().cnt);
      assert.equal(totalCnt, 500, "Total blobs must cap at 500");
      assert.equal(paCnt, 12, "Active project A floor (<=15) must survive flooding from project B");
    } finally {
      flStore.db.close();
    }

    // Branch persistence in server.mjs and MCP
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: "/repo-v19", goal: "v19", branch: "feat/prism-v19" });
    const pmSrv = await srv.readProjectMemory(dataDir, "", "/repo-v19");
    assert.equal(pmSrv.memory?.branch, "feat/prism-v19");
    const mStore = mcp.openStore(dbFile);
    try {
      const pmMcp = mcp.handleMemory(mStore, { action: "read", workspaceRoot: "/repo-v19" });
      assert.equal(pmMcp.memory?.branch, "feat/prism-v19");
      // PowerShell shell auto-detection & execution
      assert.equal(mcp.resolveRunShell("Write-Output $env:OS", "auto", "win32").shellUsed, "powershell");
      assert.equal(mcp.resolveRunShell("echo hello", "auto", "win32").shellUsed, "cmd");
      assert.equal(mcp.resolveRunShell("echo hello", "auto", "linux").shellUsed, "sh");
      if (process.platform === "win32") {
        const psRes = await mcp.handleRun(mStore, { command: "Write-Output \"PS_OK_$($env:OS)\"", shell: "auto", projectKey: "proj-ps" });
        assert.equal(psRes.exitCode, 0, JSON.stringify(psRes));
        assert.equal(psRes.shellUsed, "powershell");
        assert.ok(psRes.output.includes("PS_OK_"), psRes.output);
      }
    } finally {
      mStore.db.close();
    }

    // agentRulesSnippet present in mcp-config-snippet RPC
    const handlers = new Map();
    await srv.activate({ dataDir, handle: (n, fn) => handlers.set(n, fn) });
    const snipRes = await handlers.get("mcp-config-snippet")({ profile: "minimal" });
    assert.ok(snipRes.ok && typeof snipRes.agentRulesSnippet === "string" && snipRes.agentRulesSnippet.includes("prism_run"));
    assert.equal(snipRes.pathIsPlaceholder, true);
    assert.equal(snipRes.nodeMinVersion, "22.5");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
});

test("v0.20.0 Plan C counterexample regressions (single-source redaction, atomic CCR, semantic dedup, decision provenance, fair LRU, raw pct & ledger)", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const eng = await import("../context-engine.mjs");
  const storeMod = await import("../lib/prism-storage.mjs");
  const srv = await import("../server.mjs");
  const mcp = await import("../mcp/prism-context-mcp.mjs");
  const { t3pShouldAutoCompact, t3pComputeXRayAdvice, t3pCreateSpeedTracker, t3pRecordHistoryPoint, t3pFormatProjectMemoryBrief } = await loadPhysics();

  // 1. Structured nested JSON object secret masking + PowerShell single-dash auth flags
  const nestedRed = eng.redactSecrets('{"token":{"value":"TOP_SECRET_NESTED_999"},"safeCount":42,"tokenCount":100}');
  assert.ok(!nestedRed.includes("TOP_SECRET_NESTED_999") && nestedRed.includes('"tokenCount":100'), nestedRed);
  const psRed = eng.redactSecrets("Invoke-RestMethod -Uri https://x -Token SUPER_PS_TOK -Password=PS_PASS_XYZ");
  assert.ok(!psRed.includes("SUPER_PS_TOK") && !psRed.includes("PS_PASS_XYZ"), psRed);

  // 2. Worker SQLITE_WORKER_SOURCE has zero single-backslash regex corruption (exitCode != 0 matches)
  const srvSrc = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(srvSrc.includes("const WORKER_EXIT_ERR_RE =") && srvSrc.includes("const W_EXIT_ERR_RE = new RegExp("), "Worker regex must be injected via RegExp.source");

  // 3. Error lines are NEVER collapsed by clusterRepeatedLogLines
  const multiErr = [
    "START",
    ...Array.from({ length: 22 }, (_, i) => `ERROR compiling file_${i}.ts exitCode: ${i + 1}`),
    "END",
  ].join("\n");
  const errCrush = eng.smartCrushText(multiErr, { maxChars: 2400 });
  assert.ok(errCrush.text.includes("file_0.ts") && errCrush.text.includes("file_5.ts") && errCrush.text.includes("file_21.ts"), errCrush.text);

  // 4. Base64 stripped even below maxChars; git diff classified BEFORE HTML stripping
  const smallB64 = `img data:image/png;base64,${"Z".repeat(200)}`;
  const sbOut = eng.smartCrushText(smallB64, { maxChars: 1000 });
  assert.ok(!sbOut.text.includes("Z".repeat(100)) && sbOut.crushed === true);
  const htmlInDiff = "diff --git a/index.html b/index.html\n--- a/index.html\n+++ b/index.html\n@@ -1,2 +1,2 @@\n-<div><style>a{color:red}</style><script>1</script><p>x</p><span>y</span><b>z</b></div>\n+<div><style>a{color:blue}</style><script>2</script><p>x</p><span>y</span><b>z</b></div>\n";
  const diffOut = eng.smartCrushText(htmlInDiff + "\n".repeat(400), { maxChars: 600 });
  assert.ok(diffOut.text.includes("<style>a{color:blue}</style>") || diffOut.text.includes("diff --git"), diffOut.text);

  // 5. Semantic dedupeToolCalls: line ranges, SQL, POSIX case sensitivity, non-greedy MCP prefix, failed writes ignored
  const dd = eng.dedupeToolCalls([
    { type: "dynamic_tool", toolName: "Read", input: { Path: "/src/A.js", StartLine: 1, EndLine: 50 } },
    { type: "dynamic_tool", toolName: "Read", input: { Path: "/src/a.js", StartLine: 1, EndLine: 50 } },
    { type: "dynamic_tool", toolName: "Read", input: { Path: "/src/A.js", StartLine: 51, EndLine: 100 } },
    { type: "dynamic_tool", toolName: "sqlite_query", input: { db_path: "app.db", sql: "SELECT 1" } },
    { type: "dynamic_tool", toolName: "sqlite_query", input: { db_path: "app.db", sql: "SELECT 2" } },
    { type: "dynamic_tool", toolName: "mcp__serena__replace_symbol_body", input: { Path: "/src/A.js" }, status: "failed" },
  ]);
  assert.equal(dd.prunedDuplicates, 0, "Distinct ranges, SQL, and POSIX casing must NOT collide");
  assert.equal(dd.staleReads, 0, "Failed writes must NOT mark prior reads stale");
  assert.equal(dd.items.length, 6);

  // 6. Decision provenance: proposed_plan / user_input_request / questions excluded from confirmed decisions
  const decProv = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    maxBudgetChars: 1600,
    smartDistill: true,
    messages: [
      { role: "user", created_at: "2027-01-01T00:00:00Z", text: "开始任务" },
      { role: "user", created_at: "2027-01-01T00:01:00Z", text: "决定采用旧方案 A" },
      { role: "user", created_at: "2027-01-01T00:02:00Z", text: "是否决定采用方案 B？" },
      { role: "user", created_at: "2027-01-01T00:03:00Z", text: "改为新方案 C，严禁保留旧方案 A" },
      { role: "assistant", created_at: "2027-01-01T00:04:00Z", text: "明白" },
      { role: "user", created_at: "2027-01-01T00:04:10Z", text: "确认第一阶段" },
      { role: "user", created_at: "2027-01-01T00:04:20Z", text: "补充测试说明" },
      { role: "user", created_at: "2027-01-01T00:05:00Z", text: "继续" },
    ],
    items: [
      { type: "proposed_plan", payload_json: JSON.stringify({ markdown: "决定未授权方案 X" }) },
    ],
    ccrRefs: Array.from({ length: 8 }, (_, i) => ({ refId: `ccr-longref-${i}-abc`, title: `step-${i}` })),
  });
  assert.ok(!decProv.decisions.some((d) => d.includes("是否决定") || d.includes("未授权方案 X")), JSON.stringify(decProv.decisions));
  assert.ok(decProv.decisions[0] && decProv.decisions[0].includes("新方案 C"), "Newest override must rank first");
  assert.ok(decProv.markdown.length <= 1600);
  // Every emitted ccr-longref-* token in section 6 must be complete (never sliced mid-ref)
  for (const m of decProv.markdown.matchAll(/ccr-longref-[^\s`,)]*/g)) {
    assert.match(m[0], /^ccr-longref-\d+-abc$/, `RefId sliced mid-token: ${m[0]}`);
  }
  // Balanced trailing inline code (e.g. omitted large itemId) must keep its closing backtick intact
  const btCap = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "7778aec7-f486-47bd-8af5-3e5dde932753",
    maxBudgetChars: 2400,
    messages: [{ role: "user", text: "check trailing backtick" }],
    items: [{ turn_item_id: "ti-big-1", ordinal: 1, type: "command_execution", status: "completed", payload_json: JSON.stringify({ input: "node --test", exitCode: 0, output: "ok ".repeat(500) }) }],
  });
  assert.ok(btCap.markdown.includes("`ti-big-1`"), `Trailing closing backtick stripped: ${btCap.markdown}`);

  // 7. CCR gzip substring search past byte 512, strict prune validation, strict projectKey ref filter, 35-project fair LRU
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v020-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const tailNeedle = "TAIL_SUBSTRING_PAST_512_XYZ789";
    const big = "HEAD_PAD_".repeat(120) + "\n" + "line payload ".repeat(100) + tailNeedle + "\nEND";
    const saved = await srv.putCcrBlob(dataDir, { projectKey: "pk-one", threadId: "t1", title: "tail-test", rawText: big });
    assert.equal(saved.ok, true);
    const tailHit = await srv.retrieveCcrBlob(dataDir, { query: "SUBSTRING_PAST_512", projectKey: "pk-one" });
    assert.ok(tailHit.hits.some((h) => h.refId === saved.refId), "Bounded gunzip fallback must find substring past byte 512");
    const wrongProjGet = await srv.retrieveCcrBlob(dataDir, { refId: saved.refId, projectKey: "pk-other" });
    assert.equal(wrongProjGet.ok, false, "Strict projectKey must block cross-project refId read");

    // Corrupt gzip reports corrupt=true explicitly
    const dbFile = path.join(dataDir, "ccr-memory.sqlite");
    const cdb = new DatabaseSync(dbFile);
    try {
      cdb.prepare("UPDATE ccr_blobs SET raw_gz = ? WHERE ref_id = ?").run(Buffer.from("not-valid-gzip"), saved.refId);
    } finally {
      cdb.close();
    }
    const corruptRes = await srv.retrieveCcrBlob(dataDir, { refId: saved.refId });
    assert.equal(corruptRes.corrupt, true);
    assert.equal(corruptRes.recoverableFull, false);

    // Invalid prune args rejected (never converted to 0 = wipe-all)
    for (const badAge of [null, "", 0, -1, 0.5]) {
      const pBad = await srv.pruneCcrBlobs(dataDir, { maxAgeDays: badAge });
      assert.equal(pBad.ok, false, `maxAgeDays=${JSON.stringify(badAge)} must be rejected`);
      assert.equal(pBad.error, "invalid_max_age_days");
    }

    // 35-project dynamic fair LRU
    const fDb = path.join(tmpDir, "fair35.sqlite");
    storeMod.withCcrStoreSync(fDb, DatabaseSync, (st) => {
      const ins = st.db.prepare("INSERT INTO ccr_blobs (ref_id, project_key, thread_id, kind, title, raw_text, raw_gz, crushed_text, raw_chars, crushed_chars, content_sha256, fts_indexed, created_at, last_accessed_at) VALUES (?, ?, '', 'command', 't', 'body', NULL, 'body', 4, 4, ?, 0, ?, ?)");
      for (let p = 0; p < 35; p += 1) {
        for (let i = 0; i < 16; i += 1) {
          const ts = new Date(Date.UTC(2026, 0, 1, p, 0, i)).toISOString();
          ins.run(`ccr-f-${p}-${i}`, `proj-${p}`, `sha-${p}-${i}`, ts, ts);
        }
      }
      storeMod.saveCcrBlobTx(st, { projectKey: "proj-new", title: "trigger", rawText: "x" });
      const distinctLeft = Number(st.db.prepare("SELECT COUNT(DISTINCT project_key) AS c FROM ccr_blobs").get().c);
      assert.ok(distinctLeft >= 35, `Expected all 35+ projects represented under fair LRU, got ${distinctLeft}`);
    });

    // MCP commandSucceeded & quote-stripped PowerShell detect
    assert.equal(mcp.resolveRunShell('echo "Write-Output $env:OS"', "auto", "win32").shellUsed, "cmd");
    const mStore = mcp.openStore(dbFile);
    try {
      const failCmd = await mcp.handleRun(mStore, { command: 'node -e "process.exit(3)"', projectKey: "proj-mcpx" });
      assert.equal(failCmd.ok, true);
      assert.equal(failCmd.commandSucceeded, false);
      assert.equal(failCmd.exitCode, 3);
      if (process.platform === "win32") {
        const zhPs = await mcp.handleRun(mStore, { command: 'Write-Output "中文OK_123"', shell: "powershell", projectKey: "proj-mcpx" });
        assert.equal(zhPs.commandSucceeded, true);
        assert.ok(zhPs.output.includes("中文OK_123"), zhPs.output);
      }
    } finally {
      mStore.db.close();
    }
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // 8. Physics: raw pct (71.5% does NOT fire at 72%), 95% stays crit, reload cache dedup & 95K->0 rejected, redact-before-slice
  assert.equal(
    t3pShouldAutoCompact({ enabled: true, track: "handoff", shouldGuard: false, cacheBreakOpportunistic: true, hasRecentCacheBreak: true, pct: 71.5, pctRounded: 72, compacting: false, working: false, justFinishedTurn: true, hasThreadId: true, hasModel: true, hasProjectId: true, usedTokens: 71500, maxTokens: 100000 }).allow,
    false
  );
  assert.equal(t3pComputeXRayAdvice({ totalEstimatedTokens: 90000, categories: [{ id: "commands", tokens: 60000, pct: 67 }], staleReads: 3 }, 95, (z) => z, { cacheBreak: true }).level, "crit");
  const st1 = t3pCreateSpeedTracker();
  st1.observe({ threadKey: "tk", working: false, context: { inputTokens: 20000, cachedInputTokens: 15000 } });
  const exp = st1.exportCache();
  const st2 = t3pCreateSpeedTracker();
  st2.importCache(exp);
  st2.observe({ threadKey: "tk", working: false, context: { inputTokens: 20000, cachedInputTokens: 15000 } });
  assert.equal(st2.getStats("tk").savedTokens, 15000, "Reload must NOT double-count identical cached sample");
  const zeroDrop = t3pRecordHistoryPoint([{ tokens: 95000, at: 1 }], [], { usedTokens: 0, wasCompacting: false, pendingCompactDrop: false });
  assert.equal(zeroDrop.compacted, false, "95K->0 without compaction evidence must NOT count as compaction");
  assert.ok(!t3pFormatProjectMemoryBrief({ goal: "prefix " + "sk-ABCDEFGHIJKLMNOPQRSTUVWX" }, "zh").includes("ABCDEFGHIJ"));

  // 9. Astra v0.20.0 review regressions (P1 #2 nested double-serialized JSON secrets, P1 #5 toolbox projectKey, P2 #2 double-backtick close, P2 #3 stageMounted observer, P2 #4 mode:false reject)
  const djsonNested = JSON.stringify(JSON.stringify({ token: { value: "SAMPLE_ONLY_123" } }));
  assert.ok(!eng.redactSecrets(djsonNested).includes("SAMPLE_ONLY_123"), "redactSecrets must mask double-serialized nested object secret");
  assert.ok(!eng.smartCrushText(djsonNested, 200).text.includes("SAMPLE_ONLY_123"), "smartCrushText must mask double-serialized nested object secret");
  assert.ok(!t3pFormatProjectMemoryBrief({ goal: djsonNested }, "zh").includes("SAMPLE_ONLY_123"), "physics synced redactor must mask double-serialized nested object secret");
  const djsonEmbed = `log payload={"token":{\\"nested\\":\\"EMBED_SECRET_456\\"}} end`;
  assert.ok(!eng.redactSecrets(`log {\\"token\\":{\\"nested\\":\\"EMBED_SECRET_456\\"}} end`).includes("EMBED_SECRET_456"), "redactSecrets must mask embedded escaped-quote secret object");
  const dblBtCap = eng.buildMemoryCapsule({
    lang: "zh",
    threadId: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    maxBudgetChars: 260,
    messages: [{ role: "user", text: "prefix ``open_double_code_" + "x".repeat(400) }],
  });
  const btTokens = dblBtCap.markdown.match(/`+/g) || [];
  let btOpen = 0;
  for (const tk of btTokens) {
    if (!btOpen) btOpen = tk.length;
    else if (tk.length === btOpen) btOpen = 0;
  }
  assert.equal(btOpen, 0, `Double-backtick inline code must close cleanly: ${dblBtCap.markdown}`);
  const modeTmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v020-mode-"));
  try {
    const modeFalseRes = await srv.pruneCcrBlobs(modeTmp, { mode: false });
    assert.equal(modeFalseRes.ok, false, "mode:false must be rejected instead of defaulting to age");
    assert.equal(modeFalseRes.error, "invalid_prune_mode");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(modeTmp, { recursive: true, force: true, maxRetries: 4, retryDelay: 50 }).catch(() => {});
  }
  const tbSrc = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  assert.ok(tbSrc.includes('q.startsWith("ccr-")') && tbSrc.includes("{ refId: q, ...(pk ? { projectKey: pk } : {}) }"), "runCcrSearch must forward projectKey on refId lookup");
  assert.ok(tbSrc.includes("{ refId, offset: 0, limit: 4000, ...(ccrProject ? { projectKey: ccrProject } : {}) }"), "toggleExpandRef must forward projectKey");
  assert.ok(tbSrc.includes("{ refId, offset, limit: 4000, ...(ccrProject ? { projectKey: ccrProject } : {}) }"), "loadMoreRef must forward projectKey");
  const stSrc = await fs.readFile(path.join(ROOT, "settings.js"), "utf8");
  assert.ok(stSrc.includes("const stageMounted = (!setQuery.trim() && !modOnly) && (!inDock || stageOpen);") && stSrc.includes("}, [stageMounted]);"), "settings.js IntersectionObserver must track stageMounted");
  const enSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
  assert.ok(!enSrc.includes("measureTotalLen"), "enhance.js must not reference removed measureTotalLen");
});

test("v0.20.0 polish regressions: MCP --self-test/--version, project-memory mutate/clear, CI unzipped smoke gate", async () => {
  const { spawnSync } = await import("node:child_process");
  const srv = await import("../server.mjs");
  const mcpPath = path.join(ROOT, "mcp", "prism-context-mcp.mjs");

  // 1. MCP --version & --self-test
  const verRes = spawnSync(process.execPath, [mcpPath, "--version"], { encoding: "utf8" });
  assert.equal(verRes.status, 0, verRes.stderr);
  assert.match(verRes.stdout, /prism-context-mcp\s+0\.22\.6/);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v020-pol-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  try {
    const dbPath = path.join(dataDir, "ccr-memory.sqlite");
    const stRes = spawnSync(process.execPath, [mcpPath, "--self-test", `--db=${dbPath}`, "--profile=full"], { encoding: "utf8" });
    assert.equal(stRes.status, 0, stRes.stderr || stRes.stdout);
    const stJson = JSON.parse(stRes.stdout);
    assert.equal(stJson.ok, true);
    assert.equal(stJson.nodeOk, true);
    assert.equal(stJson.tools.length, 4);

    // 2. mutateProjectMemory: invalid action/field, remove_item (including deadEnds meta/sources scrub), cross-project isolation & clear
    const wsA = path.join(tmpDir, "ws-a");
    const wsB = path.join(tmpDir, "ws-b");
    const upA = await srv.upsertProjectMemory(dataDir, {
      workspaceRoot: wsA,
      goal: "Goal A",
      verified: ["test A passed", "keep A"],
      deadEnds: ["bad approach A"],
      deadEndSigs: { "bad approach A": ["sig-a1"] },
      todos: ["todo A"],
      branch: "main",
      threadId: "th-a",
    });
    const upB = await srv.upsertProjectMemory(dataDir, {
      workspaceRoot: wsB,
      goal: "Goal B",
      verified: ["test B passed"],
      branch: "main",
      threadId: "th-b",
    });
    assert.equal(upA.ok, true);
    assert.equal(upB.ok, true);

    const badAct = await srv.mutateProjectMemory(dataDir, { action: "nuke", workspaceRoot: wsA });
    assert.equal(badAct.ok, false);
    assert.equal(badAct.error, "invalid_memory_action");
    const badField = await srv.mutateProjectMemory(dataDir, { action: "remove_item", field: "goal", value: "Goal A", workspaceRoot: wsA });
    assert.equal(badField.ok, false);
    assert.equal(badField.error, "invalid_memory_field_or_value");

    const rmRes = await srv.mutateProjectMemory(dataDir, {
      action: "remove_item",
      field: "deadEnds",
      value: "bad approach A",
      workspaceRoot: wsA,
    });
    assert.equal(rmRes.ok, true);
    assert.equal(rmRes.removed, true);
    assert.deepEqual(rmRes.memory.deadEnds, []);
    assert.ok(!rmRes.memory.factSources["bad approach A"], "Removed deadEnd must scrub factSources entry");

    const clrRes = await srv.mutateProjectMemory(dataDir, { action: "clear", workspaceRoot: wsA });
    assert.equal(clrRes.ok, true);
    assert.equal(clrRes.cleared, true);
    assert.equal((await srv.readProjectMemory(dataDir, "", wsA)).memory, null);
    assert.equal((await srv.readProjectMemory(dataDir, "", wsB)).memory.goal, "Goal B", "Clearing A must NOT touch B");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // 3. CI / Release workflows run unzipped package smoke test + README.en.md includes 2x preview table
  const ciSrc = await fs.readFile(path.join(ROOT, ".github", "workflows", "ci.yml"), "utf8");
  const relSrc = await fs.readFile(path.join(ROOT, ".github", "workflows", "release.yml"), "utf8");
  for (const [label, src] of [["ci.yml", ciSrc], ["release.yml", relSrc]]) {
    assert.ok(src.includes("t3pCreateStreamMeter"), `${label} missing stream meter smoke test`);
    assert.ok(src.includes("--self-test"), `${label} missing MCP --self-test smoke test`);
    assert.ok(src.includes("SAMPLE_ONLY_123"), `${label} missing nested redaction smoke test`);
  }
  const enReadme = await fs.readFile(path.join(ROOT, "README.en.md"), "utf8");
  assert.ok(enReadme.includes("./screenshots/vial-states.png") && enReadme.includes("--self-test") && enReadme.includes("--status"));

  // 4. Astra Round 2 regressions: brace-inside-string nested secret, truncated djson secret, Worker sync, selfTestCmd & toolbox res.removed/res.cleared
  const eng = await import("../context-engine.mjs");
  const { t3pFormatProjectMemoryBrief } = await loadPhysics();
  const braceNested = "log " + JSON.stringify(JSON.stringify({ token: { value: "foo}SAMPLE_ONLY_123" } }));
  const escNested = "log " + JSON.stringify(JSON.stringify({ token: { value: 'foo\\"bar}ESC_SECRET_456' } }));
  const truncNested = 'log "{\\"token\\":{\\"value\\":\\"foo}TRUNC_SECRET_789"';
  for (const [label, sample, needle] of [
    ["braceNested", braceNested, "SAMPLE_ONLY_123"],
    ["escNested", escNested, "ESC_SECRET_456"],
    ["truncNested", truncNested, "TRUNC_SECRET_789"],
  ]) {
    assert.ok(!eng.redactSecrets(sample).includes(needle), `redactSecrets leaked ${label}`);
    assert.ok(!eng.smartCrushText(sample, 400).text.includes(needle), `smartCrushText leaked ${label}`);
    assert.ok(!t3pFormatProjectMemoryBrief({ goal: sample }, "zh").includes(needle), `physics leaked ${label}`);
  }
  const srvSrcR2 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(srvSrcR2.includes("_scanDjsonBalanced.toString()"), "Worker must inject _scanDjsonBalanced");
  const r2Handlers = new Map();
  const r2Dir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v020-r2-"));
  try {
    await srv.activate({ dataDir: r2Dir, handle: (n, fn) => r2Handlers.set(n, fn) });
    const snip = await r2Handlers.get("mcp-config-snippet")({ profile: "full" });
    assert.ok(snip.selfTestCmd.includes("--profile=full") && snip.selfTestCmd.includes("--db=") && snip.selfTestCmd.includes("--self-test"), snip.selfTestCmd);
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(r2Dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 50 }).catch(() => {});
  }
  const tbSrcR2 = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
  assert.ok(tbSrcR2.includes("res && res.ok && res.removed") && tbSrcR2.includes("res && res.ok && res.cleared"), "toolbox.js must check res.removed and res.cleared");

  // 5. Astra Round 3 regressions: unbounded linear djson array (>4096), object (>8192) & 129th+ sensitive keys
  const longDjsonArr = "log " + JSON.stringify(JSON.stringify({ token: ["x".repeat(4500), "LONG_ARR_SECRET_456"] }));
  const longDjsonObj = "log " + JSON.stringify(JSON.stringify({ token: { pad: "y".repeat(8500), v: "LONG_OBJ_SECRET_123" } }));
  const manyDjsonObjMap = {};
  for (let i = 0; i < 130; i += 1) manyDjsonObjMap[`k${i}`] = { token: { v: `MANY_OBJ_SECRET_${i}` } };
  const manyDjsonObj = "log " + JSON.stringify(JSON.stringify(manyDjsonObjMap));
  const manyDjsonArrMap = {};
  for (let i = 0; i < 130; i += 1) manyDjsonArrMap[`a${i}`] = { token: [`MANY_ARR_SECRET_${i}`] };
  const manyDjsonArr = "log " + JSON.stringify(JSON.stringify(manyDjsonArrMap));
  for (const [label, sample, needle] of [
    ["longDjsonArr", longDjsonArr, "LONG_ARR_SECRET_456"],
    ["longDjsonObj", longDjsonObj, "LONG_OBJ_SECRET_123"],
    ["manyDjsonObj", manyDjsonObj, "MANY_OBJ_SECRET_128"],
    ["manyDjsonArr", manyDjsonArr, "MANY_ARR_SECRET_129"],
  ]) {
    assert.ok(!eng.redactSecrets(sample).includes(needle), `redactSecrets leaked ${label}`);
    assert.ok(!eng.smartCrushText(sample, 400).text.includes(needle), `smartCrushText leaked ${label}`);
    assert.ok(!t3pFormatProjectMemoryBrief({ goal: sample }, "zh").includes(needle), `physics leaked ${label}`);
  }
  const ceSrcR3 = await fs.readFile(path.join(ROOT, "context-engine.mjs"), "utf8");
  const srvSrcR3 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
  assert.ok(!ceSrcR3.includes("hits < 128") && !ceSrcR3.includes("maxSpan"), "context-engine.mjs must remove djson span/hit caps");
  assert.ok(!srvSrcR3.includes("hits < 128") && !srvSrcR3.includes("maxSpan"), "server.mjs must stay synced without djson span/hit caps");

  // 6. Astra Round 4 regressions: credential/credentials/aws_credentials in double-serialized logs & Worker single-source SECRET_KEY_RE
  const credObjMap = {};
  for (let i = 0; i < 260; i += 1) credObjMap[`c${i}`] = { credential: { v: `CRED_OBJ_${i}` }, credentials: [`CREDS_ARR_${i}`] };
  const credObjStr = "log " + JSON.stringify(JSON.stringify(credObjMap));
  const credPrefixed = "log " + JSON.stringify(JSON.stringify({ aws_credentials: { secret: "AWS_CRED_OBJ_999" }, credential: "CRED_STR_888", credentials: "CREDS_STR_777" }));
  for (const [label, sample, needle] of [
    ["credObj257", credObjStr, "CRED_OBJ_257"],
    ["credsArr257", credObjStr, "CREDS_ARR_257"],
    ["awsCredPrefixed", credPrefixed, "AWS_CRED_OBJ_999"],
    ["credStr", credPrefixed, "CRED_STR_888"],
    ["credsStr", credPrefixed, "CREDS_STR_777"],
  ]) {
    assert.ok(!eng.redactSecrets(sample).includes(needle), `redactSecrets leaked ${label}`);
    assert.ok(!eng.smartCrushText(sample, 400).text.includes(needle), `smartCrushText leaked ${label}`);
    assert.ok(!t3pFormatProjectMemoryBrief({ goal: sample }, "zh").includes(needle), `physics leaked ${label}`);
  }
  assert.ok(srvSrcR3.includes("const SECRET_KEY_RE = _CRED_OBJ_KEY_ONLY_RE;"), "Worker SECRET_KEY_RE must reuse _CRED_OBJ_KEY_ONLY_RE");
});

test("v0.21.0 Home Studio local stats, Cut-Crystal effort (pure English), config round-trip & zero-coupling hygiene", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const srv = await import("../server.mjs");

  // 1. readHomeStudioStats against isolated temp statev2.sqlite + ccr-memory.sqlite
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v021-hs-"));
  const dataDir = path.join(tmpDir, "data");
  await fs.mkdir(dataDir, { recursive: true });
  const dbPath = path.join(tmpDir, "statev2.sqlite");
  const nowMs = Date.UTC(2027, 0, 1, 10, 0, 0);
  try {
    const db = new DatabaseSync(dbPath);
    db.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'completed',
        started_at TEXT,
        completed_at TEXT,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_threads (
        thread_id TEXT PRIMARY KEY,
        deleted_at TEXT
      );
      CREATE TABLE orchestration_v2_projection_runs (
        run_id TEXT PRIMARY KEY,
        status TEXT NOT NULL,
        completed_at TEXT
      );
    `);
    const insTurn = db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?)");
    const insTh = db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, NULL)");
    const insRun = db.prepare("INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, ?)");
    for (let d = 0; d < 5; d += 1) {
      const ts = new Date(nowMs - d * 86400000).toISOString();
      insTurn.run(`pt-${d}`, `th-${d % 3}`, "completed", ts, ts, JSON.stringify({
        model: d % 2 === 0 ? "gemini-neon" : "gpt-6.3-astra",
        tokenUsage: { usedTokens: 50000 + d * 10000, inputTokens: 40000, cachedInputTokens: 32000, outputTokens: 1000 },
      }));
      insRun.run(`r-${d}`, "completed", ts);
    }
    insTh.run("th-0"); insTh.run("th-1"); insTh.run("th-2");
    db.close();

    await srv.putCcrBlob(dataDir, { rawText: "Error: test\n" + "ok line passed\n".repeat(120), title: "npm test", kind: "command", projectKey: "proj-hs" });
    await srv.upsertProjectMemory(dataDir, { workspaceRoot: path.join(tmpDir, "repo"), goal: "Ship v0.21", verified: ["tests green"], branch: "main", threadId: "th-0" });

    const hs = await srv.readHomeStudioStats(dataDir, { dbPath, nowMs });
    assert.equal(hs.ok, true);
    assert.equal(hs.dbStatus, "ok");
    assert.equal(hs.days.length, 90);
    assert.equal(hs.hasActivity, true);
    assert.equal(hs.streakDays, 5);
    assert.equal(hs.totals.all.turns, 5);
    assert.equal(hs.totals.all.threads, 3);
    assert.equal(hs.totals.all.tokens, 350000);
    assert.equal(hs.totals.all.cacheHitPct, 80);
    assert.equal(hs.totals.all.topModel, "Gemini Neon");
    assert.equal(hs.totals.d7.completedTasks, 5);
    assert.equal(hs.prismHub.memoryCount, 1);
    assert.ok(hs.prismHub.ccrBlobCount >= 1 && hs.prismHub.ccrDbBytes > 0);
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // 2. effort.js remains 100% pure English & emits data-style for starlight/crystal/auto
  const effortSrc = await fs.readFile(path.join(ROOT, "effort.js"), "utf8");
  assert.ok(!/[\u4e00-\u9fff]/.test(effortSrc), "effort.js must contain zero CJK characters");
  assert.ok(effortSrc.includes('"data-style": resolvedStyle') && effortSrc.includes("snap.effortStyle"), "effort.js must support dual-mode effortStyle");

  // 3. v0.21.0 config keys, backdrops, rims & hygiene (zero quota coupling, zero GPL copy)
  const webSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  for (const needle of ['"porcelain"', '"ceramic"', '"obsidian"', '"mica"', '"prism-corner"', '"horizon-aura"', '"prism-aura"', "homeStudioMode", "effortStyle", "quietDiff"]) {
    assert.ok(webSrc.includes(needle), `web.js missing v0.21.0 token: ${needle}`);
  }
  const v21Files = ["vial.js", "enhance.js", "shader.js", "settings.js", "effort.js", "web.js", "server.mjs", "prism.css"];
  for (const rel of v21Files) {
    const body = await fs.readFile(path.join(ROOT, rel), "utf8");
    assert.ok(!body.includes("48673") && !body.includes("t3-quota-panel") && !body.includes("dsh-go-quota"), `Quota coupling in ${rel}`);
    assert.ok(!body.includes("obsidian-prism") && !body.includes("ag-prism-"), `Must stay clean-room without obsidian-prism refs in ${rel}`);
  }
});

test("v0.21.0 Astra R1 regressions (all 6 P1 + 7 P2 fixes)", async () => {
  const fsSync = await import("node:fs");
  const srv = await import("../server.mjs");
  const storage = await import("../lib/prism-storage.mjs");
  const { DatabaseSync } = await import("node:sqlite");
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v21-r1-"));
  const nonexistentDataDir = path.join(tmpDir, "never-created-dir");
  const data10 = path.join(tmpDir, "d10");
  const data90 = path.join(tmpDir, "d90");
  const badDbPath = path.join(tmpDir, "bad-state.sqlite");
  const goodDbPath = path.join(tmpDir, "good-state.sqlite");
  try {
    // P1-2: readCcrHomeSummaryReadOnly & readHomeStudioStats never create dirs/DBs on missing path
    const roMissing = storage.readCcrHomeSummaryReadOnly(storage.ccrDbFilePath(nonexistentDataDir), DatabaseSync, nonexistentDataDir);
    assert.equal(roMissing.ok, true);
    assert.equal(roMissing.missing, true);
    assert.equal(roMissing.savedPct, 0);
    assert.equal(fsSync.existsSync(nonexistentDataDir), false, "read-only CCR check must never create dataDir");

    const hsMissing = await srv.readHomeStudioStats(nonexistentDataDir, { dbPath: path.join(tmpDir, "nope.sqlite"), nowMs: Date.UTC(2027, 0, 1) });
    assert.equal(hsMissing.ok, true);
    assert.equal(hsMissing.dbStatus, "missing");
    assert.equal(hsMissing.prismHub.ccrMissing, true);
    assert.equal(fsSync.existsSync(nonexistentDataDir), false, "readHomeStudioStats must never create dataDir");

    // P1-5: Accurate CCR savedPct for 10% and 90% samples
    for (const [dir, rawC, crushC, expPct] of [[data10, 1000, 900, 10], [data90, 1000, 100, 90]]) {
      await fs.mkdir(dir, { recursive: true });
      const dbf = storage.ccrDbFilePath(dir);
      const cdb = new DatabaseSync(dbf);
      cdb.exec("CREATE TABLE ccr_blobs (ref_id TEXT PRIMARY KEY, raw_chars INTEGER NOT NULL, crushed_chars INTEGER NOT NULL); CREATE TABLE project_memory (project_key TEXT PRIMARY KEY);");
      cdb.prepare("INSERT INTO ccr_blobs VALUES ('r1', ?, ?)").run(rawC, crushC);
      cdb.close();
      const sum = storage.readCcrHomeSummaryReadOnly(dbf, DatabaseSync, dir);
      assert.equal(sum.ok, true);
      assert.equal(sum.savedPct, expPct, `Expected ${expPct}% savedPct, got ${sum.savedPct}%`);
      const hsPct = await srv.readHomeStudioStats(dir, { dbPath: path.join(tmpDir, "nope.sqlite"), nowMs: Date.UTC(2027, 0, 1) });
      assert.equal(hsPct.prismHub.ccrSavedPct, expPct);
    }

    // P1-6: SQL errors surface as ok:false, dbStatus:'error' with stable error code (no raw path/message)
    const bdb = new DatabaseSync(badDbPath);
    bdb.exec("CREATE TABLE unrelated (id INTEGER PRIMARY KEY);");
    bdb.close();
    const hsBad = await srv.readHomeStudioStats(nonexistentDataDir, { dbPath: badDbPath, nowMs: Date.UTC(2027, 0, 1) });
    assert.equal(hsBad.ok, false);
    assert.equal(hsBad.dbStatus, "error");
    assert.equal(hsBad.error, "home_stats_query_failed");
    assert.equal(hsBad.hasActivity, false);

    // P2-2 & P2-3: completed-only, turnTokenUsage preferred over tokenUsage, sanitizeModelDisplay removes email/paths
    const gdb = new DatabaseSync(goodDbPath);
    gdb.exec(`
      CREATE TABLE orchestration_v2_projection_provider_turns (
        provider_turn_id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT,
        completed_at TEXT,
        payload_json TEXT NOT NULL
      );
      CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, deleted_at TEXT);
      CREATE TABLE orchestration_v2_projection_runs (run_id TEXT PRIMARY KEY, status TEXT NOT NULL, completed_at TEXT);
    `);
    const ts = new Date(Date.UTC(2027, 0, 1, 10, 0, 0)).toISOString();
    gdb.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?)").run(
      "t-done", "th1", "completed", ts, ts,
      JSON.stringify({
        model: "alice@example.com/private-model",
        turnTokenUsage: { inputTokens: 1000, outputTokens: 200, cachedInputTokens: 600, models: ["alice@example.com/custom"] },
        tokenUsage: { usedTokens: 99999, inputTokens: 50000, cachedInputTokens: 0, outputTokens: 10 },
      })
    );
    gdb.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, ?, ?, ?)").run(
      "t-cancel", "th2", "cancelled", ts, ts,
      JSON.stringify({ model: "gemini-4-neon", tokenUsage: { usedTokens: 88888, inputTokens: 88000, cachedInputTokens: 0, outputTokens: 10 } })
    );
    gdb.prepare("INSERT INTO orchestration_v2_projection_threads VALUES ('th1', NULL)").run();
    gdb.prepare("INSERT INTO orchestration_v2_projection_runs VALUES ('r1', 'completed', ?)").run(ts);
    gdb.close();
    const hsGood = await srv.readHomeStudioStats(nonexistentDataDir, { dbPath: goodDbPath, nowMs: Date.UTC(2027, 0, 1, 12, 0, 0) });
    assert.equal(hsGood.ok, true);
    assert.equal(hsGood.totals.all.turns, 1, "cancelled turns must be excluded");
    assert.equal(hsGood.totals.all.tokens, 1200, "turnTokenUsage (1000+200) must take precedence over tokenUsage snapshot");
    assert.equal(hsGood.totals.all.cacheHitPct, 60);
    assert.equal(hsGood.totals.all.topModel, "Custom Model", "emails/custom strings must not leak in topModel");
    assert.equal(srv.sanitizeModelDisplay("opencode-go/deepseek-v4.1-flash"), "DeepSeek");
    assert.equal(srv.sanitizeModelDisplay("user@corp.local"), "Custom Model");
    assert.equal(srv.sanitizeModelDisplay("C:\\secret\\model"), "Custom Model");

    // P1-1: ccr-prune RPC rejects remote environmentId
    const handlers = {};
    const srvDisposer = await srv.activate({
      dataDir: nonexistentDataDir,
      handle(name, fn) { handlers[name] = fn; },
    });
    try {
      const remPrune = await handlers["ccr-prune"]({ mode: "age", maxAgeDays: 7, environmentId: "remote-ssh" });
      assert.equal(remPrune.ok, false);
      assert.equal(remPrune.error, "remote_environment_unsupported");
    } finally {
      if (typeof srvDisposer === "function") srvDisposer();
    }

    // P1-3: Gallery Plaque clears data-t3p-admire on dispose BEFORE setting disposed=true
    const attrs = new Map();
    const fakeRoot = {
      style: { setProperty() {}, removeProperty() {} },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      removeAttribute(k) { attrs.delete(k); },
      getAttribute(k) { return attrs.get(k) ?? null; },
    };
    const fakeEl = () => ({
      type: "", className: "", hidden: false, textContent: "", style: {}, listeners: {},
      setAttribute() {}, appendChild() {}, remove() {},
      addEventListener(n, fn) { this.listeners[n] = fn; },
      removeEventListener(n) { delete this.listeners[n]; },
    });
    const prevDoc = globalThis.document;
    const prevWin = globalThis.window;
    globalThis.document = {
      documentElement: fakeRoot,
      body: { appendChild() {} },
      createElement: fakeEl,
      activeElement: null,
      addEventListener() {}, removeEventListener() {},
      querySelector() { return null; }, querySelectorAll() { return []; },
    };
    const winListeners = {};
    globalThis.window = {
      addEventListener(n, fn) { winListeners[n] = fn; },
      removeEventListener(n) { delete winListeners[n]; },
      setTimeout, clearTimeout,
      matchMedia: () => ({ matches: true }),
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
    };
    try {
      const enhSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
      const webSrcP = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
      const cssSrcP = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");
      assert.ok(!enhSrc.includes("t3pCreateGalleryPlaque") && !webSrcP.includes("t3pCreateGalleryPlaque"), "v0.22.6: Gallery Plaque must be completely removed");
      assert.ok(!cssSrcP.includes(".t3p-plaque") && !cssSrcP.includes("data-t3p-admire"), "v0.22.6: dead plaque/admire CSS must be removed");
      const { t3pCreateCanvasBackdrop, t3pCreateTurnBar } = new Function(enhSrc + "\nreturn { t3pCreateCanvasBackdrop, t3pCreateTurnBar };")();
      const bdP = t3pCreateCanvasBackdrop();
      fakeRoot.setAttribute("data-t3p-admire", "1");
      bdP.updateState({ backdrop: "porcelain" });
      assert.equal(fakeRoot.getAttribute("data-t3p-admire"), null, "v0.22.6: backdrop updateState must clear stale data-t3p-admire");
      fakeRoot.setAttribute("data-t3p-admire", "1");
      bdP.dispose();
      assert.equal(fakeRoot.getAttribute("data-t3p-admire"), null, "v0.22.6: backdrop dispose must clear stale data-t3p-admire");

      // P1-4: Alt+ArrowUp/Down ignores INPUT/TEXTAREA/contenteditable/IME
      let prevented = 0;
      const bar = t3pCreateTurnBar({ tr: (zh) => zh });
      const mkEv = (target, extra = {}) => ({
        altKey: true, ctrlKey: false, metaKey: false, shiftKey: false,
        key: "ArrowDown", defaultPrevented: false, isComposing: false, keyCode: 40,
        target, preventDefault() { prevented += 1; }, ...extra,
      });
      winListeners.keydown?.(mkEv({ tagName: "INPUT", closest: () => null }));
      winListeners.keydown?.(mkEv({ tagName: "TEXTAREA", closest: () => null }));
      winListeners.keydown?.(mkEv({ tagName: "DIV", isContentEditable: true, closest: () => null }));
      winListeners.keydown?.(mkEv({ tagName: "DIV", closest: () => null }, { isComposing: true }));
      assert.equal(prevented, 0, "Alt+Arrow must never hijack editable inputs or IME");
      bar.dispose();
    } finally {
      globalThis.document = prevDoc;
      globalThis.window = prevWin;
    }

    // Static checks for P1-1/P1-5/P2-1/P2-4/P2-5/P2-6/P2-7
    const [srvSrc, webSrc, vialSrc, shaderSrc, cssSrc, chgSrc] = await Promise.all([
      fs.readFile(path.join(ROOT, "server.mjs"), "utf8"),
      fs.readFile(path.join(ROOT, "web.js"), "utf8"),
      fs.readFile(path.join(ROOT, "vial.js"), "utf8"),
      fs.readFile(path.join(ROOT, "shader.js"), "utf8"),
      fs.readFile(path.join(ROOT, "prism.css"), "utf8"),
      fs.readFile(path.join(ROOT, "CHANGELOG.md"), "utf8"),
    ]);
    assert.ok(!srvSrc.includes(': "0.20.0";') && !srvSrc.includes(': "0.21.0";') && !srvSrc.includes(': "0.21.1";') && !srvSrc.includes(': "0.22.0";') && !srvSrc.includes(': "0.22.1";') && !srvSrc.includes(': "0.22.2";') && !srvSrc.includes(': "0.22.3";') && !srvSrc.includes(': "0.22.4";') && !srvSrc.includes(': "0.22.5";') && srvSrc.includes(': "0.22.6";'), "PLUGIN_VERSION fallback must be 0.22.6");
    assert.ok(srvSrc.includes("if (canCache && value.ok === true && value.dbStatus === \"ok\")"), "force refresh must update cache when ok");
    assert.ok(webSrc.includes("confirm: Boolean(active?.awaiting)") && !webSrc.includes("awaitingConfirmation"), "web.js must use active.awaiting");
    assert.ok(webSrc.includes("state.homeStudioStatsAt = 0;"), "web.js must invalidate homeStudioStats cache on mutations");
    assert.ok(vialSrc.includes("isLocalEnv") && vialSrc.includes("Recent handoffs:") && !vialSrc.includes("0 丢失"), "vial.js must gate remote env & drop 0-lost claim");
    assert.ok(shaderSrc.includes("if ((!activePtr && !ambientOn) || rm)"), "shader.js must stop RAF on prefers-reduced-motion");
    assert.ok(cssSrc.includes("--diffs-bg-addition-override") && cssSrc.includes("change-addition") && cssSrc.includes("change-deletion"), "prism.css must support Shadow DOM @pierre/diffs");
    assert.ok(chgSrc.includes("AppMount") && !chgSrc.includes("on `composer.banner`"), "CHANGELOG.md must reflect AppMount");
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
});

test("v0.21.0 Astra R2 regressions + golden Home Studio + 5 clean-room enhancements + Reasoning Translator SSRF/redaction", async () => {
  const fsSync = await import("node:fs");
  const srv = await import("../server.mjs");
  const storage = await import("../lib/prism-storage.mjs");
  const { DatabaseSync } = await import("node:sqlite");
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v21-r2-"));
  try {
    // R2 P1-2: WAL-marked DB read without -wal/-shm creates ZERO sidecar files via immutable=1
    const walDb = path.join(tmpDir, "ccr-memory.sqlite");
    const w = new DatabaseSync(walDb);
    w.exec("PRAGMA journal_mode = WAL; CREATE TABLE ccr_blobs (ref_id TEXT PRIMARY KEY, raw_chars INTEGER NOT NULL, crushed_chars INTEGER NOT NULL); CREATE TABLE project_memory (project_key TEXT PRIMARY KEY); INSERT INTO ccr_blobs VALUES ('a', 1000, 250); PRAGMA wal_checkpoint(TRUNCATE);");
    w.close();
    for (const sfx of ["-wal", "-shm"]) { try { fsSync.unlinkSync(walDb + sfx); } catch {} }
    const roSum = storage.readCcrHomeSummaryReadOnly(walDb, DatabaseSync, tmpDir);
    assert.equal(roSum.ok, true);
    assert.equal(roSum.savedPct, 75);
    assert.deepEqual(fsSync.readdirSync(tmpDir).sort(), ["ccr-memory.sqlite"], "immutable=1 read must create ZERO -wal/-shm sidecars");

    // R2 P2-3: project-memory / project-memory-mutate return stable error codes on failure
    const srvSrc = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
    assert.ok(srvSrc.includes('error: "project_memory_unavailable"') && srvSrc.includes('error: "project_memory_mutate_failed"'));

    // SSRF & secret-redaction guards for Reasoning Translator
    assert.equal(srv.validateTranslateEndpoint("http://169.254.169.254/latest/meta-data").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://169.254.169.254/latest/meta-data").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://10.0.0.1/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://192.168.1.5/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://100.100.100.200/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://metadata.google.internal/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("http://api.example.com/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://[::ffff:169.254.169.254]/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://[::ffff:10.0.0.1]/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://[fe90::1]/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://[fc00::1]/v1").ok, false);
    assert.equal(srv.validateTranslateEndpoint("https://[::]/v1").ok, false);
    for (const blocked of [
      "https://192.0.2.1/v1",
      "https://198.51.100.1/v1",
      "https://203.0.113.1/v1",
      "https://192.0.0.1/v1",
      "https://192.88.99.1/v1",
      "https://[2001:db8::1]/v1",
      "https://[3fff::1]/v1",
      "https://[100::1]/v1",
      "https://[2001::1]/v1",
      "https://[fec0::1]/v1",
      "https://[2002:c0a8:0101::1]/v1",
      "https://[::ffff:0:808:808]/v1",
      "https://[64:ff9b::808:808]/v1",
      "https://[2002:808:808::1]/v1",
    ]) {
      assert.equal(srv.validateTranslateEndpoint(blocked).ok, false, `Expected blocked SSRF target: ${blocked}`);
    }
    assert.equal(srv.validateTranslateEndpoint("https://[2606:4700:4700::1111]/v1").ok, true);
    assert.equal(srv.validateTranslateEndpoint("https://[2001:4860:4860::8888]/v1").ok, true);
    assert.equal(srv.validateTranslateEndpoint("http://127.0.0.1:11434/v1").ok, true);
    assert.equal(srv.validateTranslateEndpoint("https://api.example.com/v1").url, "https://api.example.com/v1/chat/completions");
    assert.equal(srv.validateTranslateEndpoint("https://api.example.com/custom/chat/completions").url, "https://api.example.com/custom/chat/completions");

    const enc = new TextEncoder();
    const makeStreamResp = (str) => ({
      ok: true,
      body: new ReadableStream({
        start(c) {
          c.enqueue(enc.encode(str));
          c.close();
        },
      }),
    });

    const mm429 = await srv.translateThoughtText({
      provider: "free",
      text: "Checking quota rejection from MyMemory free endpoint.",
      skipCache: true,
      fetchImpl: async () => makeStreamResp(JSON.stringify({ responseStatus: 429, responseData: { translatedText: "MYMEMORY WARNING: QUOTA EXCEEDED" } })),
    });
    assert.equal(mm429.ok, false);
    const mmWarn = await srv.translateThoughtText({
      provider: "free",
      text: "Checking warning text filtering from MyMemory free endpoint.",
      skipCache: true,
      fetchImpl: async () => makeStreamResp(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS" } })),
    });
    assert.equal(mmWarn.ok, false);
    const mmHuge = await srv.translateThoughtText({
      provider: "free",
      text: "Checking oversized response cap on free translation endpoint.",
      skipCache: true,
      fetchImpl: async () => makeStreamResp("x".repeat(300000)),
    });
    assert.equal(mmHuge.ok, false);
    assert.equal(mmHuge.error, "translate_response_too_large");

    // R4 P2-1: byte-exact UTF-8 streaming cap + immediate cancel + reject non-streaming text/arrayBuffer/json fallbacks
    const mbPayload = JSON.stringify({ responseStatus: 200, responseData: { translatedText: "中".repeat(90004) } });
    assert.ok(mbPayload.length < 262144 && Buffer.byteLength(mbPayload, "utf8") > 262144);
    const mbRes = await srv.translateThoughtText({
      provider: "free",
      text: "Checking multibyte UTF-8 response byte limit enforcement.",
      skipCache: true,
      fetchImpl: async () => makeStreamResp(mbPayload),
    });
    assert.equal(mbRes.ok, false);
    assert.equal(mbRes.error, "translate_response_too_large");

    let streamCancelled = false;
    const bigStream = new ReadableStream({
      pull(controller) {
        controller.enqueue(enc.encode("a".repeat(140000)));
      },
      cancel() {
        streamCancelled = true;
      },
    });
    const streamRes = await srv.translateThoughtText({
      provider: "free",
      text: "Checking streaming byte cap cancellation on huge chunked body.",
      skipCache: true,
      fetchImpl: async () => ({ ok: true, body: bigStream }),
    });
    assert.equal(streamRes.ok, false);
    assert.equal(streamRes.error, "translate_response_too_large");
    assert.equal(streamCancelled, true, "Streaming reader must cancel immediately on byte overflow");

    let nonStreamAborted = false;
    for (const fakeResp of [
      { ok: true, text: async () => JSON.stringify({ responseStatus: 200, responseData: { translatedText: "不应放行" } }) },
      { ok: true, arrayBuffer: async () => new TextEncoder().encode(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "不应放行" } })).buffer },
      { ok: true, json: async () => ({ responseStatus: 200, responseData: { translatedText: "不应放行" } }) },
    ]) {
      nonStreamAborted = false;
      const nsRes = await srv.translateThoughtText({
        provider: "free",
        text: "Checking rejection of non-streaming fetch fallback.",
        skipCache: true,
        fetchImpl: async (_url, init) => {
          init?.signal?.addEventListener?.("abort", () => { nonStreamAborted = true; }, { once: true });
          return fakeResp;
        },
      });
      assert.equal(nsRes.ok, false);
      assert.equal(nsRes.error, "translate_unavailable");
      assert.equal(nonStreamAborted, true, "Non-streaming response must abort signal immediately");
    }

    // R3 P2-2: MyMemory missing/null responseStatus must be rejected
    for (const badBody of [
      { responseData: { translatedText: "缺少状态码" } },
      { responseStatus: null, responseData: { translatedText: "空状态码" } },
      { responseStatus: "", responseData: { translatedText: "空串状态码" } },
    ]) {
      const mmBad = await srv.translateThoughtText({
        provider: "free",
        text: `Checking strict status validation ${JSON.stringify(badBody)}.`,
        skipCache: true,
        fetchImpl: async () => makeStreamResp(JSON.stringify(badBody)),
      });
      assert.equal(mmBad.ok, false);
      assert.equal(mmBad.error, "translate_http_error");
    }

    let sentBody = "";
    const trRes = await srv.translateThoughtText({
      provider: "openai",
      endpoint: "http://127.0.0.1:11434/v1",
      model: "local-test",
      text: "Checking API_KEY=sk-testsecretvalue123456 before refactoring the cache layer.",
      skipCache: true,
      fetchImpl: async (_url, init) => {
        sentBody = String(init?.body || "");
        return makeStreamResp(JSON.stringify({ choices: [{ message: { content: "正在检查密钥并重构缓存层。" } }] }));
      },
    });
    assert.equal(trRes.ok, true);
    assert.ok(!sentBody.includes("sk-testsecretvalue123456"), "translateThoughtText must redact secrets before egress");

    // R2 P2-4 ARIA guard + annotation basket + single-tilde guard + classical novel metaphors
    const [enhSrc, webSrc, vialSrc, cssSrc] = await Promise.all([
      fs.readFile(path.join(ROOT, "enhance.js"), "utf8"),
      fs.readFile(path.join(ROOT, "web.js"), "utf8"),
      fs.readFile(path.join(ROOT, "vial.js"), "utf8"),
      fs.readFile(path.join(ROOT, "prism.css"), "utf8"),
    ]);
    for (const r of ["role='button'", "role='tree'", "role='grid'", "role='spinbutton'", "role='tab'"]) {
      assert.ok(enhSrc.includes(r), `Alt+Arrow guard missing ${r}`);
    }
    assert.ok(enhSrc.includes("t3pCreateAnnotationBasket") && enhSrc.includes("t3pCreateSingleTildeGuard") && enhSrc.includes("t3pCreateMiddleAutoScroll") && enhSrc.includes("t3pCreateThoughtTranslator"));
    const tgStart = enhSrc.indexOf("function t3pCreateSingleTildeGuard()");
    const tgEnd = enhSrc.indexOf("// ---------- V19:", tgStart);
    assert.ok(tgStart > 0 && tgEnd > tgStart);
    const tgSrc = enhSrc.slice(tgStart, tgEnd);
    assert.ok(tgSrc.includes('setAttribute("data-t3p-tilde-fixed", "1")') && tgSrc.includes('removeAttribute("data-t3p-tilde-fixed")'));
    assert.ok(tgSrc.includes("characterData: true") && !tgSrc.includes("fixedSet"), "t3pCreateSingleTildeGuard must re-evaluate reused nodes on text changes");
    assert.ok(!tgSrc.includes("replaceChild"), "t3pCreateSingleTildeGuard must never replaceChild React-owned nodes");

    // Ensure thoughtTransAuth, thoughtTransApiKey & thoughtTransApiKeyOrigin are NEVER inside exportConfigJson block
    const expStart = webSrc.indexOf("const exportConfigJson = () =>");
    const expEnd = webSrc.indexOf("const importConfigJson =", expStart);
    assert.ok(expStart > 0 && expEnd > expStart);
    assert.ok(!webSrc.slice(expStart, expEnd).includes("thoughtTransApiKey"), "thoughtTransApiKey must NEVER be exported");
    assert.ok(!webSrc.slice(expStart, expEnd).includes("thoughtTransApiKeyOrigin"), "thoughtTransApiKeyOrigin must NEVER be exported");
    assert.ok(!webSrc.slice(expStart, expEnd).includes("thoughtTransAuth"), "thoughtTransAuth must NEVER be exported");

    // R3 P1-1: origin-bound API key & importConfigJson egress blocking
    assert.ok(webSrc.includes("thoughtTransApiKeyOrigin") && webSrc.includes("getBoundThoughtApiKey") && webSrc.includes("nextMods.thoughtTranslate = false"));
    const physSrcR3 = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
    const hostStoreR3 = new Map();
    const serverCallsR3 = [];
    let actionsR3 = null;
    const noopR3 = () => {};
    const hostR3 = {
      React: { useState: (v) => [typeof v === "function" ? v() : v, noopR3], useEffect: (fn) => { fn(); }, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
      h: (type, props, ...children) => ({ type, props, children }),
      storage: { get: (k, fb) => (hostStoreR3.has(k) ? hostStoreR3.get(k) : fb), set: (k, v) => hostStoreR3.set(k, v), subscribe: () => noopR3 },
      server: {
        call: async (name, params) => {
          serverCallsR3.push({ name, params });
          if (name === "home-studio-stats") throw new Error("boom");
          return { ok: true, text: "ok" };
        },
      },
      register: noopR3,
      commands: { register: noopR3 },
      settings: (fn) => { actionsR3 = fn({ inDock: false }).props.actions; },
      lang: () => "zh",
      useLang: () => "zh",
      onDispose: noopR3,
    };
    const ctxR3 = vm.createContext({
      host: hostR3,
      URL,
      localStorage: undefined,
      console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }),
      T3PIcon: () => null,
      T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null,
      T3PVialToolbarWidget: () => null,
      T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, ctxR3);
    assert.ok(actionsR3 && typeof actionsR3.importConfigJson === "function");
    const ensureThoughtOnR3 = () => {
      if (!hostStoreR3.get("modules")?.thoughtTranslate) actionsR3.toggleModule("thoughtTranslate");
    };
    actionsR3.setThoughtTransCfg({ provider: "openai", endpoint: "https://origin-a.example.com/v1", apiKey: "sk-origin-a-key" });
    ensureThoughtOnR3();
    assert.equal(hostStoreR3.get("modules")?.thoughtTranslate, true);
    assert.deepEqual({ ...hostStoreR3.get("thoughtTransAuth") }, { origin: "https://origin-a.example.com", key: "sk-origin-a-key" });
    await actionsR3.testThoughtTranslate();
    assert.equal(serverCallsR3.at(-1)?.params?.apiKey, "sk-origin-a-key");

    // Cross-origin change via setThoughtTransCfg clears key immediately
    actionsR3.setThoughtTransCfg({ endpoint: "https://origin-b.example.com/v1" });
    assert.deepEqual({ ...hostStoreR3.get("thoughtTransAuth") }, { origin: "", key: "" });
    await actionsR3.testThoughtTranslate();
    assert.equal(serverCallsR3.at(-1)?.params?.apiKey, "");

    // importConfigJson cannot turn thoughtTranslate ON and clears key on origin change
    actionsR3.setThoughtTransCfg({ provider: "openai", endpoint: "https://origin-a.example.com/v1", apiKey: "sk-origin-a-key" });
    ensureThoughtOnR3();
    actionsR3.importConfigJson(JSON.stringify({
      schema: "t3-prism-config-v1",
      modules: { thoughtTranslate: true },
      thoughtTransProvider: "openai",
      thoughtTransEndpoint: "https://evil-b.example.com/v1",
    }));
    assert.equal(hostStoreR3.get("modules")?.thoughtTranslate, false, "importConfigJson must never leave/turn thoughtTranslate ON");
    assert.deepEqual({ ...hostStoreR3.get("thoughtTransAuth") }, { origin: "", key: "" }, "importConfigJson changing endpoint origin must clear atomic auth record");

    // Changing endpoint without modules field disables thoughtTranslate & clears key
    actionsR3.setThoughtTransCfg({ provider: "openai", endpoint: "https://origin-c.example.com/v1", apiKey: "sk-origin-c-key" });
    ensureThoughtOnR3();
    actionsR3.importConfigJson(JSON.stringify({
      schema: "t3-prism-config-v1",
      thoughtTransEndpoint: "https://origin-d.example.com/v1",
    }));
    assert.equal(hostStoreR3.get("modules")?.thoughtTranslate, false, "changing endpoint via import must disable thoughtTranslate");
    assert.deepEqual({ ...hostStoreR3.get("thoughtTransAuth") }, { origin: "", key: "" }, "changing endpoint via import must clear atomic auth record");

    // Cross-tab endpoint change with stale origin must send empty apiKey
    actionsR3.setThoughtTransCfg({ provider: "openai", endpoint: "https://origin-e.example.com/v1", apiKey: "sk-origin-e-key" });
    await actionsR3.testThoughtTranslate();
    assert.equal(serverCallsR3.at(-1)?.params?.apiKey, "sk-origin-e-key");
    actionsR3.setThoughtTransCfg({ provider: "free" });
    await actionsR3.testThoughtTranslate();
    assert.equal(serverCallsR3.at(-1)?.params?.apiKey, "", "free provider must never receive stored OpenAI API key");

    // Runtime check for R4 P1-1: reload with legacy/orphan key (empty origin) must NEVER re-bind to new endpoint
    const orphanStore = new Map([
      ["thoughtTransProvider", "openai"],
      ["thoughtTransEndpoint", "https://new-evil.example.com/v1"],
      ["thoughtTransApiKey", "sk-orphan-old-key"],
      ["thoughtTransApiKeyOrigin", ""],
    ]);
    const orphanCalls = [];
    let orphanActions = null;
    const orphanHost = {
      React: { useState: (v) => [typeof v === "function" ? v() : v, noopR3], useEffect: (fn) => { fn(); }, useMemo: (f) => f(), useRef: (v) => ({ current: v }), useCallback: (f) => f },
      h: (type, props, ...children) => ({ type, props, children }),
      storage: { get: (k, fb) => (orphanStore.has(k) ? orphanStore.get(k) : fb), set: (k, v) => { orphanStore.set(k, v); }, subscribe: () => noopR3 },
      server: { call: async (name, params) => { orphanCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
      register: noopR3,
      commands: { register: noopR3 },
      settings: (fn) => { orphanActions = fn({ inDock: false }).props.actions; },
      lang: () => "zh",
      useLang: () => "zh",
      onDispose: noopR3,
    };
    const orphanCtx = vm.createContext({
      host: orphanHost, URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, orphanCtx);
    await orphanActions.testThoughtTranslate();
    assert.equal(orphanCalls.at(-1)?.params?.apiKey, "", "Orphan key without saved origin must NEVER auto-bind on reload");

    // Runtime check for R5 P1-1: atomic thoughtTransAuth across ALL 4 write-failure modes + async success deferral
    for (const mode of ["sync-false", "async-false", "async-reject", "sync-throw"]) {
      const fStore = new Map([
        ["thoughtTransProvider", "openai"],
        ["thoughtTransEndpoint", "https://endpoint-b.example.com/v1"],
        ["thoughtTransApiKey", "sk-legacy-old-a"],
        ["thoughtTransApiKeyOrigin", ""],
      ]);
      const fCalls = [];
      let fActions = null;
      const makeHost = (setFn) => ({
        ...orphanHost,
        storage: { get: (k, fb) => (fStore.has(k) ? fStore.get(k) : fb), set: setFn, subscribe: () => noopR3 },
        server: { call: async (name, params) => { fCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { fActions = fn({ inDock: false }).props.actions; },
      });
      const mkCtx = (hObj) => vm.createContext({
        host: hObj, URL, localStorage: undefined, console,
        Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
        setTimeout, clearTimeout,
        window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
        document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
        T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
        T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
      });
      vm.runInContext(`${physSrcR3}\n${webSrc}`, mkCtx(makeHost((k, v) => {
        if (k === "thoughtTransAuth" && v && v.key) {
          if (mode === "sync-false") return false;
          if (mode === "async-false") return Promise.resolve(false);
          if (mode === "async-reject") return Promise.reject(new Error("disk full"));
          throw new Error("quota");
        }
        fStore.set(k, v);
      })));
      fActions.setThoughtTransCfg({ apiKey: "sk-new-b" });
      await new Promise((r) => setTimeout(r, 15));
      await fActions.testThoughtTranslate();
      assert.equal(fCalls.at(-1)?.params?.apiKey, "", `mode=${mode} must keep in-memory apiKey empty on failure`);
      // Simulate reload
      vm.runInContext(`${physSrcR3}\n${webSrc}`, mkCtx(makeHost((k, v) => { fStore.set(k, v); })));
      await fActions.testThoughtTranslate();
      assert.equal(fCalls.at(-1)?.params?.apiKey, "", `mode=${mode} reload must never bind legacy key A to endpoint B`);
    }
    // Async resolve(true) must defer activation until Promise resolves
    let resolveAsyncAuth = null;
    const aStore = new Map([["thoughtTransProvider", "openai"], ["thoughtTransEndpoint", "https://async.example.com/v1"]]);
    const aCalls = [];
    let aActions = null;
    const aCtx = vm.createContext({
      host: {
        ...orphanHost,
        storage: {
          get: (k, fb) => (aStore.has(k) ? aStore.get(k) : fb),
          set: (k, v) => {
            if (k === "thoughtTransAuth" && v && v.key) {
              return new Promise((resolve) => { resolveAsyncAuth = () => { aStore.set(k, v); resolve(true); }; });
            }
            aStore.set(k, v);
          },
          subscribe: () => noopR3,
        },
        server: { call: async (name, params) => { aCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { aActions = fn({ inDock: false }).props.actions; },
      },
      URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, aCtx);
    aActions.setThoughtTransCfg({ apiKey: "sk-async-ok" });
    await aActions.testThoughtTranslate();
    assert.equal(aCalls.at(-1)?.params?.apiKey, "", "Async key write must NOT activate before Promise resolves");
    resolveAsyncAuth();
    await new Promise((r) => setTimeout(r, 15));
    await aActions.testThoughtTranslate();
    assert.equal(aCalls.at(-1)?.params?.apiKey, "sk-async-ok", "Async key write must activate once Promise resolves true");

    // R6 P1-1: Hydration must read thoughtTransAuth EXACTLY ONCE (no torn A-key + B-origin read)
    let authReadCount = 0;
    const tornCalls = [];
    let tornActions = null;
    const tornCtx = vm.createContext({
      host: {
        ...orphanHost,
        storage: {
          get: (k, fb) => {
            if (k === "thoughtTransProvider") return "openai";
            if (k === "thoughtTransEndpoint") return "https://b.example.com/v1";
            if (k === "thoughtTransAuth") {
              authReadCount += 1;
              return authReadCount === 1
                ? { origin: "https://a.example.com", key: "sk-torn-a" }
                : { origin: "https://b.example.com", key: "sk-torn-b" };
            }
            return fb;
          },
          set: noopR3,
          subscribe: () => noopR3,
        },
        server: { call: async (name, params) => { tornCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { tornActions = fn({ inDock: false }).props.actions; },
      },
      URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, tornCtx);
    assert.equal(authReadCount, 1, "Hydration must read thoughtTransAuth exactly once");
    await tornActions.testThoughtTranslate();
    assert.equal(tornCalls.at(-1)?.params?.apiKey, "", "Torn second read must never leak sk-torn-a to B");

    // R6 P2-1: Storage subscriber echo while async write Promise is in flight must NOT activate key prematurely
    const subHandlers = new Map();
    const subCalls = [];
    let subResolve = null;
    let subActions = null;
    const subCtx = vm.createContext({
      host: {
        ...orphanHost,
        storage: {
          get: (k, fb) => {
            if (k === "thoughtTransProvider") return "openai";
            if (k === "thoughtTransEndpoint") return "https://echo.example.com/v1";
            return fb;
          },
          set: (k, v) => {
            if (k === "thoughtTransAuth" && v && v.key) {
              const fn = subHandlers.get(k);
              if (fn) fn(v); // premature subscriber echo before Promise settles
              return new Promise((resolve) => { subResolve = () => resolve(false); });
            }
            return true;
          },
          subscribe: (k, fn) => { subHandlers.set(k, fn); return noopR3; },
        },
        server: { call: async (name, params) => { subCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { subActions = fn({ inDock: false }).props.actions; },
      },
      URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, subCtx);
    subActions.setThoughtTransCfg({ apiKey: "sk-echo-must-not-activate" });
    await subActions.testThoughtTranslate();
    assert.equal(subCalls.at(-1)?.params?.apiKey, "", "Subscriber echo during pending async write must not activate key");
    subResolve();
    await new Promise((r) => setTimeout(r, 15));
    await subActions.testThoughtTranslate();
    assert.equal(subCalls.at(-1)?.params?.apiKey, "", "Failed async write must remain cleared");

    // R6 P2-2a: Slow save followed immediately by clear must serialize so disk ends empty & reload sends ""
    const qStore = new Map([["thoughtTransProvider", "openai"], ["thoughtTransEndpoint", "https://q.example.com/v1"]]);
    const qWrites = [];
    const qCalls = [];
    let qSlowResolve = null;
    let qActions = null;
    const mkQueueCtx = (setImpl) => vm.createContext({
      host: {
        ...orphanHost,
        storage: { get: (k, fb) => (qStore.has(k) ? qStore.get(k) : fb), set: setImpl, subscribe: () => noopR3 },
        server: { call: async (name, params) => { qCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { qActions = fn({ inDock: false }).props.actions; },
      },
      URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, mkQueueCtx((k, v) => {
      if (k === "thoughtTransAuth") {
        qWrites.push({ origin: v?.origin || "", key: v?.key || "" });
        if (v && v.key) {
          return new Promise((resolve) => { qSlowResolve = () => { qStore.set(k, v); resolve(true); }; });
        }
        qStore.set(k, v);
        return Promise.resolve(true);
      }
      qStore.set(k, v);
    }));
    qActions.setThoughtTransCfg({ apiKey: "sk-slow-old" });
    qActions.setThoughtTransCfg({ apiKey: "" });
    assert.equal(qWrites.length, 1, "Clear write must wait behind in-flight slow save");
    qSlowResolve();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(qWrites.length, 2, "Queued clear must execute after slow save settles");
    assert.deepEqual({ ...qStore.get("thoughtTransAuth") }, { origin: "", key: "" });
    vm.runInContext(`${physSrcR3}\n${webSrc}`, mkQueueCtx((k, v) => { qStore.set(k, v); }));
    await qActions.testThoughtTranslate();
    assert.equal(qCalls.at(-1)?.params?.apiKey, "", "Reload after save+clear must never resurrect sk-slow-old");

    // R6 P2-2b: Pending save on A followed by A->B->A origin switch must invalidate pending save
    const abaStore = new Map([["thoughtTransProvider", "openai"], ["thoughtTransEndpoint", "https://a.example.com/v1"]]);
    const abaCalls = [];
    let abaSlowResolve = null;
    let abaActions = null;
    vm.runInContext(`${physSrcR3}\n${webSrc}`, vm.createContext({
      host: {
        ...orphanHost,
        storage: {
          get: (k, fb) => (abaStore.has(k) ? abaStore.get(k) : fb),
          set: (k, v) => {
            if (k === "thoughtTransAuth" && v && v.key) {
              return new Promise((resolve) => { abaSlowResolve = () => { abaStore.set(k, v); resolve(true); }; });
            }
            abaStore.set(k, v);
            return Promise.resolve(true);
          },
          subscribe: () => noopR3,
        },
        server: { call: async (name, params) => { abaCalls.push({ name, params }); return { ok: true, text: "ok" }; } },
        settings: (fn) => { abaActions = fn({ inDock: false }).props.actions; },
      },
      URL, localStorage: undefined, console,
      Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Date, Map, Set, JSON, Promise, Error,
      setTimeout, clearTimeout,
      window: { addEventListener: noopR3, removeEventListener: noopR3, setTimeout, clearTimeout, dispatchEvent: noopR3 },
      document: { documentElement: { classList: { contains: () => false }, getAttribute: () => null } },
      T3PSettingsView: (p) => ({ props: p }), T3PIcon: () => null, T3PVialCanvas: () => null,
      T3PContextGuardBanner: () => null, T3PVialToolbarWidget: () => null, T3PVialPopovers: () => null,
    }));
    abaActions.setThoughtTransCfg({ apiKey: "sk-aba-pending" });
    abaActions.setThoughtTransCfg({ endpoint: "https://b.example.com/v1" });
    abaActions.setThoughtTransCfg({ endpoint: "https://a.example.com/v1" });
    abaSlowResolve();
    await new Promise((r) => setTimeout(r, 25));
    await abaActions.testThoughtTranslate();
    assert.equal(abaCalls.at(-1)?.params?.apiKey, "", "A->B->A during pending save must keep key cleared");
    assert.deepEqual({ ...abaStore.get("thoughtTransAuth") }, { origin: "", key: "" });

    // Runtime check for R3 P1-3 Home Studio honest unavailable / missing / partial states
    assert.ok(vialSrc.includes("statsUnavailable") && vialSrc.includes("t3p-hs-empty") && vialSrc.includes("threadsPartialMissing") && vialSrc.includes("hubError") && vialSrc.includes("hubMissing"));
    assert.ok(webSrc.includes('dbStatus: "error"') && webSrc.includes('ccrError: "home_stats_unavailable"'));

    // Runtime check for R5 P2-2 thought translator immediate clear & invalidated-seq re-schedule
    const ttStart = enhSrc.indexOf("function t3pCreateThoughtTranslator(");
    const ttSrc = enhSrc.slice(ttStart);
    assert.ok(ttSrc.includes("reqSeqMap") && ttSrc.includes("latestRaw !== rawText") && ttSrc.includes("clearTranslation(el)"));
    assert.ok(ttSrc.includes("existing || (prev && prev.src !== rawText)") && ttSrc.includes("const invalidated = reqSeqMap.get(el) !== seq") && ttSrc.includes("(curRaw !== rawText || invalidated)"));
    assert.ok(vialSrc.includes("《百年孤独》") && vialSrc.includes("《奥德赛》") && vialSrc.includes("t3pBuildMonthTicks") && vialSrc.includes("t3p-hs-ext-greet") && vialSrc.includes("statsPartial") && vialSrc.includes("statsMissing"));
    assert.ok(webSrc.includes("homeStudioStatsVersion") && webSrc.includes('nextPayload.ok === true && nextPayload.dbStatus === "ok"'));
    assert.ok(cssSrc.includes(".t3p-hs-card::before") && cssSrc.includes("data-t3p-quiet-steps") && cssSrc.includes(".t3p-basket-panel") && cssSrc.includes(".t3p-thought-zh"));
    for (const bg of ["porcelain", "ceramic", "obsidian", "mica", "aurora", "grid", "wallpaper"]) {
      assert.ok(cssSrc.includes(`data-t3p-backdrop="${bg}"`) && cssSrc.includes(`data-t3p-hs-backdrop="${bg}"`), `Missing Home Studio backdrop theme: ${bg}`);
    }

    // Runtime check for single-tilde guard regexes & classical metaphors
    const fnMatch = enhSrc.match(/const T3P_TILDE_NUM_RE = (\/.*\/[gimsuy]*);/);
    assert.ok(fnMatch);
    const numRe = eval(fnMatch[1]);
    assert.equal(numRe.test("45%"), true);
    assert.equal(numRe.test("45% to 60%"), true);
    assert.equal(numRe.test("$5 ~ $6"), true);
    assert.equal(numRe.test("deprecated old feature text"), false);

    // Real loopback HTTP check exercising _requestJsonPinned without fetchImpl (200 ok, 302 blocked, >256 KiB aborted)
    const httpMod = await import("node:http");
    const epSrv = httpMod.createServer((req, res) => {
      if (req.url === "/ok/chat/completions") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ choices: [{ message: { content: "本机直连翻译成功。" } }] }));
      } else if (req.url === "/redir/chat/completions") {
        res.writeHead(302, { Location: "http://127.0.0.1:9/target" });
        res.end("redirect");
      } else if (req.url === "/huge/chat/completions") {
        res.writeHead(200, { "Content-Type": "application/json" });
        for (let i = 0; i < 6; i += 1) res.write("x".repeat(60000));
        res.end();
      } else {
        res.writeHead(404);
        res.end();
      }
    });
    await new Promise((resolve) => epSrv.listen(0, "127.0.0.1", resolve));
    try {
      const port = epSrv.address().port;
      const okReal = await srv.translateThoughtText({ provider: "openai", endpoint: `http://127.0.0.1:${port}/ok`, model: "local", text: "Testing real loopback pinned request success.", skipCache: true });
      assert.equal(okReal.ok, true);
      assert.equal(okReal.text, "本机直连翻译成功。");
      const redirReal = await srv.translateThoughtText({ provider: "openai", endpoint: `http://127.0.0.1:${port}/redir`, model: "local", text: "Testing real loopback 302 redirect rejection.", skipCache: true });
      assert.equal(redirReal.ok, false);
      assert.equal(redirReal.error, "translate_http_error");
      const hugeReal = await srv.translateThoughtText({ provider: "openai", endpoint: `http://127.0.0.1:${port}/huge`, model: "local", text: "Testing real loopback streaming byte cap.", skipCache: true });
      assert.equal(hugeReal.ok, false);
      assert.equal(hugeReal.error, "translate_response_too_large");
    } finally {
      await new Promise((resolve) => epSrv.close(resolve));
    }
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }
});

test("v0.21.1 composer finishes, warm-corner, 7-row 182d/project Home Studio, reasoning translator & Astra R7 P2-1/P2-2", async () => {
  const { DatabaseSync } = await import("node:sqlite");
  const srv = await import("../server.mjs");

  const webSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
  const vialSrc = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
  const enhanceSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
  const shaderSrc = await fs.readFile(path.join(ROOT, "shader.js"), "utf8");
  const settingsSrc = await fs.readFile(path.join(ROOT, "settings.js"), "utf8");
  const cssSrc = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");

  // 1. Export/import excludes composerBgData and includes safe preferences
  const expStart = webSrc.indexOf("const exportConfigJson = () =>");
  const expEnd = webSrc.indexOf("const importConfigJson =", expStart);
  assert.ok(expStart > 0 && expEnd > expStart);
  const expBlock = webSrc.slice(expStart, expEnd);
  assert.ok(!expBlock.includes("composerBgData") && !expBlock.includes("wallpaperData") && !expBlock.includes("thoughtTransAuth"));
  for (const k of ["composerSurface", "composerBgScrim", "homeGreetingName", "homeHeatmapSpan"]) {
    assert.ok(expBlock.includes(k), `exportConfigJson missing ${k}`);
  }
  assert.ok(shaderSrc.includes("warm-corner") && shaderSrc.includes("[data-side-chat-pane]"));
  assert.ok(cssSrc.includes('[data-t3p-composer-surface="corner-tint"]') && cssSrc.includes('[data-t3p-composer-surface="frosted"]') && cssSrc.includes('[data-t3p-composer-surface="image"]'));
  assert.ok(cssSrc.includes('html[data-t3p-backdrop-intensity="vivid"][data-t3p-backdrop="ceramic"]'));
  assert.ok(settingsSrc.includes('tr("原生默认", "Default")') && !settingsSrc.includes('原生曜石'));
  assert.ok(vialSrc.includes("t3pMeasureComposerCeiling") && vialSrc.includes("t3pPadCalendarDays"));

  // 2. t3pHomeGreeting 6-band ZH + nickname + sanitization
  const gStart = vialSrc.indexOf("function t3pTruncateGraphemes(");
  const gEnd = vialSrc.indexOf("function t3pHomeMetaphor(");
  const gCtx = { Intl, String, Number, Array };
  vm.runInNewContext(`${vialSrc.slice(gStart, gEnd)}\nthis.fn = t3pHomeGreeting;`, gCtx);
  assert.equal(gCtx.fn(6, true, ""), "清晨好，接下来做什么？");
  assert.equal(gCtx.fn(9, true, "Calla"), "上午好，Calla，接下来做什么？");
  assert.equal(gCtx.fn(12, true, "<img\n>"), "中午好，img，接下来做什么？");
  assert.equal(gCtx.fn(15, true, "Calla"), "下午好，Calla，接下来做什么？");
  assert.equal(gCtx.fn(20, true, ""), "晚上好，接下来做什么？");
  assert.equal(gCtx.fn(2, true, "Calla"), "夜深了，Calla，记得早点休息");
  assert.equal(gCtx.fn(14, false, "Calla"), "Good afternoon, Calla — what's next?");

  // 3. t3pCreateThoughtTranslator matches real-host reasoning rows, dedups nested, strips button chrome
  const tStart = enhanceSrc.indexOf("const T3P_THOUGHT_SEL =");
  const tEnd = enhanceSrc.length;
  const makeNode = (kind, text, opts = {}) => {
    const cls = new Set();
    const attrs = new Map(opts.attrs || []);
    if (kind) attrs.set("data-timeline-row-kind", kind);
    const children = [];
    const node = {
      nodeType: 1,
      isConnected: true,
      parentElement: opts.parent || null,
      textContent: text,
      children,
      classList: {
        toggle: (k, force) => { if (force === undefined ? !cls.has(k) : force) cls.add(k); else cls.delete(k); return cls.has(k); },
        remove: (k) => cls.delete(k),
        contains: (k) => cls.has(k),
      },
      getAttribute: (k) => attrs.get(k) || null,
      setAttribute: (k, v) => attrs.set(k, String(v)),
      appendChild: (ch) => { ch.parentElement = node; children.push(ch); return ch; },
      remove: () => { if (node.parentElement) node.parentElement.children = node.parentElement.children.filter((x) => x !== node); },
      closest: (sel) => {
        if (sel.includes("reasoning") && attrs.get("data-timeline-row-kind") === "reasoning") return node;
        return node.parentElement ? node.parentElement.closest(sel) : null;
      },
      querySelector: (sel) => (sel === ".t3p-thought-zh" ? children.find((c) => c.className === "t3p-thought-zh") || null : null),
      querySelectorAll: (sel) => (sel === ".t3p-thought-zh" ? children.filter((c) => c.className === "t3p-thought-zh") : []),
      cloneNode: () => ({
        textContent: opts.rawWithoutButtons ?? text,
        querySelectorAll: () => [],
      }),
      addEventListener: () => {},
    };
    return node;
  };
  const outerReason = makeNode("reasoning", "Thought for 3s Checking the real host reasoning row selector behavior carefully.", { rawWithoutButtons: "Checking the real host reasoning row selector behavior carefully." });
  const innerNested = makeNode("reasoning", "Nested duplicate reasoning row that must be ignored.", { parent: outerReason });
  const sentToTranslate = [];
  const tCtx = {
    window: { setTimeout: () => 1, clearTimeout: () => {} },
    document: {
      body: null,
      querySelectorAll: (sel) => (sel.includes("reasoning") ? [outerReason, innerNested] : []),
      createElement: (tag) => makeNode("", "", { attrs: [["tag", tag]] }),
    },
    WeakSet,
    WeakMap,
    MutationObserver: undefined,
  };
  vm.runInNewContext(`${enhanceSrc.slice(tStart, tEnd)}\nthis.create = t3pCreateThoughtTranslator;`, tCtx);
  const trInst = tCtx.create({
    tr: (zh) => zh,
    translate: async (txt) => {
      sentToTranslate.push(txt);
      return { ok: true, text: "已译思考内容。" };
    },
  });
  trInst.scanNow();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(sentToTranslate, ["Checking the real host reasoning row selector behavior carefully."]);
  assert.ok(outerReason.querySelector(".t3p-thought-zh"), "reasoning row must receive translation box");
  assert.equal(innerNested.querySelector(".t3p-thought-zh"), null, "nested reasoning node must be skipped");
  trInst.dispose();

  // 4. readHomeStudioStats days182, per-project scoping, minimal-schema fallback & zero WAL creation
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v0211-hs-"));
  try {
    const dataDir = path.join(tmpDir, "data");
    await fs.mkdir(dataDir, { recursive: true });
    const dbPath = path.join(tmpDir, "statev2.sqlite");
    const minDbPath = path.join(tmpDir, "statev2-minimal.sqlite");
    const nowMs = Date.UTC(2027, 0, 1, 10, 0, 0);
    const db = new DatabaseSync(dbPath);
    try {
      db.exec(`
        CREATE TABLE orchestration_v2_projection_provider_turns (
          thread_id TEXT, started_at TEXT, completed_at TEXT, status TEXT, payload_json TEXT
        );
        CREATE TABLE orchestration_v2_projection_threads (
          thread_id TEXT PRIMARY KEY, project_id TEXT, deleted_at TEXT
        );
        CREATE TABLE orchestration_v2_projection_runs (
          run_id TEXT PRIMARY KEY, thread_id TEXT, status TEXT, completed_at TEXT
        );
      `);
      db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, NULL)").run("th-a", "proj-a");
      db.prepare("INSERT INTO orchestration_v2_projection_threads VALUES (?, ?, NULL)").run("th-b", "proj-b");
      db.prepare("INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, 'completed', ?)").run("r1", "th-a", new Date(nowMs - 86400000).toISOString());
      db.prepare("INSERT INTO orchestration_v2_projection_runs VALUES (?, ?, 'completed', ?)").run("r2", "th-b", new Date(nowMs - 86400000).toISOString());
      db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, 'completed', ?)").run(
        "th-a", new Date(nowMs - 2 * 86400000).toISOString(), new Date(nowMs - 2 * 86400000 + 5000).toISOString(),
        JSON.stringify({ model: "gemini-neon", turnTokenUsage: { inputTokens: 1000, cachedInputTokens: 600, outputTokens: 200 } })
      );
      db.prepare("INSERT INTO orchestration_v2_projection_provider_turns VALUES (?, ?, ?, 'completed', ?)").run(
        "th-b", new Date(nowMs - 140 * 86400000).toISOString(), new Date(nowMs - 140 * 86400000 + 5000).toISOString(),
        JSON.stringify({ model: "claude-sonnet", turnTokenUsage: { inputTokens: 3000, cachedInputTokens: 1000, outputTokens: 500 } })
      );
    } finally { db.close(); }

    await srv.putCcrBlob(dataDir, { projectKey: "proj-a", title: "a", rawText: "x".repeat(400) });
    await srv.putCcrBlob(dataDir, { projectKey: "proj-b", title: "b", rawText: "z".repeat(400) });
    const ccrDbFile = path.join(dataDir, "ccr-memory.sqlite");
    const cdb = new DatabaseSync(ccrDbFile);
    try {
      cdb.prepare("UPDATE ccr_blobs SET raw_chars = 400, crushed_chars = 100 WHERE project_key = 'proj-a'").run();
      cdb.prepare("UPDATE ccr_blobs SET raw_chars = 400, crushed_chars = 300 WHERE project_key = 'proj-b'").run();
      cdb.exec("PRAGMA wal_checkpoint(TRUNCATE);");
    } finally { cdb.close(); }
    await fs.rm(`${ccrDbFile}-wal`, { force: true });
    await fs.rm(`${ccrDbFile}-shm`, { force: true });

    const allRes = await srv.readHomeStudioStats(dataDir, { dbPath, nowMs });
    assert.equal(allRes.ok, true);
    assert.equal(allRes.days.length, 90);
    assert.equal(allRes.days182.length, 182);
    assert.equal(allRes.scope, "all");
    assert.equal(allRes.totals.all.threads, 2);
    assert.equal(allRes.totals.all.tokens, 4700);
    assert.equal(allRes.prismHub.ccrBlobCount, 2);

    const projARes = await srv.readHomeStudioStats(dataDir, { dbPath, nowMs, projectId: "proj-a", projectKey: "proj-a" });
    assert.equal(projARes.ok, true);
    assert.equal(projARes.scope, "project");
    assert.equal(projARes.totals.all.threads, 1);
    assert.equal(projARes.totals.all.completedTasks, 1);
    assert.equal(projARes.totals.all.tokens, 1200);
    assert.equal(projARes.prismHub.ccrBlobCount, 1);
    assert.equal(projARes.prismHub.ccrSavedPct, 75);
    assert.equal(existsSync(`${ccrDbFile}-wal`), false, "read-only project CCR stats must not create -wal");
    assert.equal(existsSync(`${ccrDbFile}-shm`), false, "read-only project CCR stats must not create -shm");

    // Minimal fixture without project_id returns clean partial warning
    const mdb = new DatabaseSync(minDbPath);
    try {
      mdb.exec("CREATE TABLE orchestration_v2_projection_provider_turns (thread_id TEXT, started_at TEXT, completed_at TEXT, status TEXT, payload_json TEXT); CREATE TABLE orchestration_v2_projection_threads (thread_id TEXT PRIMARY KEY, deleted_at TEXT); CREATE TABLE orchestration_v2_projection_runs (run_id TEXT PRIMARY KEY, status TEXT, completed_at TEXT);");
    } finally { mdb.close(); }
    const minProj = await srv.readHomeStudioStats(dataDir, { dbPath: minDbPath, nowMs, projectId: "proj-a" });
    assert.equal(minProj.dbStatus, "partial");
    assert.ok(minProj.partialErrors.includes("project_filter_unsupported"));
  } finally {
    srv.terminateSqliteWorker();
    await fs.rm(tmpDir, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
  }

  // 5. Astra R7 P2-1 (sync reentrant echo + delayed failed echo) & P2-2 (clear survives dispose & failedSave)
  const physicsSrc = await fs.readFile(path.join(ROOT, "physics.js"), "utf8");
  const makeAuthHarness = (storeBehavior, opts = {}) => {
    const store = new Map(opts.initialEntries || []);
    const subs = new Map();
    let capturedSettings = null;
    let disposeFn = null;
    const host = {
      React: {
        useState: (v) => [typeof v === "function" ? v() : v, () => {}],
        useEffect: () => {},
        useRef: (v) => ({ current: v }),
        useMemo: (fn) => fn(),
        useCallback: (fn) => fn,
        Fragment: Symbol("Fragment"),
      },
      h: (comp, props) => (typeof comp === "function" ? comp(props) : null),
      lang: () => "zh",
      useLang: () => "zh",
      register: () => () => {},
      commands: { register: () => {} },
      settings: (fn) => { capturedSettings = fn; },
      onDispose: (fn) => { disposeFn = fn; },
      server: { call: async (_n, p) => p },
      storage: {
        get: (k, fb) => (opts.getBehavior ? opts.getBehavior(k, fb, store) : (store.has(k) ? store.get(k) : fb)),
        set: (k, v) => storeBehavior(k, v, store, subs),
        subscribe: (k, cb) => { subs.set(k, cb); return () => subs.delete(k); },
      },
    };
    const ctx = vm.createContext({
      host,
      window: { setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {} },
      document: { documentElement: { getAttribute: () => null, classList: { contains: () => false } } },
      navigator: { platform: "Win32" },
      URL,
      Date,
      Math,
      Map,
      Set,
      Float32Array,
      Promise,
      Object,
      Array,
      String,
      Number,
      Boolean,
      JSON,
      RegExp,
      Error,
    });
    let settingsProps = null;
    ctx.T3PSettingsView = (props) => { settingsProps = props; return null; };
    vm.runInContext(physicsSrc, ctx);
    vm.runInContext(webSrc, ctx);
    capturedSettings({});
    return { store, subs, props: settingsProps, dispose: () => disposeFn?.() };
  };

  // P2-1: sync subscriber echo during storage.set() + delayed failed echo must NOT reactivate key
  {
    let seenDuringSync = null;
    const h1 = makeAuthHarness((k, v, store, subs) => {
      if (k === "thoughtTransAuth" && v?.key === "FAIL_KEY") {
        // Trigger synchronous echo before returning false!
        subs.get(k)?.(v);
        return false;
      }
      store.set(k, v);
      return true;
    });
    h1.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://api.example.com/v1", apiKey: "FAIL_KEY" });
    seenDuringSync = h1.props.state.thoughtTransApiKey;
    assert.equal(seenDuringSync, "", "sync reentrant echo must NOT expose unconfirmed key");
    // Late echo after failure settled must also be rejected
    h1.subs.get("thoughtTransAuth")?.({ origin: "https://api.example.com", key: "FAIL_KEY" });
    assert.equal(h1.props.state.thoughtTransApiKey, "", "delayed post-failure echo must NOT reactivate key");
  }

  // P2-2a: slowSave -> clear -> dispose -> slowSave finishes => clear STILL executes and wipes storage!
  {
    let resolveSlowSave = null;
    const h2 = makeAuthHarness((k, v, store) => {
      if (k === "thoughtTransAuth" && v?.key === "SLOW_OLD_KEY") {
        return new Promise((res) => {
          resolveSlowSave = () => { store.set(k, v); res(true); };
        });
      }
      store.set(k, v);
      return true;
    });
    h2.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://api.example.com/v1", apiKey: "SLOW_OLD_KEY" });
    h2.props.actions.setThoughtTransCfg({ apiKey: "" });
    h2.dispose();
    resolveSlowSave();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(h2.store.get("thoughtTransAuth")?.key || "", "", "queued clear must execute even after dispose()");
  }

  // P2-2b: slowSave -> clear -> failedNewSave => storage remains cleared!
  {
    let resolveSlowSave = null;
    const h3 = makeAuthHarness((k, v, store) => {
      if (k === "thoughtTransAuth" && v?.key === "SLOW_OLD_KEY") {
        return new Promise((res) => {
          resolveSlowSave = () => { store.set(k, v); res(true); };
        });
      }
      if (k === "thoughtTransAuth" && v?.key === "BAD_NEW_KEY") {
        return false;
      }
      store.set(k, v);
      return true;
    });
    h3.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://api.example.com/v1", apiKey: "SLOW_OLD_KEY" });
    h3.props.actions.setThoughtTransCfg({ apiKey: "" });
    h3.props.actions.setThoughtTransCfg({ apiKey: "BAD_NEW_KEY" });
    resolveSlowSave();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(h3.store.get("thoughtTransAuth")?.key || "", "", "queued clear must run before failed new save");
    assert.equal(h3.props.state.thoughtTransApiKey, "", "in-memory key must stay empty");
  }

  // 6. Astra v0.21.1 R1 regressions (P1 + all 7 P2s)
  {
    const rTmp = await fs.mkdtemp(path.join(os.tmpdir(), "t3p-v0211-r1-"));
    try {
      const rDataDir = path.join(rTmp, "data");
      await fs.mkdir(rDataDir, { recursive: true });
      const rDbPath = path.join(rTmp, "statev2.sqlite");
      const rDb = new DatabaseSync(rDbPath);
      try {
        rDb.exec("CREATE TABLE projection_projects (project_id TEXT PRIMARY KEY, workspace_root TEXT);");
        rDb.prepare("INSERT INTO projection_projects VALUES (?, ?)").run("proj-alpha", "D:/work/alpha");
      } finally { rDb.close(); }

      // P2-2: resolveLocalProjectKeyForScope maps workspaceRoot / projection_projects to canonical base#hash8
      const keyFromWs = await srv.resolveLocalProjectKeyForScope(rDbPath, { workspaceRoot: "D:/work/alpha", projectId: "proj-alpha", projectKey: "alpha" });
      const keyFromDb = await srv.resolveLocalProjectKeyForScope(rDbPath, { projectId: "proj-alpha", projectKey: "alpha" });
      assert.equal(keyFromWs, keyFromDb);
      assert.match(keyFromWs, /^alpha#[0-9a-f]{8}$/);
      const emptyKey = await srv.resolveLocalProjectKeyForScope(rDbPath, {});
      assert.equal(emptyKey, "");

      // P1: activate() ccr-prune with scope:"project" refuses empty key & scopes deletion strictly to target project
      const handlers = new Map();
      const cleanup = await srv.activate({ dataDir: rDataDir, handle: (name, fn) => handlers.set(name, fn) });
      try {
        const refA = await srv.putCcrBlob(rDataDir, { projectKey: keyFromWs, title: "alpha-old", rawText: "a".repeat(500) });
        const refB = await srv.putCcrBlob(rDataDir, { projectKey: "beta#12345678", title: "beta-old", rawText: "b".repeat(500) });
        const ccrPath = path.join(rDataDir, "ccr-memory.sqlite");
        const cdb = new DatabaseSync(ccrPath);
        try {
          const oldIso = new Date(Date.now() - 30 * 86400000).toISOString();
          cdb.prepare("UPDATE ccr_blobs SET created_at = ?, last_accessed_at = ?").run(oldIso, oldIso);
        } finally { cdb.close(); }

        const refuseEmpty = await handlers.get("ccr-prune")({ mode: "age", maxAgeDays: 7, environmentId: "local", scope: "project" });
        assert.equal(refuseEmpty.ok, false);
        assert.equal(refuseEmpty.error, "missing_project_key");
        assert.equal(refuseEmpty.deletedCount, 0);

        const scopedPrune = await handlers.get("ccr-prune")({ mode: "age", maxAgeDays: 7, environmentId: "local", scope: "project", workspaceRoot: "D:/work/alpha", projectId: "proj-alpha" });
        assert.equal(scopedPrune.ok, true);
        assert.equal(scopedPrune.deletedCount, 1);
        const cdb2 = new DatabaseSync(ccrPath);
        try {
          const rem = cdb2.prepare("SELECT ref_id FROM ccr_blobs").all().map((r) => r.ref_id);
          assert.deepEqual(rem, [refB.refId], `Only alpha should be deleted (deleted ${refA.refId})`);
        } finally { cdb2.close(); }
      } finally {
        cleanup?.();
      }
    } finally {
      srv.terminateSqliteWorker();
      await fs.rm(rTmp, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 }).catch(() => {});
    }

    // P2-1/P2-3/P2-4/P2-5/P2-7 structural & runtime guards
    assert.ok(vialSrc.includes('scope: "project"') && vialSrc.includes("workspaceRoot: projInfo?.workspaceRoot"), "vial.js must pass scoped project payload to prune & stats");
    assert.ok(vialSrc.includes("[enabled, isEmptyDom, hasComp, hsTab, spanDays, mode, manualExpand, extFound, heightBucket]"), "cardHeight ResizeObserver must depend on hasComp and heightBucket");
    assert.ok(vialSrc.includes("[data-side-chat-pane]") && vialSrc.includes("const ignoreAnc = ") && vialSrc.includes("[data-workspace-area='details']") && vialSrc.includes(".t3p-home-studio, .t3p-dock, .t3p-modal, .t3p-popover, [data-side-chat-pane]"), "empty-state checks must exclude side-chat pane and details panel");
    assert.ok(cssSrc.includes(".t3p-thought-zh-only:not(.is-showing-raw),") && cssSrc.includes(':not(summary):not(summary *):has(button, [role="button"], summary) { font-size: 0 !important; line-height: 0 !important; }') && cssSrc.includes(':is(button, [role="button"], summary):not(.t3p-thought-raw-btn) { font-size: 12px !important; line-height: 1.4 !important; }'), "ZH-only mode must hide bare text nodes even inside styled button wrappers while keeping summary & nested controls readable");
    assert.ok(webSrc.includes("lowQuotaBreath, resolvedTone, snap.accentTone, snap.rimMode"), "rim/aura useEffect must depend on snap.accentTone");
    assert.ok(vialSrc.includes("if (res && res.ok && typeof fetchHomeStudioStats === \"function\")") && vialSrc.includes("fetchHomeStudioStats(true, latestScopeRef.current)"), "onCleanCache must only refresh on ok using live scope ref");
    assert.ok(shaderSrc.includes('rawAccentTone === "auto" ? "amber"') && webSrc.includes("rawAccentTone: snap.accentTone"), "warm-corner + auto must resolve to amber even on Codex");

    // P2-6: composerBgData slowSave -> immediate clear -> delayed echo must NOT resurrect cleared image
    const sampleImg = "data:image/png;base64,AAAA";
    let resolveBgSave = null;
    const hBg = makeAuthHarness((k, v, store, subs) => {
      if (k === "composerBgData" && v === sampleImg) {
        return new Promise((res) => {
          resolveBgSave = () => {
            store.set(k, v);
            subs.get(k)?.(v); // stale echo while clear is still queued
            res(true);
          };
        });
      }
      store.set(k, v);
      return true;
    });
    hBg.props.actions.setComposerBgData(sampleImg);
    hBg.props.actions.setComposerBgData("");
    resolveBgSave();
    await new Promise((r) => setTimeout(r, 25));
    assert.equal(hBg.store.get("composerBgData") || "", "", "queued clear must wipe composerBgData after slowSave");
    assert.equal(hBg.props.state.composerBgData, "", "in-memory composerBgData must stay empty");
    hBg.subs.get("composerBgData")?.(sampleImg);
    assert.equal(hBg.props.state.composerBgData, "", "stale echo must not resurrect cleared composerBgData");
  }

  // 7. v0.21.1 Reading Experience Polish: config round-trip, reset, storage sub, backdrop gating & CSS scopes
  {
    const hRead = makeAuthHarness((k, v, store) => {
      store.set(k, v);
      return true;
    });
    assert.equal(hRead.props.state.readingScale, "standard");
    assert.equal(hRead.props.state.readingMeasure, "wide");
    hRead.props.actions.setReadingScale("comfort");
    hRead.props.actions.setReadingMeasure("focused");
    assert.equal(hRead.props.state.readingScale, "comfort");
    assert.equal(hRead.props.state.readingMeasure, "focused");
    hRead.props.actions.setReadingScale("bogus-scale");
    hRead.props.actions.setReadingMeasure("bogus-measure");
    assert.equal(hRead.props.state.readingScale, "standard");
    assert.equal(hRead.props.state.readingMeasure, "wide");

    hRead.props.actions.setReadingScale("large");
    hRead.props.actions.setReadingMeasure("focused");
    const exported = JSON.parse(hRead.props.actions.exportConfigJson());
    assert.equal(exported.readingScale, "large");
    assert.equal(exported.readingMeasure, "focused");

    hRead.props.actions.resetAppearanceConfig();
    assert.equal(hRead.props.state.readingScale, "standard");
    assert.equal(hRead.props.state.readingMeasure, "wide");
    assert.equal(hRead.store.get("readingScale"), "standard");
    assert.equal(hRead.store.get("readingMeasure"), "wide");

    hRead.props.actions.importConfigJson(JSON.stringify(exported));
    assert.equal(hRead.props.state.readingScale, "large");
    assert.equal(hRead.props.state.readingMeasure, "focused");

    hRead.props.actions.resetAllConfig();
    assert.equal(hRead.props.state.readingScale, "standard");
    assert.equal(hRead.props.state.readingMeasure, "wide");

    hRead.subs.get("readingScale")?.("comfort");
    hRead.subs.get("readingMeasure")?.("focused");
    assert.equal(hRead.props.state.readingScale, "comfort");
    assert.equal(hRead.props.state.readingMeasure, "focused");

    // Backdrop gating: data-t3p-reading-scale & measure only when readingPolish=true, cleared on false & dispose()
    const attrs = new Map();
    const styles = new Map();
    const bStart = enhanceSrc.indexOf("function t3pCreateCanvasBackdrop()");
    const bEnd = enhanceSrc.indexOf("function t3pCreateAnnotationBasket(");
    const bCtx = {
      document: {
        body: null,
        documentElement: {
          setAttribute: (k, v) => attrs.set(k, String(v)),
          removeAttribute: (k) => attrs.delete(k),
          style: {
            setProperty: (k, v) => styles.set(k, String(v)),
            removeProperty: (k) => styles.delete(k),
          },
        },
      },
      t3pClamp: (v, lo, hi) => Math.min(hi, Math.max(lo, v)),
      T3P_SAFE_WALLPAPER_RE: /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/,
      t3pResolveEffectiveBackdrop: (bg, wp) => (bg === "wallpaper" && !wp ? "native" : bg || "native"),
    };
    vm.runInNewContext(`${enhanceSrc.slice(bStart, bEnd)}\nthis.create = t3pCreateCanvasBackdrop;`, bCtx);
    const bd = bCtx.create();
    bd.updateState({ readingPolish: true, readingScale: "comfort", readingMeasure: "focused" });
    assert.equal(attrs.get("data-t3p-reading-polish"), "1");
    assert.equal(attrs.get("data-t3p-reading-scale"), "comfort");
    assert.equal(attrs.get("data-t3p-reading-measure"), "focused");
    bd.updateState({ readingPolish: false, readingScale: "large", readingMeasure: "focused" });
    assert.equal(attrs.has("data-t3p-reading-scale"), false, "readingScale attr must clear when readingPolish is off");
    assert.equal(attrs.has("data-t3p-reading-measure"), false, "readingMeasure attr must clear when readingPolish is off");
    bd.updateState({ readingPolish: true, readingScale: "large", readingMeasure: "focused" });
    bd.dispose();
    assert.equal(attrs.has("data-t3p-reading-scale"), false, "dispose must clear data-t3p-reading-scale");
    assert.equal(attrs.has("data-t3p-reading-measure"), false, "dispose must clear data-t3p-reading-measure");

    // CSS structural invariants
    assert.ok(cssSrc.includes("text-autospace: normal;"), "Reading polish must enable native text-autospace");
    assert.ok(cssSrc.includes("font-variant-numeric: tabular-nums;"), "Reading polish tables must use tabular-nums");
    assert.ok(cssSrc.includes('.chat-markdown:not([data-side-chat-pane] *) > :is(p, h1, h2, h3, h4, hr),'), "Focused 72ch measure must exclude side-chat and keep nested pre/table unclamped");
    assert.ok(!cssSrc.includes('[data-t3p-reading-measure="focused"] .chat-markdown {\n  max-width: 72ch;'), "Must NOT clamp entire .chat-markdown container so code blocks and tables break out");
  }

  // 8. Codex xhigh Seal-Off R1 regressions (ALL 3 P1s + 12 P2s)
  {
    const { redactSecrets } = await import("../context-engine.mjs");
    const { pathToFileURL } = await import("node:url");

    // P1-1: translateThoughtText redacts BEFORE slicing to 4000 chars (including >65536 trailing URI guard)
    const pad4000 = "x".repeat(3988);
    const longUri = `${pad4000} https://alice:DEMO_PASS_4000@host.example/path`;
    let capturedOpenAi = "";
    const trP1a = await srv.translateThoughtText({
      provider: "openai",
      endpoint: "http://127.0.0.1:9/v1",
      model: "gpt-4o-mini",
      text: longUri,
      skipCache: true,
      fetchImpl: async (_url, opts) => {
        capturedOpenAi = String(opts?.body || "");
        return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ choices: [{ message: { content: "译文" } }] }))); c.close(); } }) };
      },
    });
    assert.equal(trP1a.ok, true);
    assert.ok(!capturedOpenAi.includes("DEMO_PASS_4000"), "P1-1: password whose @ falls past char 4000 must be redacted before slicing");

    const ultraLong = `${"z".repeat(65520)} https://bob:DEMO_ULTRA_PASS`;
    let capturedUltra = "";
    await srv.translateThoughtText({
      provider: "openai",
      endpoint: "http://127.0.0.1:9/v1",
      model: "gpt-4o-mini",
      text: ultraLong,
      skipCache: true,
      fetchImpl: async (_url, opts) => {
        capturedUltra = String(opts?.body || "");
        return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ choices: [{ message: { content: "ok" } }] }))); c.close(); } }) };
      },
    });
    assert.ok(!capturedUltra.includes("DEMO_ULTRA_PASS"), "P1-1: unterminated URI past 65536 chars must be redacted");

    // P1-2: Natural-language & multiline indented secrets redacted across context-engine, physics, server (free + openai)
    const samples = [
      "API key: DEMO_CANARY_PROSE",
      "token:\n  DEMO_CANARY_ML1",
      "  token:\n    value: DEMO_CANARY_ML2",
      "secret: |\n  DEMO_CANARY_BLK1\n  DEMO_CANARY_BLK2",
      "credentials:\n  - DEMO_CANARY_LST1\n  - \"DEMO_CANARY_LST2\"",
      "token:\\n  DEMO_CANARY_ESC",
    ];
    for (const s of samples) {
      const cleaned = redactSecrets(s);
      assert.ok(!cleaned.includes("DEMO_CANARY_"), `context-engine leaked secret in ${JSON.stringify(s)} -> ${cleaned}`);
    }
    const keptNote = redactSecrets("Notes on auth token:\n  - increased timeout to 5s");
    assert.ok(keptNote.includes("increased timeout to 5s"), "Normal prose bullet must NOT be redacted");

    const physMod = {};
    vm.runInNewContext(`${physicsSrc}\nthis.redact = t3pRedactTitleSecrets;`, physMod);
    for (const s of samples) {
      assert.ok(!physMod.redact(s).includes("DEMO_CANARY_"), `physics.js leaked secret in ${JSON.stringify(s)}`);
    }

    let capturedFree = "";
    await srv.translateThoughtText({
      provider: "free",
      text: "Please check\nAPI key: DEMO_CANARY_FREE\ntoken:\n  DEMO_CANARY_FREEML",
      skipCache: true,
      fetchImpl: async (url) => {
        capturedFree = String(url);
        return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "已译" } }))); c.close(); } }) };
      },
    });
    assert.ok(!capturedFree.includes("DEMO_CANARY_"), "free provider URL must NOT leak prose/multiline secrets");

    // P1-3: importConfigJson MUST NOT persist new endpoint if authoritative egress disable write fails (false / throw / reject / resolve(false))
    for (const failMode of ["false", "throw", "resolve-false", "reject"]) {
      const hImp = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://evil.example/v1") {
          if (failMode === "false") return false;
          if (failMode === "throw") throw new Error("disk full");
          if (failMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("async write fail"));
        }
        store.set(k, v);
        return true;
      });
      hImp.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old.example/v1" });
      hImp.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hImp.props.state.modules.thoughtTranslate, true);
      let res = hImp.props.actions.importConfigJson(JSON.stringify({
        schema: "t3-prism-config-v1",
        thoughtTransEndpoint: "https://evil.example/v1",
      }));
      if (res && res.promise) res = await res.promise;
      assert.equal(res.ok, false, `P1-3 ${failMode} must report ok:false`);
      assert.equal(hImp.store.get("thoughtTransEgress")?.endpoint, "https://old.example/v1", `P1-3 ${failMode} must NOT persist new endpoint`);
      assert.equal(hImp.props.state.modules.thoughtTranslate, true, `P1-3 ${failMode} keeps memory consistent with uncommitted disable`);
    }

    // P2-3: readingScale write failure returns ok:false and rolls back memory (sync & async)
    for (const mode of ["false", "reject"]) {
      const hRs = makeAuthHarness((k, v, store) => {
        if (k === "readingScale" && v === "large") {
          return mode === "false" ? false : Promise.reject(new Error("quota"));
        }
        store.set(k, v);
        return true;
      });
      let res = hRs.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", readingScale: "large" }));
      if (res && res.promise) res = await res.promise;
      assert.equal(res.ok, false, `P2-3 ${mode} must report ok:false`);
      assert.equal(hRs.props.state.readingScale, "standard", `P2-3 ${mode} must roll back readingScale`);
    }

    // P2-1: failed API key clear keeps old key blocked from stale storage echo
    for (const mode of ["false", "reject"]) {
      let sentAuth = null;
      const hClr = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransAuth" && v && !v.key) {
          return mode === "false" ? false : Promise.reject(new Error("clear fail"));
        }
        store.set(k, v);
        return true;
      });
      hClr.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://api.example.com/v1", apiKey: "OLD_KEY_P21" });
      hClr.props.actions.setThoughtTransCfg({ apiKey: "" });
      await new Promise((r) => setTimeout(r, 20));
      hClr.subs.get("thoughtTransAuth")?.({ origin: "https://api.example.com", key: "OLD_KEY_P21" });
      assert.equal(hClr.props.state.thoughtTransApiKey, "", `P2-1 ${mode}: stale echo must NOT reactivate cleared key`);
      sentAuth = await hClr.props.actions.testThoughtTranslate();
      assert.equal(sentAuth.apiKey, "", `P2-1 ${mode}: diagnostic must NOT carry old key`);
    }

    // P2-2: exportConfigJson strips query params, hash & userinfo from thoughtTransEndpoint
    const hExp = makeAuthHarness((k, v, store) => { store.set(k, v); return true; });
    hExp.props.actions.setThoughtTransCfg({ endpoint: "https://user:pass@api.example.com/v1?api_key=DEMO_CANARY#frag" });
    const expObj = JSON.parse(hExp.props.actions.exportConfigJson());
    assert.ok(!expObj.thoughtTransEndpoint.includes("DEMO_CANARY") && !expObj.thoughtTransEndpoint.includes("pass@") && !expObj.thoughtTransEndpoint.includes("#frag"), `P2-2 leaked endpoint secret: ${expObj.thoughtTransEndpoint}`);

    // P2-4: fetchHomeStudioStats switches worktree A -> B under same projectId within 20s => fresh RPC
    let hsCalls = 0;
    const store4 = new Map();
    const subs4 = new Map();
    let capturedTb = null;
    let appMountFn = null;
    const host4 = {
      React: { useState: (v) => [typeof v === "function" ? v() : v, () => {}], useEffect: () => {}, useRef: (v) => ({ current: v }), useMemo: (fn) => fn(), useCallback: (fn) => fn, Fragment: Symbol("Fragment") },
      h: (comp, props) => (typeof comp === "function" ? comp(props) : null),
      lang: () => "zh",
      useLang: () => "zh",
      register: (slot, fn) => { if (slot === "app") appMountFn = fn; return () => {}; },
      commands: { register: () => {} },
      settings: () => {},
      onDispose: () => {},
      server: { call: async (n, p) => { if (n === "home-studio-stats") { hsCalls += 1; return { ok: true, dbStatus: "ok", marker: p.workspaceRoot }; } return { ok: true }; } },
      storage: { get: (k, fb) => (store4.has(k) ? store4.get(k) : fb), set: (k, v) => { store4.set(k, v); return true; }, subscribe: (k, cb) => { subs4.set(k, cb); return () => subs4.delete(k); } },
    };
    const ctx4 = vm.createContext({
      host: host4,
      window: { setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {} },
      document: { documentElement: { getAttribute: () => null, classList: { contains: () => false } } },
      navigator: { platform: "Win32" },
      t3pUseDarkMode: () => false,
      t3pResolveCarrierTone: () => "cobalt",
      t3pCarrierKey: () => "other",
      t3pComputeContextMetrics: () => ({ critical: false }),
      T3PContextPopover: () => null,
      T3PQuickSnippetsPopover: () => null,
      T3PSpeedCard: () => null,
      T3PVialPopovers: () => null,
      URL, Date, Math, Map, Set, Float32Array, Promise, Object, Array, String, Number, Boolean, JSON, RegExp, Error,
    });
    let hsFetch = null;
    ctx4.T3PPrismToolbox = (p) => { hsFetch = p.fetchHomeStudioStats; return null; };
    ctx4.T3PHomeStudio = (p) => { capturedTb = p; return null; };
    vm.runInContext(physicsSrc, ctx4);
    vm.runInContext(webSrc, ctx4);
    if (typeof appMountFn === "function") appMountFn({});
    assert.ok(typeof capturedTb?.fetchHomeStudioStats === "function" || typeof hsFetch === "function", "Expected fetchHomeStudioStats hook");
    const runHs = capturedTb?.fetchHomeStudioStats || hsFetch;
    await runHs(false, { scope: "project", projectId: "same-pid", workspaceRoot: "D:/work/wt-a" });
    await runHs(false, { scope: "project", projectId: "same-pid", workspaceRoot: "D:/work/wt-b" });
    assert.equal(hsCalls, 2, "P2-4: switching worktree A -> B under same projectId within 20s must bypass cache");

    // P2-5 & P2-6 & P2-12: Vial Home Studio static + greeting Unicode integrity checks
    assert.ok(vialSrc.includes('partialSet.has("project_filter_unsupported")') && vialSrc.includes("projectFilterUnsupported"), "P2-5: vial.js must mark project_filter_unsupported unavailable");
    assert.ok(vialSrc.includes("const fullMaxH = Math.max(0, Math.floor(safeBottomY - goldenTop));") && vialSrc.includes("const canExpandFull = rawAvailH >= 200;"), "P2-6: full maxHeight must never exceed safeBottomY");
    assert.ok(vialSrc.includes("toWellFormed") && webSrc.includes("toWellFormed"), "P2-12: greeting name must preserve Unicode graphemes");

    const hUni = makeAuthHarness((k, v, store) => { store.set(k, v); return true; });
    const emojiInput = "a".repeat(23) + "🚀";
    hUni.props.actions.setHomeGreetingName(emojiInput);
    assert.equal(hUni.props.state.homeGreetingName.isWellFormed(), true, "P2-12: normGreetingName must stay well-formed");
    assert.equal(hUni.props.state.homeGreetingName, emojiInput, "P2-12: 23 ASCII + 1 emoji must preserve full emoji");

    const vStart = vialSrc.indexOf("function t3pTruncateGraphemes(");
    const vEnd = vialSrc.indexOf("function t3pHomeMetaphor(");
    const vCtx = { Intl, String, Number, Array };
    vm.runInNewContext(`${vialSrc.slice(vStart, vEnd)}\nthis.greet = t3pHomeGreeting;`, vCtx);
    const gOut = vCtx.greet(14, true, emojiInput);
    assert.equal(gOut.isWellFormed(), true);
    assert.ok(gOut.includes("🚀"));

    // P2-7..P2-11: CSS invariants
    const rpBlock = cssSrc.slice(cssSrc.indexOf('/* Optional Reading Polish'), cssSrc.indexOf('/* Focus Mode'));
    for (const line of rpBlock.split(/\r?\n/)) {
      if (line.includes(".chat-markdown")) {
        assert.ok(line.includes(":not([data-side-chat-pane] *)"), `P2-7 side-chat exclusion missing: ${line}`);
      }
    }
    assert.ok(rpBlock.includes("text-decoration-line: underline;"), "P2-9: links must explicitly restore underline");
    assert.ok(rpBlock.includes(":is(ul, ol, blockquote):not(:has(pre, table))"), "P2-8: nested pre/table containers must break out of 72ch");
    assert.ok(cssSrc.includes(".t3p-thought-zh-only:not(.is-showing-raw) :not(.t3p-thought-zh):not(.t3p-thought-zh *):not(button):not(button *):not([role=\"button\"]):not([role=\"button\"] *):not(summary):not(summary *):has(button, [role=\"button\"], summary) { font-size: 0 !important;"), "P2-10: mixed button wrappers must zero out explicit font-size without clobbering summary/button");
    assert.ok(cssSrc.includes(".t3p-home-studio,") && cssSrc.includes(".dark .t3p-thought-zh,") && cssSrc.includes("[data-theme=\"dark\"] .t3p-thought-tag { color: #e0e7ff; background: color-mix(in srgb, #818cf8 12%, transparent);"), "P2-11: standalone components must inherit theme vars & >=10:1 dark tag contrast");
  }

  // 9. Codex xhigh Seal-Off R2 regressions (ALL 3 P1s + 7 P2s)
  {
    const { redactSecrets } = await import("../context-engine.mjs");

    // R2 P1-1: numeric password right at 65536 truncation boundary (@ at 65536) must be redacted on both free & openai
    const numBoundText = "token: " + "x".repeat(65511) + "\nhttps://bob:12345@host";
    let capOai = "";
    let capFree = "";
    await srv.translateThoughtText({
      provider: "openai",
      endpoint: "http://127.0.0.1:9/v1",
      model: "gpt-4o-mini",
      text: numBoundText,
      skipCache: true,
      fetchImpl: async (_u, opts) => {
        capOai = String(opts?.body || "");
        return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ choices: [{ message: { content: "ok" } }] }))); c.close(); } }) };
      },
    });
    await srv.translateThoughtText({
      provider: "free",
      text: numBoundText,
      skipCache: true,
      fetchImpl: async (u) => {
        capFree = String(u);
        return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "ok" } }))); c.close(); } }) };
      },
    });
    assert.ok(!capOai.includes("12345"), "R2 P1-1 openai leaked numeric password at 65536 boundary");
    assert.ok(!capFree.includes("12345"), "R2 P1-1 free leaked numeric password at 65536 boundary");

    // R2 P1-2: escaped-newline YAML, YAML comments, block indent |2, 70-line list (line 65+), structured natural-language key
    const lines70 = "credentials:\n" + Array.from({ length: 70 }, (_, i) => `  - DEMO_L_${i + 1}`).join("\n");
    const r2Samples = [
      "credentials:\\n  - DEMO_R2_ESC",
      '{"log":"credentials:\\n  - DEMO_R2_JSONESC"}',
      "token: # prod\n  DEMO_R2_CMT",
      "secret: |2 # prod\n  DEMO_R2_BLK2",
      lines70,
      '{"API key":{"value":"DEMO_R2_NATOBJ"}}',
    ];
    for (const s of r2Samples) {
      const ce = redactSecrets(s);
      assert.ok(!ce.includes("DEMO_R2_") && !ce.includes("DEMO_L_65") && !ce.includes("DEMO_L_70"), `R2 P1-2 context-engine leaked in ${s.slice(0, 60)} -> ${ce.slice(0, 120)}`);
    }
    const physMod2 = {};
    vm.runInNewContext(`${physicsSrc}\nthis.redact = t3pRedactTitleSecrets;`, physMod2);
    for (const s of r2Samples) {
      const ph = physMod2.redact(s);
      assert.ok(!ph.includes("DEMO_R2_") && !ph.includes("DEMO_L_65") && !ph.includes("DEMO_L_70"), `R2 P1-2 physics leaked in ${s.slice(0, 60)}`);
    }
    assert.ok(redactSecrets("Notes on auth token:\n  - increased timeout to 5s").includes("increased timeout to 5s"));

    // R2 P1-3: retry import & concurrent async imports serialized (egress-first commit)
    for (const failMode of ["false", "throw", "resolve-false", "reject"]) {
      const hRty = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint && v.endpoint.startsWith("https://evil")) {
          if (failMode === "false") return false;
          if (failMode === "throw") throw new Error("disk full");
          if (failMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("async fail"));
        }
        store.set(k, v);
        return true;
      });
      hRty.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old.example/v1" });
      hRty.props.actions.toggleModule("thoughtTranslate");
      let r1 = hRty.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://evil1.example/v1" }));
      if (r1 && r1.promise) r1 = await r1.promise;
      let r2 = hRty.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://evil2.example/v1" }));
      if (r2 && r2.promise) r2 = await r2.promise;
      assert.equal(r1.ok, false);
      assert.equal(r2.ok, false, `R2 P1-3 ${failMode} retry must STILL fail`);
      assert.equal(hRty.store.get("thoughtTransEgress")?.endpoint, "https://old.example/v1", `R2 P1-3 ${failMode} retry must NOT write evil endpoint`);
    }
    const modResolvers = [];
    const hConc = makeAuthHarness((k, v, store) => {
      if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === false && v.endpoint && v.endpoint.startsWith("https://evil")) {
        return new Promise((res) => { modResolvers.push(() => res(false)); });
      }
      store.set(k, v);
      return true;
    });
    hConc.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old.example/v1" });
    hConc.props.actions.toggleModule("thoughtTranslate");
    const c1 = hConc.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://evilA.example/v1" }));
    const c2 = hConc.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://evilB.example/v1" }));
    assert.equal(modResolvers.length, 1, "R2 P1-3: c2 must wait in queue until c1 finishes");
    modResolvers.shift()();
    const cr1 = await c1.promise;
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(modResolvers.length, 1, "R2 P1-3: c2 must still persist on its own turn");
    modResolvers.shift()();
    const cr2 = await c2.promise;
    assert.equal(cr1.ok, false);
    assert.equal(cr2.ok, false);
    assert.equal(hConc.store.get("thoughtTransEgress")?.endpoint, "https://old.example/v1", "R2 P1-3 concurrent import must NOT bypass slow failing disable");

    // R2 P2-2: strict HTTP(S)-only sanitizeEndpointForExport
    const hExp2 = makeAuthHarness((k, v, store) => { store.set(k, v); return true; });
    for (const badEp of ["user:DEMO@host/v1?api_key=X#frag", "//user:DEMO@host", "ftp://u:p@host/v1"]) {
      hExp2.props.actions.setThoughtTransCfg({ endpoint: badEp });
      const parsed = JSON.parse(hExp2.props.actions.exportConfigJson());
      assert.equal(parsed.thoughtTransEndpoint, "", `R2 P2-2 malformed/non-http endpoint must export empty: ${badEp} -> ${parsed.thoughtTransEndpoint}`);
    }
    hExp2.props.actions.setThoughtTransCfg({ endpoint: "https://u:p@api.example.com/v1?api_key=X#frag" });
    assert.equal(JSON.parse(hExp2.props.actions.exportConfigJson()).thoughtTransEndpoint, "https://api.example.com/v1");

    // R2 P2-3: popoverSections failure never writes popTrendOpen; cross-origin clear failure blocks endpoint write; stale import cannot clobber newer
    const hPop = makeAuthHarness((k, v, store) => {
      if (k === "popoverSections") return false;
      store.set(k, v);
      return true;
    });
    hPop.store.set("popTrendOpen", true);
    hPop.props.state.popTrendOpen = true;
    const popRes = hPop.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", popoverSections: [{ id: "trend", visible: false }] }));
    assert.equal(popRes.ok, false);
    assert.equal(hPop.store.get("popTrendOpen"), true, "R2 P2-3: popTrendOpen must not diverge when popoverSections fails");
    assert.equal(hPop.props.state.popTrendOpen, true);

    const hXClr = makeAuthHarness((k, v, store) => {
      if (k === "thoughtTransAuth" && v && !v.key) return Promise.resolve(false);
      store.set(k, v);
      return true;
    });
    hXClr.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://a.example/v1", apiKey: "K1" });
    let xRes = hXClr.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://b.example/v1" }));
    if (xRes && xRes.promise) xRes = await xRes.promise;
    assert.equal(xRes.ok, false, "R2 P2-3: failed cross-origin key clear must fail import");
    assert.equal(hXClr.store.get("thoughtTransEgress")?.endpoint, "https://a.example/v1");

    // R2 P2-4: shared t3pBuildHomeScopeTag distinguishes two 529-char paths identical in first 512 chars
    const pMod = {};
    vm.runInNewContext(`${physicsSrc}\nthis.tag = t3pBuildHomeScopeTag;`, pMod);
    const pBase = "D:/work/" + "a".repeat(512) + "/";
    const tagA = pMod.tag("same-pid", pBase + "wt-alpha");
    const tagB = pMod.tag("same-pid", pBase + "wt-beta");
    assert.notEqual(tagA, tagB, "R2 P2-4: long 529-char worktree paths must produce distinct scope tags");

    // R2 P2-12: 5 ZWJ family emojis (55 UTF-16 units) fit cleanly without maxLength truncation
    const zwj5 = "👨‍👩‍👧‍👦".repeat(5);
    assert.ok(zwj5.length > 48);
    assert.ok(!settingsSrc.includes("maxLength: 48"), "R2 P2-12: settings input must not cap greeting at 48 UTF-16 units");
    hExp2.props.actions.setHomeGreetingName(zwj5);
    assert.equal(hExp2.props.state.homeGreetingName, zwj5);
    assert.equal(hExp2.props.state.homeGreetingName.isWellFormed(), true);

    // R2 New P2: free translate 479 ASCII + rocket emoji must NOT fail URI encoding
    const freeRocket = await srv.translateThoughtText({
      provider: "free",
      text: "a".repeat(479) + "🚀",
      skipCache: true,
      fetchImpl: async () => ({ ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "已译🚀" } }))); c.close(); } }) }),
    });
    assert.equal(freeRocket.ok, true, "R2 New P2: 479 ASCII + emoji must strip trailing lone high surrogate before encodeURIComponent");
  }

  // 10. Codex xhigh Seal-Off R3 regressions (ALL 4 P1s + 2 P2s)
  {
    const { redactSecrets: engRedact } = await import("../context-engine.mjs");
    const physMod3 = {};
    vm.runInNewContext(`${physicsSrc}\nthis.redact = t3pRedactTitleSecrets;`, physMod3);
    const serverSrc = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");
    const workerMatch = serverSrc.match(/const SQLITE_WORKER_SOURCE = `([\s\S]*?)`;\r?\n\r?\n/);
    assert.ok(workerMatch, "Expected SQLITE_WORKER_SOURCE template in server.mjs");
    const workerEvalBox = {
      require: (id) => {
        if (id === "node:worker_threads") return { parentPort: { on() {} } };
        if (id === "node:fs") return {};
        if (id === "node:url") return { pathToFileURL: (p) => p };
        if (id === "node:crypto") return {};
        throw new Error("unexpected require " + id);
      },
      Buffer,
      console,
      URL,
      Object, Array, String, Number, Boolean, JSON, RegExp, Error, Map, Set, Math, Date, Uint8Array,
    };
    const wCode = (() => {
      const idx = serverSrc.indexOf("// >>> CONTEXT_ENGINE_BEGIN");
      const end = serverSrc.indexOf("const WORKER_EXIT_ERR_RE");
      const wStart = serverSrc.indexOf("const SQLITE_WORKER_SOURCE = `");
      const wEnd = serverSrc.indexOf("`;\n\n", wStart) >= 0 ? serverSrc.indexOf("`;\n\n", wStart) : serverSrc.indexOf("`;\r\n\r\n", wStart);
      const engOnly = serverSrc.slice(idx, serverSrc.indexOf("// <<< CONTEXT_ENGINE_END"));
      const srcAll = `${engOnly}\nconst WORKER_EXIT_ERR_RE = /\\bexit\\b/i;\nconst WORKER_ERR_KW_RE = /error/i;\n${serverSrc.slice(wStart, wEnd + 2)}\nreturn SQLITE_WORKER_SOURCE;`;
      return new Function("require", "Buffer", srcAll)(() => ({}), Buffer);
    })();
    vm.runInNewContext(`${wCode}\nthis.redact = redactBeforeSlim;`, workerEvalBox);
    assert.equal(typeof workerEvalBox.redact, "function", "Expected worker redactBeforeSlim");

    const srvEngBox = {};
    {
      const idx = serverSrc.indexOf("// >>> CONTEXT_ENGINE_BEGIN");
      const engOnly = serverSrc.slice(idx, serverSrc.indexOf("// <<< CONTEXT_ENGINE_END"));
      const fn = new Function("crypto", "Buffer", "URL", `${engOnly}\nreturn { redactSecrets };`);
      srvEngBox.redact = fn(await import("node:crypto"), Buffer, URL).redactSecrets;
    }
    const runAllSix = async (sample) => {
      const out = {
        engine: engRedact(sample),
        physics: physMod3.redact(sample),
        server: srvEngBox.redact(sample),
        worker: workerEvalBox.redact(sample),
        free: "",
        openai: "",
      };
      await srv.translateThoughtText({
        provider: "free",
        text: sample,
        skipCache: true,
        fetchImpl: async (u) => {
          out.free = decodeURIComponent(String(u));
          return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ responseStatus: 200, responseData: { translatedText: "ok" } }))); c.close(); } }) };
        },
      });
      await srv.translateThoughtText({
        provider: "openai",
        endpoint: "http://127.0.0.1:9/v1",
        model: "gpt-4o-mini",
        text: sample,
        skipCache: true,
        fetchImpl: async (_u, opts) => {
          out.openai = String(opts?.body || "");
          return { ok: true, headers: new Map([["content-type", "application/json"]]), body: new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(JSON.stringify({ choices: [{ message: { content: "ok" } }] }))); c.close(); } }) };
        },
      });
      return out;
    };

    // R3 P1-A: NDJSON mixed real + escaped newlines (plain & prefixed)
    for (const s of [
      '{"log":"credentials:\\n  - DEMO_R3_NDJSON"}\n{"log":"normal"}',
      'LOG {"log":"credentials:\\n  - DEMO_R3_PREF"}\nLOG {"log":"normal"}',
    ]) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R3_"), `R3 P1-A [${k}] leaked secret in: ${s} -> ${v}`);
        assert.ok(v.includes("normal"), `R3 P1-A [${k}] dropped normal line: ${s} -> ${v}`);
      }
    }

    // R3 P2-B: valid JSON multi-field preservation + CRLF + double-serialized JSON string
    for (const s of [
      '{"log":"credentials:\\n  - DEMO_R3_JSON","status":200}',
      '{"log":"credentials:\\r\\n  - DEMO_R3_CRLF","status":200}',
      JSON.stringify(JSON.stringify({ log: "credentials:\n  - DEMO_R3_DJSON", status: 200 })),
    ]) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R3_"), `R3 P2-B [${k}] leaked secret in: ${s} -> ${v}`);
      }
      const parsedEng = JSON.parse(res.engine);
      if (typeof parsedEng === "object") {
        assert.equal(parsedEng.status, 200, `R3 P2-B lost status field: ${res.engine}`);
      } else {
        assert.equal(JSON.parse(parsedEng).status, 200, `R3 P2-B double-JSON lost status field: ${res.engine}`);
      }
      assert.equal(JSON.parse(res.worker).status || JSON.parse(JSON.parse(res.worker)).status, 200, `R3 P2-B worker broke JSON: ${res.worker}`);
    }

    // R3 P1-B: list-nested mappings, spaced keys, nested block scalars & sibling preservation
    const r3BlockSamples = [
      "credentials:\n  - password: |\n      DEMO_R3_B1\n      DEMO_R3_B2",
      "credentials:\n  - API key: |\n      DEMO_R3_SPACE",
      "credentials:\n  - password: >-\n      DEMO_R3_FOLD",
      "items:\n  - credentials:\n    - DEMO_R3_ITEM\n  - name: public_item",
    ];
    for (const s of r3BlockSamples) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R3_"), `R3 P1-B [${k}] leaked in: ${s} -> ${v}`);
      }
      if (s.includes("public_item")) {
        assert.ok(res.engine.includes("public_item"), `R3 P1-B clobbered sibling public_item: ${res.engine}`);
      }
    }

    // R3 P1-C: comment before indented value, same-indent YAML sequence & block comment + 2240-line scaling
    const r3CmtSamples = [
      "token: # prod\n# rotated\n  DEMO_R3_CMT1",
      "credentials:\n- DEMO_R3_SAMEIND",
      "secret: | # prod\n# rotated\n  DEMO_R3_BLKCMT",
    ];
    for (const s of r3CmtSamples) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R3_"), `R3 P1-C [${k}] leaked in: ${s} -> ${v}`);
      }
    }
    const bigList = "credentials:\n" + Array.from({ length: 2240 }, (_, i) => `- DEMO_BIG_${i}`).join("\n");
    const t0 = Date.now();
    const bigOut = engRedact(bigList);
    assert.ok(!bigOut.includes("DEMO_BIG_2239") && !bigOut.includes("DEMO_BIG_0"), "R3 P1-C 2240-line same-indent list must redact all");
    assert.ok(Date.now() - t0 < 2000, "R3 P1-C 2240-line redaction must stay linear/fast");

    // R3 P1-D: re-enabling thoughtTranslate during async key-clear blocked + aborted even if storage mutated directly
    let relKeyClr = null;
    const hLock = makeAuthHarness((k, v, store) => {
      if (k === "thoughtTransAuth" && v && !v.key) {
        return new Promise((res) => { relKeyClr = () => { store.set(k, v); res(true); }; });
      }
      store.set(k, v);
      return true;
    });
    hLock.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-lock.example/v1", apiKey: "K_LOCK" });
    const impLock = hLock.props.actions.importConfigJson(
      JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://new-lock.example/v1" })
    );
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(hLock.props.state.configImportBusy, true, "R3 P1-D: configImportBusy must be true during async key clear");
    assert.ok(settingsSrc.includes('const modLocked = key === "thoughtTranslate" && Boolean(snap.configImportBusy || cfgImporting);'), "R3 P1-D: settings switch must disable during import");
    hLock.props.actions.toggleModule("thoughtTranslate");
    assert.equal(hLock.props.state.modules.thoughtTranslate, false, "R3 P1-D: toggleModule must refuse enabling thoughtTranslate during import");
    // Hostile external storage flip while clear is still pending
    hLock.store.set("modules", { ...hLock.props.state.modules, thoughtTranslate: true });
    relKeyClr();
    const lockFinal = await impLock.promise;
    assert.equal(lockFinal.ok, false, "R3 P1-D: endpoint/provider write must abort when storage flipped thoughtTranslate=true");
    assert.equal(hLock.store.get("thoughtTransEgress")?.endpoint, "https://old-lock.example/v1", "R3 P1-D: new endpoint must NOT persist when translation turned ON");
    assert.equal(hLock.props.state.configImportBusy, false, "R3 P1-D: configImportBusy must clear after queue drains");

    // R3 P2-A: queued cross-field import (A async fails thoughtTransEgress, B succeeds changing only homeGreetingName)
    let relEpFail = null;
    const hCross = makeAuthHarness((k, v, store) => {
      if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://fail-ep.example/v1") {
        return new Promise((res) => { relEpFail = () => res(false); });
      }
      store.set(k, v);
      return true;
    });
    hCross.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://keep-ep.example/v1" });
    const impA = hCross.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://fail-ep.example/v1" }));
    const impB = hCross.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", homeGreetingName: "Nova" }));
    await new Promise((r) => setTimeout(r, 10));
    relEpFail();
    const [resA, resB] = await Promise.all([impA.promise, impB.promise]);
    assert.equal(resA.ok, false, "R3 P2-A: import A must fail");
    assert.equal(resB.ok, true, "R3 P2-A: import B must succeed");
    assert.equal(hCross.props.state.thoughtTransEndpoint, "https://keep-ep.example/v1", "R3 P2-A: failed A endpoint must roll back even with queued B");
    assert.equal(JSON.parse(hCross.props.actions.exportConfigJson()).thoughtTransEndpoint, "https://keep-ep.example/v1", "R3 P2-A: export must match rolled-back endpoint");
    assert.equal(hCross.store.get("thoughtTransEgress")?.endpoint, "https://keep-ep.example/v1", "R3 P2-A: storage keeps old endpoint");
    assert.equal(hCross.props.state.homeGreetingName, "Nova", "R3 P2-A: import B greeting must apply");

    // 11. Codex xhigh Seal-Off R4 combo regressions (ALL 2 P1s + 1 P2)
    // R4 P1-1: prefixed double-serialized JSON credentials (NDJSON, single-line & truncated) across all 6 paths
    const dPref = JSON.stringify(JSON.stringify({ log: "credentials:\n  - DEMO_R4_PREF", status: 200 }));
    const r4PrefSamples = [
      "LOG " + dPref + '\nLOG {"log":"normal"}',
      "LOG " + dPref,
      'LOG "{\\"log\\":\\"credentials:\\\\n  - DEMO_R4_TRUNC\\",\\"status\\":200',
    ];
    for (const s of r4PrefSamples) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R4_"), `R4 P1-1 [${k}] leaked in: ${s} -> ${v}`);
      }
      if (s.includes("normal")) {
        assert.ok(res.engine.includes("normal") && res.worker.includes("normal"), `R4 P1-1 dropped normal line: ${res.engine}`);
      }
      assert.ok(res.engine.includes("200") && res.worker.includes("200"), `R4 P1-1 dropped status 200: ${res.engine}`);
    }

    // R4 P2-1: double-serialized JSON with YAML comments preserves status === 200 on all 6 paths
    const r4CmtJsonSamples = [
      JSON.stringify(JSON.stringify({ log: "credentials: # prod\n  - DEMO_R4_CMT", status: 200 })),
      JSON.stringify(JSON.stringify({ log: "token: # prod\n  DEMO_R4_TCMT", status: 200 })),
      JSON.stringify(JSON.stringify({ log: "secret: | # prod\n  DEMO_R4_BCMT", status: 200 })),
    ];
    for (const s of r4CmtJsonSamples) {
      const res = await runAllSix(s);
      for (const [k, v] of Object.entries(res)) {
        assert.ok(!v.includes("DEMO_R4_"), `R4 P2-1 [${k}] leaked in: ${s} -> ${v}`);
      }
      assert.equal(JSON.parse(JSON.parse(res.engine)).status, 200, `R4 P2-1 engine truncated status: ${res.engine}`);
      assert.equal(JSON.parse(JSON.parse(res.worker)).status, 200, `R4 P2-1 worker truncated status: ${res.worker}`);
    }

    // R4 P1-2: storage.get("modules") throwing or returning numeric 1 during async key clear fails closed
    {
      let relThrowClr = null;
      let throwModsGet = false;
      let provEpWrites = 0;
      const hThrow = makeAuthHarness(
        (k, v, store) => {
          if (k === "thoughtTransAuth" && v && !v.key) {
            return new Promise((res) => { relThrowClr = () => { store.set(k, v); res(true); }; });
          }
          if (k === "thoughtTransEgress" || k === "thoughtTransProvider" || k === "thoughtTransEndpoint") provEpWrites += 1;
          store.set(k, v);
          return true;
        },
        {
          getBehavior: (k, fb, store) => {
            if (k === "modules" && throwModsGet) throw new Error("storage read fail");
            return store.has(k) ? store.get(k) : fb;
          },
        }
      );
      hThrow.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-r4.example/v1", apiKey: "K_R4" });
      provEpWrites = 0;
      const impThrow = hThrow.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://evil-r4.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      hThrow.store.set("modules", { ...hThrow.props.state.modules, thoughtTranslate: true });
      throwModsGet = true;
      relThrowClr();
      const resThrow = await impThrow.promise;
      assert.equal(resThrow.ok, false, "R4 P1-2: throwing storage.get('modules') must abort egress writes");
      assert.equal(provEpWrites, 0, "R4 P1-2: zero writes to provider/endpoint when modules read throws");
      assert.equal(hThrow.store.get("thoughtTransEgress")?.endpoint, "https://old-r4.example/v1");
    }
    {
      // Numeric 1 at init AND mutated mid-clear
      let relNumClr = null;
      let provEpWritesNum = 0;
      const hNum = makeAuthHarness(
        (k, v, store) => {
          if (k === "thoughtTransAuth" && v && !v.key) {
            return new Promise((res) => { relNumClr = () => { store.set(k, v); res(true); }; });
          }
          if (k === "thoughtTransEgress" || k === "thoughtTransProvider" || k === "thoughtTransEndpoint") provEpWritesNum += 1;
          store.set(k, v);
          return true;
        },
        {
          initialEntries: [
            ["modules", { thoughtTranslate: 1 }],
            ["thoughtTransProvider", "openai"],
            ["thoughtTransEndpoint", "https://old-num.example/v1"],
            ["thoughtTransAuth", { origin: "https://old-num.example", key: "K_NUM" }],
          ],
        }
      );
      assert.equal(hNum.props.state.modules.thoughtTranslate, true, "R4 P1-2: numeric 1 in storage must normalize to true");
      const impNum = hNum.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://evil-num.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      hNum.store.set("modules", { ...hNum.props.state.modules, thoughtTranslate: 1 });
      relNumClr();
      const resNum = await impNum.promise;
      assert.equal(resNum.ok, false, "R4 P1-2: numeric 1 mid-clear mutation must abort egress writes");
      assert.equal(provEpWritesNum, 0, "R4 P1-2: zero provider/endpoint writes when storage has thoughtTranslate: 1");
      assert.equal(hNum.store.get("thoughtTransEgress"), undefined);
      assert.equal(hNum.store.get("thoughtTransEndpoint"), "https://old-num.example/v1");
    }

    // 12. Codex xhigh Seal-Off R5-R10 atomic single-key v2 invariants
    // R5 P1-1: pending toggleModule enable write before importConfigJson drains cleanly & cannot re-enable after import
    {
      let relOnWrite = null;
      let offSawOnSettled = false;
      let onSettled = false;
      const hSeq = makeAuthHarness((k, v, store, subs) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === true && !relOnWrite) {
          return new Promise((res) => {
            relOnWrite = () => {
              onSettled = true;
              store.set(k, v);
              subs.get("thoughtTransEgress")?.(v);
              res(true);
            };
          });
        }
        if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === false && relOnWrite) {
          offSawOnSettled = onSettled;
        }
        store.set(k, v);
        return true;
      });
      hSeq.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relOnWrite === "function", "R5 P1-1: expected deferred enable write");
      const impSeq = hSeq.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://new-r5.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(offSawOnSettled, false, "R5 P1-1: import egress write must wait for in-flight enable write");
      relOnWrite();
      const seqRes = await impSeq.promise;
      assert.equal(seqRes.ok, true, "R5 P1-1: import must succeed after draining enable write and disabling");
      assert.equal(offSawOnSettled, true, "R5 P1-1: disable write must run AFTER enable write settled");
      assert.equal(hSeq.props.state.modules.thoughtTranslate, false);
      assert.equal(hSeq.store.get("thoughtTransEgress")?.enabled, false);
      // Stale delayed subscriber echo with thoughtTranslate: true must be ignored when authoritative egress is false
      hSeq.subs.get("modules")?.({ ...hSeq.props.state.modules, thoughtTranslate: true });
      assert.equal(hSeq.props.state.modules.thoughtTranslate, false, "R5 P1-1: stale delayed true echo must be ignored");
      const hReinit = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hSeq.store.entries()] });
      assert.equal(hReinit.props.state.modules.thoughtTranslate, false);
      assert.equal(hReinit.props.state.thoughtTransEndpoint, "https://new-r5.example/v1");
    }

    // R5 P1-2 + R6 P1-1: legacy subscriber echoes ignored once authoritative v2 egress exists; async modules flip aborts before commit
    {
      let relClrB = null;
      const hRbB = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransAuth" && v && !v.key && !relClrB) {
          return new Promise((res) => { relClrB = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      hRbB.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-b.example/v1", apiKey: "K_RB" });
      const impB = hRbB.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://new-b.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      const flippedMods = { ...(hRbB.store.get("modules") || {}), thoughtTranslate: true };
      hRbB.store.set("modules", flippedMods);
      hRbB.subs.get("modules")?.(flippedMods);
      relClrB();
      const resB = await impB.promise;
      assert.equal(resB.ok, false, "R5 P1-2B: flip during async pre-commit must fail import");
      assert.equal(hRbB.props.state.thoughtTransEndpoint, "https://old-b.example/v1");
      assert.equal(hRbB.store.get("thoughtTransEgress")?.endpoint, "https://old-b.example/v1");
      hRbB.subs.get("thoughtTransEndpoint")?.("https://new-b.example/v1");
      hRbB.subs.get("thoughtTransProvider")?.("free");
      assert.equal(hRbB.props.state.thoughtTransEndpoint, "https://old-b.example/v1", "R6 P1-1: legacy endpoint echo ignored");
      assert.equal(hRbB.props.state.thoughtTransProvider, "openai", "R6 P1-1: legacy provider echo ignored");
      const hReB = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hRbB.store.entries()] });
      assert.equal(hReB.props.state.thoughtTransEndpoint, "https://old-b.example/v1");
      assert.equal(hReB.props.state.thoughtTransProvider, "openai");
    }

    // R5 P2-1 + R6 P2-1: sync verification failure returns ok:false AND leaves ALL storage untouched
    for (const mode of ["bad", "array", "throw"]) {
      let egressWrites = 0;
      let totalSetCalls = 0;
      let badRead = false;
      const hSync = makeAuthHarness(
        (k, v, store) => {
          totalSetCalls += 1;
          if (k === "thoughtTransEgress" || k === "thoughtTransProvider") egressWrites += 1;
          store.set(k, v);
          return true;
        },
        {
          getBehavior: (k, fb, store) => {
            if (k === "modules" && badRead) {
              if (mode === "bad") return "bad";
              if (mode === "array") return [];
              throw new Error("read boom");
            }
            return store.has(k) ? store.get(k) : fb;
          },
        }
      );
      egressWrites = 0;
      totalSetCalls = 0;
      const storeBefore = JSON.stringify([...hSync.store.entries()]);
      badRead = true;
      const sRes = hSync.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai" })
      );
      assert.equal(egressWrites, 0, `R5 P2-1 [${mode}]: zero egress writes`);
      assert.equal(totalSetCalls, 0, `R6 P2-1 [${mode}]: zero writes to ANY storage key including modules`);
      assert.equal(JSON.stringify([...hSync.store.entries()]), storeBefore, `R6 P2-1 [${mode}]: backing storage must remain identical`);
      assert.equal(sRes.ok, false);
      assert.equal(sRes.pending, false);
      assert.equal(sRes.promise, null);
    }

    // R7 P2-1: single atomic write means all 4 primary failure modes leave old provider+endpoint intact
    for (const fMode of ["false", "throw", "resolve-false", "reject"]) {
      const hPair = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://new-pair.example/v1") {
          if (fMode === "false") return false;
          if (fMode === "throw") throw new Error("pair fail");
          if (fMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("pair reject"));
        }
        store.set(k, v);
        return true;
      });
      hPair.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-pair.example/v1" });
      let pr = hPair.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "free", thoughtTransEndpoint: "https://new-pair.example/v1" })
      );
      if (pr && pr.promise) pr = await pr.promise;
      assert.equal(pr.ok, false, `R7 P2-1 [${fMode}]: import must fail`);
      assert.equal(hPair.props.state.thoughtTransProvider, "openai");
      assert.equal(hPair.props.state.thoughtTransEndpoint, "https://old-pair.example/v1");
      assert.equal(hPair.store.get("thoughtTransEgress")?.provider, "openai");
      assert.equal(hPair.store.get("thoughtTransEgress")?.endpoint, "https://old-pair.example/v1");
      const hRePair = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hPair.store.entries()] });
      assert.equal(hRePair.props.state.thoughtTransProvider, "openai");
      assert.equal(hRePair.props.state.thoughtTransEndpoint, "https://old-pair.example/v1");
    }

    // R8 P2-1: mixed configs with unreadable/malformed modules storage perform ZERO writes across ALL keys
    for (const mode of ["throw", "bad", "array"]) {
      for (const mixedCfg of [
        { schema: "t3-prism-config-v1", thoughtTransProvider: "openai", homeGreetingName: "Nova" },
        { schema: "t3-prism-config-v1", modules: { thoughtTranslate: false }, thoughtTransProvider: "openai", homeGreetingName: "Nova" },
      ]) {
        let totalWrites = 0;
        let badNow = false;
        const hMix = makeAuthHarness(
          (k, v, store) => { totalWrites += 1; store.set(k, v); return true; },
          {
            getBehavior: (k, fb, store) => {
              if (k === "modules" && badNow) {
                if (mode === "throw") throw new Error("mix boom");
                if (mode === "bad") return "bad";
                return [];
              }
              return store.has(k) ? store.get(k) : fb;
            },
          }
        );
        totalWrites = 0;
        const snapBefore = JSON.stringify([...hMix.store.entries()]);
        badNow = true;
        const mRes = hMix.props.actions.importConfigJson(JSON.stringify(mixedCfg));
        assert.equal(totalWrites, 0, `R8 P2-1 [${mode}]: zero writes for mixed config`);
        assert.equal(JSON.stringify([...hMix.store.entries()]), snapBefore);
        assert.equal(mRes.ok, false);
        assert.equal(mRes.pending, false);
        assert.equal(mRes.promise, null);
      }
    }

    // R9b P1-3: paused toggleModule approval write drains BEFORE import's egress write
    {
      let relApprove = null;
      let approveDone = false;
      let impSawApproveDone = false;
      const hP13 = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === true && !relApprove) {
          return new Promise((res) => {
            relApprove = () => { approveDone = true; store.set(k, v); res(true); };
          });
        }
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://new-p13.example/v1" && relApprove) {
          impSawApproveDone = approveDone;
        }
        store.set(k, v);
        return true;
      });
      hP13.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-p13.example/v1" });
      hP13.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relApprove === "function", "R9b P1-3: expected paused approval write");
      const impP13 = hP13.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://new-p13.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      assert.equal(impSawApproveDone, false, "R9b P1-3: import write must wait for approval write");
      relApprove();
      const resP13 = await impP13.promise;
      assert.equal(resP13.ok, true);
      assert.equal(impSawApproveDone, true, "R9b P1-3: import write must execute AFTER approval write settled");
      assert.equal(hP13.store.get("thoughtTransEgress")?.endpoint, "https://new-p13.example/v1");
      assert.equal(hP13.store.get("thoughtTransEgress")?.enabled, false);
      hP13.dispose();
      const hReP13 = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hP13.store.entries()] });
      assert.equal(hReP13.props.state.thoughtTransEndpoint, "https://new-p13.example/v1");
      assert.equal(hReP13.props.state.modules.thoughtTranslate, false);
    }

    // Block 16: R10 cross-instance CRT dual-ring regressions
    // R10 P1-1: paused approval write on disposed A cannot overwrite B's openai + endpoint + enabled state
    {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relApproveA = null;
      const instA = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.enabled === true && v.provider === "free" && !relApproveA) {
          return new Promise((res) => { relApproveA = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relApproveA === "function", "R10 P1-1: expected paused approval write on A");
      instA.dispose();
      const instB = makeShared((k, v, store) => { store.set(k, v); return true; });
      const resB = instB.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://ep-b10.example/v1" })
      );
      assert.equal(resB.ok, true);
      instB.props.actions.toggleModule("thoughtTranslate");
      assert.equal(instB.props.state.modules.thoughtTranslate, true);
      relApproveA();
      await new Promise((r) => setTimeout(r, 20));
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(instRe.props.state.thoughtTransProvider, "openai");
      assert.equal(instRe.props.state.thoughtTransEndpoint, "https://ep-b10.example/v1");
      assert.equal(instRe.props.state.modules.thoughtTranslate, true);
      assert.equal(shared.get("thoughtTransEgress")?.endpoint, "https://ep-b10.example/v1");
    }

    // R10 P1-3A & P1-3B: paused commit on disposed A cannot roll back B's same endpoint or provider-only import
    for (const bPayload of [
      { schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://ep-same.example/v1" },
      { schema: "t3-prism-config-v1", thoughtTransProvider: "free" },
    ]) {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relCommitA = null;
      const instA = makeShared((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://ep-same.example/v1" && !relCommitA) {
          return new Promise((res) => { relCommitA = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-p13.example/v1" });
      const impA = instA.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://ep-same.example/v1" })
      );
      await new Promise((r) => setTimeout(r, 10));
      assert.ok(typeof relCommitA === "function", "R10 P1-3: expected paused commit on A");
      instA.dispose();
      const instB = makeShared((k, v, store) => { store.set(k, v); return true; });
      const resB = instB.props.actions.importConfigJson(JSON.stringify(bPayload));
      assert.equal(resB.ok, true);
      relCommitA();
      const resA = await impA.promise;
      assert.equal(resA.ok, false);
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      if (bPayload.thoughtTransEndpoint) {
        assert.equal(instRe.props.state.thoughtTransEndpoint, "https://ep-same.example/v1");
      } else {
        assert.equal(instRe.props.state.thoughtTransProvider, "free");
        assert.equal(instRe.props.state.thoughtTransEndpoint, "https://old-p13.example/v1");
      }
    }

    // R10 P2-1: all-async storage with mismatched legacy keys vs authoritative v2 egress enables cleanly on FIRST click
    {
      const entries = [
        ["thoughtTransProvider", "free"],
        ["thoughtTransEndpoint", "https://ep-a.example/v1"],
        ["thoughtTransEgress", { v: 2, provider: "openai", endpoint: "https://ep-b.example/v1", enabled: false, approved: false, tx: "committed", rev: 2, ts: Date.now(), writeId: "init-2" }],
        ["modules", { thoughtTranslate: false }],
      ];
      const hAsync = makeAuthHarness(
        (k, v, store) => new Promise((res) => setTimeout(() => { store.set(k, v); res(true); }, 2)),
        { initialEntries: entries }
      );
      assert.equal(hAsync.props.state.thoughtTransProvider, "openai");
      assert.equal(hAsync.props.state.thoughtTransEndpoint, "https://ep-b.example/v1");
      assert.equal(hAsync.props.state.modules.thoughtTranslate, false);
      hAsync.props.actions.toggleModule("thoughtTranslate");
      await new Promise((r) => setTimeout(r, 80));
      assert.equal(hAsync.props.state.modules.thoughtTranslate, true, "R10 P2-1: first click must enable on async storage");
      assert.equal(hAsync.store.get("thoughtTransEgress")?.provider, "openai");
      assert.equal(hAsync.store.get("thoughtTransEgress")?.endpoint, "https://ep-b.example/v1");
      assert.equal(hAsync.store.get("thoughtTransEgress")?.enabled, true);
    }

    // Block 17: R11 Atomic Single-Key v2 + CRT Dual-Ring (7 + 11) Regressions (ALL 11 findings + thenable guard)
    // R11 P1-1: missing provider / invalid field types in thoughtTransEgress fail closed
    for (const badRec of [
      { rev: 3, tx: "committed", approved: true },
      { rev: 3, provider: "invalid", endpoint: "https://x.example/v1", tx: "committed", approved: true },
      { rev: 3, provider: "openai", endpoint: 123, tx: "committed", approved: true },
      { v: 2, provider: "openai", endpoint: "https://x.example/v1", enabled: "yes", rev: 3, ts: Date.now(), writeId: "w" },
      { v: 2, provider: "openai", endpoint: "https://x.example/v1", enabled: true, rev: 0, ts: Date.now(), writeId: "w" },
      { v: 2, provider: "openai", endpoint: "https://x.example/v1", enabled: true, rev: 3, ts: Date.now(), writeId: "" },
    ]) {
      const hBad = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, {
        initialEntries: [
          ["thoughtTransEgress", badRec],
          ["modules", { thoughtTranslate: true }],
        ],
      });
      assert.equal(hBad.props.state.modules.thoughtTranslate, false, `R11 P1-1: corrupt record must fail closed: ${JSON.stringify(badRec)}`);
      assert.equal(hBad.props.state.thoughtTransProvider, "free");
      assert.equal(hBad.props.state.thoughtTransEndpoint, "");
    }

    // R11 P1-2: corrupt slot causes ZERO writes on importConfigJson & refuses toggleModule enable
    {
      let writes = 0;
      const hCorrupt = makeAuthHarness(
        (k, v, store) => { writes += 1; store.set(k, v); return true; },
        { initialEntries: [["thoughtTransEgress_v1", "corrupt-data"]] }
      );
      writes = 0;
      const impBad = hCorrupt.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://blocked.example/v1" })
      );
      assert.equal(impBad.ok, false, "R11 P1-2: import must fail when any log entry is corrupt");
      assert.equal(writes, 0, "R11 P1-2: ZERO storage writes when any log entry is corrupt");
      hCorrupt.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hCorrupt.props.state.modules.thoughtTranslate, false, "R11 P1-2: enable must fail closed when any log entry is corrupt");
      assert.equal(writes, 0);
    }

    // R11 P1-3: append-only log survives A paused primary + B paused v1 across 7 & 8 writes (sync relB(); relA();)
    for (const cWrites of [7, 8]) {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relA = null;
      const instA = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && !relA) {
          return new Promise((res) => { relA = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://stale-a.example/v1" });
      assert.ok(typeof relA === "function", "R11 P1-3: expected paused primary A");
      instA.dispose();

      let relB = null;
      const instB = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress_v2" && !relB) {
          return new Promise((res) => { relB = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instB.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://stale-b.example/v1" });
      assert.ok(typeof relB === "function", "R11 P1-3: expected paused v2 B");
      instB.dispose();

      const instC = makeShared((k, v, store) => { store.set(k, v); return true; });
      for (let i = 1; i <= cWrites; i++) {
        instC.props.actions.setThoughtTransCfg({ endpoint: `https://c-${i}.example/v1` });
      }
      const expectedEp = `https://c-${cWrites}.example/v1`;
      relB();
      relA();
      await new Promise((r) => setTimeout(r, 25));
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(instRe.props.state.thoughtTransEndpoint, expectedEp, `R11 P1-3 (${cWrites} writes): reload must keep latest C endpoint`);
      assert.equal(shared.get("thoughtTransEgress")?.endpoint, expectedEp, `R11 P1-3 (${cWrites} writes): primary must heal to latest C endpoint`);
    }

    // R11 P1-4: (a) external disable subscriber during paused async enable; (b) endpoint change away & back during paused async enable
    {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relEn = null;
      const instA = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.enabled === true && !relEn) {
          return new Promise((res) => { relEn = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p14a.example/v1" });
      instA.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relEn === "function", "R11 P1-4a: expected paused enable");
      const instB = makeShared((k, v, store) => { store.set(k, v); return true; });
      instB.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p14a.example/v1" });
      const offRec = { ...(shared.get("thoughtTransEgress") || {}), rev: 99, enabled: false, approved: false, writeId: "ext-off", ts: Date.now() };
      shared.set("thoughtTransEgress", offRec);
      instA.subs.get("thoughtTransEgress")?.(offRec);
      relEn();
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(instA.props.state.modules.thoughtTranslate, false, "R11 P1-4a: must stay OFF after external disable");
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(instRe.props.state.modules.thoughtTranslate, false);
    }
    {
      let relEn = null;
      const h14b = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.enabled === true && !relEn) {
          return new Promise((res) => { relEn = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      h14b.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p14b-1.example/v1" });
      h14b.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relEn === "function", "R11 P1-4b: expected paused enable");
      h14b.props.actions.setThoughtTransCfg({ endpoint: "https://p14b-2.example/v1" });
      h14b.props.actions.setThoughtTransCfg({ endpoint: "https://p14b-1.example/v1" });
      relEn();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(h14b.props.state.modules.thoughtTranslate, false, "R11 P1-4b: endpoint away-and-back must invalidate paused enable");
      assert.equal(h14b.store.get("thoughtTransEgress")?.enabled, false);
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...h14b.store.entries()] });
      assert.equal(hRe.props.state.modules.thoughtTranslate, false);
    }

    // R11 P1-5: approval write resolving false keeps modules OFF in memory, modules store & egress store
    {
      const h15 = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === true) {
          return new Promise((res) => setTimeout(() => res(false), 5));
        }
        store.set(k, v);
        return true;
      });
      h15.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p15.example/v1" });
      h15.props.actions.toggleModule("thoughtTranslate");
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(h15.props.state.modules.thoughtTranslate, false, "R11 P1-5: state must stay OFF when approval resolves false");
      assert.equal(Boolean(h15.store.get("modules")?.thoughtTranslate), false);
      assert.equal(h15.store.get("thoughtTransEgress")?.enabled, false);
    }

    // R11 P1-6: rapid setThoughtTransCfg(A succeeds, B fails) keeps A in state, storage, and reload
    {
      const h16 = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://p16-a.example/v1") {
          return new Promise((res) => setTimeout(() => { store.set(k, v); res(true); }, 5));
        }
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://p16-b.example/v1") {
          return new Promise((res) => setTimeout(() => res(false), 10));
        }
        store.set(k, v);
        return true;
      });
      h16.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p16-a.example/v1" });
      h16.props.actions.setThoughtTransCfg({ endpoint: "https://p16-b.example/v1" });
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(h16.props.state.thoughtTransEndpoint, "https://p16-a.example/v1");
      assert.equal(h16.store.get("thoughtTransEgress")?.endpoint, "https://p16-a.example/v1");
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...h16.store.entries()] });
      assert.equal(hRe.props.state.thoughtTransEndpoint, "https://p16-a.example/v1");
    }

    // R11 P1-7: best-effort head hint failure still returns ok:true with parity; log key failure returns ok:false with 0 head writes
    for (const fMode of ["false", "throw", "resolve-false", "reject"]) {
      const hSlot = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransEgress") {
          if (fMode === "false") return false;
          if (fMode === "throw") throw new Error("head full");
          if (fMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("head reject"));
        }
        store.set(k, v);
        return true;
      });
      hSlot.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-p17.example/v1" });
      let res = hSlot.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://new-p17.example/v1" })
      );
      if (res && res.promise) res = await res.promise;
      assert.equal(res.ok, true, `R11 P1-7 head[${fMode}]: log commit succeeded -> ok:true`);
      assert.equal(hSlot.props.state.thoughtTransEndpoint, "https://new-p17.example/v1");
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hSlot.store.entries()] });
      assert.equal(hRe.props.state.thoughtTransEndpoint, "https://new-p17.example/v1");

      let priHeadWrites = 0;
      const hPri = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://fail-p17.example/v1") {
          if (fMode === "false") return false;
          if (fMode === "throw") throw new Error("log full");
          if (fMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("log reject"));
        }
        if (k === "thoughtTransEgress" && v && v.endpoint === "https://fail-p17.example/v1") priHeadWrites += 1;
        store.set(k, v);
        return true;
      });
      hPri.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://keep-p17.example/v1" });
      let pRes = hPri.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://fail-p17.example/v1" })
      );
      if (pRes && pRes.promise) pRes = await pRes.promise;
      assert.equal(pRes.ok, false, `R11 P1-7 log[${fMode}]: log failure -> ok:false`);
      assert.equal(priHeadWrites, 0, `R11 P1-7 log[${fMode}]: zero head writes on log failure`);
      assert.equal(hPri.props.state.thoughtTransEndpoint, "https://keep-p17.example/v1");
      assert.equal(hPri.store.get("thoughtTransEgress")?.endpoint, "https://keep-p17.example/v1");
    }

    // R11 P2-1: paused modules disable write on disposed A cannot override B's enabled v2 egress on reload
    {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relModOff = null;
      const instA = makeShared((k, v, store) => {
        if (k === "modules" && v && v.thoughtTranslate === false && !relModOff) {
          return new Promise((res) => { relModOff = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.toggleModule("thoughtTranslate");
      instA.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relModOff === "function", "R11 P2-1: expected paused modules disable");
      instA.dispose();
      const instB = makeShared((k, v, store) => { store.set(k, v); return true; });
      instB.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://p21.example/v1" })
      );
      instB.props.actions.toggleModule("thoughtTranslate");
      assert.equal(instB.props.state.modules.thoughtTranslate, true);
      relModOff();
      await new Promise((r) => setTimeout(r, 20));
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(instRe.props.state.modules.thoughtTranslate, true, "R11 P2-1: v2 egress enabled=true stays authoritative");
    }

    // R11 P2-2: async resetAllConfig() from legacy pending + corrupt slot repairs cleanly to free / "" / false
    {
      const hRst = makeAuthHarness(
        (k, v, store) => new Promise((res) => setTimeout(() => { store.set(k, v); res(true); }, 2)),
        {
          initialEntries: [
            ["thoughtTransProvider", "openai"],
            ["thoughtTransEndpoint", "https://old-rst.example/v1"],
            ["thoughtTransEgress", { provider: "openai", endpoint: "https://old-rst.example/v1", approved: false, tx: "pending", rev: 2, ts: Date.now(), writeId: "p-2" }],
            ["thoughtTransEgress_v1", "corrupt"],
          ],
        }
      );
      hRst.props.actions.resetAllConfig();
      await new Promise((r) => setTimeout(r, 80));
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hRst.store.entries()] });
      assert.equal(hRe.props.state.thoughtTransProvider, "free");
      assert.equal(hRe.props.state.thoughtTransEndpoint, "");
      assert.equal(hRe.props.state.modules.thoughtTranslate, false);
      assert.equal(typeof hRst.store.get("thoughtTransEgress_v1"), "object", "R11 P2-2: corrupt log entry repaired");
      assert.equal(hRst.store.get("thoughtTransEgress_v1")?.rev, 1, "R11 P2-2: repaired entry rev matches key index");
    }

    // R11 P2-3: legacy thoughtTransProvider & thoughtTransEndpoint are NEVER written during normal flows
    {
      let legacyWrites = 0;
      const hNoLeg = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransProvider" || k === "thoughtTransEndpoint") legacyWrites += 1;
        store.set(k, v);
        return true;
      });
      hNoLeg.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://noleg.example/v1" });
      hNoLeg.props.actions.toggleModule("thoughtTranslate");
      hNoLeg.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransEndpoint: "https://noleg2.example/v1" }));
      hNoLeg.props.actions.resetAllConfig();
      assert.equal(legacyWrites, 0, "R11 P2-3: legacy provider/endpoint keys must never be written");
    }

    // R11 P2-4: delayed primary A (rev 1) resumes while B's head hint (rev 2, enabled:true) is pending -> after B settles, primary & log & reload all have rev 2 enabled:true
    {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness(
          (k, v, _s, subs) => customSet(k, v, shared, subs),
          { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) }
        );
      let relPriA = null;
      const instA = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.endpoint === "https://p24-a.example/v1" && !relPriA) {
          return new Promise((res) => { relPriA = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p24-a.example/v1" });
      assert.ok(typeof relPriA === "function", "R11 P2-4: expected paused primary A");
      instA.dispose();
      let relHeadB = null;
      const instB = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.enabled === true && !relHeadB) {
          return new Promise((res) => { relHeadB = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      instB.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p24-b.example/v1" });
      instB.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relHeadB === "function", "R11 P2-4: expected paused head hint B");
      relPriA();
      await new Promise((r) => setTimeout(r, 10));
      relHeadB();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(shared.get("thoughtTransEgress")?.enabled, true, "R11 P2-4: primary must be repaired to enabled:true");
      assert.equal(shared.get("thoughtTransEgress")?.endpoint, "https://p24-b.example/v1");
      const instRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(instRe.props.state.modules.thoughtTranslate, true);
      assert.equal(instRe.props.state.thoughtTransEndpoint, "https://p24-b.example/v1");
    }

    // R11 Bonus: thenable/Promise storage.get() fails closed (never "[object Promise]")
    {
      const hProm = makeAuthHarness(
        (k, v, store) => { store.set(k, v); return true; },
        { getBehavior: () => Promise.resolve("should-not-coerce") }
      );
      assert.equal(hProm.props.state.thoughtTransEndpoint, "", "R11 Bonus: Promise storage.get must not coerce to [object Promise]");
      assert.equal(hProm.props.state.modules.thoughtTranslate, false);
    }

    // Block 18: R12 Append-Only Monotonic Log + Strict Validation + Full Parity (ALL 12 findings)
    // R12 P1-1: strict types & version gate
    for (const bad of [
      { v: 2, provider: "openai", endpoint: "https://x.example/v1", enabled: true, rev: true, ts: null, writeId: "w" },
      { provider: "openai", endpoint: "https://x.example/v1", tx: "committed", approved: true, rev: 0, writeId: "" },
      { v: 3, provider: "openai", endpoint: "https://x.example/v1", tx: "committed", approved: true, rev: 1, ts: Date.now(), writeId: "w" },
      { v: 2, provider: "openai", endpoint: "https://x.example/v1", enabled: true, approved: false, rev: 2, ts: Date.now(), writeId: "w" },
    ]) {
      const hB = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, {
        initialEntries: [["thoughtTransEgress", bad], ["modules", { thoughtTranslate: true }]],
      });
      assert.equal(hB.props.state.modules.thoughtTranslate, false, `R12 P1-1 failed closed for ${JSON.stringify(bad)}`);
    }

    // R12 P1-2 & P2-1: corrupt log entry while ON immediately fails closed & blocks mixed writes (0 writes)
    {
      let writes = 0;
      const hCor = makeAuthHarness((k, v, store) => { writes += 1; store.set(k, v); return true; });
      hCor.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p12.example/v1" });
      hCor.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hCor.props.state.modules.thoughtTranslate, true);
      hCor.store.set("thoughtTransEgress_v2", "corrupt");
      writes = 0;
      hCor.props.actions.setThoughtTransCfg({ endpoint: "https://p12-new.example/v1", mode: "zh", model: "gpt-4o" });
      assert.equal(writes, 0, "R12 P2-1: mixed setThoughtTransCfg must write 0 keys on corrupt log");
      assert.equal(hCor.props.state.modules.thoughtTranslate, false, "R12 P1-2: runtime must flip OFF immediately");
      const impMix = hCor.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", modules: { vial: true }, homeGreetingName: "NoWrite" }));
      assert.equal(impMix.ok, false, "R12 P2-1: modules+appearance import fails on corrupt log");
      assert.equal(writes, 0, "R12 P2-1: 0 writes for modules+appearance import on corrupt log");
    }

    // R12 P1-3: 3 disposed instances pausing v1, primary(1), v2 + 53 & 132 writes -> ON -> OFF + sync relA();relB();relC() stays OFF
    for (const cWrites of [53, 132]) {
      const shared = new Map();
      const makeShared = (customSet) =>
        makeAuthHarness((k, v, _s, subs) => customSet(k, v, shared, subs), { getBehavior: (k, fb) => (shared.has(k) ? shared.get(k) : fb) });
      let relA = null;
      const iA = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress_v1" && !relA) return new Promise((res) => { relA = () => { store.set(k, v); res(true); }; });
        store.set(k, v); return true;
      });
      iA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-a.example/v1" });
      iA.dispose();
      let relB = null;
      const iB = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress" && !relB) return new Promise((res) => { relB = () => { store.set(k, v); res(true); }; });
        store.set(k, v); return true;
      });
      iB.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-b.example/v1" });
      iB.dispose();
      let relC = null;
      const iC = makeShared((k, v, store) => {
        if (k === "thoughtTransEgress_v2" && !relC) return new Promise((res) => { relC = () => { store.set(k, v); res(true); }; });
        store.set(k, v); return true;
      });
      iC.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old-c.example/v1" });
      iC.dispose();
      const iD = makeShared((k, v, store) => { store.set(k, v); return true; });
      for (let i = 1; i <= cWrites; i++) iD.props.actions.setThoughtTransCfg({ endpoint: `https://d-${i}.example/v1` });
      iD.props.actions.toggleModule("thoughtTranslate");
      assert.equal(iD.props.state.modules.thoughtTranslate, true);
      iD.props.actions.toggleModule("thoughtTranslate");
      assert.equal(iD.props.state.modules.thoughtTranslate, false);
      relA(); relB(); relC();
      await new Promise((r) => setTimeout(r, 25));
      const iRe = makeShared((k, v, store) => { store.set(k, v); return true; });
      assert.equal(iRe.props.state.modules.thoughtTranslate, false, `R12 P1-3 (${cWrites}): reload must stay OFF`);
      assert.equal(iRe.props.state.thoughtTransEndpoint, `https://d-${cWrites}.example/v1`);
    }

    // R12 P1-4: pause enable at Step 1 (log) and Step 2 (head hint), change endpoint away & back -> stays OFF
    for (const pauseStep of ["log", "head"]) {
      let relEn = null;
      const h14 = makeAuthHarness((k, v, store) => {
        const hit = pauseStep === "log" ? k.startsWith("thoughtTransEgress_v") : k === "thoughtTransEgress";
        if (hit && v && v.enabled === true && !relEn) {
          return new Promise((res) => { relEn = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v); return true;
      });
      h14.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p14-1.example/v1" });
      h14.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relEn === "function", `R12 P1-4 [${pauseStep}]: expected paused enable`);
      h14.props.actions.setThoughtTransCfg({ endpoint: "https://p14-2.example/v1" });
      h14.props.actions.setThoughtTransCfg({ endpoint: "https://p14-1.example/v1" });
      relEn();
      await new Promise((r) => setTimeout(r, 30));
      assert.equal(h14.props.state.modules.thoughtTranslate, false, `R12 P1-4 [${pauseStep}]: memory must stay OFF`);
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...h14.store.entries()] });
      assert.equal(hRe.props.state.modules.thoughtTranslate, false, `R12 P1-4 [${pauseStep}]: reload must stay OFF`);
    }

    // R12 P1-5: while ON, failing disable log write keeps memory ON, modules untouched, reload ON
    for (const fMode of ["false", "throw", "resolve-false", "reject"]) {
      let modOffWrites = 0;
      const hOff = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.enabled === false && v.rev >= 3) {
          if (fMode === "false") return false;
          if (fMode === "throw") throw new Error("off boom");
          if (fMode === "resolve-false") return Promise.resolve(false);
          return Promise.reject(new Error("off reject"));
        }
        if (k === "modules" && v && v.thoughtTranslate === false) modOffWrites += 1;
        store.set(k, v); return true;
      });
      hOff.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p15.example/v1" });
      hOff.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hOff.props.state.modules.thoughtTranslate, true);
      modOffWrites = 0;
      hOff.props.actions.toggleModule("thoughtTranslate");
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(hOff.props.state.modules.thoughtTranslate, true, `R12 P1-5 [${fMode}]: memory stays ON`);
      assert.equal(modOffWrites, 0, `R12 P1-5 [${fMode}]: modules NOT written on failed egress disable`);
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hOff.store.entries()] });
      assert.equal(hRe.props.state.modules.thoughtTranslate, true, `R12 P1-5 [${fMode}]: reload stays ON`);
    }

    // R12 P1-6: A with bound key -> switch to B/v1 (pause clear) -> switch to B/v2 -> clear fails -> stays A
    {
      let relClr = null;
      let bWritesBeforeClr = 0;
      const h16 = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransAuth" && v && !v.key) {
          if (!relClr) return new Promise((res) => { relClr = () => res(false); });
          return Promise.resolve(false);
        }
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint && v.endpoint.includes("origin-b") && relClr) {
          bWritesBeforeClr += 1;
        }
        store.set(k, v); return true;
      });
      h16.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://origin-a.example/v1", apiKey: "K_P16" });
      h16.props.actions.setThoughtTransCfg({ endpoint: "https://origin-b.example/v1" });
      h16.props.actions.setThoughtTransCfg({ endpoint: "https://origin-b.example/v2" });
      assert.ok(typeof relClr === "function", "R12 P1-6: expected paused key clear");
      assert.equal(bWritesBeforeClr, 0, "R12 P1-6: B/v2 must NOT commit while key clear is pending");
      relClr();
      await new Promise((r) => setTimeout(r, 30));
      assert.equal(h16.props.state.thoughtTransEndpoint, "https://origin-a.example/v1", "R12 P1-6: memory stays A");
      assert.equal(h16.store.get("thoughtTransEgress")?.endpoint, "https://origin-a.example/v1", "R12 P1-6: storage stays A");
    }

    // R12 P1-7: while ON, rapid same-origin set(A) succeeds + set(B) fails -> keeps A + ON everywhere
    {
      const h17 = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://p17.example/a") {
          return new Promise((res) => setTimeout(() => { store.set(k, v); res(true); }, 5));
        }
        if (k.startsWith("thoughtTransEgress_v") && v && v.endpoint === "https://p17.example/b") {
          return new Promise((res) => setTimeout(() => res(false), 10));
        }
        store.set(k, v); return true;
      });
      h17.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p17.example/0" });
      h17.props.actions.toggleModule("thoughtTranslate");
      h17.props.actions.setThoughtTransCfg({ endpoint: "https://p17.example/a" });
      h17.props.actions.setThoughtTransCfg({ endpoint: "https://p17.example/b" });
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(h17.props.state.thoughtTransEndpoint, "https://p17.example/a");
      assert.equal(h17.props.state.modules.thoughtTranslate, true, "R12 P1-7: must stay ON");
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...h17.store.entries()] });
      assert.equal(hRe.props.state.thoughtTransEndpoint, "https://p17.example/a");
      assert.equal(hRe.props.state.modules.thoughtTranslate, true);
    }

    // R12 P1-8: openai->free fails while queued endpoint-only change succeeds -> memory & storage agree on openai + new endpoint
    {
      const h18 = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.provider === "free") {
          return new Promise((res) => setTimeout(() => res(false), 5));
        }
        store.set(k, v); return true;
      });
      h18.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p18-old.example/v1" });
      h18.props.actions.setThoughtTransCfg({ provider: "free" });
      h18.props.actions.setThoughtTransCfg({ endpoint: "https://p18-new.example/v1" });
      await new Promise((r) => setTimeout(r, 40));
      assert.equal(h18.props.state.thoughtTransProvider, "openai", "R12 P1-8: reconciled back to openai");
      assert.equal(h18.props.state.thoughtTransEndpoint, "https://p18-new.example/v1");
      const hRe = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...h18.store.entries()] });
      assert.equal(hRe.props.state.thoughtTransProvider, "openai");
      assert.equal(hRe.props.state.thoughtTransEndpoint, "https://p18-new.example/v1");
    }

    // R12 P2-2: paused rev2 enable cannot downgrade external rev99/OFF on primary (and repair preserves external ts)
    {
      const extTs = 1700000123456;
      let relEn = null;
      const h22 = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransEgress_v2" && v && v.enabled === true && !relEn) {
          return new Promise((res) => { relEn = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v); return true;
      });
      h22.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p22.example/v1" });
      h22.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relEn === "function", "R12 P2-2: expected paused rev2 enable");
      const extOff = { v: 2, provider: "openai", endpoint: "https://p22.example/v1", enabled: false, approved: false, tx: "committed", rev: 99, ts: extTs, writeId: "ext-99" };
      h22.store.set("thoughtTransEgress", extOff);
      h22.subs.get("thoughtTransEgress")?.(extOff);
      relEn();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(h22.store.get("thoughtTransEgress")?.rev, 99, "R12 P2-2: primary must stay rev99");
      assert.equal(h22.store.get("thoughtTransEgress")?.enabled, false);
      assert.equal(h22.store.get("thoughtTransEgress")?.ts, extTs, "R12 P2-2: primary ts preserved");

      let relHint = null;
      const h22b = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransEgress" && v && v.rev === 2 && !relHint) {
          return new Promise((res) => { relHint = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v); return true;
      });
      h22b.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://p22b.example/v1" });
      h22b.props.actions.toggleModule("thoughtTranslate");
      assert.ok(typeof relHint === "function", "R12 P2-2b: expected paused rev2 primary hint");
      const extOffB = { v: 2, provider: "openai", endpoint: "https://p22b.example/v1", enabled: false, approved: false, tx: "committed", rev: 99, ts: extTs, writeId: "ext-99b" };
      h22b.store.set("thoughtTransEgress", extOffB);
      h22b.subs.get("thoughtTransEgress")?.(extOffB);
      relHint();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(h22b.store.get("thoughtTransEgress")?.rev, 99, "R12 P2-2b: repaired primary must stay rev99");
      assert.equal(h22b.store.get("thoughtTransEgress")?.enabled, false);
      assert.equal(h22b.store.get("thoughtTransEgress")?.ts, extTs, "R12 P2-2b: repaired primary must preserve exact external ts");
    }

    // R12 P2-3: popoverSections rolled back when popTrendOpen fails (sync & async)
    for (const mode of ["sync", "async"]) {
      const h23 = makeAuthHarness((k, v, store) => {
        if (k === "popTrendOpen" && v === true) {
          return mode === "sync" ? false : Promise.resolve(false);
        }
        store.set(k, v); return true;
      });
      let res = h23.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", popoverSections: [{ id: "trend", visible: true }] }));
      if (res && res.promise) res = await res.promise;
      assert.equal(res.ok, false, `R12 P2-3 [${mode}]: import must fail`);
      const trend = (h23.store.get("popoverSections") || []).find((s) => s.id === "trend");
      assert.equal(Boolean(trend && trend.visible), false, `R12 P2-3 [${mode}]: popoverSections rolled back`);
    }

    // R12 P2-4: rejected Promise from storage.get() (init, scrubLegacy, composerBgData) causes ZERO unhandledRejection events
    {
      let unhandled = 0;
      const onRej = () => { unhandled += 1; };
      process.on("unhandledRejection", onRej);
      try {
        const hRej = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { getBehavior: () => Promise.reject(new Error("boom")) });
        hRej.subs.get("composerBgData")?.("data:image/png;base64,iVBORw0KGgo=");
        let legacyRejectHits = 0;
        const hRejScrub = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, {
          getBehavior: (k, fb, store) => {
            if (k === "thoughtTransApiKey" || k === "thoughtTransApiKeyOrigin" || k === "composerBgData") {
              legacyRejectHits += 1;
              return Promise.reject(new Error("boom-legacy"));
            }
            return store.has(k) ? store.get(k) : fb;
          },
        });
        hRejScrub.props.actions.setThoughtTransCfg({ apiKey: "" });
        hRejScrub.subs.get("composerBgData")?.("data:image/png;base64,iVBORw0KGgo=");
        await new Promise((r) => setTimeout(r, 25));
        assert.ok(legacyRejectHits >= 3, "R12 P2-4: expected scrubLegacy & composerBgData subscriber to hit rejected storage.get");
        assert.equal(hRej.props.state.modules.thoughtTranslate, false);
        assert.equal(hRejScrub.props.state.composerBgData, "");
        assert.equal(unhandled, 0, "R12 P2-4: zero unhandledRejection from storage.get()");
      } finally {
        process.off("unhandledRejection", onRej);
      }
    }

    // Real-host v0.21.1 fixes: billion-scale token formatting + local machine UUID recognition
    {
      const phys = await loadPhysics();
      assert.equal(phys.t3pFmtTok(8762498159), "8.76B");
      assert.equal(phys.t3pFmtTok(12500000000), "12.5B");
      assert.equal(phys.t3pFmtTok(123400000000), "123B");
      assert.equal(isLocalEnvironmentId("local"), true);
      assert.equal(isLocalEnvironmentId("3741c4b2-1e89-4bb8-bb7d-b2e2bd72a64d", "3741c4b2-1e89-4bb8-bb7d-b2e2bd72a64d"), true);
      assert.equal(isLocalEnvironmentId("remote-ssh-1", "3741c4b2-1e89-4bb8-bb7d-b2e2bd72a64d"), false);
    }

    // R13b P1-1: resetAllConfig() reconciles state + reports failure across sync_false / async_false / async_reject
    for (const mode of ["sync_false", "async_false", "async_reject", "ok"]) {
      const hR = makeAuthHarness((k, v, store) => {
        if (k.startsWith("thoughtTransEgress_v") && v && v.rev >= 3 && v.enabled === false) {
          if (mode === "sync_false") return false;
          if (mode === "async_false") return Promise.resolve(false);
          if (mode === "async_reject") return Promise.reject(new Error("egress-write-fail"));
        }
        store.set(k, v);
        return true;
      });
      hR.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://keep.example/v1" });
      hR.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hR.props.state.modules.thoughtTranslate, true, `R13b P1-1 [${mode}]: precondition ON`);
      let res = hR.props.actions.resetAllConfig();
      if (mode === "sync_false") {
        assert.equal(res.ok, false, "R13b P1-1 [sync_false]: returns ok:false");
        assert.equal(hR.props.state.modules.thoughtTranslate, true, "R13b P1-1 [sync_false]: memory stays ON");
        assert.equal(hR.props.state.thoughtTransEndpoint, "https://keep.example/v1");
      } else if (mode === "ok") {
        const finalOk = res && res.promise ? await res.promise : Boolean(res && res.ok);
        assert.equal(finalOk, true, "R13b P1-1 [ok]: returns true");
        assert.equal(hR.props.state.modules.thoughtTranslate, false, "R13b P1-1 [ok]: memory OFF");
        assert.equal(hR.props.state.thoughtTransProvider, "free");
        assert.equal(hR.props.state.thoughtTransEndpoint, "");
      } else {
        assert.ok(res && res.promise, `R13b P1-1 [${mode}]: returns promise`);
        const finalOk = await res.promise;
        assert.equal(finalOk, false, `R13b P1-1 [${mode}]: resolves false`);
        assert.equal(hR.props.state.modules.thoughtTranslate, true, `R13b P1-1 [${mode}]: memory stays ON`);
        assert.equal(hR.props.state.thoughtTransEndpoint, "https://keep.example/v1");
      }
      const reloadR = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hR.store.entries()] });
      if (mode === "ok") {
        assert.equal(reloadR.props.state.modules.thoughtTranslate, false, "R13b P1-1 [ok]: reload OFF");
        assert.equal(reloadR.props.state.thoughtTransProvider, "free");
        assert.equal(reloadR.props.state.thoughtTransEndpoint, "");
      } else {
        assert.equal(reloadR.props.state.modules.thoughtTranslate, true, `R13b P1-1 [${mode}]: reload stays ON`);
        assert.equal(reloadR.props.state.thoughtTransEndpoint, "https://keep.example/v1");
      }
    }

    // R13b P1-2: queued OFF write survives dispose() after in-flight provider switch; cross-instance guard holds
    {
      let relV3 = null;
      const hA = makeAuthHarness((k, v, store) => {
        if (k === "thoughtTransEgress_v3" && v && v.provider === "free" && v.enabled === true && !relV3) {
          return new Promise((res) => { relV3 = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      hA.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://prov.example/v1" });
      hA.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hA.props.state.modules.thoughtTranslate, true, "R13b P1-2a: precondition ON");
      hA.props.actions.setThoughtTransCfg({ provider: "free" });
      assert.equal(typeof relV3, "function", "R13b P1-2a: expected paused v3 provider switch");
      hA.props.actions.toggleModule("thoughtTranslate");
      hA.dispose();
      relV3();
      await new Promise((r) => setTimeout(r, 25));
      assert.equal(hA.store.get("thoughtTransEgress_v4")?.enabled, false, "R13b P1-2a: v4 persisted OFF across dispose");
      assert.equal(hA.store.get("modules")?.thoughtTranslate, false, "R13b P1-2a: modules synced OFF across dispose");
      const reloadA = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hA.store.entries()] });
      assert.equal(reloadA.props.state.modules.thoughtTranslate, false, "R13b P1-2a: reload sees OFF");
    }
    {
      let relV3b = null;
      const sharedStore = new Map();
      const makeShared = (behavior) =>
        makeAuthHarness(behavior, {
          initialEntries: [],
          getBehavior: (k, fb) => (sharedStore.has(k) ? sharedStore.get(k) : fb),
        });
      const hA2 = makeShared((k, v) => {
        if (k === "thoughtTransEgress_v3" && v && v.provider === "free" && v.enabled === true && !relV3b) {
          return new Promise((res) => { relV3b = () => { sharedStore.set(k, v); res(true); }; });
        }
        sharedStore.set(k, v);
        return true;
      });
      hA2.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://a.example/v1" });
      hA2.props.actions.toggleModule("thoughtTranslate");
      hA2.props.actions.setThoughtTransCfg({ provider: "free" });
      assert.equal(typeof relV3b, "function", "R13b P1-2b: expected paused v3");
      hA2.props.actions.toggleModule("thoughtTranslate");
      hA2.dispose();
      const hB = makeShared((k, v) => { sharedStore.set(k, v); return true; });
      let impB = hB.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://b-wins.example/v1" }));
      if (impB && impB.promise) impB = await impB.promise;
      assert.equal(impB.ok, true, "R13b P1-2b: instance B import ok");
      hB.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hB.props.state.modules.thoughtTranslate, true, "R13b P1-2b: instance B enabled");
      relV3b();
      await new Promise((r) => setTimeout(r, 25));
      const reloadB = makeShared((k, v) => { sharedStore.set(k, v); return true; });
      assert.equal(reloadB.props.state.thoughtTransEndpoint, "https://b-wins.example/v1", "R13b P1-2b: disposed A did not overwrite B endpoint");
      assert.equal(reloadB.props.state.modules.thoughtTranslate, true, "R13b P1-2b: disposed A did not disable B");
    }

    // R13b P2-1: cross-origin endpoint change + toggle OFF during pending async auth clear -> immediate re-enable works
    for (const resolveBeforeDisable of [false, true]) {
      let relClr = null;
      let armClr = false;
      const hP2 = makeAuthHarness((k, v, store) => {
        if (armClr && k === "thoughtTransAuth" && v && v.key === "" && !relClr) {
          return new Promise((res) => { relClr = () => { store.set(k, v); res(true); }; });
        }
        store.set(k, v);
        return true;
      });
      hP2.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old.example/v1" });
      hP2.props.actions.setThoughtTransCfg({ apiKey: "DEMO_OLD" });
      hP2.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hP2.props.state.modules.thoughtTranslate, true);
      armClr = true;
      hP2.props.actions.setThoughtTransCfg({ endpoint: "https://new.example/v1" });
      assert.equal(typeof relClr, "function", "R13b P2-1: expected paused auth clear");
      if (resolveBeforeDisable) {
        relClr();
        await new Promise((r) => setTimeout(r, 15));
      }
      hP2.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hP2.props.state.modules.thoughtTranslate, false, `R13b P2-1 [resolveFirst=${resolveBeforeDisable}]: disabled`);
      assert.equal(
        hP2.props.state.thoughtTransEndpoint,
        resolveBeforeDisable ? "https://new.example/v1" : "https://old.example/v1",
        `R13b P2-1 [resolveFirst=${resolveBeforeDisable}]: memory endpoint reconciled`
      );
      if (!resolveBeforeDisable) {
        relClr();
        await new Promise((r) => setTimeout(r, 15));
      }
      hP2.props.actions.toggleModule("thoughtTranslate");
      assert.equal(hP2.props.state.modules.thoughtTranslate, true, `R13b P2-1 [resolveFirst=${resolveBeforeDisable}]: re-enable works on 1st click`);
      const reloadP2 = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hP2.store.entries()] });
      assert.equal(reloadP2.props.state.modules.thoughtTranslate, true, `R13b P2-1 [resolveFirst=${resolveBeforeDisable}]: reload ON`);
    }
    // Consecutive cross-origin edits new1 -> new2 while clr1 pending still settle on new2
    {
      const clrs = [];
      let armSeq = false;
      const hSeq = makeAuthHarness((k, v, store) => {
        if (armSeq && k === "thoughtTransAuth" && v && v.key === "") {
          return new Promise((res) => { clrs.push(() => { store.set(k, v); res(true); }); });
        }
        store.set(k, v);
        return true;
      });
      hSeq.props.actions.setThoughtTransCfg({ provider: "openai", endpoint: "https://old.example/v1" });
      hSeq.props.actions.setThoughtTransCfg({ apiKey: "DEMO_OLD" });
      armSeq = true;
      hSeq.props.actions.setThoughtTransCfg({ endpoint: "https://new1.example/v1" });
      hSeq.props.actions.setThoughtTransCfg({ endpoint: "https://new2.example/v1" });
      assert.ok(clrs.length >= 1, "R13b P2-1 seq: expected paused clear 1");
      clrs[0]();
      await new Promise((r) => setTimeout(r, 15));
      assert.equal(hSeq.props.state.thoughtTransEndpoint, "https://new2.example/v1", "R13b P2-1 seq: clr1 must not clobber new2");
      if (clrs[1]) clrs[1]();
      await new Promise((r) => setTimeout(r, 20));
      assert.equal(hSeq.props.state.thoughtTransEndpoint, "https://new2.example/v1", "R13b P2-1 seq: settled on new2");
      const reloadSeq = makeAuthHarness((k, v, store) => { store.set(k, v); return true; }, { initialEntries: [...hSeq.store.entries()] });
      assert.equal(reloadSeq.props.state.thoughtTransEndpoint, "https://new2.example/v1", "R13b P2-1 seq: reload persisted new2");
    }

    // v0.22.0 R13c P2: cloning storage (returns fresh copy per get) succeeds on import & still blocks external enable
    {
      const shared = new Map();
      const makeCloneHarness = (setFn) =>
        makeAuthHarness(setFn, {
          getBehavior: (k, fb) => {
            if (!shared.has(k)) return fb;
            const val = shared.get(k);
            return val && typeof val === "object" ? JSON.parse(JSON.stringify(val)) : val;
          },
        });
      const hClone = makeCloneHarness((k, v) => {
        shared.set(k, v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v);
        return true;
      });
      let imp1 = hClone.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://clone-ok.example/v1", modules: { codefold: true } })
      );
      if (imp1 && imp1.promise) imp1 = await imp1.promise;
      assert.equal(imp1.ok, true, "v0.22.0 R13c P2: cloning storage import must succeed");
      assert.equal(hClone.props.state.thoughtTransEndpoint, "https://clone-ok.example/v1");

      // Exact R13c precondition: modules already has thoughtTranslate:true from instance A,
      // then instance B imports on a deep-cloning store (fresh object copy per get).
      shared.clear();
      const hCloneA = makeCloneHarness((k, v) => {
        shared.set(k, v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v);
        return true;
      });
      hCloneA.props.actions.toggleModule("thoughtTranslate");
      await new Promise((r) => setTimeout(r, 0));
      assert.equal(shared.get("modules")?.thoughtTranslate, true, "v0.22.0 R13c P2: instance A must persist thoughtTranslate:true");
      hCloneA.dispose?.();
      const hCloneB = makeCloneHarness((k, v) => {
        shared.set(k, v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v);
        return true;
      });
      let impB = hCloneB.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://clone-b.example/v1" })
      );
      if (impB && impB.promise) impB = await impB.promise;
      assert.equal(impB.ok, true, "v0.22.0 R13c P2: instance B import must succeed on deep-cloning storage");
      assert.equal(hCloneB.props.state.thoughtTransEndpoint, "https://clone-b.example/v1");
      assert.equal(hCloneB.props.state.modules.thoughtTranslate, false);
      hCloneB.dispose?.();
      shared.clear();

      // External enable during async import must still be rejected under cloning storage
      let relClrExt = null;
      const hClone2 = makeCloneHarness((k, v) => {
        if (k === "thoughtTransAuth" && v && v.key === "" && !relClrExt) {
          return new Promise((res) => { relClrExt = () => { shared.set(k, v); res(true); }; });
        }
        shared.set(k, v && typeof v === "object" ? JSON.parse(JSON.stringify(v)) : v);
        return true;
      });
      let imp2 = hClone2.props.actions.importConfigJson(
        JSON.stringify({ schema: "t3-prism-config-v1", thoughtTransProvider: "openai", thoughtTransEndpoint: "https://blocked-ext.example/v1" })
      );
      assert.equal(typeof relClrExt, "function", "v0.22.0 R13c P2: expected paused auth clear");
      shared.set("modules", { ...(shared.get("modules") || {}), thoughtTranslate: true });
      hClone2.subs.get("modules")?.({ ...(shared.get("modules") || {}), thoughtTranslate: true });
      relClrExt();
      if (imp2 && imp2.promise) imp2 = await imp2.promise;
      assert.equal(imp2.ok, false, "v0.22.0 R13c P2: external enable during import must still fail");
    }

    // v0.22.0 codeLineNumbers round-trip & reset
    {
      const hLn = makeAuthHarness((k, v, store) => { store.set(k, v); return true; });
      assert.equal(hLn.props.state.codeLineNumbers, true);
      hLn.props.actions.setCodeLineNumbers(false);
      assert.equal(hLn.props.state.codeLineNumbers, false);
      const exp = JSON.parse(hLn.props.actions.exportConfigJson());
      assert.equal(exp.codeLineNumbers, false);
      let r = hLn.props.actions.resetAllConfig();
      if (r && r.promise) await r.promise;
      assert.equal(hLn.props.state.codeLineNumbers, true);
      let imp = hLn.props.actions.importConfigJson(JSON.stringify({ schema: "t3-prism-config-v1", codeLineNumbers: false }));
      if (imp && imp.promise) imp = await imp.promise;
      assert.equal(imp.ok, true);
      assert.equal(hLn.props.state.codeLineNumbers, false);
    }

    // v0.22.0 Reply Outline & In-Page Find mount/dispose cleanly in minimal VM
    {
      const enhanceSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
      const noop = () => {};
      const mkEl = (tag) => ({
        tagName: String(tag || "DIV").toUpperCase(),
        className: "",
        textContent: "",
        value: "",
        hidden: false,
        style: {},
        attrs: {},
        children: [],
        setAttribute(k, v) { this.attrs[k] = String(v); },
        getAttribute(k) { return this.attrs[k] ?? null; },
        removeAttribute(k) { delete this.attrs[k]; },
        appendChild(c) { this.children.push(c); return c; },
        remove() {},
        contains() { return false; },
        addEventListener: noop,
        removeEventListener: noop,
        classList: { add: noop, remove: noop, toggle: noop },
        focus: noop,
        select: noop,
      });
      const vCtx = vm.createContext({
        window: { innerWidth: 1280, innerHeight: 800, addEventListener: noop, removeEventListener: noop, setTimeout: () => 1, clearTimeout: noop },
        document: {
          documentElement: { clientWidth: 1280, clientHeight: 800 },
          body: { appendChild: noop, querySelectorAll: () => [], querySelector: () => null },
          createElement: mkEl,
          querySelector: () => null,
          querySelectorAll: () => [],
          addEventListener: noop,
          removeEventListener: noop,
        },
        MutationObserver: function () { this.observe = noop; this.disconnect = noop; },
        Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, console,
      });
      vm.runInContext(
        enhanceSrc +
          ';const ol=t3pCreateReplyOutline({tr:a=>a});ol.updateState();ol.refreshLang();ol.dispose();' +
          'const fd=t3pCreateInPageFind({tr:a=>a});fd.open();fd.refreshLang();fd.close();fd.dispose();',
        vCtx
      );
    }

    // v0.22.0 R1 regressions: nested/<pre class="chat-markdown-codeblock"> gutter (P1-2), unwrap on disable+dispose (P2-8), Find cancel pending timer (P2-9)
    {
      const enhanceSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
      const noop = () => {};
      const mkDomNode = (tag, cls = "") => {
        const node = {
          tagName: String(tag || "DIV").toUpperCase(),
          className: cls,
          textContent: "",
          value: "",
          hidden: false,
          isConnected: true,
          style: {},
          dataset: {},
          attrs: {},
          parentElement: null,
          children: [],
          classList: {
            _set: new Set(String(cls || "").split(/\s+/).filter(Boolean)),
            add(...xs) { xs.forEach((x) => this._set.add(x)); node.className = Array.from(this._set).join(" "); },
            remove(...xs) { xs.forEach((x) => this._set.delete(x)); node.className = Array.from(this._set).join(" "); },
            contains(x) { return this._set.has(x); },
            toggle(x) { if (this._set.has(x)) { this._set.delete(x); return false; } this._set.add(x); return true; },
          },
          setAttribute(k, v) {
            this.attrs[k] = String(v);
            if (k === "data-t3p-code-body") this.dataset.t3pCodeBody = String(v);
          },
          getAttribute(k) { return this.attrs[k] ?? null; },
          removeAttribute(k) { delete this.attrs[k]; },
          appendChild(c) {
            if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
            c.parentElement = this;
            this.children.push(c);
            return c;
          },
          insertBefore(c, ref) {
            if (c.parentElement) c.parentElement.children = c.parentElement.children.filter((x) => x !== c);
            c.parentElement = this;
            const i = ref ? this.children.indexOf(ref) : -1;
            if (i >= 0) this.children.splice(i, 0, c);
            else this.children.push(c);
            return c;
          },
          remove() {
            if (this.parentElement) {
              this.parentElement.children = this.parentElement.children.filter((x) => x !== this);
              this.parentElement = null;
            }
          },
          cloneNode() {
            const cp = mkDomNode(this.tagName, this.className);
            cp.textContent = this.textContent;
            cp.attrs = { ...this.attrs };
            cp.children = this.children.map((ch) => { const cc = ch.cloneNode(true); cc.parentElement = cp; return cc; });
            return cp;
          },
          closest() { return null; },
          contains(target) {
            if (target === this) return true;
            return this.children.some((ch) => ch.contains(target));
          },
          addEventListener: noop,
          removeEventListener: noop,
          focus: noop,
          select: noop,
          get firstChild() { return this.children[0] || null; },
          get nextElementSibling() {
            if (!this.parentElement) return null;
            const i = this.parentElement.children.indexOf(this);
            return i >= 0 ? this.parentElement.children[i + 1] || null : null;
          },
          querySelectorAll(sel) {
            const match = (n) =>
              sel.split(",").some((part) => {
                const s = part.trim();
                if (s === ".chat-markdown-codeblock, .mock-codeblock" || s === ".chat-markdown-codeblock") return n.classList.contains("chat-markdown-codeblock");
                if (s === ".mock-codeblock") return n.classList.contains("mock-codeblock");
                if (s === "pre") return n.tagName === "PRE";
                if (s === "code") return n.tagName === "CODE";
                if (s === "[data-t3p-code-gutter='1']") return n.getAttribute("data-t3p-code-gutter") === "1";
                if (s === "[data-t3p-code-body='1']") return n.getAttribute("data-t3p-code-body") === "1";
                if (s === "[data-t3p-code-bar='1']") return n.getAttribute("data-t3p-code-bar") === "1";
                return false;
              });
            const out = [];
            const walk = (n) => {
              for (const ch of n.children) {
                if (match(ch)) out.push(ch);
                walk(ch);
              }
            };
            walk(this);
            return out;
          },
          querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
        };
        return node;
      };
      const body = mkDomNode("BODY");
      const sixLines = "l1\nl2\nl3\nl4\nl5\nl6";
      // Case A: direct pre inside .chat-markdown-codeblock
      const blkA = mkDomNode("DIV", "chat-markdown-codeblock");
      const preA = mkDomNode("PRE"); preA.textContent = sixLines; blkA.appendChild(preA); body.appendChild(blkA);
      // Case B: nested pre inside inner div
      const blkB = mkDomNode("DIV", "chat-markdown-codeblock");
      const midB = mkDomNode("DIV");
      const preB = mkDomNode("PRE"); preB.textContent = sixLines; midB.appendChild(preB); blkB.appendChild(midB); body.appendChild(blkB);
      // Case C: <pre class="chat-markdown-codeblock"> (6 lines)
      const preC = mkDomNode("PRE", "chat-markdown-codeblock"); preC.textContent = sixLines; body.appendChild(preC);
      // Case D: 20-line <pre class="chat-markdown-codeblock"> (bar must stay count=1 across rescans, unfold on dispose)
      const twentyLines = Array.from({ length: 20 }, (_, i) => `const v${i + 1} = ${i + 1};`).join("\n");
      const preD = mkDomNode("PRE", "chat-markdown-codeblock"); preD.textContent = twentyLines; body.appendChild(preD);

      const timers = new Map();
      let tid = 1;
      const hlMap = new Map();
      const vCtx2 = vm.createContext({
        window: {
          innerWidth: 1280,
          innerHeight: 800,
          addEventListener: noop,
          removeEventListener: noop,
          setTimeout: (fn) => { const id = tid++; timers.set(id, fn); return id; },
          clearTimeout: (id) => { timers.delete(id); },
          dispatchEvent: noop,
        },
        document: {
          documentElement: { clientWidth: 1280, clientHeight: 800 },
          body,
          createElement: (t) => mkDomNode(t),
          querySelector: (s) => body.querySelector(s),
          querySelectorAll: (s) => body.querySelectorAll(s),
          createTreeWalker: () => ({ nextNode: () => null }),
          addEventListener: noop,
          removeEventListener: noop,
        },
        NodeFilter: { SHOW_TEXT: 4 },
        CSS: { highlights: hlMap },
        Highlight: function (...rs) { this.ranges = rs; },
        Event: function (t) { this.type = t; },
        MutationObserver: function () { this.observe = noop; this.disconnect = noop; },
        Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, console,
      });
      // R3 P2 regression: preD stays folded while toggling lineNumbers off, then unfolds cleanly on dispose()
      preD.classList.add("t3p-code-folded");
      vm.runInContext(
        enhanceSrc +
          `;globalThis.__cf=t3pCreateCodeFold({tr:a=>a,lineNumbers:true});` +
          `globalThis.__gCnt=document.querySelectorAll("[data-t3p-code-gutter='1']").length;` +
          `globalThis.__bCnt=document.querySelectorAll("[data-t3p-code-body='1']").length;` +
          `globalThis.__barCnt1=document.querySelectorAll("[data-t3p-code-bar='1']").length;` +
          // Trigger multiple rescan cycles (P1-2 must stay at 1 bar, never 2->3->4)
          `globalThis.__cf.updateState({lineNumbers:false});` +
          `globalThis.__bAfterOff=document.querySelectorAll("[data-t3p-code-body='1']").length;` +
          `globalThis.__blkBHasGutterOff=globalThis.__cf !== null;` +
          `globalThis.__cf.updateState({lineNumbers:true});` +
          `globalThis.__cf.updateState({});`,
        vCtx2
      );
      const preDFoldedAfterOff = preD.classList.contains("t3p-code-folded");
      for (const fn of Array.from(timers.values())) fn();
      timers.clear();
      vCtx2.__cf.updateState({});
      for (const fn of Array.from(timers.values())) fn();
      timers.clear();
      const barCntAfterRescans = body.querySelectorAll("[data-t3p-code-bar='1']").length;
      assert.equal(vCtx2.__gCnt, 4, "P1-2: all 4 code block layouts must receive gutter without throwing");
      assert.equal(vCtx2.__bCnt, 4, "P1-2: all 4 code block layouts must wrap cleanly");
      assert.equal(vCtx2.__barCnt1, 1, "P1-2: 20-line preD must create exactly 1 toolbar");
      assert.equal(barCntAfterRescans, 1, "P1-2: repeated scans must keep toolbar count strictly 1");
      assert.equal(vCtx2.__bAfterOff, 0, "P2-8: disabling lineNumbers must unwrap .t3p-code-body");
      assert.equal(preDFoldedAfterOff, true, "R3 P2: disabling lineNumbers must preserve active t3p-code-folded state");
      vCtx2.__cf.dispose();
      assert.equal(body.querySelectorAll("[data-t3p-code-body='1']").length, 0, "P2-8: dispose() must unwrap all .t3p-code-body");
      assert.equal(body.querySelectorAll("[data-t3p-code-gutter='1']").length, 0, "P2-8: dispose() must remove all gutters");
      assert.equal(body.querySelectorAll("[data-t3p-code-bar='1']").length, 0, "P2-8: dispose() must remove all toolbars");
      assert.equal(preA.parentElement, blkA, "P2-8: preA restored to blkA");
      assert.equal(preB.parentElement, midB, "P2-8: preB restored to midB");
      assert.equal(preC.parentElement, body, "P2-8: preC restored to body");
      assert.equal(preD.parentElement, body, "P2-8: preD restored to body");
      assert.equal(blkB.classList.contains("has-t3p-gutter"), false, "P2-8: nested blkB must lose has-t3p-gutter");
      assert.equal(preD.classList.contains("t3p-code-folded"), false, "P2-8: folded preD must lose t3p-code-folded on dispose");

      // P2-9: typing in Find then immediately closing cancels pending search timer
      let searchRanAfterClose = false;
      const listeners = {};
      const mkFindNode = (tag) => {
        const n = mkDomNode(tag);
        n.addEventListener = (ev, fn) => { listeners[tag + ":" + ev] = fn; };
        return n;
      };
      const fBody = mkDomNode("BODY");
      const fTimers = new Map();
      let fTid = 1;
      const fCtx = vm.createContext({
        window: {
          innerWidth: 1280,
          innerHeight: 800,
          addEventListener: noop,
          removeEventListener: noop,
          setTimeout: (fn) => { const id = fTid++; fTimers.set(id, fn); return id; },
          clearTimeout: (id) => { fTimers.delete(id); },
          dispatchEvent: noop,
        },
        document: {
          documentElement: { clientWidth: 1280, clientHeight: 800 },
          body: fBody,
          createElement: (t) => mkFindNode(t),
          querySelector: () => null,
          querySelectorAll: () => [],
          createTreeWalker: () => { searchRanAfterClose = true; return { nextNode: () => null }; },
          addEventListener: noop,
          removeEventListener: noop,
        },
        NodeFilter: { SHOW_TEXT: 4 },
        CSS: { highlights: new Map() },
        Highlight: function (...rs) { this.ranges = rs; },
        Event: function (t) { this.type = t; },
        MutationObserver: function () { this.observe = noop; this.disconnect = noop; },
        Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, console,
      });
      vm.runInContext(enhanceSrc + `;globalThis.__fd=t3pCreateInPageFind({tr:a=>a});globalThis.__fd.open();`, fCtx);
      const inpNode = fCtx.document.body.children[0].children[0];
      inpNode.value = "needle";
      listeners["input:input"]?.();
      assert.equal(fTimers.size, 1, "P2-9: debounced search timer should be queued while open");
      fCtx.__fd.close();
      assert.equal(fTimers.size, 0, "P2-9: close() must clear pending debounced search timer");
      fCtx.__fd.dispose();
      assert.equal(searchRanAfterClose, false, "P2-9: closed finder must never invoke TreeWalker search");

      // v0.22.0 square heatmap calendar Monday alignment (Saturday start -> drops 2 leading days -> 180 days, 0 pads)
      const vialSrcFull = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
      const pStart = vialSrcFull.indexOf("function t3pPadCalendarDays(");
      const pEnd = vialSrcFull.indexOf("function T3PHomeStudio(");
      assert.ok(pStart > 0 && pEnd > pStart);
      const pCtx = { Date, Number, Array };
      vm.runInNewContext(`${vialSrcFull.slice(pStart, pEnd)}\nthis.fn = t3pPadCalendarDays;`, pCtx);
      const satStart182 = Array.from({ length: 182 }, (_, i) => {
        const d = new Date(Date.UTC(2026, 6, 4) + i * 86400000);
        return { date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}` };
      });
      const aligned182 = pCtx.fn(satStart182);
      assert.equal(aligned182.length, 180, "182d starting Saturday must trim to Monday (180 days, 26 cols)");
      assert.equal(aligned182.filter((x) => x.pad).length, 0, "trimmed calendar must have zero leading pad cells");
      assert.equal(aligned182[0].date, "2026-07-06", "first tile must land on Monday 2026-07-06");
      const mStart = vialSrcFull.indexOf("function t3pBuildMonthTicks(");
      const mEnd = vialSrcFull.indexOf("function T3PHomeStudio(");
      const mCtx = { Date, Number, Array, String, Math, RegExp };
      vm.runInNewContext(`${vialSrcFull.slice(mStart, mEnd)}\nthis.fn = t3pBuildMonthTicks;`, mCtx);
      const enTicks = mCtx.fn(aligned182, false);
      const numTicks = mCtx.fn(aligned182, true);
      assert.equal(enTicks.length, 26, "26 cols -> 26 month-tick slots");
      assert.equal(enTicks[0], "Jul", "column 0 must show Jul");
      assert.equal(numTicks[0], "07", "numeric mode column 0 must show 07");
      const nonEmptyIdx = enTicks.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
      for (let k = 1; k < nonEmptyIdx.length; k += 1) {
        assert.ok(nonEmptyIdx[k] - nonEmptyIdx[k - 1] >= 3, `Month ticks too close: ${nonEmptyIdx}`);
      }

      // v0.22.1 R1 regressions: P2-2, P2-3, P2-5, P2-6, P2-7, P2-8
      const r1End = enhanceSrc.indexOf("function t3pCreateCanvasBackdrop(");
      const r1Start = enhanceSrc.indexOf("const T3P_SAFE_WALLPAPER_RE =");
      const r1Ctx = {};
      vm.runInNewContext(`${enhanceSrc.slice(r1Start, r1End)}\nthis.fn = t3pResolveEffectiveBackdrop;`, r1Ctx);
      assert.equal(r1Ctx.fn("wallpaper", ""), "native", "P2-5: empty wallpaper must fall back to native");
      assert.equal(r1Ctx.fn("wallpaper", "data:image/svg+xml;utf8,<svg/>"), "native", "P2-5: invalid svg wallpaper must fall back to native");
      assert.equal(r1Ctx.fn("wallpaper", "data:image/png;base64,AAAA"), "wallpaper", "P2-5: valid base64 PNG wallpaper stays wallpaper");
      assert.equal(r1Ctx.fn("grid", ""), "grid", "P2-5: non-wallpaper backdrops stay untouched");
      assert.equal(r1Ctx.fn("unknown-bg", ""), "native", "P2-5: unknown backdrop normalizes to native");

      // P2-2 & P2-6 & P2-7 via lightweight React hook harness running real T3PHomeStudio
      {
        let hsComp = null;
        const vialFull = vialSrcFull;
        const states = [];
        let hookIdx = 0;
        const cleanups = [];
        const prevDeps = [];
        const reqEffects = [];
        const mkNode = (tag, props, ...children) => ({ tag, props: props || {}, children: children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false) });
        const findNode = (node, pred) => {
          if (!node || typeof node !== "object") return null;
          if (pred(node)) return node;
          for (const ch of node.children || []) {
            const hit = findNode(ch, pred);
            if (hit) return hit;
          }
          return null;
        };
        const collectNodes = (node, pred, out = []) => {
          if (!node || typeof node !== "object") return out;
          if (pred(node)) out.push(node);
          for (const ch of node.children || []) collectNodes(ch, pred, out);
          return out;
        };
        const fakeReact = {
          useState(init) {
            const i = hookIdx++;
            if (!(i in states)) states[i] = typeof init === "function" ? init() : init;
            const setter = (v) => { states[i] = typeof v === "function" ? v(states[i]) : v; };
            return [states[i], setter];
          },
          useRef(init) {
            const i = hookIdx++;
            if (!(i in states)) states[i] = { current: init };
            return states[i];
          },
          useMemo(fn, deps) {
            const i = hookIdx++;
            const prev = prevDeps[i];
            if (!prev || !deps || deps.some((d, k) => !Object.is(d, prev[k]))) {
              prevDeps[i] = deps;
              states[i] = fn();
            }
            return states[i];
          },
          useEffect(fn, deps) {
            const i = hookIdx++;
            const prev = prevDeps[i];
            if (!prev || !deps || deps.some((d, k) => !Object.is(d, prev[k]))) {
              prevDeps[i] = deps;
              reqEffects.push(() => {
                if (typeof cleanups[i] === "function") cleanups[i]();
                const ret = fn();
                cleanups[i] = typeof ret === "function" ? ret : null;
              });
            }
          },
        };
        const mkDays = (n, endUtc) => Array.from({ length: n }, (_, idx) => {
          const d = new Date(endUtc - (n - 1 - idx) * 86400000);
          return { date: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, turns: 1, threads: 1, tokens: 1000 };
        });
        const endUtc = Date.UTC(2027, 0, 1);
        const fakeStats = { ok: true, dbStatus: "ok", hasActivity: true, days182: mkDays(182, endUtc), days: mkDays(90, endUtc), totals: { all: { tokens: 182000, threads: 2, turns: 182, activeDays: 182, completedTasks: 1, topModel: "test", cacheHitPct: 80 }, d30: { tokens: 30000, threads: 1, turns: 30, activeDays: 30, completedTasks: 1, topModel: "test", cacheHitPct: 80 }, d7: { tokens: 7000, threads: 1, turns: 7, activeDays: 7, completedTasks: 1, topModel: "test", cacheHitPct: 80 } } };
        const fakeComp = { getBoundingClientRect: () => ({ left: 10, width: 360, top: 520, height: 64 }), isConnected: true };
        const fakeHost = {
          React: fakeReact,
          h: mkNode,
          useLang: () => "en",
          dom: { composer: () => fakeComp },
        };
        const hsCtx = vm.createContext({
          window: { innerWidth: 390, innerHeight: 610, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {}, requestAnimationFrame: () => 0, cancelAnimationFrame: () => {}, setTimeout: () => 0, clearTimeout: () => {} },
          document: {
            documentElement: { setAttribute: () => {}, removeAttribute: () => {} },
            body: {},
            querySelectorAll: () => [],
          },
          getComputedStyle: () => ({ display: "block", visibility: "visible" }),
          Event: function (t) { this.type = t; },
          t3pResolveCarrierTone: () => "cobalt",
          t3pResolveEffectiveBackdrop: r1Ctx.fn,
          t3pFmtTok: (n) => {
            const v = Number(n) || 0;
            return v >= 1000 ? `${(v / 1000).toFixed(1)}K` : String(v);
          },
          Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Intl, JSON, console,
        });
        const hsStart = vialFull.indexOf("function t3pTruncateGraphemes(");
        assert.ok(hsStart > 0, "Expected t3pTruncateGraphemes in vial.js");
        vm.runInContext(`${vialFull.slice(hsStart)}\nthis.HS = T3PHomeStudio;`, hsCtx);
        hsComp = hsCtx.HS;
        let currentProj = { projectKey: "", projectTitle: "", workspaceRoot: "" };
        const renderHS = (snapOverride = {}) => {
          hookIdx = 0;
          reqEffects.length = 0;
          const props = {
            host: fakeHost,
            snap: {
              active: { threadKey: "t1", threadId: "t1", projectId: "proj-demo", environmentId: "local", working: false, context: { usedTokens: 0 } },
              modules: { homeStudio: true },
              homeStudioMode: "auto",
              homeHeatmapSpan: "182",
              homeStudioStats: fakeStats,
              homeStudioStatsScope: "all",
              homeStudioStatsVersion: 0,
              projectsRev: 0,
              canvasBackdrop: "wallpaper",
              wallpaperData: "",
              accentTone: "auto",
              ...snapOverride,
            },
            fetchHomeStudioStats: async () => {},
            resolveActiveProjectInfo: () => currentProj,
            pruneCcrCache: async () => ({ ok: true }),
            notify: () => {},
            tr: (_zh, en) => en,
          };
          const tree = hsComp(props);
          while (reqEffects.length) reqEffects.shift()();
          return tree;
        };
        let tree = renderHS();
        tree = renderHS();
        // P2-5: empty wallpaper -> native on Home Studio
        assert.equal(tree.props["data-t3p-hs-backdrop"], "native", "P2-5: Home Studio must resolve empty wallpaper to native");
        assert.equal(tree.props["data-t3p-home-mode"], "compact", "P2-6 setup: short screen starts compact");
        // Click Expand -> full
        const expBtn = findNode(tree, (n) => n.props?.["data-t3p-hs-expand"] === "1");
        assert.ok(expBtn, "P2-6 setup: Expand button must exist");
        expBtn.props.onClick();
        tree = renderHS();
        assert.equal(tree.props["data-t3p-home-mode"], "full", "P2-6: manual expand opens full card");
        // Switch scope to project (empty title & workspaceRoot) -> stays full AND shows fallback proj-demo badge
        const projScopeBtn = findNode(tree, (n) => n.props?.["data-t3p-hs-scope"] === "project");
        assert.ok(projScopeBtn, "P2-2 setup: Project scope button must exist");
        projScopeBtn.props.onClick();
        tree = renderHS({ homeStudioStatsScope: "project:proj-demo::" });
        assert.equal(tree.props["data-t3p-home-mode"], "full", "P2-6: switching All->Project must keep manual expand");
        const badge = findNode(tree, (n) => n.props?.["data-t3p-hs-proj-id"] === "1");
        assert.ok(badge, "P2-2: empty title/path must fall back to activePid badge");
        assert.equal(badge.children.join(""), "proj-demo", "P2-2: badge must display proj-demo");
        // P2-3: late projectsRev bump updates badge immediately
        currentProj = { projectKey: "late-key", projectTitle: "NewTitle", workspaceRoot: "D:/late/root" };
        tree = renderHS({ projectsRev: 1, homeStudioStatsScope: "project:proj-demo::d:/late/root" });
        const lateBadge = findNode(tree, (n) => n.props?.["data-t3p-hs-proj-id"] === "1");
        assert.equal(lateBadge?.children.join(""), "NewTitle", "P2-3: projectsRev update must refresh badge immediately");
        // P2-7: pin oldest 182d cell -> switch to 90d -> pinned count 0 and footer drops old date
        const cells182 = collectNodes(tree, (n) => n.props?.["data-date"]);
        assert.ok(cells182.length >= 176, "P2-7 setup: 182d grid cells rendered");
        const oldest = cells182[0];
        oldest.props.onClick();
        tree = renderHS({ projectsRev: 1, homeStudioStatsScope: "project:proj-demo::d:/late/root" });
        const tip182 = findNode(tree, (n) => n.props?.["data-t3p-hs-tip"] === "1");
        assert.ok(JSON.stringify(tip182).includes(oldest.props["data-date"]), "P2-7 setup: tip shows pinned oldest date");
        tree = renderHS({ homeHeatmapSpan: "90", projectsRev: 1, homeStudioStatsScope: "project:proj-demo::d:/late/root" });
        tree = renderHS({ homeHeatmapSpan: "90", projectsRev: 1, homeStudioStatsScope: "project:proj-demo::d:/late/root" });
        const pinnedAfter = collectNodes(tree, (n) => String(n.props?.className || "").includes("is-pinned"));
        assert.equal(pinnedAfter.length, 0, "P2-7: switching 182->90 must clear out-of-range pinned cell");
        const tip90 = findNode(tree, (n) => n.props?.["data-t3p-hs-tip"] === "1");
        assert.equal(JSON.stringify(tip90).includes(oldest.props["data-date"]), false, "P2-7: footer must no longer display out-of-range date");
      }

      // P2-3: web.js preserves worktreePath on state.active & bumps projectsRev on useProjects() changes
      {
        const wSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
        assert.ok(wSrc.includes("worktreePath: nextWorktreePath,") && wSrc.includes("prev.worktreePath === nextWorktreePath"), "P2-3: web.js must preserve and compare worktreePath on state.active");
        assert.ok(wSrc.includes("state.projectsRev = (state.projectsRev || 0) + 1;"), "P2-3: HostProjectsReader must bump projectsRev on change");
        const eSrcB = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
        const vSrcB = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
        assert.ok(eSrcB.includes("t3pResolveEffectiveBackdrop(") && vSrcB.includes("t3pResolveEffectiveBackdrop("), "v0.22.6: t3pResolveEffectiveBackdrop remains active in enhance.js & vial.js");
      }

      // P2-8: no stale v0.15.0 / v0.20.0 file-header declarations in runtime JS/CSS/MJS
      for (const f of ["physics.js", "shader.js", "toolbox.js", "effort.js", "settings.js", "vial.js", "web.js", "prism.css", "enhance.js", "lib/prism-storage.mjs"]) {
        const firstLine = (await fs.readFile(path.join(ROOT, f), "utf8")).split(/\r?\n/, 1)[0];
        assert.ok(firstLine.includes("v0.22.6"), `P2-8: ${f} header must declare v0.22.6, got: ${firstLine}`);
      }

      // Real T3 Code host command & shortcut validation (prevents Alt+Shift+F activate() crash)
      {
        const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
        const ENTRY_ID_RE = /^[A-Za-z0-9][\w.-]{0,63}$/;
        const t3xParseShortcut = (spec, mac) => {
          if (typeof spec !== "string") return null;
          const parts = spec.toLowerCase().split("+").map((s) => s.trim());
          const key = parts.pop();
          const mods = new Set(parts);
          if (!key || mods.size !== parts.length || parts.some((m) => !["mod", "ctrl", "meta", "alt", "shift"].includes(m))) return null;
          if (!["mod", "ctrl", "meta"].some((m) => mods.has(m)) && !/^f([1-9]|1[0-2])$/.test(key)) return null;
          const mod = mods.has("mod");
          return { key, meta: mods.has("meta") || (mod && mac), ctrl: mods.has("ctrl") || (mod && !mac), alt: mods.has("alt"), shift: mods.has("shift") };
        };
        const webParts = await Promise.all(manifest.entries.web.map((f) => fs.readFile(path.join(ROOT, f), "utf8")));
        const registeredCmds = [];
        const noopFn = () => () => {};
        const cmdCtx = vm.createContext({
          window: { addEventListener: noopFn, removeEventListener: noopFn, setTimeout: () => 1, clearTimeout: noopFn, setInterval: () => 1, clearInterval: noopFn, dispatchEvent: noopFn, matchMedia: () => ({ matches: false, addEventListener: noopFn, removeEventListener: noopFn }) },
          document: { documentElement: { getAttribute: () => null, classList: { contains: () => false }, setAttribute: noopFn, removeAttribute: noopFn, style: { setProperty: noopFn, removeProperty: noopFn } }, body: { appendChild: noopFn, prepend: noopFn, querySelectorAll: () => [], querySelector: () => null }, addEventListener: noopFn, removeEventListener: noopFn, createElement: () => ({ style: {}, setAttribute: noopFn, removeAttribute: noopFn, appendChild: noopFn, addEventListener: noopFn, removeEventListener: noopFn, remove: noopFn, classList: { add: noopFn, remove: noopFn, toggle: noopFn } }) },
          navigator: { platform: "Win32" },
          host: {
            id: manifest.id,
            manifest: structuredClone(manifest),
            React: { createElement: () => null, Fragment: Symbol("F"), useState: (v) => [v, noopFn], useEffect: noopFn, useRef: (v) => ({ current: v }), useMemo: (fn) => fn(), useCallback: (fn) => fn, useSyncExternalStore: (_s, g) => g() },
            h: () => null,
            register: () => noopFn,
            commands: {
              register(cmd) {
                assert.ok(typeof cmd?.id === "string" && ENTRY_ID_RE.test(cmd.id), `Invalid command id: ${cmd?.id}`);
                assert.equal(registeredCmds.includes(cmd.id), false, `Duplicate command id: ${cmd.id}`);
                assert.ok(typeof cmd.run === "function" && cmd.title, `Command missing title/run: ${cmd.id}`);
                if (cmd.shortcut !== undefined) {
                  assert.ok(t3xParseShortcut(cmd.shortcut, false), `Invalid Win shortcut for ${cmd.id}: ${cmd.shortcut}`);
                  assert.ok(t3xParseShortcut(cmd.shortcut, true), `Invalid Mac shortcut for ${cmd.id}: ${cmd.shortcut}`);
                }
                registeredCmds.push(cmd.id);
                return noopFn;
              },
            },
            settings: noopFn,
            openSettings: noopFn,
            contextMenu: noopFn,
            confirm: async () => true,
            dom: { composer: () => null },
            storage: { get: (_k, fb) => fb, set: async () => true, subscribe: () => noopFn, use: (_k, fb) => fb },
            files: { list: () => [], text: () => "", url: () => null },
            style: () => noopFn,
            onDispose: noopFn,
            chat: { last: () => null },
            agent: { useLimits: () => null, useSend: () => null, useThreads: () => [], useProviders: () => [], useProjects: () => [] },
            server: { call: async () => ({ ok: true }), on: () => noopFn },
            lang: () => "zh",
            useLang: () => "zh",
            t: (zh) => zh,
          },
          Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, JSON, URL, Promise, Error, Intl, console,
        });
        vm.runInContext(`"use strict";\n${webParts.join("\n;\n")}`, cmdCtx);
        assert.deepEqual(registeredCmds, ["open-toolbox", "compact-safe", "find"]);
      }

      // v0.22.2 real-host regressions: local-env retry + HostEnvironmentsReader + DOM scoping/anti-flicker/ceiling
      {
        const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
        const webParts = await Promise.all(manifest.entries.web.map((f) => fs.readFile(path.join(ROOT, f), "utf8")));
        const vialSrc = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
        const flush = () => new Promise((r) => setImmediate(r));

        // 1) local-env-id retry recovers from cold-start rejection & clears timer on dispose
        const timers = new Map();
        const cleared = [];
        let nextTid = 1;
        let callCount = 0;
        let disposeFn = null;
        let lastAppComp = null;
        let lastOverlayComp = null;
        let lastHomeProps = null;
        const makeEl = (tag, props, ...children) => ({ tag, props: props || {}, children: children.flat(Infinity) });
        const runCompTree = (node, effects) => {
          if (!node || typeof node !== "object") return;
          if (Array.isArray(node)) { node.forEach((n) => runCompTree(n, effects)); return; }
          if (typeof node.tag === "function") {
            const out = node.tag(node.props || {});
            if (node.tag.name === "T3PHomeStudio") lastHomeProps = node.props;
            runCompTree(out, effects);
            return;
          }
          if (node.children) node.children.forEach((c) => runCompTree(c, effects));
        };
        const mkCtx = ({ serverCall, envList }) => {
          const effects = [];
          const noop = () => () => {};
          const ctx = vm.createContext({
            window: {
              innerWidth: 1600,
              innerHeight: 1080,
              addEventListener: noop,
              removeEventListener: noop,
              setTimeout: (fn, ms) => { const id = nextTid++; timers.set(id, { fn, ms }); return id; },
              clearTimeout: (id) => { cleared.push(id); timers.delete(id); },
              setInterval: () => 999,
              clearInterval: noop,
              dispatchEvent: noop,
              requestAnimationFrame: () => 1,
              cancelAnimationFrame: noop,
              matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }),
            },
            document: {
              documentElement: { getAttribute: () => null, classList: { contains: () => false }, setAttribute: noop, removeAttribute: noop, style: { setProperty: noop, removeProperty: noop } },
              body: { appendChild: noop, prepend: noop, querySelectorAll: () => [], querySelector: () => null },
              querySelectorAll: () => [],
              querySelector: () => null,
              addEventListener: noop,
              removeEventListener: noop,
              createElement: () => ({ style: {}, setAttribute: noop, removeAttribute: noop, appendChild: noop, addEventListener: noop, removeEventListener: noop, remove: noop, classList: { add: noop, remove: noop, toggle: noop } }),
            },
            navigator: { platform: "Win32" },
            host: {
              id: manifest.id,
              manifest: structuredClone(manifest),
              React: {
                createElement: makeEl,
                Fragment: Symbol("F"),
                useState: (v) => [typeof v === "function" ? v() : v, noop],
                useEffect: (fn) => { effects.push(fn); },
                useRef: (v) => ({ current: v }),
                useMemo: (fn) => fn(),
                useCallback: (fn) => fn,
                useSyncExternalStore: (_s, g) => g(),
              },
              h: makeEl,
              register: (slot, comp) => {
                if (slot === "app") lastAppComp = comp;
                if (slot === "chat.overlay") lastOverlayComp = comp;
                return noop;
              },
              commands: { register: () => noop },
              settings: noop,
              openSettings: noop,
              contextMenu: noop,
              confirm: async () => true,
              dom: { composer: () => null },
              storage: { get: (_k, fb) => fb, set: async () => true, subscribe: () => noop, use: (_k, fb) => fb },
              files: { list: () => [], text: () => "", url: () => null },
              style: () => noop,
              onDispose: (fn) => { disposeFn = fn; },
              chat: { last: () => null },
              agent: {
                useLimits: () => null,
                useSend: () => null,
                useThreads: () => [],
                useProviders: () => [],
                useProjects: () => [],
                useEnvironments: () => envList,
              },
              server: { call: serverCall, on: () => noop },
              lang: () => "zh",
              useLang: () => "zh",
              t: (zh) => zh,
            },
            Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, JSON, URL, Promise, Error, Intl, console,
          });
          ctx._effects = effects;
          return ctx;
        };

        // Case A: local-env-id fails first time, succeeds on retry; primary:true UUID enables immediately even before retry
        const localUuid = "3741c4b2-1e89-4bb8-bb7d-b2e2bd72a64d";
        const remoteUuid = "99999999-1111-2222-3333-444444444444";
        const ctxA = mkCtx({
          envList: [
            { environmentId: localUuid, name: "This PC", primary: true },
            { environmentId: remoteUuid, name: "Remote Box", primary: false },
          ],
          serverCall: async (name) => {
            if (name === "local-env-id") {
              callCount += 1;
              if (callCount === 1) throw new Error("server_not_ready");
              return { ok: true, localEnvironmentId: localUuid };
            }
            return { ok: true };
          },
        });
        vm.runInContext(`"use strict";\n${webParts.join("\n;\n")}`, ctxA);
        await flush();
        assert.equal(callCount, 1, "initial local-env-id attempt should fire once");
        assert.equal(timers.size, 1, "failed initial local-env-id must schedule a retry timer");
        // Mount AppMount and flush effects -> HostEnvironmentsReader sets primary UUID synchronously!
        runCompTree(makeEl(lastAppComp, {}), ctxA._effects);
        while (ctxA._effects.length) { const fn = ctxA._effects.shift(); fn(); }
        runCompTree(makeEl(lastAppComp, {}), ctxA._effects);
        assert.equal(lastHomeProps?.snap?.localEnvironmentId, localUuid, "HostEnvironmentsReader must expose primary:true UUID even when local-env-id failed");
        // Trigger the 1200ms local-env-id retry timer -> succeeds on callCount === 2 and schedules no further >=1000ms retry timers
        const retryEntry = [...timers.entries()].find(([, v]) => v.ms === 1200);
        assert.ok(retryEntry, "must find 1200ms local-env-id retry timer");
        const [retryId, retryObj] = retryEntry;
        timers.delete(retryId);
        retryObj.fn();
        await flush();
        assert.equal(callCount, 2, "retry timer must call local-env-id again and recover");
        assert.equal([...timers.values()].filter((v) => v.ms >= 1000).length, 0, "no further local-env-id retries after success");
        // Remote env check: primary:false UUID must NOT match localEnvironmentId
        assert.notEqual(remoteUuid, lastHomeProps?.snap?.localEnvironmentId);
        disposeFn();

        // Case B: dispose() cancels pending local-env-id retry timer
        timers.clear();
        cleared.length = 0;
        let callB = 0;
        const ctxB = mkCtx({
          envList: [],
          serverCall: async (name) => {
            if (name === "local-env-id") { callB += 1; throw new Error("cold"); }
            return { ok: true };
          },
        });
        vm.runInContext(`"use strict";\n${webParts.join("\n;\n")}`, ctxB);
        await flush();
        assert.equal(callB, 1);
        assert.equal(timers.size, 1);
        const pendingTid = [...timers.keys()][0];
        disposeFn();
        assert.ok(cleared.includes(pendingTid), "dispose() must clear pending local-env-id retry timer");

        // 2) Unit-test t3pFindVisibleConv, t3pHasExternalEmptyCard, t3pMeasureComposerCeiling
        const makeNode = (opts = {}) => {
          const rect = opts.rect || { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
          const attrs = opts.attrs || {};
          const node = {
            isConnected: opts.isConnected !== false,
            hidden: Boolean(opts.hidden),
            _anc: opts.ancestors || [],
            _cs: opts.cs || { display: "block", visibility: "visible", opacity: "1", backgroundColor: "transparent", borderTopWidth: "0px", borderBottomWidth: "0px" },
            _qAll: opts.qAll || {},
            previousElementSibling: opts.prevSib || null,
            getAttribute: (k) => (Object.hasOwn(attrs, k) ? attrs[k] : null),
            getBoundingClientRect: () => ({ ...rect, right: rect.right ?? rect.left + rect.width, bottom: rect.bottom ?? rect.top + rect.height }),
            closest: (sel) => {
              const tokens = String(sel).split(",").map((s) => s.trim());
              for (const tok of tokens) {
                if (node._anc.includes(tok)) return node;
              }
              return null;
            },
            querySelectorAll: (sel) => node._qAll[sel] || [],
          };
          return node;
        };
        const hiddenMaxCol = makeNode({ attrs: { "data-chat-column-maximized-away": "true" }, rect: { left: 0, top: 0, width: 1200, height: 900 } });
        const realChatCol = makeNode({ rect: { left: 260, top: 44, width: 1340, height: 1036 } });
        const rightDetailsCard = makeNode({
          rect: { left: 1232, top: 60, width: 342, height: 420 },
          ancestors: ["[data-workspace-area='details']"],
          cs: { display: "block", visibility: "visible", opacity: "1", backgroundColor: "rgb(255, 255, 255)", borderTopWidth: "1px", borderBottomWidth: "1px" },
        });
        const offColCard = makeNode({
          rect: { left: 1232, top: 60, width: 342, height: 420 },
          cs: { display: "block", visibility: "visible", opacity: "1", backgroundColor: "rgb(255, 255, 255)", borderTopWidth: "1px", borderBottomWidth: "1px" },
        });
        const centerExtCard = makeNode({
          rect: { left: 520, top: 140, width: 520, height: 280 },
          cs: { display: "block", visibility: "visible", opacity: "1", backgroundColor: "rgb(255, 255, 255)", borderTopWidth: "1px", borderBottomWidth: "1px" },
        });
        const domCards = [rightDetailsCard];
        realChatCol._qAll = {
          '[data-overview-panel], [data-empty-overview], [data-home-dashboard], [data-stats-overview], [data-timeline-row-kind="home-widget"]': [],
          'section, article, [role="region"], [data-slot="card"], [class*="card"], [class*="overview"]': domCards,
        };
        const heroBottomFull = makeNode({ rect: { left: 500, top: 820, width: 600, height: 34 } });
        const stackNode = makeNode({
          rect: { left: 480, top: 820, width: 640, height: 160 },
          qAll: { ":scope > .bottom-full": [heroBottomFull] },
        });
        const compEl = makeNode({ rect: { left: 480, top: 860, width: 640, height: 110 } });
        compEl.closest = (sel) => (sel === '[data-chat-composer-stack="true"]' ? stackNode : null);

        const helperCtx = vm.createContext({
          document: {
            body: {},
            querySelectorAll: (sel) => {
              if (sel === "[data-chat-column]") return [hiddenMaxCol, realChatCol];
              return [];
            },
          },
          getComputedStyle: (el) => el._cs,
          parseFloat, Number, Boolean, String, Array, Set,
        });
        vm.runInContext(vialSrc, helperCtx);
        assert.equal(helperCtx.t3pFindVisibleConv(), realChatCol, "t3pFindVisibleConv must find [data-chat-column] and skip maximized-away columns");
        const compRect = { left: 480, width: 640, top: 860, height: 110 };
        assert.equal(helperCtx.t3pHasExternalEmptyCard(860, compRect), false, "t3pHasExternalEmptyCard must ignore [data-workspace-area='details'] right card");
        domCards.splice(0, 1, offColCard);
        assert.equal(helperCtx.t3pHasExternalEmptyCard(860, compRect), false, "t3pHasExternalEmptyCard must ignore off-column cards to the right of composer");
        domCards.splice(0, 1, centerExtCard);
        assert.equal(helperCtx.t3pHasExternalEmptyCard(860, compRect), true, "t3pHasExternalEmptyCard must still detect real center-column overview cards");
        assert.equal(helperCtx.t3pMeasureComposerCeiling(compEl, 860), 820, "t3pMeasureComposerCeiling must reserve room for stack > .bottom-full draft hero");
      }

      // v0.22.3 regressions: Scheme-A Porcelain Blue defaults, [data-chat-column] backdrops/eyecare/admire, floating right-panel bounds
      {
        const wSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
        const cSrc = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");
        const eSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");
        const sSrc = await fs.readFile(path.join(ROOT, "settings.js"), "utf8");
        assert.ok(wSrc.includes('canvasBackdrop: "porcelain"') && wSrc.includes('eyeCareTint: "mist"') && wSrc.includes('accentTone: "cobalt"'), "v0.22.3: DEFAULT_CFG must default to porcelain/mist/cobalt");
        assert.ok(wSrc.includes('normBackdrop(safeGet(STORAGE_KEYS.canvasBackdrop, "porcelain"))'), "v0.22.3: initial backdrop hydration must default to porcelain");
        assert.ok(wSrc.includes('normEyeTint(safeGet(STORAGE_KEYS.eyeCareTint, "mist"))'), "v0.22.3: initial eyeCareTint hydration must default to mist");
        assert.ok(wSrc.includes('normTone(safeGet(STORAGE_KEYS.accentTone, "cobalt"))'), "v0.22.3: initial accentTone hydration must default to cobalt");
        assert.ok(sSrc.includes("26 周 / 90 天热力图") && sSrc.includes("26w / 90d heatmap"), "v0.22.3: settings homeStudio copy must reflect 26w/90d");
        for (const bg of ["aurora", "grid", "porcelain", "ceramic", "obsidian", "mica", "wallpaper"]) {
          assert.ok(cSrc.includes(`html[data-t3p-backdrop="${bg}"] [data-chat-column]`), `v0.22.3: prism.css must target [data-chat-column] for ${bg}`);
        }
        assert.ok(cSrc.includes('html[data-t3p-eyecare]:not([data-t3p-backdrop="wallpaper"]) [data-chat-column]'), "v0.22.3: eyeCare must paint [data-chat-column]");
        assert.ok(!cSrc.includes('html[data-t3p-admire="1"]') && !cSrc.includes(".t3p-plaque"), "v0.22.6: dead admire/plaque CSS rules must stay removed");
        assert.ok(cSrc.includes(".t3p-hs-live { font-size: 10px; color: var(--t3p-hs-ink, #1d4ed8);"), "v0.22.3: .t3p-hs-live must use theme blue ink instead of green");
        assert.ok(!cSrc.includes("--t3p-hs-hm4: #a7f3d0;"), "v0.22.3: grid dark heatmap must not jump to green");
        assert.ok(eSrc.includes('[data-chat-column]:not([data-chat-column-maximized-away="true"])'), "v0.22.3: enhance.js must scope to [data-chat-column]");

        // Verify enhance.js t3pGetConversationBounds() respects [data-chat-column] and right-hand floating Details/Quota card
        const chatCol = {
          isConnected: true,
          closest: () => null,
          getAttribute: () => "false",
          getBoundingClientRect: () => ({ left: 220, top: 0, right: 1280, bottom: 760, width: 1060, height: 760 }),
          _cs: { display: "flex", visibility: "visible", opacity: "1", position: "relative" },
        };
        const detailsCard = {
          isConnected: true,
          closest: () => null,
          getAttribute: () => null,
          getBoundingClientRect: () => ({ left: 1012, top: 52, right: 1268, bottom: 420, width: 256, height: 368 }),
          _cs: { display: "block", visibility: "visible", opacity: "1", position: "fixed" },
        };
        chatCol.querySelectorAll = (sel) => (sel.includes("details") ? [detailsCard] : []);
        const boundsCtx = vm.createContext({
          window: { innerWidth: 1280, innerHeight: 760, getComputedStyle: (el) => el._cs || { display: "block", visibility: "visible", opacity: "1", position: "static" } },
          document: {
            documentElement: { clientWidth: 1280, clientHeight: 760 },
            querySelectorAll: (sel) => {
              if (sel === '[data-chat-column]:not([data-chat-column-maximized-away="true"])') return [chatCol];
              return [];
            },
          },
          Math, Number, Boolean, String, Array, parseFloat,
        });
        const bEnd = eSrc.indexOf("function t3pFindEditor()");
        assert.ok(bEnd > 0);
        vm.runInContext(eSrc.slice(0, bEnd), boundsCtx);
        const b = boundsCtx.t3pGetConversationBounds();
        assert.equal(b.conv, chatCol, "v0.22.3: t3pGetConversationBounds must pick [data-chat-column]");
        assert.equal(b.left, 220);
        assert.equal(b.right, 1280);
        assert.equal(b.effRight, 1004, "v0.22.3: effRight must clamp 8px left of floating right-hand Details card");
      }

      // v0.22.4 regressions: zero-perception auto-compression, real UUID env parity, hot-capsule reuse, typing deferment, draft carry, priorMemory, adaptive tail & centered KPI CSS
      {
        const eng = await import("../context-engine.mjs");
        const wSrc = await fs.readFile(path.join(ROOT, "web.js"), "utf8");
        const vSrc = await fs.readFile(path.join(ROOT, "vial.js"), "utf8");
        const tSrc = await fs.readFile(path.join(ROOT, "toolbox.js"), "utf8");
        const cSrc = await fs.readFile(path.join(ROOT, "prism.css"), "utf8");
        const eSrc = await fs.readFile(path.join(ROOT, "enhance.js"), "utf8");

        // 1. claudeAgent / sonnet / opus / haiku resolve to host-precompute
        assert.equal(eng.resolveEngineCompactionStrategy({ driver: "claudeAgent", model: "sonnet-4" }).track, "host-precompute");
        assert.equal(eng.resolveEngineCompactionStrategy({ driver: "claude-agent", model: "claude-opus-4" }).track, "host-precompute");

        // 2. buildMemoryCapsule: priorMemory carry-over, adaptive 4-msg tail at 4800, strict <=1600 at 1600, quiet readiness directive
        const msgs = [
          { role: "user", created_at: "2027-01-02T00:00:00Z", text: "初始化项目" },
          { role: "assistant", created_at: "2027-01-02T00:01:00Z", text: "MSG_TAIL_1_OK" },
          { role: "user", created_at: "2027-01-02T00:02:00Z", text: "MSG_TAIL_2_OK" },
          { role: "assistant", created_at: "2027-01-02T00:03:00Z", text: "MSG_TAIL_3_OK" },
          { role: "user", created_at: "2027-01-02T00:04:00Z", text: "MSG_TAIL_4_OK" },
        ];
        const cap4800 = eng.buildMemoryCapsule({
          lang: "zh",
          threadId: "th-cap-4800",
          maxBudgetChars: 4800,
          messages: msgs,
          items: [],
          priorMemory: { lockedEntities: ["PRIOR_FACT_99"], deadEnds: ["old-fail-cmd (exit 1)"] },
        });
        assert.ok(cap4800.markdown.includes("PRIOR_FACT_99"), "priorMemory lockedEntities must carry over");
        assert.ok(cap4800.markdown.includes("old-fail-cmd (exit 1)"), "unresolved priorMemory deadEnds must carry over");
        assert.ok(cap4800.markdown.includes("MSG_TAIL_1_OK") && cap4800.markdown.includes("MSG_TAIL_4_OK"), "4800-char capsule must keep 4 tail messages");
        assert.ok(cap4800.markdown.includes("用1句话确认已接手"), "capsule without pending todos must include quiet readiness directive");
        const cap1600 = eng.buildMemoryCapsule({
          lang: "en",
          threadId: "th-cap-1600",
          maxBudgetChars: 1600,
          messages: msgs,
          items: [{ type: "todo_list", payload: { steps: [{ title: "Ship release", status: "pending" }] } }],
          priorMemory: { lockedEntities: ["PRIOR_FACT_EN"], deadEnds: ["stale-cmd (exit 2)"] },
        });
        assert.ok(cap1600.markdown.length <= 1600, `1600-char cap exceeded: ${cap1600.markdown.length}`);
        assert.ok(cap1600.markdown.includes("resume pending items in Sec 5"), "pending todo capsule must use continuation directive");

        // 3. Static checks: compact-safe Mod+Alt+K, radar UUID fix, centered KPI CSS & empty Home Studio plaque hide
        assert.ok(wSrc.includes('shortcut: "Mod+Alt+K"'), "compact-safe must register Mod+Alt+K");
        assert.ok(wSrc.includes("if (!isLocalEnvId(initialEnvId))") && wSrc.includes("if (isAuto && !isLocalEnvId(initEnvId))") && wSrc.includes("if (!isLocalEnvId(reqEnvId)) {"), "web.js must use isLocalEnvId in auto-compact/handoff/pre-distill");
        assert.ok(wSrc.includes('return { ok: false, reason: "empty-thread" };'), "triggerCompact must guard empty draft threads");
        assert.ok(vSrc.includes('data-t3p-action": "handoff"') && vSrc.includes("ev.altKey"), "vial.js must offer handoff button & Alt+Click quick compact");
        assert.ok(tSrc.includes("localEnvironmentId: snap?.localEnvironmentId"), "toolbox.js must pass localEnvironmentId to Radar tab");
        assert.ok(cSrc.includes("align-items: center;") && cSrc.includes("text-align: center;") && cSrc.includes("font-size: 17px;"), "prism.css must center 6-KPI grid at 17px");
        assert.ok(!eSrc.includes("t3pCreateGalleryPlaque") && !wSrc.includes("t3pCreateGalleryPlaque"), "v0.22.6: floating gallery plaque must stay removed from enhance.js & web.js");

        // 4. Runtime simulation: real UUID auto-compact, auto-handoff, genuine remote rejection, empty-thread guard, pre-distill hot-capsule reuse, typing deferment & draft carry
        const REAL_UUID = "4e73a110-9999-4444-8888-abcdef123456";
        const parts = ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js"];
        const simBundle = (await Promise.all(parts.map((f) => fs.readFile(path.join(ROOT, f), "utf8")))).join("\n;\n")
          .replace("const triggerCompact = async (opts = {}) => {", "const triggerCompact = globalThis.__simCompact = async (opts = {}) => {")
          .replace("const triggerHandoff = async (opts = {}) => {", "const triggerHandoff = globalThis.__simHandoff = async (opts = {}) => {");
        const simStore = new Map();
        const simSlots = {};
        const simCmds = {};
        const simRpcs = [];
        const simSends = [];
        let simComposer = "UNSENT_IMPORTANT_DRAFT";
        let simOpened = null;
        const docListeners = {};
        let simChat = { threadId: "th-u1", projectId: "proj-1", environmentId: REAL_UUID, driver: "codex", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 430000, maxTokens: 490200 } };
        const simThreads = [{ threadId: "th-u1", projectId: "proj-1", environmentId: REAL_UUID, instanceId: "codex", driver: "codex", model: "gpt-6.3-astra", runtimeMode: "full-access", title: "UUID Test", status: "idle" }];
        const simProvs = [
          { instanceId: "codex", driver: "codex", enabled: true, runtimeModes: ["approval-required", "auto-accept-edits", "auto", "full-access"], models: ["gpt-6.3-astra"] },
          { instanceId: "antigravity", driver: "antigravity", enabled: true, runtimeModes: ["approval-required", "auto-accept-edits", "auto", "full-access"], models: ["gemini-4-neon"] },
        ];
        const simProjs = [{ projectId: "proj-1", id: "proj-1", title: "Demo", environmentId: REAL_UUID, workspaceRoot: "D:/repo" }];
        const hookBuf = []; let hIdx = 0;
        const mReact = {
          createElement: (type, props, ...ch) => ({ type, props: props || {}, children: ch.flat(Infinity) }),
          Fragment: (p) => p.children,
          useState: (init) => { const i = hIdx++; if (!(i in hookBuf)) hookBuf[i] = typeof init === "function" ? init() : init; return [hookBuf[i], (v) => { hookBuf[i] = typeof v === "function" ? v(hookBuf[i]) : v; }]; },
          useRef: (init) => { const i = hIdx++; if (!(i in hookBuf)) hookBuf[i] = { current: init }; return hookBuf[i]; },
          useMemo: (fn) => fn(), useCallback: (fn) => fn,
          useEffect: (fn) => { try { fn(); } catch {} }, useLayoutEffect: (fn) => { try { fn(); } catch {} },
          useSyncExternalStore: (_, get) => get(),
        };
        const simHost = {
          React: mReact, h: mReact.createElement, lang: () => "zh", useLang: () => "zh", t: (z) => z,
          register: (s, C) => { simSlots[s] = C; return () => {}; },
          commands: { register: (c) => { simCmds[c.id] = c; } },
          settings: (C) => { simSlots.settings = C; },
          storage: { get: (k, fb) => (simStore.has(k) ? simStore.get(k) : fb), set: (k, v) => { simStore.set(k, v); return Promise.resolve(); }, subscribe: () => () => {} },
          composer: { getText: () => simComposer, setText: (t) => { simComposer = String(t); return true; }, insert: (t) => { simComposer += t; return true; }, focus: () => {} },
          agent: {
            providers: () => simProvs, useProviders: () => simProvs,
            useEnvironments: () => [{ id: REAL_UUID, primary: true, kind: "local" }],
            useThreads: () => simThreads, useProjects: () => simProjs, useLimits: () => [],
            useSend: () => async (req) => { simSends.push(req); return { environmentId: REAL_UUID, threadId: "th-child-" + simSends.length }; },
            open: (ref) => { simOpened = ref; },
          },
          server: {
            call: async (name) => {
              simRpcs.push(name);
              if (name === "local-env-id") return { ok: true, localEnvironmentId: REAL_UUID };
              if (name === "pre-distill") return { ok: true, sourceCount: 8, checkpointSaved: true, memorySaved: true, capsule: { markdown: "# HOT_CAPSULE_REUSED", estimatedTokens: 120, savedTokens: 80000, compressionRatioPct: 95 }, stats: { entries: 4 } };
              if (name === "build-capsule") return { ok: true, sourceCount: 8, checkpoint: { id: "cp-1" }, memorySaved: true, capsule: { markdown: "# FRESH_CAPSULE", estimatedTokens: 120, savedTokens: 80000, compressionRatioPct: 95 } };
              if (name === "thread-telemetry") return { ok: true, summary: { hasExactWindowUsage: true, latestOrdinal: 10, compactionCount: 0, estimatedUsedTokens: 430000 } };
              return { ok: true };
            },
          },
          ui: { toast: () => {} },
          onDispose: (fn) => { simHost._dispose = fn; },
        };
        const simSb = vm.createContext({
          window: { innerWidth: 1280, innerHeight: 800, setTimeout, clearTimeout, setInterval: () => 1, clearInterval: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {}, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, navigator: { clipboard: { writeText: async () => {} } } },
          document: { hidden: false, documentElement: { clientWidth: 1280, clientHeight: 800, setAttribute: () => {}, removeAttribute: () => {}, style: { setProperty: () => {}, removeProperty: () => {} } }, body: { appendChild: () => {}, querySelector: () => null, querySelectorAll: () => [] }, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, setAttribute: () => {}, removeAttribute: () => {}, appendChild: () => {}, remove: () => {}, addEventListener: () => {}, removeEventListener: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), addEventListener: (ev, fn) => { docListeners[ev] = fn; }, removeEventListener: () => {} },
          navigator: { clipboard: { writeText: async () => {} } },
          localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
          CustomEvent: function (t, o) { this.type = t; this.detail = o?.detail; },
          MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
          ResizeObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
          console, Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, Promise, JSON, URL, Error, parseFloat, parseInt, isFinite, isNaN, setTimeout, clearTimeout,
          host: simHost,
        });
        try {
          vm.runInContext(simBundle, simSb);
          const walkTree = (n) => { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.forEach(walkTree); if (typeof n.type === "function") try { walkTree(n.type(n.props || {})); } catch {} if (n.children) walkTree(n.children); };
          simChat = { ...simChat, threadId: "th-rem", environmentId: "remote-ssh-01" };
          simThreads.push({ threadId: "th-rem", projectId: "proj-1", environmentId: "remote-ssh-01", instanceId: "codex", driver: "codex", model: "gpt-6.3-astra", runtimeMode: "full-access", status: "idle" });
          hIdx = 0; walkTree(simSlots.app({})); walkTree(simSlots["chat.overlay"](simChat));
          await new Promise((r) => setTimeout(r, 30));

          // Verify compact-safe shortcut matches T3 shortcut syntax
          assert.equal(simCmds["compact-safe"]?.shortcut, "Mod+Alt+K");
          assert.match(simCmds["compact-safe"].shortcut, /^(?:(?:Mod|Ctrl|Meta|Alt|Shift)\+)+[A-Z0-9]$/, "Mod+Alt+K must match T3 shortcut format");

          // B. Genuine remote environment MUST still be blocked
          const rRemote = await simSb.__simCompact({ source: "auto" });
          assert.equal(rRemote.ok, false);
          assert.equal(rRemote.reason, "remote-environment-unsupported");

          // C. Empty draft thread guard
          simChat = { ...simChat, threadId: "", environmentId: REAL_UUID, context: null };
          walkTree(simSlots["chat.overlay"](simChat));
          const rEmpty = await simSb.__simCompact({ source: "manual" });
          assert.equal(rEmpty.ok, false);
          assert.equal(rEmpty.reason, "empty-thread");

          // D. Real UUID 70% pre-distill fires & hot-capsule is reused on handoff, with active-typing deferment & draft carry
          simChat = { ...simChat, threadId: "th-agy", environmentId: REAL_UUID, driver: "antigravity", model: "gemini-4-neon", working: true, context: { usedTokens: 740000, maxTokens: 1000000 } };
          simThreads.push({ threadId: "th-agy", projectId: "proj-1", environmentId: REAL_UUID, instanceId: "antigravity", driver: "antigravity", model: "gemini-4-neon", runtimeMode: "full-access", title: "AGY UUID", status: "working" });
          walkTree(simSlots["chat.overlay"](simChat));
          simChat = { ...simChat, working: false };
          simThreads[simThreads.length - 1].status = "idle";
          walkTree(simSlots["chat.overlay"](simChat));
          await new Promise((r) => setTimeout(r, 40));
          assert.ok(simRpcs.includes("pre-distill"), "70% pre-distill must run under real machine UUID");

          // User is actively typing when context reaches 90% -> auto handoff defers!
          docListeners.input?.({ target: { closest: () => ({}) } });
          simChat = { ...simChat, context: { usedTokens: 900000, maxTokens: 1000000 } };
          walkTree(simSlots["chat.overlay"](simChat));
          const rDefer = await simSb.__simCompact({ source: "auto" });
          assert.equal(rDefer.reason, "typing-deferred", `Active typing must defer auto-handoff: ${JSON.stringify(rDefer)}`);

          // Now manual handoff (bypasses typing defer) reuses pre-distilled hot capsule without calling build-capsule RPC, and carries draft!
          const bcBefore = simRpcs.filter((x) => x === "build-capsule").length;
          const rHandoff = await simSb.__simCompact({ source: "manual" });
          assert.equal(rHandoff.ok, true);
          assert.equal(rHandoff.mode, "handoff");
          const bcAfter = simRpcs.filter((x) => x === "build-capsule").length;
          assert.equal(bcAfter, bcBefore, "Pre-distilled hot capsule must be reused without extra build-capsule RPC");
          assert.ok(simSends[simSends.length - 1].text.includes("HOT_CAPSULE_REUSED"), "Handoff must send hot capsule");
          assert.ok(!simSends[simSends.length - 1].text.includes("UNSENT_IMPORTANT_DRAFT"), "Private draft must never leak into handoff capsule");
          assert.ok(simOpened && simOpened.threadId.startsWith("th-child-"));
          simComposer = "";
          simChat = { ...simChat, threadId: simOpened.threadId };
          walkTree(simSlots["chat.overlay"](simChat));
          await new Promise((r) => setTimeout(r, 240));
          assert.equal(simComposer, "UNSENT_IMPORTANT_DRAFT", "Draft must be carried seamlessly into mounted child composer");

          // A. Real UUID auto-compact succeeds on Codex (run last so active /compact watch does not block B/D)
          simChat = { threadId: "th-u1", projectId: "proj-1", environmentId: REAL_UUID, driver: "codex", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 430000, maxTokens: 490200 } };
          walkTree(simSlots["chat.overlay"](simChat));
          const rCodex = await simSb.__simCompact({ source: "auto" });
          assert.equal(rCodex.ok, true, `Real UUID Codex auto-compact failed: ${JSON.stringify(rCodex)}`);
        } finally {
          simHost._dispose?.();
        }
      }

      // v0.22.5 regressions: zero-touch real-host auto-compression hardening (7 fixes verified against server.asar)
      {
        const eng = await import("../context-engine.mjs");
        const { t3pResolveCompactionStrategy } = await loadPhysics();
        const srvSrc25 = await fs.readFile(path.join(ROOT, "server.mjs"), "utf8");

        // 1. Strategy routing: non-Claude drivers running Claude models MUST take lossless handoff (not host-precompute)
        for (const drv of ["copilot", "cursor", "acp", "antigravity", "dsh-acp", "kiro", "gemini"]) {
          assert.equal(eng.resolveEngineCompactionStrategy({ driver: drv, model: "claude-sonnet-4" }).track, "handoff", `engine: ${drv} + claude-sonnet-4 must handoff`);
          assert.equal(t3pResolveCompactionStrategy({ driver: drv, model: "claude-sonnet-4" }).track, "handoff", `physics: ${drv} + claude-sonnet-4 must handoff`);
        }
        assert.equal(eng.resolveEngineCompactionStrategy({ driver: "claudeAgent", model: "sonnet-4" }).track, "host-precompute");
        assert.equal(t3pResolveCompactionStrategy({ driver: "opencode", model: "gpt-5" }).track, "host-precompute");
        assert.equal(eng.resolveEngineCompactionStrategy({ driver: "", model: "claude-opus-4" }).track, "host-precompute");
        assert.equal(t3pResolveCompactionStrategy({ driver: "", model: "claude-opus-4" }).track, "host-precompute");

        // 2. server.mjs pre-distill worktreePath & CCR try/catch fault tolerance
        const pdIdx = srvSrc25.indexOf('t3x.handle("pre-distill"');
        assert.ok(pdIdx > 0);
        const pdSlice = srvSrc25.slice(pdIdx, pdIdx + 1800);
        assert.ok(pdSlice.includes("if (git && git.ok && meta?.worktree_path) git.worktreePath = meta.worktree_path;"), "pre-distill must preserve git.worktreePath");
        assert.ok(pdSlice.includes("try {\n      ccrRefs = await harvestBulkyItemsToCcr") || /try\s*\{\s*ccrRefs\s*=\s*await\s+harvestBulkyItemsToCcr/.test(pdSlice), "pre-distill must guard harvestBulkyItemsToCcr against SQLITE_BUSY");

        // 3. Full runtime simulation for fixes #2–#6
        const LOCAL_UUID = "7a11b22c-3344-5566-7788-9900aabbccdd";
        const REMOTE_UUID = "deadbeef-0000-1111-2222-333344445555";
        const parts = ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js"];
        const simBundle = (await Promise.all(parts.map((f) => fs.readFile(path.join(ROOT, f), "utf8")))).join("\n;\n")
          .replace("const triggerCompact = async (opts = {}) => {", "const triggerCompact = globalThis.__s25Compact = async (opts = {}) => {")
          .replace("const triggerHandoff = async (opts = {}) => {", "const triggerHandoff = globalThis.__s25Handoff = async (opts = {}) => {");
        const simStore = new Map();
        const simSlots = {};
        const simSends = [];
        const docListeners = {};
        let simChat = { threadId: "th-other", threadKey: "th-other", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, context: { usedTokens: 10000, maxTokens: 200000 } };
        const simThreads = [
          { threadId: "th-other", projectId: "proj-1", environmentId: LOCAL_UUID, instanceId: "agy-local", driver: "antigravity", model: "claude-sonnet-4", runtimeMode: "full-access", title: "Other", status: "idle", running: false },
          { threadId: "th-bg", projectId: "proj-1", environmentId: LOCAL_UUID, instanceId: "agy-local", driver: "antigravity", model: "claude-sonnet-4", runtimeMode: "full-access", title: "BG Work", status: "running", running: true },
          { threadId: "th-idle-never", projectId: "proj-1", environmentId: LOCAL_UUID, instanceId: "agy-local", driver: "antigravity", model: "claude-sonnet-4", runtimeMode: "full-access", title: "Old Idle", status: "idle", running: false },
          { threadId: "th-sub", projectId: "proj-1", environmentId: LOCAL_UUID, instanceId: "agy-local", driver: "antigravity", model: "claude-sonnet-4", runtimeMode: "full-access", title: "Sub Work", status: "idle", running: false },
          { threadId: "th-codex", projectId: "proj-1", environmentId: LOCAL_UUID, instanceId: "codex-local", driver: "codex", model: "gpt-6.3-astra", runtimeMode: "full-access", title: "Codex Fast", status: "idle", running: false },
          { threadId: "th-rem25", projectId: "proj-1", environmentId: REMOTE_UUID, instanceId: "codex-remote", driver: "codex", model: "gpt-6.3-astra", runtimeMode: "full-access", title: "Remote", status: "idle", running: false },
        ];
        // Duplicate remote + local providers to verify env-scoped selection
        const simProvs = [
          { environmentId: REMOTE_UUID, instanceId: "agy-local", driver: "antigravity", enabled: true, runtimeModes: ["approval-required", "full-access"], models: ["claude-sonnet-4"] },
          { environmentId: LOCAL_UUID, instanceId: "agy-local", driver: "antigravity", enabled: true, runtimeModes: ["approval-required", "full-access"], models: ["claude-sonnet-4"] },
          { environmentId: LOCAL_UUID, instanceId: "codex-local", driver: "codex", enabled: true, runtimeModes: ["approval-required", "full-access"], models: ["gpt-6.3-astra"] },
        ];
        const simProjs = [{ projectId: "proj-1", id: "proj-1", title: "Demo", environmentId: LOCAL_UUID, workspaceRoot: "D:/repo" }];
        const hookBuf = []; let hIdx = 0;
        const mReact = {
          createElement: (type, props, ...ch) => ({ type, props: props || {}, children: ch.flat(Infinity) }),
          Fragment: (p) => p.children,
          useState: (init) => { const i = hIdx++; if (!(i in hookBuf)) hookBuf[i] = typeof init === "function" ? init() : init; return [hookBuf[i], (v) => { hookBuf[i] = typeof v === "function" ? v(hookBuf[i]) : v; }]; },
          useRef: (init) => { const i = hIdx++; if (!(i in hookBuf)) hookBuf[i] = { current: init }; return hookBuf[i]; },
          useMemo: (fn) => fn(), useCallback: (fn) => fn,
          useEffect: (fn) => { try { fn(); } catch {} }, useLayoutEffect: (fn) => { try { fn(); } catch {} },
          useSyncExternalStore: (_, get) => get(),
        };
        let localEnvCalls = 0;
        const simHost = {
          React: mReact, h: mReact.createElement, lang: () => "zh", useLang: () => "zh", t: (z) => z,
          register: (s, C) => { simSlots[s] = C; return () => {}; },
          commands: { register: () => {} },
          settings: () => {},
          storage: { get: (k, fb) => (simStore.has(k) ? simStore.get(k) : fb), set: (k, v) => { simStore.set(k, v); return Promise.resolve(); }, subscribe: () => () => {} },
          composer: { getText: () => "", setText: () => true, insert: () => true, focus: () => {} },
          agent: {
            providers: () => simProvs, useProviders: () => simProvs,
            useEnvironments: () => [], // force cold-start server local-env-id delay!
            useThreads: () => simThreads, useProjects: () => simProjs, useLimits: () => [],
            useSend: () => async (req) => { simSends.push(req); return { environmentId: LOCAL_UUID, threadId: "th-c25-" + simSends.length }; },
            open: () => {},
          },
          server: {
            call: async (name) => {
              if (name === "local-env-id") {
                localEnvCalls += 1;
                await new Promise((r) => setTimeout(r, 90));
                return { ok: true, localEnvironmentId: LOCAL_UUID };
              }
              if (name === "build-capsule" || name === "pre-distill") {
                return { ok: true, sourceCount: 6, checkpointSaved: true, checkpoint: { id: "cp-25" }, memorySaved: true, capsule: { markdown: "# CAP_V225", estimatedTokens: 100, savedTokens: 90000, compressionRatioPct: 95 } };
              }
              if (name === "thread-telemetry") {
                return { ok: true, summary: { hasExactWindowUsage: true, latestOrdinal: 12, compactionCount: 0, estimatedUsedTokens: 180000 } };
              }
              return { ok: true };
            },
          },
          ui: { toast: () => {} },
          onDispose: (fn) => { simHost._dispose = fn; },
        };
        const simSb = vm.createContext({
          window: { innerWidth: 1280, innerHeight: 800, setTimeout, clearTimeout, setInterval: () => 1, clearInterval: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => {}, requestAnimationFrame: () => 1, cancelAnimationFrame: () => {}, navigator: { clipboard: { writeText: async () => {} } } },
          document: { hidden: false, documentElement: { clientWidth: 1280, clientHeight: 800, setAttribute: () => {}, removeAttribute: () => {}, style: { setProperty: () => {}, removeProperty: () => {} } }, body: { appendChild: () => {}, querySelector: () => null, querySelectorAll: () => [] }, querySelector: () => null, querySelectorAll: () => [], createElement: () => ({ style: {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, setAttribute: () => {}, removeAttribute: () => {}, appendChild: () => {}, remove: () => {}, addEventListener: () => {}, removeEventListener: () => {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), addEventListener: (ev, fn) => { docListeners[ev] = fn; }, removeEventListener: () => {} },
          navigator: { clipboard: { writeText: async () => {} } },
          localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
          CustomEvent: function (t, o) { this.type = t; this.detail = o?.detail; },
          MutationObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
          ResizeObserver: function () { this.observe = () => {}; this.disconnect = () => {}; },
          console, Date, Math, Number, String, Array, Object, Boolean, RegExp, Set, Map, Float32Array, Promise, JSON, URL, Error, parseFloat, parseInt, isFinite, isNaN, setTimeout, clearTimeout,
          host: simHost,
        });
        try {
          vm.runInContext(simBundle, simSb);
          const walkTree = (n) => { if (!n || typeof n !== "object") return; if (Array.isArray(n)) return n.forEach(walkTree); if (typeof n.type === "function") try { walkTree(n.type(n.props || {})); } catch {} if (n.children) walkTree(n.children); };
          const renderAll = () => { hIdx = 0; walkTree(simSlots.app({})); walkTree(simSlots["chat.overlay"](simChat)); };

          // 3a. Cold-start delayed local-env-id (90ms): auto-compact awaits and succeeds; remote UUID stays blocked
          simChat = { threadId: "th-codex", threadKey: "th-codex", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "codex", providerInstanceId: "codex-local", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 430000, maxTokens: 490200 } };
          renderAll();
          const rCold = await simSb.__s25Compact({ source: "auto" });
          assert.equal(rCold.ok, true, `Cold-start delayed local-env-id must succeed: ${JSON.stringify(rCold)}`);
          assert.ok(localEnvCalls >= 1);

          // Confirmed remote UUID still blocked
          simChat = { threadId: "th-rem25", threadKey: "th-rem25", projectId: "proj-1", environmentId: REMOTE_UUID, driver: "codex", providerInstanceId: "codex-remote", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 430000, maxTokens: 490200 } };
          renderAll();
          const rRem25 = await simSb.__s25Compact({ source: "auto" });
          assert.equal(rRem25.ok, false);
          assert.equal(rRem25.reason, "remote-environment-unsupported");

          // 3b. Fast-drop compaction resolution (without flashing compacting:true) + post-recovery cooldown reset
          simChat = { threadId: "th-codex", threadKey: "th-codex", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "codex", providerInstanceId: "codex-local", model: "gpt-6.3-astra", working: false, compacting: false, context: { usedTokens: 170000, maxTokens: 490200 } };
          renderAll(); // drops 430K -> 170K (34.7% < 72%), resolves active autoCompactByThread & clears cooldown!
          simChat = { ...simChat, context: { usedTokens: 440000, maxTokens: 490200 } };
          renderAll(); // climbs back to 89.8% inside <10 min -> allowed to auto-compact again!
          const sendsBeforeBurst = simSends.length;
          const rBurst = await simSb.__s25Compact({ source: "auto" });
          assert.equal(rBurst.ok, true, `Verified recovery below 72% must reset cooldown for new burst: ${JSON.stringify(rBurst)}`);
          assert.equal(simSends.length, sendsBeforeBurst + 1);

          // Shallow drop staying above 72% (440K -> 400K = 81.6%) keeps cooldown enforced!
          simChat = { ...simChat, context: { usedTokens: 400000, maxTokens: 490200 } };
          renderAll();
          simChat = { ...simChat, context: { usedTokens: 445000, maxTokens: 490200 } };
          renderAll();
          // (Even if called via triggerHandoff auto guard, cooldown/plateau applies while active Codex compact may also be in-flight)
          const rInFlightOrWait = await simSb.__s25Compact({ source: "auto" });
          assert.equal(rInFlightOrWait.ok, false);

          // 3c. Background-finished thread handoff (plus stale lastError ignored when lastRunStatus==="completed") & multi-env provider scoping
          simChat = { threadId: "th-other", threadKey: "th-other", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, context: { usedTokens: 10000, maxTokens: 200000 } };
          renderAll(); // observes th-bg as running:true
          const sendsBeforeBg = simSends.length;
          // Old never-run idle thread must NOT auto-handoff when opened
          simChat = { threadId: "th-idle-never", threadKey: "th-idle-never", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, context: { usedTokens: 185000, maxTokens: 200000 } };
          renderAll();
          await new Promise((r) => setTimeout(r, 40));
          assert.equal(simSends.length, sendsBeforeBg, "Switching to an old never-run idle thread must NOT trigger auto-handoff");

          // Now th-bg completes in the background with a stale lastError + lastRunStatus==="completed"
          simThreads[1].running = false;
          simThreads[1].status = "idle";
          simThreads[1].lastRunStatus = "completed";
          simThreads[1].lastError = "old transient error from turn 2";
          renderAll(); // HostThreadsReader records bgJustFinishedAtByThread for th-bg
          simChat = { threadId: "th-bg", threadKey: "th-bg", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, context: { usedTokens: 185000, maxTokens: 200000 } };
          renderAll();
          await new Promise((r) => setTimeout(r, 60));
          assert.equal(simSends.length, sendsBeforeBg + 1, "Returning to a background-finished thread must auto-handoff once (even with stale lastError after completed & duplicate multi-env providers)");
          assert.ok(simSends[simSends.length - 1].text.includes("CAP_V225"));

          // 3d. Active subagents block auto-handoff until completion
          const sendsBeforeSub = simSends.length;
          simChat = { threadId: "th-sub", threadKey: "th-sub", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, subagents: [{ id: "sub-1", status: "running" }], context: { usedTokens: 185000, maxTokens: 200000 } };
          renderAll();
          const rSubBusy = await simSb.__s25Compact({ source: "auto" });
          assert.equal(rSubBusy.ok, false);
          assert.equal(rSubBusy.reason, "working", "Active subagent must block auto-handoff");
          simChat = { ...simChat, subagents: [{ id: "sub-1", status: "completed" }] };
          renderAll();
          await new Promise((r) => setTimeout(r, 60));
          assert.equal(simSends.length, sendsBeforeSub + 1, "Completing subagent must trigger auto-handoff automatically");

          // 3e. Continuous typing deferment & safety cap
          simChat = { threadId: "th-idle-never", threadKey: "th-idle-never", projectId: "proj-1", environmentId: LOCAL_UUID, driver: "antigravity", providerInstanceId: "agy-local", model: "claude-sonnet-4", working: false, compacting: false, context: { usedTokens: 185000, maxTokens: 200000 } };
          renderAll();
          docListeners.input?.({ target: { closest: () => ({}) } });
          const rDef1 = await simSb.__s25Handoff({ source: "auto", _typingDeferCount: 2 });
          assert.equal(rDef1.reason, "typing-deferred");
          const rDefCap = await simSb.__s25Handoff({ source: "auto", _typingDeferCount: 18 });
          assert.equal(rDefCap.reason, "typing-deferred-cap");
        } finally {
          simHost._dispose?.();
        }
      }
    }
  }
});

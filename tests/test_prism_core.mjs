import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

import {
  activate,
  countSkillDirs,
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
      t3pIsCompactUnsupportedError, t3pShouldAutoCompact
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
  assert.equal(t3pInferModelMaxTokens("gpt-6.3-astra"), 272_000);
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
        turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed'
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
    const insItem = db.prepare("INSERT INTO orchestration_v2_projection_turn_items VALUES (?, ?, ?, ?, ?)");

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
      insItem.run(`ti-${i}`, "th-ag", "pt-2", "command_execution", "completed");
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
  assert.equal(manifest.version, "0.15.0");
  assert.deepEqual(manifest.entries.web, ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js"]);
  assert.ok(manifest.description.length <= 300);
  assert.ok(manifest.locales.en.description.length <= 300);
  const allCode = (
    await Promise.all(
      ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "effort.js", "settings.js", "web.js", "server.mjs"].map((f) => fs.readFile(path.join(ROOT, f), "utf8"))
    )
  ).join("\n");
  assert.ok(!allCode.includes("48673"));
  assert.ok(!allCode.includes("dsh-go-quota"));
  assert.ok(!allCode.includes("t3-quota-panel"));
  assert.ok(!/\u53cd\u4ee3|reverse[\s-]*proxy|\bproxied\b/i.test(allCode));
  assert.ok(!allCode.includes('data-t3p-action": "handoff"'));
  assert.ok(!allCode.includes('data-t3p-guard-action": "handoff"'));
});

test("Scheme-A flat-bottom crystal tumbler geometry & left outside tick clearance", async () => {
  const shaderCode = await fs.readFile(path.join(ROOT, "shader.js"), "utf8");
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Float32Array, Uint8Array, Date, Map });
  vm.runInContext(`${shaderCode}\n;globalThis.__geo = T3P_GEO;`, ctx);
  const geo = ctx.__geo;
  assert.ok(geo.CX > 50, `Expected vessel shifted right for left outside ticks, got CX=${geo.CX}`);
  assert.ok(geo.FLOOR_OUT - geo.FLOOR_IN >= 8, `Expected heavy flat glass base slab >=8px, got ${geo.FLOOR_OUT - geo.FLOOR_IN}`);
  assert.ok(geo.CX - geo.R_OUT >= 34, `Expected generous left tick margin >=34px, got ${geo.CX - geo.R_OUT}`);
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
      turn_item_id TEXT PRIMARY KEY, thread_id TEXT NOT NULL, provider_turn_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'completed'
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
      canvasBackdrop: "paper", backdropIntensity: "standard", wallpaperScrim: 80,
      vialStyle: "tube", accentTone: "auto", rimMode: "ridge", rimIntensity: "standard",
      prismBorders: true, vialSensitivity: "normal", toolbarTelemetry: true,
      telemetryMode: "avg", speedCardEnabled: false, popCardMode: "vial",
      showQuotaRow: true, guardThreshold: "85", autoCompact: true,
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

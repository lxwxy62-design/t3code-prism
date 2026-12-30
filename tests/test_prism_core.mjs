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
      t3pNormalizeVaultEntry, t3pTruncateVault, t3pSaveVaultVersion, t3pToggleVaultPin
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

  // Route mismatch & Auto-Carrier palettes
  const rt0 = t3pTrackRoute(null, "antigravity", "gemini-4-neon", 1000);
  assert.equal(rt0.switched, false);
  const rt1 = t3pTrackRoute(rt0, "codex", "gpt-6.3-astra", 2000);
  assert.equal(rt1.switched, true);
  assert.equal(rt1.switchCount, 1);
  assert.equal(t3pCarrierKey("antigravity", "gemini-4-neon"), "antigravity");
  assert.equal(t3pResolveCarrierTone("auto", "codex", "gpt-6.3-astra"), "platinum");
  assert.equal(t3pResolveCarrierTone("auto", "claudeAgent", "claude-sonnet-4"), "amber");
  assert.equal(t3pResolveCarrierTone("auto", "dsh", "deepseek-v4.1-flash"), "indigo");
  assert.equal(t3pResolveCarrierTone("iris", "codex", "gpt-6.3-astra"), "iris");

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

  // estTurnsLeft === 0 displays "<1 turn" wording
  const zeroTurnM = t3pComputeContextMetrics(
    { usedTokens: 150000, maxTokens: 200000, autoCompactThreshold: 170000 },
    [{ tokens: 100000 }, { tokens: 150000 }],
    ""
  );
  assert.equal(zeroTurnM.estTurnsLeft, 0);
  const zeroAdv = t3pAdviseContext(zeroTurnM, {}, null, null, "antigravity", (zh) => zh);
  assert.ok(zeroAdv.text.includes("不足 1 轮"));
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
    assert.equal(ping.ok, true);
    assert.equal(ping.version, "0.11.1");
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("t3-prism stays strictly independent from quota panel and passes manifest checks", async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
  assert.equal(manifest.id, "t3-prism");
  assert.equal(manifest.apiVersion, 11);
  assert.equal(manifest.version, "0.11.1");
  assert.deepEqual(manifest.entries.web, ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "web.js"]);
  assert.ok(manifest.description.length <= 300);
  assert.ok(manifest.locales.en.description.length <= 300);
  const allCode = (
    await Promise.all(
      ["physics.js", "shader.js", "enhance.js", "vial.js", "toolbox.js", "web.js", "server.mjs"].map((f) => fs.readFile(path.join(ROOT, f), "utf8"))
    )
  ).join("\n");
  assert.ok(!allCode.includes("48673"));
  assert.ok(!allCode.includes("dsh-go-quota"));
  assert.ok(!allCode.includes("t3-quota-panel"));
  assert.ok(!/\u53cd\u4ee3|reverse[\s-]*proxy|\bproxied\b/i.test(allCode));
  assert.ok(!allCode.includes('data-t3p-action": "handoff"'));
  assert.ok(!allCode.includes('data-t3p-guard-action": "handoff"'));
});

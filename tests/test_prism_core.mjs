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
  const ctx = vm.createContext({ Math, Number, String, Array, Object, Boolean, RegExp, Float32Array });
  vm.runInContext(
    `${code}\n;globalThis.__t3p = { T3P_DEFAULT_SNIPPETS, t3pFmtTok, t3pFmtPct, t3pEstimateDraftTokens, t3pComputeContextMetrics, t3pInterpolateSnippet, t3pCreateWaterSim, t3pTruncateVault };`,
    ctx
  );
  return ctx.__t3p;
}

test("computeContextMetrics handles null, standby, normal, warn, danger and no-NaN guarantees", async () => {
  const { t3pComputeContextMetrics, t3pFmtTok, t3pFmtPct } = await loadPhysics();

  const empty = t3pComputeContextMetrics(null, [], "");
  assert.equal(empty.hasData, false);
  assert.equal(empty.tone, "idle");
  assert.equal(empty.pct, null);
  assert.equal(empty.avgTurnDelta, null);
  assert.equal(empty.estTurnsLeft, null);
  assert.equal(t3pFmtTok(null), "—");
  assert.equal(t3pFmtPct(NaN), "—");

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
    "hello world 中文"
  );
  assert.equal(mid.hasData, true);
  assert.equal(mid.pctRounded, 60);
  assert.equal(mid.tone, "warn");
  assert.equal(mid.compactPct, 85);
  assert.equal(mid.tokensToCompact, 50000);
  assert.equal(mid.cacheHitPct, 60);
  assert.equal(mid.avgTurnDelta, 15000);
  assert.equal(mid.estTurnsLeft, 3);
  assert.ok(mid.draftEstTokens > 0);
  assert.equal(t3pFmtTok(120000), "120K");
  assert.equal(t3pFmtTok(1500000), "1.5M");

  const danger = t3pComputeContextMetrics({ usedTokens: 162000, maxTokens: 200000, autoCompactThreshold: 170000 }, [{ tokens: 162000 }], "");
  assert.equal(danger.tone, "danger");
  assert.equal(danger.estTurnsLeft, null); // < 2 samples must never fabricate turns
});

test("water simulation ripples on stir, spawns bubbles when working, squeezes when compacting, and settles to sleep", async () => {
  const { t3pCreateWaterSim } = await loadPhysics();
  const sim = t3pCreateWaterSim(16);
  sim.setTargetLevel(0.5, { initial: true });
  assert.equal(sim.getState().level, 0.5);

  sim.setTargetLevel(0.65);
  assert.ok(sim.getState().droplets.length >= 1);
  sim.stir(0.5, 0.8);
  let maxAbs = 0;
  for (let i = 0; i < 12; i += 1) {
    sim.step(0.016, { working: true, compacting: false });
    const h = sim.getState().heights;
    for (let j = 0; j < h.length; j += 1) maxAbs = Math.max(maxAbs, Math.abs(h[j]));
  }
  assert.ok(maxAbs > 0.005, "Expected shallow-water wave amplitude");

  // Compacting raises squeeze factor and spawns bubbles.
  for (let i = 0; i < 40; i += 1) sim.step(0.016, { working: true, compacting: true });
  assert.ok(sim.getState().squeeze > 0.5);
  assert.ok(sim.getState().bubbles.length >= 1);

  // Release & calm down -> settles for idle rAF sleep.
  for (let i = 0; i < 600; i += 1) sim.step(0.02, { working: false, compacting: false });
  assert.equal(sim.isSettled(), true);

  // Reduced motion jumps straight to target with zero waves/bubbles.
  sim.setTargetLevel(0.3, { reducedMotion: true });
  sim.step(0.016, { working: true, compacting: true, reducedMotion: true });
  assert.equal(sim.getState().level, 0.3);
  assert.equal(sim.getState().bubbles.length, 0);
});

test("snippet interpolation and draft vault truncation work cleanly", async () => {
  const { t3pInterpolateSnippet, t3pTruncateVault } = await loadPhysics();
  const out = t3pInterpolateSnippet("{model} {context_pct} {used_tokens}/{max_tokens} ({tokens_to_compact})", {
    model: "gpt-5",
    pctRounded: 42,
    usedTokens: 84000,
    maxTokens: 200000,
    tokensToCompact: 86000,
  });
  assert.equal(out, "gpt-5 42% 84.0K/200K (86.0K)");

  const big = {};
  for (let i = 0; i < 16; i += 1) big["t" + i] = { text: "draft " + i, at: 1000 + i };
  const trimmed = t3pTruncateVault(big, 12);
  assert.equal(Object.keys(trimmed).length, 12);
  assert.ok("t15" in trimmed);
  assert.ok(!("t0" in trimmed));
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
    assert.equal(summary.count, 2);
    assert.equal(summary.enabledCount, 1);
    const txt = JSON.stringify(summary);
    assert.ok(!txt.includes("SECRET_SHOULD_NOT_LEAK"));
    assert.ok(!txt.includes("Bearer XYZ"));
    assert.ok(!txt.includes("--token=123"));
    assert.ok(!txt.includes("secret-bin"));
    assert.deepEqual(summary.servers, [
      { name: "alpha", enabled: true },
      { name: "beta", enabled: false },
    ]);

    const skillsDir = path.join(tmp, "skills");
    await fs.mkdir(path.join(skillsDir, "my-skill"), { recursive: true });
    await fs.writeFile(path.join(skillsDir, "my-skill", "SKILL.md"), "# test", "utf8");
    await fs.mkdir(path.join(skillsDir, "not-a-skill"), { recursive: true });
    const sk = await countSkillDirs(skillsDir);
    assert.equal(sk.count, 1);
    assert.deepEqual(sk.names, ["my-skill"]);

    const wfDir = path.join(tmp, "wf");
    await fs.mkdir(wfDir, { recursive: true });
    await fs.writeFile(path.join(wfDir, "nightly.ts"), "// wf", "utf8");
    await fs.writeFile(path.join(wfDir, "notes.txt"), "skip", "utf8");
    const wf = await listWorkflows(wfDir);
    assert.equal(wf.count, 1);
    assert.deepEqual(wf.files, ["nightly.ts"]);

    const handlers = new Map();
    await activate({ handle: (name, fn) => handlers.set(name, fn) });
    assert.equal((await handlers.get("ping")()).ok, true);
    assert.equal(typeof handlers.get("snapshot"), "function");
  } finally {
    await fs.rm(tmp, { recursive: true, force: true });
  }
});

test("t3-prism stays strictly independent from quota panel and passes manifest checks", async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(ROOT, "plugin.json"), "utf8"));
  assert.equal(manifest.id, "t3-prism");
  assert.equal(manifest.apiVersion, 11);
  assert.ok(manifest.description.length <= 300);
  assert.ok(manifest.locales.en.description.length <= 300);
  const allCode = (
    await Promise.all(
      ["physics.js", "vial.js", "toolbox.js", "web.js", "server.mjs"].map((f) => fs.readFile(path.join(ROOT, f), "utf8"))
    )
  ).join("\n");
  assert.ok(!allCode.includes("48673"));
  assert.ok(!allCode.includes("dsh-go-quota"));
  assert.ok(!allCode.includes("t3-quota-panel"));
  assert.ok(!/\u53cd\u4ee3|reverse[\s-]*proxy|\bproxied\b/i.test(allCode));
});

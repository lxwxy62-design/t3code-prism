// T3 Prism v0.22.5 — Scheme-A Top-Pill Control Dock (5 tabs incl. refactored Settings),
// Hit-Rate Context Lab KPI strip, titlebar-safe inset, hold-to-peek & Vault v2 (MIT).

function t3pFmtTime(ts, tr) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - num) / 1000));
  if (diffSec < 60) return tr("刚刚", "just now");
  if (diffSec < 3600) return tr(`${Math.floor(diffSec / 60)} 分钟前`, `${Math.floor(diffSec / 60)}m ago`);
  if (diffSec < 86400) return tr(`${Math.floor(diffSec / 3600)} 小时前`, `${Math.floor(diffSec / 3600)}h ago`);
  return new Date(num).toISOString().slice(5, 10);
}

function t3pFmtLocalClock(iso) {
  if (!iso) return "";
  try {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
  } catch {
    return "";
  }
}

function t3pNormalizeThreads(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.threads)) return raw.threads;
  if (raw && Array.isArray(raw.items)) return raw.items;
  return [];
}

function t3pNormEnv(v) {
  return String(v || "").trim() || "local";
}

function t3pScopedThreadId(envId, tid) {
  const id = String(tid || "").trim();
  if (!id) return "";
  const e = t3pNormEnv(envId);
  return e === "local" ? `local\0${id}` : `env\0${e}\0${id}`;
}

function t3pLookupHandoffLink(linksMap, envId, tid) {
  if (!linksMap || typeof linksMap !== "object") return null;
  const id = String(tid || "").trim();
  if (!id) return null;
  const e = t3pNormEnv(envId);
  const sk = t3pScopedThreadId(e, id);
  if (sk && Object.hasOwn(linksMap, sk)) return linksMap[sk] || null;
  if (e === "local" && Object.hasOwn(linksMap, id)) return linksMap[id] || null;
  return null;
}

function t3pNormalizeProjects(raw) {
  if (Array.isArray(raw)) return raw;
  if (raw && Array.isArray(raw.projects)) return raw.projects;
  return [];
}

function t3pCopyText(text, notify, okMsg, failMsg) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text || "")).then(
        () => notify(okMsg),
        () => notify(failMsg)
      );
      return true;
    }
  } catch {}
  notify(failMsg);
  return false;
}

function t3pCarrierLabel(carrierKey, tr) {
  if (carrierKey === "antigravity") return "Antigravity";
  if (carrierKey === "codex") return "Codex";
  if (carrierKey === "claude") return "Claude";
  if (carrierKey === "dsh") return "DSH";
  return tr("上一引擎", "Prev agent");
}

function T3PContextLabTab({
  host,
  isDock,
  snap,
  vialSensitivity,
  accentTone,
  resolvedTone,
  rimMode = "ridge",
  carrierPulse,
  activeCarrier,
  telemetryMode = "avg",
  toggleTelemetryMode,
  onRendererMode,
  triggerHandoff,
  fetchContextXRay,
  buildThreadCapsule,
  fetchCheckpoints,
  deleteCheckpoint,
  reinjectCheckpoint,
  fetchCcrStats,
  searchCcrCache,
  pruneCcrCache,
  resolveActiveProjectInfo,
  fetchProjectMemory,
  mutateProjectMemory,
  markProjectMemorySeen,
  foldHandoffParent,
  dismissHandoffLineage,
  getAvailableProviders,
  restoreDraft,
  toggleVaultPin,
  deleteDraft,
  saveDraftSnapshot,
  notify,
  tr,
  isZh = true,
}) {
  const { React, h } = host;
  const isDark = t3pUseDarkMode(React);
  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const threadTelemetry = (snap.telemetryByThread && snap.telemetryByThread[threadKey]) || null;
  const history = snap.historyByThread[threadKey] || [];
  const compactions = (snap.compactionsByThread && snap.compactionsByThread[threadKey]) || [];
  const routeInfo = (snap.routeByThread && snap.routeByThread[threadKey]) || null;
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const effTone = resolvedTone || accentTone || "cobalt";
  const [draftText, setDraftText] = React.useState("");
  const [hoveredSlice, setHoveredSlice] = React.useState(null);
  const [draftFocus, setDraftFocus] = React.useState(false);
  const [trendMode, setTrendMode] = React.useState("cumulative");
  const [verSel, setVerSel] = React.useState({});
  const [scrubIdx, setScrubIdx] = React.useState(null);
  const [expandedVaultKey, setExpandedVaultKey] = React.useState(null);
  const [capsuleOpen, setCapsuleOpen] = React.useState(false);
  const [capsuleDraft, setCapsuleDraft] = React.useState("");
  const [capsuleDirty, setCapsuleDirty] = React.useState(false);
  const [targetChoice, setTargetChoice] = React.useState("");
  const [capsuleBusy, setCapsuleBusy] = React.useState(false);
  const [ccrQuery, setCcrQuery] = React.useState("");
  const [ccrProject, setCcrProject] = React.useState("");
  const [ccrSearched, setCcrSearched] = React.useState(false);
  const [ccrHits, setCcrHits] = React.useState([]);
  const [ccrBusy, setCcrBusy] = React.useState(false);
  const [ccrError, setCcrError] = React.useState("");
  const [ccrExpandedRef, setCcrExpandedRef] = React.useState("");
  const [ccrRawState, setCcrRawState] = React.useState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
  const [pmemOpenOverride, setPmemOpenOverride] = React.useState(null);
  const [pmemDismissedKey, setPmemDismissedKey] = React.useState({});
  const [pmemClearArmed, setPmemClearArmed] = React.useState(false);
  const pmemClearTimerRef = React.useRef(null);
  React.useEffect(() => {
    return () => {
      if (pmemClearTimerRef.current) window.clearTimeout(pmemClearTimerRef.current);
    };
  }, []);
  const ccrReqSeqRef = React.useRef(0);
  const ccrExpandSeqRef = React.useRef(0);
  const previewReqSeqRef = React.useRef(0);
  const copyReqSeqRef = React.useRef(0);
  const capsuleEditSeqRef = React.useRef(0);
  const threadKeyRef = React.useRef(threadKey);
  threadKeyRef.current = threadKey;
  const activeProject =
    typeof resolveActiveProjectInfo === "function"
      ? resolveActiveProjectInfo(state)
      : { projectKey: "", workspaceRoot: "", projectTitle: "" };
  const trendRef = React.useRef(null);
  const [trendWidth, setTrendWidth] = React.useState(320);
  React.useEffect(() => {
    const el = trendRef.current;
    if (!el) return;
    // Keep one viewBox unit close to one CSS pixel when the dock is resized.
    const measure = () => { if (el.clientWidth > 2) setTrendWidth(el.clientWidth - 2); };
    measure();
    if (typeof ResizeObserver !== "function") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    try {
      const txt = host.composer && host.composer.getText ? host.composer.getText() : "";
      setDraftText(typeof txt === "string" ? txt : "");
    } catch {
      setDraftText("");
    }
    const tid = state?.threadId || "";
    const envId = state?.environmentId || "local";
    if (tid) {
      if (typeof fetchContextXRay === "function") void fetchContextXRay(threadKey, tid, false, envId);
      if (typeof fetchCheckpoints === "function") void fetchCheckpoints(threadKey, tid, envId);
      if (typeof fetchCcrStats === "function") void fetchCcrStats(ccrProject || "");
    }
    previewReqSeqRef.current += 1;
    copyReqSeqRef.current += 1;
    capsuleEditSeqRef.current += 1;
    ccrReqSeqRef.current += 1;
    ccrExpandSeqRef.current += 1;
    setTargetChoice("");
    setCapsuleDraft("");
    setCapsuleDirty(false);
    setCapsuleOpen(false);
    setCapsuleBusy(false);
    setCcrQuery("");
    setCcrSearched(false);
    setCcrHits([]);
    setCcrError("");
    setCcrBusy(false);
    setCcrExpandedRef("");
    setCcrRawState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
    setPmemOpenOverride(null);
    setPmemClearArmed(false);
    if (pmemClearTimerRef.current) {
      window.clearTimeout(pmemClearTimerRef.current);
      pmemClearTimerRef.current = null;
    }
  }, [host, threadKey, state?.threadId]);

  React.useEffect(() => {
    if (typeof fetchProjectMemory !== "function") return;
    if (!activeProject.projectKey && !activeProject.workspaceRoot) return;
    void fetchProjectMemory(activeProject.projectKey, activeProject.workspaceRoot, state?.threadId || "", state?.environmentId || "local");
  }, [activeProject.projectKey, activeProject.workspaceRoot, state?.threadId, state?.environmentId, state?.model]);

  const activeXRay = (snap.xrayByThread && snap.xrayByThread[threadKey]) || null;
  const activeCapsule = (snap.capsuleByThread && snap.capsuleByThread[threadKey]) || null;
  const checkpoints = (snap.checkpointsByThread && snap.checkpointsByThread[threadKey]) || [];
  const provs =
    Array.isArray(snap.availableProviders) && snap.availableProviders.length > 0
      ? snap.availableProviders
      : typeof getAvailableProviders === "function"
      ? getAvailableProviders()
      : [];
  const targetOptions = [{ value: "", label: tr("同模型接力", "Same model") }];
  for (const p of provs) {
    if (!p || p.enabled === false || !Array.isArray(p.models)) continue;
    for (const m of p.models.slice(0, 12)) {
      const slug = typeof m === "string" ? m : m?.slug || m?.id || "";
      if (!slug) continue;
      const lbl = typeof m === "object" && m?.name ? m.name : slug;
      targetOptions.push({ value: `${p.instanceId || p.driver || ""}||${slug}`, label: `${p.name || p.instanceId || p.driver} · ${lbl}` });
    }
  }
  const effectiveTargetChoice = targetOptions.some((o) => o.value === targetChoice) ? targetChoice : "";
  React.useEffect(() => {
    if (targetChoice && effectiveTargetChoice !== targetChoice) setTargetChoice("");
  }, [targetChoice, effectiveTargetChoice]);

  const onPreviewCapsule = async () => {
    if (capsuleOpen) {
      previewReqSeqRef.current += 1;
      setCapsuleOpen(false);
      return;
    }
    if (capsuleDirty) {
      setCapsuleOpen(true);
      return;
    }
    const reqSeq = ++previewReqSeqRef.current;
    const editSeq = capsuleEditSeqRef.current;
    const reqKey = threadKey;
    setCapsuleBusy(true);
    try {
      const cap = typeof buildThreadCapsule === "function"
        ? await buildThreadCapsule(reqKey, state?.threadId || "", { readOnly: true, saveCheckpoint: false, reason: "preview", environmentId: state?.environmentId || "local" })
        : null;
      if (previewReqSeqRef.current !== reqSeq || capsuleEditSeqRef.current !== editSeq || threadKeyRef.current !== reqKey) return;
      if (cap?.markdown) setCapsuleDraft(cap.markdown);
      setCapsuleDirty(false);
      setCapsuleOpen(true);
    } finally {
      if (previewReqSeqRef.current === reqSeq && threadKeyRef.current === reqKey) {
        setCapsuleBusy(false);
      }
    }
  };

  const onResetCapsule = async () => {
    const reqSeq = ++previewReqSeqRef.current;
    const editSeq = capsuleEditSeqRef.current;
    const reqKey = threadKey;
    setCapsuleDirty(false);
    setCapsuleDraft("");
    if (!capsuleOpen || typeof buildThreadCapsule !== "function") {
      setCapsuleBusy(false);
      return;
    }
    setCapsuleBusy(true);
    try {
      const cap = await buildThreadCapsule(reqKey, state?.threadId || "", { saveCheckpoint: false, reason: "preview", environmentId: state?.environmentId || "local" });
      if (previewReqSeqRef.current !== reqSeq || capsuleEditSeqRef.current !== editSeq || threadKeyRef.current !== reqKey) return;
      if (cap?.markdown) setCapsuleDraft(cap.markdown);
    } finally {
      if (previewReqSeqRef.current === reqSeq && threadKeyRef.current === reqKey) {
        setCapsuleBusy(false);
      }
    }
  };

  const onCopyCapsule = async () => {
    const reqKey = threadKey;
    if (capsuleDirty) {
      if (!capsuleDraft.trim()) {
        if (typeof notify === "function") notify(tr("胶囊内容已清空，未复制", "Capsule draft is empty — nothing copied"));
        return;
      }
      t3pCopyText(capsuleDraft, notify, tr("已复制记忆胶囊", "Capsule copied"), tr("复制失败", "Copy failed"));
      return;
    }
    let text = capsuleDraft || activeCapsule?.markdown || "";
    if (!text && typeof buildThreadCapsule === "function") {
      const reqSeq = ++copyReqSeqRef.current;
      const cap = await buildThreadCapsule(reqKey, state?.threadId || "", { saveCheckpoint: false, reason: "copy", environmentId: state?.environmentId || "local" });
      if (copyReqSeqRef.current !== reqSeq || threadKeyRef.current !== reqKey) return;
      text = cap?.markdown || "";
    }
    if (!text) return;
    t3pCopyText(text, notify, tr("已复制记忆胶囊", "Capsule copied"), tr("复制失败", "Copy failed"));
  };

  const onLaunchHandoff = async () => {
    if (typeof triggerHandoff !== "function") return;
    if (capsuleDirty && !capsuleDraft.trim()) {
      if (typeof notify === "function") notify(tr("胶囊内容已清空，已取消接力", "Capsule draft is empty — handoff cancelled"));
      return;
    }
    let targetInstanceId = "";
    let targetModel = "";
    if (effectiveTargetChoice && effectiveTargetChoice.includes("||")) {
      const [inst, mod] = effectiveTargetChoice.split("||");
      targetInstanceId = inst;
      targetModel = mod;
    }
    await triggerHandoff({
      source: "dock",
      expectedThreadKey: threadKey,
      expectedThreadId: state?.threadId || undefined,
      expectedEnvironmentId: t3pNormEnv(state?.environmentId),
      expectedProjectId: state?.projectId || "",
      targetInstanceId: targetInstanceId || undefined,
      targetModel: targetModel || undefined,
      customCapsuleText: capsuleDirty ? capsuleDraft : undefined,
    });
  };

  const xrayLabels = {
    user: tr("用户", "User"),
    assistant: tr("助手", "Asst"),
    commands: tr("命令", "Cmd"),
    tools: tr("工具", "Tool"),
    reasoning: tr("推理", "Think"),
  };

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText, { model: modelLabel, guardThreshold: snap?.guardThreshold, telemetry: threadTelemetry }),
    [state?.context, history, draftText, modelLabel, snap?.guardThreshold, threadTelemetry]
  );

  const isLive = telemetryMode === "live";
  const speed = snap.speedStats || {};
  const latestCache = speed.latestCacheHitPct ?? metrics.cacheHitPct;
  const avgCache = speed.avgCacheHitPct ?? latestCache;
  const shownCachePct = isLive ? (latestCache ?? avgCache) : (avgCache ?? latestCache);
  const altCachePct = isLive ? avgCache : latestCache;
  const shownTpsVal = isLive
    ? speed.latestTps ?? speed.windowTps ?? speed.sessionTps ?? speed.avgTps
    : speed.sessionTps ?? speed.avgTps ?? speed.windowTps ?? speed.latestTps;
  const specEst = Boolean(metrics.spectrumEstimated);
  const specPrefix = specEst ? "~" : "";
  const advisor = React.useMemo(
    () => t3pAdviseContext(metrics, speed, routeInfo, carrierPulse, activeCarrier, tr),
    [metrics, speed, routeInfo, carrierPulse, activeCarrier, tr]
  );

  const vaultEntries = Object.entries(snap.draftVault || {})
    .map(([k, raw]) => [k, t3pNormalizeVaultEntry(raw)])
    .filter(([, v]) => Boolean(v))
    .sort((a, b) => {
      if (a[1].pinned !== b[1].pinned) return a[1].pinned ? -1 : 1;
      return (Number(b[1].at) || 0) - (Number(a[1].at) || 0);
    });

  const onBackupNow = async () => {
    try {
      const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
      if (!cur.trim()) {
        notify(tr("当前输入框为空，无需备份", "Composer is empty — nothing to save"));
        return;
      }
      if (!(await saveDraftSnapshot(threadKey, cur, modelLabel, "manual"))) return;
      notify(tr("已存入草稿保险库", "Saved to Draft Vault"));
    } catch {
      notify(tr("读取输入框失败", "Could not read composer text"));
    }
  };

  const sliceReadout = hoveredSlice && metrics.slices && metrics.slices[hoveredSlice] ? metrics.slices[hoveredSlice] : null;
  const sliceTitles = {
    uncached: tr("未缓存输入层", "Uncached input"),
    cached: tr("缓存命中层", "Cached input"),
    output: tr("输出层", "Output tokens"),
  };

  const statusWord = t3pStatusWord(metrics, working, compacting, tr);
  const footWord = compacting
    ? statusWord
    : shownTpsVal
    ? t3pFmtRate(shownTpsVal, true) + " tok/s"
    : statusWord;
  const maxPrefix = metrics.isEstimatedMax ? "~" : "";
  const lastCompact = compactions.length ? compactions[compactions.length - 1] : null;
  const scrubPt = scrubIdx !== null && scrubIdx >= 0 && scrubIdx < history.length ? history[scrubIdx] : null;
  const scrubPrev = scrubPt && scrubIdx > 0 ? history[scrubIdx - 1] : null;
  const scrubDelta = scrubPt && scrubPrev && Number.isFinite(scrubPt.tokens) && Number.isFinite(scrubPrev.tokens) ? scrubPt.tokens - scrubPrev.tokens : null;
  const signedDelta = scrubDelta !== null ? (typeof t3pFmtSignedTok === "function" ? t3pFmtSignedTok(scrubDelta) : (scrubDelta >= 0 ? "+" : "-") + t3pFmtTok(Math.abs(scrubDelta))) : null;
  const scrubText = scrubPt
    ? tr(
        `第 ${scrubIdx + 1} 轮 · ${t3pFmtTok(scrubPt.tokens)}${signedDelta !== null ? ` (${signedDelta})` : ""}${scrubPt.compacted ? " · 压缩" : ""}`,
        `T${scrubIdx + 1} · ${t3pFmtTok(scrubPt.tokens)}${signedDelta !== null ? ` (${signedDelta})` : ""}${scrubPt.compacted ? " · cmp" : ""}`
      )
    : null;

  const estTurnsLabel =
    metrics.estTurnsLeft === null
      ? "—"
      : metrics.estTurnsLeft === 0
      ? tr("<1轮", "<1t")
      : tr(`约 ${metrics.estTurnsLeft} 轮`, `~${metrics.estTurnsLeft}`);

  const pmemCacheKey = activeProject.cacheKey || activeProject.projectKey || activeProject.workspaceRoot || "";
  const activeMem = pmemCacheKey && snap.projectMemoryByKey ? snap.projectMemoryByKey[pmemCacheKey] || null : null;
  const memHasContent = Boolean(
    activeMem &&
      (activeMem.goal ||
        (Array.isArray(activeMem.verified) && activeMem.verified.length > 0) ||
        (Array.isArray(activeMem.deadEnds) && activeMem.deadEnds.length > 0) ||
        (Array.isArray(activeMem.todos) && activeMem.todos.length > 0) ||
        (Array.isArray(activeMem.lockedEntities) && activeMem.lockedEntities.length > 0))
  );
  const memDismissToken = activeMem ? `${activeMem.projectKey || pmemCacheKey}:${activeMem.updatedAt || ""}` : "";
  const prevCarrier = activeMem && typeof t3pCarrierKey === "function" ? t3pCarrierKey(activeMem.lastDriver, activeMem.lastModel) : "other";
  const memAgeMs = activeMem?.updatedAt ? Date.now() - Date.parse(activeMem.updatedAt) : NaN;
  const isMemStale = Number.isFinite(memAgeMs) && memAgeMs > 72 * 3600 * 1000;
  const activeBranch = String(activeXRay?.threadMeta?.branch || activeXRay?.branch || state?.branch || "").trim();
  const memBranch = String(activeMem?.branch || "").trim();
  const branchMismatch = Boolean(memBranch && (!activeBranch || activeBranch !== memBranch));
  const isEngineSwitch = Boolean(
    activeMem &&
      activeMem.lastThreadId &&
      state?.threadId &&
      activeMem.lastThreadId !== state.threadId &&
      (prevCarrier !== activeCarrier || (activeMem.lastModel && state?.model && activeMem.lastModel !== state.model))
  );
  const showPmemCard = Boolean(memHasContent && !pmemDismissedKey[memDismissToken]);
  const pmemExpanded = pmemOpenOverride !== null ? pmemOpenOverride : (isEngineSwitch && !isMemStale && !branchMismatch);
  const ccrSavedTokensTotal = Math.max(0, Number(snap.ccrStats?.totalSavedTokens) || 0);
  const compactSavedTokensTotal = compactions.reduce((sum, c) => sum + Math.max(0, Number(c?.freedTokens || c?.savedTokens || ((Number(c?.fromTokens) || 0) - (Number(c?.toTokens) || 0))) || 0), 0);
  React.useEffect(() => {
    if (showPmemCard && pmemExpanded && activeMem?.updatedAt && pmemCacheKey && typeof markProjectMemorySeen === "function") {
      markProjectMemorySeen(pmemCacheKey, activeMem.updatedAt);
    }
  }, [showPmemCard, pmemExpanded, activeMem?.updatedAt, pmemCacheKey]);
  React.useEffect(() => {
    setPmemClearArmed(false);
    if (pmemClearTimerRef.current) {
      window.clearTimeout(pmemClearTimerRef.current);
      pmemClearTimerRef.current = null;
    }
  }, [activeMem?.projectKey, activeMem?.updatedAt]);
  const stateEnvId = t3pNormEnv(state?.environmentId);
  const lineageEntry = state?.threadId ? t3pLookupHandoffLink(snap.handoffLinks, stateEnvId, state.threadId) : null;
  const showLineageBar = Boolean(lineageEntry && !lineageEntry.dismissed && lineageEntry.parentThreadId);
  const parentEnvKey = showLineageBar ? t3pNormEnv(lineageEntry.parentEnvId) : "local";
  const parentScopedId = showLineageBar ? t3pScopedThreadId(parentEnvKey, lineageEntry.parentThreadId) : "";
  const parentFolded = Boolean(
    showLineageBar &&
      Array.isArray(snap.foldedHandoffThreads) &&
      (snap.foldedHandoffThreads.includes(parentScopedId) ||
        (parentEnvKey === "local" && snap.foldedHandoffThreads.includes(lineageEntry.parentThreadId)))
  );

  return h(
    "div",
    { "data-t3p-tab-view": "context" },
    showPmemCard
      ? h(
          "div",
          { className: "t3p-pmem-card" + (isEngineSwitch ? " is-switch" : ""), "data-t3p-pmem-card": "1", "data-t3p-pmem-switch": isEngineSwitch ? "1" : "0" },
          h(
            "div",
            { className: "t3p-pmem-head" },
            h(
              "div",
              { className: "t3p-pmem-title-wrap" },
              h("span", { className: "t3p-carrier-dot is-" + prevCarrier, "aria-hidden": "true" }),
              h("span", { className: "t3p-pmem-title" }, isEngineSwitch ? tr(`来自 ${t3pCarrierLabel(prevCarrier, tr)}`, `From ${t3pCarrierLabel(prevCarrier, tr)}`) : tr("项目接棒记忆", "Project Memory")),
              memBranch
                ? h(
                    "span",
                    {
                      className: "t3p-pill t3p-mono t3p-pmem-branch" + (branchMismatch ? " warn" : ""),
                      "data-t3p-pmem-branch": "1",
                      title: branchMismatch ? tr(`当前分支为 ${activeBranch}，与记忆分支 ${memBranch} 不同`, `Active branch ${activeBranch} differs from ${memBranch}`) : memBranch,
                    },
                    memBranch
                  )
                : null,
              isMemStale
                ? h("span", { className: "t3p-pill warn t3p-pmem-stale", "data-t3p-pmem-stale": "1" }, tr("超72h", "Stale"))
                : null,
              h(
                "span",
                { className: "t3p-pmem-counts t3p-num" },
                tr(
                  `已验 ${(activeMem.verified || []).length} · 避坑 ${(activeMem.deadEnds || []).length} · 待办 ${(activeMem.todos || []).length}`,
                  `V ${(activeMem.verified || []).length} · D ${(activeMem.deadEnds || []).length} · T ${(activeMem.todos || []).length}`
                )
              )
            ),
            h(
              "button",
              {
                type: "button",
                className: "t3p-icon-btn",
                "data-t3p-pmem-dismiss": "1",
                "aria-label": tr("收起", "Dismiss"),
                title: tr("本版本不再提示", "Dismiss for this update"),
                onClick: () => {
                  setPmemDismissedKey((prev) => ({ ...prev, [memDismissToken]: true }));
                  if (activeMem?.updatedAt && pmemCacheKey && typeof markProjectMemorySeen === "function") {
                    markProjectMemorySeen(pmemCacheKey, activeMem.updatedAt);
                  }
                },
              },
              h(T3PIcon, { h, name: "close", size: 11.5 })
            )
          ),
          activeMem.goal ? h("div", { className: "t3p-pmem-goal" }, activeMem.goal) : null,
          pmemExpanded
            ? h(
                "div",
                { className: "t3p-pmem-body", "data-t3p-pmem-body": "1" },
                [
                  ["verified", tr("已验证", "Verified"), activeMem.verified, 4],
                  ["deadEnds", tr("避坑", "Dead ends"), activeMem.deadEnds, 3],
                  ["todos", tr("待办", "Todos"), activeMem.todos, 4],
                ]
                  .filter(([, , arr]) => Array.isArray(arr) && arr.length > 0)
                  .map(([k, lbl, arr, cap]) =>
                    h(
                      "div",
                      { key: k, className: "t3p-pmem-sec" },
                      h("span", { className: "t3p-pmem-sec-lbl" }, lbl),
                      h(
                        "ul",
                        { className: "t3p-pmem-list" },
                        arr.slice(0, cap).map((ln, idx) =>
                          h(
                            "li",
                            { key: `${k}:${idx}:${ln.slice(0, 24)}` },
                            h("span", { className: "t3p-pmem-li-txt" }, ln),
                            typeof mutateProjectMemory === "function"
                              ? h(
                                  "button",
                                  {
                                    type: "button",
                                    className: "t3p-pmem-del-item",
                                    "data-t3p-pmem-del": k,
                                    "aria-label": tr(`移除条目：${ln.slice(0, 40)}`, `Remove item: ${ln.slice(0, 40)}`),
                                    title: tr("移除此条", "Remove item"),
                                    onClick: async () => {
                                      const res = await mutateProjectMemory({
                                        action: "remove_item",
                                        field: k,
                                        value: ln,
                                        projectKey: activeMem.projectKey || activeProject.projectKey,
                                        workspaceRoot: activeMem.workspaceRoot || activeProject.workspaceRoot,
                                        threadId: state?.threadId || "",
                                        environmentId: state?.environmentId || "local",
                                      });
                                      if (res && res.ok && res.removed) notify?.(tr("已移除该条记忆", "Memory item removed"));
                                      else if (res && res.ok) notify?.(tr("该条目已不在记忆中", "Item was already removed"));
                                      else notify?.(tr("移除失败", "Failed to remove item"));
                                    },
                                  },
                                  h(T3PIcon, { h, name: "close", size: 9.5 })
                                )
                              : null
                          )
                        )
                      )
                    )
                  ),
                Array.isArray(activeMem.lockedEntities) && activeMem.lockedEntities.length > 0
                  ? h("div", { className: "t3p-pmem-entities t3p-mono" }, activeMem.lockedEntities.slice(0, 6).join(" · "))
                  : null
              )
            : null,
          h(
            "div",
            { className: "t3p-pmem-acts" },
            h(
              "button",
              {
                type: "button",
                className: "t3p-btn t3p-btn-sm t3p-btn-primary",
                "data-t3p-pmem-inject": "1",
                onClick: () => {
                  const brief =
                    typeof t3pFormatProjectMemoryBrief === "function"
                      ? t3pFormatProjectMemoryBrief(activeMem, isZh ? "zh" : "en")
                      : activeMem.goal || "";
                  if (brief) void reinjectCheckpoint?.(brief);
                },
              },
              tr("注入", "Inject")
            ),
            h(
              "button",
              {
                type: "button",
                className: "t3p-btn t3p-btn-sm",
                "data-t3p-pmem-toggle": "1",
                onClick: () => setPmemOpenOverride(!pmemExpanded),
              },
              pmemExpanded ? tr("收起", "Hide") : tr("展开", "Expand")
            ),
            h(
              "button",
              {
                type: "button",
                className: "t3p-btn t3p-btn-sm",
                "data-t3p-pmem-copy": "1",
                onClick: () => {
                  const brief =
                    typeof t3pFormatProjectMemoryBrief === "function"
                      ? t3pFormatProjectMemoryBrief(activeMem, isZh ? "zh" : "en")
                      : activeMem.goal || "";
                  if (brief) t3pCopyText(brief, notify, tr("已复制项目接棒记忆", "Project memory copied"), tr("复制失败", "Copy failed"));
                },
              },
              tr("复制", "Copy")
            ),
            typeof mutateProjectMemory === "function"
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "t3p-btn t3p-btn-sm t3p-pmem-clear-btn" + (pmemClearArmed ? " is-armed" : ""),
                    "data-t3p-pmem-clear": "1",
                    "data-t3p-pmem-clear-armed": pmemClearArmed ? "1" : "0",
                    title: tr("清空本项目接棒记忆（二次点击确认）", "Clear memory for this project (click twice to confirm)"),
                    onClick: async () => {
                      if (!pmemClearArmed) {
                        setPmemClearArmed(true);
                        if (pmemClearTimerRef.current) window.clearTimeout(pmemClearTimerRef.current);
                        pmemClearTimerRef.current = window.setTimeout(() => {
                          pmemClearTimerRef.current = null;
                          setPmemClearArmed(false);
                        }, 3500);
                        return;
                      }
                      if (pmemClearTimerRef.current) {
                        window.clearTimeout(pmemClearTimerRef.current);
                        pmemClearTimerRef.current = null;
                      }
                      setPmemClearArmed(false);
                      const res = await mutateProjectMemory({
                        action: "clear",
                        projectKey: activeMem.projectKey || activeProject.projectKey,
                        workspaceRoot: activeMem.workspaceRoot || activeProject.workspaceRoot,
                        threadId: state?.threadId || "",
                        environmentId: state?.environmentId || "local",
                      });
                      if (res && res.ok && res.cleared) notify?.(tr("已清空本项目记忆", "Project memory cleared"));
                      else if (res && res.ok) notify?.(tr("本项目暂无可清空记忆", "No project memory to clear"));
                      else notify?.(tr("清空失败", "Failed to clear memory"));
                    },
                  },
                  pmemClearArmed ? tr("确认", "Confirm") : tr("清空", "Clear")
                )
              : null
          )
        )
      : null,
    h("div", { className: "t3p-swiss-label" }, tr("光学遥测", "Optical Telemetry")),
    h(
      "div",
      { className: "t3p-ctx-hero" },
      h(
        "div",
        { className: "t3p-lab-well" },
        h(
          "div",
          { className: "t3p-pop-well-hd t3p-num" },
          h("span", { className: "t3p-well-max" }, metrics.maxTokens ? maxPrefix + t3pFmtTok(metrics.maxTokens) : "CTX")
        ),
        h(T3PVialCanvas, {
          h,
          React,
          metrics,
          working,
          compacting,
          sensitivity: vialSensitivity,
          variant: "hero",
          heroW: isDock ? 88 : 96,
          heroH: isDock ? 202 : 220,
          guardThreshold: snap?.guardThreshold,
          isDark,
          accentTone: effTone,
          stirSignal: 0,
          hoveredSlice,
          draftFocus,
          interactive: true,
          onRendererMode,
        }),
        h("div", { className: "t3p-pop-well-ft t3p-mono" }, footWord)
      ),
      h(
        "div",
        { className: "t3p-ctx-main" },
        h(
          "div",
          { className: "t3p-ctx-title-row" },
          h("span", { className: "t3p-ctx-big t3p-num" }, sliceReadout ? sliceReadout.pct + "%" : metrics.hasData ? metrics.pctExact : "—"),
          h(
            "span",
            { className: "t3p-pill " + (compacting ? "warn" : metrics.critical ? "danger" : "") },
            sliceReadout
              ? `${sliceTitles[hoveredSlice]} · ${t3pFmtTok(sliceReadout.tokens)}`
              : compacting
              ? tr("正在压缩", "Compacting")
              : working
              ? tr("运行中", "Working")
              : metrics.hasData
              ? modelLabel
              : tr("等待上报", "Standby")
          )
        ),
        h(
          "div",
          { className: "t3p-kpi-strip is-compact", "data-t3p-telem-mode": isLive ? "live" : "avg", style: { marginBottom: "9px" } },
          h(
            "button",
            {
              type: "button",
              className: "t3p-kpi-cell",
              "data-t3p-lab-speed": "1",
              onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
              title: isLive
                ? tr("当前为实时速率（点击一键切回全局均值）", "Live TPS (click to switch all to average)")
                : tr("当前为会话均值速率（点击一键切换全局实时）", "Session avg TPS (click to switch all to live)"),
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, isLive ? tr("实时", "Live TPS") : tr("均速", "Avg TPS"), h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄")),
            h("span", { className: "t3p-kpi-val t3p-mono t3p-num" }, shownTpsVal ? t3pFmtRate(shownTpsVal, true) : "—", shownTpsVal ? h("small", null, "t/s") : null)
          ),
          h(
            "button",
            {
              type: "button",
              className: "t3p-kpi-cell",
              "data-t3p-lab-cache": "1",
              "data-warn": speed.latestBreak ? "1" : "0",
              onClick: () => toggleTelemetryMode && toggleTelemetryMode(),
              title:
                altCachePct !== null
                  ? isLive
                    ? tr(`实时缓存 ${shownCachePct ?? "—"}% · 均值 ${altCachePct}%（点击一键切回全局均值）`, `Live ${shownCachePct ?? "—"}% · avg ${altCachePct}% (click to switch all to average)`)
                    : tr(`Token 加权命中率 ${shownCachePct ?? "—"}% · 实时 ${altCachePct}%（点击一键切换全局实时）`, `Token-weighted avg hit rate ${shownCachePct ?? "—"}% · live ${altCachePct}% (click to switch all to live)`)
                  : tr("点击一键切换全局均值/实时", "Click to toggle avg/live globally"),
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, tr("命中率", "Hit Rate"), h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄")),
            h("span", { className: "t3p-kpi-val t3p-mono t3p-num" }, shownCachePct !== null ? shownCachePct + "%" : "—")
          ),
          h(
            "div",
            { className: "t3p-kpi-cell" },
            h("span", { className: "t3p-kpi-lbl" }, tr("已用", "Used")),
            h("span", { className: "t3p-kpi-val t3p-mono t3p-num" }, metrics.hasData ? t3pFmtTok(metrics.usedTokens) : "—")
          )
        ),
        h(T3PSegBar, { h, metrics, compacting, hoveredSlice, onHoverSlice: setHoveredSlice }),
        h(
          "div",
          { className: "t3p-spec-list" + (compacting ? " is-comp" : metrics.critical ? " is-crit" : ""), style: { marginTop: "8px" }, "data-t3p-spectrum-est": specEst ? "1" : "0", onMouseLeave: () => { setHoveredSlice(null); setDraftFocus(false); } },
          [
            ["uncached", tr("未缓存输入", "Uncached"), specPrefix + t3pFmtTok(metrics.slices.uncached.tokens), metrics.slices.uncached.pct + "%"],
            ["cached", tr(`缓存${latestCache !== null ? ` (${latestCache}% 命中)` : ""}`, `Cached${latestCache !== null ? ` (${latestCache}% hit)` : ""}`), specPrefix + t3pFmtTok(metrics.slices.cached.tokens), metrics.slices.cached.pct + "%"],
            ["output", tr("输出 Token", "Output"), specPrefix + t3pFmtTok(metrics.slices.output.tokens), metrics.slices.output.pct + "%"],
          ].map(([key, label, tokStr, pctStr]) =>
            h(
              "div",
              {
                key,
                className: "t3p-spec-row" + (hoveredSlice === key ? " is-active" : ""),
                onMouseEnter: () => { setDraftFocus(false); setHoveredSlice(key); },
                "data-t3p-slice": key,
              },
              h("span", { className: "t3p-spec-lbl" }, h("span", { className: "t3p-swatch is-" + key }), label),
              h("span", { className: "t3p-spec-val t3p-mono t3p-num" }, tokStr, h("span", { className: "t3p-spec-pct" }, pctStr))
            )
          ),
          metrics.draftFill !== null && metrics.draftFill > metrics.fill + 0.008
            ? h(
                "div",
                {
                  className: "t3p-spec-row is-draft" + (draftFocus ? " is-active" : ""),
                  onMouseEnter: () => { setHoveredSlice(null); setDraftFocus(true); },
                  onMouseLeave: () => setDraftFocus(false),
                },
                h("span", { className: "t3p-spec-lbl" }, h("span", { className: "t3p-swatch-dash" }), tr("草稿光环", "Draft ring")),
                h("span", { className: "t3p-spec-val t3p-mono t3p-num" }, `+${t3pFmtTok(metrics.draftEstTokens)}`, h("span", { className: "t3p-spec-pct" }, metrics.pctWithDraft !== null ? metrics.pctWithDraft.toFixed(1) + "%" : "—"))
              )
            : null
        )
      )
    ),
    advisor && (advisor.level === "warn" || advisor.level === "danger")
      ? h("div", { className: "t3p-lab-advisor is-" + advisor.level, "data-t3p-lab-advisor": "1" }, advisor.text)
      : null,
    h(
      "div",
      { className: "t3p-metrics-grid" },
      h(
        "div",
        { className: "t3p-stat-card" },
        h("div", { className: "t3p-stat-label" }, tr("距压缩线", "To compact")),
        h("div", { className: "t3p-stat-val t3p-num" }, t3pFmtTok(metrics.tokensToCompact))
      ),
      h(
        "div",
        { className: "t3p-stat-card" },
        h("div", { className: "t3p-stat-label" }, tr("单轮均值", "Avg / turn")),
        h("div", { className: "t3p-stat-val t3p-num" }, t3pFmtTok(metrics.avgTurnDelta))
      ),
      h(
        "div",
        { className: "t3p-stat-card" },
        h("div", { className: "t3p-stat-label" }, tr("预计可聊", "Est. turns")),
        h("div", { className: "t3p-stat-val t3p-num", style: metrics.estTurnsLeft === 0 ? { color: "var(--t3p-warn)" } : undefined }, estTurnsLabel)
      ),
      h(
        "div",
        { className: "t3p-stat-card" },
        h("div", { className: "t3p-stat-label" }, tr("累计省缓存", "Cache saved")),
        h("div", { className: "t3p-stat-val t3p-num" }, speed.savedTokens > 0 ? t3pFmtTok(speed.savedTokens) : "—")
      )
    ),
    h(
      "div",
      { className: "t3p-sec-title" },
      h(
        "span",
        { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
        tr("趋势与命中", "Trend & Hit Rate"),
        lastCompact ? h("span", { className: "t3p-compact-chip t3p-mono t3p-num" }, tr(`压缩省 ${lastCompact.savedPct}%`, `-${lastCompact.savedPct}%`)) : null
      ),
      h(
        "div",
        { style: { display: "inline-flex", alignItems: "center", gap: "8px" } },
        scrubText
          ? h("span", { className: "t3p-spark-readout t3p-mono t3p-num", "data-t3p-spark-readout": "1" }, scrubText)
          : h(
              "span",
              { style: { display: "inline-flex", alignItems: "center", gap: "8px" } },
              speed.savedTokens > 0
                ? h("span", { className: "t3p-saved-stat t3p-mono t3p-num", "data-t3p-cache-saved": "1" }, tr(`缓存已省 ${t3pFmtTok(speed.savedTokens)}`, `Saved ${t3pFmtTok(speed.savedTokens)}`))
                : null,
              h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 400 }, className: "t3p-num" }, tr(`${history.length} 采样`, `${history.length} pts`))
            ),
        h(
          "button",
          {
            type: "button",
            className: "t3p-mode-link",
            "data-t3p-lab-trend-toggle": "1",
            onClick: () => setTrendMode((m) => (m === "cumulative" ? "delta" : "cumulative")),
            title: tr("点击切换累计曲线 / 单轮增量柱图", "Click to toggle line / step-delta bars"),
          },
          trendMode === "delta" ? tr("增量 ↻", "Delta ↻") : tr("累计 ↻", "Line ↻")
        )
      )
    ),
    h(
      "div",
      { ref: trendRef, className: "t3p-spark-click", onClick: () => setTrendMode((m) => (m === "cumulative" ? "delta" : "cumulative")) },
      h(T3PSparkline, { h, points: history, maxTokens: metrics.maxTokens, compactAt: metrics.compactAt, tone: compacting ? "compacting" : metrics.tone, height: 60, width: trendWidth, showAxis: true, mode: trendMode, hoveredIdx: scrubIdx, onHoverIdx: setScrubIdx })
    ),
    h(
      "div",
      { "data-t3p-context-engine": "1" },
      showLineageBar
        ? h(
            "div",
            { className: "t3p-lineage-bar", "data-t3p-lineage-bar": "1" },
            h("span", { className: "t3p-lineage-text", title: lineageEntry.parentTitle || lineageEntry.parentThreadId }, tr(`接力自「${lineageEntry.parentTitle || "原会话"}」`, `From "${lineageEntry.parentTitle || "prev thread"}"`)),
            h(
              "div",
              { className: "t3p-lineage-acts" },
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-btn t3p-btn-sm",
                  "data-t3p-lineage-jump": "1",
                  onClick: () => {
                    try {
                      host.agent?.open?.({ environmentId: lineageEntry.parentEnvId || "local", threadId: lineageEntry.parentThreadId });
                    } catch {}
                  },
                },
                tr("原帖", "Prev")
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-btn t3p-btn-sm",
                  "data-t3p-lineage-fold": "1",
                  disabled: parentFolded,
                  onClick: () => void foldHandoffParent?.(lineageEntry.parentThreadId, lineageEntry.parentEnvId || "local"),
                },
                parentFolded ? tr("已收", "Folded") : tr("收旧", "Fold")
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-icon-btn",
                  "data-t3p-lineage-dismiss": "1",
                  "aria-label": tr("关闭", "Dismiss"),
                  onClick: () => dismissHandoffLineage?.(state.threadId, stateEnvId),
                },
                h(T3PIcon, { h, name: "close", size: 11 })
              )
            )
          )
        : null,
      h(
        "div",
        { className: "t3p-sec-title" },
        h(
          "span",
          { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap" } },
          tr("上下文中枢 · 记忆引擎", "Context Engine"),
          ccrSavedTokensTotal > 0
            ? h(
                "span",
                {
                  className: "t3p-pill t3p-mono t3p-num t3p-engine-saved",
                  "data-t3p-engine-saved": "1",
                  title: tr(`本机 CCR 估算省 ~${t3pFmtTok(ccrSavedTokensTotal)}（独立口径，不与本线程释放重复相加）`, `Local CCR est. saved ~${t3pFmtTok(ccrSavedTokensTotal)} (kept separate from thread freed tokens)`),
                },
                tr(`本机 CCR ~${t3pFmtTok(ccrSavedTokensTotal)}`, `CCR ~${t3pFmtTok(ccrSavedTokensTotal)}`)
              )
            : null,
          compactSavedTokensTotal > 0
            ? h(
                "span",
                {
                  className: "t3p-pill t3p-mono t3p-num",
                  "data-t3p-compact-freed": "1",
                  title: tr(`本线程近期压缩/接力释放约 ${t3pFmtTok(compactSavedTokensTotal)} tokens`, `Recent compactions in this thread freed ~${t3pFmtTok(compactSavedTokensTotal)} tokens`),
                },
                tr(`本线程释放 ~${t3pFmtTok(compactSavedTokensTotal)}`, `Freed ~${t3pFmtTok(compactSavedTokensTotal)}`)
              )
            : null
        ),
        state?.threadId && typeof fetchContextXRay === "function"
          ? h("button", { type: "button", className: "t3p-mode-link", "data-t3p-xray-refresh": "1", onClick: () => void fetchContextXRay(threadKey, state.threadId, true, state?.environmentId || "local") }, tr("刷新 ↻", "Refresh ↻"))
          : null
      ),
      h(
        "div",
        { className: "t3p-xray-card", "data-t3p-xray": "1" },
        activeXRay && Array.isArray(activeXRay.categories) && activeXRay.totalEstimatedTokens > 0
          ? h(
              React.Fragment,
              null,
              h(
                "div",
                { className: "t3p-xray-bar", role: "img", "aria-label": tr("上下文成分占比", "Context breakdown") },
                activeXRay.categories.filter((c) => c.pct > 0).map((c) =>
                  h("i", { key: c.id, className: "t3p-xray-seg is-" + c.id, style: { width: c.pct + "%" }, title: `${xrayLabels[c.id] || c.id} ${c.pct}% (~${t3pFmtTok(c.tokens)})` })
                )
              ),
              h(
                "div",
                { className: "t3p-xray-legend t3p-num" },
                activeXRay.categories.map((c) =>
                  h("span", { key: c.id, className: "t3p-xray-item" }, h("i", { className: "t3p-xray-dot is-" + c.id }), `${xrayLabels[c.id] || c.id} ${c.pct}%`)
                )
              ),
              Array.isArray(activeXRay.topConsumers) && activeXRay.topConsumers.length > 0
                ? h(
                    "div",
                    { className: "t3p-xray-top t3p-mono t3p-num" },
                    activeXRay.topConsumers.slice(0, 3).map((tc, idx) =>
                      h("div", { key: tc.itemId || idx, className: "t3p-xray-top-row" }, h("span", { className: "t3p-xray-top-lbl" }, tc.label), h("span", null, `~${t3pFmtTok(tc.tokens)}`))
                    )
                  )
                : null,
              typeof t3pComputeXRayAdvice === "function"
                ? (() => {
                    const adv = t3pComputeXRayAdvice(activeXRay, metrics.pctRounded, tr, {
                      cacheBreak: Boolean(speed?.latestBreak),
                      cacheBreakAt: speed?.latestBreak?.at,
                    });
                    if (!adv) return null;
                    return h(
                      "div",
                      { className: "t3p-xray-advisor is-" + adv.level, "data-t3p-xray-advisor": "1" },
                      h("span", { title: adv.text }, adv.text),
                      adv.level !== "info"
                        ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: onLaunchHandoff }, tr("接力", "Handoff"))
                        : null
                    );
                  })()
                : null
            )
          : h("div", { className: "t3p-empty", style: { padding: "6px 2px", margin: 0 } }, tr("打开会话后自动透视 5 类上下文成分占比。", "Open a thread to inspect 5-category token usage.")),
        (() => {
          const globalStats = snap.ccrStats && snap.ccrStats.ok ? snap.ccrStats : null;
          const filteredOk = Boolean(ccrProject && snap.ccrFilteredStats && snap.ccrFilteredStats.ok && snap.ccrFilteredKey === ccrProject);
          const stats = ccrProject ? (filteredOk ? snap.ccrFilteredStats : null) : globalStats;
          const projChoices = [];
          const seenProj = new Set();
          if (activeProject.projectKey && !seenProj.has(activeProject.projectKey)) {
            seenProj.add(activeProject.projectKey);
            projChoices.push({ projectKey: activeProject.projectKey, count: null });
          }
          for (const p of Array.isArray(globalStats?.projects) ? globalStats.projects : []) {
            if (!p || !p.projectKey || seenProj.has(p.projectKey)) continue;
            seenProj.add(p.projectKey);
            projChoices.push({ projectKey: p.projectKey, count: p.count });
          }
          const runCcrSearch = async (projOverride) => {
            if (typeof searchCcrCache !== "function") return;
            const reqSeq = ++ccrReqSeqRef.current;
            const curKey = threadKeyRef.current;
            const q = ccrQuery.trim();
            const pk = projOverride !== undefined ? projOverride : ccrProject;
            setCcrBusy(true);
            setCcrError("");
            let res = null;
            try {
              res = await searchCcrCache(
                q.startsWith("ccr-")
                  ? { refId: q, ...(pk ? { projectKey: pk } : {}) }
                  : { query: q, ...(pk ? { projectKey: pk } : {}) }
              );
            } catch {
              res = { ok: false, error: "search_failed" };
            }
            if (reqSeq !== ccrReqSeqRef.current || curKey !== threadKeyRef.current) return;
            setCcrBusy(false);
            setCcrSearched(Boolean(q));
            if (res && res.ok) {
              setCcrError("");
              setCcrHits(
                res.mode === "ref"
                  ? [{ refId: res.refId, title: res.title, rawChars: res.rawChars, crushedChars: res.storedChars, snippet: String(res.text || "").slice(0, 180) }]
                  : Array.isArray(res.hits)
                  ? res.hits
                  : []
              );
            } else {
              setCcrHits([]);
              setCcrError(tr("检索失败，请稍后重试", "Search failed — retry"));
            }
          };
          const toggleExpandRef = async (refId) => {
            if (!refId || typeof searchCcrCache !== "function") return;
            if (ccrExpandedRef === refId) {
              ccrExpandSeqRef.current += 1;
              setCcrExpandedRef("");
              setCcrRawState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
              return;
            }
            const seq = ++ccrExpandSeqRef.current;
            const curKey = threadKeyRef.current;
            setCcrExpandedRef(refId);
            setCcrRawState({ refId, text: "", nextOffset: null, loading: true, error: "", truncated: false });
            let res = null;
            try {
              res = await searchCcrCache({ refId, offset: 0, limit: 4000, ...(ccrProject ? { projectKey: ccrProject } : {}) });
            } catch {
              res = { ok: false };
            }
            if (seq !== ccrExpandSeqRef.current || curKey !== threadKeyRef.current) return;
            if (res && res.ok) {
              setCcrRawState({
                refId,
                text: String(res.text || ""),
                nextOffset: res.nextOffset ?? null,
                loading: false,
                error: "",
                truncated: Boolean(res.truncated),
              });
            } else {
              setCcrRawState({
                refId,
                text: "",
                nextOffset: null,
                loading: false,
                error: tr("读取原文失败", "Could not load original text"),
                truncated: false,
              });
            }
          };
          const loadMoreRef = async (refId, offset) => {
            if (!refId || offset === null || typeof searchCcrCache !== "function") return;
            const seq = ++ccrExpandSeqRef.current;
            const curKey = threadKeyRef.current;
            setCcrRawState((prev) => ({ ...prev, loading: true, error: "" }));
            let res = null;
            try {
              res = await searchCcrCache({ refId, offset, limit: 4000, ...(ccrProject ? { projectKey: ccrProject } : {}) });
            } catch {
              res = { ok: false };
            }
            if (seq !== ccrExpandSeqRef.current || curKey !== threadKeyRef.current) return;
            if (res && res.ok) {
              setCcrRawState((prev) => ({
                refId,
                text: prev.refId === refId ? prev.text + String(res.text || "") : String(res.text || ""),
                nextOffset: res.nextOffset ?? null,
                loading: false,
                error: "",
                truncated: Boolean(res.truncated),
              }));
            } else {
              setCcrRawState((prev) => ({ ...prev, loading: false, error: tr("继续读取失败", "Failed to load more") }));
            }
          };
          const onPruneStale = async () => {
            if (typeof pruneCcrCache !== "function" || ccrBusy) return;
            setCcrBusy(true);
            try {
              const res = await pruneCcrCache({ mode: "stale", maxAgeDays: 7, projectKey: ccrProject });
              if (res && res.ok) {
                const n = Number(res.deletedCount) || 0;
                if (typeof notify === "function") {
                  notify(n > 0 ? tr(`已清理 ${n} 条过期缓存`, `Pruned ${n} stale entries`) : tr("暂无超 7 天过期缓存", "No entries older than 7 days"));
                }
                if (n > 0 && ccrSearched) void runCcrSearch(ccrProject);
                if (n > 0 && ccrExpandedRef) {
                  setCcrExpandedRef("");
                  setCcrRawState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
                }
              }
            } finally {
              setCcrBusy(false);
            }
          };
          const onDeleteSingle = async (refId) => {
            if (!refId || typeof pruneCcrCache !== "function" || ccrBusy) return;
            setCcrBusy(true);
            try {
              const res = await pruneCcrCache({ deleteRefId: refId, projectKey: ccrProject });
              if (res && res.ok) {
                setCcrHits((prev) => prev.filter((x) => x.refId !== refId));
                if (ccrExpandedRef === refId) {
                  setCcrExpandedRef("");
                  setCcrRawState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
                }
                if (typeof notify === "function") notify(tr("已删除缓存条目", "Deleted CCR entry"));
              }
            } finally {
              setCcrBusy(false);
            }
          };
          const displayRows = ccrSearched
            ? ccrHits.slice(0, 4)
            : Array.isArray(stats?.recentRefs)
            ? stats.recentRefs.slice(0, 4)
            : [];
          const countShown = stats ? (ccrProject ? stats.filteredBlobs ?? stats.totalBlobs : stats.totalBlobs) : 0;
          const savedShown = stats ? (ccrProject ? stats.filteredSavedTokens ?? stats.totalSavedTokens : stats.totalSavedTokens) : 0;
          const ccrStatusText = ccrBusy
            ? tr("加载中…", "Loading…")
            : ccrError
            ? tr("读取失败", "Load failed")
            : stats
            ? tr(`${countShown} 条 · 省 ~${t3pFmtTok(savedShown || 0)}`, `${countShown} items · ~${t3pFmtTok(savedShown || 0)} saved`)
            : tr("等待读取", "Pending");
          return h(
            "div",
            { className: "t3p-ccr-bar", "data-t3p-ccr-bar": "1" },
            h(
              "div",
              { className: "t3p-ccr-meta t3p-num" },
              h("span", null, tr("CCR 可逆缓存", "CCR cache")),
              h("span", { className: "t3p-mono" }, ccrStatusText)
            ),
            h(
              "div",
              { className: "t3p-ccr-controls" },
              h(
                "select",
                {
                  className: "t3p-ccr-select",
                  "data-t3p-ccr-project": "1",
                  "aria-label": tr("按项目筛选缓存", "Filter CCR by project"),
                  value: ccrProject,
                  onChange: (e) => {
                    const nextPk = e.target.value;
                    setCcrProject(nextPk);
                    setCcrExpandedRef("");
                    setCcrRawState({ refId: "", text: "", nextOffset: null, loading: false, error: "", truncated: false });
                    if (typeof fetchCcrStats === "function") void fetchCcrStats(nextPk);
                    if (ccrSearched) void runCcrSearch(nextPk);
                  },
                },
                h("option", { value: "" }, tr("全部项目", "All projects")),
                projChoices.map((p) =>
                  h("option", { key: p.projectKey, value: p.projectKey }, p.count !== null ? `${p.projectKey} (${p.count})` : p.projectKey)
                )
              ),
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-btn t3p-btn-sm",
                  "data-t3p-ccr-prune": "1",
                  disabled: ccrBusy,
                  title: tr("清理超过 7 天未访问的缓存原文", "Prune entries untouched for 7+ days"),
                  onClick: () => void onPruneStale(),
                },
                tr("清旧", "Prune")
              )
            ),
            h(
              "div",
              { className: "t3p-ccr-search-row" },
              h("input", {
                type: "search",
                className: "t3p-input",
                style: { flex: "1 1 auto", height: "26px", fontSize: "11px" },
                "data-t3p-ccr-search": "1",
                value: ccrQuery,
                placeholder: tr("检索已压缩原文（关键词 / ref）…", "Search CCR cache (keyword / ref)…"),
                onChange: (e) => {
                  const v = e.target.value;
                  setCcrQuery(v);
                  if (!v.trim()) {
                    setCcrSearched(false);
                    setCcrHits([]);
                    setCcrError("");
                  }
                },
                onKeyDown: (e) => {
                  if (e.key === "Enter" && !ccrBusy) void runCcrSearch();
                },
              }),
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-btn t3p-btn-sm",
                  disabled: ccrBusy,
                  onClick: () => void runCcrSearch(),
                },
                tr("查询", "Find")
              )
            ),
            ccrError
              ? h("div", { className: "t3p-ccr-error", "data-t3p-ccr-error": "1", style: { fontSize: "11px", color: "var(--t3p-danger)" } }, ccrError)
              : null,
            displayRows.length > 0
              ? h(
                  "div",
                  { className: "t3p-ccr-hits" },
                  displayRows.map((hit) => {
                    const isExp = ccrExpandedRef === hit.refId;
                    const ratioStr =
                      Number(hit.rawChars) > 0 && Number(hit.crushedChars) >= 0
                        ? `${t3pFmtTok(hit.rawChars)}→${t3pFmtTok(hit.crushedChars)}`
                        : "";
                    return h(
                      "div",
                      { key: hit.refId, className: "t3p-ccr-hit" + (isExp ? " is-expanded" : ""), "data-t3p-ccr-item": hit.refId },
                      h(
                        "div",
                        { className: "t3p-ccr-item-hd" },
                        h("span", { className: "t3p-ccr-item-title t3p-mono", title: `${hit.refId} · ${hit.title || "blob"}` }, `${hit.refId} · ${hit.title || "blob"}`),
                        ratioStr ? h("span", { className: "t3p-ccr-ratio t3p-mono t3p-num" }, ratioStr) : null,
                        h(
                          "button",
                          {
                            type: "button",
                            className: "t3p-btn t3p-btn-sm t3p-ccr-exp-btn",
                            "data-t3p-ccr-expand": hit.refId,
                            onClick: () => void toggleExpandRef(hit.refId),
                          },
                          isExp ? tr("收起", "Hide") : tr("原文", "View")
                        )
                      ),
                      !isExp && hit.snippet ? h("span", { className: "t3p-ccr-snippet" }, hit.snippet) : null,
                      isExp
                        ? h(
                            "div",
                            { className: "t3p-ccr-raw-wrap" },
                            ccrRawState.loading && !ccrRawState.text
                              ? h("div", { className: "t3p-ccr-raw-note" }, tr("正在读取原文…", "Loading original text…"))
                              : ccrRawState.error
                              ? h("div", { className: "t3p-ccr-raw-note is-err" }, ccrRawState.error)
                              : h("pre", { className: "t3p-ccr-raw t3p-mono", "data-t3p-ccr-raw": hit.refId }, ccrRawState.text || tr("（空）", "(empty)")),
                            h(
                              "div",
                              { className: "t3p-ccr-raw-acts" },
                              h(
                                "button",
                                {
                                  type: "button",
                                  className: "t3p-btn t3p-btn-sm",
                                  "data-t3p-ccr-copy": hit.refId,
                                  disabled: !ccrRawState.text,
                                  onClick: () => t3pCopyText(ccrRawState.text, notify, tr("已复制缓存原文", "Copied cached text"), tr("复制失败", "Copy failed")),
                                },
                                tr("复制", "Copy")
                              ),
                              ccrRawState.nextOffset !== null
                                ? h(
                                    "button",
                                    {
                                      type: "button",
                                      className: "t3p-btn t3p-btn-sm",
                                      "data-t3p-ccr-more": hit.refId,
                                      disabled: ccrRawState.loading,
                                      onClick: () => void loadMoreRef(hit.refId, ccrRawState.nextOffset),
                                    },
                                    tr("更多", "More")
                                  )
                                : null,
                              h(
                                "button",
                                {
                                  type: "button",
                                  className: "t3p-icon-btn is-danger",
                                  "data-t3p-ccr-del": hit.refId,
                                  "aria-label": tr("删除", "Delete"),
                                  title: tr("删除此条缓存", "Delete CCR entry"),
                                  onClick: () => void onDeleteSingle(hit.refId),
                                },
                                h(T3PIcon, { h, name: "close", size: 11 })
                              )
                            )
                          )
                        : null
                    );
                  })
                )
              : ccrSearched
              ? h("div", { className: "t3p-ccr-empty" }, tr("未找到匹配原文", "No matching cached output"))
              : null
          );
        })()
      ),
      h(
        "div",
        { className: "t3p-capsule-card", "data-t3p-capsule-panel": "1" },
        h(
          "div",
          { className: "t3p-capsule-head" },
          h(
            "span",
            { style: { fontSize: "12px", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: "6px" } },
            tr("记忆胶囊", "Capsule"),
            activeCapsule
              ? h("span", { className: "t3p-pill t3p-mono t3p-num" }, `-${activeCapsule.compressionRatioPct}% · ${activeCapsule.estimatedTokens}t`)
              : null
          ),
          h(
            "div",
            { className: "t3p-capsule-acts" },
            capsuleDirty
              ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-capsule-reset": "1", disabled: capsuleBusy, onClick: onResetCapsule }, tr("重置", "Reset"))
              : null,
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-capsule-preview": "1", disabled: capsuleBusy, onClick: onPreviewCapsule }, capsuleOpen ? tr("收起", "Hide") : tr("预览", "Preview")),
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-capsule-copy": "1", onClick: onCopyCapsule }, tr("复制", "Copy"))
          )
        ),
        capsuleOpen
          ? h("textarea", {
              className: "t3p-textarea t3p-capsule-box",
              "data-t3p-capsule-text": "1",
              value: capsuleDraft,
              onChange: (e) => {
                capsuleEditSeqRef.current += 1;
                previewReqSeqRef.current += 1;
                setCapsuleDraft(e.target.value);
                setCapsuleDirty(true);
                setCapsuleBusy(false);
              },
              placeholder: tr("正在生成 0-Token 记忆胶囊…", "Generating 0-token memory capsule…"),
            })
          : null,
        h(
          "div",
          { className: "t3p-handoff-row" },
          h(
            "select",
            {
              className: "t3p-handoff-select",
              "data-t3p-handoff-target": "1",
              "aria-label": tr("接力目标模型", "Target handoff model"),
              value: effectiveTargetChoice,
              onChange: (e) => setTargetChoice(e.target.value),
            },
            targetOptions.map((o) => h("option", { key: o.value || "__same__", value: o.value }, o.label))
          ),
          h(
            "button",
            { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", "data-t3p-dock-handoff": "1", onClick: onLaunchHandoff },
            tr("接力", "Handoff")
          )
        )
      ),
      checkpoints.length > 0
        ? h(
            "div",
            { className: "t3p-cp-list", "data-t3p-checkpoints": "1", style: { marginBottom: "10px" } },
            checkpoints.slice(0, 5).map((cp) =>
              h(
                "div",
                { key: cp.id, className: "t3p-cp-item", "data-t3p-cp-id": cp.id },
                h(
                  "div",
                  { className: "t3p-cp-main" },
                  h("div", { className: "t3p-cp-meta t3p-mono t3p-num" }, h("span", null, t3pFmtLocalClock(cp.createdAt) || cp.reason), h("span", null, `${cp.estimatedTokens}t`), h("span", null, cp.reason)),
                  h("div", { className: "t3p-cp-prev" }, cp.preview || "—")
                ),
                h(
                  "div",
                  { className: "t3p-cp-acts" },
                  h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-cp-reinject": cp.id, onClick: () => void reinjectCheckpoint?.(cp.markdown) }, tr("回灌", "Inject")),
                  h("button", { type: "button", className: "t3p-icon-btn is-danger", "data-t3p-cp-del": cp.id, "aria-label": tr("删除", "Delete"), title: tr("删除检查点", "Delete checkpoint"), onClick: () => void deleteCheckpoint?.(threadKey, state?.threadId || "", cp.id, state?.environmentId || "local") }, h(T3PIcon, { h, name: "close", size: 12 }))
                )
              )
            )
          )
        : null
    ),
    h(
      "div",
      { className: "t3p-sec-title" },
      h("span", { style: { display: "inline-flex", alignItems: "center", gap: "6px" } }, tr("草稿保险库", "Draft Vault"),
        h("span", { className: "t3p-num t3p-vault-count", "data-t3p-vault-count": "1",
          title: tr("按会话计数，置顶也占名额。每个会话保留最近 3 版。", "Includes pinned threads. Up to 3 versions per thread.") },
          vaultEntries.length + "/" + T3P_VAULT_LIMIT)),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-vault-backup": "1", onClick: onBackupNow }, tr("备份", "Backup"))
    ),
    vaultEntries.length === 0
      ? h("div", { className: "t3p-empty" }, tr("切换会话或执行一键压缩前会自动备份非空草稿。", "Non-empty drafts are backed up automatically on thread switch or compact."))
      : h(
          "div",
          { className: "t3p-vault-list" },
          vaultEntries.map(([key, item]) => {
            const versions = item.versions || [{ text: item.text, at: item.at }];
            const selIdx = Math.min(versions.length - 1, Math.max(0, Number(verSel[key]) || 0));
            const curVer = versions[selIdx] || versions[0];
            const isExp = expandedVaultKey === key;
            return h(
              "div",
              { key, className: "t3p-vault-item" + (item.pinned ? " is-pinned" : ""), "data-t3p-vault-key": key },
              h(
                "div",
                { className: "t3p-vault-top" },
                h(
                  "div",
                  {
                    className: "t3p-vault-preview" + (isExp ? " is-expanded" : ""),
                    title: tr("点击展开或收起全文预览", "Click to expand or collapse preview"),
                    onClick: () => setExpandedVaultKey((k) => (k === key ? null : key)),
                  },
                  isExp ? curVer.text : curVer.text.replace(/\s+/g, " ").trim()
                ),
                versions.length > 1
                  ? h(
                      "span",
                      { className: "t3p-vault-vers" },
                      versions.map((v, idx) =>
                        h(
                          "button",
                          {
                            key: idx,
                            type: "button",
                            className: "t3p-vault-ver" + (selIdx === idx ? " active" : ""),
                            "data-t3p-vault-ver": idx,
                            onClick: () => setVerSel((prev) => ({ ...prev, [key]: idx })),
                          },
                          `v${idx + 1}`
                        )
                      )
                    )
                  : null,
                h(
                  "button",
                  {
                    type: "button",
                    className: "t3p-icon-btn",
                    "data-t3p-vault-expand": key,
                    "aria-expanded": isExp ? "true" : "false",
                    "aria-label": isExp ? tr("收起", "Collapse") : tr("展开", "Expand"),
                    title: isExp ? tr("收起全文", "Collapse preview") : tr("展开全文", "Expand preview"),
                    onClick: () => setExpandedVaultKey((k) => (k === key ? null : key)),
                  },
                  h("span", { className: "t3p-fold-chev" + (isExp ? " is-open" : "") }, h(T3PIcon, { h, name: "chevron", size: 12 }))
                )
              ),
              h(
                "div",
                { className: "t3p-vault-foot" },
                h(
                  "div",
                  { className: "t3p-vault-meta t3p-num" },
                  h("span", null, `${item.model || tr("会话", "Thread")} · ${curVer.text.length} ${tr("字", "chars")} · ${t3pFmtTime(curVer.at, tr)}`)
                ),
                h(
                  "div",
                  { className: "t3p-vault-acts" },
                  h(
                    "div",
                    { className: "t3p-vault-sec-acts" },
                    h("button", { type: "button", className: "t3p-icon-btn" + (item.pinned ? " is-pinned" : ""), "data-t3p-vault-pin": key, title: item.pinned ? tr("取消置顶", "Unpin") : tr("置顶保护", "Pin"), "aria-label": item.pinned ? tr("取消置顶", "Unpin") : tr("置顶", "Pin"), onClick: () => toggleVaultPin && toggleVaultPin(key) }, h(T3PIcon, { h, name: "pin", size: 12 })),
                    h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-vault-append": key, title: tr("追加到输入框", "Append to composer"), "aria-label": tr("追加", "Append"), onClick: () => restoreDraft(curVer.text, "append") }, h(T3PIcon, { h, name: "append", size: 12 })),
                    h("button", { type: "button", className: "t3p-icon-btn", title: tr("复制草稿", "Copy draft"), "aria-label": tr("复制", "Copy"), onClick: () => t3pCopyText(curVer.text, notify, tr("已复制草稿", "Draft copied"), tr("复制失败", "Copy failed")) }, h(T3PIcon, { h, name: "copy", size: 12 })),
                    h("button", { type: "button", className: "t3p-icon-btn is-danger", title: tr("删除草稿", "Delete draft"), "aria-label": tr("删除", "Delete"), onClick: () => deleteDraft(key) }, h(T3PIcon, { h, name: "close", size: 12 }))
                  ),
                  h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", "data-t3p-vault-replace": key, title: tr("点击覆盖恢复，Shift+点击追加", "Click to replace; Shift+Click to append"), onClick: (ev) => restoreDraft(curVer.text, ev && ev.shiftKey ? "append" : "replace") }, tr("恢复", "Restore"))
                )
              )
            );
          })
        )
  );
}

function T3PSnippetsTab({ host, snap, customSnippets, saveCustomSnippets, triggerCompact, closeModal, notify, tr, isZh }) {
  const { React, h } = host;
  const searchRef = React.useRef(null);
  const [query, setQuery] = React.useState("");
  const [cat, setCat] = React.useState("all");
  const [editing, setEditing] = React.useState(null);
  const [ioMode, setIoMode] = React.useState(null);
  const [ioText, setIoText] = React.useState("");
  const [selIdx, setSelIdx] = React.useState(0);

  React.useEffect(() => {
    try { searchRef.current && searchRef.current.focus(); } catch {}
  }, []);

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const modelLabel = state?.model || state?.driver || tr("当前模型", "current model");
  const metrics = t3pComputeContextMetrics(state?.context || null, snap.historyByThread[threadKey] || [], "", { model: modelLabel });

  const allItems = React.useMemo(() => {
    const builtins = T3P_DEFAULT_SNIPPETS.map((s) => ({
      id: "builtin:" + s.id,
      category: s.category,
      budgetTok: s.budgetTok || null,
      title: isZh ? s.titleZh : s.titleEn,
      desc: t3pInterpolateSnippet(isZh ? s.descZh : s.descEn, { ...metrics, model: modelLabel }),
      body: isZh ? s.bodyZh : s.bodyEn,
      replaceAll: Boolean(s.replaceAll),
      builtin: true,
    }));
    const customs = (Array.isArray(customSnippets) ? customSnippets : []).map((s) => ({
      id: s.id,
      category: s.category || "custom",
      budgetTok: null,
      title: String(s.title || ""),
      desc: String(s.desc || s.body || "").slice(0, 72),
      body: String(s.body || ""),
      replaceAll: false,
      builtin: false,
    }));
    return [...customs, ...builtins];
  }, [customSnippets, isZh, metrics, modelLabel]);

  // Single clean row of 6 categories (zero orphan wrap)
  const cats = [
    ["all", tr("全部", "All")],
    ["multi", tr("多Agent", "Multi")],
    ["context", tr("上下文", "Context")],
    ["debug", tr("排障", "Debug")],
    ["verify", tr("验收", "Verify")],
    ["custom", tr("自定", "Custom")],
  ];

  const q = query.trim().toLowerCase();
  const visible = allItems.filter((item) => {
    if (cat === "verify") {
      if (!["verify", "review", "workflow"].includes(item.category)) return false;
    } else if (cat !== "all" && item.category !== cat) {
      return false;
    }
    if (!q) return true;
    return item.title.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.body.toLowerCase().includes(q);
  });
  const effSelIdx = visible.length ? Math.min(selIdx, visible.length - 1) : 0;

  const onInsert = async (item) => {
    const text = t3pInterpolateSnippet(item.body, { ...metrics, model: modelLabel });
    try {
      if (text.trim().toLowerCase() === "/compact" && typeof triggerCompact === "function") {
        const res = await triggerCompact({ source: "snippet" });
        if (res && res.ok) closeModal();
        return;
      }
      const ok = item.replaceAll
        ? host.composer && host.composer.setText && host.composer.setText(text)
        : host.composer && host.composer.insert && host.composer.insert(text);
      if (ok) {
        if (host.composer.focus) host.composer.focus();
        notify(tr(`已插入「${item.title}」`, `Inserted "${item.title}"`));
        closeModal();
      } else {
        notify(tr("当前输入框不可写入", "Composer is not editable right now"));
      }
    } catch {
      notify(tr("插入指令失败", "Failed to insert snippet"));
    }
  };

  const onSaveEdit = () => {
    if (!editing || !editing.title.trim() || !editing.body.trim()) {
      notify(tr("标题和正文不能为空", "Title and body are required"));
      return;
    }
    const list = Array.isArray(customSnippets) ? [...customSnippets] : [];
    const item = {
      id: editing.id || "snip-" + Date.now(),
      title: editing.title.trim().slice(0, 36),
      desc: editing.desc.trim().slice(0, 90),
      body: editing.body,
      category: editing.category || "custom",
    };
    const idx = list.findIndex((x) => x.id === item.id);
    if (idx >= 0) list[idx] = item;
    else list.unshift(item);
    saveCustomSnippets(list);
    setEditing(null);
    notify(tr("已保存指令", "Snippet saved"));
  };

  const onDeleteCustom = (id) => {
    const next = (Array.isArray(customSnippets) ? customSnippets : []).filter((x) => x.id !== id);
    saveCustomSnippets(next);
    notify(tr("已删除指令", "Snippet deleted"));
  };

  const onOpenExport = () => {
    const payload = JSON.stringify(Array.isArray(customSnippets) ? customSnippets : [], null, 2);
    setIoText(payload);
    setIoMode("export");
    t3pCopyText(payload, notify, tr("已复制自定义指令 JSON", "Copied custom snippets JSON"), tr("已生成 JSON，可手动复制", "JSON ready to copy"));
  };

  const onApplyImport = () => {
    try {
      const parsed = JSON.parse(ioText || "[]");
      if (!Array.isArray(parsed)) throw new Error("Expected JSON array");
      const incoming = [];
      for (const row of parsed) {
        if (!row || typeof row !== "object") continue;
        const title = String(row.title || "").trim().slice(0, 36);
        const body = String(row.body || "").trim();
        if (!title || !body) continue;
        incoming.push({
          id: "snip-" + Date.now() + "-" + incoming.length,
          title,
          desc: String(row.desc || "").trim().slice(0, 90),
          body,
          category: "custom",
        });
        if (incoming.length >= 50) break;
      }
      if (!incoming.length) {
        notify(tr("未找到有效指令条目（需含 title 和 body）", "No valid snippets found (need title and body)"));
        return;
      }
      const merged = [...incoming, ...(Array.isArray(customSnippets) ? customSnippets : [])].slice(0, 50);
      saveCustomSnippets(merged);
      setIoMode(null);
      setIoText("");
      notify(tr(`已导入 ${incoming.length} 条指令`, `Imported ${incoming.length} snippet(s)`));
    } catch {
      notify(tr("JSON 格式无效，请检查后重试", "Invalid JSON format"));
    }
  };

  return h(
    "div",
    { "data-t3p-tab-view": "snippets" },
    h(
      "div",
      { className: "t3p-bar" },
      h("input", {
        ref: searchRef,
        type: "search",
        className: "t3p-input t3p-search",
        value: query,
        placeholder: tr("搜索指令（↑↓ 选择，Enter 插入）…", "Search snippets (↑↓, Enter)…"),
        onChange: (e) => { setQuery(e.target.value); setSelIdx(0); },
        onKeyDown: (e) => {
          if (editing || ioMode || !visible.length) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setSelIdx((i) => (i + 1) % visible.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setSelIdx((i) => (i - 1 + visible.length) % visible.length);
          } else if (e.key === "Enter") {
            e.preventDefault();
            onInsert(visible[effSelIdx]);
          }
        },
      }),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => { setIoText(""); setIoMode(ioMode === "import" ? null : "import"); }, "data-t3p-snip-import": "1" }, tr("导入", "Import")),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onOpenExport, "data-t3p-snip-export": "1" }, tr("导出", "Export")),
      h(
        "button",
        {
          type: "button",
          className: "t3p-btn t3p-btn-sm t3p-btn-primary",
          onClick: () => { setIoMode(null); setEditing({ title: "", desc: "", body: "", category: "custom" }); },
        },
        tr("新建", "New")
      )
    ),
    ioMode
      ? h(
          "div",
          { className: "t3p-snip-editor", "data-t3p-snip-io": ioMode },
          h(
            "div",
            { style: { fontSize: "11.5px", fontWeight: 600 } },
            ioMode === "import"
              ? tr("粘贴 JSON 数组（每项含 title 与 body，最多 50 条）", "Paste a JSON array of { title, body } items (max 50)")
              : tr("自定义指令 JSON 备份", "Custom snippets JSON export")
          ),
          h("textarea", {
            className: "t3p-textarea",
            rows: 4,
            value: ioText,
            placeholder: '[{"title":"Review","body":"Check diff carefully"}]',
            onChange: (e) => setIoText(e.target.value),
          }),
          h(
            "div",
            { style: { display: "flex", justifyContent: "flex-end", gap: "6px" } },
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => setIoMode(null) }, tr("关闭", "Close")),
            ioMode === "import"
              ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: onApplyImport, "data-t3p-snip-apply-import": "1" }, tr("确定", "Apply"))
              : null
          )
        )
      : null,
    h(
      "div",
      { className: "t3p-chips is-single-row", style: { marginBottom: "12px" }, "data-t3p-snip-cats": "1" },
      cats.map(([key, label]) =>
        h("button", { key, type: "button", className: "t3p-chip" + (cat === key ? " active" : ""), onClick: () => { setCat(key); setSelIdx(0); } }, label)
      )
    ),
    editing
      ? h(
          "div",
          { className: "t3p-snip-editor" },
          h("input", {
            type: "text",
            className: "t3p-input",
            placeholder: tr("指令标题", "Snippet title"),
            value: editing.title,
            onChange: (e) => setEditing({ ...editing, title: e.target.value }),
          }),
          h("input", {
            type: "text",
            className: "t3p-input",
            placeholder: tr("简短说明（可选）", "Short description (optional)"),
            value: editing.desc,
            onChange: (e) => setEditing({ ...editing, desc: e.target.value }),
          }),
          h("textarea", {
            className: "t3p-textarea",
            rows: 3,
            placeholder: tr("支持变量：{model} {context_pct} {used_tokens} {max_tokens}", "Variables: {model} {context_pct} {used_tokens} {max_tokens}"),
            value: editing.body,
            onChange: (e) => setEditing({ ...editing, body: e.target.value }),
          }),
          h(
            "div",
            { style: { display: "flex", justifyContent: "flex-end", gap: "6px" } },
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => setEditing(null) }, tr("取消", "Cancel")),
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: onSaveEdit }, tr("保存", "Save"))
          )
        )
      : null,
    visible.length === 0
      ? h("div", { className: "t3p-empty" }, tr("没有匹配的指令。", "No matching snippets."))
      : h(
          "div",
          { className: "t3p-snip-grid" },
          visible.map((item, idx) =>
            h(
              "div",
              { key: item.id, className: "t3p-snip-card" + (idx === effSelIdx ? " is-selected" : ""), onMouseEnter: () => setSelIdx(idx) },
              h(
                "div",
                { className: "t3p-snip-main" },
                h(
                  "div",
                  { className: "t3p-snip-head" },
                  h("span", { className: "t3p-snip-title" }, item.title),
                  item.budgetTok ? h("span", { className: "t3p-pill t3p-mono t3p-num" }, `≤${item.budgetTok}`) : null,
                  !item.builtin ? h("span", { className: "t3p-pill" }, tr("自定", "Custom")) : null
                ),
                h("div", { className: "t3p-snip-desc" }, item.desc)
              ),
              h(
                "div",
                { className: "t3p-snip-acts" },
                !item.builtin ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: () => setEditing({ ...item }) }, tr("编辑", "Edit")) : null,
                !item.builtin ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost t3p-btn-danger", onClick: () => onDeleteCustom(item.id) }, tr("删除", "Delete")) : null,
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => onInsert(item) }, tr("插入", "Insert"))
              )
            )
          )
        )
  );
}

// Mounted ONLY when the Threads tab is active AND modules.threads is enabled.
function T3PThreadsTab({ host, activeProjectId, activeEnvironmentId = "local", foldedHandoffThreads = [], handoffLinks = {}, unfoldHandoffThread, closeModal, tr }) {
  const { React, h } = host;
  const rawThreads = host.agent && typeof host.agent.useThreads === "function" ? host.agent.useThreads({ allEnvironments: true }) : [];
  const rawProjects = host.agent && typeof host.agent.useProjects === "function" ? host.agent.useProjects({ allEnvironments: true }) : [];
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState("all");
  const curEnv = t3pNormEnv(activeEnvironmentId);

  const foldedSet = React.useMemo(() => new Set(Array.isArray(foldedHandoffThreads) ? foldedHandoffThreads : []), [foldedHandoffThreads]);
  const isThreadFolded = React.useCallback(
    (t) => {
      if (!t || !t.threadId) return false;
      const e = t3pNormEnv(t.environmentId);
      return foldedSet.has(t3pScopedThreadId(e, t.threadId)) || (e === "local" && foldedSet.has(t.threadId));
    },
    [foldedSet]
  );
  const parentIdsSet = React.useMemo(() => {
    const s = new Set();
    if (handoffLinks && typeof handoffLinks === "object") {
      for (const v of Object.values(handoffLinks)) {
        if (v && v.parentThreadId) s.add(t3pScopedThreadId(v.parentEnvId || "local", v.parentThreadId));
      }
    }
    return s;
  }, [handoffLinks]);

  const projectsById = React.useMemo(() => {
    const map = {};
    for (const p of t3pNormalizeProjects(rawProjects)) {
      const pid = p && (p.projectId || p.id);
      if (pid) map[`${t3pNormEnv(p.environmentId)}\0${pid}`] = p.title || p.name || pid;
    }
    return map;
  }, [rawProjects]);

  const isPending = (t) =>
    Boolean(t.needs || t.awaiting || t.hasPendingUserInput || t.pendingRequestCount > 0 || t.status === "waiting" || t.runStatus === "waiting");
  const isFailed = (t) =>
    Boolean(t.status === "failed" || t.runStatus === "failed" || t.error || t.lastError);
  const isRunning = (t) =>
    Boolean(
      t.running ||
        t.working ||
        ["running", "starting", "preparing"].includes(t.status) ||
        ["running", "starting", "preparing"].includes(t.runStatus)
    );

  const sorted = React.useMemo(() => {
    const list = t3pNormalizeThreads(rawThreads).filter((t) => t && !t.archived && t.threadId);
    const rank = (t) => {
      if (isPending(t)) return 0;
      if (isFailed(t)) return 1;
      if (isRunning(t)) return 2;
      return 3;
    };
    list.sort((a, b) => {
      const ra = rank(a);
      const rb = rank(b);
      if (ra !== rb) return ra - rb;
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });
    return list;
  }, [rawThreads]);

  const activeSorted = sorted.filter((t) => !isThreadFolded(t));
  const foldedRows = sorted.filter((t) => isThreadFolded(t));
  const foldedCount = foldedRows.length;
  const pendingCount = activeSorted.filter((t) => isPending(t) || isFailed(t)).length;
  const runningCount = activeSorted.filter((t) => isRunning(t)).length;
  const projectCount = activeProjectId
    ? activeSorted.filter((t) => t.projectId === activeProjectId && t3pNormEnv(t.environmentId) === curEnv).length
    : 0;

  const q = query.trim().toLowerCase();
  const baseList = filter === "folded" ? foldedRows : activeSorted;
  const visible = baseList.filter((t) => {
    const needs = isPending(t) || isFailed(t);
    const running = isRunning(t);
    if (filter === "attention" && !needs) return false;
    if (filter === "running" && !running) return false;
    if (filter === "project" && (!activeProjectId || t.projectId !== activeProjectId || t3pNormEnv(t.environmentId) !== curEnv)) return false;
    if (!q) return true;
    const title = String(t.title || t.threadId || "").toLowerCase();
    const proj = String(projectsById[`${t3pNormEnv(t.environmentId)}\0${t.projectId}`] || "").toLowerCase();
    return title.includes(q) || proj.includes(q);
  });

  const badgeOf = (t) => {
    if (isPending(t)) return ["warn", tr("待处理", "Pending")];
    if (isFailed(t)) return ["danger", tr("报错", "Error")];
    if (isRunning(t)) return ["ok", tr("运行中", "Running")];
    return ["", tr("空闲", "Idle")];
  };

  return h(
    "div",
    { "data-t3p-tab-view": "threads" },
    h(
      "div",
      { className: "t3p-thread-pills", "data-t3p-thread-pills": "1" },
      h("button", { type: "button", className: "t3p-summary-pill is-warn" + (filter === "attention" ? " active" : ""), "aria-pressed": filter === "attention" ? "true" : "false", onClick: () => setFilter(filter === "attention" ? "all" : "attention") }, tr("需我处理", "Attention"), h("strong", { className: "t3p-num" }, String(pendingCount))),
      h("button", { type: "button", className: "t3p-summary-pill is-ok" + (filter === "running" ? " active" : ""), "aria-pressed": filter === "running" ? "true" : "false", onClick: () => setFilter(filter === "running" ? "all" : "running") }, tr("运行中", "Running"), h("strong", { className: "t3p-num" }, String(runningCount))),
      h("button", { type: "button", className: "t3p-summary-pill is-proj" + (filter === "project" ? " active" : ""), "aria-pressed": filter === "project" ? "true" : "false", disabled: !activeProjectId, onClick: () => setFilter(filter === "project" ? "all" : "project") }, tr("当前项目", "Project"), h("strong", { className: "t3p-num" }, String(projectCount)))
    ),
    h(
      "div",
      { className: "t3p-bar" },
      h("input", {
        type: "search",
        className: "t3p-input t3p-search",
        value: query,
        placeholder: tr(`筛选 ${baseList.length} 个会话标题或项目…`, `Filter ${baseList.length} threads or projects…`),
        onChange: (e) => setQuery(e.target.value),
      }),
      foldedCount > 0
        ? h(
            "button",
            {
              type: "button",
              className: "t3p-btn t3p-btn-sm t3p-thread-folded-btn" + (filter === "folded" ? " is-active" : ""),
              "data-t3p-thread-folded": "1",
              onClick: () => setFilter(filter === "folded" ? "all" : "folded"),
            },
            tr(`已接力 ${foldedCount}`, `Folded ${foldedCount}`)
          )
        : null
    ),
    visible.length === 0
      ? h("div", { className: "t3p-empty" }, tr("暂无符合条件的会话。", "No matching threads."))
      : h(
          "div",
          { className: "t3p-thread-list" },
          visible.slice(0, 40).map((t) => {
            const [cls, label] = badgeOf(t);
            const tEnv = t3pNormEnv(t.environmentId);
            const proj = projectsById[`${tEnv}\0${t.projectId}`] || "";
            const cKey = typeof t3pCarrierKey === "function" ? t3pCarrierKey(t.driver || t.instanceId || t.providerInstanceId || t.provider, t.model) : "other";
            const age = t.updatedAt ? t3pFmtTime(Date.parse(t.updatedAt), tr) : "";
            const isFoldedRow = filter === "folded";
            const isHandedParent = parentIdsSet.has(t3pScopedThreadId(tEnv, t.threadId));
            const openRow = () => {
              try {
                host.agent.open({ environmentId: t.environmentId, threadId: t.threadId });
                closeModal();
              } catch {}
            };
            if (isFoldedRow) {
              return h(
                "div",
                {
                  key: `${tEnv}:${t.threadId}`,
                  className: "t3p-thread-row is-folded",
                  "data-t3p-carrier": cKey,
                },
                h(
                  "button",
                  { type: "button", className: "t3p-thread-open-btn", onClick: openRow },
                  h("span", { className: "t3p-carrier-dot is-" + cKey, "aria-hidden": "true" }),
                  h(
                    "div",
                    { className: "t3p-thread-info" },
                    h("div", { className: "t3p-thread-title" }, t.title || t.threadId),
                    h("div", { className: "t3p-thread-meta t3p-num" }, [proj, t.model || t.instanceId || t.providerInstanceId || "", age].filter(Boolean).join(" · ") || tr("本地会话", "Local thread"))
                  )
                ),
                h(
                  "button",
                  {
                    type: "button",
                    className: "t3p-btn t3p-btn-sm",
                    "data-t3p-thread-unfold": t.threadId,
                    onClick: (e) => {
                      e.stopPropagation();
                      unfoldHandoffThread?.(t.threadId, tEnv);
                    },
                  },
                  tr("还原", "Restore")
                )
              );
            }
            return h(
              "button",
              {
                key: `${t.environmentId || "local"}:${t.threadId}`,
                type: "button",
                className: "t3p-thread-row",
                "data-t3p-carrier": cKey,
                onClick: openRow,
              },
              h("span", { className: "t3p-carrier-dot is-" + cKey, "aria-hidden": "true" }),
              h(
                "div",
                { className: "t3p-thread-info" },
                h("div", { className: "t3p-thread-title" }, t.title || t.threadId),
                h("div", { className: "t3p-thread-meta t3p-num" }, [proj, t.model || t.instanceId || t.providerInstanceId || "", age].filter(Boolean).join(" · ") || tr("本地会话", "Local thread"))
              ),
              h(
                "div",
                { className: "t3p-thread-badges" },
                isHandedParent ? h("span", { className: "t3p-pill" }, tr("已接力", "Handed")) : null,
                h("span", { className: "t3p-pill " + cls }, label)
              )
            );
          })
        )
  );
}

// Mounted ONLY when the System Radar tab is active AND modules.radar is enabled.
function T3PRadarTab({ host, modules, carrierPulse, rendererMode, localEnvironmentId = "", notify, tr }) {
  const { React, h } = host;
  const rawProjects = host.agent && typeof host.agent.useProjects === "function" ? host.agent.useProjects({ allEnvironments: true }) : [];
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [skillQuery, setSkillQuery] = React.useState("");
  const [dirtyOnly, setDirtyOnly] = React.useState(false);

  const localEnvLower = String(localEnvironmentId || "").trim().toLowerCase();
  const isLocalProj = (p) => {
    const pe = t3pNormEnv(p?.environmentId).toLowerCase();
    return pe === "local" || Boolean(localEnvLower && pe === localEnvLower);
  };
  const roots = React.useMemo(
    () =>
      t3pNormalizeProjects(rawProjects)
        .filter((p) => p && isLocalProj(p))
        .map((p) => (typeof p.workspaceRoot === "string" ? p.workspaceRoot.trim() : ""))
        .filter(Boolean),
    [rawProjects, localEnvLower]
  );
  const rootsKey = roots.join("\n");
  const trRef = React.useRef(tr);
  trRef.current = tr;

  const loadSnapshot = React.useCallback(async () => {
    if (!host.server || typeof host.server.call !== "function") {
      setErr(trRef.current("当前宿主未提供后台只读通道", "Background read-only bridge is unavailable"));
      return;
    }
    setLoading(true);
    setErr("");
    try {
      const res = await host.server.call("snapshot", { roots: rootsKey ? rootsKey.split("\n") : [] });
      setData(res);
    } catch (e) {
      setErr(String((e && e.message) || e));
    } finally {
      setLoading(false);
    }
  }, [host, rootsKey]);

  React.useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  const skillNames = React.useMemo(() => {
    if (!data || !data.skills) return [];
    const list = [...(data.skills.agents?.names || []), ...(data.skills.dsh?.names || [])];
    const seen = new Set();
    const out = [];
    for (const n of list) {
      if (!seen.has(n)) {
        seen.add(n);
        out.push(n);
      }
    }
    out.sort((a, b) => a.localeCompare(b));
    const q = skillQuery.trim().toLowerCase();
    return q ? out.filter((n) => n.toLowerCase().includes(q)) : out;
  }, [data, skillQuery]);

  const reposAll = data?.repos || [];
  const visibleRepos = dirtyOnly ? reposAll.filter((r) => !r.ok || r.dirtyCount > 0 || r.untrackedCount > 0) : reposAll;

  const onCopyReport = () => {
    if (!data) return;
    const lines = [
      `# T3 Prism Health (${data.checkedAt || ""})`,
      `- Platform: ${data.platform || "unknown"}`,
      `- Skills: ${data.skills?.total ?? 0}`,
      `- Workflows: ${data.workflows?.count ?? 0}`,
      `- MCP (names only): ${data.mcp?.enabledCount ?? 0}/${data.mcp?.count ?? 0} (${(data.mcp?.servers || []).map((s) => `${s.name}:${s.enabled ? "on" : "off"}`).join(", ")})`,
      `- Git repos: ${reposAll.length}`,
      ...reposAll.map((r) => `  - ${r.name} (${r.branch}): ${r.ok ? `M ${r.dirtyCount} / ? ${r.untrackedCount}` : r.error}`),
    ];
    t3pCopyText(lines.join("\n"), notify, tr("已复制脱敏体检报告", "Copied sanitized health report"), tr("复制失败", "Copy failed"));
  };

  const enabledModCount = Object.values(modules || {}).filter(Boolean).length;
  const totalModCount = Object.keys(modules || {}).length || 13;
  const localTimeStr = data?.checkedAt ? t3pFmtLocalClock(data.checkedAt) : "";

  return h(
    "div",
    { "data-t3p-tab-view": "radar" },
    h(
      "div",
      { className: "t3p-selfcheck", "data-t3p-selfcheck": "1" },
      h("span", { className: "t3p-pill t3p-mono" }, h("span", { className: "t3p-dot ok" }), rendererMode === "2d" ? "2D" : "WebGL2"),
      h("span", { className: "t3p-pill t3p-mono" }, tr("休眠 0fps", "Idle 0fps")),
      h("span", { className: "t3p-pill t3p-num" }, tr(`模块 ${enabledModCount}/${totalModCount}`, `Mods ${enabledModCount}/${totalModCount}`)),
      h("span", { className: "t3p-pill" }, carrierPulse ? h("span", { className: "t3p-dot ok" }) : null, carrierPulse ? tr("桥接 已感应", "Bridge live") : tr("独立模式", "Standalone"))
    ),
    h(
      "div",
      { className: "t3p-bar", style: { justifyContent: "space-between" } },
      h(
        "span",
        { style: { fontSize: "11.5px", color: "var(--t3p-muted)" }, className: "t3p-num" },
        localTimeStr
          ? tr(`按需只读 · ${localTimeStr}`, `On-demand · ${localTimeStr}`)
          : tr("按需只读扫描，不暴露密钥或参数。", "On-demand read-only scan; zero secrets exposed.")
      ),
      h(
        "div",
        { style: { display: "inline-flex", gap: "6px" } },
        data ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onCopyReport, "data-t3p-radar-copy": "1" }, tr("复制", "Copy")) : null,
        h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: loading, onClick: loadSnapshot }, loading ? tr("扫中", "Scan…") : tr("刷新", "Refresh"))
      )
    ),
    err ? h("div", { className: "t3p-empty", style: { color: "var(--t3p-danger)" } }, err) : null,
    !data && loading ? h("div", { className: "t3p-empty" }, tr("正在只读读取本机状态…", "Reading local health snapshot…")) : null,
    data
      ? h(
          React.Fragment,
          null,
          h(
            "div",
            { className: "t3p-radar-summary" },
            h("div", { className: "t3p-stat-card" }, h("div", { className: "t3p-stat-label" }, "Skills"), h("div", { className: "t3p-stat-val t3p-num" }, String(data.skills?.total ?? 0))),
            h("div", { className: "t3p-stat-card" }, h("div", { className: "t3p-stat-label" }, "Workflows"), h("div", { className: "t3p-stat-val t3p-num" }, String(data.workflows?.count ?? 0))),
            h("div", { className: "t3p-stat-card" }, h("div", { className: "t3p-stat-label" }, "MCP"), h("div", { className: "t3p-stat-val t3p-num" }, `${data.mcp?.enabledCount ?? 0}/${data.mcp?.count ?? 0}`)),
            h("div", { className: "t3p-stat-card" }, h("div", { className: "t3p-stat-label" }, tr("Git 仓库", "Git repos")), h("div", { className: "t3p-stat-val t3p-num" }, String(reposAll.length)))
          ),
          h(
            "div",
            { className: "t3p-sec-title" },
            h("span", null, tr("MCP 服务（仅名称与开关）", "MCP servers (names & state only)")),
            h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 400 } }, data.platform || "")
          ),
          (data.mcp?.servers || []).length === 0
            ? h("div", { className: "t3p-empty", style: { padding: "10px" } }, tr("未检测到 MCP 配置。", "No MCP servers configured."))
            : h(
                "div",
                { className: "t3p-tag-wrap" },
                data.mcp.servers.map((s) =>
                  h("span", { key: s.name, className: "t3p-pill" }, h("span", { className: "t3p-dot " + (s.enabled ? "ok" : "") }), s.name)
                )
              ),
          h(
            "div",
            { className: "t3p-sec-title" },
            h("span", null, tr(`Git 仓库状态（${visibleRepos.length}/${reposAll.length}）`, `Git repositories (${visibleRepos.length}/${reposAll.length})`)),
            h(
              "button",
              {
                type: "button",
                className: "t3p-chip" + (dirtyOnly ? " active" : ""),
                style: { height: "22px", fontSize: "10.5px" },
                "data-t3p-radar-dirty": "1",
                onClick: () => setDirtyOnly((v) => !v),
              },
              tr("仅脏", "Dirty")
            )
          ),
          visibleRepos.length === 0
            ? h("div", { className: "t3p-empty", style: { padding: "10px" } }, dirtyOnly ? tr("全部仓库均干净。", "All repositories are clean.") : tr("暂未发现本地 Git 仓库。", "No local Git repositories detected."))
            : visibleRepos.map((r) =>
                h(
                  "div",
                  { key: r.root, className: "t3p-repo-row", "data-t3p-repo": r.name },
                  h(
                    "button",
                    {
                      type: "button",
                      className: "t3p-repo-main t3p-repo-copy",
                      "data-t3p-repo-copy": r.name,
                      title: tr(`点击复制路径：${r.root}`, `Click to copy path: ${r.root}`),
                      onClick: () => t3pCopyText(r.root, notify, tr(`已复制仓库路径：${r.name}`, `Copied repo path: ${r.name}`), tr("复制失败", "Copy failed")),
                    },
                    h("div", { className: "t3p-repo-name" }, r.name),
                    h("div", { className: "t3p-repo-branch" }, r.branch)
                  ),
                  h(
                    "div",
                    { style: { display: "inline-flex", gap: "4px", flexWrap: "wrap", justifyContent: "flex-end" } },
                    !r.ok
                      ? h("span", { className: "t3p-pill danger" }, r.error || "err")
                      : r.dirtyCount === 0 && r.untrackedCount === 0
                      ? h("span", { className: "t3p-pill ok" }, tr("干净", "Clean"))
                      : h("span", { className: "t3p-pill warn t3p-num" }, tr(`改 ${r.dirtyCount} / 新 ${r.untrackedCount}`, `M ${r.dirtyCount} / ? ${r.untrackedCount}`)),
                    r.ahead > 0 ? h("span", { className: "t3p-pill t3p-num" }, `↑${r.ahead}`) : null,
                    r.behind > 0 ? h("span", { className: "t3p-pill t3p-num" }, `↓${r.behind}`) : null
                  )
                )
              ),
          h(
            "div",
            { className: "t3p-sec-title" },
            h("span", null, tr(`已装 Skills（${data.skills?.total ?? 0}）`, `Installed skills (${data.skills?.total ?? 0})`)),
            h("input", {
              type: "search",
              className: "t3p-input",
              style: { width: "152px", height: "24px", padding: "2px 8px", fontSize: "11px" },
              value: skillQuery,
              placeholder: tr("过滤 Skill…", "Filter skills…"),
              onChange: (e) => setSkillQuery(e.target.value),
            })
          ),
          h(
            "div",
            { className: "t3p-tag-wrap" },
            skillNames.length > 0
              ? skillNames.map((n) => h("span", { key: n, className: "t3p-pill" }, n))
              : h("span", { style: { fontSize: "11.5px", color: "var(--t3p-muted)" } }, tr("无匹配项", "No matches"))
          )
        )
      : null
  );
}

function t3pMeasureDockTopInset() {
  if (typeof document === "undefined") return 10;
  const candidates = [];
  try {
    const trig = document.querySelector('[data-t3p-header-trigger="1"]');
    if (trig) {
      candidates.push(trig);
      const hdr = trig.closest && trig.closest('header, [data-testid="chat-header"], .mock-header, [class*="header"]');
      if (hdr && hdr.getBoundingClientRect) {
        const hr = hdr.getBoundingClientRect();
        if (hr.height >= 20 && hr.height <= 68) candidates.push(hdr);
      }
    }
    const barEls = document.querySelectorAll('[data-testid="custom-window-controls"], [data-testid="title-menu-bar"], .mock-header');
    for (let i = 0; i < barEls.length; i += 1) candidates.push(barEls[i]);
  } catch {}
  let maxBottom = 0;
  for (let i = 0; i < candidates.length; i += 1) {
    const el = candidates[i];
    if (!el || !el.getBoundingClientRect) continue;
    const rect = el.getBoundingClientRect();
    if (rect.height >= 20 && rect.top >= -2 && rect.bottom >= 26 && rect.bottom <= 68) {
      if (rect.bottom > maxBottom) maxBottom = rect.bottom;
    }
  }
  return maxBottom >= 26 ? Math.round(maxBottom) + 6 : 10;
}

function T3PPrismToolbox({
  host,
  open,
  activeTab,
  setActiveTab,
  closeModal,
  modules,
  toggleModule,
  eyeCareEffective = false,
  toggleEyeCare,
  vialSensitivity,
  accentTone,
  resolvedTone,
  rimMode = "ridge",
  carrierPulse,
  activeCarrier,
  rendererMode,
  onRendererMode,
  dockMode,
  toggleDockMode,
  dockWidth,
  setDockWidth,
  toolboxWide,
  toggleWide,
  snap,
  telemetryMode = "avg",
  toggleTelemetryMode,
  triggerCompact,
  triggerHandoff,
  fetchContextXRay,
  buildThreadCapsule,
  fetchCheckpoints,
  deleteCheckpoint,
  reinjectCheckpoint,
  fetchCcrStats,
  searchCcrCache,
  pruneCcrCache,
  resolveActiveProjectInfo,
  fetchProjectMemory,
  mutateProjectMemory,
  markProjectMemorySeen,
  foldHandoffParent,
  unfoldHandoffThread,
  dismissHandoffLineage,
  getAvailableProviders,
  customSnippets,
  saveCustomSnippets,
  saveDraftSnapshot,
  restoreDraft,
  toggleVaultPin,
  deleteDraft,
  renderSettings,
  notify,
  tr,
  isZh,
  shortcutLabel,
}) {
  const { React, h } = host;
  const [dockTop, setDockTop] = React.useState(10);
  const [peeking, setPeeking] = React.useState(false);
  const resizeRef = React.useRef({ active: false, startX: 0, startW: 420 });

  React.useEffect(() => {
    if (!open) {
      setPeeking(false);
      return;
    }
    const stopPeek = () => setPeeking(false);
    window.addEventListener("blur", stopPeek);
    return () => window.removeEventListener("blur", stopPeek);
  }, [open]);

  React.useEffect(() => {
    if (!open || dockMode === "modal") return;
    const syncTop = () => setDockTop(t3pMeasureDockTopInset());
    syncTop();
    if (typeof window === "undefined") return;
    window.addEventListener("resize", syncTop, { passive: true });
    return () => window.removeEventListener("resize", syncTop);
  }, [open, dockMode]);

  const tabDefs = [
    ["context", tr("概览", "Overview"), "prism", true],
    ["snippets", tr("指令", "Snippets"), "zap", Boolean(modules.snippets)],
    ["threads", tr("会话", "Threads"), "threads", Boolean(modules.threads)],
    ["radar", tr("雷达", "Radar"), "radar", Boolean(modules.radar)],
    ["settings", tr("设置", "Settings"), "gear", true],
  ];
  const visibleTabs = tabDefs.filter((x) => x[3]);

  React.useEffect(() => {
    if (!open) return;
    const stillVisible = visibleTabs.some((t) => t[0] === activeTab);
    if (!stillVisible) setActiveTab("context");
  }, [open, activeTab, visibleTabs.length, setActiveTab]);

  const dialogRef = React.useRef(null);
  const prevFocusRef = React.useRef(null);
  React.useEffect(() => {
    if (open) {
      prevFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      return;
    }
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && prev.isConnected && typeof prev.focus === "function") {
      try { prev.focus(); } catch {}
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        closeModal();
        return;
      }
      const inDialog = Boolean(dialogRef.current && ev.target && dialogRef.current.contains(ev.target));
      if (ev.key === "Tab" && dockMode === "modal" && dialogRef.current) {
        const focusables = [...dialogRef.current.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')].filter((el) => el.offsetParent !== null);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (ev.shiftKey && document.activeElement === first) {
            ev.preventDefault();
            last.focus();
          } else if (!ev.shiftKey && document.activeElement === last) {
            ev.preventDefault();
            first.focus();
          }
        }
        return;
      }
      if ((ev.key === "ArrowRight" || ev.key === "ArrowLeft") && inDialog && ev.target?.getAttribute?.("role") === "tab") {
        ev.preventDefault();
        const curIdx = Math.max(0, visibleTabs.findIndex((t) => t[0] === activeTab));
        const nextIdx = (curIdx + (ev.key === "ArrowRight" ? 1 : -1) + visibleTabs.length) % visibleTabs.length;
        setActiveTab(visibleTabs[nextIdx][0]);
        return;
      }
      if (!inDialog) return;
      const tag = (ev.target && ev.target.tagName ? ev.target.tagName : "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || (ev.target && ev.target.isContentEditable)) return;
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      const num = Number(ev.key);
      if (num >= 1 && num <= visibleTabs.length) setActiveTab(visibleTabs[num - 1][0]);
    };
    const onMove = (ev) => {
      if (!resizeRef.current.active) return;
      const dx = resizeRef.current.startX - (ev.clientX || 0);
      setDockWidth(Math.round(t3pClamp(resizeRef.current.startW + dx, 360, 580)));
    };
    const onUp = () => { resizeRef.current.active = false; };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointermove", onMove, true);
    window.addEventListener("pointerup", onUp, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
    };
  }, [open, visibleTabs, setActiveTab, closeModal, setDockWidth]);

  if (!open) return null;

  const isDock = dockMode !== "modal";
  const effTone = resolvedTone || accentTone || "cobalt";
  const activeTabDef = visibleTabs.find((t) => t[0] === activeTab) || visibleTabs[0];
  const bodyEl = h(
    "div",
    { className: "t3p-modal-body", role: "tabpanel", id: `t3p-panel-${activeTab}`, "aria-labelledby": `t3p-tab-${activeTab}` },
    activeTab === "context"
      ? h(T3PContextLabTab, { host, isDock, snap, vialSensitivity, accentTone, resolvedTone, rimMode, carrierPulse, activeCarrier, telemetryMode, toggleTelemetryMode, onRendererMode, triggerHandoff, fetchContextXRay, buildThreadCapsule, fetchCheckpoints, deleteCheckpoint, reinjectCheckpoint, fetchCcrStats, searchCcrCache, pruneCcrCache, resolveActiveProjectInfo, fetchProjectMemory, mutateProjectMemory, markProjectMemorySeen, foldHandoffParent, dismissHandoffLineage, getAvailableProviders, restoreDraft, toggleVaultPin, deleteDraft, saveDraftSnapshot, notify, tr, isZh })
      : activeTab === "snippets" && modules.snippets
      ? h(T3PSnippetsTab, { host, snap, customSnippets, saveCustomSnippets, triggerCompact, closeModal, notify, tr, isZh })
      : activeTab === "threads" && modules.threads
      ? h(T3PThreadsTab, { host, activeProjectId: snap.active?.projectId || null, activeEnvironmentId: snap.active?.environmentId || "local", foldedHandoffThreads: snap.foldedHandoffThreads, handoffLinks: snap.handoffLinks, unfoldHandoffThread, closeModal, tr })
      : activeTab === "radar" && modules.radar
      ? h(T3PRadarTab, { host, modules, carrierPulse, rendererMode, localEnvironmentId: snap?.localEnvironmentId || "", notify, tr })
      : activeTab === "settings" && typeof renderSettings === "function"
      ? renderSettings({ inDock: true })
      : null
  );

  const panelEl = isDock
    ? h(
        "div",
        {
          className: "t3p-dock" + (peeking ? " is-peeking" : ""),
          style: { width: Math.min(dockWidth || 440, Math.max(320, (typeof window !== "undefined" ? window.innerWidth : 1020) - 20)) + "px" },
          "data-t3p-mode": "dock",
          "data-t3p-wide": "0",
          "data-t3p-rim-mode": rimMode || "ridge",
          "data-t3p-tone": effTone,
        },
        h("div", {
          className: "t3p-dock-sash",
          "data-t3p-dock-resize": "1",
          title: tr("拖动调整抽屉宽度", "Drag to resize drawer"),
          onPointerDown: (ev) => {
            resizeRef.current = { active: true, startX: ev.clientX || 0, startW: dockWidth || 440 };
          },
        }),
        h(
          "div",
          { className: "t3p-dock-main" },
          h(
            "div",
            { className: "t3p-dock-head" },
            h(
              "div",
              { className: "t3p-brand" },
              h("span", { className: "t3p-dock-brand-icon", "aria-hidden": "true" }, h(T3PIcon, { h, name: "prism", size: 16 })),
              h("span", { className: "t3p-dock-title" }, activeTabDef ? activeTabDef[1] : tr("棱镜", "Prism"))
            ),
            h(
              "div",
              { className: "t3p-dock-acts" },
              h("span", { className: "t3p-kbd t3p-head-kbd" }, shortcutLabel),
              typeof toggleEyeCare === "function"
                ? h("button", { type: "button", className: "t3p-icon-btn t3p-dock-eye-btn" + (eyeCareEffective ? " is-eye-on" : ""), "data-t3p-dock-eyecare": "1", "aria-pressed": eyeCareEffective ? "true" : "false", "aria-label": tr("护眼模式", "Eye care"), title: eyeCareEffective ? tr("关闭护眼模式", "Disable eye care") : tr("开启护眼模式（不偏黄）", "Enable optical eye care"), onClick: toggleEyeCare }, h(T3PIcon, { h, name: "eyecare", size: 14.5 }))
                : null,
              h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-dock-toggle": "1", "aria-label": tr("居中弹窗", "Center modal"), title: tr("切换为居中弹窗", "Switch to centered modal"), onClick: toggleDockMode }, h(T3PIcon, { h, name: "center", size: 14.5 })),
              h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-dock-peek": "1", "aria-label": tr("按住透视", "Hold to peek"), title: tr("按住透视预览背后聊天界面", "Hold to peek behind drawer"), onPointerDown: () => setPeeking(true), onPointerUp: () => setPeeking(false), onPointerLeave: () => setPeeking(false), onPointerCancel: () => setPeeking(false) }, h(T3PIcon, { h, name: "eye", size: 14.5 })),
              h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-dock-close": "1", onClick: closeModal, "aria-label": tr("关闭", "Close"), title: tr(`关闭 (Esc · ${shortcutLabel})`, `Close (Esc · ${shortcutLabel})`) }, h(T3PIcon, { h, name: "close", size: 15 }))
            )
          ),
          h(
            "div",
            { className: "t3p-dock-nav-wrap" },
            h(
              "nav",
              { className: "t3p-dock-nav", role: "tablist", "aria-label": tr("棱镜导航", "Prism navigation"), "data-t3p-dock-nav": "1" },
              visibleTabs.map(([key, label, iconName]) =>
                h(
                  "button",
                  {
                    key,
                    id: `t3p-tab-${key}`,
                    type: "button",
                    role: "tab",
                    "aria-controls": `t3p-panel-${key}`,
                    "aria-selected": activeTab === key ? "true" : "false",
                    "aria-label": label,
                    title: label,
                    className: "t3p-dock-nav-btn" + (activeTab === key ? " active" : ""),
                    "data-t3p-tab": key,
                    onClick: () => setActiveTab(key),
                  },
                  h(T3PIcon, { h, name: iconName, size: 13 }),
                  h("span", null, label)
                )
              )
            )
          ),
          bodyEl
        )
      )
    : h(
        "div",
        {
          className: "t3p-modal" + (toolboxWide ? " is-wide" : ""),
          "data-t3p-mode": "modal",
          "data-t3p-wide": toolboxWide ? "1" : "0",
          "data-t3p-rim-mode": rimMode || "ridge",
          "data-t3p-tone": effTone,
        },
        h(
          "div",
          { className: "t3p-modal-head" },
          h("div", { className: "t3p-brand" }, h(T3PIcon, { h, name: "prism", size: 16 }), h("span", null, tr("棱镜", "Prism"))),
          h(
            "div",
            { className: "t3p-tabs", role: "tablist" },
            visibleTabs.map(([key, label, iconName]) =>
              h(
                "button",
                {
                  key,
                  id: `t3p-tab-${key}`,
                  type: "button",
                  role: "tab",
                  "aria-controls": `t3p-panel-${key}`,
                  "aria-selected": activeTab === key ? "true" : "false",
                  className: "t3p-tab" + (activeTab === key ? " active" : ""),
                  "data-t3p-tab": key,
                  onClick: () => setActiveTab(key),
                },
                h(T3PIcon, { h, name: iconName, size: 12 }),
                label
              )
            )
          ),
          h(
            "div",
            { className: "t3p-head-right" },
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-dock-toggle": "1", title: tr("切换为右侧抽屉", "Switch to right dock"), onClick: toggleDockMode }, h(T3PIcon, { h, name: "dock", size: 12 }), tr("贴边", "Dock")),
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-wide-btn": "1", onClick: toggleWide }, toolboxWide ? tr("紧凑", "Compact") : tr("宽幅", "Wide")),
            h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-modal-close": "1", onClick: closeModal, "aria-label": tr("关闭", "Close"), title: tr("关闭 (Esc)", "Close (Esc)") }, h(T3PIcon, { h, name: "close", size: 14 }))
          )
        ),
        bodyEl
      );

  return h(
    "div",
    {
      ref: dialogRef,
      className: isDock ? "t3p-dock-wrap" : "t3p-backdrop",
      style: isDock ? { top: dockTop + "px" } : undefined,
      "data-t3p-dock-top": isDock ? String(dockTop) : undefined,
      role: "dialog",
      "aria-modal": isDock ? "false" : "true",
      "aria-label": tr("T3 棱镜工具箱", "T3 Prism Toolbox"),
      "data-t3p-toolbox": "1",
      onClick: (ev) => {
        if (!isDock && ev.target === ev.currentTarget) closeModal();
      },
    },
    panelEl
  );
}

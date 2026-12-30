// T3 Prism v0.13.1 — Unified Prism Dock control center (5 tabs incl. searchable Settings),
// Cache-first Context Lab KPI strip, titlebar-safe inset, hold-to-peek & Vault v2 (MIT).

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

function T3PContextLabTab({
  host,
  isDock,
  snap,
  vialSensitivity,
  accentTone,
  resolvedTone,
  rimMode = "prism",
  carrierPulse,
  activeCarrier,
  telemetryMode = "avg",
  toggleTelemetryMode,
  onRendererMode,
  restoreDraft,
  toggleVaultPin,
  deleteDraft,
  saveDraftSnapshot,
  notify,
  tr,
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
  }, [host, threadKey]);

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText, { model: modelLabel, telemetry: threadTelemetry }),
    [state?.context, history, draftText, modelLabel, threadTelemetry]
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

  return h(
    "div",
    { "data-t3p-tab-view": "context" },
    h("div", { className: "t3p-swiss-label" }, tr("01 / 光学遥测", "01 / Optical Telemetry")),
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
          heroW: isDock ? 76 : 96,
          heroH: isDock ? 174 : 220,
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
                    : tr(`Token 加权均缓 ${shownCachePct ?? "—"}% · 实时 ${altCachePct}%（点击一键切换全局实时）`, `Token-weighted avg ${shownCachePct ?? "—"}% · live ${altCachePct}% (click to switch all to live)`)
                  : tr("点击一键切换全局均值/实时", "Click to toggle avg/live globally"),
            },
            h("span", { className: "t3p-kpi-lbl" }, isLive ? h("span", { className: "t3p-live-dot", "aria-hidden": "true" }) : null, isLive ? tr("实缓", "Live Cache") : tr("均缓", "Avg Cache"), h("span", { className: "t3p-kpi-swap", "aria-hidden": "true" }, "⇄")),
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
        h("span", { className: "t3p-swiss-inline" }, "02 /"),
        tr("趋势与缓存", "Trend & Cache"),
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
      { className: "t3p-sec-title" },
      h("span", { style: { display: "inline-flex", alignItems: "center", gap: "6px" } }, h("span", { className: "t3p-swiss-inline" }, "03 /"), tr("草稿保险库", "Draft Vault"),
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
function T3PThreadsTab({ host, activeProjectId, closeModal, tr }) {
  const { React, h } = host;
  const rawThreads = host.agent && typeof host.agent.useThreads === "function" ? host.agent.useThreads({ allEnvironments: true }) : [];
  const rawProjects = host.agent && typeof host.agent.useProjects === "function" ? host.agent.useProjects({ allEnvironments: true }) : [];
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState("all");

  const projectsById = React.useMemo(() => {
    const map = {};
    for (const p of t3pNormalizeProjects(rawProjects)) {
      const pid = p && (p.projectId || p.id);
      if (pid) map[pid] = p.title || p.name || pid;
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

  const pendingCount = sorted.filter((t) => isPending(t) || isFailed(t)).length;
  const runningCount = sorted.filter((t) => isRunning(t)).length;
  const projectCount = activeProjectId ? sorted.filter((t) => t.projectId === activeProjectId).length : 0;

  const q = query.trim().toLowerCase();
  const visible = sorted.filter((t) => {
    const needs = isPending(t) || isFailed(t);
    const running = isRunning(t);
    if (filter === "attention" && !needs) return false;
    if (filter === "running" && !running) return false;
    if (filter === "project" && (!activeProjectId || t.projectId !== activeProjectId)) return false;
    if (!q) return true;
    const title = String(t.title || t.threadId || "").toLowerCase();
    const proj = String(projectsById[t.projectId] || "").toLowerCase();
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
        placeholder: tr(`筛选 ${sorted.length} 个会话标题或项目…`, `Filter ${sorted.length} threads or projects…`),
        onChange: (e) => setQuery(e.target.value),
      })
    ),
    visible.length === 0
      ? h("div", { className: "t3p-empty" }, tr("暂无符合条件的会话。", "No matching threads."))
      : h(
          "div",
          { className: "t3p-thread-list" },
          visible.slice(0, 40).map((t) => {
            const [cls, label] = badgeOf(t);
            const proj = projectsById[t.projectId] || "";
            const cKey = typeof t3pCarrierKey === "function" ? t3pCarrierKey(t.driver || t.instanceId || t.providerInstanceId || t.provider, t.model) : "other";
            const age = t.updatedAt ? t3pFmtTime(Date.parse(t.updatedAt), tr) : "";
            return h(
              "button",
              {
                key: `${t.environmentId || "local"}:${t.threadId}`,
                type: "button",
                className: "t3p-thread-row",
                "data-t3p-carrier": cKey,
                onClick: () => {
                  try {
                    host.agent.open({ environmentId: t.environmentId, threadId: t.threadId });
                    closeModal();
                  } catch {}
                },
              },
              h("span", { className: "t3p-carrier-dot is-" + cKey, "aria-hidden": "true" }),
              h(
                "div",
                { className: "t3p-thread-info" },
                h("div", { className: "t3p-thread-title" }, t.title || t.threadId),
                h("div", { className: "t3p-thread-meta t3p-num" }, [proj, t.model || t.instanceId || t.providerInstanceId || "", age].filter(Boolean).join(" · ") || tr("本地会话", "Local thread"))
              ),
              h("span", { className: "t3p-pill " + cls }, label)
            );
          })
        )
  );
}

// Mounted ONLY when the System Radar tab is active AND modules.radar is enabled.
function T3PRadarTab({ host, modules, carrierPulse, rendererMode, notify, tr }) {
  const { React, h } = host;
  const rawProjects = host.agent && typeof host.agent.useProjects === "function" ? host.agent.useProjects({ allEnvironments: true }) : [];
  const [data, setData] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [err, setErr] = React.useState("");
  const [skillQuery, setSkillQuery] = React.useState("");
  const [dirtyOnly, setDirtyOnly] = React.useState(false);

  const roots = React.useMemo(
    () =>
      t3pNormalizeProjects(rawProjects)
        .map((p) => (p && typeof p.workspaceRoot === "string" ? p.workspaceRoot : ""))
        .filter(Boolean),
    [rawProjects]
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
  vialSensitivity,
  accentTone,
  resolvedTone,
  rimMode = "prism",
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
  const [modMenuOpen, setModMenuOpen] = React.useState(false);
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
    ["context", tr("上下文", "Context"), "flask", true],
    ["snippets", tr("指令", "Snippets"), "zap", Boolean(modules.snippets)],
    ["threads", tr("会话", "Threads"), "threads", Boolean(modules.threads)],
    ["radar", tr("雷达", "Radar"), "radar", Boolean(modules.radar)],
    ["settings", tr("设置", "Settings"), "gear", true],
  ];
  const visibleTabs = tabDefs.filter((x) => x[3]);

  React.useEffect(() => {
    if (!open) {
      setModMenuOpen(false);
      return;
    }
    const stillVisible = visibleTabs.some((t) => t[0] === activeTab);
    if (!stillVisible) setActiveTab("context");
  }, [open, activeTab, visibleTabs.length, setActiveTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (ev) => {
      if (ev.key === "Escape") {
        if (modMenuOpen) setModMenuOpen(false);
        else closeModal();
        return;
      }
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
  }, [open, modMenuOpen, visibleTabs, setActiveTab, closeModal, setDockWidth]);

  if (!open) return null;

  const isDock = dockMode !== "modal";
  const effTone = resolvedTone || accentTone || "cobalt";
  const moduleRows = [
    ["vial", tr("流体上下文瓶", "Context Vial")],
    ["rim", tr("输入框棱镜光边", "Composer Prism Rim")],
    ["guard", tr("上下文预警条", "Guard Banner")],
    ["caret", tr("丝滑惯性光标", "Smooth Caret")],
    ["feather", tr("墨水渐显吐字", "Ink Stream Feather")],
    ["focusGuard", tr("流式防抢焦点", "Focus Guard")],
    ["turnbar", tr("轮次导航条", "Turn Bar")],
    ["selbar", tr("划词浮条", "Selection Bar")],
    ["codefold", tr("长代码折叠", "Code Fold")],
    ["snippets", tr("快捷指令", "Snippets")],
    ["threads", tr("会话雷达", "Thread Radar")],
    ["radar", tr("系统体检", "System Radar")],
    ["effortSlider", tr("光感推理滑块", "Effort Slider")],
  ];

  const activeTabDef = visibleTabs.find((t) => t[0] === activeTab) || visibleTabs[0];
  const bodyEl = h(
    "div",
    { className: "t3p-modal-body" },
    activeTab === "context"
      ? h(T3PContextLabTab, { host, isDock, snap, vialSensitivity, accentTone, resolvedTone, carrierPulse, activeCarrier, telemetryMode, toggleTelemetryMode, onRendererMode, restoreDraft, toggleVaultPin, deleteDraft, saveDraftSnapshot, notify, tr })
      : activeTab === "snippets" && modules.snippets
      ? h(T3PSnippetsTab, { host, snap, customSnippets, saveCustomSnippets, triggerCompact, closeModal, notify, tr, isZh })
      : activeTab === "threads" && modules.threads
      ? h(T3PThreadsTab, { host, activeProjectId: snap.active?.projectId || null, closeModal, tr })
      : activeTab === "radar" && modules.radar
      ? h(T3PRadarTab, { host, modules, carrierPulse, rendererMode, notify, tr })
      : activeTab === "settings" && typeof renderSettings === "function"
      ? renderSettings({ inDock: true })
      : null
  );
  const modMenuEl = modMenuOpen
    ? h(
        "div",
        { className: "t3p-mod-menu", "data-t3p-mod-menu": "1" },
        moduleRows.map(([key, label]) =>
          h(
            "div",
            { key, className: "t3p-mod-row" },
            h("span", null, label),
            h("button", { type: "button", role: "switch", "aria-checked": modules[key] ? "true" : "false", "aria-label": label, className: "t3p-switch" + (modules[key] ? " on" : ""), "data-t3p-mod-toggle": key, onClick: () => toggleModule(key) })
          )
        )
      )
    : null;

  const panelEl = isDock
    ? h(
        "div",
        {
          className: "t3p-dock" + (peeking ? " is-peeking" : ""),
          style: { width: Math.min(dockWidth || 420, Math.max(320, (typeof window !== "undefined" ? window.innerWidth : 1020) - 20)) + "px" },
          "data-t3p-mode": "dock",
          "data-t3p-wide": "0",
          "data-t3p-rim-mode": rimMode || "prism",
          "data-t3p-tone": effTone,
        },
        h("div", {
          className: "t3p-dock-sash",
          "data-t3p-dock-resize": "1",
          title: tr("拖动调整抽屉宽度", "Drag to resize drawer"),
          onPointerDown: (ev) => {
            resizeRef.current = { active: true, startX: ev.clientX || 0, startW: dockWidth || 420 };
          },
        }),
        h(
          "div",
          { className: "t3p-dock-main" },
          h(
            "div",
            { className: "t3p-dock-head" },
            h("span", { className: "t3p-dock-title" }, activeTabDef ? activeTabDef[1] : tr("棱镜", "Prism")),
            h(
              "div",
              { className: "t3p-dock-acts" },
              h("span", { className: "t3p-kbd t3p-head-kbd" }, shortcutLabel),
              h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-dock-toggle": "1", "aria-label": tr("居中弹窗", "Center modal"), title: tr("切换为居中弹窗", "Switch to centered modal"), onClick: toggleDockMode }, h(T3PIcon, { h, name: "center", size: 15 })),
              h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-dock-peek": "1", "aria-label": tr("按住透视", "Hold to peek"), title: tr("按住透视预览背后聊天界面", "Hold to peek behind drawer"), onPointerDown: () => setPeeking(true), onPointerUp: () => setPeeking(false), onPointerLeave: () => setPeeking(false), onPointerCancel: () => setPeeking(false) }, h(T3PIcon, { h, name: "eye", size: 15 })),
              h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-mod-btn": "1", "aria-label": tr("模块开关", "Modules"), title: tr("模块开关", "Modules"), onClick: () => setModMenuOpen((v) => !v) }, h(T3PIcon, { h, name: "sliders", size: 15 })),
              h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-dock-close": "1", onClick: closeModal, "aria-label": tr("关闭", "Close"), title: tr("关闭 (Esc)", "Close (Esc)") }, h(T3PIcon, { h, name: "close", size: 15 }))
            )
          ),
          bodyEl
        ),
        h(
          "aside",
          { className: "t3p-dock-rail", role: "tablist", "aria-label": tr("棱镜导航", "Prism rail"), "data-t3p-dock-rail": "1" },
          h("div", { className: "t3p-rail-brand" }, h(T3PIcon, { h, name: "prism", size: 17 })),
          visibleTabs.map(([key, label, iconName]) =>
            h(
              "button",
              {
                key,
                type: "button",
                role: "tab",
                "aria-selected": activeTab === key ? "true" : "false",
                "aria-label": label,
                title: label,
                className: "t3p-rail-btn" + (activeTab === key ? " active" : ""),
                "data-t3p-tab": key,
                onClick: () => setActiveTab(key),
              },
              h(T3PIcon, { h, name: iconName, size: 17 })
            )
          )
        ),
        modMenuEl
      )
    : h(
        "div",
        {
          className: "t3p-modal" + (toolboxWide ? " is-wide" : ""),
          "data-t3p-mode": "modal",
          "data-t3p-wide": toolboxWide ? "1" : "0",
          "data-t3p-rim-mode": rimMode || "prism",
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
                  type: "button",
                  role: "tab",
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
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-mod-btn": "1", onClick: () => setModMenuOpen((v) => !v) }, h(T3PIcon, { h, name: "sliders", size: 12 }), tr("模块", "Mods")),
            h("button", { type: "button", className: "t3p-icon-btn t3p-close-btn", "data-t3p-modal-close": "1", onClick: closeModal, "aria-label": tr("关闭", "Close"), title: tr("关闭 (Esc)", "Close (Esc)") }, h(T3PIcon, { h, name: "close", size: 14 }))
          )
        ),
        modMenuEl,
        bodyEl
      );

  return h(
    "div",
    {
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

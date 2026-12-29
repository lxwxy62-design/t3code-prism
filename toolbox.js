// T3 Prism v0.2.0 — On-demand modular toolbox (zero DOM / zero polling when closed, MIT).

function T3PPrismIcon({ h, size = 16 }) {
  return h(
    "svg",
    {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "#0ea5e9",
      strokeWidth: 1.75,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    h("polygon", { points: "12 3 21 19 3 19" }),
    h("line", { x1: 12, y1: 3, x2: 12, y2: 19 }),
    h("line", { x1: 12, y1: 12, x2: 17.5, y2: 19 })
  );
}

function t3pFmtTime(ts, tr) {
  const num = Number(ts);
  if (!Number.isFinite(num) || num <= 0) return "—";
  const diffSec = Math.max(0, Math.floor((Date.now() - num) / 1000));
  if (diffSec < 60) return tr("刚刚", "just now");
  if (diffSec < 3600) return tr(`${Math.floor(diffSec / 60)} 分钟前`, `${Math.floor(diffSec / 60)}m ago`);
  if (diffSec < 86400) return tr(`${Math.floor(diffSec / 3600)} 小时前`, `${Math.floor(diffSec / 3600)}h ago`);
  return new Date(num).toISOString().slice(5, 10);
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

function T3PContextLabTab({ host, snap, vialSensitivity, restoreDraft, deleteDraft, saveDraftSnapshot, notify, tr }) {
  const { React, h } = host;
  const isDark = t3pIsDarkMode();
  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const history = snap.historyByThread[threadKey] || [];
  const modelLabel = state?.model || state?.driver || tr("当前会话", "Active thread");
  const compacting = Boolean(state?.compacting);
  const working = Boolean(state?.working);
  const [draftText, setDraftText] = React.useState("");
  const [hoveredSlice, setHoveredSlice] = React.useState(null);

  React.useEffect(() => {
    try {
      const txt = host.composer && host.composer.getText ? host.composer.getText() : "";
      setDraftText(typeof txt === "string" ? txt : "");
    } catch {
      setDraftText("");
    }
  }, [host, threadKey]);

  const metrics = React.useMemo(
    () => t3pComputeContextMetrics(state?.context || null, history, draftText),
    [state?.context, history, draftText]
  );

  const vaultEntries = Object.entries(snap.draftVault || {})
    .filter(([, v]) => v && typeof v.text === "string" && v.text.trim())
    .sort((a, b) => (Number(b[1].at) || 0) - (Number(a[1].at) || 0));

  const onBackupNow = () => {
    try {
      const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
      if (!cur.trim()) {
        notify(tr("当前输入框为空，无需备份", "Composer is empty — nothing to save"));
        return;
      }
      saveDraftSnapshot(threadKey, cur, modelLabel);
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

  return h(
    "div",
    { "data-t3p-tab-view": "context" },
    h(
      "div",
      { className: "t3p-ctx-hero" },
      h(
        "div",
        { className: "t3p-hero-vial-col" },
        h(T3PVialCanvas, {
          h,
          React,
          metrics,
          working,
          compacting,
          sensitivity: vialSensitivity,
          variant: "hero",
          isDark,
          stirSignal: 0,
          hoveredSlice,
          interactive: true,
        }),
        h("span", { className: "t3p-hero-hint" }, tr("点瓶身拨浪", "Click to ripple"))
      ),
      h(
        "div",
        { className: "t3p-ctx-main" },
        h(
          "div",
          { className: "t3p-ctx-title-row" },
          h("span", { className: "t3p-ctx-big t3p-num" }, sliceReadout ? sliceReadout.pct + "%" : metrics.hasData ? t3pFmtPct(metrics.pct) : "—"),
          h(
            "span",
            { className: "t3p-pill " + (compacting ? "warn" : metrics.tone === "danger" ? "danger" : metrics.tone === "warn" ? "warn" : metrics.hasData ? "ok" : "") },
            sliceReadout
              ? `${sliceTitles[hoveredSlice]} · ${t3pFmtTok(sliceReadout.tokens)}`
              : compacting
              ? tr("正在压缩", "Compacting")
              : working
              ? tr("运行中", "Working")
              : metrics.hasData
              ? modelLabel
              : tr("等待上下文上报", "Standby")
          )
        ),
        h(
          "div",
          { style: { fontSize: "12px", color: "var(--t3p-muted)", marginBottom: "10px" }, className: "t3p-num" },
          metrics.hasData
            ? `${t3pFmtTok(metrics.usedTokens)} / ${t3pFmtTok(metrics.maxTokens)} tokens` +
                (metrics.compactAt ? tr(` · 压缩线 ${t3pFmtTok(metrics.compactAt)}`, ` · compacts at ${t3pFmtTok(metrics.compactAt)}`) : "") +
                (metrics.draftEstTokens > 0 ? tr(` · 草稿 +${metrics.draftEstTokens}`, ` · draft +${metrics.draftEstTokens}`) : "")
            : tr("发送首条消息后自动显示流体水位与三层构成。", "Liquid level and stratified layers appear after the first response.")
        ),
        h(T3PSegBar, { h, metrics, compacting, hoveredSlice, onHoverSlice: setHoveredSlice }),
        h(
          "div",
          { className: "t3p-legend t3p-num", style: { marginTop: "8px", marginBottom: 0 }, onMouseLeave: () => setHoveredSlice(null) },
          [
            ["uncached", "#0ea5e9", tr(`未缓存 ${t3pFmtTok(metrics.slices.uncached.tokens)}`, `Uncached ${t3pFmtTok(metrics.slices.uncached.tokens)}`)],
            ["cached", "#10b981", tr(`缓存 ${t3pFmtTok(metrics.slices.cached.tokens)}`, `Cached ${t3pFmtTok(metrics.slices.cached.tokens)}`)],
            ["output", "#8b5cf6", tr(`输出 ${t3pFmtTok(metrics.slices.output.tokens)}`, `Output ${t3pFmtTok(metrics.slices.output.tokens)}`)],
          ].map(([key, color, label]) =>
            h(
              "span",
              {
                key,
                className: "t3p-legend-item" + (hoveredSlice === key ? " is-active" : ""),
                onMouseEnter: () => setHoveredSlice(key),
                "data-t3p-slice": key,
              },
              h("span", { className: "t3p-swatch", style: { background: color } }),
              label
            )
          ),
          metrics.draftFill !== null && metrics.draftFill > metrics.fill + 0.008
            ? h("span", { className: "t3p-legend-item" }, h("span", { className: "t3p-swatch-dash" }), tr("虚线为草稿水位", "Dashed: draft"))
            : null
        )
      )
    ),
    h(
      "div",
      { className: "t3p-metrics-grid", onMouseLeave: () => setHoveredSlice(null) },
      h(
        "div",
        { className: "t3p-stat-card" + (hoveredSlice === "uncached" ? " is-lit" : ""), onMouseEnter: () => setHoveredSlice("uncached") },
        h("div", { className: "t3p-stat-label" }, tr("输入 Token", "Input")),
        h("div", { className: "t3p-stat-val t3p-num" }, t3pFmtTok(metrics.inputTokens))
      ),
      h(
        "div",
        { className: "t3p-stat-card" + (hoveredSlice === "cached" ? " is-lit" : ""), onMouseEnter: () => setHoveredSlice("cached") },
        h("div", { className: "t3p-stat-label" }, tr("缓存命中", "Cache hit")),
        h("div", { className: "t3p-stat-val t3p-num" }, metrics.cacheHitPct !== null ? metrics.cacheHitPct + "%" : "—")
      ),
      h(
        "div",
        { className: "t3p-stat-card" + (hoveredSlice === "output" ? " is-lit" : ""), onMouseEnter: () => setHoveredSlice("output") },
        h("div", { className: "t3p-stat-label" }, tr("输出 Token", "Output")),
        h("div", { className: "t3p-stat-val t3p-num" }, t3pFmtTok(metrics.outputTokens))
      ),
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
        h("div", { className: "t3p-stat-val t3p-num" }, metrics.estTurnsLeft !== null ? tr(`约 ${metrics.estTurnsLeft} 轮`, `~${metrics.estTurnsLeft}`) : "—")
      )
    ),
    h(
      "div",
      { className: "t3p-sec-title" },
      h("span", null, tr("本会话上下文曲线", "Session context trend")),
      h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 400 }, className: "t3p-num" }, tr(`${history.length} 个采样`, `${history.length} samples`))
    ),
    h(T3PSparkline, { h, points: history, maxTokens: metrics.maxTokens, compactAt: metrics.compactAt, tone: compacting ? "compacting" : metrics.tone, height: 68, width: 656, showAxis: true }),
    h(
      "div",
      { className: "t3p-sec-title" },
      h("span", null, tr(`草稿保险库（${vaultEntries.length}）`, `Draft vault (${vaultEntries.length})`)),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onBackupNow }, tr("备份", "Backup"))
    ),
    vaultEntries.length === 0
      ? h("div", { className: "t3p-empty" }, tr("切换会话或执行一键压缩前会自动备份非空草稿。", "Non-empty drafts are backed up automatically on thread switch or compact."))
      : h(
          "div",
          { className: "t3p-vault-list" },
          vaultEntries.map(([key, item]) =>
            h(
              "div",
              { key, className: "t3p-vault-item" },
              h(
                "div",
                { className: "t3p-vault-text" },
                h("div", { className: "t3p-vault-preview" }, item.text.replace(/\s+/g, " ").trim()),
                h(
                  "div",
                  { className: "t3p-vault-meta t3p-num" },
                  `${item.model || tr("会话", "Thread")} · ${item.text.length} ${tr("字", "chars")} · ${t3pFmtTime(item.at, tr)}`
                )
              ),
              h(
                "div",
                { style: { display: "inline-flex", gap: "4px", flexShrink: 0 } },
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: () => restoreDraft(item.text) }, tr("恢复", "Restore")),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => t3pCopyText(item.text, notify, tr("已复制草稿", "Draft copied"), tr("复制失败", "Copy failed")) }, tr("复制", "Copy")),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-danger", onClick: () => deleteDraft(key) }, tr("删除", "Delete"))
              )
            )
          )
        )
  );
}

function T3PSnippetsTab({ host, snap, customSnippets, saveCustomSnippets, closeModal, notify, tr, isZh }) {
  const { React, h } = host;
  const [query, setQuery] = React.useState("");
  const [cat, setCat] = React.useState("all");
  const [editing, setEditing] = React.useState(null);
  const [ioMode, setIoMode] = React.useState(null); // null | "import" | "export"
  const [ioText, setIoText] = React.useState("");

  const state = snap.active;
  const threadKey = state?.threadKey || "__global__";
  const metrics = t3pComputeContextMetrics(state?.context || null, snap.historyByThread[threadKey] || [], "");
  const modelLabel = state?.model || state?.driver || tr("当前模型", "current model");

  const allItems = React.useMemo(() => {
    const builtins = T3P_DEFAULT_SNIPPETS.map((s) => ({
      id: "builtin:" + s.id,
      category: s.category,
      title: isZh ? s.titleZh : s.titleEn,
      desc: t3pInterpolateSnippet(isZh ? s.descZh : s.descEn, { ...metrics, model: modelLabel }),
      body: isZh ? s.bodyZh : s.bodyEn,
      replaceAll: Boolean(s.replaceAll),
      builtin: true,
    }));
    const customs = (Array.isArray(customSnippets) ? customSnippets : []).map((s) => ({
      id: s.id,
      category: s.category || "custom",
      title: String(s.title || ""),
      desc: String(s.desc || s.body || "").slice(0, 72),
      body: String(s.body || ""),
      replaceAll: false,
      builtin: false,
    }));
    return [...customs, ...builtins];
  }, [customSnippets, isZh, metrics, modelLabel]);

  const cats = [
    ["all", tr("全部", "All")],
    ["context", tr("上下文", "Context")],
    ["debug", tr("排障", "Debug")],
    ["review", tr("审阅", "Review")],
    ["verify", tr("验收", "Verify")],
    ["workflow", tr("流程", "Flow")],
    ["custom", tr("自定", "Custom")],
  ];

  const q = query.trim().toLowerCase();
  const visible = allItems.filter((item) => {
    if (cat !== "all" && item.category !== cat) return false;
    if (!q) return true;
    return item.title.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.body.toLowerCase().includes(q);
  });

  const onInsert = (item) => {
    const text = t3pInterpolateSnippet(item.body, { ...metrics, model: modelLabel });
    try {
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
        type: "search",
        className: "t3p-input t3p-search",
        value: query,
        placeholder: tr("搜索指令或关键字…", "Search snippets…"),
        onChange: (e) => setQuery(e.target.value),
      }),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => { setIoText(""); setIoMode(ioMode === "import" ? null : "import"); }, "data-t3p-snip-import": "1" }, tr("导入", "Import")),
      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onOpenExport, "data-t3p-snip-export": "1" }, tr("导出", "Export")),
      h(
        "button",
        {
          type: "button",
          className: "t3p-btn t3p-btn-primary",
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
      { className: "t3p-chips", style: { marginBottom: "10px" } },
      cats.map(([key, label]) =>
        h("button", { key, type: "button", className: "t3p-chip" + (cat === key ? " active" : ""), onClick: () => setCat(key) }, label)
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
          visible.map((item) =>
            h(
              "div",
              { key: item.id, className: "t3p-snip-card" },
              h(
                "div",
                { className: "t3p-snip-head" },
                h("span", { className: "t3p-snip-title" }, item.title),
                h("span", { className: "t3p-pill" }, item.builtin ? tr("内置", "Built-in") : tr("自定", "Custom"))
              ),
              h("div", { className: "t3p-snip-desc" }, item.desc),
              h(
                "div",
                { style: { display: "flex", gap: "6px", marginTop: "auto", paddingTop: "4px" } },
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", onClick: () => onInsert(item) }, tr("插入", "Insert")),
                !item.builtin ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => setEditing({ ...item }) }, tr("编辑", "Edit")) : null,
                !item.builtin ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-danger", onClick: () => onDeleteCustom(item.id) }, tr("删除", "Delete")) : null
              )
            )
          )
        )
  );
}

// Mounted ONLY when the Threads tab is active AND modules.threads is enabled.
function T3PThreadsTab({ host, closeModal, tr }) {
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

  const sorted = React.useMemo(() => {
    const list = t3pNormalizeThreads(rawThreads).filter((t) => t && !t.archived && t.threadId);
    const rank = (t) => {
      if (t.awaiting || t.hasPendingUserInput || t.pendingRequestCount > 0 || t.status === "waiting") return 0;
      if (t.status === "failed" || t.error) return 1;
      if (t.status === "running" || t.status === "starting" || t.status === "preparing" || t.working) return 2;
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

  const pendingCount = sorted.filter(
    (t) => t.awaiting || t.hasPendingUserInput || t.pendingRequestCount > 0 || t.status === "waiting" || t.status === "failed" || t.error
  ).length;

  const q = query.trim().toLowerCase();
  const visible = sorted.filter((t) => {
    const needs = t.awaiting || t.hasPendingUserInput || t.pendingRequestCount > 0 || t.status === "waiting" || t.status === "failed" || t.error;
    const running = t.status === "running" || t.status === "starting" || t.status === "preparing" || t.working;
    if (filter === "attention" && !needs) return false;
    if (filter === "running" && !running) return false;
    if (!q) return true;
    const title = String(t.title || t.threadId || "").toLowerCase();
    const proj = String(projectsById[t.projectId] || "").toLowerCase();
    return title.includes(q) || proj.includes(q);
  });

  const badgeOf = (t) => {
    if (t.awaiting || t.hasPendingUserInput || t.pendingRequestCount > 0 || t.status === "waiting") return ["warn", tr("待处理", "Pending")];
    if (t.status === "failed" || t.error) return ["danger", tr("报错", "Error")];
    if (t.status === "running" || t.status === "starting" || t.status === "preparing" || t.working) return ["ok", tr("运行中", "Running")];
    return ["", tr("空闲", "Idle")];
  };

  return h(
    "div",
    { "data-t3p-tab-view": "threads" },
    h(
      "div",
      { className: "t3p-bar" },
      h("input", {
        type: "search",
        className: "t3p-input t3p-search",
        value: query,
        placeholder: tr("筛选会话标题或项目…", "Filter threads or projects…"),
        onChange: (e) => setQuery(e.target.value),
      }),
      h(
        "div",
        { className: "t3p-chips" },
        [
          ["all", tr(`全部 ${sorted.length}`, `All ${sorted.length}`)],
          ["attention", pendingCount > 0 ? tr(`待处理 ${pendingCount}`, `Pending ${pendingCount}`) : tr("待处理", "Pending")],
          ["running", tr("运行中", "Running")],
        ].map(([key, label]) =>
          h("button", { key, type: "button", className: "t3p-chip t3p-num" + (filter === key ? " active" : ""), onClick: () => setFilter(key) }, label)
        )
      )
    ),
    visible.length === 0
      ? h("div", { className: "t3p-empty" }, tr("暂无符合条件的会话。", "No matching threads."))
      : h(
          "div",
          { className: "t3p-thread-list" },
          visible.slice(0, 40).map((t) => {
            const [cls, label] = badgeOf(t);
            const proj = projectsById[t.projectId] || "";
            return h(
              "button",
              {
                key: `${t.environmentId || "local"}:${t.threadId}`,
                type: "button",
                className: "t3p-thread-row",
                onClick: () => {
                  try {
                    host.agent.open({ environmentId: t.environmentId, threadId: t.threadId });
                    closeModal();
                  } catch {}
                },
              },
              h(
                "div",
                { className: "t3p-thread-info" },
                h("div", { className: "t3p-thread-title" }, t.title || t.threadId),
                h("div", { className: "t3p-thread-meta" }, [proj, t.model || t.providerInstanceId || ""].filter(Boolean).join(" · ") || tr("本地会话", "Local thread"))
              ),
              h("span", { className: "t3p-pill " + cls }, label)
            );
          })
        )
  );
}

// Mounted ONLY when the System Radar tab is active AND modules.radar is enabled.
function T3PRadarTab({ host, notify, tr }) {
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

  return h(
    "div",
    { "data-t3p-tab-view": "radar" },
    h(
      "div",
      { className: "t3p-bar", style: { justifyContent: "space-between" } },
      h(
        "span",
        { style: { fontSize: "11.5px", color: "var(--t3p-muted)" } },
        data?.checkedAt
          ? tr(`仅打开时按需体检 · ${data.checkedAt.slice(11, 19)} UTC`, `On-demand scan · ${data.checkedAt.slice(11, 19)} UTC`)
          : tr("仅打开时按需只读体检，不暴露密钥或参数。", "On-demand read-only scan; zero secrets or args exposed.")
      ),
      h(
        "div",
        { style: { display: "inline-flex", gap: "6px" } },
        data ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: onCopyReport, "data-t3p-radar-copy": "1" }, tr("复制报告", "Copy")) : null,
        h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: loading, onClick: loadSnapshot }, loading ? tr("扫描中", "Scanning") : tr("刷新", "Refresh"))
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
              tr("仅看未提交", "Dirty only")
            )
          ),
          visibleRepos.length === 0
            ? h("div", { className: "t3p-empty", style: { padding: "10px" } }, dirtyOnly ? tr("全部仓库均干净。", "All repositories are clean.") : tr("暂未发现本地 Git 仓库。", "No local Git repositories detected."))
            : visibleRepos.map((r) =>
                h(
                  "div",
                  { key: r.root, className: "t3p-repo-row", "data-t3p-repo": r.name },
                  h(
                    "div",
                    { className: "t3p-repo-main" },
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
              style: { width: "160px", height: "24px", padding: "2px 8px", fontSize: "11px" },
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

function T3PPrismToolbox({
  host,
  open,
  activeTab,
  setActiveTab,
  closeModal,
  modules,
  toggleModule,
  vialSensitivity,
  toolboxWide,
  toggleWide,
  snap,
  customSnippets,
  saveCustomSnippets,
  saveDraftSnapshot,
  restoreDraft,
  deleteDraft,
  notify,
  tr,
  isZh,
  shortcutLabel,
}) {
  const { React, h } = host;
  const [modMenuOpen, setModMenuOpen] = React.useState(false);

  const tabDefs = [
    ["context", tr("上下文", "Context"), true],
    ["snippets", tr("指令", "Snippets"), Boolean(modules.snippets)],
    ["threads", tr("会话", "Threads"), Boolean(modules.threads)],
    ["radar", tr("雷达", "Radar"), Boolean(modules.radar)],
  ];
  const visibleTabs = tabDefs.filter((x) => x[2]);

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
      if (num >= 1 && num <= visibleTabs.length) {
        setActiveTab(visibleTabs[num - 1][0]);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, modMenuOpen, visibleTabs, setActiveTab, closeModal]);

  if (!open) return null;

  const moduleRows = [
    ["vial", tr("流体上下文瓶", "Context Vial")],
    ["guard", tr("上下文预警条", "Guard Banner")],
    ["snippets", tr("快捷指令", "Snippets")],
    ["threads", tr("会话雷达", "Thread Radar")],
    ["radar", tr("系统体检", "System Radar")],
  ];

  return h(
    "div",
    {
      className: "t3p-backdrop",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": tr("T3 棱镜工具箱", "T3 Prism Toolbox"),
      "data-t3p-toolbox": "1",
      onClick: (ev) => {
        if (ev.target === ev.currentTarget) closeModal();
      },
    },
    h(
      "div",
      { className: "t3p-modal" + (toolboxWide ? " is-wide" : ""), "data-t3p-wide": toolboxWide ? "1" : "0" },
      h(
        "div",
        { className: "t3p-modal-head" },
        h("div", { className: "t3p-brand" }, h(T3PPrismIcon, { h, size: 17 }), h("span", null, tr("棱镜工具箱", "T3 Prism"))),
        h(
          "div",
          { className: "t3p-tabs", role: "tablist" },
          visibleTabs.map(([key, label], idx) =>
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
              label,
              h("span", { style: { fontSize: "10px", opacity: 0.45 } }, String(idx + 1))
            )
          )
        ),
        h(
          "div",
          { className: "t3p-head-right" },
          h(
            "button",
            {
              type: "button",
              className: "t3p-btn t3p-btn-sm",
              "data-t3p-wide-btn": "1",
              onClick: toggleWide,
            },
            toolboxWide ? tr("紧凑", "Compact") : tr("宽幅", "Wide")
          ),
          h(
            "button",
            {
              type: "button",
              className: "t3p-btn t3p-btn-sm",
              "data-t3p-mod-btn": "1",
              onClick: () => setModMenuOpen((v) => !v),
            },
            tr("模块", "Modules")
          ),
          h(
            "button",
            { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", onClick: closeModal, "aria-label": tr("关闭", "Close") },
            "✕"
          )
        )
      ),
      modMenuOpen
        ? h(
            "div",
            { className: "t3p-mod-menu", "data-t3p-mod-menu": "1" },
            moduleRows.map(([key, label]) =>
              h(
                "div",
                { key, className: "t3p-mod-row" },
                h("span", null, label),
                h("button", {
                  type: "button",
                  role: "switch",
                  "aria-checked": modules[key] ? "true" : "false",
                  "aria-label": label,
                  className: "t3p-switch" + (modules[key] ? " on" : ""),
                  "data-t3p-mod-toggle": key,
                  onClick: () => toggleModule(key),
                })
              )
            )
          )
        : null,
      h(
        "div",
        { className: "t3p-modal-body" },
        activeTab === "context"
          ? h(T3PContextLabTab, { host, snap, vialSensitivity, restoreDraft, deleteDraft, saveDraftSnapshot, notify, tr })
          : activeTab === "snippets" && modules.snippets
          ? h(T3PSnippetsTab, { host, snap, customSnippets, saveCustomSnippets, closeModal, notify, tr, isZh })
          : activeTab === "threads" && modules.threads
          ? h(T3PThreadsTab, { host, closeModal, tr })
          : activeTab === "radar" && modules.radar
          ? h(T3PRadarTab, { host, notify, tr })
          : null
      ),
      h(
        "div",
        { className: "t3p-modal-foot" },
        h("span", null, tr("按需挂载 · 关闭模块即零占用 · 与额度面板完全独立", "On-demand modules · zero idle cost · independent of quota panels")),
        h("span", { style: { display: "inline-flex", alignItems: "center", gap: "6px" } }, h("span", { className: "t3p-kbd" }, shortcutLabel), h("span", { className: "t3p-kbd" }, "Esc"))
      )
    )
  );
}

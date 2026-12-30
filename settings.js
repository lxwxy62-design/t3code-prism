// T3 Prism v0.14.0 — Unified Searchable Settings View (shared by Prism Dock Settings tab & host.settings).
// Loaded in strict mode after effort.js and before web.js. Zero external dependencies.

function T3PSettingsView(ctx) {
  const { host, inDock, useStore, state, makeTr, shortcutLabel, defaults, actions } = ctx;
  const { React, h } = host;
  const { DEFAULT_CFG, DEFAULT_METRICS, DEFAULT_MODULES, SCENE_PRESETS } = defaults;
  const {
    sameList,
    showToast,
    openToolbox,
    toggleModule,
    setRendererMode,
    setVialStyle,
    setAccentTone,
    setRimMode,
    setRimIntensity,
    setPrismBorders,
    setVialSensitivity,
    setToolbarTelemetry,
    setToolbarMetrics,
    setTelemetryMode,
    setSpeedCardEnabled,
    setPopCardMode,
    setShowQuotaRow,
    setHiddenQuotaGroups,
    setGuardThreshold,
    setAutoCompact,
    setDockMode,
    setShowQuickSnipBtn,
    setDraftBadge,
    setLowQuotaRimBreath,
    setDraftAutoSave,
    setPopoverSections,
    applyScenePreset,
    exportConfigJson,
    importConfigJson,
    resetAllConfig,
  } = actions;

  const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
  const tr = React.useMemo(() => makeTr(lang), [lang]);
  const snap = useStore();
  const [pingInfo, setPingInfo] = React.useState(null);
  const [cfgMode, setCfgMode] = React.useState(null); // null | "import" | "export"
  const [cfgText, setCfgText] = React.useState("");
  const [modsOpen, setModsOpen] = React.useState(false);
  const [setQuery, setSetQuery] = React.useState("");
  const [modOnly, setModOnly] = React.useState(false);
  const [focusGroup, setFocusGroup] = React.useState(null);

  React.useEffect(() => {
    if (snap.settingsFocus !== "telemetry") return undefined;
    state.settingsFocus = null;
    setFocusGroup("telemetry");
    const raf = window.requestAnimationFrame(() => {
      try {
        const el = document.querySelector('[data-t3p-set-group="telemetry"]');
        el?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      } catch {}
    });
    const tid = window.setTimeout(() => setFocusGroup(null), 1250);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(tid);
    };
  }, [snap.settingsFocus]);

  React.useEffect(() => {
    let alive = true;
    host.server?.call?.("ping", {}).then(
      (res) => { if (alive) setPingInfo(res); },
      () => { if (alive) setPingInfo({ ok: false }); }
    );
    return () => { alive = false; };
  }, []);

  const isDark = t3pUseDarkMode(React);
  const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
  const previewMetrics = React.useMemo(
    () =>
      t3pComputeContextMetrics(
        { usedTokens: 124000, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 112000, cachedInputTokens: 76000, outputTokens: 12000 },
        [],
        ""
      ),
    []
  );

  const enabledCount = Object.values(snap.modules || {}).filter(Boolean).length;
  const totalModCount = Object.keys(DEFAULT_MODULES).length;
  const isModMap = {
    vialStyle: snap.vialStyle !== DEFAULT_CFG.vialStyle,
    accentTone: snap.accentTone !== DEFAULT_CFG.accentTone,
    rimMode: snap.rimMode !== DEFAULT_CFG.rimMode,
    rimIntensity: snap.rimIntensity !== DEFAULT_CFG.rimIntensity,
    prismBorders: snap.prismBorders !== DEFAULT_CFG.prismBorders,
    vialSensitivity: snap.vialSensitivity !== DEFAULT_CFG.vialSensitivity,
    toolbarTelemetry: snap.toolbarTelemetry !== DEFAULT_CFG.toolbarTelemetry,
    toolbarMetrics: !sameList(snap.toolbarMetrics, DEFAULT_METRICS),
    telemetryMode: snap.telemetryMode !== DEFAULT_CFG.telemetryMode,
    speedCardEnabled: snap.speedCardEnabled !== DEFAULT_CFG.speedCardEnabled,
    popCardMode: snap.popCardMode !== DEFAULT_CFG.popCardMode,
    showQuotaRow: snap.showQuotaRow !== DEFAULT_CFG.showQuotaRow,
    hiddenQuotaGroups: Array.isArray(snap.hiddenQuotaGroups) && snap.hiddenQuotaGroups.length > 0,
    guardThreshold: snap.guardThreshold !== DEFAULT_CFG.guardThreshold,
    autoCompact: snap.autoCompact !== DEFAULT_CFG.autoCompact,
    dockMode: snap.dockMode !== DEFAULT_CFG.dockMode,
    showQuickSnipBtn: snap.showQuickSnipBtn !== DEFAULT_CFG.showQuickSnipBtn,
    draftBadge: snap.draftBadge !== DEFAULT_CFG.draftBadge,
    lowQuotaRimBreath: snap.lowQuotaRimBreath !== DEFAULT_CFG.lowQuotaRimBreath,
    draftAutoSave: snap.draftAutoSave !== DEFAULT_CFG.draftAutoSave,
  };
  const modifiedCount = Object.values(isModMap).filter(Boolean).length;
  const activePreset = Object.keys(SCENE_PRESETS).find((id) => {
    const sp = SCENE_PRESETS[id];
    return (
      snap.rimIntensity === sp.rimIntensity &&
      snap.rimMode === sp.rimMode &&
      snap.vialSensitivity === sp.vialSensitivity &&
      snap.prismBorders === sp.prismBorders &&
      snap.toolbarTelemetry === sp.toolbarTelemetry
    );
  }) || "";

  const resetFns = {
    vialStyle: () => setVialStyle("tube"),
    accentTone: () => setAccentTone("auto"),
    rimMode: () => setRimMode("prism"),
    rimIntensity: () => setRimIntensity("standard"),
    prismBorders: () => setPrismBorders(true),
    vialSensitivity: () => setVialSensitivity("normal"),
    toolbarTelemetry: () => setToolbarTelemetry(true),
    toolbarMetrics: () => setToolbarMetrics([...DEFAULT_METRICS]),
    telemetryMode: () => setTelemetryMode("avg"),
    speedCardEnabled: () => setSpeedCardEnabled(false),
    popCardMode: () => setPopCardMode("vial"),
    showQuotaRow: () => setShowQuotaRow(true),
    hiddenQuotaGroups: () => setHiddenQuotaGroups([]),
    guardThreshold: () => setGuardThreshold("85"),
    autoCompact: () => setAutoCompact(true),
    dockMode: () => setDockMode("dock"),
    showQuickSnipBtn: () => setShowQuickSnipBtn(false),
    draftBadge: () => setDraftBadge(true),
    lowQuotaRimBreath: () => setLowQuotaRimBreath(false),
    draftAutoSave: () => setDraftAutoSave(true),
  };

  const q = setQuery.trim().toLowerCase();
  const rowMatch = (key, title, desc, kw = "") => {
    if (modOnly && !isModMap[key]) return false;
    if (!q) return true;
    return `${key} ${title} ${desc} ${kw}`.toLowerCase().includes(q);
  };

  const resetDot = (key) =>
    isModMap[key]
      ? h(
          "button",
          {
            type: "button",
            className: "t3p-reset-dot",
            "data-t3p-reset-key": key,
            title: tr("还原默认", "Reset default"),
            "aria-label": tr("还原默认", "Reset default"),
            onClick: (ev) => { ev.stopPropagation(); resetFns[key]?.(); },
          },
          "↺"
        )
      : null;

  const makeRow = (key, title, desc, control, kw = "", stacked = false) => {
    if (!rowMatch(key, title, desc, kw)) return null;
    return h(
      "div",
      { key, className: "t3p-set-row" + (stacked ? " is-stacked" : ""), "data-t3p-set-row": key },
      h(
        "div",
        { className: "t3p-set-meta" },
        h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, title), resetDot(key)),
        desc ? h("div", { className: "t3p-set-desc" }, desc) : null
      ),
      control
    );
  };

  const opticalMods = [
    ["vial", tr("流体上下文瓶", "Context Vial"), tr("底栏无框细水杯 + 双栏 WebGL2 宝石玻璃试管与测速", "Frameless mini cup & WebGL2 jewel-glass TTFT/TPS console")],
    ["rim", tr("输入框棱镜光边", "Composer Prism Rim"), tr("炫彩/银玻双态折射光边（仅环绕输入区，空闲停帧）", "Prism / silver-glass rim around composer; sleeps when idle")],
    ["guard", tr("上下文预警条", "Guard Banner"), tr("上下文达到自定义阈值或逼近压缩线时弹出提醒条", "Native banner above composer at custom threshold")],
    ["caret", tr("丝滑惯性光标", "Smooth Caret"), tr("输入区阻尼平滑滑行光学光标，静止自动隐身", "Spring-damped optical typing caret; fades when idle")],
    ["feather", tr("墨水渐显吐字", "Ink Stream Feather"), tr("基于原生 CSS.highlights 零节点 5 阶柔和浮现", "Zero-node 5-step CSS.highlights fade-in while streaming")],
    ["focusGuard", tr("流式防抢焦点", "Focus Guard"), tr("流式吐字不夺焦点，并防抖自动留存未发长草稿", "Prevents focus drop during streaming & auto-persists drafts")],
    ["effortSlider", tr("星光推理滑块", "Effort Slider"), tr("按引擎统一配色的星光能量滑轨，关闭后恢复原控件", "Carrier-matched starlight energy rail. Turn off to restore default.")],
  ];

  const workflowMods = [
    ["turnbar", tr("轮次导航条", "Turn Bar"), tr("长对话右侧极细刻度轨，悬停预览、点击秒跳", "Right-edge turn ticks with hover preview & instant jump")],
    ["selbar", tr("划词浮条", "Selection Bar"), tr("划选消息自动浮出「追问 / 存条 / 复制」", "Floating Ask / Save / Copy pill on message selection")],
    ["codefold", tr("长代码折叠", "Code Fold"), tr("≥18 行代码块自动加吸顶计数与一键折叠/复制", "Sticky line count, Fold & Copy strip on >=18-line blocks")],
    ["snippets", tr("快捷指令", "Quick Snippets"), tr("多 Agent 派单卡、软预算标签与 JSON 导入导出", "Multi-agent templates, budget pills & JSON import/export")],
    ["threads", tr("会话雷达", "Thread Radar"), tr("顶部 3 枚态势摘要胶囊 + 载体色点筛选", "3 live summary pills & carrier color dots")],
    ["radar", tr("系统体检", "System Radar"), tr("运行态自检条 + 只读 Skills/Workflows/MCP/Git", "Runtime self-check strip & read-only workspace scan")],
  ];

  const secNames = {
    speed: tr("速率与缓存", "Speed & Cache"),
    spectrum: tr("上下文光谱", "Context Spectrum"),
    trend: tr("趋势曲线", "Trend Chart"),
  };

  const toneLabels = {
    auto: tr("随引擎", "Auto"),
    cobalt: tr("深海蓝", "Sapphire"),
    amber: tr("克劳德橙", "Claude Orange"),
    platinum: tr("翡翠绿", "Emerald"),
    iris: tr("星云紫晶", "Gemini Violet"),
    indigo: tr("星靛", "Indigo"),
    mono: tr("铂银石墨", "Mono"),
  };

  const toneShortLabels = {
    auto: tr("随引擎", "Auto"),
    cobalt: tr("深海", "Blue"),
    amber: tr("暖橙", "Orange"),
    platinum: tr("翡翠", "Green"),
    iris: tr("紫晶", "Violet"),
    indigo: tr("星靛", "Indigo"),
    mono: tr("石墨", "Mono"),
  };

  const styleLabels = {
    tube: tr("水杯", "Vial"),
    capsule: tr("液囊", "Capsule"),
    ring: tr("微环", "Ring"),
  };

  const metricDefs = [
    ["speed", tr("速率", "TPS")],
    ["ttft", tr("首字", "TTFT")],
    ["cache", tr("缓存", "Cache")],
    ["rem", tr("剩余", "Left")],
    ["tokens", tr("Token", "Tokens")],
    ["context", tr("占比", "Pct")],
  ];

  const rawPoolGroups =
    typeof t3pNormalizeLimitGroups === "function"
      ? t3pNormalizeLimitGroups(snap.hostLimits, snap.carrierPulse, Date.now())
      : [];
  const poolOptions = rawPoolGroups.length
    ? rawPoolGroups.map((g) => ({
        key: String(g.poolKey || g.tabLabel || g.id || "").toLowerCase(),
        label: g.tabLabel || g.title,
      }))
    : [
        { key: "gemini", label: "Gemini" },
        { key: "claude", label: "Claude" },
        { key: "codex", label: "Codex" },
        { key: "dsh", label: "DSH" },
      ];

  const toggleQuotaPool = (poolKey) => {
    const cur = new Set(snap.hiddenQuotaGroups || []);
    if (cur.has(poolKey)) {
      cur.delete(poolKey);
    } else {
      const visibleCount = poolOptions.filter((opt) => !cur.has(opt.key)).length;
      if (visibleCount <= 1) {
        showToast(
          tr(
            "至少保留 1 个池子，全部隐藏请关闭上方总开关",
            "Keep at least 1 pool visible — turn off the toggle above to hide all"
          )
        );
        return;
      }
      cur.add(poolKey);
    }
    setHiddenQuotaGroups([...cur]);
  };

  const toneOrder = ["auto", "cobalt", "amber", "platinum", "iris", "indigo", "mono"];
  const activeToneText =
    snap.accentTone === "auto"
      ? `${toneLabels.auto} · ${toneLabels[resolvedTone] || toneLabels.cobalt}`
      : toneLabels[snap.accentTone] || toneLabels.cobalt;

  const moveSection = (idx, dir) => {
    const list = [...snap.popoverSections];
    const tgt = idx + dir;
    if (tgt < 0 || tgt >= list.length) return;
    [list[idx], list[tgt]] = [list[tgt], list[idx]];
    setPopoverSections(list);
  };

  const toggleSection = (idx) => {
    const list = snap.popoverSections.map((s, i) => (i === idx ? { ...s, visible: !s.visible } : s));
    setPopoverSections(list);
  };

  const toggleMetricPill = (id) => {
    const cur = new Set(snap.toolbarMetrics);
    if (cur.has(id)) {
      if (cur.size <= 1) {
        showToast(tr("至少保留 1 项底栏指标", "Keep at least 1 metric visible"));
        return;
      }
      cur.delete(id);
    } else {
      cur.add(id);
    }
    setToolbarMetrics([...cur]);
  };

  const g1Rows = [
    makeRow(
      "vialStyle",
      tr("工具栏入口样式", "Trigger style"),
      tr("透明水杯、流光液囊或极简圆环，轻盈无边框", "Frameless crystal cup, capsule, or micro-ring"),
      h("div", { className: "t3p-seg" }, [["tube", styleLabels.tube], ["capsule", styleLabels.capsule], ["ring", styleLabels.ring]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialStyle === val ? " active" : ""), "data-t3p-set-style": val, onClick: () => setVialStyle(val) }, label)
      )),
      "style cup tube capsule ring 水杯 液囊 圆环"
    ),
    rowMatch("accentTone", tr("光学液色", "Optical tone"), tr("「随引擎」自动统一配色：DeepSeek 蓝 / Claude 橙 / Codex 绿 / Gemini 紫", "Auto matches DeepSeek Blue, Claude Orange, Codex Green & Gemini Violet"), "tone color accent 颜色 随引擎 深海 暖橙 翡翠 紫晶")
      ? h(
          "div",
          { key: "accentTone", className: "t3p-set-row is-stacked", "data-t3p-set-row": "accentTone" },
          h(
            "div",
            { className: "t3p-orb-hd", style: { width: "100%" } },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("光学液色", "Optical tone")), resetDot("accentTone")), h("div", { className: "t3p-set-desc" }, tr("「随引擎」自动统一配色：DeepSeek 蓝 / Claude 橙 / Codex 绿 / Gemini 紫", "Auto matches DeepSeek Blue, Claude Orange, Codex Green & Gemini Violet"))),
            h("span", { className: "t3p-orb-active-name", "data-t3p-active-tone-label": "1" }, activeToneText)
          ),
          h(
            "div",
            { className: "t3p-swatch-rail", role: "group", "aria-label": tr("选择光学液色", "Select optical tone"), "data-t3p-orb-picker": "1" },
            toneOrder.map((val) =>
              h(
                "button",
                {
                  key: val,
                  type: "button",
                  className: "t3p-swatch-tile" + (snap.accentTone === val ? " active" : ""),
                  "data-t3p-set-tone": val,
                  "aria-label": toneLabels[val],
                  "aria-pressed": snap.accentTone === val ? "true" : "false",
                  title: toneLabels[val],
                  onClick: () => setAccentTone(val),
                },
                h("span", { className: "t3p-swatch-disc is-" + val, "aria-hidden": "true" }, val === "auto" ? h(T3PIcon, { h, name: "prism", size: 11 }) : null),
                h("span", { className: "t3p-swatch-lbl" }, toneShortLabels[val])
              )
            )
          )
        )
      : null,
    makeRow(
      "rimMode",
      tr("输入框光边风格", "Composer rim mode"),
      tr("炫彩棱镜、银白玻璃或完全关闭", "Rainbow prism, silver glass, or off"),
      h("div", { className: "t3p-seg" }, [["prism", tr("炫彩", "Prism")], ["silver", tr("银玻", "Silver")], ["off", tr("关闭", "Off")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.rimMode === val ? " active" : ""), "data-t3p-set-rim-mode": val, onClick: () => setRimMode(val) }, label)
      )),
      "rim silver prism glass 银玻 炫彩 光边"
    ),
    makeRow(
      "rimIntensity",
      tr("光边强度", "Rim intensity"),
      tr("调整输入框与交互边框折射光晕厚度", "Controls prism rim bloom"),
      h("div", { className: "t3p-seg" }, [["soft", tr("柔和", "Soft")], ["standard", tr("标准", "Normal")], ["vivid", tr("强烈", "Vivid")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.rimIntensity === val ? " active" : ""), "data-t3p-set-rim": val, onClick: () => setRimIntensity(val) }, label)
      )),
      "rim intensity glow 强度 光晕 强烈 炫彩"
    ),
    makeRow(
      "prismBorders",
      tr("交互按钮棱镜边框", "Interactive prism borders"),
      tr("仅作用于卡片与抽屉按钮，底栏水杯保持零外框", "Cards & Dock buttons only; bottom bar stays frameless"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.prismBorders ? "true" : "false", "aria-label": tr("交互按钮棱镜边框", "Interactive prism borders"), "data-t3p-set-prism-borders": "1", className: "t3p-switch" + (snap.prismBorders ? " on" : ""), onClick: () => setPrismBorders(!snap.prismBorders) }),
      "border prism hover 边框"
    ),
    makeRow(
      "vialSensitivity",
      tr("流体动效灵敏度", "Fluid motion"),
      tr("静止自动休眠；静态完全关闭波浪与光边", "Sleeps when calm; Static disables animations"),
      h("div", { className: "t3p-seg" }, [["normal", tr("正常", "Normal")], ["soft", tr("柔缓", "Soft")], ["static", tr("静态", "Static")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialSensitivity === val ? " active" : ""), onClick: () => setVialSensitivity(val) }, label)
      )),
      "motion sensitivity static 动效 静态"
    ),
  ].filter(Boolean);

  const g2Rows = [
    makeRow(
      "toolbarTelemetry",
      tr("工具栏内联遥测条", "Inline toolbar metrics"),
      tr("在右下角水杯旁显示所选指标，窄屏自动折叠", "Shows selected metrics beside cup; auto-collapses on narrow viewports"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.toolbarTelemetry ? "true" : "false", "aria-label": tr("工具栏内联遥测条", "Inline toolbar metrics"), "data-t3p-set-toolbar-telem": "1", className: "t3p-switch" + (snap.toolbarTelemetry ? " on" : ""), onClick: () => setToolbarTelemetry(!snap.toolbarTelemetry) }),
      "toolbar bar telemetry 遥测 底栏"
    ),
    makeRow(
      "toolbarMetrics",
      tr("底栏显示指标", "Bar metric pills"),
      tr("自由勾选要在水杯旁显示的指标（至少保留 1 项）", "Pick metrics shown next to the cup (min 1)"),
      h(
        "div",
        { className: "t3p-metric-pills", role: "group", "aria-label": tr("底栏显示指标", "Bar metric pills"), "data-t3p-metric-pills": "1" },
        metricDefs.map(([id, label]) => {
          const on = snap.toolbarMetrics.includes(id);
          return h(
            "button",
            {
              key: id,
              type: "button",
              className: "t3p-metric-pill" + (on ? " is-active" : ""),
              "data-t3p-metric-pill": id,
              "aria-pressed": on ? "true" : "false",
              onClick: () => toggleMetricPill(id),
            },
            label
          );
        })
      ),
      "metrics speed ttft cache rem tokens context 指标 速率 首字 缓存 剩余 占比",
      true
    ),
    makeRow(
      "telemetryMode",
      tr("指标口径", "Metric mode"),
      tr("默认统一显示会话均值；点击底栏或大卡片速率/缓存可一键全局切换实时", "Session averages by default; click speed/cache anywhere to toggle live mode globally"),
      h("div", { className: "t3p-seg" }, [["avg", tr("均值", "Average")], ["live", tr("实时", "Live")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.telemetryMode === val ? " active" : ""), "data-t3p-set-telem-mode": val, onClick: () => setTelemetryMode(val) }, label)
      )),
      "avg live mean realtime 均值 实时 口径"
    ),
    makeRow(
      "speedCardEnabled",
      tr("独立速率小窗", "Standalone speed card"),
      tr("开启后点击底栏速率/首字将独立弹出紧凑测速小窗", "Clicking speed/TTFT opens a compact throughput card"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.speedCardEnabled ? "true" : "false", "aria-label": tr("独立速率小窗", "Standalone speed card"), "data-t3p-set-speed-card": "1", className: "t3p-switch" + (snap.speedCardEnabled ? " on" : ""), onClick: () => setSpeedCardEnabled(!snap.speedCardEnabled) }),
      "speed card throughput ttft 速率 小窗"
    ),
    makeRow(
      "popCardMode",
      tr("大卡片默认样式", "Default card view"),
      tr("双栏实体玻璃试管或紧凑极简长条", "Glass vial card or compact bar card"),
      h("div", { className: "t3p-seg" }, [["vial", tr("实体试管", "Vial")], ["bar", tr("极简长条", "Bar")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.popCardMode === val ? " active" : ""), "data-t3p-set-card-mode": val, onClick: () => setPopCardMode(val) }, label)
      )),
      "vial bar popover 大卡片 实体试管 极简长条"
    ),
    makeRow(
      "showQuotaRow",
      tr("大卡片双窗口配额区", "Big Card dual-window quota"),
      tr("直读宿主被动额度（5h/周额度 + 应余刻度线），零额外请求", "Reads passive host limits (5h/weekly + pace tick), zero extra requests"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.showQuotaRow ? "true" : "false", "aria-label": tr("大卡片双窗口配额区", "Big Card dual-window quota"), "data-t3p-set-quota-row": "1", className: "t3p-switch" + (snap.showQuotaRow ? " on" : ""), onClick: () => setShowQuotaRow(!snap.showQuotaRow) }),
      "quota summary limits 5h weekly 配额 余量 摘要 额度"
    ),
    snap.showQuotaRow
      ? makeRow(
          "hiddenQuotaGroups",
          tr("大卡片显示池子", "Visible quota pools"),
          tr("取消勾选即可隐藏不想关注的模型或中转池（至少保留 1 个）", "Uncheck pools you do not want in the Big Card (min 1)"),
          h(
            "div",
            { className: "t3p-metric-pills", role: "group", "aria-label": tr("大卡片显示池子", "Visible quota pools"), "data-t3p-quota-pools": "1" },
            poolOptions.map((opt) => {
              const on = !(snap.hiddenQuotaGroups || []).includes(opt.key);
              return h(
                "button",
                {
                  key: opt.key,
                  type: "button",
                  className: "t3p-metric-pill" + (on ? " is-active" : ""),
                  "data-t3p-quota-pool": opt.key,
                  "aria-pressed": on ? "true" : "false",
                  onClick: () => toggleQuotaPool(opt.key),
                },
                opt.label
              );
            })
          ),
          "quota pool hide show gemini claude codex dsh 配额 池子 隐藏 模型 中转",
          true
        )
      : null,
  ].filter(Boolean);

  const g3Rows = [
    makeRow(
      "guardThreshold",
      tr("守护触发阈值", "Guard threshold"),
      tr("达到百分比时在输入框上方弹出提醒条（可关闭）", "Shows guard banner above composer at threshold"),
      h("div", { className: "t3p-seg" }, [["75", "75%"], ["80", "80%"], ["85", "85%"], ["90", "90%"], ["off", tr("关", "Off")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.guardThreshold === val ? " active" : ""), "data-t3p-set-guard-th": val, onClick: () => setGuardThreshold(val) }, label)
      )),
      "guard compact threshold 守护 阈值 压缩"
    ),
    makeRow(
      "autoCompact",
      tr("后台自动压缩", "Background auto-compact"),
      tr("默认开启；回合刚结束且达守护阈值时趁热静默压缩，不打断输入、不改草稿", "On by default; silently compacts warm context when a turn ends above the guard threshold"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.autoCompact ? "true" : "false", "aria-label": tr("后台自动压缩", "Background auto-compact"), "data-t3p-set-auto-compact": "1", className: "t3p-switch" + (snap.autoCompact ? " on" : ""), onClick: () => setAutoCompact(!snap.autoCompact) }),
      "auto compact background 自动压缩 后台"
    ),
    makeRow(
      "dockMode",
      tr("工具箱布局", "Toolbox layout"),
      tr("默认右侧图标轨悬浮抽屉（可拖拽调宽）", "Floating right icon-rail drawer keeps chat visible"),
      h("div", { className: "t3p-seg" }, [["dock", tr("抽屉", "Dock")], ["modal", tr("弹窗", "Modal")]].map(([val, label]) =>
        h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.dockMode === val ? " active" : ""), "data-t3p-set-layout": val, onClick: () => setDockMode(val) }, label)
      )),
      "dock modal layout 抽屉 弹窗"
    ),
    makeRow(
      "showQuickSnipBtn",
      tr("工具栏独立指令按钮", "Standalone snippets button"),
      tr("默认关闭（右键水杯即可弹出极速指令）", "Off by default — right-click the water cup for quick snippets"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.showQuickSnipBtn ? "true" : "false", "aria-label": tr("工具栏独立指令按钮", "Standalone snippets button"), "data-t3p-set-qsnip": "1", className: "t3p-switch" + (snap.showQuickSnipBtn ? " on" : ""), onClick: () => setShowQuickSnipBtn(!snap.showQuickSnipBtn) }),
      "snippets quick button 指令 按钮"
    ),
    makeRow(
      "draftBadge",
      tr("长草稿软预算浮标", "Draft budget pill"),
      tr("仅输入 ≥120 字时提示预估 Token 与 200/500/1000 档位", "Shows estimated tokens only when drafting >=120 chars"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.draftBadge ? "true" : "false", "aria-label": tr("长草稿软预算浮标", "Draft budget pill"), className: "t3p-switch" + (snap.draftBadge ? " on" : ""), onClick: () => setDraftBadge(!snap.draftBadge) }),
      "draft budget pill 草稿 预算"
    ),
    makeRow(
      "lowQuotaRimBreath",
      tr("低余量光边提示", "Low-quota rim breath"),
      tr("可选：仅当当前引擎余量 <15% 时温和呼吸", "Optional soft crimson rim breath when <15% left"),
      h("button", { type: "button", role: "switch", "aria-checked": snap.lowQuotaRimBreath ? "true" : "false", "aria-label": tr("低余量光边提示", "Low-quota rim breath"), className: "t3p-switch" + (snap.lowQuotaRimBreath ? " on" : ""), onClick: () => setLowQuotaRimBreath(!snap.lowQuotaRimBreath) }),
      "quota breath rim 低余量 呼吸"
    ),
    makeRow(
      "draftAutoSave",
      tr("草稿自动备份", "Auto-backup drafts"),
      tr("最多 5 个会话，每个保留 3 版。置顶占名额，满时替换最早的未置顶草稿。", "Up to 5 threads, 3 versions each. Pins count toward the limit. The oldest unpinned draft is replaced first."),
      h("button", { type: "button", role: "switch", "aria-checked": snap.draftAutoSave ? "true" : "false", "aria-label": tr("草稿自动备份", "Auto-backup drafts"), className: "t3p-switch" + (snap.draftAutoSave ? " on" : ""), onClick: () => setDraftAutoSave(!snap.draftAutoSave) }),
      "draft backup vault 草稿 备份"
    ),
  ].filter(Boolean);

  const showSectionsCard = !modOnly && (!q || "区块 排序 显隐 速率 光谱 趋势 section order".includes(q));
  const showModsCard = !modOnly && (!q || `模块 开关 滑块 光感 星光 推理 effort slider modules ${opticalMods.map((m) => m[1] + m[2]).join(" ")}`.toLowerCase().includes(q));
  const showConfigCard = !modOnly && (!q || "配置 导出 导入 重置 雷达 backup export import reset".includes(q));
  const showStage = !q && !modOnly;

  return h(
    "div",
    { className: "t3p-settings" + (inDock ? " is-in-dock" : ""), "data-t3p-settings": "1", "data-t3p-tone": resolvedTone },
    h(
      "div",
      { className: "t3p-set-search-bar" },
      h("input", {
        type: "search",
        className: "t3p-input t3p-search",
        value: setQuery,
        "data-t3p-set-search": "1",
        placeholder: tr("搜索设置项（如 银玻、阈值、速率）…", "Search settings (silver, threshold, TPS)…"),
        onChange: (e) => setSetQuery(e.target.value),
      }),
      h(
        "button",
        {
          type: "button",
          className: "t3p-mod-filter-pill t3p-num" + (modOnly ? " active" : "") + (modifiedCount > 0 ? " has-mod" : ""),
          "data-t3p-set-modified": "1",
          "aria-pressed": modOnly ? "true" : "false",
          onClick: () => setModOnly((v) => !v),
        },
        tr(`已改 ${modifiedCount}`, `Modified ${modifiedCount}`)
      )
    ),
    showStage
      ? h(
          "div",
          { className: "t3p-set-card t3p-set-stage", "data-t3p-settings-preview": "1" },
          h(
            "div",
            { className: "t3p-stage-well" },
            h(T3PVialCanvas, {
              h,
              React,
              metrics: previewMetrics,
              working: true,
              compacting: false,
              sensitivity: snap.vialSensitivity,
              variant: "hero",
              heroW: inDock ? 60 : 72,
              heroH: inDock ? 138 : 165,
              onRendererMode: setRendererMode,
              vialStyle: snap.vialStyle,
              isDark,
              accentTone: resolvedTone,
              stirSignal: 0,
              interactive: true,
            })
          ),
          h(
            "div",
            { className: "t3p-stage-body" },
            h(
              "div",
              { className: "t3p-stage-head" },
              h(
                "div",
                { className: "t3p-stage-title-group" },
                h("span", { className: "t3p-stage-title" }, `${toneLabels[resolvedTone] || toneLabels.cobalt} · ${styleLabels[snap.vialStyle] || styleLabels.tube}`),
                snap.accentTone === "auto" ? h("span", { className: "t3p-pill" }, toneLabels.auto) : null
              ),
              h(
                "div",
                { style: { display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 } },
                h("span", { className: "t3p-pill t3p-mono" }, snap.rendererMode === "2d" ? "2D" : "WebGL2"),
                modifiedCount > 0
                  ? h("button", { type: "button", className: "t3p-icon-btn", title: tr("恢复默认外观", "Reset appearance"), "aria-label": tr("重置外观", "Reset appearance"), onClick: () => { resetAllConfig(); showToast(tr("已恢复默认设置", "Defaults restored")); } }, h(T3PIcon, { h, name: "reset", size: 12 }))
                  : null
              )
            ),
            h(
              "div",
              { className: "t3p-preset-row", role: "group", "aria-label": tr("场景预设", "Scene presets"), "data-t3p-presets": "1" },
              [["ultra", tr("极致", "Ultra")], ["focus", tr("专注", "Focus")], ["eco", tr("省电", "Eco")]].map(([id, label]) =>
                h("button", { key: id, type: "button", className: "t3p-btn t3p-btn-sm" + (activePreset === id ? " t3p-btn-primary" : ""), "data-t3p-preset": id, onClick: () => { applyScenePreset(id); showToast(tr(`已切换为「${label}」预设`, `Applied "${label}" preset`)); } }, label)
              )
            ),
            h(
              "div",
              { className: "t3p-stage-composer", "data-rim": snap.rimIntensity, "data-rim-mode": snap.rimMode },
              h("span", { className: "t3p-stage-prompt" }, tr("输入消息…", "Ask anything…")),
              h(
                "div",
                { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0 } },
                h(
                  "div",
                  { className: "t3p-stage-trigger t3p-num", style: { gap: "5px" } },
                  snap.toolbarTelemetry
                    ? h(
                        "span",
                        { style: { fontSize: "10.5px", color: "var(--t3p-muted)", whiteSpace: "nowrap" } },
                        snap.telemetryMode === "live"
                          ? `${tr("实时", "Live")} 142.5 tok/s · ${tr("缓存", "Cache")} 94%${snap.toolbarMetrics.includes("rem") ? ` · ${tr("余", "Left")} 76K` : ""}`
                          : `${tr("均速", "Avg")} 118.0 tok/s · ${tr("均缓", "Avg Cache")} 82%${snap.toolbarMetrics.includes("rem") ? ` · ${tr("余", "Left")} 76K` : ""}`
                      )
                    : null,
                  h(T3PVialCanvas, { h, React, metrics: previewMetrics, working: true, compacting: false, sensitivity: snap.vialSensitivity, variant: "mini", vialStyle: snap.vialStyle, isDark, accentTone: resolvedTone, stirSignal: 0, interactive: false }),
                  h("span", null, "62%")
                ),
                h("span", { className: "t3p-stage-send", "aria-hidden": "true" }, "↑")
              )
            )
          )
        )
      : null,
    g1Rows.length
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "appearance" },
          h("div", { className: "t3p-set-group-title" }, tr("01 / 外观与光学", "01 / Appearance & Optics")),
          h("div", { className: "t3p-set-card" }, g1Rows)
        )
      : null,
    g2Rows.length || showSectionsCard
      ? h(
          "div",
          {
            className: "t3p-set-group" + (focusGroup === "telemetry" ? " is-focus-flash" : ""),
            "data-t3p-set-group": "telemetry",
            "data-t3p-focus-flash": focusGroup === "telemetry" ? "1" : undefined,
          },
          h("div", { className: "t3p-set-group-title" }, tr("02 / 底栏与大卡片", "02 / Bar & Big Card")),
          h(
            "div",
            { className: "t3p-set-card" },
            g2Rows,
            showSectionsCard
              ? h(
                  "div",
                  { className: "t3p-set-subblock", "data-t3p-pop-sections": "1" },
                  h("div", { className: "t3p-set-desc", style: { marginBottom: "6px" } }, tr("大卡片区块排序与显隐（卡片内也可长按 0.3 秒直接拖动）", "Card section order & visibility (or hold 280ms in card to drag)")),
                  snap.popoverSections.map((sec, idx) =>
                    h(
                      "div",
                      { key: sec.id, className: "t3p-set-order-row", "data-t3p-sec-row": sec.id },
                      h("span", { style: { display: "inline-flex", alignItems: "center", gap: "8px" } }, h("span", { className: "t3p-order-idx t3p-mono" }, `0${idx + 1}`), secNames[sec.id] || sec.id),
                      h(
                        "div",
                        { style: { display: "inline-flex", alignItems: "center", gap: "5px" } },
                        h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: idx === 0, "data-t3p-sec-up": sec.id, onClick: () => moveSection(idx, -1), "aria-label": tr("上移", "Move up") }, "↑"),
                        h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: idx === snap.popoverSections.length - 1, "data-t3p-sec-down": sec.id, onClick: () => moveSection(idx, 1), "aria-label": tr("下移", "Move down") }, "↓"),
                        h("button", { type: "button", role: "switch", "aria-checked": sec.visible ? "true" : "false", className: "t3p-switch" + (sec.visible ? " on" : ""), "data-t3p-sec-toggle": sec.id, onClick: () => toggleSection(idx) })
                      )
                    )
                  )
                )
              : null
          )
        )
      : null,
    g3Rows.length
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "workflow" },
          h("div", { className: "t3p-set-group-title" }, tr("03 / 交互与守护", "03 / Workflow & Guard")),
          h("div", { className: "t3p-set-card" }, g3Rows)
        )
      : null,
    showModsCard
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "modules" },
          h("div", { className: "t3p-set-group-title" }, tr("04 / 功能模块", "04 / Modules")),
          h(
            "div",
            { className: "t3p-set-card", "data-t3p-mods-collapse": "1" },
            h(
              "button",
              { type: "button", className: "t3p-collapse-hd", "aria-expanded": modsOpen || q ? "true" : "false", "data-t3p-mods-toggle": "1", onClick: () => setModsOpen((v) => !v) },
              h("span", null, tr(`模块开关（${enabledCount}/${totalModCount} 已启用）`, `Module switches (${enabledCount}/${totalModCount} enabled)`)),
              h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 500 } }, modsOpen || q ? tr("收起 ▴", "Hide ▴") : tr("展开 ▾", "Show ▾"))
            ),
            modsOpen || q
              ? h(
                  "div",
                  { style: { marginTop: "8px", borderTop: "1px solid var(--t3p-border)", paddingTop: "6px" } },
                  [...opticalMods, ...workflowMods].map(([key, title, desc]) =>
                    h(
                      "div",
                      { key, className: "t3p-set-row" },
                      h("div", null, h("div", { style: { fontWeight: 600 } }, title), h("div", { className: "t3p-set-desc" }, desc)),
                      h("button", { type: "button", role: "switch", "aria-checked": snap.modules[key] ? "true" : "false", "aria-label": title, "data-t3p-set-mod": key, className: "t3p-switch" + (snap.modules[key] ? " on" : ""), onClick: () => toggleModule(key) })
                    )
                  )
                )
              : null
          )
        )
      : null,
    showConfigCard
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "config" },
          h("div", { className: "t3p-set-group-title" }, tr("05 / 配置与状态", "05 / Backup & Status")),
          h(
            "div",
            { className: "t3p-set-card", "data-t3p-config-io": "1" },
            h(
              "div",
              { className: "t3p-set-row" },
              h("div", null, h("div", { style: { fontWeight: 600 } }, tr("配置备份与只读后台", "Config backup & radar")), h("div", { className: "t3p-set-desc" }, tr("导出不含私有草稿内容，仅含开关、外观与自定义指令", "Exports settings & snippets only — excludes private drafts"))),
              h(
                "div",
                { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" } },
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-cfg-export": "1", onClick: () => { const json = exportConfigJson(); setCfgText(json); setCfgMode("export"); t3pCopyText(json, showToast, tr("已复制配置 JSON", "Config JSON copied"), tr("已生成 JSON", "JSON ready")); } }, h(T3PIcon, { h, name: "download", size: 11 }), tr("导出", "Export")),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-cfg-import": "1", onClick: () => { setCfgText(""); setCfgMode(cfgMode === "import" ? null : "import"); } }, h(T3PIcon, { h, name: "upload", size: 11 }), tr("导入", "Import")),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-danger", "data-t3p-cfg-reset": "1", onClick: () => { resetAllConfig(); showToast(tr("已恢复默认设置", "Defaults restored")); } }, h(T3PIcon, { h, name: "reset", size: 11 }), tr("重置", "Reset"))
              )
            ),
            cfgMode
              ? h(
                  "div",
                  { className: "t3p-snip-editor", style: { marginTop: "8px", marginBottom: "4px" }, "data-t3p-cfg-box": cfgMode },
                  h("textarea", { className: "t3p-textarea t3p-mono", rows: 4, value: cfgText, placeholder: '{"accentTone":"auto","vialStyle":"tube"}', onChange: (e) => setCfgText(e.target.value) }),
                  h(
                    "div",
                    { style: { display: "flex", justifyContent: "flex-end", gap: "6px" } },
                    h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => setCfgMode(null) }, tr("关闭", "Close")),
                    cfgMode === "import"
                      ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", "data-t3p-cfg-apply": "1", onClick: () => { try { importConfigJson(cfgText); setCfgMode(null); showToast(tr("已导入配置", "Config imported")); } catch { showToast(tr("JSON 格式无效", "Invalid JSON")); } } }, tr("确定", "Apply"))
                      : null
                  )
                )
              : null,
            h(
              "div",
              { className: "t3p-set-row" },
              h("div", null, h("div", { style: { fontWeight: 600 } }, tr("只读后台状态", "Read-only radar")), h("div", { className: "t3p-set-desc" }, tr("快捷键直开棱镜抽屉", "Shortcut opens Prism Dock"))),
              h(
                "div",
                { style: { display: "inline-flex", alignItems: "center", gap: "8px" } },
                h("span", { className: "t3p-pill " + (pingInfo && pingInfo.ok ? "ok" : "") }, pingInfo ? (pingInfo.ok ? tr("就绪", "Ready") : tr("离线", "Offline")) : tr("检测中", "Checking")),
                h("span", { className: "t3p-kbd" }, shortcutLabel),
                !inDock ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => openToolbox("context") }, tr("打开", "Open")) : null
              )
            )
          )
        )
      : null,
    !g1Rows.length && !g2Rows.length && !g3Rows.length && !showSectionsCard && !showModsCard && !showConfigCard
      ? h("div", { className: "t3p-empty" }, modOnly ? tr("当前没有已修改的设置项。", "No modified settings yet.") : tr("没有匹配的设置项。", "No matching settings."))
      : null
  );
}

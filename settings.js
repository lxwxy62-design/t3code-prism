// T3 Prism v0.15.0 — Refactored 4-Group Scheme-A Settings View (Canvas Backdrops, Wallpaper Scrim, Global Hit Rate).
// Loaded in strict mode after effort.js and before web.js. Zero external dependencies.

const T3P_WALLPAPER_MIME_RE = /^image\/(png|jpeg|jpg|webp|gif|avif)$/i;
const T3P_WALLPAPER_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;

function t3pProcessWallpaperFile(file, onDone, onError) {
  let cancelled = false;
  let reader = null;
  let img = null;
  const cancel = () => {
    cancelled = true;
    if (reader) {
      try { reader.abort(); } catch {}
      reader = null;
    }
    if (img) {
      try {
        img.onload = null;
        img.onerror = null;
        img.src = "";
      } catch {}
      img = null;
    }
  };
  if (!file || !T3P_WALLPAPER_MIME_RE.test(String(file.type || ""))) {
    onError("type");
    return cancel;
  }
  if (Number(file.size) > 12 * 1024 * 1024) {
    onError("size");
    return cancel;
  }
  reader = new FileReader();
  reader.onerror = () => {
    if (!cancelled) onError("read");
  };
  reader.onload = () => {
    if (cancelled) return;
    const raw = typeof reader.result === "string" ? reader.result : "";
    reader = null;
    if (!raw || !T3P_WALLPAPER_DATA_RE.test(raw)) {
      onError("read");
      return;
    }
    img = new Image();
    const curImg = img;
    curImg.onerror = () => {
      if (!cancelled) {
        img = null;
        onError("decode");
      }
    };
    curImg.onload = () => {
      if (cancelled) return;
      img = null;
      try {
        const maxSide = 1920;
        const iw = curImg.naturalWidth || curImg.width || 0;
        const ih = curImg.naturalHeight || curImg.height || 0;
        if (iw <= 0 || ih <= 0) {
          onError("decode");
          return;
        }
        if (iw > 12000 || ih > 12000 || iw * ih > 48_000_000) {
          onError("size");
          return;
        }
        if (iw <= maxSide && ih <= maxSide && raw.length <= 900_000) {
          onDone(raw);
          return;
        }
        const scale = Math.min(1, maxSide / Math.max(iw, ih));
        const cw = Math.max(1, Math.round(iw * scale));
        const ch = Math.max(1, Math.round(ih * scale));
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          onError("encode");
          return;
        }
        ctx.drawImage(curImg, 0, 0, cw, ch);
        let out = canvas.toDataURL("image/webp", 0.82);
        if (!out.startsWith("data:image/webp") || out.length > 1_280_000) {
          out = canvas.toDataURL("image/jpeg", 0.82);
        }
        if (out.length > 1_280_000) {
          out = canvas.toDataURL("image/jpeg", 0.68);
        }
        canvas.width = 0;
        canvas.height = 0;
        if (out.length <= 1_300_000 && T3P_WALLPAPER_DATA_RE.test(out)) {
          onDone(out);
        } else {
          onError("size");
        }
      } catch {
        onError("encode");
      }
    };
    curImg.src = raw;
  };
  reader.readAsDataURL(file);
  return cancel;
}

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
    setCanvasBackdrop,
    setBackdropIntensity,
    setWallpaperScrim,
    setWallpaperData,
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
    resetAppearanceConfig,
    resetAllConfig,
  } = actions;

  const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
  const tr = React.useMemo(() => makeTr(lang), [lang]);
  const snap = useStore();
  const fileRef = React.useRef(null);
  const wallpaperTaskRef = React.useRef(null);
  const aliveRef = React.useRef(true);
  const wallpaperOpSeqRef = React.useRef(0);
  const [pingInfo, setPingInfo] = React.useState(null);
  const [cfgMode, setCfgMode] = React.useState(null);
  const [cfgText, setCfgText] = React.useState("");
  const [secOrderOpen, setSecOrderOpen] = React.useState(false);
  const [modsOpen, setModsOpen] = React.useState(false);
  const [advOpen, setAdvOpen] = React.useState(false);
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

  const cancelWallpaperTask = () => {
    wallpaperOpSeqRef.current += 1;
    if (wallpaperTaskRef.current) {
      wallpaperTaskRef.current();
      wallpaperTaskRef.current = null;
    }
  };

  React.useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      cancelWallpaperTask();
    };
  }, []);

  const isDark = t3pUseDarkMode(React);
  const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
  const effRimMode = snap.rimMode === "prism" ? "ridge" : snap.rimMode;
  const effBackdrop = snap.canvasBackdrop || "paper";
  const effBgInt = snap.backdropIntensity || "standard";
  const effScrim = Number.isFinite(Number(snap.wallpaperScrim)) ? Math.round(t3pClamp(Number(snap.wallpaperScrim), 40, 95)) : 80;
  const hasWallpaper = Boolean(snap.wallpaperData && T3P_WALLPAPER_DATA_RE.test(snap.wallpaperData));

  const previewMetrics = React.useMemo(
    () =>
      t3pComputeContextMetrics(
        { usedTokens: 90600, maxTokens: 200000, autoCompactThreshold: 170000, inputTokens: 86000, cachedInputTokens: 70500, outputTokens: 4600 },
        [],
        ""
      ),
    []
  );

  // Deduplicated 10 independent module switches (vial/rim/guard live directly inside Groups 1-3).
  const standaloneMods = [
    ["effortSlider", tr("星光推理滑块", "Starlight Effort Slider"), tr("按模型原色联动的纯英文能量滑轨，关闭恢复原控件", "Carrier-matched English energy rail; off restores native control")],
    ["caret", tr("丝滑惯性光标", "Smooth Caret"), tr("输入区阻尼平滑光学光标，静止自动隐身", "Spring-damped optical caret; hides when idle")],
    ["feather", tr("墨水渐显吐字", "Ink Stream Feather"), tr("基于原生 CSS.highlights 零节点 5 阶柔和浮现", "Zero-node 5-step CSS.highlights fade while streaming")],
    ["focusGuard", tr("流式防抢焦点", "Focus Guard"), tr("流式输出期间不夺光标，切会话自动备份草稿", "Prevents focus drop while streaming and protects drafts")],
    ["selbar", tr("划词浮条", "Selection Bar"), tr("划选消息自动浮出「追问 / 存条 / 复制」", "Floating Ask / Save / Copy pill on message selection")],
    ["codefold", tr("长代码折叠", "Code Fold"), tr("≥18 行代码块自动加吸顶计数与一键折叠/复制", "Sticky count, Fold & Copy strip on >=18-line code blocks")],
    ["turnbar", tr("轮次导航条", "Turn Bar"), tr("长对话右侧极细刻度轨，悬停预览、点击秒跳", "Right-edge turn ticks with hover preview & jump")],
    ["snippets", tr("快捷指令", "Quick Snippets"), tr("多 Agent 派单卡、软预算标签与 JSON 导入导出", "Multi-agent templates, budget pills & JSON import/export")],
    ["threads", tr("会话雷达", "Thread Radar"), tr("顶部 3 枚态势摘要胶囊 + 模型原色筛选", "3 live summary pills & carrier color dots")],
    ["radar", tr("系统体检", "System Radar"), tr("运行态自检条 + 只读 Skills/Workflows/MCP/Git", "Runtime self-check & read-only workspace scan")],
  ];
  const standaloneEnabled = standaloneMods.filter(([k]) => Boolean(snap.modules && snap.modules[k])).length;

  const isModMap = {
    canvasBackdrop: effBackdrop !== DEFAULT_CFG.canvasBackdrop,
    backdropIntensity: effBgInt !== DEFAULT_CFG.backdropIntensity,
    wallpaperScrim: effScrim !== DEFAULT_CFG.wallpaperScrim,
    wallpaperData: hasWallpaper,
    vialStyle: snap.vialStyle !== DEFAULT_CFG.vialStyle,
    accentTone: snap.accentTone !== DEFAULT_CFG.accentTone,
    rimMode: effRimMode !== DEFAULT_CFG.rimMode,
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
  const appearanceModKeys = [
    "canvasBackdrop",
    "backdropIntensity",
    "wallpaperScrim",
    "wallpaperData",
    "vialStyle",
    "accentTone",
    "rimMode",
    "rimIntensity",
    "prismBorders",
    "vialSensitivity",
    "lowQuotaRimBreath",
  ];
  const appearanceModifiedCount = appearanceModKeys.filter((k) => Boolean(isModMap[k])).length;
  const activePreset = Object.keys(SCENE_PRESETS).find((id) => {
    const sp = SCENE_PRESETS[id];
    return (
      snap.rimIntensity === sp.rimIntensity &&
      effRimMode === sp.rimMode &&
      snap.vialSensitivity === sp.vialSensitivity &&
      snap.prismBorders === sp.prismBorders &&
      snap.toolbarTelemetry === sp.toolbarTelemetry &&
      (!sp.backdropIntensity || effBgInt === sp.backdropIntensity)
    );
  }) || "";

  const resetFns = {
    canvasBackdrop: () => { cancelWallpaperTask(); setCanvasBackdrop?.("paper"); },
    backdropIntensity: () => setBackdropIntensity?.("standard"),
    wallpaperScrim: () => setWallpaperScrim?.(80),
    wallpaperData: () => { cancelWallpaperTask(); setWallpaperData?.(""); },
    vialStyle: () => setVialStyle("tube"),
    accentTone: () => setAccentTone("auto"),
    rimMode: () => setRimMode("ridge"),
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
  const rowMatch = (keys, title, desc, kw = "") => {
    const keyList = Array.isArray(keys) ? keys : [keys];
    if (modOnly && !keyList.some((k) => Boolean(isModMap[k]))) return false;
    if (!q) return true;
    return `${keyList.join(" ")} ${title} ${desc} ${kw}`.toLowerCase().includes(q);
  };

  const resetDot = (keys) => {
    const keyList = Array.isArray(keys) ? keys : [keys];
    if (!keyList.some((k) => Boolean(isModMap[k]))) return null;
    return h(
      "button",
      {
        type: "button",
        className: "t3p-reset-dot",
        "data-t3p-reset-key": keyList[0],
        title: tr("还原默认", "Reset default"),
        "aria-label": tr("还原默认", "Reset default"),
        onClick: (ev) => {
          ev.stopPropagation();
          keyList.forEach((k) => resetFns[k]?.());
        },
      },
      "↺"
    );
  };

  const secNames = {
    speed: tr("速率与命中率", "TPS & Hit Rate"),
    spectrum: tr("上下文光谱", "Context Spectrum"),
    trend: tr("趋势曲线", "Trend Chart"),
  };

  const backdropDefs = [
    ["paper", tr("宣纸暖瓷", "Warm Paper")],
    ["aurora", tr("极光微晕", "Aurora Mist")],
    ["grid", tr("精密晶格", "Optic Grid")],
    ["native", isDark ? tr("原生曜石", "Obsidian") : tr("原生纯白", "Pure White")],
    ["wallpaper", tr("壁纸+遮罩", "Wallpaper")],
  ];
  const activeBackdropLabel = (backdropDefs.find(([id]) => id === effBackdrop) || backdropDefs[0])[1];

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
    tube: tr("晶杯", "Cup"),
    capsule: tr("液囊", "Capsule"),
    ring: tr("微环", "Ring"),
  };
  const metricDefs = [
    ["speed", tr("速率", "TPS")],
    ["ttft", tr("首字", "TTFT")],
    ["cache", tr("命中率", "Hit Rate")],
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
        showToast(tr("至少保留 1 个池子，全部隐藏请关闭配额开关", "Keep at least 1 pool visible — toggle quota off to hide all"));
        return;
      }
      cur.add(poolKey);
    }
    setHiddenQuotaGroups([...cur]);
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

  const onPickWallpaper = (ev) => {
    const file = ev.target && ev.target.files ? ev.target.files[0] : null;
    if (ev.target) ev.target.value = "";
    if (!file) return;
    cancelWallpaperTask();
    const opSeq = wallpaperOpSeqRef.current;
    wallpaperTaskRef.current = t3pProcessWallpaperFile(
      file,
      (dataUrl) => {
        wallpaperTaskRef.current = null;
        if (!aliveRef.current || wallpaperOpSeqRef.current !== opSeq) return;
        const res = setWallpaperData?.(dataUrl);
        setCanvasBackdrop?.("wallpaper");
        if (res && res.persisted === true) {
          showToast(tr("已应用本地壁纸", "Local wallpaper applied"));
        } else if (res && res.persisted === null && res.promise && typeof res.promise.then === "function") {
          res.promise.then((ok) => {
            if (aliveRef.current && wallpaperOpSeqRef.current === opSeq && ok) showToast(tr("已应用本地壁纸", "Local wallpaper applied"));
          });
        }
      },
      (reason) => {
        wallpaperTaskRef.current = null;
        if (!aliveRef.current || wallpaperOpSeqRef.current !== opSeq) return;
        if (reason === "type") showToast(tr("仅支持 PNG / JPG / WebP / GIF / AVIF 图片", "Supports PNG, JPG, WebP, GIF, or AVIF only"));
        else if (reason === "size") showToast(tr("图片过大，压缩后仍超限制", "Image is too large even after compression"));
        else showToast(tr("读取图片失败，请重试", "Could not read image"));
      }
    );
  };

  const toneOrder = ["auto", "cobalt", "amber", "platinum", "iris", "indigo", "mono"];
  const activeToneText =
    snap.accentTone === "auto"
      ? `${toneLabels.auto} · ${toneLabels[resolvedTone] || toneLabels.cobalt}`
      : toneLabels[snap.accentTone] || toneLabels.cobalt;

  // ---------- Group 1: 背景与光学外观 ----------
  const g1Rows = [
    rowMatch(["canvasBackdrop", "wallpaperData", "wallpaperScrim"], tr("画布氛围背景", "Canvas backdrop"), tr("告别刺眼纯白，输入区始终保持 100% 实底不透明", "Replaces stark white; composer always stays solid opaque"), "backdrop paper aurora grid native wallpaper 背景 宣纸 极光 晶格 壁纸 遮罩")
      ? h(
          "div",
          { key: "canvasBackdrop", className: "t3p-set-row is-stacked", "data-t3p-set-row": "canvasBackdrop" },
          h(
            "div",
            { className: "t3p-orb-hd", style: { width: "100%" } },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("画布氛围背景", "Canvas backdrop")), h("span", { className: "t3p-set-tag" }, tr("新增", "New")), resetDot(["canvasBackdrop", "wallpaperData", "wallpaperScrim"]))),
            h("span", { className: "t3p-orb-active-name", "data-t3p-active-backdrop-label": "1" }, activeBackdropLabel)
          ),
          h(
            "div",
            { className: "t3p-bg-tiles", role: "group", "aria-label": tr("选择画布背景", "Choose backdrop") },
            backdropDefs.map(([id, label]) =>
              h(
                "button",
                {
                  key: id,
                  type: "button",
                  className: "t3p-bg-tile is-" + id + (effBackdrop === id ? " active" : ""),
                  "data-t3p-set-backdrop": id,
                  "aria-pressed": effBackdrop === id ? "true" : "false",
                  onClick: () => { cancelWallpaperTask(); setCanvasBackdrop?.(id); },
                },
                h(
                  "span",
                  {
                    className: "t3p-bg-thumb is-" + id,
                    "aria-hidden": "true",
                    style: id === "wallpaper" && hasWallpaper ? { backgroundImage: `url("${snap.wallpaperData}")`, backgroundSize: "cover", backgroundPosition: "center" } : undefined,
                  },
                  h("i", { className: "t3p-bg-mini-bub" }),
                  h("i", { className: "t3p-bg-mini-cmp" })
                ),
                h("span", { className: "t3p-bg-lbl" }, label)
              )
            )
          ),
          effBackdrop === "wallpaper"
            ? h(
                "div",
                { className: "t3p-wp-controls", "data-t3p-wallpaper-controls": "1" },
                h("input", { ref: fileRef, type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/avif", hidden: true, "data-t3p-set-wallpaper-file": "1", onChange: onPickWallpaper }),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-wallpaper-pick": "1", onClick: () => fileRef.current?.click() }, h(T3PIcon, { h, name: "backdrop", size: 12 }), hasWallpaper ? tr("换图", "Change") : tr("选图", "Upload")),
                hasWallpaper
                  ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", "data-t3p-set-wallpaper-clear": "1", onClick: () => { cancelWallpaperTask(); const opSeq = wallpaperOpSeqRef.current; const res = setWallpaperData?.(""); if (!res || res.persisted === true) { showToast(tr("已清除本地壁纸", "Wallpaper cleared")); } else if (res.persisted === null && res.promise && typeof res.promise.then === "function") { res.promise.then((ok) => { if (aliveRef.current && wallpaperOpSeqRef.current === opSeq && ok) showToast(tr("已清除本地壁纸", "Wallpaper cleared")); }); } } }, tr("清除", "Clear"))
                  : null,
                h(
                  "label",
                  { className: "t3p-scrim-wrap" },
                  h("span", { className: "t3p-num" }, tr(`遮罩 ${effScrim}%`, `Scrim ${effScrim}%`)),
                  h("input", { type: "range", min: 40, max: 95, step: 1, value: effScrim, "data-t3p-set-scrim": "1", "aria-label": tr("护眼遮罩浓度", "Wallpaper scrim"), onChange: (e) => setWallpaperScrim?.(Number(e.target.value)) })
                )
              )
            : null
        )
      : null,
    rowMatch("backdropIntensity", tr("氛围浓度", "Backdrop intensity"), "", "intensity soft standard vivid 氛围 浓度 柔 标 浓")
      ? h(
          "div",
          { key: "backdropIntensity", className: "t3p-set-row", "data-t3p-set-row": "backdropIntensity" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("氛围浓度", "Backdrop intensity")), resetDot("backdropIntensity"))),
          h("div", { className: "t3p-seg" }, [["soft", tr("柔", "Soft")], ["standard", tr("标", "Mid")], ["vivid", tr("浓", "Rich")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effBgInt === val ? " active" : ""), "data-t3p-set-bg-intensity": val, onClick: () => setBackdropIntensity?.(val) }, label)
          ))
        )
      : null,
    rowMatch("accentTone", tr("光学液色", "Optical tone"), tr("「随引擎」联动 DeepSeek 蓝 / Claude 橙 / Codex 绿 / Gemini 紫", "Auto matches DeepSeek Blue, Claude Orange, Codex Green & Gemini Violet"), "tone color accent 颜色 随引擎 深海 暖橙 翡翠 紫晶")
      ? h(
          "div",
          { key: "accentTone", className: "t3p-set-row is-stacked", "data-t3p-set-row": "accentTone" },
          h(
            "div",
            { className: "t3p-orb-hd", style: { width: "100%" } },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("光学液色", "Optical tone")), resetDot("accentTone"))),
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
    rowMatch(["rimMode", "rimIntensity", "lowQuotaRimBreath"], tr("输入框光脊与微光", "Optical ridge & glow"), tr("单色顶部折光脊、银玻包边或关闭；支持低余量红晕", "Top brand horizon ridge, silver border, or off; optional low-quota breath"), "rim ridge silver off intensity breath 光脊 光边 银玻 强度 红晕 低余量")
      ? h(
          "div",
          { key: "rimBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "rimMode" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("输入框光脊与微光", "Optical ridge & glow")), resetDot(["rimMode", "rimIntensity", "lowQuotaRimBreath"]))),
            h("div", { className: "t3p-seg" }, [["ridge", tr("光脊", "Ridge")], ["silver", tr("银玻", "Silver")], ["off", tr("关闭", "Off")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effRimMode === val ? " active" : ""), "data-t3p-set-rim-mode": val, onClick: () => setRimMode(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h(
              "div",
              { className: "t3p-inline-pair" },
              h("span", { className: "t3p-set-desc" }, tr("强度", "Glow")),
              h("div", { className: "t3p-seg" }, [["soft", tr("柔", "Soft")], ["standard", tr("标", "Mid")], ["vivid", tr("强", "Vivid")]].map(([val, label]) =>
                h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.rimIntensity === val ? " active" : ""), "data-t3p-set-rim": val, onClick: () => setRimIntensity(val) }, label)
              ))
            ),
            h(
              "div",
              { className: "t3p-inline-pair" },
              h("span", { className: "t3p-set-desc" }, tr("低余量红晕", "Low-quota breath")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.lowQuotaRimBreath ? "true" : "false", "aria-label": tr("低余量红晕", "Low-quota breath"), "data-t3p-set-low-quota-breath": "1", className: "t3p-switch" + (snap.lowQuotaRimBreath ? " on" : ""), onClick: () => setLowQuotaRimBreath(!snap.lowQuotaRimBreath) })
            )
          )
        )
      : null,
    rowMatch("vialSensitivity", tr("流体动效", "Fluid motion"), tr("静止自动休眠；静态关闭波浪与动态光晕", "Sleeps when calm; Static disables wave & glow"), "motion sensitivity static 动效 静态 柔缓")
      ? h(
          "div",
          { key: "vialSensitivity", className: "t3p-set-row", "data-t3p-set-row": "vialSensitivity" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("流体动效", "Fluid motion")), resetDot("vialSensitivity")), h("div", { className: "t3p-set-desc" }, tr("静止自动休眠；静态关闭波浪", "Sleeps when calm; Static pauses motion"))),
          h("div", { className: "t3p-seg" }, [["normal", tr("正常", "Normal")], ["soft", tr("柔缓", "Soft")], ["static", tr("静态", "Static")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialSensitivity === val ? " active" : ""), onClick: () => setVialSensitivity(val) }, label)
          ))
        )
      : null,
  ].filter(Boolean);

  // ---------- Group 2: 底栏、晶杯与大卡片 ----------
  const g2Rows = [
    rowMatch(["toolbarTelemetry", "vialStyle", "toolbarMetrics"], tr("底栏遥测与入口", "Toolbar & mini cup"), tr("选择入口形态与显示指标（至少保留 1 项）", "Pick entry style and visible metrics (min 1)"), "toolbar style metrics speed ttft cache hit rate rem tokens context 底栏 入口 晶杯 液囊 微环 速率 首字 命中率 剩余 占比")
      ? h(
          "div",
          { key: "toolbarBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "toolbarTelemetry" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("底栏遥测与入口", "Toolbar & mini cup")), resetDot(["toolbarTelemetry", "vialStyle", "toolbarMetrics"]))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.toolbarTelemetry ? "true" : "false", "aria-label": tr("工具栏内联遥测条", "Inline toolbar metrics"), "data-t3p-set-toolbar-telem": "1", className: "t3p-switch" + (snap.toolbarTelemetry ? " on" : ""), onClick: () => setToolbarTelemetry(!snap.toolbarTelemetry) })
          ),
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h("span", { className: "t3p-set-desc" }, tr("入口形态", "Trigger")),
            h("div", { className: "t3p-seg" }, [["tube", styleLabels.tube], ["capsule", styleLabels.capsule], ["ring", styleLabels.ring]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialStyle === val ? " active" : ""), "data-t3p-set-style": val, onClick: () => setVialStyle(val) }, label)
            ))
          ),
          snap.toolbarTelemetry
            ? h(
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
              )
            : null
        )
      : null,
    rowMatch("telemetryMode", tr("指标口径", "Metric mode"), tr("点击底栏或卡片速率/命中率可一键全局切换", "Click TPS or Hit Rate anywhere to toggle globally"), "avg live mean realtime 均值 实时 口径")
      ? h(
          "div",
          { key: "telemetryMode", className: "t3p-set-row", "data-t3p-set-row": "telemetryMode" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("指标口径", "Metric mode")), resetDot("telemetryMode")), h("div", { className: "t3p-set-desc" }, tr("点击速率或命中率可全局切换", "Click TPS / Hit Rate to toggle"))),
          h("div", { className: "t3p-seg" }, [["avg", tr("均值", "Average")], ["live", tr("实时", "Live")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.telemetryMode === val ? " active" : ""), "data-t3p-set-telem-mode": val, onClick: () => setTelemetryMode(val) }, label)
          ))
        )
      : null,
    rowMatch(["popCardMode", "showQuotaRow", "hiddenQuotaGroups"], tr("大卡片与配额池", "Big Card & quota"), tr("平底晶柱杯或极简长条，直读宿主被动额度", "Crystal cup or bar view, passive host quota limits"), "card crystal vial bar quota pool gemini claude codex dsh section order 大卡片 晶柱杯 极简长条 配额 池子 排序 区块")
      ? h(
          "div",
          { key: "cardBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "popCardMode" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("大卡片与配额池", "Big Card & quota")), resetDot(["popCardMode", "showQuotaRow", "hiddenQuotaGroups"]))),
            h("div", { className: "t3p-seg" }, [["vial", tr("晶柱杯", "Crystal")], ["bar", tr("极简长条", "Bar")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.popCardMode === val ? " active" : ""), "data-t3p-set-card-mode": val, onClick: () => setPopCardMode(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h("span", { className: "t3p-set-desc" }, tr("双窗口配额（5h/周）", "Dual-window quota (5h/wk)")),
            h("button", { type: "button", role: "switch", "aria-checked": snap.showQuotaRow ? "true" : "false", "aria-label": tr("大卡片双窗口配额区", "Big Card dual-window quota"), "data-t3p-set-quota-row": "1", className: "t3p-switch" + (snap.showQuotaRow ? " on" : ""), onClick: () => setShowQuotaRow(!snap.showQuotaRow) })
          ),
          snap.showQuotaRow
            ? h(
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
              )
            : null,
          h(
            "button",
            {
              type: "button",
              className: "t3p-collapse-hd is-compact",
              "aria-expanded": secOrderOpen || Boolean(q && "排序 区块 order section 趋势".includes(q)) ? "true" : "false",
              "data-t3p-sec-collapse": "1",
              onClick: () => setSecOrderOpen((v) => !v),
            },
            h("span", null, tr("区块排序与显隐", "Section order & visibility")),
            h("span", { className: "t3p-collapse-caret" }, secOrderOpen || Boolean(q && "排序 区块 order section 趋势".includes(q)) ? "▴" : "▾")
          ),
          secOrderOpen || Boolean(q && "排序 区块 order section 趋势".includes(q))
            ? h(
                "div",
                { className: "t3p-set-subblock", "data-t3p-pop-sections": "1" },
                snap.popoverSections.map((sec, idx) =>
                  h(
                    "div",
                    { key: sec.id, className: "t3p-set-order-row", "data-t3p-sec-row": sec.id },
                    h("span", { style: { display: "inline-flex", alignItems: "center", gap: "8px" } }, h("span", { className: "t3p-order-idx t3p-mono" }, `${idx + 1}`), secNames[sec.id] || sec.id),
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
      : null,
  ].filter(Boolean);

  // ---------- Group 3: 自动压缩与工作流 ----------
  const g3Rows = [
    rowMatch(["guardThreshold", "autoCompact"], tr("守护与后台自动压缩", "Guard & auto-compact"), tr("默认达 85% 且回合刚结束趁热静默压缩，不改草稿", "On by default; silently compacts warm context at threshold"), "guard compact threshold auto background 守护 阈值 自动压缩 后台")
      ? h(
          "div",
          { key: "compactBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "guardThreshold" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("守护与后台自动压缩", "Guard & auto-compact")), resetDot(["guardThreshold", "autoCompact"]))),
            h("div", { className: "t3p-seg" }, [["75", "75%"], ["80", "80%"], ["85", "85%"], ["90", "90%"], ["off", tr("关", "Off")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.guardThreshold === val ? " active" : ""), "data-t3p-set-guard-th": val, onClick: () => setGuardThreshold(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h("span", { className: "t3p-set-desc" }, snap.guardThreshold === "off" ? tr("守护阈值已关闭；开启自动压缩将自动恢复 85%", "Guard off; enabling auto-compact restores 85%") : tr(`达到 ${snap.guardThreshold}% 回合结束后静默自动压缩`, `Silently compacts after turn ends at ${snap.guardThreshold}%`)),
            h("button", { type: "button", role: "switch", "aria-checked": snap.autoCompact ? "true" : "false", "aria-label": tr("后台自动压缩", "Background auto-compact"), "data-t3p-set-auto-compact": "1", className: "t3p-switch" + (snap.autoCompact ? " on" : ""), onClick: () => setAutoCompact(!snap.autoCompact) })
          )
        )
      : null,
    rowMatch(["draftAutoSave", "draftBadge"], tr("草稿保险库（5 条）", "Draft Vault (5 threads)"), tr("置顶占名额，满时替换最早未置顶草稿", "Pins count toward 5-thread cap; oldest unpinned replaced first"), "draft backup vault budget pill 草稿 备份 预算 浮标")
      ? h(
          "div",
          { key: "draftBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "draftAutoSave" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("草稿保险库（5 条）", "Draft Vault (5 threads)")), resetDot(["draftAutoSave", "draftBadge"]))),
            h(
              "div",
              { className: "t3p-inline-pair" },
              h("span", { className: "t3p-set-desc" }, tr("自动备份", "Auto-save")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.draftAutoSave ? "true" : "false", "aria-label": tr("草稿自动备份", "Auto-backup drafts"), className: "t3p-switch" + (snap.draftAutoSave ? " on" : ""), onClick: () => setDraftAutoSave(!snap.draftAutoSave) })
            )
          ),
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h("span", { className: "t3p-set-desc" }, tr("长草稿软预算浮标（≥120 字）", "Long-draft budget pill (>=120 chars)")),
            h("button", { type: "button", role: "switch", "aria-checked": snap.draftBadge ? "true" : "false", "aria-label": tr("长草稿软预算浮标", "Draft budget pill"), className: "t3p-switch" + (snap.draftBadge ? " on" : ""), onClick: () => setDraftBadge(!snap.draftBadge) })
          )
        )
      : null,
    rowMatch("dockMode", tr("抽屉布局", "Drawer layout"), tr("顶部胶囊分段抽屉或居中大弹窗", "Top-pill floating drawer or centered modal"), "dock modal layout 抽屉 弹窗 布局")
      ? h(
          "div",
          { key: "dockMode", className: "t3p-set-row", "data-t3p-set-row": "dockMode" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("抽屉布局", "Drawer layout")), resetDot("dockMode"))),
          h("div", { className: "t3p-seg" }, [["dock", tr("顶部胶囊抽屉", "Pill Dock")], ["modal", tr("居中弹窗", "Modal")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.dockMode === val ? " active" : ""), "data-t3p-set-layout": val, onClick: () => setDockMode(val) }, label)
          ))
        )
      : null,
  ].filter(Boolean);

  // ---------- Group 4: 模块与系统 ----------
  const showModsCard = !modOnly && (!q || `独立功能模块 模块 开关 滑块 光感 星光 推理 effort slider modules ${standaloneMods.map((m) => m[1] + m[2]).join(" ")}`.toLowerCase().includes(q));
  const showAdvCard = (!modOnly && (!q || "高级 速率小窗 指令按钮 交互边框 advanced speed card snippets prism borders".includes(q))) || (modOnly && (isModMap.speedCardEnabled || isModMap.showQuickSnipBtn || isModMap.prismBorders));
  const showConfigCard = !modOnly && (!q || "配置 导出 导入 重置 雷达 后台 backup export import reset".includes(q));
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
        placeholder: tr("搜索设置项（如 背景、光脊、命中率、阈值）…", "Search settings (backdrop, ridge, hit rate, threshold)…"),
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
          { className: "t3p-set-card t3p-set-stage is-bg-" + effBackdrop, "data-t3p-settings-preview": "1" },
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
              guardThreshold: snap.guardThreshold,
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
                h("span", { className: "t3p-stage-title" }, `${activeBackdropLabel} · ${toneLabels[resolvedTone] || toneLabels.cobalt}`),
                snap.accentTone === "auto" ? h("span", { className: "t3p-pill" }, toneLabels.auto) : null
              ),
              h(
                "div",
                { style: { display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 } },
                h("span", { className: "t3p-pill t3p-mono" }, snap.rendererMode === "2d" ? "2D" : "WebGL2"),
                appearanceModifiedCount > 0
                  ? h("button", { type: "button", className: "t3p-icon-btn", "data-t3p-reset-appearance": "1", title: tr("恢复默认外观", "Reset appearance"), "aria-label": tr("重置外观", "Reset appearance"), onClick: () => { cancelWallpaperTask(); (resetAppearanceConfig || resetAllConfig)(); showToast(tr("已恢复默认外观", "Appearance defaults restored")); } }, h(T3PIcon, { h, name: "reset", size: 12 }))
                  : null
              )
            ),
            h(
              "div",
              { className: "t3p-preset-row", role: "group", "aria-label": tr("场景预设", "Scene presets"), "data-t3p-presets": "1" },
              [["ultra", tr("精致", "Polished")], ["focus", tr("专注", "Focus")], ["eco", tr("省电", "Eco")]].map(([id, label]) =>
                h("button", { key: id, type: "button", className: "t3p-btn t3p-btn-sm" + (activePreset === id ? " t3p-btn-primary" : ""), "data-t3p-preset": id, onClick: () => { applyScenePreset(id); showToast(tr(`已切换为「${label}」预设`, `Applied "${label}" preset`)); } }, label)
              )
            ),
            h(
              "div",
              { className: "t3p-stage-composer", "data-rim": snap.rimIntensity, "data-rim-mode": effRimMode },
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
                          ? `${tr("实时", "Live")} 142.5 tok/s · ${tr("命中率", "Hit")} 94%`
                          : `${tr("均速", "Avg")} 118.0 tok/s · ${tr("命中率", "Hit")} 82%`
                      )
                    : null,
                  h(T3PVialCanvas, { h, React, metrics: previewMetrics, working: true, compacting: false, sensitivity: snap.vialSensitivity, variant: "mini", vialStyle: snap.vialStyle, isDark, accentTone: resolvedTone, stirSignal: 0, interactive: false }),
                  h("span", null, "45%")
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
          h("div", { className: "t3p-set-group-title" }, tr("背景与光学外观", "Backdrop & Optics")),
          h("div", { className: "t3p-set-card" }, g1Rows)
        )
      : null,
    g2Rows.length
      ? h(
          "div",
          {
            className: "t3p-set-group" + (focusGroup === "telemetry" ? " is-focus-flash" : ""),
            "data-t3p-set-group": "telemetry",
            "data-t3p-focus-flash": focusGroup === "telemetry" ? "1" : undefined,
          },
          h("div", { className: "t3p-set-group-title" }, tr("底栏、晶杯与大卡片", "Bar, Cup & Big Card")),
          h("div", { className: "t3p-set-card" }, g2Rows)
        )
      : null,
    g3Rows.length
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "workflow" },
          h("div", { className: "t3p-set-group-title" }, tr("自动压缩与工作流", "Compaction & Workflow")),
          h("div", { className: "t3p-set-card" }, g3Rows)
        )
      : null,
    showModsCard || showAdvCard || showConfigCard
      ? h(
          "div",
          { className: "t3p-set-group", "data-t3p-set-group": "system" },
          h("div", { className: "t3p-set-group-title" }, tr("模块与系统", "Modules & System")),
          h(
            "div",
            { className: "t3p-set-card" },
            showModsCard
              ? h(
                  "div",
                  { className: "t3p-set-row is-stacked", "data-t3p-mods-collapse": "1" },
                  h(
                    "button",
                    { type: "button", className: "t3p-collapse-hd", "aria-expanded": modsOpen || Boolean(q) ? "true" : "false", "data-t3p-mods-toggle": "1", onClick: () => setModsOpen((v) => !v) },
                    h("span", null, tr(`独立功能模块（${standaloneEnabled}/${standaloneMods.length} 已启用）`, `Standalone modules (${standaloneEnabled}/${standaloneMods.length} enabled)`)),
                    h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 500 } }, modsOpen || q ? tr("收起 ▴", "Hide ▴") : tr("展开 ▾", "Show ▾"))
                  ),
                  modsOpen || q
                    ? h(
                        "div",
                        { style: { borderTop: "1px solid var(--t3p-border)", paddingTop: "6px" } },
                        standaloneMods.map(([key, title, desc]) =>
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
              : null,
            showAdvCard
              ? h(
                  "div",
                  { className: "t3p-set-row is-stacked", "data-t3p-adv-collapse": "1" },
                  h(
                    "button",
                    { type: "button", className: "t3p-collapse-hd", "aria-expanded": advOpen || modOnly || Boolean(q) ? "true" : "false", "data-t3p-adv-toggle": "1", onClick: () => setAdvOpen((v) => !v) },
                    h("span", null, tr("高级选项", "Advanced")),
                    h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 500 } }, tr("速率小窗 · 指令按钮 · 边框 ▾", "Speed card · Snippets · Borders ▾"))
                  ),
                  advOpen || modOnly || q
                    ? h(
                        "div",
                        { style: { borderTop: "1px solid var(--t3p-border)", paddingTop: "6px" } },
                        h(
                          "div",
                          { className: "t3p-set-row" },
                          h("div", null, h("div", { style: { fontWeight: 600 } }, tr("独立速率小窗", "Standalone speed card")), h("div", { className: "t3p-set-desc" }, tr("开启后点击底栏速率/首字独立弹出测速卡", "Click TPS/TTFT to open compact throughput card"))),
                          h("button", { type: "button", role: "switch", "aria-checked": snap.speedCardEnabled ? "true" : "false", "aria-label": tr("独立速率小窗", "Standalone speed card"), "data-t3p-set-speed-card": "1", className: "t3p-switch" + (snap.speedCardEnabled ? " on" : ""), onClick: () => setSpeedCardEnabled(!snap.speedCardEnabled) })
                        ),
                        h(
                          "div",
                          { className: "t3p-set-row" },
                          h("div", null, h("div", { style: { fontWeight: 600 } }, tr("工具栏独立指令按钮", "Standalone snippets button")), h("div", { className: "t3p-set-desc" }, tr("默认关；右键晶杯即可弹出快捷指令", "Off by default — right-click the cup for snippets"))),
                          h("button", { type: "button", role: "switch", "aria-checked": snap.showQuickSnipBtn ? "true" : "false", "aria-label": tr("工具栏独立指令按钮", "Standalone snippets button"), "data-t3p-set-qsnip": "1", className: "t3p-switch" + (snap.showQuickSnipBtn ? " on" : ""), onClick: () => setShowQuickSnipBtn(!snap.showQuickSnipBtn) })
                        ),
                        h(
                          "div",
                          { className: "t3p-set-row" },
                          h("div", null, h("div", { style: { fontWeight: 600 } }, tr("交互按钮微光边框", "Interactive glow borders")), h("div", { className: "t3p-set-desc" }, tr("仅作用于卡片与抽屉按钮，底栏晶杯无外框", "Cards & dock buttons only; mini cup stays frameless"))),
                          h("button", { type: "button", role: "switch", "aria-checked": snap.prismBorders ? "true" : "false", "aria-label": tr("交互按钮微光边框", "Interactive glow borders"), "data-t3p-set-prism-borders": "1", className: "t3p-switch" + (snap.prismBorders ? " on" : ""), onClick: () => setPrismBorders(!snap.prismBorders) })
                        )
                      )
                    : null
                )
              : null,
            showConfigCard
              ? h(
                  "div",
                  { className: "t3p-set-row is-stacked", "data-t3p-config-io": "1" },
                  h(
                    "div",
                    { className: "t3p-set-line" },
                    h("div", null, h("div", { style: { fontWeight: 600 } }, tr("配置备份与状态", "Backup & status")), h("div", { className: "t3p-set-desc" }, tr("不含草稿与本地壁纸大图，仅导出开关与外观", "Excludes drafts & wallpaper bytes; exports prefs only"))),
                    h(
                      "div",
                      { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexWrap: "wrap", justifyContent: "flex-end" } },
                      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-cfg-export": "1", onClick: () => { const json = exportConfigJson(); setCfgText(json); setCfgMode("export"); t3pCopyText(json, showToast, tr("已复制配置 JSON", "Config JSON copied"), tr("已生成 JSON", "JSON ready")); } }, h(T3PIcon, { h, name: "download", size: 11 }), tr("导出", "Export")),
                      h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-cfg-import": "1", onClick: () => { setCfgText(""); setCfgMode(cfgMode === "import" ? null : "import"); } }, h(T3PIcon, { h, name: "upload", size: 11 }), tr("导入", "Import")),
                      h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-danger", "data-t3p-cfg-reset": "1", onClick: () => { cancelWallpaperTask(); resetAllConfig(); showToast(tr("已恢复默认设置", "Defaults restored")); } }, h(T3PIcon, { h, name: "reset", size: 11 }), tr("重置", "Reset"))
                    )
                  ),
                  cfgMode
                    ? h(
                        "div",
                        { className: "t3p-snip-editor", style: { marginTop: "6px" }, "data-t3p-cfg-box": cfgMode },
                        h("textarea", { className: "t3p-textarea t3p-mono", rows: 4, value: cfgText, placeholder: '{"canvasBackdrop":"paper","accentTone":"auto"}', onChange: (e) => setCfgText(e.target.value) }),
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
                    { className: "t3p-set-inline-sub" },
                    h("span", { className: "t3p-pill " + (pingInfo && pingInfo.ok ? "ok" : "") }, pingInfo ? (pingInfo.ok ? tr("后台 就绪", "Radar Ready") : tr("后台 离线", "Radar Offline")) : tr("检测中", "Checking")),
                    h(
                      "div",
                      { style: { display: "inline-flex", alignItems: "center", gap: "6px" } },
                      h("span", { className: "t3p-kbd" }, shortcutLabel),
                      !inDock ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => openToolbox("context") }, tr("打开", "Open")) : null
                    )
                  )
                )
              : null
          )
        )
      : null,
    !g1Rows.length && !g2Rows.length && !g3Rows.length && !showModsCard && !showAdvCard && !showConfigCard
      ? h("div", { className: "t3p-empty" }, modOnly ? tr("当前没有已修改的设置项。", "No modified settings yet.") : tr("没有匹配的设置项。", "No matching settings."))
      : null
  );
}

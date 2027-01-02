// T3 Prism v0.22.3 — Refactored 4-Group Scheme-A Settings View (Porcelain Blue Default, Wallpaper Scrim, Global Hit Rate).
// Loaded in strict mode after effort.js and before web.js. Zero external dependencies.

const T3P_WALLPAPER_MIME_RE = /^image\/(png|jpeg|jpg|webp|gif|avif)$/i;
const T3P_WALLPAPER_DATA_RE = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;

function t3pProcessWallpaperFile(file, onDone, onError, opts = {}) {
  let cancelled = false;
  let reader = null;
  let img = null;
  const maxSide = Number(opts?.maxSide) > 0 ? Number(opts.maxSide) : 1920;
  const maxRawChars = Number(opts?.maxRawChars) > 0 ? Number(opts.maxRawChars) : 900_000;
  const maxOutChars = Number(opts?.maxOutChars) > 0 ? Number(opts.maxOutChars) : 1_300_000;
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
        if (iw <= maxSide && ih <= maxSide && raw.length <= maxRawChars) {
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
        if (!out.startsWith("data:image/webp") || out.length > maxOutChars - 20_000) {
          out = canvas.toDataURL("image/jpeg", 0.82);
        }
        if (out.length > maxOutChars - 20_000) {
          out = canvas.toDataURL("image/jpeg", 0.68);
        }
        canvas.width = 0;
        canvas.height = 0;
        if (out.length <= maxOutChars && T3P_WALLPAPER_DATA_RE.test(out)) {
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
    setEyeCare,
    toggleEyeCare,
    setEyeCareTint,
    setEyeCareSoftInk,
    setEyeCareNight,
    setReadingPolish,
    setReadingScale,
    setReadingMeasure,
    setQuietDiff,
    setQuietSteps,
    setTildeGuard,
    setUiRadius,
    setCodeFont,
    setCodeLigatures,
    setCodeLineNumbers,
    openInPageFind,
    setUserBubbleStyle,
    setThoughtTransCfg,
    testThoughtTranslate,
    setHomeStudioMode,
    setHomeGreetingName,
    setHomeHeatmapSpan,
    setComposerSurface,
    setComposerBgScrim,
    setComposerBgData,
    setEffortStyle,
    toggleFocusMode,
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
    setQuotaScope,
    setHiddenQuotaGroups,
    setGuardThreshold,
    setAutoCompact,
    setSmartDistill,
    setCapsuleBudgetPreset,
    setCacheBreakOpportunistic,
    getMcpConfigSnippet,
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
  const compFileRef = React.useRef(null);
  const wallpaperTaskRef = React.useRef(null);
  const compImgTaskRef = React.useRef(null);
  const aliveRef = React.useRef(true);
  const wallpaperOpSeqRef = React.useRef(0);
  const compImgOpSeqRef = React.useRef(0);
  const [pingInfo, setPingInfo] = React.useState(null);
  const [cfgMode, setCfgMode] = React.useState(null);
  const [cfgText, setCfgText] = React.useState("");
  const [cfgImporting, setCfgImporting] = React.useState(false);
  const [secOrderOpen, setSecOrderOpen] = React.useState(false);
  const [modsOpen, setModsOpen] = React.useState(false);
  const [advOpen, setAdvOpen] = React.useState(false);
  const [mcpOpen, setMcpOpen] = React.useState(false);
  const [mcpProfile, setMcpProfile] = React.useState("minimal");
  const [mcpSnippet, setMcpSnippet] = React.useState("");
  const [mcpRulesSnippet, setMcpRulesSnippet] = React.useState("");
  const [mcpSnippetProfile, setMcpSnippetProfile] = React.useState("");
  const [mcpLoading, setMcpLoading] = React.useState(false);
  const [mcpPlaceholder, setMcpPlaceholder] = React.useState(true);
  const [mcpNodeMin, setMcpNodeMin] = React.useState("22.5");
  const [mcpError, setMcpError] = React.useState("");
  const [stageActive, setStageActive] = React.useState(true);
  const [stageVisible, setStageVisible] = React.useState(true);
  const stageRef = React.useRef(null);
  const stageWakeTimerRef = React.useRef(null);
  const wakeStage = React.useCallback(() => {
    setStageActive(true);
    if (stageWakeTimerRef.current) window.clearTimeout(stageWakeTimerRef.current);
    stageWakeTimerRef.current = window.setTimeout(() => {
      stageWakeTimerRef.current = null;
      if (aliveRef.current) setStageActive(false);
    }, 1800);
  }, []);
  React.useEffect(() => {
    wakeStage();
    return () => {
      if (stageWakeTimerRef.current) window.clearTimeout(stageWakeTimerRef.current);
    };
  }, [snap.canvasBackdrop, snap.accentTone, snap.vialStyle, snap.vialSensitivity, snap.rimMode, snap.rimIntensity, snap.composerSurface, wakeStage]);
  const [setQuery, setSetQuery] = React.useState("");
  const [modOnly, setModOnly] = React.useState(false);
  const [stageOpen, setStageOpen] = React.useState(true);
  const stageMounted = (!setQuery.trim() && !modOnly) && (!inDock || stageOpen);
  React.useEffect(() => {
    if (!stageMounted) return;
    const el = stageRef.current;
    if (!el || typeof IntersectionObserver !== "function") {
      setStageVisible(true);
      return;
    }
    const io = new IntersectionObserver((entries) => {
      const ent = entries && entries[0];
      if (ent) setStageVisible(Boolean(ent.isIntersecting));
    }, { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [stageMounted]);
  const mcpReqSeqRef = React.useRef(0);
  const loadMcpSnippet = React.useCallback(async (prof) => {
    if (typeof getMcpConfigSnippet !== "function") return { ok: false, snippet: "", agentRulesSnippet: "", error: "unavailable" };
    const targetProf = prof === "full" ? "full" : "minimal";
    const reqSeq = ++mcpReqSeqRef.current;
    setMcpLoading(true);
    setMcpError("");
    try {
      const res = await getMcpConfigSnippet(targetProf);
      if (aliveRef.current && reqSeq === mcpReqSeqRef.current && res && res.snippet) {
        setMcpSnippet(res.snippet);
        setMcpRulesSnippet(typeof res.agentRulesSnippet === "string" ? res.agentRulesSnippet : "");
        setMcpSnippetProfile(targetProf);
        setMcpPlaceholder(res.pathIsPlaceholder !== false);
        setMcpNodeMin(String(res.nodeMinVersion || "22.5"));
        return { ok: true, ...res };
      }
      if (aliveRef.current && reqSeq === mcpReqSeqRef.current) setMcpError("empty_response");
      return { ok: false, snippet: "", agentRulesSnippet: "", error: "empty_response" };
    } catch (err) {
      const msg = String(err?.message || "load_failed");
      if (aliveRef.current && reqSeq === mcpReqSeqRef.current) setMcpError(msg);
      return { ok: false, snippet: "", agentRulesSnippet: "", error: msg };
    } finally {
      if (aliveRef.current && reqSeq === mcpReqSeqRef.current) setMcpLoading(false);
    }
  }, [getMcpConfigSnippet]);
  const [focusGroup, setFocusGroup] = React.useState(null);
  const [activeJump, setActiveJump] = React.useState("appearance");
  const [resetArmed, setResetArmed] = React.useState(false);
  const resetTimerRef = React.useRef(null);
  const focusTimerRef = React.useRef(null);

  const jumpToGroup = (gid) => {
    setActiveJump(gid);
    setFocusGroup(gid);
    if (focusTimerRef.current) window.clearTimeout(focusTimerRef.current);
    focusTimerRef.current = window.setTimeout(() => {
      focusTimerRef.current = null;
      if (aliveRef.current) setFocusGroup(null);
    }, 900);
    try {
      const el = document.querySelector(`[data-t3p-set-group="${gid}"]`);
      el?.scrollIntoView?.({ behavior: "smooth", block: "start" });
    } catch {}
  };

  React.useEffect(() => {
    if (snap.settingsFocus !== "telemetry") return undefined;
    state.settingsFocus = null;
    setActiveJump("telemetry");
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
  const cancelCompImgTask = () => {
    compImgOpSeqRef.current += 1;
    if (compImgTaskRef.current) {
      compImgTaskRef.current();
      compImgTaskRef.current = null;
    }
  };

  React.useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      cancelWallpaperTask();
      cancelCompImgTask();
      if (resetTimerRef.current) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
      if (focusTimerRef.current) {
        window.clearTimeout(focusTimerRef.current);
        focusTimerRef.current = null;
      }
    };
  }, []);

  const isDark = t3pUseDarkMode(React);
  const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
  const effRimMode = snap.rimMode === "prism" ? "ridge" : snap.rimMode;
  const effBackdrop = ["native", "aurora", "grid", "wallpaper", "porcelain", "ceramic", "obsidian", "mica"].includes(snap.canvasBackdrop) ? snap.canvasBackdrop : "porcelain";
  const effEffortStyle = ["starlight", "crystal", "auto"].includes(snap.effortStyle) ? snap.effortStyle : "starlight";
  const effHomeMode = ["auto", "full", "compact", "off"].includes(snap.homeStudioMode) ? snap.homeStudioMode : "auto";
  const effCompSurface = ["solid", "corner-tint", "frosted", "image"].includes(snap.composerSurface) ? snap.composerSurface : "solid";
  const effCompScrim = Number.isFinite(Number(snap.composerBgScrim)) ? Math.round(t3pClamp(Number(snap.composerBgScrim), 55, 92)) : 78;
  const hasCompBg = Boolean(snap.composerBgData && T3P_WALLPAPER_DATA_RE.test(snap.composerBgData));
  const effHeatmapSpan = String(snap.homeHeatmapSpan || "182") === "90" ? "90" : "182";
  const effEyeTint = ["sage", "mist", "ivory"].includes(snap.eyeCareTint) ? snap.eyeCareTint : "mist";
  const effQuotaScope = ["current", "all", "hide"].includes(snap.quotaScope) ? snap.quotaScope : "current";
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

  // Deduplicated 13 independent module switches (vial/rim/guard live directly inside Groups 1-3).
  const standaloneMods = [
    ["effortSlider", tr("星光推理滑块", "Starlight Effort Slider"), tr("按模型原色联动的纯英文能量滑轨，关闭恢复原控件", "Carrier-matched English energy rail; off restores native control")],
    ["homeStudio", tr("空会话首页概览", "Home Studio"), tr("黄金居中 6 宫格、26 周 / 90 天热力图与压缩中枢（零耦合额度面板）", "Centered 6-KPI card, 26w / 90d heatmap & compression hub (zero quota coupling)")],
    ["caret", tr("丝滑惯性光标", "Smooth Caret"), tr("输入区阻尼平滑光学光标，静止自动隐身", "Spring-damped optical caret; hides when idle")],
    ["feather", tr("墨水渐显吐字", "Ink Stream Feather"), tr("基于原生 CSS.highlights 零节点 5 阶柔和浮现", "Zero-node 5-step CSS.highlights fade while streaming")],
    ["focusGuard", tr("流式防抢焦点", "Focus Guard"), tr("流式输出期间不夺光标，切会话自动备份草稿", "Prevents focus drop while streaming and protects drafts")],
    ["selbar", tr("划词浮条与批注篮", "Selection Bar & Notes"), tr("划选消息浮出「追问 / 批注 / 存条 / 复制」，支持打包填入", "Floating Ask / Note / Save / Copy pill with batched notes")],
    ["codefold", tr("长代码折叠", "Code Fold"), tr("≥18 行代码块自动加吸顶计数与一键折叠/复制", "Sticky count, Fold & Copy strip on >=18-line code blocks")],
    ["turnbar", tr("轮次导航条", "Turn Bar"), tr("长对话右侧极细刻度轨，悬停预览、点击秒跳", "Right-edge turn ticks with hover preview & jump")],
    ["middleScroll", tr("中键丝滑巡航滚屏", "Middle-Button Autoscroll"), tr("默认关；Windows 长对话按中键平滑匀速滚屏", "Off by default; smooth middle-click cruise scrolling")],
    ["thoughtTranslate", tr("思考过程英译中", "Reasoning Translator"), tr("默认关；开启后将英文思考段译为中文/双语（发前自动脱敏）", "Off by default; translates English reasoning to ZH (redacts secrets)")],
    ["snippets", tr("快捷指令", "Quick Snippets"), tr("多 Agent 派单卡、软预算标签与 JSON 导入导出", "Multi-agent templates, budget pills & JSON import/export")],
    ["threads", tr("会话雷达", "Thread Radar"), tr("顶部 3 枚态势摘要胶囊 + 模型原色筛选", "3 live summary pills & carrier color dots")],
    ["radar", tr("系统体检", "System Radar"), tr("运行态自检条 + 只读 Skills/Workflows/MCP/Git", "Runtime self-check & read-only workspace scan")],
  ];
  const standaloneEnabled = standaloneMods.filter(([k]) => Boolean(snap.modules && snap.modules[k])).length;
  const modDiffMap = {};
  standaloneMods.forEach(([k]) => {
    modDiffMap["mod_" + k] = Boolean(snap.modules && snap.modules[k]) !== Boolean(DEFAULT_MODULES[k]);
  });
  const modifiedModKeys = standaloneMods.map(([k]) => k).filter((k) => modDiffMap["mod_" + k]);

  const isModMap = {
    canvasBackdrop: effBackdrop !== DEFAULT_CFG.canvasBackdrop,
    backdropIntensity: effBgInt !== DEFAULT_CFG.backdropIntensity,
    wallpaperScrim: effScrim !== DEFAULT_CFG.wallpaperScrim,
    wallpaperData: hasWallpaper,
    eyeCare: Boolean(snap.eyeCare) !== DEFAULT_CFG.eyeCare,
    eyeCareTint: effEyeTint !== DEFAULT_CFG.eyeCareTint,
    eyeCareSoftInk: snap.eyeCareSoftInk !== DEFAULT_CFG.eyeCareSoftInk,
    eyeCareNight: Boolean(snap.eyeCareNight) !== DEFAULT_CFG.eyeCareNight,
    readingPolish: snap.readingPolish !== DEFAULT_CFG.readingPolish,
    readingScale: (snap.readingScale || "standard") !== (DEFAULT_CFG.readingScale || "standard"),
    readingMeasure: (snap.readingMeasure || "wide") !== (DEFAULT_CFG.readingMeasure || "wide"),
    quietDiff: (snap.quietDiff !== false) !== (DEFAULT_CFG.quietDiff !== false),
    quietSteps: (snap.quietSteps !== false) !== (DEFAULT_CFG.quietSteps !== false),
    tildeGuard: (snap.tildeGuard !== false) !== (DEFAULT_CFG.tildeGuard !== false),
    uiRadius: (snap.uiRadius || "standard") !== (DEFAULT_CFG.uiRadius || "standard"),
    codeFont: (snap.codeFont || "default") !== (DEFAULT_CFG.codeFont || "default"),
    codeLigatures: (snap.codeLigatures !== false) !== (DEFAULT_CFG.codeLigatures !== false),
    userBubbleStyle: (snap.userBubbleStyle || "native") !== (DEFAULT_CFG.userBubbleStyle || "native"),
    homeStudioMode: effHomeMode !== (DEFAULT_CFG.homeStudioMode || "auto"),
    homeGreetingName: Boolean(snap.homeGreetingName),
    homeHeatmapSpan: effHeatmapSpan !== "182",
    composerSurface: effCompSurface !== "solid",
    composerBgScrim: effCompScrim !== 78,
    composerBgData: hasCompBg,
    effortStyle: effEffortStyle !== (DEFAULT_CFG.effortStyle || "starlight"),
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
    quotaScope: effQuotaScope !== DEFAULT_CFG.quotaScope,
    hiddenQuotaGroups: Array.isArray(snap.hiddenQuotaGroups) && snap.hiddenQuotaGroups.length > 0,
    guardThreshold: snap.guardThreshold !== DEFAULT_CFG.guardThreshold,
    autoCompact: snap.autoCompact !== DEFAULT_CFG.autoCompact,
    smartDistill: Boolean(snap.smartDistill) !== DEFAULT_CFG.smartDistill,
    capsuleBudgetPreset: (snap.capsuleBudgetPreset || "auto") !== (DEFAULT_CFG.capsuleBudgetPreset || "auto"),
    cacheBreakOpportunistic: Boolean(snap.cacheBreakOpportunistic) !== Boolean(DEFAULT_CFG.cacheBreakOpportunistic),
    dockMode: snap.dockMode !== DEFAULT_CFG.dockMode,
    showQuickSnipBtn: snap.showQuickSnipBtn !== DEFAULT_CFG.showQuickSnipBtn,
    draftBadge: snap.draftBadge !== DEFAULT_CFG.draftBadge,
    lowQuotaRimBreath: snap.lowQuotaRimBreath !== DEFAULT_CFG.lowQuotaRimBreath,
    draftAutoSave: snap.draftAutoSave !== DEFAULT_CFG.draftAutoSave,
    ...modDiffMap,
  };
  const modifiedCount = Object.values(isModMap).filter(Boolean).length;
  const appearanceModKeys = [
    "canvasBackdrop",
    "backdropIntensity",
    "wallpaperScrim",
    "wallpaperData",
    "composerSurface",
    "composerBgScrim",
    "composerBgData",
    "eyeCare",
    "eyeCareTint",
    "eyeCareSoftInk",
    "eyeCareNight",
    "readingPolish",
    "readingScale",
    "readingMeasure",
    "quietDiff",
    "quietSteps",
    "tildeGuard",
    "uiRadius",
    "codeFont",
    "codeLigatures",
    "userBubbleStyle",
    "effortStyle",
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
    canvasBackdrop: () => { cancelWallpaperTask(); setCanvasBackdrop?.("porcelain"); },
    backdropIntensity: () => setBackdropIntensity?.("standard"),
    wallpaperScrim: () => setWallpaperScrim?.(80),
    wallpaperData: () => { cancelWallpaperTask(); setWallpaperData?.(""); },
    eyeCare: () => setEyeCare?.(false),
    eyeCareTint: () => setEyeCareTint?.("mist"),
    eyeCareSoftInk: () => setEyeCareSoftInk?.(true),
    eyeCareNight: () => setEyeCareNight?.(false),
    readingPolish: () => setReadingPolish?.(true),
    readingScale: () => setReadingScale?.("standard"),
    readingMeasure: () => setReadingMeasure?.("wide"),
    quietDiff: () => setQuietDiff?.(true),
    quietSteps: () => setQuietSteps?.(true),
    tildeGuard: () => setTildeGuard?.(true),
    uiRadius: () => setUiRadius?.("standard"),
    codeFont: () => setCodeFont?.("default"),
    codeLigatures: () => setCodeLigatures?.(true),
    userBubbleStyle: () => setUserBubbleStyle?.("native"),
    homeStudioMode: () => setHomeStudioMode?.("auto"),
    homeGreetingName: () => setHomeGreetingName?.(""),
    homeHeatmapSpan: () => setHomeHeatmapSpan?.("182"),
    composerSurface: () => setComposerSurface?.("solid"),
    composerBgScrim: () => setComposerBgScrim?.(78),
    composerBgData: () => { cancelCompImgTask(); setComposerBgData?.(""); },
    effortStyle: () => setEffortStyle?.("starlight"),
    vialStyle: () => setVialStyle("tube"),
    accentTone: () => setAccentTone("cobalt"),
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
    quotaScope: () => { setQuotaScope?.("current"); setShowQuotaRow(true); },
    hiddenQuotaGroups: () => setHiddenQuotaGroups([]),
    guardThreshold: () => setGuardThreshold("85"),
    autoCompact: () => setAutoCompact(true),
    smartDistill: () => setSmartDistill?.(false),
    capsuleBudgetPreset: () => setCapsuleBudgetPreset?.("auto"),
    cacheBreakOpportunistic: () => setCacheBreakOpportunistic?.(false),
    dockMode: () => setDockMode("dock"),
    showQuickSnipBtn: () => setShowQuickSnipBtn(false),
    draftBadge: () => setDraftBadge(true),
    lowQuotaRimBreath: () => setLowQuotaRimBreath(false),
    draftAutoSave: () => setDraftAutoSave(true),
  };
  standaloneMods.forEach(([k]) => {
    resetFns["mod_" + k] = () => {
      if (Boolean(snap.modules && snap.modules[k]) !== Boolean(DEFAULT_MODULES[k])) toggleModule(k);
    };
  });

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
    ["native", isDark ? tr("原生默认", "Default") : tr("原生纯白", "Default")],
    ["grid", tr("精密晶格", "Optic Grid")],
    ["aurora", tr("冷极光", "Aurora Mist")],
    ["wallpaper", tr("壁纸+遮罩", "Wallpaper")],
  ];
  const coverDefs = [
    ["porcelain", tr("清瓷", "Porcelain")],
    ["ceramic", tr("暖陶", "Ceramic")],
    ["obsidian", tr("曜石", "Obsidian")],
    ["mica", tr("云母", "Mica")],
  ];
  const activeBackdropLabel = ([...backdropDefs, ...coverDefs].find(([id]) => id === effBackdrop) || coverDefs[0])[1];
  const eyeTintDefs = [
    ["mist", tr("柔灰蓝", "Cool Mist")],
    ["ivory", tr("轻象牙", "Ivory")],
    ["sage", tr("青雾", "Sage")],
  ];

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

  const onPickComposerBg = (ev) => {
    const file = ev.target && ev.target.files ? ev.target.files[0] : null;
    if (ev.target) ev.target.value = "";
    if (!file) return;
    cancelCompImgTask();
    const opSeq = compImgOpSeqRef.current;
    compImgTaskRef.current = t3pProcessWallpaperFile(
      file,
      (dataUrl) => {
        compImgTaskRef.current = null;
        if (!aliveRef.current || compImgOpSeqRef.current !== opSeq) return;
        setComposerBgData?.(dataUrl);
        setComposerSurface?.("image");
        showToast(tr("已应用输入框局部底图", "Composer image applied"));
      },
      (reason) => {
        compImgTaskRef.current = null;
        if (!aliveRef.current || compImgOpSeqRef.current !== opSeq) return;
        if (reason === "type") showToast(tr("仅支持 PNG / JPG / WebP / GIF / AVIF 图片", "Supports PNG, JPG, WebP, GIF, or AVIF only"));
        else if (reason === "size") showToast(tr("图片过大，压缩后仍超 850KB 限制", "Image exceeds 850KB limit"));
        else showToast(tr("读取图片失败，请重试", "Could not read image"));
      },
      { maxSide: 1200, maxRawChars: 650_000, maxOutChars: 880_000 }
    );
  };

  const toneOrder = ["auto", "cobalt", "amber", "platinum", "iris", "indigo", "mono"];
  const activeToneText =
    snap.accentTone === "auto"
      ? `${toneLabels.auto} · ${toneLabels[resolvedTone] || toneLabels.cobalt}`
      : toneLabels[snap.accentTone] || toneLabels.cobalt;

  // ---------- Group 1: 背景与光学外观 ----------
  const showBgIntensitySub =
    (effBackdrop !== "native" && effBackdrop !== "wallpaper") ||
    Boolean(q && /intensity|soft|vivid|氛围|浓度/i.test(q)) ||
    (modOnly && isModMap.backdropIntensity);
  const showEyeCareSub =
    Boolean(snap.eyeCare) ||
    Boolean(q && /tint|soft|night|青雾|柔灰|轻象牙|柔对比|夜间/i.test(q)) ||
    (modOnly && (isModMap.eyeCareTint || isModMap.eyeCareSoftInk || isModMap.eyeCareNight));
  const showRimSub =
    effRimMode !== "off" ||
    Boolean(q && /intensity|glow|breath|强度|红晕|低余量/i.test(q)) ||
    (modOnly && (isModMap.rimIntensity || isModMap.lowQuotaRimBreath));
  const visibleSecCount = snap.popoverSections.filter((s) => s.visible).length;
  const secOrderExpanded = secOrderOpen || Boolean(q && "排序 区块 order section 趋势".includes(q));
  const modsExpanded = modsOpen || modOnly || Boolean(q);
  const advExpanded = advOpen || modOnly || Boolean(q);

  const g1Rows = [
    rowMatch(["canvasBackdrop", "backdropIntensity", "wallpaperData", "wallpaperScrim"], tr("画布背景", "Canvas backdrop"), tr("默认清瓷蓝（零偏黄），可切原生纯白、氛围底或本地壁纸", "Default Porcelain Blue (zero yellow); switch to plain white, moods, or local wallpaper"), "backdrop porcelain aurora grid native wallpaper intensity soft vivid 背景 清瓷 蓝 纯白 极光 晶格 壁纸 遮罩 氛围 浓度")
      ? h(
          "div",
          { key: "canvasBackdrop", className: "t3p-set-row is-stacked", "data-t3p-set-row": "canvasBackdrop" },
          h(
            "div",
            { className: "t3p-orb-hd", style: { width: "100%" } },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("画布背景", "Canvas backdrop")), resetDot(["canvasBackdrop", "backdropIntensity", "wallpaperData", "wallpaperScrim"]))),
            h("span", { className: "t3p-orb-active-name", "data-t3p-active-backdrop-label": "1" }, activeBackdropLabel)
          ),
          h(
            "div",
            { className: "t3p-cover-grid", role: "group", "aria-label": tr("光学主题封面画廊", "Optical Theme Gallery"), "data-t3p-cover-gallery": "1" },
            coverDefs.map(([id, label]) =>
              h(
                "button",
                {
                  key: id,
                  type: "button",
                  className: "t3p-cover-tile is-" + id + (effBackdrop === id ? " active" : ""),
                  "data-t3p-set-backdrop": id,
                  "aria-pressed": effBackdrop === id ? "true" : "false",
                  onClick: () => { cancelWallpaperTask(); setCanvasBackdrop?.(id); },
                },
                h("span", { className: "t3p-cover-lbl" }, label)
              )
            )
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
          showBgIntensitySub
            ? h(
                "div",
                { className: "t3p-set-subwell", "data-t3p-bg-intensity-well": "1" },
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("氛围浓度", "Backdrop intensity")),
                  h("div", { className: "t3p-seg" }, [["soft", tr("柔", "Soft")], ["standard", tr("标", "Mid")], ["vivid", tr("浓", "Rich")]].map(([val, label]) =>
                    h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effBgInt === val ? " active" : ""), "data-t3p-set-bg-intensity": val, onClick: () => setBackdropIntensity?.(val) }, label)
                  ))
                )
              )
            : null,
          effBackdrop === "wallpaper"
            ? h(
                "div",
                { className: "t3p-set-subwell t3p-wp-controls", "data-t3p-wallpaper-controls": "1" },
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
    rowMatch(["eyeCare", "eyeCareTint", "eyeCareSoftInk", "eyeCareNight"], tr("独立护眼模式", "Optical eye care"), tr("叠加在任意背景上，零发黄且不滤镜代码/品牌色", "Overlays any backdrop without yellowing code or brand accents"), "eyecare eye care sage mist ivory night focus soft ink 护眼 青雾 柔灰 轻象牙 夜间 专注 柔对比")
      ? h(
          "div",
          { key: "eyeCareBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "eyeCare" },
          h(
            "div",
            { className: "t3p-set-line" },
            h(
              "div",
              { className: "t3p-set-meta" },
              h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("独立护眼模式", "Optical eye care")), h("span", { className: "t3p-set-tag" }, "Alt+Shift+Z"), resetDot(["eyeCare", "eyeCareTint", "eyeCareSoftInk", "eyeCareNight"])),
              !showEyeCareSub
                ? h("div", { className: "t3p-set-desc" }, tr("叠加在任意背景上，零发黄且不滤镜代码/品牌色", "Overlays any backdrop without yellowing code or brand accents"))
                : null
            ),
            h("button", { type: "button", role: "switch", "aria-checked": snap.eyeCare ? "true" : "false", "aria-label": tr("独立护眼模式", "Optical eye care"), "data-t3p-set-eyecare": "1", className: "t3p-switch" + (snap.eyeCare ? " on" : ""), onClick: () => (toggleEyeCare ? toggleEyeCare() : setEyeCare?.(!snap.eyeCare)) })
          ),
          showEyeCareSub
            ? h(
                "div",
                { className: "t3p-set-subwell", "data-t3p-eyecare-sub": "1" },
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("护眼底色", "Tint")),
                  h("div", { className: "t3p-seg" }, eyeTintDefs.map(([val, label]) =>
                    h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effEyeTint === val ? " active" : ""), "data-t3p-set-eye-tint": val, onClick: () => { setEyeCareTint?.(val); if (!snap.eyeCare) setEyeCare?.(true); } }, label)
                  ))
                ),
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h(
                    "div",
                    { className: "t3p-inline-pair" },
                    h("span", { className: "t3p-set-desc" }, tr("字面柔对比", "Soft ink")),
                    h("button", { type: "button", role: "switch", "aria-checked": snap.eyeCareSoftInk !== false ? "true" : "false", "aria-label": tr("字面柔对比", "Soft ink"), "data-t3p-set-soft-ink": "1", className: "t3p-switch" + (snap.eyeCareSoftInk !== false ? " on" : ""), onClick: () => setEyeCareSoftInk?.(snap.eyeCareSoftInk === false) })
                  ),
                  h(
                    "div",
                    { className: "t3p-inline-pair" },
                    h("span", { className: "t3p-set-desc" }, tr("夜间 21–07", "Night 21–07")),
                    h("button", { type: "button", role: "switch", "aria-checked": snap.eyeCareNight ? "true" : "false", "aria-label": tr("夜间自动护眼", "Night eye care schedule"), "data-t3p-set-eye-night": "1", className: "t3p-switch" + (snap.eyeCareNight ? " on" : ""), onClick: () => setEyeCareNight?.(!snap.eyeCareNight) })
                  )
                )
              )
            : null
        )
      : null,
    rowMatch(["readingPolish", "readingScale", "readingMeasure", "codeLineNumbers"], tr("精排版阅读增强", "Reading polish"), tr("中文行距、标题大纲、页内查找、代码行号与宽表阴影", "CJK rhythm, outline, find, line numbers & table shadows"), "reading polish code pill quote table scale measure 72ch outline find line numbers 精排版 阅读 增强 代码 表格 字号 行宽 舒阅 大纲 查找 行号")
      ? h(
          "div",
          { key: "readingPolish", className: "t3p-set-row is-stacked", "data-t3p-set-row": "readingPolish" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("精排版阅读增强", "Reading polish")), resetDot(["readingPolish", "readingScale", "readingMeasure", "codeLineNumbers"])), h("div", { className: "t3p-set-desc" }, tr("中文行距、标题大纲、页内查找、代码行号与宽表阴影", "CJK rhythm, outline, find, line numbers & table shadows"))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.readingPolish !== false ? "true" : "false", "aria-label": tr("精排版阅读增强", "Reading polish"), "data-t3p-set-reading-polish": "1", className: "t3p-switch" + (snap.readingPolish !== false ? " on" : ""), onClick: () => setReadingPolish?.(snap.readingPolish === false) })
          ),
          snap.readingPolish !== false
            ? h(
                "div",
                { className: "t3p-set-subwell", "data-t3p-reading-sub": "1" },
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("阅读字号", "Prose size")),
                  h("div", { className: "t3p-seg" }, [["standard", tr("标准", "Std")], ["comfort", tr("舒适", "Mid")], ["large", tr("大字", "Lg")]].map(([val, label]) =>
                    h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.readingScale || "standard") === val ? " active" : ""), "data-t3p-set-reading-scale": val, onClick: () => setReadingScale?.(val) }, label)
                  ))
                ),
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("行宽", "Measure")),
                  h("div", { className: "t3p-seg" }, [["wide", tr("全宽", "Full")], ["focused", tr("舒阅", "72ch")]].map(([val, label]) =>
                    h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.readingMeasure || "wide") === val ? " active" : ""), "data-t3p-set-reading-measure": val, onClick: () => setReadingMeasure?.(val) }, label)
                  ))
                ),
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h(
                    "div",
                    { className: "t3p-inline-pair" },
                    h("span", { className: "t3p-set-desc" }, tr("代码行号", "Line numbers")),
                    h("button", { type: "button", role: "switch", "aria-checked": snap.codeLineNumbers !== false ? "true" : "false", "aria-label": tr("代码行号", "Line numbers"), "data-t3p-set-code-lines": "1", className: "t3p-switch" + (snap.codeLineNumbers !== false ? " on" : ""), onClick: () => setCodeLineNumbers?.(snap.codeLineNumbers === false) })
                  ),
                  h(
                    "button",
                    { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-open-find": "1", title: "Ctrl+Alt+F / Alt+Shift+F", onClick: () => openInPageFind?.() },
                    tr("查找", "Find")
                  )
                )
              )
            : null
        )
      : null,
    rowMatch("quietDiff", tr("静谧 Diff 细轨", "Quiet Diff rails"), tr("2.5px 翡翠/玫瑰细边替代整块高饱和色底", "Calm 2.5px emerald/rose rails without neon fills"), "diff rail quiet emerald rose 代码 差异 细轨 翡翠 玫瑰")
      ? h(
          "div",
          { key: "quietDiff", className: "t3p-set-row", "data-t3p-set-row": "quietDiff" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("静谧 Diff 细轨", "Quiet Diff rails")), resetDot("quietDiff")), h("div", { className: "t3p-set-desc" }, tr("2.5px 翡翠/玫瑰细边替代整块高饱和色底", "Calm 2.5px emerald/rose rails without neon fills"))),
          h("button", { type: "button", role: "switch", "aria-checked": snap.quietDiff !== false ? "true" : "false", "aria-label": tr("静谧 Diff 细轨", "Quiet Diff rails"), "data-t3p-set-quiet-diff": "1", className: "t3p-switch" + (snap.quietDiff !== false ? " on" : ""), onClick: () => setQuietDiff?.(snap.quietDiff === false) })
        )
      : null,
    rowMatch(["quietSteps", "tildeGuard"], tr("步骤流去硬框与单 ~ 护栏", "Clean steps & ~ guard"), tr("简化工具卡片边框，防止 ~45% 误标删除线", "Softer timeline frames & prevents ~45% strikethrough"), "steps quiet tilde strikethrough 步骤 工具 边框 波浪线 删除线")
      ? h(
          "div",
          { key: "flowPolish", className: "t3p-set-row is-stacked", "data-t3p-set-row": "quietSteps" },
          h(
            "div",
            { className: "t3p-set-inline-sub" },
            h(
              "div",
              { className: "t3p-inline-pair" },
              h("span", { className: "t3p-set-desc" }, tr("步骤去硬框", "Clean steps")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.quietSteps !== false ? "true" : "false", "aria-label": tr("步骤流去硬框", "Clean steps"), "data-t3p-set-quiet-steps": "1", className: "t3p-switch" + (snap.quietSteps !== false ? " on" : ""), onClick: () => setQuietSteps?.(snap.quietSteps === false) })
            ),
            h(
              "div",
              { className: "t3p-inline-pair" },
              h("span", { className: "t3p-set-desc" }, tr("单 ~ 防误删", "~ range guard")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.tildeGuard !== false ? "true" : "false", "aria-label": tr("单波浪线防误删", "Single-tilde guard"), "data-t3p-set-tilde-guard": "1", className: "t3p-switch" + (snap.tildeGuard !== false ? " on" : ""), onClick: () => setTildeGuard?.(snap.tildeGuard === false) })
            )
          )
        )
      : null,
    rowMatch(["uiRadius", "codeFont", "codeLigatures", "userBubbleStyle"], tr("圆角、代码字体与用户气泡", "Radius, font & bubbles"), tr("3 档全局圆角、等宽字体/连字与轻棱镜气泡", "3 radii, mono fonts/ligatures & prism user bubble"), "radius font cascadia jetbrains fira ligature bubble 圆角 字体 连字 气泡 棱镜")
      ? h(
          "div",
          { key: "surfaceCraft", className: "t3p-set-row is-stacked", "data-t3p-set-row": "uiRadius" },
          h(
            "div",
            { className: "t3p-set-title-line" },
            h("span", { style: { fontWeight: 600 } }, tr("圆角、字体与气泡", "Radius, font & bubble")),
            resetDot(["uiRadius", "codeFont", "codeLigatures", "userBubbleStyle"])
          ),
          h(
            "div",
            { className: "t3p-set-subwell" },
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("圆角", "Radius")),
              h("div", { className: "t3p-seg" }, [["compact", tr("利落", "Crisp")], ["standard", tr("默认", "Std")], ["soft", tr("柔和", "Soft")]].map(([val, label]) =>
                h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.uiRadius || "standard") === val ? " active" : ""), "data-t3p-set-radius": val, onClick: () => setUiRadius?.(val) }, label)
              ))
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("气泡", "Bubble")),
              h("div", { className: "t3p-seg" }, [["native", tr("原生", "Native")], ["soft", tr("柔雾", "Soft")], ["prism", tr("棱镜", "Prism")]].map(([val, label]) =>
                h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.userBubbleStyle || "native") === val ? " active" : ""), "data-t3p-set-bubble": val, onClick: () => setUserBubbleStyle?.(val) }, label)
              ))
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("代码字体", "Code font")),
              h("div", { className: "t3p-seg is-wrap" }, [["default", tr("默认", "Std")], ["cascadia", "Cascadia"], ["jetbrains", "JB"], ["fira", "Fira"]].map(([val, label]) =>
                h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.codeFont || "default") === val ? " active" : ""), "data-t3p-set-code-font": val, onClick: () => setCodeFont?.(val) }, label)
              ))
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("代码连字", "Ligatures")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.codeLigatures !== false ? "true" : "false", "aria-label": tr("代码连字", "Code ligatures"), "data-t3p-set-ligatures": "1", className: "t3p-switch" + (snap.codeLigatures !== false ? " on" : ""), onClick: () => setCodeLigatures?.(snap.codeLigatures === false) })
            )
          )
        )
      : null,
    rowMatch("effortStyle", tr("推理条材质", "Effort rail finish"), tr("星光能量 / 切面水晶 / 随 Orchestrator 自动切换", "Starlight, Cut-Crystal, or auto on Orchestrator"), "effort slider crystal starlight 水晶 星光 推理 滑轨")
      ? h(
          "div",
          { key: "effortStyle", className: "t3p-set-row is-wide-seg", "data-t3p-set-row": "effortStyle" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("推理条材质", "Effort rail finish")), resetDot("effortStyle"))),
          h("div", { className: "t3p-seg" }, [["starlight", tr("星光", "Starlight")], ["crystal", tr("水晶", "Crystal")], ["auto", tr("自动", "Auto")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effEffortStyle === val ? " active" : ""), "data-t3p-set-effort-style": val, onClick: () => setEffortStyle?.(val) }, label)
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
    rowMatch(["composerSurface", "composerBgScrim", "composerBgData"], tr("输入框表面材质", "Composer surface"), tr("实底 / 右上柔光角染 / 轻透雾面 / 局部自定义底图", "Solid, corner tint, frosted glass, or local image"), "composer surface tint frosted image scrim 输入框 材质 柔光角 雾面 局部图 底图 遮罩")
      ? h(
          "div",
          { key: "composerSurface", className: "t3p-set-row is-stacked", "data-t3p-set-row": "composerSurface" },
          h(
            "div",
            { className: "t3p-set-line is-wrap-rim" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("输入框表面材质", "Composer surface")), resetDot(["composerSurface", "composerBgScrim", "composerBgData"]))),
            h("div", { className: "t3p-seg is-wrap" }, [["solid", tr("实底", "Solid")], ["corner-tint", tr("柔光角", "Tint")], ["frosted", tr("雾面", "Frost")], ["image", tr("局部图", "Image")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effCompSurface === val ? " active" : ""), "data-t3p-set-composer-surface": val, onClick: () => setComposerSurface?.(val) }, label)
            ))
          ),
          effCompSurface === "image"
            ? h(
                "div",
                { className: "t3p-set-subwell t3p-wp-controls", "data-t3p-composer-bg-controls": "1" },
                h("input", { ref: compFileRef, type: "file", accept: "image/png,image/jpeg,image/webp,image/gif,image/avif", hidden: true, "data-t3p-set-composer-bg-file": "1", onChange: onPickComposerBg }),
                h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-composer-bg-pick": "1", onClick: () => compFileRef.current?.click() }, h(T3PIcon, { h, name: "backdrop", size: 12 }), hasCompBg ? tr("换图", "Change") : tr("选图", "Upload")),
                hasCompBg
                  ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-ghost", "data-t3p-set-composer-bg-clear": "1", onClick: () => { cancelCompImgTask(); setComposerBgData?.(""); showToast(tr("已清除输入框底图", "Composer image cleared")); } }, tr("清除", "Clear"))
                  : null,
                h(
                  "label",
                  { className: "t3p-scrim-wrap" },
                  h("span", { className: "t3p-num" }, tr(`遮罩 ${effCompScrim}%`, `Scrim ${effCompScrim}%`)),
                  h("input", { type: "range", min: 55, max: 92, step: 1, value: effCompScrim, "data-t3p-set-composer-scrim": "1", "aria-label": tr("输入框底图遮罩浓度", "Composer image scrim"), onChange: (e) => setComposerBgScrim?.(Number(e.target.value)) })
                )
              )
            : null
        )
      : null,
    rowMatch(["rimMode", "rimIntensity", "lowQuotaRimBreath"], tr("输入框光脊与微光", "Optical ridge & glow"), tr("光脊、银玻、柔光角、棱镜角、底缘雾或关闭", "Ridge, Silver, Warm corner, Prism corner, Aura, or Off"), "rim ridge silver warm prism corner horizon aura off intensity breath 光脊 光边 银玻 柔光角 棱镜角 底缘雾 强度 红晕 低余量")
      ? h(
          "div",
          { key: "rimBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "rimMode" },
          h(
            "div",
            { className: "t3p-set-line is-wrap-rim" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("输入框光脊与微光", "Optical ridge & glow")), resetDot(["rimMode", "rimIntensity", "lowQuotaRimBreath"]))),
            h("div", { className: "t3p-seg is-wrap" }, [["ridge", tr("光脊", "Ridge")], ["silver", tr("银玻", "Silver")], ["warm-corner", tr("柔光角", "Warm")], ["prism-corner", tr("棱镜角", "Corner")], ["horizon-aura", tr("底缘雾", "Aura")], ["prism-aura", tr("角+雾", "Both")], ["off", tr("关闭", "Off")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effRimMode === val ? " active" : ""), "data-t3p-set-rim-mode": val, onClick: () => setRimMode(val) }, label)
            ))
          ),
          showRimSub
            ? h(
                "div",
                { className: "t3p-set-subwell", "data-t3p-rim-sub": "1" },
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
            : null
        )
      : null,
    rowMatch("vialSensitivity", tr("流体动效", "Fluid motion"), tr("静止自动休眠；静态关闭波浪与动态光晕", "Sleeps when calm; Static disables wave & glow"), "motion sensitivity static 动效 静态 柔缓")
      ? h(
          "div",
          { key: "vialSensitivity", className: "t3p-set-row is-wide-seg", "data-t3p-set-row": "vialSensitivity" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("流体动效", "Fluid motion")), resetDot("vialSensitivity")), h("div", { className: "t3p-set-desc" }, tr("静止自动休眠；静态关闭波浪", "Sleeps when calm; Static pauses motion"))),
          h("div", { className: "t3p-seg" }, [["normal", tr("正常", "Normal")], ["soft", tr("柔缓", "Soft")], ["static", tr("静态", "Static")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialSensitivity === val ? " active" : ""), onClick: () => setVialSensitivity(val) }, label)
          ))
        )
      : null,
  ].filter(Boolean);

  // ---------- Group 2: 底栏、晶杯与大卡片 ----------
  const g2Rows = [
    rowMatch(["toolbarTelemetry", "vialStyle", "toolbarMetrics"], tr("底栏遥测文字", "Toolbar metrics"), tr("选择晶杯入口形态与显示指标（至少保留 1 项）", "Pick entry style and visible metrics (min 1)"), "toolbar style metrics speed ttft cache hit rate rem tokens context 底栏 入口 晶杯 液囊 微环 速率 首字 命中率 剩余 占比")
      ? h(
          "div",
          { key: "toolbarBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "toolbarTelemetry" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("底栏遥测文字", "Toolbar metrics")), resetDot(["toolbarTelemetry", "vialStyle", "toolbarMetrics"]))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.toolbarTelemetry ? "true" : "false", "aria-label": tr("工具栏内联遥测条", "Inline toolbar metrics"), "data-t3p-set-toolbar-telem": "1", className: "t3p-switch" + (snap.toolbarTelemetry ? " on" : ""), onClick: () => setToolbarTelemetry(!snap.toolbarTelemetry) })
          ),
          h(
            "div",
            { className: "t3p-set-subwell" },
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("晶杯入口形态", "Trigger style")),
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
    rowMatch(["popCardMode", "showQuotaRow", "quotaScope", "hiddenQuotaGroups"], tr("大卡片与配额池", "Big Card & quota"), tr("平底晶柱杯或极简长条，直读宿主被动额度", "Crystal cup or bar view, passive host quota limits"), "card crystal vial bar quota pool gemini claude codex dsh section order 大卡片 晶柱杯 极简长条 配额 池子 排序 区块")
      ? h(
          "div",
          { key: "cardBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "popCardMode" },
          h(
            "div",
            { className: "t3p-set-line" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("大卡片与配额池", "Big Card & quota")), resetDot(["popCardMode", "showQuotaRow", "quotaScope", "hiddenQuotaGroups"]))),
            h("div", { className: "t3p-seg" }, [["vial", tr("晶柱杯", "Crystal")], ["bar", tr("极简长条", "Bar")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.popCardMode === val ? " active" : ""), "data-t3p-set-card-mode": val, onClick: () => setPopCardMode(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-subwell" },
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("配额范围", "Quota scope")),
              h("div", { className: "t3p-seg" }, [["current", tr("仅当前", "Active")], ["all", tr("全部", "All")], ["hide", tr("隐藏", "Hide")]].map(([val, label]) =>
                h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effQuotaScope === val ? " active" : ""), "data-t3p-set-quota-scope": val, onClick: () => { setQuotaScope?.(val); setShowQuotaRow(val !== "hide"); } }, label)
              ))
            ),
            snap.showQuotaRow && effQuotaScope === "all"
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
              : null
          ),
          h(
            "button",
            {
              type: "button",
              className: "t3p-collapse-hd is-compact",
              "aria-expanded": secOrderExpanded ? "true" : "false",
              "data-t3p-sec-collapse": "1",
              onClick: () => setSecOrderOpen((v) => !v),
            },
            h("span", null, tr("区块排序与显隐", "Section order & visibility")),
            h(
              "span",
              { className: "t3p-collapse-right" },
              h("span", { className: "t3p-num" }, tr(`${visibleSecCount}/${snap.popoverSections.length} 显示`, `${visibleSecCount}/${snap.popoverSections.length} shown`)),
              h("span", { className: "t3p-collapse-chevron" + (secOrderExpanded ? " is-open" : "") }, h(T3PIcon, { h, name: "chevronDown", size: 13 }))
            )
          ),
          secOrderExpanded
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
    rowMatch(["guardThreshold", "autoCompact", "smartDistill", "capsuleBudgetPreset", "cacheBreakOpportunistic"], tr("守护与后台自动压缩", "Guard & auto-compact"), tr("70% 静默预沉淀进本地 FTS5 · 85% 自动原地压缩或 0% 满血续接", "70% silent FTS5 pre-distill · 85% auto-compact or fresh 0% handoff"), "guard compact threshold auto background handoff xray smart distill capsule budget cache break mcp fts5 ccr 守护 阈值 自动压缩 后台 接力 提炼 胶囊 预算 缓存断层")
      ? h(
          "div",
          { key: "compactBundle", className: "t3p-set-row is-stacked", "data-t3p-set-row": "guardThreshold" },
          h(
            "div",
            { className: "t3p-set-line is-wide-seg" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("守护与后台自动压缩", "Guard & auto-compact")), resetDot(["guardThreshold", "autoCompact", "smartDistill", "capsuleBudgetPreset", "cacheBreakOpportunistic"]))),
            h("div", { className: "t3p-seg" }, [["75", "75%"], ["80", "80%"], ["85", "85%"], ["90", "90%"], ["off", tr("关", "Off")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.guardThreshold === val ? " active" : ""), "data-t3p-set-guard-th": val, onClick: () => setGuardThreshold(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-subwell" },
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, snap.guardThreshold === "off" ? tr("守护阈值已关闭；开启自动压缩将自动恢复 85%", "Guard off; enabling auto-compact restores 85%") : tr(`${Math.max(50, Number(snap.guardThreshold || 85) - 15)}% 静默预沉淀 · ${snap.guardThreshold}% 自动压缩 / 满血续接`, `${Math.max(50, Number(snap.guardThreshold || 85) - 15)}% pre-distill · ${snap.guardThreshold}% auto-compact / handoff`)),
              h("button", { type: "button", role: "switch", "aria-checked": snap.autoCompact ? "true" : "false", "aria-label": tr("后台自动压缩", "Background auto-compact"), "data-t3p-set-auto-compact": "1", className: "t3p-switch" + (snap.autoCompact ? " on" : ""), onClick: () => setAutoCompact(!snap.autoCompact) })
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("长讨论智能提炼（中段决策提取，默认 0-Token）", "Prose smart-distill (mid-turn decisions; 0-token)")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.smartDistill ? "true" : "false", "aria-label": tr("长讨论智能提炼", "Prose smart-distill"), "data-t3p-set-smart-distill": "1", className: "t3p-switch" + (snap.smartDistill ? " on" : ""), onClick: () => setSmartDistill?.(!snap.smartDistill) })
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub is-wrap-seg" },
              h("span", { className: "t3p-set-desc" }, tr("胶囊预算", "Capsule budget")),
              h("div", { className: "t3p-seg" }, [["auto", tr("自动", "Auto")], ["compact", tr("紧凑", "Tight")], ["standard", tr("标准", "Std")], ["rich", tr("丰富", "Rich")]].map(([val, label]) =>
                h("button", {
                  key: val,
                  type: "button",
                  className: "t3p-seg-btn" + ((snap.capsuleBudgetPreset || "auto") === val ? " active" : ""),
                  "data-t3p-set-capsule-budget": val,
                  onClick: () => setCapsuleBudgetPreset?.(val),
                }, label)
              ))
            ),
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("缓存断层顺手压缩（≥72% 且缓存刚失效）", "Compact on cache break (>=72% after break)")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.cacheBreakOpportunistic ? "true" : "false", "aria-label": tr("缓存断层顺手压缩", "Opportunistic cache-break compact"), "data-t3p-set-cache-break-opt": "1", className: "t3p-switch" + (snap.cacheBreakOpportunistic ? " on" : ""), onClick: () => setCacheBreakOpportunistic?.(!snap.cacheBreakOpportunistic) })
            )
          ),
          h(
            "button",
            {
              type: "button",
              className: "t3p-collapse-hd is-compact",
              "aria-expanded": mcpOpen ? "true" : "false",
              "data-t3p-mcp-toggle": "1",
              onClick: () => {
                const next = !mcpOpen;
                setMcpOpen(next);
                if (next) void loadMcpSnippet(mcpProfile);
              },
            },
            h("span", null, tr("跨 Agent 共享记忆 MCP", "Cross-Agent memory MCP")),
            h(
              "span",
              { className: "t3p-collapse-right" },
              h("span", null, mcpProfile === "full" ? tr("完整 4 工具", "Full 4") : tr("精简 3 工具", "Min 3")),
              h("span", { className: "t3p-collapse-chevron" + (mcpOpen ? " is-open" : "") }, h(T3PIcon, { h, name: "chevronDown", size: 13 }))
            )
          ),
          mcpOpen
            ? h(
                "div",
                { className: "t3p-set-subblock", "data-t3p-mcp-setup": "1" },
                h(
                  "div",
                  { className: "t3p-set-inline-sub is-wrap-seg" },
                  h("div", { className: "t3p-seg" }, [["minimal", tr("精简 3 工具", "Minimal (3)")], ["full", tr("完整 4 工具", "Full (4)")]].map(([val, label]) =>
                    h("button", {
                      key: val,
                      type: "button",
                      className: "t3p-seg-btn" + (mcpProfile === val ? " active" : ""),
                      "data-t3p-mcp-profile": val,
                      onClick: () => {
                        setMcpProfile(val);
                        setMcpSnippet("");
                        setMcpSnippetProfile("");
                        void loadMcpSnippet(val);
                      },
                    }, label)
                  )),
                  h(
                    "div",
                    { style: { display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 } },
                    h("button", {
                      type: "button",
                      className: "t3p-btn t3p-btn-sm",
                      "data-t3p-mcp-copy-rules": "1",
                      disabled: mcpLoading,
                      title: tr("复制 4 行 AGENTS.md / CLAUDE.md 协同规则", "Copy 4-line AGENTS.md / CLAUDE.md rules"),
                      onClick: async () => {
                        let rules = mcpRulesSnippet;
                        if (!rules) {
                          const loaded = await loadMcpSnippet(mcpProfile);
                          rules = (loaded && loaded.agentRulesSnippet) || "";
                        }
                        if (aliveRef.current && rules) {
                          t3pCopyText(rules, showToast, tr("已复制 AGENTS.md 协同规则", "Agent rules copied"), tr("请稍后重试", "Try again"));
                        }
                      },
                    }, tr("规则", "Rules")),
                    h("button", {
                      type: "button",
                      className: "t3p-btn t3p-btn-sm",
                      "data-t3p-mcp-copy": "1",
                      disabled: mcpLoading,
                      onClick: async () => {
                        let text = mcpSnippetProfile === mcpProfile ? mcpSnippet : "";
                        if (!text) {
                          const loaded = await loadMcpSnippet(mcpProfile);
                          text = (loaded && loaded.snippet) || "";
                        }
                        if (aliveRef.current && text) {
                          t3pCopyText(text, showToast, tr("已复制 MCP 配置 JSON", "MCP config copied"), tr("请手动复制下方 JSON", "Copy JSON below"));
                        }
                      },
                    }, tr("复制", "Copy"))
                  )
                ),
                mcpError ? h("div", { className: "t3p-set-desc", style: { color: "var(--t3p-danger)" } }, tr(`加载 MCP 配置失败：${mcpError}`, `Failed to load MCP config: ${mcpError}`)) : null,
                mcpSnippet && mcpPlaceholder ? h("div", { className: "t3p-set-desc" }, tr(`需 Node >= ${mcpNodeMin}，复制后请将路径占位符替换为实际解压目录。`, `Requires Node >= ${mcpNodeMin}. Replace <path-to-t3code-prism> with your install path.`)) : null,
                mcpSnippet ? h("textarea", { className: "t3p-textarea t3p-mono", rows: 5, readOnly: true, value: mcpSnippet }) : null
              )
            : null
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
            { className: "t3p-set-subwell" },
            h(
              "div",
              { className: "t3p-set-inline-sub" },
              h("span", { className: "t3p-set-desc" }, tr("长草稿软预算浮标（≥120 字）", "Long-draft budget pill (>=120 chars)")),
              h("button", { type: "button", role: "switch", "aria-checked": snap.draftBadge ? "true" : "false", "aria-label": tr("长草稿软预算浮标", "Draft budget pill"), className: "t3p-switch" + (snap.draftBadge ? " on" : ""), onClick: () => setDraftBadge(!snap.draftBadge) })
            )
          )
        )
      : null,
    rowMatch(["homeStudioMode", "homeGreetingName", "homeHeatmapSpan"], tr("空会话首页概览", "Home Studio layout"), tr("周序热力图、项目筛选、自动共存与可选问候称呼", "Weekly calendar heatmap, project filter & optional nickname"), "home studio heatmap greeting empty name span 首页 热力图 问候语 称呼 半年 精简 共存")
      ? h(
          "div",
          { key: "homeStudioMode", className: "t3p-set-row is-stacked", "data-t3p-set-row": "homeStudioMode" },
          h(
            "div",
            { className: "t3p-set-line is-wide-seg" },
            h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("空会话首页概览", "Home Studio layout")), resetDot(["homeStudioMode", "homeGreetingName", "homeHeatmapSpan"]))),
            h("div", { className: "t3p-seg" }, [["auto", tr("自动", "Auto")], ["full", tr("满屏", "Full")], ["compact", tr("精简", "Slim")], ["off", tr("关闭", "Off")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effHomeMode === val ? " active" : ""), "data-t3p-set-home-mode": val, onClick: () => setHomeStudioMode?.(val) }, label)
            ))
          ),
          effHomeMode !== "off"
            ? h(
                "div",
                { className: "t3p-set-subwell", "data-t3p-home-sub": "1" },
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("热力图跨度", "Heatmap span")),
                  h("div", { className: "t3p-seg" }, [["182", tr("半年", "6m")], ["90", tr("90 天", "90d")]].map(([val, label]) =>
                    h("button", { key: val, type: "button", className: "t3p-seg-btn" + (effHeatmapSpan === val ? " active" : ""), "data-t3p-set-heatmap-span": val, onClick: () => setHomeHeatmapSpan?.(val) }, label)
                  ))
                ),
                h(
                  "div",
                  { className: "t3p-set-inline-sub" },
                  h("span", { className: "t3p-set-desc" }, tr("问候称呼", "Greeting name")),
                  h("input", {
                    type: "text",
                    className: "t3p-input",
                    style: { width: "100%", maxWidth: "160px", minWidth: "0", flex: "1 1 120px", padding: "3px 8px", fontSize: "11.5px" },
                    value: snap.homeGreetingName || "",
                    "data-t3p-set-greeting-name": "1",
                    placeholder: tr("可选，如 Calla", "Optional, e.g. Calla"),
                    onChange: (e) => setHomeGreetingName?.(e.target.value),
                  })
                )
              )
            : null
        )
      : null,
    rowMatch("dockMode", tr("抽屉布局", "Drawer layout"), tr("顶部胶囊分段抽屉或居中大弹窗", "Top-pill floating drawer or centered modal"), "dock modal layout 抽屉 弹窗 布局")
      ? h(
          "div",
          { key: "dockMode", className: "t3p-set-row is-wide-seg", "data-t3p-set-row": "dockMode" },
          h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("抽屉布局", "Drawer layout")), resetDot("dockMode"))),
          h("div", { className: "t3p-seg" }, [["dock", tr("顶部胶囊抽屉", "Pill Dock")], ["modal", tr("居中弹窗", "Modal")]].map(([val, label]) =>
            h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.dockMode === val ? " active" : ""), "data-t3p-set-layout": val, onClick: () => setDockMode(val) }, label)
          ))
        )
      : null,
  ].filter(Boolean);

  // ---------- Group 4: 模块与系统 ----------
  const showModsCard = modOnly
    ? modifiedModKeys.length > 0
    : !q || `独立功能模块 模块 开关 滑块 光感 星光 推理 effort slider modules ${standaloneMods.map((m) => m[1] + m[2]).join(" ")}`.toLowerCase().includes(q);
  const visibleStandaloneMods = modOnly
    ? standaloneMods.filter(([k]) => modDiffMap["mod_" + k])
    : standaloneMods;
  const showAdvCard = (!modOnly && (!q || "高级 速率小窗 指令按钮 交互边框 advanced speed card snippets prism borders".includes(q))) || (modOnly && (isModMap.speedCardEnabled || isModMap.showQuickSnipBtn || isModMap.prismBorders));
  const showConfigCard = !modOnly && (!q || "配置 导出 导入 重置 雷达 后台 backup export import reset".includes(q));
  const showStage = !q && !modOnly;
  const jumpDefs = [
    ["appearance", tr("外观", "Optics")],
    ["telemetry", tr("底栏", "Bar")],
    ["workflow", tr("压缩", "Compact")],
    ["system", tr("系统", "System")],
  ];

  const onResetClick = () => {
    if (!resetArmed) {
      setResetArmed(true);
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => {
        resetTimerRef.current = null;
        if (aliveRef.current) setResetArmed(false);
      }, 3500);
      return;
    }
    if (resetTimerRef.current) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setResetArmed(false);
    cancelWallpaperTask();
    const resetFailMsg = tr("恢复默认失败：翻译状态未落盘，请重试", "Reset failed: translation state not saved, please retry");
    const resetOkMsg = tr("已恢复默认设置", "Defaults restored");
    const res = resetAllConfig();
    if (res && res.promise && typeof res.promise.then === "function") {
      res.promise.then(
        (ok) => {
          if (!aliveRef.current) return;
          showToast(ok ? resetOkMsg : resetFailMsg);
        },
        () => {
          if (!aliveRef.current) return;
          showToast(resetFailMsg);
        }
      );
    } else if (res && res.ok === false) {
      showToast(resetFailMsg);
    } else {
      showToast(resetOkMsg);
    }
  };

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
    !q && !modOnly
      ? h(
          "div",
          { className: "t3p-set-jump-bar", role: "navigation", "aria-label": tr("设置分组导航", "Settings sections"), "data-t3p-set-jump-bar": "1" },
          jumpDefs.map(([gid, label]) =>
            h(
              "button",
              {
                key: gid,
                type: "button",
                className: "t3p-set-jump-pill" + (activeJump === gid ? " active" : ""),
                "data-t3p-set-jump": gid,
                "aria-current": activeJump === gid ? "true" : undefined,
                onClick: () => jumpToGroup(gid),
              },
              label
            )
          )
        )
      : null,
    showStage
      ? inDock && !stageOpen
        ? h(
            "div",
            { className: "t3p-set-card t3p-set-stage is-collapsed is-bg-" + effBackdrop, "data-t3p-settings-preview": "1", "data-t3p-stage-collapsed": "1" },
            h(
              "div",
              { className: "t3p-stage-collapsed-meta" },
              h("span", { className: "t3p-stage-tone-dot", "aria-hidden": "true" }),
              h("span", { className: "t3p-stage-title" }, `${activeBackdropLabel} · ${toneLabels[resolvedTone] || toneLabels.cobalt}`)
            ),
            h(
              "div",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0 } },
              h("span", { className: "t3p-pill t3p-mono" }, snap.rendererMode === "2d" ? "2D" : "WebGL2"),
              h(
                "button",
                {
                  type: "button",
                  className: "t3p-btn t3p-btn-sm t3p-stage-expand-btn",
                  "data-t3p-stage-toggle": "1",
                  "aria-expanded": "false",
                  title: tr("展开预览", "Show preview"),
                  onClick: () => setStageOpen(true),
                },
                tr("展开", "Show"),
                h(T3PIcon, { h, name: "chevronDown", size: 13 })
              )
            )
          )
        : h(
            "div",
            { ref: stageRef, className: "t3p-set-card t3p-set-stage is-bg-" + effBackdrop, "data-t3p-settings-preview": "1", onPointerEnter: wakeStage },
            h(
              "div",
              { className: "t3p-stage-well" },
              h(T3PVialCanvas, {
                h,
                React,
                metrics: previewMetrics,
                working: Boolean(stageActive && stageVisible),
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
                    : null,
                  inDock
                    ? h("button", { type: "button", className: "t3p-icon-btn t3p-stage-toggle-btn is-open", "data-t3p-stage-toggle": "1", "aria-expanded": "true", title: tr("收起预览", "Collapse preview"), "aria-label": tr("收起预览", "Collapse preview"), onClick: () => setStageOpen(false) }, h(T3PIcon, { h, name: "chevronDown", size: 13 }))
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
                    h(T3PVialCanvas, { h, React, metrics: previewMetrics, working: Boolean(stageActive && stageVisible), compacting: false, sensitivity: snap.vialSensitivity, variant: "mini", vialStyle: snap.vialStyle, isDark, accentTone: resolvedTone, stirSignal: 0, interactive: false }),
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
          { className: "t3p-set-group" + (focusGroup === "appearance" ? " is-focus-flash" : ""), "data-t3p-set-group": "appearance" },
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
          { className: "t3p-set-group" + (focusGroup === "workflow" ? " is-focus-flash" : ""), "data-t3p-set-group": "workflow" },
          h("div", { className: "t3p-set-group-title" }, tr("自动压缩与工作流", "Compaction & Workflow")),
          h("div", { className: "t3p-set-card" }, g3Rows)
        )
      : null,
    showModsCard || showAdvCard || showConfigCard
      ? h(
          "div",
          { className: "t3p-set-group" + (focusGroup === "system" ? " is-focus-flash" : ""), "data-t3p-set-group": "system" },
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
                    { type: "button", className: "t3p-collapse-hd", "aria-expanded": modsExpanded ? "true" : "false", "data-t3p-mods-toggle": "1", onClick: () => setModsOpen((v) => !v) },
                    h("span", null, tr("独立功能模块", "Standalone modules")),
                    h(
                      "span",
                      { className: "t3p-collapse-right" },
                      h("span", { className: "t3p-num" }, tr(`${standaloneEnabled}/${standaloneMods.length} 启用`, `${standaloneEnabled}/${standaloneMods.length} on`)),
                      h("span", { className: "t3p-collapse-chevron" + (modsExpanded ? " is-open" : "") }, h(T3PIcon, { h, name: "chevronDown", size: 13 }))
                    )
                  ),
                  modsExpanded
                    ? h(
                        "div",
                        { style: { borderTop: "1px solid var(--t3p-border)", paddingTop: "6px" } },
                        visibleStandaloneMods.map(([key, title, desc]) => {
                          const modLocked = key === "thoughtTranslate" && Boolean(snap.configImportBusy || cfgImporting);
                          return h(
                            React.Fragment,
                            { key },
                            h(
                              "div",
                              { className: "t3p-set-row" },
                              h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, title), resetDot("mod_" + key)), h("div", { className: "t3p-set-desc" }, desc)),
                              h("button", { type: "button", role: "switch", "aria-checked": snap.modules[key] ? "true" : "false", "aria-label": title, "aria-disabled": modLocked ? "true" : undefined, disabled: modLocked, "data-t3p-set-mod": key, className: "t3p-switch" + (snap.modules[key] ? " on" : ""), onClick: () => { if (!modLocked) toggleModule(key); } })
                            ),
                            key === "thoughtTranslate" && snap.modules.thoughtTranslate
                              ? h(
                                  "div",
                                  { className: "t3p-set-subwell t3p-tt-sub", "data-t3p-tt-config": "1" },
                                  h(
                                    "div",
                                    { className: "t3p-set-inline-sub" },
                                    h("span", { className: "t3p-set-desc" }, tr("显示模式", "Display")),
                                    h("div", { className: "t3p-seg" }, [["bilingual", tr("双语", "Dual")], ["zh", tr("中文", "ZH")]].map(([val, label]) =>
                                      h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.thoughtTransMode || "bilingual") === val ? " active" : ""), "data-t3p-tt-mode": val, onClick: () => setThoughtTransCfg?.({ mode: val }) }, label)
                                    ))
                                  ),
                                  h(
                                    "div",
                                    { className: "t3p-set-inline-sub" },
                                    h("span", { className: "t3p-set-desc" }, tr("翻译接口", "Provider")),
                                    h("div", { className: "t3p-seg" }, [["free", tr("免配置", "Free")], ["openai", tr("兼容接口", "OpenAI API")]].map(([val, label]) =>
                                      h("button", { key: val, type: "button", className: "t3p-seg-btn" + ((snap.thoughtTransProvider || "free") === val ? " active" : ""), "data-t3p-tt-provider": val, onClick: () => setThoughtTransCfg?.({ provider: val }) }, label)
                                    ))
                                  ),
                                  snap.thoughtTransProvider === "openai"
                                    ? h(
                                        "div",
                                        { className: "t3p-tt-fields" },
                                        h("input", { type: "url", className: "t3p-input", value: snap.thoughtTransEndpoint || "", placeholder: "https://api.openai.com/v1", "data-t3p-tt-endpoint": "1", onChange: (e) => setThoughtTransCfg?.({ endpoint: e.target.value }) }),
                                        h("input", { type: "text", className: "t3p-input", value: snap.thoughtTransModel || "", placeholder: tr("模型名（如 gpt-4o-mini）", "Model (e.g. gpt-4o-mini)"), "data-t3p-tt-model": "1", onChange: (e) => setThoughtTransCfg?.({ model: e.target.value }) }),
                                        h("input", { type: "password", className: "t3p-input", value: snap.thoughtTransApiKey || "", placeholder: tr("API Key（仅存本机，导出不携带）", "API Key (local only, never exported)"), "data-t3p-tt-apikey": "1", onChange: (e) => setThoughtTransCfg?.({ apiKey: e.target.value }) })
                                      )
                                    : null,
                                  h(
                                    "div",
                                    { className: "t3p-set-inline-sub" },
                                    h("span", { className: "t3p-set-desc" }, tr("发送前自动脱敏密钥；默认不联网", "Redacts secrets before sending")),
                                    h("button", { type: "button", className: "t3p-btn t3p-btn-sm", "data-t3p-tt-test": "1", onClick: async () => { const res = await testThoughtTranslate?.(); showToast(res && res.ok ? tr("翻译连通正常", "Translator reachable") : tr(`诊断失败：${res?.error || "error"}`, `Failed: ${res?.error || "error"}`)); } }, tr("诊断", "Test"))
                                  )
                                )
                              : null
                          );
                        })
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
                    { type: "button", className: "t3p-collapse-hd", "aria-expanded": advExpanded ? "true" : "false", "data-t3p-adv-toggle": "1", onClick: () => setAdvOpen((v) => !v) },
                    h("span", null, tr("高级选项", "Advanced")),
                    h(
                      "span",
                      { className: "t3p-collapse-right" },
                      h("span", null, tr("小窗 · 按钮 · 边框", "Speed · Snippets · Glow")),
                      h("span", { className: "t3p-collapse-chevron" + (advExpanded ? " is-open" : "") }, h(T3PIcon, { h, name: "chevronDown", size: 13 }))
                    )
                  ),
                  advExpanded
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
                      h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-danger" + (resetArmed ? " is-armed" : ""), "data-t3p-cfg-reset": "1", "data-t3p-cfg-reset-armed": resetArmed ? "1" : undefined, "aria-live": "polite", title: resetArmed ? tr("再次点击恢复全部默认设置", "Click again to reset all settings") : tr("恢复全部默认设置（需点两次确认）", "Restore all defaults (click twice to confirm)"), onClick: onResetClick }, h(T3PIcon, { h, name: "reset", size: 11 }), resetArmed ? tr("确认", "Confirm") : tr("重置", "Reset"))
                    )
                  ),
                  cfgMode
                    ? h(
                        "div",
                        { className: "t3p-snip-editor", style: { marginTop: "6px" }, "data-t3p-cfg-box": cfgMode },
                        h("textarea", { className: "t3p-textarea t3p-mono", rows: 4, value: cfgText, placeholder: '{"canvasBackdrop":"native","accentTone":"auto"}', onChange: (e) => setCfgText(e.target.value) }),
                        h(
                          "div",
                          { style: { display: "flex", justifyContent: "flex-end", gap: "6px" } },
                          h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => setCfgMode(null) }, tr("关闭", "Close")),
                          cfgMode === "import"
                            ? h("button", { type: "button", className: "t3p-btn t3p-btn-sm t3p-btn-primary", disabled: cfgImporting, "data-t3p-cfg-apply": "1", onClick: async () => { if (cfgImporting) return; setCfgImporting(true); try { let impRes = importConfigJson(cfgText); if (impRes && impRes.promise) impRes = await impRes.promise; if (!aliveRef.current) return; if (impRes && impRes.ok === false) { showToast(tr("保存配置失败", "Failed to save imported config")); return; } setCfgMode(null); showToast(tr("已导入配置", "Config imported")); } catch { if (aliveRef.current) showToast(tr("JSON 格式无效", "Invalid JSON")); } finally { if (aliveRef.current) setCfgImporting(false); } } }, tr("确定", "Apply"))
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

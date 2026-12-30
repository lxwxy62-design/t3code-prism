// T3 Prism v0.7.1 — Clean-room MIT optical glass swatch rail, monochromatic rim, zero-overlap popover & smart Turn Bar.
// 100% independent from quota panels: separate ID, storage, styles, and zero quota/billing code.

(function initT3Prism(host) {
  const { React, h } = host;

  const DEFAULT_MODULES = {
    vial: true,
    rim: true,
    guard: true,
    caret: true,
    feather: true,
    focusGuard: true,
    turnbar: true,
    selbar: true,
    codefold: true,
    snippets: true,
    threads: true,
    radar: true,
  };

  const DEFAULT_SECTIONS = [
    { id: "speed", visible: true },
    { id: "spectrum", visible: true },
    { id: "trend", visible: false },
  ];

  const STORAGE_KEYS = {
    modules: "modules",
    showQuickSnipBtn: "showQuickSnipBtn",
    draftAutoSave: "draftAutoSave",
    draftBadge: "draftBadge",
    lowQuotaRimBreath: "lowQuotaRimBreath",
    vialSensitivity: "vialSensitivity",
    vialStyle: "vialStyle",
    accentTone: "accentTone",
    rimIntensity: "rimIntensity",
    popoverSections: "popoverSections",
    dockMode: "dockMode",
    dockWidth: "dockWidth",
    toolboxWide: "toolboxWide",
    customSnippets: "customSnippets",
    draftVault: "draftVault",
  };

  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || "");
  const shortcutLabel = isMac ? "⌘⌥P" : "Ctrl+Alt+P";
  const makeTr = (lang) => (zh, en) => (lang === "en" ? en : zh);

  const normStyle = (v) => (v === "tube" ? "tube" : v === "ring" ? "ring" : "capsule");
  const normTone = (v) =>
    ["auto", "cobalt", "platinum", "amber", "indigo", "iris", "mono"].includes(v) ? v : "auto";
  const normRim = (v) => (["soft", "standard", "vivid"].includes(v) ? v : "standard");
  const normDockMode = (v) => (v === "modal" ? "modal" : "dock");
  const normDockWidth = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(t3pClamp(n, 360, 580)) : 460;
  };
  const normSections = (raw) => {
    const allowed = new Set(["speed", "spectrum", "trend"]);
    const out = [];
    const seen = new Set();
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item || typeof item !== "object" || !allowed.has(item.id) || seen.has(item.id)) continue;
        seen.add(item.id);
        out.push({ id: item.id, visible: item.visible !== false });
      }
    }
    for (const def of DEFAULT_SECTIONS) {
      if (!seen.has(def.id)) out.push({ ...def });
    }
    return out;
  };

  const sanitizePulse = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    const at = Number(raw.updatedAt);
    if (!Number.isFinite(at) || at <= 0 || Date.now() - at > 10 * 60 * 1000) return null;
    const carriers = {};
    if (raw.carriers && typeof raw.carriers === "object") {
      for (const [k, v] of Object.entries(raw.carriers)) {
        if (!v || typeof v !== "object") continue;
        const pct = t3pFinite(v.remPct);
        if (pct === null) continue;
        carriers[String(k).slice(0, 32)] = {
          remPct: Math.round(t3pClamp(pct, 0, 100)),
          label: String(v.label || k).slice(0, 40),
        };
      }
    }
    let bestAlternative = null;
    if (raw.bestAlternative && typeof raw.bestAlternative === "object") {
      const bp = t3pFinite(raw.bestAlternative.remPct);
      if (raw.bestAlternative.id && bp !== null) {
        bestAlternative = {
          id: String(raw.bestAlternative.id).slice(0, 32),
          label: String(raw.bestAlternative.label || raw.bestAlternative.id).slice(0, 40),
          remPct: Math.round(t3pClamp(bp, 0, 100)),
        };
      }
    }
    if (!Object.keys(carriers).length && !bestAlternative) return null;
    return { updatedAt: at, carriers, bestAlternative };
  };

  const safeGet = (key, fallback) => {
    try {
      const val = host.storage && typeof host.storage.get === "function" ? host.storage.get(key, fallback) : fallback;
      return val === undefined ? fallback : val;
    } catch {
      return fallback;
    }
  };

  const safeSet = (key, value) => {
    try {
      if (host.storage && typeof host.storage.set === "function") {
        const res = host.storage.set(key, value);
        if (res && typeof res.catch === "function") res.catch(() => {});
      }
    } catch {}
  };

  const speedTracker = typeof t3pCreateSpeedTracker === "function" ? t3pCreateSpeedTracker() : null;
  const listeners = new Set();
  const state = {
    active: null,
    speedStats: {
      ttftSec: null,
      ttftTier: "none",
      latestTps: null,
      windowTps: null,
      sessionTps: null,
      avgTps: null,
      rateWarning: null,
      filteredCount: 0,
      lastTurnSec: null,
      latestCacheHitPct: null,
      avgCacheHitPct: null,
      latestBreak: null,
      breakCount: 0,
      savedTokens: 0,
      latestSavedTokens: null,
      uncachedRecompute: null,
      rounds: 0,
    },
    historyByThread: {},
    compactionsByThread: {},
    routeByThread: {},
    carrierPulse: typeof window !== "undefined" ? sanitizePulse(window.__t3xCarrierPulse) : null,
    rendererMode: "webgl2",
    draftVault: t3pTruncateVault(safeGet(STORAGE_KEYS.draftVault, {}), 12),
    modules: { ...DEFAULT_MODULES, ...(safeGet(STORAGE_KEYS.modules, null) || {}) },
    showQuickSnipBtn: safeGet(STORAGE_KEYS.showQuickSnipBtn, false) === true,
    draftAutoSave: safeGet(STORAGE_KEYS.draftAutoSave, true) !== false,
    draftBadge: safeGet(STORAGE_KEYS.draftBadge, true) !== false,
    lowQuotaRimBreath: safeGet(STORAGE_KEYS.lowQuotaRimBreath, false) === true,
    vialSensitivity: ["normal", "soft", "static"].includes(safeGet(STORAGE_KEYS.vialSensitivity, "normal"))
      ? safeGet(STORAGE_KEYS.vialSensitivity, "normal")
      : "normal",
    vialStyle: normStyle(safeGet(STORAGE_KEYS.vialStyle, "capsule")),
    accentTone: normTone(safeGet(STORAGE_KEYS.accentTone, "auto")),
    rimIntensity: normRim(safeGet(STORAGE_KEYS.rimIntensity, "standard")),
    popoverSections: normSections(safeGet(STORAGE_KEYS.popoverSections, DEFAULT_SECTIONS)),
    dockMode: normDockMode(safeGet(STORAGE_KEYS.dockMode, "dock")),
    dockWidth: normDockWidth(safeGet(STORAGE_KEYS.dockWidth, 460)),
    toolboxWide: Boolean(safeGet(STORAGE_KEYS.toolboxWide, false)),
    customSnippets: Array.isArray(safeGet(STORAGE_KEYS.customSnippets, [])) ? safeGet(STORAGE_KEYS.customSnippets, []) : [],
    dismissedGuards: {},
    toolboxOpen: false,
    activeTab: "context",
    toast: null,
  };

  let toastTimer = 0;
  let lastThreadKey = null;
  let lastDraftSeen = "";
  let wasCompactingByThread = {};

  const emit = () => {
    for (const fn of listeners) {
      try { fn(); } catch {}
    }
  };

  const subscribe = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };

  const useStore = () => {
    const [, tick] = React.useState(0);
    React.useEffect(() => subscribe(() => tick((n) => n + 1)), []);
    return state;
  };

  const onCarrierPulse = (ev) => {
    const next = sanitizePulse(ev && ev.detail);
    if (!next) return;
    state.carrierPulse = next;
    emit();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("t3x:carrier-pulse", onCarrierPulse);
  }

  const clearToastTimer = () => {
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
  };

  const showToast = (text, opts) => {
    clearToastTimer();
    const id = Date.now() + Math.random();
    state.toast = {
      id,
      text: String(text || ""),
      undoModule: opts && opts.undoModule ? opts.undoModule : null,
      undoLabel: opts && opts.undoLabel ? opts.undoLabel : null,
    };
    emit();
    const ms = opts && opts.durationMs ? opts.durationMs : 4200;
    toastTimer = window.setTimeout(() => {
      if (state.toast && state.toast.id === id) {
        state.toast = null;
        emit();
      }
      toastTimer = 0;
    }, ms);
  };

  const setRendererMode = (mode) => {
    const next = mode === "2d" ? "2d" : "webgl2";
    if (state.rendererMode !== next) {
      state.rendererMode = next;
      emit();
    }
  };

  const saveDraftSnapshot = (threadKey, text, model) => {
    const res = t3pSaveVaultVersion(state.draftVault, threadKey, text, model, 12);
    if (!res.saved) return false;
    state.draftVault = res.vault;
    safeSet(STORAGE_KEYS.draftVault, state.draftVault);
    emit();
    return true;
  };

  const toggleVaultPin = (threadKey) => {
    state.draftVault = t3pToggleVaultPin(state.draftVault, threadKey, 12);
    safeSet(STORAGE_KEYS.draftVault, state.draftVault);
    emit();
  };

  const deleteDraft = (threadKey) => {
    if (!state.draftVault[threadKey]) return;
    const next = { ...state.draftVault };
    delete next[threadKey];
    state.draftVault = next;
    safeSet(STORAGE_KEYS.draftVault, state.draftVault);
    emit();
  };

  const restoreDraft = (text, mode = "replace") => {
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    try {
      const ok =
        mode === "append"
          ? host.composer?.insert?.(String(text || "")) || false
          : host.composer?.setText?.(String(text || "")) || false;
      if (ok) {
        host.composer?.focus?.();
        showToast(mode === "append" ? tr("已追加草稿", "Draft appended") : tr("已覆盖恢复草稿", "Draft restored"));
      } else {
        showToast(tr("当前输入框不可写入", "Composer is not editable right now"));
      }
    } catch {
      showToast(tr("恢复草稿失败", "Failed to restore draft"));
    }
  };

  const saveCustomSnippets = (nextList) => {
    state.customSnippets = Array.isArray(nextList) ? nextList.slice(0, 50) : [];
    safeSet(STORAGE_KEYS.customSnippets, state.customSnippets);
    emit();
  };

  const setModule = (key, enabled, opts) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_MODULES, key)) return;
    const nextVal = Boolean(enabled);
    if (state.modules[key] === nextVal) return;
    state.modules = { ...state.modules, [key]: nextVal };
    safeSet(STORAGE_KEYS.modules, state.modules);
    emit();
    if (!nextVal && !(opts && opts.silent)) {
      const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
      const labels = {
        vial: tr("流体上下文瓶", "Context Vial"),
        rim: tr("输入框棱镜光边", "Composer Prism Rim"),
        guard: tr("上下文预警条", "Guard Banner"),
        caret: tr("丝滑惯性光标", "Smooth Caret"),
        feather: tr("墨水渐显吐字", "Ink Stream Feather"),
        focusGuard: tr("流式防抢焦点", "Focus Guard"),
        turnbar: tr("轮次导航条", "Turn Bar"),
        selbar: tr("划词浮条", "Selection Bar"),
        codefold: tr("长代码折叠", "Code Fold"),
        snippets: tr("快捷指令", "Snippets"),
        threads: tr("会话雷达", "Thread Radar"),
        radar: tr("系统体检", "System Radar"),
      };
      showToast(tr(`已关闭「${labels[key]}」`, `Disabled ${labels[key]}`), {
        undoModule: key,
        undoLabel: tr("撤销", "Undo"),
        durationMs: 6000,
      });
    }
  };

  const toggleModule = (key) => setModule(key, !state.modules[key]);
  const dismissGuard = (threadKey) => {
    state.dismissedGuards = { ...state.dismissedGuards, [threadKey || "__global__"]: true };
    emit();
  };
  const setShowQuickSnipBtn = (on) => { state.showQuickSnipBtn = Boolean(on); safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn); emit(); };
  const setDraftAutoSave = (on) => { state.draftAutoSave = Boolean(on); safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave); emit(); };
  const setDraftBadge = (on) => { state.draftBadge = Boolean(on); safeSet(STORAGE_KEYS.draftBadge, state.draftBadge); emit(); };
  const setLowQuotaRimBreath = (on) => { state.lowQuotaRimBreath = Boolean(on); safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath); emit(); };
  const setVialSensitivity = (val) => { if (["normal", "soft", "static"].includes(val)) { state.vialSensitivity = val; safeSet(STORAGE_KEYS.vialSensitivity, val); emit(); } };
  const setVialStyle = (val) => { const next = normStyle(val); if (state.vialStyle !== next) { state.vialStyle = next; safeSet(STORAGE_KEYS.vialStyle, next); emit(); } };
  const setAccentTone = (val) => { const next = normTone(val); if (state.accentTone !== next) { state.accentTone = next; safeSet(STORAGE_KEYS.accentTone, next); emit(); } };
  const setRimIntensity = (val) => { const next = normRim(val); if (state.rimIntensity !== next) { state.rimIntensity = next; safeSet(STORAGE_KEYS.rimIntensity, next); emit(); } };
  const setPopoverSections = (next) => { state.popoverSections = normSections(next); safeSet(STORAGE_KEYS.popoverSections, state.popoverSections); emit(); };
  const toggleDockMode = () => { state.dockMode = state.dockMode === "dock" ? "modal" : "dock"; safeSet(STORAGE_KEYS.dockMode, state.dockMode); emit(); };
  const setDockMode = (val) => { const next = normDockMode(val); if (state.dockMode !== next) { state.dockMode = next; safeSet(STORAGE_KEYS.dockMode, next); emit(); } };
  const setDockWidth = (w) => { const next = normDockWidth(w); if (state.dockWidth !== next) { state.dockWidth = next; safeSet(STORAGE_KEYS.dockWidth, next); emit(); } };
  const toggleWide = () => { state.toolboxWide = !state.toolboxWide; safeSet(STORAGE_KEYS.toolboxWide, state.toolboxWide); emit(); };
  const openToolbox = (tab) => { if (tab && ["context", "snippets", "threads", "radar"].includes(tab)) state.activeTab = tab; state.toolboxOpen = true; emit(); };
  const closeToolbox = () => { if (!state.toolboxOpen) return; state.toolboxOpen = false; emit(); };
  const setActiveTab = (tab) => { if (state.activeTab !== tab) { state.activeTab = tab; emit(); } };

  const exportConfigJson = () =>
    JSON.stringify(
      {
        schema: "t3-prism-config-v1",
        modules: state.modules,
        showQuickSnipBtn: state.showQuickSnipBtn,
        vialStyle: state.vialStyle,
        vialSensitivity: state.vialSensitivity,
        accentTone: state.accentTone,
        rimIntensity: state.rimIntensity,
        popoverSections: state.popoverSections,
        draftAutoSave: state.draftAutoSave,
        draftBadge: state.draftBadge,
        lowQuotaRimBreath: state.lowQuotaRimBreath,
        dockMode: state.dockMode,
        dockWidth: state.dockWidth,
        customSnippets: state.customSnippets,
      },
      null,
      2
    );

  const importConfigJson = (rawText) => {
    const obj = JSON.parse(String(rawText || "{}"));
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("Invalid config");
    if (obj.modules && typeof obj.modules === "object") {
      const nextMods = { ...DEFAULT_MODULES };
      for (const k of Object.keys(DEFAULT_MODULES)) {
        if (typeof obj.modules[k] === "boolean") nextMods[k] = obj.modules[k];
      }
      state.modules = nextMods;
      safeSet(STORAGE_KEYS.modules, nextMods);
    }
    if (typeof obj.showQuickSnipBtn === "boolean") setShowQuickSnipBtn(obj.showQuickSnipBtn);
    if (typeof obj.vialStyle === "string") setVialStyle(obj.vialStyle);
    if (typeof obj.vialSensitivity === "string") setVialSensitivity(obj.vialSensitivity);
    if (typeof obj.accentTone === "string") setAccentTone(obj.accentTone);
    if (typeof obj.rimIntensity === "string") setRimIntensity(obj.rimIntensity);
    if (Array.isArray(obj.popoverSections)) setPopoverSections(obj.popoverSections);
    if (typeof obj.draftAutoSave === "boolean") setDraftAutoSave(obj.draftAutoSave);
    if (typeof obj.draftBadge === "boolean") setDraftBadge(obj.draftBadge);
    if (typeof obj.lowQuotaRimBreath === "boolean") setLowQuotaRimBreath(obj.lowQuotaRimBreath);
    if (typeof obj.dockMode === "string") setDockMode(obj.dockMode);
    if (obj.dockWidth !== undefined) setDockWidth(obj.dockWidth);
    if (Array.isArray(obj.customSnippets)) {
      const cleaned = [];
      for (const row of obj.customSnippets) {
        if (!row || typeof row !== "object") continue;
        const title = String(row.title || "").trim().slice(0, 36);
        const body = String(row.body || "").trim();
        if (!title || !body) continue;
        cleaned.push({ id: String(row.id || "snip-" + Date.now() + "-" + cleaned.length), title, desc: String(row.desc || "").slice(0, 90), body, category: "custom" });
        if (cleaned.length >= 50) break;
      }
      saveCustomSnippets(cleaned);
    }
    emit();
  };

  const resetAllConfig = () => {
    state.modules = { ...DEFAULT_MODULES };
    state.showQuickSnipBtn = false;
    state.vialStyle = "capsule";
    state.vialSensitivity = "normal";
    state.accentTone = "auto";
    state.rimIntensity = "standard";
    state.popoverSections = normSections(DEFAULT_SECTIONS);
    state.draftAutoSave = true;
    state.draftBadge = true;
    state.lowQuotaRimBreath = false;
    state.dockMode = "dock";
    state.dockWidth = 460;
    safeSet(STORAGE_KEYS.modules, state.modules);
    safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn);
    safeSet(STORAGE_KEYS.vialStyle, state.vialStyle);
    safeSet(STORAGE_KEYS.vialSensitivity, state.vialSensitivity);
    safeSet(STORAGE_KEYS.accentTone, state.accentTone);
    safeSet(STORAGE_KEYS.rimIntensity, state.rimIntensity);
    safeSet(STORAGE_KEYS.popoverSections, state.popoverSections);
    safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave);
    safeSet(STORAGE_KEYS.draftBadge, state.draftBadge);
    safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath);
    safeSet(STORAGE_KEYS.dockMode, state.dockMode);
    safeSet(STORAGE_KEYS.dockWidth, state.dockWidth);
    emit();
  };

  for (const [k, apply] of [
    [STORAGE_KEYS.modules, (v) => (state.modules = { ...DEFAULT_MODULES, ...(v || {}) })],
    [STORAGE_KEYS.showQuickSnipBtn, (v) => (state.showQuickSnipBtn = v === true)],
    [STORAGE_KEYS.draftAutoSave, (v) => (state.draftAutoSave = v !== false)],
    [STORAGE_KEYS.draftBadge, (v) => (state.draftBadge = v !== false)],
    [STORAGE_KEYS.lowQuotaRimBreath, (v) => (state.lowQuotaRimBreath = v === true)],
    [STORAGE_KEYS.vialSensitivity, (v) => { if (["normal", "soft", "static"].includes(v)) state.vialSensitivity = v; }],
    [STORAGE_KEYS.vialStyle, (v) => (state.vialStyle = normStyle(v))],
    [STORAGE_KEYS.accentTone, (v) => (state.accentTone = normTone(v))],
    [STORAGE_KEYS.rimIntensity, (v) => (state.rimIntensity = normRim(v))],
    [STORAGE_KEYS.popoverSections, (v) => (state.popoverSections = normSections(v))],
    [STORAGE_KEYS.dockMode, (v) => (state.dockMode = normDockMode(v))],
    [STORAGE_KEYS.dockWidth, (v) => (state.dockWidth = normDockWidth(v))],
    [STORAGE_KEYS.toolboxWide, (v) => (state.toolboxWide = Boolean(v))],
    [STORAGE_KEYS.customSnippets, (v) => (state.customSnippets = Array.isArray(v) ? v : [])],
    [STORAGE_KEYS.draftVault, (v) => (state.draftVault = t3pTruncateVault(v || {}, 12))],
  ]) {
    try {
      host.storage?.subscribe?.(k, (val) => { apply(val); emit(); });
    } catch {}
  }

  // ---------- 1. Lightweight chat.overlay observer + 4-layer speed & cache-break tracker ----------
  function ChatObserver(chatProps) {
    React.useEffect(() => {
      if (chatProps && chatProps.embedded) return;
      const nextKey = chatProps?.threadKey || "__global__";
      const nextModel = chatProps?.model || "";
      const nextDriver = chatProps?.driver || "";

      if (lastThreadKey && lastThreadKey !== nextKey && state.draftAutoSave && lastDraftSeen.trim()) {
        saveDraftSnapshot(lastThreadKey, lastDraftSeen, state.active?.model || state.active?.driver || "");
      }
      if (state.draftAutoSave && host.composer?.getText) {
        try {
          const cur = host.composer.getText();
          if (typeof cur === "string") lastDraftSeen = cur;
        } catch {}
      }
      lastThreadKey = nextKey;

      const compacting = Boolean(chatProps?.compacting);
      const prevWasComp = Boolean(wasCompactingByThread[nextKey]);
      const histRes = t3pRecordHistoryPoint(
        state.historyByThread[nextKey],
        state.compactionsByThread[nextKey],
        {
          usedTokens: chatProps?.context?.usedTokens,
          compacting,
          wasCompacting: prevWasComp,
          error: chatProps?.error,
        }
      );
      wasCompactingByThread[nextKey] = compacting;
      if (histRes.changed) {
        state.historyByThread = { ...state.historyByThread, [nextKey]: histRes.history };
        if (histRes.compacted) {
          state.compactionsByThread = { ...state.compactionsByThread, [nextKey]: histRes.compactions };
        }
      }

      const prevRoute = state.routeByThread[nextKey] || null;
      const nextRoute = t3pTrackRoute(prevRoute, nextDriver, nextModel);
      const routeChanged = nextRoute !== prevRoute;
      if (routeChanged && nextRoute) {
        state.routeByThread = { ...state.routeByThread, [nextKey]: nextRoute };
      }

      const working = Boolean(chatProps?.working);
      const prevSpeed = state.speedStats;
      const nextSpeed = speedTracker
        ? speedTracker.observe({ threadKey: nextKey, working, context: chatProps?.context || null })
        : prevSpeed;
      const speedChanged =
        nextSpeed.ttftSec !== prevSpeed.ttftSec ||
        nextSpeed.latestTps !== prevSpeed.latestTps ||
        nextSpeed.windowTps !== prevSpeed.windowTps ||
        nextSpeed.latestCacheHitPct !== prevSpeed.latestCacheHitPct ||
        nextSpeed.breakCount !== prevSpeed.breakCount ||
        nextSpeed.latestBreak !== prevSpeed.latestBreak ||
        nextSpeed.filteredCount !== prevSpeed.filteredCount ||
        nextSpeed.rounds !== prevSpeed.rounds;

      const prev = state.active;
      const same =
        prev &&
        prev.threadKey === nextKey &&
        prev.model === nextModel &&
        prev.driver === nextDriver &&
        prev.working === working &&
        prev.compacting === compacting &&
        prev.awaiting === (chatProps?.awaiting || null) &&
        prev.context === (chatProps?.context || null) &&
        !histRes.changed &&
        !routeChanged &&
        !speedChanged;

      if (!same) {
        state.speedStats = nextSpeed;
        state.active = {
          threadKey: nextKey,
          threadId: chatProps?.threadId || null,
          environmentId: chatProps?.environmentId || null,
          projectId: chatProps?.projectId || null,
          model: nextModel || null,
          driver: nextDriver || null,
          working,
          compacting,
          awaiting: chatProps?.awaiting || null,
          error: chatProps?.error || null,
          context: chatProps?.context || null,
        };
        emit();
      }
    });
    return null;
  }

  // ---------- 2. Composer toolbar trigger & quick snippets ----------
  function VialMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const isZh = lang !== "en";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
    const activeCarrier = t3pCarrierKey(snap.active?.driver, snap.active?.model);
    return h(T3PVialToolbarWidget, {
      host,
      modules: snap.modules,
      showQuickSnipBtn: snap.showQuickSnipBtn,
      vialStyle: snap.vialStyle,
      vialSensitivity: snap.vialSensitivity,
      accentTone: snap.accentTone,
      resolvedTone,
      popoverSections: snap.popoverSections,
      carrierPulse: snap.carrierPulse,
      activeCarrier,
      onRendererMode: setRendererMode,
      useChatSnapshot: () => snap,
      openToolbox,
      saveDraftSnapshot,
      restoreDraft,
      notify: showToast,
      tr,
      isZh,
      shortcutLabel,
    });
  }

  // ---------- 3. Native composer.banner Context Guard ----------
  function BannerMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const activeCarrier = t3pCarrierKey(snap.active?.driver, snap.active?.model);
    return h(T3PContextGuardBanner, {
      host,
      modules: snap.modules,
      snap,
      carrierPulse: snap.carrierPulse,
      activeCarrier,
      dismissedGuards: snap.dismissedGuards,
      dismissGuard,
      saveDraftSnapshot,
      notify: showToast,
      tr,
    });
  }

  // ---------- 3b. Dual-layer Composer Optical Prism Rim + Micro-Enhancements ----------
  function EnhanceMount({ snap, tr }) {
    const rimRef = React.useRef(null);
    const caretRef = React.useRef(null);
    const featherRef = React.useRef(null);
    const turnRef = React.useRef(null);
    const selRef = React.useRef(null);
    const focusRef = React.useRef(null);
    const foldRef = React.useRef(null);
    const draftBadgeRef = React.useRef(null);
    const trRef = React.useRef(tr);
    trRef.current = tr;

    const active = snap.active;
    const modelLabel = active?.model || active?.driver || "";
    const metrics = React.useMemo(
      () => t3pComputeContextMetrics(active?.context || null, [], "", { model: modelLabel }),
      [active?.context, modelLabel]
    );
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, active?.driver, active?.model);
    const activeCarrier = t3pCarrierKey(active?.driver, active?.model);
    const activeCarrierRem =
      snap.carrierPulse && snap.carrierPulse.carriers && snap.carrierPulse.carriers[activeCarrier]
        ? snap.carrierPulse.carriers[activeCarrier].remPct
        : null;
    const lowQuotaBreath = Boolean(snap.lowQuotaRimBreath && activeCarrierRem !== null && activeCarrierRem < 15);
    const rimOn = Boolean(snap.modules.rim && snap.vialSensitivity !== "static");
    const dockRightOffset = snap.toolboxOpen && snap.dockMode !== "modal" ? (snap.dockWidth || 460) + 18 : 12;

    const copySafe = React.useCallback((txt) => {
      t3pCopyText(txt, showToast, trRef.current("已复制到剪贴板", "Copied to clipboard"), trRef.current("复制失败", "Copy failed"));
    }, []);

    React.useEffect(() => {
      if (!rimOn || typeof t3pCreateComposerRim !== "function") {
        rimRef.current?.dispose();
        rimRef.current = null;
      } else {
        if (!rimRef.current) {
          rimRef.current = t3pCreateComposerRim({
            getComposer: () => (host.dom?.composer ? host.dom.composer() : null),
          });
        }
        rimRef.current.updateState({
          isDark: t3pIsDarkMode(),
          working: Boolean(active?.working),
          compacting: Boolean(active?.compacting),
          critical: Boolean(metrics.critical),
          lowQuotaBreath,
          accentTone: resolvedTone,
          intensity: snap.rimIntensity,
          sensitivity: snap.vialSensitivity,
        });
      }
    }, [rimOn, active?.working, active?.compacting, metrics.critical, lowQuotaBreath, resolvedTone, snap.rimIntensity, snap.vialSensitivity]);

    React.useEffect(() => {
      if (!snap.modules.caret || typeof t3pCreateSmoothCaret !== "function") {
        caretRef.current?.dispose();
        caretRef.current = null;
      } else {
        if (!caretRef.current) caretRef.current = t3pCreateSmoothCaret({});
        caretRef.current.updateState({ accentTone: resolvedTone, sensitivity: snap.vialSensitivity });
      }
    }, [snap.modules.caret, resolvedTone, snap.vialSensitivity]);

    React.useEffect(() => {
      if (!snap.modules.feather || typeof t3pCreateStreamFeather !== "function") {
        featherRef.current?.dispose();
        featherRef.current = null;
      } else {
        if (!featherRef.current) featherRef.current = t3pCreateStreamFeather();
        featherRef.current.updateState({ working: Boolean(active?.working), sensitivity: snap.vialSensitivity });
      }
    }, [snap.modules.feather, active?.working, snap.vialSensitivity]);

    React.useEffect(() => {
      if (!snap.modules.turnbar || typeof t3pCreateTurnBar !== "function") {
        turnRef.current?.dispose();
        turnRef.current = null;
      } else {
        if (!turnRef.current) turnRef.current = t3pCreateTurnBar({ tr: (a, b) => trRef.current(a, b) });
        turnRef.current.updateState({
          dockOffsetPx: dockRightOffset,
          hiddenByOverlay: Boolean(snap.toolboxOpen && snap.dockMode !== "modal"),
          accentTone: resolvedTone,
        });
      }
    }, [snap.modules.turnbar, dockRightOffset, snap.toolboxOpen, snap.dockMode, resolvedTone]);

    React.useEffect(() => {
      if (!snap.modules.selbar || typeof t3pCreateSelectionBar !== "function") {
        selRef.current?.dispose();
        selRef.current = null;
      } else if (!selRef.current) {
        selRef.current = t3pCreateSelectionBar({
          tr: (a, b) => trRef.current(a, b),
          onAsk: (txt) => {
            const quoted = String(txt).split("\n").map((l) => "> " + l).join("\n") + "\n\n";
            if (host.composer?.insert?.(quoted)) {
              host.composer?.focus?.();
              showToast(trRef.current("已引用到输入框", "Quoted into composer"));
            }
          },
          onSaveSnippet: (txt) => {
            const title = String(txt).replace(/\s+/g, " ").trim().slice(0, 18) || trRef.current("摘录指令", "Saved clip");
            const next = [{ id: "snip-" + Date.now(), title, desc: String(txt).slice(0, 64), body: String(txt), category: "custom" }, ...(state.customSnippets || [])].slice(0, 50);
            saveCustomSnippets(next);
            showToast(trRef.current(`已存入指令「${title}」`, `Saved snippet "${title}"`));
          },
          onCopy: copySafe,
        });
      }
    }, [snap.modules.selbar, copySafe]);

    React.useEffect(() => {
      if (!snap.modules.focusGuard || typeof t3pCreateFocusGuard !== "function") {
        focusRef.current?.dispose();
        focusRef.current = null;
      } else {
        if (!focusRef.current) {
          focusRef.current = t3pCreateFocusGuard({
            onDraftPersist: (txt) => {
              if (!state.draftAutoSave) return;
              saveDraftSnapshot(state.active?.threadKey || "__global__", txt, state.active?.model || state.active?.driver || "");
            },
          });
        }
        focusRef.current.updateState({ working: Boolean(active?.working) });
      }
    }, [snap.modules.focusGuard, active?.working]);

    React.useEffect(() => {
      if (!snap.modules.codefold || typeof t3pCreateCodeFold !== "function") {
        foldRef.current?.dispose();
        foldRef.current = null;
      } else if (!foldRef.current) {
        foldRef.current = t3pCreateCodeFold({ tr: (a, b) => trRef.current(a, b), onCopy: copySafe });
      }
    }, [snap.modules.codefold, copySafe]);

    React.useEffect(() => {
      if (!snap.draftBadge || typeof t3pCreateDraftBadge !== "function") {
        draftBadgeRef.current?.dispose();
        draftBadgeRef.current = null;
      } else {
        if (!draftBadgeRef.current) {
          draftBadgeRef.current = t3pCreateDraftBadge({
            getText: () => (host.composer?.getText ? host.composer.getText() : ""),
            getComposer: () => (host.dom?.composer ? host.dom.composer() : null),
            tr: (a, b) => trRef.current(a, b),
          });
        }
        draftBadgeRef.current.updateState();
      }
    }, [snap.draftBadge, active?.threadKey]);

    React.useEffect(() => {
      return () => {
        rimRef.current?.dispose();
        caretRef.current?.dispose();
        featherRef.current?.dispose();
        turnRef.current?.dispose();
        selRef.current?.dispose();
        focusRef.current?.dispose();
        foldRef.current?.dispose();
        draftBadgeRef.current?.dispose();
      };
    }, []);

    return null;
  }

  // ---------- 4. On-demand Prism Dock / Modal + Top-Center Undo Toast ----------
  function AppMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const isZh = lang !== "en";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
    const activeCarrier = t3pCarrierKey(snap.active?.driver, snap.active?.model);

    return h(
      React.Fragment,
      null,
      h(EnhanceMount, { snap, tr }),
      h(T3PPrismToolbox, {
        host,
        open: snap.toolboxOpen,
        activeTab: snap.activeTab,
        setActiveTab,
        closeModal: closeToolbox,
        modules: snap.modules,
        toggleModule,
        vialSensitivity: snap.vialSensitivity,
        accentTone: snap.accentTone,
        resolvedTone,
        carrierPulse: snap.carrierPulse,
        activeCarrier,
        rendererMode: snap.rendererMode,
        onRendererMode: setRendererMode,
        dockMode: snap.dockMode,
        toggleDockMode,
        dockWidth: snap.dockWidth,
        setDockWidth,
        toolboxWide: snap.toolboxWide,
        toggleWide,
        snap,
        customSnippets: snap.customSnippets,
        saveCustomSnippets,
        saveDraftSnapshot,
        restoreDraft,
        toggleVaultPin,
        deleteDraft,
        notify: showToast,
        tr,
        isZh,
        shortcutLabel,
      }),
      snap.toast
        ? h(
            "div",
            { className: "t3p-toast", role: "status", "aria-live": "polite", "data-t3p-toast": "1" },
            h("span", null, snap.toast.text),
            snap.toast.undoModule
              ? h(
                  "button",
                  {
                    type: "button",
                    className: "t3p-btn t3p-btn-sm t3p-btn-primary",
                    "data-t3p-undo": snap.toast.undoModule,
                    onClick: () => {
                      const modKey = snap.toast.undoModule;
                      clearToastTimer();
                      state.toast = null;
                      setModule(modKey, true, { silent: true });
                    },
                  },
                  snap.toast.undoLabel || tr("撤销", "Undo")
                )
              : null
          )
        : null
    );
  }

  // ---------- 5. Settings View (with Live WebGL2 Preview, Popover Order & Config JSON IO) ----------
  function SettingsView() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const [pingInfo, setPingInfo] = React.useState(null);
    const [cfgMode, setCfgMode] = React.useState(null); // null | "import" | "export"
    const [cfgText, setCfgText] = React.useState("");
    const [modsOpen, setModsOpen] = React.useState(false);
    const enabledCount = Object.values(snap.modules || {}).filter(Boolean).length;
    const appearanceDirty =
      snap.vialStyle !== "capsule" ||
      snap.accentTone !== "auto" ||
      snap.rimIntensity !== "standard" ||
      snap.dockMode !== "dock" ||
      snap.vialSensitivity !== "normal";

    React.useEffect(() => {
      let alive = true;
      host.server?.call?.("ping", {}).then(
        (res) => { if (alive) setPingInfo(res); },
        () => { if (alive) setPingInfo({ ok: false }); }
      );
      return () => { alive = false; };
    }, []);

    const isDark = t3pIsDarkMode();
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

    const opticalMods = [
      ["vial", tr("流体上下文瓶", "Context Vial"), tr("工具栏晶体液囊 + 双栏 WebGL2 宝石玻璃试管与 4 层防抖测速", "Mini fluid trigger & WebGL2 jewel-glass TTFT/TPS console")],
      ["rim", tr("输入框棱镜光边", "Composer Prism Rim"), tr("双层折射光边（仅环绕输入区，空闲即清零停帧）", "Dual-layer optical border around composer only; sleeps when idle")],
      ["guard", tr("上下文预警条", "Guard Banner"), tr("上下文 ≥88% 或逼近压缩线时弹出原生提醒条", "Native banner above composer at >=88% or near auto-compact")],
      ["caret", tr("丝滑惯性光标", "Smooth Caret"), tr("输入区阻尼平滑滑行光学光标，静止自动隐身", "Spring-damped optical typing caret; fades when idle")],
      ["feather", tr("墨水渐显吐字", "Ink Stream Feather"), tr("基于原生 CSS.highlights 零节点 5 阶柔和浮现", "Zero-node 5-step CSS.highlights fade-in while streaming")],
      ["focusGuard", tr("流式防抢焦点", "Focus Guard"), tr("流式吐字不夺焦点，并防抖自动留存未发长草稿", "Prevents focus drop during streaming & auto-persists drafts")],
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
      platinum: tr("铂翠", "Platinum"),
      amber: tr("琥珀", "Amber"),
      indigo: tr("深鲸靛", "Indigo"),
      iris: tr("紫晶", "Iris"),
      mono: tr("石墨", "Mono"),
    };

    const toneShortLabels = {
      auto: tr("随引擎", "Auto"),
      cobalt: tr("深海", "Blue"),
      platinum: tr("铂翠", "Jade"),
      amber: tr("琥珀", "Amber"),
      indigo: tr("鲸靛", "Indigo"),
      iris: tr("紫晶", "Iris"),
      mono: tr("石墨", "Mono"),
    };

    const styleLabels = {
      capsule: tr("液囊", "Capsule"),
      tube: tr("微管", "Tube"),
      ring: tr("微环", "Ring"),
    };

    const toneOrder = ["auto", "cobalt", "platinum", "amber", "indigo", "iris", "mono"];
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

    const renderSwitchCard = (items) =>
      h(
        "div",
        { className: "t3p-set-card" },
        items.map(([key, title, desc]) =>
          h(
            "div",
            { key, className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, title), h("div", { className: "t3p-set-desc" }, desc)),
            h("button", { type: "button", role: "switch", "aria-checked": snap.modules[key] ? "true" : "false", "aria-label": title, className: "t3p-switch" + (snap.modules[key] ? " on" : ""), onClick: () => toggleModule(key) })
          )
        )
      );

    return h(
      "div",
      { className: "t3p-settings", "data-t3p-settings": "1", "data-t3p-tone": resolvedTone },
      h(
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
              h("span", { className: "t3p-stage-title" }, `${toneLabels[resolvedTone] || toneLabels.cobalt} · ${styleLabels[snap.vialStyle] || styleLabels.capsule}`),
              snap.accentTone === "auto" ? h("span", { className: "t3p-pill" }, toneLabels.auto) : null
            ),
            h(
              "div",
              { style: { display: "inline-flex", alignItems: "center", gap: "5px", flexShrink: 0 } },
              h("span", { className: "t3p-pill t3p-mono" }, snap.rendererMode === "2d" ? "2D" : "WebGL2"),
              appearanceDirty
                ? h("button", { type: "button", className: "t3p-icon-btn", title: tr("恢复默认外观", "Reset appearance"), "aria-label": tr("重置外观", "Reset appearance"), onClick: () => { setVialStyle("capsule"); setAccentTone("auto"); setRimIntensity("standard"); setDockMode("dock"); setVialSensitivity("normal"); showToast(tr("已恢复默认外观", "Appearance reset")); } }, h(T3PIcon, { h, name: "reset", size: 12 }))
                : null
            )
          ),
          h("div", { className: "t3p-set-desc" }, tr("点击试管起涟漪 · 液色与光边实时联动", "Click vial for ripples · syncs vial, rim & caret")),
          h(
            "div",
            { className: "t3p-stage-composer", "data-rim": snap.rimIntensity },
            h("span", { className: "t3p-stage-prompt" }, tr("输入消息，按 Enter 发送…", "Ask anything, press Enter to send…")),
            h(
              "div",
              { style: { display: "inline-flex", alignItems: "center", gap: "6px", flexShrink: 0 } },
              h(
                "div",
                { className: "t3p-stage-trigger t3p-num" },
                h(T3PVialCanvas, { h, React, metrics: previewMetrics, working: true, compacting: false, sensitivity: snap.vialSensitivity, variant: "mini", vialStyle: snap.vialStyle, isDark, accentTone: resolvedTone, stirSignal: 0, interactive: false }),
                snap.vialStyle === "tube" ? null : h("span", null, "62%")
              ),
              h("span", { className: "t3p-stage-send", "aria-hidden": "true" }, "↑")
            )
          )
        )
      ),
      h(
        "div",
        { className: "t3p-set-group", "data-t3p-set-group": "appearance" },
        h("div", { className: "t3p-set-group-title" }, tr("外观与光学", "Appearance & Optics")),
        h(
          "div",
          { className: "t3p-set-card" },
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("工具栏入口样式", "Trigger style")), h("div", { className: "t3p-set-desc" }, tr("水平透光液囊、竖向晶体微管或极简微环", "Liquid capsule, slender glass tube, or minimal ring"))),
            h("div", { className: "t3p-seg" }, [["capsule", styleLabels.capsule], ["tube", styleLabels.tube], ["ring", styleLabels.ring]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialStyle === val ? " active" : ""), "data-t3p-set-style": val, onClick: () => setVialStyle(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-row", style: { flexDirection: "column", alignItems: "stretch", gap: "8px" } },
            h(
              "div",
              { className: "t3p-orb-hd" },
              h("div", null, h("div", { style: { fontWeight: 600 } }, tr("光学液色", "Optical tone")), h("div", { className: "t3p-set-desc" }, tr("「随引擎」自动适配当前会话模型色域", "Auto matches active engine palette across vial, rim & caret"))),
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
                  h(
                    "span",
                    { className: "t3p-swatch-disc is-" + val, "aria-hidden": "true" },
                    val === "auto" ? h(T3PIcon, { h, name: "prism", size: 11 }) : null
                  ),
                  h("span", { className: "t3p-swatch-lbl" }, toneShortLabels[val])
                )
              )
            )
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("光边强度", "Rim intensity")), h("div", { className: "t3p-set-desc" }, tr("调整输入框双层折射光晕厚度与亮度", "Controls composer prism rim bloom and brightness"))),
            h("div", { className: "t3p-seg" }, [["soft", tr("柔和", "Soft")], ["standard", tr("标准", "Normal")], ["vivid", tr("炫彩", "Vivid")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.rimIntensity === val ? " active" : ""), "data-t3p-set-rim": val, onClick: () => setRimIntensity(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("流体动效灵敏度", "Fluid motion")), h("div", { className: "t3p-set-desc" }, tr("静止自动休眠；静态完全关闭波浪与光边", "Sleeps when calm; Static disables animations"))),
            h("div", { className: "t3p-seg" }, [["normal", tr("正常", "Normal")], ["soft", tr("柔缓", "Soft")], ["static", tr("静态", "Static")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialSensitivity === val ? " active" : ""), onClick: () => setVialSensitivity(val) }, label)
            ))
          )
        )
      ),
      h(
        "div",
        { className: "t3p-set-group", "data-t3p-set-group": "workflow" },
        h("div", { className: "t3p-set-group-title" }, tr("交互与自动化", "Workflow & Automation")),
        h(
          "div",
          { className: "t3p-set-card" },
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("工具箱布局", "Toolbox layout")), h("div", { className: "t3p-set-desc" }, tr("默认右侧图标轨悬浮抽屉（可拖拽调宽）", "Floating right icon-rail drawer keeps chat visible"))),
            h("div", { className: "t3p-seg" }, [["dock", tr("抽屉", "Dock")], ["modal", tr("弹窗", "Modal")]].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.dockMode === val ? " active" : ""), "data-t3p-set-layout": val, onClick: () => setDockMode(val) }, label)
            ))
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("工具栏独立指令按钮", "Standalone snippets button")), h("div", { className: "t3p-set-desc" }, tr("默认关闭（右键液囊即可弹出极速指令）", "Off by default — right-click the vial for quick snippets"))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.showQuickSnipBtn ? "true" : "false", "aria-label": tr("工具栏独立指令按钮", "Standalone snippets button"), "data-t3p-set-qsnip": "1", className: "t3p-switch" + (snap.showQuickSnipBtn ? " on" : ""), onClick: () => setShowQuickSnipBtn(!snap.showQuickSnipBtn) })
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("长草稿软预算浮标", "Draft budget pill")), h("div", { className: "t3p-set-desc" }, tr("仅输入 ≥120 字时提示预估 Token 与 200/500/1000 档位", "Shows estimated tokens only when drafting >=120 chars"))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.draftBadge ? "true" : "false", "aria-label": tr("长草稿软预算浮标", "Draft budget pill"), className: "t3p-switch" + (snap.draftBadge ? " on" : ""), onClick: () => setDraftBadge(!snap.draftBadge) })
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("低余量光边提示", "Low-quota rim breath")), h("div", { className: "t3p-set-desc" }, tr("可选：仅当已安装独立额度面板且当前引擎余量 <15% 时温和呼吸", "Optional: soft amber rim breath only if separate quota panel signals <15%"))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.lowQuotaRimBreath ? "true" : "false", "aria-label": tr("低余量光边提示", "Low-quota rim breath"), className: "t3p-switch" + (snap.lowQuotaRimBreath ? " on" : ""), onClick: () => setLowQuotaRimBreath(!snap.lowQuotaRimBreath) })
          ),
          h(
            "div",
            { className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, tr("草稿自动备份", "Auto-backup drafts")), h("div", { className: "t3p-set-desc" }, tr("每会话保留最近 3 版历史，置顶草稿不会被淘汰", "Keeps up to 3 versions per thread; pinned drafts stay safe"))),
            h("button", { type: "button", role: "switch", "aria-checked": snap.draftAutoSave ? "true" : "false", "aria-label": tr("草稿自动备份", "Auto-backup drafts"), className: "t3p-switch" + (snap.draftAutoSave ? " on" : ""), onClick: () => setDraftAutoSave(!snap.draftAutoSave) })
          )
        )
      ),
      h(
        "div",
        { className: "t3p-set-card", "data-t3p-mods-collapse": "1" },
        h(
          "button",
          { type: "button", className: "t3p-collapse-hd", "aria-expanded": modsOpen ? "true" : "false", "data-t3p-mods-toggle": "1", onClick: () => setModsOpen((v) => !v) },
          h("span", null, tr(`功能模块（${enabledCount}/12 已启用）`, `Modules (${enabledCount}/12 enabled)`)),
          h("span", { style: { fontSize: "11px", color: "var(--t3p-muted)", fontWeight: 500 } }, modsOpen ? tr("收起 ▴", "Hide ▴") : tr("展开 ▾", "Show ▾"))
        ),
        modsOpen
          ? h(
              "div",
              { style: { marginTop: "8px", borderTop: "1px solid var(--t3p-border)", paddingTop: "6px" } },
              [...opticalMods, ...workflowMods].map(([key, title, desc]) =>
                h(
                  "div",
                  { key, className: "t3p-set-row" },
                  h("div", null, h("div", { style: { fontWeight: 600 } }, title), h("div", { className: "t3p-set-desc" }, desc)),
                  h("button", { type: "button", role: "switch", "aria-checked": snap.modules[key] ? "true" : "false", "aria-label": title, className: "t3p-switch" + (snap.modules[key] ? " on" : ""), onClick: () => toggleModule(key) })
                )
              )
            )
          : null
      ),
      h(
        "div",
        { className: "t3p-set-card", "data-t3p-pop-sections": "1" },
        h("div", { style: { fontWeight: 600, marginBottom: "6px" } }, tr("光学控制台区块顺序与显隐", "Console section order & visibility")),
        snap.popoverSections.map((sec, idx) =>
          h(
            "div",
            { key: sec.id, className: "t3p-set-order-row", "data-t3p-sec-row": sec.id },
            h("span", null, secNames[sec.id] || sec.id),
            h(
              "div",
              { style: { display: "inline-flex", alignItems: "center", gap: "5px" } },
              h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: idx === 0, "data-t3p-sec-up": sec.id, onClick: () => moveSection(idx, -1), "aria-label": tr("上移", "Move up") }, "↑"),
              h("button", { type: "button", className: "t3p-btn t3p-btn-sm", disabled: idx === snap.popoverSections.length - 1, "data-t3p-sec-down": sec.id, onClick: () => moveSection(idx, 1), "aria-label": tr("下移", "Move down") }, "↓"),
              h("button", { type: "button", role: "switch", "aria-checked": sec.visible ? "true" : "false", className: "t3p-switch" + (sec.visible ? " on" : ""), "data-t3p-sec-toggle": sec.id, onClick: () => toggleSection(idx) })
            )
          )
        )
      ),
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
              h("textarea", { className: "t3p-textarea t3p-mono", rows: 4, value: cfgText, placeholder: '{"accentTone":"auto","vialStyle":"capsule"}', onChange: (e) => setCfgText(e.target.value) }),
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
            h("button", { type: "button", className: "t3p-btn t3p-btn-sm", onClick: () => openToolbox("context") }, tr("打开", "Open"))
          )
        )
      )
    );
  }

  host.register("chat.overlay", ChatObserver);
  host.register("composer.toolbar", VialMount, { order: 10 });
  host.register("composer.banner", BannerMount, { order: 10 });
  host.register("app", AppMount);

  if (host.commands?.register) {
    host.commands.register({
      id: "open-toolbox",
      title: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("打开棱镜抽屉 / 工具箱", "Open T3 Prism Dock"),
      description: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("WebGL2 上下文瓶、4层测速、草稿保险库 v2、多 Agent 指令与系统体检", "WebGL2 context vial, 4-layer speed stats, draft vault v2, snippets & radar"),
      keywords: ["prism", "dock", "context", "vial", "compact", "draft", "snippet", "radar", "棱镜", "抽屉", "上下文"],
      shortcut: "Mod+Alt+P",
      run: () => openToolbox(),
    });
    host.commands.register({
      id: "compact-safe",
      title: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("安全压缩上下文（先备份草稿）", "Compact context (backup draft first)"),
      keywords: ["compact", "context", "压缩", "上下文"],
      run: () => {
        const key = state.active?.threadKey || "__global__";
        const model = state.active?.model || state.active?.driver || "";
        const cur = host.composer?.getText?.() || "";
        if (cur.trim() && cur.trim() !== "/compact") saveDraftSnapshot(key, cur, model);
        if (host.composer?.setText) {
          host.composer.setText("/compact");
          host.composer?.focus?.();
        }
      },
    });
  }

  if (typeof host.settings === "function") host.settings(SettingsView);

  return () => {
    if (typeof window !== "undefined") window.removeEventListener("t3x:carrier-pulse", onCarrierPulse);
    clearToastTimer();
    listeners.clear();
  };
})(host);

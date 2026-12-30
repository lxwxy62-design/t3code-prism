// T3 Prism v0.12.0 — Unified dual-entry control center (15x21 frameless cup, Dock Settings,
// Cache-first bar, DB/stream telemetry hydration, persistent history & 28px crystal effort slider) (MIT).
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
    turnbar: false,
    selbar: true,
    codefold: true,
    snippets: true,
    threads: true,
    radar: true,
    effortSlider: true,
  };

  const DEFAULT_METRICS = ["speed", "cache", "context"];
  const OLD_DEFAULT_METRICS_V011 = ["speed", "ttft", "cache", "context"];
  const ALLOWED_METRICS = ["speed", "ttft", "cache", "tokens", "context"];
  const SCENE_PRESETS = {
    ultra: { rimIntensity: "vivid", rimMode: "prism", vialSensitivity: "normal", prismBorders: true, toolbarTelemetry: true },
    focus: { rimIntensity: "soft", rimMode: "silver", vialSensitivity: "soft", prismBorders: false, toolbarTelemetry: true },
    eco: { rimIntensity: "soft", rimMode: "off", vialSensitivity: "static", prismBorders: false, toolbarTelemetry: true },
  };
  const DEFAULT_CFG = {
    vialStyle: "tube",
    accentTone: "auto",
    rimMode: "prism",
    rimIntensity: "standard",
    prismBorders: true,
    vialSensitivity: "normal",
    toolbarTelemetry: true,
    toolbarMetrics: DEFAULT_METRICS,
    speedCardEnabled: false,
    popCardMode: "vial",
    showQuotaRow: false,
    guardThreshold: "85",
    dockMode: "dock",
    showQuickSnipBtn: false,
    draftBadge: true,
    lowQuotaRimBreath: false,
    draftAutoSave: true,
  };

  const DEFAULT_SECTIONS = [
    { id: "speed", visible: true },
    { id: "spectrum", visible: true },
    { id: "trend", visible: false },
  ];

  const STORAGE_KEYS = {
    modules: "modules",
    prismBorders: "prismBorders",
    showQuickSnipBtn: "showQuickSnipBtn",
    draftAutoSave: "draftAutoSave",
    draftBadge: "draftBadge",
    lowQuotaRimBreath: "lowQuotaRimBreath",
    vialSensitivity: "vialSensitivity",
    vialStyle: "vialStyle",
    toolbarTelemetry: "toolbarTelemetry",
    toolbarMetrics: "toolbarMetrics",
    speedCardEnabled: "speedCardEnabled",
    accentTone: "accentTone",
    rimMode: "rimMode",
    rimIntensity: "rimIntensity",
    guardThreshold: "guardThreshold",
    showQuotaRow: "showQuotaRow",
    popoverSections: "popoverSections",
    popCardMode: "popCardMode",
    popTrendOpen: "popTrendOpen",
    dockMode: "dockMode",
    dockWidth: "dockWidth",
    toolboxWide: "toolboxWide",
    customSnippets: "customSnippets",
    draftVault: "draftVault",
    historyCache: "historyCache",
    speedCache: "speedCache",
  };

  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || "");
  const shortcutLabel = isMac ? "⌘⌥P" : "Ctrl+Alt+P";
  const makeTr = (lang) => (zh, en) => (lang === "en" ? en : zh);

  const normStyle = (v) => (v === "capsule" ? "capsule" : v === "ring" ? "ring" : "tube");
  const normTone = (v) =>
    ["auto", "cobalt", "platinum", "amber", "indigo", "iris", "mono"].includes(v) ? v : "auto";
  const normRimMode = (v) => (v === "silver" ? "silver" : v === "off" ? "off" : "prism");
  const normRim = (v) => (["soft", "standard", "vivid"].includes(v) ? v : "standard");
  const normGuardThreshold = (v) =>
    v === "off" || v === false ? "off" : ["75", "80", "85", "90"].includes(String(v)) ? String(v) : "85";
  const normMetrics = (raw) => {
    const arr = Array.isArray(raw) ? raw : typeof raw === "string" && raw.trim() ? raw.split(",") : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const k = String(item || "").trim().toLowerCase();
      if (ALLOWED_METRICS.includes(k) && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    return out.length ? ALLOWED_METRICS.filter((k) => seen.has(k)) : [...DEFAULT_METRICS];
  };
  const sameList = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => x === b[i]);
  const normPopCardMode = (v) => (v === "bar" ? "bar" : "vial");
  const normDockMode = (v) => (v === "modal" ? "modal" : "dock");
  const normDockWidth = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(t3pClamp(n, 360, 580)) : 420;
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
  if (speedTracker && typeof speedTracker.importCache === "function") {
    speedTracker.importCache(safeGet(STORAGE_KEYS.speedCache, {}));
  }
  const initialHistoryCache =
    typeof t3pTrimHistoryCache === "function"
      ? t3pTrimHistoryCache(safeGet(STORAGE_KEYS.historyCache, {}), 20, 40)
      : {};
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
      telemetrySource: "none",
    },
    historyByThread: initialHistoryCache,
    telemetryByThread: {},
    compactionsByThread: {},
    routeByThread: {},
    carrierPulse: typeof window !== "undefined" ? sanitizePulse(window.__t3xCarrierPulse) : null,
    rendererMode: "webgl2",
    draftVault: t3pTruncateVault(safeGet(STORAGE_KEYS.draftVault, {}), 12),
    modules: { ...DEFAULT_MODULES, ...(safeGet(STORAGE_KEYS.modules, null) || {}) },
    prismBorders: safeGet(STORAGE_KEYS.prismBorders, true) !== false,
    showQuickSnipBtn: safeGet(STORAGE_KEYS.showQuickSnipBtn, false) === true,
    draftAutoSave: safeGet(STORAGE_KEYS.draftAutoSave, true) !== false,
    draftBadge: safeGet(STORAGE_KEYS.draftBadge, true) !== false,
    lowQuotaRimBreath: safeGet(STORAGE_KEYS.lowQuotaRimBreath, false) === true,
    vialSensitivity: ["normal", "soft", "static"].includes(safeGet(STORAGE_KEYS.vialSensitivity, "normal"))
      ? safeGet(STORAGE_KEYS.vialSensitivity, "normal")
      : "normal",
    vialStyle: normStyle(safeGet(STORAGE_KEYS.vialStyle, "tube")),
    toolbarTelemetry: safeGet(STORAGE_KEYS.toolbarTelemetry, true) !== false,
    toolbarMetrics: normMetrics(safeGet(STORAGE_KEYS.toolbarMetrics, DEFAULT_METRICS)),
    speedCardEnabled: safeGet(STORAGE_KEYS.speedCardEnabled, false) === true,
    accentTone: normTone(safeGet(STORAGE_KEYS.accentTone, "auto")),
    rimMode: normRimMode(safeGet(STORAGE_KEYS.rimMode, "prism")),
    rimIntensity: normRim(safeGet(STORAGE_KEYS.rimIntensity, "standard")),
    guardThreshold: normGuardThreshold(safeGet(STORAGE_KEYS.guardThreshold, "85")),
    showQuotaRow: safeGet(STORAGE_KEYS.showQuotaRow, false) === true,
    popoverSections: normSections(safeGet(STORAGE_KEYS.popoverSections, DEFAULT_SECTIONS)),
    popCardMode: normPopCardMode(safeGet(STORAGE_KEYS.popCardMode, "vial")),
    popTrendOpen: safeGet(STORAGE_KEYS.popTrendOpen, false) === true,
    dockMode: normDockMode(safeGet(STORAGE_KEYS.dockMode, "dock")),
    dockWidth: normDockWidth(safeGet(STORAGE_KEYS.dockWidth, 420)),
    toolboxWide: Boolean(safeGet(STORAGE_KEYS.toolboxWide, false)),
    customSnippets: Array.isArray(safeGet(STORAGE_KEYS.customSnippets, [])) ? safeGet(STORAGE_KEYS.customSnippets, []) : [],
    dismissedGuards: {},
    toolboxOpen: false,
    activeTab: "context",
    settingsFocus: null,
    toast: null,
  };

  {
    const savedModules = safeGet(STORAGE_KEYS.modules, null);
    if (!safeGet("turnbarDefaultOffV091", false)) {
      safeSet("turnbarDefaultOffV091", true);
      if (savedModules && typeof savedModules === "object" && savedModules.turnbar === true) {
        state.modules.turnbar = false;
        safeSet(STORAGE_KEYS.modules, state.modules);
      }
    }
    if (!safeGet("vialCupDefaultV010", false)) {
      safeSet("vialCupDefaultV010", true);
      if (safeGet(STORAGE_KEYS.vialStyle, null) === "capsule") {
        state.vialStyle = "tube";
        safeSet(STORAGE_KEYS.vialStyle, "tube");
      }
    }
    if (!safeGet("dockWidth420V0111", false)) {
      safeSet("dockWidth420V0111", true);
      if (safeGet(STORAGE_KEYS.dockWidth, null) === 460) {
        state.dockWidth = 420;
        safeSet(STORAGE_KEYS.dockWidth, 420);
      }
    }
    if (!safeGet("barNoTtftDefaultV012", false)) {
      safeSet("barNoTtftDefaultV012", true);
      const savedMetrics = safeGet(STORAGE_KEYS.toolbarMetrics, null);
      if (savedMetrics && sameList(normMetrics(savedMetrics), OLD_DEFAULT_METRICS_V011)) {
        state.toolbarMetrics = [...DEFAULT_METRICS];
        safeSet(STORAGE_KEYS.toolbarMetrics, state.toolbarMetrics);
      }
    }
  }

  let toastTimer = 0;
  let lastThreadKey = null;
  let lastDraftSeen = "";
  let wasCompactingByThread = {};
  let historyPersistTimer = 0;
  let speedPersistTimer = 0;
  let telemetryRetryTimer = 0;
  let telemetryInFlightKey = null;
  let lastFetchedThreadKey = null;
  let lastWorkingByThread = {};
  let disposed = false;

  const persistHistoryCache = () => {
    if (disposed || historyPersistTimer) return;
    historyPersistTimer = window.setTimeout(() => {
      historyPersistTimer = 0;
      if (disposed) return;
      const trimmed =
        typeof t3pTrimHistoryCache === "function"
          ? t3pTrimHistoryCache(state.historyByThread, 20, 40)
          : state.historyByThread;
      safeSet(STORAGE_KEYS.historyCache, trimmed);
    }, 600);
  };

  const persistSpeedCache = () => {
    if (disposed || !speedTracker || typeof speedTracker.exportCache !== "function" || speedPersistTimer) return;
    speedPersistTimer = window.setTimeout(() => {
      speedPersistTimer = 0;
      if (disposed) return;
      safeSet(STORAGE_KEYS.speedCache, speedTracker.exportCache());
    }, 600);
  };

  const fetchThreadTelemetry = (threadKey, threadId, retryIfStale = false) => {
    if (disposed || !threadKey || !threadId || typeof host.server?.call !== "function") return;
    const reqKey = `${threadKey}:${retryIfStale ? "r" : "i"}`;
    if (telemetryInFlightKey === reqKey) return;
    telemetryInFlightKey = reqKey;
    const prevOrdinal = state.telemetryByThread[threadKey]?.latestOrdinal || 0;
    Promise.resolve()
      .then(() => host.server.call("thread-telemetry", { threadId }))
      .then((res) => {
        if (telemetryInFlightKey === reqKey) telemetryInFlightKey = null;
        if (disposed || !res || !res.ok) return;
        const summary = res.summary || null;
        state.telemetryByThread = { ...state.telemetryByThread, [threadKey]: summary };
        if (Array.isArray(res.historyPoints) && res.historyPoints.length > 0) {
          const merged =
            typeof t3pMergeHistoryPoints === "function"
              ? t3pMergeHistoryPoints(state.historyByThread[threadKey], res.historyPoints, 40)
              : res.historyPoints;
          state.historyByThread = { ...state.historyByThread, [threadKey]: merged };
          persistHistoryCache();
        }
        if (speedTracker && typeof speedTracker.hydrateFromTelemetry === "function") {
          const hydrated = speedTracker.hydrateFromTelemetry(threadKey, res);
          if (!state.active || state.active.threadKey === threadKey) {
            state.speedStats = hydrated;
          }
          persistSpeedCache();
        }
        emit();
        if (
          retryIfStale &&
          summary &&
          summary.latestOrdinal === prevOrdinal &&
          state.active?.threadKey === threadKey
        ) {
          if (telemetryRetryTimer) window.clearTimeout(telemetryRetryTimer);
          telemetryRetryTimer = window.setTimeout(() => {
            telemetryRetryTimer = 0;
            if (!disposed && state.active?.threadKey === threadKey) {
              fetchThreadTelemetry(threadKey, threadId, false);
            }
          }, 750);
        }
      })
      .catch(() => {
        if (telemetryInFlightKey === reqKey) telemetryInFlightKey = null;
      });
  };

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
        effortSlider: tr("光感推理滑块", "Effort Slider"),
      };
      showToast(tr(`已关闭「${labels[key]}」`, `Disabled ${labels[key]}`), {
        undoModule: key,
        undoLabel: tr("撤销", "Undo"),
        durationMs: 6000,
      });
    }
    if (key === "effortSlider") syncEffortSlot();
  };

  const toggleModule = (key) => setModule(key, !state.modules[key]);
  const dismissGuard = (threadKey) => {
    state.dismissedGuards = { ...state.dismissedGuards, [threadKey || "__global__"]: true };
    emit();
  };
  const setPrismBorders = (on) => { state.prismBorders = Boolean(on); safeSet(STORAGE_KEYS.prismBorders, state.prismBorders); emit(); };
  const setShowQuickSnipBtn = (on) => { state.showQuickSnipBtn = Boolean(on); safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn); emit(); };
  const setDraftAutoSave = (on) => { state.draftAutoSave = Boolean(on); safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave); emit(); };
  const setDraftBadge = (on) => { state.draftBadge = Boolean(on); safeSet(STORAGE_KEYS.draftBadge, state.draftBadge); emit(); };
  const setLowQuotaRimBreath = (on) => { state.lowQuotaRimBreath = Boolean(on); safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath); emit(); };
  const setVialSensitivity = (val) => { if (["normal", "soft", "static"].includes(val)) { state.vialSensitivity = val; safeSet(STORAGE_KEYS.vialSensitivity, val); emit(); } };
  const setVialStyle = (val) => { const next = normStyle(val); if (state.vialStyle !== next) { state.vialStyle = next; safeSet(STORAGE_KEYS.vialStyle, next); emit(); } };
  const setToolbarTelemetry = (on) => { state.toolbarTelemetry = Boolean(on); safeSet(STORAGE_KEYS.toolbarTelemetry, state.toolbarTelemetry); emit(); };
  const setToolbarMetrics = (next) => { const list = normMetrics(next); state.toolbarMetrics = list; safeSet(STORAGE_KEYS.toolbarMetrics, list); emit(); };
  const setSpeedCardEnabled = (on) => { state.speedCardEnabled = Boolean(on); safeSet(STORAGE_KEYS.speedCardEnabled, state.speedCardEnabled); emit(); };
  const setAccentTone = (val) => { const next = normTone(val); if (state.accentTone !== next) { state.accentTone = next; safeSet(STORAGE_KEYS.accentTone, next); emit(); } };
  const setRimMode = (val) => { const next = normRimMode(val); if (state.rimMode !== next) { state.rimMode = next; safeSet(STORAGE_KEYS.rimMode, next); emit(); } };
  const setRimIntensity = (val) => { const next = normRim(val); if (state.rimIntensity !== next) { state.rimIntensity = next; safeSet(STORAGE_KEYS.rimIntensity, next); emit(); } };
  const setGuardThreshold = (val) => { const next = normGuardThreshold(val); if (state.guardThreshold !== next) { state.guardThreshold = next; safeSet(STORAGE_KEYS.guardThreshold, next); emit(); } };
  const setShowQuotaRow = (on) => { state.showQuotaRow = Boolean(on); safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow); emit(); };
  const applyScenePreset = (id) => {
    const spec = SCENE_PRESETS[id];
    if (!spec) return;
    state.rimIntensity = spec.rimIntensity;
    state.rimMode = spec.rimMode;
    state.vialSensitivity = spec.vialSensitivity;
    state.prismBorders = spec.prismBorders;
    state.toolbarTelemetry = spec.toolbarTelemetry;
    safeSet(STORAGE_KEYS.rimIntensity, state.rimIntensity);
    safeSet(STORAGE_KEYS.rimMode, state.rimMode);
    safeSet(STORAGE_KEYS.vialSensitivity, state.vialSensitivity);
    safeSet(STORAGE_KEYS.prismBorders, state.prismBorders);
    safeSet(STORAGE_KEYS.toolbarTelemetry, state.toolbarTelemetry);
    emit();
  };
  const setPopoverSections = (next) => {
    state.popoverSections = normSections(next);
    safeSet(STORAGE_KEYS.popoverSections, state.popoverSections);
    const trendSec = state.popoverSections.find((s) => s.id === "trend");
    const nextTrend = Boolean(trendSec && trendSec.visible);
    if (state.popTrendOpen !== nextTrend) {
      state.popTrendOpen = nextTrend;
      safeSet(STORAGE_KEYS.popTrendOpen, state.popTrendOpen);
    }
    emit();
  };
  const setPopCardMode = (val) => {
    const next = normPopCardMode(val);
    if (state.popCardMode !== next) {
      state.popCardMode = next;
      safeSet(STORAGE_KEYS.popCardMode, next);
      emit();
    }
  };
  const setPopTrendOpen = (on) => {
    const next = Boolean(on);
    if (state.popTrendOpen !== next) {
      state.popTrendOpen = next;
      safeSet(STORAGE_KEYS.popTrendOpen, next);
      emit();
    }
  };
  const toggleDockMode = () => { state.dockMode = state.dockMode === "dock" ? "modal" : "dock"; safeSet(STORAGE_KEYS.dockMode, state.dockMode); emit(); };
  const setDockMode = (val) => { const next = normDockMode(val); if (state.dockMode !== next) { state.dockMode = next; safeSet(STORAGE_KEYS.dockMode, next); emit(); } };
  const setDockWidth = (w) => { const next = normDockWidth(w); if (state.dockWidth !== next) { state.dockWidth = next; safeSet(STORAGE_KEYS.dockWidth, next); emit(); } };
  const toggleWide = () => { state.toolboxWide = !state.toolboxWide; safeSet(STORAGE_KEYS.toolboxWide, state.toolboxWide); emit(); };
  const openToolbox = (tab) => {
    try {
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("t3p:close-popover"));
    } catch {}
    if (tab && ["context", "snippets", "threads", "radar", "settings"].includes(tab)) state.activeTab = tab;
    state.toolboxOpen = true;
    emit();
  };
  const openSettings = (sectionHint) => {
    state.settingsFocus = sectionHint || null;
    openToolbox("settings");
  };
  const closeToolbox = () => { if (!state.toolboxOpen) return; state.toolboxOpen = false; emit(); };
  const setActiveTab = (tab) => { if (state.activeTab !== tab) { state.activeTab = tab; emit(); } };

  const exportConfigJson = () =>
    JSON.stringify(
      {
        schema: "t3-prism-config-v1",
        modules: state.modules,
        prismBorders: state.prismBorders,
        showQuickSnipBtn: state.showQuickSnipBtn,
        vialStyle: state.vialStyle,
        toolbarTelemetry: state.toolbarTelemetry,
        toolbarMetrics: state.toolbarMetrics,
        speedCardEnabled: state.speedCardEnabled,
        vialSensitivity: state.vialSensitivity,
        accentTone: state.accentTone,
        rimMode: state.rimMode,
        rimIntensity: state.rimIntensity,
        guardThreshold: state.guardThreshold,
        showQuotaRow: state.showQuotaRow,
        popoverSections: state.popoverSections,
        popCardMode: state.popCardMode,
        popTrendOpen: state.popTrendOpen,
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
      syncEffortSlot();
    }
    if (typeof obj.prismBorders === "boolean") setPrismBorders(obj.prismBorders);
    if (typeof obj.showQuickSnipBtn === "boolean") setShowQuickSnipBtn(obj.showQuickSnipBtn);
    if (typeof obj.vialStyle === "string") setVialStyle(obj.vialStyle);
    if (typeof obj.toolbarTelemetry === "boolean") setToolbarTelemetry(obj.toolbarTelemetry);
    if (Array.isArray(obj.toolbarMetrics) || typeof obj.toolbarMetrics === "string") setToolbarMetrics(obj.toolbarMetrics);
    if (typeof obj.speedCardEnabled === "boolean") setSpeedCardEnabled(obj.speedCardEnabled);
    if (typeof obj.vialSensitivity === "string") setVialSensitivity(obj.vialSensitivity);
    if (typeof obj.accentTone === "string") setAccentTone(obj.accentTone);
    if (typeof obj.rimMode === "string") setRimMode(obj.rimMode);
    if (typeof obj.rimIntensity === "string") setRimIntensity(obj.rimIntensity);
    if (obj.guardThreshold !== undefined) setGuardThreshold(obj.guardThreshold);
    if (typeof obj.showQuotaRow === "boolean") setShowQuotaRow(obj.showQuotaRow);
    if (Array.isArray(obj.popoverSections)) setPopoverSections(obj.popoverSections);
    if (typeof obj.popCardMode === "string") setPopCardMode(obj.popCardMode);
    if (typeof obj.popTrendOpen === "boolean") setPopTrendOpen(obj.popTrendOpen);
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
    state.prismBorders = true;
    state.showQuickSnipBtn = false;
    state.vialStyle = "tube";
    state.toolbarTelemetry = true;
    state.toolbarMetrics = [...DEFAULT_METRICS];
    state.speedCardEnabled = false;
    state.vialSensitivity = "normal";
    state.accentTone = "auto";
    state.rimMode = "prism";
    state.rimIntensity = "standard";
    state.guardThreshold = "85";
    state.showQuotaRow = false;
    state.popoverSections = normSections(DEFAULT_SECTIONS);
    state.popCardMode = "vial";
    state.popTrendOpen = false;
    state.draftAutoSave = true;
    state.draftBadge = true;
    state.lowQuotaRimBreath = false;
    state.dockMode = "dock";
    state.dockWidth = 420;
    safeSet(STORAGE_KEYS.modules, state.modules);
    safeSet(STORAGE_KEYS.prismBorders, state.prismBorders);
    safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn);
    safeSet(STORAGE_KEYS.vialStyle, state.vialStyle);
    safeSet(STORAGE_KEYS.toolbarTelemetry, state.toolbarTelemetry);
    safeSet(STORAGE_KEYS.toolbarMetrics, state.toolbarMetrics);
    safeSet(STORAGE_KEYS.speedCardEnabled, state.speedCardEnabled);
    safeSet(STORAGE_KEYS.vialSensitivity, state.vialSensitivity);
    safeSet(STORAGE_KEYS.accentTone, state.accentTone);
    safeSet(STORAGE_KEYS.rimMode, state.rimMode);
    safeSet(STORAGE_KEYS.rimIntensity, state.rimIntensity);
    safeSet(STORAGE_KEYS.guardThreshold, state.guardThreshold);
    safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow);
    safeSet(STORAGE_KEYS.popoverSections, state.popoverSections);
    safeSet(STORAGE_KEYS.popCardMode, state.popCardMode);
    safeSet(STORAGE_KEYS.popTrendOpen, state.popTrendOpen);
    safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave);
    safeSet(STORAGE_KEYS.draftBadge, state.draftBadge);
    safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath);
    safeSet(STORAGE_KEYS.dockMode, state.dockMode);
    safeSet(STORAGE_KEYS.dockWidth, state.dockWidth);
    syncEffortSlot();
    emit();
  };

  for (const [k, apply] of [
    [STORAGE_KEYS.modules, (v) => { state.modules = { ...DEFAULT_MODULES, ...(v || {}) }; syncEffortSlot(); }],
    [STORAGE_KEYS.prismBorders, (v) => (state.prismBorders = v !== false)],
    [STORAGE_KEYS.showQuickSnipBtn, (v) => (state.showQuickSnipBtn = v === true)],
    [STORAGE_KEYS.draftAutoSave, (v) => (state.draftAutoSave = v !== false)],
    [STORAGE_KEYS.draftBadge, (v) => (state.draftBadge = v !== false)],
    [STORAGE_KEYS.lowQuotaRimBreath, (v) => (state.lowQuotaRimBreath = v === true)],
    [STORAGE_KEYS.vialSensitivity, (v) => { if (["normal", "soft", "static"].includes(v)) state.vialSensitivity = v; }],
    [STORAGE_KEYS.vialStyle, (v) => (state.vialStyle = normStyle(v))],
    [STORAGE_KEYS.toolbarTelemetry, (v) => (state.toolbarTelemetry = v !== false)],
    [STORAGE_KEYS.toolbarMetrics, (v) => (state.toolbarMetrics = normMetrics(v))],
    [STORAGE_KEYS.speedCardEnabled, (v) => (state.speedCardEnabled = v === true)],
    [STORAGE_KEYS.accentTone, (v) => (state.accentTone = normTone(v))],
    [STORAGE_KEYS.rimMode, (v) => (state.rimMode = normRimMode(v))],
    [STORAGE_KEYS.rimIntensity, (v) => (state.rimIntensity = normRim(v))],
    [STORAGE_KEYS.guardThreshold, (v) => (state.guardThreshold = normGuardThreshold(v))],
    [STORAGE_KEYS.showQuotaRow, (v) => (state.showQuotaRow = v === true)],
    [STORAGE_KEYS.popoverSections, (v) => (state.popoverSections = normSections(v))],
    [STORAGE_KEYS.popCardMode, (v) => (state.popCardMode = normPopCardMode(v))],
    [STORAGE_KEYS.popTrendOpen, (v) => (state.popTrendOpen = v === true)],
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
        persistHistoryCache();
      }

      const prevRoute = state.routeByThread[nextKey] || null;
      const nextRoute = t3pTrackRoute(prevRoute, nextDriver, nextModel);
      const routeChanged = nextRoute !== prevRoute;
      if (routeChanged && nextRoute) {
        state.routeByThread = { ...state.routeByThread, [nextKey]: nextRoute };
      }

      const working = Boolean(chatProps?.working);
      const threadSwitched = lastFetchedThreadKey !== nextKey;
      const wasWorking = Boolean(lastWorkingByThread[nextKey]);
      lastWorkingByThread[nextKey] = working;

      const prevSpeed = state.speedStats;
      const nextSpeed = speedTracker
        ? speedTracker.observe({ threadKey: nextKey, working, context: chatProps?.context || null, model: nextModel || nextDriver })
        : prevSpeed;
      const speedChanged =
        threadSwitched ||
        nextSpeed.ttftSec !== prevSpeed.ttftSec ||
        nextSpeed.latestTps !== prevSpeed.latestTps ||
        nextSpeed.windowTps !== prevSpeed.windowTps ||
        nextSpeed.latestCacheHitPct !== prevSpeed.latestCacheHitPct ||
        nextSpeed.breakCount !== prevSpeed.breakCount ||
        nextSpeed.latestBreak !== prevSpeed.latestBreak ||
        nextSpeed.filteredCount !== prevSpeed.filteredCount ||
        nextSpeed.rounds !== prevSpeed.rounds;

      if (speedChanged && (nextSpeed.rounds > prevSpeed.rounds || nextSpeed.latestCacheHitPct !== prevSpeed.latestCacheHitPct)) {
        persistSpeedCache();
      }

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

      const nextThreadId = chatProps?.threadId || null;
      if (nextThreadId && (threadSwitched || (wasWorking && !working))) {
        lastFetchedThreadKey = nextKey;
        if (threadSwitched && telemetryRetryTimer) {
          window.clearTimeout(telemetryRetryTimer);
          telemetryRetryTimer = 0;
        }
        fetchThreadTelemetry(nextKey, nextThreadId, wasWorking && !working);
      } else if (threadSwitched) {
        lastFetchedThreadKey = nextKey;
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
      toolbarTelemetry: snap.toolbarTelemetry,
      toolbarMetrics: snap.toolbarMetrics,
      speedCardEnabled: snap.speedCardEnabled,
      guardThreshold: snap.guardThreshold,
      showQuotaRow: snap.showQuotaRow,
      vialStyle: snap.vialStyle,
      vialSensitivity: snap.vialSensitivity,
      accentTone: snap.accentTone,
      resolvedTone,
      popoverSections: snap.popoverSections,
      setPopoverSections,
      popCardMode: snap.popCardMode,
      setPopCardMode,
      popTrendOpen: snap.popTrendOpen,
      setPopTrendOpen,
      carrierPulse: snap.carrierPulse,
      activeCarrier,
      onRendererMode: setRendererMode,
      useChatSnapshot: () => snap,
      openToolbox,
      openSettings,
      saveDraftSnapshot,
      restoreDraft,
      notify: showToast,
      tr,
      isZh,
      shortcutLabel,
    });
  }

  // ---------- 2b. Dedicated top-right △ Prism Dock trigger in chat.header ----------
  function HeaderTriggerMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
    return h(
      "button",
      {
        type: "button",
        className: "t3p-header-trigger" + (snap.toolboxOpen ? " is-active" : ""),
        "data-t3p-header-trigger": "1",
        "data-t3p-tone": resolvedTone,
        "aria-expanded": snap.toolboxOpen ? "true" : "false",
        "aria-label": tr("打开棱镜抽屉", "Open Prism Dock"),
        title: snap.toolboxOpen ? tr("收起棱镜抽屉 (Esc)", "Close Prism Dock (Esc)") : tr(`打开棱镜抽屉 (${shortcutLabel})`, `Open Prism Dock (${shortcutLabel})`),
        onClick: () => {
          if (snap.toolboxOpen) closeToolbox();
          else openToolbox();
        },
      },
      h(T3PIcon, { h, name: "prism", size: 17 })
    );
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
      guardThreshold: snap.guardThreshold,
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
    const isDark = t3pUseDarkMode(React);
    const rimRef = React.useRef(null);
    const auraRef = React.useRef(null);
    const bordersRef = React.useRef(null);
    const caretRef = React.useRef(null);
    const featherRef = React.useRef(null);
    const turnRef = React.useRef(null);
    const selRef = React.useRef(null);
    const focusRef = React.useRef(null);
    const foldRef = React.useRef(null);
    const draftBadgeRef = React.useRef(null);
    const streamMeterRef = React.useRef(null);
    const trRef = React.useRef(tr);
    trRef.current = tr;

    const active = snap.active;
    const modelLabel = active?.model || active?.driver || "";
    const activeThreadKey = active?.threadKey || "__global__";
    const activeTelemetry = (snap.telemetryByThread && snap.telemetryByThread[activeThreadKey]) || null;
    const metrics = React.useMemo(
      () => t3pComputeContextMetrics(active?.context || null, [], "", { model: modelLabel, telemetry: activeTelemetry }),
      [active?.context, modelLabel, activeTelemetry]
    );
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, active?.driver, active?.model);
    const activeCarrier = t3pCarrierKey(active?.driver, active?.model);
    const activeCarrierRem =
      snap.carrierPulse && snap.carrierPulse.carriers && snap.carrierPulse.carriers[activeCarrier]
        ? snap.carrierPulse.carriers[activeCarrier].remPct
        : null;
    const lowQuotaBreath = Boolean(snap.lowQuotaRimBreath && activeCarrierRem !== null && activeCarrierRem < 15);
    const rimOn = Boolean(snap.modules.rim && snap.rimMode !== "off" && snap.vialSensitivity !== "static");
    const dockRightOffset = snap.toolboxOpen && snap.dockMode !== "modal" ? (snap.dockWidth || 420) + 18 : 12;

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
          isDark,
          working: Boolean(active?.working),
          compacting: Boolean(active?.compacting),
          critical: Boolean(metrics.critical),
          lowQuotaBreath,
          accentTone: resolvedTone,
          rimMode: snap.rimMode,
          intensity: snap.rimIntensity,
          sensitivity: snap.vialSensitivity,
        });
      }
      if (!rimOn || typeof t3pCreateStreamAura !== "function") {
        auraRef.current?.dispose();
        auraRef.current = null;
      } else {
        if (!auraRef.current) {
          auraRef.current = t3pCreateStreamAura({
            getComposer: () => (host.dom?.composer ? host.dom.composer() : null),
          });
        }
        auraRef.current.updateState({
          working: Boolean(active?.working),
          isDark,
          accentTone: resolvedTone,
          intensity: snap.rimIntensity,
          sensitivity: snap.vialSensitivity,
        });
      }
    }, [rimOn, isDark, active?.working, active?.compacting, metrics.critical, lowQuotaBreath, resolvedTone, snap.rimMode, snap.rimIntensity, snap.vialSensitivity]);

    React.useEffect(() => {
      if (!snap.prismBorders || snap.vialSensitivity === "static" || typeof t3pCreatePrismBorderEngine !== "function") {
        bordersRef.current?.dispose();
        bordersRef.current = null;
      } else {
        if (!bordersRef.current) bordersRef.current = t3pCreatePrismBorderEngine();
        bordersRef.current.updateState({
          enabled: Boolean(snap.prismBorders),
          sensitivity: snap.vialSensitivity,
          intensity: snap.rimIntensity,
        });
      }
    }, [snap.prismBorders, snap.vialSensitivity, snap.rimIntensity]);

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
      if (typeof t3pCreateStreamMeter !== "function" || !speedTracker || typeof speedTracker.observeStream !== "function") {
        streamMeterRef.current?.dispose();
        streamMeterRef.current = null;
        return;
      }
      if (!streamMeterRef.current) {
        streamMeterRef.current = t3pCreateStreamMeter({
          onTick: (info) => {
            const nextStats = speedTracker.observeStream({ ...info, final: false });
            if (!state.active || state.active.threadKey === info.threadKey) {
              state.speedStats = nextStats;
              emit();
            }
          },
          onFinish: (info) => {
            const nextStats = speedTracker.observeStream({ ...info, final: true });
            if (!state.active || state.active.threadKey === info.threadKey) {
              state.speedStats = nextStats;
              emit();
            }
            persistSpeedCache();
          },
        });
      }
      streamMeterRef.current.updateState({ working: Boolean(active?.working), threadKey: activeThreadKey });
    }, [active?.working, activeThreadKey]);

    React.useEffect(() => {
      return () => {
        rimRef.current?.dispose();
        auraRef.current?.dispose();
        bordersRef.current?.dispose();
        caretRef.current?.dispose();
        featherRef.current?.dispose();
        turnRef.current?.dispose();
        selRef.current?.dispose();
        focusRef.current?.dispose();
        foldRef.current?.dispose();
        draftBadgeRef.current?.dispose();
        streamMeterRef.current?.dispose();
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
        renderSettings: (opts) => h(SettingsView, opts),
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

  // ---------- 4b. Cut-Crystal Optical Reasoning Effort Slider (composer.effort replace slot) ----------
  function PrismEffortSlider({ label, steps, activeIndex, disabled, select }) {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const resolvedTone = t3pResolveCarrierTone(snap.accentTone, snap.active?.driver, snap.active?.model);
    const list = Array.isArray(steps) && steps.length ? steps : [];
    const n = list.length;
    const index = Math.max(0, Math.min(Math.max(0, n - 1), Number(activeIndex) || 0));
    const trackRef = React.useRef(null);
    const inputRef = React.useRef(null);
    const dragState = React.useRef({ pointerId: null, startY: 0, moved: false });
    const [dragPos, setDragPos] = React.useState(null);

    const posAt = (i) => (n <= 1 ? 0.5 : i / (n - 1));
    const idxFromPos = (p) => (n <= 1 ? 0 : Math.round(t3pClamp(p, 0, 1) * (n - 1)));
    const activeDragPos = disabled ? null : dragPos;
    const dragging = activeDragPos !== null;
    const pos = dragging ? activeDragPos : posAt(index);
    const displayIndex = dragging ? idxFromPos(pos) : index;
    const isMax = n > 1 && displayIndex === n - 1;
    const pct = n > 1 ? Math.round(pos * 100) : 100;

    React.useEffect(() => {
      const onKey = (ev) => {
        if (ev.target !== inputRef.current) return;
        const val = Number(ev.target.value);
        if ((ev.key === "ArrowUp" && val < n - 1) || (ev.key === "ArrowDown" && val > 0)) ev.stopPropagation();
      };
      window.addEventListener("keydown", onKey, true);
      return () => window.removeEventListener("keydown", onKey, true);
    }, [n]);

    const posFromY = (clientY) => {
      const r = trackRef.current?.getBoundingClientRect?.();
      if (!r || r.height <= r.width) return posAt(index);
      const cap = r.width * 0.5;
      return t3pClamp((r.bottom - cap - clientY) / (r.height - r.width), 0, 1);
    };

    const onPtrDown = (ev) => {
      if (disabled || n <= 1 || (ev.pointerType === "mouse" && ev.button !== 0) || dragState.current.pointerId != null) return;
      try { ev.currentTarget.setPointerCapture?.(ev.pointerId); } catch { return; }
      ev.preventDefault();
      ev.currentTarget.focus?.({ preventScroll: true });
      dragState.current = { pointerId: ev.pointerId, startY: ev.clientY, moved: false };
    };
    const onPtrMove = (ev) => {
      const d = dragState.current;
      if (d.pointerId !== ev.pointerId) return;
      if (!d.moved && Math.abs(ev.clientY - d.startY) >= 2) d.moved = true;
      if (d.moved) setDragPos(posFromY(ev.clientY));
    };
    const onPtrUp = (ev) => {
      const d = dragState.current;
      if (d.pointerId !== ev.pointerId) return;
      d.pointerId = null;
      const target = idxFromPos(posFromY(ev.clientY));
      setDragPos(null);
      if (typeof select === "function") select(target);
    };
    const onPtrCancel = (ev) => {
      if (dragState.current.pointerId !== ev.pointerId) return;
      dragState.current.pointerId = null;
      setDragPos(null);
    };

    const curStep = list[displayIndex] || {};
    const hint = curStep.description;

    return h(
      "div",
      {
        className: "t3p-effort",
        "data-t3p-effort-slider": "1",
        "data-t3p-tone": resolvedTone,
        "data-motion": snap.vialSensitivity,
        "data-disabled": disabled ? "true" : undefined,
        style: { "--t3p-eff-count": Math.max(2, n), "--t3p-eff-pos": pos.toFixed(4), "--t3p-eff-pct": pct + "%" },
      },
      h(
        "div",
        { className: "t3p-effort-body", "data-max": isMax ? "true" : undefined },
        h(
          "div",
          { ref: trackRef, className: "t3p-effort-track", "data-dragging": dragging ? "true" : undefined, "data-max": isMax ? "true" : undefined },
          h("div", { className: "t3p-effort-fill" }, h("span", { className: "t3p-effort-sheen" })),
          list.map((s, i) =>
            h("span", {
              key: s.id || i,
              className: "t3p-effort-dot" + (i === displayIndex ? " is-active" : i < displayIndex ? " is-filled" : ""),
              style: { "--t3p-dot-pos": posAt(i).toFixed(4) },
            })
          ),
          h("div", { className: "t3p-effort-thumb" }),
          h("input", {
            ref: inputRef,
            type: "range",
            className: "t3p-effort-input",
            min: 0,
            max: Math.max(0, n - 1),
            step: 1,
            value: displayIndex,
            disabled,
            "aria-label": label || tr("推理强度", "Reasoning effort"),
            "aria-valuetext": curStep.isDefault ? `${curStep.label || ""} (${tr("默认", "default")})` : curStep.label || "",
            "data-effort-row": "true",
            "data-effort-level": "true",
            onChange: (ev) => { if (typeof select === "function") select(Number(ev.target.value)); },
            onPointerDown: onPtrDown,
            onPointerMove: onPtrMove,
            onPointerUp: onPtrUp,
            onPointerCancel: onPtrCancel,
            onLostPointerCapture: onPtrCancel,
          })
        ),
        h(
          "div",
          { className: "t3p-effort-labels", "aria-hidden": "true" },
          list.map((s, i) =>
            h(
              "div",
              {
                key: s.id || i,
                className: "t3p-effort-label" + (i === displayIndex ? " is-active" : ""),
                "data-t3p-effort-step": String(s.id || i),
                style: { "--t3p-dot-pos": posAt(i).toFixed(4) },
                onClick: disabled ? undefined : () => { if (typeof select === "function") select(i); },
              },
              h("span", { className: "t3p-effort-name" }, s.label),
              s.isDefault ? h("span", { className: "t3p-effort-default" }, tr("默认", "Default")) : null
            )
          )
        )
      ),
      hint ? h("p", { className: "t3p-effort-hint" }, hint) : null
    );
  }

  let effortDispose = null;
  const syncEffortSlot = () => {
    const want = Boolean(state.modules && state.modules.effortSlider);
    if (want && !effortDispose) {
      try {
        const res = host.register("composer.effort", PrismEffortSlider);
        effortDispose = typeof res === "function" ? res : null;
      } catch {}
    } else if (!want && effortDispose) {
      try { effortDispose(); } catch {}
      effortDispose = null;
    }
  };

  // ---------- 5. Unified Searchable Settings View (shared by Dock Settings tab & host.settings) ----------
  function SettingsView(props) {
    const inDock = Boolean(props && props.inDock);
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const [pingInfo, setPingInfo] = React.useState(null);
    const [cfgMode, setCfgMode] = React.useState(null); // null | "import" | "export"
    const [cfgText, setCfgText] = React.useState("");
    const [modsOpen, setModsOpen] = React.useState(false);
    const [setQuery, setSetQuery] = React.useState("");
    const [modOnly, setModOnly] = React.useState(false);

    React.useEffect(() => {
      if (snap.settingsFocus === "telemetry") {
        state.settingsFocus = null;
      }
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
      speedCardEnabled: snap.speedCardEnabled !== DEFAULT_CFG.speedCardEnabled,
      popCardMode: snap.popCardMode !== DEFAULT_CFG.popCardMode,
      showQuotaRow: snap.showQuotaRow !== DEFAULT_CFG.showQuotaRow,
      guardThreshold: snap.guardThreshold !== DEFAULT_CFG.guardThreshold,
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
      speedCardEnabled: () => setSpeedCardEnabled(false),
      popCardMode: () => setPopCardMode("vial"),
      showQuotaRow: () => setShowQuotaRow(false),
      guardThreshold: () => setGuardThreshold("85"),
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
      ["effortSlider", tr("光感推理滑块", "Effort Slider"), tr("接管 composer.effort 槽位，关闭即还原宿主默认滑条", "Replaces composer.effort; turn off to restore host slider")],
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
      tube: tr("水杯", "Vial"),
      capsule: tr("液囊", "Capsule"),
      ring: tr("微环", "Ring"),
    };

    const metricDefs = [
      ["speed", tr("速率", "TPS")],
      ["ttft", tr("首字", "TTFT")],
      ["cache", tr("缓存", "Cache")],
      ["tokens", tr("Token", "Tokens")],
      ["context", tr("占比", "Pct")],
    ];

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
        tr("15×21 透明水杯、22×7 微胶囊或 16px 圆环（全员去外框）", "15×21 frameless cup, 22×7 capsule, or 16px ring"),
        h("div", { className: "t3p-seg" }, [["tube", styleLabels.tube], ["capsule", styleLabels.capsule], ["ring", styleLabels.ring]].map(([val, label]) =>
          h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.vialStyle === val ? " active" : ""), "data-t3p-set-style": val, onClick: () => setVialStyle(val) }, label)
        )),
        "style cup tube capsule ring 水杯 液囊 圆环"
      ),
      rowMatch("accentTone", tr("光学液色", "Optical tone"), tr("「随引擎」自动适配当前会话模型色域", "Auto matches active engine palette"), "tone color accent 颜色 随引擎 铂翠 琥珀")
        ? h(
            "div",
            { key: "accentTone", className: "t3p-set-row is-stacked", "data-t3p-set-row": "accentTone" },
            h(
              "div",
              { className: "t3p-orb-hd", style: { width: "100%" } },
              h("div", { className: "t3p-set-meta" }, h("div", { className: "t3p-set-title-line" }, h("span", { style: { fontWeight: 600 } }, tr("光学液色", "Optical tone")), resetDot("accentTone")), h("div", { className: "t3p-set-desc" }, tr("「随引擎」自动适配当前会话模型色域", "Auto matches active engine palette across vial, rim & caret"))),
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
        h("div", { className: "t3p-seg" }, [["soft", tr("柔和", "Soft")], ["standard", tr("标准", "Normal")], ["vivid", tr("炫彩", "Vivid")]].map(([val, label]) =>
          h("button", { key: val, type: "button", className: "t3p-seg-btn" + (snap.rimIntensity === val ? " active" : ""), "data-t3p-set-rim": val, onClick: () => setRimIntensity(val) }, label)
        )),
        "rim intensity glow 强度 光晕"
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
        "metrics speed ttft cache tokens context 指标 速率 首字 缓存 占比",
        true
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
        tr("大卡片底部余量摘要", "Read-only quota row"),
        tr("可选：默认关闭；仅读取跨插件广播，保持 100% 独立", "Optional & off by default; reads carrier pulse event only"),
        h("button", { type: "button", role: "switch", "aria-checked": snap.showQuotaRow ? "true" : "false", "aria-label": tr("大卡片底部余量摘要", "Read-only quota row"), "data-t3p-set-quota-row": "1", className: "t3p-switch" + (snap.showQuotaRow ? " on" : ""), onClick: () => setShowQuotaRow(!snap.showQuotaRow) }),
        "quota summary pulse 余量 摘要 额度"
      ),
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
        tr("可选：仅当当前引擎余量 <15% 时温和呼吸", "Optional soft amber rim breath when <15% left"),
        h("button", { type: "button", role: "switch", "aria-checked": snap.lowQuotaRimBreath ? "true" : "false", "aria-label": tr("低余量光边提示", "Low-quota rim breath"), className: "t3p-switch" + (snap.lowQuotaRimBreath ? " on" : ""), onClick: () => setLowQuotaRimBreath(!snap.lowQuotaRimBreath) }),
        "quota breath rim 低余量 呼吸"
      ),
      makeRow(
        "draftAutoSave",
        tr("草稿自动备份", "Auto-backup drafts"),
        tr("每会话保留最近 3 版历史，置顶草稿不会被淘汰", "Keeps up to 3 versions per thread; pinned drafts stay safe"),
        h("button", { type: "button", role: "switch", "aria-checked": snap.draftAutoSave ? "true" : "false", "aria-label": tr("草稿自动备份", "Auto-backup drafts"), className: "t3p-switch" + (snap.draftAutoSave ? " on" : ""), onClick: () => setDraftAutoSave(!snap.draftAutoSave) }),
        "draft backup vault 草稿 备份"
      ),
    ].filter(Boolean);

    const showSectionsCard = !modOnly && (!q || "区块 排序 显隐 速率 光谱 趋势 section order".includes(q));
    const showModsCard = !modOnly && (!q || `模块 开关 滑块 光感 推理 effort slider modules ${opticalMods.map((m) => m[1] + m[2]).join(" ")}`.toLowerCase().includes(q));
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
                    snap.toolbarTelemetry ? h("span", { style: { fontSize: "10px", color: "var(--t3p-muted)" } }, "118 t/s · 82%") : null,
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
            { className: "t3p-set-group", "data-t3p-set-group": "telemetry" },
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

  host.register("chat.overlay", ChatObserver);
  host.register("chat.header", HeaderTriggerMount, { order: 90 });
  host.register("composer.toolbar", VialMount, { order: 10 });
  host.register("composer.banner", BannerMount, { order: 10 });
  host.register("app", AppMount);
  syncEffortSlot();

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
    disposed = true;
    if (historyPersistTimer) { window.clearTimeout(historyPersistTimer); historyPersistTimer = 0; }
    if (speedPersistTimer) { window.clearTimeout(speedPersistTimer); speedPersistTimer = 0; }
    if (telemetryRetryTimer) { window.clearTimeout(telemetryRetryTimer); telemetryRetryTimer = 0; }
    if (typeof window !== "undefined") window.removeEventListener("t3x:carrier-pulse", onCarrierPulse);
    if (effortDispose) { try { effortDispose(); } catch {} effortDispose = null; }
    clearToastTimer();
    listeners.clear();
  };
})(host);

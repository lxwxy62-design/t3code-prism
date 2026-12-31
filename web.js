// T3 Prism v0.15.0 — Scheme-A flat-bottom crystal cup, atmospheric canvas backdrops, top-pill dock,
// global Hit Rate terminology, refactored 4-group Settings, English Starlight Effort Slider & 5-thread Vault (MIT).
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
  const ALLOWED_METRICS = ["speed", "ttft", "cache", "rem", "tokens", "context"];
  const SCENE_PRESETS = {
    ultra: { rimIntensity: "vivid", rimMode: "ridge", vialSensitivity: "normal", prismBorders: true, toolbarTelemetry: true, backdropIntensity: "vivid" },
    focus: { rimIntensity: "soft", rimMode: "silver", vialSensitivity: "soft", prismBorders: false, toolbarTelemetry: true, backdropIntensity: "soft" },
    eco: { rimIntensity: "soft", rimMode: "off", vialSensitivity: "static", prismBorders: false, toolbarTelemetry: true, backdropIntensity: "soft" },
  };
  const DEFAULT_CFG = {
    canvasBackdrop: "paper",
    backdropIntensity: "standard",
    wallpaperScrim: 80,
    wallpaperData: "",
    vialStyle: "tube",
    accentTone: "auto",
    rimMode: "ridge",
    rimIntensity: "standard",
    prismBorders: true,
    vialSensitivity: "normal",
    toolbarTelemetry: true,
    toolbarMetrics: DEFAULT_METRICS,
    telemetryMode: "avg",
    speedCardEnabled: false,
    popCardMode: "vial",
    showQuotaRow: true,
    hiddenQuotaGroups: [],
    guardThreshold: "85",
    autoCompact: true,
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
    canvasBackdrop: "canvasBackdrop",
    backdropIntensity: "backdropIntensity",
    wallpaperScrim: "wallpaperScrim",
    wallpaperData: "wallpaperData",
    prismBorders: "prismBorders",
    showQuickSnipBtn: "showQuickSnipBtn",
    draftAutoSave: "draftAutoSave",
    draftBadge: "draftBadge",
    lowQuotaRimBreath: "lowQuotaRimBreath",
    vialSensitivity: "vialSensitivity",
    vialStyle: "vialStyle",
    toolbarTelemetry: "toolbarTelemetry",
    toolbarMetrics: "toolbarMetrics",
    telemetryMode: "telemetryMode",
    speedCardEnabled: "speedCardEnabled",
    accentTone: "accentTone",
    rimMode: "rimMode",
    rimIntensity: "rimIntensity",
    guardThreshold: "guardThreshold",
    autoCompact: "autoCompact",
    showQuotaRow: "showQuotaRow",
    hiddenQuotaGroups: "hiddenQuotaGroups",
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
  const normBackdrop = (v) =>
    ["paper", "aurora", "grid", "native", "wallpaper"].includes(v) ? v : "paper";
  const normBgIntensity = (v) => (["soft", "standard", "vivid"].includes(v) ? v : "standard");
  const normScrim = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(t3pClamp(n, 40, 95)) : 80;
  };
  const SAFE_WP_RE = /^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;
  const normWallpaper = (v) => {
    const s = typeof v === "string" ? v.trim() : "";
    return s && s.length <= 1_400_000 && SAFE_WP_RE.test(s) ? s : "";
  };
  const normTone = (v) =>
    ["auto", "cobalt", "platinum", "amber", "indigo", "iris", "mono"].includes(v) ? v : "auto";
  const normRimMode = (v) => (v === "silver" ? "silver" : v === "off" ? "off" : "ridge");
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
  const normHiddenPools = (raw) => {
    const arr = Array.isArray(raw) ? raw : [];
    const seen = new Set();
    const out = [];
    for (const item of arr) {
      const k = String(item || "").trim().toLowerCase().slice(0, 32);
      if (k && !seen.has(k)) {
        seen.add(k);
        out.push(k);
        if (out.length >= 24) break;
      }
    }
    out.sort((a, b) => a.localeCompare(b));
    return out;
  };
  const normPopCardMode = (v) => (v === "bar" ? "bar" : "vial");
  const normTelemetryMode = (v) => (v === "live" ? "live" : "avg");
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
    hostLimits: null,
    carrierPulse: typeof window !== "undefined" ? sanitizePulse(window.__t3xCarrierPulse) : null,
    rendererMode: "webgl2",
    draftVault: t3pTruncateVault(safeGet(STORAGE_KEYS.draftVault, {})),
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
    telemetryMode: normTelemetryMode(safeGet(STORAGE_KEYS.telemetryMode, "avg")),
    speedCardEnabled: safeGet(STORAGE_KEYS.speedCardEnabled, false) === true,
    canvasBackdrop: normBackdrop(safeGet(STORAGE_KEYS.canvasBackdrop, "paper")),
    backdropIntensity: normBgIntensity(safeGet(STORAGE_KEYS.backdropIntensity, "standard")),
    wallpaperScrim: normScrim(safeGet(STORAGE_KEYS.wallpaperScrim, 80)),
    wallpaperData: (() => {
      let wpOverride = "";
      try {
        wpOverride = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:wallpaperOverride") || "" : "";
      } catch {}
      if (wpOverride === "cleared") return "";
      if (wpOverride === "local") {
        try {
          const localVal = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:wallpaperData") || "" : "";
          if (localVal) return normWallpaper(localVal);
        } catch {}
      }
      return normWallpaper(
        safeGet(STORAGE_KEYS.wallpaperData, "") ||
          (() => {
            try {
              return typeof localStorage !== "undefined" ? localStorage.getItem("t3p:wallpaperData") || "" : "";
            } catch {
              return "";
            }
          })()
      );
    })(),
    accentTone: normTone(safeGet(STORAGE_KEYS.accentTone, "auto")),
    rimMode: normRimMode(safeGet(STORAGE_KEYS.rimMode, "ridge")),
    rimIntensity: normRim(safeGet(STORAGE_KEYS.rimIntensity, "standard")),
    guardThreshold: normGuardThreshold(safeGet(STORAGE_KEYS.guardThreshold, "85")),
    autoCompact:
      normGuardThreshold(safeGet(STORAGE_KEYS.guardThreshold, "85")) !== "off" &&
      safeGet(STORAGE_KEYS.autoCompact, true) !== false,
    showQuotaRow: safeGet(STORAGE_KEYS.showQuotaRow, true) !== false,
    hiddenQuotaGroups: normHiddenPools(safeGet(STORAGE_KEYS.hiddenQuotaGroups, [])),
    popoverSections: normSections(safeGet(STORAGE_KEYS.popoverSections, DEFAULT_SECTIONS)),
    popCardMode: normPopCardMode(safeGet(STORAGE_KEYS.popCardMode, "vial")),
    popTrendOpen: safeGet(STORAGE_KEYS.popTrendOpen, false) === true,
    dockMode: normDockMode(safeGet(STORAGE_KEYS.dockMode, "dock")),
    dockWidth: normDockWidth(safeGet(STORAGE_KEYS.dockWidth, 420)),
    toolboxWide: Boolean(safeGet(STORAGE_KEYS.toolboxWide, false)),
    customSnippets: Array.isArray(safeGet(STORAGE_KEYS.customSnippets, [])) ? safeGet(STORAGE_KEYS.customSnippets, []) : [],
    dismissedGuards: {},
    autoCompactByThread: {},
    activeOverlay: null,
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
    if (!safeGet("quotaCardOnV013", false)) {
      safeSet("quotaCardOnV013", true);
      if (safeGet(STORAGE_KEYS.showQuotaRow, null) === false) {
        state.showQuotaRow = true;
        safeSet(STORAGE_KEYS.showQuotaRow, true);
      }
    }
    if (!safeGet("v015ModulesUnified", false)) {
      safeSet("v015ModulesUnified", true);
      if (savedModules && typeof savedModules === "object") {
        let modChanged = false;
        if (savedModules.rim === false) {
          state.rimMode = "off";
          state.modules.rim = true;
          safeSet(STORAGE_KEYS.rimMode, "off");
          modChanged = true;
        }
        if (savedModules.guard === false) {
          state.guardThreshold = "off";
          state.autoCompact = false;
          state.modules.guard = true;
          safeSet(STORAGE_KEYS.guardThreshold, "off");
          safeSet(STORAGE_KEYS.autoCompact, false);
          modChanged = true;
        }
        if (savedModules.vial === false) {
          state.toolbarTelemetry = false;
          state.modules.vial = true;
          safeSet(STORAGE_KEYS.toolbarTelemetry, false);
          modChanged = true;
        }
        if (modChanged) safeSet(STORAGE_KEYS.modules, state.modules);
      }
    }
  }

  let toastTimer = 0;
  let wallpaperLocalFallback = false;
  let lastThreadKey = null;
  let lastDraftSeen = "";
  let lastDraftThreadKey = null;
  let lastDraftSeq = 0;
  const draftSeqByThread = Object.create(null);
  let wasCompactingByThread = {};
  let historyPersistTimer = 0;
  let speedPersistTimer = 0;
  let telemetryRetryTimer = 0;
  const telemetryInFlightByThread = Object.create(null);
  const pendingTelemetryRefreshByThread = Object.create(null);
  let telemetryTurnSeq = 0;
  const staleTelemetrySeqByThread = Object.create(null);
  const lastTelemetryFetchAtByThread = Object.create(null);
  const TELEMETRY_COOLDOWN_MS = 3000;
  const TELEMETRY_FORCE_COOLDOWN_MS = 500;
  let lastFetchedThreadKey = null;
  let lastWorkingByThread = {};
  let disposed = false;
  const sendRef = { current: null };
  const threadsRef = { current: [] };
  const compactInFlight = Object.create(null);
  const compactReqIdByThread = Object.create(null);
  const completedCompactReqs = new Set();
  let compactReqSeq = 0;
  const compactSendTimers = new Set();
  const storageUnsubs = [];
  const turnHadCompactionByThread = Object.create(null);
  const unsupportedCompactThreads = Object.create(null);
  const lastCompactAtByThread = Object.create(null);
  const autoCompactBlockedTokens = Object.create(null);
  const autoCompactTimers = Object.create(null);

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

  const fetchThreadTelemetry = (threadKey, threadId, optsOrRetry = false) => {
    if (disposed || !threadKey || !threadId || typeof host.server?.call !== "function") return;
    const opts =
      optsOrRetry && typeof optsOrRetry === "object"
        ? optsOrRetry
        : { retryIfStale: Boolean(optsOrRetry), force: Boolean(optsOrRetry), retryAttempt: 0 };
    const retryIfStale = Boolean(opts.retryIfStale);
    const force = Boolean(opts.force);
    const retryAttempt = Number.isFinite(opts.retryAttempt) ? opts.retryAttempt : 0;
    if (telemetryInFlightByThread[threadKey]) {
      if (force || retryIfStale) {
        pendingTelemetryRefreshByThread[threadKey] = { threadId, retryIfStale: retryIfStale || Boolean(pendingTelemetryRefreshByThread[threadKey]?.retryIfStale), force: true };
      }
      return;
    }
    const nowMs = Date.now();
    const minGap = force ? TELEMETRY_FORCE_COOLDOWN_MS : TELEMETRY_COOLDOWN_MS;
    if (lastTelemetryFetchAtByThread[threadKey] && nowMs - lastTelemetryFetchAtByThread[threadKey] < minGap) {
      if (force && state.active?.threadKey === threadKey) {
        const waitMs = Math.max(80, minGap - (nowMs - lastTelemetryFetchAtByThread[threadKey]) + 20);
        if (telemetryRetryTimer) window.clearTimeout(telemetryRetryTimer);
        telemetryRetryTimer = window.setTimeout(() => {
          telemetryRetryTimer = 0;
          if (!disposed && state.active?.threadKey === threadKey) {
            fetchThreadTelemetry(threadKey, threadId, { retryIfStale, force: true, retryAttempt });
          }
        }, waitMs);
      }
      return;
    }
    telemetryInFlightByThread[threadKey] = true;
    lastTelemetryFetchAtByThread[threadKey] = nowMs;
    const prevOrdinal = state.telemetryByThread[threadKey]?.latestOrdinal || 0;
    const reqTurnSeq = staleTelemetrySeqByThread[threadKey] || 0;
    const drainQueued = () => {
      const queued = pendingTelemetryRefreshByThread[threadKey];
      if (!queued) return false;
      delete pendingTelemetryRefreshByThread[threadKey];
      if (!disposed && state.active?.threadKey === threadKey) {
        if (telemetryRetryTimer) window.clearTimeout(telemetryRetryTimer);
        telemetryRetryTimer = window.setTimeout(() => {
          telemetryRetryTimer = 0;
          if (!disposed && state.active?.threadKey === threadKey) {
            fetchThreadTelemetry(threadKey, queued.threadId, { retryIfStale: queued.retryIfStale, force: true, retryAttempt: 0 });
          }
        }, 60);
      }
      return true;
    };
    Promise.resolve()
      .then(() => host.server.call("thread-telemetry", { threadId, force }))
      .then((res) => {
        delete telemetryInFlightByThread[threadKey];
        if (disposed || !res || !res.ok) {
          drainQueued();
          return;
        }
        const summary = res.summary || null;
        if (
          force &&
          reqTurnSeq > 0 &&
          staleTelemetrySeqByThread[threadKey] === reqTurnSeq &&
          !pendingTelemetryRefreshByThread[threadKey] &&
          ((!res.stale && summary && summary.latestOrdinal > prevOrdinal) ||
            (retryIfStale && retryAttempt >= 2 && !res.stale && state.active?.threadKey === threadKey))
        ) {
          delete staleTelemetrySeqByThread[threadKey];
        }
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
        if (drainQueued()) return;
        if (
          retryIfStale &&
          retryAttempt < 2 &&
          summary &&
          summary.latestOrdinal === prevOrdinal &&
          state.active?.threadKey === threadKey
        ) {
          const delayMs = retryAttempt === 0 ? 750 : 1500;
          if (telemetryRetryTimer) window.clearTimeout(telemetryRetryTimer);
          telemetryRetryTimer = window.setTimeout(() => {
            telemetryRetryTimer = 0;
            if (!disposed && state.active?.threadKey === threadKey) {
              fetchThreadTelemetry(threadKey, threadId, { retryIfStale: true, force: true, retryAttempt: retryAttempt + 1 });
            }
          }, delayMs);
        }
      })
      .catch(() => {
        delete telemetryInFlightByThread[threadKey];
        drainQueued();
      });
  };

  const emit = () => {
    if (disposed) return;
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
    if (disposed) return;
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

  // The host notifies subscribers before its disk write settles. Serialize vault operations
  // so a second click cannot mistake an uncommitted snapshot for a successful backup.
  let vaultQueue = Promise.resolve();
  const updateVault = (change, feedback = false) => {
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    const run = async () => {
      if (disposed) return false;
      const prev = state.draftVault;
      const res = change(prev);
      if (res.reason === "unchanged") return true;
      if (!res.saved) {
        if (feedback) showToast(res.reason === "full"
          ? tr("5 条草稿均已置顶，请先取消一条置顶", "All 5 drafts are pinned. Unpin one first.")
          : res.reason === "too-long"
            ? tr("草稿超过 2 万字，未备份，原文已保留", "Over 20,000 characters. Draft left intact.")
            : tr("没有可备份的草稿", "No draft to back up"));
        return false;
      }

      // Never silently discard protected entries when upgrading a vault with more than five pins.
      const raw = safeGet(STORAGE_KEYS.draftVault, {});
      const legacyPins = Object.entries(raw || {}).filter(([key, item]) =>
        item?.pinned && !Object.hasOwn(prev, key) && t3pNormalizeVaultEntry(item));
      if (legacyPins.length && !res.deleted) {
        if (feedback) showToast(tr("旧版置顶已超限，请先删除不需要的草稿", "More than 5 legacy pins. Remove an unwanted draft first."));
        return false;
      }
      const next = legacyPins.length ? { ...raw } : res.vault;
      if (res.deleted) delete next[res.deleted];
      try {
        if (await host.storage.set(STORAGE_KEYS.draftVault, next) === false) throw new Error("Vault write failed");
        if (disposed) return false;
        state.draftVault = t3pTruncateVault(next);
        emit();
        return true;
      } catch {
        if (disposed) return false;
        state.draftVault = prev;
        emit();
        showToast(tr("草稿保存失败，未更改输入框", "Save failed. Your text is unchanged."));
        return false;
      }
    };
    vaultQueue = vaultQueue.then(run, run);
    return vaultQueue;
  };

  const saveDraftSnapshot = async (threadKey, text, model, source = "auto", expectedSeq = null) => {
    if (source !== "auto") {
      draftSeqByThread[threadKey] = (draftSeqByThread[threadKey] || 0) + 1;
      if ((state.active?.threadKey || "__global__") === threadKey) {
        lastDraftSeen = String(text || "");
        lastDraftThreadKey = threadKey;
        lastDraftSeq = draftSeqByThread[threadKey];
      }
    }
    const saved = await updateVault((vault) => {
      if (source === "auto" && expectedSeq !== null && (draftSeqByThread[threadKey] || 0) > expectedSeq) {
        return { saved: false, reason: "unchanged", vault };
      }
      return t3pSaveVaultVersion(vault, threadKey, text, model);
    }, source !== "auto");
    if (!saved || disposed) return false;
    if (source === "compact") {
      let afterText = null;
      try {
        afterText = host.composer?.getText ? host.composer.getText() : null;
      } catch {
        afterText = null;
      }
      if ((state.active?.threadKey || "__global__") !== threadKey || typeof afterText !== "string" || afterText !== text) {
        showToast(makeTr(typeof host.lang === "function" ? host.lang() : "zh")("输入框已变化，未填入压缩指令", "Composer changed. Compact cancelled."));
        return false;
      }
    }
    return true;
  };

  const toggleVaultPin = (threadKey) => updateVault((vault) => ({
    saved: Object.hasOwn(vault, threadKey), vault: t3pToggleVaultPin(vault, threadKey),
  }), true);

  const deleteDraft = (threadKey) => updateVault((vault) => ({
    saved: Object.hasOwn(vault, threadKey), vault: { ...vault }, deleted: threadKey,
  }), true);

  const restoreDraft = (text, mode = "replace") => {
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    try {
      const ok =
        mode === "append"
          ? host.composer?.insert?.(String(text || "")) || false
          : host.composer?.setText?.(String(text || "")) || false;
      if (ok) {
        try {
          const curAfter = host.composer?.getText ? host.composer.getText() : null;
          if (typeof curAfter === "string") {
            lastDraftSeen = curAfter;
            lastDraftThreadKey = state.active?.threadKey || "__global__";
          }
        } catch {}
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
        vial: tr("流体晶柱杯", "Crystal Cup"),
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
  const clearAutoCompactEntry = (threadKey) => {
    if (!threadKey) return;
    if (autoCompactTimers[threadKey]) {
      window.clearTimeout(autoCompactTimers[threadKey]);
      delete autoCompactTimers[threadKey];
    }
    if (state.autoCompactByThread && Object.hasOwn(state.autoCompactByThread, threadKey)) {
      const next = { ...state.autoCompactByThread };
      delete next[threadKey];
      state.autoCompactByThread = next;
      emit();
    }
  };

  const setAutoCompactEntry = (threadKey, entry, ttlMs = 90000) => {
    if (!threadKey || disposed) return;
    if (autoCompactTimers[threadKey]) {
      window.clearTimeout(autoCompactTimers[threadKey]);
    }
    const reqId = entry && entry.reqId;
    state.autoCompactByThread = { ...state.autoCompactByThread, [threadKey]: entry };
    autoCompactTimers[threadKey] = window.setTimeout(() => {
      delete autoCompactTimers[threadKey];
      if (reqId && compactReqIdByThread[threadKey] === reqId) {
        delete compactInFlight[threadKey];
        delete compactReqIdByThread[threadKey];
      }
      clearAutoCompactEntry(threadKey);
    }, ttlMs);
    emit();
  };

  const syncThreadsUnsupported = (list) => {
    if (disposed || !Array.isArray(list) || typeof t3pIsCompactUnsupportedError !== "function") return;
    for (const t of list) {
      if (!t) continue;
      const hit =
        (t.lastError && t3pIsCompactUnsupportedError(t.lastError)) ||
        (t.error && t3pIsCompactUnsupportedError(t.error));
      if (!hit) continue;
      const keys = new Set();
      if (t.threadKey) keys.add(t.threadKey);
      if (t.threadId) keys.add(`${t.environmentId || "local"}:${t.threadId}`);
      if (
        state.active?.threadId &&
        t.threadId === state.active.threadId &&
        (!state.active.environmentId || !t.environmentId || t.environmentId === state.active.environmentId)
      ) {
        keys.add(state.active.threadKey || "__global__");
      }
      for (const k of keys) {
        unsupportedCompactThreads[k] = true;
        clearAutoCompactEntry(k);
      }
    }
  };

  const triggerCompact = async (opts = {}) => {
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const tr = makeTr(lang);
    const source = opts.source || "manual";
    const isAuto = source === "auto";

    const active = state.active;
    const threadKey = active?.threadKey || "__global__";
    const threadId = active?.threadId || "";
    const modelLabel = active?.model || active?.driver || "";

    if (
      compactInFlight[threadKey] ||
      Boolean(state.autoCompactByThread?.[threadKey]?.active) ||
      Boolean(active?.compacting)
    ) {
      if (!isAuto) showToast(tr("正在压缩，请稍候", "Compaction already queued"));
      return { ok: false, reason: "in-flight" };
    }
    const reqId = ++compactReqSeq;
    compactInFlight[threadKey] = true;
    compactReqIdByThread[threadKey] = reqId;
    let sendTimer = 0;
    const timeoutErr = Object.assign(new Error("Compaction request timed out"), { code: "T3P_SEND_TIMEOUT" });
    const timeoutPromise = new Promise((_, reject) => {
      sendTimer = window.setTimeout(() => {
        compactSendTimers.delete(sendTimer);
        sendTimer = 0;
        reject(timeoutErr);
      }, 90000);
      compactSendTimers.add(sendTimer);
    });
    // Prevent unhandled rejection when racing finishes before timeout fires.
    timeoutPromise.catch(() => {});
    try {
      let rawCur = null;
      if (!(isAuto && !state.draftAutoSave) && host.composer?.getText) {
        try {
          rawCur = host.composer.getText();
        } catch {
          rawCur = null;
        }
      }
      const curIsStr = typeof rawCur === "string";
      if (!isAuto && host.composer?.getText && !curIsStr) {
        showToast(tr("无法读取输入框，已取消压缩", "Could not read composer — compact cancelled"));
        return { ok: false, reason: "read-error" };
      }
      const cur = curIsStr ? rawCur : "";
      const hasDraft = Boolean(cur.trim() && cur.trim() !== "/compact");
      const safeFillCompact = () => {
        if (disposed || (state.active?.threadKey || "__global__") !== threadKey || !curIsStr) return false;
        let nowText = null;
        try {
          nowText = host.composer?.getText ? host.composer.getText() : null;
        } catch {
          return false;
        }
        if (typeof nowText !== "string" || nowText !== cur) {
          showToast(tr("草稿已变化，未覆盖输入框", "Draft changed — composer left intact"));
          return false;
        }
        const ok = host.composer?.setText ? host.composer.setText("/compact") : false;
        if (ok && host.composer?.focus) host.composer.focus();
        return Boolean(ok);
      };

      if (hasDraft) {
        if (isAuto) {
          // Non-blocking best-effort backup honoring draftAutoSave; never delays or blocks silent auto-compact.
          if (state.draftAutoSave) {
            void saveDraftSnapshot(threadKey, cur, modelLabel, "auto").catch(() => {});
          }
        } else {
          let backed = false;
          try {
            backed = await Promise.race([
              saveDraftSnapshot(threadKey, cur, modelLabel, "compact"),
              timeoutPromise,
            ]);
          } catch (bakErr) {
            if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "stale" };
            if (bakErr && bakErr.code === "T3P_SEND_TIMEOUT") {
              showToast(tr("备份草稿超时，已取消压缩", "Draft backup timed out — compact cancelled"));
              return { ok: false, reason: "timeout" };
            }
            return { ok: false, reason: "draft-abort" };
          }
          if (!backed || disposed) return { ok: false, reason: "draft-abort" };
        }
      }

      if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "disposed" };
      if (isAuto && (!state.autoCompact || (state.active?.threadKey || "__global__") !== threadKey || state.active?.working || state.active?.compacting)) {
        return { ok: false, reason: "stale" };
      }

      const threads = Array.isArray(threadsRef.current) ? threadsRef.current : [];
      const matchedThread = threadId
        ? threads.find((t) => t && t.threadId === threadId && (!active?.environmentId || !t.environmentId || t.environmentId === active.environmentId))
        : null;
      const sendModel = active?.model || matchedThread?.model || "";
      const canDirectSend =
        typeof sendRef.current === "function" &&
        Boolean(threadId) &&
        Boolean(sendModel) &&
        (threads.length === 0 || Boolean(matchedThread));

      if (!canDirectSend) {
        if (isAuto) return { ok: false, reason: "cannot-send" };
        const ok = safeFillCompact();
        if (ok) {
          showToast(hasDraft ? tr("已备份当前草稿，再填入 /compact", "Draft backed up before inserting /compact") : tr("已填入 /compact", "Inserted /compact"));
        } else if ((state.active?.threadKey || "__global__") !== threadKey) {
          showToast(tr("会话已切换，未覆盖输入框", "Thread switched — composer left intact"));
        }
        return { ok, mode: "fill" };
      }

      if (unsupportedCompactThreads[threadKey]) {
        if (!isAuto) showToast(tr("当前引擎不支持 /compact，请新开会话", "This provider does not support /compact — start a new thread"));
        return { ok: false, reason: "unsupported" };
      }

      if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "stale" };
      if (isAuto && (!state.autoCompact || (state.active?.threadKey || "__global__") !== threadKey || state.active?.working || state.active?.compacting)) {
        return { ok: false, reason: "stale" };
      }

      const prevHist = state.historyByThread[threadKey];
      const histTail = Array.isArray(prevHist) && prevHist.length ? Number(prevHist[prevHist.length - 1]?.tokens) || 0 : 0;
      const baseTok = Number(state.active?.context?.usedTokens) || Number(active?.context?.usedTokens) || histTail || 0;
      const startedMs = Date.now();
      setAutoCompactEntry(
        threadKey,
        { active: true, isAuto, startedAt: startedMs, reqId, baseTokens: baseTok, compEnded: false, sending: true },
        90000
      );
      if (
        disposed ||
        compactReqIdByThread[threadKey] !== reqId ||
        (isAuto && (!state.autoCompact || (state.active?.threadKey || "__global__") !== threadKey || state.active?.working || state.active?.compacting))
      ) {
        if (state.autoCompactByThread?.[threadKey]?.reqId === reqId) clearAutoCompactEntry(threadKey);
        return { ok: false, reason: "stale" };
      }

      try {
        let rawSend;
        try {
          rawSend = Promise.resolve(sendRef.current({ target: { threadId }, model: sendModel, text: "/compact" }));
        } catch (syncErr) {
          rawSend = Promise.reject(syncErr);
        }
        await Promise.race([rawSend, timeoutPromise]);
        if (completedCompactReqs.has(reqId)) {
          return { ok: true, mode: isAuto ? "auto" : "direct" };
        }
        if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "stale" };
        lastCompactAtByThread[threadKey] = Date.now();
        autoCompactBlockedTokens[threadKey] = baseTok;
        const curEntry = state.autoCompactByThread?.[threadKey];
        if (curEntry && curEntry.active && curEntry.reqId === reqId) {
          setAutoCompactEntry(
            threadKey,
            { ...curEntry, sending: false, baseTokens: Math.max(baseTok, curEntry.baseTokens || 0) },
            curEntry.compEnded ? 8000 : 90000
          );
          if (!isAuto) {
            showToast(tr("已后台压缩", "Compacting in background"), { durationMs: 2000 });
          }
        }
        return { ok: true, mode: isAuto ? "auto" : "direct" };
      } catch (err) {
        if (completedCompactReqs.has(reqId)) {
          return { ok: true, mode: isAuto ? "auto" : "direct" };
        }
        if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "stale" };
        if (state.autoCompactByThread?.[threadKey]?.reqId === reqId) {
          clearAutoCompactEntry(threadKey);
        }
        if (typeof t3pIsCompactUnsupportedError === "function" && t3pIsCompactUnsupportedError(err)) {
          unsupportedCompactThreads[threadKey] = true;
          if (!isAuto) showToast(tr("当前引擎不支持 /compact，请新开会话", "This provider does not support /compact — start a new thread"));
          return { ok: false, reason: "unsupported" };
        }
        if (err && err.code === "T3P_SEND_TIMEOUT") {
          if (!isAuto) showToast(tr("压缩请求超时，请稍后重试", "Compaction request timed out"));
          return { ok: false, reason: "timeout" };
        }
        if (!isAuto && host.composer?.setText) {
          const ok = safeFillCompact();
          if (ok) showToast(tr("直发失败，已填入 /compact", "Direct send failed — inserted /compact instead"));
        } else if (!isAuto) {
          showToast(tr("压缩发送失败，请稍后重试", "Failed to queue compaction"));
        }
        return { ok: false, reason: "error" };
      }
    } finally {
      if (sendTimer) {
        window.clearTimeout(sendTimer);
        compactSendTimers.delete(sendTimer);
        sendTimer = 0;
      }
      if (compactReqIdByThread[threadKey] === reqId) {
        delete compactInFlight[threadKey];
        if (!state.autoCompactByThread?.[threadKey]?.active) {
          delete compactReqIdByThread[threadKey];
        }
      }
    }
  };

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
  const ensureModuleOn = (key) => {
    if (!state.modules || state.modules[key] === true) return;
    state.modules = { ...state.modules, [key]: true };
    safeSet(STORAGE_KEYS.modules, state.modules);
  };
  const setVialStyle = (val) => { const next = normStyle(val); ensureModuleOn("vial"); if (state.vialStyle !== next) { state.vialStyle = next; safeSet(STORAGE_KEYS.vialStyle, next); } emit(); };
  const setToolbarTelemetry = (on) => { state.toolbarTelemetry = Boolean(on); if (state.toolbarTelemetry) ensureModuleOn("vial"); safeSet(STORAGE_KEYS.toolbarTelemetry, state.toolbarTelemetry); emit(); };
  const setToolbarMetrics = (next) => { const list = normMetrics(next); state.toolbarMetrics = list; safeSet(STORAGE_KEYS.toolbarMetrics, list); emit(); };
  const setTelemetryMode = (val) => {
    const next = normTelemetryMode(val);
    if (state.telemetryMode !== next) {
      state.telemetryMode = next;
      safeSet(STORAGE_KEYS.telemetryMode, next);
      emit();
    }
  };
  const toggleTelemetryMode = () => {
    const next = state.telemetryMode === "live" ? "avg" : "live";
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    setTelemetryMode(next);
    showToast(
      next === "live"
        ? tr("已切换为实时读数（再点回均值）", "Switched to Live mode (click again for Avg)")
        : tr("已切回会话均值读数", "Switched to Session Avg mode"),
      { durationMs: 1600 }
    );
  };
  const setSpeedCardEnabled = (on) => { state.speedCardEnabled = Boolean(on); safeSet(STORAGE_KEYS.speedCardEnabled, state.speedCardEnabled); emit(); };
  const setAccentTone = (val) => { const next = normTone(val); if (state.accentTone !== next) { state.accentTone = next; safeSet(STORAGE_KEYS.accentTone, next); emit(); } };
  const setRimMode = (val) => { const next = normRimMode(val); if (next !== "off") ensureModuleOn("rim"); if (state.rimMode !== next) { state.rimMode = next; safeSet(STORAGE_KEYS.rimMode, next); } emit(); };
  const setRimIntensity = (val) => { const next = normRim(val); if (state.rimIntensity !== next) { state.rimIntensity = next; safeSet(STORAGE_KEYS.rimIntensity, next); emit(); } };
  const setGuardThreshold = (val) => {
    const next = normGuardThreshold(val);
    if (next !== "off") ensureModuleOn("guard");
    if (state.guardThreshold !== next) {
      state.guardThreshold = next;
      safeSet(STORAGE_KEYS.guardThreshold, next);
    }
    if (next === "off" && state.autoCompact) {
      state.autoCompact = false;
      safeSet(STORAGE_KEYS.autoCompact, false);
    }
    emit();
  };
  const setAutoCompact = (on) => {
    const next = Boolean(on);
    if (next) {
      ensureModuleOn("guard");
      if (state.guardThreshold === "off") {
        state.guardThreshold = "85";
        safeSet(STORAGE_KEYS.guardThreshold, "85");
      }
    }
    state.autoCompact = next;
    safeSet(STORAGE_KEYS.autoCompact, next);
    emit();
  };
  const setShowQuotaRow = (on) => { state.showQuotaRow = Boolean(on); safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow); emit(); };
  const setHiddenQuotaGroups = (next) => {
    const list = normHiddenPools(next);
    if (!sameList(state.hiddenQuotaGroups, list)) {
      state.hiddenQuotaGroups = list;
      safeSet(STORAGE_KEYS.hiddenQuotaGroups, list);
      emit();
    }
  };
  const setCanvasBackdrop = (val) => {
    const next = normBackdrop(val);
    if (state.canvasBackdrop !== next) {
      state.canvasBackdrop = next;
      safeSet(STORAGE_KEYS.canvasBackdrop, next);
      emit();
    }
  };
  const setBackdropIntensity = (val) => {
    const next = normBgIntensity(val);
    if (state.backdropIntensity !== next) {
      state.backdropIntensity = next;
      safeSet(STORAGE_KEYS.backdropIntensity, next);
      emit();
    }
  };
  const setWallpaperScrim = (val) => {
    const next = normScrim(val);
    if (state.wallpaperScrim !== next) {
      state.wallpaperScrim = next;
      safeSet(STORAGE_KEYS.wallpaperScrim, next);
      emit();
    }
  };
  let wallpaperOpSeq = 0;
  const setWallpaperData = (val) => {
    const opSeq = ++wallpaperOpSeq;
    const next = normWallpaper(val);
    state.wallpaperData = next;
    let localOk = false;
    try {
      if (typeof localStorage !== "undefined") {
        if (next) {
          localStorage.setItem("t3p:wallpaperData", next);
          localStorage.setItem("t3p:wallpaperOverride", "local");
        } else {
          localStorage.removeItem("t3p:wallpaperData");
          localStorage.setItem("t3p:wallpaperOverride", "cleared");
        }
        localOk = true;
      }
    } catch {}
    let hostSyncOk = false;
    let hostPromise = null;
    const onHostOk = () => {
      if (disposed || opSeq !== wallpaperOpSeq || state.wallpaperData !== next) return;
      wallpaperLocalFallback = false;
      try {
        if (typeof localStorage !== "undefined") localStorage.removeItem("t3p:wallpaperOverride");
      } catch {}
    };
    const onHostFail = () => {
      if (disposed || opSeq !== wallpaperOpSeq) return;
      if (localOk) {
        wallpaperLocalFallback = true;
      } else {
        const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
        showToast(
          next
            ? tr("壁纸保存失败（存储空间不足），重载后可能丢失", "Wallpaper could not be saved (storage full)")
            : tr("壁纸清除未能持久化，重载后可能恢复", "Wallpaper clear could not be persisted")
        );
      }
    };
    try {
      if (host.storage && typeof host.storage.set === "function") {
        const res = host.storage.set(STORAGE_KEYS.wallpaperData, next);
        if (res && typeof res.then === "function") {
          hostPromise = res.then(
            (okVal) => {
              if (disposed || opSeq !== wallpaperOpSeq) return false;
              if (okVal === false) {
                onHostFail();
                return false;
              }
              onHostOk();
              return true;
            },
            () => {
              if (disposed || opSeq !== wallpaperOpSeq) return false;
              onHostFail();
              return false;
            }
          );
        } else if (res === false) {
          hostSyncOk = false;
          onHostFail();
        } else {
          hostSyncOk = true;
          onHostOk();
        }
      }
    } catch {
      hostSyncOk = false;
      if (localOk) wallpaperLocalFallback = true;
    }
    const persisted = localOk ? true : hostPromise ? null : hostSyncOk;
    if (persisted === false) {
      const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
      showToast(
        next
          ? tr("壁纸仅本次生效，当前环境无法持久化", "Wallpaper applied for this session only")
          : tr("壁纸仅本次清除，当前环境无法持久化", "Wallpaper cleared for this session only")
      );
    }
    emit();
    return { ok: true, persisted, promise: hostPromise };
  };
  const applyScenePreset = (id) => {
    const spec = SCENE_PRESETS[id];
    if (!spec) return;
    state.rimIntensity = spec.rimIntensity;
    state.rimMode = spec.rimMode;
    if (spec.rimMode !== "off") ensureModuleOn("rim");
    state.vialSensitivity = spec.vialSensitivity;
    state.prismBorders = spec.prismBorders;
    state.toolbarTelemetry = spec.toolbarTelemetry;
    if (spec.toolbarTelemetry) ensureModuleOn("vial");
    if (spec.backdropIntensity) {
      state.backdropIntensity = spec.backdropIntensity;
      safeSet(STORAGE_KEYS.backdropIntensity, state.backdropIntensity);
    }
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
    ensureModuleOn("vial");
    if (state.popCardMode !== next) {
      state.popCardMode = next;
      safeSet(STORAGE_KEYS.popCardMode, next);
    }
    emit();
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
  const overlayAnchors = { vialBtn: null, snipBtn: null };
  const setActiveOverlay = (next) => {
    const clean = next === "popover" || next === "snips" || next === "speed" ? next : null;
    if (state.activeOverlay !== clean) {
      state.activeOverlay = clean;
      emit();
    }
  };
  const toggleOverlay = (kind) => setActiveOverlay(state.activeOverlay === kind ? null : kind);
  const closeOverlays = () => setActiveOverlay(null);

  const openToolbox = (tab) => {
    closeOverlays();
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
        canvasBackdrop: state.canvasBackdrop,
        backdropIntensity: state.backdropIntensity,
        wallpaperScrim: state.wallpaperScrim,
        prismBorders: state.prismBorders,
        showQuickSnipBtn: state.showQuickSnipBtn,
        vialStyle: state.vialStyle,
        toolbarTelemetry: state.toolbarTelemetry,
        toolbarMetrics: state.toolbarMetrics,
        telemetryMode: state.telemetryMode,
        speedCardEnabled: state.speedCardEnabled,
        vialSensitivity: state.vialSensitivity,
        accentTone: state.accentTone,
        rimMode: state.rimMode,
        rimIntensity: state.rimIntensity,
        guardThreshold: state.guardThreshold,
        autoCompact: state.autoCompact,
        showQuotaRow: state.showQuotaRow,
        hiddenQuotaGroups: state.hiddenQuotaGroups,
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
    if (obj.schema !== undefined && obj.schema !== "t3-prism-config-v1") {
      throw new Error("Unsupported config schema");
    }
    if (obj.modules !== undefined && (!obj.modules || typeof obj.modules !== "object" || Array.isArray(obj.modules))) {
      throw new Error("Invalid modules");
    }
    const recognizedKeys = new Set([
      "modules", "canvasBackdrop", "backdropIntensity", "wallpaperScrim",
      "prismBorders", "showQuickSnipBtn", "vialStyle", "toolbarTelemetry",
      "toolbarMetrics", "telemetryMode", "speedCardEnabled", "vialSensitivity",
      "accentTone", "rimMode", "rimIntensity", "guardThreshold", "autoCompact",
      "showQuotaRow", "hiddenQuotaGroups", "popoverSections", "popCardMode",
      "popTrendOpen", "draftAutoSave", "draftBadge", "lowQuotaRimBreath",
      "dockMode", "dockWidth", "customSnippets",
    ]);
    const hasRecognized = Object.keys(obj).some((k) => recognizedKeys.has(k));
    if (obj.schema !== "t3-prism-config-v1" && !hasRecognized) {
      throw new Error("No recognized config fields");
    }
    const staged = {};
    if (typeof obj.canvasBackdrop === "string") staged.canvasBackdrop = normBackdrop(obj.canvasBackdrop);
    if (typeof obj.backdropIntensity === "string") staged.backdropIntensity = normBgIntensity(obj.backdropIntensity);
    if (obj.wallpaperScrim !== undefined) staged.wallpaperScrim = normScrim(obj.wallpaperScrim);
    if (typeof obj.prismBorders === "boolean") staged.prismBorders = obj.prismBorders;
    if (typeof obj.showQuickSnipBtn === "boolean") staged.showQuickSnipBtn = obj.showQuickSnipBtn;
    if (typeof obj.vialStyle === "string") staged.vialStyle = normStyle(obj.vialStyle);
    if (typeof obj.toolbarTelemetry === "boolean") staged.toolbarTelemetry = obj.toolbarTelemetry;
    if (Array.isArray(obj.toolbarMetrics) || typeof obj.toolbarMetrics === "string") staged.toolbarMetrics = normMetrics(obj.toolbarMetrics);
    if (typeof obj.telemetryMode === "string") staged.telemetryMode = normTelemetryMode(obj.telemetryMode);
    if (typeof obj.speedCardEnabled === "boolean") staged.speedCardEnabled = obj.speedCardEnabled;
    if (typeof obj.vialSensitivity === "string" && ["normal", "soft", "static"].includes(obj.vialSensitivity)) staged.vialSensitivity = obj.vialSensitivity;
    if (typeof obj.accentTone === "string") staged.accentTone = normTone(obj.accentTone);
    if (typeof obj.rimMode === "string") staged.rimMode = normRimMode(obj.rimMode);
    if (typeof obj.rimIntensity === "string") staged.rimIntensity = normRim(obj.rimIntensity);
    if (obj.guardThreshold !== undefined) staged.guardThreshold = normGuardThreshold(obj.guardThreshold);
    if (typeof obj.autoCompact === "boolean") staged.autoCompact = obj.autoCompact;
    if (typeof obj.showQuotaRow === "boolean") staged.showQuotaRow = obj.showQuotaRow;
    if (Array.isArray(obj.hiddenQuotaGroups)) staged.hiddenQuotaGroups = normHiddenPools(obj.hiddenQuotaGroups);
    if (Array.isArray(obj.popoverSections)) staged.popoverSections = normSections(obj.popoverSections);
    if (typeof obj.popCardMode === "string") staged.popCardMode = normPopCardMode(obj.popCardMode);
    if (typeof obj.popTrendOpen === "boolean") staged.popTrendOpen = obj.popTrendOpen;
    if (typeof obj.draftAutoSave === "boolean") staged.draftAutoSave = obj.draftAutoSave;
    if (typeof obj.draftBadge === "boolean") staged.draftBadge = obj.draftBadge;
    if (typeof obj.lowQuotaRimBreath === "boolean") staged.lowQuotaRimBreath = obj.lowQuotaRimBreath;
    if (typeof obj.dockMode === "string") staged.dockMode = normDockMode(obj.dockMode);
    if (obj.dockWidth !== undefined) staged.dockWidth = normDockWidth(obj.dockWidth);
    if (obj.modules !== undefined) {
      const nextMods = { ...DEFAULT_MODULES };
      for (const k of Object.keys(DEFAULT_MODULES)) {
        if (typeof obj.modules[k] === "boolean") nextMods[k] = obj.modules[k];
      }
      // Legacy master-off flags always take precedence over accompanying v0.14 style/threshold fields.
      if (obj.modules.rim === false) staged.rimMode = "off";
      if (obj.modules.guard === false) {
        staged.guardThreshold = "off";
        staged.autoCompact = false;
      }
      if (obj.modules.vial === false) staged.toolbarTelemetry = false;
      nextMods.rim = true;
      nextMods.guard = true;
      nextMods.vial = true;
      staged.modules = nextMods;
    }
    if (staged.guardThreshold === "off") {
      staged.autoCompact = false;
    } else if (staged.autoCompact === true && !("guardThreshold" in staged) && state.guardThreshold === "off") {
      staged.guardThreshold = "85";
    }
    if (Array.isArray(obj.customSnippets)) {
      const cleaned = [];
      const usedSnipIds = new Set();
      for (const row of obj.customSnippets) {
        if (!row || typeof row !== "object" || Array.isArray(row)) continue;
        const title = String(row.title || "").trim().slice(0, 36);
        const body = String(row.body || "").trim().slice(0, 4000);
        if (!title || !body) continue;
        const rawBase = String(row.id || "snip-" + Date.now() + "-" + cleaned.length).trim().slice(0, 64) || ("snip-" + cleaned.length);
        let uniqId = rawBase;
        let suffixIdx = 2;
        while (usedSnipIds.has(uniqId)) {
          const sfx = "-" + suffixIdx;
          uniqId = rawBase.slice(0, Math.max(1, 64 - sfx.length)) + sfx;
          suffixIdx += 1;
        }
        usedSnipIds.add(uniqId);
        cleaned.push({
          id: uniqId,
          title,
          desc: String(row.desc || "").slice(0, 90),
          body,
          category: "custom",
        });
        if (cleaned.length >= 50) break;
      }
      staged.customSnippets = cleaned;
    }

    // Apply all validated settings atomically after validation succeeds.
    if (staged.modules) {
      state.modules = staged.modules;
      safeSet(STORAGE_KEYS.modules, staged.modules);
      syncEffortSlot();
    }
    if ("canvasBackdrop" in staged) { state.canvasBackdrop = staged.canvasBackdrop; safeSet(STORAGE_KEYS.canvasBackdrop, staged.canvasBackdrop); }
    if ("backdropIntensity" in staged) { state.backdropIntensity = staged.backdropIntensity; safeSet(STORAGE_KEYS.backdropIntensity, staged.backdropIntensity); }
    if ("wallpaperScrim" in staged) { state.wallpaperScrim = staged.wallpaperScrim; safeSet(STORAGE_KEYS.wallpaperScrim, staged.wallpaperScrim); }
    if ("prismBorders" in staged) { state.prismBorders = staged.prismBorders; safeSet(STORAGE_KEYS.prismBorders, staged.prismBorders); }
    if ("showQuickSnipBtn" in staged) { state.showQuickSnipBtn = staged.showQuickSnipBtn; safeSet(STORAGE_KEYS.showQuickSnipBtn, staged.showQuickSnipBtn); }
    if ("vialStyle" in staged) { state.vialStyle = staged.vialStyle; safeSet(STORAGE_KEYS.vialStyle, staged.vialStyle); }
    if ("toolbarTelemetry" in staged) { state.toolbarTelemetry = staged.toolbarTelemetry; safeSet(STORAGE_KEYS.toolbarTelemetry, staged.toolbarTelemetry); }
    if ("toolbarMetrics" in staged) { state.toolbarMetrics = staged.toolbarMetrics; safeSet(STORAGE_KEYS.toolbarMetrics, staged.toolbarMetrics); }
    if ("telemetryMode" in staged) { state.telemetryMode = staged.telemetryMode; safeSet(STORAGE_KEYS.telemetryMode, staged.telemetryMode); }
    if ("speedCardEnabled" in staged) { state.speedCardEnabled = staged.speedCardEnabled; safeSet(STORAGE_KEYS.speedCardEnabled, staged.speedCardEnabled); }
    if ("vialSensitivity" in staged) { state.vialSensitivity = staged.vialSensitivity; safeSet(STORAGE_KEYS.vialSensitivity, staged.vialSensitivity); }
    if ("accentTone" in staged) { state.accentTone = staged.accentTone; safeSet(STORAGE_KEYS.accentTone, staged.accentTone); }
    if ("rimMode" in staged) { state.rimMode = staged.rimMode; safeSet(STORAGE_KEYS.rimMode, staged.rimMode); }
    if ("rimIntensity" in staged) { state.rimIntensity = staged.rimIntensity; safeSet(STORAGE_KEYS.rimIntensity, staged.rimIntensity); }
    if ("guardThreshold" in staged) { state.guardThreshold = staged.guardThreshold; safeSet(STORAGE_KEYS.guardThreshold, staged.guardThreshold); }
    if ("autoCompact" in staged) { state.autoCompact = staged.autoCompact; safeSet(STORAGE_KEYS.autoCompact, staged.autoCompact); }
    if ("showQuotaRow" in staged) { state.showQuotaRow = staged.showQuotaRow; safeSet(STORAGE_KEYS.showQuotaRow, staged.showQuotaRow); }
    if ("hiddenQuotaGroups" in staged) { state.hiddenQuotaGroups = staged.hiddenQuotaGroups; safeSet(STORAGE_KEYS.hiddenQuotaGroups, staged.hiddenQuotaGroups); }
    if ("popoverSections" in staged) {
      state.popoverSections = staged.popoverSections;
      safeSet(STORAGE_KEYS.popoverSections, staged.popoverSections);
      const trendSec = staged.popoverSections.find((s) => s.id === "trend");
      state.popTrendOpen = Boolean(trendSec && trendSec.visible);
      safeSet(STORAGE_KEYS.popTrendOpen, state.popTrendOpen);
    }
    if ("popCardMode" in staged) { state.popCardMode = staged.popCardMode; safeSet(STORAGE_KEYS.popCardMode, staged.popCardMode); }
    if ("popTrendOpen" in staged) { state.popTrendOpen = staged.popTrendOpen; safeSet(STORAGE_KEYS.popTrendOpen, staged.popTrendOpen); }
    if ("draftAutoSave" in staged) { state.draftAutoSave = staged.draftAutoSave; safeSet(STORAGE_KEYS.draftAutoSave, staged.draftAutoSave); }
    if ("draftBadge" in staged) { state.draftBadge = staged.draftBadge; safeSet(STORAGE_KEYS.draftBadge, staged.draftBadge); }
    if ("lowQuotaRimBreath" in staged) { state.lowQuotaRimBreath = staged.lowQuotaRimBreath; safeSet(STORAGE_KEYS.lowQuotaRimBreath, staged.lowQuotaRimBreath); }
    if ("dockMode" in staged) { state.dockMode = staged.dockMode; safeSet(STORAGE_KEYS.dockMode, staged.dockMode); }
    if ("dockWidth" in staged) { state.dockWidth = staged.dockWidth; safeSet(STORAGE_KEYS.dockWidth, staged.dockWidth); }
    if ("customSnippets" in staged) saveCustomSnippets(staged.customSnippets);
    emit();
  };

  const resetAppearanceConfig = () => {
    state.canvasBackdrop = "paper";
    state.backdropIntensity = "standard";
    state.wallpaperScrim = 80;
    state.accentTone = "auto";
    state.rimMode = "ridge";
    state.rimIntensity = "standard";
    state.lowQuotaRimBreath = false;
    state.vialSensitivity = "normal";
    state.vialStyle = "tube";
    state.prismBorders = true;
    ensureModuleOn("rim");
    safeSet(STORAGE_KEYS.canvasBackdrop, state.canvasBackdrop);
    safeSet(STORAGE_KEYS.backdropIntensity, state.backdropIntensity);
    safeSet(STORAGE_KEYS.wallpaperScrim, state.wallpaperScrim);
    safeSet(STORAGE_KEYS.accentTone, state.accentTone);
    safeSet(STORAGE_KEYS.rimMode, state.rimMode);
    safeSet(STORAGE_KEYS.rimIntensity, state.rimIntensity);
    safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath);
    safeSet(STORAGE_KEYS.vialSensitivity, state.vialSensitivity);
    safeSet(STORAGE_KEYS.vialStyle, state.vialStyle);
    safeSet(STORAGE_KEYS.prismBorders, state.prismBorders);
    setWallpaperData("");
  };

  const resetAllConfig = () => {
    state.modules = { ...DEFAULT_MODULES };
    state.canvasBackdrop = "paper";
    state.backdropIntensity = "standard";
    state.wallpaperScrim = 80;
    state.prismBorders = true;
    state.showQuickSnipBtn = false;
    state.vialStyle = "tube";
    state.toolbarTelemetry = true;
    state.toolbarMetrics = [...DEFAULT_METRICS];
    state.telemetryMode = "avg";
    state.speedCardEnabled = false;
    state.vialSensitivity = "normal";
    state.accentTone = "auto";
    state.rimMode = "ridge";
    state.rimIntensity = "standard";
    state.guardThreshold = "85";
    state.autoCompact = true;
    state.showQuotaRow = true;
    state.hiddenQuotaGroups = [];
    state.popoverSections = normSections(DEFAULT_SECTIONS);
    state.popCardMode = "vial";
    state.popTrendOpen = false;
    state.draftAutoSave = true;
    state.draftBadge = true;
    state.lowQuotaRimBreath = false;
    state.dockMode = "dock";
    state.dockWidth = 420;
    safeSet(STORAGE_KEYS.modules, state.modules);
    safeSet(STORAGE_KEYS.canvasBackdrop, state.canvasBackdrop);
    safeSet(STORAGE_KEYS.backdropIntensity, state.backdropIntensity);
    safeSet(STORAGE_KEYS.wallpaperScrim, state.wallpaperScrim);
    safeSet(STORAGE_KEYS.prismBorders, state.prismBorders);
    safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn);
    safeSet(STORAGE_KEYS.vialStyle, state.vialStyle);
    safeSet(STORAGE_KEYS.toolbarTelemetry, state.toolbarTelemetry);
    safeSet(STORAGE_KEYS.toolbarMetrics, state.toolbarMetrics);
    safeSet(STORAGE_KEYS.telemetryMode, state.telemetryMode);
    safeSet(STORAGE_KEYS.speedCardEnabled, state.speedCardEnabled);
    safeSet(STORAGE_KEYS.vialSensitivity, state.vialSensitivity);
    safeSet(STORAGE_KEYS.accentTone, state.accentTone);
    safeSet(STORAGE_KEYS.rimMode, state.rimMode);
    safeSet(STORAGE_KEYS.rimIntensity, state.rimIntensity);
    safeSet(STORAGE_KEYS.guardThreshold, state.guardThreshold);
    safeSet(STORAGE_KEYS.autoCompact, state.autoCompact);
    safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow);
    safeSet(STORAGE_KEYS.hiddenQuotaGroups, state.hiddenQuotaGroups);
    safeSet(STORAGE_KEYS.popoverSections, state.popoverSections);
    safeSet(STORAGE_KEYS.popCardMode, state.popCardMode);
    safeSet(STORAGE_KEYS.popTrendOpen, state.popTrendOpen);
    safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave);
    safeSet(STORAGE_KEYS.draftBadge, state.draftBadge);
    safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath);
    safeSet(STORAGE_KEYS.dockMode, state.dockMode);
    safeSet(STORAGE_KEYS.dockWidth, state.dockWidth);
    syncEffortSlot();
    setWallpaperData("");
  };

  for (const [k, apply] of [
    [STORAGE_KEYS.modules, (v) => { state.modules = { ...DEFAULT_MODULES, ...(v || {}) }; syncEffortSlot(); }],
    [STORAGE_KEYS.canvasBackdrop, (v) => (state.canvasBackdrop = normBackdrop(v))],
    [STORAGE_KEYS.backdropIntensity, (v) => (state.backdropIntensity = normBgIntensity(v))],
    [STORAGE_KEYS.wallpaperScrim, (v) => (state.wallpaperScrim = normScrim(v))],
    [STORAGE_KEYS.wallpaperData, (v) => {
      const clean = normWallpaper(v);
      let wpOverride = "";
      try {
        wpOverride = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:wallpaperOverride") || "" : "";
      } catch {}
      if (wpOverride === "cleared" && clean) return;
      if (wpOverride === "local" || wallpaperLocalFallback) {
        try {
          const localVal = typeof localStorage !== "undefined" ? normWallpaper(localStorage.getItem("t3p:wallpaperData") || "") : "";
          if (localVal && clean !== localVal) return;
        } catch {}
      }
      wallpaperLocalFallback = false;
      wallpaperOpSeq += 1;
      state.wallpaperData = clean;
    }],
    [STORAGE_KEYS.prismBorders, (v) => (state.prismBorders = v !== false)],
    [STORAGE_KEYS.showQuickSnipBtn, (v) => (state.showQuickSnipBtn = v === true)],
    [STORAGE_KEYS.draftAutoSave, (v) => (state.draftAutoSave = v !== false)],
    [STORAGE_KEYS.draftBadge, (v) => (state.draftBadge = v !== false)],
    [STORAGE_KEYS.lowQuotaRimBreath, (v) => (state.lowQuotaRimBreath = v === true)],
    [STORAGE_KEYS.vialSensitivity, (v) => { if (["normal", "soft", "static"].includes(v)) state.vialSensitivity = v; }],
    [STORAGE_KEYS.vialStyle, (v) => (state.vialStyle = normStyle(v))],
    [STORAGE_KEYS.toolbarTelemetry, (v) => (state.toolbarTelemetry = v !== false)],
    [STORAGE_KEYS.toolbarMetrics, (v) => (state.toolbarMetrics = normMetrics(v))],
    [STORAGE_KEYS.telemetryMode, (v) => (state.telemetryMode = normTelemetryMode(v))],
    [STORAGE_KEYS.speedCardEnabled, (v) => (state.speedCardEnabled = v === true)],
    [STORAGE_KEYS.accentTone, (v) => (state.accentTone = normTone(v))],
    [STORAGE_KEYS.rimMode, (v) => (state.rimMode = normRimMode(v))],
    [STORAGE_KEYS.rimIntensity, (v) => (state.rimIntensity = normRim(v))],
    [STORAGE_KEYS.guardThreshold, (v) => { state.guardThreshold = normGuardThreshold(v); if (state.guardThreshold === "off") state.autoCompact = false; }],
    [STORAGE_KEYS.autoCompact, (v) => { state.autoCompact = state.guardThreshold !== "off" && v !== false; }],
    [STORAGE_KEYS.showQuotaRow, (v) => (state.showQuotaRow = v !== false)],
    [STORAGE_KEYS.hiddenQuotaGroups, (v) => (state.hiddenQuotaGroups = normHiddenPools(v))],
    [STORAGE_KEYS.popoverSections, (v) => (state.popoverSections = normSections(v))],
    [STORAGE_KEYS.popCardMode, (v) => (state.popCardMode = normPopCardMode(v))],
    [STORAGE_KEYS.popTrendOpen, (v) => (state.popTrendOpen = v === true)],
    [STORAGE_KEYS.dockMode, (v) => (state.dockMode = normDockMode(v))],
    [STORAGE_KEYS.dockWidth, (v) => (state.dockWidth = normDockWidth(v))],
    [STORAGE_KEYS.toolboxWide, (v) => (state.toolboxWide = Boolean(v))],
    [STORAGE_KEYS.customSnippets, (v) => (state.customSnippets = Array.isArray(v) ? v : [])],
    [STORAGE_KEYS.draftVault, (v) => (state.draftVault = t3pTruncateVault(v || {}))],
  ]) {
    try {
      const unsub = host.storage?.subscribe?.(k, (val) => {
        if (disposed) return;
        apply(val);
        emit();
      });
      if (typeof unsub === "function") storageUnsubs.push(unsub);
    } catch {}
  }

  // ---------- 1. Lightweight chat.overlay observer + 4-layer speed & cache-break tracker ----------
  function ChatObserver(chatProps) {
    React.useEffect(() => {
      if (chatProps && chatProps.embedded) return;
      const nextKey = chatProps?.threadKey || "__global__";
      const nextModel = chatProps?.model || "";
      const nextDriver = chatProps?.driver || "";

      if (lastThreadKey && lastThreadKey !== nextKey) {
        if (state.draftAutoSave && lastDraftThreadKey === lastThreadKey && lastDraftSeen.trim()) {
          saveDraftSnapshot(lastThreadKey, lastDraftSeen, state.active?.model || state.active?.driver || "", "auto", lastDraftSeq);
        }
        lastDraftSeen = "";
        lastDraftThreadKey = null;
        lastDraftSeq = 0;
      }
      if (state.draftAutoSave && host.composer?.getText) {
        try {
          const cur = host.composer.getText();
          if (typeof cur === "string" && (cur !== lastDraftSeen || lastDraftThreadKey !== nextKey)) {
            lastDraftSeen = cur;
            lastDraftThreadKey = nextKey;
            lastDraftSeq = draftSeqByThread[nextKey] || 0;
          }
        } catch {}
      }
      lastThreadKey = nextKey;

      const threadsList = Array.isArray(threadsRef.current) ? threadsRef.current : [];
      const curThreadId = chatProps?.threadId || "";
      const matchedThread = curThreadId
        ? threadsList.find((t) => t && t.threadId === curThreadId && (!chatProps?.environmentId || !t.environmentId || t.environmentId === chatProps.environmentId))
        : null;
      const errCandidates = [chatProps?.error, matchedThread?.lastError, matchedThread?.error];
      if (
        typeof t3pIsCompactUnsupportedError === "function" &&
        errCandidates.some((e) => e && t3pIsCompactUnsupportedError(e))
      ) {
        unsupportedCompactThreads[nextKey] = true;
        clearAutoCompactEntry(nextKey);
      }

      syncThreadsUnsupported(threadsList);

      const compacting = Boolean(chatProps?.compacting);
      const prevWasComp = Boolean(wasCompactingByThread[nextKey]);
      const activeEntry = state.autoCompactByThread?.[nextKey] || null;
      const prevHist = state.historyByThread[nextKey];
      const tailTokens = Array.isArray(prevHist) && prevHist.length ? Number(prevHist[prevHist.length - 1]?.tokens) || 0 : 0;
      const curUsedTokens = Number(chatProps?.context?.usedTokens) || 0;
      const effectiveBaseTokens = (activeEntry && activeEntry.baseTokens > 0 ? activeEntry.baseTokens : 0) || tailTokens || curUsedTokens;

      const histRes = t3pRecordHistoryPoint(
        prevHist,
        state.compactionsByThread[nextKey],
        {
          usedTokens: chatProps?.context?.usedTokens,
          compacting,
          wasCompacting: prevWasComp,
          error: chatProps?.error,
          pendingCompactDrop: Boolean(activeEntry?.active && activeEntry?.compEnded),
          pendingCompactBase: activeEntry?.baseTokens || 0,
        }
      );
      wasCompactingByThread[nextKey] = compacting;
      if (histRes.changed) {
        state.historyByThread = { ...state.historyByThread, [nextKey]: histRes.history };
        if (histRes.compacted) {
          state.compactionsByThread = { ...state.compactionsByThread, [nextKey]: histRes.compactions };
          delete autoCompactBlockedTokens[nextKey];
          const activeAuto = state.autoCompactByThread?.[nextKey];
          if (activeAuto && activeAuto.active) {
            const latestCmp = histRes.compactions && histRes.compactions.length ? histRes.compactions[histRes.compactions.length - 1] : null;
            const savedPct = latestCmp && Number.isFinite(latestCmp.savedPct) ? Math.round(latestCmp.savedPct) : null;
            const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
            const wasAuto = Boolean(activeAuto.isAuto);
            if (activeAuto.reqId) {
              completedCompactReqs.add(activeAuto.reqId);
              if (completedCompactReqs.size > 64) {
                const oldest = completedCompactReqs.values().next().value;
                if (oldest !== undefined) completedCompactReqs.delete(oldest);
              }
            }
            clearAutoCompactEntry(nextKey);
            showToast(
              savedPct !== null && savedPct > 0
                ? wasAuto
                  ? tr(`自动压缩完成 · 释放 ${savedPct}%`, `Auto-compacted · freed ${savedPct}%`)
                  : tr(`压缩完成 · 释放 ${savedPct}%`, `Compacted · freed ${savedPct}%`)
                : wasAuto
                ? tr("自动压缩完成", "Auto-compacted")
                : tr("压缩完成", "Compacted"),
              { durationMs: 2500 }
            );
          }
        }
        persistHistoryCache();
      }
      if (prevWasComp && !compacting && !histRes.compacted && activeEntry?.active) {
        // Keep entry and pre-compact baseline briefly so delayed token-drop metrics still emit the freed % receipt.
        setAutoCompactEntry(nextKey, { ...activeEntry, compEnded: true, baseTokens: effectiveBaseTokens }, 8000);
      } else if (compacting && activeEntry?.active && !activeEntry.baseTokens && effectiveBaseTokens > 0) {
        state.autoCompactByThread = {
          ...state.autoCompactByThread,
          [nextKey]: { ...activeEntry, baseTokens: effectiveBaseTokens },
        };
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
      if (!wasWorking && working && !compacting && !prevWasComp) {
        delete turnHadCompactionByThread[nextKey];
      }
      if ((working || wasWorking || compacting) && (compacting || histRes.compacted || state.autoCompactByThread?.[nextKey]?.active)) {
        turnHadCompactionByThread[nextKey] = true;
      }

      const prevSpeed = state.speedStats;
      const nextSpeed = speedTracker
        ? speedTracker.observe({ threadKey: nextKey, working, context: chatProps?.context || null, model: nextModel || nextDriver })
        : prevSpeed;
      const speedChanged =
        threadSwitched ||
        nextSpeed.ttftSec !== prevSpeed.ttftSec ||
        nextSpeed.latestTps !== prevSpeed.latestTps ||
        nextSpeed.windowTps !== prevSpeed.windowTps ||
        nextSpeed.sessionTps !== prevSpeed.sessionTps ||
        nextSpeed.avgTps !== prevSpeed.avgTps ||
        nextSpeed.latestCacheHitPct !== prevSpeed.latestCacheHitPct ||
        nextSpeed.avgCacheHitPct !== prevSpeed.avgCacheHitPct ||
        nextSpeed.savedTokens !== prevSpeed.savedTokens ||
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
      const turnFailed = Boolean(
        chatProps?.error ||
          matchedThread?.runStatus === "failed" ||
          matchedThread?.status === "failed"
      );
      const isCompactTurn = Boolean(
        prevWasComp ||
          compacting ||
          histRes.compacted ||
          state.autoCompactByThread?.[nextKey]?.active ||
          turnHadCompactionByThread[nextKey]
      );
      if (wasWorking && !working && !turnFailed && !isCompactTurn && state.autoCompact && typeof t3pShouldAutoCompact === "function") {
        const curMetrics = t3pComputeContextMetrics(chatProps?.context || null, state.historyByThread[nextKey] || [], "", {
          model: nextModel || nextDriver,
          guardThreshold: state.guardThreshold,
          telemetry: state.telemetryByThread[nextKey] || null,
        });
        const chk = t3pShouldAutoCompact({
          enabled: state.autoCompact,
          shouldGuard: curMetrics.autoCompactReached,
          compacting,
          working,
          justFinishedTurn: true,
          hasThreadId: Boolean(nextThreadId),
          hasModel: Boolean(nextModel),
          unsupported: Boolean(unsupportedCompactThreads[nextKey]),
          usedTokens: curMetrics.usedTokens || 0,
          maxTokens: curMetrics.maxTokens || 0,
          nowMs: Date.now(),
          lastCompactAt: lastCompactAtByThread[nextKey] || 0,
          blockedAtTokens: autoCompactBlockedTokens[nextKey] || 0,
        });
        if (chk.allow) {
          void triggerCompact({ source: "auto" }).catch(() => {});
        }
      }
      if (!working && !compacting) {
        delete turnHadCompactionByThread[nextKey];
      }
      if (nextThreadId && (threadSwitched || (wasWorking && !working))) {
        const turnEnded = wasWorking && !working;
        if (turnEnded) staleTelemetrySeqByThread[nextKey] = ++telemetryTurnSeq;
        lastFetchedThreadKey = nextKey;
        if (threadSwitched && telemetryRetryTimer) {
          window.clearTimeout(telemetryRetryTimer);
          telemetryRetryTimer = 0;
        }
        if (threadSwitched) {
          for (const pk of Object.keys(pendingTelemetryRefreshByThread)) {
            if (pk !== nextKey) delete pendingTelemetryRefreshByThread[pk];
          }
        }
        const needForce = turnEnded || Boolean(staleTelemetrySeqByThread[nextKey]);
        fetchThreadTelemetry(nextKey, nextThreadId, needForce ? { retryIfStale: true, force: true } : false);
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
      telemetryMode: snap.telemetryMode,
      toggleTelemetryMode,
      speedCardEnabled: snap.speedCardEnabled,
      guardThreshold: snap.guardThreshold,
      autoCompactByThread: snap.autoCompactByThread,
      vialStyle: snap.vialStyle,
      vialSensitivity: snap.vialSensitivity,
      accentTone: snap.accentTone,
      resolvedTone,
      activeOverlay: snap.activeOverlay,
      toggleOverlay,
      overlayAnchors,
      useChatSnapshot: () => snap,
      tr,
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
      triggerCompact,
      carrierPulse: snap.carrierPulse,
      activeCarrier,
      dismissedGuards: snap.dismissedGuards,
      dismissGuard,
      tr,
    });
  }

  // ---------- 3b. Dual-layer Composer Optical Prism Rim + Micro-Enhancements ----------
  function EnhanceMount({ snap, tr }) {
    const isDark = t3pUseDarkMode(React);
    const backdropRef = React.useRef(null);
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
      if (typeof t3pCreateCanvasBackdrop !== "function") {
        backdropRef.current?.dispose();
        backdropRef.current = null;
        return;
      }
      if (!backdropRef.current) backdropRef.current = t3pCreateCanvasBackdrop();
      backdropRef.current.updateState({
        backdrop: snap.canvasBackdrop,
        intensity: snap.backdropIntensity,
        scrim: snap.wallpaperScrim,
        wallpaperData: snap.wallpaperData,
        accentTone: resolvedTone,
        isDark,
      });
    }, [snap.canvasBackdrop, snap.backdropIntensity, snap.wallpaperScrim, snap.wallpaperData, resolvedTone, isDark]);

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
    }, [rimOn, isDark, active?.threadKey, active?.working, active?.compacting, metrics.critical, lowQuotaBreath, resolvedTone, snap.rimMode, snap.rimIntensity, snap.vialSensitivity]);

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
            getThreadKey: () => state.active?.threadKey || "__global__",
            onDraftPersist: (txt, capturedKey) => {
              if (!state.draftAutoSave) return;
              const curKey = state.active?.threadKey || "__global__";
              if (capturedKey && capturedKey !== curKey) return;
              saveDraftSnapshot(curKey, txt, state.active?.model || state.active?.driver || "");
            },
          });
        }
        focusRef.current.updateState({
          working: Boolean(active?.working),
          threadKey: active?.threadKey || "__global__",
        });
      }
    }, [snap.modules.focusGuard, active?.working, active?.threadKey]);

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
        backdropRef.current?.dispose();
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

  // ---------- 3c. Passive host.agent.useLimits() reader (apiVersion 11, zero extra requests) ----------
  function HostLimitsReader() {
    const rawLimits = host.agent.useLimits();
    const lastSigRef = React.useRef("__init__");
    const sig = React.useMemo(() => {
      if (!rawLimits || !Array.isArray(rawLimits.groups)) return "";
      try {
        const head = `${rawLimits.showUsed ? 1 : 0}#`;
        return head + rawLimits.groups
          .map((g) => {
            const ws = Array.isArray(g?.windows)
              ? g.windows
                  .map((w) => {
                    const acc = Array.isArray(w?.accounts) && w.accounts[0] ? w.accounts[0] : null;
                    return `${w?.id}:${w?.label}:${w?.usedPercent}:${w?.remainingPercent}:${w?.pace}:${acc?.timeLeftPercent}:${acc?.resetsAt}`;
                  })
                  .join(",")
              : "";
            return `${g?.id}:${g?.driver}:${g?.name}:${ws}`;
          })
          .join("|");
      } catch {
        return "";
      }
    }, [rawLimits]);
    React.useEffect(() => {
      if (lastSigRef.current === sig && state.hostLimits === (rawLimits || null)) return;
      lastSigRef.current = sig;
      state.hostLimits = rawLimits || null;
      emit();
    }, [sig, rawLimits]);
    return null;
  }

  // ---------- 3d. Passive host.agent.useSend() / useThreads() bridges ----------
  function HostSendReader() {
    const send = host.agent.useSend();
    sendRef.current = typeof send === "function" ? send : null;
    React.useEffect(() => () => { sendRef.current = null; }, []);
    return null;
  }
  function HostThreadsReader() {
    const rawThreads = host.agent.useThreads();
    const list = Array.isArray(rawThreads) ? rawThreads : Array.isArray(rawThreads?.threads) ? rawThreads.threads : [];
    threadsRef.current = list;
    React.useEffect(() => {
      syncThreadsUnsupported(list);
    });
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
      typeof host.agent?.useLimits === "function" ? h(HostLimitsReader) : null,
      typeof host.agent?.useSend === "function" ? h(HostSendReader) : null,
      typeof host.agent?.useThreads === "function" ? h(HostThreadsReader) : null,
      h(EnhanceMount, { snap, tr }),
      h(T3PVialPopovers, {
        host,
        modules: snap.modules,
        toolbarTelemetry: snap.toolbarTelemetry,
        toolbarMetrics: snap.toolbarMetrics,
        telemetryMode: snap.telemetryMode,
        setTelemetryMode,
        toggleTelemetryMode,
        speedCardEnabled: snap.speedCardEnabled,
        guardThreshold: snap.guardThreshold,
        showQuotaRow: snap.showQuotaRow,
        hiddenQuotaGroups: snap.hiddenQuotaGroups,
        rimMode: snap.rimMode,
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
        activeOverlay: snap.activeOverlay,
        setActiveOverlay,
        closeOverlays,
        overlayAnchors,
        openToolbox,
        openSettings,
        autoCompactByThread: snap.autoCompactByThread,
        triggerCompact,
        saveDraftSnapshot,
        restoreDraft,
        notify: showToast,
        tr,
        isZh,
        shortcutLabel,
      }),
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
        rimMode: snap.rimMode,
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
        telemetryMode: snap.telemetryMode,
        toggleTelemetryMode,
        triggerCompact,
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

  // ---------- 4b. Carrier-Matched Starlight Energy Reasoning Effort Slider (effort.js) ----------
  function PrismEffortSlider(props) {
    if (typeof T3PPrismEffortSlider !== "function") return null;
    return h(T3PPrismEffortSlider, { host, useStore, makeTr, ...(props || {}) });
  }

  let effortDispose = null;
  const syncEffortSlot = () => {
    const want = Boolean(state.modules && state.modules.effortSlider);
    if (want && !effortDispose) {
      try {
        // T3 renders the last enabled replacement. Prefer this switch over the default-order slider.
        const res = host.register("composer.effort", PrismEffortSlider, { order: 1 });
        effortDispose = typeof res === "function" ? res : null;
      } catch {}
    } else if (!want && effortDispose) {
      try { effortDispose(); } catch {}
      effortDispose = null;
    }
  };

  // ---------- 5. Unified Searchable Settings View (settings.js) ----------
  function SettingsView(props) {
    if (typeof T3PSettingsView !== "function") return null;
    return h(T3PSettingsView, {
      host,
      inDock: Boolean(props && props.inDock),
      useStore,
      state,
      makeTr,
      shortcutLabel,
      defaults: { DEFAULT_CFG, DEFAULT_METRICS, DEFAULT_MODULES, SCENE_PRESETS },
      actions: {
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
      },
    });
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
      description: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("WebGL2 晶柱杯、4层测速、命中率、草稿保险库、多 Agent 指令与系统体检", "WebGL2 crystal cup, 4-layer speed & hit rate, draft vault, snippets & radar"),
      keywords: ["prism", "dock", "context", "cup", "vial", "compact", "draft", "snippet", "radar", "棱镜", "抽屉", "上下文", "晶柱杯", "命中率"],
      shortcut: "Mod+Alt+P",
      run: () => openToolbox(),
    });
    host.commands.register({
      id: "compact-safe",
      title: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("压缩上下文（先备份草稿）", "Compact context (backup draft first)"),
      keywords: ["compact", "context", "auto", "压缩", "上下文", "自动压缩"],
      run: () => triggerCompact({ source: "command" }),
    });
  }

  if (typeof host.settings === "function") host.settings(SettingsView);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const tid of compactSendTimers) {
      window.clearTimeout(tid);
    }
    compactSendTimers.clear();
    for (const k of Object.keys(autoCompactTimers)) {
      window.clearTimeout(autoCompactTimers[k]);
      delete autoCompactTimers[k];
    }
    for (const off of storageUnsubs.splice(0)) {
      try { off(); } catch {}
    }
    if (historyPersistTimer) { window.clearTimeout(historyPersistTimer); historyPersistTimer = 0; }
    if (speedPersistTimer) { window.clearTimeout(speedPersistTimer); speedPersistTimer = 0; }
    if (telemetryRetryTimer) { window.clearTimeout(telemetryRetryTimer); telemetryRetryTimer = 0; }
    for (const pk of Object.keys(pendingTelemetryRefreshByThread)) delete pendingTelemetryRefreshByThread[pk];
    for (const sk of Object.keys(staleTelemetrySeqByThread)) delete staleTelemetrySeqByThread[sk];
    if (typeof window !== "undefined") window.removeEventListener("t3x:carrier-pulse", onCarrierPulse);
    if (effortDispose) { try { effortDispose(); } catch {} effortDispose = null; }
    clearToastTimer();
    listeners.clear();
  };
  if (typeof host.onDispose === "function") host.onDispose(dispose);
})(host);

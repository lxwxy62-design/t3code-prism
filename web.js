// T3 Prism v0.22.5 — Scheme-A flat-bottom crystal cup, default Porcelain Blue backdrop, top-pill dock,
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
    homeStudio: true,
    middleScroll: false,
    thoughtTranslate: false,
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
    canvasBackdrop: "porcelain",
    backdropIntensity: "standard",
    wallpaperScrim: 80,
    wallpaperData: "",
    composerSurface: "solid",
    composerBgScrim: 78,
    composerBgData: "",
    homeGreetingName: "",
    homeHeatmapSpan: "182",
    eyeCare: false,
    eyeCareTint: "mist",
    eyeCareSoftInk: true,
    eyeCareNight: false,
    readingPolish: true,
    readingScale: "standard",
    readingMeasure: "wide",
    quietDiff: true,
    quietSteps: true,
    tildeGuard: true,
    uiRadius: "standard",
    codeFont: "default",
    codeLigatures: true,
    codeLineNumbers: true,
    userBubbleStyle: "native",
    thoughtTransMode: "bilingual",
    thoughtTransProvider: "free",
    thoughtTransEndpoint: "",
    thoughtTransModel: "",
    thoughtTransApiKey: "",
    thoughtTransApiKeyOrigin: "",
    homeStudioMode: "auto",
    effortStyle: "starlight",
    vialStyle: "tube",
    accentTone: "cobalt",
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
    quotaScope: "current",
    hiddenQuotaGroups: [],
    guardThreshold: "85",
    autoCompact: true,
    smartDistill: true,
    capsuleBudgetPreset: "auto",
    cacheBreakOpportunistic: true,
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
    composerSurface: "composerSurface",
    composerBgScrim: "composerBgScrim",
    composerBgData: "composerBgData",
    homeGreetingName: "homeGreetingName",
    homeHeatmapSpan: "homeHeatmapSpan",
    eyeCare: "eyeCare",
    eyeCareTint: "eyeCareTint",
    eyeCareSoftInk: "eyeCareSoftInk",
    eyeCareNight: "eyeCareNight",
    readingPolish: "readingPolish",
    readingScale: "readingScale",
    readingMeasure: "readingMeasure",
    quietDiff: "quietDiff",
    quietSteps: "quietSteps",
    tildeGuard: "tildeGuard",
    uiRadius: "uiRadius",
    codeFont: "codeFont",
    codeLigatures: "codeLigatures",
    codeLineNumbers: "codeLineNumbers",
    userBubbleStyle: "userBubbleStyle",
    thoughtTransMode: "thoughtTransMode",
    thoughtTransProvider: "thoughtTransProvider",
    thoughtTransEndpoint: "thoughtTransEndpoint",
    thoughtTransModel: "thoughtTransModel",
    thoughtTransAuth: "thoughtTransAuth",
    thoughtTransEgress: "thoughtTransEgress",
    homeStudioMode: "homeStudioMode",
    effortStyle: "effortStyle",
    quotaScope: "quotaScope",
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
    smartDistill: "smartDistill",
    capsuleBudgetPreset: "capsuleBudgetPreset",
    cacheBreakOpportunistic: "cacheBreakOpportunistic",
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
    dismissedGuards: "dismissedGuards",
    handoffLinks: "handoffLinks",
    foldedHandoffThreads: "foldedHandoffThreads",
    historyCache: "historyCache",
    speedCache: "speedCache",
  };
  const egressLogKey = (rev) => `thoughtTransEgress_v${rev}`;
  const EGRESS_LOG_SCAN_LIMIT = 10000;

  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || "");
  const shortcutLabel = isMac ? "⌘⌥P" : "Ctrl+Alt+P";
  const makeTr = (lang) => (zh, en) => (lang === "en" ? en : zh);

  const normStyle = (v) => (v === "capsule" ? "capsule" : v === "ring" ? "ring" : "tube");
  const normBackdrop = (v) =>
    ["native", "aurora", "grid", "wallpaper", "porcelain", "ceramic", "obsidian", "mica"].includes(v) ? v : "porcelain";
  const normEffortStyle = (v) =>
    ["starlight", "crystal", "auto"].includes(v) ? v : "starlight";
  const normReadingScale = (v) => (["standard", "comfort", "large"].includes(v) ? v : "standard");
  const normReadingMeasure = (v) => (v === "focused" ? "focused" : "wide");
  const normUiRadius = (v) => (["compact", "standard", "soft"].includes(v) ? v : "standard");
  const normCodeFont = (v) => (["default", "cascadia", "jetbrains", "fira"].includes(v) ? v : "default");
  const normUserBubble = (v) => (["native", "soft", "prism"].includes(v) ? v : "native");
  const normTransMode = (v) => (v === "zh" ? "zh" : "bilingual");
  const normTransProvider = (v) => (v === "openai" ? "openai" : "free");
  const normTransEndpointOrigin = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    try {
      return new URL(s).origin.toLowerCase();
    } catch {
      return `raw:${s.toLowerCase()}`;
    }
  };
  const normThoughtAuth = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { origin: "", key: "" };
    const origin = String(raw.origin || "").trim().slice(0, 256);
    const key = String(raw.key || "").trim().slice(0, 512);
    if (!origin || !key) return { origin: "", key: "" };
    return { origin, key };
  };
  const normHomeStudioMode = (v) =>
    ["auto", "full", "compact", "off"].includes(v) ? v : "auto";
  const normEyeTint = (v) => (["sage", "mist", "ivory"].includes(v) ? v : "mist");
  const normQuotaScope = (v) => (["current", "all", "hide"].includes(v) ? v : "current");
  const isNightEyeHour = () => {
    const h = new Date().getHours();
    return h >= 21 || h < 7;
  };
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
  const normComposerSurface = (v) =>
    ["solid", "corner-tint", "frosted", "image"].includes(v) ? v : "solid";
  const normComposerBgScrim = (v) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.round(t3pClamp(n, 55, 92)) : 78;
  };
  const normComposerBgData = (v) => {
    const s = typeof v === "string" ? v.trim() : "";
    return s && s.length <= 900_000 && SAFE_WP_RE.test(s) ? s : "";
  };
  const sanitizeEndpointForExport = (raw) => {
    const s = String(raw || "").trim();
    if (!s) return "";
    try {
      const u = new URL(s);
      if ((u.protocol !== "http:" && u.protocol !== "https:") || !u.hostname) return "";
      u.username = "";
      u.password = "";
      u.search = "";
      u.hash = "";
      return u.toString().replace(/\/$/, "").slice(0, 256);
    } catch {
      return "";
    }
  };
  const normGreetingName = (v) => {
    let s = String(v || "").slice(0, 1024).replace(/[\uD800-\uDBFF]$/, "");
    if (typeof s.toWellFormed === "function") s = s.toWellFormed();
    s = s.replace(/[\r\n\t<>]/g, "").trim();
    if (!s) return "";
    if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
      const segs = [];
      for (const part of new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(s)) {
        segs.push(part.segment);
        if (segs.length >= 24) break;
      }
      return segs.join("");
    }
    return Array.from(s).slice(0, 24).join("");
  };
  const normHeatmapSpan = (v) => (String(v) === "90" ? "90" : "182");
  const normTone = (v) =>
    ["auto", "cobalt", "platinum", "amber", "indigo", "iris", "mono"].includes(v) ? v : "cobalt";
  const normRimMode = (v) =>
    ["silver", "warm-corner", "prism-corner", "horizon-aura", "prism-aura", "off"].includes(v) ? v : "ridge";
  const normRim = (v) => (["soft", "standard", "vivid"].includes(v) ? v : "standard");
  const normGuardThreshold = (v) =>
    v === "off" || v === false ? "off" : ["75", "80", "85", "90"].includes(String(v)) ? String(v) : "85";
  const normCapsuleBudgetPreset = (v) =>
    ["auto", "compact", "standard", "rich"].includes(String(v || "").trim().toLowerCase())
      ? String(v).trim().toLowerCase()
      : "auto";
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
  const normDismissedGuards = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const entries = [];
    for (const [k, v] of Object.entries(raw)) {
      if (!k || !v) continue;
      if (v === true) {
        entries.push([String(k).slice(0, 256), { at: 0, pct: null }]);
      } else if (typeof v === "object") {
        const at = t3pFinite(v.at);
        const pct = t3pFinite(v.pct);
        entries.push([String(k).slice(0, 256), { at: at !== null ? Math.round(at) : 0, pct: pct !== null ? Math.round(pct * 10) / 10 : null }]);
      }
    }
    entries.sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    return Object.fromEntries(entries.slice(0, 30));
  };
  const normHandoffLinks = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const entries = [];
    for (const [k, v] of Object.entries(raw)) {
      const childId = String(k || "").trim().slice(0, 256);
      if (!childId || !v || typeof v !== "object" || Array.isArray(v)) continue;
      const parentThreadId = String(v.parentThreadId || "").trim().slice(0, 256);
      if (!parentThreadId) continue;
      const atNum = t3pFinite(v.at);
      entries.push([
        childId,
        {
          parentThreadId,
          parentEnvId: String(v.parentEnvId || "local").trim().slice(0, 128) || "local",
          parentTitle: String(v.parentTitle || "").slice(0, 120),
          childTitle: String(v.childTitle || "").slice(0, 120),
          at: atNum !== null ? Math.round(atNum) : 0,
          dismissed: Boolean(v.dismissed),
        },
      ]);
    }
    entries.sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    return Object.fromEntries(entries.slice(0, 30));
  };
  const normFoldedThreads = (raw) => {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const item of raw) {
      const id = String(item || "").trim().slice(0, 256);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(id);
      if (out.length >= 60) break;
    }
    return out;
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

  const isThenable = (v) =>
    Boolean(v && (typeof v === "object" || typeof v === "function") && typeof v.then === "function");
  const swallowThenable = (v) => {
    if (!isThenable(v)) return false;
    try { v.then(() => {}, () => {}); } catch {}
    return true;
  };

  const safeGet = (key, fallback) => {
    try {
      const val = host.storage && typeof host.storage.get === "function" ? host.storage.get(key, fallback) : fallback;
      if (val === undefined || swallowThenable(val)) return fallback;
      return val;
    } catch {
      return fallback;
    }
  };

  const readStorageChecked = (key, fallback) => {
    try {
      if (!host.storage || typeof host.storage.get !== "function") {
        return { ok: false, value: fallback };
      }
      const val = host.storage.get(key, fallback);
      if (swallowThenable(val)) return { ok: false, value: fallback };
      return { ok: true, value: val === undefined ? fallback : val };
    } catch {
      return { ok: false, value: fallback };
    }
  };
  const normModules = (raw) => {
    const out = { ...DEFAULT_MODULES };
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      for (const k of Object.keys(DEFAULT_MODULES)) {
        if (Object.prototype.hasOwnProperty.call(raw, k) && raw[k] !== undefined) {
          out[k] = Boolean(raw[k]);
        }
      }
    }
    return out;
  };
  const normThoughtEgress = (raw) => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    if (raw.v !== undefined && raw.v !== 1 && raw.v !== 2) return null;
    if (raw.provider !== "free" && raw.provider !== "openai") return null;
    if (typeof raw.endpoint !== "string" || raw.endpoint.length > 256) return null;
    if (raw.v === 2) {
      if (typeof raw.enabled !== "boolean") return null;
      if (typeof raw.rev !== "number" || !Number.isSafeInteger(raw.rev) || raw.rev < 1) return null;
      if (typeof raw.ts !== "number" || !Number.isFinite(raw.ts) || raw.ts < 0) return null;
      if (typeof raw.writeId !== "string" || !raw.writeId || raw.writeId.length > 64) return null;
      if (raw.approved !== undefined && raw.approved !== raw.enabled) return null;
      if (raw.tx !== undefined && raw.tx !== "committed") return null;
      return {
        v: 2,
        provider: raw.provider,
        endpoint: raw.endpoint,
        enabled: raw.enabled,
        approved: raw.enabled,
        tx: "committed",
        rev: raw.rev,
        ts: raw.ts,
        writeId: raw.writeId,
      };
    }
    const tx = raw.tx === "pending" ? "pending" : raw.tx === "committed" ? "committed" : null;
    if (!tx) return null;
    if (typeof raw.approved !== "boolean") return null;
    let revVal = 0;
    if (raw.rev !== undefined) {
      if (typeof raw.rev !== "number" || !Number.isSafeInteger(raw.rev) || raw.rev < 1) return null;
      revVal = raw.rev;
    }
    let tsVal = 0;
    if (raw.ts !== undefined) {
      if (typeof raw.ts !== "number" || !Number.isFinite(raw.ts) || raw.ts < 0) return null;
      tsVal = raw.ts;
    }
    let writeIdVal = "";
    if (raw.writeId !== undefined) {
      if (typeof raw.writeId !== "string" || !raw.writeId || raw.writeId.length > 64) return null;
      writeIdVal = raw.writeId;
    }
    const enabled = tx === "committed" && raw.approved === true;
    return {
      v: 1,
      provider: raw.provider,
      endpoint: raw.endpoint,
      enabled,
      approved: enabled,
      tx,
      rev: revVal,
      ts: tsVal,
      writeId: writeIdVal,
    };
  };
  const compareEgressCandidate = (cand, best) => {
    if (!best) return true;
    if (cand.rec.rev !== best.rec.rev) return cand.rec.rev > best.rec.rev;
    if (cand.fromPrimary !== best.fromPrimary) return cand.fromPrimary;
    return cand.rec.ts > best.rec.ts;
  };
  const readAuthoritativeEgress = () => {
    let best = null;
    let corrupt = false;
    let readErr = false;
    let maxValidRev = 0;
    let pRev = 0;
    const pRead = readStorageChecked(STORAGE_KEYS.thoughtTransEgress, null);
    if (!pRead.ok) {
      readErr = true;
    } else if (pRead.value !== null && pRead.value !== undefined) {
      const pRec = normThoughtEgress(pRead.value);
      if (!pRec) {
        corrupt = true;
      } else {
        pRev = pRec.rev;
        if (pRec.rev > maxValidRev) maxValidRev = pRec.rev;
        best = { rec: pRec, fromPrimary: true };
      }
    }
    const scanStart = pRev >= 1 ? pRev : 1;
    // Backward corruption window (ignores missing entries so injected high-rev head hints remain readable).
    if (pRev > 1) {
      const backStart = pRev <= 512 ? 1 : Math.max(1, pRev - 64);
      for (let k = backStart; k < pRev; k += 1) {
        const sr = readStorageChecked(egressLogKey(k), null);
        if (!sr.ok) {
          readErr = true;
          continue;
        }
        if (sr.value === null || sr.value === undefined) continue;
        const sRec = normThoughtEgress(sr.value);
        if (!sRec || sRec.rev !== k) {
          corrupt = true;
          continue;
        }
        if (sRec.rev > maxValidRev) maxValidRev = sRec.rev;
        const cand = { rec: sRec, fromPrimary: false };
        if (compareEgressCandidate(cand, best)) best = cand;
      }
    }
    // Forward contiguous append-only log scan from scanStart.
    for (let k = scanStart; k <= scanStart + EGRESS_LOG_SCAN_LIMIT; k += 1) {
      const sr = readStorageChecked(egressLogKey(k), null);
      if (!sr.ok) {
        readErr = true;
        break;
      }
      if (sr.value === null || sr.value === undefined) break;
      const sRec = normThoughtEgress(sr.value);
      if (!sRec || sRec.rev !== k) {
        corrupt = true;
        continue;
      }
      if (sRec.rev > maxValidRev) maxValidRev = sRec.rev;
      const cand = { rec: sRec, fromPrimary: false };
      if (compareEgressCandidate(cand, best)) best = cand;
    }
    if (readErr) return { ok: false, exists: true, corrupt: true, rec: null, maxValidRev };
    if (corrupt) return { ok: true, exists: true, corrupt: true, rec: null, maxValidRev };
    if (!best) return { ok: true, exists: false, corrupt: false, rec: null, maxValidRev };
    return { ok: true, exists: true, corrupt: false, rec: best.rec, maxValidRev };
  };

  const storageWriteSeq = Object.create(null);
  const safeSet = (key, value) => {
    const writeSeq = (storageWriteSeq[key] = (storageWriteSeq[key] || 0) + 1);
    try {
      if (host.storage && typeof host.storage.set === "function") {
        const res = host.storage.set(key, value);
        if (res === false) return { ok: false, pending: false, promise: null, writeSeq, error: "storage_write_rejected" };
        if (res && typeof res.then === "function") {
          const p = res.then((v) => v !== false, () => false);
          return { ok: true, pending: true, promise: p, writeSeq };
        }
        return { ok: true, pending: false, promise: null, writeSeq };
      }
      return { ok: false, pending: false, promise: null, writeSeq, error: "storage_unavailable" };
    } catch (err) {
      return { ok: false, pending: false, promise: null, writeSeq, error: String(err?.message || "storage_write_failed") };
    }
  };

  const speedTracker = typeof t3pCreateSpeedTracker === "function" ? t3pCreateSpeedTracker() : null;
  if (speedTracker && typeof speedTracker.importCache === "function") {
    speedTracker.importCache(safeGet(STORAGE_KEYS.speedCache, {}));
  }
  const initialHistoryCache =
    typeof t3pTrimHistoryCache === "function"
      ? t3pTrimHistoryCache(safeGet(STORAGE_KEYS.historyCache, {}), 20, 40)
      : {};
  const initialThoughtAuth = normThoughtAuth(safeGet(STORAGE_KEYS.thoughtTransAuth, null));
  const initialModulesRead = readStorageChecked(STORAGE_KEYS.modules, null);
  const initialEgressAuth = readAuthoritativeEgress();
  const initialLegacyProv = normTransProvider(safeGet(STORAGE_KEYS.thoughtTransProvider, "free"));
  const initialLegacyEp = String(safeGet(STORAGE_KEYS.thoughtTransEndpoint, "") || "").slice(0, 256);
  const initialEgressRec = initialEgressAuth.rec;
  const initialEgressCorrupt = Boolean(!initialEgressAuth.ok || initialEgressAuth.corrupt);
  const initialModsValid = Boolean(
    initialModulesRead.ok &&
      (initialModulesRead.value === null ||
        initialModulesRead.value === undefined ||
        (typeof initialModulesRead.value === "object" && !Array.isArray(initialModulesRead.value)))
  );
  const initialModsNorm = normModules(initialModsValid ? initialModulesRead.value : null);
  let initialResolvedProv = "free";
  let initialResolvedEp = "";
  if (initialEgressCorrupt) {
    initialModsNorm.thoughtTranslate = false;
  } else if (initialEgressRec) {
    initialResolvedProv = initialEgressRec.provider;
    initialResolvedEp = initialEgressRec.endpoint;
    initialModsNorm.thoughtTranslate = Boolean(initialEgressRec.enabled);
  } else {
    initialResolvedProv = initialLegacyProv;
    initialResolvedEp = initialLegacyEp;
    if (!initialModsValid) initialModsNorm.thoughtTranslate = false;
  }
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
    xrayByThread: {},
    capsuleByThread: {},
    checkpointsByThread: {},
    ccrStats: null,
    ccrStatsAt: 0,
    ccrFilteredStats: null,
    ccrFilteredKey: "",
    homeStudioStats: null,
    homeStudioStatsAt: 0,
    homeStudioStatsScope: "all",
    homeStudioStatsVersion: 0,
    projectsRev: 0,
    localEnvironmentId: "",
    projectMemoryByKey: {},
    seenMemoryByKey: {},
    handoffLinks: normHandoffLinks(safeGet(STORAGE_KEYS.handoffLinks, {})),
    foldedHandoffThreads: normFoldedThreads(safeGet(STORAGE_KEYS.foldedHandoffThreads, [])),
    handoffInFlight: {},
    availableProviders: [],
    focusMode: false,
    nightActive: false,
    compactionsByThread: {},
    routeByThread: {},
    hostLimits: null,
    carrierPulse: typeof window !== "undefined" ? sanitizePulse(window.__t3xCarrierPulse) : null,
    rendererMode: "webgl2",
    draftVault: t3pTruncateVault(safeGet(STORAGE_KEYS.draftVault, {})),
    modules: initialModsNorm,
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
    canvasBackdrop: normBackdrop(safeGet(STORAGE_KEYS.canvasBackdrop, "porcelain")),
    backdropIntensity: normBgIntensity(safeGet(STORAGE_KEYS.backdropIntensity, "standard")),
    wallpaperScrim: normScrim(safeGet(STORAGE_KEYS.wallpaperScrim, 80)),
    eyeCare: safeGet(STORAGE_KEYS.eyeCare, false) === true,
    eyeCareTint: normEyeTint(safeGet(STORAGE_KEYS.eyeCareTint, "mist")),
    eyeCareSoftInk: safeGet(STORAGE_KEYS.eyeCareSoftInk, true) !== false,
    eyeCareNight: safeGet(STORAGE_KEYS.eyeCareNight, false) === true,
    readingPolish: safeGet(STORAGE_KEYS.readingPolish, true) !== false,
    readingScale: normReadingScale(safeGet(STORAGE_KEYS.readingScale, "standard")),
    readingMeasure: normReadingMeasure(safeGet(STORAGE_KEYS.readingMeasure, "wide")),
    quietDiff: safeGet(STORAGE_KEYS.quietDiff, true) !== false,
    quietSteps: safeGet(STORAGE_KEYS.quietSteps, true) !== false,
    tildeGuard: safeGet(STORAGE_KEYS.tildeGuard, true) !== false,
    uiRadius: normUiRadius(safeGet(STORAGE_KEYS.uiRadius, "standard")),
    codeFont: normCodeFont(safeGet(STORAGE_KEYS.codeFont, "default")),
    codeLigatures: safeGet(STORAGE_KEYS.codeLigatures, true) !== false,
    codeLineNumbers: safeGet(STORAGE_KEYS.codeLineNumbers, true) !== false,
    userBubbleStyle: normUserBubble(safeGet(STORAGE_KEYS.userBubbleStyle, "native")),
    thoughtTransMode: normTransMode(safeGet(STORAGE_KEYS.thoughtTransMode, "bilingual")),
    thoughtTransProvider: initialResolvedProv,
    thoughtTransEndpoint: initialResolvedEp,
    thoughtTransModel: String(safeGet(STORAGE_KEYS.thoughtTransModel, "") || "").slice(0, 128),
    thoughtTransApiKey: initialThoughtAuth.key,
    thoughtTransApiKeyOrigin: initialThoughtAuth.origin,
    homeStudioMode: normHomeStudioMode(safeGet(STORAGE_KEYS.homeStudioMode, "auto")),
    homeGreetingName: normGreetingName(safeGet(STORAGE_KEYS.homeGreetingName, "")),
    homeHeatmapSpan: normHeatmapSpan(safeGet(STORAGE_KEYS.homeHeatmapSpan, "182")),
    composerSurface: normComposerSurface(safeGet(STORAGE_KEYS.composerSurface, "solid")),
    composerBgScrim: normComposerBgScrim(safeGet(STORAGE_KEYS.composerBgScrim, 78)),
    composerBgData: (() => {
      let cbOverride = "";
      try {
        cbOverride = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:composerBgOverride") || "" : "";
      } catch {}
      if (cbOverride === "cleared") return "";
      if (cbOverride === "local") {
        try {
          const localVal = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:composerBgData") || "" : "";
          if (localVal) return normComposerBgData(localVal);
        } catch {}
      }
      return normComposerBgData(
        safeGet(STORAGE_KEYS.composerBgData, "") ||
          (() => {
            try {
              return typeof localStorage !== "undefined" ? localStorage.getItem("t3p:composerBgData") || "" : "";
            } catch {
              return "";
            }
          })()
      );
    })(),
    effortStyle: normEffortStyle(safeGet(STORAGE_KEYS.effortStyle, "starlight")),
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
    accentTone: normTone(safeGet(STORAGE_KEYS.accentTone, "cobalt")),
    rimMode: normRimMode(safeGet(STORAGE_KEYS.rimMode, "ridge")),
    rimIntensity: normRim(safeGet(STORAGE_KEYS.rimIntensity, "standard")),
    guardThreshold: normGuardThreshold(safeGet(STORAGE_KEYS.guardThreshold, "85")),
    autoCompact:
      normGuardThreshold(safeGet(STORAGE_KEYS.guardThreshold, "85")) !== "off" &&
      safeGet(STORAGE_KEYS.autoCompact, true) !== false,
    smartDistill: safeGet(STORAGE_KEYS.smartDistill, true) !== false,
    capsuleBudgetPreset: normCapsuleBudgetPreset(safeGet(STORAGE_KEYS.capsuleBudgetPreset, "auto")),
    cacheBreakOpportunistic: safeGet(STORAGE_KEYS.cacheBreakOpportunistic, true) !== false,
    showQuotaRow: safeGet(STORAGE_KEYS.showQuotaRow, true) !== false,
    quotaScope: normQuotaScope(safeGet(STORAGE_KEYS.quotaScope, "current")),
    hiddenQuotaGroups: normHiddenPools(safeGet(STORAGE_KEYS.hiddenQuotaGroups, [])),
    popoverSections: normSections(safeGet(STORAGE_KEYS.popoverSections, DEFAULT_SECTIONS)),
    popCardMode: normPopCardMode(safeGet(STORAGE_KEYS.popCardMode, "vial")),
    popTrendOpen: safeGet(STORAGE_KEYS.popTrendOpen, false) === true,
    dockMode: normDockMode(safeGet(STORAGE_KEYS.dockMode, "dock")),
    dockWidth: normDockWidth(safeGet(STORAGE_KEYS.dockWidth, 420)),
    toolboxWide: Boolean(safeGet(STORAGE_KEYS.toolboxWide, false)),
    customSnippets: Array.isArray(safeGet(STORAGE_KEYS.customSnippets, [])) ? safeGet(STORAGE_KEYS.customSnippets, []) : [],
    dismissedGuards: normDismissedGuards(safeGet(STORAGE_KEYS.dismissedGuards, {})),
    autoCompactByThread: {},
    autoHandoffDoneByThread: {},
    unsupportedCompactByThread: {},
    lastAutoCompactStatusByThread: {},
    activeOverlay: null,
    toolboxOpen: false,
    configImportBusy: false,
    activeTab: "context",
    settingsFocus: null,
    toast: null,
  };

  let disposed = false;
  let configImportActiveCount = 0;
  let configImportQueue = null;
  const isConfigImportLocked = () => configImportActiveCount > 0 || configImportQueue !== null;
  let thoughtTranslatePersistedOff =
    initialModsValid &&
    (!initialModulesRead.value || !Boolean(initialModulesRead.value.thoughtTranslate)) &&
    !state.modules.thoughtTranslate &&
    !initialEgressCorrupt;
  let modulesWriteQueue = null;
  let modulesWriteSeq = 0;
  let modulesInFlight = 0;
  let modulesPendingEnableCount = 0;
  let modulesExternalEnableSeq = 0;
  let openFindHandler = null;
  let lastCommittedEgress = {
    provider: initialResolvedProv,
    endpoint: initialResolvedEp,
    enabled: Boolean(state.modules.thoughtTranslate),
    rev: initialEgressRec ? initialEgressRec.rev : 0,
    ts: initialEgressRec ? initialEgressRec.ts : 0,
    writeId: initialEgressRec ? initialEgressRec.writeId : "",
  };
  let egressWriteQueue = null;
  let egressWriteSeq = 0;
  let egressDraftSeq = 0;
  let egressInFlight = 0;
  const ownEgressWriteIds = new Set();
  const recordOwnEgressWriteId = (id) => {
    if (!id) return;
    ownEgressWriteIds.add(id);
    if (ownEgressWriteIds.size > 64) {
      const oldest = ownEgressWriteIds.values().next().value;
      ownEgressWriteIds.delete(oldest);
    }
  };
  const toStoredEgress = (rec) => ({
    v: 2,
    provider: normTransProvider(rec.provider),
    endpoint: String(rec.endpoint || "").slice(0, 256),
    enabled: Boolean(rec.enabled),
    approved: Boolean(rec.enabled),
    tx: "committed",
    rev: rec.rev,
    ts: typeof rec.ts === "number" && Number.isFinite(rec.ts) && rec.ts >= 0 ? rec.ts : Date.now(),
    writeId: typeof rec.writeId === "string" && rec.writeId ? rec.writeId.slice(0, 64) : `eg-${rec.rev || 1}`,
  });
  const syncStateFromEgressRec = (rec) => {
    if (!rec || disposed) return;
    if (rec.rev < lastCommittedEgress.rev) return;
    egressDraftSeq += 1;
    lastCommittedEgress = {
      provider: rec.provider,
      endpoint: rec.endpoint,
      enabled: Boolean(rec.enabled),
      rev: rec.rev,
      ts: typeof rec.ts === "number" && Number.isFinite(rec.ts) && rec.ts >= 0 ? rec.ts : Date.now(),
      writeId: rec.writeId || "",
    };
    const changed =
      state.thoughtTransProvider !== rec.provider ||
      state.thoughtTransEndpoint !== rec.endpoint ||
      state.modules.thoughtTranslate !== Boolean(rec.enabled);
    state.thoughtTransProvider = rec.provider;
    state.thoughtTransEndpoint = rec.endpoint;
    state.modules = { ...state.modules, thoughtTranslate: Boolean(rec.enabled) };
    thoughtTranslatePersistedOff = !state.modules.thoughtTranslate;
    if (changed) emit();
  };
  const failClosedCorruptEgress = () => {
    egressWriteSeq += 1;
    egressDraftSeq += 1;
    thoughtTranslatePersistedOff = false;
    if (state.modules.thoughtTranslate) {
      state.modules = { ...state.modules, thoughtTranslate: false };
      if (!disposed) emit();
    }
  };
  const findNewerEgress = (minRevExclusive) => {
    let best = null;
    const pRead = readStorageChecked(STORAGE_KEYS.thoughtTransEgress, null);
    let start = minRevExclusive + 1;
    if (pRead.ok && pRead.value !== null && pRead.value !== undefined) {
      const pRec = normThoughtEgress(pRead.value);
      if (pRec && pRec.rev > minRevExclusive) {
        best = pRec;
        if (pRec.rev > start) start = pRec.rev;
      }
    }
    for (let k = start; k <= start + EGRESS_LOG_SCAN_LIMIT; k += 1) {
      const sr = readStorageChecked(egressLogKey(k), null);
      if (!sr.ok || sr.value === null || sr.value === undefined) break;
      const sRec = normThoughtEgress(sr.value);
      if (!sRec || sRec.rev !== k) continue;
      if (!best || sRec.rev > best.rev || (sRec.rev === best.rev && sRec.ts > best.ts)) {
        best = sRec;
      }
    }
    return best;
  };
  const commitEgressAtomic = (recOrFn, opts = {}) => {
    const seq = ++egressWriteSeq;
    const forcePersist = Boolean(opts.forcePersist);
    const resetAllCorrupt = Boolean(opts.resetAllCorrupt);
    const isEnableTransition = Boolean(opts.isEnableTransition);
    const allowAfterDispose = Boolean(opts.allowAfterDispose);
    const enqueueAuth = readAuthoritativeEgress();
    const enqueueRev = Math.max(enqueueAuth.maxValidRev || 0, lastCommittedEgress.rev || 0);
    const runSingle = () => {
      if (disposed) {
        if (!allowAfterDispose) {
          return { ok: false, skipped: true, promise: null, seq };
        }
        const pre = readAuthoritativeEgress();
        if (
          pre.ok &&
          !pre.corrupt &&
          pre.exists &&
          pre.rec &&
          pre.rec.rev > enqueueRev &&
          !ownEgressWriteIds.has(pre.rec.writeId)
        ) {
          return { ok: false, skipped: true, promise: null, seq };
        }
      }
      const rawRec = typeof recOrFn === "function" ? recOrFn() : recOrFn;
      if (!rawRec) {
        return { ok: false, skipped: true, promise: null, seq };
      }
      const base = {
        provider: normTransProvider(rawRec.provider),
        endpoint: String(rawRec.endpoint || "").slice(0, 256),
        enabled: rawRec.enabled === true,
      };
      if (isEnableTransition && !forcePersist && (seq !== egressWriteSeq || isConfigImportLocked())) {
        return { ok: false, skipped: true, promise: null, seq };
      }
      const curAuth = readAuthoritativeEgress();
      if (!resetAllCorrupt && (!curAuth.ok || curAuth.corrupt)) {
        failClosedCorruptEgress();
        return { ok: false, skipped: false, promise: null, seq };
      }
      const baseRev = Math.max(curAuth.maxValidRev || 0, lastCommittedEgress.rev || 0);
      const nextRev = baseRev + 1;
      const writeId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}-${seq}`;
      const fullPayload = {
        v: 2,
        provider: base.provider,
        endpoint: base.endpoint,
        enabled: base.enabled,
        approved: base.enabled,
        tx: "committed",
        rev: nextRev,
        ts: Date.now(),
        writeId,
      };
      const logKey = egressLogKey(nextRev);
      egressInFlight += 1;
      const finishInFlight = () => { egressInFlight = Math.max(0, egressInFlight - 1); };
      const repairCorruptHistory = () => {
        if (!resetAllCorrupt || (disposed && !allowAfterDispose)) return true;
        const tasks = [];
        const resetIdBase = `${writeId}-c`;
        for (let k = 1; k < nextRev; k += 1) {
          const sr = readStorageChecked(egressLogKey(k), null);
          if (sr.ok && (sr.value === null || sr.value === undefined)) continue;
          const sRec = sr.ok ? normThoughtEgress(sr.value) : null;
          if (!sr.ok || !sRec || sRec.rev !== k) {
            const wid = `${resetIdBase}-${k}`.slice(0, 64);
            recordOwnEgressWriteId(wid);
            const cw = safeSet(egressLogKey(k), { ...fullPayload, rev: k, writeId: wid });
            if (cw && cw.promise) tasks.push(cw.promise.then(() => true, () => true));
          }
        }
        return tasks.length ? Promise.all(tasks).then(() => true) : true;
      };
      const afterPrimaryHint = (pOk) => {
        void pOk;
        const newerAfter = findNewerEgress(nextRev);
        if (newerAfter) {
          const rw = safeSet(STORAGE_KEYS.thoughtTransEgress, toStoredEgress(newerAfter));
          if (!disposed) syncStateFromEgressRec(newerAfter);
          if (rw && rw.promise) return rw.promise.then(() => false, () => false);
          return false;
        }
        if (lastCommittedEgress.rev > nextRev) {
          const rw = safeSet(STORAGE_KEYS.thoughtTransEgress, toStoredEgress(lastCommittedEgress));
          if (rw && rw.promise) return rw.promise.then(() => false, () => false);
          return false;
        }
        const pRead = readStorageChecked(STORAGE_KEYS.thoughtTransEgress, null);
        const pRec = pRead.ok && pRead.value !== null && pRead.value !== undefined ? normThoughtEgress(pRead.value) : null;
        if (pRec && pRec.rev === nextRev && pRec.writeId !== writeId) {
          if (disposed) return false;
          syncStateFromEgressRec(pRec);
          return false;
        }
        if (disposed && !allowAfterDispose) return false;
        if (isEnableTransition && !forcePersist && (seq !== egressWriteSeq || isConfigImportLocked())) {
          const cancelRev = nextRev + 1;
          const cancelId = `${writeId}-x`.slice(0, 64);
          recordOwnEgressWriteId(cancelId);
          const cancelRec = {
            v: 2,
            provider: lastCommittedEgress.provider,
            endpoint: lastCommittedEgress.endpoint,
            enabled: false,
            approved: false,
            tx: "committed",
            rev: cancelRev,
            ts: Date.now(),
            writeId: cancelId,
          };
          lastCommittedEgress = {
            provider: cancelRec.provider,
            endpoint: cancelRec.endpoint,
            enabled: false,
            rev: cancelRev,
            ts: cancelRec.ts,
            writeId: cancelId,
          };
          const clw = safeSet(egressLogKey(cancelRev), cancelRec);
          const writeCancelHead = () => {
            const nw = findNewerEgress(cancelRev);
            if (nw) return false;
            const ch = safeSet(STORAGE_KEYS.thoughtTransEgress, cancelRec);
            if (ch && ch.promise) return ch.promise.then(() => false, () => false);
            return false;
          };
          if (clw && clw.promise) return clw.promise.then(writeCancelHead, () => false);
          return writeCancelHead();
        }
        const rc = repairCorruptHistory();
        if (rc && typeof rc.then === "function") return rc.then(() => true);
        return true;
      };
      const afterLogWrite = (lOk) => {
        if (!lOk) return false;
        const newer = findNewerEgress(nextRev);
        if (newer) {
          if (!disposed) syncStateFromEgressRec(newer);
          return false;
        }
        if (lastCommittedEgress.rev > nextRev) {
          return false;
        }
        const pRead = readStorageChecked(STORAGE_KEYS.thoughtTransEgress, null);
        const pRec = pRead.ok && pRead.value !== null && pRead.value !== undefined ? normThoughtEgress(pRead.value) : null;
        if (pRec && pRec.rev === nextRev && pRec.writeId !== writeId) {
          const rw = safeSet(logKey, toStoredEgress(pRec));
          if (!disposed) syncStateFromEgressRec(pRec);
          if (rw && rw.promise) return rw.promise.then(() => false, () => false);
          return false;
        }
        if (disposed && !allowAfterDispose) return false;
        if (isEnableTransition && !forcePersist && (seq !== egressWriteSeq || isConfigImportLocked())) {
          const revId = `${writeId}-r`.slice(0, 64);
          recordOwnEgressWriteId(revId);
          const revertPayload = toStoredEgress({
            provider: lastCommittedEgress.provider,
            endpoint: lastCommittedEgress.endpoint,
            enabled: false,
            rev: nextRev,
            ts: Date.now(),
            writeId: revId,
          });
          const lw = safeSet(logKey, revertPayload);
          const writeRevertHead = () => {
            const pNow = readStorageChecked(STORAGE_KEYS.thoughtTransEgress, null);
            const pNowRec = pNow.ok && pNow.value !== null && pNow.value !== undefined ? normThoughtEgress(pNow.value) : null;
            if ((pNowRec && pNowRec.rev > nextRev) || lastCommittedEgress.rev > nextRev) return false;
            const hr = safeSet(STORAGE_KEYS.thoughtTransEgress, revertPayload);
            if (hr && hr.promise) return hr.promise.then(() => false, () => false);
            return false;
          };
          if (lw && lw.promise) return lw.promise.then(writeRevertHead, () => false);
          return writeRevertHead();
        }
        lastCommittedEgress = {
          provider: fullPayload.provider,
          endpoint: fullPayload.endpoint,
          enabled: fullPayload.enabled,
          rev: nextRev,
          ts: fullPayload.ts,
          writeId,
        };
        const hw = safeSet(STORAGE_KEYS.thoughtTransEgress, fullPayload);
        if (!hw.ok) return afterPrimaryHint(false);
        if (hw.promise) return hw.promise.then((ok) => afterPrimaryHint(Boolean(ok)), () => afterPrimaryHint(false));
        return afterPrimaryHint(true);
      };
      // Step 1: append-only monotonic log key is the single atomic commit point.
      recordOwnEgressWriteId(writeId);
      const w = safeSet(logKey, fullPayload);
      if (!w.ok) {
        finishInFlight();
        return { ok: false, skipped: false, promise: null, seq };
      }
      if (w.promise) {
        const p = w.promise.then(afterLogWrite, () => false).finally(finishInFlight);
        return { ok: true, skipped: false, promise: p, seq };
      }
      const syncOut = afterLogWrite(true);
      if (syncOut && typeof syncOut.then === "function") {
        const p = syncOut.finally(finishInFlight);
        return { ok: true, skipped: false, promise: p, seq };
      }
      finishInFlight();
      return { ok: Boolean(syncOut), skipped: false, promise: null, seq };
    };
    if (egressWriteQueue === null) {
      const outcome = runSingle();
      if (outcome.promise) {
        const tail = outcome.promise.finally(() => {
          if (egressWriteQueue === tail) egressWriteQueue = null;
        });
        egressWriteQueue = tail;
        return { ok: true, pending: true, promise: tail, seq };
      }
      return { ok: outcome.ok, pending: false, promise: null, seq };
    }
    const prevQ = egressWriteQueue;
    const tail = prevQ
      .catch(() => {})
      .then(() => {
        const outcome = runSingle();
        return outcome.promise ? outcome.promise : outcome.ok;
      })
      .finally(() => {
        if (egressWriteQueue === tail) egressWriteQueue = null;
      });
    egressWriteQueue = tail;
    return { ok: true, pending: true, promise: tail, seq };
  };
  const persistModules = (nextMods, opts = {}) => {
    const seq = ++modulesWriteSeq;
    const payload = normModules(nextMods);
    const isDisable = !payload.thoughtTranslate;
    const forcePersist = Boolean(opts.forcePersist);
    let enableTracked = !isDisable;
    if (enableTracked) modulesPendingEnableCount += 1;
    const doneEnable = () => {
      if (enableTracked) {
        enableTracked = false;
        modulesPendingEnableCount = Math.max(0, modulesPendingEnableCount - 1);
      }
    };
    const runSingle = () => {
      if (!forcePersist && !isDisable && (disposed || seq !== modulesWriteSeq || isConfigImportLocked())) {
        doneEnable();
        return { ok: false, skipped: true, promise: null, writeSeq: 0 };
      }
      modulesInFlight += 1;
      const w = safeSet(STORAGE_KEYS.modules, payload);
      if (!w.ok) {
        modulesInFlight = Math.max(0, modulesInFlight - 1);
        if (isDisable) thoughtTranslatePersistedOff = false;
        else doneEnable();
        return { ok: false, skipped: false, promise: null, writeSeq: w.writeSeq };
      }
      if (w.promise) {
        const p = w.promise
          .then((ok) => {
            if (isDisable) {
              if (ok && !state.modules.thoughtTranslate && seq === modulesWriteSeq) {
                thoughtTranslatePersistedOff = true;
              } else if (!ok) {
                thoughtTranslatePersistedOff = false;
              }
            } else if (ok) {
              thoughtTranslatePersistedOff = false;
            }
            return ok;
          })
          .finally(() => {
            modulesInFlight = Math.max(0, modulesInFlight - 1);
            doneEnable();
          });
        return { ok: true, skipped: false, promise: p, writeSeq: w.writeSeq };
      }
      modulesInFlight = Math.max(0, modulesInFlight - 1);
      if (isDisable) {
        if (!state.modules.thoughtTranslate && seq === modulesWriteSeq) thoughtTranslatePersistedOff = true;
      } else {
        thoughtTranslatePersistedOff = false;
        doneEnable();
      }
      return { ok: true, skipped: false, promise: null, writeSeq: w.writeSeq };
    };
    if (modulesWriteQueue === null) {
      const outcome = runSingle();
      if (outcome.promise) {
        const tail = outcome.promise.finally(() => {
          if (modulesWriteQueue === tail) modulesWriteQueue = null;
        });
        modulesWriteQueue = tail;
        return { ok: true, pending: true, promise: tail, writeSeq: outcome.writeSeq, getWriteSeq: () => outcome.writeSeq };
      }
      return { ok: outcome.ok, pending: false, promise: null, writeSeq: outcome.writeSeq, getWriteSeq: () => outcome.writeSeq };
    }
    const prevQ = modulesWriteQueue;
    let actualWriteSeq = 0;
    const tail = prevQ
      .catch(() => {})
      .then(() => {
        const outcome = runSingle();
        actualWriteSeq = outcome.writeSeq;
        return outcome.promise ? outcome.promise : outcome.ok;
      })
      .finally(() => {
        if (modulesWriteQueue === tail) modulesWriteQueue = null;
      });
    modulesWriteQueue = tail;
    return { ok: true, pending: true, promise: tail, writeSeq: 0, getWriteSeq: () => actualWriteSeq };
  };

  {
    const savedModules = safeGet(STORAGE_KEYS.modules, null);
    if (!safeGet("turnbarDefaultOffV091", false)) {
      safeSet("turnbarDefaultOffV091", true);
      if (savedModules && typeof savedModules === "object" && savedModules.turnbar === true) {
        state.modules.turnbar = false;
        persistModules(state.modules);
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
        if (modChanged) persistModules(state.modules);
      }
    }
  }

  let toastTimer = 0;
  let toastStartedAt = 0;
  let toastRemainingMs = 0;
  let toastPaused = false;
  let wallpaperLocalFallback = false;
  let composerBgLocalFallback = false;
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
  const bgRunningByThread = Object.create(null);
  const bgJustFinishedAtByThread = Object.create(null);
  // disposed hoisted above persistModules
  const sendRef = { current: null };
  const threadsRef = { current: [] };
  const providersRef = { current: [] };
  const projectsRef = { current: [] };
  const normEnvId = (v) => String(v || "").trim() || "local";
  let primaryHostEnvId = "";
  let serverLocalEnvId = "";
  let localEnvRetryTimer = 0;
  let localEnvInFlight = false;
  let localEnvPromise = null;
  let localEnvAttempts = 0;
  let lastLocalEnvAttemptAt = 0;
  const LOCAL_ENV_RETRY_DELAYS = [1200, 2500, 5000, 8000, 12000, 15000];
  const syncLocalEnvironmentId = () => {
    const next = serverLocalEnvId || primaryHostEnvId || "";
    if (next !== state.localEnvironmentId) {
      state.localEnvironmentId = next;
      emit();
    }
  };
  const ensureLocalEnvId = (fromObserve = false) => {
    if (disposed || serverLocalEnvId || localEnvInFlight || typeof host.server?.call !== "function") return;
    if (fromObserve && Date.now() - lastLocalEnvAttemptAt < 5000) return;
    localEnvInFlight = true;
    lastLocalEnvAttemptAt = Date.now();
    const scheduleRetry = () => {
      if (disposed || serverLocalEnvId || localEnvAttempts >= LOCAL_ENV_RETRY_DELAYS.length) return;
      if (typeof window === "undefined" || typeof window.setTimeout !== "function") return;
      if (localEnvRetryTimer) return;
      const delay = LOCAL_ENV_RETRY_DELAYS[Math.min(localEnvAttempts, LOCAL_ENV_RETRY_DELAYS.length - 1)];
      localEnvAttempts += 1;
      localEnvRetryTimer = window.setTimeout(() => {
        localEnvRetryTimer = 0;
        ensureLocalEnvId(false);
      }, delay);
    };
    let req;
    try {
      req = Promise.resolve(host.server.call("local-env-id", {}));
    } catch {
      req = Promise.reject(new Error("local-env-id-sync-error"));
    }
    const p = req.then(
      (res) => {
        localEnvInFlight = false;
        if (disposed) return "";
        const lid = typeof res?.localEnvironmentId === "string" ? res.localEnvironmentId.trim().toLowerCase() : "";
        if (lid) {
          if (localEnvRetryTimer && typeof window !== "undefined" && typeof window.clearTimeout === "function") {
            window.clearTimeout(localEnvRetryTimer);
            localEnvRetryTimer = 0;
          }
          serverLocalEnvId = lid;
          syncLocalEnvironmentId();
          return lid;
        }
        scheduleRetry();
        return "";
      },
      () => {
        localEnvInFlight = false;
        scheduleRetry();
        return "";
      }
    );
    localEnvPromise = p;
    p.finally(() => {
      if (localEnvPromise === p) localEnvPromise = null;
    });
  };
  const awaitLocalEnvId = async (timeoutMs = 2500) => {
    if (state.localEnvironmentId) return state.localEnvironmentId;
    if (disposed || typeof host.server?.call !== "function") return "";
    if (!localEnvPromise) ensureLocalEnvId(false);
    const pending = localEnvPromise;
    if (!pending) return state.localEnvironmentId || "";
    let timer = 0;
    try {
      const cap =
        typeof window !== "undefined" && typeof window.setTimeout === "function"
          ? new Promise((resolve) => {
              timer = window.setTimeout(() => resolve(""), Math.max(200, Number(timeoutMs) || 2500));
            })
          : null;
      await (cap ? Promise.race([pending, cap]) : pending);
    } finally {
      if (timer && typeof window !== "undefined" && typeof window.clearTimeout === "function") {
        window.clearTimeout(timer);
      }
    }
    return state.localEnvironmentId || "";
  };
  const isLocalEnvId = (raw) => {
    const e = normEnvId(raw).toLowerCase();
    return e === "local" || Boolean(state.localEnvironmentId && e === state.localEnvironmentId);
  };
  const scopedThreadId = (envId, tid) => {
    const id = String(tid || "").trim();
    if (!id) return "";
    const e = normEnvId(envId);
    return e === "local" ? `local\0${id}` : `env\0${e}\0${id}`;
  };
  const lookupHandoffLink = (linksMap, envId, tid) => {
    if (!linksMap || typeof linksMap !== "object") return null;
    const id = String(tid || "").trim();
    if (!id) return null;
    const e = normEnvId(envId);
    const sk = scopedThreadId(e, id);
    if (sk && Object.hasOwn(linksMap, sk)) return linksMap[sk] || null;
    if (e === "local" && Object.hasOwn(linksMap, id)) return linksMap[id] || null;
    return null;
  };
  const makeEdgeKey = (envId, tid, tKey) => {
    const e = normEnvId(envId);
    const id = String(tid || "").trim();
    const k = String(tKey || "").trim() || "__global__";
    return id ? `${e}\0${id}\0${k}` : `${e}\0${k}`;
  };
  const lastObservedIdentityByKey = Object.create(null);
  const completedTurnsByThread = Object.create(null);
  const prismCreatedThreadIds = new Map();
  const getHandoffChildGuardParams = (edgeKey, tKey, tId, envId = "local") => {
    const e = normEnvId(envId);
    const sId = scopedThreadId(e, tId);
    const memAt = sId ? prismCreatedThreadIds.get(sId) : undefined;
    const link = lookupHandoffLink(state.handoffLinks, e, tId);
    const linkAt = link ? Number(link.at) : NaN;
    const createdAt = memAt !== undefined ? memAt : Number.isFinite(linkAt) && linkAt > 0 ? linkAt : undefined;
    if (createdAt === undefined) {
      return { isPrismHandoffChild: false };
    }
    const completedTurns = Number(state.telemetryByThread?.[tKey]?.completedTurns) || 0;
    const localDone = Number(completedTurnsByThread[edgeKey]) || 0;
    return {
      isPrismHandoffChild: true,
      handoffChildCreatedAt: createdAt,
      handoffChildRounds: Math.max(completedTurns, localDone),
    };
  };
  const unsupportedCompactByRoute = Object.create(null);
  const routeUnsupportedKey = (k, driver, model) =>
    `${k}||${String(driver || "").trim().toLowerCase()}||${String(model || "").trim().toLowerCase()}`;
  const isRouteUnsupported = (k, driver = "", model = "") => {
    if (!k) return false;
    const d = String(driver !== "" ? driver : state.active?.threadKey === k ? state.active?.driver : "").trim().toLowerCase();
    const m = String(model !== "" ? model : state.active?.threadKey === k ? state.active?.model : "").trim().toLowerCase();
    if (unsupportedCompactByRoute[routeUnsupportedKey(k, d, m)]) return true;
    if (d && m && !state.routeByThread?.[k]?.switched && unsupportedCompactByRoute[routeUnsupportedKey(k, d, "")]) return true;
    return false;
  };
  const syncRouteUnsupportedState = (k, driver = "", model = "") => {
    if (!k) return;
    const nextVal = isRouteUnsupported(k, driver, model);
    const curVal = Boolean(state.unsupportedCompactByThread?.[k]);
    if (nextVal !== curVal) {
      const nextMap = { ...(state.unsupportedCompactByThread || {}) };
      if (nextVal) nextMap[k] = true;
      else delete nextMap[k];
      state.unsupportedCompactByThread = nextMap;
      emit();
    }
  };
  const setUnsupportedCompact = (k, driver = "", model = "") => {
    if (!k) return;
    const d = String(driver !== "" ? driver : state.active?.threadKey === k ? state.active?.driver : "").trim().toLowerCase();
    const m = String(model !== "" ? model : state.active?.threadKey === k ? state.active?.model : "").trim().toLowerCase();
    unsupportedCompactByRoute[routeUnsupportedKey(k, d, m)] = true;
    if (state.active?.threadKey === k) {
      syncRouteUnsupportedState(k, state.active?.driver || "", state.active?.model || "");
    }
  };
  const findMatchingThread = (list, tid, envId) => {
    if (!tid || !Array.isArray(list)) return null;
    const targetEnv = normEnvId(envId);
    return list.find((t) => t && t.threadId === tid && normEnvId(t.environmentId) === targetEnv) || null;
  };
  const authWsByThread = Object.create(null);
  const proactivePmemFetchedByThread = Object.create(null);
  const distilledTurnKeyByThread = Object.create(null);
  const pmemReqSeqByKey = Object.create(null);
  let ccrFilterReqSeq = 0;
  const turnGenerationByThread = Object.create(null);
  const turnStartedAtByThread = Object.create(null);
  const turnStartOrdinalByThread = Object.create(null);
  const turnBaselineOrdinalByThread = Object.create(null);
  const expectedMinOrdinalByThread = Object.create(null);
  let lastChatProps = null;
  let observeActiveChatFn = null;
  const bumpTurnGen = (k) => {
    if (!k) return 0;
    turnGenerationByThread[k] = (turnGenerationByThread[k] || 0) + 1;
    return turnGenerationByThread[k];
  };
  const isNonUnsupportedErr = (err) => {
    if (!err) return false;
    if (typeof t3pIsCompactUnsupportedError === "function" && t3pIsCompactUnsupportedError(err)) return false;
    return true;
  };
  const isTruthyNeedValue = (v) => {
    if (!v) return false;
    if (v === true) return true;
    if (typeof v === "number") return Number.isFinite(v) && v > 0;
    if (typeof v === "string") {
      const t = v.trim();
      return t !== "" && !/^(?:none|false|0|null|undefined|no)$/i.test(t);
    }
    if (Array.isArray(v)) return v.some(isTruthyNeedValue);
    if (typeof v === "object") return Object.values(v).some(isTruthyNeedValue);
    return false;
  };
  const hasPendingNeed = (o) =>
    Boolean(
      o &&
        (isTruthyNeedValue(o.awaiting) ||
          isTruthyNeedValue(o.needs) ||
          isTruthyNeedValue(o.hasPendingUserInput) ||
          isTruthyNeedValue(o.pendingUserInput) ||
          (Number(o.pendingRequestCount) || 0) > 0 ||
          (Number(o.pendingApprovalCount) || 0) > 0 ||
          isTruthyNeedValue(o.needsApproval) ||
          isTruthyNeedValue(o.needsInput) ||
          isTruthyNeedValue(o.pendingApproval) ||
          isTruthyNeedValue(o.hasPendingApproval))
    );
  const BUSY_STATUS_RE = /^(?:working|running|streaming|in[_-]?progress|starting|preparing|queued|pending|waiting|awaiting(?:[_-][a-z0-9]+)?|thinking|generating|initializing|connecting|resuming|compacting|busy)$/i;
  const FAILED_STATUS_RE = /^(?:failed|error|errored|cancelled|canceled|interrupted|aborted|stopped|timed[_-]?out|timeout|rejected)$/i;
  const hasActiveSubagent = (subs) =>
    Array.isArray(subs) &&
    subs.some(
      (s) =>
        s &&
        (BUSY_STATUS_RE.test(String(s.status || "").trim()) ||
          (Array.isArray(s.workflow?.agents) &&
            s.workflow.agents.some((a) => a && BUSY_STATUS_RE.test(String(a.status || "").trim()))))
    );
  const getThreadStateFlags = (t, activeObj = null) => {
    const stRun = String(t?.runStatus || "").trim();
    const st = String(t?.status || "").trim();
    const actRunSt = String(activeObj?.runStatus || "").trim();
    const tLastRunSt = String(t?.lastRunStatus || "").trim();
    const busy = Boolean(
      activeObj?.working ||
        t?.working ||
        t?.running ||
        hasPendingNeed(activeObj) ||
        hasPendingNeed(t) ||
        BUSY_STATUS_RE.test(stRun) ||
        BUSY_STATUS_RE.test(st) ||
        BUSY_STATUS_RE.test(actRunSt) ||
        hasActiveSubagent(activeObj?.subagents)
    );
    const hasUnsupOnErr = Boolean(
      t?.error && typeof t3pIsCompactUnsupportedError === "function" && t3pIsCompactUnsupportedError(t.error)
    );
    const lastRunCompleted = tLastRunSt.toLowerCase() === "completed";
    const failed = Boolean(
      activeObj?.error ||
        FAILED_STATUS_RE.test(stRun) ||
        FAILED_STATUS_RE.test(st) ||
        FAILED_STATUS_RE.test(actRunSt) ||
        FAILED_STATUS_RE.test(tLastRunSt) ||
        isNonUnsupportedErr(t?.error) ||
        (!lastRunCompleted && !hasUnsupOnErr && isNonUnsupportedErr(t?.lastError))
    );
    return { busy, failed };
  };
  const resolveCanonicalModel = (activeObj, matchedThread) => {
    const actModel = String(activeObj?.model || "").trim();
    const threadModel = String(matchedThread?.model || "").trim();
    const conflict = Boolean(actModel && threadModel && actModel.toLowerCase() !== threadModel.toLowerCase());
    return { actModel, threadModel, effectiveModel: actModel || threadModel, conflict };
  };
  const resolveCanonicalDriver = (activeObj, matchedThread) => {
    const actDriver = String(activeObj?.driver || "").trim();
    const threadDriver = String(matchedThread?.driver || matchedThread?.defaultProvider || "").trim();
    const conflict = Boolean(actDriver && threadDriver && actDriver.toLowerCase() !== threadDriver.toLowerCase());
    return { actDriver, threadDriver, effectiveDriver: actDriver || threadDriver, conflict };
  };
  const resolveCanonicalProject = (activeObj, matchedThread) => {
    const actProj = String(activeObj?.projectId || "").trim();
    const threadProj = String(matchedThread?.projectId || "").trim();
    const conflict = Boolean(actProj && threadProj && actProj !== threadProj);
    return { actProj, threadProj, effectiveProjectId: actProj || threadProj, conflict };
  };
  const autoHandoffDoneByThread = Object.create(null);
  const precompactSavedAtByThread = Object.create(null);
  const precompactInFlightByThread = Object.create(null);
  const preDistillAtByThread = Object.create(null);
  const preDistillInFlightByThread = Object.create(null);
  const preDistillCapsuleByThread = Object.create(null);
  let lastComposerKeystrokeAt = 0;
  let autoHandoffDeferTimer = 0;
  let draftCarryTimer = 0;
  const xrayInFlight = Object.create(null);
  const lastXrayFetchAt = Object.create(null);
  const handoffReqIdByThread = Object.create(null);
  let handoffReqSeq = 0;
  let ccrStatsReqSeq = 0;
  let pmemReqSeq = 0;
  const pendingTurnEndAutoEvalByThread = Object.create(null);
  const compactInFlight = Object.create(null);
  const compactReqIdByThread = Object.create(null);
  const completedCompactReqs = new Set();
  let compactReqSeq = 0;
  const compactSendTimers = new Set();
  const storageUnsubs = [];
  const turnHadCompactionByThread = Object.create(null);
  const turnSettledAtByThread = Object.create(null);
  const prevUsedTokensByThread = Object.create(null);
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
    const reqEnvId = normEnvId(opts.environmentId || (state.active?.threadKey === threadKey ? state.active?.environmentId : ""));
    if (telemetryInFlightByThread[threadKey]) {
      if (force || retryIfStale) {
        pendingTelemetryRefreshByThread[threadKey] = {
          threadId,
          environmentId: reqEnvId,
          retryIfStale: retryIfStale || Boolean(pendingTelemetryRefreshByThread[threadKey]?.retryIfStale),
          force: true,
        };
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
            fetchThreadTelemetry(threadKey, threadId, { retryIfStale, force: true, retryAttempt, environmentId: reqEnvId });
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
            fetchThreadTelemetry(threadKey, queued.threadId, { retryIfStale: queued.retryIfStale, force: true, retryAttempt: 0, environmentId: queued.environmentId || reqEnvId });
          }
        }, 60);
      }
      return true;
    };
    Promise.resolve()
      .then(() => host.server.call("thread-telemetry", { threadId, environmentId: reqEnvId, force }))
      .then((res) => {
        delete telemetryInFlightByThread[threadKey];
        if (disposed || !res || !res.ok) {
          if (reqTurnSeq > 0 && pendingTurnEndAutoEvalByThread[threadKey]?.turnSeq === reqTurnSeq) {
            delete pendingTurnEndAutoEvalByThread[threadKey];
          }
          if (reqTurnSeq > 0 && staleTelemetrySeqByThread[threadKey] === reqTurnSeq && !pendingTelemetryRefreshByThread[threadKey]) {
            delete staleTelemetrySeqByThread[threadKey];
          }
          drainQueued();
          return;
        }
        const summary = res.summary || null;
        const telEdgeKey = makeEdgeKey(reqEnvId, threadId, threadKey);
        if (summary && Number.isFinite(Number(summary.latestOrdinal)) && Number(summary.latestOrdinal) > 0) {
          expectedMinOrdinalByThread[telEdgeKey] = Math.max(expectedMinOrdinalByThread[telEdgeKey] || 0, Number(summary.latestOrdinal));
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
        const pendEval = pendingTurnEndAutoEvalByThread[threadKey];
        const pendPrevOrdinal = pendEval && Number.isFinite(pendEval.prevOrdinal) ? pendEval.prevOrdinal : prevOrdinal;
        const pendMinOrdinal = pendEval && Number.isFinite(pendEval.minOrdinal) ? pendEval.minOrdinal : 1;
        let pendCompletedAt = null;
        if (summary && summary.latestCompletedAtMs !== undefined) {
          const numMs = Number(summary.latestCompletedAtMs);
          pendCompletedAt = summary.latestCompletedAtMs !== null && Number.isFinite(numMs) && numMs > 0 ? numMs : null;
        } else if (Array.isArray(res.turns) && res.turns.length > 0) {
          const bestTurn = res.turns.reduce((b, t) => (!b || (Number(t?.ordinal) || 0) > (Number(b?.ordinal) || 0) ? t : b), null);
          const numMs = Number(bestTurn?.completedAtMs);
          pendCompletedAt = bestTurn?.completedAtMs !== null && bestTurn?.completedAtMs !== undefined && Number.isFinite(numMs) && numMs > 0 ? numMs : null;
        }
        const pendCompletedOk =
          !pendEval ||
          pendEval.turnStartedAt <= 0 ||
          (pendCompletedAt !== null && pendCompletedAt >= pendEval.turnStartedAt);
        const pendFreshTurn = Boolean(
          summary &&
          summary.latestOrdinal > pendPrevOrdinal &&
          summary.latestOrdinal >= pendMinOrdinal &&
          pendCompletedOk
        );
        const clearStaleSeqIfDone = Boolean(
          force &&
          reqTurnSeq > 0 &&
          staleTelemetrySeqByThread[threadKey] === reqTurnSeq &&
          !pendingTelemetryRefreshByThread[threadKey] &&
          ((pendEval ? pendFreshTurn : (!res.stale && summary && summary.latestOrdinal > prevOrdinal)) ||
            (retryIfStale && retryAttempt >= 2 && !res.stale && state.active?.threadKey === threadKey))
        );
        if (clearStaleSeqIfDone) {
          delete staleTelemetrySeqByThread[threadKey];
        }
        const curThreadsList = Array.isArray(threadsRef.current) ? threadsRef.current : [];
        const curEnvId = normEnvId(state.active?.environmentId);
        const curMatchedThread = findMatchingThread(curThreadsList, threadId, curEnvId);
        const curThreadFlags = getThreadStateFlags(curMatchedThread, state.active);
        const curModelInfo = resolveCanonicalModel(state.active, curMatchedThread);
        const curDriverInfo = resolveCanonicalDriver(state.active, curMatchedThread);
        const curProjInfo = resolveCanonicalProject(state.active, curMatchedThread);
        const pendRouteMismatch = Boolean(
          pendEval &&
          (curModelInfo.conflict ||
            curDriverInfo.conflict ||
            curProjInfo.conflict ||
            curEnvId !== normEnvId(pendEval.environmentId) ||
            curProjInfo.effectiveProjectId !== String(pendEval.projectId || "").trim() ||
            curDriverInfo.effectiveDriver.toLowerCase() !== String(pendEval.driver || "").trim().toLowerCase() ||
            curModelInfo.effectiveModel.toLowerCase() !== String(pendEval.model || "").trim().toLowerCase())
        );
        const pendEdgeKey = pendEval ? pendEval.edgeKey || makeEdgeKey(pendEval.environmentId, pendEval.threadId, threadKey) : telEdgeKey;
        const pendGenMismatch = Boolean(pendEval && (pendEval.turnGen || 0) !== (turnGenerationByThread[pendEdgeKey] || 0));
        const pendInvalidState = Boolean(
          state.active?.compacting ||
          curThreadFlags.busy ||
          curThreadFlags.failed ||
          pendRouteMismatch ||
          pendGenMismatch
        );
        if (pendEval && (pendEval.threadId !== threadId || reqTurnSeq > (pendEval.turnSeq || 0) || pendInvalidState)) {
          delete pendingTurnEndAutoEvalByThread[threadKey];
        } else if (
          pendEval &&
          force &&
          !res.stale &&
          pendEval.threadId === threadId &&
          reqTurnSeq === (pendEval.turnSeq || 0) &&
          !pendFreshTurn
        ) {
          if (!retryIfStale || retryAttempt >= 2) {
            delete pendingTurnEndAutoEvalByThread[threadKey];
          }
        } else if (
          pendEval &&
          force &&
          !res.stale &&
          pendFreshTurn &&
          pendEval.threadId === threadId &&
          reqTurnSeq === (pendEval.turnSeq || 0) &&
          state.active?.threadKey === threadKey &&
          state.active?.threadId === threadId &&
          state.autoCompact &&
          typeof t3pShouldAutoCompact === "function"
        ) {
          delete pendingTurnEndAutoEvalByThread[threadKey];
          const postMetrics = t3pComputeContextMetrics(state.active?.context || null, state.historyByThread[threadKey] || [], "", {
            model: pendEval.model || pendEval.driver,
            guardThreshold: state.guardThreshold,
            telemetry: summary,
          });
          const postStrat =
            typeof t3pResolveCompactionStrategy === "function"
              ? t3pResolveCompactionStrategy({
                  driver: pendEval.driver,
                  model: pendEval.model,
                  compactionCount: summary?.compactionCount || 0,
                  unsupported: isRouteUnsupported(threadKey, pendEval.driver, pendEval.model),
                })
              : { track: "native-compact" };
          const postChk = t3pShouldAutoCompact({
            enabled: state.autoCompact,
            track: postStrat.track,
            shouldGuard: postMetrics.autoCompactReached,
            cacheBreakOpportunistic: state.cacheBreakOpportunistic === true,
            hasRecentCacheBreak: Boolean(state.speedStats?.latestBreak && Date.now() - (state.speedStats.latestBreak.at || 0) <= 180000),
            pct: postMetrics.pct,
            pctRounded: postMetrics.pctRounded,
            compacting: Boolean(state.active?.compacting),
            working: curThreadFlags.busy,
            justFinishedTurn: true,
            hasThreadId: Boolean(threadId),
            hasModel: Boolean(pendEval.model),
            hasProjectId: Boolean(pendEval.projectId),
            ...getHandoffChildGuardParams(pendEval.edgeKey, threadKey, threadId, pendEval.environmentId || reqEnvId),
            alreadyHandedOff: Boolean(autoHandoffDoneByThread[threadKey]),
            unsupported: isRouteUnsupported(threadKey, pendEval.driver, pendEval.model),
            usedTokens: postMetrics.usedTokens || 0,
            maxTokens: postMetrics.maxTokens || 0,
            nowMs: Date.now(),
            lastCompactAt: postStrat.track === "host-precompute" ? precompactSavedAtByThread[threadKey] || 0 : lastCompactAtByThread[threadKey] || 0,
            blockedAtTokens: autoCompactBlockedTokens[threadKey] || 0,
          });
          if (postChk.allow) {
            void triggerCompact({ source: "auto", triggerReason: postChk.reason }).catch(() => {});
          } else if (postChk.precompactOnly && threadId) {
            runAutoPrecompactSnap(threadKey, threadId, postMetrics.usedTokens || 0, pendEval.environmentId || reqEnvId);
          } else if (postChk.reason === "below-threshold") {
            maybeRunLevel1PreDistill(threadKey, threadId, postMetrics, pendEval.driver, pendEval.model, pendEval.environmentId || reqEnvId);
          }
        }
        if (drainQueued()) return;
        const needRetryStale = pendEval ? !pendFreshTurn : Boolean(summary && summary.latestOrdinal <= prevOrdinal);
        if (
          retryIfStale &&
          retryAttempt < 2 &&
          summary &&
          needRetryStale &&
          state.active?.threadKey === threadKey
        ) {
          const delayMs = retryAttempt === 0 ? 750 : 1500;
          if (telemetryRetryTimer) window.clearTimeout(telemetryRetryTimer);
          telemetryRetryTimer = window.setTimeout(() => {
            telemetryRetryTimer = 0;
            if (!disposed && state.active?.threadKey === threadKey) {
              fetchThreadTelemetry(threadKey, threadId, { retryIfStale: true, force: true, retryAttempt: retryAttempt + 1, environmentId: reqEnvId });
            }
          }, delayMs);
        }
      })
      .catch(() => {
        delete telemetryInFlightByThread[threadKey];
        if (reqTurnSeq > 0 && pendingTurnEndAutoEvalByThread[threadKey]?.turnSeq === reqTurnSeq) {
          delete pendingTurnEndAutoEvalByThread[threadKey];
        }
        if (reqTurnSeq > 0 && staleTelemetrySeqByThread[threadKey] === reqTurnSeq && !pendingTelemetryRefreshByThread[threadKey]) {
          delete staleTelemetrySeqByThread[threadKey];
        }
        drainQueued();
      });
  };

  const emit = (channel = "*") => {
    if (disposed) return;
    for (const entry of listeners) {
      if (channel === "*" || entry.channels === null || entry.channels.has(channel)) {
        try { entry.fn(); } catch {}
      }
    }
  };

  const subscribe = (fn, channels = null) => {
    const entry = {
      fn,
      channels: Array.isArray(channels) && channels.length > 0 && !channels.includes("*") ? new Set(channels) : null,
    };
    listeners.add(entry);
    return () => listeners.delete(entry);
  };

  const useStore = (channels = null) => {
    const [, tick] = React.useState(0);
    const key = Array.isArray(channels) ? channels.join(",") : "*";
    React.useEffect(() => subscribe(() => tick((n) => n + 1), channels), [key]);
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
    toastPaused = false;
  };

  const armToastTimer = (id, ms) => {
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
    toastStartedAt = Date.now();
    toastRemainingMs = Math.max(800, Number(ms) || 4200);
    toastPaused = false;
    toastTimer = window.setTimeout(() => {
      if (state.toast && state.toast.id === id) {
        state.toast = null;
        emit();
      }
      toastTimer = 0;
      toastRemainingMs = 0;
    }, toastRemainingMs);
  };

  const pauseToast = () => {
    if (!state.toast || toastPaused) return;
    if (toastTimer) {
      window.clearTimeout(toastTimer);
      toastTimer = 0;
    }
    const elapsed = Math.max(0, Date.now() - toastStartedAt);
    toastRemainingMs = Math.max(800, toastRemainingMs - elapsed);
    toastPaused = true;
  };

  const resumeToast = () => {
    if (!state.toast || !toastPaused) return;
    const id = state.toast.id;
    armToastTimer(id, toastRemainingMs || 1800);
  };

  const showToast = (text, opts) => {
    if (disposed) return;
    clearToastTimer();
    const id = Date.now() + Math.random();
    const actions =
      opts && Array.isArray(opts.actions)
        ? opts.actions
            .filter((a) => a && typeof a.onClick === "function" && a.label)
            .slice(0, 2)
            .map((a, idx) => ({
              id: String(a.id || `act-${idx}`),
              label: String(a.label),
              primary: Boolean(a.primary),
              dataAttr: typeof a.dataAttr === "string" ? a.dataAttr : "",
              onClick: a.onClick,
            }))
        : [];
    state.toast = {
      id,
      text: String(text || ""),
      undoModule: opts && opts.undoModule ? opts.undoModule : null,
      undoLabel: opts && opts.undoLabel ? opts.undoLabel : null,
      actions,
    };
    emit();
    const ms = opts && opts.durationMs ? opts.durationMs : 4200;
    armToastTimer(id, ms);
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
    const nextVal = String(text || "");
    const activeKey = state.active?.threadKey || "__global__";
    const activeModel = state.active?.model || state.active?.driver || "";
    const applyWrite = () => {
      try {
        if ((state.active?.threadKey || "__global__") !== activeKey) return;
        const ok =
          mode === "append"
            ? host.composer?.insert?.(nextVal) || false
            : host.composer?.setText?.(nextVal) || false;
        if (ok) {
          try {
            const curAfter = host.composer?.getText ? host.composer.getText() : null;
            if (typeof curAfter === "string") {
              lastDraftSeen = curAfter;
              lastDraftThreadKey = activeKey;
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
    if (mode !== "append" && typeof host.composer?.getText === "function") {
      let curBefore = "";
      try { curBefore = String(host.composer.getText() || ""); } catch { curBefore = ""; }
      if (curBefore.trim() && curBefore !== nextVal) {
        void Promise.resolve(saveDraftSnapshot(activeKey, curBefore, activeModel, "pre-restore")).then((savedOk) => {
          if (disposed || (state.active?.threadKey || "__global__") !== activeKey) return;
          if (!savedOk) {
            showToast(tr("无法备份当前草稿，已保留原文", "Failed to back up current draft — kept original"));
            return;
          }
          applyWrite();
        }).catch(() => {
          if (!disposed) showToast(tr("无法备份当前草稿，已保留原文", "Failed to back up current draft — kept original"));
        });
        return;
      }
    }
    applyWrite();
  };

  const saveCustomSnippets = (nextList) => {
    state.customSnippets = Array.isArray(nextList) ? nextList.slice(0, 50) : [];
    const wr = safeSet(STORAGE_KEYS.customSnippets, state.customSnippets);
    emit();
    return wr;
  };

  const setModule = (key, enabled, opts) => {
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_MODULES, key)) return;
    const nextVal = Boolean(enabled);
    if (key === "thoughtTranslate" && nextVal && isConfigImportLocked()) return;
    if (state.modules[key] === nextVal) return;
    if (key === "thoughtTranslate" && nextVal) {
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt) {
        failClosedCorruptEgress();
        return;
      }
      const targetProv = state.thoughtTransProvider;
      const targetEp = state.thoughtTransEndpoint;
      if (
        egressInFlight === 0 &&
        egressWriteQueue === null &&
        (thoughtAuthInFlight > 0 || thoughtAuthQueue !== null) &&
        (lastCommittedEgress.provider !== targetProv || lastCommittedEgress.endpoint !== targetEp)
      ) {
        return;
      }
      const wr = commitEgressAtomic(
        () => {
          if (state.thoughtTransProvider !== targetProv || state.thoughtTransEndpoint !== targetEp) return null;
          if (lastCommittedEgress.provider !== targetProv || lastCommittedEgress.endpoint !== targetEp) return null;
          return { provider: targetProv, endpoint: targetEp, enabled: true };
        },
        { isEnableTransition: true }
      );
      const reqSeq = wr.seq;
      const applyEnabled = (ok) => {
        if (!ok || disposed || reqSeq !== egressWriteSeq || isConfigImportLocked()) return;
        if (state.thoughtTransProvider !== targetProv || state.thoughtTransEndpoint !== targetEp) return;
        thoughtTranslatePersistedOff = false;
        state.modules = { ...state.modules, [key]: true };
        persistModules(state.modules);
        emit();
      };
      if (!wr.ok) return;
      if (wr.promise) {
        wr.promise.then(applyEnabled, () => {});
      } else {
        applyEnabled(true);
      }
      return;
    } else if (key === "thoughtTranslate" && !nextVal) {
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt) {
        failClosedCorruptEgress();
        return;
      }
      const wr = commitEgressAtomic(
        () => {
          const cur = readAuthoritativeEgress();
          const curRec = cur.ok && !cur.corrupt && cur.exists && cur.rec ? cur.rec : lastCommittedEgress;
          return {
            provider: curRec.provider,
            endpoint: curRec.endpoint,
            enabled: false,
          };
        },
        { forcePersist: true, allowAfterDispose: true }
      );
      const reqSeq = wr.seq;
      const applyDisabled = (ok) => {
        if (!ok) {
          if (!disposed && reqSeq === egressWriteSeq) {
            const diff =
              state.thoughtTransProvider !== lastCommittedEgress.provider ||
              state.thoughtTransEndpoint !== lastCommittedEgress.endpoint;
            state.thoughtTransProvider = lastCommittedEgress.provider;
            state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
            if (diff) emit();
          }
          return;
        }
        if (!disposed && reqSeq !== egressWriteSeq) return;
        egressDraftSeq += 1;
        const nextMods = { ...state.modules, [key]: false };
        if (!disposed) {
          state.modules = nextMods;
          state.thoughtTransProvider = lastCommittedEgress.provider;
          state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
        }
        persistModules(nextMods, { forcePersist: true });
        if (disposed) return;
        emit();
        if (!(opts && opts.silent)) {
          const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
          const label = tr("思考过程英译中", "Reasoning Translator");
          showToast(tr(`已关闭「${label}」`, `Disabled ${label}`), {
            undoModule: key,
            undoLabel: tr("撤销", "Undo"),
            durationMs: 6000,
          });
        }
      };
      if (!wr.ok) {
        applyDisabled(false);
        return;
      }
      if (wr.promise) {
        wr.promise.then(applyDisabled, () => applyDisabled(false));
      } else {
        applyDisabled(true);
      }
      return;
    }
    state.modules = { ...state.modules, [key]: nextVal };
    persistModules(state.modules);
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
        homeStudio: tr("空会话首页概览", "Home Studio"),
        middleScroll: tr("中键巡航滚屏", "Middle Autoscroll"),
        thoughtTranslate: tr("思考过程英译中", "Reasoning Translator"),
      };
      const label = labels[key] || key;
      showToast(tr(`已关闭「${label}」`, `Disabled ${label}`), {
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
      if (t.threadId) keys.add(`${normEnvId(t.environmentId)}:${t.threadId}`);
      if (
        state.active?.threadId &&
        t.threadId === state.active.threadId &&
        normEnvId(t.environmentId) === normEnvId(state.active.environmentId)
      ) {
        keys.add(state.active.threadKey || "__global__");
      }
      const tDriver = String(t.driver || t.defaultProvider || "").trim();
      const tModel = String(t.model || "").trim();
      for (const k of keys) {
        if (state.routeByThread?.[k]?.switched && !tModel) continue;
        if (!tDriver && !tModel && state.routeByThread?.[k]?.switched) continue;
        if (tDriver || tModel) {
          setUnsupportedCompact(k, tDriver, tModel);
          const sameActiveRoute =
            state.active?.threadKey === k &&
            (!tDriver || String(state.active?.driver || "").trim().toLowerCase() === tDriver.toLowerCase()) &&
            (!tModel || String(state.active?.model || "").trim().toLowerCase() === tModel.toLowerCase());
          if (state.active?.threadKey !== k || sameActiveRoute) {
            clearAutoCompactEntry(k);
          }
        }
      }
    }
  };

  const fetchContextXRay = async (threadKey, threadId, force = false, environmentId = "") => {
    if (disposed || !threadKey || !threadId || typeof host.server?.call !== "function") return null;
    const reqEnvId = normEnvId(environmentId || (state.active?.threadKey === threadKey ? state.active?.environmentId : ""));
    const scopeKey = `${reqEnvId}::${threadKey}`;
    if (xrayInFlight[scopeKey]) return null;
    const nowMs = Date.now();
    const gap = force ? TELEMETRY_FORCE_COOLDOWN_MS : TELEMETRY_COOLDOWN_MS;
    if (lastXrayFetchAt[scopeKey] && nowMs - lastXrayFetchAt[scopeKey] < gap) {
      const cached = state.xrayByThread[threadKey];
      return cached && (!cached.environmentId || cached.environmentId === reqEnvId) ? cached : null;
    }
    xrayInFlight[scopeKey] = true;
    lastXrayFetchAt[scopeKey] = nowMs;
    try {
      const res = await host.server.call("context-xray", { threadId, environmentId: reqEnvId, force: Boolean(force) });
      if (!disposed && res && res.ok && res.xray) {
        const cleanMeta = res.threadMeta && typeof res.threadMeta === "object" ? res.threadMeta : null;
        const enriched = {
          ...res.xray,
          environmentId: reqEnvId,
          ...(cleanMeta ? { threadMeta: cleanMeta } : {}),
        };
        const curActiveEnv = normEnvId(state.active?.environmentId);
        if (state.active?.threadKey !== threadKey || curActiveEnv === reqEnvId) {
          state.xrayByThread = { ...state.xrayByThread, [threadKey]: enriched };
        }
        if (Number.isFinite(res.compactionCount) || res.estimatedUsedTokens > 0) {
          const prevTel = state.telemetryByThread[threadKey] || {};
          state.telemetryByThread = {
            ...state.telemetryByThread,
            [threadKey]: {
              ...prevTel,
              compactionCount: Math.max(Number(prevTel.compactionCount) || 0, Number(res.compactionCount) || 0),
              ...(prevTel.hasExactWindowUsage ? {} : { estimatedUsedTokens: res.estimatedUsedTokens || prevTel.estimatedUsedTokens || null }),
            },
          };
        }
        emit("telemetry");
        return enriched;
      }
      return null;
    } catch {
      return null;
    } finally {
      delete xrayInFlight[scopeKey];
    }
  };

  const fetchCheckpoints = async (threadKey, threadId, environmentId = "") => {
    if (disposed || !threadKey || !threadId || typeof host.server?.call !== "function") return [];
    const reqEnvId = normEnvId(environmentId || (state.active?.threadKey === threadKey ? state.active?.environmentId : ""));
    try {
      const res = await host.server.call("list-checkpoints", { threadId, environmentId: reqEnvId });
      if (!disposed && res && res.ok && Array.isArray(res.checkpoints)) {
        state.checkpointsByThread = { ...state.checkpointsByThread, [threadKey]: res.checkpoints };
        emit();
        return res.checkpoints;
      }
    } catch {}
    return [];
  };

  const deleteCheckpoint = async (threadKey, threadId, checkpointId, environmentId = "") => {
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    if (disposed || !threadKey || !threadId || !checkpointId || typeof host.server?.call !== "function") return false;
    const reqEnvId = normEnvId(environmentId || (state.active?.threadKey === threadKey ? state.active?.environmentId : ""));
    try {
      const res = await host.server.call("delete-checkpoint", { threadId, environmentId: reqEnvId, checkpointId });
      if (disposed) return false;
      if (res && Array.isArray(res.checkpoints)) {
        state.checkpointsByThread = { ...state.checkpointsByThread, [threadKey]: res.checkpoints };
        emit();
      }
      if (res && res.ok) return true;
      showToast(tr("删除检查点失败，请检查权限", "Could not delete checkpoint"));
      return false;
    } catch {
      if (!disposed) showToast(tr("删除检查点失败，请重试", "Could not delete checkpoint"));
      return false;
    }
  };

  const buildClientFallbackCapsule = (threadKey, reason = "snapshot", snapInfo = null) => {
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const isEn = lang === "en";
    const sameActive = state.active && (state.active.threadKey || "__global__") === threadKey;
    const threadId = snapInfo ? snapInfo.threadId || "" : sameActive ? state.active?.threadId || "" : "";
    const model = snapInfo ? snapInfo.model || "—" : sameActive ? state.active?.model || state.active?.driver || "—" : "—";
    const hist = state.historyByThread[threadKey] || [];
    const lastTok = hist.length
      ? Number(hist[hist.length - 1]?.tokens) || 0
      : snapInfo
      ? Number(snapInfo.usedTokens) || 0
      : sameActive
      ? Number(state.active?.context?.usedTokens) || 0
      : 0;
    const reqEnvId = snapInfo ? normEnvId(snapInfo.environmentId) : sameActive ? normEnvId(state.active?.environmentId) : "local";
    const readArgs =
      reqEnvId !== "local"
        ? `{ environmentId: ${JSON.stringify(reqEnvId)}, threadId: ${JSON.stringify(threadId)}, view: "activity", maxCharsPerItem: 4000 }`
        : `{ threadId: ${JSON.stringify(threadId)}, view: "activity", maxCharsPerItem: 4000 }`;
    // Security P0-1: NEVER include private unsent drafts in fallback capsules.
    const lines = isEn
      ? [
          `# Context Capsule (Fallback · ${model})`,
          `> Snapshot created locally (${new Date().toISOString()}, reason=${reason}). Verify files on disk before editing.`,
          "",
          `## 1. Source Thread`,
          `- threadId: \`${threadId || "unknown"}\``,
          `- environmentId: \`${reqEnvId}\``,
          `- model: \`${model}\`, tokens: ${lastTok}`,
          "",
          `## 2. Recovery`,
          threadId
            ? `- Inspect exact details via: \`t3_thread_read(${readArgs})\``
            : `- Resume from workspace files and latest git status.`,
        ]
      : [
          `# 上下文记忆胶囊（轻量回退 · ${model}）`,
          `> 本地快照（${new Date().toISOString()}，原因=${reason}）。修改代码前请先核对磁盘实盘。`,
          "",
          `## 1. 原会话信息`,
          `- threadId: \`${threadId || "unknown"}\``,
          `- environmentId: \`${reqEnvId}\``,
          `- 模型: \`${model}\`，估算已用: ${lastTok} tokens`,
          "",
          `## 2. 按需回查`,
          threadId
            ? `- 精确回查历史: \`t3_thread_read(${readArgs})\``
            : `- 请结合工作区文件与最新 git status 续做。`,
        ];
    const markdown = lines.join("\n");
    const est = Math.max(1, Math.ceil(markdown.length / 3.2));
    return {
      markdown,
      environmentId: reqEnvId,
      estimatedTokens: est,
      rawEstimatedTokens: Math.max(est, lastTok),
      savedTokens: Math.max(0, lastTok - est),
      compressionRatioPct: lastTok > est ? Math.min(99, Math.round(((lastTok - est) / lastTok) * 100)) : 0,
      sectionsCount: 2,
      omittedItemIds: [],
      filePaths: [],
      fallback: true,
      generatedAt: new Date().toISOString(),
    };
  };

  const buildThreadCapsule = async (threadKey, threadId, opts = {}) => {
    const lang = opts.lang || (typeof host.lang === "function" ? host.lang() : "zh");
    const saveCheckpoint = opts.saveCheckpoint !== false && opts.readOnly !== true;
    const readOnly = opts.readOnly === true;
    const reason = opts.reason || "snapshot";
    const sameActive = state.active && (state.active.threadKey || "__global__") === threadKey;
    const telForMax = state.telemetryByThread?.[threadKey] || null;
    const activeMaxTok = sameActive
      ? Number(state.active?.context?.maxTokens) ||
        Number(telForMax?.latestWindowMaxTokens) ||
        (typeof t3pInferModelMaxTokens === "function" ? t3pInferModelMaxTokens(state.active?.model || state.active?.driver || telForMax?.latestModel) : 0) ||
        0
      : Number(telForMax?.latestWindowMaxTokens) || 0;
    const maxBudgetChars =
      Number(opts.maxBudgetChars) ||
      (typeof t3pResolveCapsuleBudgetChars === "function" ? t3pResolveCapsuleBudgetChars(state.capsuleBudgetPreset, activeMaxTok) : 4800);
    const reqEnvId = normEnvId(opts.environmentId || (sameActive ? state.active?.environmentId : ""));
    if (opts.allowPreDistillReuse === true && threadId && !readOnly && preDistillCapsuleByThread[threadKey]) {
      const cached = preDistillCapsuleByThread[threadKey];
      const curTurnOrd = Number(telForMax?.latestOrdinal) || 0;
      const curEdgeKey = makeEdgeKey(reqEnvId, threadId, threadKey);
      const curTurnGen = turnGenerationByThread[curEdgeKey] || 0;
      if (
        cached.threadId === threadId &&
        normEnvId(cached.envId) === reqEnvId &&
        cached.turnOrd > 0 &&
        cached.turnOrd === curTurnOrd &&
        cached.turnGen === curTurnGen &&
        cached.lang === lang &&
        cached.maxBudgetChars === maxBudgetChars &&
        cached.smartDistill === (state.smartDistill === true) &&
        Date.now() - cached.at < 120000
      ) {
        if (!disposed) {
          state.capsuleByThread = { ...state.capsuleByThread, [threadKey]: cached.capsule };
          emit("memory");
        }
        return cached.capsule;
      }
    }
    const reqSnap = {
      threadId: threadId || (sameActive ? state.active?.threadId || "" : ""),
      environmentId: reqEnvId,
      model: sameActive ? state.active?.model || state.active?.driver || "—" : "—",
      usedTokens: sameActive ? Number(state.active?.context?.usedTokens) || 0 : 0,
    };
    if (threadId && typeof host.server?.call === "function") {
      let timer = 0;
      try {
        const timeout = new Promise((_, rej) => {
          timer = window.setTimeout(() => rej(new Error("capsule timeout")), 12000);
        });
        timeout.catch(() => {});
        const res = await Promise.race([
          host.server.call("build-capsule", {
            threadId,
            environmentId: reqEnvId,
            maxBudgetChars,
            lang,
            readOnly,
            saveCheckpoint,
            reason,
            smartDistill: state.smartDistill === true,
            driver: sameActive ? state.active?.driver || "" : "",
            model: sameActive ? state.active?.model || "" : "",
          }),
          timeout,
        ]);
        if (!disposed && res && res.ok && res.capsule) {
          const capWithMeta = {
            ...res.capsule,
            ...(typeof res.sourceCount === "number" ? { sourceCount: res.sourceCount } : {}),
            ...(saveCheckpoint ? { checkpointSaved: Boolean(res.checkpoint), checkpointError: res.checkpointError || null } : {}),
          };
          state.capsuleByThread = { ...state.capsuleByThread, [threadKey]: capWithMeta };
          if (res.xray) {
            state.xrayByThread = {
              ...state.xrayByThread,
              [threadKey]: {
                ...res.xray,
                environmentId: reqEnvId,
                ...(res.threadMeta ? { threadMeta: res.threadMeta } : {}),
              },
            };
          }
          if (!readOnly && res.memorySaved) {
            const turnOrd = Number(state.telemetryByThread?.[threadKey]?.latestOrdinal) || 0;
            distilledTurnKeyByThread[threadKey] = `${reqEnvId}:${threadId}:${turnOrd}`;
          }
          if (res.checkpoint) {
            const curList = Array.isArray(state.checkpointsByThread[threadKey]) ? state.checkpointsByThread[threadKey] : [];
            const nextList = [res.checkpoint, ...curList.filter((c) => c && c.id !== res.checkpoint.id)].slice(0, 5);
            state.checkpointsByThread = { ...state.checkpointsByThread, [threadKey]: nextList };
          }
          emit("memory");
          return capWithMeta;
        }
      } catch {
      } finally {
        if (timer) window.clearTimeout(timer);
      }
    }
    const fb = buildClientFallbackCapsule(threadKey, reason, reqSnap);
    if (!disposed) {
      state.capsuleByThread = { ...state.capsuleByThread, [threadKey]: fb };
      emit();
    }
    return fb;
  };

  const runAutoPrecompactSnap = (tKey, tId, usedTok, envId = "") => {
    if (disposed || !tKey || !tId || precompactInFlightByThread[tKey]) return;
    precompactInFlightByThread[tKey] = true;
    void buildThreadCapsule(tKey, tId, { saveCheckpoint: true, reason: "host-precompute-snap", environmentId: normEnvId(envId || (state.active?.threadKey === tKey ? state.active?.environmentId : "")) })
      .then((cap) => {
        if (disposed || !cap || cap.fallback || cap.checkpointError || !cap.checkpointSaved) return;
        precompactSavedAtByThread[tKey] = Date.now();
        if (usedTok > 0) autoCompactBlockedTokens[tKey] = usedTok;
      })
      .catch(() => {})
      .finally(() => {
        delete precompactInFlightByThread[tKey];
      });
  };

  const reinjectCheckpoint = async (markdown) => {
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const tr = makeTr(lang);
    const text = String(markdown || "").trim();
    if (!text) return false;
    const active = state.active;
    const threadKey = active?.threadKey || "__global__";
    const modelLabel = active?.model || active?.driver || "";
    try {
      if (typeof host.composer?.getText !== "function") {
        showToast(tr("无法读取输入框，已取消回灌", "Could not read composer — reinject cancelled"));
        return false;
      }
      const raw = host.composer.getText();
      if (typeof raw !== "string") {
        showToast(tr("无法读取输入框，已取消回灌", "Could not read composer — reinject cancelled"));
        return false;
      }
      const cur = raw;
      if (cur.trim()) {
        const backed = await saveDraftSnapshot(threadKey, cur, modelLabel, "reinject");
        if (!backed || disposed) {
          if (!disposed) showToast(tr("备份草稿失败，已取消回灌", "Draft backup failed — reinject cancelled"));
          return false;
        }
        if ((state.active?.threadKey || "__global__") !== threadKey) {
          showToast(tr("会话已切换，未写入输入框", "Thread switched — composer left intact"));
          return false;
        }
        if (typeof host.composer?.getText !== "function") {
          showToast(tr("草稿已变化或无法读取，已取消回灌", "Draft changed or unreadable — reinject cancelled"));
          return false;
        }
        const afterText = host.composer.getText();
        if (typeof afterText !== "string" || afterText !== cur) {
          showToast(tr("草稿已变化或无法读取，已取消回灌", "Draft changed or unreadable — reinject cancelled"));
          return false;
        }
        const ok = typeof host.composer?.insert === "function"
          ? host.composer.insert(`\n\n${text}`)
          : typeof host.composer?.setText === "function"
          ? host.composer.setText(`${cur}\n\n${text}`)
          : false;
        if (ok) {
          host.composer?.focus?.();
          showToast(tr("已备份草稿并回灌记忆胶囊", "Draft saved & capsule reinjected"));
          return true;
        }
      } else {
        if (disposed || (state.active?.threadKey || "__global__") !== threadKey) return false;
        const ok = typeof host.composer?.setText === "function" ? host.composer.setText(text) : false;
        if (ok) {
          host.composer?.focus?.();
          showToast(tr("已回灌记忆胶囊", "Capsule reinjected"));
          return true;
        }
      }
    } catch {}
    t3pCopyText(text, showToast, tr("已复制记忆胶囊，请粘贴", "Capsule copied — paste to reinject"), tr("回灌失败", "Reinject failed"));
    return false;
  };

  const getAvailableProviders = () => {
    if (Array.isArray(state.availableProviders) && state.availableProviders.length > 0) return state.availableProviders;
    if (Array.isArray(providersRef.current) && providersRef.current.length > 0) return providersRef.current;
    try {
      const list = typeof host.agent?.providers === "function" ? host.agent.providers() : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };

  const AUTO_FAIL_REASONS = new Set([
    "capsule-rpc-failed",
    "checkpoint-save-failed",
    "empty-context",
    "thread-config-changed",
    "no-matching-provider",
    "runtime-mode-blocked",
    "cannot-spawn",
    "cannot-send",
    "unsupported",
    "timeout",
    "error",
    "empty-capsule",
  ]);
  const setAutoStatus = (threadKey, ok, reason = "") => {
    if (!threadKey || disposed) return;
    if (ok) {
      if (state.lastAutoCompactStatusByThread && Object.hasOwn(state.lastAutoCompactStatusByThread, threadKey)) {
        const next = { ...state.lastAutoCompactStatusByThread };
        delete next[threadKey];
        state.lastAutoCompactStatusByThread = next;
        emit();
      }
      return;
    }
    if (!AUTO_FAIL_REASONS.has(reason)) return;
    state.lastAutoCompactStatusByThread = {
      ...state.lastAutoCompactStatusByThread,
      [threadKey]: { ok: false, reason, at: Date.now() },
    };
    emit();
  };

  const triggerHandoff = async (opts = {}) => {
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const tr = makeTr(lang);
    const source = opts.source || "manual";
    const isAuto = source === "auto";
    const active = state.active;
    const threadKey = active?.threadKey || "__global__";
    const threadId = active?.threadId || "";
    if (opts.expectedThreadKey && threadKey !== opts.expectedThreadKey) {
      return { ok: false, reason: "stale" };
    }
    if (opts.expectedThreadId && threadId !== opts.expectedThreadId) {
      return { ok: false, reason: "stale" };
    }
    if (opts.expectedEnvironmentId && normEnvId(active?.environmentId) !== normEnvId(opts.expectedEnvironmentId)) {
      return { ok: false, reason: "stale" };
    }
    if (
      compactInFlight[threadKey] ||
      Boolean(state.autoCompactByThread?.[threadKey]?.active) ||
      Boolean(active?.compacting) ||
      Boolean(state.handoffInFlight?.[threadKey])
    ) {
      if (!isAuto) showToast(tr("正在压缩或接力，请稍候", "Compaction or handoff already in progress"));
      return { ok: false, reason: "in-flight" };
    }
    if (!threadId) {
      if (!isAuto) showToast(tr("当前还没有对话内容，无需压缩", "No messages yet — nothing to compact"), { durationMs: 2200 });
      return { ok: false, reason: "empty-thread" };
    }
    const threads = Array.isArray(threadsRef.current) ? threadsRef.current : [];
    const origin = opts.originSnapshot && typeof opts.originSnapshot === "object" ? opts.originSnapshot : null;
    const initialEnvId = origin ? normEnvId(origin.environmentId) : normEnvId(active?.environmentId);
    const matchedThread = findMatchingThread(threads, threadId, initialEnvId);
    const initModInfo = resolveCanonicalModel(active, matchedThread);
    const initDriverInfo = resolveCanonicalDriver(active, matchedThread);
    const initProjInfo = resolveCanonicalProject(active, matchedThread);
    if (opts.expectedProjectId !== undefined && initProjInfo.effectiveProjectId !== String(opts.expectedProjectId || "").trim()) {
      return { ok: false, reason: "stale" };
    }
    const initialEdgeKey = origin?.edgeKey || makeEdgeKey(initialEnvId, threadId, threadKey);
    const initialInstanceId = origin ? String(origin.instanceId || "").trim() : String(matchedThread?.instanceId || matchedThread?.providerInstanceId || active?.providerInstanceId || "").trim();
    const initialDriver = origin ? String(origin.driver || "").trim().toLowerCase() : initDriverInfo.effectiveDriver.toLowerCase();
    const initialModel = origin ? String(origin.model || "").trim().toLowerCase() : initModInfo.effectiveModel.toLowerCase();
    const initialProjectId = origin ? String(origin.projectId || "").trim() : initProjInfo.effectiveProjectId;
    const initialRuntimeMode = origin ? String(origin.runtimeMode || "").trim().toLowerCase() : String(matchedThread?.runtimeMode || "").trim().toLowerCase();
    const initialTurnGen = origin && Number.isFinite(origin.turnGen) ? origin.turnGen : turnGenerationByThread[initialEdgeKey] || 0;
    const hadMatchedThread = origin ? Boolean(origin.hadMatchedThread) : Boolean(matchedThread);
    const modelLabel = origin ? origin.model || origin.driver || "" : initModInfo.effectiveModel || initDriverInfo.effectiveDriver || "";
    const checkOriginSnapshotMatch = (curAct, curList) => {
      const curEnvId = normEnvId(curAct?.environmentId);
      const curTh = findMatchingThread(curList, threadId, curEnvId);
      if (hadMatchedThread && curList.length > 0 && !curTh) return { ok: false, curTh, curModInfo: resolveCanonicalModel(curAct, curTh), curDriverInfo: resolveCanonicalDriver(curAct, curTh), curProjInfo: resolveCanonicalProject(curAct, curTh) };
      const curModInfo = resolveCanonicalModel(curAct, curTh);
      const curDriverInfo = resolveCanonicalDriver(curAct, curTh);
      const curProjInfo = resolveCanonicalProject(curAct, curTh);
      const curInstanceId = String(curTh?.instanceId || curTh?.providerInstanceId || curAct?.providerInstanceId || "").trim();
      const curRuntimeMode = String(curTh?.runtimeMode || "").trim().toLowerCase();
      const same =
        !curModInfo.conflict &&
        !curDriverInfo.conflict &&
        !curProjInfo.conflict &&
        curEnvId === initialEnvId &&
        curProjInfo.effectiveProjectId === initialProjectId &&
        curDriverInfo.effectiveDriver.toLowerCase() === initialDriver &&
        curModInfo.effectiveModel.toLowerCase() === initialModel &&
        curInstanceId === initialInstanceId &&
        curRuntimeMode === initialRuntimeMode &&
        (turnGenerationByThread[initialEdgeKey] || 0) === initialTurnGen;
      return { ok: same, curTh, curModInfo, curDriverInfo, curProjInfo };
    };
    const prevHist = state.historyByThread[threadKey];
    const baseTok =
      Number(active?.context?.usedTokens) ||
      Number(state.telemetryByThread?.[threadKey]?.estimatedUsedTokens) ||
      (Array.isArray(prevHist) && prevHist.length ? Number(prevHist[prevHist.length - 1]?.tokens) || 0 : 0);
    const maxTok =
      Number(active?.context?.maxTokens) ||
      (typeof t3pInferModelMaxTokens === "function" ? t3pInferModelMaxTokens(modelLabel) : null) ||
      200000;

    const isCacheBreakTrigger = opts.triggerReason === "cache-break-handoff" || opts.triggerReason === "cache-break-compact";
    // Centralized auto-handoff anti-loop guard reusing t3pShouldAutoCompact so 72% cache-break handoffs agree with trigger evaluation.
    const checkAutoGuards = () => {
      if (!isAuto && !origin) return null;
      const curAct = state.active;
      if ((curAct?.threadKey || "__global__") !== threadKey) return "thread-switched";
      const curList = Array.isArray(threadsRef.current) ? threadsRef.current : [];
      const snapChk = checkOriginSnapshotMatch(curAct, curList);
      if (!snapChk.ok) {
        if (snapChk.curModInfo.conflict) return "model-conflict";
        if (snapChk.curDriverInfo.conflict) return "driver-conflict";
        if (snapChk.curProjInfo.conflict) return "project-conflict";
        if ((turnGenerationByThread[initialEdgeKey] || 0) !== initialTurnGen) return "turn-advanced";
        if (snapChk.curModInfo.effectiveModel.toLowerCase() !== initialModel) return "model-changed";
        return "thread-config-changed";
      }
      if (!isAuto) return null;
      if (!isLocalEnvId(initialEnvId)) return "remote-environment-unsupported";
      if (!state.autoCompact) return "disabled";
      const curFlags = getThreadStateFlags(snapChk.curTh, curAct);
      if (curFlags.busy) return "working";
      if (curFlags.failed) return "turn-failed";
      if (curAct?.compacting || compactInFlight[threadKey] || state.autoCompactByThread?.[threadKey]?.active) return "compacting";
      const liveTel = state.telemetryByThread?.[threadKey] || null;
      const liveModel = snapChk.curModInfo.effectiveModel || modelLabel;
      const liveMetrics =
        typeof t3pComputeContextMetrics === "function"
          ? t3pComputeContextMetrics(state.active?.context || null, state.historyByThread[threadKey] || [], "", {
              model: liveModel,
              guardThreshold: state.guardThreshold,
              telemetry: liveTel,
            })
          : null;
      if (!liveMetrics || !liveMetrics.hasData) return "no-live-data";
      const liveUsed = liveMetrics.usedTokens ?? baseTok;
      const liveMax = liveMetrics.maxTokens ?? maxTok;
      const hasFreshBreak = Boolean(
        isCacheBreakTrigger ||
          (state.speedStats?.latestBreak && Date.now() - (state.speedStats.latestBreak.at || 0) <= 180000)
      );
      if (typeof t3pShouldAutoCompact === "function") {
        const res = t3pShouldAutoCompact({
          enabled: state.autoCompact,
          track: "handoff",
          shouldGuard: liveMetrics.autoCompactReached,
          cacheBreakOpportunistic: state.cacheBreakOpportunistic === true,
          hasRecentCacheBreak: hasFreshBreak,
          pct: liveMetrics.pct,
          pctRounded: liveMetrics.pctRounded,
          compacting: Boolean(curAct?.compacting || compactInFlight[threadKey] || state.autoCompactByThread?.[threadKey]?.active),
          working: curFlags.busy,
          justFinishedTurn: true,
          hasThreadId: Boolean(threadId),
          hasModel: Boolean(liveModel),
          hasProjectId: Boolean(initialProjectId),
          ...getHandoffChildGuardParams(initialEdgeKey, threadKey, threadId, initialEnvId),
          alreadyHandedOff: Boolean(autoHandoffDoneByThread[threadKey]),
          usedTokens: liveUsed,
          maxTokens: liveMax,
          nowMs: Date.now(),
          lastCompactAt: lastCompactAtByThread[threadKey] || 0,
          blockedAtTokens: autoCompactBlockedTokens[threadKey] || 0,
        });
        return res.allow ? null : res.reason;
      }
      if (!liveMetrics.autoCompactReached) return "below-threshold";
      const blockedAt = autoCompactBlockedTokens[threadKey] || 0;
      if (blockedAt > 0 && liveMax > 0 && liveUsed < blockedAt + Math.round(liveMax * 0.05)) return "plateau";
      return null;
    };
    if (isAuto && initialEnvId !== "local" && !state.localEnvironmentId) {
      await awaitLocalEnvId(2500);
      if (disposed) return { ok: false, reason: "disposed" };
    }
    const initialBlock = checkAutoGuards();
    if (initialBlock) return { ok: false, reason: initialBlock };
    const deferCount = Number(opts._typingDeferCount) || 0;
    if (isAuto && lastComposerKeystrokeAt > 0 && Date.now() - lastComposerKeystrokeAt < 3500) {
      if (deferCount >= 18) return { ok: false, reason: "typing-deferred-cap" };
      const delayMs = Math.max(500, 3600 - (Date.now() - lastComposerKeystrokeAt));
      if (autoHandoffDeferTimer && typeof window !== "undefined") window.clearTimeout(autoHandoffDeferTimer);
      if (typeof window !== "undefined" && typeof window.setTimeout === "function") {
        autoHandoffDeferTimer = window.setTimeout(() => {
          autoHandoffDeferTimer = 0;
          if (disposed) return;
          if ((state.active?.threadKey || "__global__") !== threadKey || (state.active?.threadId || "") !== threadId) return;
          if (state.active?.working || state.active?.compacting) return;
          void triggerHandoff({
            ...opts,
            _typingDeferCount: deferCount + 1,
            expectedThreadKey: threadKey,
            expectedThreadId: threadId,
            expectedEnvironmentId: initialEnvId,
          }).catch(() => {});
        }, delayMs);
      }
      return { ok: false, reason: "typing-deferred" };
    }

    const reqId = ++handoffReqSeq;
    handoffReqIdByThread[threadKey] = reqId;
    const isStaleReq = () =>
      disposed ||
      handoffReqIdByThread[threadKey] !== reqId ||
      (state.active?.threadKey || "__global__") !== threadKey ||
      (state.active?.threadId || "") !== threadId ||
      normEnvId(state.active?.environmentId) !== initialEnvId;

    state.handoffInFlight = { ...state.handoffInFlight, [threadKey]: true };
    emit();
    try {
      let carryDraftText = "";
      if (host.composer?.getText) {
        let backed = true;
        try {
          const cur = host.composer.getText();
          if (typeof cur === "string" && cur.trim() && cur.trim() !== "/compact") {
            carryDraftText = cur;
            if (isAuto) {
              if (state.draftAutoSave) void saveDraftSnapshot(threadKey, cur, modelLabel, "auto").catch(() => {});
            } else {
              backed = await saveDraftSnapshot(threadKey, cur, modelLabel, "handoff");
            }
          }
        } catch {
          if (!isAuto) backed = false;
        }
        if (isStaleReq()) return { ok: false, reason: disposed ? "disposed" : "stale" };
        if (!isAuto && !backed) return { ok: false, reason: "draft-abort" };
      }
      if (isStaleReq()) return { ok: false, reason: disposed ? "disposed" : "stale" };
      const midBlock = checkAutoGuards();
      if (midBlock) return { ok: false, reason: midBlock };

      const hasCustomText = typeof opts.customCapsuleText === "string";
      let capsuleText = hasCustomText ? opts.customCapsuleText.trim() : "";
      if (!hasCustomText) {
        const cap = await buildThreadCapsule(threadKey, threadId, {
          lang,
          saveCheckpoint: true,
          allowPreDistillReuse: true,
          reason: isAuto ? "auto-handoff" : "manual-handoff",
          environmentId: initialEnvId,
        });
        if (isStaleReq()) return { ok: false, reason: disposed ? "disposed" : "stale" };
        // P0-1 & NEW-P1-1: Auto-handoff aborts cleanly on fallback capsule, checkpoint failure, or empty context.
        if (isAuto) {
          if (!cap || cap.fallback) {
            setAutoStatus(threadKey, false, "capsule-rpc-failed");
            return { ok: false, reason: "capsule-rpc-failed" };
          }
          if (cap.checkpointError || !cap.checkpointSaved) {
            setAutoStatus(threadKey, false, "checkpoint-save-failed");
            return { ok: false, reason: "checkpoint-save-failed" };
          }
          if (typeof cap.sourceCount === "number" && cap.sourceCount === 0) {
            setAutoStatus(threadKey, false, "empty-context");
            return { ok: false, reason: "empty-context" };
          }
        }
        capsuleText = cap?.markdown || "";
      }
      if (isStaleReq()) return { ok: false, reason: disposed ? "disposed" : "stale" };
      const finalBlock = checkAutoGuards();
      if (finalBlock) return { ok: false, reason: finalBlock };
      if (!capsuleText) {
        if (isAuto) setAutoStatus(threadKey, false, "empty-capsule");
        return { ok: false, reason: "empty-capsule" };
      }

      // P1-2: Re-read live thread/active metadata after awaits so permission/provider changes never use stale snapshots.
      const curActive = state.active;
      const curThreads = Array.isArray(threadsRef.current) ? threadsRef.current : [];
      const postSnap = checkOriginSnapshotMatch(curActive, curThreads);
      const curMatchedThread = postSnap.curTh;
      const curModInfoPost = postSnap.curModInfo;
      const curModel = curModInfoPost.effectiveModel.toLowerCase();
      if (isAuto || origin) {
        if (!postSnap.ok) {
          if (isAuto) setAutoStatus(threadKey, false, "thread-config-changed");
          return { ok: false, reason: "thread-config-changed" };
        }
      } else if (
        normEnvId(curActive?.environmentId) !== initialEnvId ||
        postSnap.curProjInfo.conflict ||
        postSnap.curProjInfo.effectiveProjectId !== initialProjectId
      ) {
        if (!isStaleReq()) showToast(tr("当前会话项目已变化，已取消接力", "Thread project changed — handoff cancelled"));
        return { ok: false, reason: "project-changed" };
      }

      const projectId = opts.projectId || initialProjectId || "";
      const allProvs = getAvailableProviders().filter((p) => p && p.enabled !== false);
      const envProvs = allProvs.filter((p) => !p.environmentId || normEnvId(p.environmentId) === initialEnvId);
      const hostCurProvs = (() => {
        try {
          const list = typeof host.agent?.providers === "function" ? host.agent.providers() : [];
          return Array.isArray(list) ? list.filter((p) => p && p.enabled !== false) : [];
        } catch {
          return [];
        }
      })();
      const providers = envProvs.length > 0 ? envProvs : hostCurProvs.length > 0 ? hostCurProvs : allProvs;
      const wantInst = opts.targetInstanceId || curMatchedThread?.instanceId || curMatchedThread?.providerInstanceId || curActive?.providerInstanceId || "";
      const matchedProv = isAuto
        ? wantInst
          ? providers.find((p) => p.instanceId === wantInst) || null
          : curActive?.driver
          ? (() => {
              const cands = providers.filter((p) => p.driver === curActive.driver || p.instanceId === curActive.driver);
              return cands.length === 1 ? cands[0] : null;
            })()
          : null
        : (wantInst && providers.find((p) => p.instanceId === wantInst)) ||
          providers.find((p) => curActive?.driver && (p.driver === curActive.driver || p.instanceId === curActive.driver)) ||
          providers[0] ||
          null;
      // P1-6: Auto handoff MUST match an enabled original provider — never send with empty/disabled/unrelated providers.
      if (isAuto && !matchedProv) {
        setAutoStatus(threadKey, false, "no-matching-provider");
        return { ok: false, reason: "no-matching-provider" };
      }
      const instanceId = isAuto ? matchedProv.instanceId || matchedProv.driver || "" : wantInst || matchedProv?.instanceId || curActive?.driver || "";
      if (isAuto && !instanceId) {
        setAutoStatus(threadKey, false, "no-matching-provider");
        return { ok: false, reason: "no-matching-provider" };
      }
      const targetModel = opts.targetModel || curModInfoPost.effectiveModel || (matchedProv?.models?.[0]?.id || matchedProv?.models?.[0]?.slug || matchedProv?.models?.[0] || "");
      const modelStr = typeof targetModel === "string" ? targetModel : String(targetModel?.id || targetModel?.slug || "");
      // P1-4: Real T3 agentSend requires a valid runtimeMode on newThread; never escalate privilege in auto mode.
      const runtimeMode =
        typeof t3pPickSafeHandoffRuntimeMode === "function"
          ? t3pPickSafeHandoffRuntimeMode(curMatchedThread?.runtimeMode, matchedProv?.runtimeModes, { manual: !isAuto })
          : undefined;
      if (!runtimeMode) {
        if (isAuto) setAutoStatus(threadKey, false, "runtime-mode-blocked");
        if (!isAuto && !isStaleReq()) showToast(tr("目标模型权限模式不兼容，已取消接力", "Target runtime mode incompatible — handoff cancelled"));
        return { ok: false, reason: "runtime-mode-blocked" };
      }
      const canSpawn = typeof sendRef.current === "function" && Boolean(projectId) && Boolean(modelStr);

      if (!canSpawn) {
        if (isAuto) {
          setAutoStatus(threadKey, false, "cannot-spawn");
          return { ok: false, reason: "cannot-spawn" };
        }
        t3pCopyText(
          capsuleText,
          showToast,
          tr("当前环境无法直开新会话，已复制记忆胶囊", "Copied capsule — paste in a new thread"),
          tr("无法发起接力，请先打开项目会话", "Open a project thread to hand off")
        );
        return { ok: false, mode: "copy", reason: "cannot-spawn" };
      }

      const rawTitleUnsanitized = curMatchedThread?.title || curActive?.title || modelStr || (lang === "en" ? "Session" : "会话");
      const rawTitle = typeof t3pRedactTitleSecrets === "function" ? t3pRedactTitleSecrets(rawTitleUnsanitized) : rawTitleUnsanitized;
      const title = typeof t3pNextHandoffTitle === "function" ? t3pNextHandoffTitle(rawTitle, lang) : `${rawTitle} · 续`;
      const sendPayload = {
        target: { newThread: { projectId, title } },
        instanceId,
        model: modelStr,
        runtimeMode,
        text: capsuleText,
      };
      const created = await sendRef.current(sendPayload);
      autoHandoffDoneByThread[threadKey] = true;
      state.autoHandoffDoneByThread = { ...state.autoHandoffDoneByThread, [threadKey]: true };
      lastCompactAtByThread[threadKey] = Date.now();
      autoCompactBlockedTokens[threadKey] = baseTok;
      setAutoStatus(threadKey, true);
      dismissGuard(threadKey, null);
      const parentEnvId = initialEnvId;
      if (created && created.threadId) {
        const childEnvId = normEnvId(created.environmentId || initialEnvId);
        const childScopedKey = scopedThreadId(childEnvId, created.threadId);
        if (threadId) {
          recordHandoffLink(
            created.threadId,
            {
              parentThreadId: threadId,
              parentEnvId,
              parentTitle: rawTitle,
              childTitle: title,
              at: Date.now(),
              dismissed: false,
            },
            childEnvId
          );
        }
        prismCreatedThreadIds.set(childScopedKey, Date.now());
        if (prismCreatedThreadIds.size > 64) {
          const first = prismCreatedThreadIds.keys().next().value;
          if (first !== undefined) prismCreatedThreadIds.delete(first);
        }
        if (!isStaleReq()) {
          try {
            host.agent?.open?.({ environmentId: childEnvId, threadId: created.threadId });
          } catch {}
          if (carryDraftText && typeof host.composer?.setText === "function" && typeof window !== "undefined" && typeof window.setTimeout === "function") {
            if (draftCarryTimer) {
              window.clearTimeout(draftCarryTimer);
              draftCarryTimer = 0;
            }
            const targetChildId = created.threadId;
            let attempts = 0;
            const tryCarryDraft = () => {
              draftCarryTimer = 0;
              if (disposed) return;
              attempts += 1;
              if (state.active?.threadId === targetChildId) {
                try {
                  const existingChildTxt = typeof host.composer?.getText === "function" ? host.composer.getText() : "";
                  if (typeof existingChildTxt !== "string" || !existingChildTxt.trim()) {
                    host.composer.setText(carryDraftText);
                    host.composer?.focus?.();
                  }
                } catch {}
                return;
              }
              if (attempts < 12) {
                draftCarryTimer = window.setTimeout(tryCarryDraft, 150);
              }
            };
            draftCarryTimer = window.setTimeout(tryCarryDraft, 150);
          }
        }
      }
      if (isStaleReq()) return { ok: true, mode: "handoff", stale: true, created, title };
      const toastActions = threadId
        ? [
            {
              id: "jump-parent",
              label: tr("原帖", "Prev"),
              primary: false,
              dataAttr: "data-t3p-toast-jump-parent",
              onClick: () => {
                clearToastTimer();
                state.toast = null;
                emit();
                try {
                  host.agent?.open?.({ environmentId: parentEnvId, threadId });
                } catch {}
              },
            },
            {
              id: "fold-parent",
              label: tr("收旧", "Fold"),
              primary: true,
              dataAttr: "data-t3p-toast-fold-parent",
              onClick: () => {
                void foldHandoffParent(threadId, parentEnvId);
              },
            },
          ]
        : [];
      showToast(
        isAuto
          ? tr(`已自动接力至「${title}」`, `Auto handed off to "${title}"`)
          : tr(`已接力至「${title}」`, `Handed off to "${title}"`),
        { durationMs: threadId ? (isAuto ? 5000 : 9000) : 2600, actions: toastActions }
      );
      return { ok: true, mode: "handoff", created, title };
    } catch (err) {
      if (isAuto) setAutoStatus(threadKey, false, "error");
      if (!isAuto && !isStaleReq()) {
        const detail = String(err?.message || "").replace(/\s+/g, " ").trim().slice(0, 48);
        showToast(detail ? tr(`接力失败：${detail}`, `Handoff failed: ${detail}`) : tr("接力失败，已保留原会话", "Handoff failed — current thread kept"));
      }
      return { ok: false, reason: "error" };
    } finally {
      if (handoffReqIdByThread[threadKey] === reqId) delete handoffReqIdByThread[threadKey];
      const nextMap = { ...state.handoffInFlight };
      delete nextMap[threadKey];
      state.handoffInFlight = nextMap;
      if (!disposed) emit();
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
    if (opts.expectedThreadKey && threadKey !== opts.expectedThreadKey) {
      return { ok: false, reason: "stale" };
    }
    if (opts.expectedThreadId && threadId !== opts.expectedThreadId) {
      return { ok: false, reason: "stale" };
    }
    if (
      compactInFlight[threadKey] ||
      Boolean(state.autoCompactByThread?.[threadKey]?.active) ||
      Boolean(active?.compacting) ||
      Boolean(state.handoffInFlight?.[threadKey])
    ) {
      if (!isAuto) showToast(tr("正在压缩或接力，请稍候", "Compaction or handoff already in progress"));
      return { ok: false, reason: "in-flight" };
    }
    if (!threadId) {
      if (!isAuto) showToast(tr("当前还没有对话内容，无需压缩", "No messages yet — nothing to compact"), { durationMs: 2200 });
      return { ok: false, reason: "empty-thread" };
    }
    const initThreadsList = Array.isArray(threadsRef.current) ? threadsRef.current : [];
    const initEnvId = normEnvId(active?.environmentId);
    const initMatchedThread = findMatchingThread(initThreadsList, threadId, initEnvId);
    const initFlags = getThreadStateFlags(initMatchedThread, active);
    const initDriverInfo = resolveCanonicalDriver(active, initMatchedThread);
    const initModelInfo = resolveCanonicalModel(active, initMatchedThread);
    const initProjInfo = resolveCanonicalProject(active, initMatchedThread);
    const compactEdgeKey = makeEdgeKey(initEnvId, threadId, threadKey);
    const compactOrigin = {
      threadKey,
      threadId,
      edgeKey: compactEdgeKey,
      environmentId: initEnvId,
      projectId: initProjInfo.effectiveProjectId,
      driver: initDriverInfo.effectiveDriver.toLowerCase(),
      model: initModelInfo.effectiveModel.toLowerCase(),
      instanceId: String(initMatchedThread?.instanceId || initMatchedThread?.providerInstanceId || active?.providerInstanceId || "").trim(),
      runtimeMode: String(initMatchedThread?.runtimeMode || "").trim().toLowerCase(),
      turnGen: turnGenerationByThread[compactEdgeKey] || 0,
      hadMatchedThread: Boolean(initMatchedThread),
    };
    if (isAuto && (initFlags.busy || initFlags.failed || initDriverInfo.conflict || initModelInfo.conflict || initProjInfo.conflict)) {
      return {
        ok: false,
        reason: initModelInfo.conflict
          ? "model-conflict"
          : initDriverInfo.conflict
          ? "driver-conflict"
          : initProjInfo.conflict
          ? "project-conflict"
          : initFlags.busy
          ? "working"
          : "turn-failed",
      };
    }
    const modelLabel = initModelInfo.effectiveModel || initDriverInfo.effectiveDriver || "";
    const tel = state.telemetryByThread?.[threadKey] || null;
    const strategy =
      typeof t3pResolveCompactionStrategy === "function"
        ? t3pResolveCompactionStrategy({
            driver: initDriverInfo.effectiveDriver,
            model: initModelInfo.effectiveModel,
            compactionCount: tel?.compactionCount || 0,
            unsupported: isRouteUnsupported(threadKey, initDriverInfo.effectiveDriver, initModelInfo.effectiveModel),
            preferHandoff: opts.mode === "handoff",
          })
        : { track: "native-compact", suggestHandoff: false };

    if (opts.mode === "handoff" || (strategy.track === "handoff" && opts.mode !== "native")) {
      return await triggerHandoff({ source: isAuto ? "auto" : source, triggerReason: opts.triggerReason || "", expectedThreadKey: threadKey, expectedThreadId: threadId, originSnapshot: compactOrigin });
    }
    if (isAuto && initEnvId !== "local" && !state.localEnvironmentId) {
      await awaitLocalEnvId(2500);
      if (disposed) return { ok: false, reason: "disposed" };
      if (
        (state.active?.threadKey || "__global__") !== threadKey ||
        (state.active?.threadId || "") !== threadId ||
        normEnvId(state.active?.environmentId) !== initEnvId
      ) {
        return { ok: false, reason: "stale" };
      }
    }
    if (isAuto && !isLocalEnvId(initEnvId)) {
      return { ok: false, reason: "remote-environment-unsupported" };
    }
    if (isAuto && strategy.track === "host-precompute" && opts.mode !== "native") {
      const snapCap = await buildThreadCapsule(threadKey, threadId, { lang, saveCheckpoint: true, reason: isAuto ? "host-precompute-snap" : "manual-precompute-snap", environmentId: compactOrigin.environmentId });
      if (disposed) return { ok: false, reason: "disposed" };
      if (!snapCap || snapCap.fallback || snapCap.checkpointError || !snapCap.checkpointSaved) {
        if (isAuto) setAutoStatus(threadKey, false, "checkpoint-save-failed");
        if (!isAuto) {
          showToast(tr("检查点保存失败，请检查目录权限", "Failed to save checkpoint — check permissions"));
        }
        return { ok: false, reason: "checkpoint-save-failed" };
      }
      precompactSavedAtByThread[threadKey] = Date.now();
      const prevTok = Number(active?.context?.usedTokens) || Number(state.telemetryByThread?.[threadKey]?.estimatedUsedTokens) || 0;
      if (prevTok > 0) autoCompactBlockedTokens[threadKey] = prevTok;
      if (!isAuto) {
        showToast(tr("已存检查点，宿主将自动预压；如需清零请点「接力」", "Checkpoint saved — host handles precompute; use Handoff for 0%"));
      }
      return { ok: true, mode: "precompact-snapshot" };
    }

    // Non-blocking PreCompact checkpoint (reuse if this exact turn was already distilled so 71%->86% never double-writes).
    const curTurnOrd = Number(tel?.latestOrdinal) || 0;
    const curDistillKey = `${compactOrigin.environmentId}:${threadId}:${curTurnOrd}`;
    if (threadId && typeof host.server?.call === "function" && distilledTurnKeyByThread[threadKey] !== curDistillKey) {
      distilledTurnKeyByThread[threadKey] = curDistillKey;
      void buildThreadCapsule(threadKey, threadId, { lang, saveCheckpoint: true, reason: isAuto ? "auto-precompact" : "manual-precompact", environmentId: compactOrigin.environmentId }).catch(() => {
        if (distilledTurnKeyByThread[threadKey] === curDistillKey) delete distilledTurnKeyByThread[threadKey];
      });
    }
    let deferredHandoff = null;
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
    const attemptResult = await (async () => {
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
      if ((state.active?.threadKey || "__global__") !== threadKey || (state.active?.threadId || "") !== threadId) return { ok: false, reason: "stale" };
      if (isAuto && (!state.autoCompact || state.active?.working || state.active?.compacting)) {
        return { ok: false, reason: "stale" };
      }

      const threads = Array.isArray(threadsRef.current) ? threadsRef.current : [];
      const curEnvCompact = normEnvId(state.active?.environmentId);
      const matchedThread = findMatchingThread(threads, threadId, curEnvCompact);
      const liveCompactFlags = getThreadStateFlags(matchedThread, state.active);
      const compactDriverInfo = resolveCanonicalDriver(state.active, matchedThread);
      const compactModelInfo = resolveCanonicalModel(state.active, matchedThread);
      const compactProjInfo = resolveCanonicalProject(state.active, matchedThread);
      const curInstCompact = String(matchedThread?.instanceId || matchedThread?.providerInstanceId || state.active?.providerInstanceId || "").trim();
      const curModeCompact = String(matchedThread?.runtimeMode || "").trim().toLowerCase();
      if (isAuto) {
        if (liveCompactFlags.busy || liveCompactFlags.failed || compactModelInfo.conflict || compactDriverInfo.conflict || compactProjInfo.conflict) {
          return {
            ok: false,
            reason: compactModelInfo.conflict
              ? "model-conflict"
              : compactDriverInfo.conflict
              ? "driver-conflict"
              : compactProjInfo.conflict
              ? "project-conflict"
              : liveCompactFlags.busy
              ? "working"
              : "turn-failed",
          };
        }
        if (
          (compactOrigin.hadMatchedThread && threads.length > 0 && !matchedThread) ||
          curEnvCompact !== compactOrigin.environmentId ||
          compactProjInfo.effectiveProjectId !== compactOrigin.projectId ||
          compactDriverInfo.effectiveDriver.toLowerCase() !== compactOrigin.driver ||
          compactModelInfo.effectiveModel.toLowerCase() !== compactOrigin.model ||
          curInstCompact !== compactOrigin.instanceId ||
          curModeCompact !== compactOrigin.runtimeMode ||
          (turnGenerationByThread[compactOrigin.edgeKey] || 0) !== compactOrigin.turnGen
        ) {
          return { ok: false, reason: "thread-config-changed" };
        }
      }
      const sendModel = compactModelInfo.effectiveModel;
      const canDirectSend =
        typeof sendRef.current === "function" &&
        Boolean(threadId) &&
        Boolean(sendModel) &&
        (threads.length === 0 || Boolean(matchedThread));

      if (!canDirectSend) {
        if (isAuto) {
          setAutoStatus(threadKey, false, "cannot-send");
          return { ok: false, reason: "cannot-send" };
        }
        if (
          disposed ||
          compactReqIdByThread[threadKey] !== reqId ||
          (state.active?.threadKey || "__global__") !== threadKey ||
          (state.active?.threadId || "") !== threadId ||
          normEnvId(state.active?.environmentId) !== compactOrigin.environmentId
        ) {
          return { ok: false, reason: "stale" };
        }
        const hasProj = Boolean(compactOrigin.projectId);
        if (hasProj) {
          deferredHandoff = { source: "fallback", expectedThreadKey: threadKey, expectedThreadId: threadId, originSnapshot: compactOrigin };
          return { ok: false, reason: "deferred-handoff" };
        }
        showToast(tr("当前会话尚未就绪，暂无法后台压缩", "Thread not ready for background compaction yet"));
        return { ok: false, reason: "cannot-send" };
      }

      if (isRouteUnsupported(threadKey, compactOrigin.driver, compactOrigin.model)) {
        if (isAuto) setAutoStatus(threadKey, false, "unsupported");
        if (!isAuto) showToast(tr("当前引擎不支持 /compact，请新开会话", "This provider does not support /compact — start a new thread"));
        return { ok: false, reason: "unsupported" };
      }

      if (disposed || compactReqIdByThread[threadKey] !== reqId) return { ok: false, reason: "stale" };
      if (
        (state.active?.threadKey || "__global__") !== threadKey ||
        (state.active?.threadId || "") !== threadId ||
        normEnvId(state.active?.environmentId) !== compactOrigin.environmentId
      ) return { ok: false, reason: "stale" };
      if (isAuto && (!state.autoCompact || state.active?.working || state.active?.compacting)) {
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
        (state.active?.threadKey || "__global__") !== threadKey ||
        (state.active?.threadId || "") !== threadId ||
        normEnvId(state.active?.environmentId) !== compactOrigin.environmentId ||
        (isAuto && (!state.autoCompact || state.active?.working || state.active?.compacting))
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
        setAutoStatus(threadKey, true);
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
          if ((state.active?.threadKey || "__global__") !== threadKey || (state.active?.threadId || "") !== threadId) {
            return { ok: false, reason: "stale" };
          }
          setUnsupportedCompact(threadKey, compactOrigin.driver, compactOrigin.model);
          const curActU = state.active;
          const curListU = Array.isArray(threadsRef.current) ? threadsRef.current : [];
          const curEnvU = normEnvId(curActU?.environmentId);
          const curThU = findMatchingThread(curListU, threadId, curEnvU);
          const curDrvU = resolveCanonicalDriver(curActU, curThU);
          const curModU = resolveCanonicalModel(curActU, curThU);
          const curPrjU = resolveCanonicalProject(curActU, curThU);
          const curInstU = String(curThU?.instanceId || curThU?.providerInstanceId || curActU?.providerInstanceId || "").trim();
          const curModeU = String(curThU?.runtimeMode || "").trim().toLowerCase();
          const routeStillMatches =
            !(compactOrigin.hadMatchedThread && curListU.length > 0 && !curThU) &&
            !curDrvU.conflict &&
            !curModU.conflict &&
            !curPrjU.conflict &&
            curEnvU === compactOrigin.environmentId &&
            curPrjU.effectiveProjectId === compactOrigin.projectId &&
            curDrvU.effectiveDriver.toLowerCase() === compactOrigin.driver &&
            curModU.effectiveModel.toLowerCase() === compactOrigin.model &&
            curInstU === compactOrigin.instanceId &&
            curModeU === compactOrigin.runtimeMode &&
            (turnGenerationByThread[compactOrigin.edgeKey] || 0) === compactOrigin.turnGen;
          if (!routeStillMatches) {
            if (isAuto) setAutoStatus(threadKey, false, "thread-config-changed");
            return { ok: false, reason: "thread-config-changed" };
          }
          const hasProj = Boolean(compactOrigin.projectId);
          if (hasProj) {
            deferredHandoff = {
              source: isAuto ? "auto" : "fallback",
              expectedThreadKey: threadKey,
              expectedThreadId: threadId,
              originSnapshot: compactOrigin,
            };
            return { ok: false, reason: "deferred-handoff" };
          }
          if (!isAuto) showToast(tr("当前引擎不支持 /compact，请新开会话", "This provider does not support /compact — start a new thread"));
          return { ok: false, reason: "unsupported" };
        }
        if (err && err.code === "T3P_SEND_TIMEOUT") {
          if (isAuto) setAutoStatus(threadKey, false, "timeout");
          if (!isAuto) showToast(tr("压缩请求超时，请稍后重试", "Compaction request timed out"));
          return { ok: false, reason: "timeout" };
        }
        if (isAuto) setAutoStatus(threadKey, false, "error");
        if (!isAuto) {
          const detail = String(err?.message || "").replace(/\s+/g, " ").trim().slice(0, 48);
          showToast(
            detail
              ? tr(`后台压缩失败：${detail}`, `Background compaction failed: ${detail}`)
              : tr("后台压缩失败，请稍后重试或点「接力」", "Background compaction failed — retry or use Handoff")
          );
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
    })();
    if (deferredHandoff) {
      return await triggerHandoff(deferredHandoff);
    }
    return attemptResult;
  };

  const clearGuardDismiss = (threadKey) => {
    const key = threadKey || "__global__";
    if (state.dismissedGuards && Object.hasOwn(state.dismissedGuards, key)) {
      const next = { ...state.dismissedGuards };
      delete next[key];
      state.dismissedGuards = next;
      safeSet(STORAGE_KEYS.dismissedGuards, state.dismissedGuards);
      emit();
    }
  };

  const dismissGuard = (threadKey, metrics) => {
    const key = String(threadKey || "__global__").slice(0, 256);
    const pct = metrics && t3pFinite(metrics.pct) !== null ? Math.round(metrics.pct * 10) / 10 : null;
    state.dismissedGuards = normDismissedGuards({
      ...(state.dismissedGuards || {}),
      [key]: { at: Date.now(), pct },
    });
    safeSet(STORAGE_KEYS.dismissedGuards, state.dismissedGuards);
    emit();
  };
  const setPrismBorders = (on) => { state.prismBorders = Boolean(on); safeSet(STORAGE_KEYS.prismBorders, state.prismBorders); emit(); };
  const setShowQuickSnipBtn = (on) => { state.showQuickSnipBtn = Boolean(on); safeSet(STORAGE_KEYS.showQuickSnipBtn, state.showQuickSnipBtn); emit(); };
  const setDraftAutoSave = (on) => { state.draftAutoSave = Boolean(on); safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave); emit(); };
  const setDraftBadge = (on) => { state.draftBadge = Boolean(on); safeSet(STORAGE_KEYS.draftBadge, state.draftBadge); emit(); };
  const setLowQuotaRimBreath = (on) => { state.lowQuotaRimBreath = Boolean(on); safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath); emit(); };
  const setVialSensitivity = (val) => { if (["normal", "soft", "static"].includes(val)) { state.vialSensitivity = val; safeSet(STORAGE_KEYS.vialSensitivity, val); emit(); } };
  const ensureModuleOn = (key) => {
    if (key === "thoughtTranslate" && isConfigImportLocked()) return;
    if (!state.modules || state.modules[key] === true) return;
    state.modules = { ...state.modules, [key]: true };
    persistModules(state.modules);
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
  let homeStudioReqSeq = 0;
  const fetchHomeStudioStats = async (force = false, scopeOpts = {}) => {
    if (typeof host.server?.call !== "function") return null;
    if (!isLocalEnvId(state.active?.environmentId)) return null;
    const useProj = scopeOpts && scopeOpts.scope === "project" && String(scopeOpts.projectId || "").trim();
    const projectId = useProj ? String(scopeOpts.projectId).trim().slice(0, 128) : "";
    const projectKey = useProj ? String(scopeOpts.projectKey || "").trim().slice(0, 128) : "";
    const rawWorkspaceRoot = useProj ? String(scopeOpts.workspaceRoot || "").trim() : "";
    const workspaceRoot = rawWorkspaceRoot.slice(0, 2048);
    const scopeTag = projectId
      ? typeof t3pBuildHomeScopeTag === "function"
        ? t3pBuildHomeScopeTag(projectId, rawWorkspaceRoot, projectKey)
        : `project:${projectId}::${normalizeClientWs(rawWorkspaceRoot) || projectKey.toLowerCase()}`
      : "all";
    // Always bump sequence first so rapid all -> project -> all cancels stale in-flight requests.
    const reqSeq = ++homeStudioReqSeq;
    if (
      !force &&
      state.homeStudioStats &&
      state.homeStudioStatsScope === scopeTag &&
      state.homeStudioStatsAt > 0 &&
      Date.now() - state.homeStudioStatsAt <= 20000
    ) {
      return state.homeStudioStats;
    }
    try {
      const res = await host.server.call("home-studio-stats", {
        force: force === true,
        environmentId: "local",
        ...(projectId ? { projectId, projectKey, ...(workspaceRoot ? { workspaceRoot } : {}) } : {}),
      });
      if (!disposed && reqSeq === homeStudioReqSeq) {
        const nextPayload =
          res && typeof res === "object"
            ? res
            : {
                ok: false,
                dbStatus: "error",
                error: "home_stats_unavailable",
                days: [],
                days182: [],
                totals: null,
                streakDays: 0,
                peakHourStart: 20,
                peakHourEnd: 23,
                hasActivity: false,
                prismHub: { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0, ccrMissing: false, ccrError: "home_stats_unavailable" },
              };
        state.homeStudioStats = nextPayload;
        state.homeStudioStatsScope = scopeTag;
        state.homeStudioStatsAt = nextPayload.ok === true && nextPayload.dbStatus === "ok" ? Date.now() : 0;
        emit();
        return nextPayload;
      }
      return res;
    } catch {
      const errPayload = {
        ok: false,
        dbStatus: "error",
        error: "home_stats_unavailable",
        days: [],
        days182: [],
        totals: null,
        streakDays: 0,
        peakHourStart: 20,
        peakHourEnd: 23,
        hasActivity: false,
        prismHub: { ccrSavedTokens: 0, ccrSavedPct: 0, ccrBlobCount: 0, ccrDbBytes: 0, memoryCount: 0, ccrMissing: false, ccrError: "home_stats_unavailable" },
      };
      if (!disposed && reqSeq === homeStudioReqSeq) {
        state.homeStudioStats = errPayload;
        state.homeStudioStatsScope = scopeTag;
        state.homeStudioStatsAt = 0;
        emit();
      }
      return errPayload;
    }
  };

  const setRimMode = (val) => { const next = normRimMode(val); if (next !== "off") ensureModuleOn("rim"); if (state.rimMode !== next) { state.rimMode = next; safeSet(STORAGE_KEYS.rimMode, next); } emit(); };
  const setEffortStyle = (val) => { const next = normEffortStyle(val); if (state.effortStyle !== next) { state.effortStyle = next; safeSet(STORAGE_KEYS.effortStyle, next); emit(); } };
  const setQuietDiff = (on) => { const next = Boolean(on); if (state.quietDiff !== next) { state.quietDiff = next; safeSet(STORAGE_KEYS.quietDiff, next); emit(); } };
  const setQuietSteps = (on) => { const next = Boolean(on); if (state.quietSteps !== next) { state.quietSteps = next; safeSet(STORAGE_KEYS.quietSteps, next); emit(); } };
  const setTildeGuard = (on) => { const next = Boolean(on); if (state.tildeGuard !== next) { state.tildeGuard = next; safeSet(STORAGE_KEYS.tildeGuard, next); emit(); } };
  const setUiRadius = (val) => { const next = normUiRadius(val); if (state.uiRadius !== next) { state.uiRadius = next; safeSet(STORAGE_KEYS.uiRadius, next); emit(); } };
  const setCodeFont = (val) => { const next = normCodeFont(val); if (state.codeFont !== next) { state.codeFont = next; safeSet(STORAGE_KEYS.codeFont, next); emit(); } };
  const setCodeLigatures = (on) => { const next = Boolean(on); if (state.codeLigatures !== next) { state.codeLigatures = next; safeSet(STORAGE_KEYS.codeLigatures, next); emit(); } };
  const setCodeLineNumbers = (on) => { const next = Boolean(on); if (state.codeLineNumbers !== next) { state.codeLineNumbers = next; safeSet(STORAGE_KEYS.codeLineNumbers, next); emit(); } };
  const openInPageFind = () => { if (typeof openFindHandler === "function") openFindHandler(); };
  const setUserBubbleStyle = (val) => { const next = normUserBubble(val); if (state.userBubbleStyle !== next) { state.userBubbleStyle = next; safeSet(STORAGE_KEYS.userBubbleStyle, next); emit(); } };
  let thoughtAuthWriteSeq = 0;
  let thoughtAuthInFlight = 0;
  let thoughtAuthQueue = null;
  let confirmedThoughtAuth = { ...initialThoughtAuth };
  let rejectedThoughtAuth = null;
  let authClearFailed = false;
  let mustClearSeq = 0;
  const persistThoughtAuth = (rawOrigin, rawKey) => {
    const clean = normThoughtAuth({ origin: rawOrigin, key: rawKey });
    const seq = ++thoughtAuthWriteSeq;
    const isClear = !clean.key;
    const clearToken = isClear ? ++mustClearSeq : 0;
    const prevAuthBeforeClear = isClear
      ? confirmedThoughtAuth.key
        ? { ...confirmedThoughtAuth }
        : state.thoughtTransApiKey
        ? { origin: state.thoughtTransApiKeyOrigin, key: state.thoughtTransApiKey }
        : normThoughtAuth(safeGet(STORAGE_KEYS.thoughtTransAuth, null))
      : null;
    const emitIfAlive = () => {
      if (!disposed) emit();
    };
    const clearInMem = (shouldEmit = true) => {
      state.thoughtTransApiKeyOrigin = "";
      state.thoughtTransApiKey = "";
      if (shouldEmit) emitIfAlive();
    };
    const markClearFailed = () => {
      authClearFailed = true;
      if (prevAuthBeforeClear && prevAuthBeforeClear.key) rejectedThoughtAuth = { ...prevAuthBeforeClear };
      if (!disposed) {
        const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
        showToast(tr("清除 API Key 持久化失败，旧密钥已在本会话停用", "Failed to persist API key clear; old key disabled"));
      }
      clearInMem(true);
    };
    const scrubLegacy = () => {
      try {
        if (host.storage && typeof host.storage.set === "function") {
          const lk = safeGet("thoughtTransApiKey", "");
          const lo = safeGet("thoughtTransApiKeyOrigin", "");
          if (lk) swallowThenable(host.storage.set("thoughtTransApiKey", ""));
          if (lo) swallowThenable(host.storage.set("thoughtTransApiKeyOrigin", ""));
        }
      } catch {}
    };
    const runSingle = () => {
      // Clears must NEVER be skipped by dispose() or a superseded failed write.
      if (!isClear && (disposed || seq !== thoughtAuthWriteSeq)) {
        return { ok: false, skipped: true, promise: null };
      }
      let asyncHandled = false;
      thoughtAuthInFlight += 1;
      try {
        if (!host.storage || typeof host.storage.set !== "function") {
          if (isClear) markClearFailed();
          else clearInMem(true);
          return { ok: false, skipped: false, promise: null };
        }
        const payload = isClear ? { origin: "", key: "" } : clean;
        const res = host.storage.set(STORAGE_KEYS.thoughtTransAuth, payload);
        if (res === false) {
          if (isClear) {
            markClearFailed();
          } else {
            rejectedThoughtAuth = { origin: clean.origin, key: clean.key };
            clearInMem(true);
          }
          return { ok: false, skipped: false, promise: null };
        }
        if (res && typeof res.then === "function") {
          asyncHandled = true;
          if (!isClear) clearInMem(true);
          const p = res.then(
            (val) => {
              if (val === false) {
                if (isClear) {
                  markClearFailed();
                } else {
                  rejectedThoughtAuth = { origin: clean.origin, key: clean.key };
                  if (seq === thoughtAuthWriteSeq) clearInMem(true);
                }
                return false;
              }
              if (isClear) {
                confirmedThoughtAuth = { origin: "", key: "" };
                authClearFailed = false;
                if (clearToken === mustClearSeq) rejectedThoughtAuth = null;
                scrubLegacy();
                if (seq === thoughtAuthWriteSeq) {
                  state.thoughtTransApiKeyOrigin = "";
                  state.thoughtTransApiKey = "";
                  emitIfAlive();
                }
                return true;
              }
              if (disposed || seq !== thoughtAuthWriteSeq) return false;
              confirmedThoughtAuth = { origin: clean.origin, key: clean.key };
              authClearFailed = false;
              rejectedThoughtAuth = null;
              state.thoughtTransApiKeyOrigin = clean.origin;
              state.thoughtTransApiKey = clean.key;
              scrubLegacy();
              emitIfAlive();
              return true;
            },
            () => {
              if (isClear) {
                markClearFailed();
              } else {
                rejectedThoughtAuth = { origin: clean.origin, key: clean.key };
                if (seq === thoughtAuthWriteSeq) clearInMem(true);
              }
              return false;
            }
          ).finally(() => {
            thoughtAuthInFlight = Math.max(0, thoughtAuthInFlight - 1);
          });
          return { ok: true, skipped: false, promise: p };
        }
        if (isClear) {
          confirmedThoughtAuth = { origin: "", key: "" };
          authClearFailed = false;
          if (clearToken === mustClearSeq) rejectedThoughtAuth = null;
          scrubLegacy();
          if (seq === thoughtAuthWriteSeq) {
            state.thoughtTransApiKeyOrigin = "";
            state.thoughtTransApiKey = "";
            emitIfAlive();
          }
          return { ok: true, skipped: false, promise: null };
        }
        confirmedThoughtAuth = { origin: clean.origin, key: clean.key };
        authClearFailed = false;
        rejectedThoughtAuth = null;
        state.thoughtTransApiKeyOrigin = clean.origin;
        state.thoughtTransApiKey = clean.key;
        scrubLegacy();
        emitIfAlive();
        return { ok: true, skipped: false, promise: null };
      } catch {
        if (isClear) {
          markClearFailed();
        } else {
          rejectedThoughtAuth = { origin: clean.origin, key: clean.key };
          clearInMem(true);
        }
        return { ok: false, skipped: false, promise: null };
      } finally {
        if (!asyncHandled) {
          thoughtAuthInFlight = Math.max(0, thoughtAuthInFlight - 1);
        }
      }
    };
    if (isClear) clearInMem(false);
    if (thoughtAuthQueue === null) {
      const outcome = runSingle();
      if (outcome.promise) {
        const tail = outcome.promise.finally(() => {
          if (thoughtAuthQueue === tail) thoughtAuthQueue = null;
        });
        thoughtAuthQueue = tail;
        if (isClear) emitIfAlive();
        return { ok: true, pending: true, promise: tail };
      }
      if (isClear) emitIfAlive();
      return { ok: outcome.ok, pending: false, promise: null };
    }
    clearInMem(true);
    const prevQueue = thoughtAuthQueue;
    const tail = prevQueue
      .catch(() => {})
      .then(() => {
        const outcome = runSingle();
        return outcome.promise ? outcome.promise : outcome.ok;
      })
      .finally(() => {
        if (thoughtAuthQueue === tail) thoughtAuthQueue = null;
      });
    thoughtAuthQueue = tail;
    return { ok: true, pending: true, promise: tail };
  };
  const applyThoughtAuthFromStorage = (v) => {
    if (thoughtAuthInFlight > 0 || thoughtAuthQueue !== null) return false;
    const incoming = normThoughtAuth(v);
    if (authClearFailed && incoming.key) return false;
    if (
      rejectedThoughtAuth &&
      incoming.key &&
      incoming.origin === rejectedThoughtAuth.origin &&
      incoming.key === rejectedThoughtAuth.key
    ) {
      return false;
    }
    const liveR = readStorageChecked(STORAGE_KEYS.thoughtTransAuth, null);
    if (!liveR.ok) return false;
    const live = normThoughtAuth(liveR.value);
    if (live.origin !== incoming.origin || live.key !== incoming.key) return false;
    confirmedThoughtAuth = { ...incoming };
    state.thoughtTransApiKeyOrigin = incoming.origin;
    state.thoughtTransApiKey = incoming.key;
    return true;
  };
  const getBoundThoughtApiKey = () => {
    if (state.thoughtTransProvider !== "openai") return "";
    if (!state.thoughtTransApiKey || !state.thoughtTransApiKeyOrigin) return "";
    return normTransEndpointOrigin(state.thoughtTransEndpoint) === state.thoughtTransApiKeyOrigin
      ? state.thoughtTransApiKey
      : "";
  };
  const setThoughtTransCfg = (patch = {}) => {
    const preAuth = readAuthoritativeEgress();
    if (!preAuth.ok || preAuth.corrupt) {
      failClosedCorruptEgress();
      return;
    }
    let changed = false;
    let authHandled = false;
    if (patch.mode !== undefined) { const n = normTransMode(patch.mode); if (state.thoughtTransMode !== n) { state.thoughtTransMode = n; safeSet(STORAGE_KEYS.thoughtTransMode, n); changed = true; } }
    const hasProvPatch = patch.provider !== undefined;
    const hasEpPatch = patch.endpoint !== undefined;
    if (hasProvPatch || hasEpPatch) {
      if (!isConfigImportLocked()) {
        const committedOrigin = normTransEndpointOrigin(lastCommittedEgress.endpoint);
        const nextProv = hasProvPatch ? normTransProvider(patch.provider) : state.thoughtTransProvider;
        const nextEp = hasEpPatch ? String(patch.endpoint || "").trim().slice(0, 256) : state.thoughtTransEndpoint;
        const nextOrigin = normTransEndpointOrigin(nextEp);
        const needsKeyClear =
          hasEpPatch &&
          patch.apiKey === undefined &&
          (nextOrigin !== committedOrigin ||
            (Boolean(confirmedThoughtAuth.key) && nextOrigin !== confirmedThoughtAuth.origin) ||
            thoughtAuthInFlight > 0 ||
            thoughtAuthQueue !== null);
        if (nextProv !== state.thoughtTransProvider || nextEp !== state.thoughtTransEndpoint) {
          const draftSeq = ++egressDraftSeq;
          state.thoughtTransProvider = nextProv;
          state.thoughtTransEndpoint = nextEp;
          changed = true;
          const doCommit = () => {
            const wr = commitEgressAtomic(() => ({
              provider: hasProvPatch ? nextProv : lastCommittedEgress.provider,
              endpoint: hasEpPatch ? nextEp : lastCommittedEgress.endpoint,
              enabled: Boolean(lastCommittedEgress.enabled),
            }));
            const reqSeq = wr.seq;
            const onDone = () => {
              if (!disposed && reqSeq === egressWriteSeq) {
                const diff =
                  state.thoughtTransProvider !== lastCommittedEgress.provider ||
                  state.thoughtTransEndpoint !== lastCommittedEgress.endpoint ||
                  state.modules.thoughtTranslate !== Boolean(lastCommittedEgress.enabled);
                state.thoughtTransProvider = lastCommittedEgress.provider;
                state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
                state.modules = { ...state.modules, thoughtTranslate: Boolean(lastCommittedEgress.enabled) };
                if (diff) emit();
              }
            };
            if (!wr.ok) {
              onDone();
            } else if (wr.promise) {
              wr.promise.then(onDone, onDone);
            }
          };
          if (needsKeyClear) {
            const clr = persistThoughtAuth("", "");
            authHandled = true;
            if (!clr || clr.ok === false) {
              state.thoughtTransProvider = lastCommittedEgress.provider;
              state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
            } else if (clr.promise) {
              const waitSeq = ++egressWriteSeq;
              const rollbackDraftIfStale = () => {
                if (disposed || draftSeq !== egressDraftSeq) return;
                const diff =
                  state.thoughtTransProvider !== lastCommittedEgress.provider ||
                  state.thoughtTransEndpoint !== lastCommittedEgress.endpoint;
                state.thoughtTransProvider = lastCommittedEgress.provider;
                state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
                if (diff) emit();
              };
              clr.promise.then(
                (clrOk) => {
                  if (disposed) return;
                  if (waitSeq !== egressWriteSeq || isConfigImportLocked()) {
                    rollbackDraftIfStale();
                    return;
                  }
                  if (!clrOk || confirmedThoughtAuth.key !== "") {
                    rollbackDraftIfStale();
                    return;
                  }
                  doCommit();
                },
                () => {
                  rollbackDraftIfStale();
                }
              );
            } else if (confirmedThoughtAuth.key === "") {
              doCommit();
            } else {
              state.thoughtTransProvider = lastCommittedEgress.provider;
              state.thoughtTransEndpoint = lastCommittedEgress.endpoint;
            }
          } else {
            doCommit();
          }
        } else if (needsKeyClear) {
          persistThoughtAuth("", "");
          authHandled = true;
        }
      }
    }
    if (patch.model !== undefined) { const n = String(patch.model || "").trim().slice(0, 128); if (state.thoughtTransModel !== n) { state.thoughtTransModel = n; safeSet(STORAGE_KEYS.thoughtTransModel, n); changed = true; } }
    if (patch.apiKey !== undefined) {
      const n = String(patch.apiKey || "").trim().slice(0, 512);
      const nextOrigin = n ? normTransEndpointOrigin(state.thoughtTransEndpoint) : "";
      persistThoughtAuth(nextOrigin, n);
      authHandled = true;
    }
    if (changed && !authHandled) emit();
  };
  const testThoughtTranslate = async () => {
    if (typeof host.server?.call !== "function") return { ok: false, error: "translate_unavailable" };
    try {
      return await host.server.call("translate-thought-test", {
        provider: state.thoughtTransProvider,
        endpoint: state.thoughtTransEndpoint,
        model: state.thoughtTransModel,
        apiKey: getBoundThoughtApiKey(),
      });
    } catch {
      return { ok: false, error: "translate_unavailable" };
    }
  };
  const setHomeStudioMode = (val) => { const next = normHomeStudioMode(val); if (next !== "off") ensureModuleOn("homeStudio"); if (state.homeStudioMode !== next) { state.homeStudioMode = next; safeSet(STORAGE_KEYS.homeStudioMode, next); } emit(); };
  const setHomeGreetingName = (val) => { const next = normGreetingName(val); if (state.homeGreetingName !== next) { state.homeGreetingName = next; safeSet(STORAGE_KEYS.homeGreetingName, next); emit(); } };
  const setHomeHeatmapSpan = (val) => { const next = normHeatmapSpan(val); if (state.homeHeatmapSpan !== next) { state.homeHeatmapSpan = next; safeSet(STORAGE_KEYS.homeHeatmapSpan, next); emit(); } };
  const setComposerSurface = (val) => { const next = normComposerSurface(val); if (state.composerSurface !== next) { state.composerSurface = next; safeSet(STORAGE_KEYS.composerSurface, next); emit(); } };
  const setComposerBgScrim = (val) => { const next = normComposerBgScrim(val); if (state.composerBgScrim !== next) { state.composerBgScrim = next; safeSet(STORAGE_KEYS.composerBgScrim, next); emit(); } };
  let composerBgOpSeq = 0;
  let composerBgInFlight = 0;
  let composerBgQueue = null;
  let composerBgRejectedData = null;
  const setComposerBgData = (val) => {
    const opSeq = ++composerBgOpSeq;
    const next = normComposerBgData(val);
    const isClear = !next;
    if (isClear) composerBgRejectedData = null;
    state.composerBgData = next;
    let localOk = false;
    try {
      if (typeof localStorage !== "undefined") {
        if (next) {
          localStorage.setItem("t3p:composerBgData", next);
          localStorage.setItem("t3p:composerBgOverride", "local");
        } else {
          localStorage.removeItem("t3p:composerBgData");
          localStorage.setItem("t3p:composerBgOverride", "cleared");
        }
        localOk = true;
      }
    } catch {}
    const onHostOk = () => {
      if (opSeq === composerBgOpSeq && state.composerBgData === next) {
        composerBgLocalFallback = false;
        composerBgRejectedData = null;
        try {
          if (typeof localStorage !== "undefined") localStorage.removeItem("t3p:composerBgOverride");
        } catch {}
      }
    };
    const onHostFail = () => {
      if (!isClear) composerBgRejectedData = next;
      if (disposed || opSeq !== composerBgOpSeq) return;
      if (localOk) {
        composerBgLocalFallback = true;
      } else {
        const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
        showToast(
          next
            ? tr("输入框底图保存失败（存储空间不足）", "Composer image could not be saved")
            : tr("输入框底图清除未能持久化", "Composer image clear could not be persisted")
        );
      }
    };
    const runSingle = () => {
      // Clears must NEVER be skipped by dispose() or a superseded write.
      if (!isClear && (disposed || opSeq !== composerBgOpSeq)) {
        return { ok: false, promise: null };
      }
      let asyncHandled = false;
      composerBgInFlight += 1;
      try {
        if (!host.storage || typeof host.storage.set !== "function") {
          onHostFail();
          return { ok: false, promise: null };
        }
        const res = host.storage.set(STORAGE_KEYS.composerBgData, next);
        if (res && typeof res.then === "function") {
          asyncHandled = true;
          const p = res
            .then(
              (okVal) => {
                if (okVal === false) { onHostFail(); return false; }
                onHostOk();
                return true;
              },
              () => {
                onHostFail();
                return false;
              }
            )
            .finally(() => {
              composerBgInFlight = Math.max(0, composerBgInFlight - 1);
            });
          return { ok: true, promise: p };
        }
        if (res === false) {
          onHostFail();
          return { ok: false, promise: null };
        }
        onHostOk();
        return { ok: true, promise: null };
      } catch {
        onHostFail();
        return { ok: false, promise: null };
      } finally {
        if (!asyncHandled) composerBgInFlight = Math.max(0, composerBgInFlight - 1);
      }
    };
    let hostPromise = null;
    let hostSyncOk = false;
    if (composerBgQueue === null) {
      const outcome = runSingle();
      if (outcome.promise) {
        const tail = outcome.promise.finally(() => {
          if (composerBgQueue === tail) composerBgQueue = null;
        });
        composerBgQueue = tail;
        hostPromise = tail;
      } else {
        hostSyncOk = outcome.ok;
      }
    } else {
      const prevQ = composerBgQueue;
      const tail = prevQ
        .catch(() => {})
        .then(() => {
          const outcome = runSingle();
          return outcome.promise || null;
        })
        .finally(() => {
          if (composerBgQueue === tail) composerBgQueue = null;
        });
      composerBgQueue = tail;
      hostPromise = tail;
    }
    const persisted = localOk ? true : hostPromise ? null : hostSyncOk;
    if (!disposed) emit();
    return { ok: true, persisted, promise: hostPromise };
  };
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
  const runAutoPreDistill = (tKey, tId, driver, model, envId = "") => {
    if (disposed || !tKey || !tId || preDistillInFlightByThread[tKey] || typeof host.server?.call !== "function") return;
    const reqEnvId = normEnvId(envId || (state.active?.threadKey === tKey ? state.active?.environmentId : ""));
    if (!isLocalEnvId(reqEnvId)) {
      if (reqEnvId !== "local" && !state.localEnvironmentId) {
        void awaitLocalEnvId(2500).then((lid) => {
          if (!disposed && lid && isLocalEnvId(reqEnvId)) {
            runAutoPreDistill(tKey, tId, driver, model, reqEnvId);
          }
        });
      }
      return;
    }
    const turnOrd = Number(state.telemetryByThread?.[tKey]?.latestOrdinal) || 0;
    const turnGen = turnGenerationByThread[makeEdgeKey(reqEnvId, tId, tKey)] || 0;
    const distillKey = `${reqEnvId}:${tId}:${turnOrd}`;
    if (distilledTurnKeyByThread[tKey] === distillKey) return;
    const last = preDistillAtByThread[tKey] || 0;
    if (last > 0 && Date.now() - last < 600000) return;
    preDistillInFlightByThread[tKey] = true;
    distilledTurnKeyByThread[tKey] = distillKey;
    const startedAt = Date.now();
    const statsSeq = ++ccrStatsReqSeq;
    preDistillAtByThread[tKey] = startedAt;
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const sameActive = state.active && (state.active.threadKey || "__global__") === tKey;
    const telForMax = state.telemetryByThread?.[tKey] || null;
    const activeMaxTok = sameActive
      ? Number(state.active?.context?.maxTokens) ||
        Number(telForMax?.latestWindowMaxTokens) ||
        (typeof t3pInferModelMaxTokens === "function" ? t3pInferModelMaxTokens(model || driver || telForMax?.latestModel) : 0) ||
        0
      : Number(telForMax?.latestWindowMaxTokens) || 0;
    const maxBudgetChars =
      typeof t3pResolveCapsuleBudgetChars === "function" ? t3pResolveCapsuleBudgetChars(state.capsuleBudgetPreset, activeMaxTok) : 4800;
    let callPromise;
    try {
      callPromise = Promise.resolve(
        host.server.call("pre-distill", { threadId: tId, environmentId: reqEnvId, driver: driver || "", model: model || "", lang, maxBudgetChars, smartDistill: state.smartDistill === true })
      );
    } catch {
      delete preDistillInFlightByThread[tKey];
      if (preDistillAtByThread[tKey] === startedAt) delete preDistillAtByThread[tKey];
      if (distilledTurnKeyByThread[tKey] === distillKey) delete distilledTurnKeyByThread[tKey];
      return;
    }
    void callPromise
      .then((res) => {
        if (!res || !res.ok) {
          if (preDistillAtByThread[tKey] === startedAt) delete preDistillAtByThread[tKey];
          if (distilledTurnKeyByThread[tKey] === distillKey) delete distilledTurnKeyByThread[tKey];
          return;
        }
        if (res.capsule && res.checkpointSaved && Number(res.sourceCount) > 0) {
          preDistillCapsuleByThread[tKey] = {
            at: Date.now(),
            threadId: tId,
            envId: reqEnvId,
            turnOrd,
            turnGen,
            lang,
            maxBudgetChars,
            smartDistill: state.smartDistill === true,
            capsule: {
              ...res.capsule,
              sourceCount: res.sourceCount,
              checkpointSaved: true,
              checkpointError: null,
            },
          };
        }
        // Only update global stats when server returned unfiltered global stats; otherwise invalidate TTL.
        if (!disposed && res.stats) {
          if (!res.stats.projectKey && statsSeq === ccrStatsReqSeq) {
            state.ccrStats = res.stats;
            state.ccrStatsAt = Date.now();
            emit("memory");
          } else {
            state.ccrStatsAt = 0;
          }
        }
      })
      .catch(() => {
        if (preDistillAtByThread[tKey] === startedAt) delete preDistillAtByThread[tKey];
        if (distilledTurnKeyByThread[tKey] === distillKey) delete distilledTurnKeyByThread[tKey];
      })
      .finally(() => {
        delete preDistillInFlightByThread[tKey];
      });
  };

  const maybeRunLevel1PreDistill = (tKey, tId, metricsObj, driver, model, envId = "") => {
    if (!tId || !metricsObj || state.guardThreshold === "off") return;
    const pctRaw = typeof metricsObj.pct === "number" ? metricsObj.pct : metricsObj.pctRounded;
    if (pctRaw === null || pctRaw === undefined) return;
    const hi = Number(state.guardThreshold || 85);
    const lo = Math.max(50, hi - 15);
    if (pctRaw >= lo && pctRaw < hi) {
      runAutoPreDistill(tKey, tId, driver, model, envId);
    }
  };

  const fetchCcrStats = async (projectKey = "") => {
    if (typeof host.server?.call !== "function") return null;
    const pk = String(projectKey || "").trim();
    const isFilter = Boolean(pk);
    const reqSeq = isFilter ? ++ccrFilterReqSeq : ++ccrStatsReqSeq;
    try {
      const res = await host.server.call("ccr-stats", { projectKey: pk });
      if (!disposed && res && res.ok) {
        if (isFilter) {
          if (reqSeq === ccrFilterReqSeq) {
            state.ccrFilteredStats = res;
            state.ccrFilteredKey = pk;
            emit("memory");
          }
        } else if (reqSeq === ccrStatsReqSeq) {
          state.ccrStats = res;
          state.ccrStatsAt = Date.now();
          emit("memory");
        }
      }
      return res;
    } catch {
      return null;
    }
  };

  const recordHandoffLink = (childThreadId, info, childEnvId = "local") => {
    const cid = scopedThreadId(childEnvId, childThreadId).slice(0, 256);
    if (!cid || !info || !info.parentThreadId) return;
    state.handoffLinks = normHandoffLinks({
      ...(state.handoffLinks || {}),
      [cid]: { ...info, parentEnvId: normEnvId(info.parentEnvId), at: info.at || Date.now(), dismissed: Boolean(info.dismissed) },
    });
    safeSet(STORAGE_KEYS.handoffLinks, state.handoffLinks);
    emit();
  };

  const dismissHandoffLineage = (childThreadId, childEnvId = "local") => {
    const rawId = String(childThreadId || "").trim();
    if (!rawId || !state.handoffLinks) return;
    const e = normEnvId(childEnvId);
    const sId = scopedThreadId(e, rawId);
    const hitKey = Object.hasOwn(state.handoffLinks, sId)
      ? sId
      : e === "local" && Object.hasOwn(state.handoffLinks, rawId)
      ? rawId
      : "";
    if (!hitKey) return;
    state.handoffLinks = {
      ...state.handoffLinks,
      [hitKey]: { ...state.handoffLinks[hitKey], dismissed: true },
    };
    safeSet(STORAGE_KEYS.handoffLinks, state.handoffLinks);
    emit();
  };

  const foldHandoffParent = async (parentThreadId, parentEnvId = "local") => {
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    const pid = String(parentThreadId || "").trim();
    const pEnv = normEnvId(parentEnvId);
    if (!pid) return false;
    let archived = false;
    if (typeof host.agent?.archive === "function") {
      try {
        await host.agent.archive({ environmentId: pEnv, threadId: pid });
        archived = true;
      } catch {
        archived = false;
      }
    }
    const sPid = scopedThreadId(pEnv, pid);
    state.foldedHandoffThreads = normFoldedThreads([sPid, ...(state.foldedHandoffThreads || [])]);
    safeSet(STORAGE_KEYS.foldedHandoffThreads, state.foldedHandoffThreads);
    emit();
    showToast(
      archived
        ? tr("已归档旧会话", "Archived previous thread")
        : tr("已收起旧会话（可在「会话 → 已接力」找回）", "Folded previous thread (see Threads → Handed off)"),
      { durationMs: 3200 }
    );
    return true;
  };

  const unfoldHandoffThread = (threadId, envId = "local") => {
    const tid = String(threadId || "").trim();
    if (!tid) return;
    const e = normEnvId(envId);
    const sId = scopedThreadId(e, tid);
    const prev = state.foldedHandoffThreads || [];
    const next = prev.filter((id) => id !== sId && !(e === "local" && id === tid));
    if (next.length === prev.length) return;
    state.foldedHandoffThreads = next;
    safeSet(STORAGE_KEYS.foldedHandoffThreads, state.foldedHandoffThreads);
    emit();
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    showToast(tr("已还原旧会话至列表", "Restored thread to list"), { durationMs: 2200 });
  };

  const normalizeClientWs = (raw) => {
    let s = String(raw || "").trim().replace(/\\/g, "/").replace(/^\/([A-Za-z]:\/)/, "$1");
    while (s.length > 1 && s.endsWith("/") && !/^[A-Za-z]:\/$/.test(s)) s = s.slice(0, -1);
    if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
    return s;
  };

  const resolveActiveProjectInfo = (activeObj = state.active) => {
    const pid = activeObj?.projectId || "";
    const tid = activeObj?.threadId || "";
    const envId = normEnvId(activeObj?.environmentId);
    const scopeKey = tid ? `${envId}:${tid}` : "";
    const envPrefix = envId && !isLocalEnvId(envId) ? `${envId}::` : "";
    const tKey = activeObj?.threadKey || "";
    const projs = Array.isArray(projectsRef.current) ? projectsRef.current : [];
    const proj = pid
      ? projs.find((p) => p && (p.projectId === pid || p.id === pid) && (normEnvId(p.environmentId) === envId || (isLocalEnvId(envId) && isLocalEnvId(p.environmentId)))) || null
      : null;
    const threadsList = Array.isArray(threadsRef.current) ? threadsRef.current : [];
    const matched = findMatchingThread(threadsList, tid, envId);
    const authWs = scopeKey && typeof authWsByThread[scopeKey] === "string" ? authWsByThread[scopeKey].trim() : "";
    const worktreeWs =
      authWs ||
      (typeof activeObj?.worktreePath === "string" && activeObj.worktreePath.trim()) ||
      (typeof activeObj?.worktree_path === "string" && activeObj.worktree_path.trim()) ||
      (typeof matched?.worktreePath === "string" && matched.worktreePath.trim()) ||
      (typeof matched?.worktree_path === "string" && matched.worktree_path.trim()) ||
      (tKey && typeof state.xrayByThread?.[tKey]?.threadMeta?.worktree_path === "string" && state.xrayByThread[tKey].threadMeta.worktree_path.trim()) ||
      "";
    const wsRoot = worktreeWs || (typeof proj?.workspaceRoot === "string" ? proj.workspaceRoot.trim() : "");
    const normWs = wsRoot ? normalizeClientWs(wsRoot) : "";
    const baseName = normWs ? normWs.split("/").pop() || "" : "";
    const cacheKey = envPrefix + (normWs || pid || baseName || "");
    const cachedMem = cacheKey && state.projectMemoryByKey ? state.projectMemoryByKey[cacheKey] : null;
    const canonicalPk = (cachedMem && typeof cachedMem.projectKey === "string" && cachedMem.projectKey) || "";
    return {
      projectKey: (canonicalPk || baseName || pid || "").slice(0, 128),
      cacheKey,
      workspaceRoot: wsRoot,
      environmentId: envId,
      projectTitle: String(proj?.title || proj?.name || baseName || "").slice(0, 80),
    };
  };

  const markProjectMemorySeen = (cacheKey, updatedAt) => {
    const k = String(cacheKey || "").trim();
    const ts = String(updatedAt || "").trim();
    if (!k || !ts) return;
    if (state.seenMemoryByKey?.[k] === ts) return;
    state.seenMemoryByKey = { ...(state.seenMemoryByKey || {}), [k]: ts };
    emit("memory");
  };

  const fetchProjectMemory = async (projectKey = "", workspaceRoot = "", threadId = "", environmentId = "") => {
    if (disposed || typeof host.server?.call !== "function") return null;
    const pk = String(projectKey || "").trim();
    const ws = String(workspaceRoot || "").trim();
    const tid = String(threadId || "").trim();
    const envId = String(environmentId || state.active?.environmentId || "local").trim() || "local";
    const scopeKey = tid ? `${envId}:${tid}` : "";
    const envPrefix = envId && !isLocalEnvId(envId) ? `${envId}::` : "";
    if (!pk && !ws && !tid) return null;
    const normWs = ws ? normalizeClientWs(ws) : "";
    const cacheKey = envPrefix + (normWs || pk);
    const reqSeq = (pmemReqSeqByKey[cacheKey] || 0) + 1;
    pmemReqSeqByKey[cacheKey] = reqSeq;
    try {
      const res = await host.server.call("project-memory", { projectKey: ws ? "" : pk, workspaceRoot: ws, threadId: tid, environmentId: envId });
      if (disposed || pmemReqSeqByKey[cacheKey] !== reqSeq || !res || !res.ok) return null;
      const authWs = typeof res.authoritativeWorkspaceRoot === "string" ? res.authoritativeWorkspaceRoot.trim() : "";
      const authNormWs = authWs ? normalizeClientWs(authWs) : "";
      if (scopeKey) {
        if (authWs && isLocalEnvId(envId)) authWsByThread[scopeKey] = authWs;
        else delete authWsByThread[scopeKey];
      }
      const next = { ...(state.projectMemoryByKey || {}) };
      if (authNormWs) {
        next[envPrefix + authNormWs] = res.memory || null;
      } else {
        next[cacheKey] = res.memory || null;
        if (!ws && res.projectKey && res.projectKey !== (normWs || pk)) {
          next[envPrefix + res.projectKey] = res.memory || null;
        }
      }
      state.projectMemoryByKey = next;
      if (tid) proactivePmemFetchedByThread[`${envId}::${tid}`] = Date.now();
      emit("memory");
      return res.memory || null;
    } catch {
      return null;
    }
  };

  const mutateProjectMemory = async (opts = {}) => {
    if (disposed || typeof host.server?.call !== "function") return { ok: false, error: "unavailable", memory: null };
    const pk = String(opts?.projectKey || "").trim();
    const ws = String(opts?.workspaceRoot || "").trim();
    const tid = String(opts?.threadId || "").trim();
    const envId = String(opts?.environmentId || state.active?.environmentId || "local").trim() || "local";
    const envPrefix = envId && !isLocalEnvId(envId) ? `${envId}::` : "";
    const normWs = ws ? normalizeClientWs(ws) : "";
    const cacheKey = envPrefix + (normWs || pk);
    try {
      const res = await host.server.call("project-memory-mutate", {
        action: opts?.action,
        field: opts?.field,
        value: opts?.value,
        projectKey: ws ? "" : pk,
        workspaceRoot: ws,
        threadId: tid,
        environmentId: envId,
      });
      if (disposed || !res || !res.ok) return res || { ok: false, error: "mutate_failed", memory: null };
      const authWs = typeof res.authoritativeWorkspaceRoot === "string" ? res.authoritativeWorkspaceRoot.trim() : "";
      const authNormWs = authWs ? normalizeClientWs(authWs) : "";
      const next = { ...(state.projectMemoryByKey || {}) };
      const nextVal = res.memory || null;
      if (cacheKey) {
        pmemReqSeqByKey[cacheKey] = (pmemReqSeqByKey[cacheKey] || 0) + 1;
        next[cacheKey] = nextVal;
      }
      if (authNormWs) {
        const ak = envPrefix + authNormWs;
        pmemReqSeqByKey[ak] = (pmemReqSeqByKey[ak] || 0) + 1;
        next[ak] = nextVal;
      }
      if (res.projectKey) {
        const rk = envPrefix + res.projectKey;
        pmemReqSeqByKey[rk] = (pmemReqSeqByKey[rk] || 0) + 1;
        next[rk] = nextVal;
      }
      state.projectMemoryByKey = next;
      state.homeStudioStatsAt = 0;
      state.homeStudioStatsVersion = (state.homeStudioStatsVersion || 0) + 1;
      emit("memory");
      return res;
    } catch (err) {
      return { ok: false, error: String(err?.message || "mutate_failed"), memory: null };
    }
  };

  const pruneCcrCache = async (params = {}) => {
    if (typeof host.server?.call !== "function") return { ok: false, deletedCount: 0, stats: null };
    try {
      const reqParams = {
        ...params,
        environmentId: params?.environmentId ?? state.active?.environmentId ?? "local",
      };
      const res = await host.server.call("ccr-prune", reqParams);
      if (!disposed && res && res.ok) {
        const pk = String(reqParams?.projectKey || "").trim();
        if (pk && res.stats) {
          ccrFilterReqSeq += 1;
          state.ccrFilteredStats = res.stats;
          state.ccrFilteredKey = pk;
          state.ccrStatsAt = 0; // Mark global stale so next global refresh sees deletions
        } else if (res.stats) {
          ccrStatsReqSeq += 1;
          state.ccrStats = res.stats;
          state.ccrStatsAt = Date.now();
          state.ccrFilteredStats = null;
          state.ccrFilteredKey = "";
        }
        state.homeStudioStatsAt = 0;
        state.homeStudioStatsVersion = (state.homeStudioStatsVersion || 0) + 1;
        emit("memory");
      }
      return res || { ok: false, deletedCount: 0, stats: null };
    } catch {
      return { ok: false, deletedCount: 0, stats: null };
    }
  };

  const searchCcrCache = async (params = {}) => {
    if (typeof host.server?.call !== "function") return { ok: false, hits: [] };
    try {
      return await host.server.call("ccr-search", params);
    } catch {
      return { ok: false, hits: [] };
    }
  };

  const getMcpConfigSnippet = async (profile = "minimal") => {
    if (typeof host.server?.call === "function") {
      try {
        const res = await host.server.call("mcp-config-snippet", { profile });
        if (res && res.ok && res.snippet) return res;
      } catch {}
    }
    const safeProfile = profile === "full" ? "full" : "minimal";
    const agentRulesSnippet = [
      "## Prism Context Discipline",
      "- Run noisy builds/tests/logs via `prism_run` instead of dumping raw stdout; keep locked errors & refIds.",
      "- Recover exact omitted output on demand with `prism_retrieve({ refId })` or keyword search.",
      "- On session start or engine switch, read `prism_memory` (`action: \"read\"`); update verified facts & dead ends before handoff.",
    ].join("\n");
    return {
      ok: true,
      profile: safeProfile,
      agentRulesSnippet,
      snippet: JSON.stringify({ mcpServers: { prism_context: { command: "node", args: ["<path-to-t3code-prism>/mcp/prism-context-mcp.mjs", `--profile=${safeProfile}`] } } }, null, 2),
    };
  };

  const setSmartDistill = (on) => {
    const next = Boolean(on);
    if (state.smartDistill !== next) {
      state.smartDistill = next;
      safeSet(STORAGE_KEYS.smartDistill, next);
      emit();
    }
  };
  const setCapsuleBudgetPreset = (val) => {
    const next = normCapsuleBudgetPreset(val);
    if (state.capsuleBudgetPreset !== next) {
      state.capsuleBudgetPreset = next;
      safeSet(STORAGE_KEYS.capsuleBudgetPreset, next);
      emit();
    }
  };
  const setCacheBreakOpportunistic = (on) => {
    const next = Boolean(on);
    if (state.cacheBreakOpportunistic !== next) {
      state.cacheBreakOpportunistic = next;
      safeSet(STORAGE_KEYS.cacheBreakOpportunistic, next);
      emit();
    }
  };

  const setShowQuotaRow = (on) => { state.showQuotaRow = Boolean(on); safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow); emit(); };
  const setQuotaScope = (val) => {
    const next = normQuotaScope(val);
    if (state.quotaScope !== next) {
      state.quotaScope = next;
      safeSet(STORAGE_KEYS.quotaScope, next);
      emit();
    }
  };
  const setEyeCare = (on) => {
    const next = Boolean(on);
    if (state.eyeCare !== next) {
      state.eyeCare = next;
      safeSet(STORAGE_KEYS.eyeCare, next);
      emit();
    }
  };
  const toggleEyeCare = () => setEyeCare(!state.eyeCare);
  const setEyeCareTint = (val) => {
    const next = normEyeTint(val);
    state.eyeCareTint = next;
    safeSet(STORAGE_KEYS.eyeCareTint, next);
    emit();
  };
  const setEyeCareSoftInk = (on) => {
    const next = Boolean(on);
    if (state.eyeCareSoftInk !== next) {
      state.eyeCareSoftInk = next;
      safeSet(STORAGE_KEYS.eyeCareSoftInk, next);
      emit();
    }
  };
  const setEyeCareNight = (on) => {
    const next = Boolean(on);
    state.eyeCareNight = next;
    state.nightActive = next && isNightEyeHour();
    safeSet(STORAGE_KEYS.eyeCareNight, next);
    emit();
  };
  const setReadingPolish = (on) => {
    const next = Boolean(on);
    if (state.readingPolish !== next) {
      state.readingPolish = next;
      safeSet(STORAGE_KEYS.readingPolish, next);
      emit();
    }
  };
  const setReadingScale = (val) => {
    const next = normReadingScale(val);
    if (state.readingScale !== next) {
      state.readingScale = next;
      safeSet(STORAGE_KEYS.readingScale, next);
      emit();
    }
  };
  const setReadingMeasure = (val) => {
    const next = normReadingMeasure(val);
    if (state.readingMeasure !== next) {
      state.readingMeasure = next;
      safeSet(STORAGE_KEYS.readingMeasure, next);
      emit();
    }
  };
  const toggleFocusMode = () => {
    state.focusMode = !state.focusMode;
    emit();
    const tr = makeTr(typeof host.lang === "function" ? host.lang() : "zh");
    showToast(state.focusMode ? tr("已进入专注模式 (Alt+Shift+Z 还原)", "Focus mode on (Alt+Shift+Z)") : tr("已退出专注模式", "Focus mode off"), { durationMs: 1800 });
  };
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
      emit("ui");
      if (clean === "popover" && (!state.ccrStats || Date.now() - (state.ccrStatsAt || 0) > 30000)) {
        void fetchCcrStats();
      }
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
        composerSurface: state.composerSurface,
        composerBgScrim: state.composerBgScrim,
        homeGreetingName: state.homeGreetingName,
        homeHeatmapSpan: state.homeHeatmapSpan,
        eyeCare: state.eyeCare,
        eyeCareTint: state.eyeCareTint,
        eyeCareSoftInk: state.eyeCareSoftInk,
        eyeCareNight: state.eyeCareNight,
        readingPolish: state.readingPolish,
        readingScale: state.readingScale,
        readingMeasure: state.readingMeasure,
        quietDiff: state.quietDiff,
        quietSteps: state.quietSteps,
        tildeGuard: state.tildeGuard,
        uiRadius: state.uiRadius,
        codeFont: state.codeFont,
        codeLigatures: state.codeLigatures,
        codeLineNumbers: state.codeLineNumbers,
        userBubbleStyle: state.userBubbleStyle,
        thoughtTransMode: state.thoughtTransMode,
        thoughtTransProvider: state.thoughtTransProvider,
        thoughtTransEndpoint: sanitizeEndpointForExport(state.thoughtTransEndpoint),
        thoughtTransModel: state.thoughtTransModel,
        homeStudioMode: state.homeStudioMode,
        effortStyle: state.effortStyle,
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
        smartDistill: state.smartDistill,
        capsuleBudgetPreset: state.capsuleBudgetPreset,
        cacheBreakOpportunistic: state.cacheBreakOpportunistic,
        showQuotaRow: state.showQuotaRow,
        quotaScope: state.quotaScope,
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
      "composerSurface", "composerBgScrim", "homeGreetingName", "homeHeatmapSpan",
      "eyeCare", "eyeCareTint", "eyeCareSoftInk", "eyeCareNight", "readingPolish", "readingScale", "readingMeasure", "quietDiff", "quietSteps", "tildeGuard", "uiRadius", "codeFont", "codeLigatures", "codeLineNumbers", "userBubbleStyle", "thoughtTransMode", "thoughtTransProvider", "thoughtTransEndpoint", "thoughtTransModel", "homeStudioMode", "effortStyle",
      "prismBorders", "showQuickSnipBtn", "vialStyle", "toolbarTelemetry",
      "toolbarMetrics", "telemetryMode", "speedCardEnabled", "vialSensitivity",
      "accentTone", "rimMode", "rimIntensity", "guardThreshold", "autoCompact", "smartDistill", "capsuleBudgetPreset", "cacheBreakOpportunistic",
      "showQuotaRow", "quotaScope", "hiddenQuotaGroups", "popoverSections", "popCardMode",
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
    if (typeof obj.composerSurface === "string") {
      staged.composerSurface = obj.composerSurface === "image" ? "solid" : normComposerSurface(obj.composerSurface);
    }
    if (obj.composerBgScrim !== undefined) staged.composerBgScrim = normComposerBgScrim(obj.composerBgScrim);
    if (typeof obj.homeGreetingName === "string") staged.homeGreetingName = normGreetingName(obj.homeGreetingName);
    if (obj.homeHeatmapSpan !== undefined) staged.homeHeatmapSpan = normHeatmapSpan(obj.homeHeatmapSpan);
    if (typeof obj.eyeCare === "boolean") staged.eyeCare = obj.eyeCare;
    if (typeof obj.eyeCareTint === "string") staged.eyeCareTint = normEyeTint(obj.eyeCareTint);
    if (typeof obj.eyeCareSoftInk === "boolean") staged.eyeCareSoftInk = obj.eyeCareSoftInk;
    if (typeof obj.eyeCareNight === "boolean") staged.eyeCareNight = obj.eyeCareNight;
    if (typeof obj.readingPolish === "boolean") staged.readingPolish = obj.readingPolish;
    if (typeof obj.readingScale === "string") staged.readingScale = normReadingScale(obj.readingScale);
    if (typeof obj.readingMeasure === "string") staged.readingMeasure = normReadingMeasure(obj.readingMeasure);
    if (typeof obj.quietDiff === "boolean") staged.quietDiff = obj.quietDiff;
    if (typeof obj.quietSteps === "boolean") staged.quietSteps = obj.quietSteps;
    if (typeof obj.tildeGuard === "boolean") staged.tildeGuard = obj.tildeGuard;
    if (typeof obj.uiRadius === "string") staged.uiRadius = normUiRadius(obj.uiRadius);
    if (typeof obj.codeFont === "string") staged.codeFont = normCodeFont(obj.codeFont);
    if (typeof obj.codeLigatures === "boolean") staged.codeLigatures = obj.codeLigatures;
    if (typeof obj.codeLineNumbers === "boolean") staged.codeLineNumbers = obj.codeLineNumbers;
    if (typeof obj.userBubbleStyle === "string") staged.userBubbleStyle = normUserBubble(obj.userBubbleStyle);
    if (typeof obj.thoughtTransMode === "string") staged.thoughtTransMode = normTransMode(obj.thoughtTransMode);
    if (typeof obj.thoughtTransProvider === "string") staged.thoughtTransProvider = normTransProvider(obj.thoughtTransProvider);
    if (typeof obj.thoughtTransEndpoint === "string") staged.thoughtTransEndpoint = obj.thoughtTransEndpoint.trim().slice(0, 256);
    if (typeof obj.thoughtTransModel === "string") staged.thoughtTransModel = obj.thoughtTransModel.trim().slice(0, 128);
    if (typeof obj.homeStudioMode === "string") staged.homeStudioMode = normHomeStudioMode(obj.homeStudioMode);
    if (typeof obj.effortStyle === "string") staged.effortStyle = normEffortStyle(obj.effortStyle);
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
    if (typeof obj.smartDistill === "boolean") staged.smartDistill = obj.smartDistill;
    if (typeof obj.capsuleBudgetPreset === "string") staged.capsuleBudgetPreset = normCapsuleBudgetPreset(obj.capsuleBudgetPreset);
    if (typeof obj.cacheBreakOpportunistic === "boolean") staged.cacheBreakOpportunistic = obj.cacheBreakOpportunistic;
    if (typeof obj.showQuotaRow === "boolean") staged.showQuotaRow = obj.showQuotaRow;
    if (typeof obj.quotaScope === "string") staged.quotaScope = normQuotaScope(obj.quotaScope);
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
      // Never allow imported config JSON to enable external reasoning translation egress.
      nextMods.thoughtTranslate = false;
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

  const runImportPass = (staged) => {
    // Apply validated settings with fail-closed atomic single-key egress persistence.
    let anySyncFailed = false;
    let anyAsyncFailed = false;
    const pendingPromises = [];
    const writeField = (key, storageKey, nextVal, onApply = null, onRollback = null) => {
      const prevVal = state[key];
      state[key] = nextVal;
      if (onApply) onApply();
      const w = safeSet(storageKey, nextVal);
      const fSeq = w.writeSeq;
      if (!w.ok) {
        anySyncFailed = true;
        if (storageWriteSeq[storageKey] === fSeq) {
          state[key] = prevVal;
          if (onRollback) onRollback();
        }
        return { ok: false, promise: null, writeSeq: fSeq };
      }
      if (w.promise) {
        const tracked = w.promise.then((ok) => {
          if (!ok) {
            anyAsyncFailed = true;
            if (storageWriteSeq[storageKey] === fSeq) {
              state[key] = prevVal;
              if (onRollback) onRollback();
            }
          }
          return ok;
        });
        pendingPromises.push(tracked);
        return { ok: true, pending: true, promise: tracked, writeSeq: fSeq };
      }
      return w;
    };

    const prevTransOriginForImport = normTransEndpointOrigin(state.thoughtTransEndpoint);
    const touchesTransEgress = "thoughtTransProvider" in staged || "thoughtTransEndpoint" in staged;
    const touchesModsOrEgress = touchesTransEgress || "modules" in staged;
    const storedModsRead = readStorageChecked(STORAGE_KEYS.modules, null);
    const modulesStorageUnreadable =
      !storedModsRead.ok ||
      (storedModsRead.value !== null &&
        storedModsRead.value !== undefined &&
        (typeof storedModsRead.value !== "object" || Array.isArray(storedModsRead.value)));
    if (touchesModsOrEgress && modulesStorageUnreadable) {
      return { ok: false, pending: false, promise: null };
    }
    const preEgressAuth = readAuthoritativeEgress();
    if (touchesModsOrEgress && (!preEgressAuth.ok || preEgressAuth.corrupt)) {
      failClosedCorruptEgress();
      return { ok: false, pending: false, promise: null };
    }
    const hasProv = "thoughtTransProvider" in staged;
    const hasEp = "thoughtTransEndpoint" in staged;
    const shouldCommitEgress = Boolean(
      hasProv ||
        hasEp ||
        (staged.modules && (lastCommittedEgress.enabled || Boolean(preEgressAuth.rec && preEgressAuth.rec.enabled)))
    );
    const importStartModEnableSeq = modulesExternalEnableSeq;
    const stableModsSig = (obj) => {
      if (!obj || typeof obj !== "object" || Array.isArray(obj)) return String(obj);
      const keys = Object.keys(obj).sort();
      return JSON.stringify(keys.map((k) => [k, obj[k]]));
    };
    const storedModsSig = storedModsRead.value && typeof storedModsRead.value === "object" && !Array.isArray(storedModsRead.value)
      ? stableModsSig(storedModsRead.value)
      : "";
    const isModulesStillSafe = () => {
      if (disposed || modulesPendingEnableCount > 0) return false;
      if (modulesExternalEnableSeq !== importStartModEnableSeq) return false;
      const liveRead = readStorageChecked(STORAGE_KEYS.modules, null);
      if (!liveRead.ok) return false;
      const v = liveRead.value;
      if (v === null || v === undefined) return true;
      if (typeof v !== "object" || Array.isArray(v)) return false;
      if (stableModsSig(v) !== storedModsSig && Boolean(v.thoughtTranslate)) return false;
      return true;
    };
    const applyTransEgressFields = () => {
      let okLocal = true;
      const localPromises = [];
      const originChanged = hasEp && normTransEndpointOrigin(staged.thoughtTransEndpoint) !== prevTransOriginForImport;
      const persistImportedModsAfterEgress = () => {
        if (!staged.modules && !state.modules.thoughtTranslate && thoughtTranslatePersistedOff) return true;
        const prevMods = state.modules;
        const nextMods = staged.modules
          ? { ...staged.modules, thoughtTranslate: false }
          : { ...state.modules, thoughtTranslate: false };
        state.modules = nextMods;
        syncEffortSlot();
        const modWrite = persistModules(nextMods, { forcePersist: true });
        if (!modWrite.ok) {
          if (staged.modules) {
            anySyncFailed = true;
            const actualModSeq = modWrite.getWriteSeq ? modWrite.getWriteSeq() : modWrite.writeSeq;
            if (!actualModSeq || storageWriteSeq[STORAGE_KEYS.modules] === actualModSeq) {
              state.modules = { ...prevMods, thoughtTranslate: false };
              syncEffortSlot();
            }
            return false;
          }
          thoughtTranslatePersistedOff = false;
          return true;
        }
        if (modWrite.promise) {
          return modWrite.promise.then((mOk) => {
            if (!mOk) {
              if (staged.modules) {
                anyAsyncFailed = true;
                const actualModSeq = modWrite.getWriteSeq ? modWrite.getWriteSeq() : modWrite.writeSeq;
                if (!actualModSeq || storageWriteSeq[STORAGE_KEYS.modules] === actualModSeq) {
                  state.modules = { ...prevMods, thoughtTranslate: false };
                  syncEffortSlot();
                }
                return false;
              }
              thoughtTranslatePersistedOff = false;
              return true;
            }
            thoughtTranslatePersistedOff = true;
            return true;
          });
        }
        thoughtTranslatePersistedOff = true;
        return true;
      };
      const commitImportedEgress = () => {
        if (disposed || !isModulesStillSafe()) {
          anySyncFailed = true;
          anyAsyncFailed = true;
          okLocal = false;
          return { ok: false, promise: null };
        }
        const egNow = readAuthoritativeEgress();
        if (!egNow.ok || egNow.corrupt) {
          failClosedCorruptEgress();
          anySyncFailed = true;
          anyAsyncFailed = true;
          okLocal = false;
          return { ok: false, promise: null };
        }
        const baseProv = egNow.exists && egNow.rec ? egNow.rec.provider : lastCommittedEgress.provider;
        const baseEp = egNow.exists && egNow.rec ? egNow.rec.endpoint : lastCommittedEgress.endpoint;
        const nextProv = hasProv ? staged.thoughtTransProvider : baseProv;
        const nextEp = hasEp ? staged.thoughtTransEndpoint : baseEp;
        const cw = commitEgressAtomic(
          { provider: nextProv, endpoint: nextEp, enabled: false },
          { forcePersist: true }
        );
        if (!cw.ok) {
          anySyncFailed = true;
          anyAsyncFailed = true;
          okLocal = false;
          return { ok: false, promise: null };
        }
        if (cw.promise) {
          return {
            ok: true,
            promise: cw.promise.then((ok) => {
              if (!ok) {
                anyAsyncFailed = true;
                okLocal = false;
                return false;
              }
              if (!disposed) {
                state.thoughtTransProvider = nextProv;
                state.thoughtTransEndpoint = nextEp;
              }
              const mr = persistImportedModsAfterEgress();
              return mr && typeof mr.then === "function" ? mr : Boolean(mr);
            }),
          };
        }
        state.thoughtTransProvider = nextProv;
        state.thoughtTransEndpoint = nextEp;
        const mr = persistImportedModsAfterEgress();
        if (mr && typeof mr.then === "function") return { ok: true, promise: mr };
        if (!mr) okLocal = false;
        return { ok: Boolean(mr), promise: null };
      };
      if (shouldCommitEgress) {
        egressDraftSeq += 1;
        if (originChanged) {
          // Clear bound key BEFORE persisting new provider/endpoint origin so stale credentials can never bind cross-origin.
          const clr = persistThoughtAuth("", "");
          if (clr && clr.promise) {
            localPromises.push(
              clr.promise.then((clrOk) => {
                if (!clrOk || confirmedThoughtAuth.key !== "") {
                  anyAsyncFailed = true;
                  return false;
                }
                const rw = commitImportedEgress();
                return rw.promise ? rw.promise : rw.ok;
              })
            );
          } else if (clr && clr.ok === false) {
            anySyncFailed = true;
            okLocal = false;
          } else if (confirmedThoughtAuth.key !== "") {
            anySyncFailed = true;
            okLocal = false;
          } else {
            const rw = commitImportedEgress();
            if (rw.promise) localPromises.push(rw.promise);
          }
        } else {
          const rw = commitImportedEgress();
          if (rw.promise) localPromises.push(rw.promise);
        }
      }
      if ("thoughtTransModel" in staged) {
        const w = writeField("thoughtTransModel", STORAGE_KEYS.thoughtTransModel, staged.thoughtTransModel);
        if (!w.ok) okLocal = false;
        if (w.promise) localPromises.push(w.promise);
      }
      return {
        ok: okLocal,
        promise: localPromises.length ? Promise.all(localPromises).then((arr) => okLocal && arr.every(Boolean)) : null,
      };
    };

    if (shouldCommitEgress) {
      // Commit authoritative egress disable FIRST before writing modules storage (prevents R12 P1-5 split-brain).
      const er = applyTransEgressFields();
      if (er && er.ok === false && !er.promise) anySyncFailed = true;
      if (er.promise) pendingPromises.push(er.promise);
    } else if (staged.modules) {
      const prevMods = state.modules;
      const nextMods = { ...staged.modules, thoughtTranslate: false };
      state.modules = nextMods;
      syncEffortSlot();
      const modWrite = persistModules(nextMods, { forcePersist: true });
      if (!modWrite.ok) {
        anySyncFailed = true;
        thoughtTranslatePersistedOff = false;
        const actualModSeq = modWrite.getWriteSeq ? modWrite.getWriteSeq() : modWrite.writeSeq;
        if (!actualModSeq || storageWriteSeq[STORAGE_KEYS.modules] === actualModSeq) {
          state.modules = { ...prevMods, thoughtTranslate: false };
          syncEffortSlot();
        }
      } else if (modWrite.promise) {
        pendingPromises.push(
          modWrite.promise.then((modOk) => {
            if (!modOk) {
              anyAsyncFailed = true;
              thoughtTranslatePersistedOff = false;
              const actualModSeq = modWrite.getWriteSeq ? modWrite.getWriteSeq() : modWrite.writeSeq;
              if (!actualModSeq || storageWriteSeq[STORAGE_KEYS.modules] === actualModSeq) {
                state.modules = { ...prevMods, thoughtTranslate: false };
                syncEffortSlot();
              }
              return false;
            }
            thoughtTranslatePersistedOff = true;
            if ("thoughtTransModel" in staged) {
              const mw = writeField("thoughtTransModel", STORAGE_KEYS.thoughtTransModel, staged.thoughtTransModel);
              return mw.promise ? mw.promise : mw.ok;
            }
            return true;
          })
        );
      } else {
        thoughtTranslatePersistedOff = true;
        if ("thoughtTransModel" in staged) {
          writeField("thoughtTransModel", STORAGE_KEYS.thoughtTransModel, staged.thoughtTransModel);
        }
      }
    } else {
      const er = applyTransEgressFields();
      if (er && er.ok === false && !er.promise) anySyncFailed = true;
      if (er.promise) pendingPromises.push(er.promise);
    }

    if ("canvasBackdrop" in staged) writeField("canvasBackdrop", STORAGE_KEYS.canvasBackdrop, staged.canvasBackdrop);
    if ("backdropIntensity" in staged) writeField("backdropIntensity", STORAGE_KEYS.backdropIntensity, staged.backdropIntensity);
    if ("wallpaperScrim" in staged) writeField("wallpaperScrim", STORAGE_KEYS.wallpaperScrim, staged.wallpaperScrim);
    if ("composerSurface" in staged) writeField("composerSurface", STORAGE_KEYS.composerSurface, staged.composerSurface);
    if ("composerBgScrim" in staged) writeField("composerBgScrim", STORAGE_KEYS.composerBgScrim, staged.composerBgScrim);
    if ("homeGreetingName" in staged) writeField("homeGreetingName", STORAGE_KEYS.homeGreetingName, staged.homeGreetingName);
    if ("homeHeatmapSpan" in staged) writeField("homeHeatmapSpan", STORAGE_KEYS.homeHeatmapSpan, staged.homeHeatmapSpan);
    if ("eyeCare" in staged) writeField("eyeCare", STORAGE_KEYS.eyeCare, staged.eyeCare);
    if ("eyeCareTint" in staged) writeField("eyeCareTint", STORAGE_KEYS.eyeCareTint, staged.eyeCareTint);
    if ("eyeCareSoftInk" in staged) writeField("eyeCareSoftInk", STORAGE_KEYS.eyeCareSoftInk, staged.eyeCareSoftInk);
    if ("eyeCareNight" in staged) {
      const prevNight = state.nightActive;
      writeField(
        "eyeCareNight",
        STORAGE_KEYS.eyeCareNight,
        staged.eyeCareNight,
        () => { state.nightActive = staged.eyeCareNight && isNightEyeHour(); },
        () => { state.nightActive = prevNight; }
      );
    }
    if ("readingPolish" in staged) writeField("readingPolish", STORAGE_KEYS.readingPolish, staged.readingPolish);
    if ("readingScale" in staged) writeField("readingScale", STORAGE_KEYS.readingScale, staged.readingScale);
    if ("readingMeasure" in staged) writeField("readingMeasure", STORAGE_KEYS.readingMeasure, staged.readingMeasure);
    if ("quietDiff" in staged) writeField("quietDiff", STORAGE_KEYS.quietDiff, staged.quietDiff);
    if ("quietSteps" in staged) writeField("quietSteps", STORAGE_KEYS.quietSteps, staged.quietSteps);
    if ("tildeGuard" in staged) writeField("tildeGuard", STORAGE_KEYS.tildeGuard, staged.tildeGuard);
    if ("uiRadius" in staged) writeField("uiRadius", STORAGE_KEYS.uiRadius, staged.uiRadius);
    if ("codeFont" in staged) writeField("codeFont", STORAGE_KEYS.codeFont, staged.codeFont);
    if ("codeLigatures" in staged) writeField("codeLigatures", STORAGE_KEYS.codeLigatures, staged.codeLigatures);
    if ("codeLineNumbers" in staged) writeField("codeLineNumbers", STORAGE_KEYS.codeLineNumbers, staged.codeLineNumbers);
    if ("userBubbleStyle" in staged) writeField("userBubbleStyle", STORAGE_KEYS.userBubbleStyle, staged.userBubbleStyle);
    if ("thoughtTransMode" in staged) writeField("thoughtTransMode", STORAGE_KEYS.thoughtTransMode, staged.thoughtTransMode);
    if ("homeStudioMode" in staged) writeField("homeStudioMode", STORAGE_KEYS.homeStudioMode, staged.homeStudioMode);
    if ("effortStyle" in staged) writeField("effortStyle", STORAGE_KEYS.effortStyle, staged.effortStyle);
    if ("prismBorders" in staged) writeField("prismBorders", STORAGE_KEYS.prismBorders, staged.prismBorders);
    if ("showQuickSnipBtn" in staged) writeField("showQuickSnipBtn", STORAGE_KEYS.showQuickSnipBtn, staged.showQuickSnipBtn);
    if ("vialStyle" in staged) writeField("vialStyle", STORAGE_KEYS.vialStyle, staged.vialStyle);
    if ("toolbarTelemetry" in staged) writeField("toolbarTelemetry", STORAGE_KEYS.toolbarTelemetry, staged.toolbarTelemetry);
    if ("toolbarMetrics" in staged) writeField("toolbarMetrics", STORAGE_KEYS.toolbarMetrics, staged.toolbarMetrics);
    if ("telemetryMode" in staged) writeField("telemetryMode", STORAGE_KEYS.telemetryMode, staged.telemetryMode);
    if ("speedCardEnabled" in staged) writeField("speedCardEnabled", STORAGE_KEYS.speedCardEnabled, staged.speedCardEnabled);
    if ("vialSensitivity" in staged) writeField("vialSensitivity", STORAGE_KEYS.vialSensitivity, staged.vialSensitivity);
    if ("accentTone" in staged) writeField("accentTone", STORAGE_KEYS.accentTone, staged.accentTone);
    if ("rimMode" in staged) writeField("rimMode", STORAGE_KEYS.rimMode, staged.rimMode);
    if ("rimIntensity" in staged) writeField("rimIntensity", STORAGE_KEYS.rimIntensity, staged.rimIntensity);
    if ("guardThreshold" in staged) writeField("guardThreshold", STORAGE_KEYS.guardThreshold, staged.guardThreshold);
    if ("autoCompact" in staged) writeField("autoCompact", STORAGE_KEYS.autoCompact, staged.autoCompact);
    if ("smartDistill" in staged) writeField("smartDistill", STORAGE_KEYS.smartDistill, staged.smartDistill);
    if ("capsuleBudgetPreset" in staged) writeField("capsuleBudgetPreset", STORAGE_KEYS.capsuleBudgetPreset, staged.capsuleBudgetPreset);
    if ("cacheBreakOpportunistic" in staged) writeField("cacheBreakOpportunistic", STORAGE_KEYS.cacheBreakOpportunistic, staged.cacheBreakOpportunistic);
    if ("showQuotaRow" in staged) writeField("showQuotaRow", STORAGE_KEYS.showQuotaRow, staged.showQuotaRow);
    if ("quotaScope" in staged) writeField("quotaScope", STORAGE_KEYS.quotaScope, staged.quotaScope);
    if ("hiddenQuotaGroups" in staged) writeField("hiddenQuotaGroups", STORAGE_KEYS.hiddenQuotaGroups, staged.hiddenQuotaGroups);
    if ("popoverSections" in staged) {
      const prevTrend = state.popTrendOpen;
      const trendSec = staged.popoverSections.find((s) => s.id === "trend");
      const desiredTrend = "popTrendOpen" in staged ? staged.popTrendOpen : Boolean(trendSec && trendSec.visible);
      const prevSecs = state.popoverSections;
      const trendSeqBefore = storageWriteSeq[STORAGE_KEYS.popTrendOpen] || 0;
      state.popoverSections = staged.popoverSections;
      const swSec = safeSet(STORAGE_KEYS.popoverSections, staged.popoverSections);
      const secSeq = swSec.writeSeq;
      const rollbackSections = () => {
        if (storageWriteSeq[STORAGE_KEYS.popoverSections] !== secSeq) return false;
        state.popoverSections = prevSecs;
        if ((storageWriteSeq[STORAGE_KEYS.popTrendOpen] || 0) === trendSeqBefore) state.popTrendOpen = prevTrend;
        const rb = safeSet(STORAGE_KEYS.popoverSections, prevSecs);
        if (rb && rb.promise) return rb.promise.then(() => false, () => false);
        return false;
      };
      const writeTrendAfterSec = () => {
        const tw = writeField("popTrendOpen", STORAGE_KEYS.popTrendOpen, desiredTrend);
        if (!tw.ok) {
          anySyncFailed = true;
          return rollbackSections();
        }
        if (tw.promise) {
          return tw.promise.then((tOk) => {
            if (!tOk) {
              anyAsyncFailed = true;
              return rollbackSections();
            }
            return true;
          });
        }
        return true;
      };
      if (!swSec.ok) {
        anySyncFailed = true;
        if (storageWriteSeq[STORAGE_KEYS.popoverSections] === secSeq) {
          state.popoverSections = prevSecs;
          if ((storageWriteSeq[STORAGE_KEYS.popTrendOpen] || 0) === trendSeqBefore) state.popTrendOpen = prevTrend;
        }
      } else if (swSec.promise) {
        pendingPromises.push(
          swSec.promise.then((secOk) => {
            if (!secOk) {
              anyAsyncFailed = true;
              if (storageWriteSeq[STORAGE_KEYS.popoverSections] === secSeq) {
                state.popoverSections = prevSecs;
                if ((storageWriteSeq[STORAGE_KEYS.popTrendOpen] || 0) === trendSeqBefore) state.popTrendOpen = prevTrend;
              }
              return false;
            }
            return writeTrendAfterSec();
          })
        );
      } else {
        const trRes = writeTrendAfterSec();
        if (trRes && typeof trRes.then === "function") pendingPromises.push(trRes);
      }
    } else if ("popTrendOpen" in staged) {
      writeField("popTrendOpen", STORAGE_KEYS.popTrendOpen, staged.popTrendOpen);
    }
    if ("popCardMode" in staged) writeField("popCardMode", STORAGE_KEYS.popCardMode, staged.popCardMode);
    if ("draftAutoSave" in staged) writeField("draftAutoSave", STORAGE_KEYS.draftAutoSave, staged.draftAutoSave);
    if ("draftBadge" in staged) writeField("draftBadge", STORAGE_KEYS.draftBadge, staged.draftBadge);
    if ("lowQuotaRimBreath" in staged) writeField("lowQuotaRimBreath", STORAGE_KEYS.lowQuotaRimBreath, staged.lowQuotaRimBreath);
    if ("dockMode" in staged) writeField("dockMode", STORAGE_KEYS.dockMode, staged.dockMode);
    if ("dockWidth" in staged) writeField("dockWidth", STORAGE_KEYS.dockWidth, staged.dockWidth);
    if ("customSnippets" in staged) {
      const prevSnips = state.customSnippets;
      const sw = saveCustomSnippets(staged.customSnippets);
      const snipSeq = sw && sw.writeSeq;
      if (sw && !sw.ok) {
        anySyncFailed = true;
        if (storageWriteSeq[STORAGE_KEYS.customSnippets] === snipSeq) state.customSnippets = prevSnips;
      } else if (sw && sw.promise) {
        pendingPromises.push(
          sw.promise.then((ok) => {
            if (!ok) {
              anyAsyncFailed = true;
              if (storageWriteSeq[STORAGE_KEYS.customSnippets] === snipSeq) state.customSnippets = prevSnips;
            }
            return ok;
          })
        );
      }
    }
    emit();
    const outPromise = pendingPromises.length
      ? Promise.all(pendingPromises).then((arr) => {
          const ok = !anySyncFailed && !anyAsyncFailed && arr.every(Boolean);
          if (!ok && !disposed) emit();
          return { ok };
        })
      : null;
    return { ok: !anySyncFailed && !anyAsyncFailed, pending: pendingPromises.length > 0, promise: outPromise };
  };

  configImportActiveCount += 1;
  state.configImportBusy = true;
  const releaseImportLock = () => {
    configImportActiveCount = Math.max(0, configImportActiveCount - 1);
    if (configImportActiveCount === 0 && configImportQueue === null && state.configImportBusy) {
      state.configImportBusy = false;
      if (!disposed) emit();
    }
  };
  if (configImportQueue === null) {
    const res = runImportPass(staged);
    if (res.promise) {
      const tail = res.promise.finally(() => {
        if (configImportQueue === tail) configImportQueue = null;
        releaseImportLock();
      });
      configImportQueue = tail;
      return { ok: res.ok, pending: true, promise: tail };
    }
    releaseImportLock();
    return { ok: res.ok, pending: false, promise: null };
  }
  const prevQ = configImportQueue;
  const tail = prevQ
    .catch(() => {})
    .then(() => {
      const res = runImportPass(staged);
      return res.promise ? res.promise : { ok: res.ok };
    })
    .finally(() => {
      if (configImportQueue === tail) configImportQueue = null;
      releaseImportLock();
    });
  configImportQueue = tail;
  return { ok: true, pending: true, promise: tail };
  };

  const resetAppearanceConfig = () => {
    state.canvasBackdrop = "porcelain";
    state.backdropIntensity = "standard";
    state.wallpaperScrim = 80;
    state.composerSurface = "solid";
    state.composerBgScrim = 78;
    state.eyeCare = false;
    state.eyeCareTint = "mist";
    state.eyeCareSoftInk = true;
    state.eyeCareNight = false;
    state.nightActive = false;
    state.readingPolish = true;
    state.readingScale = "standard";
    state.readingMeasure = "wide";
    state.quietDiff = true;
    state.quietSteps = true;
    state.tildeGuard = true;
    state.uiRadius = "standard";
    state.codeFont = "default";
    state.codeLigatures = true;
    state.codeLineNumbers = true;
    state.userBubbleStyle = "native";
    state.effortStyle = "starlight";
    state.focusMode = false;
    state.accentTone = "cobalt";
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
    safeSet(STORAGE_KEYS.composerSurface, state.composerSurface);
    safeSet(STORAGE_KEYS.composerBgScrim, state.composerBgScrim);
    setComposerBgData("");
    safeSet(STORAGE_KEYS.eyeCare, state.eyeCare);
    safeSet(STORAGE_KEYS.eyeCareTint, state.eyeCareTint);
    safeSet(STORAGE_KEYS.eyeCareSoftInk, state.eyeCareSoftInk);
    safeSet(STORAGE_KEYS.eyeCareNight, state.eyeCareNight);
    safeSet(STORAGE_KEYS.readingPolish, state.readingPolish);
    safeSet(STORAGE_KEYS.readingScale, state.readingScale);
    safeSet(STORAGE_KEYS.readingMeasure, state.readingMeasure);
    safeSet(STORAGE_KEYS.quietDiff, state.quietDiff);
    safeSet(STORAGE_KEYS.quietSteps, state.quietSteps);
    safeSet(STORAGE_KEYS.tildeGuard, state.tildeGuard);
    safeSet(STORAGE_KEYS.uiRadius, state.uiRadius);
    safeSet(STORAGE_KEYS.codeFont, state.codeFont);
    safeSet(STORAGE_KEYS.codeLigatures, state.codeLigatures);
    safeSet(STORAGE_KEYS.codeLineNumbers, state.codeLineNumbers);
    safeSet(STORAGE_KEYS.userBubbleStyle, state.userBubbleStyle);
    safeSet(STORAGE_KEYS.effortStyle, state.effortStyle);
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
    const targetMods = { ...DEFAULT_MODULES };
    state.modules = { ...targetMods, thoughtTranslate: state.modules.thoughtTranslate };
    state.canvasBackdrop = "porcelain";
    state.backdropIntensity = "standard";
    state.wallpaperScrim = 80;
    state.composerSurface = "solid";
    state.composerBgScrim = 78;
    state.eyeCare = false;
    state.eyeCareTint = "mist";
    state.eyeCareSoftInk = true;
    state.eyeCareNight = false;
    state.nightActive = false;
    state.readingPolish = true;
    state.readingScale = "standard";
    state.readingMeasure = "wide";
    state.quietDiff = true;
    state.quietSteps = true;
    state.tildeGuard = true;
    state.uiRadius = "standard";
    state.codeFont = "default";
    state.codeLigatures = true;
    state.codeLineNumbers = true;
    state.userBubbleStyle = "native";
    state.thoughtTransMode = "bilingual";
    state.thoughtTransModel = "";
    state.thoughtTransApiKey = "";
    state.thoughtTransApiKeyOrigin = "";
    state.homeStudioMode = "auto";
    state.homeGreetingName = "";
    state.homeHeatmapSpan = "182";
    state.effortStyle = "starlight";
    state.focusMode = false;
    state.prismBorders = true;
    state.showQuickSnipBtn = false;
    state.vialStyle = "tube";
    state.toolbarTelemetry = true;
    state.toolbarMetrics = [...DEFAULT_METRICS];
    state.telemetryMode = "avg";
    state.speedCardEnabled = false;
    state.vialSensitivity = "normal";
    state.accentTone = "cobalt";
    state.rimMode = "ridge";
    state.rimIntensity = "standard";
    state.guardThreshold = "85";
    state.autoCompact = true;
    state.smartDistill = true;
    state.capsuleBudgetPreset = "auto";
    state.cacheBreakOpportunistic = true;
    state.showQuotaRow = true;
    state.quotaScope = "current";
    state.hiddenQuotaGroups = [];
    state.popoverSections = normSections(DEFAULT_SECTIONS);
    state.popCardMode = "vial";
    state.popTrendOpen = false;
    state.draftAutoSave = true;
    state.draftBadge = true;
    state.lowQuotaRimBreath = false;
    state.dockMode = "dock";
    state.dockWidth = 420;
    state.toolboxWide = false;
    state.dismissedGuards = {};
    state.lastAutoCompactStatusByThread = {};
    egressDraftSeq += 1;
    const egRes = commitEgressAtomic(
      { provider: "free", endpoint: "", enabled: false },
      { forcePersist: true, resetAllCorrupt: true, allowAfterDispose: true }
    );
    const finishReset = (egOk) => {
      if (egOk) {
        if (!disposed && egRes.seq === egressWriteSeq) {
          state.thoughtTransProvider = "free";
          state.thoughtTransEndpoint = "";
          state.modules = { ...targetMods, thoughtTranslate: false };
          thoughtTranslatePersistedOff = false;
        }
        const modWr = persistModules({ ...targetMods, thoughtTranslate: false }, { forcePersist: true });
        if (!disposed) {
          syncEffortSlot();
          emit();
        }
        if (modWr && modWr.promise) return modWr.promise.then(() => true, () => true);
        return true;
      }
      const authNow = readAuthoritativeEgress();
      const persistedEnabled =
        authNow.ok && !authNow.corrupt
          ? (authNow.exists && authNow.rec ? Boolean(authNow.rec.enabled) : Boolean(lastCommittedEgress.enabled))
          : false;
      const persistedProv =
        authNow.ok && !authNow.corrupt && authNow.exists && authNow.rec
          ? authNow.rec.provider
          : lastCommittedEgress.provider;
      const persistedEp =
        authNow.ok && !authNow.corrupt && authNow.exists && authNow.rec
          ? authNow.rec.endpoint
          : lastCommittedEgress.endpoint;
      if (!disposed && egRes.seq === egressWriteSeq) {
        state.thoughtTransProvider = persistedProv;
        state.thoughtTransEndpoint = persistedEp;
        state.modules = { ...targetMods, thoughtTranslate: persistedEnabled };
        thoughtTranslatePersistedOff = false;
      }
      if (!disposed) {
        persistModules({ ...targetMods, thoughtTranslate: persistedEnabled }, { forcePersist: true });
        syncEffortSlot();
        emit();
      }
      return false;
    };
    safeSet(STORAGE_KEYS.dismissedGuards, state.dismissedGuards);
    safeSet(STORAGE_KEYS.toolboxWide, state.toolboxWide);
    safeSet(STORAGE_KEYS.canvasBackdrop, state.canvasBackdrop);
    safeSet(STORAGE_KEYS.backdropIntensity, state.backdropIntensity);
    safeSet(STORAGE_KEYS.wallpaperScrim, state.wallpaperScrim);
    safeSet(STORAGE_KEYS.composerSurface, state.composerSurface);
    safeSet(STORAGE_KEYS.composerBgScrim, state.composerBgScrim);
    setComposerBgData("");
    safeSet(STORAGE_KEYS.eyeCare, state.eyeCare);
    safeSet(STORAGE_KEYS.eyeCareTint, state.eyeCareTint);
    safeSet(STORAGE_KEYS.eyeCareSoftInk, state.eyeCareSoftInk);
    safeSet(STORAGE_KEYS.eyeCareNight, state.eyeCareNight);
    safeSet(STORAGE_KEYS.readingPolish, state.readingPolish);
    safeSet(STORAGE_KEYS.readingScale, state.readingScale);
    safeSet(STORAGE_KEYS.readingMeasure, state.readingMeasure);
    safeSet(STORAGE_KEYS.quietDiff, state.quietDiff);
    safeSet(STORAGE_KEYS.quietSteps, state.quietSteps);
    safeSet(STORAGE_KEYS.tildeGuard, state.tildeGuard);
    safeSet(STORAGE_KEYS.uiRadius, state.uiRadius);
    safeSet(STORAGE_KEYS.codeFont, state.codeFont);
    safeSet(STORAGE_KEYS.codeLigatures, state.codeLigatures);
    safeSet(STORAGE_KEYS.codeLineNumbers, state.codeLineNumbers);
    safeSet(STORAGE_KEYS.userBubbleStyle, state.userBubbleStyle);
    safeSet(STORAGE_KEYS.thoughtTransMode, state.thoughtTransMode);
    safeSet(STORAGE_KEYS.thoughtTransModel, state.thoughtTransModel);
    persistThoughtAuth("", "");
    safeSet(STORAGE_KEYS.homeStudioMode, state.homeStudioMode);
    safeSet(STORAGE_KEYS.homeGreetingName, state.homeGreetingName);
    safeSet(STORAGE_KEYS.homeHeatmapSpan, state.homeHeatmapSpan);
    safeSet(STORAGE_KEYS.effortStyle, state.effortStyle);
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
    safeSet(STORAGE_KEYS.smartDistill, state.smartDistill);
    safeSet(STORAGE_KEYS.capsuleBudgetPreset, state.capsuleBudgetPreset);
    safeSet(STORAGE_KEYS.cacheBreakOpportunistic, state.cacheBreakOpportunistic);
    safeSet(STORAGE_KEYS.showQuotaRow, state.showQuotaRow);
    safeSet(STORAGE_KEYS.quotaScope, state.quotaScope);
    safeSet(STORAGE_KEYS.hiddenQuotaGroups, state.hiddenQuotaGroups);
    safeSet(STORAGE_KEYS.popoverSections, state.popoverSections);
    safeSet(STORAGE_KEYS.popCardMode, state.popCardMode);
    safeSet(STORAGE_KEYS.popTrendOpen, state.popTrendOpen);
    safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave);
    safeSet(STORAGE_KEYS.draftBadge, state.draftBadge);
    safeSet(STORAGE_KEYS.lowQuotaRimBreath, state.lowQuotaRimBreath);
    safeSet(STORAGE_KEYS.dockMode, state.dockMode);
    safeSet(STORAGE_KEYS.dockWidth, state.dockWidth);
    setWallpaperData("");
    if (!egRes.ok) {
      finishReset(false);
      return { ok: false, pending: false, promise: null };
    }
    if (egRes.promise) {
      const p = egRes.promise.then((ok) => finishReset(Boolean(ok)), () => finishReset(false));
      return { ok: true, pending: true, promise: p };
    }
    const okNow = finishReset(true);
    if (okNow && typeof okNow.then === "function") {
      return { ok: true, pending: true, promise: okNow };
    }
    return { ok: Boolean(okNow), pending: false, promise: null };
  };

  for (const [k, apply] of [
    [STORAGE_KEYS.modules, (v) => {
      const nextMods = normModules(v);
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt) {
        egressWriteSeq += 1;
        thoughtTranslatePersistedOff = false;
        state.modules = { ...nextMods, thoughtTranslate: false };
        syncEffortSlot();
        return;
      }
      if (eg.exists && eg.rec) {
        nextMods.thoughtTranslate = Boolean(state.modules.thoughtTranslate);
        state.modules = nextMods;
        syncEffortSlot();
        return;
      }
      if (nextMods.thoughtTranslate) {
        const liveR = readStorageChecked(STORAGE_KEYS.modules, null);
        if (
          !liveR.ok ||
          !liveR.value ||
          typeof liveR.value !== "object" ||
          Array.isArray(liveR.value) ||
          !Boolean(liveR.value.thoughtTranslate)
        ) {
          return;
        }
        modulesExternalEnableSeq += 1;
      } else {
        egressWriteSeq += 1;
      }
      if (isConfigImportLocked() && nextMods.thoughtTranslate) {
        thoughtTranslatePersistedOff = false;
        state.modules = { ...nextMods, thoughtTranslate: false };
      } else {
        state.modules = nextMods;
        thoughtTranslatePersistedOff = !state.modules.thoughtTranslate;
      }
      syncEffortSlot();
    }],
    [STORAGE_KEYS.canvasBackdrop, (v) => (state.canvasBackdrop = normBackdrop(v))],
    [STORAGE_KEYS.backdropIntensity, (v) => (state.backdropIntensity = normBgIntensity(v))],
    [STORAGE_KEYS.wallpaperScrim, (v) => (state.wallpaperScrim = normScrim(v))],
    [STORAGE_KEYS.eyeCare, (v) => (state.eyeCare = v === true)],
    [STORAGE_KEYS.eyeCareTint, (v) => (state.eyeCareTint = normEyeTint(v))],
    [STORAGE_KEYS.eyeCareSoftInk, (v) => (state.eyeCareSoftInk = v !== false)],
    [STORAGE_KEYS.eyeCareNight, (v) => { state.eyeCareNight = v === true; state.nightActive = state.eyeCareNight && isNightEyeHour(); }],
    [STORAGE_KEYS.readingPolish, (v) => (state.readingPolish = v !== false)],
    [STORAGE_KEYS.readingScale, (v) => (state.readingScale = normReadingScale(v))],
    [STORAGE_KEYS.readingMeasure, (v) => (state.readingMeasure = normReadingMeasure(v))],
    [STORAGE_KEYS.quietDiff, (v) => (state.quietDiff = v !== false)],
    [STORAGE_KEYS.quietSteps, (v) => (state.quietSteps = v !== false)],
    [STORAGE_KEYS.tildeGuard, (v) => (state.tildeGuard = v !== false)],
    [STORAGE_KEYS.uiRadius, (v) => (state.uiRadius = normUiRadius(v))],
    [STORAGE_KEYS.codeFont, (v) => (state.codeFont = normCodeFont(v))],
    [STORAGE_KEYS.codeLigatures, (v) => (state.codeLigatures = v !== false)],
    [STORAGE_KEYS.codeLineNumbers, (v) => (state.codeLineNumbers = v !== false)],
    [STORAGE_KEYS.userBubbleStyle, (v) => (state.userBubbleStyle = normUserBubble(v))],
    [STORAGE_KEYS.thoughtTransMode, (v) => (state.thoughtTransMode = normTransMode(v))],
    [STORAGE_KEYS.thoughtTransEgress, () => {
      if (isConfigImportLocked()) return false;
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt) {
        egressWriteSeq += 1;
        thoughtTranslatePersistedOff = false;
        state.modules = { ...state.modules, thoughtTranslate: false };
        return true;
      }
      if (!eg.exists || !eg.rec) return false;
      if (ownEgressWriteIds.has(eg.rec.writeId)) return false;
      if (eg.rec.rev < lastCommittedEgress.rev) return false;
      if (eg.rec.writeId !== lastCommittedEgress.writeId) {
        egressWriteSeq += 1;
      }
      lastCommittedEgress = {
        provider: eg.rec.provider,
        endpoint: eg.rec.endpoint,
        enabled: Boolean(eg.rec.enabled),
        rev: eg.rec.rev,
        ts: eg.rec.ts,
        writeId: eg.rec.writeId || "",
      };
      state.thoughtTransProvider = eg.rec.provider;
      state.thoughtTransEndpoint = eg.rec.endpoint;
      state.modules = { ...state.modules, thoughtTranslate: Boolean(eg.rec.enabled) };
      thoughtTranslatePersistedOff = !state.modules.thoughtTranslate;
      return true;
    }],
    [STORAGE_KEYS.thoughtTransProvider, (v) => {
      if (isConfigImportLocked()) return false;
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt || eg.exists) return false;
      const incoming = normTransProvider(v);
      const liveR = readStorageChecked(STORAGE_KEYS.thoughtTransProvider, "free");
      if (!liveR.ok || normTransProvider(liveR.value) !== incoming) return false;
      egressWriteSeq += 1;
      state.thoughtTransProvider = incoming;
      lastCommittedEgress.provider = incoming;
      return true;
    }],
    [STORAGE_KEYS.thoughtTransEndpoint, (v) => {
      if (isConfigImportLocked()) return false;
      const eg = readAuthoritativeEgress();
      if (!eg.ok || eg.corrupt || eg.exists) return false;
      const incoming = String(v || "").slice(0, 256);
      const liveR = readStorageChecked(STORAGE_KEYS.thoughtTransEndpoint, "");
      if (!liveR.ok || String(liveR.value || "").slice(0, 256) !== incoming) return false;
      egressWriteSeq += 1;
      state.thoughtTransEndpoint = incoming;
      lastCommittedEgress.endpoint = incoming;
      return true;
    }],
    [STORAGE_KEYS.thoughtTransModel, (v) => (state.thoughtTransModel = String(v || "").slice(0, 128))],
    [STORAGE_KEYS.thoughtTransAuth, (v) => applyThoughtAuthFromStorage(v)],
    [STORAGE_KEYS.homeStudioMode, (v) => (state.homeStudioMode = normHomeStudioMode(v))],
    [STORAGE_KEYS.homeGreetingName, (v) => (state.homeGreetingName = normGreetingName(v))],
    [STORAGE_KEYS.homeHeatmapSpan, (v) => (state.homeHeatmapSpan = normHeatmapSpan(v))],
    [STORAGE_KEYS.composerSurface, (v) => (state.composerSurface = normComposerSurface(v))],
    [STORAGE_KEYS.composerBgScrim, (v) => (state.composerBgScrim = normComposerBgScrim(v))],
    [STORAGE_KEYS.composerBgData, (v) => {
      if (composerBgInFlight > 0 || composerBgQueue !== null) return false;
      const clean = normComposerBgData(v);
      if (clean && composerBgRejectedData && clean === composerBgRejectedData) return false;
      let cbOverride = "";
      try {
        cbOverride = typeof localStorage !== "undefined" ? localStorage.getItem("t3p:composerBgOverride") || "" : "";
      } catch {}
      if (cbOverride === "cleared" && clean) return false;
      if (cbOverride === "local" || composerBgLocalFallback) {
        try {
          const localVal = typeof localStorage !== "undefined" ? normComposerBgData(localStorage.getItem("t3p:composerBgData") || "") : "";
          if (localVal && clean !== localVal) return false;
        } catch {}
      }
      if (typeof host.storage?.get === "function") {
        const liveR = readStorageChecked(STORAGE_KEYS.composerBgData, "");
        if (!liveR.ok) return false;
        const live = normComposerBgData(liveR.value);
        if (live !== clean) return false;
      }
      composerBgLocalFallback = false;
      composerBgOpSeq += 1;
      state.composerBgData = clean;
      return true;
    }],
    [STORAGE_KEYS.effortStyle, (v) => (state.effortStyle = normEffortStyle(v))],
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
    [STORAGE_KEYS.smartDistill, (v) => (state.smartDistill = v !== false)],
    [STORAGE_KEYS.capsuleBudgetPreset, (v) => (state.capsuleBudgetPreset = normCapsuleBudgetPreset(v))],
    [STORAGE_KEYS.cacheBreakOpportunistic, (v) => (state.cacheBreakOpportunistic = v !== false)],
    [STORAGE_KEYS.showQuotaRow, (v) => (state.showQuotaRow = v !== false)],
    [STORAGE_KEYS.quotaScope, (v) => (state.quotaScope = normQuotaScope(v))],
    [STORAGE_KEYS.hiddenQuotaGroups, (v) => (state.hiddenQuotaGroups = normHiddenPools(v))],
    [STORAGE_KEYS.popoverSections, (v) => (state.popoverSections = normSections(v))],
    [STORAGE_KEYS.popCardMode, (v) => (state.popCardMode = normPopCardMode(v))],
    [STORAGE_KEYS.popTrendOpen, (v) => (state.popTrendOpen = v === true)],
    [STORAGE_KEYS.dockMode, (v) => (state.dockMode = normDockMode(v))],
    [STORAGE_KEYS.dockWidth, (v) => (state.dockWidth = normDockWidth(v))],
    [STORAGE_KEYS.toolboxWide, (v) => (state.toolboxWide = Boolean(v))],
    [STORAGE_KEYS.customSnippets, (v) => (state.customSnippets = Array.isArray(v) ? v : [])],
    [STORAGE_KEYS.dismissedGuards, (v) => (state.dismissedGuards = normDismissedGuards(v))],
    [STORAGE_KEYS.handoffLinks, (v) => (state.handoffLinks = normHandoffLinks(v))],
    [STORAGE_KEYS.foldedHandoffThreads, (v) => (state.foldedHandoffThreads = normFoldedThreads(v))],
    [STORAGE_KEYS.draftVault, (v) => (state.draftVault = t3pTruncateVault(v || {}))],
  ]) {
    try {
      const unsub = host.storage?.subscribe?.(k, (val) => {
        if (disposed) return;
        const applied = apply(val);
        if (
          (k === STORAGE_KEYS.thoughtTransAuth ||
            k === STORAGE_KEYS.thoughtTransEgress ||
            k === STORAGE_KEYS.thoughtTransProvider ||
            k === STORAGE_KEYS.thoughtTransEndpoint ||
            k === STORAGE_KEYS.composerBgData) &&
          applied === false
        ) {
          return;
        }
        emit();
      });
      if (typeof unsub === "function") storageUnsubs.push(unsub);
    } catch {}
  }

  // ---------- 1. Lightweight chat.overlay observer + 4-layer speed & cache-break tracker ----------
  const observeActiveChat = (chatProps) => {
    if (!chatProps || chatProps.embedded) return;
    lastChatProps = chatProps;
    const nextKey = chatProps?.threadKey || "__global__";
    const nextModel = chatProps?.model || "";
    const nextDriver = chatProps?.driver || "";
    const nextEnvId = normEnvId(chatProps?.environmentId);
    if (!serverLocalEnvId && nextEnvId && nextEnvId !== "local") ensureLocalEnvId(true);
    const curThreadId = chatProps?.threadId || "";
    const nextEdgeKey = makeEdgeKey(nextEnvId, curThreadId, nextKey);
    const prevIdentity = lastObservedIdentityByKey[nextKey];
    const identitySwapped = Boolean(prevIdentity && prevIdentity !== nextEdgeKey);
    lastObservedIdentityByKey[nextKey] = nextEdgeKey;

    if (lastThreadKey && lastThreadKey !== nextKey) {
      if (autoHandoffDeferTimer && typeof window !== "undefined" && typeof window.clearTimeout === "function") {
        window.clearTimeout(autoHandoffDeferTimer);
        autoHandoffDeferTimer = 0;
      }
      if (state.draftAutoSave && lastDraftThreadKey === lastThreadKey && lastDraftSeen.trim()) {
        saveDraftSnapshot(lastThreadKey, lastDraftSeen, state.active?.model || state.active?.driver || "", "auto", lastDraftSeq);
      }
      const droppedPend = pendingTurnEndAutoEvalByThread[lastThreadKey];
      if (droppedPend) {
        if (staleTelemetrySeqByThread[lastThreadKey] === droppedPend.turnSeq) {
          delete staleTelemetrySeqByThread[lastThreadKey];
        }
        delete pendingTurnEndAutoEvalByThread[lastThreadKey];
      }
      lastDraftSeen = "";
      lastDraftThreadKey = null;
      lastDraftSeq = 0;
    } else if (identitySwapped) {
      const droppedSwapPend = pendingTurnEndAutoEvalByThread[nextKey];
      if (droppedSwapPend) {
        if (staleTelemetrySeqByThread[nextKey] === droppedSwapPend.turnSeq) {
          delete staleTelemetrySeqByThread[nextKey];
        }
        delete pendingTurnEndAutoEvalByThread[nextKey];
      }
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
    const matchedThread = findMatchingThread(threadsList, curThreadId, nextEnvId);
    const chatModelInfo = resolveCanonicalModel(chatProps, matchedThread);
    const chatDriverInfo = resolveCanonicalDriver(chatProps, matchedThread);
    const chatProjInfo = resolveCanonicalProject(chatProps, matchedThread);
    const effectiveModel = chatModelInfo.effectiveModel;
    const effectiveDriver = chatDriverInfo.effectiveDriver;
    const effProjId = chatProjInfo.effectiveProjectId;

    const prePrevRoute = state.routeByThread[nextKey] || null;
    const preRouteSwitched = Boolean(
      prePrevRoute &&
        ((effectiveDriver && prePrevRoute.currentDriver && prePrevRoute.currentDriver.toLowerCase() !== effectiveDriver.toLowerCase()) ||
          (effectiveModel && prePrevRoute.currentModel && prePrevRoute.currentModel.toLowerCase() !== effectiveModel.toLowerCase()))
    );
    const matchedDriver = String(matchedThread?.driver || matchedThread?.defaultProvider || "").trim().toLowerCase();
    const threadRouteMatches = Boolean(
      matchedThread &&
        !preRouteSwitched &&
        (!prePrevRoute?.switched ||
          (Boolean(matchedThread.model) &&
            Boolean(effectiveModel) &&
            matchedThread.model.toLowerCase() === effectiveModel.toLowerCase())) &&
        (!matchedThread.model || !effectiveModel || matchedThread.model.toLowerCase() === effectiveModel.toLowerCase()) &&
        (!matchedDriver || !effectiveDriver || matchedDriver === effectiveDriver.toLowerCase())
    );
    const errCandidates = threadRouteMatches
      ? [chatProps?.error, matchedThread?.lastError, matchedThread?.error]
      : [chatProps?.error];
    if (
      typeof t3pIsCompactUnsupportedError === "function" &&
      errCandidates.some((e) => e && t3pIsCompactUnsupportedError(e))
    ) {
      setUnsupportedCompact(nextKey, effectiveDriver, effectiveModel);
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
        pendingCompactDrop: Boolean(activeEntry?.active && (activeEntry?.compEnded || activeEntry?.sending === false)),
        pendingCompactBase: activeEntry?.baseTokens || 0,
      }
    );
    wasCompactingByThread[nextKey] = compacting;
    if (histRes.changed) {
      state.historyByThread = { ...state.historyByThread, [nextKey]: histRes.history };
      if (histRes.compacted) {
        state.compactionsByThread = { ...state.compactionsByThread, [nextKey]: histRes.compactions };
        delete autoCompactBlockedTokens[nextKey];
        const postMaxTok =
          Number(chatProps?.context?.maxTokens) ||
          Number(state.telemetryByThread?.[nextKey]?.latestWindowMaxTokens) ||
          (typeof t3pInferModelMaxTokens === "function" ? t3pInferModelMaxTokens(effectiveModel || effectiveDriver) : 0) ||
          0;
        const postPct = postMaxTok > 0 && curUsedTokens > 0 ? (curUsedTokens / postMaxTok) * 100 : null;
        const safeResetLine = Math.min(72, Math.max(50, (Number(state.guardThreshold) || 85) - 12));
        if (postPct !== null && postPct < safeResetLine) {
          delete lastCompactAtByThread[nextKey];
        }
        clearGuardDismiss(nextKey);
        setAutoStatus(nextKey, true);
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
            { durationMs: 2000 }
          );
        }
      }
      persistHistoryCache();
    }
    if (prevWasComp && !compacting && !histRes.compacted && activeEntry?.active) {
      setAutoCompactEntry(nextKey, { ...activeEntry, compEnded: true, baseTokens: effectiveBaseTokens }, 8000);
    } else if (compacting && activeEntry?.active && !activeEntry.baseTokens && effectiveBaseTokens > 0) {
      state.autoCompactByThread = {
        ...state.autoCompactByThread,
        [nextKey]: { ...activeEntry, baseTokens: effectiveBaseTokens },
      };
    }

    const prevRoute = state.routeByThread[nextKey] || null;
    const nextRoute = t3pTrackRoute(prevRoute, effectiveDriver, effectiveModel);
    const routeChanged = nextRoute !== prevRoute;
    if (routeChanged && nextRoute) {
      state.routeByThread = { ...state.routeByThread, [nextKey]: nextRoute };
      bumpTurnGen(nextEdgeKey);
    }
    const threadSwitched = lastFetchedThreadKey !== nextKey || identitySwapped;
    if (routeChanged || threadSwitched) {
      syncRouteUnsupportedState(nextKey, effectiveDriver, effectiveModel);
    }

    const liveChatFlags = getThreadStateFlags(matchedThread, chatProps);
    const effectiveWorking = liveChatFlags.busy;
    const turnFailed = liveChatFlags.failed;
    const working = Boolean(chatProps?.working);
    const wasWorking = Boolean(lastWorkingByThread[nextEdgeKey]);
    lastWorkingByThread[nextEdgeKey] = effectiveWorking;
    if (!wasWorking && effectiveWorking) {
      turnStartedAtByThread[nextEdgeKey] = Date.now();
      turnStartOrdinalByThread[nextEdgeKey] = Math.max(
        Number(state.telemetryByThread?.[nextKey]?.latestOrdinal) || 0,
        expectedMinOrdinalByThread[nextEdgeKey] || 0
      );
      bumpTurnGen(nextEdgeKey);
    } else if (wasWorking && !effectiveWorking) {
      bumpTurnGen(nextEdgeKey);
    }
    if (!wasWorking && effectiveWorking && !compacting && !prevWasComp) {
      delete turnHadCompactionByThread[nextEdgeKey];
    }
    if ((effectiveWorking || wasWorking || compacting) && (compacting || histRes.compacted || state.autoCompactByThread?.[nextKey]?.active)) {
      turnHadCompactionByThread[nextEdgeKey] = true;
    }

    const prevSpeed = state.speedStats;
    const nextSpeed = speedTracker
      ? speedTracker.observe({ threadKey: nextKey, working: effectiveWorking, context: chatProps?.context || null, model: effectiveModel || effectiveDriver })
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
    const nextBranch =
      (typeof chatProps?.branch === "string" && chatProps.branch.trim()) ||
      (typeof matchedThread?.branch === "string" && matchedThread.branch.trim()) ||
      null;
    const nextWorktreePath =
      (typeof chatProps?.worktreePath === "string" && chatProps.worktreePath.trim()) ||
      (typeof chatProps?.worktree_path === "string" && chatProps.worktree_path.trim()) ||
      (typeof matchedThread?.worktreePath === "string" && matchedThread.worktreePath.trim()) ||
      (typeof matchedThread?.worktree_path === "string" && matchedThread.worktree_path.trim()) ||
      null;
    const nextSubagentsActive = hasActiveSubagent(chatProps?.subagents);
    const nextProviderInstanceId = chatProps?.providerInstanceId || null;
    const nextRunStatus = chatProps?.runStatus || null;
    const same =
      prev &&
      prev.threadKey === nextKey &&
      prev.threadId === (chatProps?.threadId || null) &&
      prev.environmentId === (chatProps?.environmentId || null) &&
      prev.projectId === (chatProps?.projectId || null) &&
      prev.worktreePath === nextWorktreePath &&
      prev.model === (nextModel || null) &&
      prev.driver === (nextDriver || null) &&
      prev.providerInstanceId === nextProviderInstanceId &&
      prev.runStatus === nextRunStatus &&
      prev.subagentsActive === nextSubagentsActive &&
      prev.branch === nextBranch &&
      prev.working === working &&
      prev.compacting === compacting &&
      prev.awaiting === (chatProps?.awaiting || null) &&
      prev.error === (chatProps?.error || null) &&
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
        worktreePath: nextWorktreePath,
        worktree_path: nextWorktreePath,
        model: nextModel || null,
        driver: nextDriver || null,
        providerInstanceId: nextProviderInstanceId,
        runStatus: nextRunStatus,
        subagentsActive: nextSubagentsActive,
        subagents: Array.isArray(chatProps?.subagents) ? chatProps.subagents : null,
        branch: nextBranch,
        working,
        compacting,
        awaiting: chatProps?.awaiting || null,
        error: chatProps?.error || null,
        context: chatProps?.context || null,
      };
      emit();
    }

    const nextThreadId = chatProps?.threadId || null;
    const isHostCompact = Boolean(prevWasComp || compacting || histRes.compacted);
    const isCompactTurn = Boolean(
      isHostCompact ||
        state.autoCompactByThread?.[nextKey]?.active ||
        turnHadCompactionByThread[nextEdgeKey]
    );
    const curUsedTok = Number(chatProps?.context?.usedTokens) || 0;
    const prevUsedTok = prevUsedTokensByThread[nextEdgeKey] || 0;
    prevUsedTokensByThread[nextEdgeKey] = curUsedTok;
    if (effectiveWorking || turnFailed || isCompactTurn) {
      delete turnSettledAtByThread[nextEdgeKey];
      if (turnFailed || isHostCompact) bumpTurnGen(nextEdgeKey);
      if (pendingTurnEndAutoEvalByThread[nextKey]) {
        delete pendingTurnEndAutoEvalByThread[nextKey];
        staleTelemetrySeqByThread[nextKey] = ++telemetryTurnSeq;
      }
    } else if (wasWorking) {
      turnSettledAtByThread[nextEdgeKey] = Date.now();
      const baseOrd = Object.hasOwn(turnStartOrdinalByThread, nextEdgeKey)
        ? turnStartOrdinalByThread[nextEdgeKey]
        : Number(state.telemetryByThread?.[nextKey]?.latestOrdinal) || 0;
      turnBaselineOrdinalByThread[nextEdgeKey] = baseOrd;
      expectedMinOrdinalByThread[nextEdgeKey] = Math.max(expectedMinOrdinalByThread[nextEdgeKey] || 0, baseOrd + 1);
      delete turnStartOrdinalByThread[nextEdgeKey];
    }
    const settledAt = turnSettledAtByThread[nextEdgeKey] || 0;
    const lateUsageSettled = !wasWorking && settledAt > 0 && Date.now() - settledAt <= 12000 && curUsedTok > prevUsedTok && curUsedTok > 0;
    if (settledAt > 0 && Date.now() - settledAt > 12000) {
      delete turnSettledAtByThread[nextEdgeKey];
    }
    const bgTk = curThreadId ? `${nextEnvId}\0${curThreadId}` : "";
    const bgDoneAt = bgTk ? bgJustFinishedAtByThread[bgTk] || 0 : 0;
    const bgJustFinished = Boolean(
      bgDoneAt > 0 && Date.now() - bgDoneAt <= 600000 && !effectiveWorking && !turnFailed && !isCompactTurn
    );
    if (bgTk && (effectiveWorking || turnFailed || isCompactTurn || (bgDoneAt > 0 && Date.now() - bgDoneAt > 600000))) {
      delete bgJustFinishedAtByThread[bgTk];
    }
    if (wasWorking && !effectiveWorking && !turnFailed && !isCompactTurn) {
      completedTurnsByThread[nextEdgeKey] = (completedTurnsByThread[nextEdgeKey] || 0) + 1;
    }
    const hasRouteConflict = Boolean(chatModelInfo.conflict || chatDriverInfo.conflict || chatProjInfo.conflict);
    if ((wasWorking || lateUsageSettled || bgJustFinished) && !effectiveWorking && !turnFailed && !isCompactTurn && !hasRouteConflict && state.autoCompact && typeof t3pShouldAutoCompact === "function") {
      if (bgTk && bgJustFinished) delete bgJustFinishedAtByThread[bgTk];
      const curTel = state.telemetryByThread[nextKey] || null;
      const rawHostUsed = chatProps?.context?.usedTokens;
      const hasLiveHostUsed =
        typeof t3pParsePositiveTokens === "function"
          ? t3pParsePositiveTokens(rawHostUsed) !== null
          : typeof rawHostUsed === "number" && Number.isFinite(rawHostUsed) && rawHostUsed > 0;
      if (!hasLiveHostUsed && nextThreadId) {
        const evalSeq = ++telemetryTurnSeq;
        const baseOrd = Object.hasOwn(turnBaselineOrdinalByThread, nextEdgeKey)
          ? turnBaselineOrdinalByThread[nextEdgeKey]
          : Number(curTel?.latestOrdinal) || 0;
        staleTelemetrySeqByThread[nextKey] = evalSeq;
        pendingTurnEndAutoEvalByThread[nextKey] = {
          turnSeq: evalSeq,
          edgeKey: nextEdgeKey,
          turnGen: turnGenerationByThread[nextEdgeKey] || 0,
          threadId: nextThreadId,
          environmentId: nextEnvId,
          prevOrdinal: baseOrd,
          minOrdinal: Math.max(expectedMinOrdinalByThread[nextEdgeKey] || 1, baseOrd + 1),
          turnStartedAt: turnStartedAtByThread[nextEdgeKey] || 0,
          driver: effectiveDriver,
          model: effectiveModel,
          projectId: effProjId,
        };
      } else {
        const curMetrics = t3pComputeContextMetrics(chatProps?.context || null, state.historyByThread[nextKey] || [], "", {
          model: effectiveModel || effectiveDriver,
          guardThreshold: state.guardThreshold,
          telemetry: curTel,
        });
        const strat =
          typeof t3pResolveCompactionStrategy === "function"
            ? t3pResolveCompactionStrategy({
                driver: effectiveDriver,
                model: effectiveModel,
                compactionCount: curTel?.compactionCount || 0,
                unsupported: isRouteUnsupported(nextKey, effectiveDriver, effectiveModel),
              })
            : { track: "native-compact" };
        const chk = t3pShouldAutoCompact({
          enabled: state.autoCompact,
          track: strat.track,
          shouldGuard: curMetrics.autoCompactReached,
          cacheBreakOpportunistic: state.cacheBreakOpportunistic === true,
          hasRecentCacheBreak: Boolean(nextSpeed?.latestBreak && Date.now() - (nextSpeed.latestBreak.at || 0) <= 180000),
          pct: curMetrics.pct,
          pctRounded: curMetrics.pctRounded,
          compacting,
          working: effectiveWorking,
          justFinishedTurn: true,
          hasThreadId: Boolean(nextThreadId),
          hasModel: Boolean(effectiveModel),
          hasProjectId: Boolean(effProjId),
          ...getHandoffChildGuardParams(nextEdgeKey, nextKey, nextThreadId, nextEnvId),
          alreadyHandedOff: Boolean(autoHandoffDoneByThread[nextKey]),
          unsupported: isRouteUnsupported(nextKey, effectiveDriver, effectiveModel),
          usedTokens: curMetrics.usedTokens || 0,
          maxTokens: curMetrics.maxTokens || 0,
          nowMs: Date.now(),
          lastCompactAt: strat.track === "host-precompute" ? precompactSavedAtByThread[nextKey] || 0 : lastCompactAtByThread[nextKey] || 0,
          blockedAtTokens: autoCompactBlockedTokens[nextKey] || 0,
        });
        if (chk.allow) {
          delete turnSettledAtByThread[nextEdgeKey];
          void triggerCompact({ source: "auto", triggerReason: chk.reason }).catch(() => {});
        } else if (chk.precompactOnly && nextThreadId) {
          delete turnSettledAtByThread[nextEdgeKey];
          runAutoPrecompactSnap(nextKey, nextThreadId, curMetrics.usedTokens || 0, nextEnvId);
        } else if (
          chk.reason === "below-threshold" &&
          nextThreadId &&
          state.guardThreshold !== "off" &&
          curMetrics.pct !== null &&
          curMetrics.pct >= Math.max(50, Number(state.guardThreshold || 85) - 15)
        ) {
          maybeRunLevel1PreDistill(nextKey, nextThreadId, curMetrics, effectiveDriver, effectiveModel, nextEnvId);
        }
      }
    }
    if (!effectiveWorking && !compacting) {
      delete turnHadCompactionByThread[nextEdgeKey];
    }
    if (
      (state.dismissedGuards && Object.hasOwn(state.dismissedGuards, nextKey)) ||
      (state.lastAutoCompactStatusByThread && Object.hasOwn(state.lastAutoCompactStatusByThread, nextKey))
    ) {
      const checkTel = state.telemetryByThread[nextKey] || null;
      const checkMetrics = t3pComputeContextMetrics(chatProps?.context || null, state.historyByThread[nextKey] || [], "", {
        model: effectiveModel || effectiveDriver,
        guardThreshold: state.guardThreshold,
        telemetry: checkTel,
      });
      if (checkMetrics.hasData && !checkMetrics.shouldGuard) {
        clearGuardDismiss(nextKey);
        setAutoStatus(nextKey, true);
      }
    }
    if (nextThreadId && (threadSwitched || (wasWorking && !effectiveWorking))) {
      const turnEnded = wasWorking && !effectiveWorking;
      if (turnEnded && !pendingTurnEndAutoEvalByThread[nextKey]) staleTelemetrySeqByThread[nextKey] = ++telemetryTurnSeq;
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
      fetchThreadTelemetry(nextKey, nextThreadId, needForce ? { retryIfStale: true, force: true, environmentId: nextEnvId } : { environmentId: nextEnvId });
      const pmemIsLocal = isLocalEnvId(nextEnvId);
      const pmemEnvId = pmemIsLocal ? "local" : nextEnvId;
      if (
        threadSwitched &&
        pmemIsLocal &&
        (!proactivePmemFetchedByThread[`${pmemEnvId}::${nextThreadId}`] || Date.now() - proactivePmemFetchedByThread[`${pmemEnvId}::${nextThreadId}`] > 300000) &&
        (Number(completedTurnsByThread[nextEdgeKey]) || 0) <= 1 &&
        (Number(chatProps?.context?.usedTokens) || 0) < 12000
      ) {
        const pInfo = resolveActiveProjectInfo({
          projectId: effProjId || chatProps?.projectId || null,
          threadId: nextThreadId,
          environmentId: pmemEnvId,
          threadKey: nextKey,
        });
        if (pInfo.projectKey || pInfo.workspaceRoot) {
          void fetchProjectMemory(pInfo.projectKey, pInfo.workspaceRoot, nextThreadId, pmemEnvId);
        }
      }
    } else if (threadSwitched) {
      lastFetchedThreadKey = nextKey;
    }
  };
  observeActiveChatFn = observeActiveChat;

  function ChatObserver(chatProps) {
    React.useEffect(() => {
      observeActiveChat(chatProps);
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
      triggerCompact,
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
    const activeCarrier = t3pCarrierKey(snap.active?.driver, snap.active?.model);
    const pInfo = snap.active ? resolveActiveProjectInfo(snap.active) : null;
    const memKey = pInfo ? pInfo.cacheKey || pInfo.projectKey || pInfo.workspaceRoot || "" : "";
    const activeMem = memKey && snap.projectMemoryByKey ? snap.projectMemoryByKey[memKey] || null : null;
    const memAgeMs = activeMem?.updatedAt ? Date.now() - Date.parse(activeMem.updatedAt) : Infinity;
    const memCarrier = activeMem ? t3pCarrierKey(activeMem.lastDriver, activeMem.lastModel) : "other";
    const memHasBody = Boolean(
      activeMem &&
        (activeMem.goal ||
          (Array.isArray(activeMem.verified) && activeMem.verified.length > 0) ||
          (Array.isArray(activeMem.deadEnds) && activeMem.deadEnds.length > 0) ||
          (Array.isArray(activeMem.todos) && activeMem.todos.length > 0))
    );
    const alreadySeenMem = Boolean(memKey && activeMem?.updatedAt && snap.seenMemoryByKey?.[memKey] === activeMem.updatedAt);
    const hasFreshCrossAgentMem = Boolean(
      !snap.toolboxOpen &&
        !alreadySeenMem &&
        memHasBody &&
        activeMem.lastThreadId &&
        snap.active?.threadId &&
        activeMem.lastThreadId !== snap.active.threadId &&
        Number.isFinite(memAgeMs) &&
        memAgeMs >= 0 &&
        memAgeMs < 24 * 3600 * 1000 &&
        (Number(snap.active?.context?.usedTokens) || 0) < 12000 &&
        (memCarrier !== activeCarrier || (activeMem.lastModel && snap.active?.model && activeMem.lastModel !== snap.active.model))
    );
    const memEngineLabel = activeMem?.lastModel || activeMem?.lastDriver || tr("上一引擎", "previous agent");
    return h(
      "button",
      {
        type: "button",
        className: "t3p-header-trigger" + (snap.toolboxOpen ? " is-active" : ""),
        "data-t3p-header-trigger": "1",
        "data-t3p-tone": resolvedTone,
        "aria-expanded": snap.toolboxOpen ? "true" : "false",
        "aria-label": hasFreshCrossAgentMem
          ? tr(`打开棱镜抽屉（发现来自 ${memEngineLabel} 的项目接棒记忆）`, `Open Prism Dock (project memory from ${memEngineLabel})`)
          : tr("打开棱镜抽屉", "Open Prism Dock"),
        title: snap.toolboxOpen
          ? tr("收起棱镜抽屉 (Esc)", "Close Prism Dock (Esc)")
          : hasFreshCrossAgentMem
          ? tr(`发现来自 ${memEngineLabel} 的项目接棒记忆，点击查看/注入`, `Project handoff memory from ${memEngineLabel} — click to review`)
          : tr(`打开棱镜抽屉 (${shortcutLabel})`, `Open Prism Dock (${shortcutLabel})`),
        onClick: () => {
          if (snap.toolboxOpen) closeToolbox();
          else openToolbox();
        },
      },
      h(T3PIcon, { h, name: "prism", size: 17 }),
      hasFreshCrossAgentMem ? h("span", { className: "t3p-header-handoff-dot", "data-t3p-handoff-dot": "1", "aria-hidden": "true" }) : null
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
      autoCompact: snap.autoCompact,
      autoCompactByThread: snap.autoCompactByThread,
      handoffInFlight: snap.handoffInFlight,
      autoHandoffDone: snap.autoHandoffDoneByThread,
      lastAutoStatus: (snap.lastAutoCompactStatusByThread && snap.lastAutoCompactStatusByThread[snap.active?.threadKey || "__global__"]) || null,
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
    const plaqueRef = React.useRef(null);
    const rimRef = React.useRef(null);
    const auraRef = React.useRef(null);
    const bordersRef = React.useRef(null);
    const caretRef = React.useRef(null);
    const featherRef = React.useRef(null);
    const turnRef = React.useRef(null);
    const selRef = React.useRef(null);
    const basketRef = React.useRef(null);
    const tildeRef = React.useRef(null);
    const midScrollRef = React.useRef(null);
    const thoughtTransRef = React.useRef(null);
    const focusRef = React.useRef(null);
    const foldRef = React.useRef(null);
    const outlineRef = React.useRef(null);
    const findRef = React.useRef(null);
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
      const eyeCareEffective = Boolean(snap.eyeCare || snap.focusMode || (snap.eyeCareNight && snap.nightActive));
      const customAccent =
        snap.accentTone === "auto" && activeCarrier === "other" && typeof t3pResolveDynamicAccentHex === "function"
          ? t3pResolveDynamicAccentHex(active?.driver, active?.model, snap.availableProviders)
          : "";
      backdropRef.current.updateState({
        backdrop: snap.canvasBackdrop,
        intensity: snap.backdropIntensity,
        scrim: snap.wallpaperScrim,
        wallpaperData: snap.wallpaperData,
        composerSurface: snap.composerSurface,
        composerBgScrim: snap.composerBgScrim,
        composerBgData: snap.composerBgData,
        eyeCare: eyeCareEffective,
        eyeCareTint: snap.eyeCareTint,
        eyeCareSoftInk: snap.eyeCareSoftInk,
        readingPolish: snap.readingPolish,
        readingScale: snap.readingScale,
        readingMeasure: snap.readingMeasure,
        quietDiff: snap.quietDiff,
        quietSteps: snap.quietSteps,
        uiRadius: snap.uiRadius,
        codeFont: snap.codeFont,
        codeLigatures: snap.codeLigatures,
        userBubbleStyle: snap.userBubbleStyle,
        focusMode: snap.focusMode,
        customAccent,
        accentTone: resolvedTone,
        isDark,
      });
      if (typeof t3pCreateGalleryPlaque === "function") {
        if (!plaqueRef.current) plaqueRef.current = t3pCreateGalleryPlaque({ tr: (a, b) => trRef.current(a, b) });
        const effectiveBackdrop =
          typeof t3pResolveEffectiveBackdrop === "function"
            ? t3pResolveEffectiveBackdrop(snap.canvasBackdrop, snap.wallpaperData)
            : snap.canvasBackdrop === "wallpaper" && !normWallpaper(snap.wallpaperData)
            ? "native"
            : snap.canvasBackdrop;
        plaqueRef.current.updateState({ backdrop: effectiveBackdrop, focusMode: snap.focusMode });
      }
    }, [snap.canvasBackdrop, snap.backdropIntensity, snap.wallpaperScrim, snap.wallpaperData, snap.composerSurface, snap.composerBgScrim, snap.composerBgData, snap.eyeCare, snap.eyeCareTint, snap.eyeCareSoftInk, snap.eyeCareNight, snap.nightActive, snap.readingPolish, snap.readingScale, snap.readingMeasure, snap.quietDiff, snap.quietSteps, snap.uiRadius, snap.codeFont, snap.codeLigatures, snap.userBubbleStyle, snap.focusMode, snap.accentTone, snap.availableProviders, active?.driver, active?.model, resolvedTone, isDark]);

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
          rawAccentTone: snap.accentTone,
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
          compacting: Boolean(active?.compacting),
          critical: Boolean(metrics.critical),
          confirm: Boolean(active?.awaiting),
          rimMode: snap.rimMode,
          isDark,
          accentTone: resolvedTone,
          intensity: snap.rimIntensity,
          sensitivity: snap.vialSensitivity,
        });
      }
    }, [rimOn, isDark, active?.threadKey, active?.working, active?.compacting, active?.awaiting, metrics.critical, lowQuotaBreath, resolvedTone, snap.accentTone, snap.rimMode, snap.rimIntensity, snap.vialSensitivity]);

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
        basketRef.current?.dispose();
        basketRef.current = null;
      } else {
        if (!basketRef.current && typeof t3pCreateAnnotationBasket === "function") {
          basketRef.current = t3pCreateAnnotationBasket({
            tr: (a, b) => trRef.current(a, b),
            notify: showToast,
            onInsert: (md) => {
              const ok = Boolean(host.composer?.insert?.(md));
              if (ok) host.composer?.focus?.();
              return ok;
            },
          });
        }
        if (!selRef.current) {
          selRef.current = t3pCreateSelectionBar({
            tr: (a, b) => trRef.current(a, b),
            onAsk: (txt) => {
              const quoted = String(txt).split("\n").map((l) => "> " + l).join("\n") + "\n\n";
              if (host.composer?.insert?.(quoted)) {
                host.composer?.focus?.();
                showToast(trRef.current("已引用到输入框", "Quoted into composer"));
              }
            },
            onAddNote: (txt) => {
              if (basketRef.current) basketRef.current.add(txt);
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
      }
    }, [snap.modules.selbar, copySafe]);

    React.useEffect(() => {
      if (snap.tildeGuard === false || typeof t3pCreateSingleTildeGuard !== "function") {
        tildeRef.current?.dispose();
        tildeRef.current = null;
      } else if (!tildeRef.current) {
        tildeRef.current = t3pCreateSingleTildeGuard();
      }
    }, [snap.tildeGuard]);

    React.useEffect(() => {
      if (!snap.modules.middleScroll || typeof t3pCreateMiddleAutoScroll !== "function") {
        midScrollRef.current?.dispose();
        midScrollRef.current = null;
      } else if (!midScrollRef.current) {
        midScrollRef.current = t3pCreateMiddleAutoScroll();
      }
    }, [snap.modules.middleScroll]);

    React.useEffect(() => {
      if (!snap.modules.thoughtTranslate || typeof t3pCreateThoughtTranslator !== "function") {
        thoughtTransRef.current?.dispose();
        thoughtTransRef.current = null;
      } else {
        if (!thoughtTransRef.current) {
          thoughtTransRef.current = t3pCreateThoughtTranslator({
            tr: (a, b) => trRef.current(a, b),
            translate: async (rawText) => {
              const liveEg = readAuthoritativeEgress();
              if (!liveEg.ok || liveEg.corrupt) {
                failClosedCorruptEgress();
                return { ok: false, error: "translate_disabled", text: "" };
              }
              if ((liveEg.exists && liveEg.rec && !liveEg.rec.enabled) || !state.modules.thoughtTranslate) {
                return { ok: false, error: "translate_disabled", text: "" };
              }
              if (typeof host.server?.call !== "function") return { ok: false, error: "translate_unavailable", text: "" };
              try {
                return await host.server.call("translate-thought", {
                  text: rawText,
                  provider: state.thoughtTransProvider,
                  endpoint: state.thoughtTransEndpoint,
                  model: state.thoughtTransModel,
                  apiKey: getBoundThoughtApiKey(),
                });
              } catch {
                return { ok: false, error: "translate_unavailable", text: "" };
              }
            },
          });
        }
        thoughtTransRef.current.updateState({ mode: state.thoughtTransMode });
      }
    }, [snap.modules.thoughtTranslate, snap.thoughtTransMode, snap.thoughtTransProvider, snap.thoughtTransEndpoint, snap.thoughtTransModel]);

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
      } else {
        if (!foldRef.current) {
          foldRef.current = t3pCreateCodeFold({
            tr: (a, b) => trRef.current(a, b),
            onCopy: copySafe,
            lineNumbers: snap.codeLineNumbers !== false,
          });
        } else {
          foldRef.current.updateState({ lineNumbers: snap.codeLineNumbers !== false });
        }
      }
    }, [snap.modules.codefold, snap.codeLineNumbers, copySafe]);

    React.useEffect(() => {
      if (typeof t3pCreateInPageFind !== "function") {
        findRef.current?.dispose();
        findRef.current = null;
        openFindHandler = null;
        return;
      }
      if (!findRef.current) {
        findRef.current = t3pCreateInPageFind({ tr: (a, b) => trRef.current(a, b) });
      }
      openFindHandler = () => findRef.current?.open();
      findRef.current.refreshLang?.();
    }, [tr]);

    React.useEffect(() => {
      if (snap.readingPolish === false || typeof t3pCreateReplyOutline !== "function") {
        outlineRef.current?.dispose();
        outlineRef.current = null;
      } else {
        if (!outlineRef.current) {
          outlineRef.current = t3pCreateReplyOutline({
            tr: (a, b) => trRef.current(a, b),
            onOpenFind: () => findRef.current?.open(),
          });
        }
        outlineRef.current.refreshLang?.();
        outlineRef.current.updateState();
      }
    }, [snap.readingPolish, active?.threadKey, tr]);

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
        plaqueRef.current?.dispose();
        rimRef.current?.dispose();
        auraRef.current?.dispose();
        bordersRef.current?.dispose();
        caretRef.current?.dispose();
        featherRef.current?.dispose();
        turnRef.current?.dispose();
        selRef.current?.dispose();
        basketRef.current?.dispose();
        tildeRef.current?.dispose();
        midScrollRef.current?.dispose();
        thoughtTransRef.current?.dispose();
        focusRef.current?.dispose();
        foldRef.current?.dispose();
        outlineRef.current?.dispose();
        findRef.current?.dispose();
        openFindHandler = null;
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
    const lastSigRef = React.useRef("");
    React.useEffect(() => {
      syncThreadsUnsupported(list);
      const act = state.active;
      const tid = act?.threadId || "";
      const envId = normEnvId(act?.environmentId);
      for (let i = 0; i < list.length; i += 1) {
        const t = list[i];
        if (!t || !t.threadId) continue;
        const tEnv = normEnvId(t.environmentId);
        const tk = `${tEnv}\0${t.threadId}`;
        const isActiveTh = Boolean(act && act.threadId === t.threadId && envId === tEnv);
        const tFlags = getThreadStateFlags(t, null);
        if (tFlags.busy) {
          bgRunningByThread[tk] = true;
          delete bgJustFinishedAtByThread[tk];
        } else if (bgRunningByThread[tk]) {
          delete bgRunningByThread[tk];
          if (!isActiveTh && !tFlags.failed) {
            bgJustFinishedAtByThread[tk] = Date.now();
          }
        }
      }
      const matched = findMatchingThread(list, tid, envId);
      const fl = getThreadStateFlags(matched, act);
      const sig = `${envId}:${tid}|${fl.busy ? 1 : 0}|${fl.failed ? 1 : 0}|${matched?.model || ""}|${matched?.driver || matched?.defaultProvider || ""}|${matched?.projectId || ""}|${matched?.worktreePath || matched?.worktree_path || ""}|${matched?.runtimeMode || ""}|${matched?.instanceId || matched?.providerInstanceId || ""}`;
      if (sig !== lastSigRef.current) {
        lastSigRef.current = sig;
        if (
          lastChatProps &&
          typeof observeActiveChatFn === "function" &&
          (lastChatProps.threadId || "") === tid &&
          normEnvId(lastChatProps.environmentId) === envId
        ) {
          observeActiveChatFn(lastChatProps);
        }
      }
    });
    return null;
  }
  function HostProvidersReader() {
    const raw = host.agent.useProviders();
    const list = Array.isArray(raw) ? raw : [];
    const sig = list
      .map((p) => {
        const modelsSig = Array.isArray(p?.models)
          ? p.models.map((m) => (typeof m === "string" ? m : `${m?.id || ""}/${m?.slug || ""}=${m?.name || ""}`)).join(",")
          : "";
        const modesSig = Array.isArray(p?.runtimeModes) ? p.runtimeModes.join(",") : "";
        return `${p?.instanceId || ""}/${p?.driver || ""}/${p?.name || ""}:${p?.enabled !== false ? 1 : 0}:${p?.accentColor || ""}:[${modelsSig}]:[${modesSig}]`;
      })
      .join("|");
    const lastSigRef = React.useRef("");
    providersRef.current = list;
    React.useEffect(() => {
      if (sig === lastSigRef.current) return;
      lastSigRef.current = sig;
      state.availableProviders = list;
      emit();
    }, [sig]);
    return null;
  }
  function HostProjectsReader() {
    const raw = host.agent.useProjects();
    const list = Array.isArray(raw) ? raw : [];
    const sig = list
      .map((p) => `${p?.projectId || p?.id || ""}|${p?.environmentId || ""}|${p?.title || ""}|${p?.name || ""}|${p?.workspaceRoot || ""}`)
      .join("||");
    const lastSigRef = React.useRef("");
    projectsRef.current = list;
    React.useEffect(() => {
      if (sig === lastSigRef.current) return;
      lastSigRef.current = sig;
      state.projectsRev = (state.projectsRev || 0) + 1;
      emit();
    }, [sig]);
    return null;
  }
  function HostEnvironmentsReader() {
    const raw = host.agent.useEnvironments();
    const list = Array.isArray(raw) ? raw : [];
    const primaryId = React.useMemo(() => {
      const hit = list.find((e) => e && e.primary === true && typeof e.environmentId === "string" && e.environmentId.trim());
      return hit ? hit.environmentId.trim().toLowerCase() : "";
    }, [list]);
    React.useEffect(() => {
      if (primaryId === primaryHostEnvId) return;
      primaryHostEnvId = primaryId;
      syncLocalEnvironmentId();
    }, [primaryId]);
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
      typeof host.agent?.useProviders === "function" ? h(HostProvidersReader) : null,
      typeof host.agent?.useProjects === "function" ? h(HostProjectsReader) : null,
      typeof host.agent?.useEnvironments === "function" ? h(HostEnvironmentsReader) : null,
      h(EnhanceMount, { snap, tr }),
      typeof T3PHomeStudio === "function"
        ? h(T3PHomeStudio, {
            host,
            snap,
            fetchHomeStudioStats,
            resolveActiveProjectInfo,
            pruneCcrCache,
            openToolbox,
            notify: showToast,
            tr,
          })
        : null,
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
        autoCompact: snap.autoCompact,
        setAutoCompact,
        showQuotaRow: snap.showQuotaRow,
        quotaScope: snap.quotaScope,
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
        handoffInFlight: snap.handoffInFlight,
        autoHandoffDoneByThread: snap.autoHandoffDoneByThread,
        unsupportedCompactByThread: snap.unsupportedCompactByThread,
        lastAutoCompactStatusByThread: snap.lastAutoCompactStatusByThread,
        triggerCompact,
        triggerHandoff,
        reinjectCheckpoint,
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
        eyeCareEffective: Boolean(snap.eyeCare || snap.focusMode || (snap.eyeCareNight && snap.nightActive)),
        toggleEyeCare,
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
            {
              className: "t3p-toast",
              role: "status",
              "aria-live": "polite",
              "data-t3p-toast": "1",
              onMouseEnter: pauseToast,
              onMouseLeave: resumeToast,
            },
            h("span", { className: "t3p-toast-text" }, snap.toast.text),
            Array.isArray(snap.toast.actions) && snap.toast.actions.length > 0
              ? h(
                  "div",
                  { className: "t3p-toast-acts" },
                  snap.toast.actions.map((act) =>
                    h(
                      "button",
                      {
                        key: act.id,
                        type: "button",
                        className: "t3p-btn t3p-btn-sm" + (act.primary ? " t3p-btn-primary" : ""),
                        ...(act.dataAttr ? { [act.dataAttr]: "1" } : {}),
                        onClick: act.onClick,
                      },
                      act.label
                    )
                  )
                )
              : null,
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
      },
    });
  }

  host.register("chat.overlay", ChatObserver);
  host.register("chat.header", HeaderTriggerMount, { order: 90 });
  host.register("composer.toolbar", VialMount, { order: 10 });
  host.register("composer.banner", BannerMount, { order: 10 });
  host.register("app", AppMount);
  syncEffortSlot();

  ensureLocalEnvId(false);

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
      shortcut: "Mod+Alt+K",
      run: () => triggerCompact({ source: "command" }),
    });
    host.commands.register({
      id: "find",
      title: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("页内查找对话与代码", "Find in conversation & code"),
      keywords: ["find", "search", "code", "highlight", "查找", "搜索", "高亮", "代码"],
      shortcut: "Mod+Alt+F",
      run: () => openInPageFind(),
    });
  }

  if (typeof host.settings === "function") host.settings(SettingsView);

  const onFocusKeyDown = (ev) => {
    if (ev && ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && (ev.key === "Z" || ev.key === "z")) {
      ev.preventDefault?.();
      toggleFocusMode();
    } else if (ev && ev.altKey && ev.shiftKey && !ev.ctrlKey && !ev.metaKey && (ev.key === "F" || ev.key === "f")) {
      ev.preventDefault?.();
      openInPageFind();
    }
  };
  const onComposerActivity = (ev) => {
    const t = ev && ev.target;
    if (t && typeof t.closest === "function" && t.closest('[data-testid="composer-editor"], .composer-tiptap, .mock-textarea, [data-chat-composer-main-surface="true"] [contenteditable="true"]')) {
      lastComposerKeystrokeAt = Date.now();
    }
  };
  let eyeNightTimer = 0;
  if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
    document.addEventListener("input", onComposerActivity, { passive: true, capture: true });
    document.addEventListener("keydown", onComposerActivity, { passive: true, capture: true });
  }
  if (typeof window !== "undefined") {
    state.nightActive = state.eyeCareNight && isNightEyeHour();
    if (typeof window.addEventListener === "function") window.addEventListener("keydown", onFocusKeyDown);
    if (typeof window.setInterval === "function") {
      eyeNightTimer = window.setInterval(() => {
        if (disposed || !state.eyeCareNight) return;
        const shouldNight = isNightEyeHour();
        if (shouldNight !== state.nightActive) {
          state.nightActive = shouldNight;
          emit();
        }
      }, 60000);
    }
  }

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    egressWriteSeq += 1;
    if (eyeNightTimer && typeof window !== "undefined" && typeof window.clearInterval === "function") { window.clearInterval(eyeNightTimer); eyeNightTimer = 0; }
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("input", onComposerActivity, { capture: true });
      document.removeEventListener("keydown", onComposerActivity, { capture: true });
    }
    if (autoHandoffDeferTimer && typeof window !== "undefined" && typeof window.clearTimeout === "function") { window.clearTimeout(autoHandoffDeferTimer); autoHandoffDeferTimer = 0; }
    if (draftCarryTimer && typeof window !== "undefined" && typeof window.clearTimeout === "function") { window.clearTimeout(draftCarryTimer); draftCarryTimer = 0; }
    if (typeof window !== "undefined" && typeof window.removeEventListener === "function") window.removeEventListener("keydown", onFocusKeyDown);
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
    if (localEnvRetryTimer && typeof window !== "undefined" && typeof window.clearTimeout === "function") { window.clearTimeout(localEnvRetryTimer); localEnvRetryTimer = 0; }
    for (const pk of Object.keys(pendingTelemetryRefreshByThread)) delete pendingTelemetryRefreshByThread[pk];
    for (const sk of Object.keys(staleTelemetrySeqByThread)) delete staleTelemetrySeqByThread[sk];
    for (const tk of Object.keys(turnSettledAtByThread)) delete turnSettledAtByThread[tk];
    for (const pk of Object.keys(prevUsedTokensByThread)) delete prevUsedTokensByThread[pk];
    if (typeof window !== "undefined") window.removeEventListener("t3x:carrier-pulse", onCarrierPulse);
    if (effortDispose) { try { effortDispose(); } catch {} effortDispose = null; }
    if (typeof document !== "undefined" && typeof document.documentElement?.removeAttribute === "function") {
      document.documentElement.removeAttribute("data-t3p-home-dock");
    }
    clearToastTimer();
    listeners.clear();
  };
  if (typeof host.onDispose === "function") host.onDispose(dispose);
})(host);

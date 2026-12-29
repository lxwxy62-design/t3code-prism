// T3 Prism v0.2.0 — Extension bootstrap, reactive snapshot store, banner guard, commands & settings (MIT).
// 100% independent from quota panels: separate ID, storage, styles, and zero quota/billing code.

(function initT3Prism(host) {
  const { React, h } = host;

  const DEFAULT_MODULES = { vial: true, guard: true, snippets: true, threads: true, radar: true };
  const STORAGE_KEYS = {
    modules: "modules",
    draftAutoSave: "draftAutoSave",
    vialSensitivity: "vialSensitivity",
    vialStyle: "vialStyle",
    toolboxWide: "toolboxWide",
    customSnippets: "customSnippets",
    draftVault: "draftVault",
  };

  const isMac = typeof navigator !== "undefined" && /Mac/i.test(navigator.platform || "");
  const shortcutLabel = isMac ? "⌘⌥P" : "Ctrl+Alt+P";

  const makeTr = (lang) => (zh, en) => (lang === "en" ? en : zh);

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

  // ---------- Lightweight internal pub/sub (zero timers when idle) ----------
  const listeners = new Set();
  const state = {
    active: null,
    historyByThread: {},
    draftVault: t3pTruncateVault(safeGet(STORAGE_KEYS.draftVault, {}), 12),
    modules: { ...DEFAULT_MODULES, ...(safeGet(STORAGE_KEYS.modules, null) || {}) },
    draftAutoSave: safeGet(STORAGE_KEYS.draftAutoSave, true) !== false,
    vialSensitivity: ["normal", "soft", "static"].includes(safeGet(STORAGE_KEYS.vialSensitivity, "normal"))
      ? safeGet(STORAGE_KEYS.vialSensitivity, "normal")
      : "normal",
    vialStyle: safeGet(STORAGE_KEYS.vialStyle, "pill") === "tube" ? "tube" : "pill",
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

  const emit = () => {
    for (const fn of listeners) {
      try {
        fn();
      } catch {}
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

  const saveDraftSnapshot = (threadKey, text, model) => {
    const cleaned = String(text || "");
    if (!cleaned.trim() || cleaned.trim() === "/compact") return false;
    const key = threadKey || "__global__";
    const prev = state.draftVault[key];
    if (prev && prev.text === cleaned) return false;
    state.draftVault = t3pTruncateVault(
      { ...state.draftVault, [key]: { text: cleaned.slice(0, 20000), model: String(model || ""), at: Date.now() } },
      12
    );
    safeSet(STORAGE_KEYS.draftVault, state.draftVault);
    emit();
    return true;
  };

  const deleteDraft = (threadKey) => {
    if (!state.draftVault[threadKey]) return;
    const next = { ...state.draftVault };
    delete next[threadKey];
    state.draftVault = next;
    safeSet(STORAGE_KEYS.draftVault, state.draftVault);
    emit();
  };

  const restoreDraft = (text) => {
    const lang = typeof host.lang === "function" ? host.lang() : "zh";
    const tr = makeTr(lang);
    try {
      const ok = host.composer && typeof host.composer.setText === "function" ? host.composer.setText(String(text || "")) : false;
      if (ok) {
        if (host.composer.focus) host.composer.focus();
        showToast(tr("已恢复草稿", "Draft restored"));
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
    if (!Object.hasOwn(DEFAULT_MODULES, key)) return;
    const nextVal = Boolean(enabled);
    if (state.modules[key] === nextVal) return;
    state.modules = { ...state.modules, [key]: nextVal };
    safeSet(STORAGE_KEYS.modules, state.modules);
    emit();
    if (!nextVal && !(opts && opts.silent)) {
      const lang = typeof host.lang === "function" ? host.lang() : "zh";
      const tr = makeTr(lang);
      const labels = {
        vial: tr("流体上下文瓶", "Context Vial"),
        guard: tr("上下文预警条", "Guard Banner"),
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

  const setDraftAutoSave = (on) => {
    state.draftAutoSave = Boolean(on);
    safeSet(STORAGE_KEYS.draftAutoSave, state.draftAutoSave);
    emit();
  };

  const setVialSensitivity = (val) => {
    if (!["normal", "soft", "static"].includes(val)) return;
    state.vialSensitivity = val;
    safeSet(STORAGE_KEYS.vialSensitivity, val);
    emit();
  };

  const setVialStyle = (val) => {
    const next = val === "tube" ? "tube" : "pill";
    if (state.vialStyle === next) return;
    state.vialStyle = next;
    safeSet(STORAGE_KEYS.vialStyle, next);
    emit();
  };

  const toggleWide = () => {
    state.toolboxWide = !state.toolboxWide;
    safeSet(STORAGE_KEYS.toolboxWide, state.toolboxWide);
    emit();
  };

  const openToolbox = (tab) => {
    if (tab && ["context", "snippets", "threads", "radar"].includes(tab)) {
      state.activeTab = tab;
    }
    state.toolboxOpen = true;
    emit();
  };

  const closeToolbox = () => {
    if (!state.toolboxOpen) return;
    state.toolboxOpen = false;
    emit();
  };

  const setActiveTab = (tab) => {
    if (state.activeTab === tab) return;
    state.activeTab = tab;
    emit();
  };

  for (const [k, apply] of [
    [STORAGE_KEYS.modules, (v) => (state.modules = { ...DEFAULT_MODULES, ...(v || {}) })],
    [STORAGE_KEYS.draftAutoSave, (v) => (state.draftAutoSave = v !== false)],
    [STORAGE_KEYS.vialSensitivity, (v) => { if (["normal", "soft", "static"].includes(v)) state.vialSensitivity = v; }],
    [STORAGE_KEYS.vialStyle, (v) => (state.vialStyle = v === "tube" ? "tube" : "pill")],
    [STORAGE_KEYS.toolboxWide, (v) => (state.toolboxWide = Boolean(v))],
    [STORAGE_KEYS.customSnippets, (v) => (state.customSnippets = Array.isArray(v) ? v : [])],
    [STORAGE_KEYS.draftVault, (v) => (state.draftVault = t3pTruncateVault(v || {}, 12))],
  ]) {
    try {
      if (host.storage && typeof host.storage.subscribe === "function") {
        host.storage.subscribe(k, (val) => {
          apply(val);
          emit();
        });
      }
    } catch {}
  }

  // ---------- 1. Lightweight chat.overlay observer ----------
  function ChatObserver(chatProps) {
    React.useEffect(() => {
      if (chatProps && chatProps.embedded) return;
      const nextKey = chatProps?.threadKey || "__global__";
      const nextModel = chatProps?.model || chatProps?.driver || "";

      if (lastThreadKey && lastThreadKey !== nextKey && state.draftAutoSave && lastDraftSeen.trim()) {
        saveDraftSnapshot(lastThreadKey, lastDraftSeen, state.active?.model || state.active?.driver || "");
      }
      if (state.draftAutoSave && host.composer && typeof host.composer.getText === "function") {
        try {
          const cur = host.composer.getText();
          if (typeof cur === "string") lastDraftSeen = cur;
        } catch {}
      }
      lastThreadKey = nextKey;

      const used = t3pFinite(chatProps?.context?.usedTokens);
      let historyChanged = false;
      if (used !== null && used >= 0) {
        const prevList = state.historyByThread[nextKey] || [];
        const tail = prevList[prevList.length - 1];
        if (!tail || Math.abs(tail.tokens - used) >= 1) {
          const nextList = [...prevList, { tokens: Math.round(used), at: Date.now() }].slice(-40);
          state.historyByThread = { ...state.historyByThread, [nextKey]: nextList };
          historyChanged = true;
        }
      }

      const prev = state.active;
      const same =
        prev &&
        prev.threadKey === nextKey &&
        prev.model === nextModel &&
        prev.working === Boolean(chatProps?.working) &&
        prev.compacting === Boolean(chatProps?.compacting) &&
        prev.awaiting === (chatProps?.awaiting || null) &&
        prev.context === (chatProps?.context || null) &&
        !historyChanged;

      if (!same) {
        state.active = {
          threadKey: nextKey,
          threadId: chatProps?.threadId || null,
          environmentId: chatProps?.environmentId || null,
          projectId: chatProps?.projectId || null,
          model: chatProps?.model || null,
          driver: chatProps?.driver || null,
          working: Boolean(chatProps?.working),
          compacting: Boolean(chatProps?.compacting),
          awaiting: chatProps?.awaiting || null,
          error: chatProps?.error || null,
          context: chatProps?.context || null,
        };
        emit();
      }
    });
    return null;
  }

  // ---------- 2. Composer toolbar fluid vial ----------
  function VialMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    return h(T3PVialToolbarWidget, {
      host,
      modules: snap.modules,
      vialStyle: snap.vialStyle,
      vialSensitivity: snap.vialSensitivity,
      useChatSnapshot: () => snap,
      openToolbox,
      saveDraftSnapshot,
      restoreDraft,
      notify: showToast,
      tr,
      shortcutLabel,
    });
  }

  // ---------- 3. Native composer.banner Context Guard ----------
  function BannerMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    return h(T3PContextGuardBanner, {
      host,
      modules: snap.modules,
      snap,
      dismissedGuards: snap.dismissedGuards,
      dismissGuard,
      saveDraftSnapshot,
      notify: showToast,
      tr,
    });
  }

  // ---------- 4. On-demand Prism Toolbox + Undo Toast ----------
  function AppMount() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const isZh = lang !== "en";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();

    return h(
      React.Fragment,
      null,
      h(T3PPrismToolbox, {
        host,
        open: snap.toolboxOpen,
        activeTab: snap.activeTab,
        setActiveTab,
        closeModal: closeToolbox,
        modules: snap.modules,
        toggleModule,
        vialSensitivity: snap.vialSensitivity,
        toolboxWide: snap.toolboxWide,
        toggleWide,
        snap,
        customSnippets: snap.customSnippets,
        saveCustomSnippets,
        saveDraftSnapshot,
        restoreDraft,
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

  // ---------- 5. Settings View ----------
  function SettingsView() {
    const lang = typeof host.useLang === "function" ? host.useLang() : "zh";
    const tr = React.useMemo(() => makeTr(lang), [lang]);
    const snap = useStore();
    const [pingInfo, setPingInfo] = React.useState(null);

    React.useEffect(() => {
      let alive = true;
      if (host.server && typeof host.server.call === "function") {
        host.server.call("ping", {}).then(
          (res) => { if (alive) setPingInfo(res); },
          () => { if (alive) setPingInfo({ ok: false }); }
        );
      }
      return () => { alive = false; };
    }, []);

    const modItems = [
      ["vial", tr("流体上下文瓶", "Fluid Context Vial"), tr("输入框发送按钮旁的纤细 120Hz 实验瓶与治理浮层", "Slender 120Hz vial and quick actions beside Send")],
      ["guard", tr("上下文预警条", "Context Guard Banner"), tr("上下文 ≥88% 或逼近压缩线时在输入区上方弹出原生提醒", "Native banner above composer at >=88% or near auto-compact")],
      ["snippets", tr("快捷指令", "Quick Snippets"), tr("内置双语工程指令、变量插值与 JSON 导入/导出", "Built-in bilingual prompts, variables & JSON import/export")],
      ["threads", tr("会话雷达", "Thread Radar"), tr("按需挂载的跨环境待处理会话聚合", "On-demand cross-environment pending thread list")],
      ["radar", tr("系统体检", "System Radar"), tr("按需只读查看 Skills / Workflows / 脱敏 MCP / Git 仓", "On-demand read-only Skills, Workflows, MCP names & Git")],
    ];

    return h(
      "div",
      { className: "t3p-settings", "data-t3p-settings": "1" },
      h(
        "div",
        { className: "t3p-set-card" },
        modItems.map(([key, title, desc]) =>
          h(
            "div",
            { key, className: "t3p-set-row" },
            h("div", null, h("div", { style: { fontWeight: 600 } }, title), h("div", { className: "t3p-set-desc" }, desc)),
            h("button", {
              type: "button",
              role: "switch",
              "aria-checked": snap.modules[key] ? "true" : "false",
              "aria-label": title,
              className: "t3p-switch" + (snap.modules[key] ? " on" : ""),
              onClick: () => toggleModule(key),
            })
          )
        )
      ),
      h(
        "div",
        { className: "t3p-set-card" },
        h(
          "div",
          { className: "t3p-set-row" },
          h(
            "div",
            null,
            h("div", { style: { fontWeight: 600 } }, tr("瓶身外观", "Vial style")),
            h("div", { className: "t3p-set-desc" }, tr("胶囊含百分比数字；纯瓶身极致精简", "Pill includes percentage; Tube shows only the glass vial"))
          ),
          h(
            "div",
            { className: "t3p-chips" },
            [
              ["pill", tr("胶囊", "Pill")],
              ["tube", tr("纯瓶", "Tube")],
            ].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-chip" + (snap.vialStyle === val ? " active" : ""), "data-t3p-set-style": val, onClick: () => setVialStyle(val) }, label)
            )
          )
        ),
        h(
          "div",
          { className: "t3p-set-row" },
          h(
            "div",
            null,
            h("div", { style: { fontWeight: 600 } }, tr("草稿自动备份", "Auto-backup drafts")),
            h("div", { className: "t3p-set-desc" }, tr("切换会话或执行一键压缩前自动留存非空草稿", "Snapshot non-empty drafts on thread switch or compact"))
          ),
          h("button", {
            type: "button",
            role: "switch",
            "aria-checked": snap.draftAutoSave ? "true" : "false",
            "aria-label": tr("草稿自动备份", "Auto-backup drafts"),
            className: "t3p-switch" + (snap.draftAutoSave ? " on" : ""),
            onClick: () => setDraftAutoSave(!snap.draftAutoSave),
          })
        ),
        h(
          "div",
          { className: "t3p-set-row" },
          h(
            "div",
            null,
            h("div", { style: { fontWeight: 600 } }, tr("流体动效灵敏度", "Fluid motion")),
            h("div", { className: "t3p-set-desc" }, tr("静止 1.6s 自动休眠；选静态可完全关闭波浪动画", "Sleeps after 1.6s calm; choose Static to disable waves"))
          ),
          h(
            "div",
            { className: "t3p-chips" },
            [
              ["normal", tr("正常", "Normal")],
              ["soft", tr("柔缓", "Soft")],
              ["static", tr("静态", "Static")],
            ].map(([val, label]) =>
              h("button", { key: val, type: "button", className: "t3p-chip" + (snap.vialSensitivity === val ? " active" : ""), onClick: () => setVialSensitivity(val) }, label)
            )
          )
        ),
        h(
          "div",
          { className: "t3p-set-row" },
          h(
            "div",
            null,
            h("div", { style: { fontWeight: 600 } }, tr("工具箱快捷键", "Toolbox shortcut")),
            h("div", { className: "t3p-set-desc" }, tr("只读后台体检状态", "Read-only radar bridge"))
          ),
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

  // ---------- Registration ----------
  host.register("chat.overlay", ChatObserver);
  host.register("composer.toolbar", VialMount, { order: 10 });
  host.register("composer.banner", BannerMount, { order: 10 });
  host.register("app", AppMount);

  if (host.commands && typeof host.commands.register === "function") {
    host.commands.register({
      id: "open-toolbox",
      title: () => makeTr(typeof host.lang === "function" ? host.lang() : "zh")("打开棱镜工具箱", "Open T3 Prism Toolbox"),
      description: () =>
        makeTr(typeof host.lang === "function" ? host.lang() : "zh")(
          "上下文瓶实验室、草稿保险库、快捷指令、会话雷达与系统体检",
          "Context lab, draft vault, snippets, thread radar, and system health"
        ),
      keywords: ["prism", "context", "vial", "compact", "draft", "snippet", "radar", "棱镜", "上下文", "瓶"],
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
        const cur = (host.composer && host.composer.getText ? host.composer.getText() : "") || "";
        if (cur.trim() && cur.trim() !== "/compact") {
          saveDraftSnapshot(key, cur, model);
        }
        if (host.composer && host.composer.setText) {
          host.composer.setText("/compact");
          if (host.composer.focus) host.composer.focus();
        }
      },
    });
  }

  if (typeof host.settings === "function") {
    host.settings(SettingsView);
  }

  return () => {
    clearToastTimer();
    listeners.clear();
  };
})(host);

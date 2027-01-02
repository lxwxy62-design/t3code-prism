# Changelog

## v0.22.6 (2027-01-02)

- **Removed Floating Gallery Plaque & Dead Admire Styles (`enhance.js`, `web.js`, `prism.css`)**:
  - Deleted `t3pCreateGalleryPlaque()` (bottom-left floating `.t3p-plaque` pill, its `MutationObserver`, and `ResizeObserver`) and removed all `.t3p-plaque` / `html[data-t3p-admire="1"]` CSS rules and wiring from `enhance.js`, `web.js`, and `prism.css`.
  - Added defensive `removeAttribute("data-t3p-admire")` cleanup in `t3pCreateCanvasBackdrop()` (`updateState` & `dispose`) so hot-upgrades from v0.22.5 never retain a stuck dimmed state.
  - Preserved `t3pResolveEffectiveBackdrop` (used by `enhance.js` & `vial.js`) and Prism Dock's own `data-t3p-dock-peek` button.
- **Installer Continuity & Cleanup (`scripts/safe_install.py`)**:
  - Added `"0.22.5"` to `KNOWN_PRIOR_PRISM_VERSIONS` and cleaned leftover temp/cache artifacts.

## v0.22.5 (2027-01-02)

- **Zero-Touch Real-Host Auto-Compression Hardening (7 fixes verified against T3 Code `server.asar`)**:
  - **Accurate strategy routing (`context-engine.mjs`, `physics.js`)**: Restricted Claude/Sonnet/Opus/Haiku model-name `host-precompute` fallback strictly to omitted `driver` values so ACP/Antigravity/DSH/Copilot/Cursor/Kiro drivers running Claude models always take lossless `handoff`.
  - **Cold-start machine-UUID wait (`web.js`)**: Added bounded `awaitLocalEnvId(2500)` backed by shared `localEnvPromise` across `triggerHandoff`, `triggerCompact`, and `runAutoPreDistill` (re-verifying thread/env liveness after await while keeping genuine remote envs blocked).
  - **Real-host `subagents`, `runStatus`, `lastRunStatus`, `providerInstanceId` & env-scoped `providers` (`web.js`)**: Blocked auto-compression while subagents or `runStatus` are active and fired seamlessly on completion; ignored stale `runtime.lastError` when `lastRunStatus === "completed"`; fell back `instanceId` to `active.providerInstanceId`; filtered `providers` by `initialEnvId` for multi-environment `useProviders()`.
  - **Background-finished turn handoff & wider `lateUsageSettled` (`web.js`)**: Tracked threads transitioning busy→idle while inactive in `HostThreadsReader` so switching back auto-compacts/hands off once without hijacking never-run idle threads; widened `lateUsageSettled` from `4s` to `12s`.
  - **Fast-drop resolution & post-recovery cooldown reset (`web.js`)**: Enabled `pendingCompactDrop` while `sending === false` so fast `>=15%` drops resolve immediately without flashing `compacting: true`; cleared `lastCompactAtByThread` only when context actually drops safely below `min(72, guardThreshold - 12)` so genuine recoveries re-arm automatically under heavy bursts while preserving plateau guards.
  - **Continuous non-interrupting typing deferment (`web.js`)**: Replaced single-shot `_deferredAfterTyping` with rolling `_typingDeferCount` (cap `18`, returns `typing-deferred-cap`), canceling pending timers cleanly on thread switch.
  - **Worktree & CCR fault tolerance in `pre-distill` (`server.mjs`)**: Propagated `git.worktreePath` and wrapped `harvestBulkyItemsToCcr` in `try/catch` (matching `build-capsule`) so transient `SQLITE_BUSY` never aborts pre-distillation.
- **Installer Continuity (`scripts/safe_install.py`)**:
  - Added `"0.22.4"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.22.4 (2027-01-02)

- **Real-Host Machine-UUID Fixes & Zero-Perception Auto-Compression (`web.js`, `toolbox.js`, `settings.js`, `server.mjs`, `context-engine.mjs`, `physics.js`)**:
  - Replaced all remaining literal `"local"` checks with `isLocalEnvId(...)` in auto-compact, auto-handoff, 70% `pre-distill`, project-memory key prefixing, `authWsByThread`, and `T3PRadarTab` repo scanning (genuine remote environments remain strictly blocked).
  - Enabled `smartDistill: true` and `cacheBreakOpportunistic: true` by default (hydration, storage subscribe, and resets updated); expanded `hasHostAutoCompact` matching for `claudeAgent`, `claude-agent`, `claude_code`, `sonnet`, `opus`, and `haiku`.
  - Upgraded `buildMemoryCapsule` with optional cross-generation `priorMemory` carry-over (up to 4 unique locked facts & 2 unresolved dead ends), adaptive 4-message protected tail at `maxBudgetChars >= 3600` (2 when `< 3600`, preserving strict `<= 1600` invariant), and concise quiet readiness / continuation directives.
  - Added pre-distill hot-capsule reuse (`allowPreDistillReuse: true`, strict thread/env/ordinal/gen/lang/budget/smartDistill/TTL checks) for `<50ms` handoffs, active-typing deferment (`3.8s` single retry when typing inside composer), seamless draft carry to child thread composer (without leaking draft into capsule), empty-thread manual-compact guard (`empty-thread`), and shorter quiet auto toasts (`5000ms` handoff / `2000ms` compact).
  - Wired `server.mjs` `build-capsule` and `pre-distill` to load read-only `priorMemory` before capsule generation.
- **1-Step Fast Compression Controls (`web.js`, `vial.js`)**:
  - Bound `compact-safe` to `Mod+Alt+K` (`Ctrl+Alt+K` / `⌘⌥K`) and added `Alt+Click` quick compact on the Crystal Cup trigger.
  - Added busy-disabled state (`压缩中…` / `接力中…`) and side-by-side 2-char `压缩` / `接力` CTAs across both Popover and Guard Banner (auto-promoting `接力` as primary for handoff engines).
- **Centered 6-KPI Home Studio & 6 Visual Polish Upgrades (`vial.js`, `prism.css`, `enhance.js`)**:
  - Centered `.t3p-hs-kpi` cells with `17px` bold `tabular-nums` and comma-grouped integers (`t3pFmtInt`).
  - Replaced 3 duplicate `"仅本地"` / `"Local only"` subtitles with avg turns/thread, avg tokens/turn, and cache-hit quality (`命中极佳` / `命中良好` / `偏低`).
  - Centered `.t3p-hs-ext-greet` along the card axis; decluttered `.t3p-hs-ranges` to borderless light-tinted pills with a hairline divider between scope and range groups.
  - Added a centered hairline top rule and subtle blue dot to `.t3p-hs-metaphor`.
  - Updated porcelain plaque dot to `#2563eb` and hid the floating gallery plaque on clean empty non-wallpaper Home Studio views when Dock is closed.
- **Installer Continuity (`scripts/safe_install.py`)**:
  - Added `"0.22.3"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.22.3 (2027-01-02)

- **Scheme-A Default Porcelain Blue & Zero-Green Defaults (`web.js`, `settings.js`, `enhance.js`, `prism.css`)**:
  - Updated `DEFAULT_CFG`, normalizer fallbacks, hydration defaults, `settings.js` reset handlers, and `resetAppearanceConfig` / `resetAllConfig` to default to **`canvasBackdrop: "porcelain"`**, **`accentTone: "cobalt"`**, and **`eyeCareTint: "mist"`** (keeping `"auto"` and `"native"` fully selectable while upgrading legacy `"paper"` to `"porcelain"`).
  - Refined `porcelain` canvas (`#f3f7fc` / `#0f131c` light sky & optical blue gradients), base/porcelain Home Studio heatmaps (`#2563eb` / `#3b82f6` / `#60a5fa`), top optical ridge, `grid` dark high-level tiles (sky/ice blue instead of green), and `.t3p-hs-live` (`var(--t3p-hs-ink)` instead of hardcoded green).
  - Reordered Settings options so blue presets lead (`mist` first in eye-care tints, `grid` before `aurora` in atmospheric backdrops, `porcelain` first in cover gallery) and updated `homeStudio` description to `"26 周 / 90 天热力图"` / `"26w / 90d heatmap"`.
- **Real-Host `[data-chat-column]` Backdrops, Hold-to-Admire & Overlay Bounds (`prism.css`, `enhance.js`)**:
  - Added `[data-chat-column]` to all 6 painted canvas backdrops (`porcelain`, `ceramic`, `obsidian`, `mica`, `aurora`, `grid`) across base, `soft`, `vivid`, and `dark`, plus `wallpaper` transparent pass-through, `eyeCare` background, and seamless inner `[data-chat-header]` / `[data-chat-workspace-drop-target="true"]` / `.messages-timeline-scroll` transparency.
  - Added `[data-chat-column] [data-chat-workspace-drop-target="true"] > *` and `[data-chat-composer-overlay="true"]` to Hold-to-Admire (`data-t3p-admire="1"`).
  - Updated `T3P_CONV_SEL` and `t3pGetConversationBounds()` to recognize `[data-chat-column]:not([data-chat-column-maximized-away="true"])`, `[data-chat-header]`, and clamp `effRight` cleanly against floating right-hand Details/Quota cards.
- **3-Second Install Documentation & Continuity (`README.md`, `README.en.md`, `scripts/safe_install.py`)**:
  - Led both READMEs with 3-second in-app Marketplace/GitHub hot-install + 1-click check-for-updates and offline ZIP import; clarified that `safe_install.py` is optional maintainer-only.
  - Added `"0.22.2"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.22.2 (2027-01-02)

- **Real-Host Shortcut & Activation Fix (`web.js`, `settings.js`, `tests/test_prism_core.mjs`)**:
  - Updated registered `find` command shortcut to `"Mod+Alt+F"` so real T3 Code `t3xParseShortcut` accepts plugin activation cleanly (window keydown listener keeps `Alt+Shift+F` working).
  - Added real-host `t3xParseShortcut` + `ENTRY_ID_RE` regression test.
- **Real-Host Home Studio Instant Local-Env Sync (`web.js`, `server.mjs`)**:
  - Added `HostEnvironmentsReader` inside `AppMount()` to synchronously pick up the `primary: true` local machine UUID from `host.agent.useEnvironments()` on frame 1 even before `t3x-server` finishes cold-starting.
  - Replaced the one-shot unretried `local-env-id` RPC with `ensureLocalEnvId()` (rate-limited on `observeActiveChat`, capped backoff retries `[1200..15000]ms`, synchronous-throw safe, timer cleared on `dispose()`).
  - Updated proactive project-memory eligibility in `observeActiveChat` to use `isLocalEnvId(nextEnvId)` while keeping canonical `"local"` storage normalization.
- **Real-Host DOM Scoping, Anti-Flicker & Docking Polish (`vial.js`, `prism.css`)**:
  - Added `[data-chat-column]` (skipping `data-chat-column-maximized-away="true"`) to `t3pFindVisibleConv()`.
  - Excluded right-hand Details/Quota cards (`[data-workspace-area="details"]`, `[data-slot="popover-popup"]`, `[data-slot="sheet-popup"]`, `[data-slot="sidebar"]`, `[data-right-panel]`, dialogs/modals) and enforced horizontal overlap with `compRect` in `t3pHasExternalEmptyCard(compTop, compRect)` to stop dock/undock oscillation loops.
  - Extended `t3pMeasureComposerCeiling()` to measure `[data-chat-composer-stack="true"] > .bottom-full` (preserving clearance above `"or start without a project"`), added a `120ms` delayed resize settle after docking, and tightened `html[data-t3p-home-dock="1"]` overlay docking CSS (`flex-basis: 0px`, `flex-shrink: 1`, `justify-content: flex-end`).
- **Installer Continuity (`scripts/safe_install.py`)**:
  - Added `"0.22.1"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.22.1 (2027-01-02)

- **A+B Hybrid Home Studio & 8 Harmonized Backdrop Themes (`vial.js`, `prism.css`)**:
  - Replaced the corner halo and boxed KPI sub-cards with a centered `1.5px` optical prism top ridge (`::before`) and borderless editorial hairline 3×2 KPI grid (2-col responsive hairlines at `<= 480px`), removing `.t3p-hs-kpi` from `compact` radius overrides.
  - Replaced the chevron SVG mark with an original double-faceted diamond prism mark, added a sleek right-aligned readable project identity pill (`data-t3p-hs-proj-id="1"` with full path/key tooltip), and updated the project scope pill label to `本项目` / `Project`.
  - Added dynamic non-colliding month-tick helper `t3pBuildMonthTicks(gridDays, numeric)` (`Jul Aug Sep…` default, `07 08 09…` on `grid` backdrop) and compact English footer micro-tag (`LOCAL · 6M`, `PROJECT · 30D`, etc.).
  - Replaced the Chinese classics in `t3pHomeMetaphor` with 6 world classics (*One Hundred Years of Solitude*, *The Odyssey*, *War and Peace*, *Don Quixote*, *Dune*, *The Lord of the Rings*).
  - Harmonized all 8 `canvasBackdrop` themes in both light and dark modes (zero duplication with reference designs): `native` (indigo top ridge), `porcelain` (dual-corner ice-sky & apricot mask refraction), `ceramic` (Claude warm parchment + left `3px` coral-terracotta bookmark ribbon + serif greeting), `obsidian` (violet-cyan crystalline blade ridge), `mica` (frosted bottom pearl underline), `aurora` (emerald→teal→sky horizon ribbon), `grid` (pure-CSS 4-corner `L` viewfinder reticles + sharp `2px` tiles + numeric months), and `wallpaper` (high-legibility frosted glass shield + neutral silver reflection).
  - Wired full 8-theme linkage across Gallery Plaque (all 7 atmospheric backdrops), Context Hub primary bar (`--t3p-hs-accent`), compact coexistence strip (`data-t3p-hs-backdrop`), `backdropIntensity` (`soft`/`vivid`) ridge modulation, and companion Prism panels (strictly yielding to explicit `data-t3p-custom-accent="1"`).
- **Installer Continuity & Cross-OS CI (`scripts/safe_install.py`, `tests/test_safe_install.py`)**:
  - Added `"0.22.0"` to `KNOWN_PRIOR_PRISM_VERSIONS`.
  - Fixed POSIX `_pid_exists` mock guard and Windows 8.3 short-path `Path(td).resolve()` in `tests/test_safe_install.py` (passing both `ubuntu-latest` and `windows-latest` CI matrices).

## v0.22.0 (2027-01-01)

- **Zero-Occlusion Multi-Viewport Layout Fixes (`enhance.js`, `prism.css`, `vial.js`)**:
  - Added shared `t3pGetConversationBounds()` anchored strictly to `[data-workspace-area="conversation"]`, active Dock, Popover, Modal, Composer, Guard Banner, and Topbar rects.
  - Gallery Plaque `.t3p-plaque` auto-flips to top-left (compact `"透视"` / `"Peek"` on narrow panes) whenever bottom-left collides with the composer, and hides cleanly behind Modals/narrow Docks.
  - Annotation Basket `.t3p-basket` anchors to conversation `effRight`, lifts above Composer/Guard Banner when narrow, and hides cleanly behind Modals/Popovers/narrow Docks.
  - Turn Bar `.t3p-turnbar` tracks live `effRight` immediately on resize/split-pane changes and hides cleanly when overlapping Popovers/Modals.
  - Draft Budget Pill `.t3p-draft-pill` insets inside composer top-right when a Guard Banner sits directly above.
  - Dual-banner CSS keeps the outer dock flush (`-17px`) when a native banner follows Prism's Guard Banner while keeping `6px` clearance above the following banner.
  - Raised `.t3p-backdrop` to `z-index: var(--t3p-z-modal, 9996)` (strictly above Dock `9994`) and bucketed `T3PHomeStudio` `cardHeight` by width/span with `Math.min(estH, 540)` so short mobile (`390×660`) auto-compacts with zero internal clipping.
- **Next-Gen Reading Experience (`enhance.js`, `web.js`, `settings.js`, `prism.css`)**:
  - Added toggleable **Code Block Line Numbers** (`codeLineNumbers`, default `true`) for `>= 6`-line code blocks (stripped on copy) and **Wide-Table Scroll Shadows** (`data-t3p-table-scroll`, passive scroll listener).
  - Added floating **Reply Heading Outline** (`t3pCreateReplyOutline`, `>= 3` `h1–h3` headings, smooth jump, zero `innerHTML`).
  - Added **`CSS.highlights` In-Page Find** (`t3pCreateInPageFind`, `Alt+Shift+F`, command `t3-prism.find`, Settings/Outline trigger, optional `仅代码` filter, 300-match cap, zero DOM mutation).
- **Architecture, R13c P2 & Cleanup Hardening (`web.js`, `scripts/safe_install.py`, `scripts/build_release.py`, `.github/workflows/{ci,release}.yml`, `tests/test_prism_ui.py`)**:
  - Fixed R13c P2 in `web.js` (`isModulesStillSafe()` now tracks `modulesExternalEnableSeq` + key-order-independent `stableModsSig` / `storedModsSig` instead of object reference identity, supporting cloning storage providers).
  - Hardened `t3pFirstVis()` / `isVisComposer()` / `t3pFindVisibleConv()` to skip hidden/side-chat containers, unwrapped `composer-shell` to inner `composer-main-surface` for draft pill inset, synced code gutter typography metrics live with reading scales, clamped Outline/Basket panels under dual-banner + Find layouts, and canceled pending debounced Find searches on close.
  - Added `"0.21.1"` to `KNOWN_PRIOR_PRISM_VERSIONS`, deduplicated byte-identical rolling backups against `baselineSha256`, pruned duplicate rolling backups + stale manifest entries, and removed empty stage dir after swap.
  - Fixed R3 code-fold side-effect in `enhance.js` (`unwrapCodeBody(..., clearFold = false)` preserves active fold state and `"展开"`/`"Expand"` button sync when toggling `codeLineNumbers` off, while `dispose()` passes `clearFold = true`).
  - Upgraded Home Studio heatmap to strict 1:1 square tiles (`aspect-ratio: 1 / 1`), tightened card width (`544px` max), aligned column 1 to Monday (no dangling left-edge cell), and switched default span to 26 weeks (`"182"` / `"半年"`).
  - Verified `server.mjs` fallback version inside `build_release.py`, pruned older `dist/t3code-prism-v*.zip` archives, aligned CI/Release guards (`effort.js` 0-CJK, quota independence, Outline/Find VM smoke check), and narrowed default `--screenshots` output to the 8 core shots (`--all-screenshots` keeps full 26).

## v0.21.1 (2027-01-01)

- **Composer Surface Finishes, Warm Single-Tone Corner Rim & Cover Intensity (`enhance.js`, `shader.js`, `prism.css`, `settings.js`, `web.js`)**:
  - Added decoupled `composerSurface` (`solid` / `corner-tint` / `frosted` / `image`) with local-only non-exported `composerBgData` + `composerBgScrim` (`55%–92%`), preserving solid readability by default and keeping `[data-side-chat-pane]` untouched.
  - Added single-tone `warm-corner` optical rim (amber by default, tone-matched on explicit carriers), wired `氛围浓度` (`soft / standard / vivid`) across all 4 studio covers (`porcelain` / `ceramic` / `obsidian` / `mica`), and renamed native backdrop to eliminate the `"Obsidian"` collision.
- **7-Row Weekly Calendar Heatmap & Per-Project Scope (`server.mjs`, `lib/prism-storage.mjs`, `vial.js`, `prism.css`)**:
  - Upgraded `readHomeStudioStats` to emit `days182` (182 days) alongside backward-compatible `days` (trailing 90 days), bounded LRU cache `Map`, and optional parameterized `projectId` / `projectKey` scoping (guarded via `PRAGMA table_info` for minimal fixtures) plus per-project `readCcrHomeSummaryReadOnly` (uses `immutable=1` when no live WAL/SHM exists; falls back to `readOnly + PRAGMA query_only=ON` when live WAL/SHM is active).
  - Resolved canonical `base#hash8` project keys from `workspaceRoot` / `projection_projects` on both `home-studio-stats` and `ccr-prune`, refusing global fallback whenever project-scoped prune lacks a resolvable key.
  - Switched Home Studio grid to a Monday–Sunday **7-row calendar heatmap** (`90 天` / `半年`), added `少 ■■■■■ 多` legend, `全部` / `当前` project filter pills, keyboard focus + click-to-pin day readout, 2 new classic metaphors (`《史记》` / `《深入理解计算机系统》`), and plain-Chinese wording (`缓存省 X%` / `本地缓存节省` / consistent `30 天` & `Token` labels).
- **4 Real-Host Positioning & Collision Fixes (`vial.js`, `enhance.js`, `shader.js`)**:
  - Measured the real ceiling above the composer (including `[data-slot="composer-shell"]` and up to 3 preceding pill/starter-prompt rows) and observed `anchorRef.current.offsetHeight` dynamically instead of a hardcoded `372px`.
  - Observed `[data-workspace-area="conversation"]` alongside the composer via `ResizeObserver` so collapsing/expanding sidebars immediately re-centers Home Studio.
  - Added generic geometric empty-card coexistence detection (zero plugin ID coupling) and aligned the bottom-left Gallery Plaque `.t3p-plaque` to the conversation pane's left edge so it never covers T3's `设置` button.
- **Real-Host Reasoning Translator Fix & Greeting Name (`enhance.js`, `vial.js`, `settings.js`, `web.js`)**:
  - Fixed `t3pCreateThoughtTranslator` to target `[data-timeline-row-kind="reasoning"]` and `[data-turn-item-type="reasoning"]` (in addition to `thinking`), deduplicated nested nodes, and stripped interactive header buttons/summaries from translation text & ZH-only hiding.
  - Added 6-band Chinese greetings and optional sanitized `homeGreetingName` (`<= 24` chars).
- **Astra R7 P2 Zero-Out (`web.js`)**:
  - Guarded `thoughtTransInFlight` **before** `storage.set`, verified echo against live `storage.get` and `rejectedThoughtAuth`, and ensured queued auth clears execute unconditionally even across `dispose()` or subsequent failed writes.
- **Upgraded Reading Experience Polish (`prism.css`, `enhance.js`, `web.js`, `settings.js`)**:
  - Extended `readingPolish` with CJK+Latin reading rhythm (`line-height: 1.72`, `text-autospace: normal`, paragraph/list spacing), `h1–h4` hierarchy with `h2` hairline, `tabular-nums` tables with tinted headers and gentle row hover, refined link underlines, calm `<hr>`, and accent `::selection`.
  - Added optional `readingScale` (`standard` / `comfort 15px` / `large 16px`, keeping `pre`/`code` crisp) and `readingMeasure` (`wide` / `focused 72ch` on prose elements only so wide code blocks and tables break out cleanly), scoped away from `[data-side-chat-pane]` and wired into import/export/reset/storage subscriptions.

## v0.21.0 (2027-01-01)

- **Golden-Centered Home Studio Empty-Chat Dashboard (`server.mjs`, `lib/prism-storage.mjs`, `vial.js`, `web.js`, `prism.css`)**:
  - Added read-only, zero-PII `home-studio-stats` worker RPC (`orchestration_v2_projection_provider_turns` prioritizing completed `turnTokenUsage` with `tokenUsage` fallback, `activeDays`, `threads`, and completed `runs`) paired with an `immutable=1`-capable strictly read-only CCR aggregate (`readCcrHomeSummaryReadOnly` — zero writes, zero WAL/SHM creation) — **100% independent from any quota panel**.
  - Added `T3PHomeStudio` mounted via `AppMount` (`position: fixed`, golden-centered between header and composer with viewport clamping, local-only env guard, and reset-on-switch expansion state), featuring an external left-aligned greeting, top-right prism-glinted card, **`概览` | `压缩中枢`** tabs, 3×2 KPI grid, 90-day activity heatmap (`全部 / 30天 / 7天` + hover readout), clickable classical-novel volume metaphors (`《三国演义》` / `《红楼梦》` / `《西游记》` / `《水浒传》`), honest `dbStatus` & truncation notices, and auto-coexistence compact strip.
- **5 Clean-Room Productivity & Craft Enhancements (`enhance.js`, `server.mjs`, `web.js`, `settings.js`, `prism.css`)**:
  - **Annotation Basket**: 4th selection-bar action (`批注` / `Note`) collects up to 12 excerpts with inline comments and inserts structured Markdown into the composer in one click.
  - **Clean Steps & Single-Tilde Guard**: `quietSteps` softens tool-group frames (`[data-timeline-row-kind="work*"]`) into clean left rails; `tildeGuard` restores falsely struck `~45%` / `~5..~6` numeric ranges without touching real `~~strikethrough~~`.
  - **Global Radii, Code Fonts/Ligatures & User Bubble Styles**: `uiRadius` (`compact / standard / soft`), `codeFont` (`default / cascadia / jetbrains / fira`), `codeLigatures`, and `userBubbleStyle` (`native / soft / prism`).
  - **Windows Middle-Button Cruise Autoscroll (`middleScroll`, default off)**: smooth deadzone-damped scrolling with immediate `Esc`/click/blur `0fps` stop.
  - **Opt-In English Reasoning Translator (`thoughtTranslate`, default off)**: translates English thinking blocks into ZH/bilingual (`textContent`-only DOM, secret-redacted before egress, strict HTTPS/DNS/IP SSRF guard, `redirect: "error"`, 15s timeout, 200-entry LRU cache, local-only non-exported API key).
- **Optical Backdrops, A+B Composer Rims, Hold-to-Peek Plaque, Quiet Diff & Crystal Effort Slider (`enhance.js`, `shader.js`, `effort.js`, `prism.css`, `settings.js`)**:
  - Added 4 optical studio backdrops (`porcelain`, `ceramic`, `obsidian`, `mica`) with a 4-tile **Theme Cover Gallery**, `prism-corner` / `horizon-aura` (wired to `active.awaiting`) / `prism-aura` rims with strict `0fps` reduced-motion sleep, bottom-left Gallery Plaque (`data-t3p-admire="1"`, cleaned before `disposed=true`), Shadow DOM `@pierre/diffs` Quiet Diff overrides, pure-English `starlight / crystal / auto` effort slider, and `Alt+ArrowUp` / `Alt+ArrowDown` turn jumping (guarded against editable inputs & ARIA controls).
- **Security & Installer Continuity**: Fixed error-code sanitization in `project-memory` / `project-memory-mutate`, added `homeStudioStatsVersion` live invalidation, and added `"0.20.0"` to `KNOWN_PRIOR_PRISM_VERSIONS` in `scripts/safe_install.py`.

## v0.20.0 (2027-01-01)

- **Single-Source Architecture Consolidation (`context-engine.mjs`, `lib/prism-storage.mjs`, `scripts/sync_context_engine.py`, `physics.js`, `server.mjs`, `mcp/prism-context-mcp.mjs`)**:
  - Extracted canonical SQLite CCR/FTS5 & project-memory storage into zero-dependency `lib/prism-storage.mjs` (`CCR_SCHEMA_VERSION=3`), directly imported by `mcp/prism-context-mcp.mjs` (shrunk `1408 -> 596` lines) and auto-synced inline into single-file `server.mjs` (`PRISM_STORAGE_BEGIN/END`).
  - Exported canonical redaction lexer from `context-engine.mjs` (`PRISM_REDACT_EXPORT_BEGIN/END`) into `physics.js` (IIFE-isolated, eliminating 31.8 KB duplicated code). Upgraded `sync_context_engine.py` to atomic temp+replace writes, raw-byte EOL preservation, and unique marker validation across all 3 sync targets.
- **Compression Integrity, Security & SQLite Transactions (`context-engine.mjs`, `lib/prism-storage.mjs`, `server.mjs`, `mcp/prism-context-mcp.mjs`)**:
  - Fixed `SQLITE_WORKER_SOURCE` single-backslash regex corruption via `RegExp.source` injection + structured `exitCode` checks + head/tail probe.
  - Added recursive structured JSON secret-object masking (`{"token":{"value":"..."}}`), PowerShell single-dash auth flag redaction (`-Token`, `-Password`, `-Secret`, `-ApiKey`), and bounded double-JSON array scanning.
  - Protected error lines/stack frames/non-zero exit codes BEFORE `clusterRepeatedLogLines`, stripped Base64 even below `maxChars`, classified `git diff` before HTML stripping, capped JSON node/depth with valid JSON excerpts / `[JSON_EXCERPT]`, fixed non-greedy MCP prefix stripping (`mcp__serena__replace_symbol_body`) + full semantic `dedupeToolCalls` signatures (line ranges, SQL, POSIX case sensitivity, relative `.`/`..` normalization, ignored failed writes), excluded `proposed_plan`/`user_input_request`/questions from confirmed decisions (newest-first), packed complete CCR `refId`s with `(+N more)` at 1600 chars, and ran `balanceInlineMarkdown` unconditionally.
  - Wrapped CCR insert/SHA256 dedup (checked before crushing)/FTS5/dynamic fair LRU (`34+` projects)/prune/memory-ref scrubbing inside single `BEGIN IMMEDIATE` transactions; kept full `raw_text` if FTS insert fails; added bounded gunzip substring fallback (120 rows) past byte 512 and `corrupt`/`degraded` status; enforced strict `mode==="all"` + integer `maxAgeDays>=1` validation and `project_key` filtering on refId read/delete; added `fact_sources_json` branch provenance, `nlink>1` hardlink rejection, Windows `aclStatus`, batch connection reuse, and `readOnly:true` capsule preview.
  - Upgraded MCP `prism_run` with quote-stripped PowerShell detection, explicit Windows `sh` check, UTF-8 PowerShell prefix, process-tree kill on timeout, `commandSucceeded`, and `resolveCanonicalProjectKey`.
- **Client State Reliability, GPU/CPU Efficiency & UI/A11y (`physics.js`, `web.js`, `vial.js`, `toolbox.js`, `settings.js`, `effort.js`, `shader.js`, `enhance.js`, `prism.css`)**:
  - Unified 72% cache-break handoff guard via `t3pShouldAutoCompact` with raw unrounded `pct`, fixed 4-arg `getHandoffChildGuardParams`, preserved `threadMeta.branch` for cross-branch collapse, added same-turn single-flight distill lock, refused remote auto `/compact`, split global vs project-filtered CCR stats cache + 30s TTL, added per-key `pmemReqSeqByKey` retry + shared `seenMemoryByKey` receipt, synchronous `restoreDraft` pre-backup, honest `safeSet` failure reporting, `toolboxWide` reset without wiping `handoffLinks`, and channel-scoped `subscribe`.
  - Fixed `lastCacheSample` reload double-counting, rejected unconfirmed `95K->0` drops, guaranteed `>=85%` stays `crit` (0–180s `cacheBreakAt` check), redacted before truncating in memory briefs, split Dock ledger CCR vs thread-freed pills, localized `"次"` / CCR stats / `effort.js` ARIA labels, narrowed `vial.js` Enter/IME shortcuts, unified `<=460px` breakpoint, added dynamic `prefers-reduced-motion` listeners, dialog focus trap/restoration + Tab arrow keys + `tabpanel` ARIA, and fixed `settings.js` reset map (`capsuleBudgetPreset`, `cacheBreakOpportunistic`), import failure honesty, MCP placeholder hints, and idle-sleeping previews (`1.8s` + `IntersectionObserver`).
  - Fixed 6 reversed GLSL `smoothstep` calls, 3 `pow(x,2.0)` calls, shader compile cleanup, code-fold detached-node cleanup + live copy text, active-turn incremental streaming speed measurement, `.t3p-bar` theme variables, scoped global CSS overrides, `10.5px` ledger labels (2-col `<460px`), and `--t3p-z-*` variables.
- **Hardened Installer, 95% Slim Reproducible Releases & Test Safety (`scripts/safe_install.py`, `scripts/build_release.py`, `.github/workflows/`, `tests/`, `README*.md`)**:
  - Fixed **P0** POSIX `os.kill(12516, SIGTERM)` risk in `tests/test_safe_install.py` and `2027-01-03` hardcoded timestamp in `tests/test_prism_ui.py`.
  - Migrated default backups to per-install hashed `~/.t3/userdata/t3-prism-backups/<hash>/` with permanent `server-baseline-original.asar.bak` + `manifest.json`, added `--restore` / `--uninstall`, final pre-shutdown idle check + Windows `StartEpoch` guard, POSIX mode/owner preservation, macOS signature note, PowerShell timeouts/UTF-8, structured job status JSON, and 4-state `doctor`.
  - Switched `build_release.py` to runtime-only deterministic whitelist (excludes `screenshots/` & `tests/`, `< 550 KiB`, ~95% slimmer, reproducible SHA-256) with dual-OS Release gate and refreshed bilingual READMEs.
- **Polish & Packaging Hardening (`mcp/prism-context-mcp.mjs`, `lib/prism-storage.mjs`, `server.mjs`, `web.js`, `toolbox.js`, `scripts/safe_install.py`, `.github/workflows/`, `README*.md`)**:
  - Added cross-platform `--self-test` / `--version` / `--help` to `mcp/prism-context-mcp.mjs` (`selfTestCmd` included in `buildMcpConfigSnippet`).
  - Added transactional `mutateProjectMemoryTx` (`clear` / `remove_item`) + `project-memory-mutate` RPC + inline 2-click `清空`/`确认` and per-item remove controls in Prism Dock's Project Memory card.
  - Added `safe_install.py --status`, `LOADED_OLDER_THAN_ASAR` drift detection & hot-ZIP hint, and staged-ASAR cleanup on idle-wait timeout/DB abort.
  - Added unzipped-package runtime smoke tests (`node --check` 12/12, web bundle syntax, `t3pCreateStreamMeter`, nested double-serialized secret redaction, and MCP `--self-test`) to CI & Release workflows, plus 2× preview screenshots in `README.en.md`.

## v0.19.0 (2027-01-01)

- **Specialized Multi-Format SmartCrusher (`context-engine.mjs`)**:
  - Added recursive nested JSON array/string crushing, `git diff` lockfile/minified collapsing with context-line folding, test-runner passing-line folding, repeated log/compiler/mod error template clustering (`[×N similar occurrences]`), HTML/DOM `<style>`/`<script>`/`<svg>`/attribute stripping, and base64 `data:image/*` URI removal.
- **Real 0-Token Mid-Turn Decision Mining & Water-Filling Budgets (`context-engine.mjs`)**:
  - Mined middle-turn messages, `proposed_plan`, and `user_input_request` items for decision/correction/rejection cues (up to 2 by default, up to 6 when `smartDistill` is enabled) into Section 1 (`核心决策 / Key decisions`) and returned `decisions` metadata.
  - Replaced rigid static capsule weights with water-filling budget redistribution so sparse sections donate unused chars to crowded sections while guaranteeing all 6 sections, protected tail turns, CCR refs, and recovery pointers remain intact even at `1600` chars.
- **MCP-Prefixed Read Dedup, Stale-Read Detection & Base64 X-Ray Accuracy (`context-engine.mjs`, `server.mjs`)**:
  - Stripped MCP server prefixes (`mcp_<srv>_`, `<srv>.`, `<srv>:`) during dedup so `t3-code.preview_snapshot`, `serena.initial_instructions`, `token_saver.ts_outline`, `orchestrator_capabilities`, and `sqlite_readonly.*` deduplicate cleanly; tracked file writes and pruned stale pre-edit reads (`staleReads` / `staleReadFiles`).
  - Added zero-SCAN `CONTEXT_QUERIES.base64Noise` subtraction inside `SQLITE_WORKER_SOURCE` so embedded screenshots never inflate estimated `%` context usage.
- **Priority CCR Harvesting, Gzip Storage & Per-Project Quota (`server.mjs`, `mcp/prism-context-mcp.mjs`)**:
  - Upgraded CCR harvest ranking to top `10` (error > size > recency, `512 KB` budget, including `file_change >= 2KB`), added transparent `raw_gz` gzip storage (only when FTS5 is active so `LIKE` fallback stays lossless), and raised LRU cap to `500` with a `15`-blob per-project floor.
- **Cache-Break Timing, Adaptive Capsule Budget & Windows PowerShell MCP (`physics.js`, `web.js`, `settings.js`, `mcp/prism-context-mcp.mjs`)**:
  - Added `capsuleBudgetPreset` (`auto`/`compact`/`standard`/`rich`) and opt-in `cacheBreakOpportunistic` timing (`>= 72%` right after a cache break), plus stale-read and cache-break advice in X-Ray.
  - Added `resolveRunShell` (`shell: "auto" | "powershell" | "cmd" | "sh"`) to `prism_run` for seamless Windows PowerShell execution and a copy-ready 4-line `AGENTS.md / CLAUDE.md` rule snippet (`规则` button in Settings).
- **Branch-Aware Project Memory, Empty-Thread Handoff Dot, Savings Ledger & Stray-Dot Fix (`server.mjs`, `web.js`, `toolbox.js`, `vial.js`, `prism.css`)**:
  - Added `branch` persistence to `project_memory` with stale (`>72h`) and branch-mismatch pills (avoiding auto-expand on stale/mismatched memory).
  - Added proactive empty-thread cross-Agent memory check and a subtle header indicator dot (`[data-t3p-handoff-dot="1"]`).
  - Surfaced cumulative CCR + compaction savings in the Prism Dock Context Engine header and Big Card Offline Ledger, and preserved the toolbar stray-dot geometric separator fix (`::before` dot & `.t3p-bar-dim` flex spacing).
  - Added `"0.18.1"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.18.1 (2026-12-31)

- **Continuous Handoff Child Cooldown (`physics.js`, `web.js`)**:
  - Added `t3pIsHandoffChildCoolingDown` and switched `prismCreatedThreadIds` from a permanent `Set` to a timestamped `Map` (capped at 64 entries) so `· 续` child threads re-enable auto-handoff once matured (default `>= 120s` and `>= 2` rounds), enabling seamless `续 → 续2 → 续3` continuation while preserving strict backward compatibility when cooldown arguments are omitted.
- **Boundary-Clean Memory Capsules & Resolved-Error Pruning (`context-engine.mjs`, `server.mjs`)**:
  - Added `clipAtBoundary`, `balanceInlineMarkdown`, and `formatCompactFileList` to prevent mid-path/mid-word clipping, unclosed inline backticks/bold markers, and bloated repeated directory prefixes in Section 2.
  - Enhanced `stripShellWrapper` and worker-side CCR title cleaning to strip leading PowerShell variable-assignment boilerplate (`$root = '...'; `).
  - Tracked latest exit status per normalized command key chronologically so previously failed commands that subsequently succeeded (`exit 0`) are automatically pruned from `deadEnds`.
- **Tool-Turn TTFT Telemetry & Fresh Updates (`server.mjs`, `physics.js`)**:
  - Extended zero-SCAN `TELEMETRY_QUERIES.turnItems` and `buildTelemetryPayload` with `first_model_at` so turns with tool calls still report accurate TTFT (first model response, never post-tool text start).
  - Updated `hydrateFromTelemetry` to refresh `ttftSec` on newer completed turns rather than locking onto turn 1.
- **Strategy Hint Footer, Cumulative Ledger Label & Cleanup (`vial.js`, `prism.css`, `scripts/safe_install.py`)**:
  - Removed dead unused `runHandoff`, `popCheckpoints`, and `latestPopCp` variables in `vial.js`.
  - Rendered the slim single-line engine strategy hint (`[data-t3p-engine-hint="1"]`) directly above `.t3p-pop-actions` while keeping the primary button strictly `"压缩"` / `"Compact"`.
  - Clarified offline ledger cell 1 as `累计省缓` / `Total Saved` with explanatory tooltips on all 4 cells.
  - Added `"0.18.0"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## v0.18.0 (2026-12-31)

- **Post-Handoff Lineage & Reversible Fold/Archive (`web.js`, `toolbox.js`, `prism.css`)**:
  - Upgraded the toast notification system with hover-pause timer preservation and up to 2 inline action buttons (`原帖` / `收旧`) after lossless handoff.
  - Added persisted `handoffLinks` (max 30) and `foldedHandoffThreads` (max 60), calling `host.agent.archive` dynamically when available and otherwise folding cleanly into `Threads → 已接力 N` with 1-click `还原`.
  - Added a persistent 1-line lineage bar (`接力自「…」`) inside Prism Dock Overview for handed-off child threads.
- **Enhanced CCR/FTS5 Panel (`server.mjs`, `web.js`, `toolbox.js`, `prism.css`)**:
  - Extended `retrieveCcrBlob` and `readCcrStats` with `projectKey`, `lastAccessedAt`, distinct `projects`, `filteredBlobs`, `filteredSavedTokens`, and 8-entry `recentRefs`.
  - Added exported `pruneCcrBlobs` and `ccr-prune` RPC supporting stale age pruning and single `ref_id` deletion while scrubbing dangling refs from `project_memory.ref_ids_json`.
  - Upgraded Prism Dock CCR section with default recent list, project filter dropdown, `清旧` action, inline paginated `原文 / 收起` raw preview (`更多` next chunk), `复制`, and single-entry `×` deletion.
- **Cross-Agent Project Memory Handoff Banner (`physics.js`, `server.mjs`, `web.js`, `toolbox.js`, `prism.css`)**:
  - Added `t3pFormatProjectMemoryBrief` (secret-redacted), `workspace_root` fallback inside `readProjectMemory`, and `project-memory` RPC (safe empty response when no project key/root is given).
  - Rendered a compact project memory banner at the top of Prism Dock Overview that auto-expands on engine/model switches (`Antigravity ↔ Codex ↔ Claude ↔ DSH`) with 1-click `注入` (backs up active draft first), `展开 / 收起`, `复制`, and dismiss.
- **Cross-Platform Installer, CI Matrix & Docs (`scripts/safe_install.py`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `README.md`, `README.en.md`)**:
  - Added `"0.17.0"` to `KNOWN_PRIOR_PRISM_VERSIONS`, macOS `.app` / Linux default path helpers, and `.app` bundle validation in `validate_install_targets`.
  - Upgraded `ci.yml` to `ubuntu-latest` + `windows-latest` matrix checking `mcp/prism-context-mcp.mjs`, `test_prism_ui.py`, `VERSION == plugin.json`, unit tests, and built ZIP CRC/SHA-256 integrity; synced `release.yml` and added cross-platform install guides.

## v0.17.0 (2026-12-31)

- **Centered Thin-Base Crystal Cup & Decluttered Auto-Compact Footer (`shader.js`, `vial.js`, `prism.css`, `web.js`)**:
  - Centered the crystal tumbler strictly on the `1.0M` / `tok/s` vertical axis (`CX=48.0, R_OUT=21.8, FLOOR_OUT=206.0, FLOOR_IN=200.5` inside exact `132×302px` slot; Big Card stays `476px` wide and Settings preview stays `60×138 / 72×165`).
  - Removed the redundant bottom handoff hint bar, `接力`, and `回灌` buttons from the Big Card footer, keeping only the `● 自动 · 85%` toggle pill + single smart `压缩` fallback button (plus `恢复` when an unsent draft exists).
- **SmartCrusher, RTK-Style Noise Folding, Locked Entities & Code Outliner (`context-engine.mjs`, `server.mjs`, `physics.js`)**:
  - Added `extractLockedEntities`, `smartCrushText` (JSON array middle folding + passing-line folding while locking 100% of errors, exit codes, paths:lines, numbers/rates & constraints), and `outlineSourceCode` (zero-dep JS/TS/Py/CSS/Md/Paradox line-numbered skeleton).
  - Updated `resolveEngineCompactionStrategy` / `t3pResolveCompactionStrategy` so `compactionCount >= 2` automatically routes to lossless `0%` handoff on decay.
  - Added lazy `node:sqlite` WAL + FTS5 (with `LIKE` fallback) CCR store (`ccr-memory.sqlite`) and cross-Agent `project_memory` table inside `server.mjs` with `pre-distill` (70% silent Level-1), `ccr-stats`, `ccr-search`, and `mcp-config-snippet` RPC handlers.
  - Added optional `smartDistill` toggle (default OFF) in Settings and inline CCR cache search in Prism Dock Overview.
- **Zero-Dependency Optional MCP Companion (`mcp/prism-context-mcp.mjs`, `scripts/build_release.py`)**:
  - Bundled cross-platform MIT stdio MCP server (Content-Length & newline JSON-RPC) with `--profile=minimal` (`prism_run`, `prism_retrieve`, `prism_memory`) and `--profile=full` (adds `prism_outline`).
- **Real-World Host Compaction & Installer Fixes**:
  - Fixed `newThread` `runtimeMode` compatibility with real T3 `agentSend`, preferred canonical `matchedThread.model` slug, enabled manual `/compact` on `host-precompute` engines while keeping auto mode silent, and added 4s post-turn late usage settlement catch.
  - Added `"0.16.0"` to `KNOWN_PRIOR_PRISM_VERSIONS` in `scripts/safe_install.py` and hardened exiting-process `Path=None` retries.

## v0.16.0 (2026-12-31)

- **Prism Context Engine (`context-engine.mjs`, standalone MIT zero-dependency module)**:
  - Portable pure-ESM engine usable outside T3 Prism (`redactSecrets`, `estimateTokensFromText`, `estimateTokensFromBytes`, `pruneCommandOutput`, `dedupeToolCalls`, `buildContextXRay`, `buildMemoryCapsule`, `resolveEngineCompactionStrategy`, `nextHandoffTitle`).
  - Added `scripts/sync_context_engine.py` (`--write` / `--check`) to embed `context-engine.mjs` verbatim inside single-file `server.mjs` (compatible with `t3x-server` hashed ESM loader) with CI enforcement.
- **0-Token 6-Section Memory Capsule & Cross-Model Lossless Handoff (`server.mjs`, `web.js`, `toolbox.js`, `vial.js`)**:
  - Builds a deterministic, secret-redacted 6-section handoff capsule from read-only indexed SQLite queries (`CONTEXT_QUERIES`, zero `SCAN`!) and live workspace Git truth (`branch`, `status`, `diff --stat`, recent commits), capped within budget and ending with exact `t3_thread_read` back-pointers.
  - On engines without native `/compact` (**Antigravity**, **DSH-ACP / `acpRegistry`**, or unsupported engines), reaching threshold at turn-end automatically creates a checkpoint, spawns a fresh `0%` thread (`原标题 · 续`) via `host.agent.useSend({ target: { newThread } })`, injects the capsule, and opens it (`host.agent.open`) with loop-prevention guards.
  - Added cross-model target selector in Prism Dock (`概览` tab, still 5 tabs total) to hand off directly into any enabled provider/model.
- **5-Category Context X-Ray & Estimated Watermark Fallback (`server.mjs`, `physics.js`, `toolbox.js`, `vial.js`)**:
  - Displays `user / assistant / commands / tools / reasoning` token breakdown and top 3 largest consumers inside Prism Dock.
  - For providers that omit `contextUsage` (e.g., `dsh-acp`), falls back cleanly to conservative byte-derived estimated token usage labeled `~XX%`.
- **Sandboxed `PreCompact` Checkpoints & 1-Click `回灌` (`server.mjs`, `web.js`, `vial.js`, `toolbox.js`)**:
  - Archives up to 5 SHA-256-slugged JSON checkpoints per thread strictly inside `t3x.dataDir/checkpoints` (atomic `0o600` write, zero user repo or Downloads writes).
  - Supports 1-click `回灌` (backing up any active draft to Draft Vault before inserting the capsule) and `删除`.
- **3-Track Per-Engine Auto-Routing (`physics.js`, `web.js`, `settings.js`)**:
  - **Claude / OpenCode / Pi**: cooperates with T3's native 65% background precompute compaction (saves silent `PreCompact` snapshot only, never competes with `/compact`).
  - **Codex**: runs native `/compact` with non-blocking `PreCompact` snapshot; suggests lossless handoff after ≥2 compactions and auto-falls back to handoff on `ProviderCompactionUnsupportedError`.
  - **Antigravity / DSH-ACP / unsupported**: full-auto lossless handoff to a fresh `0%` thread.
- **Windows Job-Object Escape (`scripts/safe_install.py`)**:
  - Prefers WMI `Win32_Process.Create` (`ShowWindow = 0`) using a fixed PowerShell script and environment-variable data channel (`T3P_WMI_CMDLINE`, `T3P_WMI_CWD` — immune to Unicode quotes / `$` / spaces) so detached offline installer workers run under `WmiPrvSE` outside T3's Windows Job Object, with automatic fallback to `CREATE_BREAKAWAY_FROM_JOB` / `base_flags`.
- **Pure-White Default, Independent Eye-Care & Visual Polish (`web.js`, `settings.js`, `enhance.js`, `vial.js`, `shader.js`, `toolbox.js`, `prism.css`)**:
  - Replaced the warm-yellow `paper` default with pure neutral **`native`** (eliminating yellow color-temperature clash); legacy `"paper"` migrates cleanly to `"native"`.
  - Added **independent optical Eye-Care overlay** (toggleable on ANY backdrop, zero `sepia()` filter, code syntax & brand colors untouched) with 3 non-yellow tints (**`青雾` Sage `#eff4f0/#131715`**, **`柔灰` Mist `#f2f4f7/#15171c`**, **`轻象牙` Ivory `#f9f8f5/#171614`**), `字面柔对比`, `夜间自动护眼 (21:00–07:00)`, optional `精排版阅读增强`, `Alt+Shift+Z` focus mode, and 1-click Dock header eye-care button.
  - Enlarged the Big Card flat-bottom crystal tumbler (`116×226px`, `CX=57.5, R_OUT=20.5`, crisp `10.2px` tick labels) and boosted the `16×22px` mini crystal cup rim, base slab, and low-watermark meniscus (`5%–12%` stays crisp and vivid).
  - Simplified the Big Card `命中率` KPI cell to **a single clean value** (removed confusing dual `实 XX%` / `均 XX%` sub-text); clicking toggles `均值 ↔ 实时` globally, with subtle emerald (`>=85%`) / amber (`<30%`) semantic cues and `tabular-nums`.
  - Center-aligned KPI cells, buttons, pill tabs, backdrop tiles, swatches, and the new 4-column **Offline Efficiency Ledger** inside the Big Card.
  - Added **Quota Scope (`仅当前` default / `全部` / `隐藏`)** so unrelated Agent tabs are no longer auto-dumped into the Big Card, plus **dynamic provider `accentColor` adaptation** for newly added Agent tools.
  - Upgraded Turn Nav Bar with a floating hover/focus micro-capsule directory (`跳顶` / `跳底`) and added a 1-line **X-Ray Slimming Advisor** beneath the 5-category bar.
- **Security & Reliability Hardening (`context-engine.mjs`, `server.mjs`, `web.js`, `toolbox.js`, `physics.js`)**:
  - Removed unsent draft snippets from fallback capsules and aborted auto-handoff on capsule RPC failure.
  - Strengthened `redactSecrets` for quoted JSON/JS credentials, PEM blocks, Basic auth, and plain `token=` / `password=` / `api_key=` before slicing.
  - Added per-thread request sequence & `disposed` checks across async handoff and `reinjectCheckpoint` (aborting on backup failure or thread switch).
  - Prevented runtime-mode privilege escalation during handoff (`t3pPickSafeHandoffRuntimeMode`, never defaulting missing mode to `full-access`).
  - Centralized anti-loop guards inside `triggerHandoff`, enforced `host-precompute` snapshots for manual Pi/Claude/OpenCode triggers, added symlink/reparse-point rejection + `flag: "wx"` temp writes and honest save/delete error reporting for checkpoints, recursive `slimPayload` + batch caps, `git --no-optional-locks` with honest failure status, `payload_json`-aware `dedupeToolCalls`, per-section capsule budgeting (preserving all 6 sections + tail at 1600 chars), true UTF-8 byte/char `xrayAgg` calculation, reactive `availableProviders` with preview request sequencing, and post-turn estimated auto-compact re-evaluation.

## v0.15.0 (2026-12-31)

- **Scheme-A Original Optical Vessel & Horizon Ridge (`shader.js`, `vial.js`, `prism.css`)**:
  - Replaced the rounded test-tube silhouette with an original **flat-bottom thick-base crystal tumbler** (`平底厚壁晶柱杯`, `10.5px` refractive solid floor slab, asymmetric corner SDF, crisp cast caustics) and moved calibrated percentage ticks (`25% / 50% / 75%` + crimson dashed `85%` guard line) cleanly outside the **left** wall with zero clipping.
  - Upgraded the mini toolbar cup (`15×21px`) to match the flat-bottom crystal foot silhouette.
  - Replaced the 6-color rainbow composer border with a **centered 2px top brand optical horizon ridge** (`ridge`, legacy `prism` mapped cleanly), synced to active carrier brand hues (DeepSeek Blue / Claude Orange / Codex Green / Gemini Violet / Guard Crimson) while keeping the **100% solid opaque composer lock** across every backdrop.
  - Replaced the hollow triangle `△` entry icon with an original dual-bevel crystal-cup SVG icon.
- **4 Atmospheric Canvas Backdrops + Optional Local Wallpaper Scrim (`enhance.js`, `settings.js`, `web.js`, `prism.css`)**:
  - Added 0fps pure-CSS atmospheric backdrops (`paper` Warm Porcelain default curing stark white backgrounds, `aurora` brand-tinted mist, `grid` optical dot-matrix slate, `native` pure white/obsidian) with 3 intensity levels (`soft / standard / vivid`).
  - Added optional client-side **local image wallpaper** upload (PNG/JPG/WebP/GIF/AVIF, auto-downscaled `<= 1920px`, base64-validated) with interactive **eye-care scrim slider (`40%–95%`, default `80%`)**; composer, popovers, and drawer remain 100% solid opaque.
- **Global `命中率` Terminology & Quota Dedup (`vial.js`, `toolbox.js`, `physics.js`)**:
  - Unified `缓存 / 均缓 / 实缓` to **`命中率`** (`Hit Rate`) across the composer bar, Big Card KPI, standalone Speed Card, Context Lab, and Settings preview.
  - Renamed `实体试管` to **`晶柱杯`** (`Crystal`).
  - Hardened `t3pNormalizeLimitGroups` ID & `tabLabel` deduplication so duplicate pool pills cannot appear side-by-side.
- **Top Segmented Pill Drawer & Refactored 4-Group Settings (`toolbox.js`, `settings.js`, `prism.css`)**:
  - Removed the `44px` right vertical icon rail, `01 /`..`05 /` slash headers, and duplicate header module-menu popover.
  - Switched the Dock to a **top segmented pill navigation bar** (`概览 / 指令 / 会话 / 雷达 / 设置`) with full `1–5` keyboard shortcuts, hold-to-peek eye, and drag-resize.
  - Consolidated Settings into **4 clean groups** (`背景与光学外观`, `底栏、晶杯与大卡片`, `自动压缩与工作流`, `模块与系统`) with visual backdrop tiles, inline merged controls, collapsible `区块排序`, **10 deduplicated standalone module switches**, and collapsible `高级选项`.
  - Opening Dock from the top-right header trigger cleanly closes any open composer popover to prevent overlap.
- **Linux CI Fix (`scripts/safe_install.py`, `tests/test_safe_install.py`)**:
  - Introduced `_is_windows()` helper so Linux CI tests no longer mock `os.name = "nt"` and trigger `WindowsPath` instantiation errors.

## v0.14.0 (2026-12-30)

- **P0 Zero-SCAN Worker-Thread SQLite Telemetry (`server.mjs` + `web.js`)**:
  - Replaced the correlated `SELECT COUNT(*)` subquery missing `ti.thread_id = t.thread_id` (which triggered a full `SCAN ti` over 1.22 GB `statev2.sqlite` and froze the T3 backend event loop for 11s–190s) with 3 strictly `thread_id`-indexed queries (`TELEMETRY_QUERIES`: `turns`, `messages`, `turnItems`) plus `PRAGMA query_only = ON` and `PRAGMA busy_timeout = 1000`.
  - Offloaded `readThreadTelemetry` and `discoverT3ProjectRoots` to an inline reusable `node:worker_threads` worker (0ms main-thread block, 5s timeout, 60s idle auto-exit, clean disposer) with **8s per-thread TTL cache + single-flight deduplication** (15s TTL for project roots) and per-`threadKey` dedup + cooldown in `web.js` `fetchThreadTelemetry`.
  - Added regression test asserting **zero `SCAN`** in `EXPLAIN QUERY PLAN` on `orchestration_v2_projection_turn_items`, `orchestration_v2_projection_messages`, and `orchestration_v2_projection_provider_turns`.
- **P0 100% Solid Opaque Composer Across All Thread States (`prism.css`)**:
  - Locked `--glass-opacity: 100%`, `--glass-blur: 0px`, `--glass-backdrop-filter: none`, and `!important` solid light/dark surface backgrounds across `[data-slot="composer-shell"]`, `[data-slot="composer-host"]`, `[data-chat-composer-main-surface="true"]`, and `[data-chat-composer-surface="true"]`, completely eliminating text bleed-through in conversations with `data-context-row`, attached banners, or glass slider settings.
- **Unified Non-Conflicting Brand Carrier Palettes**:
  - Updated `t3pCarrierKey(driver, model)` to inspect `model` FIRST (so Claude routed through Antigravity resolves to Claude Orange) and mapped every major family to its distinct primary brand color with zero collisions:
    - **DeepSeek / DSH / OpenCode Go** → **`cobalt`** (deep sapphire blue `#1d4ed8 → #2563eb → #38bdf8` / dark `#1e40af → #3b82f6 → #60a5fa`, radar dot `#3b82f6`)
    - **Claude (Opus / Sonnet / Haiku)** → **`amber`** (terracotta orange `#c2410c → #ea580c → #fb923c` / dark `#9a3412 → #f97316 → #fdba74`, radar dot `#f97316`)
    - **Codex (OpenAI / GPT / Astra)** → **`platinum`** (emerald green `#047857 → #059669 → #34d399` / dark `#065f46 → #10b981 → #6ee7b7`, radar dot `#10b981`)
    - **Gemini (Antigravity / Neon / Helium / Carbon / Hydrogen)** → **`iris`** (nebula violet `#5b21b6 → #7c3aed → #c084fc` / dark `#4c1d95 → #8b5cf6 → #d8b4fe`, radar dot `#8b5cf6`)
    - **Guard / Critical (`≥85%`)** → **Crimson Red** (`#9f1239 → #e11d48 → #fb7185` / dark `#881337 → #f43f5e → #fda4af`) — clearly distinct from Claude Orange.
  - Synchronized vials, sparklines, prism carets, swatches, radar dots, and Starlight Effort Slider fills/glows to the unified palette.
- **Carrier-Matched Pure-English Starlight Energy Reasoning Effort Slider (`effort.js`)**:
  - Redesigned `composer.effort` into a 3-tier energy bar (`low` zero-bar clean track, `mid` soft carrier fill + gentle stars, `high` vibrant outer aura + dual twinkling starlight layers + `18px` pearlescent jewel thumb) with border-stable active row pills and `prefers-reduced-motion` support.
  - Kept headings, step labels, and the `Default` badge **100% English** across all locales (removed Chinese gloss mapping and CSS heading override).
  - Watches the Model Picker header subtitle (`[data-model-picker-effort]`) so previewing/switching models updates the slider hue immediately.
  - Fixed `posFromY` drag denominator bug (`rect.height - rect.width` → `Math.max(1, rect.height - 2 * cap)`).
- **Silent Background Auto-Compaction (`后台自动压缩`)**:
  - Wired `host.agent.useSend()` (`dispatchMode: "queue"`) to dispatch exact, unmodified `"/compact"` maintenance commands (100% compliant with T3 `CommandPolicy`, Codex, Claude, Antigravity, and ACP) with **zero UI clutter** (single `压缩` button on Big Card/Banner and single **`后台自动压缩`** toggle in Settings, default **ON**).
  - Automatically triggers silently in the background when a turn finishes (`working: true -> false`) and context reaches the linked `guardThreshold` (default **`85%`**, `"off"` disables both banner and auto-compact), keeping the prompt cache warm without touching composer drafts.
  - Shows only a subtle `自动压缩` pill beside the water cup (`自动压缩中` in the vial footer) while active, followed by a quiet `自动压缩完成 · 释放 XX%` receipt toast on actual token drop.
  - Guarded by 10-minute cooldown, `+5%` plateau anti-loop (auto-cleared on actual compaction drop), best-effort draft backup on auto / strict zero-loss backup on manual, `ProviderCompactionUnsupportedError` silent circuit-breaker, and 90s failsafe timer cleanup.
- **Modularization & Codebase Hygiene**:
  - Extracted `T3PPrismEffortSlider` into `effort.js` and `T3PSettingsView` into `settings.js` (loaded cleanly before `web.js` in strict mode, zero external dependencies).
- **Draft Vault 5-Thread Cap & P1 Safety Fixes**:
  - Capped Draft Vault strictly at **5 threads total (pins included)** with 3 versions per thread and backup-before-`/compact` verification.
  - Fixed `700ms` rapid thread-switch draft crosstalk race in `t3pCreateFocusGuard` (`enhance.js` + `web.js`).
  - Added cross-process non-blocking `InstallLock` (`msvcrt.locking` / `fcntl.flock`, exit code `8`) across staging and worker lifetime in `scripts/safe_install.py`, plus `effort.js` & `settings.js` in `RUNTIME_FILES`.
  - Retained WebGL2 context-loss fresh-canvas recovery (`glGen` + `force2d` fallback) and verified painted pixels in `settings-light.png`.

## v0.13.1 (2026-12-30)

- **Real-Host Composer Rim & Limits Reactivity Fix**:
  - **Critical transparency bleed-through fix**: double-locked `[data-slot="composer-host"]` and `[data-slot="composer-shell"]` off in both JS (`isForbiddenHostBgEl`) and CSS (`:not([data-slot="composer-host"]):not([data-slot="composer-shell"])`) so the hollow `::before` perimeter mask can NEVER overwrite T3's `data-context-row` opaque/glass background (`[data-slot="composer-host"]::before`).
  - Resolved the inner `[data-chat-composer-main-surface="true"]` element whenever T3's `host.dom.composer()` returns the outer `[data-slot="composer-host"]` wrapper (across `t3pCreateComposerRim`, `t3pCreateStreamAura`, and Big Card `getAnchorRect`).
  - Fixed CSS stacking order in live T3 (`z-index: 30` on `::before` perimeter ring, `zIndex: "31"` on dynamic specular `<canvas>`, transparent override for the outer `[data-slot="composer-host"]::after` outline, and `:not(.ultrathink-frame)` guard so native Ultrathink frames are untouched).
  - Tuned idle ambient rim opacity (`0.78` light / `0.80` dark, `0.48` soft, `0.94` vivid) and `1.5px` mask stroke so the calm sapphire + right-side caustic dispersion rim reads clearly on real T3 canvases.
  - Added a zero-overhead `MutationObserver` + `ResizeObserver` re-attach in `t3pCreateComposerRim` and `active?.threadKey` dependency in `EnhanceMount` so late-mounting or replaced composers on boot / thread switch automatically receive the rim.
  - Fixed `HostLimitsReader` reactivity (`showUsed`, `name`, `label`, `usedPercent` tracked in signature with `lastSigRef` guard and `[sig, rawLimits]` deps).
  - Locked TPS and cache readouts everywhere (Big Card, bottom bar, vial footer, and Dock) to **session mean** (`速率 · 均值` / `均速` & token-weighted `缓存 · 均值` / `均缓` with `本 XX%` sub-value).
  - Replaced the Big Card middle `首字` (`TTFT`) KPI (often `—` on tool-driven turns) with **`上下文`** remaining token headroom + estimated turns left (`~轮`) or `余%`, keeping last TTFT inside the tooltip.
  - Fixed duplicate `Codex` quota tabs (`t3pShortTabLabel` now prioritizes `DSH / OpenCode Go` before `Codex`, deduplicates by `tabLabel` preferring native drivers, sorts `Gemini / Claude / Codex / DSH`, and shortens `antigravity:claude` title to `Claude`) and eliminated `Ge...` title truncation via `.t3p-q-head { flex-wrap: wrap }`.
  - **Folded-in `v0.13.1` audit optimizations**:
    - Fixed dead `metrics.avgStepTokens` field reference in `vial.js` (now `metrics.avgTurnDelta`) so `+NK/轮` fallback works when turn estimates are absent.
    - Fixed `ChatObserver` `speedChanged` comparison in `web.js` to include `sessionTps`, `avgTps`, `avgCacheHitPct`, and `savedTokens` so mean readouts never skip UI updates.
    - Synced `server.mjs` `ping` version dynamically from `plugin.json` (`0.13.1`).
    - Added customizable **Big Card quota pool visibility toggles** (`hiddenQuotaGroups`, uncheck pools you don't want, keeps >=1 visible) with concise titles (`Codex`, `DSH`, full `rawName` tooltip) and removed the 4-tab hard cap.
    - Always display session-mean `tok/s` in the glass vial footer when speed data exists (localized Chinese standby/guard/compacting labels otherwise).
    - Added optional **`剩余` / `Left` (`rem`)** bottom-bar metric pill, frameless 1:1 Settings stage preview bar, subtle Big Card **Dock** shortcut (`[data-t3p-pop-dock="1"]`), and **gear scroll + focus-ring flash** targeting `02 / 底栏与大卡片`.
    - Polished smooth blue caret (`data-t3p-caret-active`) to temporarily suppress the native caret only during its 650ms active glide so there is zero double-cursor ghosting.
    - Performance & hygiene: skipped 18-selector `pointermove` scans when no Prism surface is open, cached composer rect checks in `t3pCreateComposerRim` (`120ms`), narrowed code-fold `MutationObserver` to the conversation container (`450ms` debounce), removed dead `.t3p-pop-quota-row` / `.t3p-ttft-dot` CSS, and raised `safe_install.py` default `--wait-timeout` to `1800s`.
    - Forced **100% solid opaque composer surfaces** (`--glass-opacity: 100%` on `[data-slot="composer-shell"]` + solid `[data-chat-composer-main-surface="true"]` following light/dark `--card`) and solid opaque Prism popovers/dock/speed-card/quick-snips/code-bar with zero text bleed-through.
    - Added unified global **`均值 ↔ 实时` (`telemetryMode`, default `avg`)** toggle across bottom bar (`均速 / 均缓`), Big Card (`速率 · 均值 / 缓存 · 均值` with `实 XX%`), vial footer, Dock (`均速 / 均缓`), and Settings (`指标口径` + stage preview): one click on any speed/cache readout flips ALL surfaces simultaneously between session average and live/latest turn.
    - Switched Prism palette to **native T3 Code crisp white / zinc** (`var(--popover)`, `var(--card)`, `var(--muted)`, `var(--border)`, cool crystal air in WebGL2 tube) and **hoisted Big Card / Quick Snippets / Speed Card popovers into root `AppMount`** so host floating buttons (such as `滚动到底部`) never overlap the `压缩` button.
    - **Release-ready visual, UX, engineering & doc polish**: unified `~0轮` → amber **`<1轮` / `<1t`**, widened Dock compact 3-col KPI grid (`1.24fr / 0.86fr / 0.9fr`) with hover `⇄` toggle hint, added live-mode indicator dot + 1.6s switch toast + clickable Speed Card rows, softened light-mode top sheen (`0.44`) and synced it to `rimMode` (`prism / silver / off`), added subtle hover `⋮⋮` section drag grip, raised sparkline Y-axis labels to `10.5px` and readable UI labels to `11px`, renamed duplicate `炫彩` intensity option to `强烈`, replaced pixel jargon in `vialStyle` description, parallelized System Radar Git checks (4-worker pool), switched `safe_install.py` doctor process timestamps to milliseconds with 1s same-second tolerance, and aligned `plugin.json`, `README.md`, `README.en.md`, `vial-states.png`, and light-mode 2× screenshots.

## v0.13.0 (2026-12-30)

- **Permanent 0fps Ambient Composer Rim, Dual-Window Quota Block & Telemetry Polish**:
  - Refined pure CSS `0fps` ambient composer border (`::before` gradient mask + soft outer halo, `prism` / `silver` / `off`, light & dark tuned) to a calmer cool sapphire base with a localized right-side caustic dispersion glow using progressive `in oklch` / `in oklab` interpolation; live Canvas specular highlight smoothly layers on top when hovering or streaming.
  - Wired passive `host.agent.useLimits()` (`apiVersion 11`, zero extra network requests, 100% independent of separate quota-panel extensions) into the Big Card's bottom dual-window quota section (default **ON**, one-time migration `quotaCardOnV013`), complete with status pill (`充裕 / 余量偏紧 / 额度偏低 / 待命`), multi-pool switcher tabs (`Gemini | Claude | Codex`, auto-resetting on thread switch or popover close), gradient `5h窗口 / 周额度` bars, expected-remaining pace tick marks, concise countdowns (`47m`, `6d2h`), and `336px` bar-mode anti-wrap layout.
  - Upgraded `avgCacheHitPct` to **token-weighted average** (`ΣcachedInputTokens / ΣinputTokens`, persisted in `speedCache`) with cumulative saved tokens in tooltip; defaulted Big Card TPS readout to **`5轮` weighted** (`window → session → live`).
  - Hardened live DOM stream meter (`enhance.js`) against tool-first turns so post-tool text waits never inflate TTFT.
  - Slimmed Big Card height (removed redundant `电离光谱` header row while preserving `~` turn-derived hover hint, gated `estTurnsLeft` warnings to `>=60%` usage, removed duplicate header gauge icon and moved quota-panel jump onto the quota title).
  - Kept the composer bottom bar clean with **no `5h` / quota chip** (`["speed", "cache", "context"]`) and left the host's native left-side model picker DOM untouched.

## v0.12.0 (2026-12-30)

- **Cross-Engine Telemetry Hydration & Cache-First Layout**:
  - Added read-only on-demand `thread-telemetry` RPC in `server.mjs` (`readOnly: true` + `PRAGMA query_only = ON`) reading strictly numeric `turnTokenUsage` / `tokenUsage` fields, byte/char counts (zero message text or secrets), and tool counts from `statev2.sqlite`.
  - Eliminated blank cache hit, spectrum, TPS, and TTFT readouts on Antigravity / DSH-ACP threads: hydrates idempotently via `lastHydratedOrdinal`, avoids multi-tool TPS inflation by estimating visible reply tokens when `tool_items > 2`, and avoids bogus DB TTFT on tool-loop turns (`tool_items > 0` or `>30s`).
  - Added turn-derived `~` spectrum proportioning when hosts omit per-window breakdown (`spectrumEstimated: true`), clearly labeled `按本轮折算` / `Turn-derived`.
  - Added live DOM `t3pCreateStreamMeter` in `enhance.js` (active only while `working` and tab visible; pauses on `document.hidden`) to measure live TTFT & TPS when hosts omit `outputTokens`.
  - Persisted compact `historyCache` (20 threads × 40 points) and `speedCache` (20 threads) in `host.storage`, merging chronologically with DB `historyPoints` so session trends never reset to `1 pt` after reload.
  - Prioritized **Cache Hit %** over **TTFT** in the default bottom bar (`["speed", "cache", "context"]`, one-time migration `barNoTtftDefaultV012`; `首字` stays opt-in in Settings) and replaced `首字` with interactive `缓存 / 均缓` inside the Dock Context Lab compact 3-cell KPI strip.

## v0.11.1 (2026-12-30)

- **Proportion & Typography Polish**:
  - Enlarged the frameless bottom-right transparent crystal cup to `15×21px` (`22×7px` capsule, `16×16px` ring) and aligned the entire inline telemetry strip to `28px` matching the host send button (`12.5px` values, `11px` labels).
  - Upgraded the top-right `△` Dock trigger to `30×30px` (`17px` icon), widened the Big Card to `448px` (`336px` bar mode) with `25px` hero percentage, `14px` KPI values, and `6px` spectrum bar, and tightened the bottom action bar to `26px`.
  - Aligned the Cut-Crystal Effort Slider (`composer.effort`) to T3 host native `28px` track width, `21px` thumb, `38px` step spacing, and `13px` labels.
  - Narrowed default Prism Dock width to `420px` (one-time migration only for old `460px` default), refined Dock header (`44px / 15px`), enlarged switches (`38×21px`), reset dots (`20×20px`), standalone Speed Card (`264px / 12px`), and raised the readable font floor to `11–11.5px`.
  - Added a compact Dock-only Settings preview stage (`60×138px` native-res canvas) while retaining the full `72×165px` stage in standalone Settings; tightened compact Dock KPI cells so `115.7 t/s` never clips at `420px`.

## v0.11.0 (2026-12-30)

- **Unified Control Center & 4 Feature Upgrades**:
  - Added a searchable 5th `Settings` tab inside the `44px` Prism Dock rail (opened directly by Big Card `⚙`; `Shift+Click` resets section order), featuring global search, `Modified N` filter pill, per-setting `↺` reset dot, and header `👁` hold-to-peek transparency (fixed entrance animation `forwards` locking opacity).
  - Added multi-select `Bar metric pills` (`speed`, `ttft`, `cache`, `tokens`, `context`, min 1) and an opt-in standalone **Speed Card** (default off).
  - Upgraded Big Card top bar (`Context Window` + `⚙` + labeled `Vial / Bar` pill + `×`), aligned `%` and `used/max` on one baseline, added `280ms` long-press drag-to-reorder sections (`Escape` cancels; keyboard `↑/↓` retained in Settings), and an opt-in read-only quota summary row (default off, consumes only `t3x:carrier-pulse`).
  - Added `Prism / Silver / Off` composer rim modes, configurable Context Guard threshold (`75% / 80% / 85% / 90% / Off`, default `85%`), `Ultra / Focus / Eco` scene presets, and the toggleable **Cut-Crystal Effort Slider** (`composer.effort` replace slot, dynamically unregistered when off).

## v0.10.0 (2026-12-30)

- **1:1 Dual-Entry Flow & Visibility Fixes**:
  - Dedicated top-right `△` chat header button opens Prism Dock directly (auto-closing any open popover and clearing the host titlebar height); bottom-right crystal cup opens the Big Card directly with zero intermediate hover tooltip.
  - Added explicit visible `×` close buttons across Popover, Dock, and centered Modal with high-contrast keyboard focus rings.
  - Defaulted `turnbar` off and migrated legacy `"capsule"` configs once to `"tube"`.

## v0.9.0 (2026-12-30)

- **Obsidian Prism Four Zeros Aesthetic & Global Prism Borders**:
  - Replaced electric-blue switches and heavy black-brick snippet buttons with monochrome graphite/alabaster controls and true emerald `.t3p-dot.ok` indicators.
  - Added `t3pCreatePrismBorderEngine()` cursor-tracked `1.1px` multi-spectral refraction hairline borders across buttons, chips, cards, and rows (`0fps` idle sleep, independent Settings toggle `prismBorders`).
  - Restored Obsidian Prism multi-spectral optical dispersion rim on the active composer with live theme observer.
  - Refined WebGL2 glass tube: silver/cool-grey light-mode rims (eliminating black-pencil outlines), softened dark meniscus disc, removed cluttering inner arc lines, strengthened ground caustic contact shadow, and added native-resolution `heroW/heroH` rendering (`72×165` crisp Settings stage vial without CSS `scale(0.68)`).
- **3-Tier Optical Console (`vial ↔ bar`), Inline Trend & Handoff Removal**:
  - Removed `handoff` built-in snippet and all `交接 / Handoff` buttons from Popover and Guard Banner (retaining draft-safe `压缩 / Compact` and quiet 2-char `恢复 / Restore`).
  - Refactored Popover to Obsidian Prism 3-tier layout (`436px` glass vial ↔ `320px` compact bar mode; auto-bar `<460px`), dedicated full-width model row, unified 3-column `TPS / TTFT / Cache` KPI strip, and inline expandable/collapsible Trend fold card.
- **Swiss `44px` Monochrome Dock & 12 Bug Fixes**:
  - Eliminated Arial font fallback across all Popover, Quick Snippets, Dock, Modal, and Settings controls.
  - Fixed light-mode code-fold black smudge, Selection Bar overlapping Popover (`z-index: 9989` + open-popover guard), Popover covering Guard Banner, and Draft Budget Pill overlapping chat bubbles (moved inside composer top-right).
  - Scoped borderless cells strictly to `.t3p-metrics-grid` so Radar's 4 summary cards retain rounded `1px` borders.
  - Added `t3pFmtSignedTok` (fixes negative delta `(—)` readout), model-switch/recovery cache-break clearing, `<1 turn` phrasing, separated Draft Vault expand chevron + legible action icons (`opacity: 0.68`), live `t3pUseDarkMode` observer, single-row 6-category Snippets list, deduplicated Thread Radar pills, local Radar timestamps, and 2-char buttons (`复制`, `仅脏`, `恢复`).
  - Removed dead legacy CSS classes and unused `T3PPrismIcon` / `renderSwitchCard` helpers; updated Swiss numbered Settings groups (`01 /`–`05 /`).

## v0.8.0 (2026-12-30)

- **Whitespace Rhythm Refactor (`S1–S3`)**:
  - **S1 — Prism Dock Breathing Room**: Removed the redundant outer box around Dock Context Lab Hero (3 boxes → 1 glass well), expanded vertical section gaps to `14–16px`, widened stat-card padding (`9px 11px 11px`), and raised the trend sparkline height to `56px`.
  - **S2 — Single-Divider Airy Optical Console (`408px`)**: Consolidated the quiet advisor inline under the header summary (cutting horizontal dividers from 3 → 1), removed the footer top border, widened padding to `13px 16px`, and framed the `92×204px` WebGL2 vial inside a spacious `118px` pedestal bay.
  - **S3 — Grouped Settings Cards**: Split the 9-row settings card into 2 calm grouped cards (`Appearance & Optics` 4 rows + `Workflow & Automation` 5 rows) with `11px` row padding and `16px` card spacing.
- **Zero-Clutter Power Features (`F1–F5`)**:
  - **F1 — Sparkline Scrub**: Hover any point on the cumulative line or step-delta bar chart for a vertical dashed crosshair and live `Turn · Tokens (±Delta)` header readout.
  - **F2 — Session Cache Savings**: Displays real cumulative `Saved X` input tokens right in the Dock Trend header whenever `savedTokens > 0`.
  - **F3 — Expandable Draft Vault Preview**: Click any draft summary to expand/collapse multi-line content (up to `94px` scroll) to compare `v1 / v2 / v3` safely before restoring.
  - **F4 — Keyboard Snippets (`↑ ↓ + Enter`)**: Full keyboard selection and insertion inside both the right-click Quick Snippets menu and the Prism Dock Snippets search tab.
  - **F5 — One-Click Git Repo Path Copy**: Click any repository name/branch in System Radar to copy its absolute path with toast confirmation.

## v0.7.1 (2026-12-30)

- **Optical Glass Swatch Rail (`web.js`, `prism.css`)**: Replaced the glossy marble orbs and rainbow `Auto` wheel with a symmetrical 7-column precision optical swatch rail — flat vertical liquid-gradient glass discs matching the WebGL2 vial, frosted monochrome prism icon for `Auto`, delicate hue-matched active halo ring, and quiet localized micro-labels underneath (`随引擎 / 深海 / 铂翠 / 琥珀 / 鲸靛 / 紫晶 / 石墨`).
- **Final Craft Polish (`C1–C8`)**:
  - **C1**: Unified default `cobalt` composer prism rim stops to pure ice-sapphire-cobalt (zero rainbow pink/yellow cast).
  - **C2**: Anchored the Optical Console popover (and Quick Snippets) cleanly above the entire composer top edge so typed draft text is never covered.
  - **C3**: Removed duplicate idle `IDLE` pill in Popover header (kept glass bay footer) and duplicate `66.0%` inside the Dock glass well (bold `36px` stat owns percentage).
  - **C4 & C8**: Auto-hid the right-edge `Turn Bar` whenever the Dock drawer is open or conversation turns are hidden (e.g., Settings), synced its active color to `resolvedTone`.
  - **C5**: Removed raw orange `⚡` emoji from Settings labels and replaced mini composer skeleton bars with authentic muted prompt copy + send circle.
  - **C6 & C7**: Kept healthy `60–84%` toolbar trigger text calm neutral (liquid carries the hue), softened light-mode hairline matrix borders, and balanced Dock rail brand alignment.

## v0.7.0 (2026-12-30)

- **Gallery-Grade Optical Elevation (`B1–B5`)**:
  - **B1 — 90% Neutral + 10% Single Monochromatic Optical Hue Family (`prism.css`, `vial.js`, `toolbox.js`, `web.js`)**: Replaced competing rainbow bars/swatches/pills with per-tone CSS custom property families (`deep / mid / ice / glow`) matching the active carrier (`cobalt`, `platinum`, `amber`, `indigo`, `iris`, `mono`); muted amber is reserved strictly for real warnings, Cache Breaks, and critical thresholds.
  - **B2 — Neutral Crystal-Quartz Glass Vial & Atmospheric Backlight (`shader.js`, `prism.css`)**: Eliminated hue-cast outer rims on `Standby` and light mode (neutral silver/smoky-quartz rim with subtle wet-wall bleed only where submerged), lowered meniscus disc opacity for translucent subsurface-lit liquid, boosted colored refractive caustic projection beneath the tube on light alabaster floors, removed hardcoded blue anchors from non-cobalt shaders, and added tone-matched radial showcase backlighting inside `.t3p-pop-well` and `.t3p-lab-well`.
  - **B3 — Ultra-Airy Optical Console Popover (`vial.js`, `prism.css`, `web.js`)**: Defaulted the popover Trend sparkline off (full-width Line ↔ Delta chart stays in Prism Dock Context Lab and can be re-enabled in Settings), trimmed popover width to `396px` with generous padding, collapsed telemetry into 1 seamless borderless mono line (`TTFT · TPS · Hit`), and removed the redundant popover draft preview text row.
  - **B4 — Gallery-Grade Dock & Jewel Toolbar Trigger (`toolbox.js`, `vial.js`, `prism.css`)**: Replaced the bordered yellow advisor box in Context Lab with a quiet unboxed left-accent strip (warn/danger only), refined 3×2 matrix micro-bars to `1.5px` monochromatic hairlines (`0.56` opacity), switched compact toolbar trigger to integer percentage (`66%`, keeping `66.0%` inside console/Dock), and added a subtle glass top specular highlight + hover halo.
  - **B5 — Cinematic Optical Gallery Settings Stage & 7-Orb Tone Picker (`web.js`, `prism.css`)**: Redesigned Settings top preview as an atmospheric gallery stage with live WebGL2 glass vial + live miniature glowing composer prism rim frame + mini liquid capsule trigger; localized 100% of ZH/EN tone & style labels (zero raw English slugs in Chinese UI); replaced the orphan-slot `4×2` tone grid with 7 symmetrical glossy crystal orbs.

## v0.6.0 (2026-12-30)

- **Minimalist Obsidian / Alabaster Design System (`prism.css`, `shader.js`)**:
  - Shifted dark tokens to pure neutral smoked obsidian (`#121316` / `#0c0d10`, zero blue cast) and light tokens to warm alabaster ceramic (`#faf8f4` / `#f1eee7`), making jewel-glass hues pop sharply.
  - Tuned light-mode empty glass clarity, added dual-layer silky borosilicate left reflection rod, and tightened the composer prism rim outer bloom by ~40% into a razor-sharp diagonal refraction spine.
- **Button Subtraction & Entry Consolidation (`vial.js`, `toolbox.js`, `web.js`)**:
  - **Single default toolbar entry**: merged the standalone `⚡` button into right-click on the vial trigger (optional toggle in Settings, default off).
  - **Borderless hairline Optical Console (`416px`)**: removed nested card boxes & dashed draft frame; collapsed `Dock` and optional `Jump to quota` into quiet `22px` header icon buttons; trimmed footer to `Compact / Handoff` (+ subtle `Restore` link when a draft exists); whisper-quiet advisor line appears only on warnings/danger; clicking the trend sparkline or `Line ↻` toggles cumulative vs step-delta bars.
  - **Right `38px` Vertical Icon-Rail Prism Dock**: replaced the chunky 2-row header with a sleek single-row title bar (3 borderless icon buttons) + right-edge vertical icon rail; unified 3×2 hairline metric matrix; Draft Vault v2 secondary actions (`Pin / Append / Copy / Delete`) fade in quietly on hover alongside `Restore`.
  - **Settings Polish**: recessed segmented controls, real-color tone dots on all 7 palettes, subtle `↺` appearance reset icon, and collapsible `Modules (X/12)` drawer (default collapsed).

## v0.5.0 (2026-12-30)

- **Hardcore Industrial Telemetry Core (`physics.js`)**:
  - Added **4-layer rate-quality filter** (`short-burst` rejection, `short-tool-window` quarantine, median+MAD outlier guard) plus clickable `live / 5-turn weighted / session avg` TPS cycling and TTFT speed indicator dot (`<1s / 1–3s / >3s`).
  - Added **Cache Break detection** (`>=25%` drop from `>=50%` or `>=20k -> 0` wipe, recovery after 2 healthy turns, cumulative saved tokens).
  - Added **Compaction Drop calibration** (auto-tags drop points, resets `avgTurnDelta` growth baseline, rejects noisy trailing error-turn spikes, shows `Compacted -X%` chip).
  - Added **known model reference window fallback** (`~` prefix when host omits `maxTokens`), **mid-thread engine switch (`⚡`) detection**, and a **1-line Context Health Advisor**.
- **Micro-Optical WebGL2 & Auto-Carrier Aura (`shader.js`, `vial.js`)**:
  - Added **`Auto / 随引擎`** default optical tone across **6 palettes** (`cobalt` Antigravity, `platinum` Codex, `amber` Claude, `indigo` DSH, `iris`, `mono`), synchronized across trigger capsule, WebGL2 vial, composer prism rim, and smooth caret.
  - Added **curved glass-wall etched laser graduation arcs**, **concentric meniscus ripple ring** on poke/droplet/new tokens, subtle **cavity mouse parallax**, and live **streaming capsule shimmer**.
- **Drawer, Multi-Agent Habits & Settings (`enhance.js`, `toolbox.js`, `web.js`)**:
  - Added switchable **Cumulative Line ↔ Step-Delta Bar Chart**, **6 stat-card `2px` semantic micro-bars**, invisible **Composer Soft-Budget Token Pill** (hidden when `<120` chars), **multi-agent snippets** (`L2/L3 Dispatch`, `P0/P1 Audit`, soft-budget tags), **Draft Vault v2** (3 versions per thread, Pin protection, `Replace / Append`), **Multi-Agent Thread Radar** (3 summary pills + carrier dots + age), **Radar Runtime Self-Check strip**, **Live WebGL2 Settings Preview**, **Popover Section Order/Visibility customizer**, and **Config JSON Export/Import/Reset**.
- **Optional Zero-Coupling Cross-Plugin Event Bridge**:
  - Silently listens for optional read-only `CustomEvent("t3x:carrier-pulse")` (zero shared code, zero quota bars, zero billing endpoints). Adds L1 dual-risk Guard banner tip, L2 smart handoff recommendation, L3 subtle `Jump to quota` icon button (only shown when pulse received), and L4 opt-in low-quota rim breath (default off).

## v0.4.0 (2026-12-30)

- **Scheme C Flagship Optical & Workflow Upgrade (`V1–V6 + F1–F6`)**:
  - **V1 Jewel-Glass WebGL2 Shader**: added ground caustic shadow projection beneath the tube, chromatic dispersion micro-rim, thick inner top glass lip bevel, wave-coupled shimmer caustics, and brighter honey-amber `Guard` & crystal-porcelain light palettes.
  - **V2 & V3 Floating Resizable Prism Dock**: upgraded toolbox to default right-edge floating frosted drawer (`360–580px` drag-resizable left sash, toggleable `Center / Dock`), unified `24×24` linear SVG icons, dense dual-column Context Lab, and top-center non-overlapping toast.
  - **V4 3 Toolbar Trigger Styles**: **`Capsule`** (`26×13px` horizontal liquid pill), **`Tube`** (`16×22px` crystal test-tube), and **`Ring`** (`18×18px` optical ring).
  - **V5 Dual-Layer Composer Prism Rim**: added outer diffuse bloom + crisp prismatic spine + white-cyan cursor hotspot + `Soft / Normal / Vivid` intensity selector.
  - **V6 Micro-Motion**: added spring-damped **Smooth Caret** and zero-node 5-step `CSS.highlights` **Ink Stream Feathering**.
  - **F1–F6 Workflow Suite**: real **`TTFT / TPS` speed tracker** & clickable latest/avg cache hit, **Turn Navigation Rail**, **Selection Mini-Bar (`Ask / Save / Copy`)**, **Focus Guard + debounced draft persist**, **Sticky Long-Code Folding** (zero color override), and toolbar **`⚡` Quick Snippets** capsule.
- All 12 modules toggle independently with 6s Undo and zero idle cost; strictly separate from `t3code-quota-panel`.

## v0.3.0 (2026-12-29)

- **Clean-Room WebGL2 3D Optical Glass Test-Tube Engine (`shader.js`)**:
  - Replaced flat Canvas 2D stripes with a real GLSL ES 3.00 dual-wall SDF rounded capsule (`96×220` CSS px, 2× DPR) featuring 3D perspective elliptical meniscus, 24-node Catmull-Rom wave texture, cylindrical volumetric shading, 3-octave fBM convection, twinkling cylindrical ion stardust, bottom caustic pool, rising bubbles, falling teardrops, wet-wall trails, Snell-shifted glass reflection rod, and blue-noise dithering (with high-craft Canvas 2D fallback).
  - Unified optical ion spectrums for `Standby`, `Sapphire`, `Iris`, `Amber`, `Mono`, molten solar-amber `Guard`, and luminous amethyst `Compacting` (with animated diagonal compression shimmer bands).
  - **Surpassing features**: adaptive graduated scale ticks for any `maxTokens` window (+ amber auto-compact chevron), **3D holographic ghost-draft elliptical ring**, and **interactive 3D curved slice laser reticle**.
- **Two-Column Smoked-Obsidian / Porcelain Optical Console Popover (`416px`)**:
  - Dedicated left recessed glass bay (`116px`) housing the live WebGL2 `96×220` test-tube (`200K · 66.0%` header + live status footer), paired with draggable slosh header card, optical spectrum breakdown rows (including `Draft preview`), recessed trend sparkline, Draft Vault quick-restore, and calm Four-Zeros action buttons.
- **Sleek Toolbar Crystal Capsule (`14×20px`) & Optional Composer Prism Rim (`modules.rim`)**:
  - Upgraded toolbar trigger to a razor-sharp miniature crystal capsule (`Pill / Tube` modes).
  - Added independently toggleable non-invasive `1.5px` optical prism rim hugging the active composer surface only (auto-sleeps to `0×0` when idle) and 4-tone `Optical tone` setting.
- Updated `tests/test_prism_core.mjs` and Playwright WebGL2 E2E (`tests/test_prism_ui.py`) verifying real `webgl2` rendering, pixels, prism rim mount/unmount, zero quota leakage, and 5-state showcase screenshots.

## v0.2.0 (2026-12-29)

- **Hydrodynamics & Optical Craft Upgrade**:
  - Upgraded `physics.js` to fixed-timestep **120Hz sub-stepping** with pendulum tilt inertia, draining wet-wall film trails, hanging ceiling pendant teardrop (detaches & splashes into 2 micro-bubbles), 3D back-wave phase, and interactive `poke()` crater ripples.
  - Upgraded toolbar vial to slender **`18×24px`** laboratory cylinder with `Pill / Tube` display switch, and Context Lab hero vial to tall **`76×146px`** clickable vessel (`Click to ripple`).
  - Added **3-layer stratified optical liquid** (`cached / uncached / output`) wired to live hover highlighting across popover, Context Lab legend, and metric cards.
  - Added live **ghost draft meniscus** dashed waterline previewing unsent draft impact.
- **Native Context Guard (`composer.banner`)**:
  - Added 5th independently toggleable module `guard` using native `host.ui.ComposerBanner` (with safe fallback) at `>= 88%` or near `autoCompactThreshold`, featuring draft-safe `/compact`, `Handoff`, and per-thread dismiss.
- **Prism Toolbox Enhancements**:
  - Added `Compact / Wide` (`720px ↔ 880px`) width toggle, Y-axis sparkline labels (`max` & `compact`), Snippets JSON **Import / Export**, live `Pending N` count badge on Threads, and **Dirty only** filter + sanitized Markdown **Copy** report on Radar.
- Expanded Node unit tests and Playwright E2E + added 5-state optical vial showcase screenshot (`screenshots/vial-states.png`).

## v0.1.0 (2026-12-29)

- Initial clean-room MIT release for T3 Code Extensions (`apiVersion 11`), completely independent from `t3code-quota-panel`.
- Embedded fluid context vial, Hover HUD, governance popover, draft-safe `/compact`, Draft Vault, 4-module Prism Toolbox, 6s Undo toast, full bilingual i18n, and Ubuntu `CI` & `Release` workflows.

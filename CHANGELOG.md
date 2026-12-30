# Changelog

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

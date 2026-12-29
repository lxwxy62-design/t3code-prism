# Changelog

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

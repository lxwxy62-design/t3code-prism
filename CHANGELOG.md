# Changelog

## v0.1.0 (2026-12-29)

- Initial clean-room MIT release for T3 Code Extensions (`apiVersion 11`), completely independent from `t3code-quota-panel`.
- Added input-area **Physics Fluid Context Vial** (`composer.toolbar`) with 1D shallow-water physics, micro-bubbles, compacting squeeze/recoil, dashed auto-compact threshold mark, idle rAF sleep, and `prefers-reduced-motion` degradation.
- Added **Hover HUD** and **Click Governance Popover** with 4-segment token bar, session sparkline, draft-safe `/compact` backup, handoff prompt insertion, and quick Toolbox launcher.
- Added **Prism Modular Toolbox** (`Mod+Alt+P`, `1–4` tabs, `Esc` to close) with 4 on-demand modules:
  - **Context Lab & Draft Vault** (automatic draft snapshots on thread switch / compact, restore/copy/delete)
  - **Snippets** (6 bilingual built-ins + variable interpolation + custom CRUD)
  - **Thread Radar** (cross-environment pending/error/running priority list, zero polling when closed)
  - **System Radar** (read-only Skills, Workflows, sanitized MCP names/flags, auto-discovered Git repos via `server.mjs`)
- Added 6-second Undo toast for module toggles and full Chinese/English i18n (zero CJK leaks in English mode).
- Added Node core/server tests (`tests/test_prism_core.mjs`), Playwright UI/E2E screenshot suite (`tests/test_prism_ui.py`), and GitHub Actions `CI` & `Release` workflows.

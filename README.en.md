# T3 Prism (`t3code-prism`)

An independent **MIT-licensed** enhancement suite for **T3 Code Extensions** (`apiVersion 11`), inspired by the fluid-vial and zero-idle modular architecture of `Obsidian Prism` — upgraded with 120Hz fixed-timestep hydrodynamics, interactive 3-layer stratified liquid, ghost draft meniscus preview, and native `composer.banner` Context Guard.

> **Strict Separation**: `t3-prism` is **100% independent** from `t3code-quota-panel` (separate repository, extension ID, storage, styles, and zero quota/billing UI). It does not override global themes or skins.

## On-Demand Modules (Zero Idle Cost When Disabled)

1. **Slender 120Hz Optical Fluid Context Vial (`composer.toolbar`)**
   - Fixed-timestep 120Hz shallow-water solver on 2× DPR Canvas 2D (zero dependencies): pendulum tilt inertia, draining wet-wall film trails, hanging ceiling pendant teardrop while working, 3D front/back surface waves, caustic bottom glow, and click-to-ripple interaction on the hero vial.
   - **Interactive 3-layer stratified liquid**: hover `Uncached / Cached / Output` in the popover or Context Lab to highlight the exact optical band inside the vessel.
   - **Live ghost draft meniscus**: dashed preview line showing how your unsent draft raises context usage.
   - **Pill / Tube styles**, 1.6s calm rAF sleep, and `prefers-reduced-motion: reduce` support.
2. **Native Context Guard Banner (`composer.banner`)**
   - Uses `host.ui.ComposerBanner` when context reaches `>= 88%` or nears auto-compact, with draft-safe **`Compact`**, **`Handoff`**, and per-thread dismiss.
3. **Modular Prism Toolbox (`Ctrl+Alt+P` / `⌘⌥P`, `1–4` tabs, `Esc`, `Compact / Wide`)**
   - **Context**: Clickable `76×146px` hero vial, Y-axis sparkline, 2×3 metrics grid, and **Draft Vault**.
   - **Snippets**: 6 bilingual built-ins with variable interpolation, custom CRUD, and safe JSON **Import / Export**.
   - **Threads**: Live `Pending N` badge count across environments; mounted only while active.
   - **Radar**: On-demand read-only `server.mjs` scan (zero background polling) with **Dirty only** Git filter and sanitized Markdown **Copy** report.
4. **6-Second Undo Toast** when toggling modules off; full English/Chinese i18n with zero CJK leaks.

## Tests

```bash
node --test tests/test_prism_core.mjs
python -B -X utf8 tests/test_prism_ui.py --screenshots
```

## License

[MIT License](./LICENSE).

# T3 Prism (`t3code-prism`)

An independent **MIT-licensed** enhancement suite for **T3 Code Extensions** (`apiVersion 11`), inspired by the fluid-vial and zero-idle modular architecture of `Obsidian Prism`.

> **Strict Separation**: `t3-prism` is **100% independent** from `t3code-quota-panel` (separate repository, extension ID, storage, styles, and zero quota/billing UI). It does not override global themes or skins.

## On-Demand Modules (Zero Idle Cost When Disabled)

1. **Physics Fluid Context Vial (`composer.toolbar`)**
   - 1D shallow-water spring-damper solver on 2× DPR Canvas 2D (zero dependencies): ripples on token growth and pointer stir, micro-bubbles while working, squeeze & recoil animation during compaction, 4 semantic tones (sky / amber / coral / violet), and dashed auto-compact threshold line.
   - Graceful empty vessel fallback when a thread awaits its first turn or a driver does not report `contextWindow`.
   - Stops `requestAnimationFrame` automatically after 1.6s of calm (0% idle CPU) and respects `prefers-reduced-motion: reduce`.
   - Hover HUD + Click Governance Popover: stacked token breakdown, sparkline, draft-safe **`/compact`** (auto-saves any non-empty draft to the Draft Vault first), structured handoff insert, and Toolbox launcher.
2. **Modular Prism Toolbox (`Ctrl+Alt+P` / `⌘⌥P`, `1–4` tabs, `Esc` to close)**
   - **Context**: Hero fluid vessel, 6 token metrics, session growth curve, and **Draft Vault** (restore/copy/delete).
   - **Snippets**: 6 bilingual built-in prompts with `{model}` / `{context_pct}` / `{used_tokens}` / `{max_tokens}` interpolation plus custom CRUD.
   - **Threads**: Mounted only while active; sorts pending/error/running threads first across environments with click-to-open.
   - **Radar**: On-demand read-only `server.mjs` scan (zero background polling) for Skills, Workflows, sanitized MCP server names/states, and discovered local Git repositories.
3. **6-Second Undo Toast** when toggling modules off.

## Tests

```bash
node --test tests/test_prism_core.mjs
python -B -X utf8 tests/test_prism_ui.py --screenshots
```

## License

[MIT License](./LICENSE).

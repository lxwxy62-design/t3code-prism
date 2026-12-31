# T3 Prism (`t3code-prism`)

Clean-room **MIT-licensed** optical, telemetry, and multi-agent workflow suite (`v0.15.0`) for **T3 Code Extensions** (`apiVersion 11`) — strictly independent from `t3code-quota-panel` with zero global theme hijacking.

## Highlights (`v0.15.0`)

- **Scheme-A Flat-Bottom Crystal Cup & Top Brand Ridge (`v0.15.0`)**: Replaces the rounded test-tube with an original thick-base flat-bottom crystal tumbler (`10.5px` refractive slab, crisp left-outside `25%/50%/75%` ticks + crimson `85%` guard line, matching flat-bottom mini cup, dual-bevel crystal entry icon). Replaces the 6-color rainbow border with a centered `2px` top brand optical horizon ridge (`ridge` / `silver` / `off`) while preserving a **100% solid opaque composer** across all backdrops.
- **Atmospheric Canvas Backdrops & Local Wallpaper Scrim**: Adds 0fps built-in backdrops (`paper` Warm Porcelain default, `aurora` brand-tinted mist, `grid` optical dot-matrix, `native` pure white/obsidian) with `soft / standard / vivid` intensity, plus optional client-side local image wallpaper upload with a `40%–95%` eye-care scrim slider (default `80%`).
- **Global Hit Rate, Top-Pill Drawer & 4-Group Settings**: Unifies cache metrics to **Hit Rate** (`命中率`) and `Crystal` (`晶柱杯`) across every surface, removes the `44px` right icon rail and duplicate module menu popover, adopts a top segmented pill nav bar, consolidates Settings into 4 crisp groups (10 deduplicated standalone modules + collapsible section order & Advanced), and hardens quota pool deduplication.

## Core Features (earlier release history lives in [CHANGELOG.md](./CHANGELOG.md))

- **Unified Brand Palettes & English Starlight Effort Slider (`effort.js`)**: Model-first `t3pCarrierKey` matches cups, ridges, carets, swatches, radar dots, and the **100% English** 3-tier Starlight Effort Slider (**DeepSeek/DSH** `cobalt` blue, **Claude** `amber` orange, **Codex** `platinum` emerald, **Gemini/Antigravity** `iris` violet, **Guard `≥85%`** crimson).
- **Silent Background Auto-Compaction**: Dispatches exact unmodified `"/compact"` via `host.agent.useSend()` when a turn finishes above threshold (default **ON**, linked to `guardThreshold` `85%`), leaving drafts untouched with 10m cooldown, `+5%` plateau guard, and silent unsupported-provider circuit-breaker.
- **Root-Hoisted Big Card & Global `Avg ↔ Live` Toggle**: Switches between `Crystal ↔ Bar`, shows dual-window quota pools (customizable, min 1), unifies cache metrics to **Hit Rate**, and prevents host buttons from overlapping `Compact`.
- **Top-Pill Prism Dock & 4-Group Settings**: Opens with `Ctrl+Alt+P` (`⌘⌥P`) with a top segmented pill bar (`Context / Snippets / Threads / Radar / Settings`), resizable `360–580px` width, 10 deduplicated standalone modules, separate **Reset Appearance** and **Reset All** actions, and JSON config backup/import (excluding drafts and wallpaper bytes).
- **Zero-`SCAN` Async SQLite Telemetry**: `server.mjs` executes indexed read-only queries (`PRAGMA query_only = ON`, `PRAGMA busy_timeout = 1000`) exclusively inside an isolated `node:worker_threads` worker with controlled forced refresh.

## Verification

```bash
node --test tests/test_prism_core.mjs
python -B -X utf8 tests/test_prism_ui.py --screenshots
```

## License

[MIT License](./LICENSE).

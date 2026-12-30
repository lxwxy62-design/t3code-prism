# T3 Prism (`t3code-prism`)

Clean-room **MIT-licensed** optical, telemetry, and multi-agent workflow suite (`v0.14.0`) for **T3 Code Extensions** (`apiVersion 11`), inspired by `Obsidian Prism` — strictly independent from `t3code-quota-panel` with zero global theme hijacking.

## Highlights (`v0.14.0`)

- **Unified Non-Conflicting Brand Palettes, English Starlight Effort Slider & Silent Background Auto-Compaction (`v0.14.0`)**: Model-first `t3pCarrierKey` aligns vials, sparkles, carets, swatches, radar dots, and Effort Slider to distinct primary brand hues (**DeepSeek/DSH** `cobalt` blue, **Claude** `amber` terracotta orange, **Codex** `platinum` emerald green, **Gemini/Antigravity** `iris` violet, **Guard `≥85%`** crimson red). Extracts `effort.js` (**100% English** headings/labels/`Default` badge, 3-tier Starlight Energy Slider watching the Model Picker header, fixing `posFromY` drag scaling) and `settings.js` out of `web.js`. Adds **Silent Background Auto-Compaction** via `host.agent.useSend()` (default **ON**, linked to `guardThreshold` `85%`, zero extra buttons): dispatches exact unmodified `"/compact"` silently when a turn ends above threshold, leaves drafts untouched, shows only a subtle `Auto-compact` pill plus `freed XX%` receipt toast, with 10m cooldown, `+5%` plateau guard (reset on actual compaction drop), and silent unsupported-provider circuit-breaker. Caps Draft Vault at **5 threads total (pins included)**, fixes the 700ms rapid thread-switch draft crosstalk race, adds WebGL2 fresh-canvas recovery checks, and adds a cross-process `InstallLock` (exit `8`) to `scripts/safe_install.py`.

## Highlights (`v0.13.1`)

- **Native T3 Crisp White/Zinc, Root-Hoisted Popovers & Polish (`v0.13.1`)**: Matches T3 Code's native light/dark CSS tokens (`--popover`, `--card`, `--muted`, `--border`) with 100% solid opaque composer/cards (`--glass-opacity: 100%`), double-locked inner `[data-chat-composer-main-surface="true"]` rim (`z-index: 30`, canvas `31`, `.ultrathink-frame` safe), and root-hoisted `T3PVialPopovers` preventing host buttons (e.g., scroll-to-bottom) from overlapping `Compact`. Adds unified global **`Avg ↔ Live`** toggle (with live indicator dot, toast feedback, hover `⇄` hint, and clickable Speed Card rows), customizable quota pool toggles (min 1, deduplicated `Gemini / Claude / Codex / DSH`), `<1t` amber headroom cue, softened `rimMode`-linked top sheen, drag-grip hover cues, `11px` readable font floor, optional `Left` (`rem`) bar pill, Big Card Dock shortcut & gear highlight, `Vivid` renamed cleanly, 4-way concurrent Git radar, and millisecond doctor cache check.

- **0fps Ambient Composer Rim & Dual-Window Quota Block (`v0.13.0`)**: Permanent subtle CSS gradient composer border (`prism` via `in oklch`, `silver` via `in oklab`, or `off`) with zero idle JS loop, layered under the dynamic Canvas specular highlight on hover/streaming; Big Card now includes a default-ON Obsidian Prism dual-window quota block fed by T3's passive `host.agent.useLimits()` (status pill, `Gemini / Claude / Codex` tabs, `5h / Weekly` bars, pace tick marks & ETAs, zero extra requests). Bottom bar intentionally keeps **no `5h` chip** (`TPS / Cache / Pct`).
- **Cross-Engine Telemetry & Cache-First Layout (`v0.12.0`)**: Read-only on-demand `thread-telemetry` RPC (`readOnly: true` + `PRAGMA query_only = ON`, numeric fields only — zero message text or secrets) hydrates Antigravity / DSH-ACP cache hit, `~` turn-derived spectrum breakdown, multi-tool-safe TPS, and exact history points from `statev2.sqlite`; live DOM stream meter measures TTFT/TPS only while generating and visible; persistent `historyCache` & `speedCache` prevent trend resets on reload; default bottom bar shifts to `TPS / Cache / Pct` (TTFT stays opt-in in Settings) and Dock Context Lab replaces `TTFT` with toggleable `Cache / Avg Cache`.
- **Balanced Host Proportions (`v0.11.1`)**: `15×21px` frameless crystal cup (`22×7` capsule / `16px` ring) and `28px` inline telemetry strip aligned with the host send button (`12.5px` values, `11px` labels); `30×30px / 17px` header `△` trigger; `448px` (`336px` bar) Big Card with `25px` hero `%`, `14px` KPIs, and `6px` spectrum bar; `28px` host-aligned Cut-Crystal Effort Slider; `420px` default Dock with compact `60×138px` Settings stage (`72×165px` in standalone Settings); `38×21px` switches, `20×20px` reset dots, and an `11px` readable font floor.
- **Unified Control Center (`v0.11.0`)**: Searchable 5th **Settings** tab in the `44px` Dock rail (direct jump via Big Card `⚙`, `Shift+Click` resets section order) with `Modified N` filter, per-setting `↺` reset, and header `👁` hold-to-peek transparency; multi-select bar metrics + opt-in standalone **Speed Card**; `280ms` long-press drag-to-reorder sections (`Esc` cancels); `Prism / Silver / Off` composer rim; configurable Guard threshold (`75/80/85/90/Off`); `Ultra / Focus / Eco` presets; opt-in read-only quota row (default off); and toggleable `composer.effort` Cut-Crystal Slider (13 modules total).
- **1:1 Dual-Entry Flow (`v0.10.0`)**: Top-right `△` opens Prism Dock directly with titlebar-safe clearance; bottom-right crystal cup opens the Big Card directly with zero hover tooltip; explicit visible `×` close buttons everywhere; `turnbar` defaults off.
- **Core Foundation**: Interactive cursor-tracked optical prism borders (`0fps` idle), Four Zeros monochrome baseline, 4-layer burst/MAD rate filtering, cache-break detection, compaction calibration, Draft Vault v2, multi-agent snippets, Thread Radar, and read-only System Radar (MCP names/flags only, zero secrets).

## Verification

```bash
node --test tests/test_prism_core.mjs
python -B -X utf8 tests/test_prism_ui.py --screenshots
```

## License

[MIT License](./LICENSE).

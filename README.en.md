# T3 Prism (`t3code-prism`)

Clean-room **MIT-licensed** optical, telemetry, and multi-agent workflow suite (`v0.12.0`) for **T3 Code Extensions** (`apiVersion 11`), inspired by `Obsidian Prism` — strictly independent from `t3code-quota-panel` with zero global theme hijacking.

## Highlights (`v0.12.0`)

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

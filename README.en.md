# T3 Prism (`t3code-prism`)

Clean-room **MIT-licensed** optical, industrial-telemetry, and multi-agent workflow suite (`v0.8.0`) for **T3 Code Extensions** (`apiVersion 11`), inspired by `Obsidian Prism` — strictly independent from `t3code-quota-panel` with zero global theme hijacking.

## Highlights (`v0.8.0`)

- **Whitespace Rhythm Refactor (`S1–S3`)**: Borderless Prism Dock hero (eliminating 3-layer box nesting), generous `14–16px` section cadence, `56px` trend sparkline, single-divider `408px` Optical Console with `92×204px` pedestal vial bay, and Settings split into 2 calm grouped cards (`Appearance & Optics` + `Workflow & Automation`).
- **Zero-Clutter Power Features (`F1–F5`)**: Interactive sparkline scrub crosshair with live `Turn · Tokens (±Delta)` readout, real cumulative session cache-savings indicator, click-to-expand Draft Vault v2 preview for comparing `v1 / v2 / v3`, keyboard `↑ ↓ + Enter` navigation in Quick Snippets and Dock Snippets, and one-click Git repository path copy in System Radar.
- **Monochromatic Optical Craft**: 7-column vertical liquid-gradient optical swatch rail (frosted prism icon for `Auto`), pure monochromatic `cobalt` composer rim, zero-overlap console anchored above the composer, auto-hiding `Turn Bar`, neutral crystal-quartz rims, translucent subsurface meniscus, and light-mode colored refractive caustics.
- **Retained Full Feature Suite**: 4-layer TTFT/TPS rate-quality filter, Cache Break detection, compaction calibration, fallback model windows, route shift, Draft Vault v2, multi-agent snippets, Thread Radar, System Radar self-check, right `38px` vertical icon-rail Dock, and optional read-only `t3x:carrier-pulse` bridge.

## Verification

```bash
node --test tests/test_prism_core.mjs
python -B -X utf8 tests/test_prism_ui.py --screenshots
```

## License

[MIT License](./LICENSE).

# T3 Prism (`t3code-prism`)

Clean-room **MIT-licensed** optical telemetry, empty-chat Home Studio, single-source redaction/SmartCrusher context engine, and multi-agent workflow suite (**`v0.22.6`**) for **T3 Code Extensions** (`apiVersion 11`).

> **Strict Independence**: Completely standalone from `t3code-quota-panel` (extension ID `t3-prism`, isolated storage and CSS, zero port/billing/quota backend code). Optional read-only pulse events (`t3x:carrier-pulse`) and a 1-click locate event are supported when both are installed; otherwise T3 Prism runs silently on its own.

## Quick Start (3-Second Hot-Install, Zero Restart)

1. **In-app 1-click install (Recommended, zero restart)**: Open T3 Code Extensions → **Settings → Extensions → Extension Marketplace**, search `T3 Prism` (tagged `t3code-extension`), or paste **`https://github.com/lxwxy62-design/t3code-prism`** directly. Live in ~3 seconds; future updates take 1 click via **Check for updates**.
2. **Offline ZIP import (3 seconds, zero restart)**: Download **`t3code-prism-v0.22.6.zip`** (~`510 KB`, **~95% slimmer** runtime-only archive), verify **`SHA256SUMS.txt`**, and import in **Settings → Extensions**.
3. **Shortcuts**: **`Ctrl+Alt+P`** (`⌘⌥P` on macOS) opens Prism Dock; **`Ctrl+Alt+K`** (`⌘⌥K`) or **`Alt+Click`** on the cup compacts/hands off in 1 step; **`Alt+Shift+Z`** toggles focus mode; **`Ctrl+Alt+F`** / **`Alt+Shift+F`** (`⌘⌥F`) opens in-page conversation & code find.

> Regular users never need Python, CLI scripts, or T3 Code restarts. `scripts/safe_install.py` below is an **optional maintainer-only tool** for offline pre-bundled `server.asar` replacement.

## Compatibility & Privacy

| Platform | ZIP Install | Offline Swap (`safe_install.py`) | Local Data & Permissions |
|---|---|---|---|
| **Windows** | Recommended | Supported (WMI detached worker) | `ui` / `agent` / `server`; stored in `~/.t3/userdata/t3x-server/data/t3-prism/` |
| **macOS** | **Strongly recommended** (preserves `.app` signature) | Layout check supported (unsigned/ad-hoc only) | Same; POSIX files locked to `0600 / 0700` |
| **Linux** | Recommended | Supported (preserves mode & owner) | Same; POSIX files locked to `0600 / 0700` |

- **100% Local & Redacted**: Telemetry, Draft Vault, CCR/FTS5 store, and cross-agent memory stay strictly on disk and redact secrets (including structured JSON objects and PowerShell `-Token`/`-Password` flags).
- **Optional MCP Companion**: Requires **Node.js `>= 22.5`** (`node:sqlite`, zero npm dependencies), importing shared `lib/prism-storage.mjs`.

## Highlights (`v0.22.6`)

- **Cleaner Canvas — Removed Floating Hold-to-Peek Plaque**: Deleted the bottom-left `.t3p-plaque` floating pill, its `MutationObserver`/`ResizeObserver`, and dead `data-t3p-admire` CSS rules (automatically clears any stale `data-t3p-admire` attribute on upgrade/dispose). Keeps Prism Dock's `data-t3p-dock-peek` button and all zero-touch auto-compression & centered 6-KPI Home Studio features intact.

## Highlights (`v0.22.5`)

- **Zero-Touch Real-Host Auto-Compression Hardening (verified against `server.asar`)**: Restricted Claude model-name `host-precompute` fallback strictly to omitted drivers so non-Claude drivers (`antigravity`/`dsh-acp`/`copilot`/`cursor`/`acp`) running Claude models always use lossless `handoff`; added cold-start `awaitLocalEnvId(2500)` wait for auto-compact/handoff/pre-distill; added background-finished turn tracking so returning to a finished thread triggers auto-handoff without hijacking idle threads; added active `subagents`, `runStatus`, `lastRunStatus` (ignoring stale `lastError` after `completed`), `providerInstanceId` fallback, and env-scoped `providers`; widened `lateUsageSettled` to `12s`, settled fast drops without flashing `compacting`, and cleared cooldown only after verified safe recovery below 72%; upgraded typing deferment to rolling anti-interruption checks; hardened `server.mjs` `pre-distill` with `worktreePath` and CCR write-fault tolerance.

## Highlights (`v0.22.4`)

- **Zero-Perception Auto-Compression & Real-Host UUID Fixes**: Fixed all 5 `"local"` vs real machine-UUID mismatches blocking auto-compact, auto-handoff, 70% `pre-distill`, cross-thread project memory keys, and System Radar repo scanning; enabled `smartDistill` & `cacheBreakOpportunistic` by default; broadened `claudeAgent` / `sonnet` / `opus` / `haiku` strategy matching; added active-typing deferment (`3.8s`), pre-distill hot-capsule reuse (`<50ms` handoff), seamless draft carry to child threads, empty-thread guard, `priorMemory` carry-over, adaptive 4-turn tail, and quiet readiness directive.
- **1-Step Quick Controls**: Added **`Ctrl+Alt+K`** (`Mod+Alt+K`) global shortcut and **`Alt+Click`** quick compact on the Crystal Cup, plus busy-disabled feedback and side-by-side **`Compact`** / **`Handoff`** CTAs in both Popover and Guard Banner.
- **Centered 6-KPI Home Studio & 6 Visual Upgrades**: Centered 6-KPI cells (`17px` bold `tabular-nums` with comma grouping), replaced 3 duplicate `"Local only"` subtitles with avg turns/thread, avg tokens/turn & hit-rate quality, centered the greeting axis, simplified topbar right-side filter pills to borderless tints, added a centered hairline footer with themed dot for literary metaphors, and hid the floating gallery plaque on clean non-wallpaper Home Studio views.

## Highlights (`v0.22.3`)

- **Default Porcelain Blue Theme (`porcelain` + `cobalt` + `mist`)**: First-open defaults now use **Porcelain Blue canvas**, crisp **optical blue (`#2563eb / #3b82f6`)** heatmap & ridge, **`cobalt`** default accent (never auto-jumping to emerald green), and **`mist`** (Cool Mist) default eye-care tint; removed green leakage from `grid` dark tiles and `.t3p-hs-live` (now `var(--t3p-hs-ink)`), and updated Settings copy (`26w / 90d heatmap`) and option ordering.
- **Real-Host `[data-chat-column]` Backdrops & Zero-Occlusion Bounds**: Added `[data-chat-column]` and seamless inner `bg-background` pass-through across all 7 canvas backdrops (`porcelain` / `ceramic` / `obsidian` / `mica` / `aurora` / `grid` / `wallpaper`), Eye-Care, and Hold-to-Admire; updated `T3P_CONV_SEL` and `t3pGetConversationBounds()` to recognize `[data-chat-column]` and clamp against floating right-hand Details/Quota cards.
- **3-Second Install Docs**: Promoted in-app Marketplace/GitHub hot-install and 1-click update to the top of both READMEs and marked `safe_install.py` as optional maintainer-only.

## Highlights (`v0.22.2`)

- **Real-Host Empty-Draft Home Studio & `Mod+Alt+F` Shortcut Compatibility**: Changed the `find` command shortcut from `"Alt+Shift+F"` (rejected by real T3 `t3xParseShortcut`) to `"Mod+Alt+F"` (keeping `Alt+Shift+F` in the window keydown listener); added `HostEnvironmentsReader` reading `primary: true` from `host.agent.useEnvironments()` on frame 1 plus backoff-retried `ensureLocalEnvId()` with clean dispose cancellation so local UUID environments never stay permanently blank after cold start.
- **Real DOM Scoping, Anti-Oscillation & Docking Polish**: Added `[data-chat-column]` (skipping maximized-away columns) to `t3pFindVisibleConv()`; excluded floating Details/Quota cards, popovers, and sidebars with horizontal column overlap checks in `t3pHasExternalEmptyCard()`; accounted for `[data-chat-composer-stack="true"] > .bottom-full` in `t3pMeasureComposerCeiling()`; hardened `data-t3p-home-dock` bottom docking with a `120ms` settle re-measure; added `"0.22.1"` to `KNOWN_PRIOR_PRISM_VERSIONS`.

## Highlights (`v0.22.1`)

- **A+B Hybrid Home Studio & 8 Harmonized Backdrop Themes**: Replaces the old corner halo and nested KPI boxes with a centered `1.5px` optical prism top ridge and borderless editorial hairline KPI grid, an original double-faceted diamond prism mark, a right-aligned readable project identity pill, 6 world-classic token metaphors (*One Hundred Years of Solitude*, *The Odyssey*, *War and Peace*, *Don Quixote*, *Dune*, *The Lord of the Rings*), default **26-week Monday-aligned 1:1 square heatmap** with non-colliding month ticks and `LOCAL · 6M` micro-tag, and 8 distinct light/dark theme pairings (`native`, `porcelain`, `ceramic`, `obsidian`, `mica`, `aurora`, `grid`, `wallpaper`).
- **Installer Continuity & Cross-OS CI**: Added `"0.22.0"` to `KNOWN_PRIOR_PRISM_VERSIONS` and fixed POSIX `_pid_exists` mocking and Windows 8.3 short-path resolution in `tests/test_safe_install.py`.

## Highlights (`v0.22.0`)

- **Zero-Occlusion Conversation-Aware Layout**: Shared bounds helper anchors the Gallery Plaque, Annotation Basket, and Turn Bar strictly inside `[data-workspace-area="conversation"]`, auto-flipping/lifting/hiding around narrow viewports, right split panes, Dock, Popovers, and Modals; Draft Budget Pill tucks neatly inside the composer top-right when a Guard Banner is active; dual-banner CSS eliminates the extra `17px` skirt; Modal backdrop sits above Dock (`9996 > 9994`); short mobile Home Studio auto-compacts with zero clipping.
- **Next-Gen Reading Upgrades (Zero `innerHTML`)**: Floating **Reply Heading Outline** (`>= 3` `h1–h3` headings, smooth jump), non-mutating **`CSS.highlights` In-Page Find** (`Alt+Shift+F`, optional **Code-only** filter, `Enter`/`Shift+Enter`/`Esc`), toggleable **Code Line Numbers** (default on, stripped on copy), and **Wide-Table Scroll Shadows**.
- **Architecture & Cleanup Hardening**: Fixed cloning-storage reference check P2 in `web.js` (sequence counter + value check); `safe_install.py` skips duplicate 180 MB backups identical to baseline SHA-256 and removes empty stage dirs; `build_release.py` verifies `server.mjs` fallback version and prunes older `dist/*.zip`; CI/Release workflows enforce `effort.js` 0-CJK, quota independence, and Outline/Find VM smoke checks.

- **Golden-Centered Home Studio (Zero Quota Coupling)**: Centered between header and composer with an external left-aligned greeting, subtle top-right prism glint, **`Overview`** (3×2 KPI grid, 7-row weekly calendar heatmap with 90d/6m & project scope, clickable classical-novel metaphors) and **`Context Hub`** tabs (local cache savings, cache hit, project memory, scope-safe prune). Strictly read-only (uses `immutable=1` to avoid creating sidecars when no live WAL/SHM exists; falls back to `readOnly + query_only=ON` when WAL/SHM is active).
- **5 Clean-Room Workflow & Craft Enhancements**: Selection **Annotation Basket** (`Note` collects up to 12 excerpts and inserts Markdown into the composer), **Clean Steps** & **Single-Tilde Guard** (protects `~45%` numeric ranges), **Global Radii / Code Fonts & Ligatures / Prism User Bubbles**, opt-in **Windows Middle-Button Autoscroll**, and opt-in **English Reasoning Translator** (off by default, secret-redacted before sending, strict HTTPS/DNS/IP SSRF guard, local-only never-exported API key).
- **4-Theme Cover Gallery, A+B Rims & Craft Polish**: `Porcelain / Ceramic / Obsidian / Mica` covers, `prism-corner` / `horizon-aura` / `prism-aura` rims, `220ms` hold-to-peek plaque, Shadow DOM Quiet Diff overrides, pure-English `starlight / crystal / auto` effort bar, and guarded `Alt+Arrow` turn jumping.
- **Upgraded Reading Polish**: CJK+Latin rhythm (`line-height: 1.72`, `text-autospace: normal`), `h2` hairline hierarchy, `tabular-nums` tables with tinted headers and hover tint, plus optional `readingScale` (`standard` / `comfort 15px` / `large 16px`, keeping code crisp) and prose-only `readingMeasure` (`wide` / `focused 72ch`, excluded from `[data-side-chat-pane]`).
- **Built on `v0.20.0` Reliability**: Single-source redaction, transactional SQLite CCR/FTS5, `--restore / --uninstall` immutable baseline installer, and `< 550 KiB` reproducible archives.

> Full release history lives in [CHANGELOG.md](./CHANGELOG.md).

## Offline Swap, Restore & Uninstall (`scripts/safe_install.py`)

- **Read-only check, latest job status & dry-run staging (never stops or restarts T3)**:
  ```bash
  python3 -B -X utf8 scripts/safe_install.py --doctor
  python3 -B -X utf8 scripts/safe_install.py --status
  python3 -B -X utf8 scripts/safe_install.py --stage-only
  ```
- **Apply offline swap** (waits for active threads, keeps permanent baseline backup):
  ```powershell
  python -B -X utf8 scripts/safe_install.py --apply --wait-idle
  ```
  > Exit `0` confirms the detached worker started; check `t3code-prism-job-<id>.json` or the install log for final status.
- **Restore / Uninstall** (restores original `server-baseline-original.asar.bak`, or specify `--backup <path>`):
  ```bash
  python3 -B -X utf8 scripts/safe_install.py --restore --wait-idle
  python3 -B -X utf8 scripts/safe_install.py --uninstall --wait-idle
  ```
  Local CCR data (`~/.t3/userdata/t3x-server/data/t3-prism/ccr-memory.sqlite`) is preserved across uninstall/restore; delete it manually to wipe cached memory.

## Optional Zero-Dependency MCP Companion

Replace `<abs-path-to-t3code-prism>` with your install directory (use `/` or `\\` in Windows JSON paths):

```json
{
  "mcpServers": {
    "prism_context": {
      "command": "node",
      "args": [
        "<abs-path-to-t3code-prism>/mcp/prism-context-mcp.mjs",
        "--profile=minimal",
        "--db=<home>/.t3/userdata/t3x-server/data/t3-prism/ccr-memory.sqlite"
      ]
    }
  }
}
```

- `--profile=minimal` (3 tools): `prism_run`, `prism_retrieve`, `prism_memory`
- `--profile=full` (4 tools): adds `prism_outline` code skeletonizer
- Self-check: run `node "<path>/mcp/prism-context-mcp.mjs" --self-test` (verifies Node `>= v22.5.0`, `node:sqlite`, FTS5, DB access, and tools across Windows/macOS/Linux). To disable, remove `prism_context` from your MCP client config.

## Local Verification (Safe, Read-Only)

```bash
python -B -X utf8 scripts/sync_context_engine.py --check
node --test tests/test_prism_core.mjs
python -B -X utf8 -m unittest discover -s tests -p "test_safe_install.py" -v
python -B -X utf8 scripts/safe_install.py --doctor
python -B -X utf8 scripts/safe_install.py --stage-only
```

## Preview Screenshots (2× captures stored in source repo `screenshots/`)

| Home Studio (Light) | Home Studio (Dark) | Reading Polish & Outline/Find | Settings Live Preview (Dark) |
|---|---|---|---|
| ![home-studio-light](./screenshots/home-studio-light.png) | ![home-studio-dark](./screenshots/home-studio-dark.png) | ![reading-polish-light](./screenshots/reading-polish-light.png) | ![settings-dark](./screenshots/settings-dark.png) |

| Dual-Column Popover (Dark) | Prism Dock (Dark) | WebGL2 Crystal States |
|---|---|---|
| ![vial-dark](./screenshots/vial-dark.png) | ![toolbox-dark](./screenshots/toolbox-dark.png) | ![vial-states](./screenshots/vial-states.png) |

## License

[MIT License](./LICENSE).

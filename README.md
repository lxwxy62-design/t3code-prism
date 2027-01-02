# T3 棱镜工具箱（`t3code-prism`）

面向 **T3 Code Extensions**（`apiVersion 11`）从零洁净室编写的 **MIT 开源**光学遥测、空会话 Home Studio、单源脱敏压缩中枢与多 Agent 工作流增强套件（**`v0.22.6`**）。

> **独立边界**：本插件与 `t3code-quota-panel` **完全独立**（独立扩展 ID `t3-prism`、独立存储与样式，不含任何端口、额度后端或账单逻辑）；仅通过可选只读浏览器事件 `t3x:carrier-pulse` 联动（未装额度面板时静默独立运行）。除可选被动展示外，插件还提供用于定位额度面板的双向事件跳转。

## 快速开始（3 秒热装与一键更新，零重启）

1. **方式一｜应用内一键热装（最推荐，零重启）**：打开 T3 Code Extensions → **设置 → 扩展 → 扩展市场** 搜索 `T3 Prism`（仓库已打 `t3code-extension` 标签），或直接粘贴 **`https://github.com/lxwxy62-design/t3code-prism`** 点击安装，**约 3 秒生效**；后续升级只需在扩展页点击 **检查更新 → 更新**。
2. **方式二｜离线 ZIP 导入（3 秒，零重启）**：前往 Releases 下载 **`t3code-prism-v0.22.6.zip`**（运行包已瘦身 **~95%**，仅约 `510 KB`）并核对 **`SHA256SUMS.txt`**，在 **设置 → 扩展** 导入即用。
3. **快捷键**：**`Ctrl+Alt+P`**（macOS **`⌘⌥P`**）呼出 Prism Dock 抽屉，**`Ctrl+Alt+K`**（macOS **`⌘⌥K`**）或 **`Alt + 点击晶杯`** 一键备份草稿并压缩/接力，**`Alt+Shift+Z`** 开关专注模式，**`Ctrl+Alt+F`** / **`Alt+Shift+F`**（macOS **`⌘⌥F`**）页内查找对话与代码。

> 普通用户无需安装 Python、无需敲命令行、无需重启 T3 Code。下方的 `scripts/safe_install.py` **仅作维护者离线替换预装 `server.asar` 使用**。

## 平台兼容性与权限说明

| 平台 | ZIP 扩展安装 | 离线替换安装 (`safe_install.py`) | 数据与权限 |
|---|---|---|---|
| **Windows** | 推荐 | 支持（WMI 脱离式后台切换） | `ui` / `agent` / `server`；本地数据存 `~/.t3/userdata/t3x-server/data/t3-prism/` |
| **macOS** | **强烈推荐**（避免破坏 `.app` 签名） | 支持布局校验（仅限无签名/本地自签） | 同上；POSIX 文件自动锁定 `0600 / 0700` |
| **Linux** | 推荐 | 支持（保持原文件权限与属主） | 同上；POSIX 文件自动锁定 `0600 / 0700` |

- **隐私与零外发**：所有遥测、草稿保险库、CCR/FTS5 缓存与跨 Agent 项目记忆仅落本机磁盘，自动递归脱敏密钥、对象型凭据与 PowerShell 敏感参数，绝不上传第三方服务器。
- **可选 MCP 伴侣**：需 **Node.js `>= 22.5`**（依赖内置 `node:sqlite`，零 npm 依赖），直接复用共享模块 `lib/prism-storage.mjs`。

## `v0.22.6` 核心亮点

- **移除悬浮「按住透视」药丸与冗余样式**：彻底删除左下角 `.t3p-plaque` 悬浮按钮（`清瓷光晕 · 按住透视`）、相关 `MutationObserver`/`ResizeObserver` 及 `data-t3p-admire` 失效规则，升级时自动清除旧属性，画布更纯粹清爽；保留 Prism Dock 自带的 `data-t3p-dock-peek` 与全部零人工自动压缩、居中 6 宫格能力。

## `v0.22.5` 核心亮点

- **零人工自动压缩深度加固（对照真实宿主 `server.asar`）**：修正非 Claude 驱动（如 `antigravity`/`dsh-acp`/`copilot`/`cursor`/`acp`）跑 Claude 模型时的策略分流，确保统一走无损接力；新增冷启动 `awaitLocalEnvId(2500)` 等待与后台完成会话回切自动接力（不误触未运行过的旧空闲会话）；识别 `subagents`、`runStatus`、`lastRunStatus` 与 `providerInstanceId` 并按环境过滤 `providers`；`lateUsageSettled` 拓宽至 `12s`、快速回落即时结清并仅在真实回落低于安全线时解锁冷却；持续打字滚动延后防抢焦点；`server.mjs` `pre-distill` 补充 worktree 路径与 CCR `SQLITE_BUSY` 容错。

## `v0.22.4` 核心亮点

- **零感知自动压缩与真机 UUID 全链路修复**：修复真实宿主机器 UUID 下自动压缩、自动无损接力、70% 预沉淀（`pre-distill`）、跨会话项目记忆键与系统雷达本机仓库过滤 5 处 `"local"` 硬编码失效 Bug；默认开启 `smartDistill` 与 `cacheBreakOpportunistic` 并识别真实 `claudeAgent` / `sonnet` / `opus` / `haiku`；新增打字中自动延后 `3.8s` 防打断、预沉淀热胶囊复用（`<50ms` 接力）、新会话无缝携带未发送草稿、空会话误点保护，以及 `priorMemory` 跨代硬事实/未解坑点继承、自适应 4 轮保护尾段与静默就绪协议。
- **1 步快压控制**：新增全局快捷键 **`Ctrl+Alt+K`**（`Mod+Alt+K`）与 **`Alt + 点击晶杯`** 直压（零弹窗），弹窗与预警条提供防连点禁用态及 `压缩` / `接力` 2 字直达按钮。
- **Home Studio 6 宫格居中 + 6 项视觉精修**：6 宫格全面居中（`17px` 等宽粗体 + 千分位逗号）；去掉 3 处重复「仅本地」副标改为均轮数、均 Token 与命中评级；外置问候语居中对齐；顶栏右侧过滤组去外框减重；底栏典籍比喻居中加细分割线与圆点；无壁纸空会话收起悬浮「● 透视」药丸。

## `v0.22.3` 核心亮点

- **默认清瓷蓝（`porcelain`）与纯净光学蓝配色**：首次打开默认启用 **清瓷蓝画布 + `#2563eb / #3b82f6` 光学蓝热力图**、默认强调色 `cobalt`（不自动跳翡翠绿）、护眼模式默认 `mist`（柔灰蓝），并同步将 `grid` 暗色高档格、Home Studio 顶脊与 `● 本地` 状态标签改为蓝系主题联动（零默认绿）；同时更新设置页「26 周 / 90 天热力图」说明与预设顺序。
- **真实宿主 `[data-chat-column]` 全背景与悬浮边界打通**：补齐 `aurora` / `grid` / `porcelain` / `ceramic` / `obsidian` / `mica` / `wallpaper`、护眼底色与「按住透视」对 `[data-chat-column]` 及内层 `bg-background` 的无缝透传，使全部 7 套画布背景与本地壁纸在真实 T3 Code 中即时生效；同时更新 `T3P_CONV_SEL` 与 `t3pGetConversationBounds()` 识别 `[data-chat-column]` 与右侧详情/额度浮卡，画廊铭牌、批注篮、大纲、查找与轮次条均零重叠避让。
- **置顶 3 秒热装文档**：明确扩展市场 / GitHub 链接 3 秒热装与一键检查更新流程，标注 `safe_install.py` 仅作维护者离线工具。

## `v0.22.2` 核心亮点

- **真实宿主新建会话空态工作台修复 & `Mod+Alt+F` 快捷键兼容**：将 `find` 命令快捷键从宿主拒绝的 `"Alt+Shift+F"` 改为 `"Mod+Alt+F"`（`Ctrl+Alt+F` / `⌘⌥F`，同时保留页面内 `Alt+Shift+F` 按键监听），彻底解决安装/升级时的激活回滚；新增 `HostEnvironmentsReader` 即时读取 `host.agent.useEnvironments()` 中的本机主环境 UUID，并将 `local-env-id` 改为带退避重试与卸载清理的 `ensureLocalEnvId()`，根除冷启动竞争导致空会话 Home Studio 长期不渲染的问题。
- **真实 DOM 对齐与防浮卡振荡**：`t3pFindVisibleConv()` 补齐 `[data-chat-column]`（跳过最大化隐藏列）；`t3pHasExternalEmptyCard()` 排除右侧详情/额度浮卡、弹层与侧栏并要求水平列重叠，消除停靠振荡；`t3pMeasureComposerCeiling()` 计入 `[data-chat-composer-stack="true"] > .bottom-full`（「或不使用项目开始」）并加固 `data-t3p-home-dock` 停靠定位与 `120ms` 稳定复测；`safe_install.py` 白名单纳入 `"0.22.1"`。

## `v0.22.1` 核心亮点

- **A+B 混合空会话工作台 & 8 套背景全联动**：采用居中 1.5px 光学棱镜顶脊（去右上角单光晕）与无框细线 KPI 网格（告别“大卡套小卡”）；替换原有尖角图标为切面菱形棱镜标，顶部右侧新增可读项目身份徽标，底栏切换为 6 部世界典籍比喻（《百年孤独》《奥德赛》《战争与和平》《堂吉诃德》《沙丘》《指环王》），热力图默认 **26 周（半年）周一齐边 1:1 正方形** 并补齐防撞月份刻度与 `LOCAL · 6M` 英文微标。`native` / `porcelain` / `ceramic`（暖陶书签带 + 衬线问候）/ `obsidian` / `mica`（底缘折射）/ `aurora` / `grid`（四角取景 L 标 + 数字月份）/ `wallpaper`（高对比磨砂护盾）8 套明暗风格全部一一对应。
- **安装连续性与跨平台 CI 加固**：`safe_install.py` 白名单纳入 `"0.22.0"`；修复 `test_safe_install.py` 在 Ubuntu POSIX `_pid_exists` 模拟与 Windows 8.3 短路径下的两处跨平台断言。

## `v0.22.0` 核心亮点

- **全视口零遮挡边界避让**：共享会话区边界感知器，画廊铭牌、批注篮与轮次导航条严格跟随 `[data-workspace-area="conversation"]` 并在窄屏/右分栏/抽屉/弹窗下自动翻转、上移或隐退；长草稿软预算胶囊遇到预警横幅自动内收右上角；双横幅精确消除 `17px` 空裙边；模态框层高于抽屉（`9996 > 9994`）；超矮屏 Home Studio 自动切紧凑条零裁切。
- **下一代阅读体验增强（零 `innerHTML`）**：长回复右上角浮动标题大纲（`>= 3` 个 `h1–h3` 自动显现，一键平滑跳段）、零 DOM 侵入 `CSS.highlights` 页内查找（`Alt+Shift+F`，支持「仅代码」过滤与 `Enter`/`Shift+Enter`/`Esc`）、代码块可开关行号（默认开，复制自动剔除行号）与宽表格左右横滚阴影。
- **架构与清理加固**：修复克隆存储下的配置引用比较 P2（改用外部启用序号 + 值比较）；`safe_install.py` 自动跳过与基线同哈希的重复 180MB 滚动备份并在切换后清理空暂存目录；`build_release.py` 额外校验 `server.mjs` 回退版本并自动清理 `dist/` 旧版 ZIP；CI/Release 双工作流补齐 `effort.js` 零中文、额度独立性与大纲/查找冒烟。

- **黄金居中空会话 Home Studio（零耦合额度面板）**：卡片在顶栏与输入框之间黄金居中，外置左对齐时段问候与右上角棱镜微光，内置 `概览`（3×2 六宫格指标、7 行周序日历热力图、古典名著比喻）与 `压缩中枢`（本地缓存节省、缓存命中、跨引擎记忆、按范围安全清理）双页签；统计只读（无活跃 WAL/SHM 时走 `immutable=1` 避免生成旁文件，已有活跃 WAL/SHM 时以 `readOnly + query_only=ON` 读取）。
- **5 项洁净室手感增强（均按需启停）**：划词「批注篮」（攒多条意见一键填入输入框）、步骤流去硬框与单 `~` 防误删保护、全局圆角 3 档 / 代码等宽字体连字 / 轻棱镜用户气泡、Windows 中键丝滑巡航滚屏（默认关），以及 **英文思考过程英译中**（默认关、发前自动脱敏、严格 SSRF 护栏、API Key 仅存本机绝不导出）。
- **清瓷/暖陶/曜石/云母封面画廊 & A+B 输入框光轨**：设置页 4 款光学主题封面；`棱镜角` / `底缘雾` / `角+雾` 光轨、220ms 按住透视铭牌、Shadow DOM 静谧 Diff 细轨、纯英文切面水晶推理条与 `Alt+↑/↓` 跳轮。
- **精排版阅读增强升级**：中文 `1.72` 行距 + 原生 `text-autospace` 中英微距 + `h2` 细线分层 + 等宽数字表头/悬停高亮，并在设置子栏新增可选 `阅读字号`（标准 / 舒适 `15px` / 大字 `16px`，代码块独立清晰）与 `行宽`（全宽 / `舒阅 72ch` 正文黄金行宽，代码与表格自动全宽突破，侧聊区不受影响）。
- **延续 `v0.20.0` 单源压缩与安全底座**：全链路单源脱敏、`BEGIN IMMEDIATE` 事务存储、`--restore / --uninstall` 永久基线回滚与 `< 550 KiB` 可复现瘦身包。

> 完整历史版本变更见 [CHANGELOG.md](./CHANGELOG.md)。

## 离线替换、恢复与卸载（`scripts/safe_install.py`）

- **只读体检、任务状态与离线预演（不会关闭或重启宿主）**：
  ```bash
  python3 -B -X utf8 scripts/safe_install.py --doctor
  python3 -B -X utf8 scripts/safe_install.py --status
  python3 -B -X utf8 scripts/safe_install.py --stage-only
  ```
- **正式替换安装**（Windows / macOS / Linux，等活跃会话空闲后安全备份替换）：
  ```powershell
  python -B -X utf8 scripts/safe_install.py --apply --wait-idle
  ```
  > 注：后台 worker 启动后会写入任务状态 JSON 文件（日志目录内 `t3code-prism-job-<id>.json`），返回 `0` 仅代表任务已启动，请查看终态 JSON 或日志确认安装成功。
- **回滚恢复 / 卸载还原**（优先还原首次保存的原始 `server-baseline-original.asar.bak`，或通过 `--backup <path>` 指定）：
  ```bash
  python3 -B -X utf8 scripts/safe_install.py --restore --wait-idle
  python3 -B -X utf8 scripts/safe_install.py --uninstall --wait-idle
  ```
  卸载或恢复不会删除本机 `~/.t3/userdata/t3x-server/data/t3-prism/ccr-memory.sqlite`（如需彻底清除历史记忆与缓存，请手动删除该文件）。

## 可选零依赖 MCP 伴侣配置

在插件设置页展开「MCP 伴侣配置」可一键复制，也可手动写入（需替换 `<abs-path-to-t3code-prism>` 为实际解压目录；Windows JSON 内路径使用 `/` 或 `\\`）：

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

- `--profile=minimal`（3 工具）：`prism_run`、`prism_retrieve`、`prism_memory`
- `--profile=full`（4 工具）：额外增加 `prism_outline` 代码骨架提取
- 自检：`node "<path>/mcp/prism-context-mcp.mjs" --self-test`（自动校验 Node `>= v22.5.0`、`node:sqlite`、FTS5、DB 读写与工具列表；Windows / macOS / Linux 通用）。
- 移除：从 T3 / MCP 客户端配置中删除 `prism_context` 条目即可。

## 本地开发验证（不会修改实机宿主）

```bash
python -B -X utf8 scripts/sync_context_engine.py --check
node --test tests/test_prism_core.mjs
python -B -X utf8 -m unittest discover -s tests -p "test_safe_install.py" -v
python -B -X utf8 scripts/safe_install.py --doctor
python -B -X utf8 scripts/safe_install.py --stage-only
```

## 实测预览（2× 截图，保存在源码仓 `screenshots/`）

| 首页工作台（亮色） | 首页工作台（暗色） | 阅读精修与大纲/查找 | 设置实时预览（暗色） |
|---|---|---|---|
| ![home-studio-light](./screenshots/home-studio-light.png) | ![home-studio-dark](./screenshots/home-studio-dark.png) | ![reading-polish-light](./screenshots/reading-polish-light.png) | ![settings-dark](./screenshots/settings-dark.png) |

| 双栏控制台（暗色） | Prism Dock（暗色） | WebGL2 宝石玻璃五态 |
|---|---|---|
| ![vial-dark](./screenshots/vial-dark.png) | ![toolbox-dark](./screenshots/toolbox-dark.png) | ![vial-states](./screenshots/vial-states.png) |

## 开源协议

[MIT License](./LICENSE) — 独立洁净室编写。

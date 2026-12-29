# T3 棱镜工具箱（`t3code-prism`）

以 **Obsidian Prism** 的「物理流体瓶 + 按需模块化零占用」为灵感，面向 **T3 Code Extensions**（`apiVersion 11`）从零独立编写的 **MIT 开源**增强套件。

> **独立边界**：本插件与 `t3code-quota-panel` **完全独立**（独立仓库、独立扩展 ID `t3-prism`、独立存储与样式，不含任何额度/账单功能），不做全局皮肤或主题劫持，严格跟随 T3 原生明暗变量。

## 核心模块（全部可独立开关，关闭即零占用）

1. **物理流体上下文瓶（输入区 `composer.toolbar`）**
   - 1D 浅水弹簧阻尼物理引擎（纯 Canvas 2D、零第三方依赖）：水位涨落、指针拨动波纹、运行微气泡、自动压缩挤压与回弹、4 段语义液色（青蓝 / 琥珀 / 珊瑚红 / 脉冲紫）+ 自动压缩警戒线。
   - **空数据优雅兜底**：首轮未响应或驱动未上报 `contextWindow` 时展示半透明空瓶与微弯月液面，悬停明确说明原因并实时估算草稿 Token。
   - **零 CPU 休眠**：静止 1.6s 后自动停止 `requestAnimationFrame`，支持 `prefers-reduced-motion: reduce` 静态降级。
   - **悬停 HUD + 点击治理浮层**：Token 四段构成（输入 / 缓存命中 / 输出 / 余量）、会话增长折线图、**「压缩」安全草稿备份**（覆盖 `/compact` 前先自动存入草稿保险库）、一键「交接」与「工具箱」。
2. **棱镜模块化工具箱（`Ctrl+Alt+P` / macOS `⌘⌥P`，支持 `1–4` 切页、`Esc` 关闭）**
   - **上下文**：大号玻璃瓶、6 项统计指标、增长曲线、**草稿保险库**（切换会话或压缩前自动快照，一键恢复/复制/删除）。
   - **指令**：6 条内置中英双语工程指令（支持 `{model}` / `{context_pct}` / `{used_tokens}` / `{max_tokens}` 变量）+ 自定义指令增删改查。
   - **会话**：仅切到此页签才挂载订阅，按「待处理 / 报错 / 运行中 / 空闲」优先排序，跨环境一键跳转。
   - **雷达**：仅打开或点刷新时调用只读 `server.mjs`（零后台定时轮询），查看 Skills、Workflows、脱敏 MCP（仅名称与启用状态，零密钥/参数）及自动发现的本地 Git 仓库状态。
3. **停用即撤销（6 秒 Undo）**
   - 在工具箱「模块」菜单或扩展设置里关闭任意模块会立即卸载对应视图，并在右下角弹出 6 秒「撤销」轻提示。

## 安装与验证

- **预装 / Release 安装**：下载 [Releases](https://github.com/lxwxy62-design/t3code-prism/releases) 中的 `t3code-prism-v0.1.0.zip`，或直接从源码目录安装到 T3 Code Extensions。
- **本地测试**：
  ```bash
  node --test tests/test_prism_core.mjs
  python -B -X utf8 tests/test_prism_ui.py --screenshots
  ```

## 开源协议

[MIT License](./LICENSE) — 灵感致敬 `Obsidian Prism` 的液面瓶与按需模块设计思想，本仓库全部代码均独立实现，不含任何 GPL 代码。

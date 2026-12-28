# Guncat Work 9.0.0（基于 DeepSeek Harness）

[English](guncat-work-9.0.0.md) | 中文

本分支 `guncat/9.0.0-interactive` 从 `upstream/master`（DeepSeek Harness `0.4.0-rc.1` 源码，提交 `a27af8b272`）重新起步，旧电脑版主分支与 `backup/pre-9.0.0-rollback` 保留不动。日常开发、验证与提交规范见 [AGENTS.md](../AGENTS.md)。

## 相对上游的变化

| 范围 | 改动 | 主要位置 |
|---|---|---|
| 交互模式 | 新增内置 preset `interactive`，沿用标准模式的完整工具列表；提示词要求在大多数场景快速、轻量地回答（优先直接回答或联网搜索/读网页），按需自主调用工具，并用 `openui-lang` 围栏输出完整 OpenUI 程序 | `packages/bundle/web-app/presets/interactive.patch.yml`、`packages/bundle/sdk-preset/presets/interactive.patch.yml`、`packages/client/ui-agent-preset` |
| OpenUI Lang 渲染 | 新增客户端插件，把 `openui-lang` / `openui` 围栏交给官方 `@openuidev/react-lang` + `@openuidev/react-ui` 组件库渲染；支持图表、表格、表单、按钮、Tab、图片、来源列表等官方组件，支持流式渲染；`@ToAssistant` 动作发回当前会话，`@OpenUrl` 打开外部链接；表单状态保存在浏览器 localStorage，并按会话/程序指纹隔离 | `packages/client/ui-interactive` |
| 品牌 | 侧栏、折叠栏、空白首页改为 Guncat Work 图标与名称；Web 标题、favicon、PWA 图标、Desktop 应用/安装器/tray/欢迎页图标、安装器文案、About/菜单文案改为 Guncat Work；空白首页语气改为通用提问，并去掉“预览版”字样 | `packages/client/ui-guncat-brand`、`apps/web/public`、`apps/desktop/resources`、`apps/desktop/src/locale.ts`、`apps/desktop/scripts/electron-builder-config.mjs` |
| 隐藏/停用 | 隐藏助手点赞反馈、`/feedback` 命令、账号菜单“意见反馈”、产品埋点与 DeepSeek 聊天导入；关闭桌面端在线更新、强制更新策略、菜单“检查更新”、设置里的更新分组/徽标/更新通道；关闭桌面端首次引导，账号登录与退出登录保留 | `packages/bundle/web-app/cordis.patch.yml`、`packages/client/ui-settings-account`、`packages/client/ui-settings-general`、`apps/desktop/src/main.ts` |
| 版本与打包 | 工作区包版本统一为 `9.0.0`；unsigned Windows 打包使用本地 unsigned 环境，不再要求或嵌入更新策略，默认应用身份 `com.guncat.work`；补充 VS 18 下 app-cast 的兼容宏与 Windows 同架构打包的 Node 选择 | 各 `package.json`、`apps/desktop/scripts/*`、`packages/computer-use/app-cast/native/build.mjs` |
| 文档与流程 | 根 README/SAFETY/CONTRIBUTING 与 AGENTS.md 改为 Guncat Work 维护流程；用户指南中可安全替换的产品展示名称改为 Guncat Work | `AGENTS.md`、`README*.md`、`docs/user/` |

<a id="quick-build"></a>

## 快速打包（Windows x64，本机自用）

本分支只维护 Windows x64 无签名本地安装流程，面向自己/身边人自用：**改必要文件 → 只做必要编译（如需）→ 用快速脚本直接出包 → 用户本机安装验收 → 提交**。不要跑全量门禁、无头、冒烟或测试。

### 日常快速路径（默认，唯一推荐）

1. 只有 YAML/预设/配置改动：不需要编译。
2. 改了客户端 TS/TSX：按 [AGENTS.md](../AGENTS.md) 的“按改动选择最小必要步骤”只编译受影响部分（通常是 `pnpm run build:lib:client`；改了 `packages/client/web` 或 `apps/web` 再 `pnpm run build:web`）。
3. 在仓库根运行快速打包脚本：

```sh
bash scripts/guncat-fast-package.sh
```

脚本复用 `apps/desktop/.desktop-build/targets/win-x64` 已有缓存：同步已编译改动 → 重写 `desktop-runtime.json` 哈希清单 → 直接调用 electron-builder（约 2–3 分钟，不跑 `package-target.ts` 全量构建门禁/检查）→ 复制到 `release/Guncat-Work-9.0.0-setup.exe` → 设 Medium 完整性 → 打印大小与 SHA-256。详细步骤、环境变量与历史坑见 [AGENTS.md](../AGENTS.md) 的“最简打包与本机安装”。

### 产物与交付

- 产物输出目录：`apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts/`。
- 本机交付副本：`release/Guncat-Work-9.0.0-setup.exe`（`release/` 在 `.gitignore` 中，不提交）。
- **文件完整性级别**：必须从正常（Medium）完整性的位置运行安装包。如果仓库或构建目录由低完整性代理沙箱创建，`release/` 和安装包会继承 `Low Mandatory Level`，Windows 会把安装器进程降为 Low 完整性，导致它无法写入默认的 `%LOCALAPPDATA%\\Programs\\Guncat Work` 或 HKCU。交付前执行 `icacls release /setintegritylevel "(OI)(CI)M"` 和 `icacls release\\Guncat-Work-9.0.0-setup.exe /setintegritylevel M`，并用 `icacls` 确认不再出现 `Low Mandatory Level`。
- unsigned 环境由脚本内置提供：应用身份 `com.guncat.work`，不读取 `.env.windows`，不要求签名凭据、更新源或强制更新策略，也不生成发布完成记录。
- **不要在默认流程中运行** `pnpm run package:desktop:win:x64:unsigned` 或 `package-target.ts`：它会重编全部 host/client 库、跑构建门禁与隔离运行时检查，对自用分发是浪费。只有缓存缺失或依赖变化、且用户明确同意时才做一次完整准备。
- 打包失败时先看脚本报错与 `apps/desktop/.desktop-build/targets/win-x64/` 日志，定位后修正重打，不以重复全量构建覆盖问题。未验证的检查不要写成已通过。

### 排查用专项命令（非日常流程，默认不跑）

- `pnpm --dir apps/desktop run test:installer`：安装器专项测试，需要对应构建产物与 Windows 环境。
- `pnpm run dev:web` / `pnpm run dev:desktop`：仅排查时使用，不生成安装包。
- `pnpm dsh web`：仅排查时使用已构建产物启动 Web UI。

## 安装器流程（Windows 本机）

1. 退出正在运行的 Guncat Work、旧版 DeepSeek Harness 桌面端，以及占用安装目录或 `dsh` 端口的进程。
2. 如果本机装过失败或损坏的旧测试包（包括更早的 DeepSeek Harness 桌面端），先在 Windows“设置 → 应用”中卸载旧版。保留 `~/.dsh` 用户数据，除非需要干净环境。
3. 运行 `release/Guncat-Work-9.0.0-setup.exe`，按向导安装到默认目录 `%LOCALAPPDATA%\Programs\Guncat Work`（无需管理员权限）。无签名构建如果触发 SmartScreen 提示，选择“更多信息 → 仍要运行”；如果文件带网络来源标记，可先执行 `Unblock-File release\Guncat-Work-9.0.0-setup.exe`。
4. 安装完成后启动 Guncat Work，执行下面的最小启动检查。
5. 本机实测（2026-12-28）：从 `release/` 的 GUI 点击安装和静默 `/S` 安装均以退出码 0 完成，默认目录生成 9.0.0 的 `Guncat Work.exe`，并创建开始菜单/桌面快捷方式和 HKCU 卸载项。

安装器已绕过 `TempFileName`/磁盘空间探测的误报；NSIS `CreateDirectory` 即使在成功时也会置错误标志，因此目录暂存改用 `FileExists` 校验实际目录。卸载后 `Uninstall Guncat Work.exe` 可能短暂残留后自行删除，若重新安装提示目录非空，稍候或手动删除该目录即可。

### 用户本机验收项（助手不要代跑无头/自动化验证）

1. 欢迎/登录窗口出现，标题与品牌为 Guncat Work。
2. 使用 DeepSeek 账号登录，或在欢迎页配置模型 API Key，进入主界面。
3. 侧栏、空白首页与“关于 Guncat Work”菜单显示 Guncat Work 名称和图标，不出现 DeepSeek Harness 展示品牌。
4. 新建会话并选择 `interactive` 预设：发一条普通短问确认正常文本回复；发一条要求界面或表单的问题，确认模型输出 `openui-lang` 围栏时 OpenUI 正常渲染与交互。
5. 退出并重新启动一次，确认会话仍在、无需重复引导。

这些由用户退出当前运行中的 Guncat Work 后实际安装并验收；助手只负责修复、出包和如实说明，不要启动无头浏览器、自起诊断服务、冒烟或测试代替验收。安装或启动失败时，记录实际报错与对应日志路径，再判断是安装器、打包还是运行时问题。

安装器与打包相关位置：`apps/desktop/installer/`（NSIS 脚本、图标、多语言文案）、`apps/desktop/scripts/electron-builder-config.mjs`、`apps/desktop/scripts/package-target.ts`、`apps/desktop/scripts/prepare-dsh.ts`、`apps/desktop/scripts/desktop-package-environment.mjs`、`apps/desktop/scripts/smoke-runtime.ts`、`apps/desktop/scripts/desktop-build-paths.mjs`、`apps/desktop/src/locale.ts`。

## 有意保留

- DeepSeek 账号登录、退出登录、模型供应商与 DeepSeek 模型名保留（登录必须使用 DeepSeek 账号）。
- `@deepseek-ai/dsh-*` 内部包名、`dsh` CLI 命令、`dsh://` 协议、`.dsh` 数据目录、`DSH_*` 环境变量保留，避免破坏运行时、插件生态与旧用户数据。
- 会话、工具、权限、沙箱、插件、Skills、Office 等上游能力保留。

## 已知边界

- Windows 本机安装包为无签名测试/自用产物，SmartScreen 会提示；如需对外分发，应配置品牌发布证书与自己的更新源（当前在线更新已停用）。
- 在线更新、强制更新策略、“检查更新”菜单与设置里的更新分组/徽标/更新通道已停用；新版本只能手动安装新包升级，不要把这些配置重新加回 unsigned 流程。
- Guncat Work 与旧版 DeepSeek Harness 桌面端沿用同一个 Electron `userData` 目录（`%APPDATA%\@deepseek-ai\dsh-desktop`）和单实例锁，以保留登录状态与会话数据。启动 Guncat Work 前必须先退出旧版 DeepSeek Harness 桌面端；否则新版启动会转交给正在运行的旧实例并立即退出，不要同时运行两个桌面端。
- 助手点赞反馈、`/feedback` 命令、账号菜单“意见反馈”、产品埋点与 DeepSeek 聊天导入入口已隐藏。上游 `docs/user/guide/deepseek-chat-import.md` 指南仍保留作参考，并在开头标注该入口已隐藏。
- 交互模式渲染依赖助手输出 `openui-lang` 围栏；是否输出完整界面由模型按提示词决定，普通短问仍可能是文本。OpenUI 表单状态只保存在当前浏览器 localStorage，不进入会话日志；清除站点数据会重置表单值。
- 品牌清理范围是应用自身展示面、根 README/AGENTS、SAFETY/CONTRIBUTING 与主要用户文档的展示。`@deepseek-ai/dsh-*` 内部包名、`dsh` CLI、`dsh://` 协议、`.dsh` 数据目录、`DSH_*` 环境变量、`deepseek-harness` 可执行文件名、登录后打开的 DeepSeek Platform 网页、模型提供方名称，以及上游技术文档（`docs/architecture*`、`docs/development*`、`docs/testing*`、`docs/AGENTS.md` 等）仍可能显示 DeepSeek / DeepSeek Harness 字样；这些属于兼容性与上游归属，不作为遗留品牌清理对象。
- `docs/user/guide/desktop-uninstall-cleanup.md` 及其清理脚本仍按上游应用标识（`com.deepseek.dsh`）记录卸载路径；本分支应用身份已改为 `com.guncat.work`，实际卸载请以 Windows“设置 → 应用”和安装器行为为准，脚本路径需在单独任务中核对后更新。
- `docs/user/guide/computer-use-mcp.md` 的菜单文案已改为 Guncat Work，但配套截图仍为上游旧界面。
- macOS/Linux 打包与签名流程沿用上游脚本，本分支在本机未验证；旧电脑版主分支与 `backup/pre-9.0.0-rollback` 保持不动。
- 旧版桌面端与测试包的本地数据目录（`~/.dsh` 等）沿用上游路径；升级异常时先卸载旧版并备份 `~/.dsh` 再重试。

<a id="upstream-sync-impact"></a>

## 上游同步影响（合并上游前必读）

- **品牌与文案**：`packages/client/ui-guncat-brand`（新插件）、`packages/client/ui-interactive`（新插件）、`apps/desktop/installer/assets/brand*.png`、`apps/web/public`、`apps/desktop/resources`、`apps/desktop/src/locale.ts`、`packages/client/locale/src/locales/*.ts` 与 `packages/client/ui-agent-preset/src/client/{locales,guide-locales}.ts` 已改为 Guncat Work 展示；设置界面的 `DSH` 展示统一替换为 Guncat Work（`$DSH_HOME` 等内部环境变量名保留）。
- **隐藏入口与停用插件**：`packages/bundle/web-app/cordis.patch.yml` 禁用 `desktop-product-telemetry`、`product-analytics`、`message-feedback`、`ui-message-feedback`、`deepseek-chat-import`、`session-log-deepseek`、`session-telemetry-otel`、`ui-settings-session-log`、`action-cards`、`client-ui-action-cards`、`creation-recommendations`、`client-ui-creation-recommendations`、`plugin-recommendations`、`client-ui-plugin-recommendations`；合并上游时保留这些 disabled 行，不要用上游默认值覆盖。
- **模式名称与排序**：`packages/bundle/web-app/presets/*.patch.yml` 与 `packages/bundle/sdk-preset/presets/*.patch.yml` 中隐藏 `preset-chat`（`disabled: true`）；`preset-interactive` 的 `order` 改为 0，官方模式顺序为 `standard:1`、`minimal:2`、`ptc:3`、`cordis:4`。显示名在 `packages/client/ui-agent-preset/src/client/locales.ts`（工作模式-标准/极简/PTC/创造、交互模式），预设 id 保持不变。用户 profile 里的自定义 `OPS (PTC)` 模式不在本仓库、未改动。
- **OpenUI 运行时依赖**：`packages/client/web/src/platform.ts` 与 `seed.ts` 把 `zod/v4`、`zod/v4/core` 加入浏览器模块表，使 `ui-interactive` 使用 OpenUI 时无需内联 zod（否则会引入 `node:process`/`node:path`/`node:url` 导致插件导入失败）。合并上游时若重排 platform 模块，必须保留这两个子路径。
- **安装器与打包**：`apps/desktop/installer/path.nsh` 去掉 `TempFileName`/磁盘空间误报探测；`apps/desktop/scripts/installer-directories.nsh` 用 `FileExists` 校验暂存目录（NSIS `CreateDirectory` 成功也可能置错误标志）；`apps/desktop/scripts/electron-builder-config.mjs`、`package-target.ts`、`prepare-dsh.ts` 与 `app-cast` 的 Windows 构建兼容改动；`apps/desktop/installer/assets/brand*.png` 固定为 600×196 / 1200×392。
- **流程与文档**：`AGENTS.md`、`README*.md`、`SAFETY*.md`、`CONTRIBUTING*.md`、`docs/guncat-work-9.0.0*.md` 与 `docs/user/` 的展示清理和安装说明；上游技术文档（`docs/architecture*`、`docs/testing*` 等）不改。
- **合入方法**：先合并上游，再按本清单回放 Guncat Work 的 fork 改动；不要用上游整文件覆盖上述已偏离文件；每次上游升级后按 `docs/guncat-work-9.0.0*.md` 的最简流程重新打包并实际安装一次。
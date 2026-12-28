# AGENTS.md — Guncat Work 维护指南

本仓库是 Guncat Work 的**电脑版**（Windows）；Guncat Work 9.0.0 电脑版是基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 上游源码改造的桌面工作助手，当前开发分支为 `guncat/9.0.0-interactive`。它是对原有 Guncat Work 电脑版（`main` 8.x 与 `backup/pre-9.0.0-rollback` 的旧 9.0 Codex 引擎版）的**破坏性继承**：保留品牌、电脑版定位与交互模式方向，但引擎、代码、界面、工具面与用户数据均不直接沿用，旧版分支保留供回退参考。鸿蒙版（ArkTS / ArkUI，`Guncat-Work-for-hmos`）与安卓版（Java Shell + WebView（SPA），`Guncat-Work-for-android`）是独立仓库，不在本仓库修改范围。本 fork 的功能、安装流程与已知边界以 [docs/guncat-work-9.0.0.md](docs/guncat-work-9.0.0.md) 为准；本文件只规定本 fork 的日常修改、验证、打包、安装与提交流程。

上游仓库的 PR、CI、多端发布与全量质量门禁流程不适用于本分支。日常工作遵循：**最小修改 → 最必要验证 → 打包 → 本机实际安装 → 最小启动检查 → 提交**。

## 日常原则

- 先读要改的文件和 [docs/guncat-work-9.0.0.md](docs/guncat-work-9.0.0.md)，只改与目标直接相关的文件，不顺手重构或格式化无关代码。
- 不默认运行 `pnpm run test`、`test:coverage`、`test:snapshot`、`test:e2e`、全量 `typecheck`、`lint`、`duplication`、`hygiene`、`doc-sync`、`test:docs`，也不跑上游 PR/发布/多端同步流程。
- 只有用户明确要求、需要定位故障，或改动确实横跨公共 API/构建配置时才扩大检查范围；汇报只写实际执行过的命令和结果。
- 同一份验证只跑一次；安装包打包命令自身会完成所需构建并运行隔离运行时检查，不再重复跑构建或冒烟。
- 观察行为或修缺陷时，优先直接运行受影响入口；不用冒烟/快照代替本机安装后的最小启动检查。
- 未运行的检查不要写成已通过；未验证的平台、路径与边界在交付说明里明确标注。

## 关键位置

- `packages/client/ui-interactive`：OpenUI Lang 围栏渲染（图表、表格、表单、按钮、Tab、来源列表等）与表单本地状态。
- `packages/client/ui-guncat-brand`：侧栏、折叠栏、空白首页的 Guncat Work 品牌展示。
- `packages/bundle/web-app/presets/interactive.patch.yml`、`packages/bundle/sdk-preset/presets/interactive.patch.yml`：`interactive` 预设提示词。
- `apps/desktop`：Electron 桌面端、欢迎/登录窗口、系统托盘、安装器与打包脚本（`installer/`、`scripts/`、`src/locale.ts`、`resources/`）。
- `apps/web/public`：Web 标题、favicon、PWA 图标与 manifest。
- 根 `README.md`、`README.zh.md`、`SAFETY.md`、`SAFETY.zh.md`、`CONTRIBUTING.md`、`CONTRIBUTING.zh.md`：面向用户的 fork 说明。
- `docs/user/`：用户指南；本 fork 用户界面与展示品牌改动时同步更新相关条目和双语配对。
- 上游技术文档（`docs/architecture.md`、`docs/development.md`、`docs/testing.md`、`docs/AGENTS.md`、`docs/core-guidelines/`、`docs/defensive-patterns/` 等）保留上游内容，只在修改对应子系统时按需阅读，不是每次任务的前置。

## 修改边界与安全

- 不改 `@deepseek-ai/dsh-*` 包名、`dsh` CLI 命令、`dsh://` 协议、`.dsh` 数据目录与 `DSH_*` 环境变量；这些是兼容性与旧用户数据路径。
- 保留 DeepSeek 账号登录/退出登录、模型供应商与 DeepSeek 模型名；登录必须使用 DeepSeek 账号。
- 让已停用项保持停用：助手点赞反馈、`/feedback` 命令、账号菜单“意见反馈”、产品埋点、DeepSeek 聊天导入，以及桌面端在线更新、强制更新策略、菜单“检查更新”和设置里的更新分组/徽标/更新通道。不要恢复或重新接入这些入口。
- 无签名 Windows 打包不要求签名凭据、更新源或强制更新策略；不要在本地 unsigned 流程中重新引入这些要求。
- 不改 `LICENSE`、`THIRD_PARTY_NOTICES.md`、上游归属与技术历史，不删除备份分支 `backup/pre-9.0.0-rollback` 或旧电脑版主分支。
- 品牌与文案改动限定在展示位置；上游技术文档里保留的 DeepSeek Harness 名称不要求全仓替换，只有涉及本 fork 用户界面、根 README/AGENTS 与主要用户文档的展示才更新。
- 交互模式与 OpenUI 改动不得破坏普通文本对话；模型未输出 `openui-lang` 围栏时应继续显示文本。
- 不改用户已有数据（`~/.dsh`）与用户会话、凭据或配置。

## 改运行时代码时

- 沿用现有代码风格：ESM、strict TypeScript；贡献通过 `ctx.effect()` / `ctx.on()` 注册，并在销毁时释放。
- 不在插件里硬编码可配置项；部署差异走 Config / `cordis.yml`。配置文件中用 `!!js` 而不是 `!js`。
- 错误必须显式、结构化地报告；空 `catch` 写明错误与原因；不新增 `as unknown`。
- 客户端可见文案走本地化字典，不在组件里硬编码；品牌与交互提示改动同步英文与中文。
- 改写现有包时先确认调用方与相关测试；不要为了通过检查而修改无关代码或放宽规则。
- 文件以单个换行结尾；不提交调试日志、临时产物、`release/`、`.desktop-build/`、`node_modules`、`.env` 或凭据。

## 按改动选择最小验证

| 改动类型           | 最小验证                                                                                                                        |
| -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| 文档、提示词、品牌文案    | 人工核对改动、链接与命令；执行 `git diff --check`。改动成对双语文档时同步另一语言，并用 `pnpm run verify-translation-pairing --write <英文文件>` 重录 `.i18n.yaml`。 |
| 交互模式提示词 / 预设   | `pnpm run dev:web` 或 `pnpm run dev:desktop` 启动后，新建会话选择 interactive：发一条普通短问确认正常文本回复；发一条要求界面/表单的问题确认 OpenUI 在输出围栏时正常渲染与交互。    |
| 前端组件 / 品牌展示    | 本机开发启动后检查受影响页面（侧栏、空白首页、设置、登录/欢迎页、关于菜单）在明暗主题下正常；有现成聚焦测试时运行 `pnpm exec vitest run <相关测试文件>`。                                  |
| 宿主 / 插件 / 工具逻辑 | 针对该模块的聚焦测试：`pnpm exec vitest run <测试文件>`；仅当编译面或跨包接口可能受影响时再运行 `pnpm run typecheck`，必要时 `pnpm run build:artifacts`。           |
| 安装器 / 打包脚本     | 直接执行下方 unsigned 打包命令，用生成的安装包做一次本机安装与最小启动检查；只有定位安装器缺陷时才运行 `pnpm --dir apps/desktop run test:installer` 等专项脚本。                |

聚焦测试只选受影响的测试文件；不要以“以防万一”为由回退到完整 `pnpm run test`、`pnpm run build`、`pnpm run check:all` 或 CI 子集。

## 打包与本机安装（Windows x64，最简流程）

前置环境：Node 24、仓库声明的 pnpm、Git、PowerShell 7、Python、VS Build Tools、Windows SDK 与 .NET SDK。首次使用或依赖变化时执行 `pnpm install --frozen-lockfile`。

```sh
# 1. 直接打 unsigned Windows 安装包（脚本内部完成需要的构建与隔离运行时检查）
pnpm run package:desktop:win:x64:unsigned

# 2. 安装包输出目录：
#    apps/desktop/.desktop-build/targets/win-x64/unsigned-artifacts/
#    本机交付副本约定复制为 release/Guncat-Work-9.0.0-setup.exe（release/ 已被 Git 忽略）

# 3. 本机实际安装：
#    退出正在运行的 Guncat Work / 旧版 DeepSeek Harness 桌面端；
#    如旧测试包损坏或升级冲突，先在 Windows“设置 → 应用”中卸载旧版；
#    运行 release/Guncat-Work-9.0.0-setup.exe 按向导安装；
#    无签名构建出现 SmartScreen 提示时选择“更多信息 → 仍要运行”。

# 4. 最小启动检查（只做这些）：
#    - 欢迎/登录窗口出现，品牌为 Guncat Work；
#    - 使用 DeepSeek 账号登录，或在欢迎页配置模型 API Key；
#    - 主界面加载，侧栏 / 空白首页 / 关于菜单为 Guncat Work；
#    - 新建会话选 interactive：普通短问正常回复；要求界面/表单的问题在模型输出
#      openui-lang 围栏时正常渲染与交互；
#    - 退出并重新启动一次，确认会话仍在。
```

- `package:desktop:win:x64:unsigned` 使用内置本地 unsigned 环境：应用身份 `com.guncat.work`，不读取 `.env.windows`，不需要签名凭据、更新源或强制更新策略，也不生成发布完成记录。
- 如果仓库或 `.desktop-build` 被代理沙箱标记为 `Low Mandatory Level`，`release/` 产物也会是 Low，安装器会以 Low 完整性运行并无法写入默认程序目录；交付前执行 `icacls release /setintegritylevel "(OI)(CI)M"` 与 `icacls release\Guncat-Work-9.0.0-setup.exe /setintegritylevel M`，并用 `icacls` 确认不再显示 Low。
- Guncat Work 与旧版 DeepSeek Harness 共享 `%APPDATA%\@deepseek-ai\dsh-desktop` 的 userData 与单实例锁；启动新版前先退出旧版桌面端，不要同时运行两个桌面端。
- 安装包输出在 `.desktop-build/` 与 `release/` 中，均不入库；不要把安装包、日志或构建缓存加入提交。
- 安装或启动失败时，先看 `.desktop-build/targets/win-x64/`、`apps/desktop/.desktop-build/packaging-runs/` 与安装器日志，定位后再重打；不要用重复全量构建或冒烟覆盖问题。
- 该流程不运行完整单元测试、快照、覆盖率、全量类型检查、lint 或重复构建；安装器专项测试只在排查安装器缺陷时使用。
- macOS/Linux 打包与签名流程沿用上游脚本，本分支日常发版未验证，不在默认流程内。

## 提交规范

- 只暂存自己改的文件：`git add <files>`；不要用 `git add -A` 或 `git add .`。共享工作区中他人的未提交代码、安装器改动、日志与构建产物都不要带入提交。
- 提交前检查 `git diff --cached --check` 与 `git diff --cached --stat`，确认只包含本次改动、文件以单个换行结尾。
- 提交信息用 `<type>(<scope>): <简要说明>`，例如 `fix(guncat): 修复安装器快捷方式`、`docs(guncat): 更新维护与安装说明`；一个提交只做一件事。
- 不提交：`release/`、`.desktop-build/`、`debug.log`、`.env`、任何密钥/令牌/凭据、`node_modules`、用户数据或系统日志。
- 不重写共享分支历史，不强推；不改动备份分支；不提交或删除他人的改动。
- 若 pre-commit 报缺少 `git`，先把 `/c/Program Files/Git/cmd` 放到 `PATH` 最前再提交。
- 双语文档成对提交：改动 `foo.md` 时同步 `foo.zh.md`，运行 `pnpm run verify-translation-pairing --write foo.md` 更新 `foo.i18n.yaml`，三者一起暂存。

## 上游同步与备份

- 当前分支 `guncat/9.0.0-interactive`；上游基线为 DeepSeek Harness `0.4.0-rc.1` 源码（提交 `a27af8b272`）。
- 旧电脑版主分支与 `backup/pre-9.0.0-rollback` 保留不动；不要为了“清理”删除它们。
- 需要合并上游时作为单独任务处理；先阅读 [docs/guncat-work-9.0.0.md](docs/guncat-work-9.0.0.md#upstream-sync-impact) 的上游同步影响清单，合并后只验证受影响的 fork 改动与最简打包/启动路径，不恢复上游 PR/CI/发布/多端同步流程。

## Secrets / .env

- 从不提交凭据。真实 API 调用从环境变量或根 `.env` 读取 `DEEPSEEK_API_KEY`（可选 `DEEPSEEK_BASE_URL`）；`.env` 不入库。
- 本地 unsigned 打包不需要任何签名或发布凭据；需要签名或上传时再按 `apps/desktop/windows-signing/README.md` 单独处理。

## 汇报与道歉规范

* 汇报不要惜字如金。完成工作后要讲清楚：改了什么、为什么改、涉及哪些页面或文件、验证结果、还有什么边界或未做项。
* 做错事后道歉不能寥寥数语。要具体承认错在哪里、造成了什么影响、如何补救、当前状态；不要用空泛的一两个字敷衍。
* 发现理解可能有偏差、材料有缺陷、环境或权限有问题等等可能需要用户确认的问题时，先向用户说清楚自己的理解并向用户确认，不要急于动手删改，也不要自己雷霆大思考来猜测用户是怎么想的，直接问用户就好，不要猜测、赌注用户的意图。

## 过程汇报与决策边界（用户明确要求，长期有效）

* **不许闷头干活到结束才汇报。** 开始动手前说明我准备改什么、不改什么；完成定位或第一批修改后先汇报一次；发现新问题或需要扩大范围时先停下说明并征求同意。用户催快时可以减少低价值的检查与赘述，但不能省掉关键进度、偏差与结果汇报。
* **不要自作主张。** 用户指出 A 问题，就只修 A；不要不经过用户同意就顺手改 B、删除 C、重做 D，你认为必要的，可以向用户汇报并征求用户同意后实施，不能因为我让你不能自作主张，你就躺平，不分享你的意见和看法，也不能不经过用户同意就私自干活。不是限制你做事，而是要求你多和用户沟通，你可以顺手改 B、删除C、重做D，但是需要用户同意。对于审美、文案层级、功能取舍这类没有唯一技术答案的事，不替用户拍板，先说明理解并确认。
* **汇报要具体且诚实。** 不要只报喜、不要用堆砌术语掩盖判断失误；已经验证和尚未验证的要分清。犯错时明确道歉，不辩解、不轻描淡写，不把用户的批评当成压力来源。
* **尊重用户既有规范。** 新改动不得带回用户以前明确删除过的东西；不确定历史时先问，不要从旧页面或旧代码里原样照搬。

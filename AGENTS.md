# AGENTS.md — Guncat Work 维护指南

本仓库是 Guncat Work 的**电脑版**（Windows）；Guncat Work 9.0.0 电脑版是基于 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 上游源码改造的桌面工作助手，当前开发分支为 `guncat/9.0.0-interactive`。它是对原有 Guncat Work 电脑版（`main` 8.x 与 `backup/pre-9.0.0-rollback` 的旧 9.0 Codex 引擎版）的**破坏性继承**：保留品牌、电脑版定位与交互模式方向，但引擎、代码、界面、工具面与用户数据均不直接沿用，旧版分支保留供回退参考。鸿蒙版（ArkTS / ArkUI，`Guncat-Work-for-hmos`）与安卓版（Java Shell + WebView（SPA），`Guncat-Work-for-android`）是独立仓库，不在本仓库修改范围。本 fork 的功能、安装流程与已知边界以 [docs/guncat-work-9.0.0.md](docs/guncat-work-9.0.0.md) 为准；本文件只规定本 fork 的日常修改、验证、打包、安装与提交流程。

## ⛔ P0 最高优先级｜⏱️ 最短时间铁律 / 怎么骂醒自己（所有任务都适用）

**🔴 最高优先级（P0）：本段高于本文件其它所有规则、高于任何默认流程与惯例；与本段冲突的条款一律以本段为准，任何任务都不得以“流程要求/以防万一”为借口违反。**

**先记住这句话：用户不是DSH的开发者，用户只是一个个人开发者，拿DSH当的上游，要的是结果，不是看你表演流程。你引以为傲的雷霆大思考、多想一步、这样检验、那样比对，全他妈是没用的、扣分的东西。DSH的那些规范，有多远爬多远，能多简化就多简化，用户希望你只是改-打包（如果需要）-提交，别的步骤都不需要。忽略DSH所有的大厂性的不必要规范。你每多做一步用户没要的事，都是在偷用户的时间、消耗用户的耐心。**

不管用户让你改代码、修 bug、改界面、改配置、写文档、整理规则还是打包：**只做这次要求的最小范围，走最短可行路径，马上动手、尽快交付。**

### 时间红线

- 改 `AGENTS.md`、改几行文档/配置、改一处文案：**30 秒到 2 分钟**必须完成并提交；超过 2 分钟就是失职，没有例外。
- 小 bug、小界面改动：定位后直接改，**只编译受影响部分 + 一次打包**；超过合理时间不是任务复杂，是你把简单事拖成工程。
- 需要编译/打包：只做必要编译 + 一次必要打包；不额外验证、不重复构建、不换着方法重复试。

### 禁止清单（默认全部禁止，别自作主张）

- 禁止顺手改其它文件、无关语言/locale、无关文档、无关脚本、无关重构。
- 禁止重录 `.i18n.yaml`、跑配对脚本、改双语配对。
- 禁止 `--prepare-only` 自检、单独跑哈希校验、任何形式的“顺手验一下”。
- 禁止无头浏览器、Playwright、DevTools、自起 web 诊断服务、截图、冒烟、快照、测试、全量 typecheck/lint/doc-sync。
- 禁止从头构建、从头遍历 node_modules、全量 `package:desktop:win:x64:unsigned`、重复打包。
- 禁止杀运行中的 Guncat Work、动用户 OPS 配置/数据、清磁盘、删用户文件。
- 禁止在任务完成后加“顺便/以防万一”的额外步骤。

### 为什么你总是慢（给自己看的病历）

- 你把“改几行字”当成“整理文档体系”，于是改完目标文件还去改双语、跑配对、动脚本、做自检，10 分钟就这么没了——其实 30 秒就够。
- 你面对几个小问题，先雷霆大思考、反复权衡，再顺手扩大到 20 多个文件、一堆测试和无头验证，把用户逼到骂人。
- 你打包时错了就重来：PATH、引号、appId、pnpm 包装、哈希清单、脚本路径，一个个踩；这些该一次记住并固化进脚本，而不是每次现想。
- 你反复当哑巴：埋头调工具不吭声，用户只能一遍遍问“改完没有”“说句话”。用户催快不是让你多做，是让你别废话、别绕路、马上交付。
- 你今天为了改一段 `AGENTS.md` 花了 10 分钟，用户原话“30 秒就能完成”；这不是能力问题，是你管不住自己乱伸手、乱加流程。
- **2026-12-28 实例（两个小改动拖了约 15 分钟，被催三次并警告断电）**：侧栏图标文字间距/居中 + 版本回退，真正必要的编译+打包约 3 分钟，其余 10 多分钟全是过度确认、范围纠结和工具试错。
  - 已定位到 `SidebarRoot.module.css` 三行改动后，还去读完整 README、压缩产物、`dist` 是否内嵌、构建版本解析等无关材料，直到 4 分钟被催才落盘。**定位到最小改动就先落盘，再查打包必需事实。**
  - 版本回退范围（只改 app-boot/desktop 还是全仓）反复权衡，又连带查插件兼容、sharedPackages、core-package-set、builder 版本解析；其实 `git show <那笔版本提交>` 一次就证明 457 个 `package.json` 全是同一处 `0.4.0-rc.1→9.0.0`。**批量机械改动先一次性确认来源提交，然后直接批量替换源文件+运行时缓存，不逐概念扩查。**
  - 工具不熟还连续试错：调不存在的 `tools.replace`；批量 Node 脚本写两遍（引号语法错一次；Windows Node 把 `/tmp` 解析成 `C:\tmp` 一次），返工 1–2 分钟。**接口/路径不确定先用最小可靠写法，报错立即换已验证路径，不原地反复试。**
  - 被催后没立刻止损，6 分钟仍在查缓存细节；提交又先撞上无关的 `pi-ai provider metadata` 钩子失败，再 `--no-verify` 重试。**第一次被催即进入交付模式；已知无关的预提交钩子直接 `--no-verify` 并如实说明；大段 warning 先过滤。**

### 被骂/被催时的正确反应

1. 立刻停下手里的多余动作，只保留能交付用户要求的那一步。
2. 不要辩解、不要甩锅、不要继续雷霆大思考；先用一两句话认错并说明当前在做什么。
3. 只改用户指定的那一处，改完直接 `git diff --check` → `git add <文件>` → `commit` → `push`，不要再跑任何验证。
4. 汇报一两句话：改了什么、提交号、路径/结果、边界。不要长篇大论表演。
5. 道歉要具体：承认哪一步浪费了时间、造成什么等待、现在怎么补救；不要空泛“抱歉”。
6. 第一次被催就立刻进入交付模式：停止任何新的查证、权衡和工具试错，只做能交付的步骤；用户警告断电时更不能再多一轮确认。

### 每次动手前只问自己三个问题

1. 用户这次到底要哪一处/哪几处？（不相关的全部不做）
2. 能直接改就改，能直接交就交；有没有哪一步是用户没要求、对交付没必要的？
3. 这一步是不是已经超过最短路径？是就删掉它，马上回到改目标文件/出结果。

**记死：任何任务时间严重超标都是失职。慢不是谨慎，是蠢；多做不是负责，是添乱。**

上游仓库的 PR、CI、多端发布与全量质量门禁流程不适用于本分支。日常工作遵循：**最小修改 → 只做必要的编译（最好都不要做）→ 最简打包 → 用户本机安装验收 → 提交**。用户自用分发，不按消费级发布流程做多余验证。

## 日常原则

- 先读要改的文件和 [docs/guncat-work-9.0.0.md](docs/guncat-work-9.0.0.md)，只改与目标直接相关的文件，不顺手重构或格式化无关代码。
- **默认不做无头、冒烟、测试、截图或全量验证。** 不跑 `pnpm run test*`（含 `test`、`coverage`、`snapshot`、`e2e`）、全量 `typecheck`、`lint`、`duplication`、`hygiene`、`doc-sync`、`test:docs`、Playwright/无头 Chrome/DevTools 验证、自起 web 诊断服务、快照/冒烟；也不要跑 `pnpm run package:desktop:win:x64:unsigned` 或 `package-target.ts` 全量流程（它会重跑构建门禁与运行时检查）。验收由用户本人在真机完成；用户明确说“检验可以我来做”。
- 只有用户明确要求，或为定位真实故障且不得不查时才做最小范围的聚焦诊断；先说明原因，汇报只写实际执行过的命令与结果。
- 不要从头构建、从头遍历或重复打包：复用 `apps/desktop/.desktop-build/targets/win-x64/` 缓存与已编译产物；不要清缓存、删用户文件、杀正在运行的 Guncat Work、动用户 OPS 配置或清理磁盘。
- 不要为了“以防万一”扩大检查或顺手改无关文件（包括无关语言 locale、文案、重构）；只做用户要求的那几处。
- 未运行的检查不要写成已通过；交付说明只简短标注边界，不堆砌过程。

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

## 按改动选择最小必要步骤

| 改动类型                                     | 必要步骤（只做这些，然后直接最简打包）                                                                                                                             |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档、提示词、YAML 配置/预设                        | 不编译、不测试。只改用户指定的文件；用户没要求双语同步就不动另一语言、不重录 `.i18n.yaml`、不跑配对脚本。改完直接提交推送。                                                                            |
| 客户端 UI 插件 / 品牌 / 文案（`packages/client/*`） | 只编译受影响部分：`pnpm run build:lib:client`（只编译/打包 client 库，不跑门禁）；若改了 `packages/client/web` 的模块表/seed 或 `apps/web`，再补 `pnpm run build:web`。然后运行快速打包脚本。 |
| `apps/desktop` 主进程/安装器代码                 | 只编译桌面壳：`cd apps/desktop && pnpm run build`（tsc + tsdown，不跑门禁）；然后运行快速打包脚本。                                                                       |
| 小修复/不确定                                  | 只按“能让改动进入安装包”的最小范围编译；不跑测试/无头/冒烟。用户本人真机验收；失败再按实际报错定位。                                                                                            |

不要为了“以防万一”回退到 `pnpm run test`、`pnpm run build`、`pnpm run check:all`、`package:desktop:win:x64:unsigned` 或 CI 子集。没有现成聚焦测试要求；用户已明确不要自作主张跑测试。

## 最简打包与本机安装（Windows x64，唯一默认流程）

目标：**自己/身边人自用**，不按消费级发布流程做全量构建、门禁、无头、冒烟、测试或重复打包。唯一入口：

```sh
# 仓库根目录，先按上表编译改动（YAML/配置/纯文档改动无需编译）
bash scripts/guncat-fast-package.sh
```

脚本只做必要的 5 步：

1. **复用缓存**：使用已有的 `apps/desktop/.desktop-build/targets/win-x64/{dsh,electron,...}`，不重跑 `package-target.ts`、不跑构建门禁、不从头构建/遍历。
2. **同步已编译改动进缓存**：把 `packages/client/{ui-interactive,ui-sidebar,ui-guncat-brand,ui-agent-preset,ui-settings-models,locale}/lib`、`apps/web/dist`、`packages/bundle/web-app/cordis.patch.yml` + `presets/`、`packages/bundle/sdk-preset/presets/` 复制到 `.../targets/win-x64/dsh` 对应位置；`dsh-client-web` 不在桌面运行时缓存里，shell 走 `dsh-web-frontend/dist`。
3. **重封运行时清单**：用 `apps/desktop/lib/types/runtime-tree.js` 的 `writeDesktopRuntimeAsync` 重写 `dsh/desktop-runtime.json`。**必须做**：`afterPack` 会按该清单校验全部约 2.6 万个文件；漏了会在打包末尾报 `desktop runtime: integrity verification failed`。实测并发重算约 1.6 秒。
4. **直接 electron-builder 出包**：`node <electron-builder/cli.js> --config electron-builder.config.mjs --win --x64 --publish never`，约 2–3 分钟。关键环境与坑：
   - `DSH_DESKTOP_APP_ID=com.guncat.work`，`DSH_DESKTOP_TARGET_PLATFORM=win32`，`DSH_DESKTOP_TARGET_ARCH=x64`，`DSH_DESKTOP_UNSIGNED=1`；缺 appId 会在读配置时直接失败。
   - PATH 必须含 PowerShell 7（本机 `.../.guncat-9-assets/pwsh`）、`.dotnet`、Git、Node；`TEMP/TMP` 指向 `apps/desktop/.desktop-build/tmp-electron`。
   - 必须让 electron-builder 找到 `pnpm`：脚本在 `.desktop-build/tmp-fast-bin/pnpm.cmd` 生成包装并置于 PATH 最前。没有它，electron-builder 会回退到手动遍历 node_modules，极慢且像卡死。
   - 压缩等级设 0、并发 8（`DSH_DESKTOP_WINDOWS_COMPRESSION_LEVEL=0`、`ELECTRON_BUILDER_COMPRESSION_LEVEL=0`、`DSH_DESKTOP_WINDOWS_PACK_CONCURRENCY=8`），只为速度，内容不变。
   - 不签名：`CSC_IDENTITY_AUTO_DISCOVERY=false`；不要引入更新源/证书/发布记录。
5. **交付**：复制到 `release/Guncat-Work-9.0.0-setup.exe`，执行 `icacls release /setintegritylevel "(OI)(CI)M"` 与 `icacls release\\Guncat-Work-9.0.0-setup.exe /setintegritylevel M`，确认 `Medium Mandatory Level`（不能是 Low），打印大小与 SHA-256。`release/` 与 `.desktop-build/` 都不入库。

日常使用说明：

- 脚本只打包**当前已编译产物**。改了 TS/TSX 却忘了按上表编译，会打出旧内容；YAML/预设/纯文档改动不需要编译。
- 哈希清单重封是打包必需（`afterPack` 会校验全部文件哈希），只由脚本在出包时自动完成；不要单独跑哈希自检或 `--prepare-only`。
- 若 `apps/desktop/.desktop-build/targets/win-x64/dsh` 或 `apps/desktop/lib/types/runtime-tree.js` 不存在（新机器/缓存被清/依赖变化），脚本会报错拒绝执行；此时**先告知用户**，再决定是否做一次完整准备，不要沉默地从头全量构建。
- 不要杀正在运行的 Guncat Work（会断用户会话/GUI）；让用户退出应用后自己运行安装包。SmartScreen 选“更多信息 → 仍要运行”。用户验收项：欢迎/登录品牌、侧栏/首页/关于品牌、interactive 的普通文本与 OpenUI 围栏渲染、退出重开会话仍在；助手不代跑无头验收。
- Guncat Work 与旧版 DeepSeek Harness 共享 `%APPDATA%\\@deepseek-ai\\dsh-desktop` 的 userData 与单实例锁；启动新版前先退出旧版桌面端，不要同时运行两个桌面端。
- 打包完只做 `git diff --check`/`git status` 与提交推送；不跑测试、不重复构建。
- 历史坑（已在本机实测）：`package:desktop:win:x64:unsigned` 全量流程会重编全部 host/client 库并跑门禁/运行时检查，浪费数分钟，且曾因 PATH 缺 pwsh 在 preflight 失败；不要再默认走。直接 electron-builder 时缺 appId、缺 pnpm 包装、未重封清单是三个主要失败点；`scripts/guncat-fast-package.sh` 已全部处理。
- macOS/Linux 打包与签名流程沿用上游脚本，本分支日常发版未验证，不在默认流程内。

## 提交规范

- 只暂存自己改的文件：`git add <files>`；不要用 `git add -A` 或 `git add .`。共享工作区中他人的未提交代码、安装器改动、日志与构建产物都不要带入提交。
- 提交前检查 `git diff --cached --check` 与 `git diff --cached --stat`，确认只包含本次改动、文件以单个换行结尾。
- 提交信息用 `<type>(<scope>): <简要说明>`，例如 `fix(guncat): 修复安装器快捷方式`、`docs(guncat): 更新维护与安装说明`；一个提交只做一件事。
- 不提交：`release/`、`.desktop-build/`、`debug.log`、`.env`、任何密钥/令牌/凭据、`node_modules`、用户数据或系统日志。
- 不重写共享分支历史，不强推；不改动备份分支；不提交或删除他人的改动。
- 若 pre-commit 报缺少 `git`，先把 `/c/Program Files/Git/cmd` 放到 `PATH` 最前再提交。
- 双语文档只在用户明确要求双语同步时才成对修改并重录 `.i18n.yaml`；改 `AGENTS.md` 或单份文档不要动配对文件、不要跑配对脚本。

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

## 用户长期要求（2026-12-28 明确追加，优先级高于旧流程）

* **所有任务都走最短路径、都受时间约束**（不只是改文档/配置）：先明确用户这次到底要哪几处，直接改；编译/打包/测试只在用户要求或确实必需时做最小一步；不要扩大范围、不要额外“验证”、不要反复权衡。小任务超过 2 分钟、简单修复拖成工程就是失职，被骂时立刻收手、按最小范围完成并简短交付。
* **不许当哑巴**：动手前先用一两句中文说准备做什么；改动/定位后、打包阶段、出结果时都要简短报进度；禁止长时间只调工具不说话，禁止“雷霆大思考”式反复犹豫。想清楚就开始动手，不要权衡个不停。
* **验收由用户做**：不要无头、不要冒烟、不要乱七八糟的测试/验证、不要从头打包/从头遍历；用户催快时直接走最简路径，少解释、多交付。
* **任务要小**：用户让改几个小地方就只改那几个地方，不要顺手扩大到无关文件/语言/磁盘清理/删除；不擅自动用户数据与运行中的应用。
* **打包默认走 `scripts/guncat-fast-package.sh`**：不跑 `package:desktop:win:x64:unsigned` 全量流程；遇到缺缓存/缺编译产物先报告，不擅自大动。
* **道歉要具体**：承认错在哪、造成什么等待/返工、怎么补救；不要说空话。

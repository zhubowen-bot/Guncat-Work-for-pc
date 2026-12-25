# 项目约定

本文件记录人类维护者对 Agent 的长期约定，每轮随运行时快照注入，按此工作。

## 从鸿蒙版同步新版本（跨端同步）

电脑版主要为了多端同步而维护，通常的节奏是**鸿蒙版先做好，再把版本同步到电脑版**。当用户说「把版本同步到 X.Y.Z」「同步鸿蒙版 8.0.0 的新功能」时，按下面的流程做，不必再让用户解释规则。

### 1. 定范围：上游是功能事实源

- 上游仓库：C:/Users/a1519/Documents/GitHub/Guncat-Work-for-hmos（只读参考，不改它）。电脑版当前版本看 package.json / 最近同步提交，上游目标通常是 main 的 HEAD（可能比 release tag 多出发布后补丁，例如 8.0.0 的「更新日志」在 v8.0.0-preview tag 之后）。
- 先读上游 CHANGELOG.md 目标版本小节、docs/releases/ 与 git log v<上次版本>..HEAD，再跑 git diff --stat v<上次版本>..HEAD -- entry/src/main/ets entry/src/main/resources/rawfile 与 tooling/python/local-pkgs。**不要只看更新日志**：技能/Office Studio 这类大改很多细节只在源码和资源里。
- 电脑版上次同步可能不是逐文件对齐（有自己实现或归档的模块），以电脑版现状和 docs/PORTING.md 的差异清单为准。

### 2. 先做同步矩阵：同步 / 适配 / 不同步

对每一条更新先判断，再动手：

| 类别                                                                  | 处理                                                     |
| ------------------------------------------------------------------- | ------------------------------------------------------ |
| 纯逻辑、协议、工具、提示词、技能/Office 资源                                          | 直接移植或整棵复制（.ets→.ts；纯逻辑保持接口一致）                          |
| 电脑端技术栈不同的能力（语音、分享、run_python、Python 稳定性等）                           | **功能对齐、换实现**；把电脑端做不到或需要外部依赖的边界写进 README/交付说明，不要照抄设备端描述 |
| 电脑版已有等价能力                                                           | 对齐语义/上限即可，不重复造                                         |
| 鸿蒙版纯外观设计：卡片白底描边阴影、选项卡外框、图标换系统 SymbolGlyph、侧边栏玻璃/配色、手机竖屏排版规则、图表留缝等样式 | **不同步**。电脑版保持自己的 UI 语言；只做功能对齐                          |
| 鸿蒙性能/原生实现（Python 线程优先级、异步原生、targetSdk 等）                            | 不同步                                                    |
| CI / GitHub Actions / Agents 协作流程 / HMOS tooling                    | 不同步，电脑版保持简单                                            |

**功能 vs 外观的判断线**：影响用户拿到什么、能操作什么、数据/图表读得对不对的（一句话总结、去掉强制自检报告和 mermaid、文件管理、更新日志、配置指引、逐条开关、图表 unit 参数、文字不被截断等）要同步；只影响「长什么样」的不抄。电脑版自己的界面用电脑版现有组件和 CSS 变量实现。

### 3. 代码与资源映射（电脑版）

| 鸿蒙上游                                                      | 电脑版                                                     | 注意                                                                                    |
| --------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| entry/src/main/ets/{common,model,service,export,data} 纯逻辑 | src/core/ 同名文件（.ets→.ts）                                | @kit.* 由 src/core/platform/kit/ 别名承接；平台补丁见 docs/PORTING.md 第 5 节，同步后要重新施加             |
| viewmodel/ChatViewModel.ets 的循环/会话/设置运行态                  | src/main/session/SessionManager.ts + 相关 core service    | 电脑版没有 ViewModel，AI 循环和会话编排都在主进程                                                       |
| ArkUI pages/、views/                                       | src/renderer/src/components/ 或直接在 SettingsPage.tsx 做子视图 | 只搬功能；电脑版是整页浮层/React 组件，没有 ArkUI pages/ 路由                                             |
| entry/src/main/resources/rawfile/skills/                  | resources/skills/（整棵替换）                                 | Skills v2 是平铺 47 支，元数据在 SKILL.md frontmatter，目录由上游 SkillCatalog.ts 生成物提供；旧的两层路由目录直接删掉 |
| tooling/python/local-pkgs/guncat_office/                  | resources/python/guncat_office/                         | 只复制纯 Python 源码（排除 __pycache__）；不要复制鸿蒙的 rawfile/python 运行库。resources/ 会被打包脚本整棵复制       |
| 其它 rawfile/ 资源（提示词、tier、releases、guides、licenses）         | resources/ 对应位置                                         | **releases 必须原样复制上游三端发布说明**（`rawfile/releases/`，从第一个包含电脑版的版本开始），**不要自己写电脑版发布说明**      |
| rawfile/interactive-tier-*.md、各智能体提示词                     | resources/ 同名文件                                         | 只合并功能/丰富度变化；保留电脑版桌面口径，不要把「手机竖屏优先」带回电脑版                                                |

技能/Office 的电脑端事实：run_python 通过**本机 Python** 运行（不是进程内原生 CPython），guncat_office 随包放在 resources/python 并加入 PYTHONPATH；技能文档里的 shell 在电脑版对应 run_command。Office Studio 依赖本机 Python 及第三方库（python-pptx/python-docx/openpyxl/XlsxWriter/Pillow/lxml/numpy 等），缺解释器/缺库时工具要返回可行动错误；旧 write_* 工具保留为兜底。新版本若更新了 guncat_office 或 skills 脚本，整棵覆盖后跑一遍 Office/技能自测。

### 4. 版本号与发布材料必须同发

- 电脑版版本号同步到上游目标版本：package.json、package-lock.json、src/core/common/Constants.ts 的 APP_VERSION、README.md / README_EN.md 的徽章与版本行、installer/src/shell.xaml 的默认版本、scripts/electron-stub.ts。
- CHANGELOG.md 写**电脑版自己**的 X.Y.Z 小节（写实际同步/适配/未同步的项，不要把鸿蒙 UI/性能改动或未实现的能力写成已有）；这是仓库的 CHANGELOG，**不是应用内更新日志**。
- **应用内「更新日志」/发布说明（硬约定）**：电脑版**不自写**任何 release 文本。统一复用鸿蒙版 `entry/src/main/resources/rawfile/releases/` 里的三端发布说明：
  - 起点是**第一个包含电脑版的版本**（`7.0.0-alpha`，适用平台 HarmonyOS · Windows）；更早的 `6.2.0` / `6.3.0` 只有鸿蒙版，不收录。
  - 起点之后**全部收录**，不要按「电脑版当前发没发安装包」过滤；例如 `v8.0.0-preview.md` 虽然本次只有鸿蒙版发布包（Windows / Android 尚在开发中），但它是三端发布说明序列的一部分、正文表格也标了三端，照样原样收录。
  - 实现：把上游 `rawfile/releases/` 中对应文件**原样复制**到 `resources/releases/`（不要改正文、不要从电脑版 CHANGELOG 自行摘写/重写）；`src/core/common/ReleaseNotes.ts` 只维护固定顺序索引（从新到旧、不自动排序，`7.0.0-alpha` 排在 `7.0.0` 上方）与列表用摘要/日期，标题、顺序、文件与上游保持一致。同步时整份覆盖 `resources/releases/` 并按上游 `ReleaseNotes.ts` 顺序更新索引即可。
- 版本号对齐的终点是：跨端能同发相同版本号（如 8.0.0），且电脑版文档不误导用户以为 UI 长相/平台能力与鸿蒙完全一致。

### 5. 验证、打包、提交

1. npm run typecheck；必要时分别 typecheck:node / typecheck:web。
2. npm run smoke（会先 build）：guard-corpus / run-smoke / usage-check / render-check / ipc-check / startup-check / check-emoji。同步后旧断言里的工具数、技能数、版本号、技能 id 列表、提示词文案等需要按新事实更新；新增功能补回归（纯逻辑进 run-smoke，界面进 render-check，IPC 进 ipc-check）。AIGC 开关默认关闭必须有回归。
3. npm run dist:setup 重新打包（不加 --skip-build），产物 release/Guncat-Work-<version>-setup.exe；向用户报告版本号、产物路径与体积。
4. 提交：chore(release): 同步鸿蒙版 X.Y.Z 新功能到电脑版（或按功能拆 feat(...): ...），不建 PR、不折腾复杂流程。
5. 更新 docs/PORTING.md：补本次同步新增/变更的差异补丁（上游覆盖后要重新施加的）和有意保留的平台差异；README 的能力/工具/技能数量/已知限制同步。

### 6. 容易踩的坑

- **以 HEAD 最终文件为准**：上游可能先提交功能、后续再修（如 AIGC 默认关闭、技能脚本修复）；git show <旧 commit> 不等于最终行为。
- **上游 diff 里纯数据/生成物**：SkillCatalog.ts 是生成物，直接复制不要手改；resources/skills 整棵替换比按文件合并可靠。
- **不要把电脑版已有桌面补丁冲掉**：PromptBuilder 的桌面措辞、Workspace/WorkFile 的 run_command/docx_render、PDF/SVG 异步后端等，合并时逐条核对。
- **新增 IPC 要四处齐全**：src/ipc/contract.ts 的 INVOKE、src/main/ipc.ts handler、src/preload/index.ts、src/renderer/src/env.d.ts 类型。
- **AIGC 标识默认关闭**：升级后默认不写任何可见/隐式标识；打开后只影响之后新生成/复制/导出的内容，不改已有文件；分享/ZIP 用临时副本，不动工作区原文件。电脑版 appId 是 com.guncat.work。
- **共享文件并发**：多 agent 同时改 SessionManager.ts、contract.ts、SettingsPage.tsx、store.ts 等时，用原子编辑并冲突重读；由 lead 做最终 diff 审查与整合。

## 构建与打包

- **每次任务完成后，必须重新打包安装包**：执行 `npm run dist:setup`。
  - 该脚本（`scripts/package-installer.mjs`）默认会先跑 `scripts/build.mjs build` 重新构建 `out/`，再组装 payload、压缩 7z、编译 WPF 安装程序，产物为 `release/Guncat-Work-<version>-setup.exe`。
  - 因此**不要**加 `--skip-build`——那会用旧的 `out/` 打包，源码修复进不去安装包。
- 打包完成后向用户报告产物路径、版本号与体积；打包失败时如实报告失败步骤与原始输出，不要谎报成功。

## 代码与提交

- 使用 git 管理项目。完成任务后提交，提交信息用 `type(scope): 中文摘要` 的形式（如 `fix(command): ...`）。
- 面向用户阅读的交付物用 .docx/.xlsx/.pptx；代码与配置保持源格式。
- `.smoke/`、`.tmp/`、`out/` 等属本地产物，已在 gitignore 内，不要提交。

## 危险命令审批（CommandGuard）

- 判定层在 `src/core/service/CommandGuard.ts`，审批链路在 `src/core/service/CommandService.ts`。
- 改动判定规则后，必须同步在 `scripts/ipc-check.mjs` 补回归用例（判定层 + 集成层各一组），并确保「正常命令不被误伤」。
- 交付前跑 `npm run typecheck:node` 与 `node --check scripts/ipc-check.mjs`。

汇报与道歉规范
-------

* 汇报不要惜字如金。完成工作后要讲清楚：改了什么、为什么改、涉及哪些页面或文件、验证结果、还有什么边界或未做项。

* 做错事后道歉不能寥寥数语。要具体承认错在哪里、造成了什么影响、如何补救、当前状态；不要用空泛的一两个字敷衍。

* 发现理解可能有偏差、材料有缺陷、环境或权限有问题等等可能需要用户确认的问题时，先向用户说清楚自己的理解并向用户确认，不要急于动手删改，也不要自己雷霆大思考来猜测用户是怎么想的，直接问用户就好，不要猜测、赌注用户的意图。

过程汇报与决策边界（用户明确要求，长期有效）
----------------------

* **不许闷头干活到结束才汇报。** 开始动手前说明我准备改什么、不改什么；完成定位或第一批修改后先汇报一次；发现新问题或需要扩大范围时先停下说明并征求同意。用户催快时可以减少低价值的检查与赘述，但不能省掉关键进度、偏差与结果汇报。

* **不要自作主张。** 用户指出 A 问题，就只修 A；不要不经过用户同意就顺手改 B、删除 C、重做 D，你认为必要的，可以向用户汇报并征求用户同意后实施，不能因为我让你不能自作主张，你就躺平，不分享你的意见和看法，也不能不经过用户同意就私自干活。不是限制你做事，而是要求你多和用户沟通，你可以顺手改 B、删除C、重做D，但是需要用户同意。对于审美、文案层级、功能取舍这类没有唯一技术答案的事，不替用户拍板，先说明理解并确认。

* **汇报要具体且诚实。** 不要只报喜、不要用堆砌术语掩盖判断失误；已经验证和尚未验证的要分清。犯错时明确道歉，不辩解、不轻描淡写，不把用户的批评当成压力来源。

* **尊重用户既有规范。** 新改动不得带回用户以前明确删除过的东西；不确定历史时先问，不要从旧页面或旧代码里原样照搬。

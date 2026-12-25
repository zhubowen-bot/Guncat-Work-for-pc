# 交互模式（Intelligent UI）实现说明

> 对齐 GPT 的 Intelligent UI：**一句话进来，一张能操作的界面出去**。
> 模型不再回纯文本，而是回一份**界面程序**，客户端把它渲染成原生可交互界面。

## 1. 数据流全景

```text
用户：一句话
  └─ 主进程 SessionManager.runWork(mode='interactive')
       │  （能力调度档位来自 SessionManager.interactiveTier，持久化键 guncat_interactive_tier；默认 lite）
       ├─ AgentLoopService.buildWorkSystemPromptFor('interactive', tier)
       │    └─ InteractiveTierPrompt.assemble(tier, body, skills, toolIndex)   ← 单一事实源
       │         （档位声明 + 界面语言契约 + 档位主体 resources/interactive-tier-*.md
       │           + 环境工具底座 + 交付形态职责；轻简档无主体段）
       ├─ AgentLoopService.toolDefsForMode(mode, webSearchEnabled, tier)
       │    （工具面物理裁剪 45 → 28 个基础白名单工具，档位再追加 record_search / todo_write）
       └─ 模型流式输出 guncat-ui lang 程序
            └─ 逐 token 推给渲染进程（message:patched 事件）
                 └─ 渲染进程 MessageView
                      ├─ GuncatUiParts.build(content)  ── 拆成 文本片段 / 界面片段
                      ├─ 文本片段 → Markdown 组件
                      └─ 界面片段 → GuncatUiBlock
                           ├─ GuncatUiLang.parse(source)    解析成语句 + AST
                           ├─ GuncatUiState.of(program, saved)  绑定值（含尾标记恢复）
                           ├─ GuncatUiLang.render(program, values)  按当前绑定值物化元素树
                           └─ renderNode(root) → React 组件树（78 个注册组件）
```

### 系统提示词的分层组装（7.3 起 · 能力调度）

交互模式的系统提示词不再是一份写死的四段拼接，而是由 `InteractiveTierPrompt` 按「能力调度」档位**分层组装**：

| 层 | 内容 | 来源 | 是否按档变化 |
| --- | --- | --- | --- |
| ① 档位声明 | 身份 / 第一纪律 / 工具面与思考政策 / 丰富度口径（整段唯一的一级标题） | 轻简＝`PromptBuilder.interactivePrime()` 原文；八档＝`InteractiveTierPrompt.tierPrime()` 生成 | 是 |
| ② 界面语言契约 | 身份与输出形态 / 语法 / 组件清单 / 丰富度 / 交互闭环 / 流式顺序 / 示例 / 反例 | `GuncatUiPrompt` + `GuncatUiLibrary` | 仅丰富度的**数量口径**按档替换（轻简 8~14 够用、八档 12~20+ 不设上限），其余逐字节共用 |
| ③ 档位主体 | 原聊天引擎提示词的业务灵魂（角色 / 思维链 / 工具方法论 / 反幻觉 / 工作流 / 输出模板 / 知识库） | `resources/interactive-tier-*.md`（轻简没有） | 是 |
| ④ 环境工具底座 | 工作区 / 本档工具面 / 真实数据纪律 / 技能极小索引 | `InteractiveTierPrompt.workspace()` / `tools()` / `truth()`、`SkillDirectoryFormatter` | 工作区与工具面按档参数化，其余共用 |
| ⑤ 交付形态职责 | 程序之外不写文字 / 往丰富一侧 / 冲突裁决（最后解释权） | 轻简＝`GuncatUiPrompt.INTERACTIVE_DUTY` 原文；八档＝`InteractiveTierPrompt.duty()` | 是 |

- **轻简档就是原来的交互模式提示词**：`assemble('lite', '', ...)` 的 15 段与旧的
  `PromptBuilder.assembleInteractiveSystemPrompt(...)` **逐字节一致**，`scripts/dump-interactive-tiers.mjs`
  里有断言；所以能力调度上线不改变默认档行为与速度。
- **其余八档 = 共享层 + 档位主体**：主体 md 由 `AgentLoader.loadInteractiveTierPrompts()` 启动时读入
  `InteractiveTierPrompts`，缺失 / 为空时运行时回退轻简档，不会交付"空壳档位"。
- **工具面只增不删**：基础 28 个工具（`ToolRegistry.INTERACTIVE_TOOL_WHITELIST`，比鸿蒙版多一个
  `docx_render`）不因档位变化；检索 / 多阶段档位在此基础上追加 `record_search`（效率 / 专家 / 经典 /
  法律 / 研究 / 筛滤 / 评估）与 `todo_write`（专家 / 法律 / 研究 / 评估），`goal_*` / `schedule_*` /
  `subagent` / `session_search` 等长程维护类工具仍然**任何档位都不下发**。
- **切换位置**：设置 →「模型与能力」→「能力调度」九档单选（默认轻简）。选择落盘后由主进程
  `SessionManager.saveString` 同步运行态，**下一轮请求**生效；切档会把交互模式思考强度同步到该档推荐值，
  之后仍可手动改。
- **可核对**：九档组合后的完整提示词由 `node scripts/dump-interactive-tiers.mjs` 从真实模块导出到
  `docs/prompts/interactive-tiers/`，适配规则见 [docs/prompts/interactive-tier-adaptation.md](prompts/interactive-tier-adaptation.md)。

**用户操作回流**（拖动滑块 / 点按钮）：

```text
控件 onChange
  ├─ 本地动作（@Set / @Reset）→ 改 GuncatUiState → 重新物化并重渲染（不发请求、不等模型）
  ├─ 绑定值变化 → 去抖 400ms → 以尾标记写回消息 → IPC 持久化（滚动/切会话/重启后仍在）
  └─ 回传动作（@ToAssistant）→ 组装成用户消息发回模型 → 模型产出更新后的完整界面
```

下一轮请求前，主进程会把上一轮界面的绑定状态翻译成一句人话
（`GuncatUiRuntime.describeStateForModel`）附在任务后面，
模型因此始终知道界面当前处于什么状态。

## 2. 与鸿蒙版的分工

**零改动的部分**（直接从上游移植，纯逻辑、无平台依赖）：

| 模块 | 职责 |
| --- | --- |
| `GuncatUiLang.ts` | 词法 / 语法 / 自动补全括号 / 物化求值 / 围栏切分 |
| `GuncatUiLibrary.ts` | 78 个注册组件（提示词清单可见 76 个）的签名与位置参数表（**单一事实源**：同时驱动提示词、解析、渲染合法性）；8.0.0 起含 `Summary` 与 `PieChart` 的可选 `unit` |
| `GuncatUiRuntime.ts` | `$绑定`状态、动作执行、控件取值、状态尾标记、回传给模型的人话描述 |
| `GuncatUiParts.ts` | 把消息正文切成「Markdown 文本片段 + 界面程序片段」 |
| `GuncatUiPaint.ts` | 图表几何（比例尺 / 路径生成 / 雷达 / 楔形 / `radarLabelBoxes()` 顶点标签定位框）、调色板、数值格式化、`UiPieLegend` 图例数据（百分比 + 可选带单位值） |
| `GuncatUiSummary.ts` | 「一句话总结」兜底纯逻辑：`hasSummaryElement` / `collectSummaryText` / `fallbackSummary` / `firstSentence`（对齐上游 `GuncatUiView.ets`） |
| `GuncatUiPrompt.ts` | 交互模式界面语言契约与丰富度口径 |
| `InteractiveTierPrompt.ts` / `InteractiveTiers.ts` / `InteractiveTierPrompts.ts` | 能力调度九档：档位元数据、分层组装（16 段骨架）、档位主体注册表（提示词随 `resources/interactive-tier-*.md` 走） |

**桌面端新写的部分**（把 ArkUI 的「画」换成 DOM + SVG）：

| 文件 | 职责 |
| --- | --- |
| `renderer/src/guncat-ui/GuncatUiBlock.tsx` | 顶层块：解析、持有绑定值、重物化、状态回写、只读态 |
| `renderer/src/guncat-ui/nodes.tsx` | 元素树 → React 组件树的分派器（覆盖全部 78 个注册组件）；`SummaryCard` 供正常 Summary 与兜底总结共用 |
| `renderer/src/guncat-ui/charts.tsx` | 9 种图表用 SVG 绘制，几何复用 `GuncatUiPaint` |
| `renderer/src/guncat-ui/guncat-ui.css` | 与主应用共用 CSS 变量，深浅色自动适配 |

> 上游 `views/GuncatUiView.ets`(2807 行) + `GuncatUiCharts.ets` + `GuncatUiIcons.ets`
> 合计约 3900 行 ArkUI，在桌面端由约 1300 行 React 等价表达。

## 3. 组件覆盖

78 个注册组件（提示词清单可见 76 个，`FollowUpBlock` / `FollowUpItem` 为接口兜底组件）按 9 组全部实现：

| 分组 | 数量 | 代表 |
| --- | --- | --- |
| 根与内容 | 16 | `Card` / `CardHeader` / `TextContent` / `MarkDownRenderer` / `Callout` / `Summary` / `CodeBlock` / `ImageGallery` / `EntityList` |
| 布局 | 9 | `Tabs` / `Accordion` / `Steps` / `Carousel` / `SectionBlock` |
| 表格与数据 | 2 | `Table` / `Col` |
| 图表 | 9 | `BarChart` / `LineChart` / `AreaChart` / `HorizontalBarChart` / `PieChart` / `RadialChart` / `RadarChart` / `SingleStackedBarChart` / `Series` |
| 指标与文本 | 6 | `Text` / `IconText` / `ImageText` / `MetricIndicatorInline` |
| 卡片块 | 10 | `OverviewCardBlock` / `SnippetCardBlock` / `ContextCardBlock` / `CompositeCardBlock` / `VisualCardBlock` |
| 列表与追问 | 4 | `ListBlock` / `FollowUpBlock` |
| 表单 | 18 | `Form` / `FormControl` / `Slider` / `Select` / `RadioGroup` / `CheckBoxGroup` / `SwitchGroup` / `Chips` / `OptionCards` / `DatePicker` |
| 按钮与图标 | 4 | `Button` / `Buttons` / `IconButton` / `Icon` |

> 组件清单不是手抄的，而是用 `npm run dump:components` 从 `GuncatUiLibrary` 直接导出，
> 保证「模型看到的」= 「我们解析的」= 「我们能画的」三者一致。

### 3.1 8.0.0 同步的功能点（电脑端实现口径）

- **回答底部固定「一句话总结」**：组件库登记 `Summary(text)`（`text` 必填）；提示词要求每份程序以
  `Summary("一句话结论")` 作为 root Card 的最后一个元素，正常情况就地渲染，只显示一次。
  模型漏写或界面输出被截断时，`GuncatUiSummary.fallbackSummary()` 从已有正文（`TextContent` / `Callout` /
  `TextCallout`）首段或第一个 `CardHeader` 标题里摘首句（去掉行内 Markdown 记号、最多 56 字）渲染兜底条，不编造；
  纯文本回答、空界面、没有任何可摘录文字时不强行生成。`SummaryCard` 使用电脑版交互界面的圆角 + 描边 + CSS 变量语言，
  不复刻鸿蒙的白底阴影卡片。`GuncatUiBlock` 另有可选 `streaming` 属性：传入 `true` 时兜底条在流式生成中不提前出现，
  等最终消息（`complete` 或 `truncated`）再显示；不传时行为对齐上游（完成或截断即兜底）。
- **`PieChart` 可选 `unit`（第 4 个位置参数）**：`GuncatUiLibrary` 登记 `unit?`，解析器按位置参数自动接收，
  旧三参程序完全兼容。带单位时图例显示「带单位具体值 · 百分比」（如 `428万元 · 39.1%`）、环形中心合计带单位说明
  （`合计（万元）`）；不带单位时图例/悬停提示只显示百分比，不显示无单位裸数值，中心只显示合计数值 + `合计`。
  合计只统计正数（≤0 按 0 计）。电脑端保持既有图例在环下方的版式，不同步鸿蒙的 inline/split/below 自适应排版。
- **图表数据文字可读性**：电脑端渲染器原本就没有 `text-overflow: ellipsis` / 行数截断；本次补强了图例、
  横向条形图、实体键值清单、表格单元格的换行/不收缩约束，长名称完整换行而不是被挤出。
  **雷达图**改用 `UiChartGeom.radarLabelBoxes()` 把维度名贴到各自顶点外侧（顶部/底部居中、左右按边缘对齐），
  用 SVG `<text>` + 多行 `<tspan>` 完整折行显示（不截断），替代原先统一堆在图表下方的排布。
- **能力调度八档提示词丰富度口径**：`RICHNESS_TIER_QUANTITY` / `InteractiveTierPrompt.tierPrime()` / 八档主体 md 同步
  「长文与卡片并行」（长文段落不计入组件数、每 1~2 个主要小节至少 1 个卡片块/图表/指标卡/可交互控件、整份 8~12 个以上）、
  「可交互优先（确有真实动作才给）」；共享提示词同步 BarChart 少量类别/短名改用 HorizontalBarChart、
  `PieChart.unit` 口径，以及桌面宽屏适用的排版与数据可读性约束（不引入鸿蒙「手机竖屏优先」规则）。
  轻简档的 `RICHNESS` 数量口径（8~14 个组件）保持原文逐字不变。

## 4. 容错设计（继承上游并保留）

| 情形 | 行为 |
| --- | --- |
| 流式中间态（括号未闭合） | `UiAutoClose` 自动补齐，**已写完的语句全部保留**（这也是相对「输出一大段 JSON」最根本的改进：JSON 一截断就整块作废） |
| 字符串内部有未转义引号 / 全角标点 / 缺逗号 | `GuncatUiSourceRepair` 在词法分析前修回合法形态：内部引号补转义、全角标点归一、缺逗号不再吞下一个参数。正文内容不改，只修语法 |
| 引用了还没流进来的变量 | 暂时为空，等定义流进来再出现 |
| 未知组件名 | **丢弃该组件并给出诊断**，但同块的其它组件照常渲染 |
| 必需参数缺失 / 类型不符 | **不丢弃组件**，用安全默认值渲染 —— 聊天场景里「少一个字段」远好于「整块消失」 |
| 未知组件在渲染期到达 | 渲染器兜底：把它的文本参数与子元素尽量显示出来并标注 |

## 5. 验证

交互模式有无头验证，都不依赖 Electron 窗口：

```bash
npm run smoke:core     # 188 项，其中 13 组是交互模式逻辑链（含能力调度九档）
npm run smoke:render   # 344 项，React SSR 渲染断言（含设置页能力调度九档）
node scripts/dump-interactive-tiers.mjs   # 九档系统提示词导出（含轻简档逐字节断言）
```

`smoke:core` 第 13 组覆盖：程序解析、入口解析、`$变量`收集、表达式求值、
**改绑定值后表达式重算**、派生表达式同步更新、`@ToAssistant` 动作收集、
状态尾标记往返、文本/程序混合拆分、表单字段打包回传、图表 labels/series 提取、
未闭合程序容错、未知组件诊断。

`smoke:render` 用 `react-dom/server` 把一份覆盖主要组件的界面程序渲染成 HTML，
逐项断言卡片标题、`$绑定`求值结果、指标卡、趋势方向、滑块默认值、图表 SVG 与图例、
表格、选项卡、折叠面板、步骤条、标签、Callout 变体、代码块、饼图、键值清单、
表单与下拉框、只读态置灰标记，以及**正文与界面共存**的组合关系。

`dump-interactive-tiers` 按「能力调度」九档从真实模块组装系统提示词并导出到
`docs/prompts/interactive-tiers/`（另有轻简预览 `docs/interactive-prompt-preview.md`）。
脚本自带三道自检：轻简档结果与旧四段组装**逐字节一致**、每档"段拼接 = `assemble()` 结果"、
档位主体缺失 / 为空直接抛错。适配规则与逐档说明见
[docs/prompts/interactive-tier-adaptation.md](prompts/interactive-tier-adaptation.md)。

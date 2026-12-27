// 界面渲染与 Codex 配置纯逻辑的无头验证（9.0）：
//   - 用 react-dom/server 把新界面组件渲染成 HTML 字符串并断言关键结构；
//   - 断言 Codex 供应商预设表、CODEX_HOME 配置合成与交互模式提示词组装。
// 不依赖 Electron / window / IPC（SSR 不执行 useEffect）。
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { root, alias } from './esbuild-aliases.mjs'

const dir = path.join(root, '.smoke')
fs.mkdirSync(dir, { recursive: true })
const outfile = path.join(dir, 'render.mjs')

await build({
  entryPoints: [path.join(root, 'scripts/render-entry.tsx')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  jsx: 'automatic',
  jsxImportSource: 'react',
  external: ['electron'],
  packages: 'external',
  alias: {
    ...alias,
    '@renderer': path.join(root, 'src/renderer/src'),
    'katex/dist/katex.min.css': path.join(root, 'node_modules/katex/dist/katex.min.css')
  },
  loader: { '.css': 'empty' },
  logLevel: 'error'
})

const mod = await import(pathToFileURL(outfile).href)

let passed = 0
let failed = 0
const failures = []
function check(name, condition, detail = '') {
  if (condition) {
    passed++
    console.log(`  ✓ ${name}${detail !== '' ? ' — ' + detail : ''}`)
  } else {
    failed++
    failures.push(name)
    console.log(`  ✗ ${name}${detail !== '' ? ' — ' + detail : ''}`)
  }
}
function decode(html) {
  return html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

// ===== 1. 交互模式界面渲染器 =====
console.log('\n1. 交互模式界面渲染器（guncat-ui，React SSR）')
const ui = mod.renderUiProgram()
check('渲染产出非空 HTML', ui.length > 800, `${ui.length} 字符`)
check('卡片外壳已渲染', ui.includes('class="gui"'))
check('卡片标题正确', ui.includes('季度销售复盘'))
check('$绑定表达式已求值', ui.includes('金额 30 万'))
check('指标卡已渲染', ui.includes('1,284'))
check('一句话总结已渲染', ui.includes('本季营收 1,284 万'))
check('滑块已渲染', ui.includes('type="range"'))
check('图表已渲染（BarChart）', ui.includes('svg'))
const uiLocked = mod.renderUiProgramLocked()
check('历史界面控件被禁用（interactive=false）', uiLocked.includes('disabled'))

// ===== 2. Codex 风格侧栏 =====
console.log('\n2. 侧栏（Codex 风格）')
const sidebar = mod.renderSidebar()
check('品牌栏（Guncat Work；已移除 CODEX 胶囊徽标）', sidebar.includes('Guncat Work') && !sidebar.includes('cx-sidebar__badge'))
check('模式切换：交互模式 / 工作模式', sidebar.includes('交互模式') && sidebar.includes('工作模式'))
check('新对话按钮', sidebar.includes('新对话'))
check('会话列表显示标题与模式', sidebar.includes('整理季度销售数据') && sidebar.includes('做一个季度销售复盘面板'))
check(
  '底部功能入口齐全（表格识别 / 文件管理 / 用量与成本 / 设置）',
  ['表格识别', '文件管理', '用量与成本', '设置'].every((t) => sidebar.includes(t))
)

// ===== 3. 对话流（工作模式与交互模式） =====
console.log('\n3. Codex 对话流与时间线卡片')
const workThread = mod.renderThread('work')
check('用户消息气泡', workThread.includes('帮我做一份季度销售复盘'))
check('助手最终答复（Markdown）', workThread.includes('本季营收 1,284 万，同比增长 18.6%'))
check('推理折叠（思考过程）', workThread.includes('思考过程') && workThread.includes('先确认口径'))
check('工具时间线：汇总行（已编辑 1 个文件 已运行 3 条命令）', workThread.includes('cx-timeline') && workThread.includes('已编辑 1 个文件 已运行 3 条命令'))
check('时间线：命令执行行（已运行 + 命令）', workThread.includes('已在 1.2s 内运行') && workThread.includes('python analyze.py data/sales.csv'))
const psCard = mod.renderItem({
  id: 'ps1',
  type: 'commandExecution',
  command: `"C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -Command 'Get-ChildItem -Force'`,
  status: 'completed',
  exitCode: 0,
  durationMs: 1200,
  output: ''
})
check(
  '命令展示：去掉 PowerShell 长路径前缀，简化成「PowerShell · 实际命令」',
  psCard.includes('PowerShell · Get-ChildItem -Force') && !psCard.includes('WindowsPowerShell')
)
check('命令展示：解析器兼容 -NoProfile -Command "..." 与普通命令', (() => {
  const a = mod.simplifyShellCommand(`"C:\\WINDOWS\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -NoProfile -Command 'Get-Location; Get-Date'`)
  const b = mod.simplifyShellCommand('python analyze.py data/sales.csv')
  const c = mod.simplifyShellCommand(`"C:\\WINDOWS\\system32\\cmd.exe" /c dir`)
  return a.label === 'PowerShell' && a.text === 'Get-Location; Get-Date' && b.label === '' && b.text === 'python analyze.py data/sales.csv' && c.label === 'cmd' && c.text === 'dir'
})())
check('时间线：文件改动行（已编辑 + 路径 + 增删数）', workThread.includes('report/summary.md') && workThread.includes('+2 -1'))
check('时间线：MCP 工具调用行（已调用 guncat · run_python）', workThread.includes('已调用 guncat · run_python'))
check('时间线：联网搜索行（已搜索）', workThread.includes('已搜索') && workThread.includes('2024 Q3 行业报告'))
check('时间线不再使用带边框卡片与图标灰底方框（cx-item__icon / cx-item 已移除）', !workThread.includes('cx-item__icon') && !workThread.includes('cx-item '))
check('中途回复按时间线保留（不只剩最终回复）', workThread.includes('我先看下工作区里的数据文件。'))
check(
  '思考分段：两段思考各自渲染折叠块（summary 与原始 reasoning 文本都显示）',
  (workThread.match(/思考过程/g) || []).length === 2 && workThread.includes('数据已核对，给出最终结论。')
)
check(
  '时间顺序：中途回复 → 工具时间线 → 第二段思考 → 最终答复',
  workThread.indexOf('我先看下工作区里的数据文件。') < workThread.indexOf('cx-timeline') &&
    workThread.indexOf('cx-timeline') < workThread.indexOf('数据已核对，给出最终结论。') &&
    workThread.indexOf('数据已核对，给出最终结论。') < workThread.indexOf('分析完成：本季营收')
)
check('最终答复只渲染一次（不会被中途回复覆盖或重复）', (workThread.match(/分析完成：本季营收/g) || []).length === 1)

const interactiveThread = mod.renderThread('interactive')
check('交互模式：guncat-ui 界面在对话流内渲染', interactiveThread.includes('class="gui"') && interactiveThread.includes('季度销售复盘'))
check('交互模式：不存在普通文本重复输出界面源码围栏', !interactiveThread.includes('```guncat-ui'))

const codexCss2 = fs.readFileSync(path.join(root, 'src/renderer/src/codex.css'), 'utf8')
const runningThread = mod.renderThread('work', true)
check('运行中：显示动态状态条（正在输出 / 正在思考）', runningThread.includes('cx-activity') && (runningThread.includes('正在输出') || runningThread.includes('正在思考') || runningThread.includes('正在运行命令')))
check('会话列表带运行中样式（后台会话状态可见）', codexCss2.includes('.cx-conv-item__running'))

// 单独渲染错误卡片
const errCard = mod.renderItem({ id: 'e1', type: 'error', text: '连接失败', status: 'failed' })
check('错误条目渲染为纯文字错误行', errCard.includes('出错') && errCard.includes('连接失败') && errCard.includes('cx-error-line') && !errCard.includes('cx-item'))

// ===== 4. 审批卡片 =====
console.log('\n4. 审批卡片')
const cmdApproval = mod.renderApproval('command')
check('命令审批：显示命令与按钮', cmdApproval.includes('允许执行命令？') && cmdApproval.includes('允许') && cmdApproval.includes('拒绝') && cmdApproval.includes('本会话始终允许'))
check('命令审批：显示工作目录与原因', cmdApproval.includes('C:/workspace') && cmdApproval.includes('需要读取工作区数据'))
const fileApproval = mod.renderApproval('fileChange')
check('文件改动审批：显示标题与允许按钮', fileApproval.includes('允许修改文件？') && fileApproval.includes('允许'))
const questionApproval = mod.renderApproval('question')
check('提问审批：显示问题、选项与提交', questionApproval.includes('输出哪种格式？') && questionApproval.includes('Markdown') && questionApproval.includes('提交'))

// ===== 5. 输入区 =====
console.log('\n5. 输入区（模型 / 推理 / 审批 / 档位 / 联网）')
const composerWork = mod.renderComposer('work', false)
check('工作模式占位文案（精简）', composerWork.includes('让 Codex 帮你完成任务'))
check('模型选择（当前模型 + 自绘菜单）', composerWork.includes('deepseek-flash') && composerWork.includes('cx-menu'))
check('推理强度选择（工作模式）', composerWork.includes('推理 · 深度'))
check('审批策略选择', composerWork.includes('审批 · 按需审批'))
check('联网搜索开关', composerWork.includes('联网'))
check('输入区控件无灰底胶囊（.cx-pill 走无底色样式）', composerWork.includes('cx-pill') && !composerWork.includes('cx-pill__dot'))
check('输入区不再有底部说明文字', !composerWork.includes('cx-composer__hint') && !composerWork.includes('原生工具循环'))
const composerModelMenu = mod.renderComposer('work', false, true, 'model')
check(
  '模型下拉按供应商分组（可直接跨供应商选模型）',
  composerModelMenu.includes('cx-menu__pop') &&
    composerModelMenu.includes('DeepSeek · 当前') &&
    composerModelMenu.includes('OpenRouter') &&
    composerModelMenu.includes('openai/gpt-5') &&
    composerModelMenu.includes('deepseek-v4-pro')
)
const composerApprovalMenu = mod.renderComposer('work', false, true, 'approval')
check(
  '审批菜单含 按需审批 / 帮我批准 / 严格审批 / 从不审批',
  ['审批 · 按需审批', '审批 · 帮我批准', '审批 · 严格审批', '审批 · 从不审批'].every((t) => composerApprovalMenu.includes(t))
)
check('输入区不再渲染原生 select', !composerWork.includes('<select'))
const composerInteractive = mod.renderComposer('interactive', false)
check('交互模式占位文案（精简）', composerInteractive.includes('描述你想要的界面、问题或数据'))
check('交互模式当前档位显示（专家）', composerInteractive.includes('专家'))
const composerTierMenu = mod.renderComposer('interactive', false, true, 'tier')
check('能力调度档位菜单含轻简与专家档', composerTierMenu.includes('轻简') && composerTierMenu.includes('专家'))
const composerEffortMenu = mod.renderComposer('interactive', false, true, 'effort')
check('交互模式推理菜单含关闭档', composerEffortMenu.includes('推理 · 关闭'))
const composerRunning = mod.renderComposer('work', true)
check('运行中显示停止按钮', composerRunning.includes('停止生成'))
const composerNoProfile = mod.renderComposer('work', false, false)
check('未配置供应商时提示', composerNoProfile.includes('未配置供应商'))

// ===== 6. 设置页（Codex 方案） =====
console.log('\n6. 设置页（供应商与模型 / 能力调度 / 表格识别 / 引擎）')
const settingsHtml = mod.renderSettings()
check('左侧导航含「供应商与模型」', settingsHtml.includes('供应商与模型'))
check('导航含「高级参数与安全」「个性化指令」「能力调度」', ['高级参数与安全', '个性化指令', '能力调度'].every((t) => settingsHtml.includes(t)))
check('导航含「表格识别」「AI生成标识」', ['表格识别', 'AI生成标识'].every((t) => settingsHtml.includes(t)))
check('导航含新增「外观」「数据与存储」「关于 Guncat Work」', ['外观', '数据与存储', '关于 Guncat Work'].every((t) => settingsHtml.includes(t)))
check('「关于」根菜单只保留一项（三个子页收拢在关于页内）', !/settings-nav__label-text">(Codex 引擎|更新日志|合规与许可)</.test(settingsHtml))
check('设置页左侧栏有「返回应用」，不再是顶部标题条', settingsHtml.includes('返回应用') && settingsHtml.includes('settings-side') && !settingsHtml.includes('settings-page__head'))
check('预置服务商数量与列表', settingsHtml.includes('预置服务商') && settingsHtml.includes(`${mod.CODEX_PROVIDER_PRESETS.length} 个`))
check('已保存方案列表显示当前方案', settingsHtml.includes('已保存的方案') && settingsHtml.includes('DeepSeek'))
check('供应商配置默认收拢在列表项内（不展开时没有大块固定编辑区）', settingsHtml.includes('cx-profile-item__chev') && !settingsHtml.includes('方案名称'))
const providerExpanded = mod.renderSettings('providers', undefined, 'p-deepseek')
check('展开供应商列表项后字段齐全（Base URL / API Key / 当前模型）', providerExpanded.includes('cx-profile-item__editor') && providerExpanded.includes('Base URL') && providerExpanded.includes('API Key') && providerExpanded.includes('当前模型'))
const appearanceHtml = mod.renderSettings('appearance')
check('设置·外观：三种主题模式', ['跟随系统', '浅色', '深色'].every((t) => appearanceHtml.includes(t)))
const storageHtml = mod.renderSettings('storage')
check('设置·数据与存储：目录与占用分区', storageHtml.includes('目录与占用') && storageHtml.includes('数据与存储'))
const aboutHtml = mod.renderSettings('about')
check(
  '设置·关于：版本信息 + 三个子页入口（行式，不再是三个小字）',
  aboutHtml.includes('版本信息') &&
    aboutHtml.includes('应用版本') &&
    aboutHtml.includes('settings-about__entry') &&
    ['Codex 引擎', '更新日志', '合规与许可'].every((t) => aboutHtml.includes(t))
)
const aboutReleases = mod.renderSettings('about', 'releases')
check('设置·关于 → 更新日志：子页带返回入口与版本列表', aboutReleases.includes('返回关于') && aboutReleases.includes('全部版本'))
const aboutLegal = mod.renderSettings('about', 'legal')
check('设置·关于 → 合规与许可：子页带返回入口与许可内容', aboutLegal.includes('返回关于') && aboutLegal.includes('settings-legal__doc'))
const aboutEngine = mod.renderSettings('about', 'engine')
check('设置·关于 → Codex 引擎：子页带返回入口与状态信息', aboutEngine.includes('返回关于') && aboutEngine.includes('内置 Codex CLI'))
const ocrHtml = mod.renderSettings('tableocr')
check(
  '设置·表格识别：复用供应商方案（地址 / Key / 模型都同步，不再单独填写）',
  ocrHtml.includes('供应商方案') &&
    ocrHtml.includes('跟随当前启用的供应商') &&
    ocrHtml.includes('识别模型') &&
    ocrHtml.includes('跟随方案当前模型（deepseek-flash）') &&
    !ocrHtml.includes('<label>Base URL</label>') &&
    !ocrHtml.includes('<label>API Key</label>') &&
    !ocrHtml.includes('glm-4.6v') &&
    !ocrHtml.includes('例如：')
)
const voiceHtml = mod.renderSettings('voice')
check('设置·语音：自动朗读使用胶囊开关行', voiceHtml.includes('设置') || (voiceHtml.includes('自动朗读') && voiceHtml.includes('settings-toggle__track') && !voiceHtml.includes('type="checkbox" checked="" class')))
const aigcHtml = mod.renderSettings('aigc')
check('设置·AI生成标识：使用胶囊开关行', aigcHtml.includes('AI 生成内容标识') && aigcHtml.includes('settings-toggle__track'))
const fileManagerCss = fs.readFileSync(path.join(root, 'src/renderer/src/components/FileManager.css'), 'utf8')
check(
  '文件管理图标不再带灰底外壳（fm-space__icon / fm-row__icon / fm-preview__icon）',
  !/\.fm-space__icon\s*\{[^}]*background/s.test(fileManagerCss) &&
    !/\.fm-row__icon\s*\{[^}]*background/s.test(fileManagerCss) &&
    !/\.fm-preview__icon\s*\{[^}]*background/s.test(fileManagerCss)
)
const settingsPagesCss = fs.readFileSync(path.join(root, 'src/renderer/src/settings-pages.css'), 'utf8')
check('更新日志 / 合规不再给正文套紧贴内容的外框', !settingsPagesCss.includes('.settings-release .settings-card') && !settingsPagesCss.includes('.settings-legal .settings-card'))
check('更新日志头部图标不再带灰底方框', !/\.settings-release__hero-icon\s*\{[^}]*background/s.test(settingsPagesCss))
// 黑白单色系回归：不再出现品牌蓝，强调色为黑/白
const stylesCss = fs.readFileSync(path.join(root, 'src/renderer/src/styles.css'), 'utf8')
const codexCss = fs.readFileSync(path.join(root, 'src/renderer/src/codex.css'), 'utf8')
check('样式令牌为黑白单色（无品牌蓝 #4176e6 / #5686fe）', !stylesCss.includes('#4176e6') && !stylesCss.includes('#5686fe') && stylesCss.includes('--accent: #111111'))
check('交互模式标签不再单独上蓝色', !codexCss.includes('.cx-conv-item__mode[data-mode') && !codexCss.includes('.cx-header__mode[data-mode'))
check('图标不带灰底方框（cx-item__icon 样式已移除）', !codexCss.includes('.cx-item__icon'))
const guiCss = fs.readFileSync(path.join(root, 'src/renderer/src/guncat-ui/guncat-ui.css'), 'utf8')
check(
  '交互模式总结 / 提示块改为白底细边框（不再灰底）',
  /\.gui-summary\s*\{[^}]*background: var\(--bg\)/s.test(guiCss) &&
    /\.gui-callout\s*\{[^}]*background: var\(--bg\)/s.test(guiCss) &&
    !/\.gui-callout\s*\{[^}]*background: var\(--bg-sunken\)/s.test(guiCss)
)

// ===== 7. 供应商预设表纯逻辑 =====
console.log('\n7. Codex 供应商预设表与配置合成（纯逻辑）')
const presets = mod.CODEX_PROVIDER_PRESETS
check('预置服务商数量充足（≥100）', presets.length >= 100, `${presets.length} 个`)
check(
  '预设 id 唯一',
  new Set(presets.map((p) => p.id)).size === presets.length
)
check(
  '每个预设都有 baseUrl / 默认模型 / 模型列表包含默认模型 / 官网地址',
  presets.every(
    (p) =>
      p.baseUrl.trim() !== '' &&
      p.model.trim() !== '' &&
      p.models.some((m) => m.id === p.model) &&
      p.websiteUrl.trim() !== ''
  )
)
check(
  '常见服务商在列（DeepSeek / Kimi / 火山 / 智谱 / 通义千问 / MiniMax / OpenAI API）',
  ['preset-deepseek', 'preset-kimi', 'preset-volcano-coding-plan', 'preset-zhipu-glm', 'preset-qianwen', 'preset-minimax', 'preset-openai-api'].every((id) =>
    presets.some((p) => p.id === id)
  )
)
check('分类标签中文映射', mod.CODEX_PRESET_CATEGORY_LABELS.cn_official === '国内官方')

const settings = mod.defaultCodexSettings()
const profile = {
  id: 'p1',
  name: 'DeepSeek',
  presetId: 'preset-deepseek',
  baseUrl: 'https://api.deepseek.com',
  apiKey: 'sk-x',
  models: ['deepseek-flash', 'deepseek-v4-pro'],
  model: 'deepseek-flash'
}
const withProfile = mod.normalizeCodexSettings({
  ...settings,
  profiles: [profile],
  activeProfileId: 'p1',
  approvalPolicy: 'on-request',
  sandboxMode: 'workspace-write',
  webSearchMode: 'live',
  personalInstructions: '始终用简体中文回答。'
})
check('规整后当前方案正确', mod.activeCodexProfile(withProfile)?.id === 'p1')
const ocrDefault = mod.tableOcrProfile(mod.normalizeCodexSettings({ ...withProfile, tableOcr: { profileId: '', baseUrl: '', apiKey: '', model: '', models: [] } }))
check('表格识别未指定方案时跟随当前启用的供应商', ocrDefault?.id === 'p1')
const ocrPinned = mod.tableOcrProfile(mod.normalizeCodexSettings({ ...withProfile, tableOcr: { profileId: 'missing', baseUrl: '', apiKey: '', model: '', models: [] } }))
check('表格识别指定的方案找不到时回退当前方案', ocrPinned?.id === 'p1')
check('表格识别模型：未指定时跟随方案的当前模型', mod.tableOcrModel(withProfile) === 'deepseek-flash')
check(
  '表格识别模型：显式选方案列表里的模型时生效，不在列表里则回退方案当前模型',
  mod.tableOcrModel(mod.normalizeCodexSettings({ ...withProfile, tableOcr: { profileId: '', baseUrl: '', apiKey: '', model: 'deepseek-v4-pro', models: [] } })) === 'deepseek-v4-pro' &&
    mod.tableOcrModel(mod.normalizeCodexSettings({ ...withProfile, tableOcr: { profileId: '', baseUrl: '', apiKey: '', model: 'old-model', models: [] } })) === 'deepseek-flash'
)
check(
  '旧默认 glm-4.6v-flash 迁移为空（不再作为默认模型）',
  mod.normalizeCodexSettings({ ...withProfile, tableOcr: { profileId: '', baseUrl: '', apiKey: '', model: 'glm-4.6v-flash', models: ['glm-4.6v-flash'] } }).tableOcr.model === ''
)
const toml = mod.buildCodexConfigToml(withProfile)
check('config.toml：自定义 provider「guncat」', toml.includes('model_provider = "guncat"') && toml.includes('[model_providers.guncat]'))
check('config.toml：原生 responses + requires_openai_auth', toml.includes('wire_api = "responses"') && toml.includes('requires_openai_auth = true'))
check('config.toml：模型 / 审批 / 沙箱 / 联网搜索', toml.includes('model = "deepseek-flash"') && toml.includes('approval_policy = "on-request"') && toml.includes('sandbox_mode = "workspace-write"') && toml.includes('web_search = "live"'))
const autoReviewToml = mod.buildCodexConfigToml(
  mod.normalizeCodexSettings({ ...withProfile, approvalPolicy: 'on-request', approvalReviewer: 'auto_review' })
)
check('config.toml：「帮我批准」写入 approvals_reviewer = "auto_review"', autoReviewToml.includes('approvals_reviewer = "auto_review"') && !toml.includes('approvals_reviewer'))
check(
  '审批模式映射：on-request + auto_review → auto-review；非 on-request 策略回退用户审批',
  mod.codexApprovalModeId('on-request', 'auto_review') === 'auto-review' &&
    mod.codexApprovalModeId('never', 'auto_review') === 'never' &&
    mod.normalizeCodexSettings({ ...withProfile, approvalPolicy: 'never', approvalReviewer: 'auto_review' }).approvalReviewer === 'user'
)
const advancedHtml = mod.renderSettings('advanced')
check(
  '设置·高级参数：审批策略字段渲染，审批模式含「帮我批准」= on-request + auto_review',
  advancedHtml.includes('审批策略') &&
    advancedHtml.includes('按需审批') &&
    mod.CODEX_APPROVAL_MODES.some(
      (o) => o.id === 'auto-review' && o.label === '帮我批准' && o.policy === 'on-request' && o.reviewer === 'auto_review'
    )
)
check('config.toml：模型目录指向 guncat-model-catalog.json', toml.includes('model_catalog_json = "guncat-model-catalog.json"'))
check(
  'config.toml：工作区可写沙箱允许联网',
  toml.includes('[sandbox_workspace_write]') && toml.includes('network_access = true')
)
const winToml = mod.buildCodexConfigToml(withProfile, { windowsSandbox: 'mxc' })
check(
  'config.toml：Windows 沙箱实现写入 [windows] sandbox（避免 workspace-write 被降级只读拦截全部命令）',
  winToml.includes('[windows]') && winToml.includes('sandbox = "mxc"') && !toml.includes('[windows]')
)
check(
  '审批/沙箱映射：从不审批 + 工作区可写 → 完全权限；只读保持只读；按需审批保持工作区可写',
  mod.codexEffectiveSandboxMode({ ...withProfile, approvalPolicy: 'never', sandboxMode: 'workspace-write' }) === 'danger-full-access' &&
    mod.codexEffectiveSandboxMode({ ...withProfile, approvalPolicy: 'never', sandboxMode: 'read-only' }) === 'read-only' &&
    mod.codexEffectiveSandboxMode({ ...withProfile, approvalPolicy: 'on-request', sandboxMode: 'workspace-write' }) === 'workspace-write'
)
const dfaPolicy = mod.codexSandboxPolicy({ ...withProfile, approvalPolicy: 'never', sandboxMode: 'workspace-write' }, 'C:/ws')
const wsPolicy = mod.codexSandboxPolicy({ ...withProfile, approvalPolicy: 'on-request', sandboxMode: 'workspace-write' }, 'C:/ws')
const roPolicy = mod.codexSandboxPolicy({ ...withProfile, approvalPolicy: 'on-request', sandboxMode: 'read-only' }, 'C:/ws')
check(
  '每轮沙箱策略：完全权限 / 工作区可写（工作区根 + 联网）/ 只读',
  dfaPolicy.type === 'dangerFullAccess' &&
    wsPolicy.type === 'workspaceWrite' &&
    Array.isArray(wsPolicy.writableRoots) &&
    wsPolicy.writableRoots[0] === 'C:/ws' &&
    wsPolicy.networkAccess === true &&
    roPolicy.type === 'readOnly'
)
const wsPolicyWithPy = mod.codexSandboxPolicy({ ...withProfile, approvalPolicy: 'on-request', sandboxMode: 'workspace-write' }, 'C:/ws', ['C:/py-runtime'])
check(
  '每轮沙箱策略：可追加额外可写根（沙箱 Python 运行时目录），并去重',
  Array.isArray(wsPolicyWithPy.writableRoots) &&
    wsPolicyWithPy.writableRoots.includes('C:/ws') &&
    wsPolicyWithPy.writableRoots.includes('C:/py-runtime') &&
    wsPolicyWithPy.writableRoots.length === 2
)
check(
  'AGENTS.md：内置终端优先 + run_python 仅限 Office Studio（个性化指令为空也写入）',
  mod.buildCodexAgentsMd(mod.normalizeCodexSettings({ ...withProfile, personalInstructions: '' })).includes('执行方式：终端优先') &&
    mod.buildCodexAgentsMd(withProfile).includes('仅用于 Office Studio') &&
    mod.buildCodexAgentsMd(withProfile).includes('unsupported call')
)
check('config.toml：不带 ChatGPT 账号登录相关字段', !toml.includes('chatgpt') && !toml.includes('login'))
check(
  'config.toml：不再关闭 Codex 原生插件（无 plugins = false / recommended_plugins = false / [features] 段）',
  !toml.includes('plugins = false') && !toml.includes('recommended_plugins = false') && !toml.includes('[features]')
)
const auth = JSON.parse(mod.buildCodexAuthJson(withProfile))
check('auth.json：OPENAI_API_KEY 写入当前方案 Key', auth.OPENAI_API_KEY === 'sk-x')
const catalog = JSON.parse(mod.buildCodexModelCatalog(withProfile))
check('模型目录：登记方案的全部模型', catalog.models.length === 2 && catalog.models[0].slug === 'deepseek-flash' && catalog.models[1].slug === 'deepseek-v4-pro')
check('模型目录：包含推理档位与默认档位', Array.isArray(catalog.models[0].supported_reasoning_levels) && catalog.models[0].supported_reasoning_levels.length > 0 && typeof catalog.models[0].default_reasoning_level === 'string')
check('模型目录：必填字段完整（shell_type / base_instructions / supports_parallel_tool_calls）', catalog.models[0].shell_type !== undefined && typeof catalog.models[0].base_instructions === 'string' && 'supports_parallel_tool_calls' in catalog.models[0])
check(
  '模型目录：恢复 Codex 原生能力（freeform apply_patch / 原生联网搜索 / 并行工具调用 / unified_exec / verbosity / 原图细节）',
  catalog.models[0].apply_patch_tool_type === 'freeform' &&
    catalog.models[0].supports_search_tool === true &&
    catalog.models[0].web_search_tool_type === 'text_and_image' &&
    catalog.models[0].supports_parallel_tool_calls === true &&
    catalog.models[0].shell_type === 'unified_exec' &&
    catalog.models[0].support_verbosity === true &&
    catalog.models[0].supports_image_detail_original === true &&
    catalog.models[0].default_reasoning_summary === 'auto'
)
check(
  '模型目录：恢复 Codex 原生完整 base_instructions + 实验工具 + 技能/插件说明开关',
  typeof catalog.models[0].base_instructions === 'string' &&
    catalog.models[0].base_instructions.length > 10000 &&
    catalog.models[0].base_instructions.includes('You are Codex') &&
    catalog.models[0].base_instructions.includes('apply_patch') &&
    Array.isArray(catalog.models[0].experimental_supported_tools) &&
    catalog.models[0].experimental_supported_tools.includes('clock') &&
    catalog.models[0].include_skills_usage_instructions === true &&
    catalog.models[0].include_plugin_usage_instructions === true &&
    catalog.models[0].include_apps_usage_instructions === true
)
check('个性化指令写入 AGENTS.md', mod.buildCodexAgentsMd(withProfile).includes('始终用简体中文回答。'))
check('模型推理档位：预设模型取预设声明', mod.codexModelReasoningLevels(profile, 'deepseek-flash').includes('high'))
check('模型推理档位：未知模型回退默认档位', mod.codexModelReasoningLevels({ ...profile, presetId: 'custom' }, 'x').join(',') === mod.CODEX_DEFAULT_REASONING_LEVELS.join(','))
check('交互模式强度映射：off → none', mod.codexEffortForInteractive('off') === 'none' && mod.codexEffortForInteractive('low') === 'low' && mod.codexEffortForInteractive('high') === 'high')
check('工作模式强度映射：保留 low/high/max/none', mod.codexEffortForWork('low') === 'low' && mod.codexEffortForWork('max') === 'max' && mod.codexEffortForWork('weird') === 'high')
check('配置无方案时仍生成合法最小配置（不会回落到官方账号）', mod.buildCodexConfigToml(mod.defaultCodexSettings()).includes('model_provider = "guncat"'))

// ===== 8. 交互模式九档 + Codex 适配提示词 =====
console.log('\n8. 交互模式九档与 Codex 适配提示词')
check('能力调度九档齐全', mod.InteractiveTiers.ALL.length === 9)
const litePrompt = mod.CodexInteractivePrompt.assemble('lite')
check('轻简档提示词非空且含界面语言契约', litePrompt.length > 20000 && litePrompt.includes('guncat-ui'))
check('提示词含引擎适配说明（旧工具名 → Codex 对应）', litePrompt.includes('引擎适配说明（Codex CLI）') && litePrompt.includes('guncat.run_python') && litePrompt.includes('web_search') && litePrompt.includes('apply_patch'))
check(
  '提示词强调终端优先、run_python 仅用于 Office Studio',
  litePrompt.includes('Office Studio 专用通道') && litePrompt.includes('这是默认执行方式') && litePrompt.includes('unsupported call')
)
check('提示词含真实数据纪律与职责', litePrompt.includes('# 真实数据纪律') && litePrompt.includes('交互模式职责'))
mod.InteractiveTierPrompts.set('expert', '# 专家档主体\n专业方法论内容。')
const expertPrompt = mod.CodexInteractivePrompt.assemble('expert')
check('专家档提示词载入档位主体', expertPrompt.includes('专家档主体') && expertPrompt.includes('专家 · 能力调度档位'))
check('非轻简档工具说明按档位追加能力', mod.CodexInteractivePrompt.toolsSection(mod.InteractiveTiers.byId('expert')).includes('update_plan'))
mod.InteractiveTierPrompts.set('expert', '')

console.log(`\n渲染验证：通过 ${passed} 项，失败 ${failed} 项`)
if (failed > 0) {
  console.log('失败项：')
  for (const f of failures) {
    console.log(`  - ${f}`)
  }
  process.exitCode = 1
}

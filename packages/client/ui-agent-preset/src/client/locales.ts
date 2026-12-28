/** Locale bundles for the agent-preset hero chip, header label, and management section. */

import { guideZh, type PresetGuideKey } from './guide-locales.ts'/** Locale keys these surfaces render. */
export type AgentPresetSettingsKey =
  | PresetGuideKey
  | 'builtInGroup'
  | 'customGroup'
  | 'seatHint'
  | 'composerSeatHint'
  | 'composerSeatLabel'
  | 'composerNoticeTitle'
  | 'composerNoticeBody'
  | 'headerHint'
  | 'nav'
  | 'sectionIntro'
  | 'setDefault'
  | 'view'
  | 'presetStandardName'
  | 'presetStandardDescription'
  | 'presetChatName'
  | 'presetChatDescription'
  | 'presetPtcName'
  | 'presetPtcDescription'
  | 'presetMinimalName'
  | 'presetMinimalDescription'
  | 'presetCordisName'
  | 'presetCordisDescription'
  | 'presetInteractiveName'
  | 'presetInteractiveDescription'
  | 'inUse'
  | 'noDescription'
  | 'brokenBadge'
  | 'switchRefused'
  | 'standardUnavailable'
  | 'close'
  | 'creatorDraft'
  | 'createPlugin'
  | 'createPluginDescription'
  | 'createPluginChecking'
  | 'createPluginUnavailable'
  | 'createPluginMissing'

/** Simplified Chinese copy. */
export const zh: Record<AgentPresetSettingsKey, string> = {
  ...guideZh,
  builtInGroup: '内置', customGroup: '自定义',
  sectionIntro: '选择 Agent 的工具和工作方式。日常任务用「工作模式-标准」，扩展 Guncat Work 的能力用「工作模式-创造」。',

  seatHint: '选择新任务使用的 Agent 预设',
  composerSeatHint: '选择继续本任务使用的 Agent 预设',
  composerSeatLabel: 'Agent 预设：{name}',
  composerNoticeTitle: '开始对话前可以切换模式',
  composerNoticeBody: '会话模式会影响工具调用、工作方式等，执行任务可选用「工作模式-标准」，聊天和日常搜索可用「聊天模式」。',
  headerHint: '本任务的 Agent 预设，在任务开始时确定',
  nav: 'Agent 预设',

  setDefault: '设为新任务默认',
  view: '查看配置',

  presetStandardName: '工作模式-标准',
  presetStandardDescription: '处理代码、文件和资料，适合大多数任务。Agent 会按需使用检索、编辑和终端等工具。',
  presetChatName: '聊天模式',
  presetChatDescription:
    '接近 DeepSeek 网页端的对话体验：按需联网搜索、阅读链接后作答。不读写文件，也不运行命令。',
  presetPtcName: '工作模式-PTC',
  presetPtcDescription: '包含工作模式-标准的所有能力，更适合批量调用工具，并对结果进行筛选、整理、去重、统计或汇总的任务。',
  presetMinimalName: '工作模式-极简',
  presetMinimalDescription: 'Agent 使用终端和图片读取工具，并支持上下文压缩，适合测试和对比其基础表现。',
  presetInteractiveName: '交互模式',
  presetInteractiveDescription: '用可交互的 OpenUI 界面呈现答案。包含工作模式-标准的全部工具；Agent 优先快速轻量地回答，按需使用联网搜索等工具。',
  presetCordisName: '工作模式-创造',
  presetCordisDescription: '用对话定制 Guncat Work：让 Agent 编写插件，添加新功能或界面；也能组合工具和提示词，创建自己的模式。',

  inUse: '新任务默认',

  noDescription: '暂无描述。',
  brokenBadge: '加载失败',

  switchRefused: '无法切换到「{name}」：{reason}',
  standardUnavailable: '工作模式-标准不可用，请恢复该模式或选择其他可用模式。',

  close: '关闭',

  creatorDraft: '让 Agent 帮我创建预设模式',
  createPlugin: '让 Agent 创建插件',
  createPluginDescription: '进入工作模式-创造，制作属于你的 Guncat Work 插件',
  createPluginChecking: '正在确认工作模式-创造是否可用',
  createPluginUnavailable: '暂时不可用，请重新打开菜单重试',
  createPluginMissing: '当前配置未提供工作模式-创造',

}

// The resolution itself is the shared fold in `dsh-agent-preset-registry/display`,
// re-exported here so every surface in this plugin reads one path; the
// Settings plugin list inlines the same fold over this plugin's dictionaries.
export { isBuiltInPreset, presetDisplayText } from '@deepseek-ai/dsh-agent-preset-registry/display'
export type { PresetDisplaySource, PresetDisplayText } from '@deepseek-ai/dsh-agent-preset-registry/types'


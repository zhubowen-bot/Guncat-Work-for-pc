// SSR 渲染验证入口（9.0 Codex 版）：把新界面组件用 react-dom/server 渲染成 HTML 字符串，
// 由 scripts/render-check.mjs 打包执行（不执行 useEffect，因此不依赖 window / IPC）。
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { GuncatUiBlock } from '@renderer/guncat-ui/GuncatUiBlock'
import { CodexSidebar } from '@renderer/components/CodexSidebar'
import { CodexThread, CodexItemCard, simplifyShellCommand } from '@renderer/components/CodexThread'
import { CodexComposer } from '@renderer/components/CodexComposer'
import { CodexSettings } from '@renderer/components/CodexSettings'
import { CodexApprovalCard } from '@renderer/components/CodexApprovalCard'
import { useStore } from '@renderer/store'
import {
  CODEX_DEFAULT_REASONING_LEVELS,
  CODEX_PROVIDER_PRESETS,
  CODEX_PRESET_CATEGORY_LABELS
} from '@core/model/CodexPresets'
import {
  CODEX_APPROVAL_MODES,
  CODEX_INTERACTIVE_EFFORTS,
  activeCodexProfile,
  codexApprovalModeId,
  buildCodexAgentsMd,
  buildCodexAuthJson,
  buildCodexConfigToml,
  buildCodexModelCatalog,
  codexEffectiveSandboxMode,
  codexEffortForInteractive,
  codexEffortForWork,
  codexModelReasoningLevels,
  codexSandboxPolicy,
  defaultCodexSettings,
  normalizeCodexSettings,
  tableOcrModel,
  tableOcrProfile
} from '@core/model/CodexProfile'
import { InteractiveTiers } from '@core/common/InteractiveTiers'
import { InteractiveTierPrompts } from '@core/common/InteractiveTierPrompts'
import { CodexInteractivePrompt } from '@core/codex/CodexInteractivePrompt'
import type {
  AgentMode,
  AppSettingsDto,
  CodexApprovalDto,
  CodexItemDto,
  CodexSettingsDto,
  ConversationDto,
  ConversationSummaryDto
} from '@ipc/contract'

const PROGRAM = [
  '$amount = 30',
  'root = Card([',
  '  CardHeader("季度销售复盘", "2024 Q3"),',
  '  TextContent("金额 " + $amount + " 万"),',
  '  MetricIndicatorInline("1,284", "同比", {direction: "up", value: 18.6}),',
  '  Slider("amount", "discrete", 0, 200, 5, [30], "金额", $amount),',
  '  BarChart(["1月","2月","3月"], [Series("本季", [120, 132, 101]), Series("上季", [90, 110, 95])], "grouped", "月份", "万元", 200),',
  '  Summary("本季营收 1,284 万，同比增长 18.6%。")',
  '])'
].join('\n')

const SAMPLE_CODEX: CodexSettingsDto = {
  profiles: [
    {
      id: 'p-deepseek',
      name: 'DeepSeek',
      presetId: 'preset-deepseek',
      baseUrl: 'https://api.deepseek.com',
      apiKey: 'sk-demo',
      models: ['deepseek-flash', 'deepseek-v4-pro'],
      model: 'deepseek-flash'
    },
    {
      id: 'p-openrouter',
      name: 'OpenRouter',
      presetId: 'custom',
      baseUrl: 'https://openrouter.ai/api/v1',
      apiKey: 'sk-or',
      models: ['openai/gpt-5'],
      model: 'openai/gpt-5'
    }
  ],
  activeProfileId: 'p-deepseek',
  reasoningEffort: 'high',
  approvalPolicy: 'on-request',
  approvalReviewer: 'user',
  sandboxMode: 'workspace-write',
  webSearchMode: 'live',
  workEffort: 'high',
  interactiveEffort: 'low',
  interactiveTier: 'expert',
  tableOcr: {
    profileId: '',
    baseUrl: '',
    apiKey: '',
    model: '',
    models: []
  },
  personalInstructions: ''
}

const SAMPLE_SETTINGS: AppSettingsDto = {
  apiConfig: null,
  apiProfiles: [],
  currentApiProfileId: '',
  multimodalConfig: {
    baseUrl: '',
    apiKey: '',
    model: '',
    preparseEnabled: false
  },
  flags: {},
  prefs: {},
  aigcMarkEnabled: false,
  credentialState: { available: true, undecryptable: [] },
  codex: SAMPLE_CODEX
}

const WORK_ITEMS: CodexItemDto[] = [
  { id: 'i0', type: 'reasoning', summary: ['先确认口径，再跑分析脚本。'], content: [], status: 'completed' },
  { id: 'i1', type: 'agentMessage', text: '我先看下工作区里的数据文件。', status: 'completed' },
  {
    id: 'i2',
    type: 'commandExecution',
    command: 'python analyze.py data/sales.csv',
    cwd: 'C:/workspace',
    status: 'completed',
    exitCode: 0,
    durationMs: 1240,
    output: 'rows=120 total=1284'
  },
  {
    id: 'i3',
    type: 'fileChange',
    status: 'completed',
    changes: [{ path: 'report/summary.md', diff: '+# 季度复盘\n-旧行\n+新行' }]
  },
  {
    id: 'i4',
    type: 'mcpToolCall',
    server: 'guncat',
    tool: 'run_python',
    status: 'completed',
    arguments: '{"code":"print(1)"}',
    result: '1'
  },
  { id: 'i5', type: 'webSearch', query: '2024 Q3 行业报告', status: 'completed' },
  { id: 'i6', type: 'reasoning', summary: [], content: ['数据已核对，给出最终结论。'], status: 'completed' },
  {
    id: 'i7',
    type: 'agentMessage',
    text: '分析完成：本季营收 1,284 万，同比增长 18.6%。',
    status: 'completed'
  }
]

function sampleConversation(mode: AgentMode, content: string): ConversationDto {
  return {
    id: 'c1',
    title: mode === 'interactive' ? '做一个季度销售复盘面板' : '整理季度销售数据',
    agentId: mode,
    mode,
    createdAt: 1700000000000,
    updatedAt: 1700000001000,
    messages: [
      {
        id: 'm1',
        role: 'user',
        content: '帮我做一份季度销售复盘',
        displayContent: '帮我做一份季度销售复盘',
        reasoning: '',
        attachments: [],
        toolCalls: [],
        timestamp: 1700000000000,
        tokenSpeed: -1,
        cacheHitRate: -1
      },
      {
        id: 'm2',
        role: 'assistant',
        content,
        displayContent: content,
        reasoning: '先确认口径，再跑分析脚本。',
        attachments: [],
        toolCalls: [],
        timestamp: 1700000001000,
        tokenSpeed: -1,
        cacheHitRate: -1,
        codexItems: mode === 'work' ? WORK_ITEMS : []
      }
    ]
  }
}

function setUiState(state: Record<string, unknown>): void {
  useStore.setState(state as never)
}

export function renderUiProgram(): string {
  return renderToStaticMarkup(
    createElement(GuncatUiBlock, { content: PROGRAM, interactive: true, onSend: () => {} })
  )
}

export function renderUiProgramLocked(): string {
  return renderToStaticMarkup(
    createElement(GuncatUiBlock, { content: PROGRAM, interactive: false, onSend: () => {} })
  )
}

export function renderSidebar(): string {
  const summaries: ConversationSummaryDto[] = [
    {
      id: 'c1',
      title: '整理季度销售数据',
      agentId: 'work',
      mode: 'work',
      updatedAt: 1700000001000,
      messageCount: 2,
      lastPreview: '本季营收 1,284 万'
    },
    {
      id: 'c2',
      title: '做一个季度销售复盘面板',
      agentId: 'interactive',
      mode: 'interactive',
      updatedAt: 1700000002000,
      messageCount: 2,
      lastPreview: '季度销售复盘'
    }
  ]
  setUiState({ summaries, activeId: 'c1', mode: 'work', settingsOpen: false })
  return renderToStaticMarkup(createElement(CodexSidebar))
}

export function renderThread(mode: AgentMode, running = false): string {
  const content =
    mode === 'interactive'
      ? '```guncat-ui\n' + PROGRAM + '\n```\n'
      : '分析完成：本季营收 1,284 万，同比增长 18.6%。'
  setUiState({
    activeId: 'c1',
    active: sampleConversation(mode, content),
    mode,
    running,
    approvals: [],
    pendingDraft: null,
    pendingImages: [],
    settings: SAMPLE_SETTINGS,
    scrollFreezeUntil: 0
  })
  return renderToStaticMarkup(createElement(CodexThread))
}

export function renderItem(item: CodexItemDto): string {
  return renderToStaticMarkup(createElement(CodexItemCard, { item }))
}

export function renderApproval(kind: CodexApprovalDto['kind']): string {
  const approval: CodexApprovalDto =
    kind === 'command'
      ? {
          requestId: 'req-1',
          conversationId: 'c1',
          kind: 'command',
          title: '允许执行命令？',
          detail: 'python analyze.py',
          command: 'python analyze.py data/sales.csv',
          cwd: 'C:/workspace',
          reason: '需要读取工作区数据'
        }
      : kind === 'question'
        ? {
            requestId: 'req-2',
            conversationId: 'c1',
            kind: 'question',
            title: 'Codex 需要你的确认',
            detail: '选择输出格式',
            questions: [
              { id: 'q1', header: '格式', question: '输出哪种格式？', options: ['Markdown', 'Word'] }
            ]
          }
        : {
            requestId: 'req-3',
            conversationId: 'c1',
            kind: 'fileChange',
            title: '允许修改文件？',
            detail: '需要写入 report/summary.md',
            reason: '写入报告文件'
          }
  setUiState({ approvals: [approval] })
  return renderToStaticMarkup(createElement(CodexApprovalCard, { approval }))
}

export function renderComposer(
  mode: AgentMode,
  running = false,
  withSettings = true,
  openMenu?: string
): string {
  setUiState({
    mode,
    running,
    settings: withSettings ? SAMPLE_SETTINGS : { ...SAMPLE_SETTINGS, codex: { ...SAMPLE_CODEX, profiles: [] } },
    pendingImages: [],
    pendingDraft: null,
    settingsOpen: false
  })
  return renderToStaticMarkup(createElement(CodexComposer, { initialMenu: openMenu as never }))
}

export function renderSettings(
  initialTab?: string,
  initialAboutSub?: string,
  initialExpandedProfileId?: string
): string {
  setUiState({ settings: SAMPLE_SETTINGS, settingsOpen: true, codexStatus: null, themeMode: 'system' })
  return renderToStaticMarkup(
    createElement(CodexSettings, {
      initialTab: initialTab as never,
      initialAboutSub: initialAboutSub as never,
      initialExpandedProfileId
    })
  )
}

// ===== 纯逻辑导出（供断言） =====

export {
  CODEX_APPROVAL_MODES,
  CODEX_DEFAULT_REASONING_LEVELS,
  CODEX_INTERACTIVE_EFFORTS,
  codexApprovalModeId,
  CODEX_PRESET_CATEGORY_LABELS,
  CODEX_PROVIDER_PRESETS,
  CodexInteractivePrompt,
  InteractiveTierPrompts,
  InteractiveTiers,
  activeCodexProfile,
  buildCodexAgentsMd,
  buildCodexAuthJson,
  buildCodexConfigToml,
  buildCodexModelCatalog,
  codexEffectiveSandboxMode,
  codexEffortForInteractive,
  codexEffortForWork,
  codexModelReasoningLevels,
  codexSandboxPolicy,
  defaultCodexSettings,
  normalizeCodexSettings,
  tableOcrModel,
  tableOcrProfile,
  simplifyShellCommand
}

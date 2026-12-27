// Codex 风格对话流：用户气泡、助手最终答复、推理折叠与工具时间线（无卡片边框、无图标底框）。
// 工具时间线参考桌面端 Codex：顶部一行汇总「已编辑 N 个文件 已运行 M 条命令」（可折叠），
// 下面是左侧细竖线 + 小图标 + 灰色文字的列表；点击某一行才展开详情块（diff / 输出）。
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { CodexItemDto, MessageDto } from '@ipc/contract'
import { GuncatUiParts } from '@core/common/GuncatUiParts'
import { GuncatUiTrailer } from '@core/common/GuncatUiRuntime'
import { Markdown } from './Markdown'
import { GuncatUiBlock } from '../guncat-ui/GuncatUiBlock'
import { CodexApprovalCard } from './CodexApprovalCard'
import { stampReplyForCopy } from './AigcBadge'
import { APP_ICON_SRC } from './AgentGlyph'
import { useStore, modeHint } from '../store'
import {
  IconCheck,
  IconChevronDown,
  IconCode,
  IconCopy,
  IconEdit,
  IconGlobe,
  IconList,
  IconSearch,
  IconWarning
} from '../icons'

const HIDDEN_ITEM_TYPES = new Set(['reasoning', 'agentMessage', 'userMessage', 'functionCallOutput', 'hookPrompt'])

function firstLine(text: string | undefined, max = 120): string {
  const line = (text ?? '').split(/\r?\n/)[0].trim()
  return line.length > max ? line.slice(0, max) + '…' : line
}

/** 命令展示形态：去掉 Codex 包在命令外面的 shell 可执行文件长路径，只留实际命令（带 Shell 简写标签） */
export interface ShellCommandView {
  label: string
  text: string
}

function stripWrappingQuotes(text: string): string {
  const t = text.trim()
  if (t.length >= 2 && ((t.startsWith("'") && t.endsWith("'")) || (t.startsWith('"') && t.endsWith('"')))) {
    // Codex 对 PowerShell 命令用单引号包裹时，内部单引号会双写（''）
    return t.slice(1, -1).replace(/''/g, "'")
  }
  return t
}

export function simplifyShellCommand(command: string | undefined): ShellCommandView {
  const raw = (command ?? '').trim()
  if (raw === '') {
    return { label: '', text: '' }
  }
  let executable = ''
  let rest = ''
  if (raw.startsWith('"')) {
    const end = raw.indexOf('"', 1)
    if (end > 0) {
      executable = raw.slice(1, end)
      rest = raw.slice(end + 1).trim()
    } else {
      executable = raw
    }
  } else {
    const sp = raw.search(/\s/)
    if (sp < 0) {
      executable = raw
    } else {
      executable = raw.slice(0, sp)
      rest = raw.slice(sp + 1).trim()
    }
  }
  const base = (executable.split(/[\\/]/).pop() ?? executable).toLowerCase()
  const extractAfter = (re: RegExp): string => {
    const m = rest.match(re)
    if (m === null) {
      return ''
    }
    return stripWrappingQuotes(rest.slice((m.index ?? 0) + m[0].length).trim())
  }
  if (base === 'powershell.exe' || base === 'powershell' || base === 'pwsh.exe' || base === 'pwsh') {
    const label = base.startsWith('pwsh') ? 'pwsh' : 'PowerShell'
    const inner = extractAfter(/(?:^|\s)-(?:command|c)(?:\s+|$)/i)
    return { label, text: inner !== '' ? inner : raw }
  }
  if (base === 'cmd.exe' || base === 'cmd') {
    const inner = extractAfter(/(?:^|\s)\/c(?:\s+|$)/i)
    return { label: 'cmd', text: inner !== '' ? inner : raw }
  }
  if (base === 'bash.exe' || base === 'bash' || base === 'sh.exe' || base === 'sh' || base === 'zsh') {
    const inner = extractAfter(/(?:^|\s)-(?:lc|c)(?:\s+|$)/i)
    if (inner !== '') {
      return { label: 'bash', text: inner }
    }
  }
  return { label: '', text: raw }
}

function diffStats(diff: string | undefined): { add: number; del: number } {
  let add = 0
  let del = 0
  for (const line of (diff ?? '').split(/\r?\n/)) {
    if (line.startsWith('+') && !line.startsWith('+++')) {
      add++
    } else if (line.startsWith('-') && !line.startsWith('---')) {
      del++
    }
  }
  return { add, del }
}

function DiffBlock({ diff }: { diff: string }) {
  if (diff.trim() === '') {
    return null
  }
  const lines = diff.split(/\r?\n/)
  return (
    <pre className="cx-diff">
      {lines.map((line, i) => {
        const kind =
          line.startsWith('+') && !line.startsWith('+++')
            ? 'add'
            : line.startsWith('-') && !line.startsWith('---')
              ? 'del'
              : 'ctx'
        return (
          <div key={i} className="cx-diff__line" data-kind={kind}>
            {line}
          </div>
        )
      })}
    </pre>
  )
}

function durationText(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || ms < 0) {
    return ''
  }
  if (ms < 1000) {
    return `${ms}ms`
  }
  const seconds = ms / 1000
  return seconds >= 10 ? `${Math.round(seconds)}s` : `${seconds.toFixed(1)}s`
}

interface TimelineRowProps {
  icon: ReactNode
  text: ReactNode
  note?: string
  status?: string
  expandable: boolean
  children?: ReactNode
}

function TimelineRow({ icon, text, note, status, expandable, children }: TimelineRowProps) {
  const [open, setOpen] = useState(false)
  const head = (
    <>
      <span className="cx-tl-row__icon">{icon}</span>
      <span className="cx-tl-row__text">{text}</span>
      {note !== undefined && note !== '' ? <span className="cx-tl-row__note">{note}</span> : null}
      {expandable ? (
        <span className="cx-tl-row__chevron" data-open={open}>
          <IconChevronDown size={13} />
        </span>
      ) : null}
    </>
  )
  return (
    <div className="cx-tl-row" data-status={status}>
      {expandable ? (
        <button type="button" className="cx-tl-row__head" onClick={() => setOpen((v) => !v)}>
          {head}
        </button>
      ) : (
        <div className="cx-tl-row__head">{head}</div>
      )}
      {expandable && open ? <div className="cx-tl-row__body">{children}</div> : null}
    </div>
  )
}

/** 单条时间线（命令 / 文件改动 / 工具调用 / 联网搜索 / 其它） */
export function CodexItemCard({ item }: { item: CodexItemDto }) {
  if (HIDDEN_ITEM_TYPES.has(item.type)) {
    return null
  }

  if (item.type === 'error') {
    return (
      <div className="cx-error-line">
        <IconWarning size={14} />
        <span>出错：{item.text ?? ''}</span>
      </div>
    )
  }

  if (item.type === 'plan') {
    return (
      <div className="cx-plan">
        <div className="cx-plan__label">
          <IconList size={13} />
          计划
        </div>
        {item.text !== undefined && item.text !== '' ? <Markdown text={item.text} /> : null}
      </div>
    )
  }

  if (item.type === 'fileChange') {
    const changes = item.changes ?? []
    if (changes.length === 0) {
      return (
        <TimelineRow
          icon={<IconEdit size={14} />}
          text={item.status === 'failed' ? '修改失败' : item.status === 'inProgress' ? '正在修改文件' : '已编辑文件'}
          status={item.status}
          expandable={false}
        />
      )
    }
    return (
      <>
        {changes.map((c, i) => {
          const stats = diffStats(c.diff)
          const statText = stats.add > 0 || stats.del > 0 ? `+${stats.add} -${stats.del}` : ''
          const verb =
            item.status === 'failed'
              ? '修改失败'
              : item.status === 'inProgress'
                ? '正在编辑'
                : item.status === 'declined'
                  ? '已取消编辑'
                  : '已编辑'
          return (
            <TimelineRow
              key={`${c.path}-${i}`}
              icon={<IconEdit size={14} />}
              status={item.status}
              expandable={(c.diff ?? '').trim() !== ''}
              text={
                <>
                  {verb} <span className="cx-tl-row__file">{c.path || '（无路径）'}</span>
                  {statText !== '' ? <span className="cx-tl-row__diff">{statText}</span> : null}
                </>
              }
            >
              <DiffBlock diff={c.diff ?? ''} />
            </TimelineRow>
          )
        })}
      </>
    )
  }

  if (item.type === 'commandExecution') {
    const view = simplifyShellCommand(item.command)
    const cmd = firstLine(view.text)
    const failed = item.status === 'failed' || (item.exitCode !== null && item.exitCode !== undefined && item.exitCode !== 0)
    const dur = durationText(item.durationMs)
    const verb =
      item.status === 'inProgress'
        ? '正在运行'
        : item.status === 'declined'
          ? '已取消'
          : failed
            ? '命令执行失败'
            : dur !== ''
              ? `已在 ${dur} 内运行`
              : '已运行'
    const exitNote =
      failed && item.exitCode !== null && item.exitCode !== undefined ? `退出码 ${item.exitCode}` : ''
    const hasDetails = view.text !== '' || (item.output ?? '') !== ''
    const labelPart = view.label !== '' ? view.label + ' · ' : ''
    return (
      <TimelineRow
        icon={<IconCode size={14} />}
        status={item.status}
        note={exitNote}
        expandable={hasDetails}
        text={`${verb} ${labelPart}${cmd}`}
      >
        {view.text !== '' ? <pre className="cx-tl-pre">{view.text}</pre> : null}
        {item.cwd !== undefined && item.cwd !== '' ? <div className="cx-tl-meta">工作目录：{item.cwd}</div> : null}
        {item.output !== undefined && item.output !== '' ? (
          <pre className="cx-tl-output">{item.output.length > 20000 ? item.output.slice(-20000) : item.output}</pre>
        ) : null}
        <div className="cx-tl-meta">
          {item.exitCode !== null && item.exitCode !== undefined ? `退出码 ${item.exitCode}` : ''}
          {dur !== '' ? ` · 用时 ${dur}` : ''}
        </div>
      </TimelineRow>
    )
  }

  if (item.type === 'mcpToolCall' || item.type === 'dynamicToolCall') {
    const name = (item.server !== undefined && item.server !== '' ? item.server + ' · ' : '') + (item.tool ?? '工具')
    const verb =
      item.status === 'inProgress'
        ? '正在调用'
        : item.status === 'declined'
          ? '已取消'
          : item.status === 'failed'
            ? '调用失败'
            : '已调用'
    const hasDetails =
      (item.arguments ?? '') !== '' ||
      (item.output ?? '') !== '' ||
      (item.result ?? '') !== '' ||
      (item.error ?? '') !== ''
    return (
      <TimelineRow
        icon={<IconList size={14} />}
        status={item.status}
        expandable={hasDetails}
        text={`${verb} ${name}`}
      >
        {item.arguments !== undefined && item.arguments !== '' ? (
          <pre className="cx-tl-pre">{item.arguments.slice(0, 8000)}</pre>
        ) : null}
        {item.output !== undefined && item.output !== '' ? (
          <pre className="cx-tl-output">{item.output.slice(-8000)}</pre>
        ) : null}
        {item.result !== undefined && item.result !== '' ? (
          <pre className="cx-tl-output">{item.result.slice(0, 20000)}</pre>
        ) : null}
        {item.error !== undefined && item.error !== '' ? (
          <pre className="cx-tl-output cx-tl-output--err">{item.error.slice(0, 4000)}</pre>
        ) : null}
      </TimelineRow>
    )
  }

  if (item.type === 'webSearch') {
    const verb = item.status === 'inProgress' ? '正在搜索' : '已搜索'
    return (
      <TimelineRow
        icon={<IconGlobe size={14} />}
        status={item.status}
        expandable={false}
        text={`${verb} ${item.query ?? ''}`}
      />
    )
  }

  // 其他类型（contextCompaction / imageGeneration / subAgentActivity …）：折叠展示简述
  return (
    <TimelineRow
      icon={<IconSearch size={14} />}
      status={item.status}
      expandable={(item.text ?? '') !== ''}
      text={item.type}
    >
      <pre className="cx-tl-pre">{item.text ?? ''}</pre>
    </TimelineRow>
  )
}

/** 一组时间线条目：顶行汇总 + 左侧竖线列表（可整块折叠） */
export function CodexTimeline({ items }: { items: CodexItemDto[] }) {
  const [open, setOpen] = useState(true)
  const filePaths = new Set<string>()
  let fileItems = 0
  let runItems = 0
  for (const it of items) {
    if (it.type === 'fileChange') {
      fileItems++
      for (const c of it.changes ?? []) {
        if (c.path !== '') {
          filePaths.add(c.path)
        }
      }
    } else if (
      it.type === 'commandExecution' ||
      it.type === 'mcpToolCall' ||
      it.type === 'dynamicToolCall' ||
      it.type === 'webSearch'
    ) {
      runItems++
    }
  }
  const fileCount = filePaths.size > 0 ? filePaths.size : fileItems
  const parts: string[] = []
  if (fileCount > 0) {
    parts.push(`已编辑 ${fileCount} 个文件`)
  }
  if (runItems > 0) {
    parts.push(`已运行 ${runItems} 条命令`)
  }
  const summary = parts.length > 0 ? parts.join(' ') : '执行详情'
  return (
    <div className="cx-timeline">
      <button
        type="button"
        className="cx-timeline__summary"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {fileCount > 0 ? <IconEdit size={14} /> : <IconCode size={14} />}
        <span>{summary}</span>
        <span className="cx-timeline__chevron" data-open={open}>
          <IconChevronDown size={13} />
        </span>
      </button>
      {open ? (
        <div className="cx-timeline__list">
          {items.map((it) => (
            <CodexItemCard key={it.id} item={it} />
          ))}
        </div>
      ) : null}
    </div>
  )
}

function reasoningTextOf(item: CodexItemDto): string {
  const summary = (item.summary ?? [])
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s !== '')
  if (summary.length > 0) {
    return summary.join('\n\n')
  }
  return (item.content ?? [])
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter((s) => s !== '')
    .join('\n\n')
}

/** 单个思考分段：流式时自动展开，完成后自动收起；可手动折叠 */
function ReasoningBlock({ item, streaming }: { item: CodexItemDto; streaming: boolean }) {
  const text = reasoningTextOf(item)
  const [open, setOpen] = useState(streaming)
  const wasStreaming = useRef(streaming)
  useEffect(() => {
    if (streaming) {
      setOpen(true)
    } else if (wasStreaming.current) {
      setOpen(false)
    }
    wasStreaming.current = streaming
  }, [streaming])
  if (text === '') {
    return null
  }
  return (
    <details
      className="cx-reasoning"
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary>
        <span className="cx-reasoning__dot" data-streaming={streaming} />
        思考过程
      </summary>
      <div className="cx-reasoning__body">{text}</div>
    </details>
  )
}

function activityLabelOf(runningItem: CodexItemDto | undefined): string {
  if (runningItem === undefined) {
    return '正在思考…'
  }
  switch (runningItem.type) {
    case 'commandExecution':
      return '正在运行命令…'
    case 'mcpToolCall':
    case 'dynamicToolCall':
      return '正在调用工具…'
    case 'webSearch':
      return '正在联网搜索…'
    case 'fileChange':
      return '正在修改文件…'
    case 'plan':
      return '正在整理计划…'
    case 'agentMessage':
      return '正在输出…'
    case 'reasoning':
      return '正在思考…'
    default:
      return '正在处理…'
  }
}

/** 最终答复块：Markdown + guncat-ui 界面块（交互模式）+ 复制按钮 */
function FinalAnswer({
  body,
  streaming,
  isLast,
  aigcEnabled,
  onSend,
  onStateChange
}: {
  body: string
  streaming: boolean
  isLast: boolean
  aigcEnabled: boolean
  onSend: (value: string) => void
  onStateChange: (stateJson: string) => void
}) {
  const [copied, setCopied] = useState(false)
  const parts = useMemo(() => GuncatUiParts.build(body, true), [body])
  const hasUi = parts.segments.some((s) => s.type === 'ui')
  const text = hasUi ? parts.textOnly : body
  return (
    <div className="cx-final">
      {text.trim() !== '' ? (
        <div className="cx-md">
          <Markdown text={text} />
        </div>
      ) : null}
      {hasUi ? (
        <GuncatUiBlock
          content={body}
          interactive={isLast && !streaming}
          streaming={streaming}
          onSend={onSend}
          onStateChange={onStateChange}
        />
      ) : null}
      {!streaming && body.trim() !== '' ? (
        <div className="cx-msg__actions">
          <button
            type="button"
            className="cx-iconbtn"
            title="复制回答"
            onClick={() => {
              // AIGC 开关打开时复制纯文本末尾追加「AI生成」（关闭时原文复制）
              void navigator.clipboard.writeText(stampReplyForCopy(body, false, aigcEnabled))
              setCopied(true)
              window.setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? <IconCheck size={13} /> : <IconCopy size={13} />}
            {copied ? '已复制' : '复制'}
          </button>
          {aigcEnabled ? <span className="cx-aigc">AI生成</span> : null}
        </div>
      ) : null}
    </div>
  )
}

/** 对话流里不单列的类型 */
const NON_DISPLAY_ITEM_TYPES = new Set(['userMessage', 'functionCallOutput', 'hookPrompt'])

function AssistantMessageView({
  message,
  mode,
  isLast,
  streaming
}: {
  message: MessageDto
  mode: string
  isLast: boolean
  streaming: boolean
}) {
  const send = useStore((s) => s.send)
  const patchMessageContent = useStore((s) => s.patchMessageContent)
  const freezeAutoScroll = useStore((s) => s.freezeAutoScroll)
  const aigcEnabled = useStore((s) => s.settings?.aigcMarkEnabled === true)

  const items = (message.codexItems ?? []).filter((it) => !NON_DISPLAY_ITEM_TYPES.has(it.type))
  const agentItems = items.filter((it) => it.type === 'agentMessage')
  const finalAgentId = agentItems.length > 0 ? agentItems[agentItems.length - 1].id : ''
  const storedBody = message.displayContent !== '' ? message.displayContent : message.content

  // 正在运行时的状态条：Codex 不一定回思考正文，但至少明确告诉用户「还在思考 / 正在做什么」
  const runningItem = [...items].reverse().find((it) => it.status === 'inProgress')
  const activityLabel = activityLabelOf(runningItem)
  const lastReasoning = [...items].reverse().find((it) => it.type === 'reasoning')
  const reasoningSource = lastReasoning !== undefined ? reasoningTextOf(lastReasoning) : message.reasoning
  const reasoningSnippet =
    reasoningSource
      .trim()
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '')
      .pop() ?? ''

  const renderFinal = (body: string, key: string): ReactNode => (
    <div key={key} className="cx-final-slot">
      <FinalAnswer
        body={body}
        streaming={streaming}
        isLast={isLast}
        aigcEnabled={aigcEnabled}
        onSend={(value) => void send(value)}
        onStateChange={(stateJson) => {
          freezeAutoScroll(600)
          void patchMessageContent(message.id, GuncatUiTrailer.append(body, stateJson))
        }}
      />
    </div>
  )

  // 按时间顺序把条目排成：思考分段 / 中途回复 / 工具时间线 / 计划 / 错误 / 最终回复
  const content: ReactNode[] = []
  if (items.length === 0) {
    // 旧消息（没有 codexItems）：沿用 message.reasoning + message.content
    if (message.reasoning.trim() !== '') {
      content.push(
        <details key="legacy-reasoning" className="cx-reasoning">
          <summary>
            <span className="cx-reasoning__dot" data-streaming={false} />
            思考过程
          </summary>
          <div className="cx-reasoning__body">{message.reasoning}</div>
        </details>
      )
    }
    if (streaming || storedBody.trim() !== '') {
      content.push(renderFinal(storedBody, 'legacy-final'))
    }
  } else {
    const blocks: ReactNode[] = []
    let toolBuffer: CodexItemDto[] = []
    const flushTools = (): void => {
      if (toolBuffer.length === 0) {
        return
      }
      blocks.push(<CodexTimeline key={`tl-${toolBuffer[0].id}`} items={toolBuffer} />)
      toolBuffer = []
    }
    let renderedFinal = false
    for (const it of items) {
      const isFinalAgent = it.type === 'agentMessage' && it.id === finalAgentId
      const isTextBlock = it.type === 'reasoning' || it.type === 'agentMessage' || it.type === 'plan' || it.type === 'error'
      if (!isTextBlock) {
        toolBuffer.push(it)
        continue
      }
      flushTools()
      if (it.type === 'reasoning') {
        blocks.push(<ReasoningBlock key={it.id} item={it} streaming={streaming && it.status === 'inProgress'} />)
      } else if (it.type === 'agentMessage') {
        if (isFinalAgent) {
          // 最终回复：流式期间用条目文本（实时）；完成后用 message.content（包含交互界面回写的状态尾标记）
          const body = it.status === 'inProgress' ? (it.text ?? '') : storedBody !== '' ? storedBody : (it.text ?? '')
          blocks.push(renderFinal(body, it.id))
          renderedFinal = true
        } else {
          const text = it.text ?? ''
          if (text.trim() !== '') {
            blocks.push(
              <div key={it.id} className="cx-md cx-md--commentary">
                <Markdown text={text} />
              </div>
            )
          }
        }
      } else {
        blocks.push(<CodexItemCard key={it.id} item={it} />)
      }
    }
    flushTools()
    content.push(...blocks)
    if (!renderedFinal && storedBody.trim() !== '') {
      content.push(renderFinal(storedBody, 'fallback-final'))
    }
  }

  return (
    <div className="cx-msg cx-msg--assistant">
      {content}
      {streaming ? (
        <div className="cx-activity" role="status" aria-live="polite">
          <span className="cx-activity__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span className="cx-activity__label">{activityLabel}</span>
          {reasoningSnippet !== '' ? (
            <span className="cx-activity__snippet" title={reasoningSnippet}>
              {reasoningSnippet}
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

export function CodexThread() {
  const active = useStore((s) => s.active)
  const activeId = useStore((s) => s.activeId)
  const mode = useStore((s) => s.mode)
  const running = useStore((s) => s.running)
  const approvals = useStore((s) => s.approvals)
  const fillDraft = useStore((s) => s.fillDraft)
  const scrollRef = useRef<HTMLDivElement>(null)

  const messages = active?.messages ?? []
  const lastAssistantId = (() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === 'assistant') {
        return messages[i].id
      }
    }
    return ''
  })()

  const lastMessage = messages[messages.length - 1]
  // 流式期间 content 可能不变（思考/中途回复/Tool 输出都在 codexItems 里），把条目的文本增量也算进滚动信号
  const lastLength =
    (lastMessage?.content.length ?? 0) +
    (lastMessage?.codexItems ?? []).reduce(
      (n, it) =>
        n +
        (it.text?.length ?? 0) +
        (it.output?.length ?? 0) +
        (it.summary ?? []).join('').length +
        (it.content ?? []).join('').length,
      0
    )
  const lastItemsLen = lastMessage?.codexItems?.length ?? 0

  useEffect(() => {
    const el = scrollRef.current
    if (el === null) {
      return
    }
    if (Date.now() < useStore.getState().scrollFreezeUntil) {
      return
    }
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 200
    if (nearBottom || lastLength === 0) {
      el.scrollTop = el.scrollHeight
    }
  }, [messages.length, lastLength, lastItemsLen, approvals.length])

  useEffect(() => {
    const el = scrollRef.current
    if (el === null) {
      return
    }
    el.scrollTop = el.scrollHeight
    const timer = window.setTimeout(() => {
      if (scrollRef.current !== null) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight
      }
    }, 100)
    return () => window.clearTimeout(timer)
  }, [activeId])

  const suggestions =
    mode === 'interactive'
      ? [
          '把这份工作区的数据做成一个可交互的数据面板',
          '给一份方案对比：三种预算档位的采购建议',
          '做一个本周项目进度的可视化复盘卡片'
        ]
      : [
          '整理工作区里的文件，并给我一份结构说明',
          '写一个 Python 脚本处理工作区里的数据并导出结果',
          '用 Office Studio 生成一份 Word 报告（docx 技能）'
        ]

  return (
    <div className="cx-thread" ref={scrollRef}>
      <div className="cx-thread__inner">
        {messages.length === 0 ? (
          <div className="cx-empty">
            <img className="cx-empty__logo" src={APP_ICON_SRC} alt="" />
            <h1>有什么可以帮你？</h1>
            <p>{modeHint(mode)}</p>
            <div className="cx-empty__suggestions">
              {suggestions.map((text) => (
                <button
                  key={text}
                  type="button"
                  className="cx-suggestion"
                  onClick={() => fillDraft(text)}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message) => {
            if (message.role === 'user') {
              return (
                <div key={message.id} className="cx-msg cx-msg--user">
                  <div className="cx-bubble-user">{message.displayContent !== '' ? message.displayContent : message.content}</div>
                </div>
              )
            }
            const isLast = message.id === lastAssistantId
            return (
              <AssistantMessageView
                key={message.id}
                message={message}
                mode={mode}
                isLast={isLast}
                streaming={running && isLast}
              />
            )
          })
        )}

        {approvals
          .filter((a) => a.conversationId === '' || a.conversationId === activeId)
          .map((approval) => (
            <CodexApprovalCard key={approval.requestId} approval={approval} />
          ))}
      </div>
    </div>
  )
}

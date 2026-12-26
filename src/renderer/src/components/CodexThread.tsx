// Codex 风格对话流：用户气泡、助手最终答复、推理折叠、命令/文件改动/工具/联网/计划时间线卡片与审批卡片。
import { useEffect, useMemo, useRef, useState } from 'react'
import type { CodexItemDto, MessageDto } from '@ipc/contract'
import { GuncatUiParts } from '@core/common/GuncatUiParts'
import { GuncatUiTrailer } from '@core/common/GuncatUiRuntime'
import { Markdown } from './Markdown'
import { GuncatUiBlock } from '../guncat-ui/GuncatUiBlock'
import { CodexApprovalCard } from './CodexApprovalCard'
import { APP_ICON_SRC } from './AgentGlyph'
import { useStore, modeHint } from '../store'
import {
  IconCheck,
  IconChevronDown,
  IconCode,
  IconCopy,
  IconFile,
  IconGlobe,
  IconList,
  IconSearch,
  IconWarning
} from '../icons'

const HIDDEN_ITEM_TYPES = new Set(['reasoning', 'agentMessage', 'userMessage', 'functionCallOutput', 'hookPrompt'])

function statusLabel(status: string | undefined): string {
  switch (status) {
    case 'inProgress':
      return '执行中…'
    case 'completed':
      return '完成'
    case 'failed':
      return '失败'
    case 'declined':
      return '已拒绝'
    default:
      return ''
  }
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

export function CodexItemCard({ item }: { item: CodexItemDto }) {
  const [open, setOpen] = useState(item.type === 'commandExecution' && item.status === 'inProgress')

  if (HIDDEN_ITEM_TYPES.has(item.type)) {
    return null
  }

  if (item.type === 'commandExecution') {
    const status = statusLabel(item.status)
    const firstLine = (item.command ?? '').split(/\r?\n/)[0]
    return (
      <div className="cx-item cx-item--command" data-status={item.status}>
        <button type="button" className="cx-item__head" onClick={() => setOpen((v) => !v)}>
          <span className="cx-item__icon">
            <IconCode size={14} />
          </span>
          <span className="cx-item__title">运行命令</span>
          <code className="cx-item__cmd">{firstLine.length > 90 ? firstLine.slice(0, 90) + '…' : firstLine}</code>
          <span className="cx-item__status" data-status={item.status}>
            {status || (item.exitCode !== null && item.exitCode !== undefined ? `退出码 ${item.exitCode}` : '')}
          </span>
          <span className="cx-item__chevron" data-open={open}>
            <IconChevronDown size={13} />
          </span>
        </button>
        {open ? (
          <div className="cx-item__body">
            {item.command !== undefined && item.command !== '' ? (
              <pre className="cx-item__pre">{item.command}</pre>
            ) : null}
            {item.cwd !== undefined && item.cwd !== '' ? (
              <div className="cx-item__meta">工作目录：{item.cwd}</div>
            ) : null}
            {item.output !== undefined && item.output !== '' ? (
              <pre className="cx-item__output">{item.output.length > 20000 ? item.output.slice(-20000) : item.output}</pre>
            ) : null}
            <div className="cx-item__meta">
              {item.exitCode !== null && item.exitCode !== undefined ? `退出码 ${item.exitCode}` : ''}
              {item.durationMs !== null && item.durationMs !== undefined
                ? ` · 用时 ${(item.durationMs / 1000).toFixed(1)}s`
                : ''}
            </div>
          </div>
        ) : null}
      </div>
    )
  }

  if (item.type === 'fileChange') {
    const changes = item.changes ?? []
    const status = statusLabel(item.status)
    return (
      <div className="cx-item cx-item--file" data-status={item.status}>
        <button type="button" className="cx-item__head" onClick={() => setOpen((v) => !v)}>
          <span className="cx-item__icon">
            <IconFile size={14} />
          </span>
          <span className="cx-item__title">修改文件</span>
          <span className="cx-item__paths">
            {changes.map((c) => c.path).join('，') || '（无路径）'}
          </span>
          <span className="cx-item__status" data-status={item.status}>
            {status}
          </span>
          <span className="cx-item__chevron" data-open={open}>
            <IconChevronDown size={13} />
          </span>
        </button>
        {open ? (
          <div className="cx-item__body">
            {changes.map((c, i) => (
              <div key={`${c.path}-${i}`} className="cx-item__change">
                <div className="cx-item__change-path">{c.path}</div>
                <DiffBlock diff={c.diff ?? ''} />
              </div>
            ))}
          </div>
        ) : null}
      </div>
    )
  }

  if (item.type === 'mcpToolCall' || item.type === 'dynamicToolCall') {
    const name = (item.server !== undefined && item.server !== '' ? item.server + ' · ' : '') + (item.tool ?? '工具')
    const status = statusLabel(item.status)
    return (
      <div className="cx-item cx-item--tool" data-status={item.status}>
        <button type="button" className="cx-item__head" onClick={() => setOpen((v) => !v)}>
          <span className="cx-item__icon">
            <IconList size={14} />
          </span>
          <span className="cx-item__title">工具调用</span>
          <span className="cx-item__paths">{name}</span>
          <span className="cx-item__status" data-status={item.status}>
            {status}
          </span>
          <span className="cx-item__chevron" data-open={open}>
            <IconChevronDown size={13} />
          </span>
        </button>
        {open ? (
          <div className="cx-item__body">
            {item.arguments !== undefined && item.arguments !== '' ? (
              <pre className="cx-item__pre">{item.arguments.slice(0, 8000)}</pre>
            ) : null}
            {item.result !== undefined && item.result !== '' ? (
              <pre className="cx-item__output">{item.result.slice(0, 20000)}</pre>
            ) : null}
            {item.error !== undefined && item.error !== '' ? (
              <pre className="cx-item__output cx-item__output--err">{item.error.slice(0, 4000)}</pre>
            ) : null}
          </div>
        ) : null}
      </div>
    )
  }

  if (item.type === 'webSearch') {
    return (
      <div className="cx-item cx-item--web">
        <div className="cx-item__head cx-item__head--static">
          <span className="cx-item__icon">
            <IconGlobe size={14} />
          </span>
          <span className="cx-item__title">联网搜索</span>
          <span className="cx-item__paths">{item.query ?? ''}</span>
          <span className="cx-item__status" data-status={item.status}>
            {statusLabel(item.status)}
          </span>
        </div>
      </div>
    )
  }

  if (item.type === 'plan') {
    return (
      <div className="cx-item cx-item--plan">
        <div className="cx-item__head cx-item__head--static">
          <span className="cx-item__icon">
            <IconList size={14} />
          </span>
          <span className="cx-item__title">计划</span>
          <span className="cx-item__status" data-status={item.status}>
            {statusLabel(item.status)}
          </span>
        </div>
        {item.text !== undefined && item.text !== '' ? (
          <div className="cx-item__body">
            <Markdown text={item.text} />
          </div>
        ) : null}
      </div>
    )
  }

  if (item.type === 'error') {
    return (
      <div className="cx-item cx-item--error">
        <div className="cx-item__head cx-item__head--static">
          <span className="cx-item__icon">
            <IconWarning size={14} />
          </span>
          <span className="cx-item__title">出错</span>
        </div>
        <div className="cx-item__body">
          <pre className="cx-item__output cx-item__output--err">{item.text ?? ''}</pre>
        </div>
      </div>
    )
  }

  // 其他类型（contextCompaction / imageGeneration / subAgentActivity …）：折叠展示简述
  return (
    <div className="cx-item">
      <button type="button" className="cx-item__head" onClick={() => setOpen((v) => !v)}>
        <span className="cx-item__icon">
          <IconSearch size={14} />
        </span>
        <span className="cx-item__title">{item.type}</span>
        <span className="cx-item__status" data-status={item.status}>
          {statusLabel(item.status)}
        </span>
        <span className="cx-item__chevron" data-open={open}>
          <IconChevronDown size={13} />
        </span>
      </button>
      {open ? (
        <div className="cx-item__body">
          <pre className="cx-item__pre">{item.text ?? ''}</pre>
        </div>
      ) : null}
    </div>
  )
}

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
  const [copied, setCopied] = useState(false)

  const interactiveMode = mode === 'interactive'
  const body = message.displayContent !== '' ? message.displayContent : message.content
  const parts = useMemo(() => GuncatUiParts.build(body, true), [body])
  const hasUi = parts.segments.some((s) => s.type === 'ui')
  const text = hasUi ? parts.textOnly : body
  const items = (message.codexItems ?? []).filter((it) => !HIDDEN_ITEM_TYPES.has(it.type))
  const showTyping = streaming && body.trim() === '' && items.length === 0

  return (
    <div className="cx-msg cx-msg--assistant">
      {message.reasoning.trim() !== '' ? (
        <details className="cx-reasoning">
          <summary>
            <span className="cx-reasoning__dot" data-streaming={streaming && body.trim() === ''} />
            思考过程
          </summary>
          <div className="cx-reasoning__body">{message.reasoning}</div>
        </details>
      ) : null}

      {items.length > 0 ? (
        <div className="cx-items">
          {items.map((it) => (
            <CodexItemCard key={it.id} item={it} />
          ))}
        </div>
      ) : null}

      {showTyping ? (
        <div className="cx-typing" aria-label="Codex 正在处理">
          <span />
          <span />
          <span />
        </div>
      ) : null}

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
          onSend={(value) => void send(value)}
          onStateChange={(stateJson) => {
            freezeAutoScroll(600)
            void patchMessageContent(message.id, GuncatUiTrailer.append(body, stateJson))
          }}
        />
      ) : null}

      {!streaming && body.trim() !== '' ? (
        <div className="cx-msg__actions">
          <button
            type="button"
            className="cx-iconbtn"
            title="复制回答"
            onClick={() => {
              void navigator.clipboard.writeText(body)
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

  const lastLength = messages[messages.length - 1]?.content.length ?? 0
  const lastItemsLen = messages[messages.length - 1]?.codexItems?.length ?? 0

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

        {approvals.map((approval) => (
          <CodexApprovalCard key={approval.requestId} approval={approval} />
        ))}
      </div>
    </div>
  )
}

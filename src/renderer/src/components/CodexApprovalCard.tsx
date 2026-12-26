// Codex 审批卡片：命令执行 / 文件改动 / 提问。
// 数据来自主进程转发的 Codex app-server 审批请求；回答走 store.answerApproval。
import { useState } from 'react'
import type { CodexApprovalDto } from '@ipc/contract'
import { useStore } from '../store'
import { IconShield, IconWarning } from '../icons'

export function CodexApprovalCard({ approval }: { approval: CodexApprovalDto }) {
  const answerApproval = useStore((s) => s.answerApproval)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [freeText, setFreeText] = useState('')

  const questions = approval.questions ?? []

  if (approval.kind === 'question') {
    return (
      <div className="cx-approval" role="alertdialog" aria-label={approval.title}>
        <div className="cx-approval__head">
          <IconShield size={15} />
          <strong>{approval.title}</strong>
        </div>
        {questions.length === 0 ? (
          <div className="cx-approval__detail">{approval.detail}</div>
        ) : null}
        {questions.map((q) => (
          <div className="cx-question" key={q.id}>
            <div className="cx-question__q">{q.question}</div>
            {(q.options ?? []).length > 0 ? (
              <div className="cx-question__options">
                {(q.options ?? []).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    className="cx-question__option"
                    data-active={answers[q.id] === opt}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        <div className="cx-question__free">
          <input
            type="text"
            value={freeText}
            placeholder="补充回答（未选择选项时使用）"
            onChange={(e) => setFreeText(e.target.value)}
          />
        </div>
        <div className="cx-approval__actions">
          <button
            type="button"
            className="cx-btn cx-btn--ghost"
            onClick={() => void answerApproval(approval.requestId, 'cancel')}
          >
            跳过
          </button>
          <button
            type="button"
            className="cx-btn cx-btn--primary"
            onClick={() => {
              const payload: Record<string, string[]> = {}
              if (questions.length === 0) {
                if (freeText.trim() !== '') {
                  payload['answer'] = [freeText.trim()]
                }
              } else {
                for (const q of questions) {
                  const value = answers[q.id] ?? (questions.length === 1 ? freeText.trim() : '')
                  if (value !== '') {
                    payload[q.id] = [value]
                  }
                }
              }
              void answerApproval(approval.requestId, 'accept', payload)
            }}
          >
            提交
          </button>
        </div>
      </div>
    )
  }

  if (approval.kind === 'command') {
    return (
      <div className="cx-approval" role="alertdialog" aria-label={approval.title}>
        <div className="cx-approval__head">
          <IconWarning size={15} />
          <strong>{approval.title}</strong>
        </div>
        {approval.reason !== undefined && approval.reason !== '' ? (
          <div className="cx-approval__reason">{approval.reason}</div>
        ) : null}
        <pre className="cx-approval__command">{approval.command !== undefined && approval.command !== '' ? approval.command : approval.detail}</pre>
        {approval.cwd !== undefined && approval.cwd !== '' ? (
          <div className="cx-approval__cwd">工作目录：{approval.cwd}</div>
        ) : null}
        <div className="cx-approval__actions">
          <button
            type="button"
            className="cx-btn cx-btn--ghost"
            onClick={() => void answerApproval(approval.requestId, 'decline')}
          >
            拒绝
          </button>
          <button
            type="button"
            className="cx-btn"
            onClick={() => void answerApproval(approval.requestId, 'acceptForSession')}
          >
            本会话始终允许
          </button>
          <button
            type="button"
            className="cx-btn cx-btn--primary"
            onClick={() => void answerApproval(approval.requestId, 'accept')}
          >
            允许
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="cx-approval" role="alertdialog" aria-label={approval.title}>
      <div className="cx-approval__head">
        <IconShield size={15} />
        <strong>{approval.title}</strong>
      </div>
      <div className="cx-approval__detail">{approval.detail}</div>
      <div className="cx-approval__actions">
        <button
          type="button"
          className="cx-btn cx-btn--ghost"
          onClick={() => void answerApproval(approval.requestId, 'decline')}
        >
          拒绝
        </button>
        <button
          type="button"
          className="cx-btn cx-btn--primary"
          onClick={() => void answerApproval(approval.requestId, 'accept')}
        >
          允许
        </button>
      </div>
    </div>
  )
}

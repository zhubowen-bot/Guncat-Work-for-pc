// 应用内确认弹窗（替代 window.confirm / Electron 原生 message box）。
//
// 原生确认框是系统/Chromium 模态对话框：样式不跟随应用主题，关闭后 Electron 窗口有时收不到焦点，
// 需要挪动/最小化窗口才能重新点输入框。这里统一用页面内浮层 + store 里的 Promise 接口：
//   const ok = await useStore.getState().confirm({ title, message, confirmLabel, danger })
import { useEffect, useRef } from 'react'
import { useStore } from '../store'

export function ConfirmDialog() {
  const request = useStore((s) => s.confirmRequest)
  const answerConfirm = useStore((s) => s.answerConfirm)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const previousFocus = useRef<Element | null>(null)

  useEffect(() => {
    if (request === null) {
      return
    }
    previousFocus.current = document.activeElement
    const timer = window.setTimeout(() => {
      try {
        confirmRef.current?.focus()
      } catch {
        // 忽略
      }
    }, 0)
    return () => window.clearTimeout(timer)
  }, [request])

  useEffect(() => {
    if (request === null) {
      return
    }
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') {
        e.preventDefault()
        void answerConfirm(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [request, answerConfirm])

  const close = (ok: boolean): void => {
    void answerConfirm(ok).then(() => {
      const prev = previousFocus.current
      previousFocus.current = null
      if (prev !== null && prev instanceof HTMLElement && prev.isConnected) {
        window.setTimeout(() => {
          try {
            prev.focus()
          } catch {
            // 忽略
          }
        }, 0)
      }
    })
  }

  if (request === null) {
    return null
  }
  return (
    <div
      className="cx-confirm-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          close(false)
        }
      }}
    >
      <div
        className="cx-confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="cx-confirm-title"
        aria-describedby="cx-confirm-desc"
      >
        <h2 className="cx-confirm__title" id="cx-confirm-title">
          {request.title}
        </h2>
        <p className="cx-confirm__message" id="cx-confirm-desc">
          {request.message}
        </p>
        <div className="cx-confirm__actions">
          <button type="button" className="cx-confirm__btn" onClick={() => close(false)}>
            {request.cancelLabel}
          </button>
          <button
            type="button"
            ref={confirmRef}
            className={
              request.danger ? 'cx-confirm__btn cx-confirm__btn--danger' : 'cx-confirm__btn cx-confirm__btn--primary'
            }
            onClick={() => close(true)}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

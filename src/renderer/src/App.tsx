// 9.0 主界面：Codex 风格外壳。
//   左：CodexSidebar（模式切换 / 新对话 / 会话列表 / 功能入口）
//   中：顶栏（标题 / 模式 / 工作区开关）+ CodexThread（对话流与审批卡片）+ CodexComposer
//   右：WorkspacePanel（工作区文件面板，可开关）
import { useEffect, useState } from 'react'
import { useStore, modeLabel, modeHint } from './store'
import { extractFilePaths } from './intakeFiles'
import { reportStage } from './bootReport'
import { CodexSidebar } from './components/CodexSidebar'
import { CodexThread } from './components/CodexThread'
import { CodexComposer } from './components/CodexComposer'
import { CodexSettings } from './components/CodexSettings'
import { WorkspacePanel } from './components/WorkspacePanel'
import { WorkspacePreviewOverlay } from './components/WorkspacePreview'
import { UsagePage } from './components/UsagePage'
import { FileManager } from './components/FileManager'
import { TableOcrDialog } from './components/TableOcrDialog'
import { ImageLightbox } from './components/ImageLightbox'
import { SpeechBar } from './components/SpeechBar'
import { ConfirmDialog } from './components/ConfirmDialog'
import { IconFolder, IconRefresh, IconWarning } from './icons'

const NOTICE_MS: Record<string, number> = { error: 3500 }

function hasDraggedFiles(dt: DataTransfer | null): boolean {
  if (dt === null) {
    return false
  }
  const types = Array.from(dt.types ?? [])
  return types.includes('Files') || (dt.files !== undefined && dt.files.length > 0)
}

function Notice() {
  const notice = useStore((s) => s.notice)
  const dismiss = useStore((s) => s.dismissNotice)

  useEffect(() => {
    if (notice === null) {
      return
    }
    const timer = setTimeout(dismiss, NOTICE_MS[notice.level] ?? 1600)
    return () => clearTimeout(timer)
  }, [notice, dismiss])

  if (notice === null) {
    return null
  }
  return (
    <div className="notice" data-level={notice.level} role="status">
      <span>{notice.text}</span>
    </div>
  )
}

function conversationTitle(active: { title: string; messages: Array<{ role: string; content: string }> } | null): string {
  if (active === null) {
    return '新对话'
  }
  const title = active.title.trim()
  if (title !== '') {
    return title
  }
  const first = active.messages.find((m) => m.role === 'user')
  if (first !== undefined) {
    const text = first.content.trim().replace(/\s+/g, ' ')
    return text.length > 24 ? text.slice(0, 24) + '…' : text
  }
  return '新对话'
}

export default function App() {
  const ready = useStore((s) => s.ready)
  const active = useStore((s) => s.active)
  const mode = useStore((s) => s.mode)
  const workspaceOpen = useStore((s) => s.workspaceOpen)
  const toggleWorkspace = useStore((s) => s.toggleWorkspace)
  const settings = useStore((s) => s.settings)
  const codexStatus = useStore((s) => s.codexStatus)
  const restartCodex = useStore((s) => s.restartCodex)
  const settingsOpen = useStore((s) => s.settingsOpen)
  const dropFiles = useStore((s) => s.dropFiles)
  const [dragOver, setDragOver] = useState(false)

  useEffect(() => {
    void useStore.getState().init()
  }, [])

  useEffect(() => {
    reportStage('mounted')
    const handle = window.requestAnimationFrame(() => {
      reportStage('painted')
    })
    return () => window.cancelAnimationFrame(handle)
  }, [])

  if (!ready) {
    return (
      <div
        style={{
          display: 'grid',
          placeItems: 'center',
          height: '100%',
          color: 'var(--text-faint)'
        }}
      >
        正在启动…
      </div>
    )
  }

  const profile =
    settings?.codex.profiles.find((p) => p.id === settings.codex.activeProfileId) ??
    settings?.codex.profiles[0]

  return (
    <div
      className={workspaceOpen ? 'app with-workspace' : 'app'}
      onDragEnter={(e) => {
        if (hasDraggedFiles(e.dataTransfer)) {
          e.preventDefault()
          setDragOver(true)
        }
      }}
      onDragOver={(e) => {
        if (hasDraggedFiles(e.dataTransfer)) {
          e.preventDefault()
          e.dataTransfer.dropEffect = 'copy'
        }
      }}
      onDragLeave={(e) => {
        const related = e.relatedTarget as Node | null
        if (related === null || !e.currentTarget.contains(related)) {
          setDragOver(false)
        }
      }}
      onDrop={(e) => {
        if (!hasDraggedFiles(e.dataTransfer)) {
          return
        }
        e.preventDefault()
        setDragOver(false)
        void extractFilePaths(Array.from(e.dataTransfer.files), 'dropped-file').then((paths) =>
          dropFiles(paths)
        )
      }}
    >
      {dragOver ? (
        <div className="cx-dropzone">
          <div className="cx-dropzone__box">松开即可把文件导入当前会话工作区</div>
        </div>
      ) : null}

      <CodexSidebar />

      <main className="main cx-main">
        <header className="cx-header">
          <div className="cx-header__title">
            <strong>{conversationTitle(active)}</strong>
            <span className="cx-header__mode" data-mode={mode}>
              {modeLabel(mode)}
            </span>
          </div>
          <span className="cx-header__hint" title={modeHint(mode)}>
            {active !== null && active.messages.length > 0 ? modeHint(mode) : ''}
          </span>
          {profile !== undefined ? (
            <span className="cx-header__provider" title="当前供应商方案">
              {profile.name}
            </span>
          ) : null}
          <button
            type="button"
            className="cx-header__btn"
            data-on={workspaceOpen}
            title="显示 / 隐藏工作区面板"
            onClick={() => toggleWorkspace()}
          >
            <IconFolder size={15} />
            工作区
          </button>
        </header>

        {codexStatus !== null && codexStatus.state === 'error' ? (
          <div className="cx-statusbar" role="alert">
            <IconWarning size={14} />
            <span className="cx-statusbar__text">{codexStatus.error || 'Codex 引擎未就绪'}</span>
            <button type="button" className="cx-statusbar__btn" onClick={() => void restartCodex()}>
              <IconRefresh size={13} />
              重试
            </button>
          </div>
        ) : null}

        <CodexThread />
        <CodexComposer />
      </main>

      {workspaceOpen ? <WorkspacePanel /> : null}
      <WorkspacePreviewOverlay />
      {settingsOpen ? <CodexSettings /> : null}
      <UsagePage />
      <FileManager />
      <TableOcrDialog />
      <ImageLightbox />
      <SpeechBar />
      <ConfirmDialog />
      <Notice />
    </div>
  )
}

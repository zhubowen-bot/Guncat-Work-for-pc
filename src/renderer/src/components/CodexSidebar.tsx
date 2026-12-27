// Codex 风格侧栏：品牌 + 模式切换 + 新对话 + 会话列表 + 底部功能入口。
import { useEffect, useState } from 'react'
import { useStore, modeLabel } from '../store'
import { formatTimeLabel } from '../conversations'
import { APP_ICON_SRC } from './AgentGlyph'
import {
  IconChart,
  IconFileManager,
  IconInteractive,
  IconPlus,
  IconSettings,
  IconTable,
  IconTrash,
  IconWork
} from '../icons'

export function CodexSidebar() {
  const summaries = useStore((s) => s.summaries)
  const activeId = useStore((s) => s.activeId)
  const mode = useStore((s) => s.mode)
  const selectConversation = useStore((s) => s.selectConversation)
  const createConversation = useStore((s) => s.createConversation)
  const deleteConversation = useStore((s) => s.deleteConversation)
  const setMode = useStore((s) => s.setMode)
  const openSettings = useStore((s) => s.openSettings)
  const openUsage = useStore((s) => s.openUsage)
  const openFileManager = useStore((s) => s.openFileManager)
  const openTableOcr = useStore((s) => s.openTableOcr)
  const settingsOpen = useStore((s) => s.settingsOpen)
  const runningIds = useStore((s) => s.runningIds)
  const pushNotice = useStore((s) => s.pushNotice)
  const confirm = useStore((s) => s.confirm)

  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  async function removeConversation(id: string): Promise<void> {
    const ok = await confirm({
      title: '删除对话',
      message: '删除这个对话？对话记录会从列表里移除。',
      confirmLabel: '删除',
      cancelLabel: '取消',
      danger: true
    })
    if (!ok) {
      return
    }
    try {
      await deleteConversation(id)
    } catch (e) {
      pushNotice('error', `删除失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  return (
    <aside className="cx-sidebar">
      <div className="cx-sidebar__brand">
        <img className="cx-sidebar__logo" src={APP_ICON_SRC} alt="" />
        <span className="cx-sidebar__brandname">Guncat Work</span>
      </div>

      <div className="cx-mode-switch" role="tablist" aria-label="工作形态">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'interactive'}
          className="cx-mode-switch__btn"
          data-active={mode === 'interactive'}
          onClick={() => void setMode('interactive')}
        >
          <IconInteractive size={14} />
          交互模式
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'work'}
          className="cx-mode-switch__btn"
          data-active={mode === 'work'}
          onClick={() => void setMode('work')}
        >
          <IconWork size={14} />
          工作模式
        </button>
      </div>

      <button
        type="button"
        className="cx-new-btn"
        onClick={() => void createConversation(mode)}
        title={`新建${modeLabel(mode)}对话`}
      >
        <IconPlus size={15} />
        新对话
      </button>

      <div className="cx-sidebar__label">对话</div>
      <div className="cx-conv-list" role="list">
        {summaries.length === 0 ? <div className="cx-conv-empty">还没有对话</div> : null}
        {summaries.map((s) => {
          const title = s.title.trim() !== '' ? s.title.trim() : '新对话'
          const isActive = s.id === activeId
          const preview = s.lastPreview.trim()
          return (
            <div key={s.id} className="cx-conv-item" data-active={isActive}>
              <button
                type="button"
                className="cx-conv-item__main"
                onClick={() => void selectConversation(s.id)}
                title={preview !== '' ? preview : title}
              >
                <span className="cx-conv-item__title">{title}</span>
                <span className="cx-conv-item__meta">
                  <span className="cx-conv-item__mode" data-mode={s.mode}>
                    {modeLabel(s.mode)}
                  </span>
                  {runningIds[s.id] === true ? <span className="cx-conv-item__running">运行中</span> : null}
                  <span>{formatTimeLabel(s.updatedAt, now)}</span>
                </span>
              </button>
              <button
                type="button"
                className="cx-conv-item__del"
                title="删除对话"
                aria-label="删除对话"
                onClick={() => void removeConversation(s.id)}
              >
                <IconTrash size={13} />
              </button>
            </div>
          )
        })}
      </div>

      <div className="cx-sidebar__footer">
        <button type="button" className="cx-nav-item" onClick={() => openTableOcr(true)}>
          <IconTable size={15} />
          表格识别
        </button>
        <button type="button" className="cx-nav-item" onClick={() => openFileManager(true)}>
          <IconFileManager size={15} />
          文件管理
        </button>
        <button type="button" className="cx-nav-item" onClick={() => openUsage(true)}>
          <IconChart size={15} />
          用量与成本
        </button>
        <button
          type="button"
          className="cx-nav-item"
          data-active={settingsOpen}
          onClick={() => openSettings(true)}
        >
          <IconSettings size={15} />
          设置
        </button>
      </div>
    </aside>
  )
}

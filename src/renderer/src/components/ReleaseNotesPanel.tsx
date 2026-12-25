// ReleaseNotesPanel: 设置 →「系统」→「更新日志」的列表 / 详情两态视图。
//
// 列表顺序完全由 core/common/ReleaseNotes.ts 的固定数组决定（从新到旧，不排序、不按当前版本过滤）。
// 发布说明正文是随包的 resources/releases/*.md，运行时经 app://guncat/res/releases/ 读取
// （与 AgentGlyph 的 RESOURCE_BASE 同一套随包资源根，见 main/protocol.ts 的 /res/ 映射），
// 不新增 IPC、不把整份 Markdown 打进渲染层 bundle。
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  RELEASE_NOTES,
  RELEASE_NOTES_COUNT,
  findReleaseNote,
  type ReleaseNoteItem
} from '@core/common/ReleaseNotes'
import { Markdown } from './Markdown'
import { IconArrowLeft, IconChevronRight, IconFile } from '../icons'

/** 随包资源在 app:// 下的根前缀（与 components/AgentGlyph.tsx 的 RESOURCE_BASE 一致） */
const RESOURCE_BASE = 'app://guncat/res/'

/** 更新日志正文地址：resources/releases/<file> */
export function releaseNoteUrl(file: string): string {
  return `${RESOURCE_BASE}releases/${file}`
}

/** 发布日期文案：首个正式版没有具体日期，就照实显示 */
function dateLabel(date: string): string {
  return date === '首个正式版' ? '首个正式版' : `发布日期：${date}`
}

export interface ReleaseNotesPanelProps {
  /** 仅供 SSR / 无头断言：首帧直接进入某篇详情（null / 不传 = 列表） */
  initialFile?: string | null
  /** 仅供 SSR / 无头断言：详情首帧的正文（真实运行时由 app:// 异步读取） */
  initialContent?: string
  /** 仅供 SSR / 无头断言：详情首帧的读取错误 */
  initialError?: string
}

export function ReleaseNotesPanel(props: ReleaseNotesPanelProps = {}) {
  const initialItem =
    props.initialFile !== undefined && props.initialFile !== null
      ? findReleaseNote(props.initialFile)
      : null
  const [selected, setSelected] = useState<ReleaseNoteItem | null>(initialItem)
  const [content, setContent] = useState<string>(props.initialContent ?? '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>(props.initialError ?? '')
  /** 请求序号：切换条目 / 返回列表后，旧请求的迟到结果直接丢弃 */
  const requestRef = useRef(0)

  function openItem(item: ReleaseNoteItem): void {
    setSelected(item)
    setError('')
    // SSR / 无头断言注入了正文时直接用，不触网
    if (props.initialFile === item.file && props.initialContent !== undefined) {
      setContent(props.initialContent)
      setLoading(false)
      return
    }
    setContent('')
    setLoading(true)
    const requestId = ++requestRef.current
    fetch(releaseNoteUrl(item.file))
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }
        return response.text()
      })
      .then((text) => {
        if (requestRef.current !== requestId) {
          return
        }
        if (text.trim() === '') {
          throw new Error('发布说明内容为空')
        }
        setContent(text)
        setLoading(false)
      })
      .catch((e: unknown) => {
        if (requestRef.current !== requestId) {
          return
        }
        setLoading(false)
        setError(String(e instanceof Error ? e.message : e))
      })
  }

  function backToList(): void {
    requestRef.current++
    setSelected(null)
    setContent('')
    setError('')
    setLoading(false)
  }

  // 详情视图里 Esc 先返回列表，不把整个设置页关掉（捕获阶段抢在 SettingsPage 的关闭监听之前）
  useEffect(() => {
    if (selected === null) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return
      }
      event.stopImmediatePropagation()
      backToList()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [selected])

  // ===== 列表视图：标题 + 摘要 + 全部版本篇数 ===== 
  if (selected === null) {
    return (
      <div className="settings-release">
        <section className="settings-card settings-release__hero">
          <div className="settings-release__hero-head">
            <span className="settings-release__hero-icon" aria-hidden="true">
              <IconFile size={28} />
            </span>
            <div className="settings-release__hero-copy">
              <h3>更新日志</h3>
              <p>各版本发布说明按从新到旧排列；内容统一取自鸿蒙版三端发布说明，自首个包含电脑版的版本开始收录。点开任意版本可在应用内阅读全文。</p>
            </div>
          </div>
        </section>

        <div className="settings-release__count">{`全部版本 · ${RELEASE_NOTES_COUNT} 篇`}</div>

        <section className="settings-card settings-release__card">
          <div className="settings-release__list">
            {RELEASE_NOTES.map((item, index) => (
              <Fragment key={item.file}>
                {index > 0 ? <div className="settings-release__divider" /> : null}
                <button
                  type="button"
                  className="settings-release__row"
                  data-file={item.file}
                  onClick={() => openItem(item)}
                >
                  <span className="settings-release__row-icon" aria-hidden="true">
                    <IconFile size={19} />
                  </span>
                  <span className="settings-release__row-copy">
                    <span className="settings-release__row-title">{item.title}</span>
                    <span className="settings-release__row-summary">{item.summary}</span>
                    <span className="settings-release__row-meta">{dateLabel(item.date)}</span>
                  </span>
                  <span className="settings-release__row-chevron" aria-hidden="true">
                    <IconChevronRight size={16} />
                  </span>
                </button>
              </Fragment>
            ))}
          </div>
        </section>
      </div>
    )
  }

  // ===== 详情视图：返回 + 标题 + 完整 Markdown ===== 
  const failed = !loading && error !== ''
  return (
    <div className="settings-release">
      <div className="settings-release__detailhead">
        <button
          type="button"
          className="settings-release__back"
          title="返回更新日志列表"
          aria-label="返回更新日志列表"
          onClick={backToList}
        >
          <IconArrowLeft size={18} />
        </button>
        <h3 className="settings-release__detailtitle">{selected.title}</h3>
        <span className="settings-release__detaildate">{dateLabel(selected.date)}</span>
      </div>

      <section className="settings-card settings-release__doc">
        {loading ? (
          <div className="settings-release__state" aria-live="polite">
            <span className="spinner spinner--sm" aria-hidden="true" />
            正在读取发布说明…
          </div>
        ) : null}
        {failed ? (
          <div className="settings-release__state settings-release__state--error" role="alert">
            <p>{`无法读取发布说明：${error}`}</p>
            <button type="button" className="btn btn--sm" onClick={() => openItem(selected)}>
              重试
            </button>
          </div>
        ) : null}
        {!loading && !failed && content !== '' ? (
          <div className="msg__body settings-md settings-release__body">
            <Markdown text={content} />
          </div>
        ) : null}
      </section>
    </div>
  )
}

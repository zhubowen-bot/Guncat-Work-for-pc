// FileManager: 文件管理整页浮层（对齐鸿蒙 8.0 WorkspaceManagerPage 的信息架构与操作语义）
//
// 桌面端实现要点：
//   · 磁盘读写、系统对话框、shell 打开/定位全在主进程 workspaceManager.ts；本组件只做展示、
//     筛选/排序、输入校验提示、确认与 toast。所有调用返回 { ok:true, ... } | { ok:false, error }。
//   · 预览只接受文本类与常见图片，其余格式点击即交系统默认程序（等价上游 Preview Kit 回退）；
//     鸿蒙的「分享」在桌面端等价为「导出/另存为副本」+「在文件夹中显示」。
//   · 主列表与目录各自记住滚动位置：进入子目录再返回、刷新目录后恢复原滚动，不丢位置也不闪空。
//   · 删除前页内二次确认；新建文件夹/重命名的名称错误就地显示在弹窗里（空白名、非法字符、重名）。
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FileManagerEntryDto, FileManagerResult, FileManagerSpaceDto } from '@ipc/contract'
import {
  FILE_MANAGER_DIR_MAX_ENTRIES,
  FILE_MANAGER_IMAGE_EXTS,
  FILE_MANAGER_TEXT_EXTS
} from '@ipc/contract'
import { useStore } from '../store'
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconClose,
  IconDownload,
  IconEdit,
  IconExternal,
  IconEye,
  IconFileManager,
  IconFolder,
  IconFolderPlus,
  IconRefresh,
  IconReveal,
  IconTrash,
  IconUpload
} from '../icons'
import { workspaceFileIcon } from './WorkspacePanel'
import './FileManager.css'

type ModeFilter = 'all' | 'work' | 'interactive' | 'chat'
type SpaceSort = 'mtime_desc' | 'mtime_asc' | 'created_desc' | 'created_asc' | 'title_asc'

const MODE_FILTERS: Array<{ key: ModeFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'work', label: '工作模式' },
  { key: 'interactive', label: '交互模式' },
  { key: 'chat', label: '聊天' }
]

const SORT_OPTIONS: Array<{ value: SpaceSort; label: string }> = [
  { value: 'mtime_desc', label: '最近修改' },
  { value: 'mtime_asc', label: '最早修改' },
  { value: 'created_desc', label: '最近创建' },
  { value: 'created_asc', label: '最早创建' },
  { value: 'title_asc', label: '名称' }
]

interface NameDialogState {
  mode: 'mkdir' | 'rename'
  title: string
  confirmLabel: string
  targetRel: string
  value: string
  error: string
  busy: boolean
}

interface DeleteConfirmState {
  path: string
  name: string
  isDirectory: boolean
  busy: boolean
  error: string
}

type PreviewState =
  | {
      kind: 'text'
      path: string
      title: string
      loading: boolean
      text: string
      size: number
      limit: number
      truncated: boolean
      note: string
    }
  | {
      kind: 'image'
      path: string
      title: string
      loading: boolean
      dataUrl: string
      size: number
      mimeType: string
      note: string
      error: string
    }

interface ToastState {
  text: string
  level: 'info' | 'error'
}

/**
 * 项目 tsconfig 关闭了 strictNullChecks，直接写 if (!res.ok) 时联合类型收窄不可靠；
 * 用显式类型守卫收窄成失败分支，成功分支才能安全读取各自的负载字段。
 */
type FileManagerFailure = { ok: false; error: string }
function isFail<T>(res: FileManagerResult<T>): res is FileManagerFailure {
  return res.ok === false
}

// ===== 纯展示辅助 =====

function pad2(n: number): string {
  return n < 10 ? '0' + n.toString() : n.toString()
}

/** 对齐上游 formatTime：同年只显示 MM-DD HH:mm，跨年补年份 */
function formatTime(ms: number): string {
  if (!(ms > 0)) {
    return ''
  }
  const d = new Date(ms)
  const now = new Date()
  const year = d.getFullYear() === now.getFullYear() ? '' : d.getFullYear().toString() + '-'
  return year + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes())
}

function formatSize(bytes: number): string {
  if (!(bytes > 0)) {
    return '0 B'
  }
  if (bytes < 1024) {
    return bytes.toString() + ' B'
  }
  if (bytes < 1024 * 1024) {
    return (bytes / 1024).toFixed(1) + ' KB'
  }
  if (bytes < 1024 * 1024 * 1024) {
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  }
  return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB'
}

function formatLimit(limit: number): string {
  if (limit >= 1024 * 1024) {
    return Math.round(limit / (1024 * 1024)).toString() + ' MB'
  }
  return Math.round(limit / 1024).toString() + ' KB'
}

function extOf(name: string): string {
  const dot = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1) {
    return ''
  }
  return name.slice(dot + 1).toLowerCase()
}

function baseName(rel: string): string {
  const cut = rel.lastIndexOf('/')
  return cut >= 0 ? rel.slice(cut + 1) : rel
}

function isPreviewText(name: string): boolean {
  return FILE_MANAGER_TEXT_EXTS.indexOf(extOf(name)) !== -1
}

function isPreviewImage(name: string): boolean {
  return FILE_MANAGER_IMAGE_EXTS.indexOf(extOf(name)) !== -1
}

function modeLabel(mode: string): string {
  if (mode === 'work') {
    return '工作模式'
  }
  if (mode === 'interactive') {
    return '交互模式'
  }
  return '聊天'
}

function errMsg(e: unknown): string {
  if (e instanceof Error) {
    return e.message
  }
  return String(e)
}

/** 主列表排序：逐条对齐上游 applySpaceFilter 的比较器与并列兜底（导出供无头断言） */
export function sortSpaces(list: FileManagerSpaceDto[], sort: SpaceSort): FileManagerSpaceDto[] {
  const out = list.slice()
  out.sort((a, b) => {
    if (sort === 'mtime_asc') {
      if (a.mtime !== b.mtime) {
        return a.mtime - b.mtime
      }
      return a.createdAt - b.createdAt
    }
    if (sort === 'created_desc') {
      if (b.createdAt !== a.createdAt) {
        return b.createdAt - a.createdAt
      }
      return b.mtime - a.mtime
    }
    if (sort === 'created_asc') {
      if (a.createdAt !== b.createdAt) {
        return a.createdAt - b.createdAt
      }
      return a.mtime - b.mtime
    }
    if (sort === 'title_asc') {
      const byTitle = a.title.localeCompare(b.title)
      if (byTitle !== 0) {
        return byTitle
      }
      return b.createdAt - a.createdAt
    }
    if (b.mtime !== a.mtime) {
      return b.mtime - a.mtime
    }
    return b.createdAt - a.createdAt
  })
  return out
}

// ===== 目录行（纯 props，便于无头断言） =====

export interface FileManagerEntryRowProps {
  entry: FileManagerEntryDto
  busy: boolean
  onEnter: (entry: FileManagerEntryDto) => void
  onPreview: (entry: FileManagerEntryDto) => void
  onOpen: (entry: FileManagerEntryDto) => void
  onExport: (entry: FileManagerEntryDto) => void
  onReveal: (entry: FileManagerEntryDto) => void
  onRename: (entry: FileManagerEntryDto) => void
  onDelete: (entry: FileManagerEntryDto) => void
  onActivate: (entry: FileManagerEntryDto) => void
}

export function FileManagerEntryRow(props: FileManagerEntryRowProps) {
  const { entry, busy } = props
  const previewable = !entry.isDirectory && (isPreviewText(entry.name) || isPreviewImage(entry.name))
  const metaParts: string[] = []
  if (entry.isDirectory) {
    metaParts.push('文件夹')
  } else {
    metaParts.push(formatSize(entry.size))
  }
  if (entry.modifiedAt > 0) {
    metaParts.push(formatTime(entry.modifiedAt))
  }
  const meta = metaParts.join(' · ')
  const mainTitle = entry.isDirectory
    ? '进入文件夹「' + entry.name + '」'
    : previewable
      ? '预览「' + entry.name + '」'
      : '用系统默认程序打开「' + entry.name + '」'
  const exportTitle = entry.isDirectory
    ? '导出文件夹「' + entry.name + '」为 ZIP（AIGC 开关打开时文本副本带标识）'
    : '导出/另存为副本「' + entry.name + '」（不改原文件；AIGC 开关打开时文本副本带标识）'
  return (
    <div className="fm-row" data-kind={entry.isDirectory ? 'dir' : 'file'} data-busy={busy}>
      <button
        type="button"
        className="fm-row__main"
        title={mainTitle}
        aria-label={mainTitle}
        disabled={busy}
        onClick={() => props.onActivate(entry)}
      >
        <span className="fm-row__icon" data-dir={entry.isDirectory}>
          {entry.isDirectory ? <IconFolder size={18} /> : workspaceFileIcon(entry.name, 18)}
        </span>
        <span className="fm-row__text">
          <span className="fm-row__name">{entry.name}</span>
          <span className="fm-row__meta">{meta}</span>
        </span>
      </button>
      <span className="fm-row__actions">
        {entry.isDirectory ? (
          <button
            type="button"
            className="fm-act"
            title={'进入文件夹「' + entry.name + '」'}
            aria-label={'进入文件夹 ' + entry.name}
            disabled={busy}
            onClick={() => props.onEnter(entry)}
          >
            <IconArrowRight size={15} />
          </button>
        ) : null}
        {previewable ? (
          <button
            type="button"
            className="fm-act"
            title={'预览「' + entry.name + '」'}
            aria-label={'预览 ' + entry.name}
            disabled={busy}
            onClick={() => props.onPreview(entry)}
          >
            <IconEye size={15} />
          </button>
        ) : null}
        {!entry.isDirectory ? (
          <button
            type="button"
            className="fm-act"
            title={'用系统默认程序打开「' + entry.name + '」'}
            aria-label={'用系统默认程序打开 ' + entry.name}
            disabled={busy}
            onClick={() => props.onOpen(entry)}
          >
            <IconExternal size={15} />
          </button>
        ) : null}
        <button
          type="button"
          className="fm-act"
          title={exportTitle}
          aria-label={'导出 ' + entry.name}
          disabled={busy}
          onClick={() => props.onExport(entry)}
        >
          <IconDownload size={15} />
        </button>
        <button
          type="button"
          className="fm-act"
          title={'在文件夹中显示「' + entry.name + '」'}
          aria-label={'在文件夹中显示 ' + entry.name}
          disabled={busy}
          onClick={() => props.onReveal(entry)}
        >
          <IconReveal size={15} />
        </button>
        <button
          type="button"
          className="fm-act"
          title={'重命名「' + entry.name + '」'}
          aria-label={'重命名 ' + entry.name}
          disabled={busy}
          onClick={() => props.onRename(entry)}
        >
          <IconEdit size={15} />
        </button>
        <button
          type="button"
          className="fm-act fm-act--danger"
          title={'删除「' + entry.name + '」'}
          aria-label={'删除 ' + entry.name}
          disabled={busy}
          onClick={() => props.onDelete(entry)}
        >
          <IconTrash size={15} />
        </button>
      </span>
    </div>
  )
}

// ===== 主组件 =====

export interface FileManagerProps {
  /**
   * 覆盖「是否打开」（SSR / 无头断言用）；平时由 store.fileManagerOpen 决定。
   * 与 UsagePage 一样常驻挂载、按 open 决定是否渲染。
   */
  open?: boolean
}

export function FileManager({ open: openOverride }: FileManagerProps = {}) {
  const storeOpen = useStore((s) => s.fileManagerOpen)
  const open = openOverride ?? storeOpen
  const openFileManager = useStore((s) => s.openFileManager)

  // ----- 主列表状态 -----
  const [spaces, setSpaces] = useState<FileManagerSpaceDto[]>([])
  const [spacesLoading, setSpacesLoading] = useState(false)
  const [spacesError, setSpacesError] = useState('')
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all')
  const [sort, setSort] = useState<SpaceSort>('mtime_desc')

  // ----- 目录浏览状态 -----
  const [view, setView] = useState<'spaces' | 'files'>('spaces')
  const [current, setCurrent] = useState<FileManagerSpaceDto | null>(null)
  const [currentDir, setCurrentDir] = useState('')
  const [entries, setEntries] = useState<FileManagerEntryDto[]>([])
  const [dirLoading, setDirLoading] = useState(false)
  const [dirError, setDirError] = useState('')
  const [entriesTruncated, setEntriesTruncated] = useState(false)
  const [entriesLimit, setEntriesLimit] = useState(FILE_MANAGER_DIR_MAX_ENTRIES)

  // ----- 操作 / 弹层状态 -----
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const [nameDialog, setNameDialog] = useState<NameDialogState | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<DeleteConfirmState | null>(null)
  const [toast, setToast] = useState<ToastState | null>(null)

  // ----- refs：滚动位置 / 过期响应保护 / 定时器 -----
  const spacesListRef = useRef<HTMLDivElement | null>(null)
  const spacesScrollRef = useRef(0)
  const restoreSpacesRef = useRef(true)
  const listRef = useRef<HTMLDivElement | null>(null)
  const dirScrollRef = useRef<Record<string, number>>({})
  const dirRestoreRef = useRef<string | null>(null)
  const dirReqRef = useRef(0)
  const previewTokenRef = useRef(0)
  const toastTimerRef = useRef<number | null>(null)

  // ===== 基础反馈 =====

  const showToast = useCallback((text: string, level: 'info' | 'error' = 'info'): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToast({ text, level })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, level === 'error' ? 3400 : 2200)
  }, [])

  const closePreview = useCallback((): void => {
    previewTokenRef.current++
    setPreview(null)
  }, [])

  // ===== 数据加载 =====

  const loadSpaces = useCallback(async (): Promise<void> => {
    setSpacesLoading(true)
    try {
      const res = await window.guncat.fileManager.spaces()
      if (isFail(res)) {
        setSpacesError(res.error)
        setSpaces([])
        showToast(res.error, 'error')
      } else {
        setSpacesError('')
        setSpaces(res.spaces)
      }
    } catch (e) {
      const msg = errMsg(e)
      setSpacesError(msg)
      showToast('读取工作区列表失败：' + msg, 'error')
    } finally {
      setSpacesLoading(false)
    }
    // 保留当前滚动：返回主列表 / 刷新后由 layout effect 还原
  }, [showToast])

  /** 读取某个工作区的目录；失败时保留面包屑目标路径并给出错误页。token 保护防快速切换时旧响应覆盖新目录。 */
  const loadDir = useCallback(async (convId: string, dir: string): Promise<void> => {
    const token = ++dirReqRef.current
    setDirLoading(true)
    setDirError('')
    try {
      const res = await window.guncat.fileManager.listDir(convId, dir)
      if (token !== dirReqRef.current) {
        return
      }
      if (isFail(res)) {
        setEntries([])
        setEntriesTruncated(false)
        dirRestoreRef.current = null
        setDirError(res.error)
        showToast(res.error, 'error')
        setDirLoading(false)
        return
      }
      dirRestoreRef.current = res.path
      setEntries(res.entries)
      setEntriesTruncated(res.truncated)
      setEntriesLimit(res.limit)
      setCurrentDir(res.path)
      setDirLoading(false)
    } catch (e) {
      if (token !== dirReqRef.current) {
        return
      }
      const msg = errMsg(e)
      setEntries([])
      setEntriesTruncated(false)
      dirRestoreRef.current = null
      setDirError(msg)
      showToast('读取目录失败：' + msg, 'error')
      setDirLoading(false)
    }
  }, [showToast])

  const saveDirScroll = useCallback((): void => {
    dirScrollRef.current[currentDir] = listRef.current?.scrollTop ?? 0
  }, [currentDir])

  // ===== 导航 =====

  const closeOverlay = useCallback((): void => {
    previewTokenRef.current++
    setPreview(null)
    setNameDialog(null)
    setDeleteConfirm(null)
    setToast(null)
    openFileManager(false)
  }, [openFileManager])

  const goToSpaces = useCallback((): void => {
    if (busy) {
      return
    }
    dirReqRef.current++
    dirRestoreRef.current = null
    setView('spaces')
    setCurrent(null)
    setCurrentDir('')
    setEntries([])
    setEntriesTruncated(false)
    setDirError('')
    setDirLoading(false)
    restoreSpacesRef.current = true
    void loadSpaces()
  }, [busy, loadSpaces])

  const goUpLevel = useCallback((): void => {
    if (busy || current === null) {
      return
    }
    if (currentDir === '') {
      goToSpaces()
      return
    }
    saveDirScroll()
    const cut = currentDir.lastIndexOf('/')
    const parent = cut >= 0 ? currentDir.slice(0, cut) : ''
    setCurrentDir(parent)
    void loadDir(current.conversationId, parent)
  }, [busy, current, currentDir, goToSpaces, loadDir, saveDirScroll])

  const navigateToDir = useCallback((target: string): void => {
    if (busy || current === null || target === currentDir) {
      return
    }
    saveDirScroll()
    setCurrentDir(target)
    void loadDir(current.conversationId, target)
  }, [busy, current, currentDir, loadDir, saveDirScroll])

  const enterSpace = useCallback((space: FileManagerSpaceDto): void => {
    if (busy) {
      return
    }
    // 记下主列表当前位置，返回时原样恢复
    spacesScrollRef.current = spacesListRef.current?.scrollTop ?? spacesScrollRef.current
    restoreSpacesRef.current = true
    dirScrollRef.current = {}
    dirRestoreRef.current = null
    dirReqRef.current++
    setCurrent(space)
    setCurrentDir('')
    setEntries([])
    setEntriesTruncated(false)
    setDirError('')
    setDirLoading(false)
    setView('files')
    void loadDir(space.conversationId, '')
  }, [busy, loadDir])

  const handleHeaderBack = useCallback((): void => {
    if (busy) {
      return
    }
    if (view === 'files') {
      goUpLevel()
    } else {
      closeOverlay()
    }
  }, [busy, closeOverlay, goUpLevel, view])

  const refreshCurrentView = useCallback((): void => {
    if (busy) {
      return
    }
    if (view === 'spaces') {
      void loadSpaces()
      return
    }
    if (current !== null) {
      saveDirScroll()
      void loadDir(current.conversationId, currentDir)
    }
  }, [busy, current, currentDir, loadDir, loadSpaces, saveDirScroll, view])

  // ===== 预览 / 打开 / 定位 / 导出 =====

  const openPreview = useCallback(async (entry: FileManagerEntryDto): Promise<void> => {
    if (current === null) {
      return
    }
    const convId = current.conversationId
    if (isPreviewImage(entry.name)) {
      const token = ++previewTokenRef.current
      setPreview({ kind: 'image', path: entry.path, title: entry.name, loading: true, dataUrl: '', size: entry.size, mimeType: '', note: '', error: '' })
      try {
        const res = await window.guncat.fileManager.previewImage(convId, entry.path)
        if (token !== previewTokenRef.current) {
          return
        }
        if (isFail(res)) {
          closePreview()
          showToast(res.error, 'error')
          if (res.error.indexOf('不存在') !== -1) {
            saveDirScroll()
            await loadDir(convId, currentDir)
          }
          return
        }
        setPreview({
          kind: 'image',
          path: entry.path,
          title: entry.name,
          loading: false,
          dataUrl: res.dataUrl,
          size: res.size,
          mimeType: res.mimeType,
          note: formatSize(res.size),
          error: ''
        })
      } catch (e) {
        if (token !== previewTokenRef.current) {
          return
        }
        closePreview()
        showToast('预览失败：' + errMsg(e), 'error')
      }
      return
    }
    // 文本 / Markdown / JSON / CSV 等
    const token = ++previewTokenRef.current
    setPreview({ kind: 'text', path: entry.path, title: entry.name, loading: true, text: '', size: entry.size, limit: 0, truncated: false, note: '' })
    try {
      const res = await window.guncat.fileManager.previewText(convId, entry.path)
      if (token !== previewTokenRef.current) {
        return
      }
      if (isFail(res)) {
        closePreview()
        showToast(res.error, 'error')
        if (res.error.indexOf('不存在') !== -1) {
          saveDirScroll()
          await loadDir(convId, currentDir)
        }
        return
      }
      const note = res.truncated
        ? '仅预览前 ' + formatLimit(res.limit) + '（文件共 ' + formatSize(res.size) + '）'
        : formatSize(res.size)
      setPreview({
        kind: 'text',
        path: entry.path,
        title: entry.name,
        loading: false,
        text: res.text,
        size: res.size,
        limit: res.limit,
        truncated: res.truncated,
        note
      })
    } catch (e) {
      if (token !== previewTokenRef.current) {
        return
      }
      closePreview()
      showToast('预览失败：' + errMsg(e), 'error')
    }
  }, [closePreview, current, currentDir, loadDir, saveDirScroll, showToast])

  const handleOpenPath = useCallback(async (relPath: string): Promise<void> => {
    if (current === null || busy) {
      return
    }
    const convId = current.conversationId
    setBusy(true)
    try {
      const res = await window.guncat.fileManager.open(convId, relPath)
      if (isFail(res)) {
        showToast(res.error, 'error')
        if (res.error.indexOf('不存在') !== -1) {
          closePreview()
          saveDirScroll()
          await loadDir(convId, currentDir)
        }
      }
    } catch (e) {
      showToast('打开失败：' + errMsg(e), 'error')
    } finally {
      setBusy(false)
    }
  }, [busy, closePreview, current, currentDir, loadDir, saveDirScroll, showToast])

  const handleRevealPath = useCallback(async (relPath: string): Promise<void> => {
    if (current === null || busy) {
      return
    }
    const convId = current.conversationId
    setBusy(true)
    try {
      const res = await window.guncat.fileManager.reveal(convId, relPath)
      if (isFail(res)) {
        showToast(res.error, 'error')
        if (res.error.indexOf('不存在') !== -1) {
          closePreview()
          saveDirScroll()
          await loadDir(convId, currentDir)
        }
      }
    } catch (e) {
      showToast('无法在文件夹中显示：' + errMsg(e), 'error')
    } finally {
      setBusy(false)
    }
  }, [busy, closePreview, current, currentDir, loadDir, saveDirScroll, showToast])

  /** 导出/另存为：relPath='' = 整个工作区 ZIP；目录 = 该目录 ZIP；文件 = 单文件副本 */
  const handleExportPath = useCallback(async (relPath: string): Promise<void> => {
    if (current === null || busy) {
      return
    }
    const convId = current.conversationId
    setBusy(true)
    try {
      const res = await window.guncat.fileManager.exportEntry(convId, relPath)
      if (isFail(res)) {
        showToast(res.error, 'error')
        if (res.error.indexOf('不存在') !== -1) {
          closePreview()
          saveDirScroll()
          await loadDir(convId, currentDir)
        }
        return
      }
      if (res.saved) {
        showToast('已导出 ' + (res.fileName ?? ''))
      }
    } catch (e) {
      showToast('导出失败：' + errMsg(e), 'error')
    } finally {
      setBusy(false)
    }
  }, [busy, closePreview, current, currentDir, loadDir, saveDirScroll, showToast])

  // ===== 新建文件夹 / 重命名 / 删除 =====

  const requestCreateFolder = useCallback((): void => {
    if (current === null || busy) {
      return
    }
    setNameDialog({ mode: 'mkdir', title: '新建文件夹', confirmLabel: '创建', targetRel: currentDir, value: '', error: '', busy: false })
  }, [busy, current, currentDir])

  const requestRename = useCallback((entry: FileManagerEntryDto): void => {
    if (current === null || busy) {
      return
    }
    setNameDialog({ mode: 'rename', title: '重命名', confirmLabel: '保存', targetRel: entry.path, value: entry.name, error: '', busy: false })
  }, [busy, current])

  const submitNameDialog = useCallback(async (): Promise<void> => {
    if (nameDialog === null || nameDialog.busy || current === null) {
      return
    }
    const dlg = nameDialog
    const convId = current.conversationId
    setNameDialog({ ...dlg, busy: true, error: '' })
    try {
      if (dlg.mode === 'mkdir') {
        const res = await window.guncat.fileManager.createFolder(convId, currentDir, dlg.value)
        if (isFail(res)) {
          setNameDialog({ ...dlg, busy: false, error: res.error })
          return
        }
        setNameDialog(null)
        showToast('已新建文件夹')
      } else {
        const res = await window.guncat.fileManager.rename(convId, dlg.targetRel, dlg.value)
        if (isFail(res)) {
          setNameDialog({ ...dlg, busy: false, error: res.error })
          return
        }
        setNameDialog(null)
        showToast(res.changed ? '已重命名' : '名称未变化')
      }
      saveDirScroll()
      await loadDir(convId, currentDir)
    } catch (e) {
      setNameDialog({ ...dlg, busy: false, error: '操作失败：' + errMsg(e) })
    }
  }, [current, currentDir, loadDir, nameDialog, saveDirScroll, showToast])

  const requestDelete = useCallback((entry: FileManagerEntryDto): void => {
    if (current === null || busy) {
      return
    }
    setDeleteConfirm({ path: entry.path, name: entry.name, isDirectory: entry.isDirectory, busy: false, error: '' })
  }, [busy, current])

  const confirmDelete = useCallback(async (): Promise<void> => {
    if (deleteConfirm === null || deleteConfirm.busy || current === null || busy) {
      return
    }
    const target = deleteConfirm
    const convId = current.conversationId
    setDeleteConfirm({ ...target, busy: true, error: '' })
    setBusy(true)
    try {
      const res = await window.guncat.fileManager.remove(convId, target.path)
      if (isFail(res)) {
        setDeleteConfirm(null)
        showToast(res.error, 'error')
        // 可能已被外部删除/占用：照上游口径刷新当前目录，界面回到磁盘真实状态
        closePreview()
        saveDirScroll()
        await loadDir(convId, currentDir)
        return
      }
      setDeleteConfirm(null)
      closePreview()
      showToast(target.isDirectory ? '已删除文件夹' : '已删除文件')
      saveDirScroll()
      await loadDir(convId, currentDir)
    } catch (e) {
      setDeleteConfirm({ ...target, busy: false, error: '删除失败：' + errMsg(e) })
    } finally {
      setBusy(false)
    }
  }, [busy, closePreview, current, currentDir, deleteConfirm, loadDir, saveDirScroll, showToast])

  // ===== 上传 =====

  const handleUpload = useCallback(async (): Promise<void> => {
    if (current === null || busy) {
      return
    }
    const convId = current.conversationId
    setBusy(true)
    try {
      const res = await window.guncat.fileManager.upload(convId, currentDir)
      if (isFail(res)) {
        showToast(res.error, 'error')
        return
      }
      if (res.canceled) {
        return
      }
      if (res.imported.length === 0 && res.failed.length === 0) {
        return
      }
      closePreview()
      saveDirScroll()
      await loadDir(convId, currentDir)
      if (res.imported.length > 0) {
        const renamed = res.imported.filter((f) => f.renamed).length
        let msg = '已上传 ' + res.imported.length.toString() + ' 个文件'
        if (renamed > 0) {
          msg += '（' + renamed.toString() + ' 个重名已自动重命名）'
        }
        showToast(msg)
      }
      if (res.failed.length > 0) {
        const shown = res.failed.slice(0, 2).map((f) => f.name + '：' + f.error).join('；')
        const suffix = res.failed.length > 2 ? ' 等 ' + res.failed.length.toString() + ' 个' : ''
        showToast((res.imported.length > 0 ? '部分文件上传失败：' : '上传失败：') + shown + suffix, 'error')
      }
    } catch (e) {
      showToast('上传失败：' + errMsg(e), 'error')
    } finally {
      setBusy(false)
    }
  }, [busy, closePreview, current, currentDir, loadDir, saveDirScroll, showToast])

  // ===== 行点击分派：目录进入；文本/图片预览；其余交系统默认程序 =====

  const handleActivate = useCallback((entry: FileManagerEntryDto): void => {
    if (busy) {
      return
    }
    if (entry.isDirectory) {
      navigateToDir(entry.path)
      return
    }
    if (isPreviewText(entry.name) || isPreviewImage(entry.name)) {
      void openPreview(entry)
      return
    }
    void handleOpenPath(entry.path)
  }, [busy, handleOpenPath, navigateToDir, openPreview])

  // ===== 筛选 / 排序 =====

  const changeFilter = useCallback((key: ModeFilter): void => {
    if (modeFilter === key) {
      return
    }
    // 对齐上游 setModeFilter：切换筛选后回到主列表顶部
    spacesScrollRef.current = 0
    restoreSpacesRef.current = true
    setModeFilter(key)
  }, [modeFilter])

  const changeSort = useCallback((value: SpaceSort): void => {
    if (sort === value) {
      return
    }
    spacesScrollRef.current = 0
    restoreSpacesRef.current = true
    setSort(value)
  }, [sort])

  // ===== 生命周期副作用 =====

  // 打开：回到主列表并刷新（历史对话可能刚在聊天里新增/删除了文件）
  useEffect(() => {
    if (!open) {
      return
    }
    dirReqRef.current++
    dirRestoreRef.current = null
    dirScrollRef.current = {}
    setView('spaces')
    setCurrent(null)
    setCurrentDir('')
    setEntries([])
    setEntriesTruncated(false)
    setDirError('')
    setDirLoading(false)
    setPreview(null)
    previewTokenRef.current++
    setNameDialog(null)
    setDeleteConfirm(null)
    setBusy(false)
    spacesScrollRef.current = 0
    restoreSpacesRef.current = true
    void loadSpaces()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // 关闭：清理临时弹层状态
  useEffect(() => {
    if (open) {
      return
    }
    previewTokenRef.current++
    setPreview(null)
    setNameDialog(null)
    setDeleteConfirm(null)
    setToast(null)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
  }, [open])

  // Esc：模态优先（预览 → 名称弹窗 → 删除确认 → 目录上级/主列表 → 关闭浮层）
  useEffect(() => {
    if (!open) {
      return
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') {
        return
      }
      event.preventDefault()
      event.stopImmediatePropagation()
      if (preview !== null) {
        closePreview()
        return
      }
      if (nameDialog !== null) {
        if (!nameDialog.busy) {
          setNameDialog(null)
        }
        return
      }
      if (deleteConfirm !== null) {
        if (!deleteConfirm.busy) {
          setDeleteConfirm(null)
        }
        return
      }
      if (busy) {
        return
      }
      if (view === 'files') {
        if (currentDir !== '') {
          goUpLevel()
        } else {
          goToSpaces()
        }
        return
      }
      closeOverlay()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  })

  // 组件卸载 / 关闭时清掉 toast 定时器
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
        toastTimerRef.current = null
      }
    }
  }, [])

  // 主列表滚动还原（返回主列表、切筛选/排序回到顶部）
  useLayoutEffect(() => {
    if (!open || view !== 'spaces') {
      return
    }
    if (!restoreSpacesRef.current) {
      return
    }
    const el = spacesListRef.current
    if (el === null) {
      return
    }
    el.scrollTop = spacesScrollRef.current
    restoreSpacesRef.current = false
  }, [open, view, spaces, modeFilter, sort, spacesLoading])

  // 目录滚动还原：新目录默认顶部；返回上级/刷新时还原该目录上次位置
  useLayoutEffect(() => {
    if (!open || view !== 'files') {
      return
    }
    const pending = dirRestoreRef.current
    if (pending === null || pending !== currentDir) {
      return
    }
    const el = listRef.current
    if (el === null) {
      return
    }
    el.scrollTop = dirScrollRef.current[pending] ?? 0
    dirRestoreRef.current = null
  }, [open, view, currentDir, entries, dirLoading])

  // ===== 渲染 =====

  if (!open) {
    return null
  }

  const visibleSpaces = sortSpaces(spaces.filter((s) => modeFilter === 'all' || s.mode === modeFilter), sort)
  const crumbs: Array<{ label: string; path: string }> = [{ label: '根目录', path: '' }]
  if (currentDir !== '') {
    const parts = currentDir.split('/')
    let accumulated = ''
    for (let i = 0; i < parts.length; i++) {
      accumulated = accumulated === '' ? parts[i] : accumulated + '/' + parts[i]
      crumbs.push({ label: parts[i], path: accumulated })
    }
  }
  const backTitle = view === 'files' ? (currentDir !== '' ? '返回上一级' : '返回文件管理') : '返回对话'
  const headerTitle = view === 'files' && current !== null ? current.title : '文件管理'
  const headerSubtitle = view === 'files' && current !== null
    ? '工作区文件 · ' + modeLabel(current.mode) + (current.isCustom ? ' · 自定义目录' : '') + ' · 与历史对话共用同一份文件'
    : '按历史对话浏览、预览并整理工作区里的文件'
  const spacesEmptyTitle = spaces.length === 0
    ? (spacesLoading ? '正在读取工作区…' : '暂无文件')
    : '当前筛选下暂无文件夹'
  const spacesEmptyHint = spaces.length === 0
    ? '在对话中生成或上传文件后，对应会话的工作区会出现在这里。'
    : '换一个模式筛选，或回到「全部」查看所有历史工作区。'

  return (
    <div className="fm-page" role="dialog" aria-modal="true" aria-label="文件管理">
      <header className="fm-head">
        <div className="fm-headinner">
          <button
            type="button"
            className="fm-back"
            title={backTitle}
            aria-label={backTitle}
            disabled={busy}
            onClick={handleHeaderBack}
          >
            <IconChevronLeft size={20} />
          </button>
          <div className="fm-brandcopy">
            <h1 title={headerTitle}>{headerTitle}</h1>
            <p title={headerSubtitle}>{headerSubtitle}</p>
          </div>
          <div className="fm-headactions">
            <button
              type="button"
              className="fm-iconbtn"
              title="刷新"
              aria-label="刷新"
              disabled={busy || spacesLoading || dirLoading}
              onClick={refreshCurrentView}
            >
              <IconRefresh size={17} />
            </button>
            <button
              type="button"
              className="fm-iconbtn"
              title="关闭文件管理（Esc）"
              aria-label="关闭文件管理"
              disabled={busy}
              onClick={closeOverlay}
            >
              <IconClose size={17} />
            </button>
          </div>
        </div>
      </header>

      <div className="fm-body">
        {view === 'spaces' ? (
          <div className="fm-list" ref={spacesListRef} role="region" aria-label="历史对话工作区列表">
            <div className="fm-toolbar">
              <div className="fm-tabs" role="tablist" aria-label="按对话模式筛选工作区">
                {MODE_FILTERS.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    role="tab"
                    aria-selected={modeFilter === opt.key}
                    className="fm-tab"
                    data-active={modeFilter === opt.key}
                    title={'筛选：' + opt.label}
                    onClick={() => changeFilter(opt.key)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <span className="fm-toolbar__spacer" />
              <label className="fm-sort">
                <span className="fm-sort__label">排序</span>
                <select
                  className="fm-select"
                  aria-label="工作区排序方式"
                  title="工作区排序方式"
                  value={sort}
                  onChange={(e) => changeSort(e.target.value as SpaceSort)}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {spacesError !== '' && spaces.length === 0 ? (
              <div className="fm-empty" role="alert">
                <span className="fm-empty__icon">
                  <IconFileManager size={44} strokeWidth={1.3} />
                </span>
                <p className="fm-empty__title">读取工作区列表失败</p>
                <p className="fm-empty__hint">{spacesError}</p>
                <button type="button" className="btn" onClick={() => void loadSpaces()}>
                  重试
                </button>
              </div>
            ) : visibleSpaces.length === 0 ? (
              <div className="fm-empty">
                <span className="fm-empty__icon">
                  <IconFileManager size={44} strokeWidth={1.3} />
                </span>
                <p className="fm-empty__title">{spacesEmptyTitle}</p>
                <p className="fm-empty__hint">{spacesEmptyHint}</p>
              </div>
            ) : (
              <div className="fm-spaces">
                {visibleSpaces.map((space) => {
                  const metaParts: string[] = ['最近修改 ' + formatTime(space.mtime)]
                  metaParts.push(space.fileCount.toString() + (space.truncated ? '+' : '') + ' 个文件')
                  if (space.dirCount > 0) {
                    metaParts.push(space.dirCount.toString() + ' 个文件夹')
                  }
                  if (space.totalSize > 0) {
                    metaParts.push(formatSize(space.totalSize) + (space.truncated ? '+' : ''))
                  }
                  return (
                    <button
                      key={space.conversationId}
                      type="button"
                      className="fm-space"
                      title={'打开「' + space.title + '」的工作区文件'}
                      aria-label={'打开工作区：' + space.title}
                      disabled={busy}
                      onClick={() => enterSpace(space)}
                    >
                      <span className="fm-space__icon">
                        <IconFolder size={20} />
                      </span>
                      <span className="fm-space__body">
                        <span className="fm-space__title">{space.title}</span>
                        <span className="fm-space__meta">
                          <span className="fm-tag" data-mode={space.mode}>
                            {modeLabel(space.mode)}
                          </span>
                          {space.isCustom ? <span className="fm-tag fm-tag--muted">自定义目录</span> : null}
                          <span className="fm-meta__item">{metaParts.join(' · ')}</span>
                        </span>
                      </span>
                      <span className="fm-space__chevron">
                        <IconChevronRight size={17} />
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="fm-filesbar">
              <button
                type="button"
                className="fm-linkbtn"
                title="返回文件管理主列表（全部工作区）"
                aria-label="返回文件管理主列表"
                disabled={busy}
                onClick={goToSpaces}
              >
                <IconChevronLeft size={14} />
                全部工作区
              </button>
            </div>
            <nav className="fm-crumbwrap" aria-label="当前路径">
              {crumbs.map((crumb, index) => {
                const isCurrent = index === crumbs.length - 1
                return (
                  <span className="fm-crumb" key={crumb.path === '' ? '__root__' : crumb.path}>
                    {index > 0 ? <IconChevronRight size={12} className="fm-crumb__sep" /> : null}
                    <button
                      type="button"
                      className="fm-crumb__btn"
                      data-current={isCurrent}
                      title={crumb.path === '' ? '工作区根目录' : '进入 ' + crumb.path}
                      aria-current={isCurrent ? 'location' : undefined}
                      disabled={busy || isCurrent}
                      onClick={() => navigateToDir(crumb.path)}
                    >
                      {crumb.label}
                    </button>
                  </span>
                )
              })}
            </nav>
            <div className="fm-toolbar fm-toolbar--files">
              <button
                type="button"
                className="btn btn--sm"
                title="上传文件到当前目录（重名自动追加序号，不覆盖）"
                onClick={() => void handleUpload()}
                disabled={busy || current === null}
              >
                <IconUpload size={14} />
                上传
              </button>
              <button
                type="button"
                className="btn btn--sm"
                title="在当前目录新建文件夹"
                onClick={requestCreateFolder}
                disabled={busy || current === null}
              >
                <IconFolderPlus size={14} />
                新建文件夹
              </button>
              <button
                type="button"
                className="btn btn--sm"
                title="把整个工作区打包为 ZIP 导出（AIGC 开关打开时文本副本带标识并在包根附说明文件）"
                onClick={() => void handleExportPath('')}
                disabled={busy || current === null}
              >
                <IconDownload size={14} />
                导出工作区
              </button>
              <span className="fm-toolbar__spacer" />
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                title="在系统文件管理器中定位当前文件夹"
                onClick={() => void handleRevealPath(currentDir)}
                disabled={busy || current === null}
              >
                <IconReveal size={14} />
                在文件夹中显示
              </button>
            </div>

            <div
              className="fm-list fm-list--files"
              ref={listRef}
              role="region"
              aria-label="当前目录文件列表"
              aria-busy={dirLoading}
            >
              {dirLoading && entries.length === 0 ? (
                <div className="fm-empty">
                  <p className="fm-empty__title">正在读取目录…</p>
                </div>
              ) : dirError !== '' ? (
                <div className="fm-empty" role="alert">
                  <span className="fm-empty__icon">
                    <IconFolder size={44} strokeWidth={1.3} />
                  </span>
                  <p className="fm-empty__title">无法读取当前目录</p>
                  <p className="fm-empty__hint">{dirError}</p>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => {
                      if (current !== null && !busy) {
                        saveDirScroll()
                        void loadDir(current.conversationId, currentDir)
                      }
                    }}
                  >
                    重试
                  </button>
                </div>
              ) : entries.length === 0 ? (
                <div className="fm-empty">
                  <span className="fm-empty__icon">
                    <IconFolder size={44} strokeWidth={1.3} />
                  </span>
                  <p className="fm-empty__title">{currentDir === '' ? '暂无文件' : '空文件夹'}</p>
                  <p className="fm-empty__hint">
                    {currentDir === ''
                      ? '可以上传文件或新建文件夹，也可以回到对话里让助手生成内容。'
                      : '当前文件夹是空的，可以上传文件或新建子文件夹。'}
                  </p>
                </div>
              ) : (
                <div className="fm-rows">
                  {entries.map((entry) => (
                    <FileManagerEntryRow
                      key={entry.path}
                      entry={entry}
                      busy={busy}
                      onActivate={handleActivate}
                      onEnter={(item) => navigateToDir(item.path)}
                      onPreview={(item) => void openPreview(item)}
                      onOpen={(item) => void handleOpenPath(item.path)}
                      onExport={(item) => void handleExportPath(item.path)}
                      onReveal={(item) => void handleRevealPath(item.path)}
                      onRename={requestRename}
                      onDelete={requestDelete}
                    />
                  ))}
                </div>
              )}
              {entriesTruncated && entries.length > 0 ? (
                <p className="fm-truncated">当前目录条目较多，仅显示前 {entriesLimit} 项</p>
              ) : null}
            </div>
          </>
        )}
      </div>

      {/* ===== 页内预览浮层（文本 / 常见图片） ===== */}
      {preview !== null ? (
        <div className="fm-preview" role="dialog" aria-modal="true" aria-label={'预览 ' + preview.title}>
          <div className="fm-preview__head">
            <span className="fm-preview__icon">{workspaceFileIcon(preview.title, 18)}</span>
            <span className="fm-preview__titles">
              <strong title={preview.title}>{preview.title}</strong>
              <small>{preview.loading ? '正在加载…' : preview.note}</small>
            </span>
            <span className="fm-preview__actions">
              <button
                type="button"
                className="btn btn--sm"
                title="用系统默认程序打开"
                onClick={() => void handleOpenPath(preview.path)}
                disabled={busy || preview.loading}
              >
                <IconExternal size={13} />
                打开
              </button>
              <button
                type="button"
                className="btn btn--sm"
                title="导出/另存为副本（不改原文件；AIGC 开关打开时文本副本带标识）"
                onClick={() => void handleExportPath(preview.path)}
                disabled={busy || preview.loading}
              >
                <IconDownload size={13} />
                导出
              </button>
              <button
                type="button"
                className="btn btn--sm"
                title="在文件夹中显示"
                onClick={() => void handleRevealPath(preview.path)}
                disabled={busy || preview.loading}
              >
                <IconReveal size={13} />
                在文件夹中显示
              </button>
              <button
                type="button"
                className="icon-btn"
                title="关闭预览（Esc）"
                aria-label="关闭预览"
                onClick={closePreview}
              >
                <IconClose size={16} />
              </button>
            </span>
          </div>
          <div className="fm-preview__body">
            {preview.loading ? (
              <div className="fm-preview__loading">正在加载…</div>
            ) : preview.kind === 'text' ? (
              <>
                {preview.truncated ? (
                  <div className="fm-preview__banner">
                    仅预览前 {formatLimit(preview.limit)}（文件共 {formatSize(preview.size)}），完整内容请用系统默认程序打开或导出
                  </div>
                ) : null}
                <pre className="fm-preview__text">{preview.text === '' ? '（空文件）' : preview.text}</pre>
              </>
            ) : preview.error !== '' ? (
              <div className="fm-preview__error" role="alert">
                {preview.error}
              </div>
            ) : (
              <div className="fm-preview__imagewrap">
                <img
                  className="fm-preview__image"
                  src={preview.dataUrl}
                  alt={preview.title}
                  onError={() =>
                    setPreview((p) =>
                      p !== null && p.kind === 'image'
                        ? { ...p, error: '图片无法显示：文件可能已损坏或不是受支持的图片格式，可尝试用系统默认程序打开' }
                        : p
                    )
                  }
                />
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* ===== 新建文件夹 / 重命名弹窗 ===== */}
      {nameDialog !== null ? (
        <div
          className="fm-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !nameDialog.busy) {
              setNameDialog(null)
            }
          }}
        >
          <form
            className="fm-modal"
            role="dialog"
            aria-modal="true"
            aria-label={nameDialog.title}
            onSubmit={(e) => {
              e.preventDefault()
              void submitNameDialog()
            }}
          >
            <h2 className="fm-modal__title">{nameDialog.title}</h2>
            <p className="fm-modal__desc">
              {nameDialog.mode === 'mkdir'
                ? '在' + (currentDir === '' ? '工作区根目录' : '「' + baseName(currentDir) + '」') + '下新建文件夹。'
                : '请输入「' + baseName(nameDialog.targetRel) + '」的新名称；只改名称，不移动位置。'}
            </p>
            <label className="fm-field">
              <span className="fm-field__label">名称</span>
              <input
                className="fm-input"
                type="text"
                value={nameDialog.value}
                maxLength={120}
                autoFocus
                spellCheck={false}
                placeholder={nameDialog.mode === 'mkdir' ? '输入文件夹名称' : '输入新名称'}
                aria-label="名称"
                aria-invalid={nameDialog.error !== ''}
                disabled={nameDialog.busy}
                onFocus={(e) => {
                  if (nameDialog.mode === 'rename') {
                    e.currentTarget.select()
                  }
                }}
                onChange={(e) =>
                  setNameDialog((d) => (d === null ? d : { ...d, value: e.target.value, error: '' }))
                }
              />
            </label>
            {nameDialog.error !== '' ? (
              <p className="fm-modal__error" role="alert">
                {nameDialog.error}
              </p>
            ) : (
              <p className="fm-modal__hint">名称不能为空，不能包含 / 与 Windows 非法字符，且不能与当前目录已有条目重名。</p>
            )}
            <div className="fm-modal__actions">
              <button
                type="button"
                className="btn"
                disabled={nameDialog.busy}
                onClick={() => setNameDialog(null)}
              >
                取消
              </button>
              <button type="submit" className="btn btn--primary" disabled={nameDialog.busy}>
                {nameDialog.busy ? '处理中…' : nameDialog.confirmLabel}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* ===== 删除二次确认 ===== */}
      {deleteConfirm !== null ? (
        <div
          className="fm-modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleteConfirm.busy) {
              setDeleteConfirm(null)
            }
          }}
        >
          <div
            className="fm-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="fm-delete-title"
            aria-describedby="fm-delete-desc"
          >
            <h2 className="fm-modal__title" id="fm-delete-title">
              删除{deleteConfirm.isDirectory ? '文件夹' : '文件'}
            </h2>
            <p className="fm-modal__desc" id="fm-delete-desc">
              {deleteConfirm.isDirectory
                ? '将删除文件夹「' + deleteConfirm.name + '」及其中的全部内容，且不可恢复。确定继续吗？'
                : '将删除文件「' + deleteConfirm.name + '」，且不可恢复。确定继续吗？'}
            </p>
            {deleteConfirm.error !== '' ? (
              <p className="fm-modal__error" role="alert">
                {deleteConfirm.error}
              </p>
            ) : (
              <p className="fm-modal__hint">删除只作用于这个工作区目录；对应的历史对话仍在，聊天中的文件列表会随之刷新。</p>
            )}
            <div className="fm-modal__actions">
              <button
                type="button"
                className="btn"
                disabled={deleteConfirm.busy}
                onClick={() => setDeleteConfirm(null)}
              >
                取消
              </button>
              <button
                type="button"
                className="btn btn--primary fm-btn--danger"
                disabled={deleteConfirm.busy}
                onClick={() => void confirmDelete()}
              >
                {deleteConfirm.busy ? '删除中…' : '删除'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* ===== 页内 toast（叠在整页浮层之上；不依赖全局 Notice 的层级） ===== */}
      {toast !== null ? (
        <div className="fm-toast" data-level={toast.level} role="status" aria-live="polite">
          {toast.text}
        </div>
      ) : null}
    </div>
  )
}

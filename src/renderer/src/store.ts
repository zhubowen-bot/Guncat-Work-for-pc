// 渲染进程状态镜像（9.0 Codex 版）。
//
// 主进程是业务权威，这里只保存「展示所需」的投影：
// 会话摘要列表、当前会话的完整消息（含 Codex 时间线条目）、运行态、
// 审批队列与工作区清单。所有变更来自 (a) 用户操作的 invoke 返回，或 (b) 主进程推来的事件。
import { create } from 'zustand'
import { useSyncExternalStore } from 'react'
import { useSpeech } from './speech/speechStore'
import { applyThemeMode, normalizeThemeMode, readThemeMode, type ThemeMode } from './theme'
import type {
  AgentMode,
  AppSettingsDto,
  CodexApprovalDto,
  CodexItemDto,
  CodexSettingsDto,
  CodexStatusDto,
  ConversationDto,
  ConversationStatsDto,
  ConversationSummaryDto,
  GuncatEvent,
  MessageDto,
  WorkArtifactsDto,
  WorkspaceEntryDto
} from '@ipc/contract'

export interface Notice {
  level: 'info' | 'warn' | 'error'
  text: string
  at: number
}

export interface ConfirmOptions {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

export interface ConfirmRequest {
  title: string
  message: string
  confirmLabel: string
  cancelLabel: string
  danger: boolean
  resolve: (ok: boolean) => void
}

const PREF_MODE = 'guncat_last_mode'

export function modeLabel(mode: string): string {
  return mode === 'interactive' ? '交互模式' : '工作模式'
}

export function modeHint(mode: string): string {
  return mode === 'interactive'
    ? '一句话进来，一张能操作的界面出去'
    : 'Codex 工作台：调用内置工具、读写工作区，完成长程任务'
}

interface State {
  ready: boolean
  summaries: ConversationSummaryDto[]
  activeId: string | null
  active: ConversationDto | null
  mode: AgentMode
  /** 当前会话是否正在运行（由 runningIds 派生，供界面直接用） */
  running: boolean
  /** 各会话的运行态：切走/新建对话不丢，后台会话继续跑；切回时恢复「运行中」 */
  runningIds: Record<string, boolean>
  settings: AppSettingsDto | null
  codexStatus: CodexStatusDto | null
  /** 挂起的 Codex 审批（所有会话；界面按当前会话过滤） */
  approvals: CodexApprovalDto[]
  /** 输入区待发送的图片绝对路径 */
  pendingImages: string[]
  workspace: WorkspaceEntryDto[]
  stats: ConversationStatsDto | null
  artifacts: WorkArtifactsDto | null
  notice: Notice | null
  /** 应用内确认弹窗的当前请求（ConfirmDialog 渲染；Promise 接口见 confirm） */
  confirmRequest: ConfirmRequest | null
  settingsOpen: boolean
  workspaceOpen: boolean
  fileManagerOpen: boolean
  usageOpen: boolean
  tableOcrOpen: boolean
  lightboxUrl: string
  workspacePreview: { conversationId: string; path: string } | null
  scrollFreezeUntil: number
  pendingDraft: { text: string; at: number } | null
  /** 外观主题（设置 → 外观） */
  themeMode: ThemeMode

  init(): Promise<void>
  reloadSummaries(): Promise<void>
  selectConversation(id: string): Promise<void>
  createConversation(mode?: AgentMode): Promise<ConversationDto>
  deleteConversation(id: string): Promise<void>
  setMode(mode: AgentMode): Promise<void>
  openSettings(open: boolean): void
  openUsage(open: boolean): void
  openFileManager(open: boolean): void
  toggleWorkspace(open?: boolean): void
  openTableOcr(open: boolean): void
  openLightbox(url: string): void
  openWorkspaceFile(path: string): void
  closeWorkspaceFile(): void
  freezeAutoScroll(ms: number): void
  reloadSettings(): Promise<void>
  setThemeMode(mode: ThemeMode): void
  saveCodexSettings(dto: Partial<CodexSettingsDto>): Promise<CodexSettingsDto | null>
  restartCodex(): Promise<void>
  send(text: string, imagePaths?: string[]): Promise<void>
  abort(): Promise<void>
  answerApproval(requestId: string, decision: string, answers?: Record<string, string[]>): Promise<void>
  dismissApproval(requestId: string): void
  pickImages(): Promise<void>
  removePendingImage(path: string): void
  clearPendingImages(): void
  patchMessageContent(messageId: string, content: string): Promise<void>
  loadWorkspace(): Promise<void>
  loadStats(): Promise<void>
  loadArtifacts(): Promise<void>
  deleteWorkspaceEntry(path: string): Promise<void>
  clearWorkspace(): Promise<void>
  exportWorkspace(): Promise<void>
  openWorkspaceFolder(): Promise<void>
  pushNotice(level: Notice['level'], text: string): void
  dismissNotice(): void
  confirm(options: ConfirmOptions): Promise<boolean>
  answerConfirm(ok: boolean): Promise<void>
  fillDraft(text: string): void
  consumeDraft(): void
  dropFiles(paths: string[]): Promise<void>
  intakeFiles(paths: string[]): Promise<void>
  pickWorkspaceFiles(): Promise<void>
}

function upsertItem(list: CodexItemDto[] | undefined, item: CodexItemDto): CodexItemDto[] {
  const current = list === undefined ? [] : list.slice()
  const index = current.findIndex((it) => it.id === item.id)
  if (index >= 0) {
    current[index] = { ...current[index], ...item }
  } else {
    current.push(item)
  }
  return current
}

function summaryOf(conv: ConversationDto): ConversationSummaryDto {
  const last = conv.messages[conv.messages.length - 1]
  const preview =
    last === undefined
      ? ''
      : (last.displayContent !== '' ? last.displayContent : last.content).slice(0, 80)
  return {
    id: conv.id,
    title: conv.title,
    agentId: conv.agentId,
    mode: conv.mode,
    updatedAt: last?.timestamp ?? conv.createdAt,
    messageCount: conv.messages.length,
    lastPreview: preview
  }
}

function patchMessage(
  state: State,
  conversationId: string,
  messageId: string,
  mutator: (m: MessageDto) => MessageDto
): Partial<State> {
  if (state.active === null || state.active.id !== conversationId) {
    return {}
  }
  return {
    active: {
      ...state.active,
      messages: state.active.messages.map((m) => (m.id === messageId ? mutator(m) : m))
    }
  }
}

function applyEvent(state: State, event: GuncatEvent): Partial<State> {
  switch (event.type) {
    case 'conversation:created':
      return {
        summaries: [
          summaryOf(event.conversation),
          ...state.summaries.filter((s) => s.id !== event.conversation.id)
        ],
        activeId: event.conversation.id,
        active: event.conversation,
        mode: event.conversation.mode === 'interactive' ? 'interactive' : 'work',
        running: state.runningIds[event.conversation.id] === true
      }
    case 'conversation:sync': {
      const summaries = state.summaries.map((s) =>
        s.id === event.conversation.id ? summaryOf(event.conversation) : s
      )
      if (state.active === null || state.active.id !== event.conversation.id) {
        return { summaries }
      }
      return { active: event.conversation, summaries }
    }
    case 'conversation:deleted': {
      const summaries = state.summaries.filter((s) => s.id !== event.conversationId)
      const wasActive = state.activeId === event.conversationId
      const runningIds = { ...state.runningIds }
      delete runningIds[event.conversationId]
      return {
        summaries,
        runningIds,
        activeId: wasActive ? null : state.activeId,
        active: wasActive ? null : state.active,
        running: wasActive ? false : state.running,
        approvals: state.approvals.filter((a) => a.conversationId !== event.conversationId)
      }
    }
    case 'conversation:title':
      return {
        summaries: state.summaries.map((s) =>
          s.id === event.conversationId ? { ...s, title: event.title } : s
        ),
        active:
          state.active !== null && state.active.id === event.conversationId
            ? { ...state.active, title: event.title }
            : state.active
      }
    case 'message:added': {
      if (state.active === null || state.active.id !== event.conversationId) {
        return {}
      }
      return { active: { ...state.active, messages: [...state.active.messages, event.message] } }
    }
    case 'message:patched':
      return patchMessage(state, event.conversationId, event.messageId, (m) => ({ ...m, ...event.patch }))
    case 'codex:item':
      return patchMessage(state, event.conversationId, event.messageId, (m) => ({
        ...m,
        codexItems: upsertItem(m.codexItems, event.item)
      }))
    case 'codex:approval': {
      // 后台会话的审批也收下（切回去还能看到并处理），界面按当前会话过滤展示
      if (state.approvals.some((a) => a.requestId === event.approval.requestId)) {
        return {}
      }
      return { approvals: [...state.approvals, event.approval] }
    }
    case 'codex:approval-done':
      return { approvals: state.approvals.filter((a) => a.requestId !== event.requestId) }
    case 'codex:status':
      return { codexStatus: event.status }
    case 'turn:started': {
      const runningIds = { ...state.runningIds, [event.conversationId]: true }
      return {
        runningIds,
        running: state.active !== null && state.active.id === event.conversationId ? true : state.running
      }
    }
    case 'turn:finished': {
      const runningIds = { ...state.runningIds }
      delete runningIds[event.conversationId]
      return {
        runningIds,
        running: state.active !== null && state.active.id === event.conversationId ? false : state.running
      }
    }
    case 'notice':
      return { notice: { level: event.level, text: event.text, at: Date.now() } }
    default:
      return {}
  }
}

const store = create<State>((set, get) => {
  async function refreshSummaries(): Promise<void> {
    const summaries = await window.guncat.conversations.list()
    set({ summaries })
  }

  function activeProfileHasKey(): boolean {
    const codex = get().settings?.codex
    if (codex === undefined || codex === null) {
      return false
    }
    const profile =
      codex.profiles.find((p) => p.id === codex.activeProfileId) ?? codex.profiles[0]
    return profile !== undefined && profile.apiKey.trim() !== '' && profile.baseUrl.trim() !== '' && profile.model.trim() !== ''
  }

  return {
    ready: false,
    summaries: [],
    activeId: null,
    active: null,
    mode: 'interactive',
    running: false,
    runningIds: {},
    settings: null,
    codexStatus: null,
    approvals: [],
    pendingImages: [],
    workspace: [],
    stats: null,
    artifacts: null,
    notice: null,
    confirmRequest: null,
    settingsOpen: false,
    workspaceOpen: true,
    fileManagerOpen: false,
    usageOpen: false,
    tableOcrOpen: false,
    lightboxUrl: '',
    workspacePreview: null,
    scrollFreezeUntil: 0,
    pendingDraft: null,
    themeMode: readThemeMode(),

    async init() {
      window.guncat.onEvent((event: GuncatEvent) => {
        set((state) => applyEvent(state, event))
        if (event.type === 'workspace:changed' && get().activeId === event.conversationId) {
          void get().loadWorkspace()
        }
        if (event.type === 'turn:finished') {
          void refreshSummaries()
          if (get().activeId === event.conversationId) {
            void get().loadWorkspace()
            void get().loadStats()
          }
        }
        if (event.type === 'conversation:title') {
          void refreshSummaries()
        }
      })
      await Promise.all([useSpeech.getState().init()])
      const [settings, summaries, codexStatus] = await Promise.all([
        window.guncat.settings.load(),
        window.guncat.conversations.list(),
        window.guncat.codex.status().catch((): CodexStatusDto | null => null)
      ])
      const savedConvId = settings.prefs?.['guncat_current_conv'] ?? ''
      const savedMode = settings.prefs?.[PREF_MODE] ?? ''
      const initialMode: AgentMode = savedMode === 'work' ? 'work' : 'interactive'
      set({
        settings,
        summaries,
        codexStatus,
        ready: true,
        mode: initialMode,
        settingsOpen: settings.codex.profiles.length === 0
      })
      const saved = summaries.find((s) => s.id === savedConvId)
      if (saved !== undefined) {
        await get().selectConversation(saved.id)
      } else if (summaries.length > 0) {
        await get().selectConversation(summaries[0].id)
      } else {
        await get().createConversation(initialMode)
      }
    },

    async reloadSummaries() {
      await refreshSummaries()
    },

    async selectConversation(id) {
      const conv = await window.guncat.conversations.get(id)
      if (conv === null) {
        set({ activeId: null, active: null })
        return
      }
      void window.guncat.settings.saveString('guncat_current_conv', id)
      const mode: AgentMode = conv.mode === 'interactive' ? 'interactive' : 'work'
      set({
        activeId: id,
        active: conv,
        mode,
        // 切回正在后台运行的会话：恢复「运行中」状态（任务是并行的，切换不会中断）
        running: get().runningIds[id] === true
      })
      await get().loadWorkspace()
      void get().loadStats()
    },

    async createConversation(modeArg) {
      const mode: AgentMode = modeArg ?? get().mode
      const current = get().active
      if (
        current !== null &&
        current.mode === mode &&
        current.messages.length === 0 &&
        get().workspace.length === 0 &&
        get().workspacePreview === null
      ) {
        // 同模式的空草稿直接复用
        return current
      }
      const conv = await window.guncat.conversations.create(mode, mode)
      set((s) => ({
        summaries: [summaryOf(conv), ...s.summaries.filter((x) => x.id !== conv.id)],
        activeId: conv.id,
        active: conv,
        mode,
        running: s.runningIds[conv.id] === true
      }))
      void window.guncat.settings.saveString('guncat_current_conv', conv.id)
      void window.guncat.settings.saveString(PREF_MODE, mode)
      await get().loadWorkspace()
      set({ stats: null })
      return conv
    },

    async deleteConversation(id) {
      if (get().runningIds[id] === true) {
        try {
          await window.guncat.codex.abort(id)
        } catch {
          // 忽略：会话照样删
        }
      }
      await window.guncat.conversations.remove(id)
      const remaining = get().summaries.filter((s) => s.id !== id)
      set({ summaries: remaining })
      if (get().activeId === id) {
        if (remaining.length > 0) {
          await get().selectConversation(remaining[0].id)
        } else {
          set({ activeId: null, active: null, workspace: [], approvals: [] })
          await get().createConversation(get().mode)
        }
      }
    },

    async setMode(mode) {
      if (mode === get().mode) {
        return
      }
      // 多任务并行：切模式只是切换到该模式的会话，不打断后台仍在运行的任务
      const latest = get().summaries.find((s) => s.mode === mode)
      if (latest !== undefined) {
        await get().selectConversation(latest.id)
      } else {
        await get().createConversation(mode)
      }
      void window.guncat.settings.saveString(PREF_MODE, mode)
    },

    openSettings(open) {
      set({ settingsOpen: open })
    },

    openUsage(open) {
      set({ usageOpen: open })
    },

    openFileManager(open) {
      set({ fileManagerOpen: open })
      if (!open) {
        void get().loadWorkspace()
      }
    },

    toggleWorkspace(open) {
      set((state) => ({ workspaceOpen: open ?? !state.workspaceOpen }))
    },

    openTableOcr(open) {
      set({ tableOcrOpen: open })
    },

    openLightbox(url) {
      set({ lightboxUrl: url })
    },

    openWorkspaceFile(path) {
      const conversationId = get().activeId
      if (conversationId === null) {
        return
      }
      set({ workspacePreview: { conversationId, path } })
    },

    closeWorkspaceFile() {
      set({ workspacePreview: null })
    },

    freezeAutoScroll(ms) {
      set({ scrollFreezeUntil: Date.now() + ms })
    },

    async reloadSettings() {
      const settings = await window.guncat.settings.load()
      set({ settings })
    },

    setThemeMode(mode) {
      const next = normalizeThemeMode(mode)
      applyThemeMode(next)
      set({ themeMode: next })
    },

    async saveCodexSettings(dto) {
      try {
        const saved = await window.guncat.settings.saveCodex(dto as CodexSettingsDto)
        await get().reloadSettings()
        void window.guncat.codex
          .status()
          .then((status: CodexStatusDto) => {
            set({ codexStatus: status })
          })
          .catch((): void => undefined)
        return saved
      } catch (e) {
        get().pushNotice('error', `保存设置失败：${e instanceof Error ? e.message : String(e)}`)
        return null
      }
    },

    async restartCodex() {
      try {
        const status = await window.guncat.codex.restart()
        set({ codexStatus: status })
        get().pushNotice(status.ready ? 'info' : 'error', status.ready ? 'Codex 引擎已重启' : status.error)
      } catch (e) {
        get().pushNotice('error', `重启 Codex 失败：${e instanceof Error ? e.message : String(e)}`)
      }
    },

    async send(text, imagePaths) {
      const trimmed = text.trim()
      const images = imagePaths ?? get().pendingImages
      if (trimmed === '' && images.length === 0) {
        return
      }
      if (!activeProfileHasKey()) {
        get().pushNotice('warn', '请先在「设置 -> 模型与供应商」里选择或配置一个可用方案（需填 API Key）')
        set({ settingsOpen: true })
        return
      }
      let activeId = get().activeId
      if (activeId === null) {
        const conv = await get().createConversation()
        activeId = conv.id
      }
      if (imagePaths === undefined) {
        set({ pendingImages: [] })
      }
      set((s) => ({
        running: true,
        runningIds: { ...s.runningIds, [activeId as string]: true }
      }))
      try {
        await window.guncat.codex.send({ conversationId: activeId, text: trimmed, imagePaths: images })
      } catch (e) {
        set((s) => {
          const runningIds = { ...s.runningIds }
          delete runningIds[activeId as string]
          return { runningIds, running: s.activeId === activeId ? false : s.running }
        })
        const message = e instanceof Error ? e.message : String(e)
        get().pushNotice('error', message)
        if (message.indexOf('供应商') >= 0 || message.indexOf('API Key') >= 0) {
          set({ settingsOpen: true })
        }
        await refreshSummaries()
      }
    },

    async abort() {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      try {
        await window.guncat.codex.abort(activeId)
      } catch (e) {
        get().pushNotice('error', `中止失败：${e instanceof Error ? e.message : String(e)}`)
      }
    },

    async answerApproval(requestId, decision, answers) {
      set((s) => ({ approvals: s.approvals.filter((a) => a.requestId !== requestId) }))
      try {
        const ok = await window.guncat.codex.answerApproval({ requestId, decision, answers })
        if (!ok) {
          get().pushNotice('warn', '这条审批已经结束')
        }
      } catch (e) {
        get().pushNotice('error', `提交审批失败：${e instanceof Error ? e.message : String(e)}`)
      }
    },

    dismissApproval(requestId) {
      set((s) => ({ approvals: s.approvals.filter((a) => a.requestId !== requestId) }))
    },

    async pickImages() {
      try {
        const paths = await window.guncat.codex.pickImages()
        if (paths.length === 0) {
          return
        }
        set((s) => {
          const seen = new Set(s.pendingImages)
          return { pendingImages: [...s.pendingImages, ...paths.filter((p) => !seen.has(p))] }
        })
      } catch (e) {
        get().pushNotice('error', `选择图片失败：${e instanceof Error ? e.message : String(e)}`)
      }
    },

    removePendingImage(path) {
      set((s) => ({ pendingImages: s.pendingImages.filter((p) => p !== path) }))
    },

    clearPendingImages() {
      set({ pendingImages: [] })
    },

    async patchMessageContent(messageId, content) {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      await window.guncat.chat.patchMessage(activeId, messageId, content)
    },

    async loadWorkspace() {
      const activeId = get().activeId
      if (activeId === null) {
        set({ workspace: [] })
        return
      }
      try {
        set({ workspace: await window.guncat.workspace.list(activeId) })
      } catch {
        set({ workspace: [] })
      }
    },

    async loadStats() {
      const activeId = get().activeId
      if (activeId === null) {
        set({ stats: null })
        return
      }
      try {
        set({ stats: await window.guncat.stats(activeId) })
      } catch {
        set({ stats: null })
      }
    },

    async loadArtifacts() {
      const activeId = get().activeId
      if (activeId === null) {
        set({ artifacts: null })
        return
      }
      try {
        set({ artifacts: await window.guncat.artifacts(activeId) })
      } catch {
        set({ artifacts: null })
      }
    },

    async deleteWorkspaceEntry(path) {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      await window.guncat.workspace.remove(activeId, path)
      await get().loadWorkspace()
    },

    async clearWorkspace() {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      // 应用内确认（不再用 Electron 原生 message box：系统模态关闭后窗口会丢失焦点/点击）
      const ok = await get().confirm({
        title: '清空工作区',
        message: '将删除工作区中的全部文件，该操作不可恢复。确定继续吗？',
        confirmLabel: '清空',
        cancelLabel: '取消',
        danger: true
      })
      if (!ok) {
        return
      }
      const result = await window.guncat.workspace.clear(activeId)
      if (result.cleared) {
        await get().loadWorkspace()
        get().pushNotice('info', '工作区已清空')
      }
    },

    async exportWorkspace() {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      const result = await window.guncat.workspace.exportZip(activeId)
      if (result.saved) {
        get().pushNotice('info', `已导出到 ${result.path ?? ''}`)
      }
    },

    async openWorkspaceFolder() {
      const activeId = get().activeId
      if (activeId === null) {
        return
      }
      await window.guncat.workspace.openInFolder(activeId)
    },

    pushNotice(level, text) {
      set({ notice: { level, text, at: Date.now() } })
    },

    dismissNotice() {
      set({ notice: null })
    },

    confirm(options) {
      const existing = get().confirmRequest
      if (existing !== null) {
        existing.resolve(false)
      }
      return new Promise<boolean>((resolve) => {
        set({
          confirmRequest: {
            title: options.title,
            message: options.message,
            confirmLabel: options.confirmLabel ?? '确定',
            cancelLabel: options.cancelLabel ?? '取消',
            danger: options.danger === true,
            resolve
          }
        })
      })
    },

    async answerConfirm(ok) {
      const current = get().confirmRequest
      if (current === null) {
        return
      }
      set({ confirmRequest: null })
      current.resolve(ok)
    },

    fillDraft(text) {
      set({ pendingDraft: { text, at: Date.now() } })
    },

    consumeDraft() {
      set({ pendingDraft: null })
    },

    async dropFiles(paths) {
      await get().intakeFiles(paths)
    },

    async intakeFiles(paths) {
      if (paths.length === 0) {
        return
      }
      let activeId = get().activeId
      if (activeId === null) {
        const conv = await get().createConversation()
        activeId = conv.id
      }
      try {
        const result = await window.guncat.intake.importPaths(activeId, paths)
        await get().loadWorkspace()
        if (result.imported > 0 && !get().workspaceOpen) {
          set({ workspaceOpen: true })
        }
        const parts: string[] = []
        if (result.imported > 0) {
          parts.push(`已导入 ${result.imported} 个文件到工作区：${result.names.join('、')}`)
        }
        if (result.failed.length > 0) {
          parts.push(`${result.failed.length} 个未导入`)
        }
        get().pushNotice(
          result.imported > 0 ? 'info' : 'warn',
          parts.join('；') || '没有可导入的文件'
        )
      } catch (e) {
        get().pushNotice('error', `导入失败：${String(e)}`)
      }
    },

    async pickWorkspaceFiles() {
      let activeId = get().activeId
      if (activeId === null) {
        const conv = await get().createConversation()
        activeId = conv.id
      }
      try {
        const result = await window.guncat.intake.pickFiles(activeId)
        if (result.canceled) {
          return
        }
        await get().loadWorkspace()
        const parts: string[] = []
        if (result.imported > 0) {
          parts.push(`已导入 ${result.imported} 个文件：${result.names.join('、')}`)
        }
        if (result.failed.length > 0) {
          parts.push(`${result.failed.length} 个未导入`)
        }
        get().pushNotice(
          result.imported > 0 ? 'info' : 'warn',
          parts.join('；') || '没有可导入的文件'
        )
      } catch (e) {
        get().pushNotice('error', `上传失败：${String(e)}`)
      }
    }
  }
})

// 与 zustand 默认 hook 等价，但 SSR 的 getServerSnapshot 也读当前状态（无头渲染测试需要）。
function useStoreHook<T>(selector: (state: State) => T): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getState()),
    () => selector(store.getState())
  )
}

export const useStore = Object.assign(useStoreHook, {
  getState: store.getState,
  setState: store.setState,
  subscribe: store.subscribe,
  getInitialState: store.getInitialState
})

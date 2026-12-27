// CodexService：把 Codex CLI（app-server）接成电脑版的 Agent 引擎（9.0）。
//
// 职责：
//   - 启动 / 重启内置 codex.exe 的 app-server（独立 CODEX_HOME + 本地 Office MCP 桥）；
//   - 会话 ↔ Codex thread 的映射（thread/start、thread/resume、turn/start、turn/steer、turn/interrupt）；
//   - 把 app-server 的通知归一成界面事件（流式文本 / 推理 / 命令执行 / 文件改动 / MCP 调用 / 联网搜索 / 计划）；
//   - 把 Codex 的审批请求（命令执行 / 文件改动 / 提问）转发给渲染层并回传决定；
//   - 把每轮的 token 用量交给宿主记入用量账本。
import fs from 'node:fs'
import path from 'node:path'
import { resource } from '@core/platform/appPaths'
import { AigcMark } from '@core/common/AigcMark'
import { generateMessageId } from '@core/common/Utils'
import {
  activeCodexProfile,
  codexEffectiveSandboxMode,
  codexEffortForInteractive,
  codexEffortForWork,
  codexModelReasoningLevels,
  codexSandboxPolicy
} from '@core/model/CodexProfile'
import { CodexInteractivePrompt } from '@core/codex/CodexInteractivePrompt'
import { Conversation } from '@core/model/Conversation'
import { Message } from '@core/model/Message'
import type {
  CodexApprovalDto,
  CodexItemDto,
  CodexSettingsDto,
  CodexStatusDto,
  GuncatEvent
} from '../../ipc/contract'
import { bootLog } from '../bootlog'
import { CodexAppServer, type JsonRpcId } from './CodexAppServer'
import { CodexConfigStore } from './CodexConfigStore'
import { GuncatMcpServer } from './GuncatMcpServer'

export interface CodexUsageRecord {
  conversationId: string
  startedAt: number
  threadId: string
  turnId: string
  model: string
  inputTokens: number
  cachedInputTokens: number
  cacheWriteInputTokens: number
  outputTokens: number
  reasoningOutputTokens: number
  totalTokens: number
}

export interface CodexHost {
  emit(event: GuncatEvent): void
  findConversation(id: string): Conversation | undefined
  persistConversations(): Promise<void> | void
  workspaceRoot(conversationId: string): string
  onCodexUsage(record: CodexUsageRecord): void
}

interface RunState {
  convId: string
  messageId: string
  threadId: string
  turnId: string
  startedAt: number
  retryNoted: boolean
}

interface PendingApproval {
  rpcId: JsonRpcId
  conversationId: string
  kind: CodexApprovalDto['kind']
}

interface TokenUsageLike {
  totalTokens?: number
  inputTokens?: number
  cachedInputTokens?: number
  cacheWriteInputTokens?: number
  outputTokens?: number
  reasoningOutputTokens?: number
}

const TURN_STATUS_MAP: Record<string, 'ok' | 'error' | 'aborted'> = {
  completed: 'ok',
  interrupted: 'aborted',
  failed: 'error'
}

export class CodexService {
  private readonly host: CodexHost
  private readonly configStore: CodexConfigStore = new CodexConfigStore()
  private readonly mcp: GuncatMcpServer = new GuncatMcpServer()
  private server: CodexAppServer | null = null
  private status: CodexStatusDto
  private initPromise: Promise<void> | null = null
  private threadConv: Map<string, string> = new Map()
  private loadedThreads: Set<string> = new Set()
  private runs: Map<string, RunState> = new Map()
  private runByThread: Map<string, RunState> = new Map()
  private pendingApprovals: Map<string, PendingApproval> = new Map()
  private lastUsage: Map<string, TokenUsageLike> = new Map()

  constructor(host: CodexHost) {
    this.host = host
    this.status = {
      ready: false,
      state: 'stopped',
      binaryPath: CodexService.resolveBinaryPath(),
      version: CodexService.readBundledVersion(),
      codexHome: this.configStore.codexHome(),
      error: ''
    }
  }

  private static isWindows(): boolean {
    return process.platform === 'win32'
  }

  private static resolveBinaryPath(): string {
    const explicit = process.env.GUNCAT_CODEX_BIN
    if (explicit !== undefined && explicit.trim() !== '') {
      return explicit.trim()
    }
    const bundled = path.join(resource('codex', 'bin'), CodexService.isWindows() ? 'codex.exe' : 'codex')
    if (fs.existsSync(bundled)) {
      return bundled
    }
    return CodexService.isWindows() ? 'codex.exe' : 'codex'
  }

  private static readBundledVersion(): string {
    try {
      const file = path.join(resource('codex'), 'codex-package.json')
      const json = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>
      if (typeof json['version'] === 'string') {
        return json['version'] as string
      }
    } catch {
      // 读不到版本号不影响运行
    }
    return ''
  }

  getStatus(): CodexStatusDto {
    return { ...this.status }
  }

  getSettings(): CodexSettingsDto {
    return this.configStore.load()
  }

  saveSettings(input: Partial<CodexSettingsDto>): CodexSettingsDto {
    const previous = this.configStore.load()
    const saved = this.configStore.save(input)
    // 只有真正影响 app-server 进程配置的字段（供应商端点/Key、沙箱、联网搜索）才重启；
    // 模型 / 推理强度 / 审批策略按轮次参数下发，档位 / 表格识别 / 个性化指令不动进程。
    if (CodexService.needsServerRestart(previous, saved)) {
      void this.restartServer().catch((error: unknown) => {
        bootLog('[codex] 设置保存后重启 app-server 失败: ' + String(error))
      })
    }
    return saved
  }

  private static needsServerRestart(a: CodexSettingsDto, b: CodexSettingsDto): boolean {
    if (a.activeProfileId !== b.activeProfileId) {
      return true
    }
    if (a.sandboxMode !== b.sandboxMode || a.webSearchMode !== b.webSearchMode) {
      return true
    }
    const sig = (settings: CodexSettingsDto): string =>
      settings.profiles
        .map((p) => [p.id, p.name, p.presetId, p.baseUrl, p.apiKey, p.models.join(',')].join('\u0001'))
        .join('\u0002')
    return sig(a) !== sig(b)
  }

  /** 启动：加载设置 → 写 CODEX_HOME → 起 MCP 桥 → 起 app-server。重复调用幂等。 */
  async init(): Promise<void> {
    if (this.initPromise !== null) {
      return this.initPromise
    }
    this.initPromise = this.doInit().catch((error: unknown) => {
      this.initPromise = null
      throw error
    })
    return this.initPromise
  }

  private async doInit(): Promise<void> {
    // 进程退出兜底：当前进程持有的 app-server 子进程与 MCP 服务必须一起收掉
    process.once('exit', () => this.dispose())
    this.status.binaryPath = CodexService.resolveBinaryPath()
    this.status.codexHome = this.configStore.codexHome()
    this.configStore.load()
    this.configStore.applyToHome()
    await this.mcp.start()
    await this.startServer()
  }

  private emitStatus(): void {
    this.status.codexHome = this.configStore.codexHome()
    this.host.emit({ type: 'codex:status', status: { ...this.status } })
  }

  private buildServerEnv(): Record<string, string> {
    const env: Record<string, string> = {}
    const pythonRoot = resource('python')
    const existingPythonPath = process.env.PYTHONPATH ?? ''
    env.PYTHONPATH = existingPythonPath !== '' ? pythonRoot + path.delimiter + existingPythonPath : pythonRoot
    env.GUNCAT_AIGC_MARK = AigcMark.isEnabled() ? '1' : '0'
    // 让 Codex 的 shell 里的 python 也能直接 import 随包 guncat_office（环境变量按同口径注入）
    env.PYTHONDONTWRITEBYTECODE = '1'
    return env
  }

  private async startServer(): Promise<void> {
    const binaryPath = this.status.binaryPath
    if (!path.isAbsolute(binaryPath) || !fs.existsSync(binaryPath)) {
      const message =
        '未找到内置 Codex 可执行文件：' + binaryPath + '。请确认 resources/codex/bin 下已随包放入 codex.exe。'
      this.status = { ...this.status, ready: false, state: 'error', error: message }
      this.emitStatus()
      throw new Error(message)
    }
    this.configStore.applyToHome()
    const server = new CodexAppServer({
      binaryPath,
      codexHome: this.configStore.codexHome(),
      env: this.buildServerEnv(),
      callbacks: {
        onNotification: (method, params) => this.onNotification(method, params),
        onServerRequest: (id, method, params) => this.onServerRequest(id, method, params),
        onExit: (code, signal, stderrTail) => this.onServerExit(code, signal, stderrTail)
      }
    })
    this.server = server
    this.status = { ...this.status, ready: false, state: 'starting', error: '' }
    this.emitStatus()
    try {
      await server.start()
      this.loadedThreads.clear()
      // 服务重启后，旧 threadId 需要重新 resume；映射先清空，按会话的 codexThreadId 重建
      this.threadConv.clear()
      this.status = { ...this.status, ready: true, state: 'ready', error: '' }
      this.emitStatus()
      bootLog('[codex] app-server 已就绪，版本 ' + (this.status.version || '未知'))
      if (process.platform === 'win32') {
        void this.logWindowsSandboxReadiness(server)
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.status = { ...this.status, ready: false, state: 'error', error: message }
      this.emitStatus()
      if (this.server === server) {
        this.server = null
      }
      throw error
    }
  }

  /** 读取 Windows 沙箱就绪状态（仅记录日志：未就绪时 workspace-write 会被 Codex 降级，便于排查） */
  private async logWindowsSandboxReadiness(server: CodexAppServer): Promise<void> {
    try {
      const result = await server.request<{ status?: string }>('windowsSandbox/readiness', {}, 5000)
      const status = typeof result?.status === 'string' ? result.status : 'unknown'
      if (status === 'ready') {
        bootLog('[codex] Windows 沙箱就绪（' + this.configStore.getWindowsSandboxImpl() + '）')
      } else {
        bootLog(
          '[codex] Windows 沙箱未就绪：' +
            status +
            '（' +
            this.configStore.getWindowsSandboxImpl() +
            '）；workspace-write 可能被降级，可在设置里改用「完全权限」或审批选「从不审批」'
        )
      }
    } catch (error) {
      bootLog('[codex] 读取 Windows 沙箱状态失败: ' + String(error))
    }
  }

  /** 应用退出时调用：停掉 app-server 与 MCP 服务（避免子进程残留） */
  dispose(): void {
    for (const run of Array.from(this.runs.values())) {
      this.finishRun(run, 'aborted', '')
    }
    this.runs.clear()
    this.runByThread.clear()
    this.pendingApprovals.clear()
    const server = this.server
    this.server = null
    if (server !== null) {
      server.stop()
    }
    this.mcp.stop()
    this.status = { ...this.status, ready: false, state: 'stopped' }
  }

  async restartServer(): Promise<CodexStatusDto> {
    for (const run of Array.from(this.runs.values())) {
      this.finishRun(run, 'error', 'Codex 引擎已重启')
    }
    for (const key of Array.from(this.pendingApprovals.keys())) {
      this.answerApproval(key, 'cancel')
    }
    const old = this.server
    this.server = null
    this.loadedThreads.clear()
    this.threadConv.clear()
    if (old !== null) {
      old.stop()
    }
    await this.startServer()
    return this.getStatus()
  }

  private onServerExit(code: number | null, signal: string | null, stderrTail: string): void {
    const message = 'Codex app-server 意外退出（code ' + String(code) + '）'
    this.status = { ...this.status, ready: false, state: 'error', error: message }
    this.emitStatus()
    for (const run of this.runs.values()) {
      this.finishRun(run, 'error', message + (stderrTail !== '' ? '\n' + stderrTail.slice(-500) : ''))
    }
  }

  /** 确保 app-server 可用（首次或异常退出后自动拉起） */
  private async ensureServer(): Promise<CodexAppServer> {
    if (this.server !== null && this.server.isReady()) {
      return this.server
    }
    if (this.mcp.urlFor('x') === '') {
      // MCP 未启动（例如异常路径直接发消息）
      try {
        await this.mcp.start()
      } catch (error) {
        bootLog('[mcp] 启动失败: ' + String(error))
      }
    }
    if (this.status.state === 'starting' && this.server !== null) {
      // 等待进行中的启动
      await new Promise<void>((resolve) => {
        const timer = setInterval(() => {
          if (this.status.state !== 'starting') {
            clearInterval(timer)
            resolve()
          }
        }, 50)
      })
      if (this.server !== null && this.server.isReady()) {
        return this.server
      }
    }
    const old = this.server
    this.server = null
    if (old !== null) {
      old.stop()
    }
    await this.startServer()
    if (this.server === null) {
      throw new Error('Codex app-server 启动失败')
    }
    return this.server
  }

  // ===== 发送 / 插话 / 中止 =====

  async send(conversationId: string, text: string, imagePaths: string[] = []): Promise<void> {
    const conv = this.host.findConversation(conversationId)
    if (conv === undefined) {
      throw new Error('会话不存在')
    }
    const trimmed = text.trim()
    if (trimmed === '' && imagePaths.length === 0) {
      return
    }
    const settings = this.configStore.load()
    const profile = activeCodexProfile(settings)
    if (profile === undefined || profile.baseUrl.trim() === '' || profile.model.trim() === '') {
      throw new Error('未配置供应商方案：请先在「设置 → 模型与供应商」里选择一个预置服务商或填写自定义 API。')
    }
    if (profile.apiKey.trim() === '') {
      throw new Error('当前供应商方案还没有填写 API Key：请在「设置 → 模型与供应商」里补上。')
    }
    const server = await this.ensureServer()

    // 首条消息给出会话标题（与旧 deriveTitle 口径一致：取首行/前 24 字）
    if (conv.title.trim() === '') {
      const derived = trimmed !== '' ? trimmed.replace(/\s+/g, ' ').slice(0, 24) : '图片消息'
      conv.title = derived
      this.host.emit({ type: 'conversation:title', conversationId, title: derived })
    }

    const appendUserMessage = (): Message => {
      const msg = Message.ofUser(generateMessageId(), trimmed, trimmed, [])
      msg.timestamp = Date.now()
      conv.messages.push(msg)
      this.host.emit({ type: 'message:added', conversationId, message: this.toUserDto(msg) })
      return msg
    }

    // 已有进行中的轮次：转成 steer（插话），不新建 assistant 消息
    const activeRun = this.runs.get(conversationId)
    if (activeRun !== undefined && activeRun.turnId !== '') {
      appendUserMessage()
      await this.host.persistConversations()
      try {
        await server.request('turn/steer', {
          threadId: activeRun.threadId,
          expectedTurnId: activeRun.turnId,
          input: [{ type: 'text', text: trimmed, text_elements: [] }]
        })
        return
      } catch (error) {
        // 这轮其实已经不在了（刚好结束 / 被中断，客户端状态没来得及清）：清掉挂起状态，按新一轮继续，
        // 避免会话卡在「运行中」里说什么都没反应
        bootLog('[codex] turn/steer 失败，改为新开一轮: ' + String(error))
        if (this.runs.get(conversationId) === activeRun) {
          this.runs.delete(conversationId)
        }
        if (this.runByThread.get(activeRun.threadId) === activeRun) {
          this.runByThread.delete(activeRun.threadId)
        }
      }
    }

    const mode = conv.mode === 'interactive' ? 'interactive' : 'work'
    const threadId = await this.ensureThread(server, conv, settings, mode)

    // 追加用户消息 + 占位 assistant 消息
    const now = Date.now()
    appendUserMessage()
    const assistantMsg = Message.ofAssistant(generateMessageId(), '')
    assistantMsg.timestamp = now
    assistantMsg.codexItemsJson = '[]'
    conv.messages.push(assistantMsg)
    this.host.emit({ type: 'message:added', conversationId, message: this.toAssistantDto(assistantMsg) })
    this.host.emit({ type: 'turn:started', conversationId, messageId: assistantMsg.id })

    const run: RunState = {
      convId: conversationId,
      messageId: assistantMsg.id,
      threadId,
      turnId: '',
      startedAt: now,
      retryNoted: false
    }
    this.runs.set(conversationId, run)
    this.runByThread.set(threadId, run)

    // 交互模式：档位在线程内被切换时，用一条系统提醒更新（线程的 developerInstructions 在建线程时固定）
    let inputText = trimmed
    if (mode === 'interactive') {
      const tier = settings.interactiveTier
      const tierSig = 'tier:' + tier
      const prev = conv.codexThreadSig
      if (prev !== '' && prev.indexOf(tierSig) < 0) {
        inputText = CodexService.tierSwitchNote(tier) + '\n\n' + inputText
      }
      conv.codexThreadSig = CodexService.updateSig(prev, tierSig)
    }

    const input: Array<Record<string, unknown>> = [{ type: 'text', text: inputText, text_elements: [] }]
    for (const imagePath of imagePaths) {
      if (imagePath.trim() !== '' && fs.existsSync(imagePath)) {
        input.push({ type: 'localImage', path: imagePath })
      }
    }
    let effort =
      mode === 'interactive'
        ? codexEffortForInteractive(settings.interactiveEffort)
        : codexEffortForWork(settings.workEffort)
    // 目标模型声明的推理档位里没有该档时，收敛到该模型支持的档位（避免服务端拒绝未知 effort）
    const supportedLevels = codexModelReasoningLevels(profile, profile.model)
    if (supportedLevels.length > 0 && supportedLevels.indexOf(effort) < 0) {
      if (effort === 'none') {
        effort = supportedLevels.indexOf('minimal') >= 0 ? 'minimal' : supportedLevels.indexOf('low') >= 0 ? 'low' : supportedLevels[0]
      } else if (supportedLevels.indexOf('high') >= 0) {
        effort = 'high'
      } else {
        effort = supportedLevels[supportedLevels.length - 1]
      }
    }
    try {
      const cwd = this.host.workspaceRoot(conversationId)
      const response = await server.request<{ turn?: { id?: string } }>('turn/start', {
        threadId,
        input,
        effort,
        model: profile.model,
        approvalPolicy: settings.approvalPolicy,
        approvalsReviewer:
          settings.approvalPolicy === 'on-request' && settings.approvalReviewer === 'auto_review'
            ? 'auto_review'
            : 'user',
        // 每轮显式下发沙箱策略（turn 级 sandboxPolicy 会持续生效到后续轮次，不能靠省略来回落）：
        // 「从不审批 + 工作区可写」按完全权限执行，其余按设置里的沙箱模式。
        sandboxPolicy: codexSandboxPolicy(settings, cwd),
        // 请求推理摘要（auto）：支持 reasoning summary 的服务商会把「思考过程」摘要流式发回来，
        // 不支持的服务商自动忽略；部分服务商（如 DeepSeek）直接回原始 reasoning 文本，由 textDelta 兜底。
        summary: 'auto'
      })
      const turnId = response?.turn?.id ?? ''
      if (turnId !== '') {
        run.turnId = turnId
      }
      await this.host.persistConversations()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.finishRun(run, 'error', message)
    }
  }

  private static tierSwitchNote(tierId: string): string {
    return (
      '（系统提示：交互模式能力调度档位已切换为「' +
      tierId +
      '」档。若与本线程先前系统指令中的档位不同，请按新档位的定位与纪律执行。）'
    )
  }

  private static updateSig(sig: string, part: string): string {
    const prefix = sig.indexOf('tier:') >= 0 ? sig.slice(0, sig.indexOf('tier:')) : sig
    const base = prefix.replace(/\|$/, '')
    return (base !== '' ? base + '|' : '') + part
  }

  private static threadSigOf(profileId: string, baseUrl: string, mode: string, tier: string): string {
    return profileId + '|' + baseUrl + '|' + mode + '|tier:' + tier
  }

  private async ensureThread(
    server: CodexAppServer,
    conv: Conversation,
    settings: CodexSettingsDto,
    mode: 'work' | 'interactive'
  ): Promise<string> {
    const profile = activeCodexProfile(settings)
    if (profile === undefined) {
      throw new Error('未配置供应商方案')
    }
    const cwd = this.host.workspaceRoot(conv.id)
    try {
      fs.mkdirSync(cwd, { recursive: true })
    } catch {
      // 工作区建不出来时让 Codex 自己报错
    }
    const sig = CodexService.threadSigOf(profile.id, profile.baseUrl, mode, settings.interactiveTier)
    // 「帮我批准」= 由 Codex 的审查子代理自动评估风险后代为批准/拒绝；其它模式仍由用户审批
    const approvalsReviewer =
      settings.approvalPolicy === 'on-request' && settings.approvalReviewer === 'auto_review' ? 'auto_review' : 'user'
    const baseConfig: Record<string, unknown> = {
      'mcp_servers.guncat.url': this.mcp.urlFor(conv.id),
      // 内置 Office 工具桥（run_python）属于本应用自带的本地 MCP 服务：
      // Codex 0.180 默认会对每次 MCP 工具调用发 mcpServer/elicitation/request 等用户批准，
      // 本应用不弹工具审批（与 8.0 行为一致），在配置里直接放行为 approve。
      'mcp_servers.guncat.default_tools_approval_mode': 'approve',
      web_search: settings.webSearchMode
    }
    const developerInstructions =
      mode === 'interactive' ? CodexInteractivePrompt.assemble(settings.interactiveTier) : null

    if (conv.codexThreadId !== '') {
      const existing = conv.codexThreadId
      if (this.loadedThreads.has(existing)) {
        // 线程已在本进程加载：签名一致直接用；不一致先尝试 resume 刷新指令，失败则继续用旧线程
        if (conv.codexThreadSig === sig || conv.codexThreadSig.startsWith(sig.split('|tier:')[0] + '|')) {
          return existing
        }
        try {
          await server.request('thread/resume', {
            threadId: existing,
            model: profile.model,
            modelProvider: 'guncat',
            cwd,
            approvalPolicy: settings.approvalPolicy,
            approvalsReviewer,
            sandbox: codexEffectiveSandboxMode(settings),
            config: baseConfig,
            ...(developerInstructions !== null ? { developerInstructions } : {})
          })
          conv.codexThreadSig = sig
          return existing
        } catch {
          return existing
        }
      }
      // 本进程尚未加载（app 重启或 app-server 重启）：按 threadId 恢复
      try {
        await server.request('thread/resume', {
          threadId: existing,
          model: profile.model,
          modelProvider: 'guncat',
          cwd,
          approvalPolicy: settings.approvalPolicy,
          approvalsReviewer,
          sandbox: codexEffectiveSandboxMode(settings),
          config: baseConfig,
          ...(developerInstructions !== null ? { developerInstructions } : {})
        })
        this.loadedThreads.add(existing)
        this.threadConv.set(existing, conv.id)
        conv.codexThreadSig = sig
        return existing
      } catch (error) {
        bootLog('[codex] 恢复线程失败，将新建线程: ' + String(error))
        conv.codexThreadId = ''
        conv.codexThreadSig = ''
      }
    }

    const response = await server.request<{ thread?: { id?: string } }>('thread/start', {
      model: profile.model,
      modelProvider: 'guncat',
      cwd,
      approvalPolicy: settings.approvalPolicy,
      approvalsReviewer,
      sandbox: codexEffectiveSandboxMode(settings),
      config: baseConfig,
      serviceName: 'guncat-work',
      ...(developerInstructions !== null ? { developerInstructions } : {})
    })
    const threadId = response?.thread?.id ?? ''
    if (threadId === '') {
      throw new Error('Codex thread/start 未返回线程 id')
    }
    conv.codexThreadId = threadId
    conv.codexThreadSig = sig
    this.loadedThreads.add(threadId)
    this.threadConv.set(threadId, conv.id)
    return threadId
  }

  async abort(conversationId: string): Promise<void> {
    const run = this.runs.get(conversationId)
    if (run === undefined) {
      return
    }
    const server = this.server
    if (server === null || !server.isReady() || run.turnId === '') {
      return
    }
    try {
      await server.request('turn/interrupt', { threadId: run.threadId, turnId: run.turnId }, 10000)
    } catch (error) {
      bootLog('[codex] turn/interrupt 失败: ' + String(error))
    }
  }

  // ===== 审批 =====

  answerApproval(requestId: string, decision: string, answers?: Record<string, string[]>): boolean {
    const pending = this.pendingApprovals.get(requestId)
    if (pending === undefined) {
      return false
    }
    const server = this.server
    this.pendingApprovals.delete(requestId)
    if (server !== null) {
      if (pending.kind === 'question') {
        const payload: Record<string, { answers: string[] }> = {}
        for (const [qid, list] of Object.entries(answers ?? {})) {
          payload[qid] = { answers: Array.isArray(list) ? list.slice() : [String(list)] }
        }
        server.respond(pending.rpcId, { answers: payload })
      } else if (pending.kind === 'command' || pending.kind === 'fileChange') {
        const mapped =
          decision === 'accept' || decision === 'acceptForSession' || decision === 'decline' || decision === 'cancel'
            ? decision
            : decision === 'approve'
              ? 'accept'
              : 'decline'
        server.respond(pending.rpcId, { decision: mapped })
      } else {
        server.respondError(pending.rpcId, -32601, '不支持的审批类型')
      }
    }
    this.host.emit({ type: 'codex:approval-done', requestId, decision })
    return true
  }

  private pendingKey(id: JsonRpcId): string {
    return String(id)
  }

  private convIdOfThread(threadId: string): string {
    return this.threadConv.get(threadId) ?? ''
  }

  private onServerRequest(id: JsonRpcId, method: string, params: Record<string, unknown>): void {
    const threadId = typeof params['threadId'] === 'string' ? (params['threadId'] as string) : ''
    const conversationId = this.convIdOfThread(threadId)
    const key = this.pendingKey(id)
    if (method === 'item/commandExecution/requestApproval') {
      this.pendingApprovals.set(key, { rpcId: id, conversationId, kind: 'command' })
      const command = typeof params['command'] === 'string' ? (params['command'] as string) : ''
      const cwd = typeof params['cwd'] === 'string' ? (params['cwd'] as string) : ''
      const reason = typeof params['reason'] === 'string' ? (params['reason'] as string) : ''
      const approval: CodexApprovalDto = {
        requestId: key,
        conversationId,
        kind: 'command',
        title: '允许执行命令？',
        detail: command || reason,
        command,
        cwd,
        reason
      }
      this.host.emit({ type: 'codex:approval', approval })
      return
    }
    if (method === 'item/fileChange/requestApproval') {
      this.pendingApprovals.set(key, { rpcId: id, conversationId, kind: 'fileChange' })
      const reason = typeof params['reason'] === 'string' ? (params['reason'] as string) : ''
      const grantRoot = typeof params['grantRoot'] === 'string' ? (params['grantRoot'] as string) : ''
      const approval: CodexApprovalDto = {
        requestId: key,
        conversationId,
        kind: 'fileChange',
        title: '允许修改文件？',
        detail: reason || grantRoot || 'Codex 需要写入工作区文件',
        reason,
        grantRoot
      }
      this.host.emit({ type: 'codex:approval', approval })
      return
    }
    if (method === 'item/tool/requestUserInput') {
      this.pendingApprovals.set(key, { rpcId: id, conversationId, kind: 'question' })
      const rawQuestions = Array.isArray(params['questions'])
        ? (params['questions'] as Array<Record<string, unknown>>)
        : []
      const questions = rawQuestions.map((q) => {
        const options = Array.isArray(q['options'])
          ? (q['options'] as Array<Record<string, unknown>>)
              .map((o) => (typeof o['label'] === 'string' ? (o['label'] as string) : ''))
              .filter((label) => label !== '')
          : undefined
        return {
          id: typeof q['id'] === 'string' ? (q['id'] as string) : '',
          header: typeof q['header'] === 'string' ? (q['header'] as string) : undefined,
          question: typeof q['question'] === 'string' ? (q['question'] as string) : '',
          options
        }
      })
      const approval: CodexApprovalDto = {
        requestId: key,
        conversationId,
        kind: 'question',
        title: 'Codex 需要你的确认',
        detail: questions.map((q) => q.question).join('\n'),
        questions
      }
      this.host.emit({ type: 'codex:approval', approval })
      return
    }
    if (method === 'mcpServer/elicitation/request') {
      // Codex 0.180 对 MCP 工具调用会先发 mcpServer/elicitation/request（mode=form，
      // _meta.codex_approval_kind = "mcp_tool_call"，message 形如
      // "Allow the guncat MCP server to run tool \"run_python\"?"）等客户端批准。
      // 之前这里落到 -32601 兜底，Codex 把错误当成用户拒绝 → 工具没执行就报
      // "user rejected MCP tool call"。线程配置里已设为 approve；这里再兜一层：
      // 内置 guncat 服务的工具批准一律放行，其余 elicitation 明确 decline（不是报错）。
      const server = this.server
      if (server !== null) {
        const meta = (params['_meta'] ?? {}) as Record<string, unknown>
        const serverName = typeof params['serverName'] === 'string' ? (params['serverName'] as string) : ''
        const kind = typeof meta['codex_approval_kind'] === 'string' ? (meta['codex_approval_kind'] as string) : ''
        const accept = kind === 'mcp_tool_call' && serverName === 'guncat'
        server.respond(id, { action: accept ? 'accept' : 'decline', content: null, _meta: null })
      }
      return
    }
    const server = this.server
    if (server !== null) {
      server.respondError(id, -32601, '当前客户端不支持该请求：' + method)
    }
  }

  // ===== 通知 → 界面事件 =====

  private onNotification(method: string, params: Record<string, unknown>): void {
    const threadId = typeof params['threadId'] === 'string' ? (params['threadId'] as string) : ''
    const run = threadId !== '' ? this.runByThread.get(threadId) : undefined
    const itemId = typeof params['itemId'] === 'string' ? (params['itemId'] as string) : ''
    const delta = typeof params['delta'] === 'string' ? (params['delta'] as string) : ''
    switch (method) {
      case 'item/started':
      case 'item/completed': {
        const item = params['item'] as Record<string, unknown> | undefined
        if (item === undefined || run === undefined) {
          return
        }
        this.handleItem(run, item, method === 'item/completed')
        return
      }
      case 'item/agentMessage/delta': {
        // 按 itemId 增量更新对应的 agentMessage 条目：中途回复与最终回复各自独立保留，不再互相覆盖
        if (run === undefined || itemId === '' || delta === '') {
          return
        }
        const item = this.mutateItem(
          run,
          itemId,
          { id: itemId, type: 'agentMessage', text: '', status: 'inProgress' },
          (it) => {
            it.text = (it.text ?? '') + delta
            it.status = 'inProgress'
          }
        )
        if (item === null) {
          return
        }
        // 最新一条 agentMessage 同步到 message.content（复制/预览/统计口径）；中途回复留在 items 里
        const msg = this.runMessage(run)
        if (msg !== undefined) {
          msg.content = item.text ?? ''
          msg.displayContent = msg.content
        }
        this.emitItem(run, item)
        return
      }
      case 'item/reasoning/summaryPartAdded': {
        if (run === undefined || itemId === '') {
          return
        }
        const summaryIndex = CodexService.indexParam(params, 'summaryIndex')
        const item = this.mutateReasoning(run, itemId, (it) => {
          const summary = Array.isArray(it.summary) ? it.summary : []
          while (summary.length <= summaryIndex) {
            summary.push('')
          }
          it.summary = summary
        })
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'item/reasoning/summaryTextDelta': {
        if (run === undefined || itemId === '' || delta === '') {
          return
        }
        const summaryIndex = CodexService.indexParam(params, 'summaryIndex')
        const item = this.mutateReasoning(run, itemId, (it) => {
          const summary = Array.isArray(it.summary) ? it.summary : []
          while (summary.length <= summaryIndex) {
            summary.push('')
          }
          summary[summaryIndex] = (summary[summaryIndex] ?? '') + delta
          it.summary = summary
        })
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'item/reasoning/textDelta': {
        // 没有 summary 的服务商（如 DeepSeek）直接回原始 reasoning 文本：存到 content；已有摘要时忽略避免重复
        if (run === undefined || itemId === '' || delta === '') {
          return
        }
        const contentIndex = CodexService.indexParam(params, 'contentIndex')
        const item = this.mutateReasoning(run, itemId, (it) => {
          const summary = Array.isArray(it.summary) ? it.summary : []
          if (summary.some((s) => typeof s === 'string' && s.trim() !== '')) {
            return
          }
          const content = Array.isArray(it.content) ? it.content : []
          while (content.length <= contentIndex) {
            content.push('')
          }
          content[contentIndex] = (content[contentIndex] ?? '') + delta
          it.content = content
        })
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'item/commandExecution/outputDelta':
      case 'item/fileChange/outputDelta': {
        if (run === undefined || itemId === '' || delta === '') {
          return
        }
        const type = method === 'item/commandExecution/outputDelta' ? 'commandExecution' : 'fileChange'
        const item = this.mutateItem(
          run,
          itemId,
          { id: itemId, type, status: 'inProgress', output: '' },
          (it) => {
            it.output = (it.output ?? '') + delta
          }
        )
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'item/mcpToolCall/progress': {
        const message = typeof params['message'] === 'string' ? (params['message'] as string) : ''
        if (run === undefined || itemId === '' || message === '') {
          return
        }
        const item = this.mutateItem(
          run,
          itemId,
          { id: itemId, type: 'mcpToolCall', tool: '', status: 'inProgress', output: '' },
          (it) => {
            const prev = it.output ?? ''
            it.output = prev === '' ? message : prev + '\n' + message
          }
        )
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'item/plan/delta': {
        if (run === undefined || itemId === '' || delta === '') {
          return
        }
        const item = this.mutateItem(
          run,
          itemId,
          { id: itemId, type: 'plan', text: '', status: 'inProgress' },
          (it) => {
            it.text = (it.text ?? '') + delta
          }
        )
        if (item !== null) {
          this.emitItem(run, item)
        }
        return
      }
      case 'turn/plan/updated': {
        if (run === undefined) {
          return
        }
        this.applyTurnPlan(run, params)
        return
      }
      case 'turn/started': {
        const turn = params['turn'] as Record<string, unknown> | undefined
        if (run !== undefined && turn !== undefined && typeof turn['id'] === 'string') {
          run.turnId = turn['id'] as string
        }
        return
      }
      case 'turn/completed': {
        const turn = params['turn'] as Record<string, unknown> | undefined
        if (run === undefined || turn === undefined) {
          return
        }
        const rawStatus = typeof turn['status'] === 'string' ? (turn['status'] as string) : 'failed'
        const mapped = TURN_STATUS_MAP[rawStatus] ?? 'error'
        const errObj = turn['error'] as Record<string, unknown> | null | undefined
        let errorText = ''
        if (errObj !== null && errObj !== undefined) {
          errorText = typeof errObj['message'] === 'string' ? (errObj['message'] as string) : ''
          const details = errObj['additionalDetails']
          if (typeof details === 'string' && details !== '') {
            errorText += (errorText !== '' ? '\n' : '') + details
          }
        }
        this.finishRun(run, mapped, errorText)
        return
      }
      case 'thread/tokenUsage/updated': {
        const usage = params['tokenUsage'] as Record<string, unknown> | undefined
        const turnId = typeof params['turnId'] === 'string' ? (params['turnId'] as string) : ''
        if (usage !== undefined && threadId !== '' && turnId !== '') {
          const last = (usage['last'] ?? usage['total']) as TokenUsageLike | undefined
          if (last !== undefined) {
            this.lastUsage.set(threadId + ':' + turnId, last)
          }
        }
        return
      }
      case 'error': {
        const errObj = params['error'] as Record<string, unknown> | undefined
        const willRetry = params['willRetry'] === true
        const message = errObj !== undefined && typeof errObj['message'] === 'string' ? (errObj['message'] as string) : 'Codex 发生错误'
        if (run !== undefined) {
          if (willRetry) {
            if (!run.retryNoted) {
              run.retryNoted = true
              this.host.emit({ type: 'notice', level: 'warn', text: 'Codex 连接中断，正在自动重试…' })
            }
          } else {
            this.appendErrorItem(run, message)
          }
        }
        return
      }
      case 'serverRequest/resolved': {
        const requestId = params['requestId']
        if (requestId !== undefined && requestId !== null) {
          const key = String(requestId)
          if (this.pendingApprovals.has(key)) {
            this.pendingApprovals.delete(key)
            this.host.emit({ type: 'codex:approval-done', requestId: key, decision: 'resolved' })
          }
        }
        return
      }
      case 'warning': {
        const message = typeof params['message'] === 'string' ? (params['message'] as string) : ''
        if (message !== '') {
          bootLog('[codex] warning: ' + message)
        }
        return
      }
      default:
        return
    }
  }

  private static indexParam(params: Record<string, unknown>, key: string): number {
    const raw = params[key]
    const n = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number(raw) : 0
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0
  }

  private runMessage(run: RunState): Message | undefined {
    const conv = this.host.findConversation(run.convId)
    if (conv === undefined) {
      return undefined
    }
    return conv.messages.find((m) => m.id === run.messageId)
  }

  private static readItems(msg: Message): CodexItemDto[] {
    try {
      const parsed = JSON.parse(msg.codexItemsJson === '' ? '[]' : msg.codexItemsJson)
      return Array.isArray(parsed) ? (parsed as CodexItemDto[]) : []
    } catch {
      return []
    }
  }

  private emitItem(run: RunState, item: CodexItemDto): void {
    this.host.emit({ type: 'codex:item', conversationId: run.convId, messageId: run.messageId, item })
  }

  /** 取出或创建条目并原地修改；返回修改后的条目（用于发 codex:item 事件） */
  private mutateItem(
    run: RunState,
    itemId: string,
    create: CodexItemDto | null,
    mutator: (item: CodexItemDto) => void
  ): CodexItemDto | null {
    const msg = this.runMessage(run)
    if (msg === undefined) {
      return null
    }
    const items = CodexService.readItems(msg)
    let index = items.findIndex((it) => it.id === itemId)
    if (index < 0) {
      if (create === null) {
        return null
      }
      items.push(create)
      index = items.length - 1
    }
    const item = items[index]
    mutator(item)
    msg.codexItemsJson = JSON.stringify(items)
    CodexService.syncReasoning(msg, items)
    return item
  }

  /** reasoning 条目的公共包装：类型/状态统一，改完同步 msg.reasoning（兼容旧字段与旧消息回退） */
  private mutateReasoning(run: RunState, itemId: string, mutator: (item: CodexItemDto) => void): CodexItemDto | null {
    return this.mutateItem(
      run,
      itemId,
      { id: itemId, type: 'reasoning', summary: [], content: [], status: 'inProgress' },
      (it) => {
        if (!Array.isArray(it.summary)) {
          it.summary = []
        }
        if (!Array.isArray(it.content)) {
          it.content = []
        }
        it.status = 'inProgress'
        mutator(it)
      }
    )
  }

  /** 推理条目的展示文本：优先 summary（服务商摘要），为空时用原始 content */
  private static reasoningText(item: CodexItemDto): string {
    const summary = (item.summary ?? [])
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.trim())
      .filter((s) => s !== '')
    if (summary.length > 0) {
      return summary.join('\n\n')
    }
    return (item.content ?? [])
      .filter((s): s is string => typeof s === 'string')
      .join('\n\n')
      .trim()
  }

  /** 本轮全部 reasoning 条目拼回 msg.reasoning（旧字段；界面按条目分段渲染） */
  private static syncReasoning(msg: Message, items: CodexItemDto[]): void {
    const parts: string[] = []
    for (const it of items) {
      if (it.type !== 'reasoning') {
        continue
      }
      const text = CodexService.reasoningText(it)
      if (text !== '') {
        parts.push(text)
      }
    }
    msg.reasoning = parts.join('\n\n')
  }

  /** turn/plan/updated：把计划步骤写成计划条目（原地更新已有的 plan 条目） */
  private applyTurnPlan(run: RunState, params: Record<string, unknown>): void {
    const rawPlan = Array.isArray(params['plan']) ? (params['plan'] as Array<Record<string, unknown>>) : []
    if (rawPlan.length === 0) {
      return
    }
    const lines: string[] = []
    let inProgress = false
    for (const step of rawPlan) {
      const text = typeof step['step'] === 'string' ? (step['step'] as string) : ''
      const status = typeof step['status'] === 'string' ? (step['status'] as string) : 'pending'
      if (status === 'inProgress') {
        inProgress = true
      }
      const mark = status === 'completed' ? '[x]' : '[ ]'
      lines.push('- ' + mark + ' ' + text + (status === 'inProgress' ? '（进行中）' : ''))
    }
    const explanation = typeof params['explanation'] === 'string' ? (params['explanation'] as string) : ''
    const text = (explanation !== '' ? explanation + '\n\n' : '') + lines.join('\n')
    const msg = this.runMessage(run)
    if (msg === undefined) {
      return
    }
    const items = CodexService.readItems(msg)
    let plan = items.find((it) => it.type === 'plan')
    if (plan === undefined) {
      plan = { id: 'turn-plan', type: 'plan', text: '', status: 'completed' }
      items.push(plan)
    }
    plan.text = text
    plan.status = inProgress ? 'inProgress' : 'completed'
    msg.codexItemsJson = JSON.stringify(items)
    this.emitItem(run, plan)
  }

  private handleItem(run: RunState, raw: Record<string, unknown>, completed: boolean): void {
    const incoming = CodexService.convertItem(raw, completed)
    if (incoming === null) {
      return
    }
    const msg = this.runMessage(run)
    if (msg === undefined) {
      return
    }
    const items = CodexService.readItems(msg)
    let index = items.findIndex((it) => it.id === incoming.id)
    if (index < 0) {
      items.push(incoming)
      index = items.length - 1
    } else {
      const prev = items[index]
      const merged: CodexItemDto = { ...prev }
      for (const key of Object.keys(incoming) as Array<keyof CodexItemDto>) {
        const value = incoming[key]
        if (value !== undefined) {
          ;(merged as unknown as Record<string, unknown>)[key] = value
        }
      }
      // 增量期间已累积、但完成事件里为空的字段不要被清空
      if (incoming.type === 'reasoning') {
        const rawSummary = incoming.summary ?? []
        const rawContent = incoming.content ?? []
        const oldSummary = prev.summary ?? []
        const oldContent = prev.content ?? []
        const hasText = (list: string[]): boolean => list.some((s) => typeof s === 'string' && s.trim() !== '')
        merged.summary = hasText(rawSummary) ? rawSummary : hasText(oldSummary) ? oldSummary : rawSummary
        merged.content = hasText(rawContent) ? rawContent : hasText(oldContent) ? oldContent : rawContent
      }
      if (incoming.type === 'agentMessage' && (incoming.text ?? '') === '' && (prev.text ?? '') !== '') {
        merged.text = prev.text
      }
      if (incoming.type === 'commandExecution' && (incoming.output ?? '') === '' && (prev.output ?? '') !== '') {
        merged.output = prev.output
      }
      items[index] = merged
    }
    msg.codexItemsJson = JSON.stringify(items)
    const stored = items[index]
    CodexService.syncReasoning(msg, items)
    this.emitItem(run, stored)
    if (stored.type === 'agentMessage' && completed) {
      msg.content = stored.text ?? ''
      msg.displayContent = msg.content
      this.host.emit({
        type: 'message:patched',
        conversationId: run.convId,
        messageId: run.messageId,
        patch: { content: msg.content, displayContent: msg.content }
      })
    }
  }

  private appendErrorItem(run: RunState, message: string): void {
    const msg = this.runMessage(run)
    if (msg === undefined) {
      return
    }
    const items = CodexService.readItems(msg)
    const item: CodexItemDto = { id: 'error-' + generateMessageId(), type: 'error', text: message, status: 'failed' }
    items.push(item)
    msg.codexItemsJson = JSON.stringify(items)
    this.emitItem(run, item)
  }

  private static convertItem(raw: Record<string, unknown>, completed: boolean): CodexItemDto | null {
    const type = typeof raw['type'] === 'string' ? (raw['type'] as string) : ''
    const id = typeof raw['id'] === 'string' ? (raw['id'] as string) : ''
    if (type === '' || id === '') {
      return null
    }
    if (type === 'userMessage' || type === 'hookPrompt' || type === 'functionCallOutput') {
      return null
    }
    const item: CodexItemDto = { id, type }
    if (type === 'agentMessage') {
      item.text = typeof raw['text'] === 'string' ? (raw['text'] as string) : ''
      item.status = completed ? 'completed' : 'inProgress'
      return item
    }
    if (type === 'plan') {
      item.text = typeof raw['text'] === 'string' ? (raw['text'] as string) : ''
      item.status = completed ? 'completed' : 'inProgress'
      return item
    }
    if (type === 'reasoning') {
      item.summary = Array.isArray(raw['summary']) ? (raw['summary'] as string[]) : []
      item.content = Array.isArray(raw['content']) ? (raw['content'] as string[]) : []
      item.status = completed ? 'completed' : 'inProgress'
      return item
    }
    if (type === 'commandExecution') {
      item.command = typeof raw['command'] === 'string' ? (raw['command'] as string) : ''
      item.cwd = typeof raw['cwd'] === 'string' ? (raw['cwd'] as string) : ''
      item.status = typeof raw['status'] === 'string' ? (raw['status'] as string) : completed ? 'completed' : 'inProgress'
      item.exitCode = typeof raw['exitCode'] === 'number' ? (raw['exitCode'] as number) : null
      item.durationMs = typeof raw['durationMs'] === 'number' ? (raw['durationMs'] as number) : null
      item.output = typeof raw['aggregatedOutput'] === 'string' ? (raw['aggregatedOutput'] as string) : ''
      return item
    }
    if (type === 'fileChange') {
      const rawChanges = Array.isArray(raw['changes']) ? (raw['changes'] as Array<Record<string, unknown>>) : []
      item.changes = rawChanges.map((c) => ({
        path: typeof c['path'] === 'string' ? (c['path'] as string) : '',
        kind: c['kind'] !== undefined ? JSON.stringify(c['kind']) : undefined,
        diff: typeof c['diff'] === 'string' ? (c['diff'] as string) : ''
      }))
      item.status = typeof raw['status'] === 'string' ? (raw['status'] as string) : completed ? 'completed' : 'inProgress'
      return item
    }
    if (type === 'mcpToolCall' || type === 'dynamicToolCall') {
      item.server = type === 'mcpToolCall' && typeof raw['server'] === 'string' ? (raw['server'] as string) : undefined
      item.tool = typeof raw['tool'] === 'string' ? (raw['tool'] as string) : ''
      item.arguments = raw['arguments'] !== undefined ? JSON.stringify(raw['arguments']) : ''
      item.status = typeof raw['status'] === 'string' ? (raw['status'] as string) : completed ? 'completed' : 'inProgress'
      if (raw['result'] !== undefined && raw['result'] !== null) {
        item.result = typeof raw['result'] === 'string' ? (raw['result'] as string) : JSON.stringify(raw['result'])
      }
      if (raw['error'] !== undefined && raw['error'] !== null) {
        item.error = typeof raw['error'] === 'string' ? (raw['error'] as string) : JSON.stringify(raw['error'])
      }
      return item
    }
    if (type === 'webSearch') {
      item.query = typeof raw['query'] === 'string' ? (raw['query'] as string) : ''
      item.status = completed ? 'completed' : 'inProgress'
      return item
    }
    if (type === 'error') {
      item.text = typeof raw['message'] === 'string' ? (raw['message'] as string) : ''
      return item
    }
    // 其余类型（contextCompaction / collabAgentToolCall / subAgentActivity / imageGeneration / …）
    // 统一给一个可供界面展示的简述，避免未知类型丢掉时间线信息
    let summary = ''
    try {
      summary = JSON.stringify(raw).slice(0, 400)
    } catch {
      summary = ''
    }
    item.text = summary
    item.status = completed ? 'completed' : 'inProgress'
    return item
  }

  private finishRun(run: RunState, status: 'ok' | 'error' | 'aborted', errorText: string): void {
    if (this.runs.get(run.convId) !== run) {
      return
    }
    this.runs.delete(run.convId)
    if (this.runByThread.get(run.threadId) === run) {
      this.runByThread.delete(run.threadId)
    }
    const conv = this.host.findConversation(run.convId)
    if (conv !== undefined && status !== 'ok') {
      if (status === 'error' && errorText.trim() !== '') {
        this.appendErrorItem(run, errorText.trim())
      }
      const msg = conv.messages.find((m) => m.id === run.messageId)
      if (msg !== undefined) {
        // 轮次异常结束/被中止时，仍在 inProgress 的条目不会再有完成事件：收尾成对应终态，
        // 避免界面在回合结束后仍显示「正在运行 / 正在调用」。
        const items = CodexService.readItems(msg)
        let changed = false
        for (const it of items) {
          if (it.status === 'inProgress') {
            it.status = status === 'aborted' ? 'declined' : 'failed'
            changed = true
            this.emitItem(run, it)
          }
        }
        if (changed) {
          msg.codexItemsJson = JSON.stringify(items)
        }
      }
    }
    const model = activeCodexProfile(this.configStore.load())?.model ?? ''
    if (run.turnId !== '') {
      const usage = this.lastUsage.get(run.threadId + ':' + run.turnId)
      this.lastUsage.delete(run.threadId + ':' + run.turnId)
      if (usage !== undefined) {
        try {
          this.host.onCodexUsage({
            conversationId: run.convId,
            startedAt: run.startedAt,
            threadId: run.threadId,
            turnId: run.turnId,
            model,
            inputTokens: usage.inputTokens ?? 0,
            cachedInputTokens: usage.cachedInputTokens ?? 0,
            cacheWriteInputTokens: usage.cacheWriteInputTokens ?? 0,
            outputTokens: usage.outputTokens ?? 0,
            reasoningOutputTokens: usage.reasoningOutputTokens ?? 0,
            totalTokens: usage.totalTokens ?? 0
          })
        } catch (error) {
          bootLog('[codex] 记录用量失败: ' + String(error))
        }
      }
    }
    // 未决的审批请求：轮次结束时按取消回给服务端
    for (const [key, pending] of this.pendingApprovals) {
      if (pending.conversationId === run.convId) {
        this.answerApproval(key, 'cancel')
      }
    }
    this.host.emit({
      type: 'codex:turn-finished',
      conversationId: run.convId,
      messageId: run.messageId,
      status,
      ...(errorText !== '' ? { error: errorText } : {})
    })
    this.host.emit({
      type: 'turn:finished',
      conversationId: run.convId,
      messageId: run.messageId,
      status,
      ...(errorText !== '' ? { error: errorText } : {})
    })
    this.host.emit({ type: 'workspace:changed', conversationId: run.convId })
    void this.host.persistConversations()
  }

  private toUserDto(msg: Message): import('../../ipc/contract').MessageDto {
    return {
      id: msg.id,
      role: 'user',
      content: msg.content,
      displayContent: msg.displayContent,
      reasoning: '',
      attachments: [],
      toolCalls: [],
      timestamp: msg.timestamp,
      tokenSpeed: -1,
      cacheHitRate: -1,
      codexItems: []
    }
  }

  private toAssistantDto(msg: Message): import('../../ipc/contract').MessageDto {
    return {
      id: msg.id,
      role: 'assistant',
      content: msg.content,
      displayContent: msg.displayContent,
      reasoning: msg.reasoning,
      attachments: [],
      toolCalls: [],
      timestamp: msg.timestamp,
      tokenSpeed: -1,
      cacheHitRate: -1,
      codexItems: []
    }
  }
}


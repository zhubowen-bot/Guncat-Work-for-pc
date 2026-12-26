// Codex app-server 的 stdio JSON-RPC 客户端（主进程侧）。
//
// Codex CLI 的 `app-server --stdio` 用行分隔 JSON-RPC 2.0 通信：
//   - 客户端 → 服务端：initialize / thread/start / turn/start / turn/interrupt / turn/steer ...
//   - 服务端 → 客户端：通知（item/*、turn/*、agentMessage delta ...）与请求（审批 / 提问）。
// 本文件只负责进程生命周期、请求-响应关联与消息分发；业务语义在 CodexService。
import { spawn, type ChildProcess } from 'node:child_process'
import os from 'node:os'
import { bootLog } from '../bootlog'

export type JsonRpcId = string | number

interface PendingRequest {
  method: string
  resolve(value: unknown): void
  reject(error: Error): void
  timer: NodeJS.Timeout | null
}

export interface CodexAppServerCallbacks {
  onNotification(method: string, params: Record<string, unknown>): void
  onServerRequest(id: JsonRpcId, method: string, params: Record<string, unknown>): void
  onExit(code: number | null, signal: string | null, stderrTail: string): void
}

export interface CodexAppServerOptions {
  binaryPath: string
  codexHome: string
  env?: Record<string, string>
  callbacks: CodexAppServerCallbacks
}

export class CodexAppServer {
  private readonly options: CodexAppServerOptions
  private proc: ChildProcess | null = null
  private nextId: number = 1
  private pending: Map<number, PendingRequest> = new Map()
  private stdoutBuffer: string = ''
  private stderrTail: string[] = []
  private ready: boolean = false
  private closedByUs: boolean = false
  private startupError: string = ''

  constructor(options: CodexAppServerOptions) {
    this.options = options
  }

  isReady(): boolean {
    return this.ready
  }

  /** 启动进程并完成 initialize 握手 */
  async start(): Promise<void> {
    if (this.proc !== null) {
      throw new Error('Codex app-server 已在运行')
    }
    this.closedByUs = false
    this.ready = false
    this.stdoutBuffer = ''
    this.stderrTail = []
    this.startupError = ''

    const env: NodeJS.ProcessEnv = { ...process.env, ...(this.options.env ?? {}) }
    env.CODEX_HOME = this.options.codexHome
    const proc = spawn(this.options.binaryPath, ['app-server', '--stdio'], {
      cwd: os.homedir(),
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true
    })
    this.proc = proc
    // 不把 app-server 子进程/stdio 句柄计入父进程事件循环存活判定：
    // Electron 主进程自行存活；无头测试脚本跑完后可以自然退出（退出时 process exit 钩子会 kill 子进程）。
    try {
      proc.unref()
      ;(proc.stdout as unknown as { unref?: () => void } | null)?.unref?.()
      ;(proc.stderr as unknown as { unref?: () => void } | null)?.unref?.()
      ;(proc.stdin as unknown as { unref?: () => void } | null)?.unref?.()
    } catch {
      // 忽略：个别平台流不支持 unref
    }

    proc.stdout?.setEncoding('utf8')
    proc.stdout?.on('data', (chunk: string) => this.onStdout(chunk))
    proc.stderr?.setEncoding('utf8')
    proc.stderr?.on('data', (chunk: string) => {
      const text = String(chunk)
      for (const line of text.split(/\r?\n/)) {
        if (line.trim() !== '') {
          this.stderrTail.push(line)
        }
      }
      while (this.stderrTail.length > 40) {
        this.stderrTail.shift()
      }
    })
    proc.on('error', (error: Error) => {
      this.startupError = `无法启动 Codex 进程：${error.message}`
      this.failAll(new Error(this.startupError))
    })
    proc.on('exit', (code: number | null, signal: string | null) => {
      const wasUs = this.closedByUs
      this.proc = null
      this.ready = false
      const tail = this.stderrTail.join('\n')
      this.failAll(new Error(`Codex app-server 已退出（code ${String(code)}）${tail !== '' ? '\n' + tail : ''}`))
      if (!wasUs) {
        bootLog('[codex] app-server 意外退出 code=' + String(code) + ' signal=' + String(signal))
        this.options.callbacks.onExit(code, signal, tail)
      }
    })

    try {
      await this.request(
        'initialize',
        {
          clientInfo: { name: 'guncat-work', title: 'Guncat Work', version: '9.0.0' },
          capabilities: { experimentalApi: true }
        },
        30000
      )
      this.ready = true
      this.notify('initialized', {})
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      const detail = this.startupError !== '' ? this.startupError : message
      this.stop()
      throw new Error(detail)
    }
  }

  /** 发送请求并等待响应 */
  request<T = unknown>(method: string, params: unknown, timeoutMs: number = 0): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const proc = this.proc
      if (proc === null || proc.stdin === null || proc.stdin.destroyed) {
        reject(new Error('Codex app-server 未运行'))
        return
      }
      const id = this.nextId++
      const timer =
        timeoutMs > 0
          ? setTimeout(() => {
              const pending = this.pending.get(id)
              if (pending !== undefined) {
                this.pending.delete(id)
                reject(new Error(`Codex 请求超时（${method}）`))
              }
            }, timeoutMs)
          : null
      this.pending.set(id, {
        method,
        resolve: (value: unknown) => resolve(value as T),
        reject,
        timer
      })
      const message = { jsonrpc: '2.0', id, method, params }
      try {
        proc.stdin.write(JSON.stringify(message) + '\n')
      } catch (error) {
        if (timer !== null) {
          clearTimeout(timer)
        }
        this.pending.delete(id)
        reject(error instanceof Error ? error : new Error(String(error)))
      }
    })
  }

  notify(method: string, params: unknown): void {
    const proc = this.proc
    if (proc === null || proc.stdin === null || proc.stdin.destroyed) {
      return
    }
    try {
      proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n')
    } catch {
      // 连接已断时忽略：调用方会从 request 的拒绝或 onExit 得知
    }
  }

  /** 回应服务端发来的请求（审批 / 提问 / 动态工具调用） */
  respond(id: JsonRpcId, result: unknown): void {
    this.notifyRaw({ jsonrpc: '2.0', id, result })
  }

  respondError(id: JsonRpcId, code: number, message: string): void {
    this.notifyRaw({ jsonrpc: '2.0', id, error: { code, message } })
  }

  private notifyRaw(message: Record<string, unknown>): void {
    const proc = this.proc
    if (proc === null || proc.stdin === null || proc.stdin.destroyed) {
      return
    }
    try {
      proc.stdin.write(JSON.stringify(message) + '\n')
    } catch {
      // 同上
    }
  }

  stop(): void {
    this.closedByUs = true
    this.ready = false
    const proc = this.proc
    this.proc = null
    if (proc !== null) {
      try {
        proc.stdin?.end()
      } catch {
        // 忽略
      }
      try {
        proc.kill()
      } catch {
        // 忽略
      }
    }
    this.failAll(new Error('Codex app-server 已停止'))
  }

  private failAll(error: Error): void {
    for (const [id, pending] of this.pending) {
      if (pending.timer !== null) {
        clearTimeout(pending.timer)
      }
      this.pending.delete(id)
      pending.reject(error)
    }
  }

  private onStdout(chunk: string): void {
    this.stdoutBuffer += chunk
    let index = this.stdoutBuffer.indexOf('\n')
    while (index >= 0) {
      const line = this.stdoutBuffer.slice(0, index).trim()
      this.stdoutBuffer = this.stdoutBuffer.slice(index + 1)
      if (line !== '') {
        this.handleLine(line)
      }
      index = this.stdoutBuffer.indexOf('\n')
    }
  }

  private handleLine(line: string): void {
    let message: Record<string, unknown>
    try {
      message = JSON.parse(line) as Record<string, unknown>
    } catch {
      bootLog('[codex] 非 JSON 输出: ' + line.slice(0, 200))
      return
    }
    // 响应（带 id，且有 result 或 error，且没有 method）
    const hasMethod = typeof message.method === 'string'
    const hasId = message.id !== undefined && message.id !== null
    if (!hasMethod && hasId) {
      const id = Number(message.id)
      const pending = this.pending.get(id)
      if (pending === undefined) {
        return
      }
      this.pending.delete(id)
      if (pending.timer !== null) {
        clearTimeout(pending.timer)
      }
      if (message.error !== undefined && message.error !== null) {
        const errObj = message.error as Record<string, unknown>
        const text = typeof errObj.message === 'string' ? errObj.message : JSON.stringify(errObj)
        pending.reject(new Error(text))
      } else {
        pending.resolve(message.result)
      }
      return
    }
    if (hasMethod && hasId) {
      // 服务端发起的请求（审批 / 提问 / 动态工具）
      const method = message.method as string
      const params = (message.params ?? {}) as Record<string, unknown>
      try {
        this.options.callbacks.onServerRequest(message.id as JsonRpcId, method, params)
      } catch (error) {
        bootLog('[codex] 处理服务端请求失败: ' + method + ' ' + String(error))
        this.respondError(message.id as JsonRpcId, -32603, String(error))
      }
      return
    }
    if (hasMethod) {
      const method = message.method as string
      const params = (message.params ?? {}) as Record<string, unknown>
      try {
        this.options.callbacks.onNotification(method, params)
      } catch (error) {
        bootLog('[codex] 处理通知失败: ' + method + ' ' + String(error))
      }
    }
  }
}

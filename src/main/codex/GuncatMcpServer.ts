// 本地 MCP 工具桥：把「Office Studio」保留给 Codex 引擎使用。
//
// Codex 自己提供 shell / apply_patch / web_search / 技能等原生工具；旧的 45 个 Guncat 工具里
// 只保留 Office Studio（run_python + 随包 guncat_office）。做法：
//   - 主进程起一个只监听 127.0.0.1 的 Streamable HTTP MCP 服务；
//   - 每个会话用独立 URL 路径 /mcp/<conversationId> 挂到对应线程的 mcp_servers.guncat.url，
//     这样 MCP 工具调用能精确落到该会话的工作区（PythonService 按 convId 解析工作区根）；
//   - 暴露一个工具 run_python，参数语义与旧版一致（code / cwd / timeout_ms）。
import http from 'node:http'
import { appContext } from '@core/platform/kit/AbilityKit'
import { PythonService } from '@core/service/PythonService'
import { bootLog } from '../bootlog'

const PROTOCOL_VERSION: string = '2025-06-18'

const RUN_PYTHON_DESCRIPTION: string =
  '【仅限 Office Studio】旧自研引擎遗留的 Office Studio 专用通道，只用于 docx / ppt / xlsx 技能生成或修改 Office 文档（import guncat_office）。' +
  '日常任务（读写文件、运行脚本、数据处理、音视频处理等）一律使用 Codex 自带终端 shell，不要调用本工具。' +
  '调用时必须带命名空间 mcp__guncat（工具名 run_python）；若返回 unsupported call，请改用终端执行 Python 脚本，不要重试。' +
  '执行环境：本会话工作区里的本机 Python 3.10+ 子进程；工作目录默认工作区根（相对路径直接访问工作区文件）；' +
  '单次默认 30 秒超时、最大 180 秒；输出过长会截断并提示。随包 `guncat_office`（Office Studio v4：ppt / docx / xlsx 构建、预览）可直接 import；' +
  '其余第三方库（python-pptx / python-docx / openpyxl / XlsxWriter / Pillow / lxml / numpy 等）以本机 Python 实际安装为准，' +
  '缺库会返回可行动的报错。生成 Office 文档前先看对应技能说明（docx / ppt / xlsx）。'

const RUN_PYTHON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    code: { type: 'string', description: '要执行的 Python 源码' },
    cwd: { type: 'string', description: '可选：工作区内的相对工作目录（默认工作区根）' },
    timeout_ms: { type: 'number', description: '可选：超时毫秒数（默认 30000，最大 180000）' }
  },
  required: ['code']
}

interface JsonRpcRequest {
  jsonrpc?: string
  id?: string | number | null
  method?: string
  params?: Record<string, unknown>
}

export class GuncatMcpServer {
  private server: http.Server | null = null
  private port: number = 0

  async start(): Promise<void> {
    if (this.server !== null) {
      return
    }
    const server = http.createServer((req, res) => {
      void this.handle(req, res).catch((error: unknown) => {
        bootLog('[mcp] 处理请求失败: ' + String(error))
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' })
        }
        res.end()
      })
    })
    this.server = server
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => resolve())
    })
    const address = server.address()
    if (address === null || typeof address === 'string') {
      throw new Error('MCP 服务监听地址异常')
    }
    this.port = address.port
    try {
      server.unref()
    } catch {
      // 忽略
    }
    bootLog('[mcp] Office 工具桥已监听 127.0.0.1:' + String(this.port))
  }

  /** 某个会话的 MCP 地址（挂到 Codex thread 的 mcp_servers.guncat.url） */
  urlFor(conversationId: string): string {
    return `http://127.0.0.1:${this.port}/mcp/${encodeURIComponent(conversationId)}`
  }

  stop(): void {
    const server = this.server
    this.server = null
    if (server !== null) {
      try {
        server.close()
      } catch {
        // 忽略
      }
    }
  }

  private conversationIdFromUrl(url: string): string {
    const pathname = (url ?? '').split('?')[0]
    const prefix = '/mcp/'
    if (!pathname.startsWith(prefix)) {
      return ''
    }
    try {
      return decodeURIComponent(pathname.slice(prefix.length))
    } catch {
      return pathname.slice(prefix.length)
    }
  }

  private async readBody(req: http.IncomingMessage): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const chunks: Buffer[] = []
      let size = 0
      req.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > 16 * 1024 * 1024) {
          reject(new Error('请求体过大'))
          return
        }
        chunks.push(chunk)
      })
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
      req.on('error', reject)
    })
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const url = req.url ?? ''
    if (!url.startsWith('/mcp/')) {
      res.writeHead(404, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'not found' }))
      return
    }
    if (req.method === 'GET' || req.method === 'DELETE') {
      // 无状态服务：不提供 SSE 流与显式会话删除
      res.writeHead(405, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'method not allowed' }))
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ error: 'method not allowed' }))
      return
    }
    const conversationId = this.conversationIdFromUrl(url)
    const body = await this.readBody(req)
    let message: JsonRpcRequest
    try {
      message = JSON.parse(body) as JsonRpcRequest
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }))
      return
    }
    const isNotification = message.id === undefined || message.id === null
    const method = typeof message.method === 'string' ? message.method : ''

    if (isNotification) {
      // notifications/initialized 等：无响应体
      res.writeHead(202, { 'Content-Type': 'application/json' })
      res.end()
      return
    }

    const reply = (result: unknown): void => {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, result }))
    }
    const fail = (code: number, text: string): void => {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code, message: text } }))
    }

    try {
      if (method === 'initialize') {
        reply({
          protocolVersion: PROTOCOL_VERSION,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'guncat-office', version: '9.0.0' }
        })
        return
      }
      if (method === 'ping') {
        reply({})
        return
      }
      if (method === 'tools/list') {
        reply({
          tools: [
            {
              name: 'run_python',
              description: RUN_PYTHON_DESCRIPTION,
              inputSchema: RUN_PYTHON_SCHEMA
            }
          ]
        })
        return
      }
      if (method === 'resources/list') {
        reply({ resources: [] })
        return
      }
      if (method === 'prompts/list') {
        reply({ prompts: [] })
        return
      }
      if (method === 'tools/call') {
        const params = (message.params ?? {}) as Record<string, unknown>
        const name = typeof params.name === 'string' ? params.name : ''
        if (name !== 'run_python') {
          reply({
            content: [{ type: 'text', text: '未知工具: ' + name }],
            isError: true
          })
          return
        }
        if (conversationId === '') {
          reply({ content: [{ type: 'text', text: '缺少会话上下文，无法定位工作区' }], isError: true })
          return
        }
        const rawArgs = (params.arguments ?? {}) as Record<string, unknown>
        const args: Record<string, Object> = {}
        for (const [key, value] of Object.entries(rawArgs)) {
          if (value !== null && value !== undefined) {
            args[key] = value as Object
          }
        }
        const startedAt = Date.now()
        const result = await PythonService.run(appContext(), conversationId, args)
        const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1)
        const header = result.ok ? '[python ok · ' + elapsed + 's]' : '[python 失败 · ' + elapsed + 's]'
        // PythonService.run 的 output 已自带 [python ok · x.xs] 头；空输出时才用兜底头
        const text = result.output !== '' ? result.output : header
        reply({
          content: [{ type: 'text', text }],
          isError: !result.ok
        })
        return
      }
      fail(-32601, 'Method not found: ' + method)
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error)
      if (method === 'tools/call') {
        reply({ content: [{ type: 'text', text: '工具执行失败: ' + text }], isError: true })
      } else {
        fail(-32603, text)
      }
    }
  }
}

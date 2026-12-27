// Codex 引擎集成自检（9.0）：用随包 codex.exe 在临时目录里跑通
//   CODEX_HOME 配置合成 → 本地 MCP（run_python + Office Studio）→ app-server 初始化 →
//   thread/start（按会话注入 MCP 地址）→ Codex 连接 guncat MCP 并在状态里看到 run_python。
// 由 scripts/codex-check.mjs 打包后执行（不在 Electron 里跑）。
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { initAppPaths } from '@core/platform/appPaths'
import { CodexConfigStore } from '@main/codex/CodexConfigStore'
import { GuncatMcpServer } from '@main/codex/GuncatMcpServer'
import { CodexAppServer } from '@main/codex/CodexAppServer'
import { CodexService, type CodexUsageRecord } from '@main/codex/CodexService'
import { Conversation } from '@core/model/Conversation'
import type { GuncatEvent } from '../src/ipc/contract'

let passed = 0
let failed = 0
const failures: string[] = []
function check(name: string, ok: boolean, detail: string = ''): void {
  if (ok) {
    passed++
    console.log(`  ✓ ${name}${detail !== '' ? ' — ' + detail : ''}`)
  } else {
    failed++
    failures.push(name)
    console.log(`  ✗ ${name}${detail !== '' ? ' — ' + detail : ''}`)
  }
}

async function main(): Promise<void> {
  const projectRoot = process.cwd()
  const resourcesRoot = path.join(projectRoot, 'resources')
  const binaryPath = path.join(resourcesRoot, 'codex', 'bin', 'codex.exe')
  if (!fs.existsSync(binaryPath)) {
    console.log('\nCodex 引擎验证：跳过（未找到 resources/codex/bin/codex.exe；请先 npm run fetch:codex）')
    return
  }
  const base = path.join(projectRoot, '.tmp', 'codex-check')
  fs.rmSync(base, { recursive: true, force: true })
  process.env.GUNCAT_BOOTLOG_DIR = base
  const dataRoot = path.join(base, 'data')
  initAppPaths({ dataRoot, resourcesRoot })

  console.log('\n1. 独立 CODEX_HOME 配置合成')
  const store = new CodexConfigStore()
  const saved = store.save({
    profiles: [
      {
        id: 'p-check',
        name: 'DeepSeek',
        presetId: 'preset-deepseek',
        baseUrl: 'https://api.deepseek.com',
        apiKey: 'sk-check-fake',
        models: ['deepseek-flash'],
        model: 'deepseek-flash'
      }
    ],
    activeProfileId: 'p-check',
    reasoningEffort: 'high',
    approvalPolicy: 'on-request',
    sandboxMode: 'workspace-write',
    webSearchMode: 'live',
    workEffort: 'high',
    interactiveEffort: 'low',
    interactiveTier: 'lite',
    tableOcr: {
      profileId: '',
      baseUrl: '',
      apiKey: '',
      model: '',
      models: []
    },
    personalInstructions: '始终用简体中文回答。'
  })
  const home = store.codexHome()
  check('设置规整成功', saved.profiles.length === 1)
  const configToml = fs.readFileSync(path.join(home, 'config.toml'), 'utf8')
  check(
    'config.toml：自定义 provider + responses + requires_openai_auth',
    configToml.includes('model_provider = "guncat"') &&
      configToml.includes('[model_providers.guncat]') &&
      configToml.includes('wire_api = "responses"') &&
      configToml.includes('requires_openai_auth = true')
  )
  check('config.toml：指向独立目录内的模型目录', configToml.includes('model_catalog_json = "guncat-model-catalog.json"'))
  check(
    'config.toml：工作区可写沙箱允许联网',
    configToml.includes('[sandbox_workspace_write]') && configToml.includes('network_access = true')
  )
  check(
    'config.toml：不再关闭插件市场 / 推荐插件（完整 Codex 功能）',
    !configToml.includes('plugins = false') && !configToml.includes('[features]')
  )
  if (process.platform === 'win32') {
    check(
      'config.toml：写入 [windows] sandbox = "mxc"（避免 Windows 上 workspace-write 被降级为只读拦截全部命令）',
      configToml.includes('[windows]') && configToml.includes('sandbox = "mxc"')
    )
  }
  const auth = JSON.parse(fs.readFileSync(path.join(home, 'auth.json'), 'utf8')) as Record<string, unknown>
  check('auth.json：写入 OPENAI_API_KEY', auth['OPENAI_API_KEY'] === 'sk-check-fake')
  const catalog = JSON.parse(fs.readFileSync(path.join(home, 'guncat-model-catalog.json'), 'utf8')) as {
    models: Array<Record<string, unknown>>
  }
  check('模型目录：登记 deepseek-flash', catalog.models.length === 1 && catalog.models[0]['slug'] === 'deepseek-flash')
  const modelEntry = catalog.models[0]
  check(
    '模型目录：恢复 Codex 原生能力字段（freeform apply_patch / 原生联网搜索 / 并行工具调用 / unified_exec / verbosity / 原图细节）',
    modelEntry['apply_patch_tool_type'] === 'freeform' &&
      modelEntry['supports_search_tool'] === true &&
      modelEntry['web_search_tool_type'] === 'text_and_image' &&
      modelEntry['supports_parallel_tool_calls'] === true &&
      modelEntry['shell_type'] === 'unified_exec' &&
      modelEntry['support_verbosity'] === true &&
      modelEntry['supports_image_detail_original'] === true
  )
  check(
    '模型目录：恢复 Codex 原生 base_instructions（不再是单句）+ 原生技能/插件说明开关',
    typeof modelEntry['base_instructions'] === 'string' &&
      (modelEntry['base_instructions'] as string).length > 10000 &&
      (modelEntry['base_instructions'] as string).includes('You are Codex') &&
      modelEntry['include_skills_usage_instructions'] === true &&
      modelEntry['include_plugin_usage_instructions'] === true &&
      Array.isArray(modelEntry['experimental_supported_tools']) &&
      (modelEntry['experimental_supported_tools'] as string[]).includes('clock')
  )
  const agentsMd = fs.readFileSync(path.join(home, 'AGENTS.md'), 'utf8')
  check('AGENTS.md：写入个性化指令', agentsMd.includes('始终用简体中文回答。'))
  check(
    'AGENTS.md：内置终端优先 + run_python 仅限 Office Studio 约定',
    agentsMd.includes('执行方式：终端优先') &&
      agentsMd.includes('guncat.run_python') &&
      agentsMd.includes('仅用于 Office Studio') &&
      agentsMd.includes('unsupported call')
  )
  const resourceSkillIds = fs
    .readdirSync(path.join(resourcesRoot, 'skills'), { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.') && fs.existsSync(path.join(resourcesRoot, 'skills', e.name, 'SKILL.md')))
    .map((e) => e.name)
  check(
    '全部 Guncat 技能复制进 CODEX_HOME/skills（不再只复制 docx/ppt/xlsx 三支）',
    resourceSkillIds.length >= 40 &&
      resourceSkillIds.every((id) => fs.existsSync(path.join(home, 'skills', id, 'SKILL.md')))
  )
  const skillCopy = fs.readFileSync(path.join(home, 'skills', 'ppt', 'SKILL.md'), 'utf8')
  const pptFront = skillCopy.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n/)
  check(
    '技能副本：YAML frontmatter 仍在文件最开头（Codex 可识别）+ 运行提示插在 frontmatter 之后',
    pptFront !== null &&
      skillCopy.startsWith('---') &&
      skillCopy.includes('name: ppt') &&
      !skillCopy.startsWith('> **电脑版（Codex CLI）运行提示**') &&
      pptFront !== null &&
      skillCopy.indexOf('> **电脑版（Codex CLI）运行提示**') > pptFront[0].length &&
      skillCopy.includes('guncat_office') &&
      skillCopy.includes('load_skill')
  )

  console.log('\n2. 本地 MCP 工具桥（run_python + Office Studio）')
  const mcp = new GuncatMcpServer()
  await mcp.start()
  const url = mcp.urlFor('conv-check')
  const post = async (method: string, params: unknown, id: number | null): Promise<{ status: number; body: string }> => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id, method, params })
    })
    return { status: res.status, body: await res.text() }
  }
  const initRes = await post(
    'initialize',
    { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'guncat-check', version: '9.0.0' } },
    1
  )
  check('MCP initialize 成功', initRes.status === 200 && initRes.body.includes('guncat-office'))
  const listRes = await post('tools/list', {}, 2)
  check('MCP tools/list 暴露 run_python', listRes.body.includes('"run_python"'))
  const callRes = await post(
    'tools/call',
    {
      name: 'run_python',
      arguments: {
        code: 'import sys\ntry:\n    import guncat_office\n    print("office-ok", getattr(guncat_office, "__version__", "?"))\nexcept Exception as e:\n    print("office-fail", repr(e))\nprint("py", sys.version.split()[0])'
      }
    },
    3
  )
  check(
    'MCP run_python 可 import 随包 guncat_office（Office Studio）',
    callRes.status === 200 && callRes.body.includes('office-ok'),
    callRes.body.includes('office-ok') ? callRes.body.replace(/\\r\\n|\\n/g, ' ').slice(callRes.body.indexOf('office-ok') - 15, callRes.body.indexOf('office-ok') + 40) : callRes.body.slice(0, 200)
  )

  console.log('\n3. Codex app-server 启动与 MCP 连接')
  const notifications: string[] = []
  let server: CodexAppServer | null = null
  server = new CodexAppServer({
    binaryPath,
    codexHome: home,
    env: { PYTHONPATH: path.join(resourcesRoot, 'python') },
    callbacks: {
      onNotification: (method, params) => {
        if (method === 'mcpServer/startupStatus/updated' || method === 'warning' || method === 'configWarning') {
          notifications.push(method + ':' + JSON.stringify(params).slice(0, 160))
        }
      },
      onServerRequest: (id, method) => {
        server?.respondError(id, -32601, 'check client: ' + method)
      },
      onExit: () => undefined
    }
  })
  try {
    await server.start()
    check('app-server initialize 成功（内置 codex.exe 可运行）', server.isReady())
    const started = await server.request<{ thread?: { id?: string } }>(
      'thread/start',
      {
        model: 'deepseek-flash',
        modelProvider: 'guncat',
        cwd: dataRoot,
        approvalPolicy: 'on-request',
        sandbox: 'workspace-write',
        config: { 'mcp_servers.guncat.url': url, web_search: 'live' },
        serviceName: 'guncat-work'
      },
      60000
    )
    const threadId = started?.thread?.id ?? ''
    check('thread/start 成功（按线程注入 MCP 地址 + 模型目录生效）', threadId !== '', threadId)
    // 「未信任项目目录」的 configWarning 属正常提示（项目级配置被禁用）；只关心模型元数据/目录解析告警
    const badNotification = notifications.find((n) => n.includes('Model metadata') || n.includes('model-catalog') || n.includes('model_catalog'))
    check('没有模型元数据/模型目录告警', badNotification === undefined, badNotification ?? '')
    const status = await server.request<{ data?: Array<Record<string, unknown>> }>(
      'mcpServerStatus/list',
      { threadId, detail: 'full' },
      30000
    )
    const servers = status?.data ?? []
    const guncat = servers.find((s) => s['name'] === 'guncat') as Record<string, unknown> | undefined
    const tools = (guncat?.['tools'] ?? {}) as Record<string, unknown>
    check('Codex 已连接 guncat MCP', guncat !== undefined && guncat['runtimeStatus'] === 'connected', String(guncat?.['runtimeStatus'] ?? 'missing'))
    check('Codex 侧能看到 run_python 工具', tools['run_python'] !== undefined)

  } finally {
    server?.stop()
    mcp.stop()
  }

  console.log('\n4. CodexService 完整一轮（本地模拟 Responses API：流式文本 / 标题 / 用量 / 重启恢复 / 交互模式）')
  const svcDataRoot = path.join(base, 'svc')
  initAppPaths({ dataRoot: svcDataRoot, resourcesRoot })
  let mockRequests = 0
  let mockToolRounds = 0
  let lastRequestBody = ''
  const replyText = '你好，这是测试回复。'
  const mockServer = http.createServer((req, res) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      mockRequests++
      const rawBody = Buffer.concat(chunks).toString('utf8')
      lastRequestBody = rawBody
      let body: Record<string, unknown> = {}
      try {
        body = JSON.parse(rawBody) as Record<string, unknown>
      } catch {
        body = {}
      }
      const input = Array.isArray(body['input']) ? (body['input'] as Array<Record<string, unknown>>) : []
      const rawInputJson = JSON.stringify(input)
      const hasToolOutput = input.some((it) => it['type'] === 'function_call_output')
      const sendSse = (events: Array<Record<string, unknown>>): void => {
        let sse = ''
        for (const e of events) {
          sse += 'event: ' + (e['type'] as string) + '\ndata: ' + JSON.stringify(e) + '\n\n'
        }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        res.end(sse)
      }
      if (rawInputJson.includes('多段流式测试')) {
        // 多段流式：思考(summary) → 中途回复 → 工具调用 → 思考(原始文本) → 最终回复（两次响应重复用 rs_1 / msg_1，覆盖网关复用 item id 的情况）
        if (!hasToolOutput) {
          mockToolRounds++
          sendSse([
            { type: 'response.output_item.added', item: { type: 'reasoning', id: 'rs_1', summary: [], content: [] } },
            {
              type: 'response.reasoning_summary_part.added',
              item_id: 'rs_1',
              summary_index: 0,
              part: { type: 'summary_text', text: '' }
            },
            { type: 'response.reasoning_summary_text.delta', item_id: 'rs_1', summary_index: 0, delta: '先确认工作区。' },
            { type: 'response.output_item.done', item: { type: 'reasoning', id: 'rs_1', summary: ['先确认工作区。'], content: [] } },
            { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', id: 'msg_1', content: [] } },
            { type: 'response.output_text.delta', item_id: 'msg_1', content_index: 0, delta: '我先检查' },
            { type: 'response.output_text.delta', item_id: 'msg_1', content_index: 0, delta: '一下环境。' },
            {
              type: 'response.output_item.done',
              item: { type: 'message', role: 'assistant', id: 'msg_1', content: [{ type: 'output_text', text: '我先检查一下环境。' }] }
            },
            {
              type: 'response.output_item.added',
              item: {
                type: 'function_call',
                id: 'fc_multi',
                call_id: 'call_multi',
                name: 'run_python',
                namespace: 'mcp__guncat',
                arguments: '',
                status: 'in_progress'
              }
            },
            {
              type: 'response.output_item.done',
              item: {
                type: 'function_call',
                id: 'fc_multi',
                call_id: 'call_multi',
                name: 'run_python',
                namespace: 'mcp__guncat',
                arguments: JSON.stringify({ code: 'print(42)' }),
                status: 'completed'
              }
            },
            { type: 'response.completed', response: { id: 'resp_multi_1', usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } } }
          ])
          return
        }
        sendSse([
          { type: 'response.output_item.added', item: { type: 'reasoning', id: 'rs_1', summary: [], content: [] } },
          { type: 'response.reasoning_text.delta', item_id: 'rs_1', content_index: 0, delta: '工具已返回，组织最终答复。' },
          {
            type: 'response.output_item.done',
            item: { type: 'reasoning', id: 'rs_1', summary: [], content: [{ type: 'reasoning_text', text: '工具已返回，组织最终答复。' }] }
          },
          { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', id: 'msg_1', content: [] } },
          { type: 'response.output_text.delta', item_id: 'msg_1', content_index: 0, delta: '最终回答：完成。' },
          {
            type: 'response.output_item.done',
            item: { type: 'message', role: 'assistant', id: 'msg_1', content: [{ type: 'output_text', text: '最终回答：完成。' }] }
          },
          { type: 'response.completed', response: { id: 'resp_multi_2', usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } } }
        ])
        return
      }
      if (rawInputJson.includes('终端执行测试') && !hasToolOutput) {
        const execArgs = JSON.stringify({
          cmd: 'Write-Output CODEX-TERM-OK; python -c "import guncat_office; print(\'office-ok\', guncat_office.__version__)"',
          justification: '',
          login: false,
          max_output_tokens: 20000,
          prefix_rule: [],
          sandbox_permissions: 'use_default',
          shell: 'powershell',
          tty: false,
          workdir: path.join(svcDataRoot, 'workspace')
        })
        sendSse([
          {
            type: 'response.output_item.added',
            item: { type: 'function_call', id: 'fc_exec', call_id: 'call_exec', name: 'exec_command', arguments: '', status: 'in_progress' }
          },
          {
            type: 'response.output_item.done',
            item: {
              type: 'function_call',
              id: 'fc_exec',
              call_id: 'call_exec',
              name: 'exec_command',
              arguments: execArgs,
              status: 'completed'
            }
          },
          { type: 'response.completed', response: { id: 'resp_exec_1', usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } } }
        ])
        return
      }
      if (rawInputJson.includes('STEER-TEST')) {
        if (!hasToolOutput) {
          // 第一阶段：先给一条中途回复，再发起一个耗时命令（给用户留出插话 turn/steer 的窗口）
          const execArgs = JSON.stringify({
            cmd: 'Start-Sleep -Milliseconds 1400; Write-Output TOOL-DONE',
            justification: '',
            login: false,
            max_output_tokens: 2000,
            prefix_rule: [],
            sandbox_permissions: 'use_default',
            shell: 'powershell',
            tty: false,
            workdir: path.join(svcDataRoot, 'workspace')
          })
          sendSse([
            { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', id: 'msg_1', content: [] } },
            { type: 'response.output_text.delta', item_id: 'msg_1', content_index: 0, delta: 'BEFORE STEER DONE' },
            {
              type: 'response.output_item.done',
              item: { type: 'message', role: 'assistant', id: 'msg_1', content: [{ type: 'output_text', text: 'BEFORE STEER DONE' }] }
            },
            {
              type: 'response.output_item.added',
              item: { type: 'function_call', id: 'fc_steer', call_id: 'call_steer', name: 'exec_command', arguments: '', status: 'in_progress' }
            },
            {
              type: 'response.output_item.done',
              item: { type: 'function_call', id: 'fc_steer', call_id: 'call_steer', name: 'exec_command', arguments: execArgs, status: 'completed' }
            },
            { type: 'response.completed', response: { id: 'resp_steer_1', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } }
          ])
          return
        }
        // 工具执行期间用户插话：Codex 把插话并入下一次模型请求；再次用 msg_1 作为 agentMessage id
        sendSse([
          { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', id: 'msg_1', content: [] } },
          { type: 'response.output_text.delta', item_id: 'msg_1', content_index: 0, delta: '收到插话，继续。' },
          {
            type: 'response.output_item.done',
            item: { type: 'message', role: 'assistant', id: 'msg_1', content: [{ type: 'output_text', text: '收到插话，继续。' }] }
          },
          { type: 'response.completed', response: { id: 'resp_steer_2', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } } }
        ])
        return
      }
      const slowParallel = rawInputJson.includes('PARALLEL-A') && !rawInputJson.includes('PARALLEL-A DONE')
      if (slowParallel) {
        // 模拟一次慢回复（分块流式），用来验证「旧会话运行中时新会话可以并行完成」
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        let chunk = 0
        const step = (): void => {
          chunk++
          const events =
            chunk === 1
              ? [
                  { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', content: [] } },
                  { type: 'response.output_text.delta', delta: 'A1 ' }
                ]
              : chunk < 6
                ? [{ type: 'response.output_text.delta', delta: `A${chunk} ` }]
                : [
                    {
                      type: 'response.output_item.done',
                      item: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'PARALLEL-A DONE' }] }
                    },
                    {
                      type: 'response.completed',
                      response: { id: 'resp_par', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } }
                    }
                  ]
          let ssePart = ''
          for (const e of events as Array<{ type: string }>) {
            ssePart += 'event: ' + e.type + '\ndata: ' + JSON.stringify(e) + '\n\n'
          }
          res.write(ssePart)
          if (chunk < 6) {
            setTimeout(step, 120)
          } else {
            res.end()
          }
        }
        step()
        return
      }
      const wantsTool = input.some((it) => JSON.stringify(it['content'] ?? '').includes('调用工具测试'))
      if (wantsTool && !hasToolOutput) {
        // 模拟模型发起内置 MCP 工具调用（Responses API 的 namespace 形式）
        mockToolRounds++
        const args = JSON.stringify({ code: 'print(6*7)' })
        const toolEvents = [
          {
            type: 'response.output_item.added',
            item: {
              type: 'function_call',
              id: 'fc_tool',
              call_id: 'call_tool_1',
              name: 'run_python',
              namespace: 'mcp__guncat',
              arguments: '',
              status: 'in_progress'
            }
          },
          {
            type: 'response.output_item.done',
            item: {
              type: 'function_call',
              id: 'fc_tool',
              call_id: 'call_tool_1',
              name: 'run_python',
              namespace: 'mcp__guncat',
              arguments: args,
              status: 'completed'
            }
          },
          {
            type: 'response.completed',
            response: { id: 'resp_tool', usage: { input_tokens: 3, output_tokens: 2, total_tokens: 5 } }
          }
        ]
        let toolSse = ''
        for (const e of toolEvents) {
          toolSse += 'event: ' + e.type + '\ndata: ' + JSON.stringify(e) + '\n\n'
        }
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
        res.end(toolSse)
        return
      }
      const events = [
        { type: 'response.output_item.added', item: { type: 'message', role: 'assistant', content: [] } },
        { type: 'response.output_text.delta', delta: '你好，' },
        { type: 'response.output_text.delta', delta: '这是测试回复。' },
        {
          type: 'response.output_item.done',
          item: { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: replyText }] }
        },
        {
          type: 'response.completed',
          response: {
            id: 'resp_check',
            usage: { input_tokens: 12, output_tokens: 5, total_tokens: 17, input_tokens_details: { cached_tokens: 2 } }
          }
        }
      ]
      let sse = ''
      for (const e of events) {
        sse += 'event: ' + e.type + '\ndata: ' + JSON.stringify(e) + '\n\n'
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' })
      res.end(sse)
    })
  })
  await new Promise<void>((resolve) => mockServer.listen(0, '127.0.0.1', () => resolve()))
  const mockPort = (mockServer.address() as { port: number }).port
  const mockUrl = 'http://127.0.0.1:' + mockPort + '/v1'

  const svcStore = new CodexConfigStore()
  const svcSettings = svcStore.load()
  svcSettings.profiles = [
    {
      id: 'p-mock',
      name: 'Mock',
      presetId: 'custom',
      baseUrl: mockUrl,
      apiKey: 'sk-mock',
      models: ['deepseek-flash'],
      model: 'deepseek-flash'
    }
  ]
  svcSettings.activeProfileId = 'p-mock'
  svcSettings.webSearchMode = 'disabled'
  svcSettings.interactiveTier = 'lite'
  svcStore.save(svcSettings)

  const conversations = new Map<string, Conversation>()
  const workConv = Conversation.create('work', '', 'work')
  const interactiveConv = Conversation.create('interactive', '', 'interactive')
  conversations.set(workConv.id, workConv)
  conversations.set(interactiveConv.id, interactiveConv)
  const workspace = path.join(svcDataRoot, 'workspace')
  fs.mkdirSync(workspace, { recursive: true })
  const emitted: GuncatEvent[] = []
  const finishWaiters = new Map<string, () => void>()
  const usages: CodexUsageRecord[] = []
  const service = new CodexService({
    emit: (event) => {
      emitted.push(event)
      if (event.type === 'turn:finished') {
        const waiter = finishWaiters.get(event.conversationId)
        if (waiter !== undefined) {
          finishWaiters.delete(event.conversationId)
          waiter()
        }
      }
    },
    findConversation: (id) => conversations.get(id),
    persistConversations: () => undefined,
    workspaceRoot: () => workspace,
    onCodexUsage: (record) => usages.push(record)
  })
  const waitFinish = (conversationId: string): Promise<void> =>
    new Promise<void>((resolve, reject) => {
      finishWaiters.set(conversationId, resolve)
      setTimeout(() => reject(new Error('等待 turn:finished 超时')), 30000)
    })
  try {
    await service.init()
    if (process.platform === 'win32') {
      const rtRoot = path.join(svcDataRoot, 'files', 'python-runtime')
      const rtDirs = fs.existsSync(rtRoot) ? fs.readdirSync(rtRoot).filter((n) => !n.startsWith('.')) : []
      check(
        '沙箱 Python 运行时已准备（复制到应用数据目录，带 python.exe / python3.exe）',
        rtDirs.length > 0 &&
          fs.existsSync(path.join(rtRoot, rtDirs[0], 'python.exe')) &&
          fs.existsSync(path.join(rtRoot, rtDirs[0], 'python3.exe'))
      )
    }
    const finishWork = waitFinish(workConv.id)
    await service.send(workConv.id, '你好')
    await finishWork
    check('工作模式：一轮完成（turn:finished ok）', emitted.some((e) => e.type === 'turn:finished' && e.status === 'ok'))
    check('流式文本已落到助手消息（最终文本来自 item/completed）', workConv.messages.length === 2 && workConv.messages[1].content === replyText)
    check('流式增量事件已发出（message:patched）', emitted.some((e) => e.type === 'message:patched' && (e.patch.codexItems === undefined)))
    check('会话线程 id 已记录并持久化字段', workConv.codexThreadId !== '')
    check('首条消息推导出会话标题', workConv.title === '你好')
    check('时间线条目包含 agentMessage', emitted.some((e) => e.type === 'codex:item' && e.item.type === 'agentMessage'))
    check('用量已交给宿主记账', usages.length === 1 && usages[0].inputTokens === 12 && usages[0].outputTokens === 5 && usages[0].cachedInputTokens === 2)
    check('模型请求打到本地模拟服务端', mockRequests === 1)
    check('系统提示词不含交互契约（工作模式走 Codex 默认指令）', !lastRequestBody.includes('guncat-ui'))

    // 重启 app-server 后继续同一会话：thread/resume 生效（rollout 已在第一轮写入）
    const threadBefore = workConv.codexThreadId
    await service.restartServer()
    const finishWork2 = waitFinish(workConv.id)
    await service.send(workConv.id, '第二句')
    await finishWork2
    check('app-server 重启后同一会话继续成功（thread/resume）', workConv.codexThreadId === threadBefore && workConv.messages.length === 4 && workConv.messages[3].content === replyText)
    const resumeIdx = emitted.findIndex((e) => e.type === 'turn:finished' && e.conversationId === workConv.id && e.status === 'ok')
    check('重启后的第二轮也以 ok 结束', resumeIdx >= 0 && emitted.filter((e) => e.type === 'turn:finished' && e.status === 'ok').length === 2)
    check('第二轮再次记账', usages.length === 2 && mockRequests === 2)

    // 交互模式：developerInstructions 注入 guncat-ui 契约
    const finishInteractive = waitFinish(interactiveConv.id)
    await service.send(interactiveConv.id, '做一个季度销售面板')
    await finishInteractive
    check('交互模式：一轮完成且线程已建', interactiveConv.codexThreadId !== '' && emitted.some((e) => e.type === 'turn:finished' && e.conversationId === interactiveConv.id && e.status === 'ok'))
    check('交互模式：guncat-ui 契约已随 developerInstructions 送达模型', lastRequestBody.includes('guncat-ui') && lastRequestBody.includes('引擎适配说明（Codex CLI）'))
    check('交互模式：首条消息标题推导', interactiveConv.title === '做一个季度销售面板')

    // MCP 工具调用（run_python）：Codex 0.180 默认先发 mcpServer/elicitation/request 等用户批准，
    // 之前客户端落到 -32601 兜底被当成用户拒绝 → "user rejected MCP tool call"。
    // 内置 guncat MCP 配置为 approve，必须直接执行完成，且不弹审批卡片。
    const toolConv = Conversation.create('work', '', 'work')
    conversations.set(toolConv.id, toolConv)
    const finishTool = waitFinish(toolConv.id)
    await service.send(toolConv.id, '调用工具测试')
    await finishTool
    const toolItem = emitted
      .filter((e) => e.type === 'codex:item' && e.conversationId === toolConv.id && e.item.type === 'mcpToolCall')
      .map((e) => (e.type === 'codex:item' ? e.item : undefined))
      .pop()
    check(
      'MCP run_python 调用自动放行并执行成功（不再报 user rejected MCP tool call）',
      mockToolRounds === 1 && toolItem !== undefined && toolItem.status === 'completed' && String(toolItem.result ?? '').includes('[python ok'),
      (toolItem?.status ?? 'missing') + ' / ' + String(toolItem?.error ?? '')
    )
    check('内置 MCP 工具调用不弹审批卡片', !emitted.some((e) => e.type === 'codex:approval'))

    // 多任务并行：旧会话还在流式运行时，新会话可以独立发送并完成；旧会话不被打断，
    // 完成后切回/继续也能正常开新轮次。
    const parA = Conversation.create('work', '', 'work')
    const parB = Conversation.create('work', '', 'work')
    conversations.set(parA.id, parA)
    conversations.set(parB.id, parB)
    const finishParA = waitFinish(parA.id)
    await service.send(parA.id, 'PARALLEL-A')
    await new Promise((resolve) => setTimeout(resolve, 250))
    const finishParB = waitFinish(parB.id)
    await service.send(parB.id, '你好 B')
    await finishParB
    const aFinishedEarly = emitted.some((e) => e.type === 'turn:finished' && e.conversationId === parA.id)
    await finishParA
    const bFinishIndex = emitted.findIndex((e) => e.type === 'turn:finished' && e.conversationId === parB.id)
    const aFinishIndex = emitted.findIndex((e) => e.type === 'turn:finished' && e.conversationId === parA.id)
    const aFinishEvent = emitted.filter((e) => e.type === 'turn:finished' && e.conversationId === parA.id).pop()
    check(
      '多任务并行：旧会话运行中时新会话独立完成，旧任务未被中断',
      !aFinishedEarly && aFinishEvent?.status === 'ok' && bFinishIndex >= 0 && aFinishIndex > bFinishIndex,
      `A=${aFinishEvent?.status} B@${bFinishIndex} A@${aFinishIndex}`
    )
    check('旧会话收到完整回复（慢速流式内容未丢）', parA.messages[1]?.content === 'PARALLEL-A DONE', parA.messages[1]?.content ?? '')
    const finishParA2 = waitFinish(parA.id)
    await service.send(parA.id, '继续')
    await finishParA2
    check(
      '后台完成的会话切回后继续对话正常（不会卡在运行中）',
      parA.messages.length === 4 && parA.messages[3]?.content === replyText,
      `${parA.messages.length} / ${parA.messages.map((m) => m.role + ':' + m.content.slice(0, 24)).join(' | ')}`
    )

    // 多段流式：思考分段 / 中途回复 / 工具调用 / 最终回复各自保留（不被后一段覆盖）
    const multiConv = Conversation.create('work', '', 'work')
    conversations.set(multiConv.id, multiConv)
    const finishMulti = waitFinish(multiConv.id)
    await service.send(multiConv.id, '多段流式测试')
    await finishMulti
    const multiMsg = multiConv.messages[1]
    let multiItems: Array<Record<string, unknown>> = []
    try {
      multiItems = JSON.parse(multiMsg?.codexItemsJson ?? '[]') as Array<Record<string, unknown>>
    } catch {
      multiItems = []
    }
    const multiAgents = multiItems.filter((it) => it['type'] === 'agentMessage').map((it) => String(it['text'] ?? ''))
    const multiReasons = multiItems.filter((it) => it['type'] === 'reasoning')
    check(
      '多段流式：中途回复与最终回复各自保留（不再互相覆盖）',
      multiAgents.length === 2 && multiAgents[0] === '我先检查一下环境。' && multiAgents[1] === '最终回答：完成。',
      JSON.stringify(multiAgents)
    )
    check('多段流式：message.content 取最后一条 agentMessage', multiMsg?.content === '最终回答：完成。', multiMsg?.content ?? '')
    check(
      '多段流式：思考分段保留（summary 与原始 reasoning 文本两条路径）',
      multiReasons.length === 2 &&
        JSON.stringify(multiReasons[0]['summary'] ?? []).includes('先确认工作区') &&
        JSON.stringify(multiReasons[1]['content'] ?? []).includes('工具已返回'),
      JSON.stringify(multiReasons.map((r) => ({ summary: r['summary'], content: r['content'] })))
    )
    check(
      '多段流式：msg.reasoning 汇总两段思考（不是空也不是只剩最后一段）',
      (multiMsg?.reasoning ?? '').includes('先确认工作区') && (multiMsg?.reasoning ?? '').includes('工具已返回'),
      multiMsg?.reasoning ?? ''
    )
    check(
      '多段流式：工具调用条目保留在时间线里',
      multiItems.some((it) => it['type'] === 'mcpToolCall' && it['status'] === 'completed')
    )
    check(
      '多段流式：中途回复的增量事件逐条发出（codex:item）',
      emitted.some(
        (e) =>
          e.type === 'codex:item' &&
          e.conversationId === multiConv.id &&
          e.item.type === 'agentMessage' &&
          e.item.text === '我先检查'
      )
    )
    check(
      '多段流式：最终回复完成后发出 message:patched',
      emitted.some((e) => e.type === 'message:patched' && e.conversationId === multiConv.id && e.patch.content === '最终回答：完成。')
    )

    // 插话（turn/steer）：拆出新 assistant 消息承接插话之后的回复，用户气泡后面能看到回复而不是「停了」
    const steerConv = Conversation.create('work', '', 'work')
    conversations.set(steerConv.id, steerConv)
    const finishSteer = waitFinish(steerConv.id)
    const firstSend = service.send(steerConv.id, 'STEER-TEST 慢任务')
    await firstSend
    await new Promise((resolve) => setTimeout(resolve, 500))
    await service.send(steerConv.id, '我的插话')
    await finishSteer
    const steerMsgs = steerConv.messages
    const steerItem = (idx: number): Array<Record<string, unknown>> => {
      try {
        return JSON.parse(steerMsgs[idx]?.codexItemsJson ?? '[]') as Array<Record<string, unknown>>
      } catch {
        return []
      }
    }
    check(
      '插话：消息顺序为 用户 → 旧回复 → 插话 → 新回复（新开 assistant 承接插话后的输出）',
      steerMsgs.length === 4 &&
        steerMsgs[0].role === 'user' &&
        steerMsgs[1].role === 'assistant' &&
        steerMsgs[1].content === 'BEFORE STEER DONE' &&
        steerMsgs[2].role === 'user' &&
        steerMsgs[2].content === '我的插话' &&
        steerMsgs[3].role === 'assistant' &&
        steerMsgs[3].content === '收到插话，继续。',
      steerMsgs.map((m) => m.role + ':' + m.content.slice(0, 18)).join(' | ')
    )
    check(
      '插话：用户消息不重复追加',
      steerMsgs.filter((m) => m.role === 'user' && m.content === '我的插话').length === 1
    )
    check(
      '插话：两条 assistant 各自保留 agentMessage（复用 msg_1 也不会被合并/覆盖）',
      steerItem(1).some((it) => it['type'] === 'agentMessage' && it['text'] === 'BEFORE STEER DONE') &&
        steerItem(3).some((it) => it['type'] === 'agentMessage' && it['text'] === '收到插话，继续。')
    )
    check(
      '插话：turn:finished 落在新的 assistant 消息上',
      emitted.some(
        (e) => e.type === 'turn:finished' && e.conversationId === steerConv.id && e.messageId === steerMsgs[3]?.id && e.status === 'ok'
      )
    )

    // 终端执行：「从不审批 + 工作区可写」按完全权限执行，终端里的 python 可直接 import 随包 guncat_office
    if (process.platform === 'win32') {
      const prevSettings = svcStore.load()
      // 走 CodexService.saveSettings 更新它自己的配置缓存（与界面保存设置的路径一致）
      service.saveSettings({ ...prevSettings, approvalPolicy: 'never', sandboxMode: 'workspace-write' })
      const execConv = Conversation.create('work', '', 'work')
      conversations.set(execConv.id, execConv)
      const finishExec = waitFinish(execConv.id)
      await service.send(execConv.id, '终端执行测试')
      await finishExec
      const execItem = emitted
        .filter((e) => e.type === 'codex:item' && e.conversationId === execConv.id && e.item.type === 'commandExecution')
        .map((e) => (e.type === 'codex:item' ? e.item : undefined))
        .pop()
      const execOut = String(execItem?.output ?? '')
      check(
        '终端执行：从不审批时终端直接运行（PowerShell 输出正常）',
        execItem !== undefined && execItem.status === 'completed' && execOut.includes('CODEX-TERM-OK'),
        (execItem?.status ?? 'missing') + ' / ' + execOut.slice(0, 120)
      )
      check(
        '终端执行：终端里的 python 可 import 随包 guncat_office（PYTHONPATH 已注入）',
        execOut.includes('office-ok'),
        execOut.slice(0, 160)
      )
      check(
        '终端执行：不弹审批卡片也不报沙箱拦截',
        !emitted.some((e) => e.type === 'codex:approval' && e.approval.conversationId === execConv.id)
      )
      svcStore.save(prevSettings)
      service.saveSettings(prevSettings)
    }
  } finally {
    service.dispose()
    mockServer.close()
  }

  console.log(`\nCodex 引擎验证：通过 ${passed} 项，失败 ${failed} 项`)
  if (failed > 0) {
    console.log('失败项：')
    for (const f of failures) {
      console.log('  - ' + f)
    }
    process.exitCode = 1
  }
  // 等子进程退出后清理临时目录（重试几次，Windows 上文件句柄释放有延迟）
  await new Promise((resolve) => setTimeout(resolve, 300))
  for (let i = 0; i < 5; i++) {
    try {
      fs.rmSync(base, { recursive: true, force: true })
      break
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 300))
    }
  }
}

main().catch((error: unknown) => {
  console.error('Codex 引擎自检异常：', error)
  process.exit(1)
})

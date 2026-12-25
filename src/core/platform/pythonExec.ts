// 平台适配层：本机 Python 解释器发现与子进程执行（node:child_process）。
//
// 为什么单独一层：电脑版 run_python 不使用鸿蒙侧的应用内原生 CPython，而是调用本机安装的
// 系统 Python 3.10+（每调用一个独立进程，天然隔离；随包 guncat_office 经 PYTHONPATH 注入）。
// 这里只管「找解释器、拉起进程、收输出、超时杀进程树」，工具语义/格式化/落盘留在
// service/PythonService.ts；策略与平台细节因此可以分别验证。
import { spawn, spawnSync, type ChildProcess, type SpawnOptions } from 'node:child_process'
import fs from 'node:fs'
import process from 'node:process'
import { buildCleanEnv } from './shellExec'

/** 探测到的本机 Python 运行时 */
export interface PythonRuntime {
  /** 启动解释器的命令前缀: [executable] 或 ['py', '-3'] */
  command: string[]
  /** 展示用名称（例如 C:\Python312\python.exe 或 py -3） */
  label: string
  /** 实际解释器可执行文件（由 sys.executable 探测得到；探测不到时回退 label） */
  executable: string
  /** 版本号，如 3.12.7 */
  version: string
}

export interface PythonDiscovery {
  runtime: PythonRuntime | null
  /** 找不到时可直接返回给模型/用户的可行动错误；找到时为空串 */
  error: string
  /** 尝试过的候选，便于排障 */
  tried: string[]
}

interface Candidate {
  command: string[]
  label: string
  fromEnv: boolean
}

const MIN_MAJOR: number = 3
const MIN_MINOR: number = 10
const PROBE_TIMEOUT_MS: number = 6000
// 探测时用独立最小环境：只需要 PATH 等，不注入 PYTHONPATH/PYTHONHOME，避免用户环境干扰版本判断。
const PROBE_CODE: string =
  'import sys; print("%d.%d.%d" % sys.version_info[:3]); print(sys.executable or "")'

function probeEnv(): Record<string, string> {
  const env: Record<string, string> = buildCleanEnv()
  delete env['PYTHONHOME']
  delete env['PYTHONPATH']
  return env
}

function candidateList(): Candidate[] {
  const out: Candidate[] = []
  const rawEnv: string = (process.env.GUNCAT_PYTHON ?? '').trim()
  const envPython: string = rawEnv.replace(/^"+|"+$/g, '').replace(/^'+|'+$/g, '').trim()
  if (envPython !== '') {
    out.push({ command: [envPython], label: 'GUNCAT_PYTHON=' + envPython, fromEnv: true })
  }
  if (process.platform === 'win32') {
    out.push({ command: ['python'], label: 'python', fromEnv: false })
    out.push({ command: ['py', '-3'], label: 'py -3', fromEnv: false })
    out.push({ command: ['python3'], label: 'python3', fromEnv: false })
  } else {
    out.push({ command: ['python3'], label: 'python3', fromEnv: false })
    out.push({ command: ['python'], label: 'python', fromEnv: false })
  }
  return out
}

interface ProbeOutcome {
  ok: boolean
  runtime?: PythonRuntime
  reason: string
}

function probeCandidate(candidate: Candidate): Promise<ProbeOutcome> {
  return new Promise<ProbeOutcome>((resolve: (v: ProbeOutcome) => void): void => {
    let settled: boolean = false
    let stdout: string = ''
    let stderr: string = ''
    let timer: ReturnType<typeof setTimeout> | null = null
    const finish = (o: ProbeOutcome): void => {
      if (settled) {
        return
      }
      settled = true
      if (timer !== null) {
        clearTimeout(timer)
      }
      resolve(o)
    }
    let child: ChildProcess
    try {
      child = spawn(candidate.command[0], candidate.command.slice(1).concat(['-c', PROBE_CODE]), {
        env: probeEnv(),
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch (e) {
      finish({ ok: false, reason: '无法启动: ' + (e instanceof Error ? e.message : String(e)) })
      return
    }
    timer = setTimeout((): void => {
      try { child.kill() } catch { /* 忽略 */ }
      finish({ ok: false, reason: '探测超时(' + PROBE_TIMEOUT_MS.toString() + 'ms)' })
    }, PROBE_TIMEOUT_MS)
    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string): void => { stdout += chunk })
    child.stderr?.on('data', (chunk: string): void => { stderr += chunk })
    child.on('error', (err: Error): void => {
      finish({ ok: false, reason: err.message })
    })
    child.on('close', (code: number | null): void => {
      if (settled) {
        return
      }
      if (code !== 0) {
        const detail: string = (stderr || stdout).trim().replace(/\s+/g, ' ').slice(0, 160)
        finish({ ok: false, reason: detail !== '' ? detail : '退出码 ' + String(code) })
        return
      }
      const lines: string[] = stdout.trim().split(/\r?\n/)
      const version: string = (lines[0] ?? '').trim()
      const executable: string = (lines[1] ?? '').trim()
      const parts: number[] = version.split('.').map((n: string): number => parseInt(n, 10))
      const major: number = parts[0] ?? 0
      const minor: number = parts[1] ?? 0
      if (major !== MIN_MAJOR || minor < MIN_MINOR || isNaN(major) || isNaN(minor)) {
        finish({
          ok: false,
          reason: '版本 ' + (version || '未知') + ' 低于所需 Python ' + MIN_MAJOR.toString() + '.' + MIN_MINOR.toString() + '+'
        })
        return
      }
      const label: string = executable !== '' ? executable : candidate.label
      finish({
        ok: true,
        reason: '',
        runtime: { command: candidate.command, label: candidate.label, executable: label, version }
      })
    })
  })
}

function notFoundError(tried: string[], reasons: string[]): string {
  const lines: string[] = []
  lines.push('未找到可用的 Python ' + MIN_MAJOR.toString() + '.' + MIN_MINOR.toString() + '+ 解释器。')
  lines.push('电脑版的 run_python / Office Studio 调用本机安装的 Python（不是应用内置解释器）。')
  lines.push('解决办法：')
  lines.push('  1) 安装 Python ' + MIN_MAJOR.toString() + '.' + MIN_MINOR.toString() + ' 或更高版本（python.org 官方安装包，安装时勾选 "Add python.exe to PATH"）；')
  lines.push('  2) 或设置环境变量 GUNCAT_PYTHON 指向 python 可执行文件（例如 C:\\Python312\\python.exe），然后重启应用。')
  lines.push('已尝试：')
  for (let i: number = 0; i < tried.length; i++) {
    lines.push('  - ' + tried[i] + ' → ' + reasons[i])
  }
  lines.push('Office Studio 与技能脚本还依赖常用第三方库：python-pptx、python-docx、openpyxl、XlsxWriter、Pillow、lxml、numpy')
  lines.push('（pandas、matplotlib、scipy 等按任务需要）。安装解释器后执行：')
  lines.push('  <python> -m pip install python-pptx python-docx openpyxl XlsxWriter Pillow lxml numpy')
  return lines.join('\n')
}

/** 探测本机 Python（不缓存；缓存与失效策略见 resolvePython/resetPythonCache） */
export async function discoverPython(): Promise<PythonDiscovery> {
  const candidates: Candidate[] = candidateList()
  const tried: string[] = []
  const reasons: string[] = []
  for (let i: number = 0; i < candidates.length; i++) {
    const c: Candidate = candidates[i]
    const outcome: ProbeOutcome = await probeCandidate(c)
    tried.push(c.label)
    if (outcome.ok && outcome.runtime !== undefined) {
      return { runtime: outcome.runtime, error: '', tried }
    }
    reasons.push(outcome.reason)
  }
  return { runtime: null, error: notFoundError(tried, reasons), tried }
}

interface CacheState {
  key: string
  result: PythonDiscovery
}
let cache: CacheState | null = null

function envKey(): string {
  return (process.env.GUNCAT_PYTHON ?? '').trim()
}

/**
 * 解析本机 Python（缓存结果）。GUNCAT_PYTHON 改变时自动重新探测；
 * 失败结果同样缓存（避免每次工具调用都等待若干次探测超时），用户安装/配置后可通过
 * resetPythonCache() 或重启应用恢复。
 */
export async function resolvePython(): Promise<PythonDiscovery> {
  const key: string = envKey()
  if (cache !== null && cache.key === key) {
    return cache.result
  }
  const result: PythonDiscovery = await discoverPython()
  cache = { key, result }
  return result
}

/** 清空探测缓存（测试/设置变更时使用） */
export function resetPythonCache(): void {
  cache = null
}

export interface PythonProcessOptions {
  runtime: PythonRuntime
  /** 已写入磁盘的临时脚本路径；以独立进程执行该脚本 */
  scriptPath: string
  /** 工作目录（绝对路径；由调用方做工作区边界校验） */
  cwd: string
  /** 完整子进程环境 */
  env: Record<string, string>
  timeoutMs: number
  /** 单条流最多保留的字符数（超出丢弃尾部并计数，防失控输出吃光内存） */
  maxStreamChars: number
}

export interface PythonProcessOutcome {
  /** 进程是否成功拉起 */
  started: boolean
  /** 拉起失败原因（未找到解释器/工作目录不存在等） */
  error: string
  /** 进程退出码；被信号终止或无法获取时为 -1 */
  exitCode: number
  /** 终止信号（如 SIGKILL）；无则为空串 */
  signal: string
  timedOut: boolean
  /** 是否由工具主动终止（超时杀进程树） */
  killed: boolean
  stdout: string
  stderr: string
  stdoutDropped: number
  stderrDropped: number
  durationMs: number
}

function killTree(child: ChildProcess): void {
  const pid: number | undefined = child.pid
  if (pid === undefined || pid <= 0) {
    try { child.kill() } catch { /* 忽略 */ }
    return
  }
  if (process.platform === 'win32') {
    // Windows 没有进程组信号：taskkill /T 递归终止整棵进程树，再兜底 child.kill()
    try {
      spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], {
        windowsHide: true,
        stdio: 'ignore',
        timeout: 8000
      })
    } catch {
      // 忽略，走 child.kill 兜底
    }
    try { child.kill() } catch { /* 忽略 */ }
    return
  }
  // POSIX：spawn 时 detached=true 让子进程自成进程组，负 pid 一次带走整组
  try {
    process.kill(-pid, 'SIGTERM')
  } catch {
    try { child.kill('SIGTERM') } catch { /* 忽略 */ }
  }
  const hardKill: ReturnType<typeof setTimeout> = setTimeout((): void => {
    try { process.kill(-pid, 'SIGKILL') } catch { /* 忽略 */ }
    try { child.kill('SIGKILL') } catch { /* 忽略 */ }
  }, 800)
  if (typeof hardKill.unref === 'function') {
    hardKill.unref()
  }
}

/** 以独立子进程执行一段已落盘的 Python 脚本，收集 stdout/stderr；超时终止整个进程树。 */
export function runPythonProcess(options: PythonProcessOptions): Promise<PythonProcessOutcome> {
  return new Promise<PythonProcessOutcome>((resolve: (v: PythonProcessOutcome) => void): void => {
    const startedAt: number = Date.now()
    let stdout: string = ''
    let stderr: string = ''
    let stdoutDropped: number = 0
    let stderrDropped: number = 0
    let timedOut: boolean = false
    let settled: boolean = false
    let started: boolean = false
    let spawnError: string = ''
    let killFallback: ReturnType<typeof setTimeout> | null = null

    const outcome = (exitCode: number, signal: string): PythonProcessOutcome => ({
      started,
      error: spawnError,
      exitCode,
      signal,
      timedOut,
      killed: timedOut,
      stdout,
      stderr,
      stdoutDropped,
      stderrDropped,
      durationMs: Date.now() - startedAt
    })

    let child: ChildProcess
    try {
      const args: string[] = options.runtime.command.slice(1).concat(['-u', options.scriptPath])
      const spawnOptions: SpawnOptions = {
        cwd: options.cwd,
        env: options.env,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        detached: process.platform !== 'win32'
      }
      child = spawn(options.runtime.command[0], args, spawnOptions)
    } catch (e) {
      spawnError = e instanceof Error ? e.message : String(e)
      resolve(outcome(-1, ''))
      return
    }
    started = true

    const finalize = (exitCode: number, signal: string, force: boolean = false): void => {
      if (settled) {
        return
      }
      settled = true
      clearTimeout(timer)
      if (killFallback !== null) {
        clearTimeout(killFallback)
      }
      if (force) {
        try { child.stdout?.destroy() } catch { /* 忽略 */ }
        try { child.stderr?.destroy() } catch { /* 忽略 */ }
      }
      resolve(outcome(exitCode, signal))
    }

    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string): void => {
      if (stdout.length < options.maxStreamChars) {
        const room: number = options.maxStreamChars - stdout.length
        if (chunk.length <= room) {
          stdout += chunk
        } else {
          stdout += chunk.slice(0, room)
          stdoutDropped += chunk.length - room
        }
      } else {
        stdoutDropped += chunk.length
      }
    })
    child.stderr?.on('data', (chunk: string): void => {
      if (stderr.length < options.maxStreamChars) {
        const room: number = options.maxStreamChars - stderr.length
        if (chunk.length <= room) {
          stderr += chunk
        } else {
          stderr += chunk.slice(0, room)
          stderrDropped += chunk.length - room
        }
      } else {
        stderrDropped += chunk.length
      }
    })
    child.on('error', (err: Error): void => {
      if (!settled && child.pid === undefined) {
        started = false
      }
      spawnError = err.message
      finalize(-1, '')
    })
    child.on('close', (code: number | null, signal: NodeJS.Signals | null): void => {
      finalize(code === null ? -1 : code, signal ?? '')
    })

    const timer: ReturnType<typeof setTimeout> = setTimeout((): void => {
      if (settled) {
        return
      }
      timedOut = true
      killTree(child)
      // 极端情况下（孙进程仍占着管道/拒绝退出）也不能让 Promise 永不返回
      killFallback = setTimeout((): void => {
        finalize(-1, '')
      }, 5000)
    }, options.timeoutMs)
  })
}

// 沙箱里可用的 Python 运行时（Windows）。
//
// 背景：Codex 在 Windows 上用 MXC 沙箱执行终端命令时，Microsoft Store 版 Python 的 WindowsApps 执行别名
// 无法启动（终端报「程序 python.exe 无法运行: 系统无法访问此文件」），导致沙箱模式下工作区里的 Python 脚本、
// Office Studio（guncat_office）全都跑不起来。
//
// 做法：把系统 Python 的安装目录（base_prefix）复制到应用数据目录（按版本+路径哈希只复制一次），
//   - 启动 app-server 时把它前置到 PATH（终端里的 python / python3 / pip 解析到它）；
//   - 该目录作为 workspace-write 沙箱的额外可写根（MXC 只允许执行可访问的根内的程序，pip install 也可写）；
//   - 系统 Python 的用户 site-packages（如 Store 版的 LocalCache\local-packages\...\site-packages）加入
//     PYTHONPATH（只读引用，沙箱内可读），用户已装的第三方库照常可 import。
import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { filesDir } from '@core/platform/appPaths'
import { resolvePython } from '@core/platform/pythonExec'
import { bootLog } from '../bootlog'

export interface PythonRuntimeProvision {
  /** 复制出来的运行时目录：PATH 前置 + 沙箱额外可写根 */
  binDir: string
  /** 额外加入 PYTHONPATH 的目录（系统 Python 的用户级 site-packages 等） */
  pythonPath: string[]
}

interface PythonProbe {
  executable?: string
  base_prefix?: string
  version?: string
  path?: string[]
}

const PROBE_TIMEOUT_MS = 15000
const MARKER = '.guncat-python-runtime.json'
let cached: PythonRuntimeProvision | null | undefined
let inflight: Promise<PythonRuntimeProvision | null> | null = null

function probePython(command: string[]): Promise<PythonProbe | null> {
  return new Promise((resolve) => {
    const code =
      'import sys, json; print("GUNCAT_PROBE=" + json.dumps({"executable": sys.executable, "base_prefix": sys.base_prefix, "version": "%d.%d.%d" % sys.version_info[:3], "path": sys.path}))'
    let out = ''
    let done = false
    let child: ReturnType<typeof spawn> | null = null
    const finish = (value: PythonProbe | null): void => {
      if (done) {
        return
      }
      done = true
      clearTimeout(timer)
      try {
        child?.kill()
      } catch {
        // 忽略
      }
      resolve(value)
    }
    const timer = setTimeout(() => finish(null), PROBE_TIMEOUT_MS)
    try {
      child = spawn(command[0], [...command.slice(1), '-c', code], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe']
      })
    } catch {
      finish(null)
      return
    }
    child.stdout?.setEncoding('utf8')
    child.stdout?.on('data', (chunk: string) => {
      out += chunk
    })
    child.on('error', () => finish(null))
    child.on('close', () => {
      const line = out.split(/\r?\n/).find((l) => l.trim().startsWith('GUNCAT_PROBE='))
      if (line === undefined) {
        finish(null)
        return
      }
      try {
        finish(JSON.parse(line.trim().slice('GUNCAT_PROBE='.length)) as PythonProbe)
      } catch {
        finish(null)
      }
    })
  })
}

function normalizeDir(p: string): string {
  return path.resolve(p).replace(/[\\/]+$/, '').toLowerCase()
}

function isInside(child: string, parent: string): boolean {
  const c = normalizeDir(child)
  const p = normalizeDir(parent)
  return c === p || c.startsWith(p + path.sep)
}

/** 补上 python3.exe / pip.exe 入口（Store 包的安装目录里只有 python.exe / pip3.13.exe，别名在 WindowsApps 里被沙箱挡住） */
function ensureLoaderAliases(dir: string): void {
  const py = path.join(dir, 'python.exe')
  if (fs.existsSync(py)) {
    const alias = path.join(dir, 'python3.exe')
    if (!fs.existsSync(alias)) {
      try {
        fs.copyFileSync(py, alias)
      } catch {
        // 忽略
      }
    }
  }
  if (!fs.existsSync(path.join(dir, 'pip.exe'))) {
    try {
      const pip3 = fs.readdirSync(dir).find((n) => /^pip3(\.\d+)?\.exe$/i.test(n))
      if (pip3 !== undefined) {
        fs.copyFileSync(path.join(dir, pip3), path.join(dir, 'pip.exe'))
      }
    } catch {
      // 忽略
    }
  }
}

export async function prepareSandboxPython(): Promise<PythonRuntimeProvision | null> {
  if (process.platform !== 'win32') {
    return null
  }
  if (process.env.GUNCAT_SKIP_PY_RUNTIME === '1') {
    return null
  }
  if (cached !== undefined) {
    return cached
  }
  if (inflight !== null) {
    return inflight
  }
  inflight = doPrepare().finally(() => {
    inflight = null
  })
  const result = await inflight
  cached = result
  return result
}

async function doPrepare(): Promise<PythonRuntimeProvision | null> {
  const found = await resolvePython()
  const runtime = found.runtime
  if (runtime === null) {
    return null
  }
  const probe = await probePython(runtime.command)
  if (probe === null || typeof probe.base_prefix !== 'string' || probe.base_prefix === '') {
    return null
  }
  const basePrefix = probe.base_prefix
  try {
    if (!fs.statSync(basePrefix).isDirectory()) {
      return null
    }
  } catch {
    return null
  }
  const version = typeof probe.version === 'string' && probe.version !== '' ? probe.version : 'python'
  const hash = crypto.createHash('sha1').update(basePrefix.toLowerCase() + '|' + version).digest('hex').slice(0, 8)
  const root = path.join(filesDir(), 'python-runtime')
  const target = path.join(root, version + '-' + hash)
  const markerPath = path.join(target, MARKER)
  let ready = false
  try {
    if (fs.existsSync(markerPath)) {
      const marker = JSON.parse(fs.readFileSync(markerPath, 'utf8')) as { basePrefix?: string; version?: string }
      ready = marker.basePrefix === basePrefix && marker.version === version
    }
  } catch {
    ready = false
  }
  if (!ready) {
    const startedAt = Date.now()
    fs.mkdirSync(root, { recursive: true })
    const tmp = path.join(root, '.tmp-' + version + '-' + String(process.pid) + '-' + String(Date.now()))
    try {
      await fsp.rm(tmp, { recursive: true, force: true })
      await fsp.cp(basePrefix, tmp, { recursive: true, force: true })
      ensureLoaderAliases(tmp)
      fs.writeFileSync(
        path.join(tmp, MARKER),
        JSON.stringify({ basePrefix, version, createdAt: Date.now() }),
        'utf8'
      )
      await fsp.rm(target, { recursive: true, force: true })
      await fsp.rename(tmp, target)
      bootLog(
        '[codex] 已准备沙箱 Python 运行时: ' +
          target +
          '（' +
          String(Math.round((Date.now() - startedAt) / 1000)) +
          's，来源 ' +
          basePrefix +
          '）'
      )
    } catch (error) {
      bootLog('[codex] 复制沙箱 Python 运行时失败: ' + String(error))
      try {
        await fsp.rm(tmp, { recursive: true, force: true })
      } catch {
        // 忽略
      }
      return null
    }
  }
  ensureLoaderAliases(target)
  const pythonPath: string[] = []
  for (const entry of Array.isArray(probe.path) ? probe.path : []) {
    if (typeof entry !== 'string' || entry.trim() === '') {
      continue
    }
    const dir = path.resolve(entry)
    if (isInside(dir, basePrefix) || isInside(dir, target)) {
      continue
    }
    try {
      if (!fs.statSync(dir).isDirectory()) {
        continue
      }
    } catch {
      continue
    }
    if (pythonPath.indexOf(dir) < 0) {
      pythonPath.push(dir)
    }
  }
  return { binDir: target, pythonPath }
}

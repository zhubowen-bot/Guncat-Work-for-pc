// workspaceManager: 文件管理（对齐鸿蒙 8.0 WorkspaceManagerPage + WorkFileService 的文件管理部分）
//
// 与对话共享同一份工作区目录：根目录经 SessionManager.workspaceRoot(conversationId) 取得，
// 默认沙箱 <filesDir>/workspaces/<convId> 与用户自选的自定义目录一视同仁。
//
// 桌面端与鸿蒙的差异（功能对齐、换实现）：
//   · 没有 Preview Kit / 系统分享面板：文本与常见图片在页内预览，其余交 shell.openPath；
//     「分享」的等价物是「导出/另存为副本」（AIGC 开关打开时文本副本带显式标识）
//     与「在文件夹中显示」（shell.showItemInFolder）。
//   · 所有路径先过 normalizeRel + realpath 双重校验：拒绝绝对路径、盘符、..、UNC、
//     控制字符与 NTFS 备用数据流；符号链接不能把读写带出工作区根。
//   · 绝不修改工作区原文件：导出 / AIGC 标识只作用于副本；上传重名自动追加序号，不覆盖。
//   · 改名 / 删除后立刻失效 FileObservation 的旧路径登记（目录按前缀整棵失效），
//     保证助手不会把改名后的文件当成「已经读过」。
import fs from 'node:fs'
import path from 'node:path'
import { AigcMark } from '@core/common/AigcMark'
import { FileObservation } from '@core/common/FileObservation'
import { ZipWriter, ZipEntry } from '@core/export/ZipWriterTs'
import {
  FILE_MANAGER_DIR_MAX_ENTRIES,
  FILE_MANAGER_IMAGE_EXTS,
  FILE_MANAGER_IMAGE_PREVIEW_MAX_BYTES,
  FILE_MANAGER_TEXT_EXTS,
  FILE_MANAGER_TEXT_PREVIEW_MAX_BYTES
} from '../ipc/contract'
import type {
  FileManagerCreateFolderPayload,
  FileManagerDeletePayload,
  FileManagerEntryDto,
  FileManagerExportPayload,
  FileManagerImagePreviewPayload,
  FileManagerListPayload,
  FileManagerRenamePayload,
  FileManagerResult,
  FileManagerSpaceDto,
  FileManagerSpacesPayload,
  FileManagerTextPreviewPayload,
  FileManagerUploadPayload
} from '../ipc/contract'
import type { SessionManager } from './session/SessionManager'

// ===== 常量与类型 =====

/** 主列表统计文件数/总大小时的递归扫描上限（超过后标 truncated，数字为下限） */
const SCAN_MAX_ENTRIES: number = 5000
/** ZIP 打包上限（对齐上游 zipWorkspaceEntries：单文件 64 MB、合计 128 MB） */
const ZIP_MAX_SINGLE_BYTES: number = 64 * 1024 * 1024
const ZIP_MAX_TOTAL_BYTES: number = 128 * 1024 * 1024
/** 单文件导出时补 AIGC 显式标识的体积上限（对齐上游 exportFileViaPicker 的 4 MB） */
const SINGLE_TEXT_STAMP_MAX_BYTES: number = 4 * 1024 * 1024
/** 递归深度护栏：正常目录远达不到，只防异常文件系统把调用栈打爆 */
const ARCHIVE_MAX_DEPTH: number = 64
const WIN_CASE_INSENSITIVE: boolean = process.platform === 'win32' || process.platform === 'darwin'

interface ElectronDialogShell {
  dialog: {
    showOpenDialog(owner: Electron.BrowserWindow, options: Electron.OpenDialogOptions): Promise<Electron.OpenDialogReturnValue>
    showOpenDialog(options: Electron.OpenDialogOptions): Promise<Electron.OpenDialogReturnValue>
    showSaveDialog(owner: Electron.BrowserWindow, options: Electron.SaveDialogOptions): Promise<Electron.SaveDialogReturnValue>
    showSaveDialog(options: Electron.SaveDialogOptions): Promise<Electron.SaveDialogReturnValue>
  }
  shell: {
    openPath(target: string): Promise<string>
    showItemInFolder(target: string): void
  }
}

/**
 * 动态取 Electron：模块本身不在顶层 import electron，纯文件操作用 Node 即可直接单测
 * （对话框/壳层只在导出、上传、打开、定位这几条路径上按需加载）。
 */
async function electron(): Promise<ElectronDialogShell> {
  const mod: unknown = await import('electron')
  const record = mod as Record<string, unknown>
  const api = (record.dialog !== undefined ? record : (record.default as Record<string, unknown>) ?? record) as unknown as ElectronDialogShell
  return api
}

interface RootContext {
  conversationId: string
  /** session.workspaceRoot 原样字符串：FileObservation 的登记键就是以它为前缀拼出来的 */
  rawRoot: string
  /** path.resolve 后的工作区根（保留用户路径形态，不解析符号链接） */
  root: string
  /** realpath 后的规范根：所有越界判定都以它为准 */
  realRoot: string
}

interface InspectedEntry {
  rel: string
  abs: string
  realAbs: string
  isSymlink: boolean
  isDirectory: boolean
  size: number
  mtimeMs: number
}

interface ArchiveFile {
  entryPath: string
  abs: string
  size: number
}

interface ExportTarget {
  ctx: RootContext
  rel: string
  kind: 'file' | 'dir' | 'workspace'
  entry: InspectedEntry | null
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error }
}

function errMsg(e: unknown): string {
  if (e instanceof Error) {
    return e.message
  }
  return String(e)
}

function formatSize(bytes: number): string {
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

function baseName(rel: string): string {
  const cut: number = rel.lastIndexOf('/')
  return cut >= 0 ? rel.slice(cut + 1) : rel
}

function extOf(rel: string): string {
  const name: string = baseName(rel)
  const dot: number = name.lastIndexOf('.')
  if (dot <= 0 || dot === name.length - 1) {
    return ''
  }
  return name.slice(dot + 1).toLowerCase()
}

// ===== 路径安全边界 =====

/**
 * 规范化工作区相对路径。
 * 返回 null = 非法（绝对路径、盘符、UNC、..、NUL/控制字符、NTFS 冒号、Windows 尾随点/空格）；
 * 返回 '' = 工作区根（调用方按操作决定是否允许）；否则返回无首尾斜杠的 POSIX 相对路径。
 */
function normalizeRel(input: unknown): string | null {
  if (typeof input !== 'string') {
    return null
  }
  let raw: string = input.trim()
  if (raw === '' || raw === '.' || raw === './') {
    return ''
  }
  // Windows 反斜杠一律按分隔符处理，防止 '..\\..' 这类写法绕过
  raw = raw.split('\\').join('/')
  raw = raw.replace(/\/+$/, '')
  if (raw === '') {
    return ''
  }
  if (raw.startsWith('/')) {
    return null
  }
  if (/^[A-Za-z]:/.test(raw)) {
    return null
  }
  if (raw.indexOf(':') !== -1) {
    return null
  }
  if (/[\x00-\x1f]/.test(raw)) {
    return null
  }
  const segs: string[] = raw.split('/')
  for (let i = 0; i < segs.length; i++) {
    const seg: string = segs[i]
    if (seg === '' || seg === '.' || seg === '..') {
      return null
    }
    if (process.platform === 'win32' && /[ .]$/.test(seg)) {
      return null
    }
  }
  return segs.join('/')
}

function absOf(ctx: RootContext, rel: string): string {
  if (rel === '') {
    return ctx.root
  }
  return path.join(ctx.root, ...rel.split('/'))
}

function isInside(realRoot: string, target: string): boolean {
  const a: string = process.platform === 'win32' ? realRoot.toLowerCase() : realRoot
  const b: string = process.platform === 'win32' ? target.toLowerCase() : target
  if (b === a) {
    return true
  }
  const prefix: string = a.endsWith(path.sep) ? a : a + path.sep
  return b.startsWith(prefix)
}

function entryExists(abs: string): boolean {
  try {
    fs.lstatSync(abs)
    return true
  } catch {
    return false
  }
}

/** 校验会话存在并解析真实工作区根。自定义目录与默认沙箱都走 workspaceRoot。 */
function resolveRoot(session: SessionManager, conversationId: string): { ctx: RootContext } | { error: string } {
  if (typeof conversationId !== 'string' || conversationId.trim() === '') {
    return { error: '会话不存在或已被删除' }
  }
  let conv: unknown = null
  try {
    conv = session.getConversation(conversationId)
  } catch (e) {
    return { error: '读取会话失败: ' + errMsg(e) }
  }
  if (conv === null || conv === undefined) {
    return { error: '会话不存在或已被删除' }
  }
  let rawRoot: string = ''
  try {
    rawRoot = session.workspaceRoot(conversationId)
  } catch (e) {
    return { error: '读取工作区目录失败: ' + errMsg(e) }
  }
  if (typeof rawRoot !== 'string' || rawRoot.trim() === '') {
    return { error: '工作区目录不可用' }
  }
  const root: string = path.resolve(rawRoot)
  let realRoot: string = ''
  try {
    const st: fs.Stats = fs.statSync(root)
    if (!st.isDirectory()) {
      return { error: '工作区目录不可用' }
    }
    realRoot = fs.realpathSync.native(root)
  } catch {
    return { error: '工作区目录不存在或已失效' }
  }
  return { ctx: { conversationId, rawRoot, root, realRoot } }
}

/**
 * 解析一个已存在的条目并做越界校验：
 * lstat 判定符号链接本身，realpath 必须仍在 realRoot 内，stat 跟随链接取真实类型/大小。
 * 指向工作区之外的符号链接一律以「路径越界」拒绝。
 */
function inspectExisting(ctx: RootContext, rel: string): { entry: InspectedEntry } | { error: string } {
  const abs: string = absOf(ctx, rel)
  let ls: fs.Stats
  try {
    ls = fs.lstatSync(abs)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return { error: rel === '' ? '工作区目录不存在或已失效' : '文件或文件夹不存在或已被删除' }
    }
    return { error: '无法访问该路径: ' + errMsg(e) }
  }
  let realAbs: string = ''
  try {
    realAbs = fs.realpathSync.native(abs)
  } catch {
    return { error: '文件或文件夹不存在或已被删除' }
  }
  if (!isInside(ctx.realRoot, realAbs)) {
    return { error: '路径越界，已拒绝访问工作区之外的路径' }
  }
  let st: fs.Stats
  try {
    st = fs.statSync(realAbs)
  } catch {
    return { error: '文件或文件夹不存在或已被删除' }
  }
  return {
    entry: {
      rel,
      abs,
      realAbs,
      isSymlink: ls.isSymbolicLink(),
      isDirectory: st.isDirectory(),
      size: st.isDirectory() ? 0 : st.size,
      mtimeMs: st.mtimeMs
    }
  }
}

/**
 * FileObservation 的登记键与 WorkFileService 保持同一口径：rawRoot + '/' + POSIX 相对路径。
 * Windows 上 rawRoot 可能是反斜杠、默认沙箱根是 filesDir + '/workspaces/...' 混合形态，
 * 不能拿 path.resolve 后的路径去 forget（会一条都对不上）。
 */
function observationKey(rawRoot: string, rel: string): string {
  if (rel === '') {
    return rawRoot
  }
  return rawRoot.replace(/[\\/]+$/, '') + '/' + rel
}

/** 旧路径登记立即失效：路径本身 + 目录前缀下的整棵子树（改名目录时旧子树全部失效） */
function forgetEntryObservations(key: string): void {
  if (key === '') {
    return
  }
  FileObservation.forget(key)
  FileObservation.forgetRoot(key)
}

// ===== 名称校验与重名策略 =====

/** 新建文件夹 / 重命名共用：返回规范化后的名称或可直接展示的错误 */
function validateEntryName(input: unknown): { name: string } | { error: string } {
  if (typeof input !== 'string') {
    return { error: '名称不能为空' }
  }
  const name: string = input.trim()
  if (name === '') {
    return { error: '名称不能为空' }
  }
  if (name === '.' || name === '..') {
    return { error: '名称不能是 . 或 ..' }
  }
  if (name.indexOf('/') !== -1 || name.indexOf('\\') !== -1) {
    return { error: '名称不能包含斜杠' }
  }
  if (/[\x00-\x1f]/.test(name) || /[<>:"|?*]/.test(name)) {
    return { error: '名称不能包含 < > : " | ? * 等非法字符' }
  }
  if (/[ .]$/.test(name)) {
    return { error: '名称不能以点或空格结尾' }
  }
  if (name.length > 120) {
    return { error: '名称过长（最多 120 个字符）' }
  }
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(name)) {
    return { error: '该名称是系统保留名称，请换一个' }
  }
  return { name }
}

/** 外部文件名净化（上传落盘用）：去掉路径分隔符与 Windows 非法字符 */
function sanitizeFileName(name: string): string {
  let out: string = name.replace(/[\\/]/g, '_').replace(/[<>:"|?*\x00-\x1f]/g, '_').trim().replace(/[ .]+$/, '')
  if (out === '' || out === '.' || out === '..') {
    out = '未命名文件'
  }
  if (out.length > 180) {
    const dot: number = out.lastIndexOf('.')
    const ext: string = dot > 0 && out.length - dot <= 20 ? out.slice(dot) : ''
    out = out.slice(0, Math.max(1, 180 - ext.length)) + ext
  }
  return out
}

function splitExt(name: string): [string, string] {
  const dot: number = name.lastIndexOf('.')
  if (dot > 0 && dot < name.length - 1) {
    return [name.slice(0, dot), name.slice(dot)]
  }
  return [name, '']
}

/** a.csv -> a_1.csv（对齐上游 uniqueName 的追加序号风格） */
function suffixedName(base: string, n: number): string {
  const pair: [string, string] = splitExt(base)
  return pair[0] + '_' + n.toString() + pair[1]
}

// ===== 主列表：历史对话的工作区 =====

/** 在一个工作区根内递归统计常规文件/文件夹/总大小（不跟随符号链接、限制扫描量） */
function scanWorkspace(rootReal: string): { fileCount: number; dirCount: number; totalSize: number; truncated: boolean } {
  let fileCount: number = 0
  let dirCount: number = 0
  let totalSize: number = 0
  let visited: number = 0
  let truncated: boolean = false
  const stack: string[] = [rootReal]
  while (stack.length > 0) {
    if (visited >= SCAN_MAX_ENTRIES) {
      truncated = true
      break
    }
    const dir: string = stack.pop() as string
    let entries: fs.Dirent[]
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      continue
    }
    for (let i = 0; i < entries.length; i++) {
      if (visited >= SCAN_MAX_ENTRIES) {
        truncated = true
        break
      }
      visited++
      const full: string = path.join(dir, entries[i].name)
      try {
        const ls: fs.Stats = fs.lstatSync(full)
        if (ls.isSymbolicLink()) {
          // 只统计指向根内且可读的目标；不递归链接目录，既防环也防把根外内容算进大小
          let real: string = ''
          try {
            real = fs.realpathSync.native(full)
          } catch {
            continue
          }
          if (!isInside(rootReal, real)) {
            continue
          }
          let target: fs.Stats
          try {
            target = fs.statSync(real)
          } catch {
            continue
          }
          if (target.isFile()) {
            fileCount++
            totalSize += target.size
          } else if (target.isDirectory()) {
            dirCount++
          }
          continue
        }
        if (ls.isDirectory()) {
          dirCount++
          stack.push(full)
        } else if (ls.isFile()) {
          fileCount++
          totalSize += ls.size
        }
      } catch {
        continue
      }
    }
  }
  return { fileCount, dirCount, totalSize, truncated }
}

/** 对齐上游 conversationTitle 的兜底口径 */
function displayTitle(title: string, mode: string): string {
  const clean: string = title.trim()
  if (clean !== '') {
    return clean
  }
  if (mode === 'work') {
    return '工作模式会话'
  }
  if (mode === 'interactive') {
    return '交互模式会话'
  }
  return '未命名对话'
}

/**
 * 列出所有「历史对话的工作区」：只保留工作区根目录非空（内部空子目录照常保留）的会话，
 * 工作/交互/聊天三种形态都算；工作区根可为默认沙箱目录，也可为用户自选的自定义目录。
 */
export function listSpaces(session: SessionManager): FileManagerResult<FileManagerSpacesPayload> {
  const spaces: FileManagerSpaceDto[] = []
  let summaries: ReturnType<SessionManager['listConversations']>
  try {
    summaries = session.listConversations()
  } catch (e) {
    return fail('读取对话列表失败: ' + errMsg(e))
  }
  for (let i = 0; i < summaries.length; i++) {
    const summary = summaries[i]
    try {
      const conv = session.getConversation(summary.id)
      if (conv === null || conv === undefined) {
        continue
      }
      let rawRoot: string = ''
      try {
        rawRoot = session.workspaceRoot(summary.id)
      } catch {
        continue
      }
      if (typeof rawRoot !== 'string' || rawRoot.trim() === '') {
        continue
      }
      const root: string = path.resolve(rawRoot)
      let st: fs.Stats
      try {
        st = fs.statSync(root)
      } catch {
        continue
      }
      if (!st.isDirectory()) {
        continue
      }
      // 主列表只过滤「工作区根目录为空」的会话；内部空子目录、空文件夹照常保留
      let names: string[] = []
      try {
        names = fs.readdirSync(root)
      } catch {
        continue
      }
      if (names.length === 0) {
        continue
      }
      let realRoot: string = ''
      try {
        realRoot = fs.realpathSync.native(root)
      } catch {
        continue
      }
      const scan = scanWorkspace(realRoot)
      const mode: string = conv.mode !== '' ? conv.mode : summary.mode
      let isCustom: boolean = false
      try {
        isCustom = session.workspaceInfo(summary.id).isCustom === true
      } catch {
        isCustom = false
      }
      spaces.push({
        conversationId: conv.id,
        title: displayTitle(conv.title !== '' ? conv.title : summary.title, mode),
        mode,
        agentId: conv.agentId !== '' ? conv.agentId : summary.agentId,
        createdAt: conv.createdAt > 0 ? conv.createdAt : 0,
        updatedAt: summary.updatedAt > 0 ? summary.updatedAt : conv.updatedAt > 0 ? conv.updatedAt : conv.createdAt,
        mtime: Math.round(st.mtimeMs),
        fileCount: scan.fileCount,
        dirCount: scan.dirCount,
        totalSize: scan.totalSize,
        truncated: scan.truncated,
        isCustom
      })
    } catch {
      // 单个会话元数据/目录异常只跳过该条，不影响其余历史工作区
      continue
    }
  }
  return { ok: true, spaces }
}

// ===== 目录浏览 =====

/**
 * 单层目录列举：目录在前、文件在后，各自按名称升序（与上游 listWorkspace 的目录优先顺序一致）。
 * 符号链接仅当目标仍在工作区根内时才展示，避免点开/导出时读到了根外文件。
 */
export function listDirectory(session: SessionManager, conversationId: string, relInput: unknown = ''): FileManagerResult<FileManagerListPayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法：不能使用绝对路径、盘符、.. 或非法字符')
  }
  const target = inspectExisting(ctx, rel)
  if ('error' in target) {
    return fail(target.error)
  }
  if (!target.entry.isDirectory) {
    return fail('该路径不是文件夹')
  }
  let names: string[]
  try {
    names = fs.readdirSync(target.entry.realAbs)
  } catch (e) {
    return fail('读取目录失败: ' + errMsg(e))
  }
  const dirs: FileManagerEntryDto[] = []
  const files: FileManagerEntryDto[] = []
  for (let i = 0; i < names.length; i++) {
    const name: string = names[i]
    const full: string = path.join(target.entry.realAbs, name)
    let ls: fs.Stats
    try {
      ls = fs.lstatSync(full)
    } catch {
      continue
    }
    let isDir: boolean = false
    let size: number = 0
    let mtimeMs: number = 0
    if (ls.isSymbolicLink()) {
      let real: string = ''
      try {
        real = fs.realpathSync.native(full)
      } catch {
        continue
      }
      if (!isInside(ctx.realRoot, real)) {
        continue
      }
      let st: fs.Stats
      try {
        st = fs.statSync(real)
      } catch {
        continue
      }
      isDir = st.isDirectory()
      size = isDir ? 0 : st.size
      mtimeMs = st.mtimeMs
    } else if (ls.isDirectory()) {
      isDir = true
      mtimeMs = ls.mtimeMs
    } else if (ls.isFile()) {
      size = ls.size
      mtimeMs = ls.mtimeMs
    } else {
      continue
    }
    const pathRel: string = rel === '' ? name : rel + '/' + name
    const dto: FileManagerEntryDto = {
      name,
      path: pathRel,
      isDirectory: isDir,
      size,
      modifiedAt: Math.round(mtimeMs)
    }
    if (isDir) {
      dirs.push(dto)
    } else {
      files.push(dto)
    }
  }
  const byName = (a: FileManagerEntryDto, b: FileManagerEntryDto): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
  dirs.sort(byName)
  files.sort(byName)
  const all: FileManagerEntryDto[] = dirs.concat(files)
  const limit: number = FILE_MANAGER_DIR_MAX_ENTRIES
  const truncated: boolean = all.length > limit
  return {
    ok: true,
    path: rel,
    entries: truncated ? all.slice(0, limit) : all,
    truncated,
    limit
  }
}

// ===== 页内预览 =====

/** 文本 / Markdown / JSON / CSV 等：最多读取前 128 KB 并按 UTF-8 解码，超限时标 truncated */
export function readTextPreview(session: SessionManager, conversationId: string, relInput: unknown): FileManagerResult<FileManagerTextPreviewPayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  if (rel === '') {
    return fail('该路径不是文件')
  }
  const target = inspectExisting(ctx, rel)
  if ('error' in target) {
    return fail(target.error)
  }
  if (target.entry.isDirectory) {
    return fail('该路径是文件夹，无法作为文本预览')
  }
  if (FILE_MANAGER_TEXT_EXTS.indexOf(extOf(rel)) === -1) {
    return fail('该文件类型不支持页内文本预览，请用系统默认程序打开')
  }
  const size: number = target.entry.size
  const limit: number = FILE_MANAGER_TEXT_PREVIEW_MAX_BYTES
  const want: number = Math.min(size, limit)
  let text: string = ''
  if (want > 0) {
    let fd: number = -1
    try {
      fd = fs.openSync(target.entry.realAbs, 'r')
      const buf: Buffer = Buffer.alloc(want)
      let off: number = 0
      while (off < want) {
        const n: number = fs.readSync(fd, buf, off, want - off, off)
        if (n <= 0) {
          break
        }
        off += n
      }
      text = buf.subarray(0, off).toString('utf8')
    } catch (e) {
      return fail('读取文件失败: ' + errMsg(e))
    } finally {
      if (fd >= 0) {
        try {
          fs.closeSync(fd)
        } catch {
          // 关闭失败不影响已读出的内容
        }
      }
    }
    if (text.length > 0 && text.charCodeAt(0) === 0xfeff) {
      text = text.slice(1)
    }
  }
  return { ok: true, path: rel, text, size, limit, truncated: size > limit }
}

/** 常见图片（png/jpg/jpeg/gif/webp/bmp）：整份读为 data URL，超过 16 MB 交系统默认程序 */
export function readImagePreview(session: SessionManager, conversationId: string, relInput: unknown): FileManagerResult<FileManagerImagePreviewPayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  if (rel === '') {
    return fail('该路径不是文件')
  }
  const target = inspectExisting(ctx, rel)
  if ('error' in target) {
    return fail(target.error)
  }
  if (target.entry.isDirectory) {
    return fail('该路径是文件夹，无法作为图片预览')
  }
  if (FILE_MANAGER_IMAGE_EXTS.indexOf(extOf(rel)) === -1) {
    return fail('该图片格式不支持页内预览，请用系统默认程序打开')
  }
  if (target.entry.size > FILE_MANAGER_IMAGE_PREVIEW_MAX_BYTES) {
    return fail('图片过大（' + formatSize(target.entry.size) + '），无法在页内预览，请用系统默认程序打开')
  }
  let bytes: Buffer
  try {
    bytes = fs.readFileSync(target.entry.realAbs)
  } catch (e) {
    return fail('读取图片失败: ' + errMsg(e))
  }
  if (bytes.length > FILE_MANAGER_IMAGE_PREVIEW_MAX_BYTES) {
    return fail('图片过大，无法在页内预览，请用系统默认程序打开')
  }
  const mime: string = mimeOfImage(rel)
  return {
    ok: true,
    dataUrl: 'data:' + mime + ';base64,' + bytes.toString('base64'),
    mimeType: mime,
    size: bytes.length
  }
}

function mimeOfImage(rel: string): string {
  switch (extOf(rel)) {
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'gif':
      return 'image/gif'
    case 'webp':
      return 'image/webp'
    case 'bmp':
      return 'image/bmp'
    default:
      return 'application/octet-stream'
  }
}

// ===== 新建文件夹 / 重命名 / 删除 =====

/** 在当前目录（parentRel='' 为工作区根）下新建文件夹；名称 trim 后校验空白、非法字符与重名 */
export function createFolder(session: SessionManager, conversationId: string, parentRelInput: unknown, nameInput: unknown): FileManagerResult<FileManagerCreateFolderPayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const parentRel = normalizeRel(parentRelInput)
  if (parentRel === null) {
    return fail('当前目录路径不合法')
  }
  const checked = validateEntryName(nameInput)
  if ('error' in checked) {
    return fail(checked.error)
  }
  const name: string = checked.name
  const parent = inspectExisting(ctx, parentRel)
  if ('error' in parent) {
    return fail(parentRel === '' ? '工作区目录不存在或已失效' : '当前目录不存在或已被删除')
  }
  if (!parent.entry.isDirectory) {
    return fail('当前目录不存在或已被删除')
  }
  const targetAbs: string = path.join(parent.entry.realAbs, name)
  if (!isInside(ctx.realRoot, targetAbs)) {
    return fail('路径不合法')
  }
  if (entryExists(targetAbs)) {
    return fail('已存在同名文件或文件夹')
  }
  try {
    fs.mkdirSync(targetAbs)
  } catch (e) {
    const code: string = (e as NodeJS.ErrnoException).code ?? ''
    if (code === 'EEXIST') {
      return fail('已存在同名文件或文件夹')
    }
    return fail('新建文件夹失败: ' + errMsg(e))
  }
  return { ok: true, path: parentRel === '' ? name : parentRel + '/' + name }
}

/**
 * 重命名文件或文件夹：newName 只允许单段名称（不含路径分隔符 / ..）。
 * 只操作源条目本身（符号链接只改链接名，不跟随目标）；不覆盖任何已有条目。
 * 成功后旧路径与被覆盖的新路径的 FileObservation 登记立即失效。
 */
export function renameEntry(session: SessionManager, conversationId: string, relInput: unknown, newNameInput: unknown): FileManagerResult<FileManagerRenamePayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  if (rel === '') {
    return fail('不能重命名工作区根目录')
  }
  const checked = validateEntryName(newNameInput)
  if ('error' in checked) {
    return fail(checked.error)
  }
  const newName: string = checked.name
  const cut: number = rel.lastIndexOf('/')
  const parentRel: string = cut >= 0 ? rel.slice(0, cut) : ''
  const oldName: string = cut >= 0 ? rel.slice(cut + 1) : rel
  if (newName === oldName) {
    return { ok: true, path: rel, changed: false }
  }
  const parent = inspectExisting(ctx, parentRel)
  if ('error' in parent) {
    return fail(parentRel === '' ? '工作区目录不存在或已失效' : '父目录不存在或已被删除')
  }
  if (!parent.entry.isDirectory) {
    return fail('父目录不存在或已被删除')
  }
  const srcAbs: string = path.join(parent.entry.realAbs, oldName)
  let ls: fs.Stats
  try {
    ls = fs.lstatSync(srcAbs)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return fail('文件或文件夹不存在或已被删除')
    }
    return fail('无法访问该路径: ' + errMsg(e))
  }
  // 普通条目：真实路径必须仍在根内；符号链接条目只改链接本身，不跟随目标（所以不要求目标在根内）
  if (!ls.isSymbolicLink()) {
    let realSrc: string = ''
    try {
      realSrc = fs.realpathSync.native(srcAbs)
    } catch {
      return fail('文件或文件夹不存在或已被删除')
    }
    if (!isInside(ctx.realRoot, realSrc)) {
      return fail('路径越界，已拒绝操作工作区之外的路径')
    }
  }
  const dstAbs: string = path.join(parent.entry.realAbs, newName)
  if (entryExists(dstAbs)) {
    let collision: boolean = true
    if (WIN_CASE_INSENSITIVE && oldName.toLowerCase() === newName.toLowerCase()) {
      // 仅大小写变更：大小写不敏感的文件系统上 dst 只是解析回源条目自身，不算重名。
      // 但 macOS 可配置为区分大小写：若目录里确实另有精确的新名字条目，仍必须拒绝（防 rename 覆盖）。
      let exactNames: string[] = []
      try {
        exactNames = fs.readdirSync(parent.entry.realAbs)
      } catch {
        exactNames = []
      }
      collision = exactNames.indexOf(newName) !== -1
    }
    if (collision) {
      return fail('已存在同名文件或文件夹')
    }
  }
  try {
    fs.renameSync(srcAbs, dstAbs)
  } catch (e) {
    const code: string = (e as NodeJS.ErrnoException).code ?? ''
    if (code === 'EEXIST' || code === 'ENOTEMPTY') {
      return fail('已存在同名文件或文件夹')
    }
    return fail('重命名失败: ' + errMsg(e))
  }
  const newRel: string = parentRel === '' ? newName : parentRel + '/' + newName
  // 旧路径（含目录下整棵子树）立即失效；新路径若曾残留旧登记也一并清掉，改名后必须重新读取才能被助手编辑
  forgetEntryObservations(observationKey(ctx.rawRoot, rel))
  forgetEntryObservations(observationKey(ctx.rawRoot, newRel))
  return { ok: true, path: newRel, changed: true }
}

/**
 * 删除文件（只读属性兜底）。不走 fs.rmSync：在 Windows + Node 25 上 rmSync 遇到中文等非 ASCII
 * 路径会「返回成功但文件仍在」，这里逐项 unlink/rmdir；只读项先去掉只读位再重试一次。
 */
function unlinkRobust(abs: string): void {
  try {
    fs.unlinkSync(abs)
  } catch (e) {
    const code: string = (e as NodeJS.ErrnoException).code ?? ''
    if (code !== 'EPERM' && code !== 'EACCES') {
      throw e
    }
    fs.chmodSync(abs, 0o666)
    fs.unlinkSync(abs)
  }
}

function rmdirRobust(abs: string): void {
  try {
    fs.rmdirSync(abs)
  } catch (e) {
    const code: string = (e as NodeJS.ErrnoException).code ?? ''
    if (code !== 'EPERM' && code !== 'EACCES') {
      throw e
    }
    fs.chmodSync(abs, 0o777)
    fs.rmdirSync(abs)
  }
}

/**
 * 递归删除目录树：不跟随符号链接 / Windows junction（只移除链接本身），
 * 逐项 unlink/rmdir（避开 fs.rmSync 在 Windows 非 ASCII 路径上的静默失败）。
 */
function removeTree(abs: string): void {
  const st: fs.Stats = fs.lstatSync(abs)
  if (st.isSymbolicLink()) {
    unlinkRobust(abs)
    return
  }
  if (!st.isDirectory()) {
    unlinkRobust(abs)
    return
  }
  const names: string[] = fs.readdirSync(abs)
  for (let i = 0; i < names.length; i++) {
    const child: string = path.join(abs, names[i])
    const cst: fs.Stats = fs.lstatSync(child)
    if (cst.isSymbolicLink()) {
      unlinkRobust(child)
    } else if (cst.isDirectory()) {
      removeTree(child)
    } else {
      unlinkRobust(child)
    }
  }
  rmdirRobust(abs)
}

/**
 * 删除文件 / 文件夹（非空目录递归删除）。
 * 符号链接只删链接本身，不跟随删除目标；禁止删除工作区根；越界路径在解析父目录/真实路径时拒绝。
 * 成功后旧路径及其子树的 FileObservation 登记立即失效。
 */
export function deleteEntry(session: SessionManager, conversationId: string, relInput: unknown): FileManagerResult<FileManagerDeletePayload> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  if (rel === '') {
    return fail('不能删除工作区根目录')
  }
  const cut: number = rel.lastIndexOf('/')
  const parentRel: string = cut >= 0 ? rel.slice(0, cut) : ''
  const oldName: string = cut >= 0 ? rel.slice(cut + 1) : rel
  const parent = inspectExisting(ctx, parentRel)
  if ('error' in parent) {
    return fail(parentRel === '' ? '工作区目录不存在或已失效' : '路径不合法或父目录不存在')
  }
  if (!parent.entry.isDirectory) {
    return fail('父目录不存在或已被删除')
  }
  const srcAbs: string = path.join(parent.entry.realAbs, oldName)
  let ls: fs.Stats
  try {
    ls = fs.lstatSync(srcAbs)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      return fail('文件或文件夹不存在或已被删除')
    }
    return fail('无法访问该路径: ' + errMsg(e))
  }
  try {
    if (ls.isSymbolicLink()) {
      // 链接（含 Windows junction）只移除链接本身，即使目标指向工作区外也不触碰目标
      unlinkRobust(srcAbs)
    } else {
      const realSrc: string = fs.realpathSync.native(srcAbs)
      if (!isInside(ctx.realRoot, realSrc)) {
        return fail('路径越界，已拒绝操作工作区之外的路径')
      }
      if (ls.isDirectory()) {
        removeTree(srcAbs)
      } else {
        unlinkRobust(srcAbs)
      }
    }
  } catch (e) {
    return fail('删除失败: ' + errMsg(e))
  }
  forgetEntryObservations(observationKey(ctx.rawRoot, rel))
  return { ok: true, path: rel }
}

// ===== 上传（系统文件选择框 → 复制进当前目录） =====

/**
 * 上传：系统文件选择框可多选，复制到当前目录（parentRelInput 规范化后必须是工作区根内已存在的目录）。
 * 重名策略对齐上游 savePickedFile：不静默覆盖，自动追加 _1/_2…（独占复制，防并发覆盖）；
 * 返回值逐文件报告实际文件名 / 是否重命名 / 失败原因。
 */
export async function uploadFiles(session: SessionManager, conversationId: string, parentRelInput: unknown, owner?: Electron.BrowserWindow): Promise<FileManagerResult<FileManagerUploadPayload>> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const parentRel = normalizeRel(parentRelInput)
  if (parentRel === null) {
    return fail('当前目录路径不合法')
  }
  const parent = inspectExisting(ctx, parentRel)
  if ('error' in parent) {
    return fail(parentRel === '' ? '工作区目录不存在或已失效' : '当前目录不存在或已被删除')
  }
  if (!parent.entry.isDirectory) {
    return fail('当前目录不存在或已被删除')
  }
  const targetDir: string = parent.entry.realAbs
  const options: Electron.OpenDialogOptions = {
    title: '上传文件到工作区',
    buttonLabel: '上传',
    properties: ['openFile', 'multiSelections']
  }
  let picked: Electron.OpenDialogReturnValue
  try {
    const { dialog } = await electron()
    picked = owner !== undefined ? await dialog.showOpenDialog(owner, options) : await dialog.showOpenDialog(options)
  } catch (e) {
    return fail('打开文件选择框失败: ' + errMsg(e))
  }
  if (picked.canceled || !Array.isArray(picked.filePaths) || picked.filePaths.length === 0) {
    return { ok: true, canceled: true, imported: [], failed: [] }
  }
  const imported: FileManagerUploadPayload['imported'] = []
  const failed: FileManagerUploadPayload['failed'] = []
  for (let i = 0; i < picked.filePaths.length; i++) {
    const srcPath: string = picked.filePaths[i]
    const originalName: string = path.basename(srcPath) || '未命名文件'
    try {
      const srcStat: fs.Stats = fs.statSync(srcPath)
      if (!srcStat.isFile()) {
        failed.push({ name: originalName, error: '不是普通文件' })
        continue
      }
      const safeName: string = sanitizeFileName(originalName)
      let finalName: string = ''
      let lastError: unknown = null
      for (let attempt = 0; attempt < 200; attempt++) {
        const candidate: string = attempt === 0
          ? safeName
          : attempt <= 99
            ? suffixedName(safeName, attempt)
            : suffixedName(safeName, Date.now() + attempt)
        const dest: string = path.join(targetDir, candidate)
        if (!isInside(ctx.realRoot, dest)) {
          lastError = new Error('目标路径越界')
          break
        }
        if (entryExists(dest)) {
          continue
        }
        try {
          fs.copyFileSync(srcPath, dest, fs.constants.COPYFILE_EXCL)
          finalName = candidate
          break
        } catch (e) {
          if ((e as NodeJS.ErrnoException).code === 'EEXIST') {
            continue
          }
          lastError = e
          break
        }
      }
      if (finalName === '') {
        failed.push({ name: originalName, error: lastError !== null ? errMsg(lastError) : '无法生成不重复的文件名' })
        continue
      }
      const rel: string = parentRel === '' ? finalName : parentRel + '/' + finalName
      // 新落盘的文件（可能顶替了此前被删除的同名路径）一律清掉旧登记，必须重新读取
      forgetEntryObservations(observationKey(ctx.rawRoot, rel))
      imported.push({ name: finalName, originalName, renamed: finalName !== originalName })
    } catch (e) {
      failed.push({ name: originalName, error: errMsg(e) })
    }
  }
  return { ok: true, canceled: false, imported, failed }
}

// ===== 导出 / 另存为（副本；AIGC 标识只作用于副本） =====

function isStampableRel(rel: string): boolean {
  const lower: string = rel.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.txt') || lower.endsWith('.svg') || lower.endsWith('.html') || lower.endsWith('.htm')
}

/**
 * 导出副本的显式标识：仅处理 md/txt/html/htm/svg（对齐上游 stampExportTextData）。
 * 非 UTF-8 文本保持原字节，不破坏文件；开关关闭时一律原样返回。
 */
function stampExportTextBytes(rel: string, data: Uint8Array, produceId: string): Uint8Array {
  if (!AigcMark.isEnabled() || !isStampableRel(rel)) {
    return data
  }
  let text: string = ''
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
  } catch {
    return data
  }
  const lower: string = rel.toLowerCase()
  let marked: string = text
  if (lower.endsWith('.md')) {
    marked = AigcMark.stampMarkdown(text)
  } else if (lower.endsWith('.txt')) {
    marked = AigcMark.stampPlainText(text)
  } else if (lower.endsWith('.html') || lower.endsWith('.htm')) {
    marked = AigcMark.stampHtml(text)
  } else {
    marked = AigcMark.stampSvg(text, produceId)
  }
  if (marked === text) {
    return data
  }
  return new TextEncoder().encode(marked)
}

function resolveExportTarget(session: SessionManager, conversationId: string, relInput: unknown): { target: ExportTarget } | { error: string } {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return { error: rootRes.error }
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return { error: '路径不合法' }
  }
  if (rel === '') {
    return { target: { ctx, rel, kind: 'workspace', entry: null } }
  }
  const inspected = inspectExisting(ctx, rel)
  if ('error' in inspected) {
    return { error: inspected.error }
  }
  if (inspected.entry.isDirectory) {
    return { target: { ctx, rel, kind: 'dir', entry: inspected.entry } }
  }
  return { target: { ctx, rel, kind: 'file', entry: inspected.entry } }
}

/**
 * 收集待归档的常规文件（相对归档名用 '/'，目录前缀保留）。
 * 不跟随符号链接：链接目录不进包也不递归（防环），链接文件跳过（防把根外文件打进压缩包）。
 * 顺序对齐上游 listWorkspace：每一层目录在前（按名升序递归），文件在后（按名升序）。
 */
function collectArchiveFiles(ctx: RootContext, dirAbs: string, prefix: string, out: ArchiveFile[], depth: number): void {
  if (depth > ARCHIVE_MAX_DEPTH) {
    throw new Error('目录层级过深，无法打包导出')
  }
  let names: string[]
  try {
    names = fs.readdirSync(dirAbs)
  } catch (e) {
    throw new Error('读取目录失败: ' + errMsg(e))
  }
  const dirs: string[] = []
  const files: string[] = []
  for (let i = 0; i < names.length; i++) {
    const full: string = path.join(dirAbs, names[i])
    let ls: fs.Stats
    try {
      ls = fs.lstatSync(full)
    } catch {
      continue
    }
    if (ls.isSymbolicLink()) {
      continue
    }
    if (ls.isDirectory()) {
      dirs.push(names[i])
    } else if (ls.isFile()) {
      files.push(names[i])
    }
  }
  dirs.sort()
  files.sort()
  for (let i = 0; i < dirs.length; i++) {
    collectArchiveFiles(ctx, path.join(dirAbs, dirs[i]), prefix + dirs[i] + '/', out, depth + 1)
  }
  for (let i = 0; i < files.length; i++) {
    const full: string = path.join(dirAbs, files[i])
    let real: string = ''
    try {
      real = fs.realpathSync.native(full)
    } catch {
      continue
    }
    if (!isInside(ctx.realRoot, real)) {
      continue
    }
    let st: fs.Stats
    try {
      st = fs.statSync(real)
    } catch {
      continue
    }
    if (!st.isFile()) {
      continue
    }
    out.push({ entryPath: prefix + files[i], abs: real, size: st.size })
  }
}

/**
 * 构建 ZIP 字节（STORE 方式，复用导出模块的 ZipWriter，UTF-8 文件名）。
 * AIGC 开关打开时：md/txt/html/htm/svg 的副本补显式标识（工作区原文件不动），
 * 并在 ZIP 根目录附 _AI生成内容标识.txt；若与已有根条目重名则继续前置下划线。
 */
function buildArchive(target: ExportTarget): { bytes: Uint8Array; fileCount: number } {
  const ctx: RootContext = target.ctx
  const files: ArchiveFile[] = []
  if (target.kind === 'file' && target.entry !== null) {
    files.push({ entryPath: target.rel, abs: target.entry.realAbs, size: target.entry.size })
  } else if (target.kind === 'dir' && target.entry !== null) {
    collectArchiveFiles(ctx, target.entry.realAbs, target.rel + '/', files, 0)
  } else {
    collectArchiveFiles(ctx, ctx.realRoot, '', files, 0)
  }
  if (files.length === 0) {
    throw new Error(target.kind === 'dir' ? '文件夹为空，没有可导出的文件' : '工作区为空，没有可导出的文件')
  }
  let total: number = 0
  for (let i = 0; i < files.length; i++) {
    const f: ArchiveFile = files[i]
    if (f.size > ZIP_MAX_SINGLE_BYTES) {
      throw new Error('文件过大，无法打包导出: ' + f.entryPath + ' (' + formatSize(f.size) + '，单文件上限 ' + formatSize(ZIP_MAX_SINGLE_BYTES) + ')')
    }
    total += f.size
    if (total > ZIP_MAX_TOTAL_BYTES) {
      throw new Error('工作区总大小超过打包上限(' + formatSize(ZIP_MAX_TOTAL_BYTES) + ')，请先删除或拆分大文件')
    }
  }
  const aigcOn: boolean = AigcMark.isEnabled()
  const produceId: string = aigcOn ? AigcMark.newProduceId() : ''
  let noticeName: string = aigcOn ? '_' + AigcMark.ZIP_NOTICE_FILE : ''
  if (aigcOn) {
    const used: Set<string> = new Set<string>()
    for (let i = 0; i < files.length; i++) {
      used.add(files[i].entryPath)
    }
    while (used.has(noticeName)) {
      noticeName = '_' + noticeName
    }
  }
  const entries: ZipEntry[] = []
  for (let i = 0; i < files.length; i++) {
    const f: ArchiveFile = files[i]
    let data: Uint8Array
    try {
      data = new Uint8Array(fs.readFileSync(f.abs))
    } catch (e) {
      throw new Error('读取文件失败: ' + f.entryPath + ' (' + errMsg(e) + ')')
    }
    if (aigcOn) {
      data = stampExportTextBytes(f.entryPath, data, produceId)
    }
    const entry: ZipEntry = new ZipEntry()
    entry.name = f.entryPath
    entry.data = data
    entries.push(entry)
  }
  if (aigcOn) {
    const notice: ZipEntry = new ZipEntry()
    notice.name = noticeName
    // fileCount 与上游一致：说明文件自身不计入文件数量，即 entries.length（此时尚未 push 说明条目）
    notice.data = new TextEncoder().encode(AigcMark.zipNotice(produceId, entries.length))
    entries.push(notice)
  }
  return { bytes: ZipWriter.create(entries), fileCount: files.length }
}

function compactTimestamp(): string {
  const d: Date = new Date()
  const pad = (n: number): string => (n < 10 ? '0' + n.toString() : n.toString())
  return d.getFullYear().toString() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds())
}

function zipBaseName(name: string): string {
  const clean: string = sanitizeFileName(name)
  const base: string = clean.toLowerCase().endsWith('.zip') ? clean.slice(0, -4) : clean
  return (base === '' ? '工作区导出' : base) + '.zip'
}

/**
 * 导出落点护栏：不允许覆盖工作区中「已有的文件」（包括被导出的原文件本身）；
 * 在工作区内另存为一个尚不存在的新文件名是允许的（原文件不受影响）。
 */
function exportDestError(ctx: RootContext, dest: string): string {
  try {
    const st: fs.Stats = fs.statSync(dest)
    if (st.isDirectory()) {
      return '导出路径是一个文件夹，请选择文件名'
    }
    const realDest: string = fs.realpathSync.native(dest)
    if (isInside(ctx.realRoot, realDest)) {
      return '不能覆盖工作区中已有的文件，请选择其他保存位置'
    }
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') {
      return '无法访问导出位置: ' + errMsg(e)
    }
  }
  return ''
}

/**
 * 把指定条目导出到给定落点（不弹对话框；供 IPC 的保存对话框后续写，也便于直接单测）。
 *   · 文件：AIGC 打开且为文本类、体积 ≤ 4 MB 时只对副本补显式标识；否则直接复制原字节。
 *   · 目录 / 整个工作区：打 ZIP（文本类副本补标识 + 根目录说明文件）。
 * 工作区原文件一律不改：落点若是工作区内已存在的文件直接拒绝。
 */
export function writeExportToPath(session: SessionManager, conversationId: string, relInput: unknown, destPathInput: unknown): FileManagerResult<FileManagerExportPayload> {
  const resolved = resolveExportTarget(session, conversationId, relInput)
  if ('error' in resolved) {
    return fail(resolved.error)
  }
  const target: ExportTarget = resolved.target
  if (typeof destPathInput !== 'string' || destPathInput.trim() === '') {
    return fail('导出路径不能为空')
  }
  let dest: string = path.resolve(destPathInput)
  if (target.kind === 'file') {
    if (target.entry === null) {
      return fail('文件不存在或已被删除')
    }
    const guard: string = exportDestError(target.ctx, dest)
    if (guard !== '') {
      return fail(guard)
    }
    try {
      const stampable: boolean = AigcMark.isEnabled() && target.entry.size <= SINGLE_TEXT_STAMP_MAX_BYTES && isStampableRel(target.rel)
      if (stampable) {
        const bytes: Uint8Array = new Uint8Array(fs.readFileSync(target.entry.realAbs))
        const marked: Uint8Array = stampExportTextBytes(target.rel, bytes, AigcMark.newProduceId())
        fs.writeFileSync(dest, marked)
      } else {
        // 大文件 / 二进制不进内存，直接复制
        fs.copyFileSync(target.entry.realAbs, dest)
      }
    } catch (e) {
      return fail('导出失败: ' + errMsg(e))
    }
    return { ok: true, saved: true, path: dest, fileName: path.basename(dest) }
  }
  let archive: { bytes: Uint8Array; fileCount: number }
  try {
    archive = buildArchive(target)
  } catch (e) {
    return fail(errMsg(e))
  }
  if (!dest.toLowerCase().endsWith('.zip')) {
    dest += '.zip'
  }
  const guard: string = exportDestError(target.ctx, dest)
  if (guard !== '') {
    return fail(guard)
  }
  try {
    fs.writeFileSync(dest, archive.bytes)
  } catch (e) {
    return fail('导出失败: ' + errMsg(e))
  }
  return { ok: true, saved: true, path: dest, fileName: path.basename(dest) }
}

/**
 * 导出/另存为入口：弹出系统保存对话框，用户取消返回 { ok:true, saved:false, canceled:true }。
 * 目录 / 工作区在弹框前先完成打包与上限/空目录校验（对齐上游先 zipWorkspace 再弹面板）；
 * 单文件在用户选好落点后再由 writeExportToPath 复制/补标识。
 */
export async function exportEntry(session: SessionManager, conversationId: string, relInput: unknown, owner?: Electron.BrowserWindow): Promise<FileManagerResult<FileManagerExportPayload>> {
  const resolved = resolveExportTarget(session, conversationId, relInput)
  if ('error' in resolved) {
    return fail(resolved.error)
  }
  const target: ExportTarget = resolved.target
  let defaultName: string = ''
  let title: string = '导出文件'
  let filters: Electron.FileFilter[] | undefined
  let zipBytes: Uint8Array | null = null
  if (target.kind === 'file' && target.entry !== null) {
    defaultName = baseName(target.rel)
  } else if (target.kind === 'dir' && target.entry !== null) {
    try {
      zipBytes = buildArchive(target).bytes
    } catch (e) {
      return fail(errMsg(e))
    }
    defaultName = zipBaseName(baseName(target.rel))
    title = '导出文件夹为 ZIP'
    filters = [{ name: 'ZIP 压缩包', extensions: ['zip'] }]
  } else {
    try {
      zipBytes = buildArchive(target).bytes
    } catch (e) {
      return fail(errMsg(e))
    }
    defaultName = '工作区导出_' + compactTimestamp() + '.zip'
    title = '导出工作区'
    filters = [{ name: 'ZIP 压缩包', extensions: ['zip'] }]
  }
  let picked: Electron.SaveDialogReturnValue
  try {
    const { dialog } = await electron()
    const options: Electron.SaveDialogOptions = { title, defaultPath: defaultName, buttonLabel: '导出' }
    if (filters !== undefined) {
      options.filters = filters
    }
    picked = owner !== undefined ? await dialog.showSaveDialog(owner, options) : await dialog.showSaveDialog(options)
  } catch (e) {
    return fail('打开保存对话框失败: ' + errMsg(e))
  }
  if (picked.canceled || typeof picked.filePath !== 'string' || picked.filePath.trim() === '') {
    return { ok: true, saved: false, canceled: true }
  }
  if (target.kind === 'file') {
    return writeExportToPath(session, conversationId, relInput, picked.filePath)
  }
  let dest: string = picked.filePath
  if (!dest.toLowerCase().endsWith('.zip')) {
    dest += '.zip'
  }
  const guard: string = exportDestError(target.ctx, dest)
  if (guard !== '') {
    return fail(guard)
  }
  try {
    fs.writeFileSync(dest, zipBytes as Uint8Array)
  } catch (e) {
    return fail('导出失败: ' + errMsg(e))
  }
  return { ok: true, saved: true, path: dest, fileName: path.basename(dest) }
}

// ===== 系统打开 / 在文件夹中显示 =====

/** 用系统默认程序打开工作区内的文件（等价鸿蒙 openSystemPreview / openWithOtherApp） */
export async function openEntry(session: SessionManager, conversationId: string, relInput: unknown): Promise<FileManagerResult> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  if (rel === '') {
    return fail('该路径是文件夹，无法用系统默认程序打开')
  }
  const target = inspectExisting(ctx, rel)
  if ('error' in target) {
    return fail(target.error)
  }
  if (target.entry.isDirectory) {
    return fail('该路径是文件夹，请在文件管理中进入或使用「在文件夹中显示」')
  }
  try {
    const { shell } = await electron()
    const error: string = await shell.openPath(target.entry.realAbs)
    if (error !== '' && error !== undefined) {
      return fail('系统未能打开该文件: ' + error)
    }
  } catch (e) {
    return fail('系统未能打开该文件: ' + errMsg(e))
  }
  return { ok: true }
}

/** 在系统文件管理器中定位工作区内的文件/文件夹（shell.showItemInFolder；分享的桌面端等价出口之一） */
export async function revealEntry(session: SessionManager, conversationId: string, relInput: unknown): Promise<FileManagerResult> {
  const rootRes = resolveRoot(session, conversationId)
  if ('error' in rootRes) {
    return fail(rootRes.error)
  }
  const ctx: RootContext = rootRes.ctx
  const rel = normalizeRel(relInput)
  if (rel === null) {
    return fail('路径不合法')
  }
  const target = inspectExisting(ctx, rel)
  if ('error' in target) {
    return fail(target.error)
  }
  try {
    const { shell } = await electron()
    shell.showItemInFolder(target.entry.realAbs)
  } catch (e) {
    return fail('无法在文件夹中显示: ' + errMsg(e))
  }
  return { ok: true }
}

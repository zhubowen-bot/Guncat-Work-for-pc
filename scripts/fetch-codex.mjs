// 下载并解包官方 Codex CLI（win32-x64，0.180.0）到 resources/codex/。
//
// 二进制约 490MB，不入库（见 .gitignore）。安装包由 scripts/package-*.mjs 整棵复制 resources/ 得到内置引擎。
// Windows 上额外把 resources/codex 的完整性标签设为 Medium：仓库目录若被 Codex 桌面版 Windows 沙箱
// 写过 Low Mandatory Level，继承来的 codex.exe 会以低完整性运行，SQLite 初始化会失败（code 14）。
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const VERSION = process.env.GUNCAT_CODEX_VERSION ?? '0.180.0'
const pkg = `@openai/codex@${VERSION}-win32-x64`
const target = path.join(root, 'resources', 'codex')
const work = path.join(root, '.tmp', 'codex-fetch')

console.log(`[fetch-codex] npm pack ${pkg}`)
fs.mkdirSync(work, { recursive: true })
const pack = spawnSync('npm', ['pack', pkg, '--pack-destination', work, '--silent'], {
  cwd: root,
  stdio: 'inherit',
  shell: process.platform === 'win32'
})
if (pack.status !== 0) {
  console.error('[fetch-codex] npm pack 失败')
  process.exit(pack.status ?? 1)
}
const tgz = fs
  .readdirSync(work)
  .filter((name) => name.endsWith('.tgz'))
  .sort()
  .pop()
if (tgz === undefined) {
  console.error('[fetch-codex] 找不到下载的 tgz')
  process.exit(1)
}
const extractDir = path.join(work, 'extract')
fs.rmSync(extractDir, { recursive: true, force: true })
fs.mkdirSync(extractDir, { recursive: true })
const untar = spawnSync('tar', ['-xzf', path.join(work, tgz), '-C', extractDir], { stdio: 'inherit' })
if (untar.status !== 0) {
  console.error('[fetch-codex] tar 解包失败')
  process.exit(untar.status ?? 1)
}
const vendor = path.join(extractDir, 'package', 'vendor', 'x86_64-pc-windows-msvc')
if (!fs.existsSync(path.join(vendor, 'bin', 'codex.exe'))) {
  console.error('[fetch-codex] 包结构不符合预期：缺少 vendor/x86_64-pc-windows-msvc/bin/codex.exe')
  process.exit(1)
}
fs.mkdirSync(target, { recursive: true })
for (const name of ['bin', 'codex-resources', 'codex-path']) {
  fs.rmSync(path.join(target, name), { recursive: true, force: true })
  fs.cpSync(path.join(vendor, name), path.join(target, name), { recursive: true })
}
fs.copyFileSync(path.join(vendor, 'codex-package.json'), path.join(target, 'codex-package.json'))
console.log(`[fetch-codex] 已写入 ${target}（${VERSION}）`)

if (process.platform === 'win32') {
  const acl = spawnSync('icacls', [target, '/setintegritylevel', '(OI)(CI)medium', '/T', '/Q'], {
    stdio: 'inherit'
  })
  if (acl.status !== 0) {
    console.warn('[fetch-codex] 设置完整性标签失败（若出现 SQLite code 14，请手动执行 icacls）')
  }
}

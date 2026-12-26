// 打包 scripts/codex-check.ts 并用 Node 执行（Codex 引擎集成自检，见该文件头部说明）。
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { root, alias } from './esbuild-aliases.mjs'

const dir = path.join(root, '.smoke')
fs.mkdirSync(dir, { recursive: true })
const outfile = path.join(dir, 'codex-check.mjs')

await build({
  entryPoints: [path.join(root, 'scripts/codex-check.ts')],
  outfile,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['electron'],
  alias: { ...alias, '@main': path.join(root, 'src/main') },
  logLevel: 'error'
})

const result = spawnSync(process.execPath, [outfile], { cwd: root, stdio: 'inherit' })
process.exit(result.status ?? 1)

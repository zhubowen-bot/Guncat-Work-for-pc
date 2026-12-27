// Codex 设置与独立 CODEX_HOME 的落盘管理（主进程侧）。
//
// 独立 CODEX_HOME：<dataRoot>/codex —— 不读用户 ~/.codex、不做 Codex 账号登录。
// 每次保存设置都把 <CODEX_HOME>/config.toml、auth.json、guncat-model-catalog.json、
// AGENTS.md 与 Office 技能目录重写一遍（配置由本应用全权管理）。
import fs from 'node:fs'
import path from 'node:path'
import { filesDir, getDataRoot, resource } from '@core/platform/appPaths'
import {
  buildCodexAgentsMd,
  buildCodexAuthJson,
  buildCodexConfigToml,
  buildCodexModelCatalog,
  normalizeCodexSettings
} from '@core/model/CodexProfile'
import type { CodexSettingsDto } from '../../ipc/contract'
import { bootLog } from '../bootlog'

const SETTINGS_FILE: string = 'codex-settings.json'

/**
 * Codex 引擎里 Guncat 技能副本的运行提示：上游 SKILL.md 沿用旧自研引擎的工具名（shell / run_python / write_docx…），
 * 复制进 CODEX_HOME 时在 frontmatter 之后补一段 Codex 口径的说明（不能放在 frontmatter 之前，否则 Codex 识别不到技能）。
 */
const CODEX_SKILL_NOTE: string =
  '> **电脑版（Codex CLI）运行提示**\n' +
  '> - 默认执行方式是 Codex 终端（exec_command / shell，Windows 下为 PowerShell；工具列表里有 apply_patch 时优先用它改文件）：脚本用 `python xxx.py` 运行；环境变量 `PYTHONPATH` 已包含随包 `guncat_office`，可直接 `import guncat_office`。\n' +
  '> - 本技能正文里的 `shell` / `run_command` 指 Codex 终端；`run_python` 是旧引擎遗留的 Office Studio 专用 MCP 工具（`guncat.run_python`，命名空间 `mcp__guncat`），仅用于 Office 文档生成/处理，优先用终端 `python`；若它返回 `unsupported call` 不要重试，改用终端执行同一脚本。\n' +
  '> - 旧工具名在 Codex 里不存在，按下面替代：`load_skill(...)` → 直接读取本技能目录下的 SKILL.md / reference 文件（技能目录在 CODEX_HOME/skills/<技能名>/）；`extract_skill_assets` → 技能自带脚本/模板已在技能目录下，直接在终端运行；`read_file` / `list_files` / `glob` / `grep` → 终端命令（Get-Content / Get-ChildItem / rg）；`write_file` / `edit` → apply_patch 或终端写文件；`select_artifacts` → 在最终回复里列出产物路径；`view_image` → Codex 的 view_image 工具；`parse_document` / `search_pdf` → 终端 python（pypdf / PyMuPDF 等）。`write_docx/write_xlsx/write_pptx/read_*/edit_*` 等旧版工具 → 用 `guncat_office` 脚本或终端生成。\n\n'

export class CodexConfigStore {
  private settings: CodexSettingsDto | null = null
  private mcpUrl: string = ''
  /** Windows 沙箱实现：默认 mxc（Codex 0.180 在 Windows 上不指定时沙箱直接禁用 → workspace-write 降级只读） */
  private windowsSandboxImpl: string = 'mxc'

  codexHome(): string {
    return path.join(getDataRoot(), 'codex')
  }

  settingsPath(): string {
    return path.join(filesDir(), SETTINGS_FILE)
  }

  setMcpUrl(url: string): void {
    this.mcpUrl = url
  }

  getMcpUrl(): string {
    return this.mcpUrl
  }

  getWindowsSandboxImpl(): string {
    return this.windowsSandboxImpl
  }

  setWindowsSandboxImpl(impl: string): void {
    if (impl !== '' && impl !== this.windowsSandboxImpl) {
      this.windowsSandboxImpl = impl
    }
  }

  load(): CodexSettingsDto {
    if (this.settings !== null) {
      return this.settings
    }
    let raw: Partial<CodexSettingsDto> | null = null
    try {
      const text = fs.readFileSync(this.settingsPath(), 'utf8')
      raw = JSON.parse(text) as Partial<CodexSettingsDto>
    } catch {
      raw = null
    }
    this.settings = normalizeCodexSettings(raw)
    return this.settings
  }

  save(input: Partial<CodexSettingsDto>): CodexSettingsDto {
    const normalized = normalizeCodexSettings(input)
    this.settings = normalized
    try {
      fs.mkdirSync(path.dirname(this.settingsPath()), { recursive: true })
      fs.writeFileSync(this.settingsPath(), JSON.stringify(normalized, null, 2), 'utf8')
    } catch (error) {
      bootLog('[codex] 保存设置失败: ' + String(error))
    }
    this.applyToHome()
    return normalized
  }

  /** 把当前设置写成 Codex 能读的 CODEX_HOME 文件（config.toml / auth.json / 模型目录 / AGENTS.md / 技能） */
  applyToHome(): void {
    const settings = this.load()
    const home = this.codexHome()
    try {
      fs.mkdirSync(home, { recursive: true })
      fs.writeFileSync(
        path.join(home, 'config.toml'),
        buildCodexConfigToml(settings, {
          mcpUrl: this.mcpUrl,
          ...(process.platform === 'win32' ? { windowsSandbox: this.windowsSandboxImpl } : {})
        }),
        'utf8'
      )
      fs.writeFileSync(path.join(home, 'auth.json'), buildCodexAuthJson(settings), 'utf8')
      fs.writeFileSync(
        path.join(home, 'guncat-model-catalog.json'),
        buildCodexModelCatalog(settings),
        'utf8'
      )
      const agentsMd = buildCodexAgentsMd(settings)
      const agentsPath = path.join(home, 'AGENTS.md')
      if (agentsMd.trim() !== '') {
        fs.writeFileSync(agentsPath, agentsMd, 'utf8')
      } else {
        try {
          fs.rmSync(agentsPath, { force: true })
        } catch {
          // 忽略
        }
      }
      this.syncSkills(home)
    } catch (error) {
      bootLog('[codex] 写入 CODEX_HOME 失败: ' + String(error))
    }
  }

  /** 把 SKILL.md 的运行提示插到 YAML frontmatter 之后（frontmatter 必须留在文件最开头，Codex 才认这个技能） */
  private static withSkillNote(original: string): string {
    if (original.includes('> **电脑版（Codex CLI）运行提示**')) {
      return original
    }
    const match = original.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
    if (match !== null) {
      return match[0] + '\n' + CODEX_SKILL_NOTE + original.slice(match[0].length)
    }
    return CODEX_SKILL_NOTE + original
  }

  private syncSkills(home: string): void {
    const targetRoot = path.join(home, 'skills')
    fs.mkdirSync(targetRoot, { recursive: true })
    const sourceRoot = resource('skills')
    let ids: string[] = []
    try {
      ids = fs
        .readdirSync(sourceRoot, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
    } catch (error) {
      bootLog('[codex] 读取随包技能目录失败: ' + String(error))
      return
    }
    // 完整保留随包的全部 Guncat 技能（不再只复制 docx/ppt/xlsx 三支）；Codex 自己的 .system 技能不受影响
    for (const id of ids) {
      const src = path.join(sourceRoot, id)
      if (!fs.existsSync(path.join(src, 'SKILL.md'))) {
        continue
      }
      const dst = path.join(targetRoot, id)
      try {
        fs.cpSync(src, dst, { recursive: true, force: true })
        const skillFile = path.join(dst, 'SKILL.md')
        const original = fs.readFileSync(skillFile, 'utf8')
        const noted = CodexConfigStore.withSkillNote(original)
        if (noted !== original) {
          fs.writeFileSync(skillFile, noted, 'utf8')
        }
      } catch (error) {
        bootLog('[codex] 同步技能失败 ' + id + ': ' + String(error))
      }
    }
  }
}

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
/** 复制进 CODEX_HOME/skills 的 Office Studio 技能（其余技能不随 Codex 引擎提供） */
const CODEX_SKILL_IDS: string[] = ['docx', 'ppt', 'xlsx']

/**
 * Codex 引擎里 Office 技能的运行提示：上游 SKILL.md 沿用旧自研引擎的工具名（shell / run_python / write_docx…），
 * 复制进 CODEX_HOME 时在最前面补一段 Codex 口径的说明，让模型用终端 python 跑 Office Studio。
 */
const CODEX_SKILL_NOTE: string =
  '> **电脑版（Codex CLI）运行提示**\n' +
  '> - 默认执行方式是 Codex 终端（exec_command / shell，Windows 下为 PowerShell）：脚本用 `python xxx.py` 运行（或 `py -3 xxx.py`）；环境变量 `PYTHONPATH` 已包含随包 `guncat_office`，可直接 `import guncat_office`。\n' +
  '> - 本技能正文里的 `shell` / `run_command` 指 Codex 终端；`run_python` 是旧引擎遗留的 Office Studio 专用 MCP 工具（`guncat.run_python`，命名空间 `mcp__guncat`），仅用于本技能的 Office 文档生成，优先用终端 `python`；若它返回 `unsupported call` 不要重试，改用终端执行同一脚本。\n' +
  '> - 旧工具名在 Codex 里不存在：`load_skill(...)` → 直接读取本文件同目录下的 SKILL.md 或 `reference/` 文件（终端 `Get-Content` 或读取文件）；`select_artifacts` → 在最终回复里列出产物路径；`write_docx/write_xlsx/write_pptx/read_*/edit_*` → 用 `guncat_office` 脚本；`validate_motion` 等旧桌面引擎函数 → 用终端 python 调用 `guncat_office` 对应模块。\n\n'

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
      this.syncOfficeSkills(home)
    } catch (error) {
      bootLog('[codex] 写入 CODEX_HOME 失败: ' + String(error))
    }
  }

  private syncOfficeSkills(home: string): void {
    const targetRoot = path.join(home, 'skills')
    fs.mkdirSync(targetRoot, { recursive: true })
    for (const id of CODEX_SKILL_IDS) {
      const src = resource('skills', id)
      if (!fs.existsSync(src)) {
        continue
      }
      const dst = path.join(targetRoot, id)
      try {
        fs.cpSync(src, dst, { recursive: true, force: true })
        const skillFile = path.join(dst, 'SKILL.md')
        const original = fs.readFileSync(skillFile, 'utf8')
        // cpSync 每次都从随包资源整棵覆盖，这里只给副本加提示前缀（不改随包原件）
        if (!original.startsWith('> **电脑版（Codex CLI）运行提示**')) {
          fs.writeFileSync(skillFile, CODEX_SKILL_NOTE + original, 'utf8')
        }
      } catch (error) {
        bootLog('[codex] 同步技能失败 ' + id + ': ' + String(error))
      }
    }
  }
}

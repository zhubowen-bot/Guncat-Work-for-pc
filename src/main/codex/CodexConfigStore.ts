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

export class CodexConfigStore {
  private settings: CodexSettingsDto | null = null
  private mcpUrl: string = ''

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
        buildCodexConfigToml(settings, { mcpUrl: this.mcpUrl }),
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
      } catch (error) {
        bootLog('[codex] 同步技能失败 ' + id + ': ' + String(error))
      }
    }
  }
}

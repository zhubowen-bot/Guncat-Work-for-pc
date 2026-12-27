// 9.0 设置页（Codex 方案）。
//
// 导航：
//   通用：外观 / 数据与存储
//   引擎：供应商与模型（多供应商预置 + 自定义 API 快捷填写，配置在列表项内展开）/ 高级参数与安全 / 个性化指令 / 能力调度
//   工具：表格识别 / 语音 / AI生成标识
//   关于：关于 Guncat Work（内收 Codex 引擎 / 更新日志 / 合规与许可三个子页）
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Constants } from '@core/common/Constants'
import { InteractiveTiers } from '@core/common/InteractiveTiers'
import {
  CODEX_APPROVAL_MODES,
  CODEX_EFFORT_OPTIONS,
  codexApprovalModeId,
  CODEX_INTERACTIVE_EFFORTS,
  CODEX_SANDBOX_OPTIONS,
  CODEX_WEBSEARCH_OPTIONS,
  defaultTableOcrConfig,
  tableOcrProfile
} from '@core/model/CodexProfile'
import {
  CODEX_PROVIDER_PRESETS,
  CODEX_PRESET_CATEGORY_LABELS,
  type CodexProviderPreset
} from '@core/model/CodexPresets'
import type { CodexProfileDto, CodexSettingsDto } from '@ipc/contract'
import { useStore } from '../store'
import { useSpeech } from '../speech/speechStore'
import { ReleaseNotesPanel } from './ReleaseNotesPanel'
import { APP_ICON_SRC } from './AgentGlyph'
import { LegalPanel } from './LegalPanel'
import { DropSelect } from './DropSelect'
import {
  IconArrowLeft,
  IconBrain,
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconCode,
  IconEye,
  IconFile,
  IconFolder,
  IconGlobe,
  IconInfo,
  IconList,
  IconPersonalInstructions,
  IconRefresh,
  IconShield,
  IconSparkles,
  IconTable,
  IconTrash
} from '../icons'
import type { StorageDirKey, StorageInfoDto } from '@ipc/contract'
import type { ThemeMode } from '../theme'

type TabId =
  | 'appearance'
  | 'storage'
  | 'providers'
  | 'advanced'
  | 'personal'
  | 'tier'
  | 'tableocr'
  | 'voice'
  | 'aigc'
  | 'about'

/** 关于页里的三个子页（收拢在「关于 Guncat Work」之下，不再作为根菜单） */
type AboutSub = 'engine' | 'releases' | 'legal'

interface NavItem {
  id: TabId
  label: string
  icon: ReactNode
}

const NAV: Array<{ label: string; items: NavItem[] }> = [
  {
    label: '通用',
    items: [
      { id: 'appearance', label: '外观', icon: <IconEye size={16} /> },
      { id: 'storage', label: '数据与存储', icon: <IconFolder size={16} /> }
    ]
  },
  {
    label: '引擎',
    items: [
      { id: 'providers', label: '供应商与模型', icon: <IconSparkles size={16} /> },
      { id: 'advanced', label: '高级参数与安全', icon: <IconShield size={16} /> },
      { id: 'personal', label: '个性化指令', icon: <IconPersonalInstructions size={16} /> },
      { id: 'tier', label: '能力调度', icon: <IconBrain size={16} /> }
    ]
  },
  {
    label: '工具',
    items: [
      { id: 'tableocr', label: '表格识别', icon: <IconTable size={16} /> },
      { id: 'voice', label: '语音', icon: <IconGlobe size={16} /> },
      { id: 'aigc', label: 'AI生成标识', icon: <IconFile size={16} /> }
    ]
  },
  {
    label: '关于',
    items: [{ id: 'about', label: '关于 Guncat Work', icon: <IconInfo size={16} /> }]
  }
]

const ABOUT_SUBS: Array<{ id: AboutSub; label: string; desc: string; icon: ReactNode }> = [
  {
    id: 'engine',
    label: 'Codex 引擎',
    desc: '内置 Codex CLI（app-server）的运行状态与独立配置目录',
    icon: <IconCode size={17} />
  },
  {
    id: 'releases',
    label: '更新日志',
    desc: '各版本发布说明，可在应用内阅读全文',
    icon: <IconList size={17} />
  },
  {
    id: 'legal',
    label: '合规与许可',
    desc: 'AI 生成内容标识说明与第三方组件许可',
    icon: <IconInfo size={17} />
  }
]

const ABOUT_SUB_META: Record<AboutSub, { title: string; desc: string }> = {
  engine: { title: 'Codex 引擎', desc: '内置 Codex CLI（app-server）的运行状态与独立配置目录。' },
  releases: {
    title: '更新日志',
    desc: '各版本发布说明按从新到旧排列；内容统一取自鸿蒙版三端发布说明，自首个包含电脑版的版本开始收录。点开任意版本可在应用内阅读全文。'
  },
  legal: {
    title: '合规与许可',
    desc: '只读说明：AI 生成内容标识说明与第三方组件许可，不构成隐私政策、用户协议或未成年人保护条款。'
  }
}

const THEME_OPTIONS: Array<{ id: ThemeMode; label: string; desc: string }> = [
  { id: 'system', label: '跟随系统', desc: '跟随 Windows 的浅色 / 深色设置自动切换' },
  { id: 'light', label: '浅色', desc: '始终使用白底深字的浅色界面' },
  { id: 'dark', label: '深色', desc: '始终使用深底浅字的深色界面' }
]

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }
  if (bytes < 1024) {
    return bytes + ' B'
  }
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return (value >= 100 ? value.toFixed(0) : value.toFixed(1)) + ' ' + units[unit]
}

const TAB_TITLES: Record<TabId, { title: string; desc: string }> = {
  appearance: {
    title: '外观',
    desc: '选择界面配色。主题只影响本应用的显示，不改系统设置。'
  },
  storage: {
    title: '数据与存储',
    desc: '对话、工作区、设置与 Codex 独立配置目录（CODEX_HOME）都保存在本机应用数据目录；这里可以查看路径与占用并直接打开目录。'
  },
  providers: {
    title: '供应商与模型',
    desc: '多供应商预置 + 自定义 API 快捷填写（参考 cc-switch 的 Codex 方案）。所有配置写入独立的 CODEX_HOME，不使用 Codex 账号登录，也不读取 ~/.codex。'
  },
  advanced: {
    title: '高级参数与安全',
    desc: '工作模式的默认推理强度、Codex 的审批策略、沙箱模式与内置联网搜索。模型 / 推理强度 / 审批也可以在输入区底部临时切换。'
  },
  personal: {
    title: '个性化指令',
    desc: '写入独立 CODEX_HOME 的 AGENTS.md，作为全局指令在每个 Codex 会话里生效。'
  },
  tier: {
    title: '能力调度',
    desc: '交互模式九档能力调度：轻简（默认，快车道）-> 效率 -> 专家 -> 经典 -> 论文转换 -> 法律检索 -> 深度研究 -> 信息筛滤 -> LLM评估。'
  },
  tableocr: {
    title: '表格识别',
    desc: '复用「供应商与模型」里配置好的方案与 API Key，识别图片中的表格并输出 HTML（OpenAI 兼容 /chat/completions，不经过 Codex 引擎）。'
  },
  voice: { title: '语音', desc: '回答自动朗读开关（朗读引擎与音色由系统提供）。' },
  aigc: {
    title: 'AI生成标识',
    desc: '控制导出产物与界面中的显式 / 隐式 AI 标识；默认关闭，只影响之后新生成、复制或导出的内容。'
  },
  about: { title: '关于 Guncat Work', desc: '' }
}

function cloneSettings(codex: CodexSettingsDto): CodexSettingsDto {
  return JSON.parse(JSON.stringify(codex)) as CodexSettingsDto
}

function newId(prefix: string): string {
  return prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1e4).toString(36)
}

function presetCategoryLabel(category: string): string {
  return CODEX_PRESET_CATEGORY_LABELS[category] ?? category
}

function profileFromPreset(preset: CodexProviderPreset): CodexProfileDto {
  return {
    id: newId('codex-profile'),
    name: preset.name,
    presetId: preset.id,
    baseUrl: preset.baseUrl,
    apiKey: '',
    models: preset.models.map((m) => m.id),
    model: preset.model
  }
}

function profileTagLabel(p: CodexProfileDto): string {
  const preset = CODEX_PROVIDER_PRESETS.find((x) => x.id === p.presetId)
  return preset !== undefined ? presetCategoryLabel(preset.category) : '自定义'
}

/** 供应商方案配置字段（展开在列表项内部，不再是一大块固定卡片） */
function ProfileEditor({
  profile,
  onChange,
  onSave,
  dirty
}: {
  profile: CodexProfileDto
  onChange(patch: Partial<CodexProfileDto>): void
  onSave(): void
  dirty: boolean
}) {
  const preset = CODEX_PROVIDER_PRESETS.find((p) => p.id === profile.presetId)
  const [showKey, setShowKey] = useState(false)
  const [modelsText, setModelsText] = useState(profile.models.join('\n'))

  useEffect(() => {
    setModelsText(profile.models.join('\n'))
  }, [profile.id])

  function commitModels(): void {
    const models: string[] = []
    for (const line of modelsText.split(/\r?\n/)) {
      const name = line.trim()
      if (name !== '' && models.indexOf(name) < 0) {
        models.push(name)
      }
    }
    if (models.length === 0) {
      models.push(profile.model)
    }
    onChange({ models, model: models.indexOf(profile.model) >= 0 ? profile.model : models[0] })
  }

  return (
    <div className="cx-profile-item__editor">
      {preset !== undefined && preset.websiteUrl !== '' ? (
        <div className="cx-profile-item__linkrow">
          <button
            type="button"
            className="cx-link"
            onClick={() => window.open(preset.apiKeyUrl !== '' ? preset.apiKeyUrl : preset.websiteUrl, '_blank', 'noopener')}
          >
            获取 API Key / 官网
          </button>
        </div>
      ) : null}
      <div className="settings-form">
        <div className="field">
          <label>方案名称</label>
          <input value={profile.name} onChange={(e) => onChange({ name: e.target.value })} placeholder="例如：DeepSeek 主方案" />
        </div>
        <div className="field">
          <label>Base URL（OpenAI Responses API 兼容地址）</label>
          <input
            value={profile.baseUrl}
            onChange={(e) => onChange({ baseUrl: e.target.value })}
            placeholder="https://api.example.com/v1"
            spellCheck={false}
          />
          <div className="field__hint">Codex 0.180 只支持 Responses 协议（wire_api = "responses"）；地址应指向提供 /responses 的服务端。</div>
        </div>
        <div className="field">
          <label>API Key</label>
          <div className="cx-keyrow">
            <input
              type={showKey ? 'text' : 'password'}
              value={profile.apiKey}
              onChange={(e) => onChange({ apiKey: e.target.value })}
              placeholder="sk-…"
              spellCheck={false}
              autoComplete="off"
            />
            <button type="button" className="btn btn--sm" onClick={() => setShowKey((v) => !v)}>
              {showKey ? '隐藏' : '显示'}
            </button>
          </div>
          <div className="field__hint">密钥写入独立 CODEX_HOME 的 auth.json（OPENAI_API_KEY），仅保存在本机应用数据目录。</div>
        </div>
        <div className="field">
          <label>当前模型</label>
          <DropSelect
            value={profile.model}
            options={(profile.models.length > 0 ? profile.models : [profile.model]).map((m) => ({ value: m, label: m }))}
            onChange={(v) => onChange({ model: v })}
            ariaLabel="当前模型"
          />
        </div>
        <div className="field">
          <label>可选模型列表（每行一个）</label>
          <textarea
            rows={4}
            value={modelsText}
            spellCheck={false}
            onChange={(e) => setModelsText(e.target.value)}
            onBlur={commitModels}
          />
          <div className="field__hint">会写入模型目录（guncat-model-catalog.json）供 Codex 识别上下文窗口与推理档位；未知模型使用默认五档推理。</div>
        </div>
        <div className="settings-actions">
          <button type="button" className="btn btn--primary" disabled={!dirty} onClick={onSave}>
            {dirty ? '保存并应用' : '已保存'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function CodexSettings({
  initialTab,
  initialAboutSub,
  initialExpandedProfileId
}: { initialTab?: TabId; initialAboutSub?: AboutSub; initialExpandedProfileId?: string } = {}) {
  const settings = useStore((s) => s.settings)
  const saveCodexSettings = useStore((s) => s.saveCodexSettings)
  const reloadSettings = useStore((s) => s.reloadSettings)
  const openSettings = useStore((s) => s.openSettings)
  const restartCodex = useStore((s) => s.restartCodex)
  const codexStatus = useStore((s) => s.codexStatus)
  const pushNotice = useStore((s) => s.pushNotice)
  const confirm = useStore((s) => s.confirm)
  const autoRead = useSpeech((s) => s.autoRead)
  const setAutoRead = useSpeech((s) => s.setAutoRead)
  const themeMode = useStore((s) => s.themeMode)
  const setThemeMode = useStore((s) => s.setThemeMode)

  const [activeTab, setActiveTab] = useState<TabId>(initialTab ?? 'providers')
  const [aboutSub, setAboutSub] = useState<AboutSub | null>(initialAboutSub ?? null)
  const [expandedProfileId, setExpandedProfileId] = useState<string | null>(initialExpandedProfileId ?? null)
  const [draft, setDraft] = useState<CodexSettingsDto | null>(null)
  const [dirty, setDirty] = useState(false)
  const [presetSearch, setPresetSearch] = useState('')
  const [presetCategory, setPresetCategory] = useState('all')
  const [ocrDraft, setOcrDraft] = useState<{ profileId: string; model: string } | null>(null)
  const [personalDraft, setPersonalDraft] = useState('')
  const [storageInfo, setStorageInfo] = useState<StorageInfoDto | null>(null)
  const [storageError, setStorageError] = useState('')
  const [storageTick, setStorageTick] = useState(0)
  const [appInfo, setAppInfo] = useState<{ version: string; platform: string; electron: string } | null>(null)
  const initializedRef = useRef(false)

  const serverCodex = settings?.codex ?? null

  useEffect(() => {
    if (serverCodex !== null && !dirty) {
      setDraft(cloneSettings(serverCodex))
    }
  }, [serverCodex, dirty])

  useEffect(() => {
    if (serverCodex !== null && !initializedRef.current) {
      initializedRef.current = true
      setPersonalDraft(serverCodex.personalInstructions)
      const ocr = serverCodex.tableOcr ?? defaultTableOcrConfig()
      setOcrDraft({ profileId: ocr.profileId ?? '', model: ocr.model })
    }
  }, [serverCodex])

  useEffect(() => {
    if (activeTab !== 'storage') {
      return
    }
    let cancelled = false
    setStorageError('')
    window.guncat.app
      .storageInfo()
      .then((info) => {
        if (!cancelled) {
          setStorageInfo(info)
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStorageError(err instanceof Error ? err.message : String(err))
        }
      })
    return () => {
      cancelled = true
    }
  }, [activeTab, storageTick])

  useEffect(() => {
    if (activeTab !== 'about' || window.guncat?.app?.info === undefined) {
      return
    }
    let cancelled = false
    window.guncat.app
      .info()
      .then((info) => {
        if (!cancelled) {
          setAppInfo({ version: info.version, platform: info.platform, electron: info.electron })
        }
      })
      .catch((): void => undefined)
    return () => {
      cancelled = true
    }
  }, [activeTab])

  const codex = draft ?? serverCodex
  // 无头 SSR（render-check）不跑 useEffect：用 serverCodex 即时派生草稿，界面与运行时一致
  const ocrState =
    ocrDraft ??
    (serverCodex !== null
      ? {
          profileId: serverCodex.tableOcr?.profileId ?? '',
          model: serverCodex.tableOcr?.model ?? defaultTableOcrConfig().model
        }
      : null)
  // 表格识别的模型列表直接来自所选供应商方案（与「供应商与模型」同步，没有独立默认模型）
  const ocrProfile = codex !== null ? tableOcrProfile(codex) : undefined
  const ocrProfileModels = ocrProfile?.models ?? []
  const ocrModelOptions = [
    {
      value: '',
      label: ocrProfile?.model !== undefined && ocrProfile?.model !== '' ? `跟随方案当前模型（${ocrProfile.model}）` : '跟随方案当前模型'
    },
    ...ocrProfileModels
      .filter((m) => m !== '' && m !== ocrProfile?.model)
      .map((m) => ({ value: m, label: m }))
  ]
  const ocrModelValue =
    ocrState !== null && ocrState.model !== '' && ocrModelOptions.some((o) => o.value === ocrState.model)
      ? ocrState.model
      : ''

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const p of CODEX_PROVIDER_PRESETS) {
      set.add(p.category)
    }
    return Array.from(set)
  }, [])

  const filteredPresets = useMemo(() => {
    const keyword = presetSearch.trim().toLowerCase()
    return CODEX_PROVIDER_PRESETS.filter((p) => {
      if (presetCategory !== 'all' && p.category !== presetCategory) {
        return false
      }
      if (keyword === '') {
        return true
      }
      return (
        p.name.toLowerCase().indexOf(keyword) >= 0 ||
        p.baseUrl.toLowerCase().indexOf(keyword) >= 0 ||
        p.id.toLowerCase().indexOf(keyword) >= 0
      )
    })
  }, [presetSearch, presetCategory])

  async function apply(next: CodexSettingsDto): Promise<boolean> {
    const saved = await saveCodexSettings(next)
    if (saved !== null) {
      setDraft(cloneSettings(saved))
      setDirty(false)
      return true
    }
    return false
  }

  function editDraft(mutator: (d: CodexSettingsDto) => void): void {
    if (codex === null) {
      return
    }
    const next = cloneSettings(codex)
    mutator(next)
    setDraft(next)
    setDirty(true)
  }

  async function pickPreset(preset: CodexProviderPreset): Promise<void> {
    if (codex === null) {
      return
    }
    const existing = codex.profiles.find((p) => p.presetId === preset.id)
    if (existing !== undefined) {
      if (codex.activeProfileId !== existing.id) {
        await apply({ ...codex, activeProfileId: existing.id })
        pushNotice('info', `已切换到：${existing.name}`)
      } else {
        pushNotice('info', `当前方案已是：${existing.name}`)
      }
      setExpandedProfileId(existing.id)
      return
    }
    const profile = profileFromPreset(preset)
    const next: CodexSettingsDto = {
      ...cloneSettings(codex),
      profiles: [...codex.profiles.map((p) => ({ ...p })), profile],
      activeProfileId: profile.id
    }
    setDraft(next)
    setDirty(true)
    setExpandedProfileId(profile.id)
    pushNotice('info', `已填入预设「${preset.name}」，请补上 API Key 后保存`)
  }

  async function addCustomProfile(): Promise<void> {
    if (codex === null) {
      return
    }
    const profile: CodexProfileDto = {
      id: newId('codex-profile'),
      name: '自定义供应商',
      presetId: 'custom',
      baseUrl: '',
      apiKey: '',
      models: [],
      model: ''
    }
    const next: CodexSettingsDto = {
      ...cloneSettings(codex),
      profiles: [...codex.profiles.map((p) => ({ ...p })), profile],
      activeProfileId: profile.id
    }
    setDraft(next)
    setDirty(true)
    setExpandedProfileId(profile.id)
  }

  /** 点击方案行：切换当前方案并展开 / 收起它的配置 */
  function toggleProfile(id: string): void {
    if (codex === null) {
      return
    }
    if (codex.activeProfileId !== id) {
      selectProfile(id)
    }
    setExpandedProfileId((prev) => (prev === id ? null : id))
  }

  function selectProfile(id: string): void {
    if (codex === null) {
      return
    }
    if (codex.activeProfileId === id) {
      return
    }
    if (dirty) {
      // 切换前先把草稿落盘（保存失败则不改选中）
      void apply({ ...cloneSettings(codex), activeProfileId: id })
      return
    }
    void apply({ ...cloneSettings(codex), activeProfileId: id })
  }

  async function deleteProfile(id: string): Promise<void> {
    if (codex === null) {
      return
    }
    const ok = await confirm({
      title: '删除供应商方案',
      message: '删除这个供应商方案？',
      confirmLabel: '删除',
      cancelLabel: '取消',
      danger: true
    })
    if (!ok) {
      return
    }
    const profiles = codex.profiles.filter((p) => p.id !== id)
    const activeProfileId =
      codex.activeProfileId === id ? (profiles[0]?.id ?? '') : codex.activeProfileId
    await apply({ ...cloneSettings(codex), profiles, activeProfileId })
    setExpandedProfileId((prev) => (prev === id ? null : prev))
  }

  async function saveDraft(): Promise<void> {
    if (codex === null) {
      return
    }
    const ok = await apply(cloneSettings(codex))
    if (ok) {
      pushNotice('info', 'Codex 设置已保存并应用')
    }
  }

  function quickApply(patch: Partial<CodexSettingsDto>): Promise<boolean> {
    if (codex === null) {
      return Promise.resolve(false)
    }
    return apply({ ...cloneSettings(codex), ...patch })
  }

  async function closeSettings(): Promise<void> {
    if (dirty) {
      const ok = await confirm({
        title: '关闭设置',
        message: '有未保存的供应商改动，确定关闭设置？',
        confirmLabel: '关闭',
        cancelLabel: '继续编辑',
        danger: true
      })
      if (!ok) {
        return
      }
    }
    setDirty(false)
    openSettings(false)
  }

  async function openStorageDir(key: StorageDirKey): Promise<void> {
    try {
      await window.guncat.app.openDirectory(key)
    } catch (e) {
      pushNotice('error', `打开目录失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  const tabMeta = TAB_TITLES[activeTab]

  return (
    <div className="settings-page" role="dialog" aria-modal="true" aria-label="设置">
      <aside className="settings-side">
        <button type="button" className="settings-side__back" title="返回应用" onClick={closeSettings}>
          <IconArrowLeft size={17} />
          返回应用
        </button>
        <nav className="settings-nav" aria-label="设置分类">
          {NAV.map((group) => (
            <div className="settings-nav__group" key={group.label}>
              <div className="settings-nav__label">{group.label}</div>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="settings-nav__item"
                  data-active={item.id === activeTab}
                  aria-current={item.id === activeTab ? 'page' : undefined}
                  onClick={() => {
                    setActiveTab(item.id)
                    if (item.id === 'about') {
                      setAboutSub(null)
                    }
                  }}
                >
                  <span className="settings-nav__icon">{item.icon}</span>
                  <span className="settings-nav__label-text">{item.label}</span>
                  {item.id === 'aigc' ? (
                    <span className="settings-nav__state" data-on={settings?.aigcMarkEnabled === true}>
                      {settings?.aigcMarkEnabled === true ? '已开启' : '已关闭'}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ))}
        </nav>
      </aside>

      <main className="settings-main">
        <div className="settings-content">
          {activeTab === 'about' && aboutSub !== null ? (
            <div className="settings-content__head">
              <button type="button" className="settings-subhead__back" onClick={() => setAboutSub(null)}>
                <IconArrowLeft size={15} />
                返回关于
              </button>
              <h2>{ABOUT_SUB_META[aboutSub].title}</h2>
              {ABOUT_SUB_META[aboutSub].desc !== '' ? <p>{ABOUT_SUB_META[aboutSub].desc}</p> : null}
            </div>
          ) : tabMeta.title !== '' ? (
            <div className="settings-content__head">
              <div>
                <h2>{tabMeta.title}</h2>
                {tabMeta.desc !== '' ? <p>{tabMeta.desc}</p> : null}
              </div>
            </div>
          ) : null}

            {codex === null ? (
              <div className="settings-form">
                <div className="settings-note">正在读取设置…</div>
              </div>
            ) : (
              <div className="settings-form">
                {activeTab === 'providers' ? (
                  <>
                    <div className="settings-card">
                      <div className="settings-card__head">
                        <div>
                          <div className="settings-card__title">已保存的方案</div>
                          <div className="settings-card__desc">
                            点方案行切换当前生效的供应商并在行内展开配置（方案、模型、每一轮对话的请求依次生效）。
                          </div>
                        </div>
                        <button type="button" className="btn btn--sm" onClick={() => void addCustomProfile()}>
                          + 新建自定义
                        </button>
                      </div>
                      <div className="settings-card__body">
                        {codex.profiles.length === 0 ? (
                          <div className="settings-note">还没有方案：从下方「预置服务商」里点一个，或点「+ 新建自定义」。</div>
                        ) : (
                          <div className="cx-profile-list">
                            {codex.profiles.map((p) => {
                              const open = expandedProfileId === p.id
                              return (
                                <div
                                  key={p.id}
                                  className="cx-profile-item"
                                  data-active={p.id === codex.activeProfileId}
                                  data-open={open}
                                >
                                  <div className="cx-profile-item__bar">
                                    <button
                                      type="button"
                                      className="cx-profile-item__main"
                                      aria-expanded={open}
                                      onClick={() => toggleProfile(p.id)}
                                    >
                                      <span className="cx-profile-item__name">
                                        {p.id === codex.activeProfileId ? <IconCheck size={13} /> : null}
                                        {p.name}
                                        <span className="cx-tag">{profileTagLabel(p)}</span>
                                      </span>
                                      <span className="cx-profile-item__meta">
                                        {p.model || '未选模型'} · {p.apiKey === '' ? '未填 Key' : '已填 Key'} ·{' '}
                                        {p.baseUrl || '未填 Base URL'}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      className="cx-iconbtn cx-profile-item__chev"
                                      title={open ? '收起配置' : '展开配置'}
                                      aria-label={open ? '收起配置' : '展开配置'}
                                      aria-expanded={open}
                                      onClick={() => setExpandedProfileId(open ? null : p.id)}
                                    >
                                      <IconChevronDown size={14} />
                                    </button>
                                    <button
                                      type="button"
                                      className="cx-iconbtn"
                                      title="删除方案"
                                      onClick={() => void deleteProfile(p.id)}
                                    >
                                      <IconTrash size={13} />
                                    </button>
                                  </div>
                                  {open ? (
                                    <ProfileEditor
                                      profile={p}
                                      dirty={dirty}
                                      onChange={(patch) => {
                                        editDraft((d) => {
                                          const target = d.profiles.find((x) => x.id === p.id)
                                          if (target !== undefined) {
                                            Object.assign(target, patch)
                                            if (patch.model !== undefined && target.models.indexOf(patch.model) < 0) {
                                              target.models = [patch.model, ...target.models]
                                            }
                                          }
                                        })
                                      }}
                                      onSave={() => void saveDraft()}
                                    />
                                  ) : null}
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="settings-card">
                      <div className="settings-card__head">
                        <div>
                          <div className="settings-card__title">
                            预置服务商 <span className="cx-tag">{CODEX_PROVIDER_PRESETS.length} 个</span>
                          </div>
                          <div className="settings-card__desc">
                            只收录 Codex 原生 Responses 协议可直连的供应商（参考 cc-switch）。点选即填入方案草稿，补上 API Key 保存即可。
                          </div>
                        </div>
                      </div>
                      <div className="settings-card__body">
                        <div className="cx-preset-toolbar">
                          <input
                            type="text"
                            className="cx-preset-search"
                            placeholder="搜索服务商名称 / Base URL…"
                            value={presetSearch}
                            onChange={(e) => setPresetSearch(e.target.value)}
                          />
                          <div className="cx-preset-cat">
                            <DropSelect
                              value={presetCategory}
                              options={[
                                { value: 'all', label: '全部分类' },
                                ...categories.map((c) => ({ value: c, label: presetCategoryLabel(c) }))
                              ]}
                              onChange={setPresetCategory}
                              ariaLabel="预置分类"
                            />
                          </div>
                        </div>
                        <div className="cx-preset-grid">
                          {filteredPresets.map((preset) => {
                            const inUse = codex.profiles.some((p) => p.presetId === preset.id)
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                className="cx-preset"
                                data-active={inUse}
                                title={`${preset.baseUrl}\n默认模型：${preset.model}\n共 ${preset.models.length} 个模型`}
                                onClick={() => void pickPreset(preset)}
                              >
                                <span className="cx-preset__name">{preset.name}</span>
                                <span className="cx-preset__cat">{presetCategoryLabel(preset.category)}</span>
                                <span className="cx-preset__url">{preset.baseUrl.replace(/^https?:\/\//, '')}</span>
                              </button>
                            )
                          })}
                          {filteredPresets.length === 0 ? (
                            <div className="settings-note">没有匹配的预置服务商，可用「+ 新建自定义」手动填写。</div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </>
                ) : null}

                {activeTab === 'advanced' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">默认推理与安全</div>
                        <div className="settings-card__desc">改动即时生效并写入独立 CODEX_HOME/config.toml。</div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <div className="field">
                        <label>工作模式默认推理强度</label>
                        <DropSelect
                          value={codex.workEffort}
                          options={CODEX_EFFORT_OPTIONS.map((o) => ({ value: o.id, label: `${o.label}（${o.id}）` }))}
                          onChange={(v) => void quickApply({ workEffort: v })}
                          ariaLabel="工作模式默认推理强度"
                        />
                      </div>
                      <div className="field">
                        <label>审批策略（approval_policy）</label>
                        <DropSelect
                          value={codexApprovalModeId(codex.approvalPolicy, codex.approvalReviewer)}
                          options={CODEX_APPROVAL_MODES.map((o) => ({ value: o.id, label: `${o.label} — ${o.hint}` }))}
                          onChange={(v) => {
                            const mode = CODEX_APPROVAL_MODES.find((o) => o.id === v)
                            if (mode !== undefined) {
                              void quickApply({ approvalPolicy: mode.policy, approvalReviewer: mode.reviewer })
                            }
                          }}
                          ariaLabel="审批策略"
                        />
                        <div className="field__hint">Codex 需要越权执行命令 / 修改文件时会弹出审批卡片，由你决定允许或拒绝。</div>
                      </div>
                      <div className="field">
                        <label>沙箱模式（sandbox_mode）</label>
                        <DropSelect
                          value={codex.sandboxMode}
                          options={CODEX_SANDBOX_OPTIONS.map((o) => ({ value: o.id, label: `${o.label} — ${o.hint}` }))}
                          onChange={(v) => void quickApply({ sandboxMode: v })}
                          ariaLabel="沙箱模式"
                        />
                      </div>
                      <div className="field">
                        <label>联网搜索（web_search）</label>
                        <DropSelect
                          value={codex.webSearchMode}
                          options={CODEX_WEBSEARCH_OPTIONS.map((o) => ({ value: o.id, label: `${o.label} — ${o.hint}` }))}
                          onChange={(v) => void quickApply({ webSearchMode: v })}
                          ariaLabel="联网搜索"
                        />
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'personal' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">全局个性化指令（CODEX_HOME/AGENTS.md）</div>
                        <div className="settings-card__desc">例如：回答语言偏好、写作风格、长期约定。保存后重写 AGENTS.md。</div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <div className="field">
                        <label>指令内容</label>
                        <textarea
                          rows={10}
                          value={personalDraft}
                          placeholder="例如：始终使用简体中文回答；代码注释用中文；修改前先说明计划。"
                          onChange={(e) => setPersonalDraft(e.target.value)}
                        />
                      </div>
                      <div className="settings-actions">
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => void quickApply({ personalInstructions: personalDraft })}
                        >
                          保存个性化指令
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'tier' ? (
                  <>
                    <div className="settings-card">
                      <div className="settings-card__head">
                        <div>
                          <div className="settings-card__title">交互模式能力调度档位</div>
                          <div className="settings-card__desc">
                            选中档位会同时把交互模式推理强度同步到该档推荐值（之后仍可在输入区胶囊里手动调整）。
                          </div>
                        </div>
                      </div>
                      <div className="settings-card__body">
                        <div className="cx-tier-list" role="radiogroup" aria-label="能力调度档位">
                          {InteractiveTiers.ALL.map((t) => {
                            const selected = codex.interactiveTier === t.id
                            return (
                              <button
                                key={t.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                className="cx-tier-item"
                                data-active={selected}
                                onClick={() => {
                                  const effort = InteractiveTiers.isValidEffort(t.defaultEffort)
                                    ? t.defaultEffort
                                    : 'low'
                                  quickApply({ interactiveTier: t.id, interactiveEffort: effort })
                                }}
                              >
                                <span className="cx-tier-item__radio">{selected ? <IconCheck size={13} /> : null}</span>
                                <span className="cx-tier-item__body">
                                  <span className="cx-tier-item__name">
                                    {t.name}
                                    <span className="cx-tag">{t.sourceAgent}</span>
                                    <span className="cx-tag">推荐推理：{t.defaultEffort}</span>
                                  </span>
                                  <span className="cx-tier-item__tagline">{t.tagline}</span>
                                  <span className="cx-tier-item__desc">{t.description}</span>
                                  {t.extraTools.length > 0 ? (
                                    <span className="cx-tier-item__tools">
                                      本档追加能力：{t.extraTools.join(' / ')}
                                    </span>
                                  ) : null}
                                </span>
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                    <div className="settings-card">
                      <div className="settings-card__head">
                        <div>
                          <div className="settings-card__title">交互模式推理强度</div>
                          <div className="settings-card__desc">off 会映射为 Codex 的 none（关闭思考）。</div>
                        </div>
                      </div>
                      <div className="settings-card__body">
                        <div className="field">
                          <label>默认强度</label>
                          <DropSelect
                            value={codex.interactiveEffort}
                            options={CODEX_INTERACTIVE_EFFORTS.map((o) => ({
                              value: o.id,
                              label: `${o.label}（${o.id} 映射为 ${o.codex}）`
                            }))}
                            onChange={(v) => void quickApply({ interactiveEffort: v })}
                            ariaLabel="默认强度"
                          />
                        </div>
                      </div>
                    </div>
                  </>
                ) : null}

                {activeTab === 'tableocr' && ocrState !== null ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">表格识别模型</div>
                        <div className="settings-card__desc">
                          直接复用「供应商与模型」里配置的供应商方案（地址、API Key、模型列表），不再单独填写；识别请求走
                          OpenAI 兼容的 /chat/completions。
                        </div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <div className="field">
                        <label>供应商方案</label>
                        <DropSelect
                          value={ocrState.profileId}
                          options={[
                            { value: '', label: '跟随当前启用的供应商' },
                            ...codex.profiles.map((p) => ({
                              value: p.id,
                              label: p.name + (p.id === codex.activeProfileId ? '（当前）' : '')
                            }))
                          ]}
                          onChange={(v) => setOcrDraft({ ...ocrState, profileId: v })}
                          ariaLabel="供应商方案"
                        />
                        <div className="field__hint">
                          {ocrProfile !== undefined && ocrProfile.apiKey !== ''
                            ? `将使用「${ocrProfile.name}」的 ${ocrProfile.baseUrl}`
                            : '所选方案还没填 API Key：请先在「供应商与模型」里补上。'}
                        </div>
                      </div>
                      <div className="field">
                        <label>识别模型</label>
                        <DropSelect
                          value={ocrModelValue}
                          options={ocrModelOptions}
                          onChange={(v) => setOcrDraft({ ...ocrState, model: v })}
                          ariaLabel="识别模型"
                        />
                        <div className="field__hint">
                          {ocrProfile === undefined
                            ? '还没有供应商方案：请先在「供应商与模型」里添加方案。'
                            : ocrProfileModels.length === 0 && ocrProfile.model === ''
                              ? '所选方案还没有填写模型：请先在「供应商与模型」里补上。'
                              : '模型与「供应商与模型」同步：默认跟随方案当前模型，也可从该方案的模型列表里选一个支持图片输入的模型。'}
                        </div>
                      </div>
                      <div className="settings-actions">
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => {
                            void quickApply({
                              tableOcr: {
                                profileId: ocrState.profileId,
                                model: ocrState.model,
                                models: [],
                                baseUrl: '',
                                apiKey: ''
                              }
                            }).then((ok) => {
                              if (ok) {
                                pushNotice('info', '表格识别配置已保存')
                              }
                            })
                          }}
                        >
                          保存表格识别配置
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'voice' ? (
                  <div className="settings-card">
                    <div className="settings-card__body">
                      <label className="settings-toggle">
                        <span className="settings-toggle__copy">
                          <span className="settings-toggle__title">自动朗读</span>
                          <span className="settings-toggle__desc">
                            回答完成后自动用系统语音朗读最后一条回答；语音输入（录音转写）在输入区保持可用。
                          </span>
                        </span>
                        <span className="settings-toggle__switch">
                          <input
                            type="checkbox"
                            checked={autoRead}
                            onChange={(e) => setAutoRead(e.target.checked)}
                          />
                          <span className="settings-toggle__track">
                            <span className="settings-toggle__thumb" />
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'aigc' ? (
                  <div className="settings-card">
                    <div className="settings-card__body">
                      <label className="settings-toggle">
                        <span className="settings-toggle__copy">
                          <span className="settings-toggle__title">AI 生成内容标识</span>
                          <span className="settings-toggle__desc">
                            默认关闭；打开后只影响之后新生成、复制或导出的内容，不改已有文件。Word / PowerPoint / Excel /
                            SVG 与 Office Studio 产物遵循同一开关。
                          </span>
                        </span>
                        <span className="settings-toggle__switch">
                          <input
                            type="checkbox"
                            checked={settings?.aigcMarkEnabled === true}
                            onChange={(e) => {
                              const next = e.target.checked
                              void window.guncat.settings
                                .saveFlag(Constants.LS_KEY_AIGC_MARK_ENABLED, next)
                                .then(() => reloadSettings())
                                .then(() => pushNotice('info', next ? '已开启 AI 生成标识' : '已关闭 AI 生成标识'))
                            }}
                          />
                          <span className="settings-toggle__track">
                            <span className="settings-toggle__thumb" />
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'appearance' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">主题模式</div>
                        <div className="settings-card__desc">切换后立即生效，并记住你的选择（保存在本机）。</div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <div className="settings-choice-list" role="radiogroup" aria-label="主题模式">
                        {THEME_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={themeMode === opt.id}
                            className="settings-choice"
                            data-active={themeMode === opt.id}
                            onClick={() => setThemeMode(opt.id)}
                          >
                            <span className="settings-choice__radio">
                              {themeMode === opt.id ? <IconCheck size={12} /> : null}
                            </span>
                            <span className="settings-choice__copy">
                              <span className="settings-choice__title">{opt.label}</span>
                              <span className="settings-choice__desc">{opt.desc}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'storage' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">目录与占用</div>
                        <div className="settings-card__desc">
                          占用为递归统计的当前磁盘大小，随对话、工作区文件与缓存变化。
                        </div>
                      </div>
                      <button type="button" className="btn btn--sm" onClick={() => setStorageTick((v) => v + 1)}>
                        <IconRefresh size={13} />
                        刷新
                      </button>
                    </div>
                    <div className="settings-card__body">
                      {storageError !== '' ? (
                        <div className="settings-note">读取存储信息失败：{storageError}</div>
                      ) : null}
                      {storageInfo === null && storageError === '' ? (
                        <div className="settings-note">正在读取存储信息…</div>
                      ) : null}
                      {storageInfo !== null ? (
                        <div className="settings-storage">
                          <div className="settings-storage__row">
                            <div className="settings-storage__main">
                              <div className="settings-storage__label">数据目录</div>
                              <div className="settings-storage__path">{storageInfo.dataRoot}</div>
                              <div className="settings-storage__meta">
                                共 {formatBytes(storageInfo.dataBytes)}（对话历史、工作区、设置与缓存，含 CODEX_HOME）
                              </div>
                            </div>
                            <button type="button" className="btn btn--sm" onClick={() => void openStorageDir('data')}>
                              打开目录
                            </button>
                          </div>
                          <div className="settings-storage__row">
                            <div className="settings-storage__main">
                              <div className="settings-storage__label">CODEX_HOME</div>
                              <div className="settings-storage__path">{storageInfo.codexHome}</div>
                              <div className="settings-storage__meta">
                                共 {formatBytes(storageInfo.codexHomeBytes)}（config.toml / auth.json / 模型目录 / 技能）
                              </div>
                            </div>
                            <button type="button" className="btn btn--sm" onClick={() => void openStorageDir('codex')}>
                              打开目录
                            </button>
                          </div>
                          <div className="settings-storage__row">
                            <div className="settings-storage__main">
                              <div className="settings-storage__label">日志目录</div>
                              <div className="settings-storage__path">{storageInfo.logsDir}</div>
                              <div className="settings-storage__meta">共 {formatBytes(storageInfo.logsBytes)}</div>
                            </div>
                            <button type="button" className="btn btn--sm" onClick={() => void openStorageDir('logs')}>
                              打开目录
                            </button>
                          </div>
                        </div>
                      ) : null}
                      <div className="field__hint" style={{ marginTop: 12 }}>
                        备份或迁移：退出应用后复制整个数据目录即可；CODEX_HOME 在数据目录内，会随数据目录一起迁移。
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'about' && aboutSub === null ? (
                  <>
                    <div className="settings-about__hero">
                      <img className="settings-about__logo" src={APP_ICON_SRC} alt="" />
                      <div>
                        <div className="settings-about__name">Guncat Work</div>
                        <div className="settings-about__tagline">桌面端 AI 工作台 · 内置 Codex 引擎</div>
                      </div>
                    </div>
                    <div className="settings-card">
                      <div className="settings-card__head">
                        <div>
                          <div className="settings-card__title">版本信息</div>
                        </div>
                      </div>
                      <div className="settings-card__body">
                        <div className="cx-kv">
                          <span>应用版本</span>
                          <code>v{Constants.APP_VERSION}</code>
                        </div>
                        <div className="cx-kv">
                          <span>内置 Codex CLI</span>
                          <code>{codexStatus?.version || '未启动'}</code>
                        </div>
                        <div className="cx-kv">
                          <span>Electron</span>
                          <code>{appInfo?.electron ?? '—'}</code>
                        </div>
                        <div className="cx-kv">
                          <span>运行平台</span>
                          <code>{appInfo?.platform ?? '—'}</code>
                        </div>
                      </div>
                    </div>
                    <div className="settings-about__entries">
                      {ABOUT_SUBS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className="settings-about__entry"
                          onClick={() => setAboutSub(item.id)}
                        >
                          <span className="settings-about__entry-icon">{item.icon}</span>
                          <span className="settings-about__entry-copy">
                            <span className="settings-about__entry-title">{item.label}</span>
                            <span className="settings-about__entry-desc">{item.desc}</span>
                          </span>
                          <span className="settings-about__entry-chevron">
                            <IconChevronRight size={16} />
                          </span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : null}

                {activeTab === 'about' && aboutSub === 'engine' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">内置 Codex CLI</div>
                        <div className="settings-card__desc">
                          电脑版 9.0 起内部 Agent 引擎由随包 Codex CLI（app-server）接管；使用独立 CODEX_HOME，不读 ~/.codex、不做账号登录。
                        </div>
                      </div>
                      <button type="button" className="btn btn--sm" onClick={() => void restartCodex()}>
                        <IconRefresh size={13} />
                        重启引擎
                      </button>
                    </div>
                    <div className="settings-card__body">
                      <div className="cx-kv">
                        <span>运行状态</span>
                        <code>{codexStatus?.state ?? 'unknown'}{codexStatus?.ready ? '（已就绪）' : ''}</code>
                      </div>
                      <div className="cx-kv">
                        <span>版本</span>
                        <code>{codexStatus?.version || '未知'}</code>
                      </div>
                      <div className="cx-kv">
                        <span>可执行文件</span>
                        <code>{codexStatus?.binaryPath ?? ''}</code>
                      </div>
                      <div className="cx-kv">
                        <span>CODEX_HOME</span>
                        <code>{codexStatus?.codexHome ?? ''}</code>
                      </div>
                      {codexStatus !== null && codexStatus.error !== '' ? (
                        <div className="settings-note">{codexStatus.error}</div>
                      ) : null}
                      <div className="field__hint">
                        该目录下由本应用维护 config.toml / auth.json / guncat-model-catalog.json / AGENTS.md 与 Office 技能（docx、ppt、xlsx）。
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'about' && aboutSub === 'releases' ? <ReleaseNotesPanel /> : null}
                {activeTab === 'about' && aboutSub === 'legal' ? <LegalPanel /> : null}
              </div>
            )}
          </div>
      </main>
    </div>
  )
}

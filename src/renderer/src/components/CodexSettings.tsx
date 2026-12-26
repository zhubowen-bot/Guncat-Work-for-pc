// 9.0 设置页（Codex 方案）。
//
// 导航：
//   引擎：供应商与模型（多供应商预置 + 自定义 API 快捷填写）/ 高级参数与安全 / 个性化指令 / 能力调度
//   工具：表格识别 / 语音 / AI生成标识
//   关于：Codex 引擎 / 更新日志 / 合规与许可
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Constants } from '@core/common/Constants'
import { InteractiveTiers } from '@core/common/InteractiveTiers'
import {
  CODEX_APPROVAL_OPTIONS,
  CODEX_EFFORT_OPTIONS,
  CODEX_INTERACTIVE_EFFORTS,
  CODEX_SANDBOX_OPTIONS,
  CODEX_WEBSEARCH_OPTIONS,
  defaultTableOcrConfig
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
import { LegalPanel } from './LegalPanel'
import {
  IconArrowLeft,
  IconBrain,
  IconCheck,
  IconCode,
  IconFile,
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

type TabId =
  | 'providers'
  | 'advanced'
  | 'personal'
  | 'tier'
  | 'tableocr'
  | 'voice'
  | 'aigc'
  | 'about'
  | 'releases'
  | 'legal'

interface NavItem {
  id: TabId
  label: string
  icon: ReactNode
}

const NAV: Array<{ label: string; items: NavItem[] }> = [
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
    items: [
      { id: 'about', label: 'Codex 引擎', icon: <IconCode size={16} /> },
      { id: 'releases', label: '更新日志', icon: <IconList size={16} /> },
      { id: 'legal', label: '合规与许可', icon: <IconInfo size={16} /> }
    ]
  }
]

const TAB_TITLES: Record<TabId, { title: string; desc: string }> = {
  providers: {
    title: '供应商与模型',
    desc: '多供应商预置 + 自定义 API 快捷填写（参考 cc-switch 的 Codex 方案）。所有配置写入独立的 CODEX_HOME，不使用 Codex 账号登录，也不读取 ~/.codex。'
  },
  advanced: {
    title: '高级参数与安全',
    desc: '工作模式的默认推理强度、Codex 的审批策略、沙箱模式与内置联网搜索。模型/推理强度/审批也能在输入区底部胶囊里临时切换。'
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
    desc: '独立视觉模型配置（OpenAI 兼容 /chat/completions），识别图片中的表格并输出 HTML。不经过 Codex 引擎。'
  },
  voice: { title: '语音', desc: '回答自动朗读开关（朗读引擎与音色由系统提供）。' },
  aigc: {
    title: 'AI生成标识',
    desc: '控制导出产物与界面中的显式 / 隐式 AI 标识；默认关闭，只影响之后新生成、复制或导出的内容。'
  },
  about: { title: 'Codex 引擎', desc: '内置 Codex CLI（app-server）的运行状态与独立配置目录。' },
  releases: { title: '更新日志', desc: '' },
  legal: { title: '合规与许可', desc: '' }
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

function ProfileEditor({
  profile,
  onChange,
  onSave,
  dirty,
  onDelete
}: {
  profile: CodexProfileDto
  onChange(patch: Partial<CodexProfileDto>): void
  onSave(): void
  dirty: boolean
  onDelete(): void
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
    <div className="settings-card">
      <div className="settings-card__head">
        <div>
          <div className="settings-card__title">
            {profile.name || '未命名方案'}
            {preset !== undefined ? (
              <span className="cx-tag">{presetCategoryLabel(preset.category)}</span>
            ) : (
              <span className="cx-tag">自定义</span>
            )}
          </div>
          <div className="settings-card__desc">
            {preset !== undefined && preset.websiteUrl !== '' ? (
              <button
                type="button"
                className="cx-link"
                onClick={() => window.open(preset.apiKeyUrl !== '' ? preset.apiKeyUrl : preset.websiteUrl, '_blank', 'noopener')}
              >
                获取 API Key / 官网
              </button>
            ) : (
              '自定义 OpenAI 兼容（Responses API）端点'
            )}
          </div>
        </div>
        <button type="button" className="btn btn--sm btn--danger" onClick={onDelete}>
          <IconTrash size={13} />
          删除方案
        </button>
      </div>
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
          <select value={profile.model} onChange={(e) => onChange({ model: e.target.value })}>
            {(profile.models.length > 0 ? profile.models : [profile.model]).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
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

export function CodexSettings() {
  const settings = useStore((s) => s.settings)
  const saveCodexSettings = useStore((s) => s.saveCodexSettings)
  const reloadSettings = useStore((s) => s.reloadSettings)
  const openSettings = useStore((s) => s.openSettings)
  const restartCodex = useStore((s) => s.restartCodex)
  const codexStatus = useStore((s) => s.codexStatus)
  const pushNotice = useStore((s) => s.pushNotice)
  const autoRead = useSpeech((s) => s.autoRead)
  const setAutoRead = useSpeech((s) => s.setAutoRead)

  const [activeTab, setActiveTab] = useState<TabId>('providers')
  const [draft, setDraft] = useState<CodexSettingsDto | null>(null)
  const [dirty, setDirty] = useState(false)
  const [presetSearch, setPresetSearch] = useState('')
  const [presetCategory, setPresetCategory] = useState('all')
  const [ocrDraft, setOcrDraft] = useState<{ baseUrl: string; apiKey: string; model: string; modelsText: string } | null>(null)
  const [personalDraft, setPersonalDraft] = useState('')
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
      setOcrDraft({
        baseUrl: ocr.baseUrl,
        apiKey: ocr.apiKey,
        model: ocr.model,
        modelsText: ocr.models.join('\n')
      })
    }
  }, [serverCodex])

  const codex = draft ?? serverCodex
  const activeProfile =
    codex !== null ? codex.profiles.find((p) => p.id === codex.activeProfileId) ?? codex.profiles[0] : undefined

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
    pushNotice('info', `已填入预设「${preset.name}」，请在下方补上 API Key 后保存`)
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
    if (!window.confirm('删除这个供应商方案？')) {
      return
    }
    const profiles = codex.profiles.filter((p) => p.id !== id)
    const activeProfileId =
      codex.activeProfileId === id ? (profiles[0]?.id ?? '') : codex.activeProfileId
    await apply({ ...cloneSettings(codex), profiles, activeProfileId })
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

  const tabMeta = TAB_TITLES[activeTab]

  return (
    <div className="settings-page" role="dialog" aria-modal="true" aria-label="设置">
      <header className="settings-page__head">
        <div className="settings-page__headinner">
          <button
            type="button"
            className="settings-page__back"
            title="返回"
            aria-label="返回"
            onClick={() => {
              if (dirty && !window.confirm('有未保存的供应商改动，确定关闭设置？')) {
                return
              }
              setDirty(false)
              openSettings(false)
            }}
          >
            <IconArrowLeft size={22} />
          </button>
          <div className="settings-page__brandcopy">
            <h1>设置</h1>
            <p>Codex 引擎（内置 app-server）· 独立 CODEX_HOME</p>
          </div>
        </div>
      </header>

      <div className="settings-page__body">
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
                  onClick={() => setActiveTab(item.id)}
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

        <div className="settings-page__content">
          <div className="settings-content">
            {activeTab !== 'releases' ? (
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
                            点击切换当前生效的供应商方案（方案、模型、每一轮对话的请求依次生效）。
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
                            {codex.profiles.map((p) => (
                              <div
                                key={p.id}
                                className="cx-profile-item"
                                data-active={p.id === codex.activeProfileId}
                              >
                                <button type="button" className="cx-profile-item__main" onClick={() => selectProfile(p.id)}>
                                  <span className="cx-profile-item__name">
                                    {p.id === codex.activeProfileId ? <IconCheck size={13} /> : null}
                                    {p.name}
                                  </span>
                                  <span className="cx-profile-item__meta">
                                    {p.model || '未选模型'} · {p.apiKey === '' ? '未填 Key' : '已填 Key'} · {p.baseUrl}
                                  </span>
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
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {activeProfile !== undefined ? (
                      <ProfileEditor
                        profile={activeProfile}
                        dirty={dirty}
                        onChange={(patch) => {
                          editDraft((d) => {
                            const target = d.profiles.find((p) => p.id === activeProfile.id)
                            if (target !== undefined) {
                              Object.assign(target, patch)
                              if (patch.model !== undefined && target.models.indexOf(patch.model) < 0) {
                                target.models = [patch.model, ...target.models]
                              }
                              if (patch.baseUrl !== undefined && target.presetId !== 'custom') {
                                // 手改地址仍保留预设元数据用于模型目录，不改 presetId
                              }
                            }
                          })
                        }}
                        onSave={() => void saveDraft()}
                        onDelete={() => void deleteProfile(activeProfile.id)}
                      />
                    ) : null}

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
                          <select value={presetCategory} onChange={(e) => setPresetCategory(e.target.value)}>
                            <option value="all">全部分类</option>
                            {categories.map((c) => (
                              <option key={c} value={c}>
                                {presetCategoryLabel(c)}
                              </option>
                            ))}
                          </select>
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
                        <select
                          value={codex.workEffort}
                          onChange={(e) => quickApply({ workEffort: e.target.value })}
                        >
                          {CODEX_EFFORT_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}（{o.id}）
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>审批策略（approval_policy）</label>
                        <select
                          value={codex.approvalPolicy}
                          onChange={(e) => quickApply({ approvalPolicy: e.target.value })}
                        >
                          {CODEX_APPROVAL_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label} — {o.hint}
                            </option>
                          ))}
                        </select>
                        <div className="field__hint">Codex 需要越权执行命令 / 修改文件时会弹出审批卡片，由你决定允许或拒绝。</div>
                      </div>
                      <div className="field">
                        <label>沙箱模式（sandbox_mode）</label>
                        <select
                          value={codex.sandboxMode}
                          onChange={(e) => quickApply({ sandboxMode: e.target.value })}
                        >
                          {CODEX_SANDBOX_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label} — {o.hint}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="field">
                        <label>联网搜索（web_search）</label>
                        <select
                          value={codex.webSearchMode}
                          onChange={(e) => quickApply({ webSearchMode: e.target.value })}
                        >
                          {CODEX_WEBSEARCH_OPTIONS.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label} — {o.hint}
                            </option>
                          ))}
                        </select>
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
                          <select
                            value={codex.interactiveEffort}
                            onChange={(e) => quickApply({ interactiveEffort: e.target.value })}
                          >
                            {CODEX_INTERACTIVE_EFFORTS.map((o) => (
                              <option key={o.id} value={o.id}>
                                {o.label}（{o.id} 映射为 {o.codex}）
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </>
                ) : null}

                {activeTab === 'tableocr' && ocrDraft !== null ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">表格识别视觉模型</div>
                        <div className="settings-card__desc">
                          默认使用智谱 GLM-4.6V-Flash（也可填任意 OpenAI 兼容视觉模型）。
                        </div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <div className="field">
                        <label>Base URL</label>
                        <input
                          value={ocrDraft.baseUrl}
                          spellCheck={false}
                          onChange={(e) => setOcrDraft({ ...ocrDraft, baseUrl: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>API Key</label>
                        <input
                          type="password"
                          value={ocrDraft.apiKey}
                          spellCheck={false}
                          autoComplete="off"
                          onChange={(e) => setOcrDraft({ ...ocrDraft, apiKey: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>当前模型</label>
                        <input
                          value={ocrDraft.model}
                          spellCheck={false}
                          onChange={(e) => setOcrDraft({ ...ocrDraft, model: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>可选模型列表（每行一个）</label>
                        <textarea
                          rows={3}
                          value={ocrDraft.modelsText}
                          spellCheck={false}
                          onChange={(e) => setOcrDraft({ ...ocrDraft, modelsText: e.target.value })}
                        />
                      </div>
                      <div className="settings-actions">
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => {
                            const models: string[] = []
                            for (const line of ocrDraft.modelsText.split(/\r?\n/)) {
                              const name = line.trim()
                              if (name !== '' && models.indexOf(name) < 0) {
                                models.push(name)
                              }
                            }
                            const model = ocrDraft.model.trim()
                            if (model !== '' && models.indexOf(model) < 0) {
                              models.unshift(model)
                            }
                            void quickApply({
                              tableOcr: {
                                baseUrl: ocrDraft.baseUrl.trim(),
                                apiKey: ocrDraft.apiKey.trim(),
                                model,
                                models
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
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">自动朗读</div>
                        <div className="settings-card__desc">回答完成后自动用系统语音朗读最后一条回答。</div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <label className="cx-switch-row">
                        <input
                          type="checkbox"
                          checked={autoRead}
                          onChange={(e) => setAutoRead(e.target.checked)}
                        />
                        <span>{autoRead ? '已开启' : '已关闭'}</span>
                      </label>
                      <div className="field__hint">
                        语音输入（录音转写）在输入区保持可用；朗读设置写入应用偏好。
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'aigc' ? (
                  <div className="settings-card">
                    <div className="settings-card__head">
                      <div>
                        <div className="settings-card__title">
                          AI 生成内容标识（当前：{settings?.aigcMarkEnabled === true ? '已开启' : '已关闭'}）
                        </div>
                        <div className="settings-card__desc">
                          默认关闭；打开后只影响之后新生成、复制或导出的内容，不改已有文件。
                        </div>
                      </div>
                    </div>
                    <div className="settings-card__body">
                      <label className="cx-switch-row">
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
                        <span>{settings?.aigcMarkEnabled === true ? '已开启' : '已关闭'}</span>
                      </label>
                      <div className="field__hint">
                        Word 在正文末尾与每页页脚显示标识；PowerPoint 每页左下角、Excel 打印页脚、SVG 右下角带标识；Office Studio 产物遵循同一开关。
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeTab === 'about' ? (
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

                {activeTab === 'releases' ? <ReleaseNotesPanel /> : null}
                {activeTab === 'legal' ? <LegalPanel /> : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Codex 风格输入区：模型 / 推理强度 / 审批策略 / 能力调度档位 / 联网搜索胶囊 + 图片附件 + 发送/停止。
import { useEffect, useRef, useState } from 'react'
import { InteractiveTiers } from '@core/common/InteractiveTiers'
import {
  CODEX_APPROVAL_OPTIONS,
  CODEX_EFFORT_OPTIONS,
  CODEX_INTERACTIVE_EFFORTS
} from '@core/model/CodexProfile'
import { useStore, modeLabel } from '../store'
import type { CodexSettingsDto } from '@ipc/contract'
import { IconArrowUp, IconChevronDown, IconGlobe, IconImage, IconStop, IconClose } from '../icons'

function profileOf(codex: CodexSettingsDto) {
  return codex.profiles.find((p) => p.id === codex.activeProfileId) ?? codex.profiles[0]
}

export function CodexComposer() {
  const mode = useStore((s) => s.mode)
  const running = useStore((s) => s.running)
  const settings = useStore((s) => s.settings)
  const pendingImages = useStore((s) => s.pendingImages)
  const pendingDraft = useStore((s) => s.pendingDraft)
  const consumeDraft = useStore((s) => s.consumeDraft)
  const send = useStore((s) => s.send)
  const abort = useStore((s) => s.abort)
  const saveCodexSettings = useStore((s) => s.saveCodexSettings)
  const pickImages = useStore((s) => s.pickImages)
  const removePendingImage = useStore((s) => s.removePendingImage)
  const pushNotice = useStore((s) => s.pushNotice)

  const [text, setText] = useState('')
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const lastDraftAt = useRef(0)

  const codex = settings?.codex
  const profile = codex !== undefined && codex !== null ? profileOf(codex) : undefined

  useEffect(() => {
    if (pendingDraft !== null && pendingDraft.at !== lastDraftAt.current) {
      lastDraftAt.current = pendingDraft.at
      setText(pendingDraft.text)
      consumeDraft()
      const area = areaRef.current
      if (area !== null) {
        area.focus()
      }
    }
  }, [pendingDraft, consumeDraft])

  useEffect(() => {
    const area = areaRef.current
    if (area === null) {
      return
    }
    area.style.height = 'auto'
    area.style.height = Math.min(area.scrollHeight, 200) + 'px'
  }, [text])

  async function patch(partial: Partial<CodexSettingsDto>): Promise<void> {
    if (codex === undefined || codex === null) {
      return
    }
    await saveCodexSettings({ ...codex, ...partial })
  }

  async function selectModel(model: string): Promise<void> {
    if (codex === undefined || codex === null || profile === undefined) {
      return
    }
    const profiles = codex.profiles.map((p) =>
      p.id === profile.id
        ? { ...p, model, models: p.models.indexOf(model) >= 0 ? p.models : [model, ...p.models] }
        : p
    )
    await patch({ profiles })
  }

  async function selectTier(tierId: string): Promise<void> {
    const tier = InteractiveTiers.byId(tierId)
    const effort = InteractiveTiers.isValidEffort(tier.defaultEffort) ? tier.defaultEffort : 'low'
    await patch({ interactiveTier: tierId, interactiveEffort: effort })
  }

  function submit(): void {
    const trimmed = text.trim()
    if (trimmed === '' && pendingImages.length === 0) {
      return
    }
    void send(trimmed, pendingImages)
    setText('')
  }

  const placeholder =
    mode === 'interactive'
      ? '描述你想要的界面、问题或数据（一句话即可生成可交互界面）…'
      : '让 Codex 帮你完成工作区里的任务…（Enter 发送，Shift+Enter 换行）'
  const tier = InteractiveTiers.byId(codex?.interactiveTier ?? InteractiveTiers.DEFAULT_ID)

  return (
    <div className="cx-composer">
      {pendingImages.length > 0 ? (
        <div className="cx-composer__images">
          {pendingImages.map((path) => {
            const name = path.replace(/\\/g, '/').split('/').pop() ?? path
            return (
              <span className="cx-image-chip" key={path} title={path}>
                <IconImage size={12} />
                <span className="cx-image-chip__name">{name}</span>
                <button
                  type="button"
                  className="cx-image-chip__x"
                  aria-label="移除图片"
                  onClick={() => removePendingImage(path)}
                >
                  <IconClose size={11} />
                </button>
              </span>
            )
          })}
        </div>
      ) : null}

      <div className="cx-composer__box">
        <textarea
          ref={areaRef}
          className="cx-composer__input"
          rows={1}
          value={text}
          placeholder={placeholder}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          }}
        />

        <div className="cx-composer__bar">
          <button
            type="button"
            className="cx-pill cx-pill--icon"
            title="附加图片（支持多模态模型）"
            onClick={() => void pickImages()}
          >
            <IconImage size={14} />
          </button>

          {profile !== undefined ? (
            <label className="cx-pill cx-pill--select" title={`供应商：${profile.name}`}>
              <span className="cx-pill__dot" />
              <select value={profile.model} onChange={(e) => void selectModel(e.target.value)}>
                {(profile.models.length > 0 ? profile.models : [profile.model]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <span className="cx-pill__caret">
                <IconChevronDown size={11} />
              </span>
            </label>
          ) : (
            <span className="cx-pill cx-pill--warn">未配置供应商</span>
          )}

          {mode === 'interactive' ? (
            <>
              <label className="cx-pill cx-pill--select" title={`能力调度档位：${tier.name}（${tier.tagline}）`}>
                <select value={codex?.interactiveTier ?? InteractiveTiers.DEFAULT_ID} onChange={(e) => void selectTier(e.target.value)}>
                  {InteractiveTiers.ALL.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <span className="cx-pill__caret">
                  <IconChevronDown size={11} />
                </span>
              </label>
              <label className="cx-pill cx-pill--select" title="交互模式推理强度">
                <select
                  value={codex?.interactiveEffort ?? 'low'}
                  onChange={(e) => void patch({ interactiveEffort: e.target.value })}
                >
                  {CODEX_INTERACTIVE_EFFORTS.map((o) => (
                    <option key={o.id} value={o.id}>
                      推理 · {o.label}
                    </option>
                  ))}
                </select>
                <span className="cx-pill__caret">
                  <IconChevronDown size={11} />
                </span>
              </label>
            </>
          ) : (
            <label className="cx-pill cx-pill--select" title="工作模式推理强度">
              <select
                value={codex?.workEffort ?? 'high'}
                onChange={(e) => void patch({ workEffort: e.target.value })}
              >
                {CODEX_EFFORT_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    推理 · {o.label}
                  </option>
                ))}
              </select>
              <span className="cx-pill__caret">
                <IconChevronDown size={11} />
              </span>
            </label>
          )}

          <label className="cx-pill cx-pill--select" title="审批策略（Codex 何时向你请求批准）">
            <select
              value={codex?.approvalPolicy ?? 'on-request'}
              onChange={(e) => void patch({ approvalPolicy: e.target.value })}
            >
              {CODEX_APPROVAL_OPTIONS.map((o) => (
                <option key={o.id} value={o.id} title={o.hint}>
                  审批 · {o.label}
                </option>
              ))}
            </select>
            <span className="cx-pill__caret">
              <IconChevronDown size={11} />
            </span>
          </label>

          <button
            type="button"
            className="cx-pill cx-pill--toggle"
            data-on={(codex?.webSearchMode ?? 'live') !== 'disabled'}
            title="Codex 内置联网搜索（web_search）"
            onClick={() =>
              void patch({ webSearchMode: (codex?.webSearchMode ?? 'live') === 'disabled' ? 'live' : 'disabled' })
            }
          >
            <IconGlobe size={13} />
            联网
          </button>

          <span className="cx-composer__spacer" />

          {running ? (
            <button
              type="button"
              className="cx-sendbtn cx-sendbtn--stop"
              title="停止生成"
              onClick={() => void abort()}
            >
              <IconStop size={14} />
            </button>
          ) : null}
          <button
            type="button"
            className="cx-sendbtn"
            title={running ? `插话（${modeLabel(mode)}运行中）` : '发送'}
            disabled={(text.trim() === '' && pendingImages.length === 0) || profile === undefined}
            onClick={() => {
              if (profile === undefined) {
                pushNotice('warn', '请先在设置里配置供应商方案')
                return
              }
              submit()
            }}
          >
            <IconArrowUp size={15} />
          </button>
        </div>
      </div>
      <div className="cx-composer__hint">
        {mode === 'interactive'
          ? `交互模式 · ${tier.name}档 — 输出会渲染为可交互界面`
          : '工作模式 — Codex 原生工具循环 + Office Studio（run_python）'}
        {running ? ' · 运行中，继续输入会作为插话发送给 Codex' : ''}
      </div>
    </div>
  )
}

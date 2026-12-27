// Codex 风格输入区：模型 / 推理强度 / 审批策略 / 能力调度档位 / 联网搜索 + 图片附件 + 发送/停止。
// 控件全部是无底色文字；下拉用自绘菜单（不用原生 <select>）。
// 模型下拉按供应商分组：直接选其它供应商的模型会同时切换当前供应商方案。
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { InteractiveTiers } from '@core/common/InteractiveTiers'
import {
  CODEX_APPROVAL_MODES,
  CODEX_EFFORT_OPTIONS,
  CODEX_INTERACTIVE_EFFORTS,
  codexApprovalModeId
} from '@core/model/CodexProfile'
import { useStore, modeLabel } from '../store'
import type { CodexSettingsDto } from '@ipc/contract'
import { IconArrowUp, IconCheck, IconChevronDown, IconGlobe, IconImage, IconStop, IconClose } from '../icons'

export interface ComposerMenuItem {
  id: string
  label: string
}

export interface ComposerMenuGroup {
  label?: string
  items: ComposerMenuItem[]
}

type MenuName = 'model' | 'tier' | 'effort' | 'approval'

function Menu({
  trigger,
  title,
  groups,
  value,
  onChange,
  align = 'left',
  defaultOpen = false
}: {
  trigger: ReactNode
  title?: string
  groups: ComposerMenuGroup[]
  value: string
  onChange(id: string): void
  align?: 'left' | 'right'
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const onDown = (event: MouseEvent): void => {
      if (ref.current !== null && !ref.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="cx-menu" ref={ref}>
      <button
        type="button"
        className="cx-pill cx-menu__trigger"
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        data-open={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="cx-menu__trigger-label">{trigger}</span>
        <span className="cx-menu__caret">
          <IconChevronDown size={11} />
        </span>
      </button>
      {open ? (
        <div className="cx-menu__pop" role="listbox" data-align={align}>
          {groups.map((group, gi) => (
            <div className="cx-menu__group" key={'group-' + String(gi)}>
              {group.label !== undefined && group.label !== '' ? (
                <div className="cx-menu__label">{group.label}</div>
              ) : null}
              {group.items.map((item) => {
                const active = item.id === value
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    className="cx-menu__option"
                    data-active={active}
                    onClick={() => {
                      setOpen(false)
                      onChange(item.id)
                    }}
                  >
                    <span className="cx-menu__option-label">{item.label}</span>
                    {active ? (
                      <span className="cx-menu__check">
                        <IconCheck size={13} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export function CodexComposer({ initialMenu }: { initialMenu?: MenuName } = {}) {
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
  const profile = codex !== undefined && codex !== null
    ? codex.profiles.find((p) => p.id === codex.activeProfileId) ?? codex.profiles[0]
    : undefined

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

  /** 选模型：modelKey = `<profileId>::<model>`；跨供应商时同时切换当前方案 */
  async function selectModel(modelKey: string): Promise<void> {
    if (codex === undefined || codex === null) {
      return
    }
    const sep = modelKey.lastIndexOf('::')
    if (sep <= 0) {
      return
    }
    const profileId = modelKey.slice(0, sep)
    const model = modelKey.slice(sep + 2)
    const profiles = codex.profiles.map((p) =>
      p.id === profileId
        ? { ...p, model, models: p.models.indexOf(model) >= 0 ? p.models : [model, ...p.models] }
        : p
    )
    await patch({ profiles, activeProfileId: profileId })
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

  const placeholder = mode === 'interactive' ? '描述你想要的界面、问题或数据…' : '让 Codex 帮你完成任务…'
  const tier = InteractiveTiers.byId(codex?.interactiveTier ?? InteractiveTiers.DEFAULT_ID)

  // 模型菜单：按供应商方案分组，可直接跨供应商选模型
  const modelGroups: ComposerMenuGroup[] = (codex?.profiles ?? []).map((p) => {
    const models = p.models.length > 0 ? p.models : p.model !== '' ? [p.model] : []
    return {
      label: p.name + (p.id === codex?.activeProfileId ? ' · 当前' : ''),
      items: models.map((m) => ({ id: p.id + '::' + m, label: m }))
    }
  })
  const modelValue = profile !== undefined ? profile.id + '::' + profile.model : ''

  const interactiveEffort = codex?.interactiveEffort ?? 'low'
  const workEffort = codex?.workEffort ?? 'high'
  const effortLabel = (id: string): string => {
    const found =
      mode === 'interactive'
        ? CODEX_INTERACTIVE_EFFORTS.find((o) => o.id === id)
        : CODEX_EFFORT_OPTIONS.find((o) => o.id === id)
    return `推理 · ${found !== undefined ? found.label : id}`
  }
  const effortGroups: ComposerMenuGroup[] = [
    {
      items: (mode === 'interactive' ? CODEX_INTERACTIVE_EFFORTS : CODEX_EFFORT_OPTIONS).map((o) => ({
        id: o.id,
        label: `推理 · ${o.label}`
      }))
    }
  ]

  const approvalPolicy = codex?.approvalPolicy ?? 'on-request'
  const approvalModeId = codexApprovalModeId(approvalPolicy, codex?.approvalReviewer ?? 'user')
  const approvalLabel = (() => {
    const found = CODEX_APPROVAL_MODES.find((o) => o.id === approvalModeId)
    return `审批 · ${found !== undefined ? found.label : approvalModeId}`
  })()
  const approvalGroups: ComposerMenuGroup[] = [
    { items: CODEX_APPROVAL_MODES.map((o) => ({ id: o.id, label: `审批 · ${o.label}` })) }
  ]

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
            <Menu
              title={`模型（${profile.name}）：点开可切换任意供应商的模型`}
              trigger={profile.model}
              groups={modelGroups}
              value={modelValue}
              onChange={(id) => void selectModel(id)}
              defaultOpen={initialMenu === 'model'}
            />
          ) : (
            <span className="cx-pill cx-pill--warn">未配置供应商</span>
          )}

          {mode === 'interactive' ? (
            <>
              <Menu
                title={`能力调度档位：${tier.name}（${tier.tagline}）`}
                trigger={tier.name}
                groups={[{ items: InteractiveTiers.ALL.map((t) => ({ id: t.id, label: t.name })) }]}
                value={codex?.interactiveTier ?? InteractiveTiers.DEFAULT_ID}
                onChange={(id) => void selectTier(id)}
                defaultOpen={initialMenu === 'tier'}
              />
              <Menu
                title="交互模式推理强度"
                trigger={effortLabel(interactiveEffort)}
                groups={effortGroups}
                value={interactiveEffort}
                onChange={(id) => void patch({ interactiveEffort: id })}
                defaultOpen={initialMenu === 'effort'}
              />
            </>
          ) : (
            <Menu
              title="工作模式推理强度"
              trigger={effortLabel(workEffort)}
              groups={effortGroups}
              value={workEffort}
              onChange={(id) => void patch({ workEffort: id })}
              defaultOpen={initialMenu === 'effort'}
            />
          )}

          <Menu
            title="审批策略（Codex 何时向你请求批准）"
            trigger={approvalLabel}
            groups={approvalGroups}
            value={approvalModeId}
            onChange={(id) => {
              const mode = CODEX_APPROVAL_MODES.find((o) => o.id === id)
              if (mode !== undefined) {
                void patch({ approvalPolicy: mode.policy, approvalReviewer: mode.reviewer })
              }
            }}
            defaultOpen={initialMenu === 'approval'}
          />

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
    </div>
  )
}

// 自绘下拉选择器（替代设置页 / 对话框里的原生 <select>）：
// 字段样式与 .field input 一致（白底细边框、圆角 8px），展开是圆角浮层列表（不再是系统原生下拉）。
import { useEffect, useRef, useState } from 'react'
import { IconCheck, IconChevronDown } from '../icons'

export interface DropSelectOption {
  value: string
  label: string
}

export function DropSelect({
  value,
  options,
  onChange,
  placeholder = '请选择',
  disabled = false,
  ariaLabel
}: {
  value: string
  options: DropSelectOption[]
  onChange(value: string): void
  placeholder?: string
  disabled?: boolean
  ariaLabel?: string
}) {
  const [open, setOpen] = useState(false)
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

  const current = options.find((o) => o.value === value)

  return (
    <div className="dropselect" ref={ref} data-open={open}>
      <button
        type="button"
        className="dropselect__trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((v) => !v)}
      >
        <span className="dropselect__value" data-placeholder={current === undefined}>
          {current !== undefined ? current.label : placeholder}
        </span>
        <span className="dropselect__caret">
          <IconChevronDown size={13} />
        </span>
      </button>
      {open ? (
        <div className="dropselect__pop" role="listbox">
          {options.map((opt) => {
            const active = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                className="dropselect__option"
                data-active={active}
                onClick={() => {
                  setOpen(false)
                  onChange(opt.value)
                }}
              >
                <span className="dropselect__option-label">{opt.label}</span>
                {active ? (
                  <span className="dropselect__check">
                    <IconCheck size={13} />
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </div>
  )
}

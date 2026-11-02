import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { usePopoverPosition } from '@/shared/lib/popover'
import './ColorPicker.css'

/** Палитра: насыщенные и светлые тона — светлые подходят для ника, тёмные для шапки карточки */
const PRESETS = [
  '#8b5cff',
  '#6b3bff',
  '#c9b5ff',
  '#4f7cff',
  '#3f8cff',
  '#7ee7ff',
  '#12b5c9',
  '#3fd6e0',
  '#12d8a5',
  '#2fbf71',
  '#a6ffcb',
  '#ffd36e',
  '#ffb347',
  '#ff9f43',
  '#ff6a3d',
  '#ff4d5e',
  '#ff5c8a',
  '#ff9ac1',
  '#ffffff',
  '#b8b3d1',
  '#5a6b8c',
  '#2a2440',
  '#1b1238',
  '#0b2733',
]
const HEX = /^#[0-9a-f]{6}$/i

/**
 * Выбор цвета без системного окна: в Chrome на Windows оно открывалось чёрным экраном. Образец — кнопка,
 * по нажатию — палитра и поле для своего #rrggbb. Закрывается кликом мимо и Esc
 */
export function ColorPicker({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (hex: string) => void
  label: string
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState(value)
  const ref = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const popup = useRef<HTMLSpanElement>(null)
  const place = usePopoverPosition(open, button, 232, 232)
  const inputId = useId()

  useEffect(() => setText(value), [value])
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !popup.current?.contains(e.target as Node))
        setOpen(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      button.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc, true)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc, true)
    }
  }, [open])

  return (
    <span className="cpick" ref={ref}>
      <button
        ref={button}
        type="button"
        className="cpick__swatch"
        style={{ background: value }}
        aria-label={`${label}: ${value}`}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      />
      {open &&
        place &&
        createPortal(
          <span ref={popup} className="cpick__pop" role="dialog" aria-label={label} style={place}>
            <span className="cpick__grid">
              {PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="cpick__cell"
                  style={{ background: c }}
                  aria-label={c}
                  aria-pressed={c.toLowerCase() === value.toLowerCase()}
                  onClick={() => {
                    onChange(c)
                    setOpen(false)
                    button.current?.focus({ preventScroll: true })
                  }}
                />
              ))}
            </span>
            <label className="cpick__hex" htmlFor={inputId}>
              <span>Свой</span>
              <input
                id={inputId}
                className="input"
                value={text}
                maxLength={7}
                spellCheck={false}
                onChange={(e) => {
                  const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`
                  setText(v)
                  if (HEX.test(v)) onChange(v.toLowerCase())
                }}
              />
            </label>
          </span>,
          document.body,
        )}
    </span>
  )
}

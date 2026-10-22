import { AnimatePresence, m as motion } from 'motion/react'
import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cn } from '@/shared/lib'
import { dur, ease } from '@/shared/lib/motion'

export interface SelectOption<V extends string = string> {
  value: V
  label: string
}

interface SelectProps<V extends string> {
  value: V
  options: ReadonlyArray<SelectOption<V>>
  onChange: (value: V) => void
  disabled?: boolean
  className?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}

/** Отступ списка от кнопки и от краёв окна, px */
const GAP = 6
const EDGE = 8
const MAX_HEIGHT = 280

/**
 * Выпадающий список в стиле интерфейса вместо системного select (тот рисовал белый список с синей подсветкой).
 * Список — поверх всего (портал), поэтому не обрезается в прокручиваемых окнах; открывается вниз, а если места
 * мало — вверх. Клавиатура как у select: стрелки, Enter/пробел, Esc, Home/End, переход по первой букве.
 */
export function Select<V extends string>({
  value,
  options,
  onChange,
  disabled,
  className,
  ...aria
}: SelectProps<V>) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [place, setPlace] = useState<{ left: number; width: number; top?: number; bottom?: number }>()
  const button = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const listId = useId()
  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )
  const current = options[selectedIndex]

  // Где показать список: под кнопкой, а если внизу тесно — над ней
  useLayoutEffect(() => {
    if (!open || !button.current) return
    const r = button.current.getBoundingClientRect()
    const below = window.innerHeight - r.bottom - EDGE
    const up = below < Math.min(MAX_HEIGHT, options.length * 40 + 12) && r.top > below
    setPlace({
      left: r.left,
      width: r.width,
      ...(up ? { bottom: window.innerHeight - r.top + GAP } : { top: r.bottom + GAP }),
    })
  }, [open, options.length])

  // Закрываем при клике мимо, прокрутке и изменении размера окна (список привязан к месту кнопки)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node
      if (!button.current?.contains(t) && !list.current?.contains(t)) setOpen(false)
    }
    const close = (e: Event) => {
      if (e.type === 'scroll' && list.current?.contains(e.target as Node)) return
      setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  // Активный пункт всегда виден
  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  const show = () => {
    if (disabled) return
    setActive(selectedIndex)
    setOpen(true)
  }
  const pick = (i: number) => {
    const option = options[i]
    if (option) onChange(option.value)
    setOpen(false)
    button.current?.focus()
  }

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return
    const last = options.length - 1
    const keys: Record<string, () => void> = {
      ArrowDown: () => (open ? setActive((i) => Math.min(last, i + 1)) : show()),
      ArrowUp: () => (open ? setActive((i) => Math.max(0, i - 1)) : show()),
      Home: () => open && setActive(0),
      End: () => open && setActive(last),
      Enter: () => (open ? pick(active) : show()),
      ' ': () => (open ? pick(active) : show()),
      Escape: () => setOpen(false),
      Tab: () => setOpen(false),
    }
    const action = keys[e.key]
    if (action) {
      if (e.key !== 'Tab' && (e.key !== 'Escape' || open)) e.preventDefault()
      action()
      return
    }
    // Переход по первой букве, как в системном списке
    if (e.key.length === 1) {
      const letter = e.key.toLowerCase()
      const from = open ? active : selectedIndex
      const order = [...options.slice(from + 1), ...options.slice(0, from + 1)]
      const hit = order.find((o) => o.label.toLowerCase().startsWith(letter))
      if (hit) {
        const i = options.indexOf(hit)
        if (open) setActive(i)
        else onChange(hit.value)
      }
    }
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        disabled={disabled}
        className={cn('select', open && 'select--open', className)}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={onKeyDown}
        {...aria}
      >
        <span className="select__value">{current?.label}</span>
        <i className="select__arrow" aria-hidden="true" />
      </button>
      {createPortal(
        <AnimatePresence>
          {open && place && (
            <motion.div
              ref={list}
              id={listId}
              role="listbox"
              aria-label={aria['aria-label']}
              aria-labelledby={aria['aria-labelledby']}
              className="select__list"
              style={{ left: place.left, width: place.width, top: place.top, bottom: place.bottom }}
              initial={{ opacity: 0, y: place.top !== undefined ? -6 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: dur.fast } }}
              transition={{ duration: dur.base, ease: ease.out }}
            >
              {options.map((o, i) => (
                // biome-ignore lint/a11y/useKeyWithClickEvents: клавиатура обрабатывается на кнопке (combobox)
                <div
                  key={o.value}
                  tabIndex={-1}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={o.value === value}
                  data-active={i === active || undefined}
                  className="select__option"
                  onPointerEnter={() => setActive(i)}
                  onClick={() => pick(i)}
                >
                  <span>{o.label}</span>
                  {o.value === value && <i className="select__check" aria-hidden="true" />}
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  )
}

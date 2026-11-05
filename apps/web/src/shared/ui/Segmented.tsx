import { m as motion } from 'motion/react'
import { type KeyboardEvent, useId } from 'react'
import { cn } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'

interface SegmentedProps<T extends string> {
  /** Подпись группы для скринридеров */
  label: string
  options: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Переключатель вариантов: подсветка переезжает пружиной к выбранному пункту. Стрелки ← → тоже работают. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedProps<T>) {
  const thumbId = useId()

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    const i = options.findIndex((o) => o.value === value)
    const nextIndex = (i + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length
    const next = options[nextIndex]
    if (!next) return
    onChange(next.value)
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[nextIndex]?.focus()
  }

  return (
    <div className={cn('segmented', className)} role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            className="segmented__item"
            onClick={() => onChange(o.value)}
          >
            {active && (
              <motion.span layoutId={thumbId} className="segmented__thumb" transition={spring.snappy} />
            )}
            <span className="segmented__label">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}

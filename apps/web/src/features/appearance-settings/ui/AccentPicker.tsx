import { m as motion } from 'motion/react'
import { useId } from 'react'
import { spring } from '@/shared/lib/motion'
import { type AccentId, accents } from '../model/accents'
import './AccentPicker.css'

/**
 * Акцентный цвет — острые ромбы-образцы, как выбор сцены клана. Внутри настоящие радиокнопки:
 * стрелки и скринридеры работают сами. Выбор сразу перекрашивает весь интерфейс.
 */
export function AccentPicker({ value, onChange }: { value: AccentId; onChange: (id: AccentId) => void }) {
  const name = useId()
  return (
    <fieldset className="accent-picker">
      <legend className="sr-only">Акцентный цвет</legend>
      {accents.map((a) => {
        const active = a.id === value
        return (
          <label key={a.id} className="accent-picker__item" data-active={active || undefined} title={a.label}>
            <input
              type="radio"
              name={name}
              value={a.id}
              checked={active}
              onChange={() => onChange(a.id)}
              className="sr-only"
            />
            <span className="accent-picker__gem-wrap" aria-hidden="true">
              {active && (
                <motion.span
                  layoutId="accent-picker-ring"
                  className="accent-picker__ring"
                  transition={spring.snappy}
                />
              )}
              <span
                className="accent-picker__gem"
                style={
                  {
                    '--a-hi': a.hi,
                    '--a-lo': a.lo,
                    '--a-glow': `rgb(${a.rgb} / 0.45)`,
                  } as React.CSSProperties
                }
              />
            </span>
            <span className="accent-picker__label">{a.label}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

import type { GuildScene } from '@aura/contracts'
import { m as motion } from 'motion/react'
import { useId } from 'react'
import { spring } from '@/shared/lib/motion'
import { sceneSwatches } from '../lib/sceneSwatches'
import './ScenePicker.css'

/**
 * Выбор сцены фона: гранёные ромбы-образцы. Выбор сразу уходит в предпросмотр — фон приложения перетекает.
 * Внутри — настоящие радиокнопки: стрелки и скринридеры работают без доработок.
 */
export function ScenePicker({
  value,
  onChange,
}: {
  value: GuildScene
  onChange: (scene: GuildScene) => void
}) {
  const name = useId()
  return (
    <fieldset className="scene-picker">
      <legend className="sr-only">Сцена фона</legend>
      {sceneSwatches.map((s) => {
        const active = s.key === value
        return (
          <label key={s.key} className="scene-picker__item" data-active={active || undefined}>
            <input
              type="radio"
              name={name}
              value={s.key}
              checked={active}
              onChange={() => onChange(s.key)}
              className="sr-only"
            />
            <span className="scene-picker__gem-wrap" aria-hidden="true">
              {active && (
                <motion.span
                  layoutId="scene-picker-ring"
                  className="scene-picker__ring"
                  transition={spring.snappy}
                />
              )}
              <span
                className="scene-picker__gem"
                style={{
                  background: `linear-gradient(115deg, ${s.colors[0]} 0 48%, ${s.colors[1]} 48% 100%)`,
                }}
              />
            </span>
            <span className="scene-picker__label">{s.label}</span>
          </label>
        )
      })}
    </fieldset>
  )
}

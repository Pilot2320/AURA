import { type ComponentPropsWithoutRef, type ElementType, useRef } from 'react'
import { cn } from '@/shared/lib'
import { type LiquidGlassOptions, useLiquidGlass } from '@/shared/lib/liquid-glass'

type GlassPanelProps<T extends ElementType> = {
  as?: T
  /** clear — прозрачное Liquid Glass для навигации; dense — плотная подложка для текста */
  variant?: 'clear' | 'dense'
  /** HUD-уголки в цвет акцента */
  corners?: boolean
  glass?: LiquidGlassOptions
} & Omit<ComponentPropsWithoutRef<T>, 'as'>

/** Базовая стеклянная панель. Все крупные блоки интерфейса строятся на ней. */
export function GlassPanel<T extends ElementType = 'div'>({
  as,
  variant = 'clear',
  corners = false,
  glass,
  className,
  ...rest
}: GlassPanelProps<T>) {
  const Tag = (as ?? 'div') as ElementType
  const ref = useRef<HTMLElement>(null)
  useLiquidGlass(ref, {
    frostVar: variant === 'dense' ? '--glass-frost-dense' : '--glass-frost',
    refraction: variant === 'dense' ? 0 : 72,
    ...glass,
  })
  return (
    <Tag
      ref={ref}
      className={cn('glass', variant === 'dense' && 'glass--dense', corners && 'hud-corners', className)}
      {...rest}
    />
  )
}

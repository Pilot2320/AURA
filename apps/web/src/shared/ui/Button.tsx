import type { ComponentPropsWithoutRef, PointerEvent, ReactNode } from 'react'
import { cn } from '@/shared/lib'
import type { InterfacePack } from '@/shared/lib/interfacePacks'
import { spawnBurst } from '@/shared/lib/motion'
import { Icon, type IconName } from './Icon'

type ButtonProps = ComponentPropsWithoutRef<'button'> & {
  /** primary — главное действие, secondary — сталь, danger — выход/удаление, ghost — без заливки */
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  /** Иконка слева вместо ромба. Без текста кнопка становится квадратной (не забудьте aria-label) */
  icon?: IconName
  /** Своя иконка слева (например, логотип Steam) — вместо icon и ромба */
  leading?: ReactNode
  /** Ромб слева, проворачивается при наведении. По умолчанию есть у кнопок с текстом без иконки */
  gem?: boolean
  /** Идёт запрос: кнопка заблокирована, вместо ромба крутится ромб-спиннер */
  loading?: boolean
  /** Local preview; undefined uses the owner's equipped animation pack. */
  burst?: InterfacePack | null
}

/**
 * Фирменная кнопка «Грань»: две грани разного тона, как на воронах эмблемы, срезанные углы.
 * Наведение — грань проезжает, кнопка приподнимается, ромб проворачивается. Нажатие — ромб-вспышка.
 */
export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  leading,
  gem,
  loading = false,
  burst,
  disabled,
  className,
  type = 'button',
  children,
  onPointerDown,
  ...rest
}: ButtonProps) {
  const iconOnly = !children && !!icon
  const showGem = gem ?? (!icon && !leading && !!children)

  const press = (e: PointerEvent<HTMLButtonElement>) => {
    if (!disabled && !loading) spawnBurst(e, burst)
    onPointerDown?.(e)
  }

  return (
    <button
      type={type}
      className={cn('btn', `btn--${variant}`, `btn--${size}`, iconOnly && 'btn--icon', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      onPointerDown={press}
      {...rest}
    >
      <span className="btn__label">
        {loading ? (
          <span className="btn__spinner" aria-hidden="true" />
        ) : leading ? (
          leading
        ) : icon ? (
          <Icon name={icon} size={size === 'sm' ? 16 : size === 'lg' ? 20 : 18} />
        ) : (
          showGem && <i className="btn__gem" aria-hidden="true" />
        )}
        {children && <span className="btn__text">{children}</span>}
      </span>
    </button>
  )
}

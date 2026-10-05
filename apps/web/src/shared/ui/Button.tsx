import type { ComponentPropsWithoutRef } from 'react'
import { cn } from '@/shared/lib'

type ButtonProps = ComponentPropsWithoutRef<'button'> & {
  variant?: 'primary' | 'soft' | 'danger' | 'ghost'
  /** Срезанные углы в стиле эмблемы */
  chamfer?: boolean
  size?: 'sm' | 'md' | 'lg'
  /** Идёт запрос: кнопка заблокирована, слева крутится ромб */
  loading?: boolean
}

export function Button({
  variant = 'soft',
  chamfer = false,
  size = 'md',
  loading = false,
  disabled,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn('btn', `btn--${variant}`, `btn--${size}`, chamfer && 'chamfer', className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading && <span className="btn__spinner" aria-hidden="true" />}
      {children}
    </button>
  )
}

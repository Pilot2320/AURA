import { cn } from '@/shared/lib'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  /** Подпись для скринридера, если рядом нет видимой (обычно это SettingsRow) */
  label?: string
  /** id подписи, которая уже есть на экране */
  labelledBy?: string
  disabled?: boolean
  className?: string
}

/**
 * Переключатель: утопленная дорожка, ромб переезжает с дожимом (--ease-snap). Включён — дорожка в цвет акцента.
 * Ромб двигается свойством translate, а не transform: transform применяется после поворота и уводил бы его по диагонали.
 */
export function Switch({ checked, onChange, label, labelledBy, disabled, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-labelledby={labelledBy}
      disabled={disabled}
      className={cn('switch', className)}
      onClick={() => onChange(!checked)}
    >
      <span className="switch__thumb" />
    </button>
  )
}

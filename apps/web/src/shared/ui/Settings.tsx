import { type ReactNode, useId } from 'react'
import { cn } from '@/shared/lib'

/**
 * Пометка «скоро»: пункт уже есть в интерфейсе, но сервис его ещё не умеет.
 * Какой эндпоинт нужен — только в docs/team/backend.md и задачах: в сборку (и в подсказку пользователю) он не попадает,
 * иначе по пометкам можно составить карту того, чего ещё нет на сервере.
 */
export function Soon({ className }: { className?: string }) {
  return (
    <span className={cn('soon', className)} title="Появится с обновлением сервера">
      скоро
    </span>
  )
}

/** Группа настроек с заголовком: «Профиль», «Опасная зона» */
export function SettingsGroup({
  title,
  description,
  tone,
  children,
}: {
  title: string
  description?: ReactNode
  /** danger — красная кромка, для необратимых действий */
  tone?: 'danger'
  children: ReactNode
}) {
  const id = useId()
  return (
    <section className={cn('sgroup', tone === 'danger' && 'sgroup--danger')} aria-labelledby={id}>
      <header className="sgroup__head">
        <h3 id={id} className="sgroup__title caps">
          {title}
        </h3>
        {description && <p className="sgroup__desc">{description}</p>}
      </header>
      <div className="sgroup__body">{children}</div>
    </section>
  )
}

/**
 * Строка настройки: подпись и пояснение слева, управление справа (переключатель, выбор, кнопка).
 * soon — сервис пока не умеет: строка приглушена, рядом пометка «скоро», управление вызывающий выключает сам.
 * control получает id подписи — его стоит передать в aria-labelledby переключателя.
 */
export function SettingsRow({
  label,
  description,
  soon,
  stack,
  children,
}: {
  label: ReactNode
  description?: ReactNode
  soon?: boolean
  /** Управление под подписью, во всю ширину (поле ввода, список) */
  stack?: boolean
  children?: ReactNode | ((labelId: string) => ReactNode)
}) {
  const labelId = useId()
  return (
    <div className={cn('srow', stack && 'srow--stack', soon && 'srow--soon')}>
      <div className="srow__text">
        <span id={labelId} className="srow__label">
          {label}
          {soon && <Soon />}
        </span>
        {description && <span className="srow__desc">{description}</span>}
      </div>
      {children && (
        <div className="srow__control">{typeof children === 'function' ? children(labelId) : children}</div>
      )}
    </div>
  )
}

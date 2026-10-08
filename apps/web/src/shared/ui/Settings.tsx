import { type ComponentPropsWithoutRef, type ReactNode, useId } from 'react'
import { cn } from '@/shared/lib'

/**
 * Пометка «скоро»: пункт уже есть в интерфейсе, но сервис его ещё не умеет.
 * api — какой эндпоинт нужен (видно в подсказке), список для бэкендеров — docs/team/backend.md, 6.2.
 */
export function Soon({ api, className }: { api?: string; className?: string }) {
  return (
    <span className={cn('soon', className)} title={api ? `Ждёт API: ${api}` : 'Скоро'}>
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
  soon?: string | true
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
          {soon && <Soon api={soon === true ? undefined : soon} />}
        </span>
        {description && <span className="srow__desc">{description}</span>}
      </div>
      {children && (
        <div className="srow__control">{typeof children === 'function' ? children(labelId) : children}</div>
      )}
    </div>
  )
}

/** Выпадающий список на стекле — обычный select, чтобы клавиатура и телефоны работали как привыкли */
export function Select({ className, ...rest }: ComponentPropsWithoutRef<'select'>) {
  return (
    <span className={cn('select', className)}>
      <select {...rest} />
    </span>
  )
}

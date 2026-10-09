import { teamRoleLabel } from '@/shared/config'
import { cn } from '@/shared/lib'
import { teamRolesOf } from '../lib/team'

/** Шеврон из эмблемы AURA — знак команды */
const Chevron = () => (
  <svg className="dev-badge__chevron" viewBox="0 0 12 10" aria-hidden="true">
    <path d="M0 0l6 5 6-5v4l-6 6-6-6z" />
  </svg>
)

/**
 * Отметка разработчика AURA рядом с ником: шеврон и «DEV». full — для карточки игрока:
 * «DEV · Frontend · UI · QA». Для игроков не из команды ничего не рисует.
 */
export function DevBadge({
  user,
  full,
  compact,
  className,
}: {
  user?: { nickname: string } | null
  /** С ролями — в карточке игрока */
  full?: boolean
  /** Только шеврон — в тесных списках («Клан онлайн», лички) */
  compact?: boolean
  className?: string
}) {
  const roles = teamRolesOf(user).map((r) => teamRoleLabel[r])
  if (roles.length === 0) return null
  const title = `Разработчик AURA: ${roles.join(', ')}`
  if (compact) {
    return (
      <span
        className={cn('dev-badge dev-badge--compact', className)}
        title={title}
        role="img"
        aria-label={title}
      >
        <Chevron />
      </span>
    )
  }
  return (
    <span className={cn('dev-badge', full && 'dev-badge--full', className)} title={title}>
      <Chevron />
      {full ? ['DEV', ...roles].join(' · ') : 'DEV'}
    </span>
  )
}

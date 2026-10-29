import type { User } from '@aura/contracts'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib'
import { Icon } from '@/shared/ui'
import { nickEmblems } from '../lib/look'
import { isTeam } from '../lib/team'
import { useLook } from '../model/lookDraft'
import './Look.css'

/**
 * Ник с оформлением игрока: цвет, градиент или свечение и значок. Без оформления — как раньше
 * (у разработчиков AURA — фирменный перелив, style — цвет по умолчанию, например в чате)
 */
export function Nick({
  user,
  name,
  className,
  style,
}: {
  user: (Pick<User, 'nickname'> & Partial<Pick<User, 'id' | 'look'>>) | undefined
  /** Ник в клане вместо основного */
  name?: string
  className?: string
  style?: CSSProperties
}) {
  const look = useLook(user)
  const nick = look?.nick
  const emblem = nickEmblems.find((e) => e.value === nick?.emblem)
  return (
    <span
      className={cn('nick', nick ? `nick--${nick.style}` : user && isTeam(user) && 'dev-nick', className)}
      data-font={nick?.font && nick.font !== 'regular' ? nick.font : undefined}
      style={
        nick ? ({ ...style, '--nick-a': nick.colors[0], '--nick-b': nick.colors[1] } as CSSProperties) : style
      }
    >
      {name ?? user?.nickname ?? 'unknown'}
      {/* Значок — на плашке, чтобы не читался как стрелка меню */}
      {emblem && (
        <span className="nick__emblem" role="img" aria-label={emblem.label}>
          <Icon name={emblem.icon} size={12} />
        </span>
      )}
    </span>
  )
}

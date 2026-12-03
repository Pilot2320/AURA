import type { User } from '@aura/contracts'
import type { CSSProperties } from 'react'
import { cn } from '@/shared/lib'
import { Icon } from '@/shared/ui'
import { nickEmblems } from '../lib/look'
import { isTeam } from '../lib/team'
import { useLook } from '../model/useLook'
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
  wrap = false,
}: {
  user: (Pick<User, 'nickname'> & Partial<Pick<User, 'id' | 'look'>>) | undefined
  /** Ник в клане вместо основного */
  name?: string
  className?: string
  style?: CSSProperties
  /** В профиле и карточке игрока показываем имя целиком. */
  wrap?: boolean
}) {
  const look = useLook(user)
  const nick = look?.nick
  const emblem = nickEmblems.find((e) => e.value === nick?.emblem)
  const label = name ?? user?.nickname ?? 'unknown'
  return (
    <span
      className={cn('nick', nick && `nick--${nick.style}`, className)}
      data-wrap={wrap || undefined}
      data-font={nick?.font && nick.font !== 'regular' ? nick.font : undefined}
      style={
        nick ? ({ ...style, '--nick-a': nick.colors[0], '--nick-b': nick.colors[1] } as CSSProperties) : style
      }
    >
      <bdi className={cn('nick__text', !nick && user && isTeam(user) && 'dev-nick')} title={label}>
        {label}
      </bdi>
      {/* Значок — на плашке, чтобы не читался как стрелка меню */}
      {emblem && (
        <span className="nick__emblem" role="img" aria-label={emblem.label}>
          <Icon name={emblem.icon} size={12} />
        </span>
      )}
    </span>
  )
}

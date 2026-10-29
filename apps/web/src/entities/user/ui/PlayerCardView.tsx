import type { GuildRole, User } from '@aura/contracts'
import type { CSSProperties, ReactNode } from 'react'
import { cn, safeColor } from '@/shared/lib'
import { cardBackground } from '../lib/look'
import { presenceColor, presenceLabel } from '../lib/presence'
import { useLook } from '../model/lookDraft'
import { Avatar } from './Avatar'
import { DevBadge } from './DevBadge'
import { Nick } from './Nick'
import './PlayerCardView.css'

const roleLabel: Record<GuildRole, string> = { captain: 'Капитан', officer: 'Офицер', member: 'Боец' }

/**
 * Карточка игрока: гранёная шапка в цвет игрока, аватар, ник, присутствие, роль, «о себе».
 * Только вид — действия (написать, в друзья) приходят слотом от фич.
 */
export function PlayerCardView({
  user,
  role,
  actions,
  className,
}: {
  user: Pick<User, 'nickname' | 'initials' | 'color'> &
    Partial<Pick<User, 'id' | 'presence' | 'activity' | 'bio' | 'rank' | 'avatarUrl' | 'bannerUrl' | 'look'>>
  role?: GuildRole
  actions?: ReactNode
  className?: string
}) {
  const presence = user.presence ?? 'offline'
  const look = useLook(user)
  const status = look?.status
  return (
    <article
      data-no-card
      className={cn('pcard', className)}
      style={{ '--pcard-color': safeColor(user.color) } as CSSProperties}
    >
      <div
        className="pcard__banner"
        data-image={user.bannerUrl ? true : undefined}
        style={
          user.bannerUrl
            ? { backgroundImage: `url("${user.bannerUrl}")` }
            : look?.card
              ? { background: cardBackground(look.card) }
              : undefined
        }
        aria-hidden="true"
      />
      <div className="pcard__avatar">
        <Avatar user={user} size={72} presence={presence} />
      </div>
      <div className="pcard__body">
        <h3 className="pcard__nick">
          <Nick user={user} />
        </h3>
        <DevBadge user={user} full className="pcard__dev" />
        <p className="pcard__presence">
          <i style={{ background: presenceColor[presence] }} aria-hidden="true" />
          {user.activity || presenceLabel[presence]}
        </p>
        {status && (
          <p className="pcard__status">
            {status.emoji && <span aria-hidden="true">{status.emoji} </span>}
            {status.text}
          </p>
        )}
        {(role || user.rank) && (
          <p className="pcard__tags">
            {role && (
              <span className={cn('tag', role === 'captain' ? 'tag--role' : 'tag--member')}>
                {roleLabel[role].toUpperCase()}
              </span>
            )}
            {user.rank && <span className="tag tag--rank">{user.rank.toUpperCase()}</span>}
          </p>
        )}
        {user.bio && (
          <section className="pcard__bio">
            <h4 className="caps">О себе</h4>
            <p>{user.bio}</p>
          </section>
        )}
        {actions && <div className="pcard__actions">{actions}</div>}
      </div>
    </article>
  )
}

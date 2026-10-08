import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useState } from 'react'
import { dmQueries } from '@/entities/dm'
import { friendQueries } from '@/entities/friend'
import { plainText } from '@/entities/message'
import { useChannelUnread } from '@/entities/unread'
import { Avatar, DevBadge, isTeam, useUserMap } from '@/entities/user'
import { formatWhen } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { GlassPanel, Icon } from '@/shared/ui'
import './DmList.css'

function DmUnread({ channelId }: { channelId: string }) {
  const count = useChannelUnread(channelId)?.count ?? 0
  return count > 0 ? <span className="dm__unread">{count > 99 ? '99+' : count}</span> : null
}

/** Левая колонка главной: переход к друзьям и список личных переписок с поиском */
export function DmList() {
  const { data: dms = [] } = useQuery(dmQueries.all())
  const { data: relationships = [] } = useQuery(friendQueries.all())
  const users = useUserMap()
  const [query, setQuery] = useState('')
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const activeUserId = pathname.startsWith('/home/dm/') ? pathname.slice('/home/dm/'.length) : null
  /** Подсветка активного пункта одна на весь список — переезжает между «Друзьями» и личками */
  const plate = <motion.span layoutId="dm-active" className="dms__plate" transition={spring.snappy} />

  const incoming = relationships.filter((r) => r.status === 'incoming').length
  const q = query.trim().toLowerCase()
  const visible = dms.filter((dm) => !q || users.get(dm.userId)?.nickname.toLowerCase().includes(q))

  return (
    <GlassPanel as="aside" variant="dense" className="dms" aria-label="Личные сообщения">
      <label className="dms__search surface-soft">
        <Icon name="search" size={14} />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Найти переписку"
          aria-label="Найти переписку"
        />
      </label>

      <Link to="/home" activeOptions={{ exact: true }} className="dms__nav">
        {pathname === '/home' && plate}
        <Icon name="users" size={18} />
        Друзья
        {incoming > 0 && <span className="dms__badge">{incoming}</span>}
      </Link>

      <span className="caps dms__caption">Личные сообщения</span>
      <ul className="dms__list">
        {visible.map((dm) => {
          const user = users.get(dm.userId)
          if (!user) return null
          return (
            <li key={dm.id}>
              <Link to="/home/dm/$userId" params={{ userId: user.id }} className="dm">
                {activeUserId === user.id && plate}
                <Avatar user={user} size={36} presence={user.presence} />
                <span className="dm__text">
                  <b className={isTeam(user) ? 'dev-nick' : undefined}>
                    {user.nickname}
                    <DevBadge user={user} compact />
                  </b>
                  <small>{dm.lastMessage && plainText(dm.lastMessage)}</small>
                </span>
                <span className="dm__meta">
                  {dm.lastMessageAt && (
                    <time dateTime={dm.lastMessageAt}>{formatWhen(dm.lastMessageAt)}</time>
                  )}
                  <DmUnread channelId={dm.id} />
                </span>
              </Link>
            </li>
          )
        })}
        {visible.length === 0 && <li className="dms__empty">Ничего не нашлось</li>}
      </ul>
    </GlassPanel>
  )
}

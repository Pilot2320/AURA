import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { dmQueries } from '@/entities/dm'
import { friendQueries } from '@/entities/friend'
import { Avatar, useUserMap } from '@/entities/user'
import { formatWhen } from '@/shared/lib'
import { GlassPanel, Icon } from '@/shared/ui'
import './DmList.css'

/** Левая колонка главной: переход к друзьям и список личных переписок с поиском */
export function DmList() {
  const { data: dms = [] } = useQuery(dmQueries.all())
  const { data: relationships = [] } = useQuery(friendQueries.all())
  const users = useUserMap()
  const [query, setQuery] = useState('')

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
                <Avatar user={user} size={36} presence={user.presence} />
                <span className="dm__text">
                  <b>{user.nickname}</b>
                  <small>{dm.lastMessage}</small>
                </span>
                <span className="dm__meta">
                  {dm.lastMessageAt && (
                    <time dateTime={dm.lastMessageAt}>{formatWhen(dm.lastMessageAt)}</time>
                  )}
                  {!!dm.unread && <span className="dm__unread">{dm.unread}</span>}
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

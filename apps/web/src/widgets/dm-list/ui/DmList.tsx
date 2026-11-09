import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import { useState } from 'react'
import { dmQueries } from '@/entities/dm'
import { friendQueries } from '@/entities/friend'
import { plainText } from '@/entities/message'
import { useChannelUnread } from '@/entities/unread'
import { Avatar, DevBadge, isTeam, Nick, userQueries } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { formatWhen } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { Button, GlassPanel, Icon } from '@/shared/ui'
import './DmList.css'

function DmUnread({ channelId }: { channelId: string }) {
  const count = useChannelUnread(channelId)?.count ?? 0
  return count > 0 ? <span className="dm__unread">{count > 99 ? '99+' : count}</span> : null
}

/** Левая колонка главной: переход к друзьям и список личных переписок с поиском */
export function DmList() {
  const dmsQuery = useQuery(dmQueries.all())
  const dms = dmsQuery.data ?? []
  const { data: relationships = [] } = useQuery(friendQueries.all())
  const usersQuery = useQuery(userQueries.all())
  const users = new Map(usersQuery.data?.map((user) => [user.id, user]))
  const loading = dmsQuery.isPending || usersQuery.isPending
  const failed = dmsQuery.isError || usersQuery.isError
  // Где в личках сейчас идёт звонок (обновляется по call:ringing / call:ended)
  const { data: calls = [] } = useQuery({ ...voiceQueries.dmRooms(), refetchInterval: 30_000 })
  const inCall = new Set(calls.filter((r) => r.participantIds.length > 0).map((r) => r.channelId))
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
                <span className="dm__avatar">
                  <Avatar user={user} size={36} presence={user.presence} />
                </span>
                <span className="dm__text">
                  <b className={isTeam(user) ? 'dev-nick' : undefined} title={user.nickname}>
                    <Nick user={user} />
                    <DevBadge user={user} compact />
                  </b>
                  <small>{dm.lastMessage && plainText(dm.lastMessage)}</small>
                </span>
                <span className="dm__meta">
                  {inCall.has(dm.id) && (
                    <span className="dm__call" title="Идёт звонок">
                      <Icon name="phone" size={13} />
                    </span>
                  )}
                  {dm.lastMessageAt && (
                    <time dateTime={dm.lastMessageAt}>{formatWhen(dm.lastMessageAt)}</time>
                  )}
                  <DmUnread channelId={dm.id} />
                </span>
              </Link>
            </li>
          )
        })}
        {loading && (
          <li className="dms__empty" role="status">
            Загрузка переписок…
          </li>
        )}
        {failed && (
          <li className="dms__empty">
            <p role="alert">Не удалось загрузить переписки.</p>
            <Button
              size="sm"
              variant="ghost"
              loading={dmsQuery.isFetching || usersQuery.isFetching}
              onClick={() => {
                void dmsQuery.refetch()
                void usersQuery.refetch()
              }}
            >
              Повторить
            </Button>
          </li>
        )}
        {!loading && !failed && visible.length === 0 && (
          <li className="dms__empty">
            {q
              ? 'Переписки не найдены. Можно изменить запрос.'
              : 'Переписок пока нет. Начать разговор можно в разделе «Друзья».'}
          </li>
        )}
      </ul>
    </GlassPanel>
  )
}

import type { Relationship } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, m as motion } from 'motion/react'
import { useState } from 'react'
import { friendQueries } from '@/entities/friend'
import { Avatar, Nick, presenceLabel, presenceOrder, userQueries } from '@/entities/user'
import { AddFriendForm, FriendActions } from '@/features/friend-actions'
import { dur, ease } from '@/shared/lib/motion'
import { Button, Emblem, GlassPanel, Icon, LogoLoader, Segmented } from '@/shared/ui'
import './FriendsPanel.css'

type Tab = 'online' | 'all' | 'requests'

const emptyText: Record<Tab, string> = {
  online: 'Сейчас нет друзей в сети.',
  all: 'Список друзей пуст. Заявку можно отправить по нику выше.',
  requests: 'Заявок нет.',
}

/** Друзья: в сети, все, заявки. Добавление по нику и действия прямо в строке. */
export function FriendsPanel() {
  const relationshipsQuery = useQuery(friendQueries.all())
  const usersQuery = useQuery(userQueries.all())
  const relationships = relationshipsQuery.data ?? []
  const users = new Map(usersQuery.data?.map((user) => [user.id, user]))
  const loading = relationshipsQuery.isPending || usersQuery.isPending
  const failed = relationshipsQuery.isError || usersQuery.isError
  const [tab, setTab] = useState<Tab>('online')

  const friends = relationships.filter((r) => r.status === 'friend')
  const online = friends.filter((r) => (users.get(r.userId)?.presence ?? 'offline') !== 'offline')
  const requests = relationships.filter((r) => r.status !== 'friend')

  const byPresence = (a: Relationship, b: Relationship) => {
    const ua = users.get(a.userId)
    const ub = users.get(b.userId)
    return (
      presenceOrder.indexOf(ua?.presence ?? 'offline') - presenceOrder.indexOf(ub?.presence ?? 'offline') ||
      (ua?.nickname ?? '').localeCompare(ub?.nickname ?? '')
    )
  }
  const source = tab === 'online' ? online : tab === 'all' ? friends : requests
  // Во вкладке заявок сначала входящие, потом исходящие
  const list = source.toSorted(tab === 'requests' ? (a, b) => a.status.localeCompare(b.status) : byPresence)

  const tabs = [
    {
      value: 'online',
      label: `В сети · ${usersQuery.data && relationshipsQuery.data ? online.length : '…'}`,
    },
    { value: 'all', label: `Все · ${relationshipsQuery.data ? friends.length : '…'}` },
    { value: 'requests', label: `Заявки · ${relationshipsQuery.data ? requests.length : '…'}` },
  ] as const

  return (
    <GlassPanel as="main" variant="dense" className="friends">
      <header className="friends__head">
        <Icon name="users" size={20} />
        <h1 className="friends__title">Друзья</h1>
        <Segmented label="Список друзей" options={tabs} value={tab} onChange={setTab} />
      </header>

      <div className="friends__body">
        <AddFriendForm />

        {loading && <LogoLoader label="Загрузка друзей" size={72} />}
        {failed && (
          <div className="friends__empty" role="alert">
            <p>Не удалось загрузить список друзей.</p>
            <Button
              size="sm"
              loading={relationshipsQuery.isFetching || usersQuery.isFetching}
              onClick={() => {
                void relationshipsQuery.refetch()
                void usersQuery.refetch()
              }}
            >
              Повторить загрузку
            </Button>
          </div>
        )}

        <ul className="friends__list">
          <AnimatePresence initial={false} mode="popLayout">
            {list.map((r) => {
              const user = users.get(r.userId)
              if (!user) return null
              const status =
                r.status === 'incoming'
                  ? 'Входящая заявка'
                  : r.status === 'outgoing'
                    ? 'Заявка отправлена'
                    : (user.activity ?? presenceLabel[user.presence])
              return (
                <motion.li
                  key={r.userId}
                  layout
                  className="friend"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
                  exit={{ opacity: 0, x: 24, transition: { duration: dur.fast } }}
                >
                  <Avatar
                    user={user}
                    size={40}
                    presence={r.status === 'friend' ? user.presence : undefined}
                  />
                  <div className="friend__text">
                    <b>
                      <Nick user={user} />
                      {user.rank && <span className="tag tag--rank">{user.rank}</span>}
                    </b>
                    <small data-presence={r.status === 'friend' ? user.presence : r.status}>{status}</small>
                  </div>
                  <FriendActions relationship={r} nickname={user.nickname} />
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>

        {!loading && !failed && list.length === 0 && (
          <div className="friends__empty">
            <Emblem size={96} className="empty-emblem" />
            <p>{emptyText[tab]}</p>
          </div>
        )}
      </div>
    </GlassPanel>
  )
}

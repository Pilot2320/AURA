import type { DirectChannel } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { dmChannelIdFor, dmKeys, dmQueries } from '@/entities/dm'
import { Avatar, presenceLabel, useUserMap } from '@/entities/user'
import { http } from '@/shared/api'
import { Icon, LogoLoader } from '@/shared/ui'
import { ChatPanel } from '@/widgets/chat-panel'
import { usePlayerCard } from '@/widgets/player-card'

/** Личная переписка: тот же чат, что в каналах, но в шапке — собеседник и его статус */
export function DmPage() {
  const { userId } = useParams({ from: '/_app/home/dm/$userId' })
  const { data: dms = [], isSuccess } = useQuery(dmQueries.all())
  const user = useUserMap().get(userId)
  const qc = useQueryClient()
  const tried = useRef('')
  const openDm = useMutation({
    mutationFn: (id: string) =>
      http<DirectChannel>('/dms', { method: 'POST', body: JSON.stringify({ userId: id }) }),
    onSuccess: (dm) => {
      qc.setQueryData<DirectChannel[]>(dmKeys.all, (old = []) =>
        old.some((d) => d.id === dm.id) ? old : [dm, ...old],
      )
    },
  })
  const { mutate } = openDm
  useEffect(() => {
    if (!isSuccess || dms.some((d) => d.userId === userId) || tried.current === userId) return
    tried.current = userId
    mutate(userId)
  }, [dms, isSuccess, mutate, userId])
  const channelId = dmChannelIdFor(userId, dms)
  const openCard = usePlayerCard((s) => s.open)

  // Переписку с этим игроком только что создали на бэке — ждём её id
  if (!channelId) {
    return (
      <main className="chat glass glass--dense" aria-busy="true">
        <LogoLoader label="Открываем переписку" size={120} className="chat__loader" />
      </main>
    )
  }

  return (
    <ChatPanel
      channelId={channelId}
      onAuthorClick={openCard}
      placeholder={`Сообщение для @${user?.nickname ?? ''}`}
      head={
        user && (
          <>
            <Avatar user={user} size={32} presence={user.presence} />
            <h1 className="chat__title">{user.nickname}</h1>
            <span className="chat__topic">{user.activity ?? presenceLabel[user.presence]}</span>
            <span className="chat__head-actions">
              <button type="button" className="icon-btn" aria-label={`Позвонить ${user.nickname}`} disabled>
                <Icon name="phone" size={17} />
              </button>
            </span>
          </>
        )
      }
    />
  )
}

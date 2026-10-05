import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { dmChannelIdFor, dmQueries } from '@/entities/dm'
import { Avatar, presenceLabel, useUserMap } from '@/entities/user'
import { Icon } from '@/shared/ui'
import { ChatPanel } from '@/widgets/chat-panel'

/** Личная переписка: тот же чат, что в каналах, но в шапке — собеседник и его статус */
export function DmPage() {
  const { userId } = useParams({ from: '/_app/home/dm/$userId' })
  const { data: dms = [] } = useQuery(dmQueries.all())
  const user = useUserMap().get(userId)
  const channelId = dmChannelIdFor(userId, dms)

  return (
    <ChatPanel
      channelId={channelId}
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

import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { streamQueries } from '@/entities/stream'
import { userQueries } from '@/entities/user'
import { GlassPanel, Icon, Soon } from '@/shared/ui'
import { ChatPanel } from '@/widgets/chat-panel'
import { usePlayerCard } from '@/widgets/player-card'
import { StreamStage } from '@/widgets/stream-stage'
import './LiveWatchPage.css'

/**
 * Эфир как на Twitch: слева видео и строка ведущего, справа чат эфира. Свой чат эфира (chatOpen — открыт всем
 * зрителям) сервер пока не создаёт (#37) — до тех пор справа плашка «скоро»
 */
export function LiveWatchPage() {
  const { streamId } = useParams({ from: '/_app/live/$streamId' })
  const { data: stream } = useQuery(streamQueries.one(streamId))
  const { data: me } = useQuery(userQueries.me())
  const openCard = usePlayerCard((s) => s.open)
  const chatId = stream?.chatOpen ? stream.chatChannelId : undefined

  return (
    <main className="lwatch" data-chat={chatId ? true : undefined}>
      <div className="lwatch__main">
        <StreamStage streamId={streamId} />
      </div>
      {chatId ? (
        <ChatPanel
          as="section"
          channelId={chatId}
          canModerate={!!me && stream?.hostId === me.id}
          onAuthorClick={(userId, anchor) => openCard(userId, anchor)}
          placeholder="Сообщение в чат эфира"
          head={
            <>
              <Icon name="chat" size={18} />
              <h2 className="chat__title">Чат эфира</h2>
            </>
          }
        />
      ) : (
        <GlassPanel as="aside" variant="dense" className="lwatch__note">
          <Icon name="chat" size={22} />
          <b>
            Чат эфира <Soon api="чат эфира, #37" />
          </b>
          <p>
            Свой чат у каждого эфира появится с обновлением сервера — писать сможет любой зритель, как на
            Twitch.
          </p>
        </GlassPanel>
      )}
    </main>
  )
}

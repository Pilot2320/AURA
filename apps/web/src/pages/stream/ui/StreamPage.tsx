import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { useMyRole } from '@/entities/guild'
import { streamQueries } from '@/entities/stream'
import { ChatPanel } from '@/widgets/chat-panel'
import { usePlayerCard } from '@/widgets/player-card'
import { StreamStage } from '@/widgets/stream-stage'
import './StreamPage.css'

/** Эфир клана: сцена с видео, а если ведущий выбрал чат — канал этого чата под ней */
export function StreamPage() {
  const { guildId, streamId } = useParams({ from: '/_app/g/$guildId/s/$streamId' })
  const { data: stream } = useQuery(streamQueries.one(streamId))
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const chat = channels.find((c) => c.id === stream?.chatChannelId)
  const openCard = usePlayerCard((s) => s.open)
  const captain = useMyRole(guildId) === 'captain'

  return (
    <main className="stream-page" data-chat={!!chat || undefined}>
      <StreamStage guildId={guildId} streamId={streamId} />
      {chat && (
        <ChatPanel
          as="section"
          channelId={chat.id}
          canModerate={captain}
          onAuthorClick={(userId, anchor) => openCard(userId, anchor, guildId)}
          placeholder={`Сообщение в чат эфира #${chat.name}`}
          head={
            <>
              <span className="chat__hash">#</span>
              <h2 className="chat__title">{chat.name}</h2>
              <span className="chat__topic">чат эфира</span>
            </>
          }
        />
      )}
    </main>
  )
}

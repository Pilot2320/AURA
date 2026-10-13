import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { guildQueries, useMyRole } from '@/entities/guild'
import { streamQueries } from '@/entities/stream'
import { userQueries } from '@/entities/user'
import { GlassPanel, Icon } from '@/shared/ui'
import { ChatPanel } from '@/widgets/chat-panel'
import { usePlayerCard } from '@/widgets/player-card'
import { StreamStage } from '@/widgets/stream-stage'
import './LiveWatchPage.css'

/** Справа вместо чата, когда писать нельзя: объясняем почему */
function ChatNote({ title, text }: { title: string; text: string }) {
  return (
    <GlassPanel as="aside" variant="dense" className="lwatch__note">
      <Icon name="chat" size={22} />
      <b>{title}</b>
      <p>{text}</p>
    </GlassPanel>
  )
}

/**
 * Эфир как на Twitch: слева видео и строка ведущего, справа чат эфира. Свой чат эфира (chatOpen) открыт всем
 * зрителям; старые эфиры из клана используют канал клана — он виден только участникам этого клана
 */
export function LiveWatchPage() {
  const { streamId } = useParams({ from: '/_app/live/$streamId' })
  const { data: stream } = useQuery(streamQueries.one(streamId))
  const { data: me } = useQuery(userQueries.me())
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const guildId = stream?.guildId ?? ''
  const member = !!guildId && guilds.some((g) => g.id === guildId)
  const { data: channels = [] } = useQuery({ ...channelQueries.byGuild(guildId), enabled: member })
  const clanChat = channels.find((c) => c.id === stream?.chatChannelId)
  const captain = useMyRole(guildId) === 'captain'
  const openCard = usePlayerCard((s) => s.open)
  const isHost = !!me && stream?.hostId === me.id
  const chatId = stream?.chatChannelId && (stream.chatOpen || clanChat) ? stream.chatChannelId : undefined

  return (
    <main className="lwatch" data-chat={chatId ? true : undefined}>
      <div className="lwatch__main">
        <StreamStage streamId={streamId} />
      </div>
      {chatId ? (
        <ChatPanel
          as="section"
          channelId={chatId}
          canModerate={isHost || captain}
          onAuthorClick={(userId, anchor) => openCard(userId, anchor, member ? guildId : undefined)}
          placeholder="Сообщение в чат эфира"
          head={
            <>
              <Icon name="chat" size={18} />
              <h2 className="chat__title">Чат эфира</h2>
              {clanChat && <span className="chat__topic">#{clanChat.name} · канал клана</span>}
            </>
          }
        />
      ) : stream?.chatChannelId ? (
        <ChatNote
          title="Чат — для клана"
          text="Ведущий сделал чатом эфира канал своего клана: писать в нём могут только участники. Смотреть эфир можно всем."
        />
      ) : (
        <ChatNote
          title="Чат эфира скоро"
          text="Свой чат у каждого эфира появится с обновлением сервера — писать сможет любой зритель, как на Twitch."
        />
      )}
    </main>
  )
}

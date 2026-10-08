import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { useMyRole } from '@/entities/guild'
import { ChatPanel } from '@/widgets/chat-panel'
import { usePlayerCard } from '@/widgets/player-card'

export function ChannelPage() {
  const { guildId, channelId } = useParams({ from: '/_app/g/$guildId/c/$channelId' })
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const channel = channels.find((c) => c.id === channelId)
  const openCard = usePlayerCard((s) => s.open)
  const captain = useMyRole(guildId) === 'captain'
  return (
    <ChatPanel
      channelId={channelId}
      canModerate={captain}
      onAuthorClick={(userId, anchor) => openCard(userId, anchor, guildId)}
      placeholder={`Сообщение в #${channel?.name ?? ''}`}
      head={
        <>
          <span className="chat__hash">#</span>
          <h1 className="chat__title">{channel?.name}</h1>
          {channel?.topic && <span className="chat__topic">{channel.topic}</span>}
        </>
      }
    />
  )
}

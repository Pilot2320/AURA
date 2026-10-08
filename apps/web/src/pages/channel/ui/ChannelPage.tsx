import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { ChatPanel } from '@/widgets/chat-panel'

export function ChannelPage() {
  const { guildId, channelId } = useParams({ from: '/_app/g/$guildId/c/$channelId' })
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const channel = channels.find((c) => c.id === channelId)
  return (
    <ChatPanel
      channelId={channelId}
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

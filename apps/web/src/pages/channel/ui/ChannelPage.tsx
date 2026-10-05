import { useParams } from '@tanstack/react-router'
import { ChatPanel } from '@/widgets/chat-panel'

export function ChannelPage() {
  const { guildId, channelId } = useParams({ from: '/_app/g/$guildId/c/$channelId' })
  return <ChatPanel guildId={guildId} channelId={channelId} />
}

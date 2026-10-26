import { useQuery } from '@tanstack/react-query'
import { useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { guildQueries, useMyRole } from '@/entities/guild'
import { ChatPanel } from '@/widgets/chat-panel'
import { MiniAppsButton } from '@/widgets/mini-apps'
import { usePlayerCard } from '@/widgets/player-card'

export function ChannelPage() {
  const { guildId, channelId } = useParams({ from: '/_app/g/$guildId/c/$channelId' })
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const channel = channels.find((c) => c.id === channelId)
  const openCard = usePlayerCard((s) => s.open)
  const captain = useMyRole(guildId) === 'captain'
  // Ники в клане (свой задают в «Моих настройках» клана) — подписи авторов в его каналах
  const { data: members = [] } = useQuery(guildQueries.members(guildId))
  const displayNames = new Map(
    members.flatMap((m) => (m.guildNickname ? [[m.id, m.guildNickname] as const] : [])),
  )
  return (
    <ChatPanel
      channelId={channelId}
      canModerate={captain}
      displayNames={displayNames}
      onAuthorClick={(userId, anchor) => openCard(userId, anchor, guildId)}
      placeholder={`Сообщение в #${channel?.name ?? ''}`}
      head={
        <>
          <span className="chat__hash">#</span>
          <h1 className="chat__title">{channel?.name}</h1>
          {channel?.topic && <span className="chat__topic">{channel.topic}</span>}
          <span className="chat__head-actions">
            <MiniAppsButton chatId={channelId} />
          </span>
        </>
      }
    />
  )
}

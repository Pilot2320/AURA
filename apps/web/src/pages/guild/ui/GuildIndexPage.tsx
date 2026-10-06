import { useQuery } from '@tanstack/react-query'
import { Navigate, useParams } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { LogoLoader } from '@/shared/ui'

/** Сервер открыт без канала: как только каналы загрузились — переходим в первый */
export function GuildIndexPage() {
  const { guildId } = useParams({ from: '/_app/g/$guildId/' })
  const { data: channels } = useQuery(channelQueries.byGuild(guildId))
  const first = channels?.find((c) => c.kind === 'text')
  if (!first) {
    return (
      <main className="chat glass glass--dense" aria-busy="true">
        <LogoLoader label="Открываем сервер" size={120} className="chat__loader" />
      </main>
    )
  }
  return <Navigate to="/g/$guildId/c/$channelId" params={{ guildId, channelId: first.id }} replace />
}

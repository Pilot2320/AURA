import { Outlet, useParams } from '@tanstack/react-router'
import { useLayoutEffect } from 'react'
import { realtime } from '@/shared/api'
import { LiveTiles } from '@/widgets/live-tiles'
import { ServerRail } from '@/widgets/server-rail'
import { TopBar } from '@/widgets/top-bar'
import { VoiceHud } from '@/widgets/voice-hud'
import './GuildLayout.css'

/**
 * Каркас сервера: колонка серверов, верхняя панель, контент (Outlet), плитки и HUD голоса.
 * Сам контент (чат, будущие страницы турнира или профиля) подставляется роутером.
 */
export function GuildLayout() {
  const { guildId, channelId = '' } = useParams({ strict: false }) as { guildId: string; channelId?: string }
  useLayoutEffect(() => {
    if (guildId) realtime.join(`guild:${guildId}`)
  }, [guildId])
  return (
    <div className="shell">
      <ServerRail activeGuildId={guildId} />
      <TopBar guildId={guildId} channelId={channelId} />
      <Outlet />
      {/* key: при смене сервера плитки пересобираются и въезжают каскадом заново */}
      <LiveTiles key={guildId} guildId={guildId} />
      <VoiceHud />
    </div>
  )
}

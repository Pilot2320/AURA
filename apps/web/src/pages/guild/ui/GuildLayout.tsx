import { Outlet, useParams } from '@tanstack/react-router'
import { BackgroundScene } from '@/widgets/background-scene'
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
  return (
    <>
      <BackgroundScene />
      <div className="shell">
        <ServerRail activeGuildId={guildId} />
        <TopBar guildId={guildId} channelId={channelId} />
        <Outlet />
        <LiveTiles guildId={guildId} />
        <VoiceHud />
      </div>
    </>
  )
}

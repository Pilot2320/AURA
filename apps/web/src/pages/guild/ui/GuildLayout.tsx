import { Outlet, useParams } from '@tanstack/react-router'
import { useDrawers, useEdgeSwipe } from '@/shared/lib/drawer'
import { Drawer } from '@/shared/ui'
import { ChannelNav } from '@/widgets/channel-nav'
import { LiveTiles } from '@/widgets/live-tiles'
import { ServerRail } from '@/widgets/server-rail'
import { TopBar } from '@/widgets/top-bar'
import { VoiceHud } from '@/widgets/voice-hud'
import './GuildLayout.css'

/**
 * Каркас сервера: колонка серверов, верхняя панель, контент (Outlet), плитки и HUD голоса.
 * Сам контент (чат, будущие страницы турнира или профиля) подставляется роутером.
 * На телефоне колонка серверов с каналами и плитки уезжают в шторки слева и справа.
 */
export function GuildLayout() {
  const { guildId, channelId = '' } = useParams({ strict: false }) as { guildId: string; channelId?: string }
  const { open, show, close } = useDrawers()
  const swipe = useEdgeSwipe({ left: () => show('left'), right: () => show('right') })

  return (
    <div className="shell" {...swipe}>
      <ServerRail activeGuildId={guildId} />
      <TopBar guildId={guildId} channelId={channelId} />
      <Outlet />
      {/* key: при смене сервера плитки пересобираются и въезжают каскадом заново */}
      <LiveTiles key={guildId} guildId={guildId} />
      <VoiceHud />

      <Drawer
        side="left"
        open={open === 'left'}
        onClose={close}
        label="Серверы и каналы"
        className="nav-drawer"
      >
        <ServerRail activeGuildId={guildId} />
        <ChannelNav guildId={guildId} channelId={channelId} />
      </Drawer>
      <Drawer side="right" open={open === 'right'} onClose={close} label="Клан" className="tiles-drawer">
        <LiveTiles guildId={guildId} />
      </Drawer>
    </div>
  )
}

import { Outlet } from '@tanstack/react-router'
import { useDrawers, useEdgeSwipe } from '@/shared/lib/drawer'
import { Drawer, GlassPanel } from '@/shared/ui'
import { LiveSidebar } from '@/widgets/live-sidebar'
import { ServerRail } from '@/widgets/server-rail'
import { DrawerToggle, TopBarActions } from '@/widgets/top-bar'
import { VoiceHud } from '@/widgets/voice-hud'
import './LiveLayout.css'

/**
 * Раздел «Эфиры» — отдельная площадка, как Twitch: эфиры не принадлежат клану, у каждого свой канал.
 * Колонка серверов, слева «Отслеживаемые», в центре — каталог, эфир или канал. HUD голоса остаётся.
 * На телефоне левая колонка уезжает в шторку.
 */
export function LiveLayout() {
  const { open, show, close } = useDrawers()
  const swipe = useEdgeSwipe({ left: () => show('left') })

  return (
    <div className="livehub" {...swipe}>
      <ServerRail activeGuildId="live" />
      <GlassPanel as="header" corners className="topbar livehub__bar">
        <DrawerToggle side="left" />
        <span className="topbar__clan">Эфиры</span>
        <span className="topbar__meta">трансляции игроков AURA</span>
        <TopBarActions />
      </GlassPanel>
      <LiveSidebar />
      <Outlet />
      <VoiceHud />

      <Drawer
        side="left"
        open={open === 'left'}
        onClose={close}
        label="Серверы и каналы"
        className="nav-drawer"
      >
        <ServerRail activeGuildId="live" />
        <LiveSidebar />
      </Drawer>
    </div>
  )
}

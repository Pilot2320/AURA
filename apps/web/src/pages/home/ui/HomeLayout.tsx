import { Outlet } from '@tanstack/react-router'
import { useDrawers, useEdgeSwipe } from '@/shared/lib/drawer'
import { Drawer, GlassPanel } from '@/shared/ui'
import { DmList } from '@/widgets/dm-list'
import { NowPlaying } from '@/widgets/now-playing'
import { ServerRail } from '@/widgets/server-rail'
import { DrawerToggle, TopBarActions } from '@/widgets/top-bar'
import { VoiceHud } from '@/widgets/voice-hud'
import './HomeLayout.css'

/**
 * Главная (вне серверов): колонка серверов, личные переписки, контент (друзья или переписка),
 * справа — кто из друзей играет. HUD голоса остаётся, если вы в лобби.
 * На телефоне серверы с личками и «Сейчас играют» уезжают в шторки.
 */
export function HomeLayout() {
  const { open, show, close } = useDrawers()
  const swipe = useEdgeSwipe({ left: () => show('left'), right: () => show('right') })

  return (
    <div className="home" {...swipe}>
      <ServerRail activeGuildId="home" />
      <GlassPanel as="header" corners className="topbar home__bar">
        <DrawerToggle side="left" />
        <span className="topbar__clan">Главная</span>
        <span className="topbar__meta">друзья и личные сообщения</span>
        <DrawerToggle side="right" />
        <TopBarActions />
      </GlassPanel>
      <DmList />
      <Outlet />
      <NowPlaying />
      <VoiceHud />

      <Drawer
        side="left"
        open={open === 'left'}
        onClose={close}
        label="Серверы и личные сообщения"
        className="nav-drawer"
      >
        <ServerRail activeGuildId="home" />
        <DmList />
      </Drawer>
      <Drawer
        side="right"
        open={open === 'right'}
        onClose={close}
        label="Сейчас играют"
        className="tiles-drawer"
      >
        <NowPlaying />
      </Drawer>
    </div>
  )
}

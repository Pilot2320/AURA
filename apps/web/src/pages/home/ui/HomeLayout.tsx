import { Outlet } from '@tanstack/react-router'
import { GlassPanel } from '@/shared/ui'
import { BackgroundScene } from '@/widgets/background-scene'
import { DmList } from '@/widgets/dm-list'
import { NowPlaying } from '@/widgets/now-playing'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import { VoiceHud } from '@/widgets/voice-hud'
import './HomeLayout.css'

/**
 * Главная (вне серверов): колонка серверов, личные переписки, контент (друзья или переписка),
 * справа — кто из друзей играет. HUD голоса остаётся, если вы в лобби.
 */
export function HomeLayout() {
  return (
    <>
      <BackgroundScene />
      <div className="home">
        <ServerRail activeGuildId="home" />
        <GlassPanel as="header" corners className="topbar home__bar">
          <span className="topbar__clan">Главная</span>
          <span className="topbar__meta">друзья и личные сообщения</span>
          <TopBarActions />
        </GlassPanel>
        <DmList />
        <Outlet />
        <NowPlaying />
        <VoiceHud />
      </div>
    </>
  )
}

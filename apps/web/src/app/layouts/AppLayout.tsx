import { useQuery } from '@tanstack/react-query'
import { Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect } from 'react'
import { guildQueries } from '@/entities/guild'
import { useAppearance } from '@/features/appearance-settings'
import { DesktopAppPrompt } from '@/features/desktop-download'
import { EconomyRecovery } from '@/features/economy'
import { PetCompanion } from '@/features/pet'
import { ShopRevealHost } from '@/features/shop'
import { AfkWarning, IncomingCallCard } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { useDrawers } from '@/shared/lib/drawer'
import { BackgroundScene, homeScene, sceneFor, useScenePreview } from '@/widgets/background-scene'
import { CommandPalette } from '@/widgets/command-palette'
import { ConnectionStatus } from '@/widgets/connection-status'
import { DmList } from '@/widgets/dm-list'
import { MobileTabs } from '@/widgets/mobile-tabs'
import { PlayerCardHost } from '@/widgets/player-card'
import { SettingsHost } from '@/widgets/settings-sheet'
import { EquipmentEffectsSync } from '../providers/EquipmentEffectsSync'
import { NotificationSync } from '../providers/NotificationSync'
import { RealtimeSync } from '../providers/RealtimeSync'
import { UnreadSync } from '../providers/UnreadSync'
import { VoiceSync } from '../providers/VoiceSync'

/**
 * Общий каркас приложения после входа. Фон живёт здесь, а не в страницах: он не пересоздаётся
 * при переходах, и при смене сервера фигуры перетекают в его сцену (Guild.scene).
 * Если страница включила предпросмотр сцены (создание клана, настройки клана), показываем его.
 */
export function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const preview = useScenePreview((s) => s.scene)
  const setPreview = useScenePreview((s) => s.set)
  const closeDrawers = useDrawers((s) => s.close)
  const homePick = useAppearance((s) => s.homeScene)
  const mic = useMicConstraints()

  // Перешли по ссылке из шторки (канал, сервер, личка) — шторка закрывается сама
  useEffect(() => {
    if (pathname) closeDrawers()
  }, [pathname, closeDrawers])

  const guildId = /^\/g\/([^/]+)/.exec(pathname)?.[1]
  const guild = guilds.find((g) => g.id === guildId)
  // Главная — фирменная индиго или сцена, выбранная игроком в «Внешнем виде»
  const home = homePick ? sceneFor(homePick) : homeScene
  const scene = preview ? sceneFor(preview) : guildId ? sceneFor(guild?.scene) : home

  return (
    <>
      {/* Сокет, уведомления, непрочитанное, голос — только после входа (раньше жили в корне и ехали гостю) */}
      <RealtimeSync />
      <EconomyRecovery />
      <EquipmentEffectsSync />
      <ShopRevealHost />
      <PetCompanion />
      <NotificationSync />
      <UnreadSync />
      <VoiceSync />
      <BackgroundScene scene={scene} drift={false} />
      <Outlet />
      {/* Телефон: разделы внизу (на компьютере их роль играет колонка серверов) */}
      <MobileTabs dmList={<DmList />} />
      {/* Настройки профиля и клана поверх страницы; выбор сцены клана сразу перетекает в фон */}
      <SettingsHost onScenePreview={setPreview} />
      <PlayerCardHost />
      <ConnectionStatus />
      <DesktopAppPrompt />
      <CommandPalette />
      <IncomingCallCard mic={mic} />
      {/* 5 минут без активности в голосе — предупреждение за 10 с и выход */}
      <AfkWarning />
    </>
  )
}

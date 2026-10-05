import { Outlet, useRouterState } from '@tanstack/react-router'
import { BackgroundScene, homeScene, sceneForGuild } from '@/widgets/background-scene'

/**
 * Общий каркас приложения после входа. Фон живёт здесь, а не в страницах: он не пересоздаётся
 * при переходах, и при смене сервера фигуры перетекают в его сцену.
 */
export function AppLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const guildId = /^\/g\/([^/]+)/.exec(pathname)?.[1]
  return (
    <>
      <BackgroundScene scene={guildId ? sceneForGuild(guildId) : homeScene} />
      <Outlet />
    </>
  )
}

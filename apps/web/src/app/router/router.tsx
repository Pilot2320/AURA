import { useQuery } from '@tanstack/react-query'
import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { guildQueries } from '@/entities/guild'
import { bootstrapSession, useSession } from '@/entities/session'
import { AuthPage } from '@/pages/auth'
import { ChannelPage } from '@/pages/channel'
import { GuildLayout } from '@/pages/guild'
import { DmPage, HomeLayout } from '@/pages/home'
import { KitPage } from '@/pages/kit'
import { env } from '@/shared/config'
import { FriendsPanel } from '@/widgets/friends-panel'
import { AppLayout } from '../layouts/AppLayout'

/**
 * Дерево маршрутов. Новая страница = новый route + компонент из pages/.
 * Пример на будущее: /g/$guildId/tournaments/$id, /settings, /dm/$userId.
 *
 * root ── _auth (каркас AuthPage) ── /login, /register   — только для гостей
 *      └─ _app (нужен вход) ──────── /, /home (друзья), /home/dm/$userId, /g/$guildId/c/$channelId
 */
const rootRoute = createRootRoute({
  component: Outlet,
  // Сессия восстанавливается один раз до первого перехода (refresh-cookie или флаг на моках)
  beforeLoad: () => bootstrapSession(),
})

/** Витрина UI-кита: доступна без входа, для разработки и выбора стилей */
const kitRoute = createRoute({ getParentRoute: () => rootRoute, path: '/kit', component: KitPage })

const isAuthenticated = () => useSession.getState().status === 'authenticated'

const authLayout = createRoute({
  getParentRoute: () => rootRoute,
  id: '_auth',
  component: AuthPage,
  validateSearch: (search: Record<string, unknown>): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  beforeLoad: () => {
    if (isAuthenticated()) throw redirect({ to: '/' })
  },
})

const loginRoute = createRoute({ getParentRoute: () => authLayout, path: '/login' })
const registerRoute = createRoute({ getParentRoute: () => authLayout, path: '/register' })

const appLayout = createRoute({
  getParentRoute: () => rootRoute,
  id: '_app',
  component: AppLayout,
  beforeLoad: ({ location }) => {
    if (!isAuthenticated()) throw redirect({ to: '/login', search: { redirect: location.href } })
  },
})

/** Первый сервер и его общий канал. Если серверов нет — главная с личными переписками. */
function OpenGuild() {
  const { data: guilds, isSuccess } = useQuery(guildQueries.list())
  const navigate = useNavigate()
  useEffect(() => {
    if (!isSuccess || !guilds) return
    const guild = guilds.find((g) => g.defaultChannelId) ?? guilds[0]
    if (guild?.defaultChannelId) {
      void navigate({
        to: '/g/$guildId/c/$channelId',
        params: { guildId: guild.id, channelId: guild.defaultChannelId },
        replace: true,
      })
    } else {
      void navigate({ to: '/home', replace: true })
    }
  }, [guilds, isSuccess, navigate])
  return null
}

const indexRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/',
  beforeLoad: () => {
    if (env.mocks('core')) {
      throw redirect({ to: '/g/$guildId/c/$channelId', params: { guildId: 'night-raid', channelId: 'lfg' } })
    }
  },
  component: OpenGuild,
})

const homeRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/home',
  component: HomeLayout,
})

const friendsRoute = createRoute({
  getParentRoute: () => homeRoute,
  path: '/',
  component: FriendsPanel,
})

const dmRoute = createRoute({
  getParentRoute: () => homeRoute,
  path: '/dm/$userId',
  component: DmPage,
})

const guildRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/g/$guildId',
  component: GuildLayout,
})

const channelRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/c/$channelId',
  component: ChannelPage,
})

const routeTree = rootRoute.addChildren([
  kitRoute,
  authLayout.addChildren([loginRoute, registerRoute]),
  appLayout.addChildren([
    indexRoute,
    homeRoute.addChildren([friendsRoute, dmRoute]),
    guildRoute.addChildren([channelRoute]),
  ]),
])

export const router = createRouter({ routeTree, defaultPreload: 'intent' })

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

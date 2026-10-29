import { useQuery } from '@tanstack/react-query'
import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
  useNavigate,
} from '@tanstack/react-router'
import { useEffect } from 'react'
import { guildQueries } from '@/entities/guild'
import { bootstrapSession, useSession } from '@/entities/session'
import { ChannelPage } from '@/pages/channel'
import { GuildIndexPage, GuildLayout } from '@/pages/guild'
import { DmPage, HomeLayout } from '@/pages/home'
import { parseSettingsSearch } from '@/shared/lib/settings'
import { LogoLoader } from '@/shared/ui'
import { FriendsPanel } from '@/widgets/friends-panel'
import { AppLayout } from '../layouts/AppLayout'

/**
 * Дерево маршрутов. Новая страница = новый route + компонент из pages/.
 * Пример на будущее: /g/$guildId/tournaments/$id, /settings, /dm/$userId.
 *
 * root ── /kit, /invite/$code, /auth/callback — без входа
 *      ├─ _auth (каркас AuthPage) ── /login, /register   — только для гостей
 *      └─ _app (нужен вход) ──────── /, /home (друзья), /home/dm/$userId, /new, /g/$guildId, /g/$guildId/c/$channelId, /g/$guildId/v/$channelId
 *
 * Настройки — не страница, а панель поверх любой страницы _app: ?settings=<раздел> (профиль и приложение)
 * и ?clan=<раздел> (клан из /g/$guildId). Разделы — shared/lib/settings, панель — widgets/settings-sheet.
 */
/**
 * Редкие разделы грузятся отдельными файлами при первом переходе (или при наведении на ссылку — defaultPreload):
 * телефону не нужно разбирать код витрины, эфиров и турниров, чтобы открыть чат. Клан, лички и чат — в основном файле
 */
const AuthPage = lazyRouteComponent(() => import('@/pages/auth'), 'AuthPage')
const AuthCallbackPage = lazyRouteComponent(() => import('@/pages/auth-callback'), 'AuthCallbackPage')
const InvitePage = lazyRouteComponent(() => import('@/pages/invite'), 'InvitePage')
const KitPage = lazyRouteComponent(() => import('@/pages/kit'), 'KitPage')
const live = () => import('@/pages/live')
const LiveLayout = lazyRouteComponent(live, 'LiveLayout')
const LiveBrowsePage = lazyRouteComponent(live, 'LiveBrowsePage')
const LiveNewPage = lazyRouteComponent(live, 'LiveNewPage')
const LiveWatchPage = lazyRouteComponent(live, 'LiveWatchPage')
const LiveChannelPage = lazyRouteComponent(live, 'LiveChannelPage')
const NewGuildPage = lazyRouteComponent(() => import('@/pages/new-guild'), 'NewGuildPage')
const NewTournamentPage = lazyRouteComponent(() => import('@/pages/tournament'), 'NewTournamentPage')
const VoicePage = lazyRouteComponent(() => import('@/pages/voice-channel'), 'VoicePage')
const ProfilePage = lazyRouteComponent(() => import('@/pages/profile'), 'ProfilePage')

const rootRoute = createRootRoute({
  component: Outlet,
  // Сессия восстанавливается один раз до первого перехода (по refresh-cookie)
  beforeLoad: () => bootstrapSession(),
})

/** Витрина UI-кита: доступна без входа, для разработки и выбора стилей */
const kitRoute = createRoute({ getParentRoute: () => rootRoute, path: '/kit', component: KitPage })

/** Приглашение: открывается и гостям — они видят клан и идут во вход с возвратом сюда */
const inviteRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/invite/$code',
  component: InvitePage,
})

/** Возврат после входа через Steam или Google (auth делает сюда редирект) */
const authCallbackRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/auth/callback',
  component: AuthCallbackPage,
  validateSearch: (s: Record<string, unknown>) => ({
    status: typeof s.status === 'string' ? s.status : undefined,
    provider: typeof s.provider === 'string' ? s.provider : undefined,
    code: typeof s.code === 'string' ? s.code : undefined,
    redirect: typeof s.redirect === 'string' ? s.redirect : undefined,
    new: s.new === '1' || s.new === 1 || s.new === true,
  }),
})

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
  validateSearch: parseSettingsSearch,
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
  // ?call=1 — открыть переписку и сразу позвонить (кнопка звонка в списке друзей)
  validateSearch: (s: Record<string, unknown>): { call?: boolean } =>
    s.call === true || s.call === 'true' || s.call === 1 || s.call === '1' ? { call: true } : {},
  component: DmPage,
})

const newGuildRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/new',
  component: NewGuildPage,
})

const guildRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/g/$guildId',
  component: GuildLayout,
})

/** /g/$guildId без канала — открываем первый канал сервера */
const guildIndexRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/',
  component: GuildIndexPage,
})

const channelRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/c/$channelId',
  component: ChannelPage,
})

const voiceRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/v/$channelId',
  component: VoicePage,
})

/** Старые адреса эфиров клана (до раздела «Эфиры») — ведут туда же, ссылки в чатах не ломаются */
const goLiveRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/s/new',
  beforeLoad: () => {
    throw redirect({ to: '/live/new', replace: true })
  },
})

const streamRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/s/$streamId',
  beforeLoad: ({ params }) => {
    throw redirect({ to: '/live/$streamId', params: { streamId: params.streamId }, replace: true })
  },
})

/** Раздел «Эфиры» — как Twitch: каталог, эфир, канал ведущего; эфиры не принадлежат клану */
const liveRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/live',
  component: LiveLayout,
})

const liveBrowseRoute = createRoute({
  getParentRoute: () => liveRoute,
  path: '/',
  validateSearch: (s: Record<string, unknown>): { category?: string } =>
    typeof s.category === 'string' && s.category ? { category: s.category } : {},
  component: LiveBrowsePage,
})

const liveNewRoute = createRoute({
  getParentRoute: () => liveRoute,
  path: '/new',
  component: LiveNewPage,
})

const liveWatchRoute = createRoute({
  getParentRoute: () => liveRoute,
  path: '/$streamId',
  component: LiveWatchPage,
})

const liveChannelRoute = createRoute({
  getParentRoute: () => liveRoute,
  path: '/u/$userId',
  component: LiveChannelPage,
})

/** Страница профиля игрока, как в Steam: оформление, статус, витрина */
const profileRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/u/$userId',
  component: ProfilePage,
})

const newTournamentRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/t/new',
  component: NewTournamentPage,
})

const routeTree = rootRoute.addChildren([
  kitRoute,
  inviteRoute,
  authCallbackRoute,
  authLayout.addChildren([loginRoute, registerRoute]),
  appLayout.addChildren([
    indexRoute,
    homeRoute.addChildren([friendsRoute, dmRoute]),
    newGuildRoute,
    profileRoute,
    liveRoute.addChildren([liveBrowseRoute, liveNewRoute, liveWatchRoute, liveChannelRoute]),
    guildRoute.addChildren([
      guildIndexRoute,
      channelRoute,
      voiceRoute,
      goLiveRoute,
      streamRoute,
      newTournamentRoute,
    ]),
  ]),
])

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  // Долгий переход (данные маршрута грузятся) — загрузчик с логотипом; короткие не мигают
  defaultPendingComponent: () => <LogoLoader fullscreen />,
  defaultPendingMs: 250,
  defaultPendingMinMs: 500,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

import {
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  Outlet,
  redirect,
  type SearchSchemaInput,
} from '@tanstack/react-router'
import { bootstrapSession, useSession } from '@/entities/session'
import { parseShopSearch } from '@/pages/shop/model/search'
import { parseSettingsSearch } from '@/shared/lib/settings'
import { LogoLoader } from '@/shared/ui'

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
/**
 * Всё, что после входа (каркас, клан, каналы, лички, друзья), — отдельными файлами: гость на странице входа
 * не скачивает код приложения. Файлы загружаются, когда игрок вошёл и открыл раздел
 */
const AppLayout = lazyRouteComponent(() => import('../layouts/AppLayout'), 'AppLayout')
const OpenGuild = lazyRouteComponent(() => import('../layouts/OpenGuild'), 'OpenGuild')
const home = () => import('@/pages/home')
const HomeLayout = lazyRouteComponent(home, 'HomeLayout')
const DmPage = lazyRouteComponent(home, 'DmPage')
const FriendsPanel = lazyRouteComponent(() => import('@/widgets/friends-panel'), 'FriendsPanel')
const guild = () => import('@/pages/guild')
const GuildLayout = lazyRouteComponent(guild, 'GuildLayout')
const GuildIndexPage = lazyRouteComponent(guild, 'GuildIndexPage')
const ChannelPage = lazyRouteComponent(() => import('@/pages/channel'), 'ChannelPage')
const AuthPage = lazyRouteComponent(() => import('@/pages/auth'), 'AuthPage')
const LegalPage = lazyRouteComponent(() => import('@/pages/legal'), 'LegalPage')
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
const ShopPage = lazyRouteComponent(() => import('@/pages/shop'), 'ShopPage')
const ShopAdminPage = lazyRouteComponent(() => import('@/pages/shop-admin'), 'ShopAdminPage')
const PetEditorPage = lazyRouteComponent(() => import('@/pages/pet-editor'), 'PetEditorPage')
const PetCollectionPage = lazyRouteComponent(() => import('@/pages/pet-collection'), 'PetCollectionPage')
const DesignCollectionPage = lazyRouteComponent(
  () => import('@/pages/design-collection'),
  'DesignCollectionPage',
)

const rootRoute = createRootRoute({
  component: Outlet,
  // Сессия восстанавливается один раз до первого перехода (по refresh-cookie)
  beforeLoad: ({ location }) => (location.pathname.startsWith('/legal/') ? undefined : bootstrapSession()),
})

const legalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/legal/$documentId',
  component: LegalPage,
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

const shopRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/shop',
  validateSearch: (s: SearchSchemaInput & Record<string, unknown>) => parseShopSearch(s),
  component: ShopPage,
})

const newTournamentRoute = createRoute({
  getParentRoute: () => guildRoute,
  path: '/t/new',
  component: NewTournamentPage,
})

const shopAdminRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/shop/manage',
  component: ShopAdminPage,
})

const petEditorRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/shop/pets/editor',
  component: PetEditorPage,
})
const petCollectionRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/shop/collection',
  component: PetCollectionPage,
})
const designCollectionRoute = createRoute({
  getParentRoute: () => appLayout,
  path: '/shop/appearance',
  component: DesignCollectionPage,
})

const routeTree = rootRoute.addChildren([
  legalRoute,
  kitRoute,
  inviteRoute,
  authCallbackRoute,
  authLayout.addChildren([loginRoute, registerRoute]),
  appLayout.addChildren([
    indexRoute,
    homeRoute.addChildren([friendsRoute, dmRoute]),
    newGuildRoute,
    profileRoute,
    shopRoute,
    shopAdminRoute,
    petEditorRoute,
    petCollectionRoute,
    designCollectionRoute,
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

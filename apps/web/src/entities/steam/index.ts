import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { ApiError, http } from '@/shared/api'

export interface SteamProfile {
  steamId: string
  ownershipVerified: false
  shared: boolean
  personaName: string
  visibility: 'public' | 'private'
  gameDetailsAvailable: boolean
  currentGame: { appId: string; name: string | null } | null
  gameCount: number | null
  totalPlaytimeMinutes: number | null
  games: { appId: number; name: string | null; playtimeMinutes: number; recentMinutes: number }[]
  fetchedAt: string
  stale: boolean
  nextOffset: number | null
}
export const steamKeys = { profile: (viewer: string, user: string) => ['steam', viewer, user] as const }
const minutes = (v: unknown) => Number.isSafeInteger(v) && Number(v) >= 0
export function validSteam(v: SteamProfile, offset = 0) {
  if (
    !v ||
    !/^\d{17}$/.test(v.steamId) ||
    v.ownershipVerified !== false ||
    typeof v.shared !== 'boolean' ||
    typeof v.personaName !== 'string' ||
    !['public', 'private'].includes(v.visibility) ||
    typeof v.gameDetailsAvailable !== 'boolean' ||
    typeof v.stale !== 'boolean' ||
    !Number.isFinite(Date.parse(v.fetchedAt)) ||
    (v.totalPlaytimeMinutes !== null && !minutes(v.totalPlaytimeMinutes)) ||
    (v.gameCount !== null && !minutes(v.gameCount)) ||
    (v.nextOffset !== null && (!Number.isSafeInteger(v.nextOffset) || v.nextOffset <= offset)) ||
    (v.currentGame !== null &&
      (!/^\d+$/.test(String(v.currentGame?.appId)) ||
        (v.currentGame.name !== null && typeof v.currentGame.name !== 'string'))) ||
    !Array.isArray(v.games) ||
    v.games.length > 100 ||
    v.games.some(
      (g) =>
        !g ||
        !Number.isSafeInteger(g.appId) ||
        g.appId <= 0 ||
        !minutes(g.playtimeMinutes) ||
        !minutes(g.recentMinutes) ||
        (g.name !== null && typeof g.name !== 'string'),
    )
  )
    throw new Error('Не удалось загрузить данные Steam. Доступна повторная загрузка.')
  return v
}
export const steamQueries = {
  link: (uid: string) =>
    queryOptions({
      queryKey: ['steam', uid, 'link'],
      enabled: !!uid,
      retry: false,
      staleTime: 0,
      queryFn: async () => {
        try {
          const value = await http<{ steamId: string; shared: boolean; ownershipVerified: false }>(
            '/users/me/steam/link',
          )
          if (
            !value ||
            !/^\d{17}$/.test(value.steamId) ||
            typeof value.shared !== 'boolean' ||
            value.ownershipVerified !== false
          )
            throw new Error('Не удалось прочитать сохранённую ссылку Steam.')
          return value
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) return null
          throw error
        }
      },
    }),
  profile: (viewer: string, user: string) =>
    infiniteQueryOptions({
      queryKey: steamKeys.profile(viewer, user),
      enabled: !!viewer && !!user,
      initialPageParam: 0,
      queryFn: async ({ pageParam }) => {
        try {
          return validSteam(
            await http<SteamProfile>(`/users/${encodeURIComponent(user)}/steam?offset=${pageParam}`),
            pageParam,
          )
        } catch (e) {
          if (e instanceof ApiError && e.status === 404) return null
          throw e
        }
      },
      getNextPageParam: (page, pages) =>
        page && page.steamId === pages[0]?.steamId ? (page.nextOffset ?? undefined) : undefined,
      staleTime: 60_000,
      retry: false,
      refetchOnWindowFocus: true,
    }),
}
export const linkSteam = (steamId: string, shared: boolean) =>
  http<{ steamId: string; shared: boolean }>('/users/me/steam', {
    method: 'PUT',
    body: JSON.stringify({ steamId, shared }),
  })
export const unlinkSteam = () => http('/users/me/steam', { method: 'DELETE' })
export const steamHours = (m: number) =>
  `${new Intl.NumberFormat('ru', { maximumFractionDigits: 1 }).format(m / 60)} ч`

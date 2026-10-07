import type { AuthResponse, User } from '@aura/contracts'
import { create } from 'zustand'
import { configureAuth } from '@/shared/api'
import { configureRealtimeToken } from '@/shared/api/phoenixApp'
import { authApi } from '../api/authApi'

type SessionStatus = 'unknown' | 'authenticated' | 'guest'

interface SessionState {
  status: SessionStatus
  user: User | null
  /** Access-токен только в памяти. Refresh-токен — httpOnly-cookie, JS его не видит. */
  accessToken: string | null
  signIn: (auth: AuthResponse) => void
  signOut: () => void
}

export const useSession = create<SessionState>()((set) => ({
  status: 'unknown',
  user: null,
  accessToken: null,
  signIn: ({ accessToken, user }) => set({ status: 'authenticated', user, accessToken }),
  signOut: () => {
    set({ status: 'guest', user: null, accessToken: null })
  },
}))

/** Один refresh на всех: параллельные 401 ждут один и тот же запрос */
let refreshing: Promise<boolean> | null = null
function refreshAccessToken(): Promise<boolean> {
  refreshing ??= authApi
    .refresh()
    .then((accessToken) => {
      useSession.setState({ accessToken })
      return true
    })
    .catch(() => {
      useSession.getState().signOut()
      return false
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

configureAuth({ getAccessToken: () => useSession.getState().accessToken, refreshAccessToken })
configureRealtimeToken(() => useSession.getState().accessToken)

let bootstrap: Promise<void> | null = null

/** Восстановить сессию при старте: refresh-cookie → токен → профиль. Вызывается один раз. */
export function bootstrapSession(): Promise<void> {
  bootstrap ??= (async () => {
    try {
      const accessToken = await authApi.refresh()
      useSession.setState({ accessToken })
      const user = await authApi.me()
      useSession.setState({ status: 'authenticated', user })
    } catch {
      useSession.getState().signOut()
    }
  })()
  return bootstrap
}

/**
 * Войти по cookie прямо сейчас — после возврата от Steam или Google: auth уже поставил refresh-cookie,
 * берём по нему токен и профиль.
 */
export async function signInFromCookie(): Promise<void> {
  const accessToken = await authApi.refresh()
  useSession.setState({ accessToken })
  const user = await authApi.me()
  useSession.getState().signIn({ accessToken, user })
}

import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { authApi, isEmailChallenge, useSession } from '@/entities/session'
import { env } from '@/shared/config'

/** Куда вернуться после входа: только внутренние пути, чтобы ?redirect= нельзя было увести на чужой сайт */
function safeRedirect(target: unknown): string {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/'
}

export interface SignInOptions {
  /** Вызывается после успешного входа до перехода: страница успевает сыграть анимацию ухода */
  beforeRedirect?: () => Promise<void>
}

function useFinishSignIn({ beforeRedirect }: SignInOptions) {
  const router = useRouter()
  const { redirect } = useSearch({ strict: false }) as { redirect?: string }
  return async () => {
    await beforeRedirect?.()
    router.history.push(safeRedirect(redirect))
  }
}

export function useLogin(options: SignInOptions = {}) {
  const signIn = useSession((s) => s.signIn)
  const finish = useFinishSignIn(options)
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: async (auth) => {
      if (isEmailChallenge(auth)) return
      signIn(auth)
      if (!env.mocks('core')) await authApi.me().catch(() => undefined)
      await finish()
    },
  })
}

export function useRegister(options: SignInOptions = {}) {
  const signIn = useSession((s) => s.signIn)
  const finish = useFinishSignIn(options)
  return useMutation({
    mutationFn: authApi.register,
    onSuccess: async (auth) => {
      if (isEmailChallenge(auth)) return
      signIn(auth)
      if (!env.mocks('core')) await authApi.me().catch(() => undefined)
      await finish()
    },
  })
}

export function useVerifyEmail(options: SignInOptions = {}) {
  const signIn = useSession((s) => s.signIn)
  const finish = useFinishSignIn(options)
  return useMutation({
    mutationFn: authApi.verifyEmail,
    onSuccess: async (auth) => {
      signIn(auth)
      if (!env.mocks('core')) await authApi.me().catch(() => undefined)
      await finish()
    },
  })
}

/** Выход: сервер гасит refresh-cookie, клиент забывает сессию и весь кэш запросов */
export function useLogout() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const signOut = useSession((s) => s.signOut)
  return async () => {
    try {
      await authApi.logout()
    } catch {
      // Сессию на клиенте гасим в любом случае
    }
    signOut()
    qc.clear()
    await navigate({ to: '/login', search: {} })
  }
}

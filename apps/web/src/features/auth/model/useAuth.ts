import type { AuthResult, CodeChallenge, OAuthProvider } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { authApi, useSession } from '@/entities/session'
import { env } from '@/shared/config'

/** Куда вернуться после входа: только внутренние пути, чтобы ?redirect= нельзя было увести на чужой сайт */
export function safeRedirect(target: unknown): string {
  return typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/'
}

export interface SignInOptions {
  /** Вызывается после успешного входа до перехода: страница успевает сыграть анимацию ухода */
  beforeRedirect?: () => Promise<void>
  /** Сервер просит код из письма (2FA): страница показывает шаг ввода кода */
  onChallenge?: (challenge: CodeChallenge) => void
}

/** Общий разбор ответа auth: сразу вход или «нужен код» */
function useHandleResult({ beforeRedirect, onChallenge }: SignInOptions) {
  const router = useRouter()
  const signIn = useSession((s) => s.signIn)
  const { redirect } = useSearch({ strict: false }) as { redirect?: string }
  return async (result: AuthResult) => {
    if (result.status === 'code_required') {
      onChallenge?.(result)
      return
    }
    signIn(result)
    // core заводит профиль при первом обращении — дёргаем /users/me до перехода в приложение
    if (!env.mocks('core')) await authApi.me().catch(() => undefined)
    await beforeRedirect?.()
    router.history.push(safeRedirect(redirect))
  }
}

export function useLogin(options: SignInOptions = {}) {
  const handle = useHandleResult(options)
  return useMutation({ mutationFn: authApi.login, onSuccess: handle })
}

export function useRegister(options: SignInOptions = {}) {
  const handle = useHandleResult(options)
  return useMutation({ mutationFn: authApi.register, onSuccess: handle })
}

/** Ввод кода из письма (POST /auth/email/verify) */
export function useVerifyCode(options: SignInOptions = {}) {
  const handle = useHandleResult(options)
  return useMutation({ mutationFn: authApi.verify, onSuccess: handle })
}

/** Отправить код ещё раз (POST /auth/email/resend) */
export function useResendCode() {
  return useMutation({ mutationFn: authApi.resend })
}

/** Начать вход через Steam или Google: уходим на auth, он вернёт на /auth/callback */
export function useOAuthStart() {
  const router = useRouter()
  const { redirect } = useSearch({ strict: false }) as { redirect?: string }
  return (provider: OAuthProvider) => {
    const url = authApi.oauthUrl(provider, safeRedirect(redirect))
    // На моках это внутренняя страница — без перезагрузки; с бэкендом — настоящий переход на auth
    if (url.startsWith('/')) router.history.push(url)
    else window.location.assign(url)
  }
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

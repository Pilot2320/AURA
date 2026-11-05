import type { AuthResult, CodeChallenge, OAuthProvider } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useRouter, useSearch } from '@tanstack/react-router'
import { authApi, useSession } from '@/entities/session'
import { clearRegistrationReferral } from '../lib/referral'

/** Куда вернуться после входа: только внутренние пути, чтобы ?redirect= нельзя было увести на чужой сайт */
export function safeRedirect(target: unknown): string {
  // «/\evil.com» браузер читает как «//evil.com» — обратные слэши и пробелы не пропускаем вовсе
  if (
    typeof target !== 'string' ||
    !target.startsWith('/') ||
    target.startsWith('//') ||
    /[\\\s]/.test(target)
  ) {
    return '/'
  }
  // Последняя проверка — разбором URL: путь должен остаться на нашем же адресе
  const base = 'https://aura.invalid'
  try {
    const url = new URL(target, base)
    return url.origin === base ? url.pathname + url.search + url.hash : '/'
  } catch {
    return '/'
  }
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
    clearRegistrationReferral()
    // core заводит профиль при первом обращении — дёргаем /users/me до перехода в приложение
    await authApi.me().catch(() => undefined)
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
  const { redirect } = useSearch({ strict: false }) as { redirect?: string }
  // Настоящий переход на auth (не маршрут приложения): дальше провайдер и возврат на /auth/callback
  return (provider: OAuthProvider) =>
    window.location.assign(authApi.oauthUrl(provider, safeRedirect(redirect)))
}

/** Выход: сервер гасит refresh-cookie, клиент забывает сессию и весь кэш запросов */
export function useLogout() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const signOut = useSession((s) => s.signOut)
  return async () => {
    const accountId = useSession.getState().user?.id
    try {
      await authApi.logout()
    } catch {
      // Сессию на клиенте гасим в любом случае
    }
    if (useSession.getState().user?.id !== accountId) return
    signOut()
    qc.clear()
    await navigate({ to: '/login', search: {} })
  }
}

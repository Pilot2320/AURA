import type {
  AuthResult,
  LoginRequest,
  OAuthProvider,
  RefreshResponse,
  RegisterRequest,
  ResendCodeResponse,
  User,
  VerifyCodeRequest,
} from '@aura/contracts'
import { http } from '@/shared/api'
import { MOCK_TOKEN, mockLogin, mockRegister, mockResend, mockVerify } from '@/shared/api/mocks/auth'
import { me } from '@/shared/api/mocks/data'
import { env } from '@/shared/config'

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

/**
 * Сервис auth. Вход и регистрация возвращают либо сразу сессию, либо «нужен код из письма» (2FA):
 * при регистрации — подтвердить почту, при входе — новое устройство. Мок-правила — shared/api/mocks/auth.ts.
 */
export const authApi = {
  login(body: LoginRequest): Promise<AuthResult> {
    return env.mocks('auth')
      ? mockLogin(body.email, body.password)
      : http<AuthResult>('/auth/login', json(body))
  },

  register(body: RegisterRequest): Promise<AuthResult> {
    return env.mocks('auth') ? mockRegister(body.email) : http<AuthResult>('/auth/register', json(body))
  },

  verify(body: VerifyCodeRequest): Promise<AuthResult> {
    return env.mocks('auth') ? mockVerify(body) : http<AuthResult>('/auth/verify', json(body))
  },

  resend(challengeId: string): Promise<ResendCodeResponse> {
    return env.mocks('auth') ? mockResend() : http<ResendCodeResponse>('/auth/resend', json({ challengeId }))
  },

  /**
   * Вход через Steam или Google: уходим на auth, он ведёт к провайдеру и возвращает на /auth/callback.
   * На моках сразу переходим на страницу возврата, будто провайдер ответил «ок».
   */
  oauthUrl(provider: OAuthProvider, redirect: string): string {
    if (env.mocks('auth')) {
      return `/auth/callback?status=ok&provider=${provider}&redirect=${encodeURIComponent(redirect)}`
    }
    return `${env.apiUrl}/auth/oauth/${provider}?redirect=${encodeURIComponent(redirect)}`
  },

  /** Новый access-токен по refresh-cookie. На моках сессия живёт в localStorage (см. sessionStore). */
  async refresh(): Promise<string> {
    if (env.mocks('auth')) return MOCK_TOKEN
    const { accessToken } = await http<RefreshResponse>('/auth/refresh', { method: 'POST' })
    return accessToken
  },

  async logout(): Promise<void> {
    if (env.mocks('auth')) return
    await http<void>('/auth/logout', { method: 'POST' })
  },

  /** Профиль текущего пользователя живёт в core */
  async me(): Promise<User> {
    return env.mocks('core') ? me : http<User>('/users/me')
  },
}

import type {
  AuthResponse,
  AuthResult,
  AuthSettings,
  CodeChallenge,
  EmailChallenge,
  LoginRequest,
  OAuthProvider,
  RefreshResponse,
  RegisterRequest,
  ResendCodeResponse,
  User,
  VerifyCodeRequest,
  VerifyEmailRequest,
} from '@aura/contracts'
import { http } from '@/shared/api'
import {
  MOCK_TOKEN,
  maskEmail,
  mockLogin,
  mockRegister,
  mockResend,
  mockVerify,
} from '@/shared/api/mocks/auth'
import { me } from '@/shared/api/mocks/data'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

/** Сколько живёт код в сервисе auth (Auth.Codes @ttl_minutes 10) */
const CODE_TTL_S = 600
/** Пауза перед повтором письма — бэкенд её не задаёт, держим на фронте, чтобы не спамить почту */
const RESEND_AFTER_S = 30

export function isEmailChallenge(value: AuthResponse | EmailChallenge): value is EmailChallenge {
  return 'challengeId' in value
}

/** Ответ сервиса auth (сессия или EmailChallenge) → модель экрана: сразу вход или экран кода */
function toResult(res: AuthResponse | EmailChallenge, email: string): AuthResult {
  if (!isEmailChallenge(res)) return { status: 'ok', ...res }
  const challenge: CodeChallenge = {
    status: 'code_required',
    challengeId: res.challengeId,
    reason: res.purpose === 'register' ? 'email_verification' : 'new_device',
    email: maskEmail(email),
    resendAfter: RESEND_AFTER_S,
    expiresIn: CODE_TTL_S,
  }
  return challenge
}

/**
 * Сервис auth. Регистрация всегда просит код из письма; вход — только если человек включил
 * «код при входе» в меню профиля (/auth/settings). Мок-правила — shared/api/mocks/auth.ts.
 */
export const authApi = {
  async login(body: LoginRequest): Promise<AuthResult> {
    if (env.mocks('auth')) return mockLogin(body.email, body.password)
    return toResult(await http<AuthResponse | EmailChallenge>('/auth/login', json(body)), body.email)
  },

  async register(body: RegisterRequest): Promise<AuthResult> {
    if (env.mocks('auth')) return mockRegister(body.email)
    return toResult(await http<AuthResponse | EmailChallenge>('/auth/register', json(body)), body.email)
  },

  async verify({ challengeId, code, trustDevice }: VerifyCodeRequest): Promise<AuthResult> {
    if (env.mocks('auth')) return mockVerify({ challengeId, code, trustDevice })
    const body: VerifyEmailRequest = { challengeId, code }
    const res = await http<AuthResponse>('/auth/email/verify', json(body))
    return { status: 'ok', ...res }
  },

  async resend(challengeId: string): Promise<ResendCodeResponse> {
    if (env.mocks('auth')) return mockResend()
    await http<EmailChallenge>('/auth/email/resend', json({ challengeId }))
    return { resendAfter: RESEND_AFTER_S }
  },

  /** Внешний вход есть только на моках: в сервисе auth Steam и Google ещё не подключены */
  oauthAvailable(): boolean {
    return env.mocks('auth')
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

  /** Настройки входа: «код при входе» включается в меню профиля */
  async settings(): Promise<AuthSettings> {
    if (env.mocks('auth')) return { loginTwoFactor: false }
    return http<AuthSettings>('/auth/settings')
  },

  async setLoginTwoFactor(loginTwoFactor: boolean): Promise<AuthSettings> {
    if (env.mocks('auth')) {
      await delay(300)
      return { loginTwoFactor }
    }
    return http<AuthSettings>('/auth/settings', { method: 'PATCH', body: JSON.stringify({ loginTwoFactor }) })
  },

  /** Профиль текущего пользователя живёт в core */
  async me(): Promise<User> {
    return env.mocks('core') ? me : http<User>('/users/me')
  },
}

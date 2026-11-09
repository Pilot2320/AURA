import type {
  AuthResponse,
  AuthResult,
  AuthSettings,
  CodeChallenge,
  ConfirmPasswordReset,
  EmailChallenge,
  LoginRequest,
  OAuthProvider,
  PasswordResetChallenge,
  RefreshResponse,
  RegisterRequest,
  RequestPasswordReset,
  ResendCodeResponse,
  User,
  VerifyCodeRequest,
  VerifyEmailRequest,
} from '@aura/contracts'
import { http } from '@/shared/api'
import { env } from '@/shared/config'

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

/** Сколько живёт код в сервисе auth (Auth.Codes @ttl_minutes 10) */
const CODE_TTL_S = 600
/** Пауза перед повтором письма — бэкенд её не задаёт, держим на фронте, чтобы не спамить почту */
const RESEND_AFTER_S = 30
/** Вход через Steam и Google: включить, когда в auth появится GET /auth/oauth/:provider */
const OAUTH_ENABLED = false

/** m***@clan.gg — так показываем, куда ушло письмо */
export const maskEmail = (email: string) => {
  const [name = '', domain = ''] = email.split('@')
  return `${name.slice(0, 1)}***@${domain}`
}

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
 * «код при входе» в меню профиля (/auth/settings).
 */
export const authApi = {
  async login(body: LoginRequest): Promise<AuthResult> {
    return toResult(await http<AuthResponse | EmailChallenge>('/auth/login', json(body)), body.email)
  },

  async register(body: RegisterRequest): Promise<AuthResult> {
    return toResult(await http<AuthResponse | EmailChallenge>('/auth/register', json(body)), body.email)
  },

  async verify({ challengeId, code }: VerifyCodeRequest): Promise<AuthResult> {
    const body: VerifyEmailRequest = { challengeId, code }
    const res = await http<AuthResponse>('/auth/email/verify', json(body))
    return { status: 'ok', ...res }
  },

  async resend(challengeId: string): Promise<ResendCodeResponse> {
    await http<EmailChallenge>('/auth/email/resend', json({ challengeId }))
    return { resendAfter: RESEND_AFTER_S }
  },

  /** Steam и Google в сервисе auth ещё не подключены — кнопки не показываем */
  oauthAvailable(): boolean {
    return OAUTH_ENABLED
  },

  /** Вход через Steam или Google: уходим на auth, он ведёт к провайдеру и возвращает на /auth/callback */
  oauthUrl(provider: OAuthProvider, redirect: string): string {
    return `${env.apiUrl}/auth/oauth/${provider}?redirect=${encodeURIComponent(redirect)}`
  },

  /** Новый access-токен по refresh-cookie */
  async refresh(): Promise<string> {
    const { accessToken } = await http<RefreshResponse>('/auth/refresh', { method: 'POST' })
    return accessToken
  },

  async logout(): Promise<void> {
    await http<void>('/auth/logout', { method: 'POST' })
  },

  requestPasswordReset(body: RequestPasswordReset): Promise<PasswordResetChallenge> {
    return http('/auth/password/reset/request', json(body))
  },

  confirmPasswordReset(body: ConfirmPasswordReset): Promise<void> {
    return http('/auth/password/reset/confirm', json(body))
  },

  /** Сменить пароль; остальные сеансы сервис завершает сам */
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await http<void>('/auth/password', json({ currentPassword, newPassword }))
  },

  /** Сменить почту: на новый адрес уходит код, дальше — verify с тем же challengeId */
  changeEmail(email: string, password: string): Promise<EmailChallenge> {
    return http<EmailChallenge>('/auth/email/change', json({ email, password }))
  },

  /** Выйти на всех устройствах, кроме этого */
  async logoutAll(): Promise<void> {
    await http<void>('/auth/logout/all', { method: 'POST' })
  },

  /** Удалить аккаунт навсегда (core). Капитан клана — сначала передать капитанство (409) */
  async deleteAccount(password: string): Promise<void> {
    await http<void>('/users/me', { method: 'DELETE', body: JSON.stringify({ password }) })
  },

  /** Настройки входа: «код при входе» включается в меню профиля */
  settings(): Promise<AuthSettings> {
    return http<AuthSettings>('/auth/settings')
  },

  setLoginTwoFactor(loginTwoFactor: boolean): Promise<AuthSettings> {
    return http<AuthSettings>('/auth/settings', { method: 'PATCH', body: JSON.stringify({ loginTwoFactor }) })
  },

  /** Профиль текущего пользователя живёт в core */
  me(): Promise<User> {
    return http<User>('/users/me')
  },
}

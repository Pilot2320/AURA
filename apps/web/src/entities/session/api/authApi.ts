import type { AuthResponse, LoginRequest, RefreshResponse, RegisterRequest, User } from '@aura/contracts'
import { ApiError, http } from '@/shared/api'
import { me } from '@/shared/api/mocks/data'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

/**
 * Мок-правила, чтобы на демо можно было показать ошибки:
 * - вход с паролем «wrong-password» → неверные данные;
 * - регистрация на taken@aura.gg → почта занята.
 * Любые другие данные принимаются, пользователь — мок-«я» (maxwell).
 */
const MOCK_TOKEN = 'mock-access-token'

async function mockAuth(): Promise<AuthResponse> {
  await delay(700)
  return { accessToken: MOCK_TOKEN, user: me }
}

const json = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) })

export const authApi = {
  async login(body: LoginRequest): Promise<AuthResponse> {
    if (!env.mocks('auth')) return http<AuthResponse>('/auth/login', json(body))
    if (body.password === 'wrong-password') {
      await delay(700)
      throw new ApiError(401, 'Неверная почта или пароль', 'invalid_credentials')
    }
    return mockAuth()
  },

  async register(body: RegisterRequest): Promise<AuthResponse> {
    if (!env.mocks('auth')) return http<AuthResponse>('/auth/register', json(body))
    if (body.email.toLowerCase() === 'taken@aura.gg') {
      await delay(700)
      throw new ApiError(422, 'Проверьте поля', 'validation_failed', { email: ['Эта почта уже занята'] })
    }
    return mockAuth()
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

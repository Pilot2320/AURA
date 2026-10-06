import type { User } from './domain'

/**
 * Форма запросов и ответов HTTP API. Соглашения (camelCase, ошибки, пагинация) — docs/team/backend.md.
 */

/** Единый формат ошибки всех сервисов */
export interface ApiErrorBody {
  error: {
    /** Стабильный код для фронта: validation_failed, invalid_credentials, email_taken, … */
    code: string
    /** Текст для пользователя, по-русски */
    message: string
    /** Ошибки по полям — только при 422 */
    fields?: Record<string, string[]>
  }
}

export interface LoginRequest {
  email: string
  password: string
}

export interface RegisterRequest {
  email: string
  password: string
  nickname: string
}

/** Ответ на вход и на подтверждение кода. Refresh-токен приходит httpOnly-cookie и в теле не передаётся. */
export interface AuthResponse {
  accessToken: string
  user: User
}

/** Регистрация и вход с кодом на почту ещё не выдают сессию. */
export interface EmailChallenge {
  challengeId: string
  purpose: 'register' | 'login'
}

export interface VerifyEmailRequest {
  challengeId: string
  code: string
}

/** Код при входе выключен, пока человек сам не включит его в меню профиля. */
export interface AuthSettings {
  loginTwoFactor: boolean
}

export interface RefreshResponse {
  accessToken: string
}

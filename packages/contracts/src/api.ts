import type { Guild, GuildScene, User } from './domain'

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

/** Успешный вход и подтверждение кода. Refresh-токен приходит httpOnly-cookie и в теле не передаётся. */
export interface AuthResponse {
  accessToken: string
  user: User
}

/**
 * Формат сервиса auth: регистрация (всегда) и вход (если включён код при входе) отвечают не сессией,
 * а вызовом кода. Дальше POST /auth/email/verify, повтор письма — POST /auth/email/resend.
 */
export interface EmailChallenge {
  challengeId: string
  purpose: 'register' | 'login'
}

/** POST /auth/email/verify */
export interface VerifyEmailRequest {
  challengeId: string
  code: string
}

/** GET/PATCH /auth/settings. Код при входе выключен, пока человек сам не включит его в меню профиля. */
export interface AuthSettings {
  loginTwoFactor: boolean
}

/**
 * Модель экрана кода на фронте: authApi собирает её из EmailChallenge и введённой почты.
 * reason: email_verification — после регистрации, new_device — код при входе.
 */
export interface CodeChallenge {
  status: 'code_required'
  challengeId: string
  reason: 'email_verification' | 'new_device'
  /** Куда ушло письмо, замаскировано: m***@clan.gg */
  email: string
  /** Через сколько секунд можно отправить код ещё раз */
  resendAfter: number
  /** Сколько секунд код действителен */
  expiresIn: number
}

/** Итог входа и регистрации на фронте: либо сразу вход, либо нужен код */
export type AuthResult = ({ status: 'ok' } & AuthResponse) | CodeChallenge

/** Ввод кода на фронте. trustDevice бэкенд пока не поддерживает — галочка видна только на моках */
export interface VerifyCodeRequest {
  challengeId: string
  code: string
  trustDevice: boolean
}

/** Повтор письма: через сколько секунд можно ещё раз */
export interface ResendCodeResponse {
  resendAfter: number
}

/** Вход через внешние сервисы: GET /api/auth/oauth/:provider → провайдер → /auth/callback (в бэкенде ещё нет) */
export type OAuthProvider = 'steam' | 'google'

export interface RefreshResponse {
  accessToken: string
}

/** POST /guilds — создатель становится капитаном, каналы создаются сразу */
export interface CreateGuildRequest {
  name: string
  short: string
  kind: Guild['kind']
  scene: GuildScene
  /** Названия стартовых текстовых каналов, первый — «общий» */
  channels: string[]
}

/** Кратко об игроке — для превью без полного профиля */
export type UserBrief = Pick<User, 'id' | 'nickname' | 'initials' | 'color'>

/** GET /invites/:code — превью клана до вступления (без членства, доступно гостям) */
export interface InvitePreview {
  code: string
  guild: Guild
  /** Кто пригласил */
  inviter?: UserBrief
  /** Несколько игроков онлайн для «живого» превью */
  online: UserBrief[]
  /** Названия текстовых каналов */
  channels: string[]
  /** Текущий пользователь уже в клане (для гостя — false) */
  alreadyMember: boolean
}

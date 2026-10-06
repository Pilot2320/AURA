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

/** Успешный вход. Refresh-токен приходит httpOnly-cookie и в теле не передаётся. */
export interface AuthResponse {
  accessToken: string
  user: User
}

/**
 * Нужен код из письма (2FA): после регистрации — подтвердить почту, при входе — новое устройство.
 * Токенов ещё нет; дальше POST /auth/verify.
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

/** Ответ на вход и регистрацию: либо сразу вход, либо нужен код */
export type AuthResult = ({ status: 'ok' } & AuthResponse) | CodeChallenge

/** POST /auth/verify. trustDevice — больше не спрашивать код на этом устройстве (cookie устройства) */
export interface VerifyCodeRequest {
  challengeId: string
  code: string
  trustDevice: boolean
}

/** POST /auth/resend */
export interface ResendCodeResponse {
  resendAfter: number
}

/** Вход через внешние сервисы: GET /api/auth/oauth/:provider → провайдер → /auth/callback */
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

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

/** Ответ на вход и регистрацию. Refresh-токен приходит httpOnly-cookie и в теле не передаётся. */
export interface AuthResponse {
  accessToken: string
  user: User
}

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

import type { Guild, GuildRole, GuildScene, LiveStream, ProfileLook, User, VoiceSession } from './domain'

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
  referralCode?: string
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
  purpose: 'register' | 'login' | 'email_change'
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

/** Ввод кода на фронте */
export interface VerifyCodeRequest {
  challengeId: string
  code: string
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

/*
 * Настройки (фронт 1.2.0). Чего ещё нет в сервисах — помечено «нет в API»; фронт показывает такие пункты
 * с пометкой «скоро». Полный список — docs/team/backend.md, раздел 6.2.
 */

/** PATCH /users/me */
export interface UpdateProfileRequest {
  nickname?: string
  /** Цвет кружка-заглушки, один из палитры фронта */
  color?: string
  bio?: string
  /** fileId из POST /media/uploads; null — убрать аватар */
  avatarFileId?: string | null
  /** fileId баннера карточки игрока; null — убрать */
  bannerFileId?: string | null
  /** Оформление профиля целиком; null — сбросить (#46) */
  look?: ProfileLook | null
}

/** POST /auth/password */
export interface RequestPasswordReset {
  email: string
}
export interface PasswordResetChallenge {
  challengeId: string
  /** ISO 8601. */
  expiresAt: string
  /** Seconds until another code can be requested. */
  resendAfter: number
}
export interface ConfirmPasswordReset {
  challengeId: string
  code: string
  newPassword: string
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

/** POST /auth/email/change. Дальше код на новую почту, как при регистрации */
export interface ChangeEmailRequest {
  email: string
  password: string
}

/** PATCH /guilds/:id — капитан */
export interface UpdateGuildRequest {
  name?: string
  short?: string
  kind?: Guild['kind']
  scene?: GuildScene
  /** fileId значка клана из POST /media/uploads; null — убрать */
  iconFileId?: string | null
  /** fileId баннера клана; null — убрать */
  bannerFileId?: string | null
}

/** PATCH /guilds/:id/channels/:channelId — капитан и офицеры */
export interface UpdateChannelRequest {
  name?: string
  topic?: string | null
}

/** PATCH /guilds/:id/members/:userId — капитан. captain передаёт капитанство */
export interface UpdateMemberRequest {
  role: GuildRole
}

/** PATCH /guilds/:id/members/me — свой ник в клане */
export interface UpdateMyMembershipRequest {
  guildNickname: string | null
}

/** POST /channels/:id/messages — replyToId необязателен, сообщение из того же канала */
export interface CreateMessageRequest {
  text?: string
  replyToId?: string
}

/** GET /me/unread */
export interface UnreadState {
  channelId: string
  /** null — личка */
  guildId: string | null
  /** Сообщения после last_read, не свои, не больше 99 */
  unread: number
  mentions: number
  lastReadMessageId: string | null
}

/** PUT /channels/:id/read */
export interface MarkReadRequest {
  messageId: string
}

/** POST /voice/join и POST /voice/token */
export interface VoiceJoinResponse {
  session: VoiceSession
  token: string
  url: string
}

/** POST /guilds/:id/streams и POST /streams/:id/token */
export interface StreamTokenResponse {
  stream: LiveStream
  token: string
  url: string
}

/** GET /guilds/:id/invites */
export interface GuildInvite {
  code: string
  url: string
  createdAt: string
  /** Кто создал */
  inviterId: string
  uses: number
}

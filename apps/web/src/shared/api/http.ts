import type { ApiErrorBody } from '@aura/contracts'
import { env } from '@/shared/config'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Код из единого формата ошибок (validation_failed, invalid_credentials, …) */
    readonly code = 'unknown',
    readonly fields: Record<string, string[]> = {},
    readonly retryAfterMs = 0,
  ) {
    super(message)
  }
}

/**
 * Хуки авторизации. shared ничего не знает о сессии: её слой (entities/session) регистрирует,
 * откуда брать токен и как его обновить при 401.
 */
let getAccessToken: () => string | null = () => null
let refreshAccessToken: (() => Promise<boolean>) | null = null
let getAccountId: () => string | null = () => null
const retryAfter = new Map<string, number>()

export function configureAuth(options: {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<boolean>
  getAccountId?: () => string | null
}) {
  getAccessToken = options.getAccessToken
  refreshAccessToken = options.refreshAccessToken
  getAccountId = options.getAccountId ?? (() => null)
}

/** Не-JSON ответ (HTML от прокси, обрыв) — понятный текст вместо разметки */
function plainError(text: string): string {
  const trimmed = text.trim()
  if (!trimmed || trimmed.startsWith('<')) return 'Сервер не ответил. Можно повторить попытку.'
  return trimmed.length > 180 ? `${trimmed.slice(0, 180)}…` : trimmed
}

async function toApiError(res: Response): Promise<ApiError> {
  const retry = res.headers.get('Retry-After')
  const retryAfterMs = retry
    ? Math.max(0, /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now())
    : 0
  const text = await res.text()
  try {
    const { error } = JSON.parse(text) as ApiErrorBody
    return new ApiError(
      res.status,
      error.message,
      error.code,
      error.fields,
      Number.isFinite(retryAfterMs) ? retryAfterMs : 0,
    )
  } catch {
    return new ApiError(
      res.status,
      plainError(text),
      'unknown',
      {},
      Number.isFinite(retryAfterMs) ? retryAfterMs : 0,
    )
  }
}

/** Тонкая обёртка над fetch: базовый URL, JSON, токен, единый формат ошибок, один повтор после refresh. */
export async function http<T>(
  path: string,
  init?: RequestInit,
  retried = false,
  accountId = getAccountId(),
): Promise<T> {
  const assertAccount = () => {
    if (!path.startsWith('/auth/') && accountId !== getAccountId()) {
      throw new ApiError(
        401,
        'Аккаунт изменился. Вернитесь в исходный аккаунт, чтобы проверить результат.',
        'account_changed',
      )
    }
  }
  assertAccount()
  const limitKey = `${accountId ?? ''}:${init?.method ?? 'GET'}:${path.split('?')[0]}`
  const wait = (retryAfter.get(limitKey) ?? 0) - Date.now()
  if (wait > 0)
    throw new ApiError(429, 'Слишком много запросов. Повтор доступен после паузы.', 'rate_limited', {}, wait)
  retryAfter.delete(limitKey)
  const token = getAccessToken()
  const res = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })
  assertAccount()
  if (res.status === 401 && !retried && !path.startsWith('/auth/') && refreshAccessToken) {
    if (await refreshAccessToken()) {
      assertAccount()
      return http<T>(path, init, true, accountId)
    }
  }
  if (!res.ok) {
    const error = await toApiError(res)
    if (res.status === 429) {
      if (retryAfter.size >= 128) {
        const oldest = retryAfter.keys().next().value
        if (oldest !== undefined) retryAfter.delete(oldest)
      }
      retryAfter.set(limitKey, Date.now() + Math.max(1000, error.retryAfterMs))
    }
    throw error
  }
  if (res.status === 204) return undefined as T
  return res.json() as Promise<T>
}

/** Загрузка фото или видео. Content-Type не ставим: браузер сам добавит границу multipart. */
export async function uploadMedia(file: File): Promise<{
  kind: 'image' | 'video' | 'audio'
  fileId: string
  name: string
  url: string
  sizeBytes: number
  contentType: string
}> {
  const body = new FormData()
  body.append('file', file)
  const token = getAccessToken()
  const res = await fetch(`${env.apiUrl}/media/uploads`, {
    method: 'POST',
    credentials: 'include',
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'X-Upload-Size': String(file.size) },
    body,
  })
  if (!res.ok) throw await toApiError(res)
  return res.json()
}

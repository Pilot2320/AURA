import type { ApiErrorBody } from '@aura/contracts'
import { env } from '@/shared/config'

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** Код из единого формата ошибок (validation_failed, invalid_credentials, …) */
    readonly code = 'unknown',
    readonly fields: Record<string, string[]> = {},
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

export function configureAuth(options: {
  getAccessToken: () => string | null
  refreshAccessToken: () => Promise<boolean>
}) {
  getAccessToken = options.getAccessToken
  refreshAccessToken = options.refreshAccessToken
}

/** Не-JSON ответ (HTML от прокси, обрыв) — понятный текст вместо разметки */
function plainError(text: string): string {
  const trimmed = text.trim()
  if (!trimmed || trimmed.startsWith('<')) return 'Сервер не ответил. Попробуйте ещё раз.'
  return trimmed.length > 180 ? `${trimmed.slice(0, 180)}…` : trimmed
}

async function toApiError(res: Response): Promise<ApiError> {
  const text = await res.text()
  try {
    const { error } = JSON.parse(text) as ApiErrorBody
    return new ApiError(res.status, error.message, error.code, error.fields)
  } catch {
    return new ApiError(res.status, plainError(text))
  }
}

/** Тонкая обёртка над fetch: базовый URL, JSON, токен, единый формат ошибок, один повтор после refresh. */
export async function http<T>(path: string, init?: RequestInit, retried = false): Promise<T> {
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
  if (res.status === 401 && !retried && !path.startsWith('/auth/') && refreshAccessToken) {
    if (await refreshAccessToken()) return http<T>(path, init, true)
  }
  if (!res.ok) throw await toApiError(res)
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

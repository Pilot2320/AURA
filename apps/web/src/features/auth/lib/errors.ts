import { ApiError } from '@/shared/api'
import type { FieldErrors } from './validation'

/**
 * Ошибку сервера — в ошибки полей формы. null — ошибка не про поля (сеть, 500): её показываем тостом.
 */
export function authErrorToFields<K extends string>(err: unknown, passwordField: K): FieldErrors<K> | null {
  if (!(err instanceof ApiError)) return null
  if (err.code === 'invalid_credentials') return { [passwordField]: err.message } as FieldErrors<K>
  if (err.status === 422 && Object.keys(err.fields).length > 0) {
    return Object.fromEntries(Object.entries(err.fields).map(([k, msgs]) => [k, msgs[0]])) as FieldErrors<K>
  }
  return null
}

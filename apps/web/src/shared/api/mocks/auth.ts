import type { AuthResult, CodeChallenge, VerifyCodeRequest } from '@aura/contracts'
import { ApiError } from '../http'
import { me } from './data'
import { delay } from './delay'

/**
 * Мок сервиса auth с 2FA. Писем нет, поэтому правильный код всегда MOCK_CODE.
 * - вход с паролем «wrong-password» → неверные данные;
 * - регистрация на taken@aura.gg → почта занята;
 * - регистрация → всегда код (подтверждение почты);
 * - вход → код, если это устройство ещё не «запомнили» (флаг в localStorage).
 */
export const MOCK_CODE = '123456'
export const MOCK_TOKEN = 'mock-access-token'
const TRUSTED_FLAG = 'aura-mock-trusted-device'
const MAX_ATTEMPTS = 5

const isTrusted = () => {
  try {
    return localStorage.getItem(TRUSTED_FLAG) === '1'
  } catch {
    return false
  }
}
const trust = () => {
  try {
    localStorage.setItem(TRUSTED_FLAG, '1')
  } catch {}
}

/** m***@clan.gg — как маскирует бэкенд */
export const maskEmail = (email: string) => {
  const [name = '', domain = ''] = email.split('@')
  return `${name.slice(0, 1)}***@${domain}`
}

const attempts = new Map<string, number>()

function challenge(email: string, reason: CodeChallenge['reason']): CodeChallenge {
  const challengeId = `ch-${Date.now().toString(36)}`
  attempts.set(challengeId, 0)
  return {
    status: 'code_required',
    challengeId,
    reason,
    email: maskEmail(email),
    resendAfter: 30,
    expiresIn: 600,
  }
}

export async function mockRegister(email: string): Promise<AuthResult> {
  await delay(700)
  if (email.toLowerCase() === 'taken@aura.gg') {
    throw new ApiError(422, 'Проверьте поля', 'validation_failed', { email: ['Эта почта уже занята'] })
  }
  return challenge(email, 'email_verification')
}

export async function mockLogin(email: string, password: string): Promise<AuthResult> {
  await delay(700)
  if (password === 'wrong-password')
    throw new ApiError(401, 'Неверная почта или пароль', 'invalid_credentials')
  if (isTrusted()) return { status: 'ok', accessToken: MOCK_TOKEN, user: me }
  return challenge(email, 'new_device')
}

export async function mockVerify({ challengeId, code, trustDevice }: VerifyCodeRequest): Promise<AuthResult> {
  await delay(600)
  const used = attempts.get(challengeId)
  if (used === undefined) throw new ApiError(410, 'Код устарел. Войдите ещё раз', 'code_expired')
  if (code !== MOCK_CODE) {
    const next = used + 1
    attempts.set(challengeId, next)
    if (next >= MAX_ATTEMPTS) {
      attempts.delete(challengeId)
      throw new ApiError(429, 'Слишком много попыток. Войдите ещё раз', 'too_many_attempts')
    }
    throw new ApiError(401, 'Неверный код', 'invalid_code', {
      code: [`Неверный код. Осталось попыток: ${MAX_ATTEMPTS - next}`],
    })
  }
  attempts.delete(challengeId)
  if (trustDevice) trust()
  return { status: 'ok', accessToken: MOCK_TOKEN, user: me }
}

export async function mockResend(): Promise<{ resendAfter: number }> {
  await delay(400)
  return { resendAfter: 30 }
}

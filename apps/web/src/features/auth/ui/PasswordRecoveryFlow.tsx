import type { PasswordResetChallenge } from '@aura/contracts'
import { useState } from 'react'
import { authApi } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { PasswordRecovery } from './PasswordRecovery'

function errorMessage(error: unknown) {
  if (!(error instanceof ApiError)) return 'Нет связи с сервером. Можно повторить попытку.'
  if (error.code === 'rate_limited') return 'Слишком много запросов. Повтор доступен после паузы.'
  return error.fields.email?.[0] ?? error.fields.newPassword?.[0] ?? error.message
}

export function PasswordRecoveryFlow({
  initialEmail,
  onBack,
}: {
  initialEmail: string
  onBack: (email: string) => void
}) {
  const [email, setEmail] = useState(initialEmail)
  const [challenge, setChallenge] = useState<(PasswordResetChallenge & { resendAvailableAt: number }) | null>(
    null,
  )
  const [pending, setPending] = useState<'request' | 'resend' | 'confirm'>()
  const [error, setError] = useState<string>()
  const [codeError, setCodeError] = useState<string>()
  const [complete, setComplete] = useState(false)

  const request = async (address: string, action: 'request' | 'resend') => {
    setEmail(address)
    setError(undefined)
    setCodeError(undefined)
    setPending(action)
    try {
      const next = await authApi.requestPasswordReset({ email: address })
      setChallenge({ ...next, resendAvailableAt: Date.now() + next.resendAfter * 1000 })
    } catch (cause) {
      setError(errorMessage(cause))
      if (cause instanceof ApiError && cause.retryAfterMs > 0) {
        const retryAt = Date.now() + cause.retryAfterMs
        setChallenge((current) => current && { ...current, resendAvailableAt: retryAt })
      }
    } finally {
      setPending(undefined)
    }
  }

  const confirm = async (values: { code: string; newPassword: string }) => {
    if (!challenge) return
    setError(undefined)
    setCodeError(undefined)
    setPending('confirm')
    try {
      await authApi.confirmPasswordReset({ challengeId: challenge.challengeId, ...values })
      setComplete(true)
    } catch (cause) {
      const field = cause instanceof ApiError ? cause.fields.code?.[0] : undefined
      if (field) setCodeError(field)
      else setError(errorMessage(cause))
    } finally {
      setPending(undefined)
    }
  }

  const back = () => onBack(email)

  if (complete) return <PasswordRecovery step="success" onBack={back} />
  if (!challenge) {
    return (
      <PasswordRecovery
        step="email"
        initialEmail={email}
        pending={pending === 'request'}
        error={error}
        onRequest={(address) => void request(address, 'request')}
        onBack={back}
      />
    )
  }

  return (
    <PasswordRecovery
      key={challenge.challengeId}
      step="password"
      email={email}
      expiresAt={Date.parse(challenge.expiresAt)}
      resendAvailableAt={challenge.resendAvailableAt}
      pending={pending === 'resend' || pending === 'confirm' ? pending : undefined}
      error={error}
      codeError={codeError}
      onConfirm={(values) => void confirm(values)}
      onResend={() => void request(email, 'resend')}
      onChangeEmail={() => {
        setChallenge(null)
        setError(undefined)
        setCodeError(undefined)
      }}
      onBack={back}
    />
  )
}

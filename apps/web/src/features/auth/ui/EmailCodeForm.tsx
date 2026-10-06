import { motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { authApi } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, toast } from '@/shared/ui'
import { type SignInOptions, useVerifyEmail } from '../model/useAuth'

/** Код из письма. Один экран и для регистрации, и для входа. */
export function EmailCodeForm({
  challengeId,
  email,
  purpose,
  beforeRedirect,
  onBack,
}: SignInOptions & {
  challengeId: string
  email: string
  purpose: 'register' | 'login'
  onBack: () => void
}) {
  const [id, setId] = useState(challengeId)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [resending, setResending] = useState(false)
  const verify = useVerifyEmail({ beforeRedirect })

  const submitCode = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 6)
    if (digits.length !== 6) {
      setError('Введите шесть цифр из письма')
      setAttempt((n) => n + 1)
      return
    }
    setError(undefined)
    verify.mutate(
      { challengeId: id, code: digits },
      {
        onError: (err) => {
          const message =
            err instanceof ApiError ? (err.fields.code?.[0] ?? err.message) : 'Не удалось проверить код'
          setError(message)
          setAttempt((n) => n + 1)
        },
      },
    )
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    submitCode(code)
  }

  const resend = async () => {
    setResending(true)
    try {
      const next = await authApi.resendEmail(id)
      setId(next.challengeId)
      setCode('')
      setError(undefined)
      toast({ tone: 'info', title: 'Новый код отправлен', description: email })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Не удалось отправить код',
        description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз',
      })
    } finally {
      setResending(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <motion.p className="auth-form__lead" variants={fadeUp}>
        {purpose === 'register' ? 'Подтвердите почту' : 'Код для входа'}. Письмо ушло на {email}
      </motion.p>
      <motion.div variants={fadeUp}>
        <Field
          className="auth-form__code"
          label="Код из письма"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="000000"
          maxLength={6}
          value={code}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, 6)
            setCode(digits)
            if (digits.length === 6) submitCode(digits)
          }}
          error={error}
          attempt={attempt}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={verify.isPending}
          className="auth-form__submit"
        >
          Подтвердить
        </Button>
      </motion.div>
      <motion.div className="auth-form__row" variants={fadeUp}>
        <button type="button" className="auth-form__link" disabled={resending} onClick={resend}>
          Отправить ещё раз
        </button>
        <button type="button" className="auth-form__link" onClick={onBack}>
          Назад
        </button>
      </motion.div>
    </form>
  )
}

import type { CodeChallenge } from '@aura/contracts'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { ApiError } from '@/shared/api'
import { MOCK_CODE } from '@/shared/api/mocks/auth'
import { env } from '@/shared/config'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Checkbox, Icon, OtpInput, toast } from '@/shared/ui'
import { type SignInOptions, useResendCode, useVerifyCode } from '../model/useAuth'

interface CodeStepProps extends SignInOptions {
  challenge: CodeChallenge
  /** Вернуться к форме: «изменить почту» или челлендж сгорел */
  onBack: () => void
}

const copy = {
  email_verification: {
    title: 'Подтвердите почту',
    text: 'Отправили 6-значный код на',
  },
  new_device: {
    title: 'Подтвердите вход',
    text: 'Вход защищён кодом из письма. Отправили его на',
  },
} as const

/** Второй шаг входа (2FA): код из письма. Проверка — сразу, как введена последняя цифра */
export function CodeStep({ challenge, onBack, beforeRedirect }: CodeStepProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [trustDevice, setTrustDevice] = useState(true)
  const [wait, setWait] = useState(challenge.resendAfter)
  const verify = useVerifyCode({ beforeRedirect })
  const resend = useResendCode()

  // Обратный отсчёт до повторной отправки
  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const submit = (value = code) => {
    if (value.length !== 6 || verify.isPending) return
    setError(undefined)
    verify.mutate(
      { challengeId: challenge.challengeId, code: value, trustDevice },
      {
        onError: (err) => {
          setCode('')
          if (
            err instanceof ApiError &&
            (err.code === 'code_expired' || err.code === 'too_many_attempts' || err.code === 'rate_limited')
          ) {
            toast({ tone: 'error', title: err.message })
            onBack()
            return
          }
          setError(
            err instanceof ApiError ? (err.fields.code?.[0] ?? err.message) : 'Не удалось проверить код',
          )
          setAttempt((a) => a + 1)
        },
      },
    )
  }

  const sendAgain = () =>
    resend.mutate(challenge.challengeId, {
      onSuccess: ({ resendAfter }) => {
        setWait(resendAfter)
        toast({
          tone: 'success',
          title: 'Код отправлен ещё раз',
          description: `Проверьте ${challenge.email}`,
        })
      },
    })

  const { title, text } = copy[challenge.reason]

  return (
    <div className="code-step">
      <motion.div variants={fadeUp} className="code-step__head">
        <span className="code-step__mail" aria-hidden="true">
          <Icon name="mail" size={18} />
        </span>
        <h2>{title}</h2>
        <p>
          {text} <b>{challenge.email}</b>. Код действует {Math.round(challenge.expiresIn / 60)} минут.
        </p>
      </motion.div>

      <motion.div variants={fadeUp}>
        <OtpInput
          label="Код из письма"
          value={code}
          onChange={(v) => {
            setCode(v)
            if (error) setError(undefined)
          }}
          onComplete={submit}
          error={error}
          attempt={attempt}
          disabled={verify.isPending}
          autoFocus
        />
      </motion.div>

      <motion.div variants={fadeUp}>
        {/* «Запомнить устройство» бэкенд пока не умеет — галочка только на моках */}
        {env.mocks('auth') && (
          <Checkbox checked={trustDevice} onChange={(e) => setTrustDevice(e.target.checked)}>
            Запомнить это устройство — больше не спрашивать код здесь
          </Checkbox>
        )}
      </motion.div>

      <motion.div variants={fadeUp}>
        <Button
          variant="primary"
          size="lg"
          className="code-step__submit"
          loading={verify.isPending}
          disabled={code.length !== 6}
          onClick={() => submit()}
        >
          Подтвердить
        </Button>
      </motion.div>

      <motion.div variants={fadeUp} className="code-step__links">
        <button type="button" className="code-step__link" onClick={onBack}>
          ← {challenge.reason === 'email_verification' ? 'Изменить почту' : 'Другой аккаунт'}
        </button>
        <button
          type="button"
          className="code-step__link"
          disabled={wait > 0 || resend.isPending}
          onClick={sendAgain}
        >
          {wait > 0 ? `Отправить ещё раз через 0:${String(wait).padStart(2, '0')}` : 'Отправить код ещё раз'}
        </button>
      </motion.div>

      {env.mocks('auth') && (
        <motion.p variants={fadeUp} className="code-step__demo">
          Демо-режим: писем нет, код — <b>{MOCK_CODE}</b>
        </motion.p>
      )}
    </div>
  )
}

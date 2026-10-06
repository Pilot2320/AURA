import { motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { isEmailChallenge } from '@/entities/session'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, toast } from '@/shared/ui'
import { authErrorToFields } from '../lib/errors'
import {
  type FieldErrors,
  hasErrors,
  validateEmail,
  validateNickname,
  validatePassword,
} from '../lib/validation'
import { type SignInOptions, useRegister } from '../model/useAuth'
import { EmailCodeForm } from './EmailCodeForm'
import { PasswordStrength } from './PasswordStrength'

type Fields = 'nickname' | 'email' | 'password'

/** Поля появляются каскадом, если родитель задаёт variants hidden → visible со staggerChildren */
export function RegisterForm({ beforeRedirect }: SignInOptions) {
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors<Fields>>({})
  const [attempt, setAttempt] = useState(0)
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const register = useRegister({ beforeRedirect })

  const fail = (next: FieldErrors<Fields>) => {
    setErrors(next)
    setAttempt((a) => a + 1)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = {
      nickname: validateNickname(nickname),
      email: validateEmail(email),
      password: validatePassword(password, { signup: true }),
    }
    if (hasErrors(next)) return fail(next)
    setErrors({})
    register.mutate(
      { nickname: nickname.trim(), email: email.trim(), password },
      {
        onSuccess: (result) => {
          if (isEmailChallenge(result)) setChallengeId(result.challengeId)
        },
        onError: (err) => {
          const fields = authErrorToFields(err, 'password')
          if (fields) return fail(fields)
          toast({
            tone: 'error',
            title: 'Не удалось создать аккаунт',
            description: err instanceof Error ? err.message : 'Сервер не отвечает. Попробуйте ещё раз.',
          })
        },
      },
    )
  }

  if (challengeId) {
    return (
      <EmailCodeForm
        challengeId={challengeId}
        email={email.trim()}
        purpose="register"
        beforeRedirect={beforeRedirect}
        onBack={() => setChallengeId(null)}
      />
    )
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <motion.div variants={fadeUp}>
        <Field
          label="Ник"
          autoComplete="username"
          placeholder="maxwell"
          maxLength={24}
          value={nickname}
          onChange={(e) => setNickname(e.target.value)}
          error={errors.nickname}
          attempt={attempt}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Field
          label="Почта"
          type="email"
          autoComplete="email"
          placeholder="you@clan.gg"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
          attempt={attempt}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Field
          label="Пароль"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          attempt={attempt}
          hint={password ? <PasswordStrength password={password} /> : 'Минимум 8 символов'}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={register.isPending}
          className="auth-form__submit"
        >
          Создать аккаунт
        </Button>
      </motion.div>
    </form>
  )
}

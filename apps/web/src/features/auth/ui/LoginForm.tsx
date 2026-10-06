import { motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { isEmailChallenge } from '@/entities/session'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, toast } from '@/shared/ui'
import { authErrorToFields } from '../lib/errors'
import { type FieldErrors, hasErrors, validateEmail, validatePassword } from '../lib/validation'
import { type SignInOptions, useLogin } from '../model/useAuth'
import { EmailCodeForm } from './EmailCodeForm'

type Fields = 'email' | 'password'

/** Поля появляются каскадом, если родитель задаёт variants hidden → visible со staggerChildren */
export function LoginForm({ beforeRedirect }: SignInOptions) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors<Fields>>({})
  const [attempt, setAttempt] = useState(0)
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const login = useLogin({ beforeRedirect })

  const fail = (next: FieldErrors<Fields>) => {
    setErrors(next)
    setAttempt((a) => a + 1)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = { email: validateEmail(email), password: validatePassword(password) }
    if (hasErrors(next)) return fail(next)
    setErrors({})
    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: (result) => {
          if (isEmailChallenge(result)) setChallengeId(result.challengeId)
        },
        onError: (err) => {
          const fields = authErrorToFields(err, 'password')
          if (fields) return fail(fields)
          toast({
            tone: 'error',
            title: 'Не удалось войти',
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
        purpose="login"
        beforeRedirect={beforeRedirect}
        onBack={() => setChallengeId(null)}
      />
    )
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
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
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          attempt={attempt}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={login.isPending}
          className="auth-form__submit"
        >
          Войти
        </Button>
      </motion.div>
    </form>
  )
}

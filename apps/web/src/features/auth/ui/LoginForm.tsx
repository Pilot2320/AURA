import { m as motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { ApiError } from '@/shared/api'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, toast } from '@/shared/ui'
import { authErrorToFields } from '../lib/errors'
import { type FieldErrors, hasErrors, validateEmail, validatePassword } from '../lib/validation'
import { type SignInOptions, useLogin } from '../model/useAuth'

type Fields = 'email' | 'password'

/** Поля появляются каскадом, если родитель задаёт variants hidden → visible со staggerChildren */
export function LoginForm({
  beforeRedirect,
  onChallenge,
  initialEmail,
  onRecover,
}: SignInOptions & { initialEmail: string; onRecover: (email: string) => void }) {
  const [email, setEmail] = useState(initialEmail)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors<Fields>>({})
  const [attempt, setAttempt] = useState(0)
  const login = useLogin({ beforeRedirect, onChallenge })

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
        onError: (err) => {
          const fields = authErrorToFields(err, 'password')
          if (fields) return fail(fields)
          // Бан (#41): срок и причину присылает сервер
          if (err instanceof ApiError && err.code === 'banned') {
            return toast({ tone: 'error', title: 'Аккаунт заблокирован', description: err.message }, 10_000)
          }
          toast({
            tone: 'error',
            title: 'Не удалось войти',
            description: 'Сервер не отвечает. Можно повторить попытку.',
          })
        },
      },
    )
  }

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      <motion.div variants={fadeUp}>
        <Field
          label="Почта"
          type="email"
          name="email"
          autoComplete="username"
          placeholder="name@example.com"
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
          name="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
          attempt={attempt}
        />
      </motion.div>
      <motion.div variants={fadeUp}>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={login.isPending}
          onClick={() => onRecover(email.trim())}
        >
          Восстановить пароль
        </Button>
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

import { m as motion } from 'motion/react'
import { type FormEvent, useState } from 'react'
import { fadeUp } from '@/shared/lib/motion'
import { Button, Field, toast } from '@/shared/ui'
import { authErrorToFields } from '../lib/errors'
import { registrationReferral } from '../lib/referral'
import {
  type FieldErrors,
  hasErrors,
  validateEmail,
  validateNickname,
  validatePassword,
} from '../lib/validation'
import { type SignInOptions, useRegister } from '../model/useAuth'
import { PasswordStrength } from './PasswordStrength'

type Fields = 'nickname' | 'email' | 'password'

/** Поля появляются каскадом, если родитель задаёт variants hidden → visible со staggerChildren */
export function RegisterForm({ beforeRedirect, onChallenge }: SignInOptions) {
  const [nickname, setNickname] = useState('')
  const [referralCode] = useState(registrationReferral)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<FieldErrors<Fields>>({})
  const [attempt, setAttempt] = useState(0)
  const register = useRegister({ beforeRedirect, onChallenge })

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
      { nickname: nickname.trim(), email: email.trim(), password, ...(referralCode ? { referralCode } : {}) },
      {
        onError: (err) => {
          const fields = authErrorToFields(err, 'password')
          if (fields) return fail(fields)
          toast({
            tone: 'error',
            title: 'Не удалось создать аккаунт',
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
          label="Ник"
          name="nickname"
          // Не username: менеджер паролей считает такое поле логином и вставляет туда почту
          autoComplete="nickname"
          placeholder="Ник в AURA"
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
          name="email"
          // Логин для менеджера паролей — почта: сохранит пару «почта + пароль» и подставит её во входе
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
          name="new-password"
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

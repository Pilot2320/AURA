import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { Button, Field, Icon, OtpInput } from '@/shared/ui'
import { hasErrors, validateEmail, validatePassword } from '../lib/validation'
import { PasswordStrength } from './PasswordStrength'
import './PasswordRecovery.css'

type RecoveryProps = {
  onBack: () => void
  error?: string
} & (
  | {
      step: 'email'
      initialEmail?: string
      pending?: boolean
      onRequest: (email: string) => void
    }
  | {
      step: 'password'
      email: string
      /** Absolute timestamps supplied by the recovery controller. */
      expiresAt: number
      resendAvailableAt: number
      codeLength?: number
      pending?: 'confirm' | 'resend'
      codeError?: string
      onConfirm: (values: { code: string; newPassword: string }) => void
      onResend: () => void
      onChangeEmail: () => void
    }
  | { step: 'success' }
)

const steps = [
  { id: 'email', label: 'Почта' },
  { id: 'password', label: 'Новый пароль' },
  { id: 'success', label: 'Готово' },
] as const
const titles = {
  email: 'Восстановление пароля',
  password: 'Код и новый пароль',
  success: 'Пароль обновлён',
}

/** Presentation only. The API controller owns delivery, challenge state and confirmed success. */
export function PasswordRecovery(props: RecoveryProps) {
  const titleId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const active = steps.findIndex((step) => step.id === props.step)
  // biome-ignore lint/correctness/useExhaustiveDependencies: move focus to the heading after each recovery step change
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [props.step])

  return (
    <section className="recovery" aria-labelledby={titleId}>
      <ol className="recovery__steps" aria-label="Этапы восстановления">
        {steps.map((step, index) => (
          <li
            key={step.id}
            aria-current={index === active ? 'step' : undefined}
            data-complete={index < active || undefined}
          >
            <span aria-hidden="true">{index < active ? <Icon name="check" size={14} /> : index + 1}</span>
            {step.label}
          </li>
        ))}
      </ol>
      <header className="recovery__head">
        <span className="recovery__symbol" data-success={props.step === 'success' || undefined}>
          <Icon name={props.step === 'success' ? 'check' : 'lock'} size={24} />
        </span>
        <h2 id={titleId} ref={heading} tabIndex={-1}>
          {titles[props.step]}
        </h2>
      </header>
      {props.step === 'email' && <RecoveryEmail key="email" {...props} />}
      {props.step === 'password' && <RecoveryPassword key={props.email} {...props} />}
      {props.step === 'success' && (
        <>
          <p className="recovery__note" role="status">
            Для входа нужен новый пароль. Прежние сеансы завершены.
          </p>
          <Button variant="primary" icon="leave" className="recovery__submit" onClick={props.onBack}>
            Перейти ко входу
          </Button>
        </>
      )}
    </section>
  )
}

function RecoveryEmail({
  initialEmail = '',
  pending,
  error,
  onRequest,
  onBack,
}: Extract<RecoveryProps, { step: 'email' }>) {
  const [email, setEmail] = useState(initialEmail)
  const [emailError, setEmailError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (pending) return
    const problem = validateEmail(email)
    setEmailError(problem)
    setAttempt((value) => value + 1)
    if (!problem) onRequest(email.trim())
  }

  return (
    <form className="recovery__form" onSubmit={submit} noValidate aria-busy={pending || undefined}>
      <p className="recovery__note">
        Если аккаунт с этой почтой существует и почта подтверждена, придёт письмо с кодом восстановления.
      </p>
      <Field
        label="Почта аккаунта"
        type="email"
        name="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder="name@example.com"
        value={email}
        disabled={pending}
        error={emailError}
        attempt={attempt}
        onChange={(event) => {
          setEmail(event.target.value)
          setEmailError(undefined)
        }}
      />
      {error && (
        <p className="recovery__error" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" variant="primary" icon="mail" className="recovery__submit" loading={pending}>
        Получить код
      </Button>
      {pending && (
        <p className="recovery__note" role="status">
          Запрос письма…
        </p>
      )}
      <Button variant="ghost" icon="back" disabled={pending} onClick={onBack}>
        Вернуться ко входу
      </Button>
    </form>
  )
}

function RecoveryPassword(props: Extract<RecoveryProps, { step: 'password' }>) {
  const { email, expiresAt, resendAvailableAt, codeLength = 6, pending, error, codeError } = props
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [errors, setErrors] = useState<{ code?: string; password?: string; confirmation?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(Date.now)
  const remaining = Math.max(0, Math.ceil((resendAvailableAt - now) / 1000))
  const expired = now >= expiresAt
  const wait = `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`

  useEffect(() => {
    const update = () => setNow(Date.now())
    update()
    const timer = setInterval(update, 1000)
    return () => clearInterval(timer)
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (pending) return
    const submittedAt = Date.now()
    if (submittedAt >= expiresAt) {
      setNow(submittedAt)
      return
    }
    const next = {
      code: code.length !== codeLength || /\D/.test(code) ? `Нужен код из ${codeLength} цифр` : undefined,
      password: validatePassword(password, { signup: true }),
      confirmation: !confirmation
        ? 'Нужно подтверждение пароля'
        : confirmation !== password
          ? 'Пароли не совпадают'
          : undefined,
    }
    setErrors(next)
    setAttempt((value) => value + 1)
    if (!hasErrors(next)) props.onConfirm({ code, newPassword: password })
  }

  return (
    <form className="recovery__form" onSubmit={submit} noValidate aria-busy={!!pending || undefined}>
      <p className="recovery__note">
        Код из письма для <b>{email}</b>. При отсутствии письма можно проверить папку «Спам» или запросить
        новый код.
      </p>
      <OtpInput
        label="Код восстановления"
        value={code}
        length={codeLength}
        disabled={!!pending}
        error={errors.code ?? codeError}
        attempt={attempt}
        onChange={(value) => {
          setCode(value)
          setErrors((current) => ({ ...current, code: undefined }))
        }}
      />
      {expired && (
        <p className="recovery__error" role="alert">
          Срок действия кода истёк. Нужен новый код.
        </p>
      )}
      <div className="recovery__resend">
        <Button
          size="sm"
          variant="ghost"
          disabled={remaining > 0 || !!pending}
          loading={pending === 'resend'}
          onClick={() => {
            if (Date.now() >= resendAvailableAt && !pending) props.onResend()
          }}
        >
          {remaining > 0 ? `Повторить через ${wait}` : 'Отправить код повторно'}
        </Button>
        <Button size="sm" variant="ghost" disabled={!!pending} onClick={props.onChangeEmail}>
          Изменить почту
        </Button>
      </div>
      <Field
        label="Новый пароль"
        type="password"
        name="new-password"
        autoComplete="new-password"
        value={password}
        disabled={!!pending}
        hint={password ? <PasswordStrength password={password} /> : 'Минимум 8 символов'}
        error={errors.password}
        attempt={attempt}
        onChange={(event) => {
          setPassword(event.target.value)
          setErrors((current) => ({ ...current, password: undefined, confirmation: undefined }))
        }}
      />
      <Field
        label="Подтверждение нового пароля"
        type="password"
        name="new-password-confirmation"
        autoComplete="new-password"
        value={confirmation}
        disabled={!!pending}
        error={errors.confirmation}
        attempt={attempt}
        onChange={(event) => {
          setConfirmation(event.target.value)
          setErrors((current) => ({ ...current, confirmation: undefined }))
        }}
      />
      {error && (
        <p className="recovery__error" role="alert">
          {error}
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        icon="lock"
        className="recovery__submit"
        loading={pending === 'confirm'}
        disabled={!!pending || expired}
      >
        Сохранить новый пароль
      </Button>
      {pending && (
        <p className="recovery__note" role="status">
          {pending === 'confirm' ? 'Сохранение пароля…' : 'Запрос нового кода…'}
        </p>
      )}
      <Button variant="ghost" icon="back" disabled={!!pending} onClick={props.onBack}>
        Вернуться ко входу
      </Button>
    </form>
  )
}

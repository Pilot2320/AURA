import type { EmailChallenge } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { authApi, useSession } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { useSettingsDraft, useSettingsExit } from '@/shared/lib/settings'
import { Button, Field, OtpInput, SettingsGroup, SettingsRow, Switch, toast } from '@/shared/ui'
import { useLogout } from '../model/useAuth'
import { useLoginTwoFactor } from '../model/useLoginTwoFactor'

/** Текст ошибки поля из ответа сервиса (422) или общий */
const fieldError = (err: unknown, field: string) =>
  err instanceof ApiError
    ? (err.fields[field]?.[0] ?? err.message)
    : 'Сервер не отвечает. Попробуйте ещё раз.'

/** Смена почты: новый адрес и пароль → код на новый адрес → почта сменилась, сеанс обновился */
function ChangeEmail() {
  const accountId = useSession((state) => state.user?.id)
  const qc = useQueryClient()
  const signIn = useSession((s) => s.signIn)
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [challenge, setChallenge] = useState<EmailChallenge>()
  const [code, setCode] = useState('')
  const [error, setError] = useState<{ email?: string; password?: string; code?: string }>({})
  const [attempt, setAttempt] = useState(0)

  const start = useMutation({
    mutationFn: () => authApi.changeEmail(email.trim(), password),
    onSuccess: (c) => {
      setChallenge(c)
      setError({})
    },
    onError: (err) => {
      setError(
        err instanceof ApiError && err.status === 401
          ? { password: 'Неверный пароль' }
          : err instanceof ApiError && err.status === 409
            ? { email: 'Эта почта уже занята' }
            : { email: fieldError(err, 'email') },
      )
      setAttempt((n) => n + 1)
    },
  })
  const verify = useMutation({
    mutationFn: (value: string) => authApi.verify({ challengeId: challenge?.challengeId ?? '', code: value }),
    onSuccess: (result) => {
      if (useSession.getState().user?.id !== accountId) return
      if (result.status === 'ok') signIn(result)
      void qc.invalidateQueries({ queryKey: ['users'] })
      toast({ tone: 'success', title: 'Почта изменена', description: email.trim() })
      setOpen(false)
      setChallenge(undefined)
      setEmail('')
      setPassword('')
      setCode('')
    },
    onError: () => {
      setError({ code: 'Код не подошёл или устарел' })
      setAttempt((n) => n + 1)
    },
  })

  useSettingsDraft(
    'Смена почты',
    open && (!!email || !!password || !!code || !!challenge),
    start.isPending || verify.isPending,
  )
  const cancel = () => {
    setOpen(false)
    setEmail('')
    setPassword('')
    setCode('')
    setChallenge(undefined)
    setError({})
  }

  if (!open) {
    return (
      <Button size="sm" onClick={() => setOpen(true)}>
        Сменить
      </Button>
    )
  }
  if (challenge) {
    return (
      <div className="account-set__form">
        <p className="account-set__note">
          Код отправлен на {email.trim()}. Введите его, чтобы подтвердить новый адрес.
        </p>
        <OtpInput
          label="Код из письма"
          value={code}
          onChange={setCode}
          onComplete={(value) => verify.mutate(value)}
          error={error.code}
          attempt={attempt}
          disabled={verify.isPending}
          autoFocus
        />
        <span className="account-set__actions">
          <Button
            size="sm"
            variant="ghost"
            disabled={verify.isPending}
            onClick={() => void authApi.resend(challenge.challengeId)}
          >
            Отправить ещё раз
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={verify.isPending}
            onClick={() => setChallenge(undefined)}
          >
            Назад
          </Button>
          <Button size="sm" variant="ghost" disabled={verify.isPending} onClick={cancel}>
            Отменить смену почты
          </Button>
        </span>
      </div>
    )
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) return
    start.mutate()
  }
  return (
    <form className="account-set__form" onSubmit={submit}>
      <Field
        label="Новая почта"
        type="email"
        autoComplete="email"
        placeholder="name@example.com"
        value={email}
        disabled={start.isPending}
        onChange={(e) => setEmail(e.target.value)}
        error={error.email}
        attempt={attempt}
        autoFocus
      />
      <Field
        label="Текущий пароль"
        type="password"
        autoComplete="current-password"
        value={password}
        disabled={start.isPending}
        onChange={(e) => setPassword(e.target.value)}
        error={error.password}
        attempt={attempt}
      />
      <span className="account-set__actions">
        <Button size="sm" variant="ghost" disabled={start.isPending} onClick={cancel}>
          Отмена
        </Button>
        <Button type="submit" size="sm" variant="primary" loading={start.isPending}>
          Прислать код
        </Button>
      </span>
    </form>
  )
}

/** Смена пароля: остальные сеансы сервис завершает сам */
function ChangePassword() {
  const accountId = useSession((state) => state.user?.id)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState<{ current?: string; next?: string }>({})
  const [attempt, setAttempt] = useState(0)
  const change = useMutation({
    mutationFn: () => authApi.changePassword(current, next),
    onSuccess: () => {
      if (useSession.getState().user?.id !== accountId) return
      toast({
        tone: 'success',
        title: 'Пароль изменён',
        description: 'На других устройствах нужно войти заново.',
      })
      setCurrent('')
      setNext('')
      setError({})
    },
    onError: (err) => {
      setError(
        err instanceof ApiError && err.status === 401
          ? { current: 'Неверный текущий пароль' }
          : { next: fieldError(err, 'newPassword') },
      )
      setAttempt((n) => n + 1)
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (next.length < 8) {
      setError({ next: 'Не короче 8 символов' })
      setAttempt((n) => n + 1)
      return
    }
    change.mutate()
  }
  useSettingsDraft('Смена пароля', !!current || !!next, change.isPending)
  return (
    <form className="account-set__password" onSubmit={submit}>
      <Field
        label="Текущий пароль"
        type="password"
        autoComplete="current-password"
        value={current}
        disabled={change.isPending}
        onChange={(e) => setCurrent(e.target.value)}
        error={error.current}
        attempt={attempt}
      />
      <Field
        label="Новый пароль"
        type="password"
        autoComplete="new-password"
        value={next}
        disabled={change.isPending}
        onChange={(e) => setNext(e.target.value)}
        error={error.next}
        attempt={attempt}
      />
      <Button type="submit" variant="primary" loading={change.isPending} disabled={!current || !next}>
        Сменить пароль
      </Button>
      {(current || next) && (
        <Button
          variant="ghost"
          disabled={change.isPending}
          onClick={() => {
            setCurrent('')
            setNext('')
            setError({})
          }}
        >
          Отменить изменения
        </Button>
      )}
    </form>
  )
}

/** Удаление аккаунта: подтверждение паролем; капитану клана сервис не даст (409) */
function DeleteAccount() {
  const accountId = useSession((state) => state.user?.id)
  const navigate = useNavigate()
  const signOut = useSession((s) => s.signOut)
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const remove = useMutation({
    mutationFn: () => authApi.deleteAccount(password),
    onSuccess: () => {
      if (useSession.getState().user?.id !== accountId) return
      signOut()
      toast({ tone: 'success', title: 'Аккаунт удалён' })
      void navigate({ to: '/login' })
    },
    onError: (err) => {
      setError(
        err instanceof ApiError && err.status === 409
          ? 'Вы капитан клана — сначала передайте капитанство в настройках клана'
          : err instanceof ApiError && err.status === 401
            ? 'Неверный пароль'
            : fieldError(err, 'password'),
      )
      setAttempt((n) => n + 1)
    },
  })
  useSettingsDraft('Подтверждение удаления аккаунта', open && !!password, remove.isPending)
  if (!open) {
    return (
      <Button size="sm" variant="danger" onClick={() => setOpen(true)}>
        Удалить
      </Button>
    )
  }
  return (
    <form
      className="account-set__form"
      onSubmit={(e) => {
        e.preventDefault()
        if (password) remove.mutate()
      }}
    >
      <Field
        label="Пароль для подтверждения"
        type="password"
        autoComplete="current-password"
        value={password}
        disabled={remove.isPending}
        onChange={(e) => setPassword(e.target.value)}
        error={error}
        attempt={attempt}
        autoFocus
      />
      <span className="account-set__actions">
        <Button
          size="sm"
          variant="ghost"
          disabled={remove.isPending}
          onClick={() => {
            setOpen(false)
            setPassword('')
            setError(undefined)
          }}
        >
          Отмена
        </Button>
        <Button type="submit" size="sm" variant="danger" loading={remove.isPending} disabled={!password}>
          Удалить навсегда
        </Button>
      </span>
    </form>
  )
}

/** Раздел «Аккаунт»: почта, пароль, код при входе, сеансы и удаление (auth и core, бэкенд 0.1.8) */
export function AccountSettings() {
  const exit = useSettingsExit()
  const twoFactor = useLoginTwoFactor()
  useSettingsDraft('Код при входе', false, twoFactor.pending)
  const logout = useLogout()
  const logoutAll = useMutation({
    mutationFn: authApi.logoutAll,
    onSuccess: () =>
      toast({
        tone: 'success',
        title: 'Другие сеансы завершены',
        description: 'Здесь вы остались в аккаунте.',
      }),
    onError: () => toast({ tone: 'error', title: 'Не получилось', description: 'Попробуйте ещё раз.' }),
  })

  return (
    <>
      <SettingsGroup title="Вход" description="Почта и пароль — то, с чем вы входите в AURA.">
        <SettingsRow
          label="Почта"
          description="Пришлём код на новый адрес, старый перестанет работать."
          stack
        >
          <ChangeEmail />
        </SettingsRow>
        <SettingsRow
          label="Пароль"
          description="Не короче 8 символов. Другие устройства выйдут из аккаунта."
          stack
        >
          <ChangePassword />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Безопасность">
        <SettingsRow
          label="Код при входе"
          description="С нового устройства попросим код из письма — даже если пароль утёк, аккаунт не угонят."
        >
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={twoFactor.enabled}
              disabled={!twoFactor.loaded || twoFactor.pending}
              onChange={(v) => void twoFactor.set(v)}
            />
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Сеансы">
        <SettingsRow label="Выйти из аккаунта" description="Только на этом устройстве.">
          <Button size="sm" icon="leave" onClick={() => exit.request(() => void logout())}>
            Выйти
          </Button>
        </SettingsRow>
        <SettingsRow
          label="Выйти на всех устройствах"
          description="Если заходили с чужого компьютера или потеряли телефон. Здесь вы останетесь в аккаунте."
        >
          <Button size="sm" loading={logoutAll.isPending} onClick={() => logoutAll.mutate()}>
            Выйти везде
          </Button>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Опасная зона" tone="danger">
        <SettingsRow
          label="Удалить аккаунт"
          description="Профиль и сообщения удалятся навсегда. Кланы, где вы капитан, сначала передайте другому."
          stack
        >
          <DeleteAccount />
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

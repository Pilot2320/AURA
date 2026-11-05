import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { ApiError } from '@/shared/api'
import { Button, Field, Segmented, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import {
  type ModeratedUser,
  type ModerationAction,
  moderationApi,
  moderationQueries,
} from '../api/moderationApi'

type Term = 'day' | 'week' | 'month' | 'forever'

const TERMS: ReadonlyArray<{ value: Term; label: string }> = [
  { value: 'day', label: 'Сутки' },
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'forever', label: 'Навсегда' },
]

const DAYS: Record<Exclude<Term, 'forever'>, number> = { day: 1, week: 7, month: 30 }

const untilOf = (term: Term) =>
  term === 'forever' ? null : new Date(Date.now() + DAYS[term] * 86_400_000).toISOString()

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

const errorText = (err: unknown, field?: string) =>
  err instanceof ApiError
    ? err.status === 403
      ? 'Действие недоступно для своего аккаунта, разработчика AURA или без необходимых прав'
      : ((field && err.fields[field]?.[0]) ?? err.message)
    : 'Сервер не отвечает. Можно повторить попытку.'

const banText = (u: ModeratedUser) =>
  !u.banned
    ? 'Не заблокирован'
    : `Заблокирован ${u.bannedUntil ? `до ${dateTime(u.bannedUntil)}` : 'навсегда'}${u.banReason ? ` · ${u.banReason}` : ''}`

const ACTION_TEXT: Record<ModerationAction['action'], string> = {
  ban: 'забанил',
  unban: 'снял бан с',
  delete: 'удалил аккаунт',
}

/**
 * Модерация для разработчиков AURA (#41): игрок по точному нику, бан на срок с причиной, снять бан, удалить аккаунт;
 * журнал действий. Раздел виден только разработчикам, но права проверяет сервер (core /admin/*, AURA_TEAM)
 */
export function ModerationSettings() {
  const qc = useQueryClient()
  const [nickname, setNickname] = useState('')
  const [player, setPlayer] = useState<ModeratedUser>()
  const [findError, setFindError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const find = useMutation({
    mutationFn: () => moderationApi.find(nickname),
    onMutate: () => setFindError(undefined),
    onSuccess: setPlayer,
    onError: (err) => {
      setPlayer(undefined)
      setFindError(
        err instanceof ApiError && err.status === 404 ? 'Игрока с таким ником нет' : errorText(err),
      )
      setAttempt((n) => n + 1)
    },
  })

  const done = (next?: ModeratedUser) => {
    setPlayer(next)
    void qc.invalidateQueries({ queryKey: moderationQueries.actions().queryKey })
  }

  const onFind = (e: FormEvent) => {
    e.preventDefault()
    if (nickname.trim()) find.mutate()
  }

  return (
    <>
      <SettingsGroup title="Игрок">
        <SettingsRow
          label="Ник игрока"
          description="Точный, без учёта регистра. По части ника поиск не работает."
          stack
        >
          <form className="mod-find" onSubmit={onFind}>
            <Field
              label="Ник игрока"
              className="field--bare"
              placeholder="Точный ник"
              autoComplete="off"
              spellCheck={false}
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              error={findError}
              attempt={attempt}
            />
            <Button type="submit" size="sm" loading={find.isPending} disabled={!nickname.trim()}>
              Найти
            </Button>
          </form>
        </SettingsRow>
        {player && (
          <SettingsRow
            label={player.nickname}
            description={<span className={player.banned ? 'mod-ban--on' : undefined}>{banText(player)}</span>}
          />
        )}
      </SettingsGroup>

      {player && (
        <SettingsGroup
          title="Бан"
          description="Сессии игрока обрываются сразу, войти заново нельзя до конца срока. Действие попадёт в журнал."
        >
          {player.banned ? <Unban player={player} onDone={done} /> : <Ban player={player} onDone={done} />}
        </SettingsGroup>
      )}

      {player && (
        <SettingsGroup
          title="Опасная зона"
          tone="danger"
          description="Аккаунт и его данные удаляются без возможности вернуть. Кланы, где игрок капитан, переходят старшему офицеру, без офицеров — удаляются."
        >
          <Remove player={player} onDone={() => done(undefined)} />
        </SettingsGroup>
      )}

      <Log />
    </>
  )
}

function Ban({ player, onDone }: { player: ModeratedUser; onDone: (u: ModeratedUser) => void }) {
  const [term, setTerm] = useState<Term>('week')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const ban = useMutation({
    mutationFn: () => moderationApi.ban(player.id, reason.trim(), untilOf(term)),
    onSuccess: (u) => {
      toast({ tone: 'success', title: `${u.nickname} заблокирован`, description: banText(u) })
      onDone(u)
    },
    onError: (err) => {
      setError(errorText(err, 'reason'))
      setAttempt((n) => n + 1)
    },
  })
  return (
    <>
      <SettingsRow label="Срок">
        <Segmented label="Срок" options={TERMS} value={term} onChange={setTerm} />
      </SettingsRow>
      <SettingsRow label="Причина" description="Увидит игрок при попытке войти" stack>
        <form
          className="account-set__form"
          onSubmit={(e) => {
            e.preventDefault()
            if (reason.trim()) ban.mutate()
          }}
        >
          <Field
            label="Причина"
            className="field--bare"
            placeholder="Например: читы в турнире"
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            error={error}
            attempt={attempt}
          />
          <span className="account-set__actions">
            <Button
              type="submit"
              size="sm"
              variant="danger"
              loading={ban.isPending}
              disabled={!reason.trim()}
            >
              Забанить
            </Button>
          </span>
        </form>
      </SettingsRow>
    </>
  )
}

function Unban({ player, onDone }: { player: ModeratedUser; onDone: (u: ModeratedUser) => void }) {
  const unban = useMutation({
    mutationFn: () => moderationApi.unban(player.id),
    onSuccess: (u) => {
      toast({ tone: 'success', title: `Бан снят: ${u.nickname}` })
      onDone(u)
    },
    onError: (err) => toast({ tone: 'error', title: 'Не удалось снять бан', description: errorText(err) }),
  })
  return (
    <SettingsRow label="Снять бан" description="Игрок снова сможет войти">
      <Button size="sm" variant="ghost" loading={unban.isPending} onClick={() => unban.mutate()}>
        Снять бан
      </Button>
    </SettingsRow>
  )
}

/** Удаление в два шага: сначала причина и подтверждение, только потом запрос */
function Remove({ player, onDone }: { player: ModeratedUser; onDone: () => void }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const remove = useMutation({
    mutationFn: () => moderationApi.remove(player.id, reason.trim()),
    onSuccess: () => {
      toast({ tone: 'success', title: `Аккаунт ${player.nickname} удалён` })
      onDone()
    },
    onError: (err) => {
      setError(errorText(err, 'reason'))
      setAttempt((n) => n + 1)
    },
  })
  if (!open) {
    return (
      <SettingsRow label={`Удалить аккаунт ${player.nickname}`}>
        <Button size="sm" variant="danger" onClick={() => setOpen(true)}>
          Удалить
        </Button>
      </SettingsRow>
    )
  }
  return (
    <SettingsRow label={`Удалить аккаунт ${player.nickname}`} description="Причина попадёт в журнал" stack>
      <form
        className="account-set__form"
        onSubmit={(e) => {
          e.preventDefault()
          if (reason.trim()) remove.mutate()
        }}
      >
        <Field
          label="Причина"
          className="field--bare"
          placeholder="Причина удаления"
          maxLength={500}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          error={error}
          attempt={attempt}
          autoFocus
        />
        <span className="account-set__actions">
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Отмена
          </Button>
          <Button
            type="submit"
            size="sm"
            variant="danger"
            loading={remove.isPending}
            disabled={!reason.trim()}
          >
            Удалить навсегда
          </Button>
        </span>
      </form>
    </SettingsRow>
  )
}

function Log() {
  const { data, isPending, isError } = useQuery(moderationQueries.actions())
  return (
    <SettingsGroup title="Журнал" description="Последние 50 действий команды: кто, кого, когда и почему.">
      {isPending ? (
        <p className="account-set__note">Загружаем…</p>
      ) : isError ? (
        <p className="account-set__note">Журнал не загрузился</p>
      ) : data.length === 0 ? (
        <p className="account-set__note">Пока пусто</p>
      ) : (
        <ul className="mod-log">
          {data.map((a) => (
            <li key={a.id} className="mod-log__item">
              <span className="mod-log__what">
                <b>{a.actor.nickname ?? 'удалённый'}</b> {ACTION_TEXT[a.action]}{' '}
                <b>{a.target.nickname ?? '—'}</b>
                {a.action === 'ban' && (a.until ? ` до ${dateTime(a.until)}` : ' навсегда')}
              </span>
              {a.reason && <span className="mod-log__why">{a.reason}</span>}
              <time className="mod-log__at" dateTime={a.at}>
                {dateTime(a.at)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </SettingsGroup>
  )
}

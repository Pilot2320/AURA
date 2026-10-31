import type { EconomyAction, Tournament } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { economyQueries, parseAurons, useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop'
import { createTournament, tournamentKeys } from '@/entities/tournament'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { ShopDialog } from '@/features/shop'
import { ApiError } from '@/shared/api'
import { Button, Field, Select, SettingsRow, Switch, toast } from '@/shared/ui'
import './CreateTournamentForm.css'

const sizes = [4, 8, 16, 32].map((n) => ({ value: String(n), label: `${n} команд` }))

/** Значение для <input type="datetime-local"> — локальное время без секунд */
const localInput = (d: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Завтра в 19:00 — разумное время по умолчанию */
const tomorrowEvening = () => {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(19, 0, 0, 0)
  return localInput(d)
}

/**
 * Новый турнир клана (капитан и офицеры): название, старт, сколько команд, приз.
 * Плитка с отсчётом появится у всех участников сразу (tournament:changed).
 */
export function CreateTournamentForm({
  guildId,
  onCreated,
}: {
  guildId: string
  onCreated: (t: Tournament) => void
}) {
  const qc = useQueryClient()
  const [title, setTitle] = useState('')
  const [startsAt, setStartsAt] = useState(tomorrowEvening)
  const [teamsMax, setTeamsMax] = useState('8')
  const [prize, setPrize] = useState('')
  const uid = useSession((s) => s.user?.id ?? '')
  const wallet = useQuery(economyQueries.wallet(uid))
  const cap = useQuery(shopQueries.capabilities(uid))
  const [amount, setAmount] = useState('0')
  const [sponsored, setSponsored] = useState(false)
  const [confirm, setConfirm] = useState<Extract<EconomyAction, { kind: 'tournament' }> | null>(null)
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const operation = useEconomyOperation()
  const delivered = useRef('')
  const aurons = amount.trim() === '0' || !amount.trim() ? 0 : parseAurons(amount)
  const sponsor = sponsored && cap.data?.manageShop === true && !cap.isError
  const balance = wallet.isError ? undefined : wallet.data?.balance
  const remaining = balance === undefined || aurons === null ? undefined : balance - (sponsor ? 0 : aurons)
  const blocked = !!pending || operation.isPending || !!storageError
  useEffect(() => {
    const result = operation.data?.tournament
    if (result && delivered.current !== result.id) {
      delivered.current = result.id
      onCreated(result)
    }
  }, [operation.data, onCreated])
  const [errors, setErrors] = useState<{
    title?: string
    startsAt?: string
    prize?: string
    amount?: string
  }>({})
  const [attempt, setAttempt] = useState(0)

  const create = useMutation({
    mutationFn: () =>
      createTournament(guildId, {
        title: title.trim(),
        startsAt: new Date(startsAt).toISOString(),
        teamsMax: Number(teamsMax),
        prize: prize.trim(),
      }),
    onSuccess: (t) => {
      qc.setQueryData(tournamentKeys.upcoming(guildId), t)
      toast({ tone: 'success', title: 'Турнир создан', description: t.title })
      onCreated(t)
    },
    onError: (err) => {
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        setErrors({
          title: err.fields.title?.[0],
          startsAt: err.fields.startsAt?.[0],
          prize: err.fields.prize?.[0],
        })
        setAttempt((n) => n + 1)
      } else toast({ tone: 'error', title: 'Турнир не создан', description: err.message })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = {
      title: title.trim().length < 3 ? 'От 3 до 60 символов' : undefined,
      startsAt: !startsAt || new Date(startsAt) <= new Date() ? 'Старт должен быть в будущем' : undefined,
      prize: prize.trim() ? undefined : 'Укажите приз — хотя бы «Роль чемпиона»',
      amount:
        aurons === null
          ? 'Целое число от 0 до 1 000 000'
          : aurons > 0 && !sponsor && (!wallet.data || wallet.isError)
            ? 'Сначала загрузите актуальный баланс'
            : aurons > 0 && !sponsor && aurons > (wallet.data?.balance ?? 0)
              ? 'На балансе недостаточно Ауронов'
              : undefined,
    }
    setErrors(next)
    setAttempt((n) => n + 1)
    if (next.title || next.startsAt || next.prize || next.amount || blocked || create.isPending) return
    if (aurons && aurons > 0)
      return setConfirm({
        kind: 'tournament',
        guildId,
        title: title.trim(),
        startsAt: new Date(startsAt).toISOString(),
        teamsMax: Number(teamsMax),
        prize: prize.trim(),
        auronPrize: aurons,
        prizeSponsored: sponsor,
      })
    create.mutate()
  }

  return (
    <>
      <OperationStatus uid={uid} operation={operation} />
      {storageError && <p role="alert">{storageError}</p>}
      <form className="tour-form" onSubmit={submit}>
        <fieldset disabled={blocked || create.isPending}>
          <section className="tour-form__section" aria-labelledby="tour-details">
            <header>
              <span className="tour-form__step" aria-hidden="true">
                01
              </span>
              <div>
                <h2 id="tour-details">О турнире</h2>
                <p>Название, время старта и размер сетки.</p>
              </div>
            </header>
            <Field
              label="Название"
              placeholder="Название турнира"
              maxLength={60}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              error={errors.title}
              attempt={attempt}
            />
            <Field
              label="Начало"
              type="datetime-local"
              value={startsAt}
              min={localInput(new Date())}
              onChange={(e) => setStartsAt(e.target.value)}
              error={errors.startsAt}
              attempt={attempt}
            />
            <div className="tour-form__row">
              <span className="caps tour-form__label" id="tour-size">
                Команд
              </span>
              <Select aria-labelledby="tour-size" value={teamsMax} options={sizes} onChange={setTeamsMax} />
            </div>
          </section>
          <section className="tour-form__section" aria-labelledby="tour-reward">
            <header>
              <span className="tour-form__step" aria-hidden="true">
                02
              </span>
              <div>
                <h2 id="tour-reward">Награда победителю</h2>
                <p>Текстовый приз и необязательный фонд в Ауронах.</p>
              </div>
            </header>
            <Field
              label="Приз"
              placeholder="Что получит победитель"
              maxLength={60}
              value={prize}
              onChange={(e) => setPrize(e.target.value)}
              error={errors.prize}
              attempt={attempt}
            />
            <div className="tour-prize">
              <div>
                <span className="caps">Ваш баланс</span>
                <b>
                  {balance !== undefined ? `${balance.toLocaleString('ru')} А` : wallet.isPending ? '…' : '—'}
                </b>
              </div>
              <div>
                <span className="caps">
                  {remaining !== undefined && remaining < 0 ? 'Не хватает' : 'После резерва'}
                </span>
                <strong data-insufficient={remaining !== undefined && remaining < 0 ? '' : undefined}>
                  {remaining === undefined ? '—' : `${Math.abs(remaining).toLocaleString('ru')} А`}
                </strong>
              </div>
            </div>
            {wallet.isError && (
              <div role="status">
                <p>Баланс не загрузился. Турнир без Ауронов можно создать.</p>
                <Button onClick={() => void wallet.refetch()}>Обновить баланс</Button>
              </div>
            )}
            <Field
              label="Ауроны победителю"
              value={amount}
              inputMode="numeric"
              onChange={(e) => setAmount(e.target.value)}
              error={errors.amount}
              attempt={attempt}
              hint="0 — без денежного приза. Сумма будет зарезервирована при создании."
            />
            {cap.data?.manageShop && !cap.isError && (
              <SettingsRow
                label="Спонсорский приз AURA"
                description="Без списания с вашего кошелька. Разрешение проверяется сервером."
              >
                {(id) => (
                  <Switch checked={sponsor} onChange={setSponsored} labelledBy={id} disabled={blocked} />
                )}
              </SettingsRow>
            )}
            <p className="tour-prize__note">
              Денежный приз получает один зарегистрированный участник. Для командного турнира — выбранный
              капитан. При отмене обычный резерв возвращается создателю.
            </p>
          </section>
        </fieldset>
        <footer className="tour-form__actions">
          <p>
            {aurons && aurons > 0
              ? 'Перед созданием покажем сумму и попросим подтвердить приз.'
              : 'Без денежного приза: Ауроны с вашего баланса не списываются.'}
          </p>
          <Button
            type="submit"
            variant="primary"
            loading={create.isPending || operation.isPending}
            disabled={blocked}
          >
            Создать турнир
          </Button>
        </footer>
      </form>
      {confirm && (
        <ShopDialog title="Подтвердить призовой турнир" onClose={() => setConfirm(null)}>
          <div className="tour-confirm">
            <h3>{confirm.title}</h3>
            <b className="tour-confirm__amount">{confirm.auronPrize.toLocaleString('ru')} А</b>
            <p>
              {confirm.prizeSponsored
                ? 'Спонсорский приз AURA: средства будут выпущены одному победителю после завершения. Ваш баланс не списывается.'
                : 'Эта сумма сразу уйдёт с вашего кошелька в резерв. После завершения её получит один выбранный участник.'}
            </p>
            <p>
              Старт: {new Date(confirm.startsAt).toLocaleString('ru')} · {confirm.teamsMax} команд
            </p>
            <p>
              Новая подтверждённая заявка создаёт отдельный турнир и резерв. При потере ответа проверяйте
              прежний результат в кошельке.
            </p>
            <Button
              variant="primary"
              disabled={blocked}
              onClick={() => {
                operation.start(
                  uid,
                  confirm,
                  `Создать турнир «${confirm.title}» с призом ${confirm.auronPrize} А`,
                )
                setConfirm(null)
              }}
            >
              Подтвердить создание и приз
            </Button>
          </div>
        </ShopDialog>
      )}
    </>
  )
}

import type { User, Wallet } from '@aura/contracts'
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useEffect, useState } from 'react'
import { economyQueries, parseAurons, useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { Avatar } from '@/entities/user'
import { http } from '@/shared/api'
import { Button, Field, SettingsGroup, toast } from '@/shared/ui'
import { useEconomyOperation } from '../model/useEconomyOperation'
import { OperationStatus } from './OperationStatus'
import './economy.css'

const money = (value: number) => value.toLocaleString('ru-RU')
const reasons: Record<string, string> = {
  daily_login: 'Вход за день',
  daily_task: 'Ежедневное задание',
  referral: 'Приглашённый игрок',
  gift_sent: 'Подарок игроку',
  gift_received: 'Получен подарок',
  purchase: 'Покупка',
  case_open: 'Открытие кейса',
  case_duplicate_refund: 'Возврат за повторный приз',
  nickname: 'Смена ника',
  tournament_reserve: 'Резерв приза',
  tournament_refund: 'Возврат приза',
  tournament_prize: 'Победа в турнире',
}

function ResetClock({ wallet, refresh }: { wallet: Wallet; refresh: () => unknown }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    const reset = setTimeout(() => refresh(), Math.max(0, Date.parse(wallet.resetsAt) - Date.now()) + 250)
    return () => {
      clearInterval(timer)
      clearTimeout(reset)
    }
  }, [wallet.resetsAt, refresh])
  const seconds = Math.max(0, Math.ceil((Date.parse(wallet.resetsAt) - now) / 1000))
  return (
    <p className="economy-muted">
      Обновление заданий через {Math.floor(seconds / 3600)} ч {Math.floor((seconds % 3600) / 60)} мин · день
      по Москве
    </p>
  )
}

function GiftForm({
  me,
  wallet,
  disabled,
  send,
}: {
  me: User
  wallet: Wallet
  disabled: boolean
  send: (recipient: User, amount: number) => void
}) {
  const [nickname, setNickname] = useState('')
  const [amount, setAmount] = useState('')
  const [confirm, setConfirm] = useState(false)
  const lookup = useMutation({
    mutationFn: () => http<User>(`/users/by-nickname/${encodeURIComponent(nickname.trim())}`),
    retry: false,
  })
  const number = parseAurons(amount)
  const recipient = lookup.data
  const canSend =
    !!recipient && recipient.id !== me.id && number !== null && number <= wallet.balance && !disabled
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!recipient || number === null || !canSend) return
    if (!confirm) return setConfirm(true)
    send(recipient, number)
    setConfirm(false)
  }
  return (
    <SettingsGroup title="Подарить Ауроны" description="Получатель должен подтвердить почту в AURA.">
      <div className="economy-form">
        <div className="economy-inline">
          <Field
            label="Ник получателя"
            value={nickname}
            disabled={disabled || confirm || lookup.isPending}
            maxLength={24}
            onChange={(e) => {
              setNickname(e.target.value)
              lookup.reset()
            }}
          />
          <Button
            disabled={!nickname.trim() || disabled || confirm}
            loading={lookup.isPending}
            onClick={() => lookup.mutate()}
          >
            Найти игрока
          </Button>
        </div>
        {lookup.error && <p role="alert">{lookup.error.message}</p>}
        {recipient && (
          <div className="economy-inline">
            <Avatar user={recipient} size={36} card={false} />
            <b>{recipient.nickname}</b>
            {recipient.id === me.id && <span>Собственный аккаунт</span>}
          </div>
        )}
        <form onSubmit={submit} className="economy-form">
          <Field
            label="Сумма Ауронов"
            inputMode="numeric"
            value={amount}
            disabled={disabled || confirm}
            onChange={(e) => setAmount(e.target.value)}
            hint="Целое число от 1 до 1 000 000"
          />
          {amount && number === null && <p role="alert">Нужно целое число без дробей и сокращений.</p>}
          {number !== null && number > wallet.balance && <p role="alert">Недостаточно Ауронов.</p>}
          {confirm && recipient && number !== null && (
            <p>
              Подарить {money(number)} Ауронов игроку {recipient.nickname}? Перевод нельзя отменить.
            </p>
          )}
          <div className="economy-inline">
            <Button type="submit" variant="primary" disabled={!canSend}>
              {confirm ? 'Подтвердить подарок' : 'Продолжить'}
            </Button>
            {confirm && <Button onClick={() => setConfirm(false)}>Изменить</Button>}
          </div>
        </form>
      </div>
    </SettingsGroup>
  )
}

export function WalletSettings() {
  const me = useSession((s) => s.user)
  const uid = me?.id ?? ''
  const wallet = useQuery({ ...economyQueries.wallet(uid), refetchInterval: 30_000 })
  const history = useInfiniteQuery(economyQueries.history(uid))
  const referrals = useQuery(economyQueries.referrals(uid))
  const operation = useEconomyOperation()
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const disabled =
    !!pending || !!storageError || operation.isPending || !wallet.data?.verified || wallet.isError
  const referralUrl = referrals.data
    ? new URL(`/register?ref=${encodeURIComponent(referrals.data.code)}`, window.location.origin).href
    : ''
  if (!me) return null
  return (
    <div className="economy" data-testid="wallet">
      <OperationStatus uid={uid} operation={operation} />
      {storageError && <p role="alert">{storageError}</p>}
      <div className="economy-balance">
        <span>Баланс Ауронов</span>
        <strong>
          {wallet.data ? money(wallet.data.balance) : wallet.isError ? 'Недоступно' : 'Загружаем…'}
        </strong>
        <p>
          За первый вход в день — {wallet.data?.dailyLogin ?? '…'} Ауронов. Дополнительные награды — за
          задания.
        </p>
        <Button disabled={wallet.isFetching} onClick={() => void wallet.refetch()}>
          Обновить кошелёк
        </Button>
      </div>
      {wallet.isError && <p role="alert">Не удалось обновить кошелёк. {wallet.error.message}</p>}
      {wallet.data && (
        <>
          {!wallet.data.verified && <p role="alert">Для операций требуется подтверждение почты.</p>}
          <SettingsGroup title="Ежедневные задания">
            <ResetClock wallet={wallet.data} refresh={wallet.refetch} />
            <div className="economy-tasks">
              {wallet.data.tasks.map((task) => (
                <div className="economy-task" key={`${wallet.data.day}:${task.id}`}>
                  <div>
                    <b>{task.name}</b>
                    <p className="economy-muted">
                      {Math.min(task.progress, task.target)} / {task.target} · +{money(task.reward)} Ауронов
                    </p>
                  </div>
                  <Button
                    disabled={disabled || task.claimed || task.progress < task.target}
                    onClick={() => {
                      if (wallet.data)
                        operation.start(
                          uid,
                          { kind: 'claim', taskId: task.id, day: wallet.data.day },
                          `Награда: ${task.name} · ${wallet.data.day}`,
                        )
                    }}
                  >
                    {task.claimed ? 'Получено' : `Получить ${money(task.reward)}`}
                  </Button>
                </div>
              ))}
            </div>
          </SettingsGroup>
          <GiftForm
            me={me}
            wallet={wallet.data}
            disabled={disabled}
            send={(recipient, amount) =>
              operation.start(
                uid,
                { kind: 'gift', recipientId: recipient.id, amount },
                `Подарок ${recipient.nickname}: ${money(amount)} Ауронов`,
              )
            }
          />
        </>
      )}
      <SettingsGroup title="Пригласить друзей">
        {referrals.isPending && <p>Загружаем приглашение…</p>}
        {referrals.isError && (
          <>
            <p role="alert">{referrals.error.message}</p>
            <Button onClick={() => void referrals.refetch()}>Повторить загрузку приглашения</Button>
          </>
        )}
        {referrals.data && (
          <div className="economy-form">
            <p>
              Награда — {money(referrals.data.reward)} Ауронов. Друг подтверждает почту и возвращается спустя
              24 часа; начисление возможно со следующих московских суток после его возвращения.
            </p>
            <Field label="Реферальная ссылка" value={referralUrl} readOnly />
            <Button
              onClick={() =>
                void navigator.clipboard
                  .writeText(referralUrl)
                  .then(() => toast({ tone: 'success', title: 'Ссылка скопирована' }))
                  .catch(() =>
                    toast({
                      tone: 'error',
                      title:
                        'Автоматическое копирование недоступно. Ссылку можно выделить и скопировать вручную.',
                    }),
                  )
              }
            >
              Скопировать ссылку
            </Button>
            <div className="economy-inline">
              {(['pending', 'qualified', 'paid'] as const).map((status) => (
                <span key={status}>
                  {
                    {
                      pending: 'Ожидают возвращения',
                      qualified: 'Ожидают начисления',
                      paid: 'Награда получена',
                    }[status]
                  }
                  : {referrals.data.counts.find((c) => c.status === status)?.count ?? 0}
                </span>
              ))}
            </div>
          </div>
        )}
      </SettingsGroup>
      <SettingsGroup title="История Ауронов">
        {history.isPending && <p>Загружаем историю…</p>}
        {history.isError && (
          <>
            <p role="alert">{history.error.message}</p>
            <Button onClick={() => void history.refetch()}>Повторить загрузку истории</Button>
          </>
        )}
        {history.data && (
          <div className="economy-ledger">
            {history.data.pages
              .flatMap((p) => p.entries)
              .map((entry) => (
                <div className="economy-entry" key={entry.id}>
                  <div>
                    <b>{reasons[entry.reason] ?? 'Операция с Ауронами'}</b>
                    <p className="economy-muted">
                      {new Date(entry.created_at).toLocaleString('ru-RU')} · Остаток: {money(entry.balance)}
                    </p>
                  </div>
                  <strong data-positive={entry.delta > 0 || undefined}>
                    {entry.delta > 0 ? '+' : '−'}
                    {money(Math.abs(entry.delta))}
                  </strong>
                </div>
              ))}
            {history.data.pages.every((p) => !p.entries.length) && <p>Операций пока нет.</p>}
          </div>
        )}
        {history.hasNextPage && (
          <Button loading={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
            Показать ещё
          </Button>
        )}
      </SettingsGroup>
    </div>
  )
}

import type { Tournament, User } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { economyKeys } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { cancelTournament, finishTournament, tournamentKeys } from '@/entities/tournament'
import { Avatar } from '@/entities/user'
import { ApiError, http } from '@/shared/api'
import { Button, Field, Icon, toast } from '@/shared/ui'
import './TournamentManage.css'

type Step = 'menu' | 'finish' | 'cancel'

/**
 * Управление турниром для капитана и офицеров: завершить идущий (с победителем, если хотите) или отменить.
 * Оба действия — со вторым шагом-подтверждением прямо в меню: случайным нажатием турнир не потерять
 */
export function TournamentManage({ tournament, live }: { tournament: Tournament; live: boolean }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>('menu')
  const [winner, setWinner] = useState('')
  const [recipient, setRecipient] = useState<User | null>(null)
  const monetary = (tournament.auronPrize ?? 0) > 0
  const lookup = useMutation({
    mutationFn: () => http<User>(`/users/by-nickname/${encodeURIComponent(winner.trim())}`),
    onSuccess: setRecipient,
    onError: () => setRecipient(null),
    retry: false,
  })
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<CSSProperties>()

  // Меню — поверх страницы (портал): плитка обрезает всё, что выходит за её край. Встаёт под шестерёнкой.
  // Клик снаружи закрывает; composedPath, а не contains — кнопка шага уже убрана из DOM, когда событие всплывёт
  useEffect(() => {
    if (!open) return
    const place = () => {
      const r = trigger.current?.getBoundingClientRect()
      if (r) setPos({ top: r.bottom + 8, right: Math.max(12, window.innerWidth - r.right) })
    }
    place()
    const close = (e: MouseEvent) => {
      const path = e.composedPath()
      if (!path.some((el) => el === menu.current || el === trigger.current)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('click', close)
    document.addEventListener('keydown', esc)
    window.addEventListener('resize', place)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('resize', place)
    }
  }, [open])

  const done = (title: string) => {
    const queryKey = tournamentKeys.upcoming(tournament.guildId)
    qc.setQueryData<Tournament | null>(queryKey, (current) =>
      current?.id === tournament.id ? null : current,
    )
    void qc.invalidateQueries({ queryKey })
    const uid = useSession.getState().user?.id
    if (uid) void qc.invalidateQueries({ queryKey: economyKeys.all(uid) })
    setOpen(false)
    toast({ tone: 'success', title })
  }
  const failed = (title: string) => (err: unknown) =>
    toast({
      tone: 'error',
      title,
      description: err instanceof ApiError ? err.message : 'Можно повторить попытку.',
    })

  const cancel = useMutation({
    mutationFn: () => cancelTournament(tournament.id),
    onSuccess: () => done('Турнир отменён'),
    onError: failed('Не удалось подтвердить отмену турнира'),
  })
  const finish = useMutation({
    mutationFn: () => {
      if (monetary && !recipient) throw new Error('Нужен получатель приза.')
      return finishTournament(tournament.id, winner.trim() || undefined, monetary ? recipient?.id : undefined)
    },
    onSuccess: () =>
      done(winner.trim() ? `Турнир завершён · победитель ${winner.trim()}` : 'Турнир завершён'),
    onError: failed('Не удалось подтвердить завершение турнира'),
  })

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="tmanage__trigger"
        aria-label="Управление турниром"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setStep('menu')
          setOpen((v) => !v)
        }}
      >
        <Icon name="settings" size={15} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            className="menu tmanage__menu"
            role="menu"
            aria-label="Управление турниром"
            style={pos}
          >
            {step === 'menu' && (
              <>
                {live && (
                  <button type="button" role="menuitem" onClick={() => setStep('finish')}>
                    Завершить турнир
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="menu__danger"
                  onClick={() => setStep('cancel')}
                >
                  Отменить турнир
                </button>
              </>
            )}
            {step === 'finish' && (
              <form
                className="tmanage__confirm"
                onSubmit={(e) => {
                  e.preventDefault()
                  finish.mutate()
                }}
              >
                <b>Завершить «{tournament.title}»?</b>
                <Field
                  label="Победитель"
                  hint={
                    monetary
                      ? 'Ник зарегистрированного участника, который получит весь приз.'
                      : 'Необязательно — ник игрока или команда'
                  }
                  placeholder="Например, Night Raid"
                  maxLength={60}
                  value={winner}
                  disabled={lookup.isPending || finish.isPending}
                  onChange={(e) => {
                    setWinner(e.target.value)
                    setRecipient(null)
                    lookup.reset()
                  }}
                />
                {monetary && (
                  <>
                    <Button
                      size="sm"
                      disabled={!winner.trim()}
                      loading={lookup.isPending}
                      onClick={() => lookup.mutate()}
                    >
                      Найти получателя
                    </Button>
                    {lookup.error && <p role="alert">{lookup.error.message}</p>}
                    {recipient && (
                      <p>
                        <Avatar user={recipient} size={28} card={false} /> {recipient.nickname} получит{' '}
                        {tournament.auronPrize} Ауронов.
                      </p>
                    )}
                  </>
                )}
                <Button
                  type="submit"
                  size="sm"
                  variant="primary"
                  loading={finish.isPending}
                  disabled={monetary && !recipient}
                >
                  Завершить
                </Button>
              </form>
            )}
            {step === 'cancel' && (
              <div className="tmanage__confirm">
                <b>Отменить «{tournament.title}»?</b>
                <p>Сетка распустится, записавшиеся увидят, что турнира больше нет.</p>
                {monetary && (
                  <p>
                    {tournament.prizeSponsored
                      ? 'Спонсорский приз выпущен не будет.'
                      : `${tournament.auronPrize} Ауронов вернутся создателю турнира.`}
                  </p>
                )}
                <Button size="sm" variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
                  Да, отменить
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setStep('menu')}>
                  Назад
                </Button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}

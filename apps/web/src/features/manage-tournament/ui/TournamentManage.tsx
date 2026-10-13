import type { Tournament } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cancelTournament, finishTournament, tournamentKeys, tournamentStatus } from '@/entities/tournament'
import { ApiError } from '@/shared/api'
import { Button, Field, Icon, Soon, toast } from '@/shared/ui'
import './TournamentManage.css'

type Step = 'menu' | 'finish' | 'cancel'

/**
 * Сервер пока не умеет отменять и завершать турниры (#36). До тех пор пункты меню — с пометкой «скоро» и без
 * запросов; когда бэкенд готов — true, и шаги с подтверждением ниже заработают как есть
 */
const SERVER_READY = false

/** Сервер ещё не умеет — ответ «нет такого адреса» или «метод не поддерживается» */
const notReady = (err: unknown) => err instanceof ApiError && [404, 405, 501].includes(err.status)

/**
 * Управление турниром для капитана и офицеров: завершить идущий (с победителем, если хотите) или отменить.
 * Оба действия — со вторым шагом-подтверждением прямо в меню: случайным нажатием турнир не потерять
 */
export function TournamentManage({ tournament }: { tournament: Tournament }) {
  const qc = useQueryClient()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>('menu')
  const [winner, setWinner] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<CSSProperties>()
  const live = tournamentStatus(tournament) === 'live'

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
    qc.setQueryData(tournamentKeys.upcoming(tournament.guildId), null)
    setOpen(false)
    toast({ tone: 'success', title })
  }
  const failed = (title: string) => (err: unknown) =>
    toast({
      tone: 'error',
      title,
      description: notReady(err)
        ? 'Сервер пока этого не умеет — кнопка заработает с обновлением бэкенда.'
        : 'Попробуйте ещё раз.',
    })

  const cancel = useMutation({
    mutationFn: () => cancelTournament(tournament.id),
    onSuccess: () => done('Турнир отменён'),
    onError: failed('Турнир не отменён'),
  })
  const finish = useMutation({
    mutationFn: () => finishTournament(tournament.id, winner.trim() || undefined),
    onSuccess: () =>
      done(winner.trim() ? `Турнир завершён · победитель ${winner.trim()}` : 'Турнир завершён'),
    onError: failed('Турнир не завершён'),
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
                {(live || !SERVER_READY) && (
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!SERVER_READY}
                    onClick={() => setStep('finish')}
                  >
                    Завершить турнир
                    {!SERVER_READY && <Soon api="POST /tournaments/:id/finish, #36" />}
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  className="menu__danger"
                  disabled={!SERVER_READY}
                  onClick={() => setStep('cancel')}
                >
                  Отменить турнир
                  {!SERVER_READY && <Soon api="DELETE /tournaments/:id, #36" />}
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
                  hint="Необязательно — ник игрока или команда"
                  placeholder="Например, Night Raid"
                  maxLength={60}
                  value={winner}
                  onChange={(e) => setWinner(e.target.value)}
                />
                <Button type="submit" size="sm" variant="primary" loading={finish.isPending}>
                  Завершить
                </Button>
              </form>
            )}
            {step === 'cancel' && (
              <div className="tmanage__confirm">
                <b>Отменить «{tournament.title}»?</b>
                <p>Сетка распустится, записавшиеся увидят, что турнира больше нет.</p>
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

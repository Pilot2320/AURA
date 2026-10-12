import type { Tournament } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { createTournament, tournamentKeys } from '@/entities/tournament'
import { ApiError } from '@/shared/api'
import { Button, Field, Select, toast } from '@/shared/ui'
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
  const [errors, setErrors] = useState<{ title?: string; startsAt?: string; prize?: string }>({})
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
      } else toast({ tone: 'error', title: 'Турнир не создан', description: 'Попробуйте ещё раз.' })
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next = {
      title: title.trim().length < 3 ? 'От 3 до 60 символов' : undefined,
      startsAt: !startsAt || new Date(startsAt) <= new Date() ? 'Старт должен быть в будущем' : undefined,
      prize: prize.trim() ? undefined : 'Укажите приз — хотя бы «Роль чемпиона»',
    }
    setErrors(next)
    setAttempt((n) => n + 1)
    if (next.title || next.startsAt || next.prize) return
    create.mutate()
  }

  return (
    <form className="tour-form" onSubmit={submit}>
      <Field
        label="Название"
        placeholder="Название турнира"
        maxLength={60}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={errors.title}
        attempt={attempt}
        autoFocus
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
      <Field
        label="Приз"
        placeholder="Что получит победитель"
        maxLength={60}
        value={prize}
        onChange={(e) => setPrize(e.target.value)}
        error={errors.prize}
        attempt={attempt}
      />
      <Button type="submit" variant="primary" loading={create.isPending}>
        Создать турнир
      </Button>
    </form>
  )
}

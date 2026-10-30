import type { Tournament, TournamentStatus } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const tournamentKeys = {
  upcoming: (guildId: string) => ['tournament', guildId] as const,
}

export const tournamentQueries = {
  /** Ближайший турнир клана (ждёт старта или уже идёт) или null; обновляется событием tournament:changed */
  upcoming: (guildId: string) =>
    queryOptions({
      queryKey: tournamentKeys.upcoming(guildId),
      queryFn: () => http<Tournament | null>(`/guilds/${guildId}/tournaments/upcoming`),
    }),
}

export interface CreateTournamentRequest {
  title: string
  /** ISO, в будущем */
  startsAt: string
  teamsMax: number
  prize: string
}

/** Создать турнир (капитан и офицеры) */
export const createTournament = (guildId: string, body: CreateTournamentRequest) =>
  http<Tournament>(`/guilds/${guildId}/tournaments`, { method: 'POST', body: JSON.stringify(body) })

/** Отменить турнир (капитан и офицеры): сетка распускается, у участников плитка исчезает */
export const cancelTournament = (id: string) => http<void>(`/tournaments/${id}`, { method: 'DELETE' })

/** Завершить идущий турнир (капитан и офицеры); победитель — ник игрока или название команды */
export const finishTournament = (id: string, winner?: string, winnerUserId?: string) =>
  http<Tournament>(`/tournaments/${id}/finish`, {
    method: 'POST',
    body: JSON.stringify({ ...(winner ? { winner } : {}), ...(winnerUserId ? { winnerUserId } : {}) }),
  })

/** Ожидающий турнир становится live по времени, даже если ответ сервера был получен до старта. */
export function tournamentStatus(t: Tournament, now = Date.now()): TournamentStatus {
  if (t.status && t.status !== 'scheduled') return t.status
  return Date.parse(t.startsAt) > now ? 'scheduled' : 'live'
}

/** Записаться (true) или отменить запись (false) */
export const setTournamentJoined = (id: string, join: boolean) =>
  http<Tournament>(`/tournaments/${id}/join`, { method: join ? 'POST' : 'DELETE' })

/**
 * tournament:changed → плитка: сервис шлёт турнир без «записан ли я» (joined: false) — сохраняем свой;
 * другой турнир, начавшийся раньше текущего, становится ближайшим; завершённый или отменённый — уходит.
 */
export function applyTournamentChange(
  current: Tournament | null | undefined,
  change: Tournament,
): Tournament | null | undefined {
  const over = change.status === 'finished' || change.status === 'cancelled'
  if (current?.id === change.id) return over ? null : { ...change, joined: current.joined }
  if (over) return current
  if (!current || change.startsAt < current.startsAt) return change
  return current
}

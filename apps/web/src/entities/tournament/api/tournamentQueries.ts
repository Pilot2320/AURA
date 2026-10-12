import type { Tournament } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

export const tournamentKeys = {
  upcoming: (guildId: string) => ['tournament', guildId] as const,
}

export const tournamentQueries = {
  /** Ближайший ещё не начавшийся турнир клана или null; обновляется событием tournament:changed */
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

/** Записаться (true) или отменить запись (false) */
export const setTournamentJoined = (id: string, join: boolean) =>
  http<Tournament>(`/tournaments/${id}/join`, { method: join ? 'POST' : 'DELETE' })

/**
 * tournament:changed → плитка: сервис шлёт турнир без «записан ли я» (joined: false) — сохраняем свой;
 * другой турнир, начавшийся раньше текущего, становится ближайшим.
 */
export function applyTournamentChange(current: Tournament | null | undefined, change: Tournament) {
  if (current?.id === change.id) return { ...change, joined: current.joined }
  if (!current || change.startsAt < current.startsAt) return change
  return current
}

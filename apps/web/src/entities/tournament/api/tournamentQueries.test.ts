import type { Tournament } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { applyTournamentChange, tournamentStatus } from './tournamentQueries'

const t = (over: Partial<Tournament>): Tournament => ({
  id: 't1',
  guildId: 'g',
  title: 'Турнир',
  startsAt: '2026-10-20T18:00:00Z',
  teamsRegistered: 0,
  teamsMax: 8,
  prize: 'Роль',
  joined: false,
  ...over,
})

describe('applyTournamentChange', () => {
  it('обновляет счётчик и сохраняет свою запись', () => {
    expect(applyTournamentChange(t({ joined: true }), t({ teamsRegistered: 3 }))).toMatchObject({
      teamsRegistered: 3,
      joined: true,
    })
  })
  it('новый турнир раньше текущего становится ближайшим, позже — нет', () => {
    const cur = t({})
    expect(applyTournamentChange(cur, t({ id: 't2', startsAt: '2026-10-19T18:00:00Z' }))?.id).toBe('t2')
    expect(applyTournamentChange(cur, t({ id: 't3', startsAt: '2026-10-21T18:00:00Z' }))).toBe(cur)
    expect(applyTournamentChange(null, cur)).toBe(cur)
  })
  it('завершённый или отменённый текущий турнир уходит с плитки, чужой — не трогает её', () => {
    const cur = t({})
    expect(applyTournamentChange(cur, t({ status: 'finished' }))).toBeNull()
    expect(applyTournamentChange(cur, t({ status: 'cancelled' }))).toBeNull()
    expect(
      applyTournamentChange(cur, t({ id: 't2', status: 'cancelled', startsAt: '2026-10-01T00:00:00Z' })),
    ).toBe(cur)
    expect(applyTournamentChange(null, t({ status: 'cancelled' }))).toBeNull()
  })
})

describe('tournamentStatus', () => {
  const now = Date.parse('2026-10-20T12:00:00Z')
  it('берёт статус сервера, а без него — по времени старта', () => {
    expect(tournamentStatus(t({ status: 'finished' }), now)).toBe('finished')
    expect(tournamentStatus(t({}), now)).toBe('scheduled')
    expect(tournamentStatus(t({ startsAt: '2026-10-20T11:00:00Z' }), now)).toBe('live')
  })

  it('переводит сохранённый scheduled в live ровно в момент старта без нового ответа сервера', () => {
    const scheduled = t({ status: 'scheduled' })
    const start = Date.parse(scheduled.startsAt)
    expect(tournamentStatus(scheduled, start - 1)).toBe('scheduled')
    expect(tournamentStatus(scheduled, start)).toBe('live')
    expect(tournamentStatus(scheduled, start + 60_000)).toBe('live')
  })

  it('сохраняет завершение, отмену и серверный live независимо от часов клиента', () => {
    const beforeStart = Date.parse('2026-10-20T11:00:00Z')
    const afterStart = Date.parse('2026-10-21T11:00:00Z')
    for (const status of ['finished', 'cancelled', 'live'] as const) {
      expect(tournamentStatus(t({ status }), beforeStart)).toBe(status)
      expect(tournamentStatus(t({ status }), afterStart)).toBe(status)
    }
  })
})

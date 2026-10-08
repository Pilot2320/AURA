import { type TeamRole, team } from '@/shared/config'

const byNick = new Map(Object.entries(team))

/**
 * Роли игрока в команде разработчиков AURA; пусто — он не из команды.
 * Сравнение строгое, с учётом регистра: отметку получает только этот ник символ в символ —
 * «alexander» или «ALEXANDER» разработчиком не станут.
 */
export const teamRolesOf = (user?: { nickname: string } | null): readonly TeamRole[] =>
  (user && byNick.get(user.nickname)) || []

/** Игрок из команды разработчиков — для переливающегося ника */
export const isTeam = (user?: { nickname: string } | null) => teamRolesOf(user).length > 0

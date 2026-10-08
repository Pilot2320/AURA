import { type TeamRole, team } from '@/shared/config'

const byNick = new Map(Object.entries(team).map(([nick, roles]) => [nick.toLowerCase(), roles]))

/** Роли игрока в команде разработчиков AURA; пусто — он не из команды */
export const teamRolesOf = (user?: { nickname: string } | null): readonly TeamRole[] =>
  (user && byNick.get(user.nickname.toLowerCase())) || []

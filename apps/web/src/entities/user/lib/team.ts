import type { User } from '@aura/contracts'
import { type TeamRole, teamRoleLabel } from '@/shared/config'

const known = new Set(Object.keys(teamRoleLabel))

/**
 * Роли игрока в команде разработчиков AURA — только из поля team, которое ставит сервер (задача бэкенду).
 * Списка ников в коде нет: по нему было видно, чьи аккаунты атаковать, а занявший освободившийся ник получал
 * значок DEV и раздел «Модерация». Пока сервер поле не присылает — отметки нет ни у кого
 */
export const teamRolesOf = (user?: object | null): readonly TeamRole[] => {
  const team = (user as Partial<Pick<User, 'team'>> | null | undefined)?.team
  return Array.isArray(team) ? team.filter((r): r is TeamRole => typeof r === 'string' && known.has(r)) : []
}

/** Игрок из команды разработчиков — для переливающегося ника и значка DEV */
export const isTeam = (user?: object | null) => teamRolesOf(user).length > 0

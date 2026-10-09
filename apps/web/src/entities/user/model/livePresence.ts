import type { PresenceStatus, User } from '@aura/contracts'

/** Сокет говорит, кто онлайн, раньше и чаще, чем GET /users. */
const live = new Map<string, { presence: PresenceStatus; activity?: string }>()

export function rememberPresence(userId: string, presence: PresenceStatus, activity?: string) {
  live.set(userId, { presence, activity })
}

/** Живой статус из сокета поверх списка (игроки платформы или участники клана — любой подтип User) */
export function withLivePresence<T extends User>(users: T[]): T[] {
  if (live.size === 0) return users
  return users.map((user) => {
    const extra = live.get(user.id)
    return extra ? { ...user, presence: extra.presence, activity: extra.activity } : user
  })
}

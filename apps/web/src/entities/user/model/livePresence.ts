import type { PresenceStatus, User } from '@aura/contracts'

/** Сокет говорит, кто онлайн, раньше и чаще, чем GET /users. */
const live = new Map<string, { presence: PresenceStatus; activity?: string }>()

export function rememberPresence(userId: string, presence: PresenceStatus, activity?: string) {
  live.set(userId, { presence, activity })
}

export function withLivePresence(users: User[]): User[] {
  if (live.size === 0) return users
  return users.map((user) => {
    const extra = live.get(user.id)
    return extra ? { ...user, presence: extra.presence, activity: extra.activity } : user
  })
}

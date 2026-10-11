import type { Message, User } from '@aura/contracts'

/** Сколько вариантов показывать в подсказке */
export const MENTION_LIMIT = 6

/** Особый вариант: упомянуть всех в канале (сервер считает @everyone упоминанием) */
export const EVERYONE = 'everyone'

/**
 * Кого предложить на «@запрос»: сначала те, кто недавно писал в этом канале (свежие выше), потом остальные
 * знакомые игроки; ник начинается с запроса — выше, чем просто содержит его. Себя не предлагаем.
 */
export function mentionCandidates(
  query: string,
  messages: Message[],
  users: Map<string, User>,
  meId: string,
): Array<User | typeof EVERYONE> {
  const q = query.toLowerCase()
  const recent = [...new Set(messages.map((m) => m.authorId).reverse())]
  const order = [...recent, ...users.keys()]
  const seen = new Set<string>()
  const people: User[] = []
  for (const id of order) {
    const u = users.get(id)
    if (!u || id === meId || seen.has(id)) continue
    seen.add(id)
    if (u.nickname.toLowerCase().includes(q)) people.push(u)
  }
  const starts = people.filter((u) => u.nickname.toLowerCase().startsWith(q))
  const inside = people.filter((u) => !u.nickname.toLowerCase().startsWith(q))
  const list: Array<User | typeof EVERYONE> = [...starts, ...inside].slice(0, MENTION_LIMIT)
  if (EVERYONE.startsWith(q)) list.push(EVERYONE)
  return list
}

export const candidateNick = (c: User | typeof EVERYONE) => (c === EVERYONE ? EVERYONE : c.nickname)

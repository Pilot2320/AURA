import type { Place, PlaceInput } from '@aura/contracts'
import { queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { cleanPlace, safeLink } from '../lib/places'

/**
 * Сервер пока не хранит места (задача #47): список живёт на этом устройстве, фото — уже в media.
 * Когда будет готово — true, и всё пойдёт в /chats/:id/places (общий список у всех участников чата)
 */
export const PLACES_SERVER_READY = false

const key = (chatId: string) => `aura-places:${chatId}`

const local = {
  read(chatId: string): Place[] {
    try {
      const raw = JSON.parse(localStorage.getItem(key(chatId)) ?? '[]')
      return Array.isArray(raw) ? raw : []
    } catch {
      return []
    }
  },
  write(chatId: string, list: Place[]) {
    try {
      localStorage.setItem(key(chatId), JSON.stringify(list))
    } catch {
      // Хранилище переполнено или закрыто (приватный режим) — список остаётся в памяти до перезагрузки
    }
  },
}

export const placeKeys = { byChat: (chatId: string) => ['places', chatId] as const }

export const placeQueries = {
  byChat: (chatId: string) =>
    queryOptions({
      queryKey: placeKeys.byChat(chatId),
      queryFn: () =>
        (PLACES_SERVER_READY
          ? http<Place[]>(`/chats/${chatId}/places`)
          : Promise.resolve(local.read(chatId))
        ).then((list) => list.map(cleanPlace)),
    }),
}

export const placeApi = {
  async create(chatId: string, raw: PlaceInput, meId: string): Promise<Place> {
    const input = { ...raw, link: safeLink(raw.link) }
    if (PLACES_SERVER_READY) {
      return http<Place>(`/chats/${chatId}/places`, { method: 'POST', body: JSON.stringify(input) })
    }
    const now = new Date().toISOString()
    const place: Place = {
      ...input,
      id: crypto.randomUUID(),
      chatId,
      createdBy: meId,
      createdAt: now,
      updatedAt: now,
    }
    local.write(chatId, [place, ...local.read(chatId)])
    return place
  },

  async update(place: Place, raw: Partial<PlaceInput>): Promise<Place> {
    const patch = 'link' in raw ? { ...raw, link: safeLink(raw.link) } : raw
    if (PLACES_SERVER_READY) {
      return http<Place>(`/places/${place.id}`, { method: 'PATCH', body: JSON.stringify(patch) })
    }
    const next = { ...place, ...patch, updatedAt: new Date().toISOString() }
    local.write(
      place.chatId,
      local.read(place.chatId).map((p) => (p.id === place.id ? next : p)),
    )
    return next
  },

  async remove(place: Place): Promise<void> {
    if (PLACES_SERVER_READY) {
      await http(`/places/${place.id}`, { method: 'DELETE' })
      return
    }
    local.write(
      place.chatId,
      local.read(place.chatId).filter((p) => p.id !== place.id),
    )
  },
}

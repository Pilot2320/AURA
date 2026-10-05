import type { EventPayload, RealtimeEventType } from '@aura/contracts'

type Handler<T extends RealtimeEventType> = (payload: EventPayload<T>) => void

/**
 * Абстракция real-time транспорта. Сейчас — локальная шина (моки),
 * в проде — адаптер над Phoenix Channels (см. phoenixTransport.ts).
 * Компоненты не знают, откуда пришло событие.
 */
export interface RealtimeTransport {
  subscribe<T extends RealtimeEventType>(type: T, handler: Handler<T>): () => void
  emit<T extends RealtimeEventType>(type: T, payload: EventPayload<T>): void
  /** Подписка на топик Phoenix (`channel:<id>`, `guild:<id>`). На моках ничего не делает. */
  join(topic: string): void
}

export function createLocalTransport(): RealtimeTransport {
  const handlers = new Map<RealtimeEventType, Set<(p: unknown) => void>>()
  return {
    subscribe(type, handler) {
      const set = handlers.get(type) ?? new Set()
      set.add(handler as (p: unknown) => void)
      handlers.set(type, set)
      return () => set.delete(handler as (p: unknown) => void)
    },
    emit(type, payload) {
      for (const h of handlers.get(type) ?? []) h(payload)
    },
    join() {},
  }
}

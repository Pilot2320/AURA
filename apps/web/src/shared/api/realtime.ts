import type { EventPayload, RealtimeEventType } from '@aura/contracts'

type Handler<T extends RealtimeEventType> = (payload: EventPayload<T>) => void

/**
 * Абстракция real-time транспорта: адаптер над Phoenix Channels (phoenixApp.ts).
 * Компоненты не знают, откуда пришло событие.
 */
export interface RealtimeTransport {
  subscribe<T extends RealtimeEventType>(type: T, handler: Handler<T>): () => void
  emit<T extends RealtimeEventType>(type: T, payload: EventPayload<T>): void
  /** Подписка на топик Phoenix (`channel:<id>`, `guild:<id>`) */
  join(topic: string): void
}

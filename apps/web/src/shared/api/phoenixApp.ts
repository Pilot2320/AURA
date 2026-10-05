import type { RealtimeEventType } from '@aura/contracts'
import { type Channel, Socket } from 'phoenix'
import { env } from '@/shared/config'
import { createLocalTransport, type RealtimeTransport } from './realtime'

type Handler = (payload: unknown) => void

let readToken: () => string | null = () => null

/** Сессия регистрирует, откуда брать access-токен для сокета. */
export function configureRealtimeToken(getToken: () => string | null) {
  readToken = getToken
}

/**
 * Сокет Phoenix с ленивым входом в топики.
 * События приходят на все уже открытые каналы, «печатает» уходит только в свой канал.
 */
function createLiveTransport(): RealtimeTransport {
  let socket: Socket | null = null
  const channels = new Map<string, Channel>()
  const handlers = new Map<string, Set<Handler>>()

  const bind = (ch: Channel, type: string, handler: Handler) => {
    const ref = ch.on(type, handler)
    return () => ch.off(type, ref)
  }

  const ensureSocket = () => {
    if (socket) return socket
    socket = new Socket(env.socketUrl, { params: () => ({ token: readToken() ?? '' }) })
    socket.connect()
    return socket
  }

  return {
    join(topic) {
      if (channels.has(topic)) return
      const ch = ensureSocket().channel(topic, {})
      channels.set(topic, ch)
      for (const [type, set] of handlers) {
        for (const handler of set) bind(ch, type, handler)
      }
      ch.join()
    },
    subscribe(type: RealtimeEventType, handler) {
      const fn = handler as Handler
      const set = handlers.get(type) ?? new Set<Handler>()
      set.add(fn)
      handlers.set(type, set)
      const offs = [...channels.values()].map((ch) => bind(ch, type, fn))
      return () => {
        set.delete(fn)
        for (const off of offs) off()
      }
    },
    emit(type, payload) {
      const channelId = (payload as { channelId?: string }).channelId
      const ch = channelId ? channels.get(`channel:${channelId}`) : undefined
      ch?.push(type, payload as object)
    },
  }
}

export function createAppTransport(): RealtimeTransport {
  return env.mocks('messaging') ? createLocalTransport() : createLiveTransport()
}

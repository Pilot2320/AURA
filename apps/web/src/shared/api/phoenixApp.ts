import type { RealtimeEventType } from '@aura/contracts'
import { type Channel, Socket } from 'phoenix'
import { env } from '@/shared/config'
import type { RealtimeTransport } from './realtime'

type Handler = (payload: unknown) => void

let readToken: () => string | null = () => null

/** Сессия регистрирует, откуда брать access-токен для сокета. */
export function configureRealtimeToken(getToken: () => string | null) {
  readToken = getToken
}

/** Свернули вкладку (или телефон заблокирован) дольше этого — отключаемся, чтобы остальные увидели «не в сети» */
const HIDDEN_DISCONNECT_MS = 30_000

/**
 * Сокет Phoenix с ленивым входом в топики.
 * События приходят на все уже открытые каналы, «печатает» уходит только в свой канал.
 *
 * Онлайн считается по открытому сокету. Браузер часто держит сокет после закрытия или сворачивания вкладки,
 * и сервер узнаёт об уходе только по таймауту (около минуты) — поэтому при закрытии страницы отключаемся сразу,
 * при сворачивании — через 30 с, а при возвращении подключаемся снова (каналы Phoenix переподключатся сами).
 */
function createLiveTransport(): RealtimeTransport {
  let socket: Socket | null = null
  const channels = new Map<string, Channel>()
  const handlers = new Map<string, Set<Handler>>()
  /** Привязки обработчика ко всем каналам — чтобы отписка снимала его и с каналов, открытых позже */
  const bindings = new Map<Handler, Array<() => void>>()

  const bind = (ch: Channel, type: string, handler: Handler) => {
    const ref = ch.on(type, handler)
    const off = () => ch.off(type, ref)
    bindings.set(handler, [...(bindings.get(handler) ?? []), off])
  }

  const ensureSocket = () => {
    if (socket) return socket
    socket = new Socket(env.socketUrl, { params: () => ({ token: readToken() ?? '' }) })
    socket.connect()
    watchVisibility()
    return socket
  }

  let hiddenTimer: ReturnType<typeof setTimeout> | undefined
  const watchVisibility = () => {
    const goOffline = () => socket?.isConnected() && socket.disconnect()
    const comeBack = () => {
      clearTimeout(hiddenTimer)
      if (socket && !socket.isConnected()) socket.connect()
    }
    window.addEventListener('pagehide', goOffline)
    window.addEventListener('pageshow', comeBack)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') hiddenTimer = setTimeout(goOffline, HIDDEN_DISCONNECT_MS)
      else comeBack()
    })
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
      for (const ch of channels.values()) bind(ch, type, fn)
      return () => {
        set.delete(fn)
        for (const off of bindings.get(fn) ?? []) off()
        bindings.delete(fn)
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
  return createLiveTransport()
}

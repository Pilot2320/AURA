import type { RealtimeEventType } from '@aura/contracts'
import { type Channel, Socket } from 'phoenix'
import { env } from '@/shared/config'
import { setConnectionStatus } from './connection'
import type { RealtimeTransport } from './realtime'

type Handler = (payload: unknown) => void

let readToken: () => string | null = () => null
let resetConnection = () => {}
let reconnectAuthentication = () => {}
export const resetRealtime = () => resetConnection()
export const refreshRealtimeAuthentication = () => reconnectAuthentication()

/** Сессия регистрирует, откуда брать access-токен для сокета. */
export function configureRealtimeToken(getToken: () => string | null) {
  readToken = getToken
}

/** Телефон: свернули браузер или заблокировали экран дольше этого — отключаемся, остальные видят «не в сети» */
const HIDDEN_DISCONNECT_MS = 30_000

/**
 * Скрытая вкладка на компьютере — не уход: браузер считает страницу скрытой и на соседней вкладке, и когда
 * окно целиком закрыто другим (в Windows — игра на весь экран). Отключаться от этого нельзя: игрок в игре
 * выглядел бы «не в сети». Поэтому по скрытию отключаемся только на сенсорных устройствах.
 */
const disconnectWhenHidden = () =>
  typeof window !== 'undefined' && window.matchMedia('(hover: none) and (pointer: coarse)').matches

/**
 * Сокет Phoenix с ленивым входом в топики.
 * События приходят на все уже открытые каналы, «печатает» уходит только в свой канал.
 *
 * Онлайн считается по открытому сокету. Браузер часто держит сокет после закрытия вкладки, и сервер узнаёт
 * об уходе только по таймауту (около минуты) — поэтому при закрытии страницы отключаемся сразу. На телефоне —
 * ещё и через 30 с после сворачивания; при возвращении подключаемся снова (каналы Phoenix переподключатся сами).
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
    if (socket) {
      intentional = false
      if (!socket.isConnected()) socket.connect()
      return socket
    }
    socket = new Socket(env.socketUrl, { params: () => ({ token: readToken() ?? '' }) })
    // Для плашки «Переподключение…»: Phoenix сам пробует снова, мы только показываем, что происходит
    socket.onOpen(() => setConnectionStatus('online'))
    socket.onError(() => setConnectionStatus(navigator.onLine ? 'reconnecting' : 'offline'))
    socket.onClose(() => {
      if (!intentional) setConnectionStatus(navigator.onLine ? 'reconnecting' : 'offline')
    })
    window.addEventListener('offline', () => setConnectionStatus('offline'))
    // Сеть вернулась: сокет мог и не порваться (короткий обрыв) — тогда мы снова в сети сразу
    window.addEventListener('online', () =>
      setConnectionStatus(socket?.isConnected() ? 'online' : 'reconnecting'),
    )
    socket.connect()
    watchVisibility()
    return socket
  }

  let hiddenTimer: ReturnType<typeof setTimeout> | undefined
  /** Отключились сами (вкладка скрыта или закрывается) — это не обрыв, плашку не показываем */
  let intentional = false
  resetConnection = () => {
    intentional = true
    clearTimeout(hiddenTimer)
    for (const ch of channels.values()) ch.leave()
    channels.clear()
    for (const offs of bindings.values()) for (const off of offs) off()
    bindings.clear()
    socket?.disconnect()
    setConnectionStatus('idle')
  }
  reconnectAuthentication = () => {
    if (!socket || !readToken()) return
    intentional = false
    socket.disconnect(() => socket?.connect())
  }
  const watchVisibility = () => {
    const goOffline = () => {
      if (!socket?.isConnected()) return
      intentional = true
      setConnectionStatus('idle')
      socket.disconnect()
    }
    const comeBack = () => {
      clearTimeout(hiddenTimer)
      if (socket && readToken() && !socket.isConnected()) {
        intentional = false
        socket.connect()
      }
    }
    window.addEventListener('pagehide', goOffline)
    window.addEventListener('pageshow', comeBack)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') {
        if (disconnectWhenHidden()) hiddenTimer = setTimeout(goOffline, HIDDEN_DISCONNECT_MS)
      } else comeBack()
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
      // Доступа нет (исключили из клана, удалили канал) — сервер закрывает сокет и при повторной подписке отвечает
      // forbidden. Без leave Phoenix повторял бы вход в этот топик бесконечно каждые несколько секунд
      ch.join().receive('error', (reply?: { reason?: string }) => {
        if (reply?.reason !== 'forbidden') return
        ch.leave()
        channels.delete(topic)
      })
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

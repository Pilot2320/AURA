import { useSyncExternalStore } from 'react'

/**
 * Состояние real-time соединения:
 * `idle` — сокет ещё не открывали или закрыли сами (вкладка свёрнута, вышли из аккаунта);
 * `online` — подключены; `reconnecting` — связь пропала, Phoenix пробует снова; `offline` — у браузера нет сети.
 */
export type ConnectionStatus = 'idle' | 'online' | 'reconnecting' | 'offline'

let status: ConnectionStatus = 'idle'
const listeners = new Set<() => void>()
const reconnectHandlers = new Set<() => void>()
/** Было ли хоть одно подключение — первое открытие сокета «переподключением» не считаем */
let everOnline = false

export function setConnectionStatus(next: ConnectionStatus) {
  if (next === status) return
  const wasDown = status === 'reconnecting' || status === 'offline' || status === 'idle'
  status = next
  for (const fn of listeners) fn()
  if (next === 'online') {
    if (everOnline && wasDown) for (const fn of reconnectHandlers) fn()
    everOnline = true
  }
}

export const connection = {
  get: () => status,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => {
      listeners.delete(fn)
    }
  },
  /** Связь вернулась после обрыва или сворачивания вкладки — пора догрузить пропущенное */
  onReconnect(fn: () => void) {
    reconnectHandlers.add(fn)
    return () => {
      reconnectHandlers.delete(fn)
    }
  },
}

export function useConnectionStatus() {
  return useSyncExternalStore(connection.subscribe, connection.get, () => 'idle' as const)
}

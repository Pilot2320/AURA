import type { RealtimeEventType } from '@aura/contracts'
import { Socket } from 'phoenix'
import { env } from '@/shared/config'
import type { RealtimeTransport } from './realtime'

/**
 * Боевой транспорт поверх Phoenix Channels.
 * Подключится, когда messaging-сервис будет готов: VITE_USE_MOCKS=false.
 * Топик канала: `channel:<id>`, событие Phoenix = `type` из контрактов.
 */
export function createPhoenixTransport(token: string, topics: string[]): RealtimeTransport {
  const socket = new Socket(env.socketUrl, { params: { token } })
  socket.connect()
  const channels = topics.map((t) => {
    const ch = socket.channel(t)
    ch.join()
    return ch
  })
  return {
    subscribe(type: RealtimeEventType, handler) {
      const refs = channels.map((ch) => [ch, ch.on(type, handler as (p: unknown) => void)] as const)
      return () => {
        for (const [ch, ref] of refs) ch.off(type, ref)
      }
    },
    emit(type, payload) {
      for (const ch of channels) ch.push(type, payload as object)
    },
    join(topic) {
      if (channels.some((ch) => ch.topic === topic)) return
      const ch = socket.channel(topic)
      ch.join()
      channels.push(ch)
    },
  }
}

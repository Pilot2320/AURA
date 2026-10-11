import type { UnreadState } from '@aura/contracts'
import { useEffect } from 'react'
import { notifyLevelOf, useGuildPrefs } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { type ChannelUnread, fetchUnread, useUnread } from '@/entities/unread'
import { connection, realtime } from '@/shared/api'

/** Снимок сервера с теми же правилами, что и для входящих: скрытые каналы и кланы «без уведомлений» — только упоминания */
function toLocal(list: UnreadState[]): Record<string, ChannelUnread> {
  const channels: Record<string, ChannelUnread> = {}
  for (const u of list) {
    const { guildId } = u
    const muted =
      guildId !== null &&
      (notifyLevelOf(guildId) === 'none' ||
        (useGuildPrefs.getState().hidden[guildId] ?? []).includes(u.channelId))
    const count = muted ? u.mentions : u.unread
    if (count > 0) channels[u.channelId] = { count, mentions: u.mentions, guildId }
  }
  return channels
}

/**
 * Непрочитанное с сервера (messaging, общий счёт на аккаунт): после входа, при возврате на вкладку и после
 * переподключения. Прочитали на другом устройстве — приходит read:changed в личный топик user:<id>.
 * 99 у сервиса значит «99 и больше» — бейджи и так рисуют «99+» начиная со ста, разница не видна.
 */
export function UnreadSync() {
  const meId = useSession((s) => (s.status === 'authenticated' ? s.user?.id : undefined))

  useEffect(() => {
    if (!meId) return
    // Счётчик раньше жил в браузере (до бэкенда 0.1.7) — старую запись убираем
    try {
      localStorage.removeItem('aura-unread')
    } catch {}
    let alive = true
    const load = () =>
      fetchUnread()
        .then((list) => alive && useUnread.getState().replace(toLocal(list)))
        .catch(() => undefined)
    const onVisible = () => document.visibilityState === 'visible' && load()

    void load()
    realtime.join(`user:${meId}`)
    const offs = [
      realtime.subscribe('read:changed', ({ channelId }) => {
        useUnread.getState().clear(channelId)
        void load()
      }),
      connection.onReconnect(load),
    ]
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      for (const off of offs) off()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [meId])

  return null
}

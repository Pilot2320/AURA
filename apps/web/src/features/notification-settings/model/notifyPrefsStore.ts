import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface NotifyPrefs {
  /** Системные уведомления браузера (нужно разрешение) */
  desktop: boolean
  /** Короткий звуковой сигнал */
  sound: boolean
  /** Личные сообщения: уведомлять обо всех */
  dms: boolean
}

interface NotifyPrefsState extends NotifyPrefs {
  set: (patch: Partial<NotifyPrefs>) => void
}

/** Уведомления: куда и о чём. Кланы настраиваются отдельно — useGuildPrefs в entities/guild. */
export const useNotifyPrefs = create<NotifyPrefsState>()(
  persist(
    (set) => ({
      desktop: false,
      sound: true,
      dms: true,
      set: (patch) => set(patch),
    }),
    { name: 'aura-notify' },
  ),
)

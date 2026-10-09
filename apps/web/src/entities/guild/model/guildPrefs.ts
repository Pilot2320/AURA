import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Уведомления клана: обо всех сообщениях, только об упоминаниях @ника или никаких */
export type GuildNotifyLevel = 'all' | 'mentions' | 'none'

interface GuildPrefsState {
  notify: Record<string, GuildNotifyLevel>
  /** Скрытые каналы по кланам: не показываются во вкладках и в шторке */
  hidden: Record<string, string[]>
  setNotify: (guildId: string, level: GuildNotifyLevel) => void
  toggleHidden: (guildId: string, channelId: string) => void
}

/** Личные настройки в клане. Хранятся в браузере: это вкусы одного человека, сервису они не нужны. */
export const useGuildPrefs = create<GuildPrefsState>()(
  persist(
    (set) => ({
      notify: {},
      hidden: {},
      setNotify: (guildId, level) => set((s) => ({ notify: { ...s.notify, [guildId]: level } })),
      toggleHidden: (guildId, channelId) =>
        set((s) => {
          const list = s.hidden[guildId] ?? []
          const next = list.includes(channelId) ? list.filter((id) => id !== channelId) : [...list, channelId]
          return { hidden: { ...s.hidden, [guildId]: next } }
        }),
    }),
    { name: 'aura-guild-prefs' },
  ),
)

const NO_HIDDEN: string[] = []

/** Скрытые каналы клана (стабильная ссылка, если ничего не скрыто) */
export const useHiddenChannels = (guildId: string) => useGuildPrefs((s) => s.hidden[guildId] ?? NO_HIDDEN)

export const notifyLevelOf = (guildId: string): GuildNotifyLevel =>
  useGuildPrefs.getState().notify[guildId] ?? 'all'

import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

/** Разделы настроек профиля: ?settings=profile */
export const userSettingsSections = [
  'profile',
  'wallet',
  'steam',
  'shop-admin',
  'account',
  'privacy',
  'appearance',
  'voice',
  'notifications',
  'app',
  'moderation',
] as const
export type UserSettingsSection = (typeof userSettingsSections)[number]

/** Разделы настроек клана: ?clan=overview — для клана из адреса /g/:guildId */
export const guildSettingsSections = ['overview', 'channels', 'members', 'invites', 'me'] as const
export type GuildSettingsSection = (typeof guildSettingsSections)[number]

export interface SettingsSearch {
  settings?: UserSettingsSection
  clan?: GuildSettingsSection
}

const pick = <T extends string>(list: readonly T[], value: unknown): T | undefined =>
  list.includes(value as T) ? (value as T) : undefined

/** Разбор строки поиска для маршрута-каркаса: неизвестные разделы просто не открываются */
export const parseSettingsSearch = (search: Record<string, unknown>): SettingsSearch => ({
  settings: pick(userSettingsSections, search.settings === 'look' ? 'profile' : search.settings),
  clan: pick(guildSettingsSections, search.clan),
})

/**
 * Открыть и закрыть настройки. Панель живёт в адресе (?settings=… или ?clan=…) поверх текущей страницы:
 * «Назад» в браузере её закрывает, ссылкой можно поделиться. Смена раздела не плодит записи в истории.
 */
export function useSettingsNav() {
  const navigate = useNavigate()
  const go = useCallback(
    (patch: SettingsSearch, replace = false) =>
      void navigate({
        to: '.',
        // Каркас приложения принимает только эти два ключа; остальной поиск страницы сохраняем
        search: ((prev: Record<string, unknown>) => ({ ...prev, ...patch })) as never,
        replace,
      }),
    [navigate],
  )
  return {
    openUser: useCallback(
      (section: UserSettingsSection = 'profile') => go({ settings: section, clan: undefined }),
      [go],
    ),
    openGuild: useCallback(
      (section: GuildSettingsSection = 'overview') => go({ clan: section, settings: undefined }),
      [go],
    ),
    switchTo: useCallback((patch: SettingsSearch) => go(patch, true), [go]),
    close: useCallback(() => go({ settings: undefined, clan: undefined }), [go]),
  }
}

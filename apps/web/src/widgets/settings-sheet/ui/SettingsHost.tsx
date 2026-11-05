import type { GuildScene } from '@aura/contracts'
import { useRouterState, useSearch } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { useSession } from '@/entities/session'
import type { SettingsSearch } from '@/shared/lib/settings'
import { GuildSettings } from './GuildSettings'
import { UserSettings } from './UserSettings'

/**
 * Открывает настройки по адресу: ?settings=… — профиль и приложение, ?clan=… — клан из /g/:guildId.
 * Стоит в каркасе приложения, поэтому панель живёт поверх любой страницы.
 */
export function SettingsHost({ onScenePreview }: { onScenePreview?: (scene: GuildScene | null) => void }) {
  const { settings, clan } = useSearch({ strict: false }) as SettingsSearch
  const uid = useSession((state) => state.user?.id ?? '')
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const guildId = /^\/g\/([^/]+)/.exec(pathname)?.[1]

  return (
    <AnimatePresence>
      {settings ? (
        <UserSettings key={`user-${uid}`} section={settings} />
      ) : clan && guildId ? (
        <GuildSettings
          key={`clan-${guildId}-${uid}`}
          guildId={guildId}
          section={clan}
          onScenePreview={onScenePreview}
        />
      ) : null}
    </AnimatePresence>
  )
}

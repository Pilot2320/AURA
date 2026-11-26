import { useQuery } from '@tanstack/react-query'
import { useRouterState } from '@tanstack/react-router'
import { useEffect, useId, useState } from 'react'
import { useMediaQuery } from '@/shared/lib'
import { isAuraAndroid } from '@/shared/lib/auraAndroid'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, Icon } from '@/shared/ui'
import { desktopDownloadsQuery } from '../api/downloads'
import { appPlatform, appPlatforms } from '../lib/platform'
import './DesktopAppPrompt.css'

const dismissedKey = 'aura-desktop-prompt-dismissed'

export function DesktopAppPrompt() {
  const titleId = useId()
  const nav = useSettingsNav()
  const settingsOpen = useRouterState({
    select: (state) => !!(state.location.search.settings || state.location.search.clan),
  })
  const wide = useMediaQuery('(min-width: 768px)')
  const [platform] = useState(() => appPlatform(navigator.userAgent, navigator.maxTouchPoints))
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(dismissedKey) === '1'
    } catch {
      return false
    }
  })
  const [ready, setReady] = useState(false)
  const native =
    'auraDesktop' in window || '__AURA_DESKTOP_BOOT' in window || isAuraAndroid(navigator.userAgent)
  const eligible = !!platform && (wide || platform === 'android') && !native && !dismissed

  useEffect(() => {
    if (!eligible || ready) return
    const timer = setTimeout(() => setReady(true), 8000)
    return () => clearTimeout(timer)
  }, [eligible, ready])

  const query = useQuery({
    ...desktopDownloadsQuery,
    enabled: eligible && ready,
    retry: false,
  })
  const file = platform ? query.data?.[platform] : null
  const dismiss = () => {
    setDismissed(true)
    try {
      localStorage.setItem(dismissedKey, '1')
    } catch {
      // Закрытие продолжает работать, когда браузер запрещает постоянное хранилище.
    }
  }

  if (!eligible || !ready || settingsOpen || !query.isSuccess || !file?.url) return null
  const available = appPlatforms
    .filter(({ id }) => query.data[id]?.url)
    .map(({ name, requirements }) => (requirements ? `${name}, ${requirements}` : name))

  return (
    <aside className="desktop-prompt" aria-labelledby={titleId} aria-live="polite">
      <div className="desktop-prompt__symbol" aria-hidden="true">
        <Icon name="download" size={22} />
      </div>
      <div className="desktop-prompt__body">
        <h2 id={titleId}>Доступно приложение AURA</h2>
        <p>{available.join(' · ')}</p>
        <Button
          size="sm"
          variant="primary"
          icon="download"
          onClick={() => {
            nav.openUser('app')
            dismiss()
          }}
        >
          Посмотреть приложение
        </Button>
      </div>
      <Button
        size="sm"
        variant="ghost"
        icon="close"
        className="desktop-prompt__close"
        aria-label="Закрыть предложение приложения"
        onClick={dismiss}
      />
    </aside>
  )
}

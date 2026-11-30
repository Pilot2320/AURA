import { type ShopRarity, shopRarities } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop/api/shopQueries'
import { useAppearance } from '@/features/appearance-settings/model'
import { playWinterCue, stopWinterCue } from '@/features/appearance-settings/model/winterSound'
import { isAuraAndroid } from '@/shared/lib/auraAndroid'
import { useThemePreview } from '@/shared/themes/preview'
import { toast } from '@/shared/ui'

/** Сохранённые предметы раннего каталога продолжают работать через магазин. */
const classicAccents: Record<ShopRarity, Record<string, string>> = {
  blue: {
    '--accent': '#2f7ef0',
    '--accent-hi': '#5c9df5',
    '--accent-lo': '#1d63cf',
    '--accent-rgb': '47 126 240',
    '--accent-contrast': '#fff',
    '--accent-text': '#a9cdff',
  },
  pink: {
    '--accent': '#b03fd0',
    '--accent-hi': '#c66be0',
    '--accent-lo': '#8e27b0',
    '--accent-rgb': '176 63 208',
    '--accent-contrast': '#fff',
    '--accent-text': '#ebb3ff',
  },
  red: {
    '--accent': '#e8365a',
    '--accent-hi': '#f2647f',
    '--accent-lo': '#c41d43',
    '--accent-rgb': '232 54 90',
    '--accent-contrast': '#fff',
    '--accent-text': '#ffb3c2',
  },
  gold: {
    '--accent': '#875d1f',
    '--accent-hi': '#916218',
    '--accent-lo': '#654313',
    '--accent-rgb': '135 93 31',
    '--accent-contrast': '#fff',
    '--accent-text': '#ffe5a4',
  },
}

/** Переносит настройки внешнего вида в атрибуты <html>, на которые завязаны токены и стили. */
export function AppearanceSync() {
  const { reduceTransparency, motion, sceneMotion, density, chatText } = useAppearance()
  const uid = useSession((s) => s.user?.id ?? '')
  const { data } = useQuery(shopQueries.appearance(uid, uid))
  const equipped = data?.equipped.find((item) => item.category === 'theme')
  const shopRarity = shopRarities.find(
    (rarity) => equipped?.definition.renderer_key === `theme-classic-${rarity}`,
  )
  const preview = useThemePreview((s) => (s.owner === uid ? s.id : null))
  useEffect(() => {
    if (!uid || (!preview && (!equipped || shopRarity))) return
    let cancelled = false
    let winter = false
    let handle: { dispose: () => void } | null = null
    void import('@/shared/themes/runtime')
      .then(({ applyTheme, resolveTheme }) => {
        if (cancelled) return
        const id = preview ?? resolveTheme(equipped)?.id
        if (id) {
          winter = id === 'winter-express'
          const applied = applyTheme(id, {
            quality: isAuraAndroid(navigator.userAgent) ? 'low' : 'auto',
            onWinterTrain: playWinterCue,
            onWinterPause: stopWinterCue,
          })
          handle = applied
          document.documentElement.dataset.theme = applied?.theme.mode ?? 'dark'
        }
      })
      .catch(() => {
        if (!cancelled)
          toast({
            tone: 'error',
            title: 'Не удалось загрузить тему. Доступны повторная примерка и обновление страницы.',
          })
      })
    return () => {
      cancelled = true
      handle?.dispose()
      if (winter) stopWinterCue()
      document.documentElement.dataset.theme = 'dark'
    }
  }, [uid, equipped, shopRarity, preview])
  useEffect(() => {
    const root = document.documentElement.dataset
    root.solid = String(reduceTransparency)
    root.motion = motion
    root.sceneMotion = sceneMotion ? 'on' : 'off'
    root.density = density
    root.chatText = chatText
  }, [reduceTransparency, motion, sceneMotion, density, chatText])

  useEffect(() => {
    document.documentElement.dataset.theme = 'dark'
    try {
      localStorage.removeItem('aura-accent')
      localStorage.removeItem('aura-look-draft')
    } catch {}
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const clear = () => {
      for (const name of Object.keys(classicAccents.blue)) root.style.removeProperty(name)
      delete root.dataset.shopTheme
    }
    clear()
    if (uid && shopRarity) {
      for (const [name, value] of Object.entries(classicAccents[shopRarity]))
        root.style.setProperty(name, value)
      root.dataset.shopTheme = shopRarity
    }
    return clear
  }, [uid, shopRarity])
  return null
}

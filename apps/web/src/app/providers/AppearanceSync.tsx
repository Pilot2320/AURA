import { shopRarities } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop/api/shopQueries'
import { accentVars, useAppearance } from '@/features/appearance-settings/model'
import { useThemePreview } from '@/shared/themes/preview'
import { toast } from '@/shared/ui'

/** Переносит настройки внешнего вида в атрибуты <html>, на которые завязаны токены и стили. */
export function AppearanceSync() {
  const { theme, reduceTransparency, motion, sceneMotion, density, chatText, accent, collectibleGlass } =
    useAppearance()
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
    let handle: { dispose: () => void } | null = null
    void import('@/shared/themes/runtime')
      .then(({ applyTheme, resolveTheme }) => {
        if (cancelled) return
        const id = preview ?? resolveTheme(equipped)?.id
        if (id) handle = applyTheme(id, { glass: collectibleGlass ?? 'auto' })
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
    }
  }, [uid, equipped, shopRarity, preview, collectibleGlass])
  useEffect(() => {
    const root = document.documentElement.dataset
    root.theme = theme
    root.solid = String(reduceTransparency)
    root.motion = motion
    root.sceneMotion = sceneMotion ? 'on' : 'off'
    root.density = density
    root.chatText = chatText
  }, [theme, reduceTransparency, motion, sceneMotion, density, chatText])

  // Акцент — переменными прямо на <html>: они перекрывают токены темы, а у текста свой оттенок для каждой темы
  useEffect(() => {
    const style = document.documentElement.style
    const baseVars = accentVars(accent, theme)
    const vars =
      shopRarity === 'gold'
        ? {
            '--accent': '#875d1f',
            '--accent-hi': '#916218',
            '--accent-lo': '#654313',
            '--accent-rgb': '135 93 31',
            '--accent-contrast': '#fff',
            '--accent-text': theme === 'dark' ? '#ffe5a4' : '#79510b',
          }
        : shopRarity
          ? accentVars(({ blue: 'azure', pink: 'purple', red: 'crimson' } as const)[shopRarity], theme)
          : baseVars
    for (const [name, value] of Object.entries(vars)) style.setProperty(name, value)
    if (shopRarity) document.documentElement.dataset.shopTheme = shopRarity
    else delete document.documentElement.dataset.shopTheme
    try {
      localStorage.setItem('aura-accent', JSON.stringify(baseVars))
    } catch {}
  }, [accent, theme, shopRarity])
  return null
}

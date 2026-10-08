import { useEffect } from 'react'
import { useAppearance } from '@/features/appearance-settings'

/** Переносит настройки внешнего вида в атрибуты <html>, на которые завязаны токены. */
export function AppearanceSync() {
  const { theme, reduceTransparency } = useAppearance()
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.dataset.solid = String(reduceTransparency)
  }, [theme, reduceTransparency])
  return null
}

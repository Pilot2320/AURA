import { useEffect } from 'react'
import { useAppearance } from '@/features/appearance-settings'

/** Переносит настройки внешнего вида в атрибуты <html>, на которые завязаны токены и стили. */
export function AppearanceSync() {
  const { theme, reduceTransparency, motion, sceneMotion, density, chatText } = useAppearance()
  useEffect(() => {
    const root = document.documentElement.dataset
    root.theme = theme
    root.solid = String(reduceTransparency)
    root.motion = motion
    root.sceneMotion = sceneMotion ? 'on' : 'off'
    root.density = density
    root.chatText = chatText
  }, [theme, reduceTransparency, motion, sceneMotion, density, chatText])
  return null
}

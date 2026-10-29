import { useEffect } from 'react'
import { accentVars, useAppearance } from '@/features/appearance-settings/model'

/** Переносит настройки внешнего вида в атрибуты <html>, на которые завязаны токены и стили. */
export function AppearanceSync() {
  const { theme, reduceTransparency, motion, sceneMotion, density, chatText, accent } = useAppearance()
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
    const vars = accentVars(accent, theme)
    for (const [name, value] of Object.entries(vars)) style.setProperty(name, value)
    try {
      localStorage.setItem('aura-accent', JSON.stringify(vars))
    } catch {}
  }, [accent, theme])
  return null
}

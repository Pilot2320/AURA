import type { GuildScene } from '@aura/contracts'
import { create } from 'zustand'

/**
 * Временная сцена поверх текущей: пока пользователь выбирает сцену нового клана, фон всего приложения
 * перетекает в неё. null — обычная сцена страницы. Страница, которая включила предпросмотр, сбрасывает его при уходе.
 */
export const useScenePreview = create<{
  scene: GuildScene | null
  set: (scene: GuildScene | null) => void
}>()((set) => ({ scene: null, set: (scene) => set({ scene }) }))

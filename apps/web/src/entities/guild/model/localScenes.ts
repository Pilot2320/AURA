import type { GuildScene } from '@aura/contracts'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface LocalScenesState {
  scenes: Record<string, GuildScene>
  remember: (guildId: string, scene: GuildScene) => void
}

/**
 * Сцены кланов, выбранные при создании. core пока не хранит Guild.scene (docs/team/backend.md, 6.1),
 * поэтому помним их в localStorage этого браузера. Когда core начнёт отдавать scene, его значение главнее.
 */
export const useLocalScenes = create<LocalScenesState>()(
  persist(
    (set) => ({
      scenes: {},
      remember: (guildId, scene) => set((s) => ({ scenes: { ...s.scenes, [guildId]: scene } })),
    }),
    { name: 'aura-guild-scenes' },
  ),
)

/** Сцена с сервера, а если её нет — запомненная локально */
export function withLocalScene<T extends { id: string; scene?: GuildScene }>(guild: T): T {
  if (guild.scene) return guild
  const scene = useLocalScenes.getState().scenes[guild.id]
  return scene ? { ...guild, scene } : guild
}

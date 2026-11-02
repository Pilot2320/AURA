import type { EquippedItem, ProfileLook } from '@aura/contracts'
import { knownRenderer, rarityColors } from './catalog'

export type ResolvedLook = ProfileLook & {
  equippedFrame?: { rarity: string; animated: boolean; rendererKey: string }
  equippedAvatar?: { rarity: string; rendererKey: string }
}
export function equippedLook(
  base: ProfileLook | undefined,
  equipped: EquippedItem[],
): ResolvedLook | undefined {
  let look: ResolvedLook | undefined = base
  for (const item of equipped) {
    const renderer = knownRenderer(item)
    if (!renderer) continue
    if (item.category === 'avatar')
      look = {
        ...look,
        equippedAvatar: { rarity: renderer.rarity, rendererKey: item.definition.renderer_key },
      }
    if (item.category === 'avatar_frame')
      look = {
        ...look,
        equippedFrame: {
          rarity: renderer.rarity,
          animated: renderer.animated,
          rendererKey: item.definition.renderer_key,
        },
      }
    if (item.category === 'nickname_style')
      look = {
        ...look,
        nick: {
          style: renderer.rarity === 'blue' ? 'plain' : renderer.rarity === 'red' ? 'glow' : 'gradient',
          colors: rarityColors[renderer.rarity],
          font: renderer.rarity === 'gold' ? 'blade' : 'regular',
          ...(renderer.rarity === 'gold' ? { emblem: 'crown' } : {}),
        },
      }
  }
  return look
}

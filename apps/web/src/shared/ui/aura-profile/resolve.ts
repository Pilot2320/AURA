import { profileArt } from './catalog'
export type EquippedArt = { rendererKey: string; rarity: string }
export function resolveProfileArt(kind: 'avatar' | 'frame', item?: EquippedArt | null) {
  return item
    ? profileArt.find(
        (p) => p.kind === kind && p.rendererKey === item.rendererKey && p.shopRarity === item.rarity,
      )
    : undefined
}

import type { ItemDefinition, ShopCategory, ShopRarity } from '@aura/contracts'
import { themeArtwork } from '@/shared/themes/aura/artwork'
import { type ThemeId, themes } from '@/shared/themes/aura/engine.js'
import { profileArt } from '@/shared/ui/aura-profile/catalog'
export interface DesignItem {
  id: string
  kind: 'theme' | 'frame' | 'avatar'
  name: string
  rarity: ShopRarity
  series: string
  seriesLabel: string
  rendererKey: string
  category?: ShopCategory
  definition: ItemDefinition
  preview: string
  themeId?: ThemeId
}
export const designItems: DesignItem[] = [
  ...themes.map(
    (t): DesignItem => ({
      id: `theme-aura-${t.id}`,
      kind: 'theme',
      name: t.name,
      rarity: t.shopRarity,
      series: 'themes',
      seriesLabel: 'Темы интерфейса',
      rendererKey: t.rendererKey,
      category: 'theme',
      definition: {
        renderer_key: t.rendererKey,
        animated: t.animated,
        assets: {
          preview: t.id === 'winter-express' ? themeArtwork[t.id] : `/assets/aura-themes/v1/${t.id}.svg`,
        },
      },
      preview: themeArtwork[t.id],
      themeId: t.id,
    }),
  ),
  ...profileArt.map(
    (p): DesignItem => ({
      id: p.id,
      kind: p.kind,
      name: p.name,
      rarity: p.shopRarity,
      series: p.theme,
      seriesLabel: p.themeLabel,
      rendererKey: p.rendererKey,
      category: p.kind === 'frame' ? 'avatar_frame' : 'avatar',
      definition: {
        renderer_key: p.rendererKey,
        animated: true,
        ...(p.kind === 'frame'
          ? { assets: { art: p.assetUrl, preview: `/assets/aura-profile/v1/posters/${p.id}.png` } }
          : {}),
      },
      preview: `/assets/aura-profile/v1/posters/${p.id}.png`,
    }),
  ),
]

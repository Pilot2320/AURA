import type { EquippedItem, ShopItem } from '@aura/contracts'
import type { CSSProperties } from 'react'
import { themeArtwork } from '@/shared/themes/aura/artwork'
import { resolveTheme } from '@/shared/themes/aura/engine.js'
import { Icon } from '@/shared/ui'
import { ProfileArt } from '@/shared/ui/aura-profile/ProfileArt'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { knownRenderer, rarityColors } from '../lib/catalog'
import { CosmeticArt } from './CosmeticArt'
import { PetVisual } from './PetVisual'
import './ItemArt.css'

export function ItemArt({
  item,
  compact = false,
}: {
  item: Pick<ShopItem, 'category' | 'definition' | 'rarity' | 'name'> | EquippedItem
  compact?: boolean
}) {
  const renderer = knownRenderer(item)
  const collectible = resolveTheme(item)
  const frame =
    item.category === 'avatar_frame' &&
    resolveProfileArt('frame', { rendererKey: item.definition.renderer_key, rarity: item.rarity })
  const colors = rarityColors[item.rarity]
  const avatar =
    item.category === 'avatar' &&
    resolveProfileArt('avatar', { rendererKey: item.definition.renderer_key, rarity: item.rarity })
  return (
    <div
      className="item-art"
      data-category={item.category}
      data-rarity={item.rarity}
      data-compact={compact || undefined}
      data-art-renderer={renderer ? item.category : 'unavailable'}
      style={{ '--item-a': colors[0], '--item-b': colors[1] } as CSSProperties}
      aria-label={`Предпросмотр: ${item.name}`}
      role="img"
    >
      <i className="item-art__facet" aria-hidden="true" />
      {frame || avatar ? (
        <ProfileArt
          frame={frame ? { rendererKey: frame.rendererKey, rarity: item.rarity } : undefined}
          avatar={avatar ? { rendererKey: avatar.rendererKey, rarity: item.rarity } : undefined}
          initials="A"
          label={item.name}
          size={compact ? 48 : 160}
          animated={false}
        />
      ) : collectible ? (
        <img className="aura-theme-item-art" src={themeArtwork[collectible.id]} alt="" />
      ) : !renderer ? (
        <Icon name="gem" size={compact ? 24 : 46} />
      ) : renderer.species ? (
        <div className="item-art__pet">
          <PetVisual definition={item.definition} species={renderer.species} rarity={item.rarity} />
        </div>
      ) : item.category === 'nickname_style' ? (
        <div className="item-art__signature">
          <svg viewBox="0 0 160 100" aria-hidden="true">
            <path
              d="m15 50 26-28 14 7-17 21 17 21-14 7zm130 0-26-28-14 7 17 21-17 21 14 7z"
              fill="var(--item-b)"
              opacity=".5"
            />
            <path
              d="m52 76 28 12 28-12m-50-52L80 14l22 10"
              fill="none"
              stroke="var(--item-a)"
              strokeWidth="2"
            />
          </svg>
          <strong className="item-art__nick">
            Raven
            {renderer.rarity === 'gold' && (
              <span>
                <Icon name="crown" size={16} />
              </span>
            )}
          </strong>
        </div>
      ) : (
        <CosmeticArt category={item.category} rarity={item.rarity} animated={renderer.animated} />
      )}
    </div>
  )
}

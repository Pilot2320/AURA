import type { EquippedItem, ShopItem } from '@aura/contracts'
import type { CSSProperties } from 'react'
import { Icon } from '@/shared/ui'
import { knownRenderer, rarityColors } from '../lib/catalog'
import { petShapes } from '../lib/petShapes'
import './ItemArt.css'

export function ItemArt({
  item,
  compact = false,
}: {
  item: Pick<ShopItem, 'category' | 'definition' | 'rarity' | 'name'> | EquippedItem
  compact?: boolean
}) {
  const renderer = knownRenderer(item)
  const colors = rarityColors[item.rarity]
  const species = renderer?.species ? petShapes[renderer.species] : undefined
  return (
    <div
      className="item-art"
      data-category={item.category}
      data-rarity={item.rarity}
      data-compact={compact || undefined}
      style={{ '--item-a': colors[0], '--item-b': colors[1] } as CSSProperties}
      aria-label={`Предпросмотр: ${item.name}`}
      role="img"
    >
      <i className="item-art__facet" aria-hidden="true" />
      {!renderer ? (
        <Icon name="gem" size={compact ? 24 : 46} />
      ) : species ? (
        <svg viewBox="0 0 96 96" aria-hidden="true" className="item-art__pet">
          <path d={species.ears} fill="var(--item-b)" />
          <path d="M22 35Q48 17 74 35L80 61Q75 84 48 87 21 84 16 61Z" fill="var(--item-b)" />
          <path d="M22 50q26 18 52 0L69 75 48 85 27 75Z" fill="var(--item-a)" opacity=".5" />
          <path
            d={species.face}
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M30 45h8m20 0h8" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
        </svg>
      ) : item.category === 'avatar_frame' ? (
        <div className="item-art__avatar" data-animated={renderer.animated || undefined}>
          A<span />
        </div>
      ) : item.category === 'nickname_style' ? (
        <strong className="item-art__nick">
          Raven
          {renderer.rarity === 'gold' && (
            <span>
              <Icon name="crown" size={16} />
            </span>
          )}
        </strong>
      ) : item.category === 'theme' ? (
        <div className="item-art__theme">
          <i />
          <span />
          <span />
          <b />
        </div>
      ) : item.category === 'sound_pack' ? (
        <div className="item-art__sound">
          {[24, 44, 64, 38, 78, 52, 28].map((height, i) => (
            <i key={String(i)} style={{ height }} />
          ))}
        </div>
      ) : (
        <div className="item-art__animation">
          <Icon name="blade" size={64} />
          <i />
          <i />
        </div>
      )}
    </div>
  )
}

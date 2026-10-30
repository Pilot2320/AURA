import type { EquippedItem, ShopItem } from '@aura/contracts'
import type { CSSProperties } from 'react'
import { Icon } from '@/shared/ui'
import { knownRenderer, rarityColors } from '../lib/catalog'
import './ItemArt.css'

const animals: Record<string, { ears: string; face: string }> = {
  kitten: {
    ears: 'M20 37 15 7 37 24M59 24 81 7 76 39',
    face: 'M27 55h-9m12 9-10 3m46-12h12m-15 9 12 3M43 65l5 4 5-4',
  },
  puppy: { ears: 'M27 25 9 22 9 59 24 51M69 25l18-3v37l-15-8', face: 'M37 64q11 15 22 0M43 59h10l-5 7z' },
  hamster: {
    ears: 'M26 30C8 33 8 7 25 10l9 15M62 25l9-15c17-3 17 23-1 20',
    face: 'M26 64h8m28 0h8M43 60l5 4 5-4M43 69v7h10v-7',
  },
  fox: { ears: 'M22 37 13 6 40 25M56 25 83 6 74 37', face: 'M22 53l26 26 26-26M42 62h12l-6 7z' },
  piglet: {
    ears: 'M28 28 10 17l4 30M68 28l18-11-4 30',
    face: 'M35 60q13-8 26 0v13q-13 8-26 0zM42 64v5m12-5v5',
  },
  bunny: { ears: 'M30 29C10-6 28-5 40 26M56 26C68-5 86-6 66 29', face: 'M43 59l5 5 5-5M43 68v9h10v-9' },
  hippo: {
    ears: 'M29 29C9 31 13 11 25 16M67 29c20 2 16-18 4-13',
    face: 'M23 57q25-14 50 0v16q-25 13-50 0zM33 61v3m30-3v3',
  },
  dragon: {
    ears: 'M24 31 13 8l24 16M59 24 83 8 72 31M42 24l6-17 6 17',
    face: 'M27 62l9 8 12-4 12 4 9-8M36 68v7m24-7v7',
  },
}
export function ItemArt({
  item,
  compact = false,
}: {
  item: Pick<ShopItem, 'category' | 'definition' | 'rarity' | 'name'> | EquippedItem
  compact?: boolean
}) {
  const renderer = knownRenderer(item)
  const colors = rarityColors[item.rarity]
  const species = renderer?.species ? animals[renderer.species] : undefined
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

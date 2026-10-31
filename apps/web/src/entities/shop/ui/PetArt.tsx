import type { ShopRarity } from '@aura/contracts'
import type { CSSProperties, Ref } from 'react'
import { rarityColors } from '../lib/catalog'
import { type PetSpecies, petPixels } from '../lib/petPixels'
import './PetArt.css'

export type PetMood = 'idle' | 'pet' | 'voice' | 'jump' | 'land'
export function PetArt({
  species,
  rarity,
  mood = 'idle',
  eyesRef,
  animate = false,
}: {
  species: PetSpecies
  rarity: ShopRarity
  mood?: PetMood
  eyesRef?: Ref<SVGGElement>
  animate?: boolean
}) {
  const sprite = petPixels[species]
  const [left, top, distance] = sprite.eyes
  return (
    <svg
      viewBox="0 0 32 36"
      aria-hidden="true"
      className="pet-art"
      data-species={species}
      data-mood={mood}
      data-animate={animate || undefined}
      data-pixel-art="true"
      style={{ '--pet-hi': rarityColors[rarity][0], '--pet-coat': rarityColors[rarity][1] } as CSSProperties}
    >
      <path className="pet-art__shadow" d="M9 34h16v1H9z" />
      <g className="pet-art__body">
        {sprite.layers.map((layer) => (
          <path key={layer.fill} d={layer.d} fill={layer.fill} />
        ))}
        <rect
          x={sprite.collar[0]}
          y={sprite.collar[1]}
          width={sprite.collar[2]}
          height={sprite.collar[3]}
          fill="var(--pet-coat)"
        />
        <rect x="16" y={sprite.collar[1]} width="2" height="2" fill="var(--pet-hi)" />
        <g ref={eyesRef} className="pet-art__eyes" fill="#292330">
          {[left, left + distance].map((x) =>
            mood === 'pet' ? (
              <path key={x} d={`M${x} ${top + 1}v-1h2v1h1v1h-1v-1z`} />
            ) : (
              <g key={x}>
                <rect x={x} y={top} width="2" height="3" />
                <rect x={x} y={top} width="1" height="1" fill="#fff9eb" />
              </g>
            ),
          )}
        </g>
        {mood === 'voice' && (
          <rect x="15" y={species === 'hamster' ? 24 : 21} width="3" height="2" fill="#612d43" />
        )}
      </g>
      {mood === 'pet' && (
        <path className="pet-art__heart" d="M25 4h2v1h1V4h2v3h-1v1h-1v1h-1V8h-1V7h-1z" fill="#ee8298" />
      )}
      {mood === 'voice' && (
        <path className="pet-art__voice" d="M28 11h1v2h1v4h-1v2h-1v-3h1v-2h-1z" fill="var(--pet-hi)" />
      )}
    </svg>
  )
}

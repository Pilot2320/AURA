import type { ShopRarity } from '@aura/contracts'
import type { CSSProperties, Ref } from 'react'
import { rarityColors } from '../lib/catalog'
import { type PetSpecies, petShapes } from '../lib/petShapes'
import './PetArt.css'

export type PetMood = 'idle' | 'pet' | 'voice'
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
  const shape = petShapes[species]
  const colors = rarityColors[rarity]
  return (
    <svg
      viewBox="0 0 128 144"
      aria-hidden="true"
      className="pet-art"
      data-species={species}
      data-mood={mood}
      data-animate={animate || undefined}
      style={{ '--pet-hi': colors[0], '--pet-coat': colors[1] } as CSSProperties}
    >
      <ellipse cx="64" cy="136" rx="33" ry="5" className="pet-art__shadow" />
      <g className="pet-art__body">
        <path
          d={shape.tail}
          className="pet-art__tail"
          fill="none"
          stroke="var(--pet-coat)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <path d="M39 76Q64 66 89 76L98 121 82 135H46L30 121Z" fill="var(--pet-coat)" />
        <path d="M48 88h32l6 36-22 8-22-8Z" fill="var(--pet-hi)" opacity=".5" />
        <path d="M43 132h15m12 0h15" stroke="var(--pet-hi)" strokeWidth="7" strokeLinecap="round" />
        <g transform="translate(16 0)" className="pet-art__head">
          <path d={shape.ears} fill="var(--pet-coat)" />
          <path d="M22 35Q48 17 74 35L80 61Q75 84 48 87 21 84 16 61Z" fill="var(--pet-coat)" />
          <path d="M22 50q26 18 52 0L69 75 48 85 27 75Z" fill="var(--pet-hi)" opacity=".5" />
          <path
            d={shape.face}
            fill="none"
            stroke="var(--pet-ink)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <g ref={eyesRef} className="pet-art__eyes">
            <path
              d={mood === 'pet' ? 'M30 47q4-7 8 0m20 0q4-7 8 0' : 'M30 45h8m20 0h8'}
              stroke="var(--pet-ink)"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        </g>
      </g>
      {mood === 'pet' && (
        <path className="pet-art__heart" d="m100 27-7-8 4-5 4 3 4-3 4 5Z" fill="var(--pet-hi)" />
      )}
      {mood === 'voice' && (
        <path
          className="pet-art__voice"
          d="M103 38q8 8 0 16m7-24q16 16 0 32"
          fill="none"
          stroke="var(--pet-hi)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
    </svg>
  )
}

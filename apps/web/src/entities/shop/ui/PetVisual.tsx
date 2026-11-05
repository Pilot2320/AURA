import type { ItemDefinition, ShopRarity } from '@aura/contracts'
import type { Ref } from 'react'
import { collectionFromDefinition, collectionUrl } from '../lib/collectionAssets'
import type { PetSpecies } from '../lib/petPixels'
import { CollectionPetArt } from './CollectionPetArt'
import { PetArt, type PetMood } from './PetArt'
import { PixelPetArt } from './PixelPetArt'

export function PetVisual({
  definition,
  species,
  rarity,
  animate = false,
  mood = 'idle',
  reaction = 0,
  eyesRef,
  grounded = false,
}: {
  definition: ItemDefinition
  species: PetSpecies | 'custom'
  rarity: ShopRarity
  animate?: boolean
  mood?: PetMood
  reaction?: number
  eyesRef?: Ref<SVGGElement>
  grounded?: boolean
}) {
  if (definition.renderer_key === 'pet-pixel-v1')
    return <PixelPetArt definition={definition} animate={animate} mood={mood} grounded={grounded} />
  const skin = collectionFromDefinition(definition)
  if (skin)
    return animate || grounded ? (
      <CollectionPetArt
        key={skin.id}
        skin={skin}
        mood={mood}
        reaction={reaction}
        eyesRef={eyesRef}
        grounded={grounded}
        animate={animate}
      />
    ) : (
      <img
        className="pet-art collection-pet-art"
        src={collectionUrl(skin, 'portrait.png')}
        alt=""
        loading="lazy"
        decoding="async"
        data-collection-skin={skin.id}
        data-species={skin.species}
        data-pixel-art="true"
      />
    )
  return species === 'custom' ? null : (
    <PetArt species={species} rarity={rarity} animate={animate} mood={mood} eyesRef={eyesRef} />
  )
}

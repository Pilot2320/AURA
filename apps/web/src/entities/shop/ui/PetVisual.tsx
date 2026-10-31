import type { ItemDefinition, ShopRarity } from '@aura/contracts'
import type { Ref } from 'react'
import { collectionFromDefinition, collectionUrl } from '../lib/collectionAssets'
import type { PetSpecies } from '../lib/petPixels'
import { CollectionPetArt } from './CollectionPetArt'
import { PetArt, type PetMood } from './PetArt'

export function PetVisual({
  definition,
  species,
  rarity,
  animate = false,
  mood = 'idle',
  reaction = 0,
  eyesRef,
}: {
  definition: ItemDefinition
  species: PetSpecies
  rarity: ShopRarity
  animate?: boolean
  mood?: PetMood
  reaction?: number
  eyesRef?: Ref<SVGGElement>
}) {
  const skin = collectionFromDefinition(definition)
  if (skin)
    return animate ? (
      <CollectionPetArt key={skin.id} skin={skin} mood={mood} reaction={reaction} eyesRef={eyesRef} />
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
  return <PetArt species={species} rarity={rarity} animate={animate} mood={mood} eyesRef={eyesRef} />
}

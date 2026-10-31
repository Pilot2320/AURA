import type { ItemDefinition, ShopRarity } from '@aura/contracts'
import { collectionPacks, collectionSkins } from './collectionManifest'
import type { PetSpecies } from './petPixels'

export interface CollectionPack {
  id: string
  name: string
  authorId: string
}
export interface CollectionSkin {
  id: string
  packId: string
  name: string
  species: PetSpecies
  rarity: ShopRarity
  authorId: string
}
export const COLLECTION_BASE = '/assets/aura/v1/'
export { collectionPacks, collectionSkins }

const byId = new Map(collectionSkins.map((skin) => [skin.id, skin]))
export function collectionSkin(id: string | undefined) {
  return id ? byId.get(id) : undefined
}
export function collectionUrl(skin: CollectionSkin, file: string) {
  return `${COLLECTION_BASE}packs/${skin.id}/${file}`
}
export function collectionFromDefinition(definition: ItemDefinition) {
  const legacy = /^pet-(kitten|puppy|hamster|fox|piglet|bunny|hippo|dragon)-(blue|pink|red|gold)$/.exec(
    definition.renderer_key,
  )
  if (legacy) {
    const rarity = { blue: 'rare', pink: 'epic', red: 'legendary', gold: 'mythic' }[legacy[2] as ShopRarity]
    return byId.get(`default/${rarity}/${legacy[1]}`)
  }
  if (definition.renderer_key !== 'pet-collection-v1') return undefined
  const art = definition.assets?.art
  if (!art?.startsWith(`${COLLECTION_BASE}packs/`) || !art.endsWith('/render.json')) return undefined
  const skin = byId.get(art.slice(`${COLLECTION_BASE}packs/`.length, -'/render.json'.length))
  return skin && skin.species === definition.species ? skin : undefined
}
export function collectionDefinition(skin: CollectionSkin): ItemDefinition {
  return {
    renderer_key: 'pet-collection-v1',
    species: skin.species,
    animated: true,
    sound_key: 'pet-collection-voice',
    assets: {
      art: collectionUrl(skin, 'render.json'),
      portrait: collectionUrl(skin, 'portrait.png'),
      voice: collectionUrl(skin, 'audio/pet.wav'),
      jump: collectionUrl(skin, 'audio/jump.wav'),
      land: collectionUrl(skin, 'audio/land.wav'),
    },
  }
}
export function collectionItemId(skin: CollectionSkin) {
  return `pet-${skin.id.replaceAll('/', '-')}`
}

import type { ItemDefinition } from '@aura/contracts'

/** Only the server's immutable publication routes; never arbitrary catalogue URLs. */
export function pixelResources(definition: ItemDefinition) {
  if (definition.renderer_key !== 'pet-pixel-v1') return null
  const project = definition.assets?.project
  const match =
    typeof project === 'string' &&
    /^\/api\/shop\/pet-resources\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/project$/.exec(
      project,
    )
  if (!match) return null
  const poster = `/api/shop/pet-resources/${match[1]}/portrait`
  return definition.assets?.poster === poster ? { project, poster } : null
}

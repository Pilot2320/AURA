import bunny from './assets/pets/bunny.mp3?url&no-inline'
import dragon from './assets/pets/dragon.mp3?url&no-inline'
import fox from './assets/pets/fox.mp3?url&no-inline'
import hamster from './assets/pets/hamster.mp3?url&no-inline'
import hippo from './assets/pets/hippo.mp3?url&no-inline'
import kitten from './assets/pets/kitten.mp3?url&no-inline'
import piglet from './assets/pets/piglet.mp3?url&no-inline'
import puppy from './assets/pets/puppy.mp3?url&no-inline'
import whale from './assets/pets/whale.wav?url&no-inline'

export const petClips = { kitten, puppy, hamster, fox, piglet, bunny, hippo, dragon, whale } as const
export type PetVoice = keyof typeof petClips
const buffers = new Map<string, Promise<AudioBuffer>>()

/** Fixed local assets only. Downloaded on the first explicit voice gesture, never during catalogue rendering. */
export function loadPetClip(context: AudioContext, voice: PetVoice, collectionUrl?: string) {
  if (
    collectionUrl &&
    !/^\/assets\/aura\/v1\/packs\/[a-z0-9_-]+\/(rare|epic|mythic|legendary)\/[a-z]+\/audio\/(pet|jump|land)\.wav$/.test(
      collectionUrl,
    )
  )
    throw new Error('Неизвестный звук.')
  const key = collectionUrl ?? voice
  const cached = buffers.get(key)
  if (cached) return cached
  const request = fetch(collectionUrl ?? petClips[voice], { credentials: 'omit', cache: 'force-cache' })
    .then(async (response) => {
      if (!response.ok) throw new Error('Не удалось загрузить звук питомца.')
      const data = await response.arrayBuffer()
      if (data.byteLength > (collectionUrl ? 128_000 : 64_000))
        throw new Error('Звуковой файл слишком большой.')
      const buffer = await context.decodeAudioData(data)
      if (buffer.duration > (collectionUrl ? 6 : 2) || !buffer.length)
        throw new Error('Звуковой файл повреждён.')
      return buffer
    })
    .catch((error) => {
      buffers.delete(key)
      throw error
    })
  const oldest = buffers.keys().next().value
  if (buffers.size >= 12 && oldest !== undefined) buffers.delete(oldest)
  buffers.set(key, request)
  return request
}

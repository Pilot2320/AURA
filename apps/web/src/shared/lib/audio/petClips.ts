import bunny from './assets/pets/bunny.mp3?url&no-inline'
import dragon from './assets/pets/dragon.mp3?url&no-inline'
import fox from './assets/pets/fox.mp3?url&no-inline'
import hamster from './assets/pets/hamster.mp3?url&no-inline'
import hippo from './assets/pets/hippo.mp3?url&no-inline'
import kitten from './assets/pets/kitten.mp3?url&no-inline'
import piglet from './assets/pets/piglet.mp3?url&no-inline'
import puppy from './assets/pets/puppy.mp3?url&no-inline'

export const petClips = { kitten, puppy, hamster, fox, piglet, bunny, hippo, dragon } as const
export type PetVoice = keyof typeof petClips
const buffers = new Map<PetVoice, Promise<AudioBuffer>>()

/** Fixed local assets only. Downloaded on the first explicit voice gesture, never during catalogue rendering. */
export function loadPetClip(context: AudioContext, voice: PetVoice) {
  const cached = buffers.get(voice)
  if (cached) return cached
  const request = fetch(petClips[voice], { credentials: 'omit', cache: 'force-cache' })
    .then(async (response) => {
      if (!response.ok) throw new Error('Не удалось загрузить звук питомца.')
      const data = await response.arrayBuffer()
      if (data.byteLength > 64_000) throw new Error('Звуковой файл слишком большой.')
      const buffer = await context.decodeAudioData(data)
      if (buffer.duration > 2 || !buffer.length) throw new Error('Звуковой файл повреждён.')
      return buffer
    })
    .catch((error) => {
      buffers.delete(voice)
      throw error
    })
  buffers.set(voice, request)
  return request
}

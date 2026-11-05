import type { ProfileLook } from '@aura/contracts'
import { cleanLook } from '@/entities/user'

function lookSnapshot(look: ProfileLook | null | undefined) {
  return JSON.stringify(cleanLook(look) ?? null, (_key, value: unknown) => {
    if (Array.isArray(value) && value.length === 0) return undefined
    return value
  })
}

export function sameLook(a: ProfileLook | null | undefined, b: ProfileLook | null | undefined) {
  return lookSnapshot(a) === lookSnapshot(b)
}

export function lookInputError(games: string, links: string) {
  const urls = links.trim().split(/\s+/).filter(Boolean)
  if (urls.length > 5) return 'Можно добавить до пяти ссылок.'
  if (urls.some((url) => !cleanLook({ page: { links: [url] } })?.page?.links?.length))
    return 'Для каждой ссылки нужен полный адрес с https длиной до 200 символов.'
  if (games.split(',').filter((game) => game.trim()).length > 6) return 'Можно указать до шести игр.'
  return ''
}

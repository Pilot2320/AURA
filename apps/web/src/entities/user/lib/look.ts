import type { NickEmblem, ProfileLook } from '@aura/contracts'
import type { IconName } from '@/shared/ui'

export const nickEmblems: ReadonlyArray<{ value: NickEmblem; label: string; icon: IconName }> = [
  { value: 'chevron', label: 'Шеврон', icon: 'chevron' },
  { value: 'blade', label: 'Клинок', icon: 'blade' },
  { value: 'diamond', label: 'Ромб', icon: 'gem' },
  { value: 'flame', label: 'Пламя', icon: 'flame' },
  { value: 'crown', label: 'Корона', icon: 'crown' },
  { value: 'shield', label: 'Щит', icon: 'shield' },
]

/** Ссылки — только https, без кавычек и пробелов (идут в href и в CSS) */
const safeUrl = (u: unknown) =>
  typeof u === 'string' && /^https:\/\/[^\s"'<>()]+$/i.test(u) && u.length <= 200 ? u : undefined
/** Картинки галереи — из media: свой адрес (/…, но не //чужой-сайт) или https */
const safeImage = (u: unknown) =>
  typeof u === 'string' && /^(\/(?!\/)|https:\/\/)[^\s"'<>()]+$/i.test(u) ? u : undefined

/** Содержимое профиля. Старые декоративные поля исключаются даже из сохранённых данных сервера. */
export function cleanLook(raw: unknown): ProfileLook | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as ProfileLook
  const look: ProfileLook = {}

  const text = r.status?.text?.trim().slice(0, 60)
  if (text) look.status = { text, emoji: r.status?.emoji?.slice(0, 4) || undefined }

  const page: NonNullable<ProfileLook['page']> = {
    games: r.page?.games
      ?.map((g) => String(g).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 6),
    links: r.page?.links?.flatMap((u) => safeUrl(u) ?? []).slice(0, 5),
    gallery: r.page?.gallery
      ?.flatMap((g) => {
        const url = safeImage(g?.url)
        return url && typeof g.fileId === 'string' ? [{ fileId: g.fileId, url }] : []
      })
      .slice(0, 4),
  }
  if (page.games?.length || page.links?.length || page.gallery?.length) {
    look.page = page
  }
  return Object.values(look).some(Boolean) ? look : undefined
}

/** Что за ссылка — для значка и подписи на странице профиля */
export function linkKind(url: string): { label: string; icon: IconName } {
  const host = (() => {
    try {
      return new URL(url).hostname.replace(/^www\./, '')
    } catch {
      return ''
    }
  })()
  if (host.endsWith('steamcommunity.com') || host.endsWith('steampowered.com'))
    return { label: 'Steam', icon: 'play' }
  if (host.endsWith('twitch.tv')) return { label: 'Twitch', icon: 'screen' }
  if (host.endsWith('youtube.com') || host === 'youtu.be') return { label: 'YouTube', icon: 'play' }
  if (host === 't.me' || host.endsWith('telegram.me')) return { label: 'Telegram', icon: 'send' }
  if (host.endsWith('discord.gg') || host.endsWith('discord.com')) return { label: 'Discord', icon: 'chat' }
  return { label: host || 'Ссылка', icon: 'link' }
}

import type {
  AvatarFrame,
  CardPattern,
  GuildScene,
  NickEmblem,
  NickFont,
  NickStyle,
  ProfileLook,
} from '@aura/contracts'
import type { IconName } from '@/shared/ui'

/** Сервер пока не хранит оформление (задача #46): сохраняем черновик локально, видно только вам */
export const LOOK_SERVER_READY = false

export const nickStyles: ReadonlyArray<{ value: NickStyle; label: string }> = [
  { value: 'plain', label: 'Один цвет' },
  { value: 'gradient', label: 'Градиент' },
  { value: 'glow', label: 'Свечение' },
]

export const nickFonts: ReadonlyArray<{ value: NickFont; label: string }> = [
  { value: 'regular', label: 'Обычное' },
  { value: 'blade', label: 'Клинок' },
  { value: 'caps', label: 'Капс' },
]

export const nickEmblems: ReadonlyArray<{ value: NickEmblem; label: string; icon: IconName }> = [
  { value: 'chevron', label: 'Шеврон', icon: 'chevron' },
  { value: 'blade', label: 'Клинок', icon: 'blade' },
  { value: 'diamond', label: 'Ромб', icon: 'gem' },
  { value: 'flame', label: 'Пламя', icon: 'flame' },
  { value: 'crown', label: 'Корона', icon: 'crown' },
  { value: 'shield', label: 'Щит', icon: 'shield' },
]

export const avatarFrames: ReadonlyArray<{ value: AvatarFrame; label: string }> = [
  { value: 'accent', label: 'Кромка' },
  { value: 'double', label: 'Двойная' },
  { value: 'chevron', label: 'Шеврон' },
  { value: 'blade', label: 'Клинок' },
  { value: 'facets', label: 'Грани' },
  { value: 'gold', label: 'Золото' },
  { value: 'flame', label: 'Пламя' },
  { value: 'ice', label: 'Лёд' },
]

export const cardPatterns: ReadonlyArray<{ value: CardPattern; label: string }> = [
  { value: 'facets', label: 'Грани' },
  { value: 'stripes', label: 'Полосы' },
  { value: 'chevrons', label: 'Шевроны' },
  { value: 'diamonds', label: 'Ромбы' },
  { value: 'plain', label: 'Гладкий' },
]

/** Пары цветов для ника — светлые, чтобы на тёмной подложке чата контраст был не ниже 4.5:1 */
export const nickPalettes: ReadonlyArray<[string, string]> = [
  ['#c9b5ff', '#8b5cff'],
  ['#7ee7ff', '#3fd6e0'],
  ['#ffd36e', '#ff9f43'],
  ['#ff9ac1', '#ff5c8a'],
  ['#a6ffcb', '#12d8a5'],
  ['#ffffff', '#b8b3d1'],
]

/** Пары цветов шапки карточки — насыщенные, под ними белый ник */
export const cardPalettes: ReadonlyArray<[string, string]> = [
  ['#6b3bff', '#1b1238'],
  ['#ff4d8d', '#3a0f2a'],
  ['#12b5c9', '#0b2733'],
  ['#ff8a2a', '#3a1a08'],
  ['#2fbf71', '#0d2a1c'],
  ['#5a6b8c', '#141a26'],
]

const HEX = /^#[0-9a-f]{6}$/i
const SCENES: GuildScene[] = ['violet', 'pink', 'teal', 'gold', 'indigo']
const pick = <T extends string>(v: unknown, list: ReadonlyArray<{ value: T }>) =>
  list.some((x) => x.value === v) ? (v as T) : undefined
const pair = (v: unknown): [string, string] | undefined =>
  Array.isArray(v) && v.length === 2 && v.every((c) => typeof c === 'string' && HEX.test(c))
    ? [v[0], v[1]]
    : undefined
/** Ссылки — только https, без кавычек и пробелов (идут в href и в CSS) */
const safeUrl = (u: unknown) =>
  typeof u === 'string' && /^https:\/\/[^\s"'<>()]+$/i.test(u) && u.length <= 200 ? u : undefined
/** Картинки галереи — из media: свой адрес (/…, но не //чужой-сайт) или https */
const safeImage = (u: unknown) =>
  typeof u === 'string' && /^(\/(?!\/)|https:\/\/)[^\s"'<>()]+$/i.test(u) ? u : undefined

/** Оформление с сервера или из черновика — только известные значения, без лишнего (это чужой ввод) */
export function cleanLook(raw: unknown): ProfileLook | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as ProfileLook
  const look: ProfileLook = {}

  const style = pick(r.nick?.style, nickStyles)
  const nickColors = pair(r.nick?.colors)
  if (style && nickColors) {
    look.nick = {
      style,
      colors: nickColors,
      emblem: pick(r.nick?.emblem, nickEmblems),
      font: pick(r.nick?.font, nickFonts),
    }
  }
  look.frame = pick(r.frame, avatarFrames)
  const pattern = pick(r.card?.pattern, cardPatterns)
  const cardColors = pair(r.card?.colors)
  if (pattern && cardColors) look.card = { pattern, colors: cardColors }

  const text = r.status?.text?.trim().slice(0, 60)
  if (text) look.status = { text, emoji: r.status?.emoji?.slice(0, 4) || undefined }

  const page: NonNullable<ProfileLook['page']> = {
    scene: SCENES.includes(r.page?.scene as GuildScene) ? r.page?.scene : undefined,
    accent: typeof r.page?.accent === 'string' && HEX.test(r.page.accent) ? r.page.accent : undefined,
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
  if (page.scene || page.accent || page.games?.length || page.links?.length || page.gallery?.length) {
    look.page = page
  }
  return Object.values(look).some(Boolean) ? look : undefined
}

/** Фон шапки карточки и страницы профиля по узору: цвета уже проверены cleanLook (только #rrggbb) */
export function cardBackground({ pattern, colors: [a, b] }: NonNullable<ProfileLook['card']>) {
  const base = `linear-gradient(135deg, ${a}, ${b})`
  const line = 'rgb(255 255 255 / 0.09)'
  switch (pattern) {
    case 'facets':
      return `linear-gradient(115deg, ${a} 0 42%, color-mix(in srgb, ${a} 55%, ${b}) 42% 70%, ${b} 70%)`
    case 'stripes':
      return `repeating-linear-gradient(-35deg, ${line} 0 3px, transparent 3px 18px), ${base}`
    case 'chevrons':
      return `linear-gradient(135deg, transparent 75%, ${line} 0) 0 0 / 28px 28px, linear-gradient(225deg, transparent 75%, ${line} 0) 0 0 / 28px 28px, ${base}`
    case 'diamonds':
      return `conic-gradient(from 45deg, ${line} 25%, transparent 0 50%, ${line} 0 75%, transparent 0) 0 0 / 22px 22px, ${base}`
    default:
      return base
  }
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

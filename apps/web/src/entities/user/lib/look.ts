import type { AvatarFrame, NickEmblem, NickStyle, ProfileLook } from '@aura/contracts'
import type { IconName } from '@/shared/ui'

/** Сервер пока не хранит оформление (задача #46): сохраняем черновик локально, видно только вам */
export const LOOK_SERVER_READY = false

export const nickStyles: ReadonlyArray<{ value: NickStyle; label: string }> = [
  { value: 'plain', label: 'Цвет' },
  { value: 'gradient', label: 'Градиент' },
  { value: 'glow', label: 'Свечение' },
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
  { value: 'chevron', label: 'Шеврон' },
  { value: 'blade', label: 'Клинок' },
  { value: 'facets', label: 'Грани' },
  { value: 'gold', label: 'Золото' },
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

const HEX = /^#[0-9a-f]{6}$/i
const pick = <T extends string>(v: unknown, list: ReadonlyArray<{ value: T }>) =>
  list.some((x) => x.value === v) ? (v as T) : undefined

/** Оформление с сервера или из черновика — только известные значения, без лишнего (чужой ввод) */
export function cleanLook(raw: unknown): ProfileLook | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as ProfileLook
  const look: ProfileLook = {}
  const style = pick(r.nick?.style, nickStyles)
  const colors = r.nick?.colors
  if (style && Array.isArray(colors) && colors.every((c) => HEX.test(c))) {
    look.nick = {
      style,
      colors: [colors[0], colors[1] ?? colors[0]],
      emblem: pick(r.nick?.emblem, nickEmblems),
    }
  }
  look.frame = pick(r.frame, avatarFrames)
  const text = r.status?.text?.trim().slice(0, 60)
  if (text) look.status = { text, emoji: r.status?.emoji?.slice(0, 4) || undefined }
  const games = r.page?.games
    ?.map((g) => g.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 6)
  if (r.page?.scene || games?.length) look.page = { scene: r.page?.scene, games }
  return Object.values(look).some(Boolean) ? look : undefined
}

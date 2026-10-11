import type { UpdateProfileRequest, User } from '@aura/contracts'

/** Картинка в черновике: новый файл (уже обрезанный), «убрать» или без изменений */
export type ImageDraft = { file: File; url: string } | { remove: true } | undefined

export interface LookDraft {
  avatar: ImageDraft
  banner: ImageDraft
  color?: string
  bio?: string
}

/** Что из отправленного сервер действительно сохранил — по ответу PATCH /users/me */
export function savedFields(sent: UpdateProfileRequest, me: User) {
  const missing: string[] = []
  if (sent.avatarFileId && !me.avatarUrl) missing.push('аватар')
  if (sent.bannerFileId && !me.bannerUrl) missing.push('баннер')
  if (sent.color && me.color.toLowerCase() !== sent.color.toLowerCase()) missing.push('цвет')
  if (sent.bio !== undefined && (me.bio ?? '') !== sent.bio) missing.push('«о себе»')
  return missing
}

/** Как карточка выглядит с черновиком — для предпросмотра */
export function withDraft<
  T extends Pick<User, 'color'> & Partial<Pick<User, 'avatarUrl' | 'bannerUrl' | 'bio'>>,
>(user: T, d: LookDraft): T {
  const url = (img: ImageDraft, current?: string) =>
    img === undefined ? current : 'remove' in img ? undefined : img.url
  return {
    ...user,
    avatarUrl: url(d.avatar, user.avatarUrl),
    bannerUrl: url(d.banner, user.bannerUrl),
    color: d.color ?? user.color,
    bio: d.bio ?? user.bio,
  }
}

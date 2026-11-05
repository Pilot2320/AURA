import type { UpdateProfileRequest, User } from '@aura/contracts'

import { draftUrl, type ImageDraft } from '@/shared/lib/image/draft'

export interface LookDraft {
  avatar: ImageDraft
  banner: ImageDraft
  color?: string
  bio?: string
}
export function profileDraftDirty(
  me: Pick<User, 'avatarUrl' | 'bannerUrl' | 'color' | 'bio'>,
  draft: LookDraft,
) {
  return !!(
    (draft.avatar && (!('remove' in draft.avatar) || me.avatarUrl)) ||
    (draft.banner && (!('remove' in draft.banner) || me.bannerUrl)) ||
    (draft.color !== undefined && draft.color.toLowerCase() !== me.color.toLowerCase()) ||
    (draft.bio !== undefined && draft.bio.trim() !== (me.bio ?? ''))
  )
}

/** Что из отправленного сервер действительно сохранил — по ответу PATCH /users/me */
export function savedFields(sent: UpdateProfileRequest, me: User) {
  const missing: string[] = []
  if (sent.avatarFileId && !me.avatarUrl) missing.push('аватар')
  if (sent.avatarFileId === null && me.avatarUrl) missing.push('удаление аватара')
  if (sent.bannerFileId && !me.bannerUrl) missing.push('баннер')
  if (sent.bannerFileId === null && me.bannerUrl) missing.push('удаление баннера')
  if (sent.color && me.color.toLowerCase() !== sent.color.toLowerCase()) missing.push('цвет')
  if (sent.bio !== undefined && (me.bio ?? '') !== sent.bio) missing.push('«о себе»')
  return missing
}

/** Как карточка выглядит с черновиком — для предпросмотра */
export function withDraft<
  T extends Pick<User, 'color'> & Partial<Pick<User, 'avatarUrl' | 'bannerUrl' | 'bio'>>,
>(user: T, d: LookDraft): T {
  return {
    ...user,
    avatarUrl: draftUrl(d.avatar, user.avatarUrl),
    bannerUrl: draftUrl(d.banner, user.bannerUrl),
    color: d.color ?? user.color,
    bio: d.bio ?? user.bio,
  }
}

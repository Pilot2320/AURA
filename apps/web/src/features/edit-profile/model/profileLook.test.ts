import type { User } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { profileDraftDirty, savedFields, withDraft } from './profileLook'

const me: User = { id: 'u', nickname: 'hugin', initials: 'HU', color: '#8B5CFF', presence: 'online' }

describe('savedFields', () => {
  it('сервис сохранил только ник — остальное не сохранено', () => {
    expect(savedFields({ avatarFileId: 'f', bio: 'саппорт', color: '#22C55E' }, me)).toEqual([
      'аватар',
      'цвет',
      '«о себе»',
    ])
  })
  it('сервис сохранил всё — пусто', () => {
    const saved = { ...me, avatarUrl: '/a.webp', color: '#22c55e', bio: 'саппорт' }
    expect(savedFields({ avatarFileId: 'f', bio: 'саппорт', color: '#22C55E' }, saved)).toEqual([])
  })
  it('checks that requested image removals were actually saved', () => {
    expect(
      savedFields({ avatarFileId: null, bannerFileId: null }, { ...me, avatarUrl: '/a', bannerUrl: '/b' }),
    ).toEqual(['удаление аватара', 'удаление баннера'])
    expect(savedFields({ avatarFileId: null, bannerFileId: null }, me)).toEqual([])
  })
})
describe('profile draft detection', () => {
  it('ignores reverted values and removing an absent image', () => {
    expect(
      profileDraftDirty(me, { avatar: { remove: true }, banner: undefined, color: '#8b5cff', bio: '  ' }),
    ).toBe(false)
  })
  it('protects changed fields and existing images marked for removal', () => {
    expect(profileDraftDirty(me, { avatar: undefined, banner: undefined, bio: 'hello' })).toBe(true)
    expect(
      profileDraftDirty({ ...me, avatarUrl: '/a' }, { avatar: { remove: true }, banner: undefined }),
    ).toBe(true)
  })
})

describe('withDraft', () => {
  it('новый аватар, убранный баннер, свой цвет', () => {
    const user = { ...me, bannerUrl: '/b.webp' }
    const file = new File([], 'a.webp')
    expect(
      withDraft(user, { avatar: { file, url: 'blob:a' }, banner: { remove: true }, color: '#fff' }),
    ).toMatchObject({
      avatarUrl: 'blob:a',
      bannerUrl: undefined,
      color: '#fff',
    })
  })
})

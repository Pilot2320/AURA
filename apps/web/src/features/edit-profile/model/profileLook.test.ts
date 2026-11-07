import type { User } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { profileDraftDirty, savedFields, withDraft } from './profileLook'

const me: User = { id: 'u', nickname: 'hugin', initials: 'HU', color: '#8B5CFF', presence: 'online' }

describe('savedFields', () => {
  it('сервис сохранил только ник — остальное не сохранено', () => {
    expect(savedFields({ avatarFileId: 'f', bio: 'саппорт' }, me)).toEqual(['аватар', '«о себе»'])
  })
  it('сервис сохранил всё — пусто', () => {
    const saved = { ...me, avatarUrl: '/a.webp', bio: 'саппорт' }
    expect(savedFields({ avatarFileId: 'f', bio: 'саппорт' }, saved)).toEqual([])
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
    expect(profileDraftDirty(me, { avatar: { remove: true }, banner: undefined, bio: '  ' })).toBe(false)
  })
  it('protects changed fields and existing images marked for removal', () => {
    expect(profileDraftDirty(me, { avatar: undefined, banner: undefined, bio: 'hello' })).toBe(true)
    expect(
      profileDraftDirty({ ...me, avatarUrl: '/a' }, { avatar: { remove: true }, banner: undefined }),
    ).toBe(true)
  })
})

describe('withDraft', () => {
  it('новый аватар и убранный баннер', () => {
    const user = { ...me, bannerUrl: '/b.webp' }
    const file = new File([], 'a.webp')
    expect(withDraft(user, { avatar: { file, url: 'blob:a' }, banner: { remove: true } })).toMatchObject({
      avatarUrl: 'blob:a',
      bannerUrl: undefined,
    })
  })
})

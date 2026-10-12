import type { User } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { savedFields, withDraft } from './profileLook'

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

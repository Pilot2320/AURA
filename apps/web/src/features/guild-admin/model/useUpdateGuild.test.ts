import type { Guild } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { missingGuildFields } from './useUpdateGuild'

const guild: Guild = {
  id: 'g',
  name: 'Night Raid',
  short: 'NR',
  kind: 'clan',
  membersTotal: 1,
  membersOnline: 1,
}

describe('missingGuildFields', () => {
  it('сервис ничего не поменял — всё отправленное не сохранено', () => {
    expect(missingGuildFields({ name: 'Ravens', short: 'RV', iconFileId: 'f' }, guild)).toEqual([
      'название',
      'тег',
      'значок',
    ])
  })
  it('сохранил всё — пусто', () => {
    const saved = { ...guild, name: 'Ravens', short: 'RV', iconUrl: '/i.webp' }
    expect(missingGuildFields({ name: 'Ravens', short: 'RV', iconFileId: 'f' }, saved)).toEqual([])
  })
})

import type { Channel, DirectChannel, Guild, Message } from '@aura/contracts'
import { QueryClient } from '@tanstack/react-query'
import { describe, expect, it, vi } from 'vitest'
import { type StructureContext, structureEvents, touchDm } from './structureEvents'

const guild = (id: string, name = id): Guild => ({
  id,
  name,
  short: id.slice(0, 2).toUpperCase(),
  kind: 'clan',
  membersTotal: 1,
  membersOnline: 1,
})
const channel = (id: string, guildId = 'g1'): Channel => ({ id, guildId, name: id, kind: 'text' })

function setup(path = '/home') {
  const qc = new QueryClient()
  const ctx: StructureContext = {
    meId: 'me',
    viewing: (part) => path.includes(part),
    goHome: vi.fn(),
    goGuild: vi.fn(),
    notify: vi.fn(),
  }
  return { qc, ctx }
}

describe('structureEvents', () => {
  it('channel:deleted убирает канал; открытый — уводит в клан с тостом', () => {
    const { qc, ctx } = setup('/g/g1/c/c2')
    qc.setQueryData(['channels', 'g1'], [channel('c1'), channel('c2')])
    structureEvents['channel:deleted'](qc, { id: 'c2', guildId: 'g1' }, ctx)
    expect(qc.getQueryData<Channel[]>(['channels', 'g1'])?.map((c) => c.id)).toEqual(['c1'])
    expect(ctx.goGuild).toHaveBeenCalledWith('g1')
    expect(ctx.notify).toHaveBeenCalledOnce()
  })

  it('channel:deleted чужого канала никуда не уводит', () => {
    const { qc, ctx } = setup('/g/g1/c/c1')
    qc.setQueryData(['channels', 'g1'], [channel('c1'), channel('c2')])
    structureEvents['channel:deleted'](qc, { id: 'c2', guildId: 'g1' }, ctx)
    expect(ctx.goGuild).not.toHaveBeenCalled()
  })

  it('member:changed: меня исключили — клан пропадает, открытый закрывается', () => {
    const { qc, ctx } = setup('/g/g1/c/c1')
    qc.setQueryData(['guilds'], [guild('g1', 'Night Raid'), guild('g2')])
    structureEvents['member:changed'](qc, { guildId: 'g1', userId: 'me', role: null }, ctx)
    expect(qc.getQueryData<Guild[]>(['guilds'])?.map((g) => g.id)).toEqual(['g2'])
    expect(ctx.notify).toHaveBeenCalledWith('Доступ к клану Night Raid закрыт')
    expect(ctx.goHome).toHaveBeenCalledOnce()
  })

  it('member:changed другого игрока не трогает список кланов', () => {
    const { qc, ctx } = setup('/g/g1')
    qc.setQueryData(['guilds'], [guild('g1')])
    structureEvents['member:changed'](qc, { guildId: 'g1', userId: 'other', role: null }, ctx)
    expect(qc.getQueryData<Guild[]>(['guilds'])).toHaveLength(1)
    expect(ctx.goHome).not.toHaveBeenCalled()
  })

  it('guild:deleted убирает клан и его каналы', () => {
    const { qc, ctx } = setup('/home')
    qc.setQueryData(['guilds'], [guild('g1')])
    qc.setQueryData(['channels', 'g1'], [channel('c1')])
    structureEvents['guild:deleted'](qc, { guildId: 'g1' }, ctx)
    expect(qc.getQueryData<Guild[]>(['guilds'])).toEqual([])
    expect(qc.getQueryData(['channels', 'g1'])).toBeUndefined()
    expect(ctx.goHome).not.toHaveBeenCalled()
  })

  it('dm:created добавляет личку один раз', () => {
    const { qc } = setup()
    const dm: DirectChannel = { id: 'd2', userId: 'u2' }
    qc.setQueryData<DirectChannel[]>(['dms'], [{ id: 'd1', userId: 'u1' }])
    structureEvents['dm:created'](qc, dm)
    structureEvents['dm:created'](qc, dm)
    expect(qc.getQueryData<DirectChannel[]>(['dms'])?.map((d) => d.id)).toEqual(['d2', 'd1'])
  })

  it('dm:created создаёт список до завершения первого запроса', () => {
    const { qc } = setup()
    const dm: DirectChannel = { id: 'new', userId: 'sender' }
    structureEvents['dm:created'](qc, dm)
    expect(qc.getQueryData(['dms'])).toEqual([dm])
  })

  it('relationship:changed: входящая заявка — тост', () => {
    const { qc, ctx } = setup()
    structureEvents['relationship:changed'](qc, { userId: 'u2', status: 'incoming' }, ctx)
    structureEvents['relationship:changed'](qc, { userId: 'u2', status: null }, ctx)
    expect(ctx.notify).toHaveBeenCalledTimes(1)
  })
})

describe('touchDm', () => {
  it('обновляет превью и время только своей лички', () => {
    const { qc } = setup()
    qc.setQueryData<DirectChannel[]>(
      ['dms'],
      [
        { id: 'd1', userId: 'u1' },
        { id: 'd2', userId: 'u2', lastMessage: 'старое' },
      ],
    )
    touchDm(qc, { id: 'm', channelId: 'd2', text: 'привет', createdAt: '2026-10-19T10:00:00Z' } as Message)
    const [d1, d2] = qc.getQueryData<DirectChannel[]>(['dms']) ?? []
    expect(d1?.lastMessage).toBeUndefined()
    expect(d2).toMatchObject({ lastMessage: 'привет', lastMessageAt: '2026-10-19T10:00:00Z' })
  })
})

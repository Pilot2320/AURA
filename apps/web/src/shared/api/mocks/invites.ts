import type { Channel, Guild, InvitePreview, UserBrief } from '@aura/contracts'
import { ApiError } from '../http'
import { channels, guilds, users } from './data'

/** Клан, в котором текущий пользователь ещё не состоит — на нём видно настоящее вступление */
export const ravensGuild: Guild = {
  id: 'ravens',
  name: 'Вороны Одина',
  short: 'ВО',
  kind: 'clan',
  scene: 'indigo',
  membersTotal: 24,
  membersOnline: 9,
}

export const ravensChannels: Channel[] = [
  {
    id: 'ravens-general',
    guildId: 'ravens',
    name: 'общий',
    topic: 'Хугин видит, Мунин помнит',
    kind: 'text',
  },
  { id: 'ravens-lfg', guildId: 'ravens', name: 'поиск-тиммейтов', kind: 'text' },
  { id: 'ravens-raids', guildId: 'ravens', name: 'рейды', kind: 'text' },
]

/** Коды для демо: nightraid и pixel — вы уже в клане, ravens — можно вступить */
const invites: Record<string, { guild: Guild; inviterId: string; onlineIds: string[] }> = {
  nightraid: {
    guild: guilds[0] as Guild,
    inviterId: 'u-anya',
    onlineIds: ['u-anya', 'u-den', 'u-lizzy', 'u-kirito'],
  },
  pixel: { guild: guilds[1] as Guild, inviterId: 'u-iris', onlineIds: ['u-iris', 'u-lizzy'] },
  ravens: {
    guild: ravensGuild,
    inviterId: 'u-hugin',
    onlineIds: ['u-hugin', 'u-kirito', 'u-nova', 'u-iris', 'u-den'],
  },
}

const brief = (id: string): UserBrief | undefined => {
  const u = users.find((x) => x.id === id)
  return u && { id: u.id, nickname: u.nickname, initials: u.initials, color: u.color }
}

export function mockInvitePreview(code: string): InvitePreview {
  const invite = invites[code.toLowerCase()]
  if (!invite) throw new ApiError(404, 'Приглашение недействительно или устарело', 'invite_not_found')
  const { guild } = invite
  const guildChannels = [...channels, ...ravensChannels].filter(
    (c) => c.guildId === guild.id && c.kind === 'text',
  )
  return {
    code,
    guild,
    inviter: brief(invite.inviterId),
    online: invite.onlineIds.map(brief).filter((u): u is UserBrief => !!u),
    channels: guildChannels.map((c) => c.name),
    alreadyMember: guilds.some((g) => g.id === guild.id),
  }
}

/** Вступить: клан и его каналы появляются в мок-данных */
export function mockAcceptInvite(code: string): Guild {
  const preview = mockInvitePreview(code)
  if (!preview.alreadyMember) {
    guilds.push(preview.guild)
    if (preview.guild.id === ravensGuild.id) channels.push(...ravensChannels)
  }
  return preview.guild
}

import type { GuildScene } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { guildQueries, swatchFor, useMyRole } from '@/entities/guild'
import { GuildChannels, GuildInvites, GuildMembers, GuildOverview } from '@/features/guild-admin'
import { GuildMyPrefs } from '@/features/guild-prefs'
import { type GuildSettingsSection, useSettingsNav } from '@/shared/lib/settings'
import { SettingsSheet, type SheetSection } from './SettingsSheet'

const sections: ReadonlyArray<SheetSection<GuildSettingsSection>> = [
  {
    id: 'overview',
    label: 'Обзор',
    icon: 'shield',
    saving: 'Изменения применяются после нажатия «Сохранить».',
  },
  {
    id: 'channels',
    label: 'Каналы',
    icon: 'hash',
    saving: 'Каждый канал сохраняется своей кнопкой. Новый канал создаётся кнопкой «Создать».',
  },
  { id: 'members', label: 'Участники', icon: 'users' },
  { id: 'invites', label: 'Приглашения', icon: 'userPlus' },
  {
    id: 'me',
    label: 'Мои настройки',
    icon: 'sliders',
    saving:
      'Уведомления и видимые каналы применяются сразу в этом браузере. Ник в клане сохраняется кнопкой.',
  },
]

const roleLabel = { captain: 'вы капитан', officer: 'вы офицер', member: 'вы боец' } as const

/** Настройки клана из адреса /g/:guildId: ?clan=<раздел> */
export function GuildSettings({
  guildId,
  section,
  onScenePreview,
}: {
  guildId: string
  section: GuildSettingsSection
  onScenePreview?: (scene: GuildScene | null) => void
}) {
  const nav = useSettingsNav()
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const guild = guilds.find((g) => g.id === guildId)
  const role = useMyRole(guildId)
  if (!guild) return null

  const [c1, c2] = swatchFor(guild.scene)?.colors ?? ['#8B5CFF', '#3A1FA8']
  const kind = guild.kind === 'clan' ? 'клан' : 'сообщество'

  return (
    <SettingsSheet
      title={guild.name}
      subtitle={role ? `${kind} · ${roleLabel[role]}` : kind}
      badge={
        <span
          className="sheet__badge"
          style={{ background: `linear-gradient(115deg, ${c1} 0 50%, ${c2} 50% 100%)` }}
        >
          {guild.iconUrl ? <img className="sheet__badge-img" src={guild.iconUrl} alt="" /> : guild.short}
        </span>
      }
      sections={sections}
      active={section}
      onSelect={(id) => nav.switchTo({ clan: id })}
      onClose={nav.close}
    >
      {section === 'overview' && <GuildOverview guild={guild} onScenePreview={onScenePreview} />}
      {section === 'channels' && <GuildChannels guildId={guildId} />}
      {section === 'members' && <GuildMembers guildId={guildId} />}
      {section === 'invites' && <GuildInvites guildId={guildId} />}
      {section === 'me' && <GuildMyPrefs guildId={guildId} />}
    </SettingsSheet>
  )
}

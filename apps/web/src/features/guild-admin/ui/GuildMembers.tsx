import type { GuildRole } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { guildQueries, useMyRole } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { Avatar, DevBadge, isTeam, presenceLabel, presenceOrder, userQueries } from '@/entities/user'
import { Button, Field, Select, SettingsGroup, SettingsRow, Soon } from '@/shared/ui'
import './GuildSettings.css'

const roleLabel: Record<GuildRole, string> = { captain: 'Капитан', officer: 'Офицер', member: 'Боец' }
const roleOrder: GuildRole[] = ['captain', 'officer', 'member']

/** Раздел «Участники»: кто в клане и с какой ролью. Смена роли и исключение ждут API. */
export function GuildMembers({ guildId }: { guildId: string }) {
  const { data: members = [], isPending } = useQuery(guildQueries.members(guildId))
  // Присутствие живёт в списке игроков (обновляется по сокету), участники клана его не несут
  const { data: users = [] } = useQuery(userQueries.all())
  const meId = useSession((s) => s.user?.id)
  const captain = useMyRole(guildId) === 'captain'
  const [query, setQuery] = useState('')

  const presenceOf = (id: string) => users.find((u) => u.id === id)?.presence ?? 'offline'
  const list = members
    .filter((m) => m.nickname.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(
      (a, b) =>
        roleOrder.indexOf(a.role) - roleOrder.indexOf(b.role) ||
        presenceOrder.indexOf(presenceOf(a.id)) - presenceOrder.indexOf(presenceOf(b.id)) ||
        a.nickname.localeCompare(b.nickname),
    )

  return (
    <SettingsGroup
      title={`Участники · ${members.length}`}
      description={
        captain
          ? 'Офицеры помогают вести клан: создают каналы и приглашения. Роли и исключение заработают, когда их научится сервис.'
          : undefined
      }
    >
      <SettingsRow label="Поиск" stack>
        <Field
          label="Ник участника"
          className="gset__search field--bare"
          type="search"
          placeholder="Найти по нику"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </SettingsRow>
      {isPending && <SettingsRow label="Загружаем участников…" />}
      {!isPending && list.length === 0 && <SettingsRow label="Никого не нашли" />}
      {list.map((m) => {
        const presence = presenceOf(m.id)
        const self = m.id === meId
        return (
          <SettingsRow
            key={m.id}
            label={
              <span className="gset__member">
                <Avatar user={m} size={34} presence={presence} />
                <span className={isTeam(m) ? 'gset__member-name dev-nick' : 'gset__member-name'}>
                  {m.nickname}
                  <DevBadge user={m} />
                  {self && <span className="gset__you">вы</span>}
                </span>
              </span>
            }
            description={`${roleLabel[m.role]} · ${presenceLabel[presence]}`}
          >
            {captain && !self && m.role !== 'captain' && (
              <>
                <Soon api="PATCH /guilds/:id/members/:userId, DELETE …" />
                <Select
                  aria-label={`Роль ${m.nickname}`}
                  value={m.role}
                  disabled
                  onChange={() => undefined}
                  options={[
                    { value: 'officer', label: 'Офицер' },
                    { value: 'member', label: 'Боец' },
                  ]}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  icon="leave"
                  aria-label={`Исключить ${m.nickname}`}
                  disabled
                />
              </>
            )}
          </SettingsRow>
        )
      })}
    </SettingsGroup>
  )
}

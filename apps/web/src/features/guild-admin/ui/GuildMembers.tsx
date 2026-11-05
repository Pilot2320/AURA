import type { GuildRole } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { guildQueries, useMyRole } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { Avatar, DevBadge, isTeam, Nick, presenceLabel, presenceOrder, userQueries } from '@/entities/user'
import { Button, Field, Select, SettingsGroup, SettingsRow } from '@/shared/ui'
import { useGuildManage } from '../model/useGuildManage'
import './GuildSettings.css'

const roleLabel: Record<GuildRole, string> = { captain: 'Капитан', officer: 'Офицер', member: 'Боец' }
const roleOrder: GuildRole[] = ['captain', 'officer', 'member']

/**
 * Раздел «Участники»: кто в клане и с какой ролью. Капитан меняет роли и исключает; офицер исключает бойцов.
 * Исключение — вторым нажатием, чтобы не выгнать случайно.
 */
export function GuildMembers({ guildId }: { guildId: string }) {
  const membersQuery = useQuery(guildQueries.members(guildId))
  const { data: members = [], isPending } = membersQuery
  // Присутствие живёт в списке игроков (обновляется по сокету), участники клана его не несут
  const { data: users = [] } = useQuery(userQueries.all())
  const meId = useSession((s) => s.user?.id)
  const myRole = useMyRole(guildId)
  const captain = myRole === 'captain'
  const [query, setQuery] = useState('')
  const manage = useGuildManage(guildId)
  /** Кого исключаем — ждём второго нажатия */
  const [confirmKick, setConfirmKick] = useState<string>()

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
          ? 'Офицеры помогают вести клан: создают каналы и приглашения, могут исключать бойцов.'
          : myRole === 'officer'
            ? 'Офицеру доступно исключение бойцов. Роли меняет капитан.'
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
      {membersQuery.isError && (
        <SettingsRow label="Не удалось загрузить участников">
          <Button size="sm" loading={membersQuery.isFetching} onClick={() => void membersQuery.refetch()}>
            Повторить загрузку
          </Button>
        </SettingsRow>
      )}
      {membersQuery.isSuccess && list.length === 0 && <SettingsRow label="Участники не найдены" />}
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
                  <Nick user={m} />
                  <DevBadge user={m} />
                  {self && <span className="gset__you">свой аккаунт</span>}
                </span>
              </span>
            }
            description={`${roleLabel[m.role]} · ${presenceLabel[presence]}`}
          >
            {captain && !self && m.role !== 'captain' && (
              <Select
                aria-label={`Роль ${m.nickname}`}
                value={m.role}
                disabled={manage.setRole.isPending}
                onChange={(role) => manage.setRole.mutate({ userId: m.id, role })}
                options={[
                  { value: 'officer', label: 'Офицер' },
                  { value: 'member', label: 'Боец' },
                ]}
              />
            )}
            {!self && m.role !== 'captain' && (captain || (myRole === 'officer' && m.role === 'member')) && (
              <Button
                size="sm"
                variant={confirmKick === m.id ? 'danger' : 'ghost'}
                icon="leave"
                aria-label={
                  confirmKick === m.id ? `Точно исключить ${m.nickname}?` : `Исключить ${m.nickname}`
                }
                title={confirmKick === m.id ? 'Повторное нажатие подтвердит исключение' : 'Исключить'}
                loading={manage.kick.isPending && confirmKick === m.id}
                onClick={() => (confirmKick === m.id ? manage.kick.mutate(m.id) : setConfirmKick(m.id))}
                onBlur={() => setConfirmKick(undefined)}
              >
                {confirmKick === m.id ? 'Исключить?' : undefined}
              </Button>
            )}
          </SettingsRow>
        )
      })}
    </SettingsGroup>
  )
}

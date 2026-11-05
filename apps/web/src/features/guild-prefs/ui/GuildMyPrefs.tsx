import type { Guild, GuildMember } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import {
  type GuildNotifyLevel,
  guildQueries,
  useGuildPrefs,
  useHiddenChannels,
  useMyRole,
} from '@/entities/guild'
import { useSession } from '@/entities/session'
import { ApiError, http } from '@/shared/api'
import { useSettingsDraft } from '@/shared/lib/settings'
import { Button, Field, Icon, Segmented, SettingsGroup, SettingsRow, Switch, toast } from '@/shared/ui'
import './GuildMyPrefs.css'

const levels: ReadonlyArray<{ value: GuildNotifyLevel; label: string }> = [
  { value: 'all', label: 'Все сообщения' },
  { value: 'mentions', label: 'Только @ник' },
  { value: 'none', label: 'Ничего' },
]

/**
 * «Мои настройки» в клане: уведомления, видимые каналы, свой ник и выход. Уведомления и каналы — в браузере
 * (entities/guild, guildPrefs), ник в клане и выход — core (PATCH и DELETE /guilds/:id/members/me).
 */
export function GuildMyPrefs({ guildId }: { guildId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const level = useGuildPrefs((s) => s.notify[guildId] ?? 'all')
  const setNotify = useGuildPrefs((s) => s.setNotify)
  const toggleHidden = useGuildPrefs((s) => s.toggleHidden)
  const hidden = useHiddenChannels(guildId)
  const captain = useMyRole(guildId) === 'captain'
  const text = channels.filter((c) => c.kind === 'text')
  const qc = useQueryClient()
  const navigate = useNavigate()
  const meId = useSession((s) => s.user?.id)
  const membersKey = guildQueries.members(guildId).queryKey
  const { data: members = [] } = useQuery(guildQueries.members(guildId))
  const saved = members.find((m) => m.id === meId)?.guildNickname ?? ''
  const [nick, setNick] = useState<string>()
  const value = nick ?? saved
  const [confirmLeave, setConfirmLeave] = useState(false)

  const saveNick = useMutation({
    mutationFn: (guildNickname: string | null) =>
      http<GuildMember>(`/guilds/${guildId}/members/me`, {
        method: 'PATCH',
        body: JSON.stringify({ guildNickname }),
      }),
    onSuccess: (me) => {
      qc.setQueryData<GuildMember[]>(membersKey, (old) =>
        old?.map((m) => (m.id === me.id ? { ...m, ...me } : m)),
      )
      setNick(undefined)
      toast({
        tone: 'success',
        title: me.guildNickname ? `Ник в клане: ${me.guildNickname}` : 'Ник в клане сброшен',
      })
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Ник не сохранён',
        description: err instanceof ApiError ? err.message : 'Можно повторить попытку.',
      }),
  })
  const leave = useMutation({
    mutationFn: () => http<void>(`/guilds/${guildId}/members/me`, { method: 'DELETE' }),
    onSuccess: () => {
      qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) => old?.filter((g) => g.id !== guildId))
      toast({ tone: 'success', title: 'Выход из клана выполнен' })
      void navigate({ to: '/home' })
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Не удалось выйти',
        description: err instanceof ApiError ? err.message : 'Можно повторить попытку.',
      }),
  })
  const submitNick = (e: FormEvent) => {
    e.preventDefault()
    saveNick.mutate(value.trim() || null)
  }
  useSettingsDraft('Ник в клане', value.trim() !== saved, saveNick.isPending)

  return (
    <>
      <SettingsGroup
        title="Уведомления"
        description="Только для этого клана. Куда присылать — звук или рабочий стол — в настройках профиля, «Уведомления»."
      >
        <SettingsRow label="Уведомлять о" stack>
          <Segmented
            label="Уведомления клана"
            options={levels}
            value={level}
            onChange={(v) => setNotify(guildId, v)}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Каналы во вкладках"
        description="Скрытые каналы пропадают из вкладок и шторки, но упоминания @ника из них всё равно придут."
      >
        {text.map((c) => (
          <SettingsRow
            key={c.id}
            label={
              <span className="icon-label">
                <Icon name="hash" size={15} />
                {c.name}
              </span>
            }
          >
            {(labelId) => (
              <Switch
                labelledBy={labelId}
                checked={!hidden.includes(c.id)}
                onChange={() => toggleHidden(guildId, c.id)}
              />
            )}
          </SettingsRow>
        ))}
      </SettingsGroup>

      <SettingsGroup title="Я в клане">
        <SettingsRow
          label="Ник в клане"
          description="Виден в каналах этого клана. Пусто — обычный ник."
          stack
        >
          <form className="gprefs__nick" onSubmit={submitNick}>
            <Field
              label="Ник в клане"
              className="field--bare"
              placeholder="Ник для этого клана"
              maxLength={24}
              value={value}
              disabled={saveNick.isPending}
              onChange={(e) => setNick(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              variant="primary"
              loading={saveNick.isPending}
              disabled={value.trim() === saved}
            >
              Сохранить
            </Button>
          </form>
        </SettingsRow>
        <SettingsRow
          label="Покинуть клан"
          description={
            captain
              ? 'Капитан не может уйти, пока не передаст капитанство другому (раздел «Обзор»).'
              : 'Вернуться можно будет только по новому приглашению.'
          }
        >
          <Button
            size="sm"
            variant="danger"
            icon="leave"
            disabled={captain}
            loading={leave.isPending}
            onClick={() => (confirmLeave ? leave.mutate() : setConfirmLeave(true))}
            onBlur={() => setConfirmLeave(false)}
          >
            {confirmLeave ? 'Точно покинуть?' : 'Покинуть'}
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

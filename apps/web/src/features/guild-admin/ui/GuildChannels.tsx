import type { Channel } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { useMyRole } from '@/entities/guild'
import { useSettingsDraft } from '@/shared/lib/settings'
import { Button, Field, Icon, Segmented, SettingsGroup, SettingsRow } from '@/shared/ui'
import { type NewChannelKind, useCreateChannel } from '../model/useGuildAdmin'

const channelKinds = [
  { value: 'text', label: 'Текстовый' },
  { value: 'voice', label: 'Голосовой' },
] as const

import { useGuildManage } from '../model/useGuildManage'
import './GuildSettings.css'

/** Строка канала: название и тема; у капитана и офицеров — правка на месте и удаление вторым нажатием */
function ChannelRow({
  guildId,
  channel,
  canManage,
}: {
  guildId: string
  channel: Channel
  canManage: boolean
}) {
  const manage = useGuildManage(guildId)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(channel.name)
  const [topic, setTopic] = useState(channel.topic ?? '')
  const [confirm, setConfirm] = useState(false)
  const icon = channel.kind === 'voice' ? 'volume' : 'hash'
  useSettingsDraft(
    `Канал «${channel.name}»`,
    editing && (name.trim() !== channel.name || topic.trim() !== (channel.topic ?? '')),
    manage.updateChannel.isPending,
  )

  if (editing) {
    const save = (e: FormEvent) => {
      e.preventDefault()
      const next = name.trim()
      if (!next) return
      manage.updateChannel.mutate(
        { id: channel.id, name: next, topic: topic.trim() || null },
        { onSuccess: () => setEditing(false) },
      )
    }
    return (
      <SettingsRow
        label={
          <span className="icon-label">
            <Icon name={icon} size={15} />
            {channel.name}
          </span>
        }
        stack
      >
        <form className="gset__channel-edit" onSubmit={save}>
          <Field
            label="Название"
            value={name}
            disabled={manage.updateChannel.isPending}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          {channel.kind === 'text' && (
            <Field
              label="Тема"
              value={topic}
              disabled={manage.updateChannel.isPending}
              maxLength={120}
              placeholder="О чём этот канал"
              onChange={(e) => setTopic(e.target.value)}
            />
          )}
          <span className="gset__channel-actions">
            <Button
              size="sm"
              variant="ghost"
              disabled={manage.updateChannel.isPending}
              onClick={() => {
                setName(channel.name)
                setTopic(channel.topic ?? '')
                setEditing(false)
              }}
            >
              Отмена
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="primary"
              loading={manage.updateChannel.isPending}
              disabled={!name.trim()}
            >
              Сохранить
            </Button>
          </span>
        </form>
      </SettingsRow>
    )
  }
  return (
    <SettingsRow
      label={
        <span className="icon-label">
          <Icon name={icon} size={15} />
          {channel.name}
        </span>
      }
      description={channel.topic}
    >
      {canManage && (
        <>
          <Button
            size="sm"
            variant="ghost"
            icon="pencil"
            aria-label={`Изменить ${channel.name}`}
            onClick={() => setEditing(true)}
          />
          <Button
            size="sm"
            variant={confirm ? 'danger' : 'ghost'}
            icon="trash"
            aria-label={confirm ? `Точно удалить ${channel.name}?` : `Удалить ${channel.name}`}
            loading={manage.deleteChannel.isPending && confirm}
            onClick={() => (confirm ? manage.deleteChannel.mutate(channel.id) : setConfirm(true))}
            onBlur={() => setConfirm(false)}
          >
            {confirm ? 'Удалить?' : undefined}
          </Button>
        </>
      )}
    </SettingsRow>
  )
}

/** Раздел «Каналы»: новый канал, список; капитан и офицеры переименовывают, задают тему и удаляют */
export function GuildChannels({ guildId }: { guildId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const role = useMyRole(guildId)
  const canManage = role === 'captain' || role === 'officer'
  const create = useCreateChannel(guildId)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<NewChannelKind>('text')
  useSettingsDraft('Новый канал', canManage && !!name.trim(), create.isPending)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = name.trim()
    if (!value || create.isPending) return
    create.mutate({ name: value, kind }, { onSuccess: () => setName('') })
  }

  const text = channels.filter((c) => c.kind === 'text')
  const voice = channels.filter((c) => c.kind === 'voice')

  return (
    <>
      {canManage && (
        <SettingsGroup title="Новый канал" description="Канал появится у всех участников сразу.">
          <SettingsRow label="Тип">
            <Segmented label="Тип канала" options={channelKinds} value={kind} onChange={setKind} />
          </SettingsRow>
          <SettingsRow label="Название" stack>
            <form className="gset__create" onSubmit={submit}>
              <Field
                label="Название канала"
                className="gset__create-field field--bare"
                placeholder={kind === 'voice' ? 'голосовой-канал' : 'название-канала'}
                value={name}
                disabled={create.isPending}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
              />
              <Button
                type="submit"
                variant="primary"
                icon="plus"
                loading={create.isPending}
                disabled={!name.trim()}
              >
                Создать
              </Button>
            </form>
          </SettingsRow>
        </SettingsGroup>
      )}

      <SettingsGroup title={`Текстовые · ${text.length}`}>
        {text.map((c) => (
          <ChannelRow key={c.id} guildId={guildId} channel={c} canManage={canManage} />
        ))}
      </SettingsGroup>

      {voice.length > 0 && (
        <SettingsGroup title={`Голосовые · ${voice.length}`}>
          {voice.map((c) => (
            <ChannelRow key={c.id} guildId={guildId} channel={c} canManage={canManage} />
          ))}
        </SettingsGroup>
      )}
    </>
  )
}

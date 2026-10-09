import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { useMyRole } from '@/entities/guild'
import { Button, Field, Icon, SettingsGroup, SettingsRow, Soon } from '@/shared/ui'
import { useCreateChannel } from '../model/useGuildAdmin'
import './GuildSettings.css'

/** Раздел «Каналы»: список и новый канал. Переименование, тема и удаление ждут API. */
export function GuildChannels({ guildId }: { guildId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const captain = useMyRole(guildId) === 'captain'
  const create = useCreateChannel(guildId)
  const [name, setName] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = name.trim()
    if (!value || create.isPending) return
    create.mutate(value, { onSuccess: () => setName('') })
  }

  const text = channels.filter((c) => c.kind === 'text')
  const voice = channels.filter((c) => c.kind === 'voice')

  return (
    <>
      {captain && (
        <SettingsGroup title="Новый канал" description="Текстовый канал появится у всех участников сразу.">
          <SettingsRow label="Название" stack>
            <form className="gset__create" onSubmit={submit}>
              <Field
                label="Название канала"
                className="gset__create-field field--bare"
                placeholder="например, турниры"
                value={name}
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

      <SettingsGroup
        title={`Текстовые · ${text.length}`}
        description={
          captain
            ? 'Переименовать, задать тему и удалить канал можно будет, когда это научится сервис.'
            : undefined
        }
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
            description={c.topic}
          >
            {captain && (
              <>
                <Soon api="PATCH /guilds/:id/channels/:channelId, DELETE …" />
                <Button size="sm" variant="ghost" icon="sliders" aria-label={`Изменить ${c.name}`} disabled />
                <Button size="sm" variant="ghost" icon="trash" aria-label={`Удалить ${c.name}`} disabled />
              </>
            )}
          </SettingsRow>
        ))}
      </SettingsGroup>

      {voice.length > 0 && (
        <SettingsGroup title={`Голосовые · ${voice.length}`}>
          {voice.map((c) => (
            <SettingsRow
              key={c.id}
              label={
                <span className="icon-label">
                  <Icon name="volume" size={15} />
                  {c.name}
                </span>
              }
            />
          ))}
        </SettingsGroup>
      )}
    </>
  )
}

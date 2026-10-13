import { useNavigate } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { cn } from '@/shared/lib'
import { Icon } from '@/shared/ui'
import { type NewChannelKind, useCreateChannel } from '../model/useGuildAdmin'
import './GuildAdmin.css'

/**
 * Строка «новый канал» + «+»: в верхней панели, в шторке на телефоне и в плитке голосовых каналов.
 * Слева переключатель: # — текстовый, динамик — голосовой. kind задан — переключателя нет (плитка голосовых).
 * Созданный голосовой канал сразу открывается — останется нажать «Войти в канал»
 */
export function CreateChannelForm({
  guildId,
  kind: fixedKind,
  className,
}: {
  guildId: string
  kind?: NewChannelKind
  className?: string
}) {
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<NewChannelKind>('text')
  const kind = fixedKind ?? picked
  const create = useCreateChannel(guildId)
  const navigate = useNavigate()

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = name.trim()
    if (!value || create.isPending) return
    create.mutate(
      { name: value, kind },
      {
        onSuccess: (channel) => {
          setName('')
          if (channel.kind === 'voice')
            void navigate({ to: '/g/$guildId/v/$channelId', params: { guildId, channelId: channel.id } })
        },
      },
    )
  }

  return (
    <form className={cn('tab-create', className)} onSubmit={submit}>
      {!fixedKind && (
        <button
          type="button"
          className="tab-create__kind"
          aria-label={
            kind === 'voice' ? 'Голосовой канал — сделать текстовым' : 'Текстовый канал — сделать голосовым'
          }
          title={kind === 'voice' ? 'Голосовой канал' : 'Текстовый канал'}
          onClick={() => setPicked(kind === 'voice' ? 'text' : 'voice')}
        >
          <Icon name={kind === 'voice' ? 'volume' : 'hash'} size={13} />
        </button>
      )}
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={kind === 'voice' ? 'новый голосовой' : 'новый канал'}
        aria-label={kind === 'voice' ? 'Название голосового канала' : 'Название текстового канала'}
        maxLength={40}
      />
      <button type="submit" aria-label="Создать канал" disabled={create.isPending}>
        +
      </button>
    </form>
  )
}

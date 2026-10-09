import { type FormEvent, useState } from 'react'
import { cn } from '@/shared/lib'
import { useCreateChannel } from '../model/useGuildAdmin'
import './GuildAdmin.css'

/** Строка «новый канал» + «+»: в верхней панели на компьютере и в шторке на телефоне */
export function CreateChannelForm({ guildId, className }: { guildId: string; className?: string }) {
  const [name, setName] = useState('')
  const create = useCreateChannel(guildId)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = name.trim()
    if (!value || create.isPending) return
    create.mutate(value, { onSuccess: () => setName('') })
  }

  return (
    <form className={cn('tab-create', className)} onSubmit={submit}>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="новый канал"
        aria-label="Название канала"
      />
      <button type="submit" aria-label="Создать канал" disabled={create.isPending}>
        +
      </button>
    </form>
  )
}

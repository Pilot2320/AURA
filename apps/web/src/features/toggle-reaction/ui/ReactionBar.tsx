import type { Message, Reaction } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { messageKeys } from '@/entities/message'
import { Icon, type IconName } from '@/shared/ui'

const icons: Record<Reaction['key'], IconName> = {
  fire: 'flame',
  'thumbs-up': 'thumb',
  gg: 'flame',
  heart: 'thumb',
}

/** Реакции под сообщением. Сейчас меняют кэш локально; с бэкендом добавится запрос. */
export function ReactionBar({ message }: { message: Message }) {
  const qc = useQueryClient()
  if (!message.reactions?.length) return null
  const toggle = (key: Reaction['key']) =>
    qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
      old.map((m) =>
        m.id !== message.id
          ? m
          : {
              ...m,
              reactions: m.reactions?.map((r) =>
                r.key === key
                  ? { ...r, reactedByMe: !r.reactedByMe, count: r.count + (r.reactedByMe ? -1 : 1) }
                  : r,
              ),
            },
      ),
    )
  return (
    <div className="reactions">
      {message.reactions.map((r) => (
        <button
          key={r.key}
          type="button"
          className="reaction surface-soft"
          aria-pressed={r.reactedByMe}
          onClick={() => toggle(r.key)}
        >
          <Icon name={icons[r.key]} size={13} />
          {r.count}
        </button>
      ))}
    </div>
  )
}

import type { Message, Reaction } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { messageKeys } from '@/entities/message'
import { http } from '@/shared/api'
import { env } from '@/shared/config'
import { spawnBurst, spring } from '@/shared/lib/motion'
import { Icon, type IconName } from '@/shared/ui'

const keys = ['fire', 'thumbs-up', 'gg', 'heart'] as const satisfies readonly Reaction['key'][]

const icons: Record<Reaction['key'], IconName> = {
  fire: 'flame',
  'thumbs-up': 'thumb',
  gg: 'flame',
  heart: 'thumb',
}

const names: Record<Reaction['key'], string> = {
  fire: 'Огонь',
  'thumbs-up': 'Лайк',
  gg: 'GG',
  heart: 'Сердце',
}

/** Реакции под сообщением. На моках меняют кэш, на бэкенде — запрос и событие сокета. */
export function ReactionBar({ message }: { message: Message }) {
  const qc = useQueryClient()
  const known = new Map((message.reactions ?? []).map((r) => [r.key, r]))
  const visible = keys
    .map((key) => known.get(key) ?? { key, count: 0, reactedByMe: false })
    .filter((r) => r.count > 0 || r.key === 'fire' || r.key === 'heart')

  const apply = (next: Message) =>
    qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
      old.map((m) => (m.id === message.id ? { ...next, clientKey: m.clientKey } : m)),
    )

  const toggle = (key: Reaction['key'], reactedByMe: boolean) => {
    if (env.mocks('messaging')) {
      qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
        old.map((m) =>
          m.id !== message.id
            ? m
            : {
                ...m,
                reactions: visible.map((r) =>
                  r.key === key
                    ? { ...r, reactedByMe: !r.reactedByMe, count: r.count + (r.reactedByMe ? -1 : 1) }
                    : r,
                ),
              },
        ),
      )
      return
    }
    const request = reactedByMe
      ? http<Message>(`/messages/${message.id}/reactions/${key}`, { method: 'DELETE' })
      : http<Message>(`/messages/${message.id}/reactions`, {
          method: 'POST',
          body: JSON.stringify({ key }),
        })
    void request.then(apply).catch(() => undefined)
  }
  return (
    <div className="reactions">
      {visible.map((r) => (
        <motion.button
          key={r.key}
          type="button"
          className="reaction surface-soft"
          aria-pressed={r.reactedByMe}
          aria-label={`${names[r.key]}: ${r.count}. ${r.reactedByMe ? 'Убрать реакцию' : 'Поставить реакцию'}`}
          onClick={() => toggle(r.key, r.reactedByMe)}
          onPointerDown={spawnBurst}
          whileTap={{ scale: 0.88 }}
        >
          {/* Иконка подпрыгивает при каждом переключении */}
          <motion.span
            key={String(r.reactedByMe)}
            className="reaction__icon"
            initial={{ scale: 0.4, rotate: -25 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={spring.snappy}
          >
            <Icon name={icons[r.key]} size={13} />
          </motion.span>
          {/* Счётчик-табло: при плюсе цифра въезжает снизу, при минусе — сверху */}
          <span className="reaction__count" aria-hidden="true">
            <AnimatePresence mode="popLayout" initial={false} custom={r.reactedByMe ? 1 : -1}>
              <motion.span
                key={r.count}
                custom={r.reactedByMe ? 1 : -1}
                variants={{
                  enter: (d: number) => ({ y: d * 12, opacity: 0 }),
                  center: { y: 0, opacity: 1 },
                  exit: (d: number) => ({ y: d * -12, opacity: 0 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={spring.snappy}
              >
                {r.count}
              </motion.span>
            </AnimatePresence>
          </span>
        </motion.button>
      ))}
    </div>
  )
}

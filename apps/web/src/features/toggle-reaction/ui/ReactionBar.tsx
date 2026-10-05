import type { Message, Reaction } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { messageKeys } from '@/entities/message'
import { spawnBurst, spring } from '@/shared/lib/motion'
import { Icon, type IconName } from '@/shared/ui'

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
        <motion.button
          key={r.key}
          type="button"
          className="reaction surface-soft"
          aria-pressed={r.reactedByMe}
          aria-label={`${names[r.key]}: ${r.count}. ${r.reactedByMe ? 'Убрать реакцию' : 'Поставить реакцию'}`}
          onClick={() => toggle(r.key)}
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

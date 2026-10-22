import type { Message, Reaction } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, m as motion } from 'motion/react'
import { messageKeys, reactionKeys, reactionMeta, toggleReaction } from '@/entities/message'
import { spawnBurst, spring } from '@/shared/lib/motion'
import { Icon } from '@/shared/ui'

/**
 * Реакции под сообщением: только те, что кто-то поставил (раньше висели пустые «🔥0 👍0» у каждого сообщения).
 * Поставить новую — из панели действий при наведении. Запрос в messaging, остальные узнают через сокет.
 */
export function ReactionBar({ message }: { message: Message }) {
  const qc = useQueryClient()
  const known = new Map((message.reactions ?? []).map((r) => [r.key, r]))
  const visible = reactionKeys.flatMap((key) => {
    const r = known.get(key)
    return r && r.count > 0 ? [r] : []
  })
  if (visible.length === 0) return null

  const apply = (next: Message) =>
    qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
      old.map((m) => (m.id === message.id ? { ...next, clientKey: m.clientKey, edited: m.edited } : m)),
    )

  const toggle = (key: Reaction['key'], reactedByMe: boolean) => {
    void toggleReaction(message.id, key, reactedByMe)
      .then(apply)
      .catch(() => undefined)
  }
  return (
    <div className="reactions">
      {visible.map((r) => (
        <motion.button
          key={r.key}
          type="button"
          className="reaction surface-soft"
          aria-pressed={r.reactedByMe}
          aria-label={`${reactionMeta[r.key].name}: ${r.count}. ${r.reactedByMe ? 'Убрать реакцию' : 'Поставить реакцию'}`}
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
            {reactionMeta[r.key].icon ? (
              <Icon name={reactionMeta[r.key].icon ?? 'flame'} size={13} />
            ) : (
              <b className="reaction__text">{reactionMeta[r.key].text}</b>
            )}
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

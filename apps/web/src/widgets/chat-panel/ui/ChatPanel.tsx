import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { type ReactNode, useEffect, useLayoutEffect, useRef } from 'react'
import { typingLabel, useTypingUserIds } from '@/entities/channel'
import { MessageItem, messageQueries } from '@/entities/message'
import { useUserMap } from '@/entities/user'
import { MessageComposer } from '@/features/send-message'
import { ReactionBar } from '@/features/toggle-reaction'
import { realtime } from '@/shared/api'
import { spring } from '@/shared/lib/motion'
import { Emblem, GlassPanel } from '@/shared/ui'
import './ChatPanel.css'

interface ChatPanelProps {
  channelId: string
  /** Содержимое шапки: «# канал и тема» для сервера, аватар и статус для лички */
  head: ReactNode
  /** Подсказка в поле ввода: «Сообщение в #канал» или «Сообщение для @ник» */
  placeholder: string
  /** Клик по нику или аватару автора: страница открывает карточку игрока */
  onAuthorClick?: (userId: string, anchor: HTMLElement) => void
}

/** Лента сообщений с полем ввода. Один и тот же чат для каналов сервера и личных переписок. */
export function ChatPanel({ channelId, head, placeholder, onAuthorClick }: ChatPanelProps) {
  const { data: messages = [], isSuccess } = useQuery(messageQueries.byChannel(channelId))
  const users = useUserMap()
  const typing = typingLabel(useTypingUserIds(channelId).map((id) => users.get(id)?.nickname ?? 'Кто-то'))
  const listRef = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    realtime.join(`channel:${channelId}`)
  }, [channelId])

  // При открытии канала — сразу вниз, без анимации; дальше к новым сообщениям — плавно
  const instantScroll = useRef(true)
  useEffect(() => {
    if (channelId) instantScroll.current = true
  }, [channelId])
  const lastMessageId = messages.at(-1)?.id
  useEffect(() => {
    const el = listRef.current
    if (!el || !lastMessageId) return
    el.scrollTo({ top: el.scrollHeight, behavior: instantScroll.current ? 'auto' : 'smooth' })
    instantScroll.current = false
  }, [lastMessageId])

  return (
    <GlassPanel as="main" variant="dense" className="chat">
      {/* key: при смене канала шапка и лента въезжают заново */}
      <motion.div
        key={`head-${channelId}`}
        className="chat__head"
        initial={{ opacity: 0, x: -12 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.32, ease: [0.2, 0.8, 0.2, 1] }}
      >
        {head}
      </motion.div>
      <motion.section
        key={`list-${channelId}`}
        className="chat__list"
        ref={listRef}
        aria-live="polite"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1], delay: 0.05 }}
      >
        {/* initial={false}: при открытии канала лента появляется целиком, въезжают только новые сообщения.
            clientKey — чтобы своё сообщение не перерисовывалось, когда сервер подтвердит его настоящим id */}
        {isSuccess && messages.length === 0 && (
          <div className="chat__empty">
            <Emblem size={110} className="empty-emblem" />
            <b>Здесь пока тихо</b>
            <p>Напишите первым — сообщение сразу увидят все, у кого открыт этот чат.</p>
          </div>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m) => (
            <motion.div
              key={m.clientKey ?? m.id}
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={spring.soft}
              style={{ transformOrigin: 'left bottom' }}
            >
              <MessageItem
                message={m}
                author={users.get(m.authorId)}
                actions={<ReactionBar message={m} />}
                onAuthorClick={onAuthorClick && ((anchor) => onAuthorClick(m.authorId, anchor))}
              />
            </motion.div>
          ))}
        </AnimatePresence>
      </motion.section>
      {/* Строка всегда занимает место, чтобы чат не прыгал, когда кто-то начинает печатать */}
      <div className="typing" aria-live="polite">
        <AnimatePresence>
          {typing && (
            <motion.span
              className="typing__line"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <span className="typing__dots" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {typing}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <MessageComposer channelId={channelId} placeholder={placeholder} />
    </GlassPanel>
  )
}

import { useQuery } from '@tanstack/react-query'
import { type ReactNode, useEffect, useRef } from 'react'
import { typingLabel, useTypingUserIds } from '@/entities/channel'
import { MessageItem, messageQueries } from '@/entities/message'
import { useUserMap } from '@/entities/user'
import { MessageComposer } from '@/features/send-message'
import { ReactionBar } from '@/features/toggle-reaction'
import { GlassPanel } from '@/shared/ui'
import './ChatPanel.css'

interface ChatPanelProps {
  channelId: string
  /** Содержимое шапки: «# канал и тема» для сервера, аватар и статус для лички */
  head: ReactNode
  /** Подсказка в поле ввода: «Сообщение в #канал» или «Сообщение для @ник» */
  placeholder: string
}

/** Лента сообщений с полем ввода. Один и тот же чат для каналов сервера и личных переписок. */
export function ChatPanel({ channelId, head, placeholder }: ChatPanelProps) {
  const { data: messages = [] } = useQuery(messageQueries.byChannel(channelId))
  const users = useUserMap()
  const typing = typingLabel(useTypingUserIds(channelId).map((id) => users.get(id)?.nickname ?? 'Кто-то'))
  const listRef = useRef<HTMLElement>(null)

  const lastMessageId = messages.at(-1)?.id
  useEffect(() => {
    if (lastMessageId) listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [lastMessageId])

  return (
    <GlassPanel as="main" variant="dense" className="chat">
      <div className="chat__head">{head}</div>
      <section className="chat__list" ref={listRef} aria-live="polite">
        {messages.map((m) => (
          <MessageItem
            key={m.id}
            message={m}
            author={users.get(m.authorId)}
            actions={<ReactionBar message={m} />}
          />
        ))}
      </section>
      {/* Строка всегда занимает место, чтобы чат не прыгал, когда кто-то начинает печатать */}
      <div className="typing" aria-live="polite">
        {typing && (
          <>
            <span className="typing__dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            {typing}
          </>
        )}
      </div>
      <MessageComposer channelId={channelId} placeholder={placeholder} />
    </GlassPanel>
  )
}

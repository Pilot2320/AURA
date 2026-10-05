import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'
import { channelQueries, typingLabel, useTypingUserIds } from '@/entities/channel'
import { MessageItem, messageQueries } from '@/entities/message'
import { useUserMap } from '@/entities/user'
import { MessageComposer } from '@/features/send-message'
import { ReactionBar } from '@/features/toggle-reaction'
import { GlassPanel } from '@/shared/ui'
import './ChatPanel.css'

export function ChatPanel({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: messages = [] } = useQuery(messageQueries.byChannel(channelId))
  const users = useUserMap()
  const channel = channels.find((c) => c.id === channelId)
  const typing = typingLabel(useTypingUserIds(channelId).map((id) => users.get(id)?.nickname ?? 'Кто-то'))
  const listRef = useRef<HTMLElement>(null)

  const lastMessageId = messages.at(-1)?.id
  useEffect(() => {
    if (lastMessageId) listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [lastMessageId])

  return (
    <GlassPanel as="main" variant="dense" className="chat">
      <div className="chat__head">
        <span className="chat__hash">#</span>
        <h1 className="chat__title">{channel?.name}</h1>
        {channel?.topic && <span className="chat__topic">{channel.topic}</span>}
      </div>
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
      <MessageComposer channelId={channelId} channelName={channel?.name ?? ''} />
    </GlassPanel>
  )
}

import type { Message, User } from '@aura/contracts'
import type { ReactNode } from 'react'
import { Avatar } from '@/entities/user'
import { formatTime } from '@/shared/lib'
import { ClipCard } from './ClipCard'

const nickColors = ['var(--nick-1)', 'var(--nick-2)', 'var(--nick-3)', 'var(--nick-4)']
const nickColor = (id: string) =>
  nickColors[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % nickColors.length]

/** Подсвечивает @упоминания внутри текста */
function renderText(text: string) {
  return text.split(/(@[\w-]+)/g).map((part, i) =>
    part.startsWith('@') ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: части строки статичны
      <span key={i} className="mention">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/**
 * Одно сообщение. Слот `actions` принимает фичи (реакции, ответы и т.д.) —
 * сущность не знает о них, поэтому фичи можно добавлять, не трогая этот файл.
 */
export function MessageItem({
  message,
  author,
  actions,
}: {
  message: Message
  author?: User
  actions?: ReactNode
}) {
  const clip = message.attachments?.find((a) => a.kind === 'clip')
  return (
    <article className="msg" style={{ opacity: message.pending ? 0.6 : 1 }}>
      {author && <Avatar user={author} size={38} />}
      <div className="msg__body">
        <div className="msg__meta">
          <span
            className="msg__name"
            style={{ color: author?.role === 'captain' ? 'var(--accent-text)' : nickColor(message.authorId) }}
          >
            {author?.nickname ?? 'unknown'}
          </span>
          {author?.role === 'captain' && <span className="tag tag--role">КАПИТАН</span>}
          {author?.rank && <span className="tag tag--rank">{author.rank.toUpperCase()}</span>}
          <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
        </div>
        {message.text && <p>{renderText(message.text)}</p>}
        {clip?.kind === 'clip' && <ClipCard {...clip} />}
        {message.attachments?.some((a) => a.kind === 'image' || a.kind === 'video') && (
          <div className="msg__media">
            {message.attachments.map((a) =>
              a.kind === 'image' ? (
                <img key={a.fileId} className="msg__image" src={a.url} alt={a.name} />
              ) : a.kind === 'video' ? (
                // biome-ignore lint/a11y/useMediaCaption: у загруженного ролика нет отдельной дорожки субтитров
                <video key={a.fileId} className="msg__video" src={a.url} controls preload="metadata" />
              ) : null,
            )}
          </div>
        )}
        {actions}
      </div>
    </article>
  )
}

import type { Message, User } from '@aura/contracts'
import { m as motion } from 'motion/react'
import type { MouseEvent, ReactNode } from 'react'
import { Avatar, DevBadge, MENTION_SPLIT, Nick } from '@/entities/user'
import { formatTime } from '@/shared/lib'
import { mediaLayoutId } from '@/shared/ui'
import { noteKindOf } from '../lib/notes'
import { parseReply } from '../lib/reply'
import { ClipCard } from './ClipCard'
import { NoteView } from './Notes'

const nickColors = ['var(--nick-1)', 'var(--nick-2)', 'var(--nick-3)', 'var(--nick-4)']
const nickColor = (id: string) =>
  nickColors[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % nickColors.length]

/** Подсвечивает @упоминания внутри текста */
function renderText(text: string) {
  // Ники бывают кириллицей и с точкой — правило общее с уведомлениями (entities/user, mention.ts)
  return text.split(MENTION_SPLIT).map((part, i) =>
    i % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: части строки статичны
      <span key={i} className="mention">
        {part}
      </span>
    ) : (
      part
    ),
  )
}

/** Цитата сообщения, на которое ответили: виджет находит оригинал и передаёт сюда */
export interface MessageQuote {
  author?: User
  /** Начало текста оригинала; для удалённого — «Сообщение удалено» */
  text: string
  deleted?: boolean
  /** Прокрутить к оригиналу */
  onClick?: () => void
}

/**
 * Одно сообщение. Слоты принимают фичи — сущность о них не знает, поэтому фичи можно добавлять, не трогая файл:
 * `actions` — под текстом (реакции), `toolbar` — панель действий при наведении, `editor` — вместо текста
 * (правка), `quote` — цитата ответа над текстом.
 */
export function MessageItem({
  message,
  author,
  actions,
  toolbar,
  editor,
  quote,
  highlighted,
  active,
  compact,
  displayName,
  onAuthorClick,
  onOpenImage,
}: {
  message: Message
  author?: User
  actions?: ReactNode
  toolbar?: ReactNode
  editor?: ReactNode
  quote?: MessageQuote
  /** Подсветить — к сообщению только что перешли по цитате */
  highlighted?: boolean
  /** Выбрано тапом на телефоне — панель действий видна без наведения */
  active?: boolean
  /** Продолжение группы того же автора: без аватара и шапки, время — слева при наведении */
  compact?: boolean
  /** Как подписать автора: ник в клане вместо обычного ника (отметки и упоминания — по обычному) */
  displayName?: string
  /** Клик по нику или аватару — например, открыть карточку игрока рядом с ним */
  onAuthorClick?: (anchor: HTMLElement) => void
  /** Клик по картинке — открыть её на весь экран (fileId вложения) */
  onOpenImage?: (fileId: string) => void
}) {
  const { body } = parseReply(message.text)
  const edited = message.edited || !!message.editedAt
  const clip = message.attachments?.find((a) => a.kind === 'clip')
  const name = (
    <Nick
      user={author}
      name={displayName}
      className="msg__name"
      style={{ color: author?.role === 'captain' ? 'var(--accent-text)' : nickColor(message.authorId) }}
    />
  )
  const open =
    onAuthorClick && author ? (e: MouseEvent<HTMLElement>) => onAuthorClick(e.currentTarget) : undefined
  return (
    <article
      id={`msg-${message.id}`}
      className="msg"
      data-highlighted={highlighted || undefined}
      data-active={active || undefined}
      data-editing={editor ? true : undefined}
      data-compact={compact || undefined}
      style={{ opacity: message.pending ? 0.6 : 1 }}
    >
      {compact ? (
        <time className="msg__gutter" dateTime={message.createdAt}>
          {formatTime(message.createdAt)}
        </time>
      ) : (
        author &&
        (open ? (
          <button
            type="button"
            className="msg__author"
            aria-label={`Карточка ${author.nickname}`}
            onClick={open}
          >
            <Avatar user={author} size={38} />
          </button>
        ) : (
          <Avatar user={author} size={38} />
        ))
      )}
      <div className="msg__body">
        {!compact && (
          <div className="msg__meta">
            {open ? (
              <button type="button" className="msg__author" onClick={open}>
                {name}
              </button>
            ) : (
              name
            )}
            <DevBadge user={author} />
            {author?.role === 'captain' && <span className="tag tag--role">КАПИТАН</span>}
            {author?.rank && <span className="tag tag--rank">{author.rank.toUpperCase()}</span>}
            <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
            {edited && (
              <span
                className="msg__edited"
                title={message.editedAt ? formatTime(message.editedAt) : undefined}
              >
                изм.
              </span>
            )}
          </div>
        )}
        {quote && (
          <button
            type="button"
            className="msg__quote"
            data-deleted={quote.deleted || undefined}
            onClick={quote.onClick}
            disabled={!quote.onClick}
          >
            <span className="msg__quote-author">
              {quote.author ? <Nick user={quote.author} /> : 'Сообщение'}
            </span>
            <span className="msg__quote-text">{quote.text}</span>
          </button>
        )}
        {editor ??
          (body && (
            <p>
              {renderText(body)}
              {compact && edited && <span className="msg__edited"> (изм.)</span>}
            </p>
          ))}
        {clip?.kind === 'clip' && <ClipCard {...clip} />}
        {message.attachments?.map((a) => {
          const note = noteKindOf(a)
          return (a.kind === 'video' || a.kind === 'audio') && note ? (
            <NoteView key={a.fileId} file={a} kind={note} />
          ) : null
        })}
        {message.attachments?.some((a) => (a.kind === 'image' || a.kind === 'video') && !noteKindOf(a)) && (
          <div className="msg__media">
            {message.attachments.map((a) =>
              a.kind === 'image' ? (
                onOpenImage ? (
                  <button
                    key={a.fileId}
                    type="button"
                    className="msg__image-btn"
                    aria-label={`Открыть картинку ${a.name}`}
                    onClick={() => onOpenImage(a.fileId)}
                  >
                    <motion.img
                      layoutId={mediaLayoutId(a.fileId)}
                      className="msg__image"
                      src={a.url}
                      alt={a.name}
                    />
                  </button>
                ) : (
                  <img key={a.fileId} className="msg__image" src={a.url} alt={a.name} />
                )
              ) : a.kind === 'video' && !noteKindOf(a) ? (
                // biome-ignore lint/a11y/useMediaCaption: у загруженного ролика нет отдельной дорожки субтитров
                <video key={a.fileId} className="msg__video" src={a.url} controls preload="metadata" />
              ) : null,
            )}
          </div>
        )}
        {actions}
      </div>
      {toolbar}
    </article>
  )
}

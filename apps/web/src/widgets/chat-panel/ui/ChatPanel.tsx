import type { Message } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, m as motion } from 'motion/react'
import { type PointerEvent, type ReactNode, useEffect, useLayoutEffect, useState } from 'react'
import { typingLabel, useTypingUserIds } from '@/entities/channel'
import {
  MessageItem,
  type MessageQuote,
  messageQueries,
  parseReply,
  plainText,
  useComposer,
} from '@/entities/message'
import { useSession } from '@/entities/session'
import { useMarkRead } from '@/entities/unread'
import { useUserMap } from '@/entities/user'
import { MessageActionSheet, MessageEditor, MessageToolbar } from '@/features/message-actions'
import { MessageComposer } from '@/features/send-message'
import { ReactionBar } from '@/features/toggle-reaction'
import { realtime } from '@/shared/api'
import { formatDay, sameDay, TOUCH_QUERY, useMediaQuery } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { Button, Emblem, GlassPanel, Icon, LogoLoader, type MediaItem, MediaViewer } from '@/shared/ui'
import { continuesGroup } from '../lib/feed'
import { useChatScroll } from '../model/useChatScroll'
import './ChatPanel.css'

interface ChatPanelProps {
  channelId: string
  /** Содержимое шапки: «# канал и тема» для сервера, аватар и статус для лички */
  head: ReactNode
  /** Между шапкой и лентой — например, видео звонка в личке */
  top?: ReactNode
  /** Подсказка в поле ввода: «Сообщение в #канал» или «Сообщение для @ник» */
  placeholder: string
  /** Клик по нику или аватару автора: страница открывает карточку игрока */
  onAuthorClick?: (userId: string, anchor: HTMLElement) => void
  /** Можно удалять чужие сообщения — вы капитан клана */
  canModerate?: boolean
  /** Чат как часть другой страницы (например, под эфиром) — тогда это section, а не main */
  as?: 'main' | 'section'
  /** Ники в клане: userId → как подписывать автора в этом канале */
  displayNames?: Map<string, string>
}

/** Сколько подсвечивать сообщение, к которому перешли по цитате, мс (как анимация msg-highlight) */
const HIGHLIGHT_MS = 1600

/** Цитата для ответа: оригинал из загруженной ленты, иначе — то, что прислал сервис (replyTo) */
function quoteFor(
  m: Message,
  byId: Map<string, Message>,
  users: ReturnType<typeof useUserMap>,
  jump: (id: string) => Promise<void>,
): MessageQuote | undefined {
  const replyToId = m.replyTo?.id ?? parseReply(m.text).replyToId
  if (!replyToId) return undefined
  const original = byId.get(replyToId)
  if (original) {
    const text = plainText(original.text) || (original.attachments?.length ? 'Вложение' : '')
    return { author: users.get(original.authorId), text, onClick: () => void jump(replyToId) }
  }
  if (m.replyTo) {
    // Оригинала нет в загруженной ленте: цитата от сервиса, клик догружает историю до него
    return {
      author: users.get(m.replyTo.authorId),
      text: m.replyTo.deleted ? 'Сообщение удалено' : m.replyTo.text,
      deleted: m.replyTo.deleted,
      onClick: m.replyTo.deleted ? undefined : () => void jump(replyToId),
    }
  }
  return { text: 'Сообщение удалено или ещё не загружено', deleted: true }
}

/** Лента сообщений с полем ввода. Один и тот же чат для каналов сервера и личных переписок. */
export function ChatPanel({
  channelId,
  head,
  top,
  placeholder,
  onAuthorClick,
  canModerate,
  as = 'main',
  displayNames,
}: ChatPanelProps) {
  const messagesQuery = useQuery(messageQueries.byChannel(channelId))
  const { data: messages = [], isSuccess } = messagesQuery
  // Авторы, которых нет среди знакомых (вышли из клана), — дозапрашиваются по id
  const users = useUserMap(messages.map((m) => m.authorId))
  const typing = typingLabel(useTypingUserIds(channelId).map((id) => users.get(id)?.nickname ?? 'Кто-то'))
  const meId = useSession((s) => s.user?.id)
  const feed = useChatScroll(channelId, messages, meId)
  // Дочитали до низа на видимой вкладке — канал прочитан (PUT /read с последним подтверждённым сообщением)
  useMarkRead(channelId, messages.findLast((m) => !m.pending)?.id, feed.atBottom)
  const editingId = useComposer((s) => s.editingId)
  const byId = new Map(messages.map((m) => [m.id, m]))
  /** К какому сообщению перешли по цитате — подсвечиваем */
  const [highlightId, setHighlightId] = useState<string>()
  /** Сообщение, для которого на телефоне открыто нижнее меню действий */
  const [activeId, setActiveId] = useState<string>()
  /** Картинка, открытая на весь экран (fileId вложения) */
  const [viewing, setViewing] = useState<string>()
  // Все картинки канала по порядку — в просмотре их листают стрелками и свайпом
  const media: MediaItem[] = messages.flatMap((m) =>
    (m.attachments ?? []).flatMap((a) =>
      a.kind === 'image' ? [{ id: a.fileId, url: a.url, name: a.name }] : [],
    ),
  )
  /** Сенсорный экран: вместо панели при наведении — нижнее меню по тапу */
  const touch = useMediaQuery(TOUCH_QUERY)
  const active = touch && activeId ? byId.get(activeId) : undefined

  useEffect(() => {
    if (!highlightId) return
    const t = setTimeout(() => setHighlightId(undefined), HIGHLIGHT_MS)
    return () => clearTimeout(t)
  }, [highlightId])

  const jump = async (id: string) => {
    if (!document.getElementById(`msg-${id}`) && !(await feed.reveal(id))) return
    document.getElementById(`msg-${id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setHighlightId(id)
  }
  // На сенсорном экране наведения нет: тап по сообщению (не по кнопке, ссылке или видео) открывает меню действий.
  // Прокрутка пальцем сюда не попадает — браузер отменяет такое касание (pointercancel), а не завершает его
  const onTap = (id: string) => (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || editingId) return
    if ((e.target as HTMLElement).closest('button, a, textarea, input, video')) return
    setActiveId(id)
  }

  useLayoutEffect(() => {
    realtime.join(`channel:${channelId}`)
  }, [channelId])

  return (
    <GlassPanel as={as} variant="dense" className="chat">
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
      {top}
      <div className="chat__feed">
        <motion.section
          key={`list-${channelId}`}
          className="chat__list"
          ref={feed.listRef}
          aria-live="polite"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1], delay: 0.05 }}
        >
          {messagesQuery.isPending && <LogoLoader label="Загрузка сообщений" size={72} />}
          {messagesQuery.isError && (
            <div className="chat__empty" role="alert">
              <p>Не удалось загрузить сообщения.</p>
              <Button
                size="sm"
                loading={messagesQuery.isFetching}
                onClick={() => void messagesQuery.refetch()}
              >
                Повторить загрузку
              </Button>
            </div>
          )}
          {isSuccess && messages.length === 0 && (
            <div className="chat__empty">
              <Emblem size={110} className="empty-emblem" />
              <b>Здесь пока тихо</b>
              <p>Новые сообщения появятся здесь.</p>
            </div>
          )}
          {messages.length > 0 && (
            <div className="chat__edge" aria-live="off">
              {feed.loadingOlder ? (
                <span className="chat__edge-loading">Загружаем историю…</span>
              ) : feed.hasMore ? null : (
                <span>Начало истории</span>
              )}
            </div>
          )}
          {/* initial={false}: при открытии канала лента появляется целиком; въезжают только новые сообщения,
              подгруженная сверху история — без анимации (иначе лента дёргалась бы при чтении).
              clientKey — чтобы своё сообщение не перерисовывалось, когда сервер подтвердит его настоящим id.
              Подряд идущие сообщения автора склеиваются в группу, между днями — разделитель */}
          <AnimatePresence initial={false}>
            {messages.flatMap((m, i) => {
              const prev = messages[i - 1]
              const newDay = !prev || !sameDay(prev.createdAt, m.createdAt)
              const compact = !newDay && continuesGroup(prev, m)
              const item = (
                <motion.div
                  key={m.clientKey ?? m.id}
                  className="chat__item"
                  data-cont={compact || undefined}
                  initial={feed.isFresh(m) ? { opacity: 0, y: 18, scale: 0.97 } : false}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={spring.soft}
                  style={{ transformOrigin: 'left bottom' }}
                  onPointerUp={onTap(m.id)}
                  onContextMenu={(e) => {
                    // Долгое нажатие на телефоне — то же меню, а не системное «копировать/выделить»
                    if (!touch) return
                    e.preventDefault()
                    setActiveId(m.id)
                  }}
                >
                  <MessageItem
                    message={m}
                    author={users.get(m.authorId)}
                    displayName={displayNames?.get(m.authorId)}
                    compact={compact}
                    quote={quoteFor(m, byId, users, jump)}
                    highlighted={highlightId === m.id}
                    active={active?.id === m.id}
                    actions={<ReactionBar message={m} />}
                    toolbar={
                      touch ? undefined : (
                        <MessageToolbar
                          message={m}
                          canEdit={m.authorId === meId}
                          canDelete={m.authorId === meId || !!canModerate}
                        />
                      )
                    }
                    editor={editingId === m.id ? <MessageEditor message={m} /> : undefined}
                    onAuthorClick={onAuthorClick && ((anchor) => onAuthorClick(m.authorId, anchor))}
                    onOpenImage={setViewing}
                  />
                </motion.div>
              )
              if (!newDay) return [item]
              const day = new Date(m.createdAt).toDateString()
              return [
                <div key={`day-${day}`} className="chat__day">
                  <time dateTime={m.createdAt}>{formatDay(m.createdAt)}</time>
                </div>,
                item,
              ]
            })}
          </AnimatePresence>
        </motion.section>
        {/* Читатель ушёл вверх — кнопка вниз; пришли новые — на ней счётчик */}
        <AnimatePresence>
          {!feed.atBottom && (
            <motion.button
              type="button"
              className="chat__down"
              data-unseen={feed.unseen > 0 || undefined}
              aria-label={
                feed.unseen > 0 ? `Новых сообщений: ${feed.unseen}. К последним` : 'К последним сообщениям'
              }
              onClick={feed.toBottom}
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9, transition: { duration: 0.15 } }}
              transition={spring.soft}
            >
              {feed.unseen > 0 && <span>{feed.unseen > 99 ? '99+' : feed.unseen} новых</span>}
              <Icon name="chevronDown" size={16} />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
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
      <MessageComposer key={channelId} channelId={channelId} placeholder={placeholder} />
      <MediaViewer items={media} openId={viewing} onOpen={setViewing} onClose={() => setViewing(undefined)} />
      <MessageActionSheet
        message={active}
        canEdit={active?.authorId === meId}
        canDelete={active?.authorId === meId || !!canModerate}
        onClose={() => setActiveId(undefined)}
      />
    </GlassPanel>
  )
}

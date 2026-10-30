import { useNavigate } from '@tanstack/react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { type InboxItem, type InboxKind, useInbox, useInboxUnreadCount } from '@/entities/inbox'
import { Avatar, Nick, useUserMap } from '@/entities/user'
import { formatWhen } from '@/shared/lib'
import { dur, ease } from '@/shared/lib/motion'
import { useSettingsNav } from '@/shared/lib/settings'
import { Emblem, Icon } from '@/shared/ui'
import './NotificationBell.css'

const kindLabel: Record<InboxKind, string> = {
  mention: 'Упоминание',
  reply: 'Ответ вам',
  dm: 'Личное сообщение',
  place: 'Напоминание о плане',
}

/**
 * Колокольчик в верхней панели: счётчик непрочитанного и лента уведомлений — упоминания, ответы на ваши
 * сообщения и лички. Клик по уведомлению открывает канал или переписку; «Прочитать все»; шестерня — настройки.
 */
export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const unread = useInboxUnreadCount()
  const { items, markRead, markAllRead, clearAll } = useInbox()
  const users = useUserMap()
  const navigate = useNavigate()
  const settings = useSettingsNav()
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const go = (item: InboxItem) => {
    markRead(item.id)
    setOpen(false)
    if (item.guildId) {
      void navigate({
        to: '/g/$guildId/c/$channelId',
        params: { guildId: item.guildId, channelId: item.channelId },
      })
    } else if (item.dmUserId) {
      void navigate({ to: '/home/dm/$userId', params: { userId: item.dmUserId } })
    }
  }

  return (
    <div className="bell" ref={root}>
      <button
        type="button"
        className="icon-btn bell__btn"
        aria-label={unread ? `Уведомления: ${unread} новых` : 'Уведомления'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Icon name="bell" size={18} />
        {unread > 0 && <span className="bell__count">{unread > 99 ? '99+' : unread}</span>}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="bell__panel"
            role="dialog"
            aria-label="Уведомления"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: dur.fast } }}
            transition={{ duration: dur.base, ease: ease.out }}
          >
            <header className="bell__head">
              <b>Уведомления</b>
              {unread > 0 && (
                <button type="button" className="bell__link" onClick={markAllRead}>
                  Прочитать все
                </button>
              )}
              <button
                type="button"
                className="icon-btn bell__gear"
                aria-label="Настройки уведомлений"
                onClick={() => {
                  setOpen(false)
                  settings.openUser('notifications')
                }}
              >
                <Icon name="settings" size={16} />
              </button>
            </header>
            {items.length === 0 ? (
              <div className="bell__empty">
                <Emblem size={72} className="empty-emblem" />
                <b>Пока тихо</b>
                <p>Здесь появятся упоминания, ответы на ваши сообщения и личные сообщения.</p>
              </div>
            ) : (
              <>
                <ul className="bell__list">
                  {items.map((item) => {
                    const author = users.get(item.authorId)
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="bell__item"
                          data-unread={!item.read || undefined}
                          onClick={() => go(item)}
                        >
                          {author ? <Avatar user={author} size={34} /> : <span className="bell__noavatar" />}
                          <span className="bell__body">
                            <span className="bell__line">
                              <b>{author ? <Nick user={author} /> : 'Игрок'}</b>
                              <span className="bell__kind" data-kind={item.kind}>
                                {kindLabel[item.kind]}
                              </span>
                            </span>
                            {item.place && <span className="bell__place">{item.place}</span>}
                            <span className="bell__text">{item.text}</span>
                          </span>
                          <time className="bell__time" dateTime={item.at}>
                            {formatWhen(item.at)}
                          </time>
                        </button>
                      </li>
                    )
                  })}
                </ul>
                <footer className="bell__foot">
                  <button type="button" className="bell__link" onClick={clearAll}>
                    Очистить
                  </button>
                </footer>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

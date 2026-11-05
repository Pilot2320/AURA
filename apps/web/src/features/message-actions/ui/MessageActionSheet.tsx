import type { Message } from '@aura/contracts'
import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { reactionKeys, reactionMeta } from '@/entities/message'
import { spawnBurst, spring } from '@/shared/lib/motion'
import { useOverlay } from '@/shared/lib/overlay'
import { Icon, type IconName } from '@/shared/ui'
import { useMessageCommands } from '../model/useMessageCommands'
import './MessageActions.css'

interface MessageActionSheetProps {
  /** Сообщение, для которого открыто меню; undefined — меню закрыто */
  message?: Message
  canEdit: boolean
  canDelete: boolean
  onClose: () => void
}

/**
 * Действия с сообщением на телефоне: нижнее меню по тапу или долгому нажатию, как в Telegram.
 * Сверху крупные реакции, ниже — пункты с подписями; закрывается тапом мимо, смахиванием вниз и после действия.
 */
export function MessageActionSheet({ message, canEdit, canDelete, onClose }: MessageActionSheetProps) {
  useOverlay(!!message)
  return createPortal(
    <AnimatePresence>
      {message && (
        <div className="msg-sheet" key="sheet">
          <motion.button
            type="button"
            tabIndex={-1}
            aria-label="Закрыть"
            className="msg-sheet__backdrop"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
          />
          <SheetBody message={message} canEdit={canEdit} canDelete={canDelete} onClose={onClose} />
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

function SheetBody({ message, canEdit, canDelete, onClose }: Required<MessageActionSheetProps>) {
  const cmd = useMessageCommands(message)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  /** Действие и закрыть меню */
  const run = (fn: () => void) => () => {
    fn()
    onClose()
  }
  const items: Array<{ icon: IconName; label: string; onClick: () => void; show: boolean }> = [
    { icon: 'reply', label: 'Ответить', onClick: run(cmd.reply), show: true },
    { icon: 'pencil', label: 'Изменить', onClick: run(cmd.edit), show: canEdit },
    { icon: 'copy', label: 'Копировать текст', onClick: run(cmd.copy), show: cmd.hasText },
  ]

  return (
    <motion.div
      className="msg-sheet__panel"
      role="dialog"
      aria-modal="true"
      aria-label="Действия с сообщением"
      initial={{ y: '100%' }}
      animate={{ y: 0 }}
      exit={{ y: '100%', transition: { duration: 0.2 } }}
      transition={spring.soft}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0, bottom: 0.6 }}
      onDragEnd={(_, info) => (info.offset.y > 80 || info.velocity.y > 400) && onClose()}
    >
      <span className="msg-sheet__grip" aria-hidden="true" />
      <div className="msg-sheet__reactions">
        {reactionKeys.map((key) => {
          const meta = reactionMeta[key]
          return (
            <button
              key={key}
              type="button"
              className="msg-sheet__reaction"
              aria-pressed={cmd.reactedByMe(key)}
              aria-label={`Реакция: ${meta.name}`}
              onPointerDown={spawnBurst}
              onClick={run(() => cmd.react(key))}
            >
              {meta.icon ? <Icon name={meta.icon} size={22} /> : <b>{meta.text}</b>}
            </button>
          )
        })}
      </div>
      <div className="msg-sheet__list">
        {items
          .filter((i) => i.show)
          .map((i) => (
            <button key={i.label} type="button" className="msg-sheet__item" onClick={i.onClick}>
              <Icon name={i.icon} size={19} />
              {i.label}
            </button>
          ))}
        {canDelete && (
          <button
            type="button"
            className="msg-sheet__item msg-sheet__item--danger"
            onClick={confirm ? run(cmd.remove) : () => setConfirm(true)}
          >
            <Icon name="trash" size={19} />
            {confirm ? 'Повторное нажатие подтвердит удаление' : 'Удалить'}
          </button>
        )}
      </div>
    </motion.div>
  )
}

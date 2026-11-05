import type { Message } from '@aura/contracts'
import { useEffect, useState } from 'react'
import { reactionKeys, reactionMeta } from '@/entities/message'
import { spawnBurst } from '@/shared/lib/motion'
import { Icon } from '@/shared/ui'
import { useMessageCommands } from '../model/useMessageCommands'
import './MessageActions.css'

/** Сколько ждать второго нажатия «Удалить», мс */
const CONFIRM_MS = 3000

interface MessageToolbarProps {
  message: Message
  /** Своё сообщение — можно изменить */
  canEdit: boolean
  /** Своё или вы капитан — можно удалить */
  canDelete: boolean
}

/**
 * Панель действий у сообщения при наведении мышью, как в Discord. На телефоне вместо неё — нижнее меню
 * (MessageActionSheet). Быстрые реакции, ответить, изменить, скопировать, удалить (вторым нажатием).
 */
export function MessageToolbar({ message, canEdit, canDelete }: MessageToolbarProps) {
  const cmd = useMessageCommands(message)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (!confirm) return
    const t = setTimeout(() => setConfirm(false), CONFIRM_MS)
    return () => clearTimeout(t)
  }, [confirm])

  if (message.pending) return null

  return (
    <div className="msg-tools" role="toolbar" aria-label="Действия с сообщением">
      {reactionKeys.map((key) => {
        const meta = reactionMeta[key]
        return (
          <button
            key={key}
            type="button"
            className="msg-tools__btn"
            aria-label={`Реакция: ${meta.name}`}
            title={meta.name}
            onPointerDown={spawnBurst}
            onClick={() => cmd.react(key)}
          >
            {meta.icon ? <Icon name={meta.icon} size={15} /> : <b>{meta.text}</b>}
          </button>
        )
      })}
      <span className="msg-tools__sep" aria-hidden="true" />
      <button
        type="button"
        className="msg-tools__btn"
        aria-label="Ответить"
        title="Ответить"
        onClick={cmd.reply}
      >
        <Icon name="reply" size={15} />
      </button>
      {canEdit && (
        <button
          type="button"
          className="msg-tools__btn"
          aria-label="Изменить"
          title="Изменить"
          onClick={cmd.edit}
        >
          <Icon name="pencil" size={15} />
        </button>
      )}
      {cmd.hasText && (
        <button
          type="button"
          className="msg-tools__btn"
          aria-label="Копировать текст"
          title="Копировать"
          onClick={cmd.copy}
        >
          <Icon name="copy" size={15} />
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          className="msg-tools__btn msg-tools__btn--danger"
          data-confirm={confirm || undefined}
          aria-label={confirm ? 'Повторное нажатие подтвердит удаление' : 'Удалить'}
          title={confirm ? 'Повторное нажатие подтвердит удаление' : 'Удалить'}
          onClick={() => (confirm ? cmd.remove() : setConfirm(true))}
        >
          <Icon name="trash" size={15} />
          {confirm && <span>Удалить?</span>}
        </button>
      )}
    </div>
  )
}

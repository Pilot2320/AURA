import type { Message } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  messageKeys,
  parseReply,
  reactionKeys,
  reactionMeta,
  toggleReaction,
  useComposer,
} from '@/entities/message'
import { spawnBurst } from '@/shared/lib/motion'
import { Icon, toast } from '@/shared/ui'
import { useDeleteMessage } from '../model/useMessageActions'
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
 * Панель действий у сообщения: при наведении (на телефоне — по тапу), как в Discord и Telegram.
 * Быстрые реакции, ответить, изменить, скопировать, удалить (со вторым нажатием для подтверждения).
 */
export function MessageToolbar({ message, canEdit, canDelete }: MessageToolbarProps) {
  const qc = useQueryClient()
  const { reply, startEdit } = useComposer()
  const remove = useDeleteMessage(message.channelId)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (!confirm) return
    const t = setTimeout(() => setConfirm(false), CONFIRM_MS)
    return () => clearTimeout(t)
  }, [confirm])

  if (message.pending) return null

  const react = (key: (typeof reactionKeys)[number]) => {
    const mine = message.reactions?.find((r) => r.key === key)?.reactedByMe ?? false
    void toggleReaction(message.id, key, mine)
      .then((next) =>
        qc.setQueryData<Message[]>(messageKeys.byChannel(message.channelId), (old = []) =>
          old.map((m) => (m.id === message.id ? { ...next, clientKey: m.clientKey, edited: m.edited } : m)),
        ),
      )
      .catch(() => undefined)
  }

  const copy = () => {
    void navigator.clipboard
      .writeText(parseReply(message.text).body)
      .then(() => toast({ tone: 'success', title: 'Текст скопирован' }))
      .catch(() => toast({ tone: 'error', title: 'Не удалось скопировать' }))
  }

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
            onClick={() => react(key)}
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
        onClick={() => reply(message.channelId, message.id)}
      >
        <Icon name="reply" size={15} />
      </button>
      {canEdit && (
        <button
          type="button"
          className="msg-tools__btn"
          aria-label="Изменить"
          title="Изменить"
          onClick={() => startEdit(message.id)}
        >
          <Icon name="pencil" size={15} />
        </button>
      )}
      {!!parseReply(message.text).body && (
        <button
          type="button"
          className="msg-tools__btn"
          aria-label="Копировать текст"
          title="Копировать"
          onClick={copy}
        >
          <Icon name="copy" size={15} />
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          className="msg-tools__btn msg-tools__btn--danger"
          data-confirm={confirm || undefined}
          aria-label={confirm ? 'Точно удалить? Нажмите ещё раз' : 'Удалить'}
          title={confirm ? 'Нажмите ещё раз, чтобы удалить' : 'Удалить'}
          onClick={() => (confirm ? remove.mutate(message.id) : setConfirm(true))}
        >
          <Icon name="trash" size={15} />
          {confirm && <span>Удалить?</span>}
        </button>
      )}
    </div>
  )
}

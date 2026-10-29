import type { Relationship } from '@aura/contracts'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Icon } from '@/shared/ui'
import { useFriendActions } from '../model/useFriendActions'

/** Кнопки в строке друга или заявки — набор зависит от статуса связи */
export function FriendActions({ relationship, nickname }: { relationship: Relationship; nickname: string }) {
  const { accept, remove } = useFriendActions()
  const { userId, status } = relationship
  // Удаление из друзей — в два нажатия: первое спрашивает «Удалить?», второе удаляет; через 4 с вопрос гаснет
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (!confirm) return
    const t = window.setTimeout(() => setConfirm(false), 4000)
    return () => window.clearTimeout(t)
  }, [confirm])

  if (status === 'incoming') {
    return (
      <div className="friend-actions">
        <button
          type="button"
          className="friend-actions__btn friend-actions__btn--ok"
          aria-label={`Принять заявку от ${nickname}`}
          title="Принять"
          onClick={() => accept.mutate(userId)}
        >
          <Icon name="check" />
        </button>
        <button
          type="button"
          className="friend-actions__btn friend-actions__btn--danger"
          aria-label={`Отклонить заявку от ${nickname}`}
          title="Отклонить"
          onClick={() => remove.mutate(userId)}
        >
          <Icon name="close" />
        </button>
      </div>
    )
  }

  if (status === 'outgoing') {
    return (
      <div className="friend-actions">
        <button
          type="button"
          className="friend-actions__btn friend-actions__btn--danger"
          aria-label={`Отменить заявку для ${nickname}`}
          title="Отменить заявку"
          onClick={() => remove.mutate(userId)}
        >
          <Icon name="close" />
        </button>
      </div>
    )
  }

  return (
    <div className="friend-actions">
      <Link
        to="/home/dm/$userId"
        params={{ userId }}
        className="friend-actions__btn"
        aria-label={`Написать ${nickname}`}
        title="Написать"
      >
        <Icon name="chat" />
      </Link>
      {/* Звонок — переписка с ?call=1, она сама начнёт звонок (см. DmPage) */}
      <Link
        to="/home/dm/$userId"
        params={{ userId }}
        search={{ call: true }}
        className="friend-actions__btn"
        aria-label={`Позвонить ${nickname}`}
        title="Позвонить"
      >
        <Icon name="phone" />
      </Link>
      {confirm ? (
        <button
          type="button"
          className="friend-actions__btn friend-actions__btn--danger friend-actions__confirm"
          aria-label={`Точно удалить ${nickname} из друзей?`}
          disabled={remove.isPending}
          // biome-ignore lint/a11y/noAutofocus: фокус на вопросе — Enter подтверждает, Tab или клик мимо отменяют
          autoFocus
          onBlur={() => setConfirm(false)}
          onClick={() => remove.mutate(userId)}
        >
          Удалить?
        </button>
      ) : (
        <button
          type="button"
          className="friend-actions__btn friend-actions__btn--danger"
          aria-label={`Удалить ${nickname} из друзей`}
          title="Удалить из друзей"
          onClick={() => setConfirm(true)}
        >
          <Icon name="close" />
        </button>
      )}
    </div>
  )
}

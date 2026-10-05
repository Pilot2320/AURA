import type { Relationship } from '@aura/contracts'
import { Link } from '@tanstack/react-router'
import { Icon } from '@/shared/ui'
import { useFriendActions } from '../model/useFriendActions'

/** Кнопки в строке друга или заявки — набор зависит от статуса связи */
export function FriendActions({ relationship, nickname }: { relationship: Relationship; nickname: string }) {
  const { accept, remove } = useFriendActions()
  const { userId, status } = relationship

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
      <button
        type="button"
        className="friend-actions__btn"
        aria-label={`Позвонить ${nickname}`}
        title="Позвонить"
        disabled
      >
        <Icon name="phone" />
      </button>
      <button
        type="button"
        className="friend-actions__btn friend-actions__btn--danger"
        aria-label={`Удалить ${nickname} из друзей`}
        title="Удалить из друзей"
        onClick={() => remove.mutate(userId)}
      >
        <Icon name="close" />
      </button>
    </div>
  )
}

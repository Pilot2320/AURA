import type { User } from '@aura/contracts'
import { m as motion } from 'motion/react'
import { Avatar } from '@/entities/user'
import { candidateNick, EVERYONE } from '../model/mentionCandidates'

export const mentionOptionId = (i: number) => `mention-option-${i}`

/**
 * Подсказка над полем ввода, пока набирают «@ник»: аватар и ник, «@everyone» — последним.
 * Список — listbox, активный вариант поле объявляет через aria-activedescendant.
 */
export function MentionSuggest({
  items,
  active,
  onHover,
  onPick,
}: {
  items: Array<User | typeof EVERYONE>
  active: number
  onHover: (i: number) => void
  onPick: (nick: string) => void
}) {
  return (
    <motion.div
      id="mention-list"
      className="mention-pop"
      role="listbox"
      aria-label="Кого упомянуть"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.14 }}
    >
      {items.map((c, i) => (
        <div
          key={candidateNick(c)}
          id={mentionOptionId(i)}
          role="option"
          tabIndex={-1}
          aria-selected={i === active}
          className="mention-pop__item"
          // mousedown, а не click: иначе поле теряет фокус раньше, чем вставится ник
          onMouseDown={(e) => {
            e.preventDefault()
            onPick(candidateNick(c))
          }}
          onMouseEnter={() => onHover(i)}
        >
          {c === EVERYONE ? (
            <span className="mention-pop__all" aria-hidden="true">
              @
            </span>
          ) : (
            <Avatar user={c} size={24} />
          )}
          <b>{candidateNick(c)}</b>
          {c === EVERYONE && <small>все в канале</small>}
        </div>
      ))}
    </motion.div>
  )
}

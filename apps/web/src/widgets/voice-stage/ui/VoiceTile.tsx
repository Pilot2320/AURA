import type { User } from '@aura/contracts'
import { motion } from 'motion/react'
import type { Ref } from 'react'
import { Avatar } from '@/entities/user'
import { spring } from '@/shared/lib/motion'
import { Icon } from '@/shared/ui'

interface VoiceTileProps {
  user: User
  speaking: boolean
  muted: boolean
  deafened: boolean
  streaming: boolean
  isMe: boolean
  /** Для своей плитки: сюда пишется --level (громкость микрофона) без перерисовки React */
  ref?: Ref<HTMLLIElement>
}

/** Плитка участника голосового канала: кто говорит — подсвечен, ромб вокруг аватара дышит с голосом */
export function VoiceTile({ user, speaking, muted, deafened, streaming, isMe, ref }: VoiceTileProps) {
  return (
    <motion.li
      ref={ref}
      layout
      className="vtile"
      data-speaking={speaking || undefined}
      data-me={isMe || undefined}
      initial={{ opacity: 0, scale: 0.9, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={spring.soft}
    >
      <div className="vtile__status">
        {streaming && <span className="badge-live">LIVE</span>}
        {muted && (
          <span className="vtile__icon" title="Микрофон выключен">
            <Icon name="micOff" size={14} />
          </span>
        )}
        {deafened && (
          <span className="vtile__icon" title="Звук выключен">
            <Icon name="headphonesOff" size={14} />
          </span>
        )}
      </div>

      <div className="vtile__avatar">
        <span className="vtile__ring" aria-hidden="true" />
        <Avatar user={user} size={76} />
      </div>

      <div className="vtile__name">
        <b>{user.nickname}</b>
        {isMe && <span className="vtile__me">вы</span>}
      </div>
      <div className="vtile__meta">
        {speaking ? (
          <span className="vtile__eq" role="img" aria-label="Говорит">
            <i />
            <i />
            <i />
            <i />
          </span>
        ) : (
          (user.rank ?? (user.role === 'captain' ? 'Капитан' : ' '))
        )}
      </div>
    </motion.li>
  )
}

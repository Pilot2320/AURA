import type { User } from '@aura/contracts'
import { m as motion } from 'motion/react'
import { Avatar, Nick } from '@/entities/user'
import { VoiceVideo } from '@/features/voice-session'
import type { VideoFeed } from '@/shared/api'
import { spring } from '@/shared/lib/motion'
import { Icon } from '@/shared/ui'

interface VoiceTileProps {
  user: User
  speaking: boolean
  muted: boolean
  deafened: boolean
  streaming: boolean
  isMe: boolean
  /** Включённая камера участника — в плитке вместо аватара */
  camera?: VideoFeed
  /** Нажали на камеру — вывести её на большую сцену (повторно — убрать) */
  onCameraClick?: (key: string) => void
}

/**
 * Плитка участника голосового канала: кто говорит — подсвечен, ромб вокруг аватара следует настоящей громкости.
 * --level пишет движок голоса прямо в элемент (data-voice-level), без перерисовки React
 */
export function VoiceTile({
  user,
  speaking,
  muted,
  deafened,
  streaming,
  isMe,
  camera,
  onCameraClick,
}: VoiceTileProps) {
  return (
    <motion.li
      layout
      data-voice-level={user.id}
      className="vtile"
      data-camera={camera ? true : undefined}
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

      {camera ? (
        <button
          type="button"
          className="vtile__camera"
          aria-label={`Камера ${user.nickname} — на большую сцену`}
          onClick={() => onCameraClick?.(camera.key)}
        >
          <VoiceVideo feed={camera} />
        </button>
      ) : (
        <div className="vtile__avatar">
          <span className="vtile__ring" aria-hidden="true" />
          <Avatar user={user} size={76} />
        </div>
      )}

      <div className="vtile__name">
        <b>
          <Nick user={user} />
        </b>
        {isMe && <span className="vtile__me">свой</span>}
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

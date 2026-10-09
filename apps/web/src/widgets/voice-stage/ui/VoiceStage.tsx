import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { channelQueries } from '@/entities/channel'
import { userQueries, useUserMap } from '@/entities/user'
import { useSpeakingSync, voiceQueries } from '@/entities/voice'
import { useVoiceControls } from '@/features/voice-controls'
import { useVoiceSession } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { realtime } from '@/shared/api'
import { useMicLevel } from '@/shared/lib/audio'
import { spring } from '@/shared/lib/motion'
import { Button, Emblem, GlassPanel, Icon } from '@/shared/ui'
import { VoiceTile } from './VoiceTile'
import './VoiceStage.css'

/**
 * Голосовой канал: сцена трансляции экрана, плитки участников, вход и выход.
 * «Проверить микрофон» слушает настоящий голос: ваша плитка, кольцо и HUD реагируют на громкость,
 * а «говорит» уходит событием voice:speaking — как будет с LiveKit.
 */
export function VoiceStage({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: session } = useQuery(voiceQueries.current())
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: me } = useQuery(userQueries.me())
  const users = useUserMap()
  const { join, leave } = useVoiceSession()
  const micMuted = useVoiceControls((s) => s.micMuted)
  useSpeakingSync()

  const channel = channels.find((c) => c.id === channelId)
  const inRoom = session?.channelId === channelId
  const room = inRoom ? session : rooms.find((r) => r.channelId === channelId)
  const participants = (room?.participantIds ?? []).flatMap((id) => users.get(id) ?? [])
  const speakingIds = inRoom ? session.speakingIds : []
  const streamer = room?.streamerId ? users.get(room.streamerId) : undefined

  const myTile = useRef<HTMLLIElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const constraints = useMicConstraints()
  const mic = useMicLevel({
    constraints,
    onLevel: (level) => myTile.current?.style.setProperty('--level', level.toFixed(3)),
    onSpeaking: (speaking) =>
      me && realtime.emit('voice:speaking', { channelId, userId: me.id, speaking: speaking && !micMuted }),
  })

  // Вышли из канала — проверку микрофона выключаем; выключили микрофон — сразу «молчим»
  const { active: micActive, stop: stopMic } = mic
  useEffect(() => {
    if (!inRoom && micActive) stopMic()
  }, [inRoom, micActive, stopMic])
  useEffect(() => {
    if (micMuted && me) realtime.emit('voice:speaking', { channelId, userId: me.id, speaking: false })
  }, [micMuted, me, channelId])

  const toggleMic = () => (mic.active ? mic.stop() : mic.start())
  const expand = () => stageRef.current?.requestFullscreen?.()

  return (
    <GlassPanel as="main" variant="dense" className="voice">
      <header className="voice__head">
        <Icon name="volume" size={20} />
        <h1 className="voice__title">{channel?.name ?? 'Голосовой канал'}</h1>
        <span className="voice__meta">
          {participants.length} в канале{room?.activity ? ` · ${room.activity}` : ''}
        </span>
        <span className="voice__actions">
          {inRoom && (
            <Button
              size="sm"
              icon={mic.active ? 'micOff' : 'mic'}
              variant={mic.active ? 'ghost' : 'secondary'}
              onClick={toggleMic}
            >
              {mic.active ? 'Остановить проверку' : 'Проверить микрофон'}
            </Button>
          )}
          {inRoom ? (
            <Button size="sm" variant="danger" icon="leave" onClick={() => leave.mutate(guildId)}>
              Выйти
            </Button>
          ) : (
            <Button
              size="sm"
              variant="primary"
              icon="volume"
              loading={join.isPending}
              onClick={() => join.mutate({ guildId, channelId })}
            >
              Войти в канал
            </Button>
          )}
        </span>
      </header>
      {mic.error && <p className="voice__error">{mic.error}</p>}

      <div className="voice__body">
        <AnimatePresence initial={false}>
          {streamer && (
            <motion.div
              key="stage"
              ref={stageRef}
              className="voice__screen"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={spring.soft}
            >
              <span className="badge-live">LIVE</span>
              <span className="voice__screen-label">
                <b>{streamer.nickname}</b> показывает экран
              </span>
              <Button size="sm" variant="ghost" icon="expand" aria-label="На весь экран" onClick={expand} />
            </motion.div>
          )}
        </AnimatePresence>

        {participants.length === 0 ? (
          <div className="voice__empty">
            <Emblem size={110} className="empty-emblem" />
            <b>В канале никого</b>
            <p>Зайдите первым — остальные увидят, что вы здесь, и подтянутся.</p>
          </div>
        ) : (
          <ul className="voice__grid">
            <AnimatePresence initial={false} mode="popLayout">
              {participants.map((u) => (
                <VoiceTile
                  key={u.id}
                  ref={u.id === me?.id ? myTile : undefined}
                  user={u}
                  speaking={speakingIds.includes(u.id)}
                  muted={room?.mutedIds.includes(u.id) || (u.id === me?.id && inRoom && micMuted)}
                  deafened={room?.deafenedIds.includes(u.id) ?? false}
                  streaming={room?.streamerId === u.id}
                  isMe={u.id === me?.id}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </GlassPanel>
  )
}

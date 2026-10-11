import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { channelQueries } from '@/entities/channel'
import { userQueries, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { useVoiceControls, useVoiceSession } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { useVoiceRuntime, voiceEngine } from '@/shared/api'
import { spring } from '@/shared/lib/motion'
import { Button, Emblem, GlassPanel, Icon } from '@/shared/ui'
import { VoiceTile } from './VoiceTile'
import './VoiceStage.css'

/** Экран, который сейчас показывают в комнате (трек LiveKit), в <video>; свой — превью без звука */
function ScreenVideo({ userId }: { userId: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const el = ref.current
    return el && userId ? voiceEngine.attachScreen(el) : undefined
  }, [userId])
  return <video ref={ref} className="voice__video" autoPlay playsInline muted />
}

/**
 * Голосовой канал: сцена показа экрана, плитки участников, вход и выход.
 * Голос, громкость и экран — LiveKit (shared/api/voice); кто в канале и значки — сервис media.
 */
export function VoiceStage({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: session } = useQuery(voiceQueries.current())
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: me } = useQuery(userQueries.me())
  const users = useUserMap()
  const mic = useMicConstraints()
  const { join, leave } = useVoiceSession(mic)
  const micMuted = useVoiceControls((s) => s.micMuted)
  const speakingIds = useVoiceRuntime((s) => s.speakingIds)
  const screen = useVoiceRuntime((s) => s.screen)

  const channel = channels.find((c) => c.id === channelId)
  const inRoom = session?.channelId === channelId
  const room = inRoom ? session : rooms.find((r) => r.channelId === channelId)
  const participants = (room?.participantIds ?? []).flatMap((id) => users.get(id) ?? [])
  // В комнате экран берём из LiveKit (он и показывает видео); снаружи — только кто показывает, по данным media
  const streamerId = inRoom ? screen?.userId : room?.streamerId
  const streamer = streamerId ? users.get(streamerId) : undefined

  const stageRef = useRef<HTMLDivElement>(null)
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
          {inRoom ? (
            <Button size="sm" variant="danger" icon="leave" onClick={() => leave.mutate()}>
              Выйти
            </Button>
          ) : (
            <Button
              size="sm"
              variant="primary"
              icon="volume"
              loading={join.isPending}
              onClick={() => join.mutate({ channelId, channelName: channel?.name })}
            >
              Войти в канал
            </Button>
          )}
        </span>
      </header>

      <div className="voice__body">
        <AnimatePresence initial={false}>
          {streamer && (
            <motion.div
              key="stage"
              ref={stageRef}
              className="voice__screen"
              data-live={(inRoom && !!screen) || undefined}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={spring.soft}
            >
              {inRoom && screen && <ScreenVideo userId={screen.userId} />}
              <span className="badge-live">LIVE</span>
              <span className="voice__screen-label">
                {screen?.local ? (
                  <>
                    <b>Вы</b> показываете экран
                  </>
                ) : (
                  <>
                    <b>{streamer.nickname}</b> показывает экран
                    {inRoom ? '' : ' — войдите в канал, чтобы смотреть'}
                  </>
                )}
              </span>
              {inRoom && (
                <Button size="sm" variant="ghost" icon="expand" aria-label="На весь экран" onClick={expand} />
              )}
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
                  user={u}
                  speaking={inRoom && speakingIds.includes(u.id)}
                  muted={room?.mutedIds.includes(u.id) || (u.id === me?.id && inRoom && micMuted)}
                  deafened={room?.deafenedIds.includes(u.id) ?? false}
                  streaming={streamerId === u.id}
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

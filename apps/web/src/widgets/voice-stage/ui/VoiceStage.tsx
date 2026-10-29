import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, m as motion } from 'motion/react'
import { useRef, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { Nick, userQueries, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { useVoiceControls, useVoiceSession, VoiceVideo } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { useVoiceRuntime } from '@/shared/api'
import { useFullscreen } from '@/shared/lib'
import { spring } from '@/shared/lib/motion'
import { Button, Emblem, GlassPanel, Icon } from '@/shared/ui'
import { VoiceTile } from './VoiceTile'
import './VoiceStage.css'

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
  const videos = useVoiceRuntime((s) => s.videos)
  // Что на большой сцене: выбранное нажатием (экран или камера), иначе главный экран комнаты
  const [pinned, setPinned] = useState<string | null>(null)

  const channel = channels.find((c) => c.id === channelId)
  const inRoom = session?.channelId === channelId
  const room = inRoom ? session : rooms.find((r) => r.channelId === channelId)
  const participants = (room?.participantIds ?? []).flatMap((id) => users.get(id) ?? [])
  // В комнате экран берём из LiveKit (он и показывает видео); снаружи — только кто показывает, по данным media
  const streamerId = inRoom ? screen?.userId : room?.streamerId
  const streamer = streamerId ? users.get(streamerId) : undefined
  const feeds = inRoom ? videos : []
  const screens = feeds.filter((f) => f.source === 'screen')
  const staged =
    feeds.find((f) => f.key === pinned) ??
    (screen ? screens.find((f) => f.userId === screen.userId) : undefined)
  const stagedUser = staged ? users.get(staged.userId) : streamer

  const stageRef = useRef<HTMLDivElement>(null)
  const full = useFullscreen(stageRef)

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
          {(streamer || staged) && stagedUser && (
            <motion.div
              key="stage"
              ref={stageRef}
              className="voice__screen"
              data-live={!!staged || undefined}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={spring.soft}
            >
              {staged && <VoiceVideo feed={staged} className="voice__video" />}
              <span className="badge-live">LIVE</span>
              <span className="voice__screen-label">
                {staged?.local ? (
                  <>
                    <b>Вы</b> {staged.source === 'screen' ? 'показываете экран' : '— камера'}
                  </>
                ) : (
                  <>
                    <b>
                      <Nick user={stagedUser} />
                    </b>{' '}
                    {staged?.source === 'camera' ? '— камера' : 'показывает экран'}
                    {inRoom ? '' : ' — войдите в канал, чтобы смотреть'}
                  </>
                )}
              </span>
              {/* Показывают несколько экранов — выбираем, чей смотреть */}
              {screens.length > 1 && (
                <span className="voice__screen-pick">
                  {screens.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      aria-pressed={f.key === staged?.key}
                      aria-label={`Смотреть экран: ${f.local ? 'мой' : (users.get(f.userId)?.nickname ?? 'участник')}`}
                      onClick={() => setPinned(f.key)}
                    >
                      {f.local ? 'Мой' : (users.get(f.userId)?.nickname ?? 'Экран')}
                    </button>
                  ))}
                </span>
              )}
              {pinned && staged?.key === pinned && staged.source === 'camera' && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon="close"
                  aria-label="Убрать со сцены"
                  onClick={() => setPinned(null)}
                />
              )}
              {inRoom && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={full.active ? 'collapse' : 'expand'}
                  aria-label={full.active ? 'Свернуть' : 'На весь экран'}
                  onClick={full.toggle}
                />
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
                  camera={feeds.find((f) => f.userId === u.id && f.source === 'camera')}
                  onCameraClick={(key) => setPinned((p) => (p === key ? null : key))}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </GlassPanel>
  )
}

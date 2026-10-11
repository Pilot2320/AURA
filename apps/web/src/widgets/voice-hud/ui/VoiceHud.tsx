import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Avatar, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { useVoiceSession, VoiceControls } from '@/features/voice-session'
import { useMicConstraints } from '@/features/voice-settings'
import { useVoiceRuntime, voiceEngine } from '@/shared/api'
import { spring } from '@/shared/lib/motion'
import { Button, GlassPanel } from '@/shared/ui'
import './VoiceHud.css'

/** HUD голосового канала: выезжает снизу при входе, уезжает при выходе */
export function VoiceHud() {
  const { data: session } = useQuery(voiceQueries.current())
  return (
    <AnimatePresence>
      {session && (
        <motion.div
          key={session.channelId}
          className="hud-slot"
          initial={{ y: 90, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 90, opacity: 0 }}
          transition={spring.soft}
        >
          <HudPanel />
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function HudPanel() {
  const { data: session } = useQuery(voiceQueries.current())
  const users = useUserMap()
  const mic = useMicConstraints()
  const { leave } = useVoiceSession(mic)
  // Кто говорит и пинг — из LiveKit: сервер голос не слышит
  const speakingIds = useVoiceRuntime((s) => s.speakingIds)
  const pingMs = useVoiceRuntime((s) => s.pingMs)
  const status = useVoiceRuntime((s) => s.status)
  const audioBlocked = useVoiceRuntime((s) => s.audioBlocked)
  if (!session) return null
  const speaker = users.get(speakingIds[0] ?? '')
  return (
    <GlassPanel as="section" corners className="hud" aria-label="Голосовой канал">
      <div className="hud__lobby">
        <Link
          to="/g/$guildId/v/$channelId"
          params={{ guildId: session.guildId, channelId: session.channelId }}
          className="caps hud__room"
        >
          {session.channelName}
        </Link>
        {/* idle при живой сессии — движок ещё не начал подключение (запрос токена) */}
        <span className="hud__ping" data-status={status === 'idle' ? 'connecting' : status}>
          {status === 'connecting' || status === 'idle'
            ? 'подключаемся…'
            : status === 'reconnecting'
              ? 'переподключаемся…'
              : pingMs > 0
                ? `пинг ${pingMs} мс`
                : 'в канале'}
        </span>
      </div>
      <span className="hud__sep" />
      <div className="hud__people">
        {session.participantIds.map((id) => {
          const u = users.get(id)
          return u ? (
            <Avatar key={id} user={u} size={34} ring={speakingIds.includes(id) ? 'speaking' : undefined} />
          ) : null
        })}
      </div>
      {/* Эквалайзер — только когда кто-то реально говорит (LiveKit) */}
      {speaker && (
        <span className="eq" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <div className="hud__now">
        <b>{speaker ? `${speaker.nickname} говорит` : `${session.participantIds.length} в лобби`}</b>
        {session.activity && <small>{session.activity}</small>}
      </div>
      {/* Браузер не дал включить звук без нажатия (автозапуск) — одна кнопка, и всех слышно */}
      {audioBlocked && (
        <Button size="sm" variant="primary" icon="volume" onClick={() => void voiceEngine.unlockAudio()}>
          Включить звук
        </Button>
      )}
      <VoiceControls mic={mic} onLeave={() => leave.mutate()} />
    </GlassPanel>
  )
}

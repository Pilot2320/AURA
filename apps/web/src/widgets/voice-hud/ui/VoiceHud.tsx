import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { dmQueries } from '@/entities/dm'
import { Avatar, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { usePushToTalk, useVoiceSession, VoiceControls } from '@/features/voice-session'
import { keyLabel, useMicConstraints, useVoicePrefs } from '@/features/voice-settings'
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
  const ptt = useVoicePrefs((s) => (s.mode === 'ptt' ? s.pttKey : undefined))
  const cameraId = useVoicePrefs((s) => s.cameraId)
  const setPrefs = useVoicePrefs((s) => s.set)
  const talking = usePushToTalk({ enabled: !!ptt, code: ptt ?? '', mic })
  // Кто говорит и пинг — из LiveKit: сервер голос не слышит
  const speakingIds = useVoiceRuntime((s) => s.speakingIds)
  const pingMs = useVoiceRuntime((s) => s.pingMs)
  const status = useVoiceRuntime((s) => s.status)
  const audioBlocked = useVoiceRuntime((s) => s.audioBlocked)
  const roomIds = useVoiceRuntime((s) => s.participantIds)
  const { data: dms = [] } = useQuery(dmQueries.all())
  if (!session) return null
  // Звонок в личке: клана нет, состав — из комнаты LiveKit (сервер рассылает voice:changed только кланам)
  const dm = session.guildId ? undefined : dms.find((d) => d.id === session.channelId)
  const participantIds = dm && roomIds.length > 0 ? roomIds : session.participantIds
  const speaker = users.get(speakingIds[0] ?? '')
  return (
    <GlassPanel as="section" className="hud" aria-label="Голосовой канал">
      <div className="hud__lobby">
        {session.guildId ? (
          <Link
            to="/g/$guildId/v/$channelId"
            params={{ guildId: session.guildId, channelId: session.channelId }}
            className="caps hud__room"
          >
            {session.channelName}
          </Link>
        ) : (
          <Link to="/home/dm/$userId" params={{ userId: dm?.userId ?? '' }} className="caps hud__room">
            Звонок · {session.channelName}
          </Link>
        )}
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
        {participantIds.map((id) => {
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
        <b>
          {speaker
            ? `${speaker.nickname} говорит`
            : dm && participantIds.length < 2
              ? 'ждём собеседника…'
              : `${participantIds.length} ${dm ? 'в звонке' : 'в лобби'}`}
        </b>
        {ptt ? (
          <small className="hud__ptt" data-on={talking || undefined}>
            {talking ? 'Микрофон активен' : `${keyLabel(ptt)} — удерживать для разговора`}
          </small>
        ) : (
          session.activity && <small>{session.activity}</small>
        )}
      </div>
      {/* Браузер не дал включить звук без нажатия (автозапуск) — одна кнопка, и всех слышно */}
      {audioBlocked && (
        <Button
          size="sm"
          variant="primary"
          icon="volume"
          className="hud-btn"
          aria-label="Включить звук"
          onClick={() => void voiceEngine.unlockAudio()}
        >
          Включить звук
        </Button>
      )}
      <VoiceControls
        mic={mic}
        cameraId={cameraId}
        onCameraPick={(id) => setPrefs({ cameraId: id })}
        onLeave={() => leave.mutate()}
      />
    </GlassPanel>
  )
}

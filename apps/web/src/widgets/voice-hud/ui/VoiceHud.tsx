import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Avatar, useUserMap } from '@/entities/user'
import { useSpeakingSync, voiceQueries } from '@/entities/voice'
import { VoiceControls } from '@/features/voice-controls'
import { useVoiceSession } from '@/features/voice-session'
import { spring } from '@/shared/lib/motion'
import { GlassPanel } from '@/shared/ui'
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
  const { leave } = useVoiceSession()
  useSpeakingSync()
  if (!session) return null
  const speaker = users.get(session.speakingIds[0] ?? '')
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
        <span className="hud__ping">пинг {session.pingMs} мс</span>
      </div>
      <span className="hud__sep" />
      <div className="hud__people">
        {session.participantIds.map((id) => {
          const u = users.get(id)
          return u ? (
            <Avatar
              key={id}
              user={u}
              size={34}
              ring={session.speakingIds.includes(id) ? 'speaking' : undefined}
            />
          ) : null
        })}
      </div>
      {/* Эквалайзер — только когда кто-то реально говорит (событие voice:speaking) */}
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
      <VoiceControls onLeave={() => leave.mutate(session.guildId)} />
    </GlassPanel>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Avatar, useUserMap } from '@/entities/user'
import { useSpeakingSync, voiceQueries } from '@/entities/voice'
import { VoiceControls } from '@/features/voice-controls'
import { GlassPanel } from '@/shared/ui'
import './VoiceHud.css'

export function VoiceHud() {
  const { data: session } = useQuery(voiceQueries.current())
  const users = useUserMap()
  useSpeakingSync()
  if (!session) return null
  const speaker = users.get(session.speakingIds[0] ?? '')
  return (
    <GlassPanel as="section" corners className="hud" aria-label="Голосовое лобби">
      <div className="hud__lobby">
        <span className="caps">{session.channelName}</span>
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
      <VoiceControls />
    </GlassPanel>
  )
}

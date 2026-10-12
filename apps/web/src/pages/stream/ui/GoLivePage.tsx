import { useNavigate, useParams } from '@tanstack/react-router'
import { GoLiveForm } from '@/features/stream-broadcast'
import { useMicConstraints, useVoicePrefs } from '@/features/voice-settings'
import { GlassPanel } from '@/shared/ui'
import './StreamPage.css'

/** Выйти в эфир от имени клана: форма, после старта — сразу страница эфира */
export function GoLivePage() {
  const { guildId } = useParams({ from: '/_app/g/$guildId/s/new' })
  const navigate = useNavigate()
  const mic = useMicConstraints()
  const cameraId = useVoicePrefs((s) => s.cameraId)
  const setPrefs = useVoicePrefs((s) => s.set)
  return (
    <GlassPanel as="main" variant="dense" className="stream-golive">
      <h1>Выйти в эфир</h1>
      <p>Покажите экран или камеру всему клану. Можно одновременно сидеть в голосовом канале.</p>
      <GoLiveForm
        guildId={guildId}
        mic={mic}
        cameraId={cameraId}
        onCameraChange={(id) => setPrefs({ cameraId: id })}
        onStarted={(stream) =>
          void navigate({ to: '/g/$guildId/s/$streamId', params: { guildId, streamId: stream.id } })
        }
      />
    </GlassPanel>
  )
}

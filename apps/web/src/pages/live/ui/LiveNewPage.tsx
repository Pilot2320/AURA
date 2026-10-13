import { useNavigate, useSearch } from '@tanstack/react-router'
import { GoLiveForm } from '@/features/stream-broadcast'
import { useMicConstraints, useVoicePrefs } from '@/features/voice-settings'
import { GlassPanel } from '@/shared/ui'
import './LiveChannelPage.css'

/** Начать эфир на своём канале; ?guild=<id> — открыли из клана, он выбран заранее. После старта — страница эфира */
export function LiveNewPage() {
  const { guild } = useSearch({ from: '/_app/live/new' })
  const navigate = useNavigate()
  const mic = useMicConstraints()
  const cameraId = useVoicePrefs((s) => s.cameraId)
  const setPrefs = useVoicePrefs((s) => s.set)
  return (
    <GlassPanel as="main" variant="dense" className="lnew">
      <h1>Начать эфир</h1>
      <p>
        Эфир идёт на вашем канале: его увидят все в разделе «Эфиры», а те, кто вас отслеживает, — у себя
        слева. Можно одновременно сидеть в голосовом канале.
      </p>
      <GoLiveForm
        defaultGuildId={guild}
        mic={mic}
        cameraId={cameraId}
        onCameraChange={(id) => setPrefs({ cameraId: id })}
        onStarted={(stream) => void navigate({ to: '/live/$streamId', params: { streamId: stream.id } })}
      />
    </GlassPanel>
  )
}

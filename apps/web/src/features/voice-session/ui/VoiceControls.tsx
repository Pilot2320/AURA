import { type MicOptions, useVoiceRuntime } from '@/shared/api'
import { Button } from '@/shared/ui'
import { toggleDeafen, toggleMic } from '../model/voiceCall'
import { useVoiceControls } from '../model/voiceControlsStore'
import { CameraButton } from './CameraButton'
import { ScreenShareButton } from './ScreenShareButton'

/**
 * Кнопки голоса в HUD: микрофон, звук, камера, экран, выход. Нажатые микрофон и звук — выключены,
 * нажатые камера и экран — включены. Камеру из настроек звука передаёт виджет (настройки — соседняя фича)
 */
export function VoiceControls({
  mic,
  cameraId,
  onCameraPick,
  onLeave,
}: {
  mic: MicOptions
  cameraId: string
  /** Выбрали камеру в меню кнопки — виджет сохраняет её в настройках */
  onCameraPick: (deviceId: string) => void
  onLeave?: () => void
}) {
  const { micMuted, deafened } = useVoiceControls()
  const connected = useVoiceRuntime((s) => s.status === 'connected' || s.status === 'reconnecting')
  return (
    <div className="voice-controls">
      <Button
        size="sm"
        icon={micMuted ? 'micOff' : 'mic'}
        className="hud-btn"
        aria-label={micMuted ? 'Включить микрофон' : 'Выключить микрофон'}
        aria-pressed={micMuted}
        onClick={() => void toggleMic(mic)}
      >
        Микрофон
      </Button>
      <Button
        size="sm"
        icon={deafened ? 'headphonesOff' : 'headphones'}
        className="hud-btn"
        aria-label={deafened ? 'Включить звук' : 'Выключить звук'}
        aria-pressed={deafened}
        onClick={toggleDeafen}
      >
        Звук
      </Button>
      <CameraButton disabled={!connected} cameraId={cameraId} onPick={onCameraPick} />
      <ScreenShareButton disabled={!connected} />
      <Button
        variant="danger"
        size="sm"
        icon="leave"
        className="hud-btn"
        aria-label="Выйти"
        onClick={onLeave}
      >
        Выйти
      </Button>
    </div>
  )
}

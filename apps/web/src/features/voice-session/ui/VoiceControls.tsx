import { type MicOptions, useVoiceRuntime } from '@/shared/api'
import { Button } from '@/shared/ui'
import { toggleCamera, toggleDeafen, toggleMic } from '../model/voiceCall'
import { useVoiceControls } from '../model/voiceControlsStore'
import { ScreenShareButton } from './ScreenShareButton'

/**
 * Кнопки голоса в HUD: микрофон, звук, камера, экран, выход. Нажатые микрофон и звук — выключены,
 * нажатые камера и экран — включены. Камеру из настроек звука передаёт виджет (настройки — соседняя фича)
 */
export function VoiceControls({
  mic,
  cameraId,
  camera = true,
  onLeave,
}: {
  mic: MicOptions
  cameraId: string
  /** Камера есть только в звонке в личке; в голосовых каналах клана — только показ экрана */
  camera?: boolean
  onLeave?: () => void
}) {
  const { micMuted, deafened, cameraOn } = useVoiceControls()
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
      {camera && (
        <Button
          size="sm"
          icon={cameraOn ? 'camera' : 'cameraOff'}
          className="hud-btn"
          aria-label={cameraOn ? 'Выключить камеру' : 'Включить камеру'}
          aria-pressed={cameraOn}
          data-active
          disabled={!connected}
          onClick={() => void toggleCamera(cameraId)}
        >
          Камера
        </Button>
      )}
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

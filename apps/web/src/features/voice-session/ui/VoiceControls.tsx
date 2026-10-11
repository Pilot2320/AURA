import { type MicOptions, useVoiceRuntime } from '@/shared/api'
import { canShareScreen } from '@/shared/lib'
import { Button } from '@/shared/ui'
import { toggleDeafen, toggleMic, toggleScreen } from '../model/voiceCall'
import { useVoiceControls } from '../model/voiceControlsStore'

/** Кнопки голоса в HUD: микрофон, звук, экран, выход. Нажатая кнопка — выключено (или экран показывается) */
export function VoiceControls({ mic, onLeave }: { mic: MicOptions; onLeave?: () => void }) {
  const { micMuted, deafened, sharingScreen } = useVoiceControls()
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
      <Button
        size="sm"
        icon="screen"
        className="hud-btn"
        aria-label={sharingScreen ? 'Остановить показ экрана' : 'Показать экран'}
        aria-pressed={sharingScreen}
        disabled={!connected || !canShareScreen()}
        title={canShareScreen() ? undefined : 'Этот браузер не умеет показывать экран'}
        onClick={() => void toggleScreen()}
      >
        Экран
      </Button>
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

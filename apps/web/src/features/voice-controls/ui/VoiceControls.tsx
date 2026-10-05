import { Button, type IconName } from '@/shared/ui'
import { useVoiceControls } from '../model/voiceControlsStore'

const controls: Array<{ key: 'micMuted' | 'deafened' | 'sharingScreen'; label: string; icon: IconName }> = [
  { key: 'micMuted', label: 'Микрофон', icon: 'mic' },
  { key: 'deafened', label: 'Звук', icon: 'headphones' },
  { key: 'sharingScreen', label: 'Экран', icon: 'screen' },
]

export function VoiceControls({ onLeave }: { onLeave?: () => void }) {
  const state = useVoiceControls()
  return (
    <div className="voice-controls">
      {controls.map((c) => (
        <Button
          key={c.key}
          size="sm"
          icon={c.icon}
          className="hud-btn"
          aria-label={c.label}
          aria-pressed={state[c.key]}
          onClick={() => state.toggle(c.key)}
        >
          {c.label}
        </Button>
      ))}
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

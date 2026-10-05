import { Icon, type IconName } from '@/shared/ui'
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
        <button
          key={c.key}
          type="button"
          className="hud-btn surface-soft"
          aria-label={c.label}
          aria-pressed={state[c.key]}
          onClick={() => state.toggle(c.key)}
        >
          <Icon name={c.icon} />
          <span>{c.label}</span>
        </button>
      ))}
      <button type="button" className="hud-btn hud-btn--leave" aria-label="Выйти" onClick={onLeave}>
        <Icon name="leave" />
        <span>Выйти</span>
      </button>
    </div>
  )
}

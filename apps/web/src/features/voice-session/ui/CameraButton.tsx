import { useEffect, useRef, useState } from 'react'
import { useMediaDevices } from '@/shared/lib'
import { Button, Icon } from '@/shared/ui'
import { toggleCamera } from '../model/voiceCall'
import { useVoiceControls } from '../model/voiceControlsStore'
import './ScreenShareButton.css'

/**
 * «Камера» в HUD. Включена — нажатие выключает. Выключена: камер несколько — меню «Какую включить» (прошлый
 * выбор подсвечен), одна — включается сразу. Выбор сохраняет виджет в настройках (onPick), они же переключают
 * камеру на лету, если её сменили в «Звук и видео»
 */
export function CameraButton({
  disabled,
  cameraId,
  onPick,
}: {
  disabled: boolean
  cameraId: string
  onPick: (deviceId: string) => void
}) {
  const cameraOn = useVoiceControls((s) => s.cameraOn)
  const cameras = useMediaDevices('videoinput')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  // Сохранённая камера могла пропасть (отключили) — тогда системная
  const current = cameras.some((c) => c.deviceId === cameraId) ? cameraId : ''

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('click', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('click', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  const start = (deviceId: string) => {
    setOpen(false)
    onPick(deviceId)
    void toggleCamera(deviceId)
  }

  const choose = cameras.length > 1 && !cameraOn

  return (
    <div className="menu-anchor" ref={ref}>
      <Button
        size="sm"
        icon={cameraOn ? 'camera' : 'cameraOff'}
        className="hud-btn"
        aria-label={cameraOn ? 'Выключить камеру' : 'Включить камеру'}
        aria-pressed={cameraOn}
        aria-haspopup={choose ? 'menu' : undefined}
        aria-expanded={choose ? open : undefined}
        data-active
        disabled={disabled}
        onClick={() => (choose ? setOpen((v) => !v) : void toggleCamera(current))}
      >
        Камера
      </Button>
      {open && (
        <div className="screen-menu" role="menu" aria-label="Какую камеру включить">
          <span className="caps screen-menu__title">Какую камеру включить</span>
          {cameras.map((c, i) => (
            <button
              key={c.deviceId}
              type="button"
              role="menuitem"
              className="screen-menu__item"
              data-last={c.deviceId === current || undefined}
              onClick={() => start(c.deviceId)}
            >
              <Icon name="camera" size={18} />
              <span>
                <b>{c.label || `Камера ${i + 1}`}</b>
                {c.deviceId === current && <small>Выбрана в прошлый раз</small>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

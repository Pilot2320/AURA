import { useEffect, useId, useRef, useState } from 'react'
import type { ScreenShareOptions } from '@/shared/api'
import { canShareScreen } from '@/shared/lib'
import { Button, Icon, type IconName, Segmented, Switch } from '@/shared/ui'
import { toggleScreen } from '../model/voiceCall'
import { useScreenPrefs, useVoiceControls } from '../model/voiceControlsStore'
import './ScreenShareButton.css'

const surfaces: ReadonlyArray<{
  value: ScreenShareOptions['surface']
  label: string
  hint: string
  icon: IconName
}> = [
  { value: 'monitor', label: 'Весь экран', hint: 'Всё содержимое экрана', icon: 'screen' },
  { value: 'window', label: 'Окно', hint: 'Игра или программа', icon: 'expand' },
  { value: 'browser', label: 'Вкладка', hint: 'Страница браузера со звуком', icon: 'link' },
]

const qualities = [
  { value: 'motion', label: 'Плавно' },
  { value: 'detail', label: 'Чётко' },
] as const

/**
 * «Экран» в HUD: показ идёт — нажатие останавливает его; нет — открывается выбор: что показать (браузер
 * предложит это первым в своём окне), плавно для игр или чётко для текста, со звуком или без. Выбор запоминается
 */
export function ScreenShareButton({ disabled }: { disabled: boolean }) {
  const sharing = useVoiceControls((s) => s.sharingScreen)
  const prefs = useScreenPrefs()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const supported = canShareScreen()
  const audioLabel = useId()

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

  const start = (surface: ScreenShareOptions['surface']) => {
    prefs.set({ surface })
    setOpen(false)
    void toggleScreen({ surface, quality: prefs.quality, audio: prefs.audio })
  }

  return (
    <div className="menu-anchor" ref={ref}>
      <Button
        size="sm"
        icon="screen"
        className="hud-btn"
        aria-label={sharing ? 'Остановить показ экрана' : 'Показать экран'}
        aria-pressed={sharing}
        data-active
        aria-haspopup={sharing ? undefined : 'menu'}
        aria-expanded={sharing ? undefined : open}
        disabled={disabled || !supported}
        title={supported ? undefined : 'Этот браузер не умеет показывать экран'}
        onClick={() => (sharing ? void toggleScreen() : setOpen((v) => !v))}
      >
        Экран
      </Button>
      {open && (
        <div className="screen-menu" role="menu" aria-label="Показать экран">
          <span className="caps screen-menu__title">Что показать</span>
          {surfaces.map((s) => (
            <button
              key={s.value}
              type="button"
              role="menuitem"
              className="screen-menu__item"
              data-last={prefs.surface === s.value || undefined}
              onClick={() => start(s.value)}
            >
              <Icon name={s.icon} size={18} />
              <span>
                <b>{s.label}</b>
                <small>{s.hint}</small>
              </span>
            </button>
          ))}
          <hr className="screen-menu__sep" />
          <div className="screen-menu__row">
            <span>Картинка</span>
            <Segmented
              label="Качество показа"
              options={qualities}
              value={prefs.quality}
              onChange={(quality) => prefs.set({ quality })}
            />
          </div>
          <p className="screen-menu__note">
            {prefs.quality === 'motion'
              ? 'Для игр и видео — 30 кадров в секунду'
              : 'Для текста и кода — без мыла'}
          </p>
          <div className="screen-menu__row">
            <span id={audioLabel}>Звук компьютера</span>
            <Switch
              checked={prefs.audio}
              onChange={(audio) => prefs.set({ audio })}
              labelledBy={audioLabel}
            />
          </div>
        </div>
      )}
    </div>
  )
}

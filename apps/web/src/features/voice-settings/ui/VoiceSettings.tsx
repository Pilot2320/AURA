import { useCallback, useEffect, useRef, useState } from 'react'
import { canPickOutput, playSound, useMicLevel } from '@/shared/lib/audio'
import { mirrorLocalCamera } from '@/shared/lib/cameraPreview'
import { Button, Segmented, Select, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import { keyLabel, useMicConstraints, useVoicePrefs, type VoiceMode } from '../model/voicePrefsStore'
import './VoiceSettings.css'

const modes: ReadonlyArray<{ value: VoiceMode; label: string }> = [
  { value: 'voice', label: 'По голосу' },
  { value: 'ptt', label: 'По клавише' },
]

/** Клавиша рации: «Сменить» → следующее нажатие становится клавишей, Esc — передумали */
function PttKey() {
  const pttKey = useVoicePrefs((s) => s.pttKey)
  const set = useVoicePrefs((s) => s.set)
  const [listening, setListening] = useState(false)
  useEffect(() => {
    if (!listening) return
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()
      if (e.code !== 'Escape') set({ pttKey: e.code })
      setListening(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [listening, set])
  return (
    <span className="voice-set__key">
      <kbd>{listening ? 'Ожидание клавиши…' : keyLabel(pttKey)}</kbd>
      <Button size="sm" variant="ghost" onClick={() => setListening((v) => !v)}>
        {listening ? 'Отмена' : 'Сменить'}
      </Button>
    </span>
  )
}

const stopAll = (s: MediaStream) => {
  for (const t of s.getTracks()) t.stop()
}

/** Проверка камеры: живая картинка выбранной камеры прямо в настройках; закрыли раздел — камера гаснет */
function CameraPreview({ deviceId }: { deviceId: string }) {
  const video = useRef<HTMLVideoElement>(null)
  const [on, setOn] = useState(false)
  const [mirrored, setMirrored] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (!on) return
    let stream: MediaStream | undefined
    let alive = true
    setError('')
    navigator.mediaDevices
      ?.getUserMedia({ video: deviceId ? { deviceId: { exact: deviceId } } : true })
      .then((s) => {
        stream = s
        if (!alive) return stopAll(s)
        const track = s.getVideoTracks()[0]
        setMirrored(!!track && mirrorLocalCamera(track))
        if (video.current) video.current.srcObject = s
      })
      .catch((err: unknown) => {
        const name = err instanceof DOMException ? err.name : ''
        setError(
          name === 'NotReadableError'
            ? 'Камера занята другой программой.'
            : name === 'NotFoundError' || name === 'OverconstrainedError'
              ? 'Камера не найдена. Доступен выбор другого устройства.'
              : 'Для камеры нужен доступ в настройках сайта.',
        )
        setOn(false)
      })
    return () => {
      alive = false
      if (stream) stopAll(stream)
    }
  }, [on, deviceId])
  return (
    <div className="voice-set__cam">
      {on && (
        <video
          ref={video}
          className="voice-set__cam-video"
          data-mirrored={mirrored || undefined}
          autoPlay
          playsInline
          muted
        />
      )}
      {error && <p className="voice-set__cam-error">{error}</p>}
      <Button
        size="sm"
        variant={on ? 'danger' : 'primary'}
        icon={on ? 'cameraOff' : 'camera'}
        onClick={() => setOn((v) => !v)}
      >
        {on ? 'Стоп' : 'Проверить камеру'}
      </Button>
    </div>
  )
}

/** Микрофоны и динамики. Названия браузер отдаёт только после разрешения на микрофон. */
function useDevices() {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  const refresh = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return
    setDevices(await navigator.mediaDevices.enumerateDevices())
  }, [])
  useEffect(() => {
    void refresh()
    navigator.mediaDevices?.addEventListener('devicechange', refresh)
    return () => navigator.mediaDevices?.removeEventListener('devicechange', refresh)
  }, [refresh])
  return { devices, refresh }
}

/** Раздел «Звук и видео»: устройства, камера с превью, проверка микрофона вживую, обработка звука */
export function VoiceSettings() {
  const prefs = useVoicePrefs()
  const constraints = useMicConstraints()
  const { devices, refresh } = useDevices()
  const meter = useRef<HTMLDivElement>(null)
  const mic = useMicLevel({
    constraints,
    onLevel: (level) => meter.current?.style.setProperty('--level', level.toFixed(3)),
  })

  // Без разрешения на микрофон браузер отдаёт устройства с пустым id — такие совпадали бы с «Как в системе»
  const usable = (d: MediaDeviceInfo) => d.deviceId !== '' && d.deviceId !== 'default'
  const inputs = devices.filter((d) => d.kind === 'audioinput' && usable(d))
  const outputs = devices.filter((d) => d.kind === 'audiooutput' && usable(d))
  const cameras = devices.filter((d) => d.kind === 'videoinput' && usable(d))
  const named = devices.some((d) => d.label)

  // Сменили микрофон или обработку во время проверки — перезапускаем с новыми настройками
  const { active, start, stop } = mic
  const key = JSON.stringify(constraints)
  const lastKey = useRef(key)
  useEffect(() => {
    if (lastKey.current === key) return
    lastKey.current = key
    if (active) {
      stop()
      void start()
    }
  }, [key, active, start, stop])

  const toggleTest = async () => {
    if (active) return stop()
    await start()
    void refresh()
  }

  return (
    <>
      <SettingsGroup
        title="Устройства"
        description={
          named ? undefined : 'Названия устройств доступны после проверки микрофона и разрешения доступа.'
        }
      >
        <SettingsRow label="Микрофон" stack>
          {(labelId) => (
            <Select
              aria-labelledby={labelId}
              value={prefs.inputId}
              onChange={(inputId) => prefs.set({ inputId })}
              options={[
                { value: '', label: 'Как в системе' },
                ...inputs.map((d, i) => ({ value: d.deviceId, label: d.label || `Микрофон ${i + 1}` })),
              ]}
            />
          )}
        </SettingsRow>
        <SettingsRow
          label="Динамики или наушники"
          description={
            canPickOutput() ? undefined : 'Этот браузер выводит звук только в системное устройство.'
          }
          stack
        >
          {(labelId) => (
            <div className="voice-set__out">
              <Select
                aria-labelledby={labelId}
                value={prefs.outputId}
                disabled={!canPickOutput()}
                onChange={(outputId) => prefs.set({ outputId })}
                options={[
                  { value: '', label: 'Как в системе' },
                  ...outputs.map((d, i) => ({ value: d.deviceId, label: d.label || `Устройство ${i + 1}` })),
                ]}
              />
              <Button
                size="sm"
                icon="volume"
                onClick={() => void playSound('dm', { sinkId: prefs.outputId, diagnostic: true })}
              >
                Проверить
              </Button>
            </div>
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Камера"
        description="Для звонков в личке, голосовых каналов клана и эфира. Сменить камеру можно и во время звонка — она переключится сразу."
      >
        <SettingsRow label="Камера" stack>
          {(labelId) => (
            <Select
              aria-labelledby={labelId}
              value={cameras.some((c) => c.deviceId === prefs.cameraId) ? prefs.cameraId : ''}
              onChange={(cameraId) => prefs.set({ cameraId })}
              options={[
                { value: '', label: 'Как в системе' },
                ...cameras.map((d, i) => ({ value: d.deviceId, label: d.label || `Камера ${i + 1}` })),
              ]}
            />
          )}
        </SettingsRow>
        <SettingsRow label="Предпросмотр камеры" stack>
          <CameraPreview
            deviceId={cameras.some((c) => c.deviceId === prefs.cameraId) ? prefs.cameraId : ''}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Проверка микрофона"
        description="Индикатор показывает уровень микрофона. Проверка выполняется на этом устройстве."
      >
        <SettingsRow label={active ? 'Слушаем микрофон…' : 'Микрофон выключен'} description={mic.error} stack>
          <div className="voice-set__test">
            <div
              ref={meter}
              className="voice-set__meter"
              data-active={active || undefined}
              aria-hidden="true"
            >
              <i />
            </div>
            <Button
              size="sm"
              variant={active ? 'danger' : 'primary'}
              icon={active ? 'micOff' : 'mic'}
              onClick={toggleTest}
            >
              {active ? 'Стоп' : 'Проверить'}
            </Button>
          </div>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Обработка звука">
        <SettingsRow label="Шумоподавление" description="Убирает гул вентиляторов и щелчки клавиатуры.">
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={prefs.noiseSuppression}
              onChange={(v) => prefs.set({ noiseSuppression: v })}
            />
          )}
        </SettingsRow>
        <SettingsRow label="Эхоподавление" description="Уменьшает эхо при использовании динамиков.">
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={prefs.echoCancellation}
              onChange={(v) => prefs.set({ echoCancellation: v })}
            />
          )}
        </SettingsRow>
        <SettingsRow label="Автогромкость" description="Выравнивает громкость тихой и громкой речи.">
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={prefs.autoGain}
              onChange={(v) => prefs.set({ autoGain: v })}
            />
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Голосовое лобби">
        <SettingsRow
          label="Когда включать микрофон"
          description="В режиме «По клавише» микрофон работает при удержании клавиши. Во время ввода в чате клавиша разговора отключена."
          stack
        >
          <Segmented
            label="Режим микрофона"
            options={modes}
            value={prefs.mode}
            onChange={(mode) => prefs.set({ mode })}
          />
        </SettingsRow>
        {prefs.mode === 'ptt' && (
          <SettingsRow
            label="Клавиша рации"
            description="Любая клавиша — по месту на клавиатуре, раскладка не важна."
          >
            <PttKey />
          </SettingsRow>
        )}
      </SettingsGroup>
    </>
  )
}

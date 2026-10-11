import { useCallback, useEffect, useRef, useState } from 'react'
import { canPickOutput, playSound, useMicLevel } from '@/shared/lib/audio'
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
      <kbd>{listening ? 'Нажмите клавишу…' : keyLabel(pttKey)}</kbd>
      <Button size="sm" variant="ghost" onClick={() => setListening((v) => !v)}>
        {listening ? 'Отмена' : 'Сменить'}
      </Button>
    </span>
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

/** Раздел «Звук и голос»: устройства, проверка микрофона вживую, обработка звука */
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
          named
            ? undefined
            : 'Запустите проверку микрофона — браузер спросит разрешение и покажет названия устройств.'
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
                onClick={() => void playSound('dm', { sinkId: prefs.outputId })}
              >
                Проверить
              </Button>
            </div>
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Проверка микрофона"
        description="Скажите что-нибудь: полоса показывает, как вас слышно. Звук никуда не отправляется."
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
        <SettingsRow label="Эхоподавление" description="Нужно, если играете без наушников.">
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={prefs.echoCancellation}
              onChange={(v) => prefs.set({ echoCancellation: v })}
            />
          )}
        </SettingsRow>
        <SettingsRow
          label="Автогромкость"
          description="Выравнивает громкость, если вы то шепчете, то кричите."
        >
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
          description="«По клавише» — как рация: слышно, только пока клавиша зажата. Пока печатаете в чате, она не срабатывает."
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

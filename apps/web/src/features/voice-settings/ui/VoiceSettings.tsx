import { useCallback, useEffect, useRef, useState } from 'react'
import { canPickOutput, playChime, useMicLevel } from '@/shared/lib/audio'
import { Button, Segmented, Select, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import { useMicConstraints, useVoicePrefs, type VoiceMode } from '../model/voicePrefsStore'
import './VoiceSettings.css'

const modes: ReadonlyArray<{ value: VoiceMode; label: string }> = [
  { value: 'voice', label: 'По голосу' },
  { value: 'ptt', label: 'По клавише' },
]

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

  const inputs = devices.filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default')
  const outputs = devices.filter((d) => d.kind === 'audiooutput' && d.deviceId !== 'default')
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
              onChange={(e) => prefs.set({ inputId: e.target.value })}
            >
              <option value="">Как в системе</option>
              {inputs.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Микрофон ${i + 1}`}
                </option>
              ))}
            </Select>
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
                onChange={(e) => prefs.set({ outputId: e.target.value })}
              >
                <option value="">Как в системе</option>
                {outputs.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || `Устройство ${i + 1}`}
                  </option>
                ))}
              </Select>
              <Button size="sm" icon="volume" onClick={() => void playChime({ sinkId: prefs.outputId })}>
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
          description="Заработает вместе с голосовыми лобби."
          soon="голос (LiveKit): POST /voice/join"
          stack
        >
          <fieldset className="voice-set__mode" disabled>
            <Segmented
              label="Режим микрофона"
              options={modes}
              value={prefs.mode}
              onChange={(mode) => prefs.set({ mode })}
            />
          </fieldset>
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

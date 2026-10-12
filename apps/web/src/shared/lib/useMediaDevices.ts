import { useEffect, useState } from 'react'

/**
 * Устройства нужного вида (камеры, микрофоны, динамики), обновляются при подключении и отключении.
 * Названия браузер отдаёт только после разрешения на доступ — до этого «Камера 1», «Камера 2».
 */
export function useMediaDevices(kind: MediaDeviceKind) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])
  useEffect(() => {
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined
    if (!md?.enumerateDevices) return
    let alive = true
    const load = () =>
      md
        .enumerateDevices()
        .then(
          (list) =>
            alive &&
            setDevices(list.filter((d) => d.kind === kind && d.deviceId && d.deviceId !== 'default')),
        )
        .catch(() => undefined)
    void load()
    md.addEventListener('devicechange', load)
    return () => {
      alive = false
      md.removeEventListener('devicechange', load)
    }
  }, [kind])
  return devices
}

/** Варианты для списка выбора: «по умолчанию» и устройства по названию */
export function deviceOptions(devices: MediaDeviceInfo[], defaultLabel: string, unnamed: string) {
  return [
    { value: '', label: defaultLabel },
    ...devices.map((d, i) => ({ value: d.deviceId, label: d.label || `${unnamed} ${i + 1}` })),
  ]
}

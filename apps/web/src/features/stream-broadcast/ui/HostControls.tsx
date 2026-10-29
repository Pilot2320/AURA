import './StreamBroadcast.css'
import type { LiveStream } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type StreamSource, streamEngine, useStreamRuntime } from '@/shared/api'
import { canShareScreen, deviceOptions, useMediaDevices } from '@/shared/lib'
import { Button, Segmented, Select, toast } from '@/shared/ui'
import { stopLive } from '../model/broadcast'

const sources = [
  { value: 'screen', label: 'Экран' },
  { value: 'camera', label: 'Камера' },
] as const

/** Пульт ведущего: что показывать, какой камерой (на лету) и «Завершить эфир» */
export function HostControls({
  stream,
  cameraId,
  onCameraChange,
}: {
  stream: LiveStream
  /** Камера из настроек звука; смена — сразу в эфире */
  cameraId: string
  onCameraChange: (deviceId: string) => void
}) {
  const cameras = useMediaDevices('videoinput')
  const switchCamera = useMutation({
    mutationFn: (deviceId: string) => streamEngine.switchCamera(deviceId),
    onSuccess: (_, deviceId) => onCameraChange(deviceId),
    onError: () =>
      toast({ tone: 'error', title: 'Не удалось сменить камеру', description: 'Она занята или отключена.' }),
  })
  const qc = useQueryClient()
  const source = useStreamRuntime((s) => s.source) ?? 'screen'
  const switchSource = useMutation({
    mutationFn: (next: StreamSource) => streamEngine.setSource(next),
    onError: () =>
      toast({ tone: 'error', title: 'Не удалось переключить', description: 'Браузер не дал доступ.' }),
  })
  const stop = useMutation({ mutationFn: () => stopLive(qc, stream) })

  return (
    <div className="host-controls">
      {canShareScreen() && (
        <Segmented
          label="Что показывать"
          options={sources}
          value={source}
          onChange={(next) => next !== source && switchSource.mutate(next)}
        />
      )}
      {source === 'camera' && cameras.length > 1 && (
        <Select
          aria-label="Камера"
          value={cameras.some((c) => c.deviceId === cameraId) ? cameraId : ''}
          options={deviceOptions(cameras, 'Камера по умолчанию', 'Камера')}
          onChange={(id) => switchCamera.mutate(id)}
        />
      )}
      <Button size="sm" variant="danger" icon="leave" loading={stop.isPending} onClick={() => stop.mutate()}>
        Завершить эфир
      </Button>
    </div>
  )
}

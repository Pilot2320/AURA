import type { LiveStream } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { type StreamSource, streamEngine, useStreamRuntime } from '@/shared/api'
import { canShareScreen } from '@/shared/lib'
import { Button, Segmented, toast } from '@/shared/ui'
import { stopLive } from '../model/broadcast'

const sources = [
  { value: 'screen', label: 'Экран' },
  { value: 'camera', label: 'Камера' },
] as const

/** Пульт ведущего: что показывать и «Завершить эфир» */
export function HostControls({ stream }: { stream: LiveStream }) {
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
      <Button size="sm" variant="danger" icon="leave" loading={stop.isPending} onClick={() => stop.mutate()}>
        Завершить эфир
      </Button>
    </div>
  )
}

import type { LiveStream } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { guildQueries } from '@/entities/guild'
import { streamCategories } from '@/entities/stream'
import { ApiError, type MicOptions, type StreamSource } from '@/shared/api'
import { canShareScreen, deviceOptions, useMediaDevices } from '@/shared/lib'
import { Button, Field, Segmented, Select, Soon, toast } from '@/shared/ui'
import { goLive } from '../model/broadcast'
import './StreamBroadcast.css'

const allSources = [
  { value: 'screen', label: 'Экран' },
  { value: 'camera', label: 'Камера' },
] as const
/** На телефоне браузер экран не показывает — остаётся камера */
const sources = canShareScreen() ? allSources : allSources.filter((s) => s.value === 'camera')

/** Почему не получилось начать эфир — человеческим языком */
function failure(err: unknown) {
  if (err instanceof ApiError) return { title: 'Эфир не начался', description: err.message }
  const name = err instanceof DOMException ? err.name : ''
  if (name === 'NotAllowedError' || name === 'AbortError') {
    return {
      title: 'Нет доступа к экрану или камере',
      description: 'Разрешите доступ в браузере и попробуйте ещё раз.',
    }
  }
  if (name === 'NotFoundError')
    return { title: 'Камера не найдена', description: 'Подключите её или покажите экран.' }
  return { title: 'Эфир не начался', description: 'Сервер эфиров не отвечает. Попробуйте ещё раз.' }
}

/**
 * Начать эфир на своём канале: название, категория и что показывать. Эфир видят все в «Эфирах», те, кто
 * отслеживает ведущего, — у себя слева. Микрофон — из настроек звука (передаёт страница).
 */
export function GoLiveForm({
  mic,
  cameraId,
  onCameraChange,
  onStarted,
}: {
  mic: MicOptions
  /** Камера из настроек звука ('' — системная); выбор здесь запоминается там же */
  cameraId: string
  onCameraChange: (deviceId: string) => void
  onStarted: (stream: LiveStream) => void
}) {
  const qc = useQueryClient()
  const { data: guilds = [] } = useQuery(guildQueries.list())
  // Сервер запускает эфир только через клан ведущего (#37) — берём любой его клан, в интерфейсе клана нет
  const viaGuildId = guilds[0]?.id
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>(streamCategories[0].value)
  const [source, setSource] = useState<StreamSource>(sources[0].value)
  const cameras = useMediaDevices('videoinput')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const start = useMutation({
    mutationFn: () =>
      goLive(qc, { title: title.trim(), category, viaGuildId: viaGuildId ?? '' }, { source, mic, cameraId }),
    onSuccess: onStarted,
    onError: (err) => toast({ tone: 'error', ...failure(err) }),
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Как назовёте эфир?')
      setAttempt((n) => n + 1)
      return
    }
    setError(undefined)
    start.mutate()
  }

  return (
    <form className="golive" onSubmit={submit}>
      <Field
        label="Название"
        placeholder="Название эфира"
        maxLength={120}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        error={error}
        attempt={attempt}
        autoFocus
      />
      <div className="golive__row">
        <span className="caps golive__label" id="golive-category">
          Категория
        </span>
        <Select
          aria-labelledby="golive-category"
          value={category}
          options={streamCategories}
          onChange={setCategory}
        />
      </div>
      <div className="golive__row">
        <span className="caps golive__label">Что показывать</span>
        <Segmented label="Что показывать" options={sources} value={source} onChange={setSource} />
      </div>
      {source === 'camera' && (
        <div className="golive__row">
          <span className="caps golive__label" id="golive-camera">
            Камера
          </span>
          <Select
            aria-labelledby="golive-camera"
            value={cameras.some((c) => c.deviceId === cameraId) ? cameraId : ''}
            options={deviceOptions(cameras, 'Камера по умолчанию', 'Камера')}
            onChange={onCameraChange}
          />
        </div>
      )}
      <p className="golive__hint">
        Эфир увидят все в разделе «Эфиры», а те, кто вас отслеживает, — у себя слева. Микрофон — из настроек
        звука. Свой чат эфира <Soon api="чат эфира, #37" />
      </p>
      {!viaGuildId && (
        <p className="golive__hint golive__soon">
          Эфир без клана <Soon api="POST /streams, #37" /> — пока сервер запускает эфиры только игрокам,
          которые состоят хотя бы в одном клане.
        </p>
      )}
      <Button
        type="submit"
        variant="primary"
        icon="play"
        loading={start.isPending}
        disabled={start.isPending || !viaGuildId}
      >
        Начать эфир
      </Button>
    </form>
  )
}

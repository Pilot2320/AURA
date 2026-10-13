import type { LiveStream } from '@aura/contracts'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { streamCategories } from '@/entities/stream'
import { ApiError, type MicOptions, type StreamSource } from '@/shared/api'
import { canShareScreen, deviceOptions, useMediaDevices } from '@/shared/lib'
import { Button, Field, Segmented, Select, toast } from '@/shared/ui'
import { goLive } from '../model/broadcast'
import './StreamBroadcast.css'

const allSources = [
  { value: 'screen', label: 'Экран' },
  { value: 'camera', label: 'Камера' },
] as const
/** На телефоне браузер экран не показывает — остаётся камера */
const sources = canShareScreen() ? allSources : allSources.filter((s) => s.value === 'camera')

const NO_CHAT = ''
const NO_GUILD = ''

/** Почему не получилось начать эфир — человеческим языком */
function failure(err: unknown, personal: boolean) {
  if (personal && err instanceof ApiError && (err.status === 404 || err.status === 405)) {
    return {
      title: 'Эфир без клана — скоро',
      description:
        'Сервер пока запускает эфиры только из клана. Выберите клан — эфир увидят и там, и в «Эфирах».',
    }
  }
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
 * Начать эфир на своём канале: название, категория, что показывать. Эфир видят все в «Эфирах»; если выбрать
 * клан — ещё и в его плитке «Клан в эфире», а чатом может стать текстовый канал клана (пока у эфира нет своего).
 * Микрофон — из настроек звука (передаёт страница).
 */
export function GoLiveForm({
  defaultGuildId,
  mic,
  cameraId,
  onCameraChange,
  onStarted,
}: {
  /** Открыли «Начать эфир» из клана — он выбран заранее */
  defaultGuildId?: string
  mic: MicOptions
  /** Камера из настроек звука ('' — системная); выбор здесь запоминается там же */
  cameraId: string
  onCameraChange: (deviceId: string) => void
  onStarted: (stream: LiveStream) => void
}) {
  const qc = useQueryClient()
  const { data: guilds = [] } = useQuery(guildQueries.list())
  // Пока сервер не умеет эфиры без клана (задача бэку), по умолчанию — клан: так эфир точно начнётся
  const [picked, setPicked] = useState<string>()
  const guildId = picked ?? defaultGuildId ?? guilds[0]?.id ?? NO_GUILD
  const { data: channels = [] } = useQuery({ ...channelQueries.byGuild(guildId), enabled: !!guildId })
  const textChannels = channels.filter((c) => c.kind === 'text')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>(streamCategories[0].value)
  const [chatId, setChatId] = useState<string>(NO_CHAT)
  const [source, setSource] = useState<StreamSource>(sources[0].value)
  const cameras = useMediaDevices('videoinput')
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const start = useMutation({
    mutationFn: () =>
      goLive(
        qc,
        {
          title: title.trim(),
          category,
          guildId: guildId || undefined,
          chatChannelId: (guildId && chatId) || undefined,
        },
        { source, mic, cameraId },
      ),
    onSuccess: onStarted,
    onError: (err) => toast({ tone: 'error', ...failure(err, !guildId) }),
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
        <span className="caps golive__label" id="golive-guild">
          Клан
        </span>
        <Select
          aria-labelledby="golive-guild"
          value={guildId}
          options={[
            { value: NO_GUILD, label: 'Без клана — только мой канал' },
            ...guilds.map((g) => ({ value: g.id, label: g.name })),
          ]}
          onChange={(id) => {
            setPicked(id)
            setChatId(NO_CHAT)
          }}
        />
      </div>
      {guildId && (
        <div className="golive__row">
          <span className="caps golive__label" id="golive-chat">
            Чат эфира
          </span>
          <Select
            aria-labelledby="golive-chat"
            value={chatId}
            options={[
              { value: NO_CHAT, label: 'Свой чат эфира' },
              ...textChannels.map((c) => ({ value: c.id, label: `#${c.name} — канал клана` })),
            ]}
            onChange={setChatId}
          />
        </div>
      )}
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
        Эфир увидят все в разделе «Эфиры», а подписчики — у себя в «Отслеживаемых»
        {guildId ? ' и клан — на плитке «Клан в эфире»' : ''}. Микрофон — из настроек звука.
      </p>
      <Button
        type="submit"
        variant="primary"
        icon="play"
        loading={start.isPending}
        disabled={start.isPending}
      >
        Начать эфир
      </Button>
    </form>
  )
}

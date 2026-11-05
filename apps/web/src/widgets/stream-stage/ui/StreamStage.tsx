import type { LiveStream } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { categoryLabel, streamQueries } from '@/entities/stream'
import { Avatar, Nick, userQueries, useUserMap } from '@/entities/user'
import { HostControls } from '@/features/stream-broadcast'
import { FollowButton } from '@/features/stream-follow'
import { useVoicePrefs } from '@/features/voice-settings'
import { useWatchStream } from '@/features/watch-stream'
import { streamEngine, useStreamRuntime } from '@/shared/api'
import { formatCompact, formatDuration, useFullscreen } from '@/shared/lib'
import { Button, Emblem } from '@/shared/ui'
import './StreamStage.css'

/** Картинка эфира из LiveKit; перепривязывается, когда ведущий сменил камеру на экран и обратно */
function StreamVideo({ muted }: { muted: boolean }) {
  const ref = useRef<HTMLVideoElement>(null)
  const videoKey = useStreamRuntime((s) => s.videoKey)
  // biome-ignore lint/correctness/useExhaustiveDependencies: videoKey — сигнал, что сменился трек
  useEffect(() => {
    const el = ref.current
    return el ? streamEngine.attach(el) : undefined
  }, [videoKey])
  return <video ref={ref} className="sstage__video" autoPlay playsInline muted={muted} />
}

/** Сколько идёт эфир — тикает раз в секунду, как на Twitch под видео */
function Uptime({ since }: { since: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <span className="sstage__uptime">{formatDuration((now - Date.parse(since)) / 1000)}</span>
}

/** Что на сцене вместо видео: ждём картинку, эфир закончился, ведущий потерял связь */
function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <div className="sstage__placeholder">
      <Emblem size={96} className="empty-emblem" />
      <b>{title}</b>
      <p>{text}</p>
    </div>
  )
}

/**
 * Эфир как на Twitch: видео на всю ширину, под ним — ведущий (аватар с кольцом, ник ведёт на его канал),
 * название, категория, зрители, время в эфире и «Отслеживать»; у ведущего вместо этого пульт.
 * Зритель подключается к комнате эфира, пока открыта страница (useWatchStream).
 */
export function StreamStage({ streamId }: { streamId: string }) {
  const { data: stream, isError } = useQuery(streamQueries.one(streamId))
  const { data: me } = useQuery(userQueries.me())
  const host = useUserMap([stream?.hostId]).get(stream?.hostId ?? '')
  const runtime = useStreamRuntime()
  const cameraId = useVoicePrefs((s) => s.cameraId)
  const setPrefs = useVoicePrefs((s) => s.set)
  const isHost = !!me && stream?.hostId === me.id
  useWatchStream(stream, isHost)

  const screenRef = useRef<HTMLDivElement>(null)
  const full = useFullscreen(screenRef)
  const live = stream?.status === 'live'
  const connectedHere = runtime.streamId === streamId && runtime.status !== 'idle'
  const hostingOther = runtime.role === 'host' && runtime.streamId !== streamId

  const scene = (s: LiveStream) => {
    if (!live)
      return (
        <Placeholder
          title="Эфир закончился"
          text="Трансляция завершена. Новые эфиры подписок доступны в списке «Отслеживаемые»."
        />
      )
    if (isHost && !connectedHere) {
      return (
        <Placeholder
          title="Эфир прерван"
          text="После перезагрузки страницы передача остановилась. Требуется завершить эфир и начать новый."
        />
      )
    }
    if (hostingOther)
      return (
        <Placeholder
          title="Идёт собственная трансляция"
          text="Просмотр другого эфира доступен после завершения собственной трансляции."
        />
      )
    if (!connectedHere || runtime.status === 'connecting')
      return <Placeholder title="Подключаемся к эфиру…" text={s.title} />
    return <StreamVideo muted={runtime.role === 'host'} />
  }

  return (
    <section className="sstage" aria-label="Эфир">
      <div className="sstage__screen" ref={screenRef} data-live={live || undefined}>
        {isError ? (
          <Placeholder title="Эфир не найден" text="Возможно, ссылка устарела." />
        ) : stream ? (
          scene(stream)
        ) : (
          <Placeholder title="Загружаем эфир…" text="" />
        )}
        {live && (
          <div className="sstage__overlay">
            <span className="badge-live">LIVE</span>
            {runtime.audioBlocked && connectedHere && (
              <Button
                size="sm"
                variant="primary"
                icon="volume"
                onClick={() => void streamEngine.unlockAudio()}
              >
                Включить звук
              </Button>
            )}
            {connectedHere && (
              <Button
                size="sm"
                variant="ghost"
                icon={full.active ? 'collapse' : 'expand'}
                aria-label={full.active ? 'Свернуть' : 'На весь экран'}
                onClick={full.toggle}
              />
            )}
          </div>
        )}
      </div>

      {stream && (
        <div className="sstage__info">
          <Link
            to="/live/u/$userId"
            params={{ userId: stream.hostId }}
            className="sstage__host"
            data-live={live || undefined}
            aria-label={`Канал ${host?.nickname ?? 'ведущего'}`}
          >
            {host && <Avatar user={host} size={56} />}
          </Link>
          <div className="sstage__meta">
            <Link to="/live/u/$userId" params={{ userId: stream.hostId }} className="sstage__nick">
              {host ? <Nick user={host} /> : 'Ведущий'}
            </Link>
            <h1 className="sstage__title">{stream.title}</h1>
            {stream.category && (
              <Link to="/live" search={{ category: stream.category }} className="sstage__cat">
                {categoryLabel(stream.category)}
              </Link>
            )}
          </div>
          <div className="sstage__side">
            {live && (
              <span className="sstage__stats">
                <span className="sstage__viewers">
                  <i aria-hidden="true" />
                  {formatCompact(stream.viewers ?? 0)}
                </span>
                {stream.startedAt && <Uptime since={stream.startedAt} />}
              </span>
            )}
            {isHost && live ? (
              <HostControls
                stream={stream}
                cameraId={cameraId}
                onCameraChange={(id) => setPrefs({ cameraId: id })}
              />
            ) : (
              !isHost && <FollowButton stream={stream} />
            )}
          </div>
        </div>
      )}

      {!live && stream && (
        <footer className="sstage__foot">
          <Link to="/live" className="sstage__back">
            ← Все эфиры
          </Link>
        </footer>
      )}
    </section>
  )
}

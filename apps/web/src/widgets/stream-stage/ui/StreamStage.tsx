import type { LiveStream } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { categoryLabel, streamQueries } from '@/entities/stream'
import { Avatar, userQueries, useUserMap } from '@/entities/user'
import { HostControls } from '@/features/stream-broadcast'
import { FollowButton } from '@/features/stream-follow'
import { useVoicePrefs } from '@/features/voice-settings'
import { useWatchStream } from '@/features/watch-stream'
import { streamEngine, useStreamRuntime } from '@/shared/api'
import { formatCompact } from '@/shared/lib'
import { Button, Emblem, GlassPanel } from '@/shared/ui'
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
 * Эфир: видео на всю сцену, LIVE и зрители, ведущий, подписка; у ведущего — пульт (экран/камера, завершить).
 * Зритель подключается к комнате эфира, пока открыта страница (useWatchStream).
 */
export function StreamStage({ guildId, streamId }: { guildId: string; streamId: string }) {
  const { data: stream, isError } = useQuery(streamQueries.one(streamId))
  const { data: me } = useQuery(userQueries.me())
  const host = useUserMap().get(stream?.hostId ?? '')
  const runtime = useStreamRuntime()
  const cameraId = useVoicePrefs((s) => s.cameraId)
  const setPrefs = useVoicePrefs((s) => s.set)
  const isHost = !!me && stream?.hostId === me.id
  useWatchStream(stream, isHost)

  const stageRef = useRef<HTMLDivElement>(null)
  const live = stream?.status === 'live'
  const connectedHere = runtime.streamId === streamId && runtime.status !== 'idle'
  const hostingOther = runtime.role === 'host' && runtime.streamId !== streamId

  const scene = (s: LiveStream) => {
    if (!live)
      return (
        <Placeholder
          title="Эфир закончился"
          text="Ведущий завершил трансляцию. Подпишитесь — его следующий эфир будет в «Подписках»."
        />
      )
    if (isHost && !connectedHere) {
      return (
        <Placeholder
          title="Эфир прерван"
          text="Страницу перезагрузили, и трансляция с этого устройства остановилась. Завершите эфир и начните заново."
        />
      )
    }
    if (hostingOther)
      return <Placeholder title="Вы ведёте свой эфир" text="Посмотреть чужой можно, когда закончите свой." />
    if (!connectedHere || runtime.status === 'connecting')
      return <Placeholder title="Подключаемся к эфиру…" text={s.title} />
    return <StreamVideo muted={runtime.role === 'host'} />
  }

  return (
    <GlassPanel as="section" variant="dense" className="sstage" aria-label="Эфир">
      <header className="sstage__head">
        {host && <Avatar user={host} size={36} />}
        <div className="sstage__title">
          <h1>{stream?.title ?? 'Эфир'}</h1>
          <span>
            {host?.nickname ?? 'Ведущий'}
            {stream?.category ? ` · ${categoryLabel(stream.category)}` : ''}
          </span>
        </div>
        <span className="sstage__actions">
          {stream && !isHost && <FollowButton stream={stream} />}
          {stream && isHost && live && (
            <HostControls
              stream={stream}
              cameraId={cameraId}
              onCameraChange={(id) => setPrefs({ cameraId: id })}
            />
          )}
        </span>
      </header>

      <div className="sstage__screen" ref={stageRef} data-live={live || undefined}>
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
            <span className="sstage__viewers">{formatCompact(stream?.viewers ?? 0)} зрителей</span>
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
                icon="expand"
                aria-label="На весь экран"
                onClick={() => void stageRef.current?.requestFullscreen?.()}
              />
            )}
          </div>
        )}
      </div>

      {!live && stream && (
        <footer className="sstage__foot">
          <Link to="/g/$guildId" params={{ guildId }} className="sstage__back">
            ← В клан
          </Link>
        </footer>
      )}
    </GlassPanel>
  )
}

import { useEffect, useRef } from 'react'
import { type VideoFeed, voiceEngine } from '@/shared/api'
import { cn } from '@/shared/lib'
import './VoiceVideo.css'

/**
 * Камера или экран участника из LiveKit в <video>. Звук идёт отдельными <audio> движка, поэтому видео всегда
 * без звука. Без зеркала — свою камеру вы видите так же, как собеседники
 */
export function VoiceVideo({ feed, className }: { feed: VideoFeed; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  // trackSid — под тем же key может оказаться новый трек (перевключили камеру) — перепривязываем
  // biome-ignore lint/correctness/useExhaustiveDependencies: trackSid — сигнал, что сменился трек
  useEffect(() => {
    const el = ref.current
    return el ? voiceEngine.attachVideo(feed.key, el) : undefined
  }, [feed.key, feed.trackSid])
  return (
    <video
      ref={ref}
      className={cn('vvideo', className)}
      data-source={feed.source}
      autoPlay
      playsInline
      muted
    />
  )
}

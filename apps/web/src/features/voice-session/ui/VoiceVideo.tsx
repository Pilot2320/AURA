import { useEffect, useRef } from 'react'
import { type VideoFeed, voiceEngine } from '@/shared/api'
import { cn } from '@/shared/lib'
import './VoiceVideo.css'

/**
 * Камера или экран участника из LiveKit в <video>. Звук идёт отдельными <audio> движка, поэтому видео всегда
 * без звука. Свою камеру зеркалим, как в зеркале; экран — никогда, иначе текст читался бы задом наперёд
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
      data-mirror={(feed.local && feed.source === 'camera') || undefined}
      autoPlay
      playsInline
      muted
    />
  )
}

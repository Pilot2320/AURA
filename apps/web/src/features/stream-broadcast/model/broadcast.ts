import type { LiveStream } from '@aura/contracts'
import type { QueryClient } from '@tanstack/react-query'
import { endStream, type StartStreamRequest, startStream, streamKeys } from '@/entities/stream'
import { type MicOptions, type StreamSource, streamEngine } from '@/shared/api'

/**
 * Эфир ведущего. Старт: POST /streams (свой канал) или /guilds/:id/streams → комната LiveKit → камера или экран
 * и микрофон.
 * Не дали камеру/экран — эфир сразу завершаем на сервере, чтобы у клана не висел пустой LIVE.
 * Конец: disconnect() → POST /streams/:id/end (если ведущий просто пропал, сервер завершит сам по вебхуку).
 */
export async function goLive(
  qc: QueryClient,
  request: StartStreamRequest,
  opts: { source: StreamSource; mic: MicOptions; cameraId?: string },
): Promise<LiveStream> {
  const { stream, token, url } = await startStream(request)
  const guildId = request.guildId
  qc.setQueryData(streamKeys.one(stream.id), stream)
  if (guildId) qc.setQueryData(streamKeys.featured(guildId), stream)
  void qc.invalidateQueries({ queryKey: streamKeys.live })
  try {
    await streamEngine.host(url, token, stream.id, {
      ...opts,
      hooks: { onLost: () => void qc.invalidateQueries({ queryKey: streamKeys.all }) },
    })
  } catch (err) {
    await streamEngine.leave()
    await endStream(stream.id).catch(() => undefined)
    if (guildId) qc.setQueryData(streamKeys.featured(guildId), null)
    throw err
  }
  return stream
}

export async function stopLive(qc: QueryClient, stream: LiveStream) {
  await streamEngine.leave()
  const ended = await endStream(stream.id).catch(() => ({ ...stream, status: 'ended' as const, viewers: 0 }))
  qc.setQueryData(streamKeys.one(stream.id), ended)
  void qc.invalidateQueries({ queryKey: streamKeys.live })
  void qc.invalidateQueries({ queryKey: streamKeys.channel(stream.hostId) })
  if (stream.guildId) {
    qc.setQueryData<LiveStream | null>(streamKeys.featured(stream.guildId), (cur) =>
      cur?.id === stream.id ? null : cur,
    )
  }
}

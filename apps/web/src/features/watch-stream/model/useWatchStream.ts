import type { LiveStream } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { streamKeys, streamToken } from '@/entities/stream'
import { streamEngine, useStreamRuntime } from '@/shared/api'

/**
 * Смотреть эфир, пока открыта его страница: токен зрителя → комната LiveKit, ушли со страницы — отключились
 * (сервер уменьшит счётчик зрителей по вебхуку). Ведущий сюда не подключается — у него своя комната.
 */
export function useWatchStream(stream: LiveStream | undefined, isHost: boolean) {
  const qc = useQueryClient()
  const id = stream?.id
  const live = stream?.status === 'live'

  useEffect(() => {
    if (!id || !live || isHost) return
    // Вы ведёте свой эфир — соединение с эфирами одно, чужой просмотр оборвал бы вашу трансляцию
    if (useStreamRuntime.getState().role === 'host') return
    let cancelled = false
    void streamToken(id)
      .then(({ url, token, stream: fresh }) => {
        qc.setQueryData<LiveStream>(streamKeys.one(id), (cur) => ({ ...fresh, following: cur?.following }))
        if (!cancelled)
          return streamEngine.watch(url, token, id, {
            onLost: () => void qc.invalidateQueries({ queryKey: streamKeys.one(id) }),
          })
      })
      // Эфир успел закончиться (422) или сервер эфиров не отвечает — карточка покажет актуальное состояние
      .catch(() => void qc.invalidateQueries({ queryKey: streamKeys.one(id) }))
    return () => {
      cancelled = true
      void streamEngine.leave()
    }
  }, [id, live, isHost, qc])
}

import { useEffect } from 'react'
import { markChannelRead } from '../api/unreadApi'
import { useUnread } from './unreadStore'

/** Что уже отправили на сервер — чтобы не слать PUT /read на каждый рендер */
const sent = new Map<string, string>()

/**
 * Канал прочитан, когда его реально видят: вкладка на экране и лента прокручена до низа.
 * Тогда счётчик гаснет сразу, а сервер получает id последнего видимого сообщения (с паузой — пачка
 * входящих не превращается в пачку запросов). Если читатель выше, курсор не двигаем.
 */
export function useMarkRead(channelId: string, lastMessageId: string | undefined, atBottom: boolean) {
  useEffect(() => {
    if (!lastMessageId || !atBottom) return
    const send = () => {
      if (document.visibilityState !== 'visible') return
      useUnread.getState().clear(channelId)
      if (sent.get(channelId) === lastMessageId) return
      sent.set(channelId, lastMessageId)
      void markChannelRead(channelId, lastMessageId).catch(() => sent.delete(channelId))
    }
    const t = setTimeout(send, 600)
    document.addEventListener('visibilitychange', send)
    return () => {
      clearTimeout(t)
      document.removeEventListener('visibilitychange', send)
    }
  }, [channelId, lastMessageId, atBottom])
}

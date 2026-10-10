import type { Message } from '@aura/contracts'
import { type QueryClient, queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'

/** Сколько сообщений messaging отдаёт за раз (у него максимум 100) */
export const MESSAGE_PAGE = 50

export const messageKeys = {
  byChannel: (channelId: string) => ['messages', channelId] as const,
}

/**
 * Свежая страница поверх того, что уже в кэше: история, подгруженная прокруткой вверх, при обновлении
 * (переподключение, возврат в канал) не пропадает. Если между старым и новым — разрыв (пока нас не было,
 * пришла целая страница), старое выбрасываем: дыру в ленте показывать нельзя.
 */
export function mergeLatest(old: Message[] | undefined, fresh: Message[]): Message[] {
  const first = fresh[0]
  if (!old?.length || !first) return fresh
  const known = old.some((m) => m.id === first.id)
  if (!known && fresh.length >= MESSAGE_PAGE) return fresh
  const ids = new Set(fresh.map((m) => m.id))
  const older = old.filter((m) => !m.pending && !ids.has(m.id) && m.createdAt < first.createdAt)
  return [...older, ...fresh]
}

export const messageQueries = {
  byChannel: (channelId: string) =>
    queryOptions({
      queryKey: messageKeys.byChannel(channelId),
      queryFn: async ({ client, queryKey }) =>
        mergeLatest(
          client.getQueryData<Message[]>(queryKey),
          await http<Message[]>(`/channels/${channelId}/messages?limit=${MESSAGE_PAGE}`),
        ),
    }),
}

/**
 * Подгрузить страницу перед самым старым сообщением в кэше. Возвращает, есть ли ещё более ранние.
 */
export async function loadOlderMessages(qc: QueryClient, channelId: string): Promise<boolean> {
  const key = messageKeys.byChannel(channelId)
  const first = qc.getQueryData<Message[]>(key)?.find((m) => !m.pending)
  if (!first) return false
  const page = await http<Message[]>(
    `/channels/${channelId}/messages?before=${encodeURIComponent(first.id)}&limit=${MESSAGE_PAGE}`,
  )
  qc.setQueryData<Message[]>(key, (old = []) => {
    const ids = new Set(old.map((m) => m.id))
    return [...page.filter((m) => !ids.has(m.id)), ...old]
  })
  return page.length >= MESSAGE_PAGE
}

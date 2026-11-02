import type { Message } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { loadOlderMessages, MESSAGE_PAGE } from '@/entities/message'

/** Ближе этого к низу — считаем, что читатель внизу и новые сообщения можно показывать сразу */
const BOTTOM_GAP = 160
/** Ближе этого к верху — подгружаем историю заранее, чтобы прокрутка не упиралась в край */
const TOP_GAP = 600

/** Первое сообщение, видимое у верхнего края ленты, и его отступ от края */
function anchorOf(list: HTMLElement) {
  const top = list.getBoundingClientRect().top
  for (const node of list.querySelectorAll<HTMLElement>('.msg')) {
    const rect = node.getBoundingClientRect()
    if (rect.bottom > top) return { id: node.id.slice('msg-'.length), offset: rect.top - top }
  }
  return undefined
}

/**
 * Прокрутка ленты как в настоящем мессенджере:
 * - открыли канал — сразу внизу; новые сообщения подъезжают, только если читатель и так внизу
 *   (или сообщение своё), иначе копятся в счётчике на кнопке «вниз»;
 * - у верхнего края подгружается более ранняя история, и лента при этом не прыгает;
 * - догрузившиеся картинки не утаскивают ленту вверх, если читатель был внизу.
 */
export function useChatScroll(channelId: string, messages: Message[], meId: string | undefined) {
  const qc = useQueryClient()
  const listRef = useRef<HTMLElement>(null)
  const [atBottom, setAtBottom] = useState(true)
  /** Последнее сообщение, которое было видно внизу перед тем, как читатель ушёл вверх */
  const [seenId, setSeenId] = useState<string>()
  /** Каналы, у которых история закончилась — сервис вернул неполную страницу */
  const [exhausted, setExhausted] = useState<Record<string, true>>({})
  const [loadingOlder, setLoadingOlder] = useState(false)
  const loading = useRef(false)

  const confirmed = messages.filter((m) => !m.pending)
  const hasMore = !exhausted[channelId] && confirmed.length >= MESSAGE_PAGE
  const firstId = confirmed[0]?.id
  const last = messages.at(-1)

  // Значения для обработчиков событий: прокрутка и загрузка картинок читают их без пересоздания подписок
  const state = useRef({ atBottom: true, hasMore, lastId: last?.id })
  state.current.hasMore = hasMore
  state.current.lastId = last?.id

  /** Сообщение, которое было видно у верхнего края перед подгрузкой истории, и его отступ от края */
  const restore = useRef<{ id: string; offset: number }>(undefined)
  /** Канал только что открыли — к низу без анимации */
  const instant = useRef(true)
  /** Когда открыли канал: сообщения старше — это история, она появляется без анимации въезда */
  const openedAt = useRef(Date.now())

  useEffect(() => {
    if (!channelId) return
    instant.current = true
    openedAt.current = Date.now()
    state.current.atBottom = true
    setAtBottom(true)
    setSeenId(undefined)
  }, [channelId])

  const loadOlder = async () => {
    const el = listRef.current
    if (!el || loading.current || !state.current.hasMore) return
    loading.current = true
    setLoadingOlder(true)
    restore.current = anchorOf(el)
    try {
      const more = await loadOlderMessages(qc, channelId)
      if (!more) setExhausted((cur) => ({ ...cur, [channelId]: true }))
    } catch {
      restore.current = undefined
    } finally {
      loading.current = false
      setLoadingOlder(false)
    }
  }
  const loadOlderRef = useRef(loadOlder)
  loadOlderRef.current = loadOlder

  // Ранние сообщения вставлены сверху — возвращаем то же сообщение на то же место. Не по разнице высот:
  // разделитель дня переезжает наверх, а бывшее первое сообщение может склеиться в группу и потерять шапку
  // biome-ignore lint/correctness/useExhaustiveDependencies: срабатывает именно на смену первого сообщения
  useLayoutEffect(() => {
    const el = listRef.current
    const r = restore.current
    if (!el || !r) return
    restore.current = undefined
    const node = document.getElementById(`msg-${r.id}`)
    if (node) el.scrollTop += node.getBoundingClientRect().top - el.getBoundingClientRect().top - r.offset
  }, [firstId])

  useEffect(() => {
    // channelId: при смене канала лента пересоздаётся (key), слушатели вешаем на новую
    const el = channelId ? listRef.current : null
    if (!el) return
    const onScroll = () => {
      const bottom = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_GAP
      if (bottom !== state.current.atBottom) {
        state.current.atBottom = bottom
        setAtBottom(bottom)
        setSeenId(bottom ? undefined : state.current.lastId)
      }
      if (el.scrollTop < TOP_GAP) void loadOlderRef.current()
    }
    // Картинки и видео догружаются после прокрутки и вытягивают ленту — если были внизу, остаёмся внизу
    const onLoad = (e: Event) => {
      const t = e.target as HTMLElement
      if ((t.tagName === 'IMG' || t.tagName === 'VIDEO') && state.current.atBottom)
        el.scrollTop = el.scrollHeight
    }
    el.addEventListener('scroll', onScroll, { passive: true })
    el.addEventListener('load', onLoad, true)
    el.addEventListener('loadedmetadata', onLoad, true)
    const resize = new ResizeObserver(() => {
      if (state.current.atBottom) el.scrollTop = el.scrollHeight
    })
    resize.observe(el)
    return () => {
      resize.disconnect()
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('load', onLoad, true)
      el.removeEventListener('loadedmetadata', onLoad, true)
    }
  }, [channelId])

  // Новое сообщение внизу: своё — всегда к нему; чужое — только если читатель внизу
  // biome-ignore lint/correctness/useExhaustiveDependencies: реагируем только на появление нового последнего
  useEffect(() => {
    const el = listRef.current
    if (!el || !last) return
    if (instant.current) {
      el.scrollTop = el.scrollHeight
      instant.current = false
      return
    }
    if (state.current.atBottom || last.authorId === meId) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
    }
  }, [last?.id])

  const seenIndex = seenId ? messages.findIndex((m) => m.id === seenId) : -1
  /** Сколько чужих сообщений пришло, пока читатель был выше */
  const unseen =
    !atBottom && seenIndex >= 0 ? messages.slice(seenIndex + 1).filter((m) => m.authorId !== meId).length : 0

  return {
    listRef,
    atBottom,
    unseen,
    hasMore,
    loadingOlder,
    /** Сообщение появилось после открытия канала — въезжает анимацией; история — без неё */
    isFresh: (m: Message) => !!m.pending || Date.parse(m.createdAt) > openedAt.current - 30_000,
    /** Догрузить историю, пока не появится сообщение (переход по цитате к давнему) — не больше 10 страниц */
    reveal: async (id: string) => {
      for (let i = 0; i < 10 && !document.getElementById(`msg-${id}`) && state.current.hasMore; i++) {
        await loadOlder()
        await new Promise(requestAnimationFrame)
      }
      return !!document.getElementById(`msg-${id}`)
    },
    toBottom: () => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }),
  }
}

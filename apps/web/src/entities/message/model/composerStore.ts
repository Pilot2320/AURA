import { create } from 'zustand'

interface ComposerState {
  /** На какое сообщение отвечаем в каждом канале — черновик ответа живёт, пока не отправили или не отменили */
  replyTo: Record<string, string | undefined>
  /** Какое своё сообщение сейчас правится (одно на всё приложение) */
  editingId: string | null
  reply: (channelId: string, messageId: string) => void
  cancelReply: (channelId: string) => void
  startEdit: (messageId: string) => void
  stopEdit: () => void
}

/**
 * Черновики действий с сообщениями: ответ и правка. Общие для панели действий (ставит) и поля ввода
 * (показывает «Ответ для …» и отправляет), поэтому живут в сущности, а не в одной из фич.
 */
export const useComposer = create<ComposerState>()((set) => ({
  replyTo: {},
  editingId: null,
  reply: (channelId, messageId) =>
    set((s) => ({ replyTo: { ...s.replyTo, [channelId]: messageId }, editingId: null })),
  cancelReply: (channelId) => set((s) => ({ replyTo: { ...s.replyTo, [channelId]: undefined } })),
  startEdit: (messageId) => set({ editingId: messageId }),
  stopEdit: () => set({ editingId: null }),
}))

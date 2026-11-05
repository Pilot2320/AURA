import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { MicOptions } from '@/shared/api'
import { toast } from '@/shared/ui'
import { joinVoice, leaveVoice, voiceNotReady } from './voiceCall'

/**
 * Вход и выход из голосового канала для кнопок интерфейса. Микрофон из настроек звука передаёт виджет
 * (настройки — соседняя фича). Пока голос на сервере не включён, вход отвечает 404/501 — «лобби скоро».
 */
export function useVoiceSession(mic: MicOptions) {
  const qc = useQueryClient()

  const join = useMutation({
    mutationFn: ({ channelId, channelName }: { channelId: string; channelName?: string }) =>
      joinVoice(qc, { channelId, channelName }, mic),
    onError: (err) => {
      const notReady = voiceNotReady(err)
      toast({
        tone: 'error',
        title: notReady ? 'Голосовые каналы сейчас недоступны' : 'Не удалось войти в канал',
        description: notReady
          ? 'Текстовый чат остаётся доступен.'
          : 'Сервер голоса не отвечает. Можно повторить попытку.',
      })
    },
  })

  const leave = useMutation({ mutationFn: () => leaveVoice(qc) })

  return { join, leave }
}

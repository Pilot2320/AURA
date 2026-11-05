import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { AnimatePresence, m as motion } from 'motion/react'
import { useEffect } from 'react'
import { dmQueries } from '@/entities/dm'
import { Avatar, Nick, useUserMap } from '@/entities/user'
import type { MicOptions } from '@/shared/api'
import { playSound } from '@/shared/lib/audio'
import { spring } from '@/shared/lib/motion'
import { Button, toast } from '@/shared/ui'
import { useIncomingCall } from '../model/incomingCall'
import { joinVoice, voiceNotReady } from '../model/voiceCall'
import './IncomingCallCard.css'

/** Мелодия повторяется каждые столько мс; без ответа звонок гаснет через RING_MAX_MS */
const RING_EVERY_MS = 2200
const RING_MAX_MS = 45_000

/**
 * Входящий звонок в личке: кто звонит, «Принять» (вход в голос переписки и переход в неё), «Отклонить».
 * Сервис отбоя не знает — «Отклонить» просто закрывает окно; звонящий видит «ждём собеседника…».
 */
export function IncomingCallCard({ mic }: { mic: MicOptions }) {
  const call = useIncomingCall((s) => s.call)
  const clear = useIncomingCall((s) => s.clear)
  const users = useUserMap()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: dms = [] } = useQuery(dmQueries.all())
  const caller = call ? users.get(call.callerId) : undefined

  // Мелодия, пока окно открыто; через 45 с без ответа — гаснет само
  useEffect(() => {
    if (!call) return
    void playSound('ring')
    const ring = setInterval(() => void playSound('ring'), RING_EVERY_MS)
    const stop = setTimeout(() => clear(call.channelId), RING_MAX_MS)
    return () => {
      clearInterval(ring)
      clearTimeout(stop)
    }
  }, [call, clear])

  const accept = async () => {
    if (!call) return
    clear()
    const dm = dms.find((d) => d.id === call.channelId)
    if (dm) void navigate({ to: '/home/dm/$userId', params: { userId: dm.userId } })
    try {
      await joinVoice(qc, { channelId: call.channelId, channelName: caller?.nickname }, mic)
    } catch (err) {
      toast({
        tone: 'error',
        title: voiceNotReady(err) ? 'Звонки сейчас недоступны' : 'Не удалось подключиться к звонку',
        description: 'Можно повторить попытку.',
      })
    }
  }

  return (
    <div className="incall" aria-live="assertive">
      <AnimatePresence>
        {call && (
          <motion.div
            key={call.channelId}
            className="incall__card"
            role="alertdialog"
            aria-label={`Входящий звонок от ${caller?.nickname ?? 'игрока'}`}
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, transition: { duration: 0.18 } }}
            transition={spring.soft}
          >
            {caller && <Avatar user={caller} size={44} ring="accent" />}
            <div className="incall__text">
              <b>{caller ? <Nick user={caller} /> : 'Игрок'}</b>
              <span>Входящий звонок</span>
            </div>
            <Button size="sm" variant="ghost" icon="close" onClick={() => clear()}>
              Отклонить
            </Button>
            <Button size="sm" variant="primary" icon="phone" onClick={() => void accept()}>
              Принять
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

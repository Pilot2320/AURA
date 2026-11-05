import { AnimatePresence, m as motion } from 'motion/react'
import { useSession } from '@/entities/session'
import { spring } from '@/shared/lib/motion'
import { Button } from '@/shared/ui'
import { useAfkLeave } from '../model/useAfkLeave'
import './IncomingCallCard.css'

/** «Вы ещё здесь?» за 10 секунд до выхода из голоса по бездействию (useAfkLeave). Место — как у входящего звонка */
export function AfkWarning() {
  const meId = useSession((s) => (s.status === 'authenticated' ? s.user?.id : undefined))
  const { left, stay } = useAfkLeave(meId)
  return (
    <div className="incall" aria-live="assertive">
      <AnimatePresence>
        {left !== null && (
          <motion.div
            className="incall__card"
            role="alertdialog"
            aria-label="Проверка активности"
            initial={{ opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, transition: { duration: 0.18 } }}
            transition={spring.soft}
          >
            <div className="incall__text">
              <b>Проверка активности</b>
              <span>Выход из голосового канала через {left} с из-за отсутствия активности</span>
            </div>
            <Button size="sm" variant="primary" onClick={stay}>
              Остаться в канале
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

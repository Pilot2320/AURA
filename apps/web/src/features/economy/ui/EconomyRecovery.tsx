import { useEffect, useRef } from 'react'
import { usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { toast } from '@/shared/ui'

/** Restore the choice to check a result; never automatically replay a payment at sign-in. */
export function EconomyRecovery() {
  const uid = useSession((s) => s.user?.id ?? '')
  const pending = usePendingIntent(uid)
  const seen = useRef('')
  useEffect(() => {
    if (!uid || seen.current === uid) return
    seen.current = uid
    if (pending)
      toast(
        {
          tone: 'info',
          title: 'Есть незавершённая операция с Ауронами',
          description: 'Откройте «Ауроны» в меню профиля и проверьте результат.',
        },
        8000,
      )
  }, [uid, pending])
  return null
}

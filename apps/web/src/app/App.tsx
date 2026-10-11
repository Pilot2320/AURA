import { RouterProvider } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { useAppearance } from '@/features/appearance-settings'
import { Toaster } from '@/shared/ui'
import { AppearanceSync } from './providers/AppearanceSync'
import { NotificationSync } from './providers/NotificationSync'
import { QueryProvider } from './providers/QueryProvider'
import { RealtimeSync } from './providers/RealtimeSync'
import { UnreadSync } from './providers/UnreadSync'
import { VoiceSync } from './providers/VoiceSync'
import { router } from './router/router'
import './styles/index.css'

/** Настройка «Анимации» → режим Motion: как в системе, всегда без перемещений или всегда полностью */
const reducedMotion = { system: 'user', reduced: 'always', full: 'never' } as const

export function App() {
  const motion = useAppearance((s) => s.motion)
  return (
    <QueryProvider>
      {/* user: при системной настройке «уменьшить движение» Motion убирает перемещения */}
      <MotionConfig reducedMotion={reducedMotion[motion]}>
        <AppearanceSync />
        <RealtimeSync />
        <NotificationSync />
        <UnreadSync />
        <VoiceSync />
        <RouterProvider router={router} />
        <Toaster />
      </MotionConfig>
    </QueryProvider>
  )
}

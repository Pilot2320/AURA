import { RouterProvider } from '@tanstack/react-router'
import { LazyMotion, MotionConfig } from 'motion/react'
import { useAppearance } from '@/features/appearance-settings/model'
import { CookieNotice } from '@/features/privacy/ui/CookieNotice'
import { Toaster } from '@/shared/ui'
import { AppearanceSync } from './providers/AppearanceSync'
import { QueryProvider } from './providers/QueryProvider'
import { ViewportSync } from './providers/ViewportSync'
import { router } from './router/router'
import './styles/index.css'

/** Настройка «Анимации» → режим Motion: как в системе, всегда без перемещений или всегда полностью */
const reducedMotion = { system: 'user', reduced: 'always', full: 'never' } as const

/** Набор возможностей Motion грузится отдельным файлом — стартовый код меньше (см. shared/lib/motion/features) */
const motionFeatures = () => import('@/shared/lib/motion/features').then((m) => m.default)

export function App() {
  const motion = useAppearance((s) => s.motion)
  return (
    <QueryProvider>
      {/* user: при системной настройке «уменьшить движение» Motion убирает перемещения */}
      <MotionConfig reducedMotion={reducedMotion[motion]}>
        <LazyMotion features={motionFeatures} strict>
          <AppearanceSync />
          <ViewportSync />
          <RouterProvider router={router} />
          <CookieNotice />
          <Toaster />
        </LazyMotion>
      </MotionConfig>
    </QueryProvider>
  )
}

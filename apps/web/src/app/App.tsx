import { RouterProvider } from '@tanstack/react-router'
import { MotionConfig } from 'motion/react'
import { Toaster } from '@/shared/ui'
import { AppearanceSync } from './providers/AppearanceSync'
import { QueryProvider } from './providers/QueryProvider'
import { RealtimeSync } from './providers/RealtimeSync'
import { router } from './router/router'
import './styles/index.css'

export function App() {
  return (
    <QueryProvider>
      {/* reducedMotion="user": при системной настройке «уменьшить движение» Motion убирает перемещения */}
      <MotionConfig reducedMotion="user">
        <AppearanceSync />
        <RealtimeSync />
        <RouterProvider router={router} />
        <Toaster />
      </MotionConfig>
    </QueryProvider>
  )
}

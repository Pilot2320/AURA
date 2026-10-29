import { type ComponentType, lazy } from 'react'
import type { IconName } from '@/shared/ui'

/** Что получает мини-приложение: в каком чате открыто и как закрыть панель */
export interface MiniAppProps {
  chatId: string
  onClose: () => void
}

export interface MiniApp {
  id: string
  title: string
  description: string
  icon: IconName
  /** Код приложения грузится, только когда его открыли */
  App: ComponentType<MiniAppProps>
}

/**
 * Мини-приложения в чате (кнопка в шапке лички или канала). Новое приложение = папка в apps/ и строка здесь.
 * Данные — на сервере AURA, у каждого чата свои (общие для его участников)
 */
export const miniApps: MiniApp[] = [
  {
    id: 'places',
    title: 'Места',
    description: 'Общий список мест, куда хочется сходить: фото, оценки, планы',
    icon: 'pin',
    App: lazy(() => import('../apps/places/PlacesApp')),
  },
]

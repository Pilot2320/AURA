import { useSyncExternalStore } from 'react'

/** Сенсорный экран без наведения — телефон или планшет */
export const TOUCH_QUERY = '(hover: none) and (pointer: coarse)'

/** Совпадает ли медиазапрос сейчас; обновляется при изменении (поворот, подключили мышь) */
export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

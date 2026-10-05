import type { TargetAndTransition, Transition, Variants } from 'motion/react'

/**
 * Единая система движения. Значения совпадают с CSS-токенами --dur-* и --ease-* в design-tokens.
 * Стиль — резкий и собранный: короткие длительности, пружины без «желе».
 * Режим «уменьшить движение» включён глобально через <MotionConfig reducedMotion="user"> в app.
 */
type Bezier = [number, number, number, number]

export const dur = { fast: 0.12, base: 0.22, slow: 0.42 } as const

export const ease = {
  out: [0.2, 0.8, 0.2, 1] as Bezier,
  snap: [0.3, 1.3, 0.4, 1] as Bezier,
} as const

export const spring = {
  /** Кнопки, переключатели, индикаторы — быстро и с лёгким дожимом */
  snappy: { type: 'spring', stiffness: 520, damping: 34, mass: 0.8 },
  /** Панели и смена высоты — мягче */
  soft: { type: 'spring', stiffness: 280, damping: 32 },
} satisfies Record<string, Transition>

/** Появление снизу и уход вверх: сообщения, карточки, формы */
export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } },
  exit: { opacity: 0, y: -8, transition: { duration: dur.fast, ease: ease.out } },
}

/** Каскад для списков: дети появляются по очереди */
export const stagger = (step = 0.05, delay = 0): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: step, delayChildren: delay } },
})

/** Тряска при ошибке — короткая и резкая */
export const shake: TargetAndTransition = {
  x: [0, -8, 7, -5, 4, -2, 0],
  transition: { duration: 0.36, ease: 'linear' },
}

export { spawnBurst } from './burst'
export { usePointerTilt } from './usePointerTilt'

import { m as motion } from 'motion/react'
import { dur, ease } from '@/shared/lib/motion'

/** Буквы AURA: рубленые, наклонные, «A» без перекладины. Из packages/design-tokens/brand/aura-logo-*.svg */
const A = 'M0 60 L22 0 L38 0 L60 60 L45 60 L30 17 L15 60 Z'
const U = 'M0 0 L14 0 L14 44 L19 48 L41 48 L46 44 L46 0 L60 0 L60 50 L50 60 L10 60 L0 50 Z'
const R =
  'M0 0 L48 0 L58 10 L58 27 L50 34 L60 60 L45 60 L37 36 L14 36 L14 60 L0 60 Z M14 12 L41 12 L44 15 L44 21 L41 24 L14 24 Z'

const letters = [
  { d: A, x: 0 },
  { d: U, x: 75.7 },
  { d: R, x: 151.3 },
  { d: A, x: 227 },
]

/** Надпись AURA. intro — буквы появляются по очереди после сборки эмблемы. */
export function Wordmark({ height = 20, intro = false }: { height?: number; intro?: boolean }) {
  return (
    <svg viewBox="-12 0 293 53" height={height} width={(height * 293) / 53} role="img" aria-label="AURA">
      {letters.map((l, i) => (
        <motion.g
          // biome-ignore lint/suspicious/noArrayIndexKey: порядок букв статичен
          key={i}
          initial={intro ? { opacity: 0, y: 14 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: dur.slow, ease: ease.out, delay: intro ? 0.9 + i * 0.07 : 0 }}
        >
          <path
            d={l.d}
            transform={`translate(${l.x} 0) scale(0.88) skewX(-12)`}
            fillRule="evenodd"
            style={{ fill: 'var(--text)' }}
          />
        </motion.g>
      ))}
    </svg>
  )
}

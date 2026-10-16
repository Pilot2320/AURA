import { type MotionProps, m as motion } from 'motion/react'
import { useId } from 'react'
import { cn } from '@/shared/lib'

/** Геометрия ворона (Хугин/Мунин) — из packages/design-tokens/brand/aura-emblem.svg */
const RAVEN_BODY = 'M12 48 L22 30 L48 27.5 L60 33.5 L98 46.5 L106 54 L96 52.5 L66 56 L54 63 L40 96 L30 66 Z'
const RAVEN_FACETS = 'M12 48 L22 30 L31 47 Z M30 66 L43 62 L40 96 Z'
const RAVEN_EYE = 'M33 38.5 L53 42.5 L36 46.5 Z'
const BEAK_GAP = 'M66 46.8 L95 50.6 L66 49 Z'
const CHEVRON = 'M252 48 L300 96 L348 48 L348 78 L300 126 L252 78 Z'

/**
 * Клинок: две грани с ребром посередине, фаски по кромкам, дол (желобок) у основания,
 * острое остриё. Сверху — гарда-ромб с камнем в цвет глаз, её концы уходят под крылья.
 */
const BLADE = {
  outline: 'M276 234 L324 234 L317 372 L300 432 L283 372 Z',
  left: 'M276 234 L300 234 L300 432 L283 372 Z',
  right: 'M300 234 L324 234 L317 372 L300 432 Z',
  bevelLeft: 'M276 234 L281 234 L287 370 L300 418 L300 432 L283 372 Z',
  bevelRight: 'M319 234 L324 234 L317 372 L300 432 L300 418 L313 370 Z',
  fuller: 'M296 244 L304 244 L303 332 L300 342 L297 332 Z',
}
const GUARD = {
  top: 'M254 230 L300 213 L346 230 Z',
  bottom: 'M254 230 L346 230 L300 247 Z',
  gem: 'M300 221 L308 230 L300 239 L292 230 Z',
}

const ravens = [
  { side: 'r', transform: 'translate(384 150) rotate(22) scale(3) translate(-40 -50)', dir: 1 },
  { side: 'l', transform: 'translate(216 150) scale(-1 1) rotate(22) scale(3) translate(-40 -50)', dir: -1 },
] as const

/** Тайминг сборки (секунды) — общий для частей эмблемы */
const T = { ravens: 0, blade: 0.28, chevron: 0.52, impact: 0.66, eyes: 0.8, gleam: 1.05 }

interface EmblemProps {
  /** Ширина в px; высота по пропорции 600×440 */
  size?: number
  /** Анимация сборки: вороны влетают, клинок выдвигается, шеврон бьёт сверху, глаза загораются */
  intro?: boolean
  /** Жизнь после сборки: блик пробегает по клинку, глаза медленно пульсируют */
  alive?: boolean
  /** Пауза между бликами по клинку, секунды (загрузчик — чаще, герой — реже) */
  gleamEvery?: number
  className?: string
}

/** Полная гранёная эмблема «Клинок» для крупных размеров. Для малых — Logo. */
export function Emblem({
  size = 240,
  intro = false,
  alive = false,
  gleamEvery = 5.5,
  className,
}: EmblemProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const id = (name: string) => `${uid}-${name}`

  const ravenIn = (dir: 1 | -1, delay: number): MotionProps =>
    intro
      ? {
          initial: { opacity: 0, x: 200 * dir, y: -30, rotate: 28 * dir, scale: 0.8, filter: 'blur(10px)' },
          animate: { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1, filter: 'blur(0px)' },
          transition: { type: 'spring', stiffness: 170, damping: 19, delay },
        }
      : {}

  const bladeIn: MotionProps = intro
    ? {
        initial: { opacity: 0, y: 120, filter: 'blur(8px)' },
        animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
        transition: { type: 'spring', stiffness: 210, damping: 22, delay: T.blade },
      }
    : {}

  const chevronIn: MotionProps = intro
    ? {
        initial: { opacity: 0, y: -130, scale: 1.5 },
        animate: { opacity: 1, y: 0, scale: 1 },
        transition: { type: 'spring', stiffness: 520, damping: 26, delay: T.chevron },
      }
    : {}

  const eyesIn: MotionProps = intro
    ? {
        initial: { opacity: 0 },
        animate: { opacity: [0, 1, 0.3, 1] },
        transition: { delay: T.eyes, duration: 0.5 },
      }
    : {}

  /** Свечение глаз: размытая копия глаза медленно дышит */
  const eyeGlow: MotionProps = {
    initial: { opacity: 0 },
    animate: { opacity: [0, 0.9, 0.45, 0.9] },
    transition: {
      delay: intro ? T.eyes + 0.3 : 0,
      duration: 3.2,
      times: [0, 0.15, 0.6, 1],
      repeat: Number.POSITIVE_INFINITY,
      repeatType: 'mirror',
    },
  }

  return (
    <svg
      viewBox="0 0 600 440"
      width={size}
      height={(size * 440) / 600}
      role="img"
      aria-label="AURA"
      className={cn('emblem', className)}
    >
      <defs>
        <linearGradient id={id('steel-l')} gradientUnits="userSpaceOnUse" x1="276" y1="234" x2="300" y2="432">
          <stop offset="0" style={{ stopColor: 'var(--blade-hi)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--blade-mid)' }} />
          <stop offset="1" style={{ stopColor: 'var(--blade-hi)' }} />
        </linearGradient>
        <linearGradient id={id('steel-r')} gradientUnits="userSpaceOnUse" x1="324" y1="234" x2="300" y2="432">
          <stop offset="0" style={{ stopColor: 'var(--blade-mid)' }} />
          <stop offset="0.6" style={{ stopColor: 'var(--blade-lo)' }} />
          <stop offset="1" style={{ stopColor: 'var(--blade-mid)' }} />
        </linearGradient>
        <linearGradient id={id('gleam')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id('impact')}>
          <stop offset="0" style={{ stopColor: 'var(--accent)' }} stopOpacity="0.9" />
          <stop offset="1" style={{ stopColor: 'var(--accent)' }} stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('blade')}>
          <path d={BLADE.outline} />
        </clipPath>
        <filter id={id('glow')} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      {/* Вспышка от удара шеврона */}
      {intro && (
        <motion.ellipse
          cx="300"
          cy="190"
          rx="230"
          ry="170"
          fill={`url(#${id('impact')})`}
          initial={{ opacity: 0, scale: 0.3 }}
          animate={{ opacity: [0, 0.85, 0], scale: [0.3, 1.1, 1.4] }}
          transition={{ delay: T.impact, duration: 0.8, ease: 'easeOut' }}
        />
      )}

      <motion.g {...bladeIn}>
        <path d={BLADE.left} fill={`url(#${id('steel-l')})`} />
        <path d={BLADE.right} fill={`url(#${id('steel-r')})`} />
        <path d={BLADE.bevelLeft} style={{ fill: 'var(--blade-hi)' }} opacity="0.85" />
        <path d={BLADE.bevelRight} style={{ fill: 'var(--blade-mid)' }} opacity="0.9" />
        <path d={BLADE.fuller} style={{ fill: 'var(--blade-lo)' }} opacity="0.75" />
        <path d={GUARD.top} style={{ fill: 'var(--blade-hi)' }} />
        <path d={GUARD.bottom} style={{ fill: 'var(--blade-lo)' }} />
        {alive && (
          <motion.path
            d={GUARD.gem}
            filter={`url(#${id('glow')})`}
            style={{ fill: 'var(--accent)' }}
            {...eyeGlow}
          />
        )}
        <path d={GUARD.gem} style={{ fill: 'var(--accent)' }} />
        {(intro || alive) && (
          <g clipPath={`url(#${id('blade')})`}>
            <g transform="rotate(-24 300 320)">
              <motion.rect
                x="240"
                y="130"
                width="120"
                height="44"
                fill={`url(#${id('gleam')})`}
                initial={{ y: -60 }}
                animate={{ y: 330 }}
                transition={{
                  delay: intro ? T.gleam : 1,
                  duration: 0.9,
                  ease: [0.4, 0, 0.2, 1],
                  repeat: alive ? Number.POSITIVE_INFINITY : 0,
                  repeatDelay: gleamEvery,
                }}
              />
            </g>
          </g>
        )}
      </motion.g>

      <motion.path d={CHEVRON} style={{ fill: 'var(--accent)' }} {...chevronIn} />

      {ravens.map((r, i) => {
        const maskId = id(`mask-${r.side}`)
        return (
          <motion.g key={r.side} {...ravenIn(r.dir, T.ravens + i * 0.07)}>
            <g transform={r.transform}>
              <mask id={maskId} maskUnits="userSpaceOnUse" x="-20" y="-20" width="160" height="160">
                <rect x="-20" y="-20" width="160" height="160" fill="#fff" />
                <path d={BEAK_GAP} fill="#000" />
              </mask>
              <path
                d={RAVEN_BODY}
                mask={`url(#${maskId})`}
                strokeWidth={1.33}
                strokeLinejoin="miter"
                paintOrder="stroke"
                style={{ fill: 'var(--emblem-fill)', stroke: 'var(--emblem-gap)' }}
              />
              <path d={RAVEN_FACETS} mask={`url(#${maskId})`} style={{ fill: 'var(--emblem-facet)' }} />
              {alive && (
                <motion.path
                  d={RAVEN_EYE}
                  filter={`url(#${id('glow')})`}
                  style={{ fill: 'var(--accent)' }}
                  {...eyeGlow}
                />
              )}
              <motion.path d={RAVEN_EYE} style={{ fill: 'var(--accent)' }} {...eyesIn} />
            </g>
          </motion.g>
        )
      })}
    </svg>
  )
}

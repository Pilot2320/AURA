import { useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { useEffect } from 'react'

/**
 * Наклон в 3D вслед за курсором: элемент «смотрит» на указатель. Значения — motion values,
 * поэтому React не перерисовывается. При «уменьшить движение» наклона нет.
 * Родителю нужна перспектива (perspective: 1000px).
 */
export function usePointerTilt(maxDeg = 8) {
  const reduce = useReducedMotion()
  const px = useMotionValue(0)
  const py = useMotionValue(0)

  useEffect(() => {
    if (reduce) return
    const onMove = (e: PointerEvent) => {
      px.set((e.clientX / window.innerWidth) * 2 - 1)
      py.set((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  }, [reduce, px, py])

  const smooth = { stiffness: 120, damping: 18, mass: 0.6 }
  const rotateY = useSpring(
    useTransform(px, (v) => v * maxDeg),
    smooth,
  )
  const rotateX = useSpring(
    useTransform(py, (v) => -v * maxDeg),
    smooth,
  )
  return { rotateX, rotateY }
}

import type { PointerEvent } from 'react'

/**
 * Фирменный отклик на нажатие: из точки клика расходится ромб-вспышка.
 * Вешается на onPointerDown любой кнопки. Элементу нужны position: relative и overflow: hidden
 * (или clip-path), стиль самой вспышки — .burst в components.css.
 * При «уменьшить движение» вспышки нет.
 */
export function spawnBurst(e: PointerEvent<HTMLElement>) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const host = e.currentTarget
  const rect = host.getBoundingClientRect()
  const burst = document.createElement('span')
  burst.className = 'burst'
  burst.style.left = `${e.clientX - rect.left}px`
  burst.style.top = `${e.clientY - rect.top}px`
  burst.style.setProperty('--burst-size', `${Math.max(rect.width, rect.height) * 2.4}px`)
  burst.addEventListener('animationend', () => burst.remove(), { once: true })
  host.append(burst)
}

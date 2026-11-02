import type { PointerEvent } from 'react'
import { type InterfacePack, isInterfacePack } from '../interfacePacks'

/**
 * Фирменный отклик на нажатие: из точки клика расходится ромб-вспышка.
 * Вешается на onPointerDown любой кнопки. Элементу нужны position: relative и overflow: hidden
 * (или clip-path), стиль самой вспышки — .burst в components.css.
 * При «уменьшить движение» вспышки нет.
 */
export function spawnBurst(e: PointerEvent<HTMLElement>, preview?: InterfacePack | null) {
  if (
    document.hidden ||
    document.documentElement.dataset.motion === 'reduced' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const host = e.currentTarget
  if (host.querySelectorAll('.burst').length >= 3) return
  const rect = host.getBoundingClientRect()
  const burst = document.createElement('span')
  burst.className = 'burst'
  const selected = preview === undefined ? document.documentElement.dataset.animationPack : preview
  if (isInterfacePack(selected)) burst.dataset.effect = selected
  burst.style.left = `${e.clientX - rect.left}px`
  burst.style.top = `${e.clientY - rect.top}px`
  burst.style.setProperty('--burst-size', `${Math.max(rect.width, rect.height) * 2.4}px`)
  burst.addEventListener('animationend', () => burst.remove(), { once: true })
  burst.addEventListener('animationcancel', () => burst.remove(), { once: true })
  host.append(burst)
}

import { useRouterState } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { useEffect } from 'react'
import { usePlayerCard } from '../model/playerCardStore'
import { PlayerCard } from './PlayerCard'

/**
 * Место карточки игрока в каркасе. Переход на другую страницу карточку закрывает.
 * Нажатие на любую аватарку игрока (data-card-user) открывает его карточку — и в ссылках (список личек,
 * эфиры): аватар — профиль, остальная строка — переход. Внутри [data-no-card] (своё меню, сама карточка,
 * настройки) — как обычно. В клане карточка показывает роль в нём
 */
export function PlayerCardHost() {
  const card = usePlayerCard((s) => s.card)
  const open = usePlayerCard((s) => s.open)
  const close = usePlayerCard((s) => s.close)
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-card-user]')
      const userId = el?.dataset.cardUser
      if (!el || !userId || el.closest('[data-no-card]')) return
      e.preventDefault()
      e.stopPropagation()
      open(userId, el, window.location.pathname.match(/^\/g\/([^/]+)/)?.[1])
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [open])
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  useEffect(() => {
    if (pathname) close()
  }, [pathname, close])
  return (
    <AnimatePresence>
      {card && <PlayerCard key={`${card.userId}-${card.anchor.top}`} card={card} />}
    </AnimatePresence>
  )
}

import { useRouterState } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { useEffect } from 'react'
import { usePlayerCard } from '../model/playerCardStore'
import { PlayerCard } from './PlayerCard'

/** Место карточки игрока в каркасе. Переход на другую страницу карточку закрывает. */
export function PlayerCardHost() {
  const card = usePlayerCard((s) => s.card)
  const close = usePlayerCard((s) => s.close)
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

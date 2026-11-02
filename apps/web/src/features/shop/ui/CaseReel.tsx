import type { ShopItem } from '@aura/contracts'
import { useEffect, useState } from 'react'
import { ItemArt } from '@/entities/shop'
import { useAppearance } from '@/features/appearance-settings/model'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { Button } from '@/shared/ui'
import './CaseReel.css'
export function CaseReel({ award, pool, onDone }: { award: ShopItem; pool: ShopItem[]; onDone: () => void }) {
  const mode = useAppearance((s) => s.motion)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const animate = mode !== 'reduced' && (mode !== 'system' || !reduced)
  const [started, setStarted] = useState(false)
  const [done, setDone] = useState(!animate)
  useEffect(() => {
    if (done || !animate) {
      if (!animate) setDone(true)
      onDone()
      return
    }
    if (!started) {
      let second = 0
      const first = requestAnimationFrame(() => {
        second = requestAnimationFrame(() => setStarted(true))
      })
      return () => { cancelAnimationFrame(first); cancelAnimationFrame(second) }
    }
    const finish = () => {
      setDone(true)
      onDone()
    }
    const hidden = () => {
      if (document.hidden) finish()
    }
    const timer = setTimeout(finish, 3400)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [done, animate, started, onDone])
  const choices = pool.length ? pool : [award]
  // Decorative travel only. The stop is always the award already committed by the API.
  const cards = Array.from({ length: 25 }, (_, i) => ({
    slot: `slot-${i}`,
    item: i === 20 ? award : (choices[i % choices.length] ?? award),
  }))
  return (
    <div className="case-reel" data-finished={done || !animate}>
      <div className="case-reel__window" aria-hidden="true">
        <i className="case-reel__pointer" />
        <div
          className="case-reel__track"
          data-started={started || done || !animate}
          data-instant={done || !animate}
          onTransitionEnd={(event) => {
            if (event.target === event.currentTarget && event.propertyName === 'transform') {
              setDone(true)
              onDone()
            }
          }}
        >
          {cards.map(({ item, slot }) => (
            <div className="case-reel__card" key={slot}>
              <ItemArt item={item} compact />
              <span>{item.name}</span>
            </div>
          ))}
        </div>
      </div>
      {!done && animate && (
        <Button
          variant="ghost"
          onClick={() => {
            setDone(true)
            onDone()
          }}
        >
          Показать награду
        </Button>
      )}
      <p role="status">
        {done || !animate
          ? 'Твоя награда'
          : 'Открываем кейс…'}
      </p>
    </div>
  )
}

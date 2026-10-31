import type { EquippedItem } from '@aura/contracts'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { useSession } from '@/entities/session'
import { knownRenderer, PetVisual, shopQueries } from '@/entities/shop'
import { ShopDialog } from '@/features/shop/ui/ShopDialog'
import { Button, Icon, toast } from '@/shared/ui'
import { usePetAttention } from '../model/usePetAttention'
import { usePetEnvironment } from '../model/usePetEnvironment'
import { usePetInteraction } from '../model/usePetInteraction'
import { usePetPlacement } from '../model/usePetPlacement'
import { PetPlayground } from './PetPlayground'
import './pet.css'

export function PetCompanion() {
  const uid = useSession((s) => s.user?.id ?? '')
  const inventory = useInfiniteQuery(shopQueries.inventory(uid))
  const owned = inventory.data?.pages[0]
  const item = owned?.equipped.find((i) => i.category === 'pet')
  if (!uid || !owned?.preferences.petsEnabled || !item || !knownRenderer(item)?.species) return null
  return <OwnedPet key={`${uid}:${item.inventoryId}`} item={item} />
}
function OwnedPet({ item }: { item: EquippedItem }) {
  const active = usePetEnvironment()
  const [details, setDetails] = useState(false)
  const [collapsed, setCollapsed] = useState(false)
  const [focusToken, setFocusToken] = useState(0)
  const closeDetails = () => {
    setDetails(false)
    setFocusToken((value) => value + 1)
  }
  return (
    <>
      <FloatingPet
        item={item}
        active={active && !details}
        focusToken={focusToken}
        onDetails={() => setDetails(true)}
        collapsed={collapsed}
        onExpand={() => setCollapsed(false)}
      />
      {details && (
        <ShopDialog title={item.name} onClose={closeDetails}>
          <PetPlayground item={item} />
          <p className="shop-note">
            Питомца можно перетащить или переместить стрелками, когда он в фокусе. При открытой клавиатуре и
            поверх окон он временно скрывается.
          </p>
          <div className="shop-actions">
            <Button
              icon="chevronDown"
              onClick={() => {
                setCollapsed(true)
                closeDetails()
              }}
            >
              Свернуть питомца
            </Button>
          </div>
          <Link
            to="/shop"
            search={{ tab: 'inventory' }}
            className="pet-inventory-link"
            onClick={() => setDetails(false)}
          >
            Экипировка и видимость питомцев
          </Link>
        </ShopDialog>
      )}
    </>
  )
}
function FloatingPet({
  item,
  active,
  focusToken,
  onDetails,
  collapsed,
  onExpand,
}: {
  item: EquippedItem
  active: boolean
  focusToken: number
  onDetails: () => void
  collapsed: boolean
  onExpand: () => void
}) {
  const place = usePetPlacement(collapsed, active)
  const compact = collapsed || place.compact
  const pet = usePetInteraction(item, active && !compact)
  useEffect(() => {
    if (pet.notice) toast({ tone: 'info', title: pet.notice })
  }, [pet.notice])
  const drag = useRef<{ startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null)
  const suppressClick = useRef(false)
  useEffect(() => {
    if (!active) {
      drag.current = null
      place.dragging.current = false
      suppressClick.current = false
    }
  }, [active, place.dragging])
  const restore = useRef<HTMLButtonElement>(null)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const attention = usePetAttention(active && !!place.point && pet.animate && !compact, restore, pet.eyesRef)
  const focusRestore = useRef(false)
  const focusedToken = useRef(0)
  useEffect(() => {
    const target = focusedToken.current !== focusToken && !compact ? menuTrigger.current : restore.current
    if ((focusRestore.current || focusedToken.current !== focusToken) && target) {
      target.focus({ preventScroll: true })
      focusRestore.current = false
      focusedToken.current = focusToken
    }
  })
  const pointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !place.point) return
    drag.current = { startX: event.clientX, startY: event.clientY, ...place.point, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const pointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (!current) return pet.gaze(event)
    const dx = event.clientX - current.startX
    const dy = event.clientY - current.startY
    if (Math.hypot(dx, dy) > 7) {
      current.moved = true
      place.dragging.current = true
      pet.cancelClick()
      place.move({ x: current.x + dx, y: current.y + dy })
    }
  }
  const pointerEnd = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    suppressClick.current = drag.current?.moved ?? false
    if (event.type === 'pointercancel') suppressClick.current = true
    drag.current = null
    place.dragging.current = false
    place.settle()
  }
  if (!active || !place.point || !pet.renderer?.species) return null
  return (
    <aside
      className="pet-companion"
      data-pet-companion
      data-collapsed={compact}
      aria-label={`Питомец: ${item.name}`}
      style={{ left: place.point.x, top: place.point.y }}
    >
      {compact ? (
        <button
          ref={restore}
          type="button"
          className="pet-companion__restore surface-soft"
          aria-label={place.compact ? 'Открыть питомца' : 'Развернуть питомца'}
          onClick={() => {
            if (place.compact) return onDetails()
            onExpand()
            focusRestore.current = true
          }}
        >
          <PetVisual definition={item.definition} species={pet.renderer.species} rarity={item.rarity} />
        </button>
      ) : (
        <>
          <button
            ref={restore}
            type="button"
            className="pet-companion__animal"
            aria-label={`Погладить: ${item.name}`}
            title="Погладить · двойное нажатие — голос · можно перетащить"
            onPointerDown={pointerDown}
            onPointerMove={pointerMove}
            onPointerUp={pointerEnd}
            onPointerCancel={pointerEnd}
            onPointerLeave={pet.resetGaze}
            onClick={(e) => {
              if (suppressClick.current) {
                suppressClick.current = false
                return
              }
              pet.click(e)
            }}
            onKeyDown={(e) => {
              const steps: Record<string, [number, number]> = {
                ArrowLeft: [-24, 0],
                ArrowRight: [24, 0],
                ArrowUp: [0, -24],
                ArrowDown: [0, 24],
              }
              const step = steps[e.key]
              if (step && place.point) {
                e.preventDefault()
                pet.cancelClick()
                place.settle({ x: place.point.x + step[0], y: place.point.y + step[1] })
              }
            }}
            data-mood={pet.mood}
          >
            <div ref={attention} className="pet-companion__attention">
              <PetVisual
                definition={item.definition}
                species={pet.renderer.species}
                rarity={item.rarity}
                mood={pet.mood}
                animate={pet.animate}
                eyesRef={pet.eyesRef}
                reaction={pet.reaction}
              />
            </div>
          </button>
          <button
            ref={menuTrigger}
            type="button"
            className="pet-companion__menu-toggle"
            aria-label="Управление питомцем"
            aria-haspopup="dialog"
            onClick={onDetails}
          >
            <Icon name="plus" size={16} />
          </button>
        </>
      )}
    </aside>
  )
}

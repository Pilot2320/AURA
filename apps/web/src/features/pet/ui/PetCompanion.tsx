import type { EquippedItem } from '@aura/contracts'
import { useInfiniteQuery } from '@tanstack/react-query'
import { type PointerEvent, useEffect, useRef } from 'react'
import { useSession } from '@/entities/session'
import { knownRenderer, PetVisual, shopQueries } from '@/entities/shop'
import { toast } from '@/shared/ui'
import { petTransform } from '../model/travel'
import { usePetAttention } from '../model/usePetAttention'
import { usePetEnvironment } from '../model/usePetEnvironment'
import { usePetInteraction } from '../model/usePetInteraction'
import { usePetPlacement } from '../model/usePetPlacement'
import { usePetRoaming } from '../model/usePetRoaming'
import { usePetTravel } from '../model/usePetTravel'
import './pet.css'

export function PetCompanion() {
  const uid = useSession((s) => s.user?.id ?? '')
  const inventory = useInfiniteQuery(shopQueries.inventory(uid))
  const owned = inventory.data?.pages[0]
  const item = owned?.equipped.find((i) => i.category === 'pet')
  if (!uid || !owned?.preferences.petsEnabled || !item || !knownRenderer(item)?.species) return null
  return <FloatingPet key={`${uid}:${item.inventoryId}`} item={item} />
}
function FloatingPet({ item }: { item: EquippedItem }) {
  const active = usePetEnvironment()
  const place = usePetPlacement(active)
  const pet = usePetInteraction(item, active)
  const travel = usePetTravel(place, active, pet.animate && !place.compact)
  usePetRoaming(place, active && !!place.point && pet.animate && !place.compact, pet.mood)
  const button = useRef<HTMLButtonElement>(null)
  const attention = usePetAttention(
    active && !!place.point && pet.animate && !place.compact && !travel.moving,
    button,
    pet.eyesRef,
  )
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
  const pointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !event.isPrimary || !place.point) return
    drag.current = { startX: event.clientX, startY: event.clientY, ...place.point, moved: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const pointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current
    if (!current) return pet.gaze(event)
    const dx = event.clientX - current.startX,
      dy = event.clientY - current.startY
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
      ref={travel.ref}
      className="pet-companion"
      data-pet-companion
      data-collapsed={place.compact}
      data-size={place.small ? 'small' : 'large'}
      data-travelling={travel.moving || undefined}
      aria-label={`Питомец: ${item.name}`}
      style={{ transform: petTransform(place.point) }}
    >
      <button
        ref={button}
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
            mood={travel.moving ? 'idle' : pet.mood}
            animate={pet.animate && !place.compact && !travel.moving}
            grounded
            eyesRef={pet.eyesRef}
            reaction={pet.reaction}
          />
        </div>
      </button>
    </aside>
  )
}

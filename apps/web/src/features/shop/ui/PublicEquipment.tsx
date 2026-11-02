import type { EquippedItem } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '@/entities/session'
import { categoryNames, ItemArt, shopQueries } from '@/entities/shop'
import { PetPlayground } from '@/features/pet/ui/PetPlayground'
import { ShopDialog } from './ShopDialog'

export function PublicEquipment({ userId }: { userId: string }) {
  const viewer = useSession((s) => s.user?.id ?? '')
  const appearance = useQuery(shopQueries.appearance(viewer, userId))
  const [preview, setPreview] = useState<EquippedItem | null>(null)
  if (!appearance.data?.equipped.length) return null
  return (
    <section className="profile__block profile__block--wide">
      <h2>Коллекция на мне</h2>
      <div className="shop-equipped-public">
        {appearance.data.equipped.map((item) => (
          <div key={item.inventoryId} className="shop-equipped-public__item" title={item.name}>
            {item.category === 'pet' ? (
              <button
                type="button"
                className="pet-public-preview"
                aria-label={`Посмотреть питомца: ${item.name}`}
                onClick={() => setPreview(item)}
              >
                <ItemArt item={item} compact />
              </button>
            ) : (
              <ItemArt item={item} compact />
            )}
            <div>
              <b>{item.name}</b>
              <small>{categoryNames[item.category]}</small>
            </div>
          </div>
        ))}
      </div>
      {preview && (
        <ShopDialog title={preview.name} onClose={() => setPreview(null)}>
          <PetPlayground item={preview} />
        </ShopDialog>
      )}
    </section>
  )
}

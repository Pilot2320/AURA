import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { categoryNames, ItemArt, shopQueries } from '@/entities/shop'

export function PublicEquipment({ userId }: { userId: string }) {
  const viewer = useSession((s) => s.user?.id ?? '')
  const appearance = useQuery(shopQueries.appearance(viewer, userId))
  if (!appearance.data?.equipped.length) return null
  return (
    <section className="profile__block">
      <h2>Коллекция на мне</h2>
      <div className="shop-equipped-public">
        {appearance.data.equipped.map((item) => (
          <div key={item.inventoryId} className="shop-equipped-public__item">
            <ItemArt item={item} compact />
            <div>
              <b>{item.name}</b>
              <small>{categoryNames[item.category]}</small>
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

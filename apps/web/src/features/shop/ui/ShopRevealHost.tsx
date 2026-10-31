import { Link } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useSession } from '@/entities/session'
import { ItemArt, rarityNames, useShopReveal } from '@/entities/shop'
import { Button } from '@/shared/ui'
import { ShopDialog } from './ShopDialog'

/** This is only the presentation of an item already granted by the server. */
export function ShopRevealHost() {
  const uid = useSession((s) => s.user?.id)
  const receipt = useShopReveal((s) => s.receipt)
  const dismiss = useShopReveal((s) => s.dismiss)
  const dismissPurchase = useShopReveal((s) => s.dismissPurchase)
  useEffect(() => {
    if (!uid) {
      dismiss()
      dismissPurchase()
    }
    return () => {
      dismiss()
      dismissPurchase()
    }
  }, [uid, dismiss, dismissPurchase])
  if (!receipt || receipt.accountId !== uid) return null
  return (
    <ShopDialog key={receipt.key} title="Предмет уже в коллекции" onClose={dismiss}>
      <div className="shop-reveal">
        <ItemArt item={receipt.item} />
        <span className="shop-rarity" data-rarity={receipt.item.rarity}>
          {rarityNames[receipt.item.rarity]}
        </span>
        <h3>{receipt.item.name}</h3>
        <p>Награда сохранена в инвентаре. Закрыть это окно можно в любой момент.</p>
      </div>
      <div className="shop-actions">
        <Button onClick={dismiss}>Продолжить</Button>
        <Link to="/shop" search={{ tab: 'inventory' }} onClick={dismiss} className="btn btn--primary btn--md">
          <span className="btn__label">В инвентарь</span>
        </Link>
      </div>
    </ShopDialog>
  )
}

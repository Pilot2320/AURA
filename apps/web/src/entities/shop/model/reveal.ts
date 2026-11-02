import type { ShopItem } from '@aura/contracts'
import { create } from 'zustand'

type Receipt = {
  accountId: string
  key: string
  inventoryId: string
  item: ShopItem
  caseId?: string
  duplicate?: boolean
  refund?: number
}

/** A presentation of an already saved server award, never an authority for ownership. */
export const useShopReveal = create<{
  receipt: Receipt | null
  purchase: Receipt | null
  show: (receipt: Receipt) => void
  showPurchase: (purchase: Receipt) => void
  dismissPurchase: () => void
  dismiss: () => void
}>((set) => ({
  receipt: null,
  purchase: null,
  show: (receipt) => set({ receipt }),
  showPurchase: (purchase) => set({ purchase }),
  dismissPurchase: () => set({ purchase: null }),
  dismiss: () => set({ receipt: null }),
}))

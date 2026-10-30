import type { ShopItem } from '@aura/contracts'
import { create } from 'zustand'

/** A presentation of an already saved server award, never an authority for ownership. */
export const useShopReveal = create<{
  receipt: { accountId: string; key: string; inventoryId: string; item: ShopItem } | null
  show: (receipt: { accountId: string; key: string; inventoryId: string; item: ShopItem }) => void
  dismiss: () => void
}>((set) => ({ receipt: null, show: (receipt) => set({ receipt }), dismiss: () => set({ receipt: null }) }))

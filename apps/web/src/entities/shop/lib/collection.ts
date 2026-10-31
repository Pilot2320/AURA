import type { EquippedItem, InventoryItem } from '@aura/contracts'

/** Counts only confirmed instances. An equipped instance may be outside the loaded pages. */
export function collectionByItem(items: InventoryItem[], equipped: EquippedItem[]) {
  const instances = new Map<string, EquippedItem>()
  for (const item of [...items, ...equipped]) instances.set(item.inventoryId, item)
  const result = new Map<string, { count: number; available: EquippedItem; worn: boolean }>()
  const wornIds = new Set(equipped.map((item) => item.inventoryId))
  for (const item of instances.values()) {
    const current = result.get(item.itemId)
    result.set(item.itemId, {
      count: (current?.count ?? 0) + 1,
      available: current?.available ?? item,
      worn: !!current?.worn || wornIds.has(item.inventoryId),
    })
  }
  return result
}

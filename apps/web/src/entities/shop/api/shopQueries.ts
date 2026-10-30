import type { EquippedItem, ShopCatalog, ShopInventory } from '@aura/contracts'
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { validCatalog, validEquipped, validInventory } from '../lib/catalog'

export const shopKeys = {
  catalog: ['shop', 'catalog'] as const,
  inventory: (uid: string) => ['shop', uid, 'inventory'] as const,
  appearance: (viewer: string, uid: string) => ['shop', 'appearance', viewer, uid] as const,
}
export const shopQueries = {
  catalog: () =>
    queryOptions({
      queryKey: shopKeys.catalog,
      queryFn: async () => validCatalog(await http<ShopCatalog>('/shop')),
      staleTime: 30_000,
      retry: false,
    }),
  inventory: (uid: string) =>
    infiniteQueryOptions({
      queryKey: shopKeys.inventory(uid),
      enabled: !!uid,
      initialPageParam: undefined as string | undefined,
      queryFn: async ({ pageParam }) =>
        validInventory(
          await http<ShopInventory>(
            `/shop/inventory${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`,
          ),
        ),
      getNextPageParam: (page) => (page.items.length === 100 ? page.items.at(-1)?.inventoryId : undefined),
      staleTime: 0,
      retry: false,
    }),
  appearance: (viewer: string, uid: string) =>
    queryOptions({
      queryKey: shopKeys.appearance(viewer, uid),
      enabled: !!viewer && /^[0-9a-f-]{36}$/i.test(uid),
      queryFn: async () => {
        const result = await http<{ equipped: EquippedItem[] }>(
          `/users/${encodeURIComponent(uid)}/appearance`,
        )
        if (!Array.isArray(result.equipped) || !result.equipped.every(validEquipped))
          throw new Error('Оформление временно недоступно.')
        return result
      },
      staleTime: 60_000,
      retry: false,
    }),
}

import type { EquippedItem, ShopAuditEntry, ShopCatalog, ShopInventory } from '@aura/contracts'
import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { http } from '@/shared/api'
import { validCatalog, validEquipped, validInventory } from '../lib/validation'

export const shopKeys = {
  capabilities: (uid: string) => ['shop', uid, 'capabilities'] as const,
  admin: (uid: string) => ['shop', uid, 'admin'] as const,
  catalog: ['shop', 'catalog'] as const,
  inventory: (uid: string) => ['shop', uid, 'inventory'] as const,
  appearance: (viewer: string, uid: string) => ['shop', 'appearance', viewer, uid] as const,
}
export const shopQueries = {
  capabilities: (uid: string) =>
    queryOptions({
      queryKey: shopKeys.capabilities(uid),
      enabled: !!uid,
      queryFn: async () => {
        const v = await http<{ manageShop: boolean }>('/shop/capabilities')
        if (typeof v?.manageShop !== 'boolean') throw new Error('Права недоступны.')
        return v
      },
      staleTime: 0,
      retry: false,
    }),
  admin: (uid: string) =>
    queryOptions({
      queryKey: shopKeys.admin(uid),
      enabled: !!uid,
      queryFn: async () => validCatalog(await http<ShopCatalog>('/shop/admin')),
      retry: false,
    }),
  audit: (uid: string) =>
    infiniteQueryOptions({
      queryKey: ['shop', uid, 'audit'],
      enabled: !!uid,
      initialPageParam: undefined as string | undefined,
      queryFn: async ({ pageParam }) => {
        const rows = await http<ShopAuditEntry[]>(
          `/shop/admin/audit${pageParam ? `?before=${encodeURIComponent(pageParam)}` : ''}`,
        )
        if (
          !Array.isArray(rows) ||
          rows.some(
            (r) =>
              !r ||
              !/^\d+$/.test(r.id) ||
              typeof r.actor_id !== 'string' ||
              typeof r.action !== 'string' ||
              typeof r.target !== 'string' ||
              !Number.isFinite(Date.parse(r.created_at)),
          )
        )
          throw new Error('Журнал изменений недоступен.')
        return rows
      },
      getNextPageParam: (page) => (page.length === 50 ? page.at(-1)?.id : undefined),
      retry: false,
    }),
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

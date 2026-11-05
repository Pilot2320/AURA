import type { ShopInventory, ShopItem } from '@aura/contracts'

export type GalleryItem = Pick<ShopItem, 'category' | 'definition'>

/** A worn copy takes priority over other copies of the same artwork. */
export function galleryItems(
  catalog: ShopItem[],
  pages: ShopInventory[],
  matches: (item: GalleryItem) => boolean,
) {
  const equipped = pages[0]?.equipped ?? []
  return {
    equipped,
    owned: equipped.find(matches) ?? pages.flatMap((page) => page.items).find(matches),
    sale: catalog.find((item) => item.enabled && matches(item)),
  }
}

export function sameOffer(current: ShopItem | undefined, confirmed: ShopItem) {
  return (
    !!current?.enabled &&
    current.id === confirmed.id &&
    current.revision === confirmed.revision &&
    current.price === confirmed.price
  )
}

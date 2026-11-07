import type { EquippedItem } from '@aura/contracts'

/** Подтверждение относится к выбранному предмету, даже если экипировка обновилась в другом окне. */
export function equipmentSelectionCurrent(
  selected: Pick<EquippedItem, 'inventoryId'>,
  current: Pick<EquippedItem, 'inventoryId'> | undefined,
  remove: boolean,
) {
  const same = selected.inventoryId === current?.inventoryId
  return remove ? same : !same
}

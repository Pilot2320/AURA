import { describe, expect, it } from 'vitest'
import { equipmentSelectionCurrent } from './equipment'

describe('equipment confirmation', () => {
  it('снимает только тот предмет, который был выбран для подтверждения', () => {
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, { inventoryId: 'first' }, true)).toBe(true)
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, { inventoryId: 'second' }, true)).toBe(false)
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, undefined, true)).toBe(false)
  })
  it('разрешает новый выбор и блокирует повторное надевание уже надетого предмета', () => {
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, undefined, false)).toBe(true)
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, { inventoryId: 'second' }, false)).toBe(true)
    expect(equipmentSelectionCurrent({ inventoryId: 'first' }, { inventoryId: 'first' }, false)).toBe(false)
  })
})

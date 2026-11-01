import { describe, expect, it } from 'vitest'
import { percentagePool, percentUnits, poolPercentages } from './percentPool'

describe('case percentages', () => {
  it('converts exact percentages and comma decimals into integer server weights', () => {
    const result = percentagePool([
      { id: 'one', percent: '33,333333' },
      { id: 'two', percent: '66.666667' },
    ])
    expect(result.map((p) => p.weight)).toEqual([33333333, 66666667])
    expect(percentUnits('0.000001')).toBe(1)
    for (const value of ['0', '-1', '101', 'NaN', '1e2', '0.0000001']) expect(percentUnits(value)).toBeNull()
    expect(() => percentagePool([{ id: 'one', percent: '40' }])).toThrow('100%')
  })
  it('preserves the exact original distribution when only metadata is edited', () => {
    const original = [
      { item_id: 'one', weight: 1 },
      { item_id: 'two', weight: 999999999 },
    ]
    const percentages = poolPercentages(original)
    expect(percentages).toEqual(['0.000001', '99.999999'])
    expect(
      percentagePool(
        original.map((p, i) => ({ id: p.item_id, percent: percentages[i] ?? '' })),
        original,
      ),
    ).toBe(original)
    const thirds = poolPercentages([1, 1, 1].map((weight, i) => ({ item_id: String(i), weight })))
    expect(thirds.map(percentUnits).reduce<number>((a, b) => a + (b ?? 0), 0)).toBe(100000000)
    expect(() => poolPercentages([{ item_id: 'one', weight: 0 }])).toThrow()
  })
})

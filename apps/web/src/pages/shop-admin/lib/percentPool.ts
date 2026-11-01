import type { CaseOdds } from '@aura/contracts'

const SCALE = 1_000_000
const TOTAL = 100 * SCALE
export function poolPercentages(pool: CaseOdds['entries']) {
  if (!pool.length) return []
  if (
    pool.length > 500 ||
    pool.some((p) => !Number.isSafeInteger(p.weight) || p.weight <= 0 || p.weight > 1_000_000_000)
  )
    throw new Error('Некорректный состав кейса.')
  const sum = pool.reduce((n, p) => n + p.weight, 0)
  const raw = pool.map((p) => (p.weight / sum) * TOTAL)
  const units = raw.map((p) => Math.max(1, Math.floor(p)))
  let delta = TOTAL - units.reduce((a, b) => a + b, 0)
  const order = raw.map((p, i) => ({ i, rest: p - (units[i] ?? 0) })).sort((a, b) => b.rest - a.rest)
  for (let i = 0; delta !== 0; i++) {
    const at = order[(delta > 0 ? i : order.length - 1 - (i % order.length)) % order.length]?.i
    if (at === undefined) break
    if (delta > 0) {
      units[at] = (units[at] ?? 0) + 1
      delta--
    } else if ((units[at] ?? 0) > 1) {
      units[at] = (units[at] ?? 0) - 1
      delta++
    }
  }
  return units.map((p) => String(p / SCALE))
}
export function percentUnits(value: string) {
  const text = value.trim().replace(',', '.')
  if (!/^\d{1,3}(\.\d{1,6})?$/.test(text)) return null
  const [whole = '', decimal = ''] = text.split('.')
  const units = Number(whole) * SCALE + Number(decimal.padEnd(6, '0'))
  return units > 0 && units <= TOTAL ? units : null
}
export function percentagePool(rows: { id: string; percent: string }[], original: CaseOdds['entries'] = []) {
  const units = rows.map((r) => percentUnits(r.percent))
  if (units.some((n) => n === null) || units.reduce<number>((a, b) => a + (b ?? 0), 0) !== TOTAL)
    throw new Error(
      'Сумма шансов должна быть ровно 100%. У каждого приза — больше 0%, до 6 знаков после запятой.',
    )
  const previous = poolPercentages(original)
  // Editing a price/name must not round an existing server distribution.
  if (
    rows.length === original.length &&
    rows.every((r, i) => r.id === original[i]?.item_id && percentUnits(previous[i] ?? '') === units[i])
  )
    return original
  return rows.map((r, i) => ({ item_id: r.id, weight: units[i] ?? 0 }))
}

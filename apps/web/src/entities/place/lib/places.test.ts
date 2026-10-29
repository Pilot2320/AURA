import type { Place } from '@aura/contracts'
import { describe, expect, it } from 'vitest'
import { cleanPlace, filterPlaces, placeMessage, safeLink, splitPlans } from './places'

const place = (over: Partial<Place>): Place => ({
  id: over.title ?? 'p',
  chatId: 'c',
  title: 'Место',
  category: 'food',
  photos: [],
  status: 'want',
  createdBy: 'me',
  createdAt: '2026-10-01T00:00:00Z',
  updatedAt: '2026-10-01T00:00:00Z',
  ...over,
})

describe('filterPlaces', () => {
  const list = [
    place({ title: 'Ёлки-палки', status: 'visited' }),
    place({ title: 'Кофейня', address: 'Тверская 1' }),
  ]
  it('ищет без учёта регистра и ё', () => {
    expect(filterPlaces(list, 'ЕЛКИ', 'all').map((p) => p.title)).toEqual(['Ёлки-палки'])
    expect(filterPlaces(list, 'тверская', 'all').map((p) => p.title)).toEqual(['Кофейня'])
  })
  it('фильтрует по статусу', () => {
    expect(filterPlaces(list, '', 'want').map((p) => p.title)).toEqual(['Кофейня'])
  })
})

describe('splitPlans', () => {
  it('делит на предстоящие и прошедшие, посещённые не считает', () => {
    const now = Date.parse('2026-10-26T12:00:00Z')
    const { upcoming, past } = splitPlans(
      [
        place({ title: 'b', plannedAt: '2026-10-28T18:00:00Z' }),
        place({ title: 'a', plannedAt: '2026-10-27T18:00:00Z' }),
        place({ title: 'old', plannedAt: '2026-10-20T18:00:00Z' }),
        place({ title: 'done', plannedAt: '2026-10-29T18:00:00Z', status: 'visited' }),
      ],
      now,
    )
    expect(upcoming.map((p) => p.title)).toEqual(['a', 'b'])
    expect(past.map((p) => p.title)).toEqual(['old'])
  })
})

describe('placeMessage', () => {
  it('собирает карточку для чата', () => {
    expect(placeMessage(place({ title: 'Пхали', address: 'Покровка 2', status: 'visited', rating: 4 }))).toBe(
      '🍜 Пхали — Покровка 2\nБыли · ★★★★',
    )
  })
})

describe('безопасность ссылок места', () => {
  it('safeLink пропускает только http(s)', () => {
    expect(safeLink('https://example.com/a')).toBe('https://example.com/a')
    expect(safeLink('javascript:alert(1)')).toBeUndefined()
    expect(safeLink(' JaVaScRiPt:alert(1)')).toBeUndefined()
    expect(safeLink('data:text/html,<script>1</script>')).toBeUndefined()
    expect(safeLink('не ссылка')).toBeUndefined()
  })
  it('cleanPlace выбрасывает опасную ссылку и чужие адреса фото', () => {
    const p = cleanPlace(
      place({
        link: 'javascript:alert(1)',
        photos: [
          { kind: 'image', fileId: 'a', name: 'a', url: '/media/a', sizeBytes: 1, contentType: 'image/png' },
          {
            kind: 'image',
            fileId: 'b',
            name: 'b',
            url: 'javascript:1',
            sizeBytes: 1,
            contentType: 'image/png',
          },
          {
            kind: 'image',
            fileId: 'c',
            name: 'c',
            url: '//evil.example/x',
            sizeBytes: 1,
            contentType: 'image/png',
          },
        ],
      }),
    )
    expect(p.link).toBeUndefined()
    expect(p.photos.map((x) => x.fileId)).toEqual(['a'])
  })
})

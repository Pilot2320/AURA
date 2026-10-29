import type { Place, PlaceCategory, PlaceStatus } from '@aura/contracts'

interface CategoryInfo {
  value: PlaceCategory
  label: string
  emoji: string
}
const OTHER: CategoryInfo = { value: 'other', label: 'Другое', emoji: '📍' }

export const placeCategories: ReadonlyArray<CategoryInfo> = [
  { value: 'food', label: 'Еда', emoji: '🍜' },
  { value: 'coffee', label: 'Кофе', emoji: '☕' },
  { value: 'bar', label: 'Бар', emoji: '🍸' },
  { value: 'fun', label: 'Развлечения', emoji: '🎳' },
  { value: 'nature', label: 'Природа', emoji: '🌲' },
  { value: 'culture', label: 'Культура', emoji: '🎭' },
  OTHER,
]

export const placeStatuses: ReadonlyArray<{ value: PlaceStatus; label: string }> = [
  { value: 'want', label: 'Хотим' },
  { value: 'planned', label: 'Запланировали' },
  { value: 'visited', label: 'Были' },
]

export const categoryOf = (c: PlaceCategory) => placeCategories.find((x) => x.value === c) ?? OTHER
export const statusLabel = (s: PlaceStatus) => placeStatuses.find((x) => x.value === s)?.label ?? s

/** Поиск без учёта регистра и «ё» — по названию, адресу и заметке */
const norm = (s = '') => s.toLowerCase().replaceAll('ё', 'е')
export function filterPlaces(list: Place[], query: string, status: PlaceStatus | 'all') {
  const q = norm(query.trim())
  return list.filter(
    (p) =>
      (status === 'all' || p.status === status) &&
      (!q || [p.title, p.address, p.note].some((f) => norm(f).includes(q))),
  )
}

/** Планы: впереди — по возрастанию даты; прошедшие отдельно, свежие сверху */
export function splitPlans(list: Place[], now = Date.now()) {
  const dated = list.filter((p) => p.plannedAt && p.status !== 'visited')
  const time = (p: Place) => new Date(p.plannedAt ?? 0).getTime()
  return {
    upcoming: dated.filter((p) => time(p) >= now).sort((a, b) => time(a) - time(b)),
    past: dated.filter((p) => time(p) < now).sort((a, b) => time(b) - time(a)),
  }
}

/** Текст для чата: «📍 Название — адрес», статус, оценка, ссылка */
export function placeMessage(p: Place) {
  const lines = [`${categoryOf(p.category).emoji} ${p.title}${p.address ? ` — ${p.address}` : ''}`]
  const meta = [statusLabel(p.status), p.rating ? '★'.repeat(p.rating) : '']
  if (p.plannedAt)
    meta.push(new Date(p.plannedAt).toLocaleString('ru', { dateStyle: 'medium', timeStyle: 'short' }))
  lines.push(meta.filter(Boolean).join(' · '))
  if (p.note) lines.push(p.note)
  if (p.link) lines.push(p.link)
  return lines.join('\n')
}

/** Ссылка на Яндекс Карты по адресу или названию */
export const mapLink = (p: Pick<Place, 'title' | 'address'>) =>
  `https://yandex.ru/maps/?text=${encodeURIComponent(p.address || p.title)}`

/** Встроенная Яндекс Карта прямо в карточке места — поиск по адресу или названию, без перехода во вкладку */
export const mapEmbed = (p: Pick<Place, 'title' | 'address'>) =>
  `https://yandex.ru/map-widget/v1/?text=${encodeURIComponent(p.address || p.title)}&z=16`

/**
 * Ссылка места — только http(s). Поле type="url" пропускает javascript:… — без этой проверки чужая «ссылка места»
 * выполнила бы код у того, кто на неё нажал (когда список станет общим, #47). Остальное — undefined
 */
export function safeLink(raw: string | undefined): string | undefined {
  if (!raw) return undefined
  try {
    const u = new URL(raw.trim())
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
  } catch {
    return undefined
  }
}

/** Фото места — только адреса media (свои /… или https): данные приходят с сервера или из хранилища */
const safePhotoUrl = (u: unknown) => typeof u === 'string' && /^(\/(?!\/)|https:\/\/)[^\s"'<>()]+$/i.test(u)

/** Место из хранилища или с сервера — как чужой ввод: опасные ссылки и фото выбрасываем */
export function cleanPlace(p: Place): Place {
  return { ...p, link: safeLink(p.link), photos: (p.photos ?? []).filter((ph) => safePhotoUrl(ph?.url)) }
}

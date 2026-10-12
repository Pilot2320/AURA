import type { LiveStream } from '@aura/contracts'

/**
 * stream:changed → эфир клана на плитке. Закончился показанный — плитка пустеет; начался новый — он и
 * показывается; обновился текущий (зрители) — заменяем. Чужой закончившийся эфир текущий не трогает.
 */
export function applyFeaturedChange(current: LiveStream | null | undefined, change: LiveStream) {
  if (change.status === 'ended') return current?.id === change.id ? null : current
  if (change.status !== 'live') return current
  // featured сервис отдаёт без подписки — не затираем то, что знаем
  return { ...change, following: current?.id === change.id ? current.following : change.following }
}

/** stream:changed → открытая карточка эфира: сервис шлёт её целиком, подписку зрителя сохраняем */
export function applyStreamChange(current: LiveStream | undefined, change: LiveStream) {
  if (!current || current.id !== change.id) return current
  return { ...current, ...change, following: current.following }
}

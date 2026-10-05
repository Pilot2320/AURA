import type { PresenceStatus } from '@aura/contracts'

/** Цвет индикатора-ромба по статусу присутствия */
export const presenceColor: Record<PresenceStatus, string> = {
  online: 'var(--success)',
  'in-game': 'var(--accent)',
  streaming: 'var(--danger)',
  dnd: 'var(--danger)',
  offline: 'var(--text-muted)',
}

export const presenceLabel: Record<PresenceStatus, string> = {
  online: 'В сети',
  'in-game': 'В игре',
  streaming: 'Стримит',
  dnd: 'Не беспокоить',
  offline: 'Не в сети',
}

/** Порядок в списках: сначала самые «живые» */
export const presenceOrder: PresenceStatus[] = ['streaming', 'in-game', 'online', 'dnd', 'offline']

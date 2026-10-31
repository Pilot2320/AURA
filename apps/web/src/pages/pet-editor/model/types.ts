import type { ShopRarity } from '@aura/contracts'

export const GRID_WIDTH = 32
export const GRID_HEIGHT = 36

export type Grid = (string | null)[][]

export const ANIMATION_STATES = ['idle', 'walk', 'voice', 'sleep'] as const
export type PetAnimationState = (typeof ANIMATION_STATES)[number]

export const stateMeta: Record<PetAnimationState, { label: string; icon: string; desc: string }> = {
  idle: { label: 'Покой', icon: '🐾', desc: 'Базовое состояние ожидания' },
  walk: { label: 'Движение', icon: '🏃', desc: 'Анимация ходьбы или парения' },
  voice: { label: 'Голос / Радость', icon: '💖', desc: 'Реакция на клик или разговор' },
  sleep: { label: 'Сон', icon: '💤', desc: 'Отдых при долгом бездействии' },
}

export interface AnimationFrame {
  id: string
  grid: Grid
}

export type PetAnimationData = Record<PetAnimationState, AnimationFrame[]>

export type DrawingTool = 'pencil' | 'eraser' | 'picker'

export interface PetMetadata {
  name: string
  description: string
  rarity: ShopRarity
  price: number
}

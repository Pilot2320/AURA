/**
 * Описание фона — данные, а не разметка. Чтобы поменять фон, правим этот массив
 * (или подставляем другую сцену для конкретного сервера), компонент трогать не нужно.
 */
export type ShapeKind = 'triangle' | 'chevron' | 'bar' | 'diamond' | 'shard'

/**
 * Слой глубины: far — огромные размытые силуэты за интерфейсом, mid — основные фигуры,
 * near — мелкие резкие акценты. Слой задаёт размытие, прозрачность и порядок отрисовки.
 */
export type SceneLayer = 'far' | 'mid' | 'near'

export interface ShapeDrift {
  /** Смещение за полупериод, px */
  x: number
  y: number
  /** Доворот за полупериод, градусы */
  rotate?: number
  /** Полупериод, секунды (туда и обратно — вдвое дольше) */
  duration: number
  /** Сдвиг фазы, секунды (отрицательный — фигура стартует «в пути») */
  delay?: number
}

export interface SceneShape {
  kind: ShapeKind
  layer: SceneLayer
  x: string
  y: string
  /** Ширина в долях базового размера (40vmin), чтобы сцена масштабировалась с окном */
  size?: number
  rotate?: number
  colors: [string, string]
  /** Грань как на эмблеме: жёсткая граница двух цветов, значение — угол градиента */
  facet?: number
  drift?: ShapeDrift
}

export interface Scene {
  stripes: Array<{ top: string; height: number; opacity?: number; angle?: number }>
  shapes: SceneShape[]
}

const violet: [string, string] = ['#8B5CFF', '#3A1FA8']
const magenta: [string, string] = ['#F472D0', '#8B5CFF']
const cyan: [string, string] = ['#22D3EE', '#2563EB']
const pale: [string, string] = ['#F5F3FF', '#C9BCFF']
const deep: [string, string] = ['#6D3BFF', '#24116E']

export const defaultScene: Scene = {
  stripes: [
    { top: '14%', height: 150 },
    { top: '60%', height: 80, opacity: 0.7 },
    { top: '88%', height: 40, opacity: 0.4 },
  ],
  shapes: [
    // Дальний план: огромные силуэты, выглядывают из-за навигации и плиток
    {
      kind: 'triangle',
      layer: 'far',
      x: '-10%',
      y: '-30%',
      size: 2.1,
      rotate: 166,
      facet: 90,
      colors: violet,
      drift: { x: 30, y: 20, rotate: 2, duration: 48 },
    },
    {
      kind: 'chevron',
      layer: 'far',
      x: '52%',
      y: '56%',
      size: 2.2,
      rotate: 10,
      facet: 180,
      colors: deep,
      drift: { x: -40, y: -24, rotate: -2, duration: 56, delay: -20 },
    },
    // Средний план: основные фигуры
    {
      kind: 'shard',
      layer: 'mid',
      x: '34%',
      y: '-6%',
      size: 0.9,
      rotate: 24,
      facet: 90,
      colors: violet,
      drift: { x: 40, y: 30, rotate: 4, duration: 34, delay: -6 },
    },
    {
      kind: 'bar',
      layer: 'mid',
      x: '-6%',
      y: '72%',
      size: 1.3,
      colors: cyan,
      drift: { x: 60, y: -20, duration: 30, delay: -12 },
    },
    {
      kind: 'triangle',
      layer: 'mid',
      x: '84%',
      y: '-14%',
      size: 0.8,
      rotate: 180,
      facet: 90,
      colors: violet,
      drift: { x: -30, y: 40, rotate: -5, duration: 38, delay: -18 },
    },
    {
      kind: 'bar',
      layer: 'mid',
      x: '42%',
      y: '86%',
      size: 1,
      rotate: -8,
      colors: cyan,
      drift: { x: -40, y: 6, rotate: 2, duration: 32, delay: -4 },
    },
    // Ближний план: мелкие резкие акценты
    {
      kind: 'diamond',
      layer: 'near',
      x: '1.6%',
      y: '60%',
      size: 0.14,
      facet: 135,
      colors: violet,
      drift: { x: 0, y: 30, rotate: 10, duration: 26, delay: -9 },
    },
    {
      kind: 'shard',
      layer: 'near',
      x: '20%',
      y: '48%',
      size: 0.3,
      rotate: -32,
      colors: pale,
      drift: { x: 24, y: -36, rotate: -6, duration: 28, delay: -14 },
    },
    {
      kind: 'diamond',
      layer: 'near',
      x: '8%',
      y: '18%',
      size: 0.18,
      facet: 135,
      colors: magenta,
      drift: { x: 16, y: 24, rotate: 12, duration: 24, delay: -3 },
    },
  ],
}

/**
 * Экран входа: слева герой (эмблема и текст), справа карточка формы.
 * Фигуры обрамляют карточку и проходят «клинком» между колонками, зона под текстом слева чистая.
 */
export const authScene: Scene = {
  stripes: [
    { top: '6%', height: 110, opacity: 0.45 },
    { top: '82%', height: 50, opacity: 0.35 },
  ],
  shapes: [
    {
      kind: 'chevron',
      layer: 'far',
      x: '48%',
      y: '48%',
      size: 2.4,
      rotate: 8,
      facet: 180,
      colors: deep,
      drift: { x: -30, y: -20, rotate: -2, duration: 52 },
    },
    {
      kind: 'triangle',
      layer: 'far',
      x: '68%',
      y: '-42%',
      size: 1.8,
      rotate: 180,
      facet: 90,
      colors: violet,
      drift: { x: 24, y: 30, rotate: 2, duration: 46, delay: -16 },
    },
    {
      kind: 'shard',
      layer: 'mid',
      x: '46%',
      y: '6%',
      size: 0.5,
      rotate: 18,
      facet: 90,
      colors: violet,
      drift: { x: 20, y: 30, rotate: 3, duration: 34, delay: -8 },
    },
    {
      kind: 'bar',
      layer: 'mid',
      x: '-8%',
      y: '88%',
      size: 1.2,
      colors: cyan,
      drift: { x: 50, y: -10, duration: 30, delay: -10 },
    },
    {
      kind: 'diamond',
      layer: 'near',
      x: '6%',
      y: '9%',
      size: 0.16,
      facet: 135,
      colors: magenta,
      drift: { x: 14, y: 20, rotate: 12, duration: 24, delay: -3 },
    },
    {
      kind: 'diamond',
      layer: 'near',
      x: '93%',
      y: '78%',
      size: 0.12,
      facet: 135,
      colors: pale,
      drift: { x: -10, y: -20, rotate: 10, duration: 26, delay: -12 },
    },
  ],
}

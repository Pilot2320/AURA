/**
 * Описание фона — данные, а не разметка. Чтобы поменять фон, правим этот массив
 * (или подставляем другую сцену для конкретного сервера), компонент трогать не нужно.
 */
import type { GuildScene } from '@aura/contracts'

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

/* ===== Сцены серверов =====
   Все сцены собраны из defaultScene: тот же набор фигур, другие позиции и палитра.
   Поэтому при переключении сервера фигуры не пересоздаются, а перетекают на новые места
   и перекрашиваются (переходы — в BackgroundScene.css). */

type PaletteKey = 'violet' | 'magenta' | 'cyan' | 'pale' | 'deep'
type Palette = Record<PaletteKey, [string, string]>

const basePalette: Palette = { violet, magenta, cyan, pale, deep }

/** Перекрасить сцену: каждая пара цветов базовой палитры заменяется парой из новой */
function withPalette(scene: Scene, palette: Palette): Scene {
  const keyOf = (colors: [string, string]) =>
    (Object.keys(basePalette) as PaletteKey[]).find((k) => basePalette[k] === colors)
  return {
    ...scene,
    shapes: scene.shapes.map((sh) => {
      const key = keyOf(sh.colors)
      return key ? { ...sh, colors: palette[key] } : sh
    }),
  }
}

/**
 * Сдвинуть композицию на dx/dy процентов и чуть довернуть фигуры.
 * Зеркалить нельзя: яркие фигуры слева уехали бы под плитки справа и испортили читаемость.
 */
function shift(scene: Scene, dx: number, dy: number, turn = 0): Scene {
  const move = (v: string, d: number) => `${(Number.parseFloat(v) + d).toFixed(1)}%`
  return {
    ...scene,
    shapes: scene.shapes.map((sh) => ({
      ...sh,
      x: move(sh.x, dx),
      y: move(sh.y, dy),
      rotate: (sh.rotate ?? 0) + turn,
    })),
  }
}

const palettes = {
  /* violet — фигуры за плитками и шапкой: только тёмные тона, ради читаемости.
     Яркие цвета — у мелких акцентов слева (magenta, cyan, pale). */
  pink: {
    violet: ['#9D2BB5', '#3F0A52'],
    magenta: ['#FF8FC0', '#E0569A'],
    cyan: ['#8B5CFF', '#4B2BC9'],
    pale: pale,
    deep: ['#A21CAF', '#3B0A45'],
  },
  teal: {
    violet: ['#0E7490', '#082F49'],
    magenta: ['#22D3EE', '#2563EB'],
    cyan: ['#8B5CFF', '#3A1FA8'],
    pale: ['#ECFEFF', '#A5F3FC'],
    deep: ['#0E7490', '#082F49'],
  },
  gold: {
    violet: ['#B45309', '#4A1704'],
    magenta: ['#FDBA74', '#F97316'],
    cyan: ['#8B5CFF', '#4B2BC9'],
    pale: ['#FFF7ED', '#FED7AA'],
    deep: ['#B45309', '#3B1405'],
  },
  indigo: {
    violet: ['#6D7BFF', '#2A2F9E'],
    magenta: ['#8B5CFF', '#4B2BC9'],
    cyan: cyan,
    pale: pale,
    deep: ['#3B3FD9', '#12145E'],
  },
} satisfies Record<string, Palette>

/** Главная (друзья и лички) */
export const homeScene: Scene = shift(withPalette(defaultScene, palettes.indigo), 0, 4, 4)

/** Сцены по ключу Guild.scene. Индиго у сервера — тот же цвет, что у главной, но своя раскладка */
export const scenes: Record<GuildScene, Scene> = {
  violet: defaultScene,
  pink: shift(withPalette(defaultScene, palettes.pink), -5, 7, -8),
  teal: shift(withPalette(defaultScene, palettes.teal), 4, 9, 6),
  gold: shift(withPalette(defaultScene, palettes.gold), 3, -7, 10),
  indigo: shift(withPalette(defaultScene, palettes.indigo), -3, -5, -6),
}

export const sceneFor = (key?: GuildScene) => scenes[key ?? 'violet']

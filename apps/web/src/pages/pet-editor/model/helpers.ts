import {
  ANIMATION_STATES,
  GRID_HEIGHT,
  GRID_WIDTH,
  type Grid,
  type PetAnimationData,
  type PetAnimationState,
} from './types'

export function createEmptyGrid(width = GRID_WIDTH, height = GRID_HEIGHT): Grid {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => null))
}

export function cloneGrid(grid: Grid): Grid {
  return grid.map((row) => [...row])
}

export function gridToLayers(grid: Grid): { fill: string; d: string }[] {
  const paths = new Map<string, string>()
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y]
    if (!row) continue
    for (let x = 0; x < row.length; ) {
      const color = row[x]
      const begin = x++
      if (!color) continue
      while (x < row.length && row[x] === color) x++
      paths.set(color, `${paths.get(color) ?? ''}M${begin} ${y}h${x - begin}v1H${begin}z`)
    }
  }
  return [...paths].map(([fill, d]) => ({ fill, d }))
}

export function getUsedColors(grid: Grid): string[] {
  const set = new Set<string>()
  for (const row of grid) {
    for (const cell of row) {
      if (cell) set.add(cell)
    }
  }
  return [...set]
}

export const PALETTE_PRESETS: { category: string; colors: string[] }[] = [
  {
    category: 'Контуры и тени',
    colors: ['#292330', '#18141d', '#3d3448', '#5a4f68', '#777785', '#686984', '#35655d'],
  },
  {
    category: 'Шёрстка и тело',
    colors: [
      '#b8b4bd',
      '#b77a44',
      '#d7a25a',
      '#db7037',
      '#eba3ad',
      '#e8dcd3',
      '#9697b5',
      '#579878',
      '#f29c52',
      '#8bc6a2',
      '#9e422c',
      '#754a34',
    ],
  },
  {
    category: 'Свет и блики',
    colors: ['#ffffff', '#fff9eb', '#fff0d2', '#e6b979', '#ffd3c7', '#fff6e8', '#e0a35e', '#a4c1a3'],
  },
  {
    category: 'Акценты и детали',
    colors: ['#e69d9b', '#ee8298', '#dc838b', '#d9bc76', '#612d43', '#783d62', '#c18fa9', '#b96787'],
  },
  {
    category: 'Редкости AURA',
    colors: ['#4f7cff', '#9dccff', '#db55bb', '#ffb1e8', '#f25370', '#ffb1b8', '#dfac49', '#ffe5a4'],
  },
]

export function createDefaultAnimations(initialGrid?: Grid): PetAnimationData {
  const baseGrid = initialGrid ? cloneGrid(initialGrid) : createEmptyGrid()
  const res = {} as PetAnimationData
  for (const state of ANIMATION_STATES) {
    res[state] = [{ id: crypto.randomUUID(), grid: cloneGrid(baseGrid) }]
  }
  return res
}

const STORAGE_KEY = 'aura_pet_editor_draft_v1'

export function saveDraft(data: {
  animations: PetAnimationData
  activeState: PetAnimationState
  activeFrameIndex: number
  metadata: { name: string; description: string; price: number; rarity: string }
}) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // Ignore storage errors in private browsing
  }
}

export function loadDraft(): {
  animations: PetAnimationData
  activeState: PetAnimationState
  activeFrameIndex: number
  metadata: { name: string; description: string; price: number; rarity: string }
} | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

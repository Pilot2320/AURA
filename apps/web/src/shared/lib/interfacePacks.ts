/** Local presentation presets. Selection is supplied by the authenticated equipment query. */
export const interfacePacks = ['blue', 'pink', 'red', 'gold'] as const
export type InterfacePack = (typeof interfacePacks)[number]
export const isInterfacePack = (value: unknown): value is InterfacePack =>
  typeof value === 'string' && interfacePacks.some((pack) => pack === value)
export const soundPresets = {
  blue: {
    pitch: 0.82,
    duration: 0.78,
    partials: [
      [1, 1],
      [2, 0.18],
      [4, 0.05],
    ],
  },
  pink: {
    pitch: 1.12,
    duration: 0.9,
    partials: [
      [1, 0.85],
      [1.5, 0.26],
      [3, 0.1],
    ],
  },
  red: {
    pitch: 0.65,
    duration: 0.6,
    partials: [
      [1, 1],
      [2.01, 0.3],
      [3.9, 0.08],
    ],
  },
  gold: {
    pitch: 1.25,
    duration: 1,
    partials: [
      [1, 0.8],
      [2.76, 0.24],
      [4.1, 0.12],
      [6.3, 0.04],
    ],
  },
} satisfies Record<InterfacePack, { pitch: number; duration: number; partials: number[][] }>
export const animationNames: Record<InterfacePack, string> = {
  blue: 'pack-reveal-blue',
  pink: 'pack-reveal-pink',
  red: 'pack-reveal-red',
  gold: 'pack-reveal-gold',
}

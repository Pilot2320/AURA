export const rigLayers = ['body', 'head', 'leftEar', 'rightEar', 'tail', 'leftWing', 'rightWing'] as const
export type RigLayer = (typeof rigLayers)[number]
export type CollectionAction = 'jump' | 'land' | 'pet'
export interface PixelPath {
  fill: string
  d: string
}
export interface Particle {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  gravity: number
  delay: number
  life: number
  size: number
  color: string
  rotation: number
}
export type RigPoint = [number, number]
export type PoseFrame = [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
]
export interface MotionAction {
  duration: number
  impact: number
  keyframes: PoseFrame[]
  particles: Particle[]
  motif: string
  closedEyes: boolean
}
export interface CollectionRig {
  rig: {
    anchor: RigPoint
    headPivot: RigPoint
    earPivots: [RigPoint, RigPoint]
    tailPivot: RigPoint
    wingPivots: [RigPoint, RigPoint]
    displayScale: number
    layers: Record<RigLayer, PixelPath[]>
    closedEyes: PixelPath[]
  }
  motion: { actions: Record<CollectionAction, MotionAction> }
}
const finite = (n: unknown): n is number =>
  typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 100_000
const point = (v: unknown) => Array.isArray(v) && v.length === 2 && v.every(finite)
const hex = (v: unknown): v is string => typeof v === 'string' && /^#[a-f\d]{6}$/i.test(v)
const paths = (v: PixelPath[]) =>
  Array.isArray(v) &&
  v.length <= 100 &&
  v.every(
    (p) =>
      p &&
      hex(p.fill) &&
      typeof p.d === 'string' &&
      p.d.length < 40_000 &&
      /^[MmLlHhVvZz\d.,\s-]*$/.test(p.d),
  )
export function validCollectionRig(value: unknown): CollectionRig {
  const v = value as CollectionRig
  const r = v?.rig
  if (
    !r ||
    !point(r.anchor) ||
    !point(r.headPivot) ||
    !point(r.tailPivot) ||
    !Array.isArray(r.earPivots) ||
    r.earPivots.length !== 2 ||
    !r.earPivots.every(point) ||
    !Array.isArray(r.wingPivots) ||
    r.wingPivots.length !== 2 ||
    !r.wingPivots.every(point) ||
    !finite(r.displayScale) ||
    r.displayScale <= 0 ||
    r.displayScale > 10 ||
    !r.layers ||
    !rigLayers.every((key) => paths(r.layers[key])) ||
    !paths(r.closedEyes)
  )
    throw new Error('Рисунок персонажа повреждён.')
  for (const action of ['jump', 'land', 'pet'] as const) {
    const a = v.motion?.actions?.[action]
    if (
      !a ||
      !finite(a.duration) ||
      a.duration <= 0 ||
      a.duration > 6 ||
      !finite(a.impact) ||
      !Array.isArray(a.keyframes) ||
      a.keyframes.length < 2 ||
      a.keyframes.length > 100 ||
      !a.keyframes.every(
        (f, i) =>
          Array.isArray(f) &&
          f.length === 11 &&
          f.every(finite) &&
          f[0] >= 0 &&
          (i === 0 || f[0] >= (a.keyframes[i - 1]?.[0] ?? 0)),
      ) ||
      !Array.isArray(a.particles) ||
      a.particles.length > 64 ||
      !a.particles.every(
        (p) =>
          p &&
          hex(p.color) &&
          ['x', 'y', 'vx', 'vy', 'gravity', 'delay', 'life', 'size', 'rotation'].every((key) =>
            finite(p[key as keyof Particle]),
          ) &&
          p.life > 0 &&
          p.size > 0 &&
          p.size < 30,
      )
    )
      throw new Error('Анимация персонажа повреждена.')
  }
  return v
}
export function poseAt(frames: PoseFrame[], time: number) {
  const first = frames[0]
  if (!first) return [0, 0, 1, 1, 0, 0, 0, 0, 0, 0]
  if (time <= first[0]) return first.slice(1)
  for (let i = 1; i < frames.length; i++) {
    const a = frames[i - 1] ?? first,
      b = frames[i] ?? first
    if (time <= b[0]) {
      const span = b[0] - a[0]
      let u = span > 0 ? (time - a[0]) / span : 1
      u = u * u * (3 - 2 * u)
      return a.slice(1).map((v, k) => v + ((b[k + 1] ?? v) - v) * u)
    }
  }
  return (frames.at(-1) ?? first).slice(1)
}

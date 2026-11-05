import { useRef, useState } from 'react'
import { useAppearance } from '@/features/appearance-settings/model'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { useElementVisible, usePageVisible } from '@/shared/lib/useVisibility'
import { type EquippedArt, resolveProfileArt } from './resolve'
import './profile-art.css'

export function ProfileArt({
  avatar,
  frame,
  fallbackUrl,
  initials,
  label,
  size = 128,
  animated = true,
}: {
  avatar?: EquippedArt
  frame?: EquippedArt
  fallbackUrl?: string
  initials: string
  label: string
  size?: number
  animated?: boolean
}) {
  const mode = useAppearance((s) => s.motion)
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)')
  const visible = usePageVisible()
  const element = useRef<HTMLSpanElement>(null)
  const allowed = animated && mode !== 'reduced' && (mode !== 'system' || !reduced)
  const inView = useElementVisible(element, allowed)
  const motion = allowed && visible && inView
  const [broken, setBroken] = useState<string[]>([])
  const a = resolveProfileArt('avatar', avatar),
    f = resolveProfileArt('frame', frame)
  const url = (p: NonNullable<typeof a>) =>
    motion ? p.assetUrl : `/assets/aura-profile/v1/posters/${p.id}.png`
  const source = a ? url(a) : fallbackUrl,
    overlay = f ? url(f) : undefined
  return (
    <span ref={element} className="aura-profile-art" style={{ width: size }} role="img" aria-label={label}>
      <span className="aura-profile-art__fallback">{initials}</span>
      {source && !broken.includes(source) && (
        <img
          className={a ? 'aura-profile-art__avatar' : 'aura-profile-art__photo'}
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setBroken((v) => [...v.slice(-3), source])}
        />
      )}
      {overlay && !broken.includes(overlay) && (
        <img
          className="aura-profile-art__frame"
          src={overlay}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setBroken((v) => [...v.slice(-3), overlay])}
        />
      )}
    </span>
  )
}

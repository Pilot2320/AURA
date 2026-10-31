import { useState } from 'react';
import { profileArt } from './catalog';
import './profile-art.css';

type EquippedArt = { rendererKey: string; rarity: string };
/** Pass only appearance returned by the existing server query. This helper checks renderer compatibility, not ownership. */
export function resolveProfileArt(kind: 'avatar' | 'frame', item?: EquippedArt | null) {
  return item ? profileArt.find(x => x.kind === kind && x.rendererKey === item.rendererKey && x.shopRarity === item.rarity) : undefined;
}
/** Canvas size includes the decorative frame. Inner image diameter is 162/256 of size. */
export function ProfileArt({ avatar, frame, fallbackUrl, initials, label, size = 64, motion = true }: {
  avatar?: EquippedArt | null; frame?: EquippedArt | null; fallbackUrl?: string;
  initials: string; label: string; size?: number; motion?: boolean;
}) {
  const [broken, setBroken] = useState<string[]>([]);
  const avatarAsset = resolveProfileArt('avatar', avatar);
  const frameAsset = resolveProfileArt('frame', frame);
  const source = avatarAsset?.assetUrl ?? fallbackUrl;
  const frameUrl = frameAsset?.assetUrl;
  // Reduced motion uses static PNG posters generated from the original SVG, never CSS over external SMIL.
  const url = (asset: NonNullable<typeof avatarAsset>) => motion
    ? asset.assetUrl
    : `/aura-profile/posters/${asset.id}.png`;
  const avatarUrl = avatarAsset ? url(avatarAsset) : source;
  const overlayUrl = frameAsset ? url(frameAsset) : frameUrl;
  return <span className="aura-profile-art" style={{ width: size, height: size }} role="img" aria-label={label}>
    <span className="aura-profile-art__fallback">{initials}</span>
    {avatarUrl && !broken.includes(avatarUrl) && <img key={avatarUrl} className={avatarAsset ? 'aura-profile-art__avatar' : 'aura-profile-art__photo'} src={avatarUrl} alt="" draggable={false} onError={() => setBroken(b => [...b, avatarUrl])} />}
    {overlayUrl && !broken.includes(overlayUrl) && <img key={overlayUrl} className="aura-profile-art__frame" src={overlayUrl} alt="" aria-hidden="true" draggable={false} onError={() => setBroken(b => [...b, overlayUrl])} />}
  </span>;
}

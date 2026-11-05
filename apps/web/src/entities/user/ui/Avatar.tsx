import type { PresenceStatus, User } from '@aura/contracts'
import { useState } from 'react'
import { cn, safeColor } from '@/shared/lib'
import { ProfileArt } from '@/shared/ui/aura-profile/ProfileArt'
import { resolveProfileArt } from '@/shared/ui/aura-profile/resolve'
import { presenceColor, presenceLabel } from '../lib/presence'
import { useLook } from '../model/lookDraft'
import './Look.css'

type Ring = 'accent' | 'speaking' | undefined

/**
 * Аватар игрока. Если известен id, аватар помечен data-card-user — по нажатию карточку игрока открывает
 * PlayerCardHost (один обработчик на всё приложение). card={false} — без карточки
 */
export function Avatar({
  user,
  size = 32,
  ring,
  presence,
  card = true,
}: {
  user: Pick<User, 'initials' | 'color' | 'nickname'> & Partial<Pick<User, 'avatarUrl' | 'id' | 'look'>>
  size?: number
  ring?: Ring
  /** Ромб присутствия в правом нижнем углу */
  presence?: PresenceStatus
  card?: boolean
}) {
  // Картинка не загрузилась (удалили, нет сети) — остаются инициалы на цвете игрока
  const [broken, setBroken] = useState<string>()
  const src = user.avatarUrl && user.avatarUrl !== broken ? user.avatarUrl : undefined
  // Рамка из оформления профиля; на совсем маленьких аватарах (меньше 24px) её не разглядеть — не рисуем
  const look = useLook(user)
  const frame = look?.frame
  const paidFrame = look?.equippedFrame
  const artFrame = size >= 24 && resolveProfileArt('frame', paidFrame)
  const paidAvatar = look?.equippedAvatar
  const artAvatar = resolveProfileArt('avatar', paidAvatar)
  return (
    <span
      className={cn(
        'avatar',
        ring === 'accent' && 'avatar--ring-accent',
        ring === 'speaking' && 'avatar--ring-speaking',
      )}
      style={{
        width: size,
        height: size,
        background: safeColor(user.color),
        fontSize: size * 0.36,
        margin: artFrame || artAvatar ? (size * 47) / 162 : undefined,
      }}
      title={user.nickname}
      data-card-user={card && user.id ? user.id : undefined}
    >
      {artFrame || artAvatar ? (
        <ProfileArt
          avatar={paidAvatar}
          frame={size >= 24 ? paidFrame : undefined}
          fallbackUrl={src}
          initials={user.initials}
          label={user.nickname}
          size={(size * 256) / 162}
        />
      ) : src ? (
        <img className="avatar__img" src={src} alt="" draggable={false} onError={() => setBroken(src)} />
      ) : (
        user.initials
      )}
      {size >= 24 &&
        !artFrame &&
        (paidFrame ? (
          <i
            className="avatar__shop-frame"
            data-rarity={paidFrame.rarity}
            data-animated={paidFrame.animated || undefined}
            aria-hidden="true"
          />
        ) : (
          frame && <i className="avatar__frame" data-frame={frame} aria-hidden="true" />
        ))}
      {presence && (
        <i
          className="avatar__presence"
          style={{ background: presenceColor[presence] }}
          role="img"
          aria-label={presenceLabel[presence]}
        />
      )}
    </span>
  )
}

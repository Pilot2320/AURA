import type { PresenceStatus, User } from '@aura/contracts'
import { useState } from 'react'
import { cn } from '@/shared/lib'
import { presenceColor, presenceLabel } from '../lib/presence'

type Ring = 'accent' | 'speaking' | undefined

export function Avatar({
  user,
  size = 32,
  ring,
  presence,
}: {
  user: Pick<User, 'initials' | 'color' | 'nickname'> & Partial<Pick<User, 'avatarUrl'>>
  size?: number
  ring?: Ring
  /** Ромб присутствия в правом нижнем углу */
  presence?: PresenceStatus
}) {
  // Картинка не загрузилась (удалили, нет сети) — остаются инициалы на цвете игрока
  const [broken, setBroken] = useState<string>()
  const src = user.avatarUrl && user.avatarUrl !== broken ? user.avatarUrl : undefined
  return (
    <span
      className={cn(
        'avatar',
        ring === 'accent' && 'avatar--ring-accent',
        ring === 'speaking' && 'avatar--ring-speaking',
      )}
      style={{ width: size, height: size, background: user.color, fontSize: size * 0.36 }}
      title={user.nickname}
    >
      {src ? (
        <img className="avatar__img" src={src} alt="" draggable={false} onError={() => setBroken(src)} />
      ) : (
        user.initials
      )}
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

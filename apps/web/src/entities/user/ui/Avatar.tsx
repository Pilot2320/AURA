import type { PresenceStatus, User } from '@aura/contracts'
import { useState } from 'react'
import { cn } from '@/shared/lib'
import { presenceColor, presenceLabel } from '../lib/presence'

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
  user: Pick<User, 'initials' | 'color' | 'nickname'> & Partial<Pick<User, 'avatarUrl' | 'id'>>
  size?: number
  ring?: Ring
  /** Ромб присутствия в правом нижнем углу */
  presence?: PresenceStatus
  card?: boolean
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
      data-card-user={card && user.id ? user.id : undefined}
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

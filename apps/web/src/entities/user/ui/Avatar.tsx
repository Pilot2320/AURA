import type { User } from '@aura/contracts'
import { cn } from '@/shared/lib'

type Ring = 'accent' | 'speaking' | undefined

export function Avatar({
  user,
  size = 32,
  ring,
}: {
  user: Pick<User, 'initials' | 'color' | 'nickname'>
  size?: number
  ring?: Ring
}) {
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
      {user.initials}
    </span>
  )
}

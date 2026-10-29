import { cn } from '@/shared/lib'
import { Icon } from '@/shared/ui'
import { useCreateInvite } from '../model/useGuildAdmin'
import './GuildAdmin.css'

/** «Пригласить»: создаёт код приглашения и копирует его */
export function InviteButton({ guildId, className }: { guildId: string; className?: string }) {
  const invite = useCreateInvite(guildId)
  return (
    <button
      type="button"
      className={cn('tab-invite', className)}
      disabled={invite.isPending}
      onClick={() => invite.mutate()}
    >
      <Icon name="userPlus" size={14} />
      Пригласить
    </button>
  )
}

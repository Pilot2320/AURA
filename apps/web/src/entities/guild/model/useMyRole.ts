import type { GuildRole } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useSession } from '@/entities/session'
import { guildQueries } from '../api/guildQueries'

/** Моя роль в клане; пока список участников грузится — undefined */
export function useMyRole(guildId: string): GuildRole | undefined {
  const meId = useSession((s) => s.user?.id)
  const { data: members } = useQuery(guildQueries.members(guildId))
  return members?.find((m) => m.id === meId)?.role
}

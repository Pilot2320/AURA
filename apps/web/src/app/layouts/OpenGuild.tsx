import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useEffect } from 'react'
import { guildQueries } from '@/entities/guild'

/** Первый сервер и его общий канал. Если серверов нет — главная с личными переписками. */
export function OpenGuild() {
  const { data: guilds, isSuccess } = useQuery(guildQueries.list())
  const navigate = useNavigate()
  useEffect(() => {
    if (!isSuccess || !guilds) return
    const guild = guilds.find((g) => g.defaultChannelId) ?? guilds[0]
    if (guild?.defaultChannelId) {
      void navigate({
        to: '/g/$guildId/c/$channelId',
        params: { guildId: guild.id, channelId: guild.defaultChannelId },
        replace: true,
      })
    } else {
      void navigate({ to: '/home', replace: true })
    }
  }, [guilds, isSuccess, navigate])
  return null
}

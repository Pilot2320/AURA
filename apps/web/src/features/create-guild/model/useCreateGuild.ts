import type { Channel, CreateGuildRequest, Guild } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { guildQueries, useLocalScenes, withLocalScene } from '@/entities/guild'
import { http } from '@/shared/api'

/** Создать клан (core: POST /guilds) и стартовые каналы */
export function useCreateGuild() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateGuildRequest): Promise<{ guild: Guild; channels: Channel[] }> => {
      const created = await http<Guild>('/guilds', { method: 'POST', body: JSON.stringify(body) })
      // core пока не сохраняет scene — запоминаем выбор в браузере, чтобы фон клана не сбрасывался
      useLocalScenes.getState().remember(created.id, body.scene)
      const guild = withLocalScene(created)
      // core сам заводит только «общий» — остальные стартовые каналы создаём по одному
      for (const name of body.channels.slice(1)) {
        await http<Channel>(`/guilds/${guild.id}/channels`, {
          method: 'POST',
          body: JSON.stringify({ name, kind: 'text' }),
        })
      }
      const channels = await http<Channel[]>(`/guilds/${guild.id}/channels`)
      return { guild, channels }
    },
    onSuccess: ({ guild, channels }) => {
      const key = guildQueries.list().queryKey
      // Список ещё не загружали (пришли по прямой ссылке) — не дописываем в пустой кэш, а перезапрашиваем
      if (qc.getQueryData(key)) {
        qc.setQueryData(key, (old = []) => [...old.filter((g) => g.id !== guild.id), guild])
      } else {
        qc.invalidateQueries({ queryKey: key })
      }
      qc.setQueryData(channelQueries.byGuild(guild.id).queryKey, channels)
    },
  })
}

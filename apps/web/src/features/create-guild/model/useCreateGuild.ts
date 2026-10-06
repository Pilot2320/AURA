import type { Channel, CreateGuildRequest, Guild } from '@aura/contracts'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { http } from '@/shared/api'
import { channels as mockChannels, guilds as mockGuilds } from '@/shared/api/mocks/data'
import { delay } from '@/shared/api/mocks/delay'
import { env } from '@/shared/config'

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'clan'

/** Создать клан (core: POST /guilds). На моках клан и каналы добавляются в мок-данные и в кэш. */
export function useCreateGuild() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: CreateGuildRequest): Promise<{ guild: Guild; channels: Channel[] }> => {
      if (!env.mocks('core')) {
        const guild = await http<Guild>('/guilds', { method: 'POST', body: JSON.stringify(body) })
        // core сам заводит только «общий» — остальные стартовые каналы создаём по одному
        for (const name of body.channels.slice(1)) {
          await http<Channel>(`/guilds/${guild.id}/channels`, {
            method: 'POST',
            body: JSON.stringify({ name, kind: 'text' }),
          })
        }
        const channels = await http<Channel[]>(`/guilds/${guild.id}/channels`)
        return { guild, channels }
      }
      await delay(800)
      const id = `${slug(body.name)}-${Date.now().toString(36)}`
      const guild: Guild = {
        id,
        name: body.name,
        short: body.short,
        kind: body.kind,
        scene: body.scene,
        membersTotal: 1,
        membersOnline: 1,
      }
      const channels: Channel[] = body.channels.map((name, i) => ({
        id: `${id}-${i}`,
        guildId: id,
        name,
        kind: 'text',
        topic: i === 0 ? `Добро пожаловать в ${body.name}` : undefined,
      }))
      mockGuilds.push(guild)
      mockChannels.push(...channels)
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

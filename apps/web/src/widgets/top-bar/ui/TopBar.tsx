import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useState } from 'react'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { userQueries } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { ApiError, http } from '@/shared/api'
import { env } from '@/shared/config'
import { spring } from '@/shared/lib/motion'
import { GlassPanel, Icon, toast } from '@/shared/ui'
import { TopBarActions } from './TopBarActions'
import './TopBar.css'

export function TopBar({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: users = [] } = useQuery(userQueries.all())
  const guild = guilds.find((g) => g.id === guildId)
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const voiceChannels = channels.filter((c) => c.kind === 'voice')
  // На реальном API «в сети» считаем по присутствию участников (core не отдаёт membersOnline)
  const online = users.filter((u) => u.presence !== 'offline').length
  const qc = useQueryClient()
  const [channelName, setChannelName] = useState('')

  const createChannel = async () => {
    const name = channelName.trim()
    if (!name) return
    try {
      await http(`/guilds/${guildId}/channels`, {
        method: 'POST',
        body: JSON.stringify({ name, kind: 'text' }),
      })
      setChannelName('')
      await qc.invalidateQueries({ queryKey: ['channels', guildId] })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Канал не создан',
        description: err instanceof ApiError ? err.message : '',
      })
    }
  }

  const invite = async () => {
    try {
      const { code } = await http<{ code: string; url: string }>(`/guilds/${guildId}/invites`, {
        method: 'POST',
      })
      await navigator.clipboard.writeText(code)
      toast({ tone: 'success', title: 'Код скопирован', description: code })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Не удалось создать приглашение',
        description: err instanceof ApiError ? err.message : '',
      })
    }
  }

  return (
    <GlassPanel as="header" corners className="topbar">
      {/* key: при смене сервера название клана въезжает заново */}
      <motion.span
        key={guildId}
        className="topbar__clan"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={spring.snappy}
      >
        {guild?.name}
      </motion.span>
      <span className="topbar__meta">
        {guild?.kind === 'clan' ? 'клан' : 'сообщество'} ·{' '}
        <b>{env.mocks('core') ? guild?.membersOnline : online} в сети</b>
      </span>
      <nav className="tabs" aria-label="Каналы">
        {channels
          .filter((c) => c.kind === 'text')
          .map((c) => (
            <Link
              key={c.id}
              to="/g/$guildId/c/$channelId"
              params={{ guildId, channelId: c.id }}
              className="tab"
              aria-current={c.id === channelId ? 'page' : undefined}
            >
              {/* Подсветка активной вкладки одна на все: при смене канала переезжает пружиной */}
              {c.id === channelId && (
                <motion.span layoutId="tab-active" className="tab__plate" transition={spring.snappy} />
              )}
              <span className="tab__label">
                #{c.name}
                {!!c.unread && c.id !== channelId && <span className="tab__n">{c.unread}</span>}
              </span>
            </Link>
          ))}
        {/* Голосовые каналы — после текстовых, с иконкой и числом людей внутри */}
        {voiceChannels.length > 0 && <span className="tabs__sep" aria-hidden="true" />}
        {voiceChannels.map((c) => {
          const count = rooms.find((r) => r.channelId === c.id)?.participantIds.length ?? 0
          return (
            <Link
              key={c.id}
              to="/g/$guildId/v/$channelId"
              params={{ guildId, channelId: c.id }}
              className="tab tab--voice"
              aria-current={c.id === channelId ? 'page' : undefined}
            >
              {c.id === channelId && (
                <motion.span layoutId="tab-active" className="tab__plate" transition={spring.snappy} />
              )}
              <span className="tab__label">
                <Icon name="volume" size={14} />
                {c.name}
                {count > 0 && <span className="tab__count">{count}</span>}
              </span>
            </Link>
          )
        })}
        {!env.mocks('core') && (
          <form
            className="tab-create"
            onSubmit={(e) => {
              e.preventDefault()
              void createChannel()
            }}
          >
            <input
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="новый канал"
              aria-label="Название канала"
            />
            <button type="submit">+</button>
            <button type="button" onClick={() => void invite()}>
              пригласить
            </button>
          </form>
        )}
      </nav>
      <TopBarActions />
    </GlassPanel>
  )
}

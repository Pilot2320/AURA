import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import { channelQueries } from '@/entities/channel'
import { guildQueries, useHiddenChannels } from '@/entities/guild'
import { useChannelUnread } from '@/entities/unread'
import { withLivePresence } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { CreateChannelForm, InviteButton } from '@/features/guild-admin'
import { spring } from '@/shared/lib/motion'
import { useSettingsNav } from '@/shared/lib/settings'
import { GlassPanel, Icon } from '@/shared/ui'
import { DrawerToggle } from './DrawerToggle'
import { TopBarActions } from './TopBarActions'
import './TopBar.css'

/** Непрочитанное во вкладке: красное число — упоминания, обычное — новые сообщения */
function TabUnread({ channelId }: { channelId: string }) {
  const unread = useChannelUnread(channelId)
  if (!unread?.count) return null
  return (
    <span className="tab__n" data-mention={unread.mentions > 0 || undefined}>
      {unread.mentions || (unread.count > 99 ? '99+' : unread.count)}
    </span>
  )
}

export function TopBar({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: members = [] } = useQuery({ ...guildQueries.members(guildId), select: withLivePresence })
  const guild = guilds.find((g) => g.id === guildId)
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const voiceChannels = channels.filter((c) => c.kind === 'voice')
  const hidden = useHiddenChannels(guildId)
  // Скрытые в «Моих настройках» каналы не показываем, кроме открытого сейчас
  const textChannels = channels.filter(
    (c) => c.kind === 'text' && (!hidden.includes(c.id) || c.id === channelId),
  )
  const settings = useSettingsNav()
  // «В сети» — участники этого клана с живым статусом из сокета (core не отдаёт membersOnline)
  const online = members.filter((u) => u.presence !== 'offline').length

  return (
    <GlassPanel as="header" corners className="topbar">
      <DrawerToggle side="left" />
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
      <button
        type="button"
        className="icon-btn topbar__settings"
        aria-label="Настройки клана"
        title="Настройки клана"
        onClick={() => settings.openGuild()}
      >
        <Icon name="settings" size={17} />
      </button>
      <span className="topbar__meta">
        {guild?.kind === 'clan' ? 'клан' : 'сообщество'} · <b>{online} в сети</b>
      </span>
      <nav className="tabs" aria-label="Каналы">
        {textChannels.map((c) => (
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
              {c.id !== channelId && <TabUnread channelId={c.id} />}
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
        {/* Новый канал и приглашение; на телефоне они в левой шторке */}
        <span className="topbar__admin">
          <CreateChannelForm guildId={guildId} />
          <InviteButton guildId={guildId} />
        </span>
      </nav>
      <DrawerToggle side="right" />
      <TopBarActions />
    </GlassPanel>
  )
}

import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { spring } from '@/shared/lib/motion'
import { GlassPanel } from '@/shared/ui'
import { TopBarActions } from './TopBarActions'
import './TopBar.css'

export function TopBar({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const guild = guilds.find((g) => g.id === guildId)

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
        {guild?.kind === 'clan' ? 'клан' : 'сообщество'} · <b>{guild?.membersOnline} в сети</b>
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
      </nav>
      <TopBarActions />
    </GlassPanel>
  )
}

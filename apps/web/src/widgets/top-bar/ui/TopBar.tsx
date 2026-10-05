import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { Avatar, userQueries } from '@/entities/user'
import { AppearanceMenu } from '@/features/appearance-settings'
import { LogoutButton } from '@/features/auth'
import { GlassPanel, Icon } from '@/shared/ui'
import './TopBar.css'

export function TopBar({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: me } = useQuery(userQueries.me())
  const guild = guilds.find((g) => g.id === guildId)

  return (
    <GlassPanel as="header" corners className="topbar">
      <span className="topbar__clan">{guild?.name}</span>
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
              #{c.name}
              {!!c.unread && c.id !== channelId && <span className="tab__n">{c.unread}</span>}
            </Link>
          ))}
      </nav>
      <div className="topbar__search surface-soft">
        <Icon name="search" size={14} />
        <span>Поиск</span>
        <kbd>Ctrl K</kbd>
      </div>
      <button type="button" className="icon-btn" aria-label="Уведомления">
        <Icon name="bell" size={18} />
      </button>
      {me && (
        <AppearanceMenu trigger={<Avatar user={me} size={32} ring="accent" />} extra={<LogoutButton />} />
      )}
    </GlassPanel>
  )
}

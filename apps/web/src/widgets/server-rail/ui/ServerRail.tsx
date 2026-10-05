import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { guildQueries } from '@/entities/guild'
import { GlassPanel, Icon, Logo } from '@/shared/ui'
import './ServerRail.css'

/** Колонка серверов. activeGuildId = 'home' — открыта главная (друзья и лички). */
export function ServerRail({ activeGuildId }: { activeGuildId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  return (
    <GlassPanel as="nav" className="rail" aria-label="Серверы">
      <span className="rail__logo">
        <Logo size={40} />
      </span>
      <Link
        to="/home"
        className="rail__srv surface-soft"
        data-active={activeGuildId === 'home'}
        aria-label="Главная: друзья и личные сообщения"
      >
        <Icon name="chat" size={18} />
      </Link>
      <span className="rail__div" />
      {guilds.map((g) => (
        <Link
          key={g.id}
          to="/g/$guildId/c/$channelId"
          params={{ guildId: g.id, channelId: g.id === 'night-raid' ? 'lfg' : 'general' }}
          className="rail__srv surface-soft"
          data-active={g.id === activeGuildId}
          aria-label={g.name}
        >
          {g.short}
          {!!g.unread && <span className="rail__badge">{g.unread}</span>}
        </Link>
      ))}
      <button type="button" className="rail__srv rail__add" aria-label="Добавить сервер">
        <Icon name="plus" size={18} />
      </button>
    </GlassPanel>
  )
}

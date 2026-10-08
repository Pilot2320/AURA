import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { guildQueries } from '@/entities/guild'
import { voiceQueries } from '@/entities/voice'
import { CreateChannelForm, InviteButton } from '@/features/guild-admin'
import { GlassPanel, Icon } from '@/shared/ui'
import './ChannelNav.css'

/**
 * Каналы клана списком — для левой шторки на телефоне, где вкладки в верхней панели тесные.
 * Внизу — новый канал и приглашение.
 */
export function ChannelNav({ guildId, channelId }: { guildId: string; channelId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const guild = guilds.find((g) => g.id === guildId)
  const text = channels.filter((c) => c.kind === 'text')
  const voice = channels.filter((c) => c.kind === 'voice')

  return (
    <GlassPanel as="nav" variant="dense" className="chnav" aria-label="Каналы клана">
      <header className="chnav__head">
        <b>{guild?.name}</b>
        <span>{guild?.kind === 'clan' ? 'клан' : 'сообщество'}</span>
      </header>
      <div className="chnav__body">
        <p className="chnav__group">Текстовые</p>
        {text.map((c) => (
          <Link
            key={c.id}
            to="/g/$guildId/c/$channelId"
            params={{ guildId, channelId: c.id }}
            className="chnav__item"
            aria-current={c.id === channelId ? 'page' : undefined}
          >
            <span className="chnav__hash">#</span>
            {c.name}
            {!!c.unread && c.id !== channelId && <span className="chnav__n">{c.unread}</span>}
          </Link>
        ))}
        {voice.length > 0 && <p className="chnav__group">Голосовые</p>}
        {voice.map((c) => {
          const count = rooms.find((r) => r.channelId === c.id)?.participantIds.length ?? 0
          return (
            <Link
              key={c.id}
              to="/g/$guildId/v/$channelId"
              params={{ guildId, channelId: c.id }}
              className="chnav__item"
              aria-current={c.id === channelId ? 'page' : undefined}
            >
              <Icon name="volume" size={15} />
              {c.name}
              {count > 0 && <span className="chnav__n">{count}</span>}
            </Link>
          )
        })}
      </div>
      <footer className="chnav__admin">
        <CreateChannelForm guildId={guildId} className="chnav__create" />
        <InviteButton guildId={guildId} className="chnav__invite" />
      </footer>
    </GlassPanel>
  )
}

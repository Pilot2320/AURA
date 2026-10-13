import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { channelQueries } from '@/entities/channel'
import { useMyRole } from '@/entities/guild'
import { Avatar, useUserMap } from '@/entities/user'
import { voiceQueries } from '@/entities/voice'
import { CreateChannelForm } from '@/features/guild-admin'
import { GlassPanel, Icon } from '@/shared/ui'

/**
 * Голосовые каналы клана, как в Discord: кто в каком сидит и кто показывает экран. Клик — в канал,
 * капитану и офицерам внизу — «новый голосовой».
 * Состав — из media (GET /guilds/:id/voice), обновляется событием voice:changed без опроса
 */
export function VoiceChannelsTile({ guildId }: { guildId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const { data: rooms = [] } = useQuery(voiceQueries.rooms(guildId))
  const { data: session } = useQuery(voiceQueries.current())
  const users = useUserMap()
  const role = useMyRole(guildId)
  const manager = role === 'captain' || role === 'officer'
  const voice = channels.filter((c) => c.kind === 'voice')
  const total = rooms.reduce((n, r) => n + r.participantIds.length, 0)

  return (
    <GlassPanel as="section" corners className="tile vtiles">
      <div className="tile__head">
        <span className="caps">Голосовые каналы</span>
        {total > 0 && <span className="tile__muted">{total} в голосе</span>}
      </div>
      {voice.length === 0 ? (
        <p className="stream__idle">В клане пока нет голосовых каналов.</p>
      ) : (
        <ul className="vtiles__list">
          {voice.map((c) => {
            const room = rooms.find((r) => r.channelId === c.id)
            const people = (room?.participantIds ?? []).flatMap((id) => users.get(id) ?? [])
            const here = session?.channelId === c.id
            return (
              <li key={c.id}>
                <Link
                  to="/g/$guildId/v/$channelId"
                  params={{ guildId, channelId: c.id }}
                  className="vtiles__channel"
                  data-here={here || undefined}
                >
                  <Icon name="volume" size={16} />
                  <span className="vtiles__name">{c.name}</span>
                  {room?.streamerId && (
                    <span className="badge-live" title="Кто-то показывает экран">
                      ЭКРАН
                    </span>
                  )}
                  {people.length > 0 && <span className="vtiles__count">{people.length}</span>}
                </Link>
                {people.length > 0 && (
                  <ul className="vtiles__people">
                    {people.slice(0, 6).map((u) => (
                      <li key={u.id} title={u.nickname}>
                        <Avatar user={u} size={22} />
                        <span>{u.nickname}</span>
                        {room?.streamerId === u.id && <Icon name="screen" size={13} />}
                      </li>
                    ))}
                    {people.length > 6 && <li className="vtiles__more">ещё {people.length - 6}</li>}
                  </ul>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {/* Новый голосовой канал — капитану и офицерам; после создания сразу открывается */}
      {manager && <CreateChannelForm guildId={guildId} kind="voice" className="vtiles__create" />}
    </GlassPanel>
  )
}

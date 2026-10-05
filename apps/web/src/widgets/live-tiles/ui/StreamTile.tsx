import { useQuery } from '@tanstack/react-query'
import { streamQueries } from '@/entities/stream'
import { Avatar, useUserMap } from '@/entities/user'
import { GlassPanel, Icon } from '@/shared/ui'

export function StreamTile({ guildId }: { guildId: string }) {
  const { data: stream } = useQuery(streamQueries.featured(guildId))
  const host = useUserMap().get(stream?.hostId ?? '')
  if (!stream) return null
  return (
    <GlassPanel as="section" corners className="tile">
      <div className="tile__head">
        <span className="caps">Стрим</span>
        <span className="badge-live">LIVE</span>
      </div>
      <div className="stream__screen">
        <button type="button" className="stream__play chamfer" aria-label="Смотреть стрим">
          <Icon name="play" size={18} />
        </button>
      </div>
      <div className="stream__row">
        {host && <Avatar user={host} size={24} />}
        {host?.nickname} · {stream.title}
        <span className="stream__viewers">{stream.viewers} зрителей</span>
      </div>
    </GlassPanel>
  )
}

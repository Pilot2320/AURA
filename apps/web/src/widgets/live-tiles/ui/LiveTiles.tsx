import type { ComponentType } from 'react'
import { ClanOnlineTile } from './ClanOnlineTile'
import { TournamentTile } from './TournamentTile'
import { VoiceChannelsTile } from './VoiceChannelsTile'
import './LiveTiles.css'

/**
 * Реестр плиток. Новая плитка (матч, ачивки, расписание) = новый компонент + строка в массиве.
 * Позже порядок можно хранить в настройках пользователя.
 */
const tiles: Array<ComponentType<{ guildId: string }>> = [VoiceChannelsTile, TournamentTile, ClanOnlineTile]

export function LiveTiles({ guildId }: { guildId: string }) {
  return (
    <aside className="tiles" aria-label="Живые плитки">
      {tiles.map((Tile) => (
        <Tile key={Tile.name} guildId={guildId} />
      ))}
    </aside>
  )
}

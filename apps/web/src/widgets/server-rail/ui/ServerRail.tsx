import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import { guildQueries } from '@/entities/guild'
import { streamQueries } from '@/entities/stream'
import { type ChannelUnread, useDmUnread, useGuildUnread } from '@/entities/unread'
import { spring } from '@/shared/lib/motion'
import { GlassPanel, Icon, Logo } from '@/shared/ui'
import './ServerRail.css'

/** Подсветка активного пункта — один элемент на всю колонку: при смене сервера он переезжает пружиной */
const ActivePlate = () => (
  <motion.span layoutId="rail-active" className="rail__plate" transition={spring.snappy} aria-hidden="true" />
)

/** Значок непрочитанного: число — если вас упомянули, ромб слева — если просто есть новые сообщения */
function UnreadMark({ unread }: { unread: Pick<ChannelUnread, 'count' | 'mentions'> }) {
  if (unread.mentions > 0) {
    return <span className="rail__badge">{unread.mentions > 99 ? '99+' : unread.mentions}</span>
  }
  return unread.count > 0 ? <span className="rail__dot" aria-hidden="true" /> : null
}
const GuildUnread = ({ guildId }: { guildId: string }) => <UnreadMark unread={useGuildUnread(guildId)} />
const DmUnread = () => <UnreadMark unread={useDmUnread()} />

/** Кто из отслеживаемых сейчас в эфире — красная точка у «Эфиров», как счётчик на Twitch */
function FollowingLive() {
  const { data: following = [] } = useQuery({ ...streamQueries.following(), refetchInterval: 60_000 })
  return following.length > 0 ? <span className="rail__live" aria-hidden="true" /> : null
}

/** Колонка серверов. activeGuildId = 'home' — главная (друзья и лички), 'live' — раздел «Эфиры». */
export function ServerRail({ activeGuildId }: { activeGuildId: string }) {
  const { data: guilds = [] } = useQuery(guildQueries.list())
  return (
    <GlassPanel as="nav" className="rail" aria-label="Кланы и разделы">
      <span className="rail__logo">
        <Logo size={40} />
      </span>
      <Link
        to="/home"
        className="rail__srv"
        data-active={activeGuildId === 'home'}
        aria-label="Главная: друзья и личные сообщения"
      >
        {activeGuildId === 'home' && <ActivePlate />}
        <span className="rail__label">
          <Icon name="chat" size={18} />
        </span>
        {activeGuildId !== 'home' && <DmUnread />}
      </Link>
      <Link
        to="/live"
        className="rail__srv"
        data-active={activeGuildId === 'live'}
        aria-label="Эфиры: трансляции игроков"
        title="Эфиры"
      >
        {activeGuildId === 'live' && <ActivePlate />}
        <span className="rail__label">
          <Icon name="play" size={17} />
        </span>
        {activeGuildId !== 'live' && <FollowingLive />}
      </Link>
      <Link
        to="/shop"
        className="rail__srv"
        data-active={activeGuildId === 'shop'}
        aria-label="Магазин и коллекция"
        title="Магазин"
      >
        {activeGuildId === 'shop' && <ActivePlate />}
        <span className="rail__label">
          <Icon name="gem" size={18} />
        </span>
      </Link>
      <span className="rail__div" />
      {guilds.map((g) => (
        <Link
          key={g.id}
          to="/g/$guildId"
          params={{ guildId: g.id }}
          className="rail__srv"
          data-active={g.id === activeGuildId}
          aria-label={g.name}
        >
          {g.id === activeGuildId && <ActivePlate />}
          {/* Свой значок клана (бэкенд #22) — вместо тега */}
          {g.iconUrl ? (
            <img className="rail__icon" src={g.iconUrl} alt="" draggable={false} />
          ) : (
            <span className="rail__label">{g.short}</span>
          )}
          {g.id !== activeGuildId && <GuildUnread guildId={g.id} />}
        </Link>
      ))}
      <Link to="/new" className="rail__srv rail__add" aria-label="Создать клан или вступить по приглашению">
        <span className="rail__label">
          <Icon name="plus" size={18} />
        </span>
      </Link>
    </GlassPanel>
  )
}

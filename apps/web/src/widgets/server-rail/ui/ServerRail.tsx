import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { guildQueries } from '@/entities/guild'
import { spring } from '@/shared/lib/motion'
import { GlassPanel, Icon, Logo } from '@/shared/ui'
import './ServerRail.css'

/** Подсветка активного пункта — один элемент на всю колонку: при смене сервера он переезжает пружиной */
const ActivePlate = () => (
  <motion.span layoutId="rail-active" className="rail__plate" transition={spring.snappy} aria-hidden="true" />
)

/** Канал, который открывается при переходе на сервер (позже — последний открытый, из настроек) */
const defaultChannel: Record<string, string> = {
  'night-raid': 'lfg',
  'pixel-party': 'px-general',
  indie: 'indie-general',
  speedrun: 'sr-general',
}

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
        className="rail__srv"
        data-active={activeGuildId === 'home'}
        aria-label="Главная: друзья и личные сообщения"
      >
        {activeGuildId === 'home' && <ActivePlate />}
        <span className="rail__label">
          <Icon name="chat" size={18} />
        </span>
      </Link>
      <span className="rail__div" />
      {guilds.map((g) => (
        <Link
          key={g.id}
          to="/g/$guildId/c/$channelId"
          params={{ guildId: g.id, channelId: defaultChannel[g.id] ?? 'general' }}
          className="rail__srv"
          data-active={g.id === activeGuildId}
          aria-label={g.name}
        >
          {g.id === activeGuildId && <ActivePlate />}
          <span className="rail__label">{g.short}</span>
          {!!g.unread && <span className="rail__badge">{g.unread}</span>}
        </Link>
      ))}
      <button type="button" className="rail__srv rail__add" aria-label="Добавить сервер">
        <span className="rail__label">
          <Icon name="plus" size={18} />
        </span>
      </button>
    </GlassPanel>
  )
}

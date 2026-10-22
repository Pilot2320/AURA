import type { Guild } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link, useRouterState } from '@tanstack/react-router'
import { type ReactNode, useEffect, useState } from 'react'
import { guildQueries } from '@/entities/guild'
import { streamQueries } from '@/entities/stream'
import { useDmUnread, useGuildUnread } from '@/entities/unread'
import { useDrawers } from '@/shared/lib/drawer'
import { Drawer, Icon, type IconName } from '@/shared/ui'
import './MobileTabs.css'

type Sheet = 'dms' | 'clans' | null

function Tab({
  icon,
  label,
  active,
  mark,
  ...rest
}: {
  icon: IconName
  label: string
  active: boolean
  mark?: ReactNode
} & ({ to: string; onClick?: never } | { onClick: () => void; to?: never })) {
  const inner = (
    <>
      <span className="mtabs__icon">
        <Icon name={icon} size={20} />
        {mark}
      </span>
      <span className="mtabs__label">{label}</span>
    </>
  )
  return rest.to ? (
    <Link to={rest.to} className="mtabs__tab" data-active={active || undefined}>
      {inner}
    </Link>
  ) : (
    <button
      type="button"
      className="mtabs__tab"
      data-active={active || undefined}
      aria-haspopup="dialog"
      onClick={rest.onClick}
    >
      {inner}
    </button>
  )
}

/** Непрочитанное в клане: число упоминаний или ромб */
function GuildMark({ guildId }: { guildId: string }) {
  const u = useGuildUnread(guildId)
  if (u.mentions > 0) return <span className="mtabs__count">{u.mentions > 99 ? '99+' : u.mentions}</span>
  return u.count > 0 ? <span className="mtabs__dot" aria-hidden="true" /> : null
}

function ClanRow({ guild, active }: { guild: Guild; active: boolean }) {
  return (
    <Link
      to="/g/$guildId"
      params={{ guildId: guild.id }}
      className="mclans__row"
      data-active={active || undefined}
    >
      {guild.iconUrl ? (
        <img className="mclans__icon" src={guild.iconUrl} alt="" draggable={false} />
      ) : (
        <span className="mclans__icon">{guild.short}</span>
      )}
      <span className="mclans__name">{guild.name}</span>
      <GuildMark guildId={guild.id} />
    </Link>
  )
}

/**
 * Нижняя панель телефона (≤820px): Главная · Лички · Кланы · Эфиры — всё главное в один тап, без поиска
 * спрятанной шторки. «Лички» и «Кланы» открывают списки (лички приходят слотом — виджет соседнего слоя).
 * Панель — отдельная строка под раскладкой, а не стекло поверх чата: размывать прокручиваемый чат
 * под ней пришлось бы каждый кадр. Пока открыта клавиатура, панель прячется (CSS).
 */
export function MobileTabs({ dmList }: { dmList: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { data: guilds = [] } = useQuery(guildQueries.list())
  const { data: following = [] } = useQuery({ ...streamQueries.following(), refetchInterval: 60_000 })
  const dmUnread = useDmUnread()
  const [sheet, setSheet] = useState<Sheet>(null)
  const closeDrawers = useDrawers((s) => s.close)
  // Повторное нажатие на открытый список закрывает его; шторка верхней панели уступает место
  const toggle = (next: Exclude<Sheet, null>) => {
    closeDrawers()
    setSheet((cur) => (cur === next ? null : next))
  }

  // Перешли куда-то из списка — он закрывается
  useEffect(() => {
    if (pathname) setSheet(null)
  }, [pathname])

  const guildId = /^\/g\/([^/]+)/.exec(pathname)?.[1]
  const onHome = pathname === '/home' || pathname === '/home/'
  const inDm = pathname.startsWith('/home/dm')

  return (
    <>
      <nav className="mtabs" aria-label="Разделы">
        <Tab to="/home" icon="users" label="Главная" active={onHome && !sheet} />
        <Tab
          icon="chat"
          label="Лички"
          active={sheet === 'dms' || (inDm && !sheet)}
          onClick={() => toggle('dms')}
          mark={
            dmUnread.mentions + dmUnread.count > 0 ? (
              <span className="mtabs__count">
                {dmUnread.mentions || (dmUnread.count > 99 ? '99+' : dmUnread.count)}
              </span>
            ) : null
          }
        />
        <Tab
          icon="shield"
          label="Кланы"
          active={sheet === 'clans' || ((!!guildId || pathname === '/new') && !sheet)}
          onClick={() => toggle('clans')}
        />
        <Tab
          to="/live"
          icon="play"
          label="Эфиры"
          active={pathname.startsWith('/live') && !sheet}
          mark={following.length > 0 ? <span className="mtabs__live" aria-hidden="true" /> : null}
        />
      </nav>

      <Drawer
        side="left"
        open={sheet === 'dms'}
        onClose={() => setSheet(null)}
        label="Личные сообщения"
        className="nav-drawer mtabs-sheet"
      >
        {dmList}
      </Drawer>
      <Drawer
        side="left"
        open={sheet === 'clans'}
        onClose={() => setSheet(null)}
        label="Кланы"
        className="nav-drawer mtabs-sheet"
      >
        <div className="mclans glass glass--dense">
          <h2 className="mclans__title">Кланы</h2>
          {guilds.length === 0 && <p className="mclans__empty">Вы пока ни в одном клане.</p>}
          {guilds.map((g) => (
            <ClanRow key={g.id} guild={g} active={g.id === guildId} />
          ))}
          <Link to="/new" className="mclans__row mclans__add">
            <span className="mclans__icon">
              <Icon name="plus" size={18} />
            </span>
            <span className="mclans__name">Создать клан или вступить</span>
          </Link>
        </div>
      </Drawer>
    </>
  )
}

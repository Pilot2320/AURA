import type { LiveStream, User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import type { CSSProperties } from 'react'
import { categoryLabel, streamCategories, streamQueries } from '@/entities/stream'
import { Avatar, Nick, useUserMap } from '@/entities/user'
import { formatCompact } from '@/shared/lib'
import { Button, Emblem, GlassPanel, Icon, LogoLoader } from '@/shared/ui'
import './LiveBrowsePage.css'

/**
 * Превью эфира. Кадров с сервера нет — рисуем канал ведущего: его баннер, а без баннера — градиент его цвета
 * и крупный аватар. Поверх — LIVE и зрители, как на Twitch
 */
function StreamCard({ stream, host }: { stream: LiveStream; host?: User }) {
  return (
    <li className="scard">
      <Link to="/live/$streamId" params={{ streamId: stream.id }} className="scard__link">
        <span
          className="scard__thumb"
          style={{ '--host': host?.color ?? 'var(--accent)' } as CSSProperties}
          data-banner={host?.bannerUrl ? true : undefined}
        >
          {host?.bannerUrl ? (
            <img src={host.bannerUrl} alt="" draggable={false} />
          ) : (
            host && (
              <span className="scard__face">
                <Avatar user={host} size={72} />
              </span>
            )
          )}
          <span className="badge-live">LIVE</span>
          <span className="scard__viewers">{formatCompact(stream.viewers)} зрителей</span>
        </span>
        <span className="scard__row">
          {host && <Avatar user={host} size={36} />}
          <span className="scard__text">
            <b>{stream.title}</b>
            <small>{host ? <Nick user={host} /> : 'Ведущий'}</small>
            {stream.category && <em>{categoryLabel(stream.category)}</em>}
          </span>
        </span>
      </Link>
    </li>
  )
}

/**
 * Каталог «Эфиры», как главная Twitch: отслеживаемые в эфире, ниже — все эфиры площадки, самые смотримые
 * первыми; фильтр по категории живёт в адресе (?category=fps) — ссылкой можно поделиться
 */
export function LiveBrowsePage() {
  const { category } = useSearch({ from: '/_app/live/' })
  const navigate = useNavigate()
  const liveQuery = useQuery(streamQueries.live())
  const followingQuery = useQuery(streamQueries.following())
  const { data: live = [], isSuccess } = liveQuery
  const { data: following = [] } = followingQuery
  // Ведущие эфиров площадки обычно не среди знакомых — дозапрашиваем по id
  const users = useUserMap([...live, ...following].map((s) => s.hostId))
  const followedIds = new Set(following.map((s) => s.id))
  const shown = live.filter((s) => !category || s.category === category)
  const followingShown = following.filter((s) => !category || s.category === category)
  const rest = shown.filter((s) => !followedIds.has(s.id))
  const counts = new Map<string, number>()
  for (const s of live) if (s.category) counts.set(s.category, (counts.get(s.category) ?? 0) + 1)

  const pick = (value?: string) => void navigate({ to: '/live', search: value ? { category: value } : {} })

  return (
    <GlassPanel as="main" variant="dense" className="lbrowse">
      <header className="lbrowse__head">
        <div>
          <h1>Эфиры</h1>
          <p>
            {live.length > 0
              ? `Сейчас в эфире: ${live.length}. Смотреть может любой игрок AURA — клан не нужен.`
              : 'Трансляции игроков AURA. Смотреть может любой — клан не нужен.'}
          </p>
        </div>
        <Link to="/live/new" className="lbrowse__golive">
          <Icon name="play" size={14} />
          Начать эфир
        </Link>
      </header>

      <div className="lbrowse__cats">
        <button type="button" aria-pressed={!category} onClick={() => pick()}>
          Все
          <span>{live.length}</span>
        </button>
        {streamCategories.map((c) => (
          <button
            key={c.value}
            type="button"
            aria-pressed={category === c.value}
            onClick={() => pick(c.value)}
          >
            {c.label}
            {counts.get(c.value) ? <span>{counts.get(c.value)}</span> : null}
          </button>
        ))}
      </div>

      <div className="lbrowse__scroll">
        {liveQuery.isPending && <LogoLoader label="Загрузка эфиров" size={96} />}
        {liveQuery.isError && (
          <div className="lbrowse__empty" role="alert">
            <p>Не удалось загрузить эфиры.</p>
            <Button loading={liveQuery.isFetching} onClick={() => void liveQuery.refetch()}>
              Повторить загрузку
            </Button>
          </div>
        )}
        {followingQuery.isError && (
          <div className="lbrowse__empty" role="alert">
            <p>Не удалось загрузить подписки.</p>
            <Button loading={followingQuery.isFetching} onClick={() => void followingQuery.refetch()}>
              Повторить загрузку подписок
            </Button>
          </div>
        )}
        {followingShown.length > 0 && (
          <section aria-labelledby="lb-following">
            <h2 id="lb-following" className="lbrowse__title">
              Отслеживаемые в эфире
            </h2>
            <ul className="lbrowse__grid">
              {followingShown.map((s) => (
                <StreamCard key={s.id} stream={s} host={users.get(s.hostId)} />
              ))}
            </ul>
          </section>
        )}
        {rest.length > 0 && (
          <section aria-labelledby="lb-all">
            <h2 id="lb-all" className="lbrowse__title">
              {category
                ? categoryLabel(category)
                : followingShown.length > 0
                  ? 'Другие эфиры'
                  : 'Сейчас в эфире'}
            </h2>
            <ul className="lbrowse__grid">
              {rest.map((s) => (
                <StreamCard key={s.id} stream={s} host={users.get(s.hostId)} />
              ))}
            </ul>
          </section>
        )}
        {isSuccess && shown.length === 0 && (
          <div className="lbrowse__empty">
            <Emblem size={110} className="empty-emblem" />
            <b>
              {category ? `В категории «${categoryLabel(category)}» сейчас пусто` : 'Сейчас никто не в эфире'}
            </b>
            <p>Новая трансляция появится здесь после запуска эфира.</p>
            <Link to="/live/new" className="lbrowse__golive">
              <Icon name="play" size={14} />
              Начать эфир
            </Link>
          </div>
        )}
      </div>
    </GlassPanel>
  )
}

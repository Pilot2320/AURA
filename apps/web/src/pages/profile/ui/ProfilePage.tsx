import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { type CSSProperties, useEffect } from 'react'
import {
  Avatar,
  cardBackground,
  DevBadge,
  linkKind,
  Nick,
  presenceColor,
  presenceLabel,
  useLook,
  userQueries,
  useUserMap,
} from '@/entities/user'
import { PublicEquipment } from '@/features/shop'
import { SteamCard } from '@/features/steam'
import { ApiError } from '@/shared/api'
import { safeColor } from '@/shared/lib'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, Emblem, GlassPanel, Icon, LogoLoader } from '@/shared/ui'
import { useScenePreview } from '@/widgets/background-scene'
import { ServerRail } from '@/widgets/server-rail'
import './ProfilePage.css'

/** «#8b5cff» → «139 92 255» для rgb(var(--accent-rgb) / …) */
const hexRgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)).join(' ')

/**
 * Страница профиля, как в Steam: фон-сцена игрока, шапка с узором или баннером, крупный аватар с рамкой,
 * ник с оформлением, статус, «о себе», любимые игры, ссылки и галерея. Свой профиль — «Оформить профиль»
 */
export function ProfilePage() {
  const { userId } = useParams({ from: '/_app/u/$userId' })
  const users = useUserMap()
  const { data: me } = useQuery(userQueries.me())
  const profileQuery = useQuery({
    ...userQueries.one(userId),
    enabled: !users.has(userId) && me?.id !== userId,
  })
  const user = me?.id === userId ? me : (users.get(userId) ?? profileQuery.data)
  const look = useLook(user)
  const setScene = useScenePreview((s) => s.set)
  const settings = useSettingsNav()

  // Фон приложения перетекает в сцену игрока, пока открыта его страница
  useEffect(() => {
    setScene(look?.page?.scene ?? null)
    return () => setScene(null)
  }, [look?.page?.scene, setScene])

  if (!user) {
    return (
      <div className="profile">
        <ServerRail activeGuildId="" />
        <GlassPanel as="main" variant="dense" className="profile__main profile__empty">
          {profileQuery.isPending ? (
            <LogoLoader label="Загрузка профиля" size={110} />
          ) : (
            <>
              <Emblem size={110} className="empty-emblem" />
              <b>Не удалось открыть профиль</b>
              <p role="alert">
                {profileQuery.error instanceof ApiError && [403, 404].includes(profileQuery.error.status)
                  ? 'Игрок не найден или профиль недоступен этому аккаунту.'
                  : 'Данные профиля сейчас недоступны.'}
              </p>
              <Button loading={profileQuery.isFetching} onClick={() => void profileQuery.refetch()}>
                Повторить загрузку
              </Button>
            </>
          )}
        </GlassPanel>
      </div>
    )
  }

  const self = user.id === me?.id
  // Свой профиль открыт — значит, вы в сети (в «me» живого присутствия нет)
  const presence = self ? 'online' : (user.presence ?? 'offline')
  const accent = look?.page?.accent
  const page = {
    '--profile-color': safeColor(user.color),
    ...(accent ? { '--accent': accent, '--accent-hi': accent, '--accent-rgb': hexRgb(accent) } : {}),
  } as CSSProperties
  const hero: CSSProperties = user.bannerUrl
    ? {
        backgroundImage: `linear-gradient(180deg, transparent 30%, rgb(7 6 14 / 0.85)), url("${user.bannerUrl}")`,
      }
    : look?.card
      ? {
          background: `linear-gradient(180deg, transparent 30%, rgb(7 6 14 / 0.85)), ${cardBackground(look.card)}`,
        }
      : {}
  const games = look?.page?.games ?? []
  const links = look?.page?.links ?? []
  const gallery = look?.page?.gallery ?? []

  return (
    <div className="profile" style={page}>
      <ServerRail activeGuildId="" />
      <GlassPanel as="main" variant="dense" className="profile__main">
        <header className="profile__hero" style={hero}>
          <div className="profile__id">
            <Avatar user={user} size={120} presence={presence} card={false} />
            <div className="profile__names">
              <h1 className="profile__nick">
                <Nick user={user} />
              </h1>
              <DevBadge user={user} full />
              <p className="profile__presence">
                <i style={{ background: presenceColor[presence] }} aria-hidden="true" />
                {user.activity || presenceLabel[presence]}
              </p>
              {look?.status && (
                <p className="profile__status">
                  {look.status.emoji && <span aria-hidden="true">{look.status.emoji} </span>}
                  {look.status.text}
                </p>
              )}
            </div>
          </div>
          <div className="profile__actions">
            {self ? (
              <Button size="sm" variant="primary" icon="crown" onClick={() => settings.openUser('look')}>
                Оформить профиль
              </Button>
            ) : (
              <Link to="/home/dm/$userId" params={{ userId: user.id }} className="btn btn--primary btn--sm">
                <span className="btn__label">
                  <i className="btn__gem" aria-hidden="true" />
                  <span className="btn__text">Написать</span>
                </span>
              </Link>
            )}
          </div>
        </header>

        <div className="profile__body">
          <PublicEquipment key={user.id} userId={user.id} />
          <SteamCard key={`steam-${user.id}`} userId={user.id} self={self} />
          <section className="profile__block">
            <h2 className="caps">О себе</h2>
            <p>
              {user.bio ||
                (self
                  ? 'Описание добавляется в настройках «Данные профиля».'
                  : 'Игрок пока ничего о себе не рассказал.')}
            </p>
          </section>
          {games.length > 0 && (
            <section className="profile__block">
              <h2 className="caps">Любимые игры</h2>
              <ul className="profile__games">
                {games.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </section>
          )}
          {links.length > 0 && (
            <section className="profile__block">
              <h2 className="caps">Ссылки</h2>
              <ul className="profile__links">
                {links.map((url) => {
                  const kind = linkKind(url)
                  return (
                    <li key={url}>
                      <a href={url} target="_blank" rel="noreferrer noopener nofollow">
                        <Icon name={kind.icon} size={16} />
                        {kind.label}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
          {gallery.length > 0 && (
            <section className="profile__block profile__block--wide">
              <h2 className="caps">Галерея</h2>
              <div className="profile__gallery">
                {gallery.map((g) => (
                  <a key={g.fileId} href={g.url} target="_blank" rel="noreferrer noopener">
                    <img src={g.url} alt="" loading="lazy" />
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      </GlassPanel>
    </div>
  )
}

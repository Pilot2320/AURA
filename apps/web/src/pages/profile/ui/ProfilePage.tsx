import { useQuery } from '@tanstack/react-query'
import { Link, useParams } from '@tanstack/react-router'
import { type CSSProperties, useEffect } from 'react'
import {
  Avatar,
  DevBadge,
  Nick,
  presenceColor,
  presenceLabel,
  useLook,
  userQueries,
  useUserMap,
} from '@/entities/user'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, Emblem, GlassPanel } from '@/shared/ui'
import { useScenePreview } from '@/widgets/background-scene'
import { ServerRail } from '@/widgets/server-rail'
import './ProfilePage.css'

/**
 * Страница профиля, как в Steam: фон-сцена игрока, крупный аватар с рамкой, ник с оформлением, статус,
 * «о себе» и витрина любимых игр. Открывается из карточки игрока; свою можно сразу оформить
 */
export function ProfilePage() {
  const { userId } = useParams({ from: '/_app/u/$userId' })
  const users = useUserMap()
  const { data: me } = useQuery(userQueries.me())
  const user = me?.id === userId ? me : users.get(userId)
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
          <Emblem size={110} className="empty-emblem" />
          <b>Игрок не найден</b>
          <p>Профиль виден, если у вас общий клан, переписка или вы друзья.</p>
        </GlassPanel>
      </div>
    )
  }

  const self = user.id === me?.id
  // Свой профиль открыт — значит, вы в сети (в «me» живого присутствия нет)
  const presence = self ? 'online' : (user.presence ?? 'offline')
  const hero = {
    '--profile-color': user.color,
    ...(user.bannerUrl ? { '--profile-banner': `url("${user.bannerUrl}")` } : {}),
  } as CSSProperties

  return (
    <div className="profile">
      <ServerRail activeGuildId="" />
      <GlassPanel as="main" variant="dense" className="profile__main">
        <header className="profile__hero" data-banner={user.bannerUrl ? true : undefined} style={hero}>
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
          <section className="profile__block">
            <h2 className="caps">О себе</h2>
            <p>
              {user.bio ||
                (self
                  ? 'Расскажите о себе в настройках → «Профиль».'
                  : 'Игрок пока ничего о себе не рассказал.')}
            </p>
          </section>
          {look?.page?.games?.length ? (
            <section className="profile__block">
              <h2 className="caps">Любимые игры</h2>
              <ul className="profile__games">
                {look.page.games.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </GlassPanel>
    </div>
  )
}

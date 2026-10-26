import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { friendQueries } from '@/entities/friend'
import { guildQueries } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { PlayerCardView, userQueries } from '@/entities/user'
import { useFriendActions } from '@/features/friend-actions'
import { FollowChannelButton } from '@/features/stream-follow'
import { dur, ease } from '@/shared/lib/motion'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button } from '@/shared/ui'
import { type PlayerCardData, usePlayerCard } from '../model/playerCardStore'
import './PlayerCard.css'

const GAP = 12
const MARGIN = 12
/** Ширина карточки — та же, что в PlayerCard.css */
const WIDTH = 300

/**
 * Где встать: справа от ника, если влезает, иначе слева. У ника в верхней половине экрана карточка
 * растёт вниз, в нижней — вверх, поэтому её высоту (она меняется, пока грузится роль) мерить не нужно.
 */
function placement(anchor: PlayerCardData['anchor']) {
  const left =
    anchor.right + GAP + WIDTH <= window.innerWidth - MARGIN
      ? anchor.right + GAP
      : Math.max(MARGIN, anchor.left - GAP - WIDTH)
  const below = anchor.top < window.innerHeight / 2
  return {
    '--pop-left': `${left}px`,
    '--pop-top': below ? `${Math.max(MARGIN, anchor.top - 24)}px` : 'auto',
    '--pop-bottom': below ? 'auto' : `${Math.max(MARGIN, window.innerHeight - anchor.bottom - 24)}px`,
  } as CSSProperties
}

/**
 * Верх карточки так, чтобы она целиком была в окне: высоту знаем только после отрисовки, и она растёт, пока
 * грузится роль. Без этого на невысоком окне (или под видео звонка) карточка уходила за нижний край
 */
function fitTop(anchor: PlayerCardData['anchor'], height: number) {
  const below = anchor.top < window.innerHeight / 2
  const top = below ? anchor.top - 24 : anchor.bottom + 24 - height
  return Math.max(MARGIN, Math.min(top, window.innerHeight - MARGIN - height))
}

/** Карточка игрока у ника: кто это, роль в клане и что можно сделать — написать, позвать в друзья. */
export function PlayerCard({ card }: { card: PlayerCardData }) {
  const close = usePlayerCard((s) => s.close)
  const { data: users = [] } = useQuery(userQueries.all())
  const { data: members = [] } = useQuery({
    ...guildQueries.members(card.guildId ?? ''),
    enabled: !!card.guildId,
  })
  const { data: relationships = [] } = useQuery(friendQueries.all())
  const meId = useSession((s) => s.user?.id)
  const { add, accept } = useFriendActions()
  const settings = useSettingsNav()
  const ref = useRef<HTMLDivElement>(null)
  const [top, setTop] = useState<number>()
  const ready = users.some((u) => u.id === card.userId)

  // Телефон (≤600px) — лист снизу из CSS; на большом экране держим карточку в пределах окна
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !ready) return
    const place = () => setTop(window.innerWidth > 600 ? fitTop(card.anchor, el.offsetHeight) : undefined)
    place()
    const ro = new ResizeObserver(place)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ready, card.anchor])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    const onDown = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && close()
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('resize', close)
    }
  }, [close])

  const user = users.find((u) => u.id === card.userId)
  if (!user) return null

  const self = user.id === meId
  const role = members.find((m) => m.id === user.id)?.role
  const rel = relationships.find((r) => r.userId === user.id)

  const own = self ? (
    <Button
      size="sm"
      icon="user"
      onClick={() => {
        close()
        settings.openUser('profile')
      }}
    >
      Редактировать профиль
    </Button>
  ) : (
    <>
      <Link
        to="/home/dm/$userId"
        params={{ userId: user.id }}
        className="btn btn--primary btn--sm"
        onClick={close}
      >
        <span className="btn__label">
          <i className="btn__gem" aria-hidden="true" />
          <span className="btn__text">Написать</span>
        </span>
      </Link>
      {rel?.status === 'friend' ? (
        <Button size="sm" variant="ghost" icon="check" disabled>
          В друзьях
        </Button>
      ) : rel?.status === 'outgoing' ? (
        <Button size="sm" variant="ghost" disabled>
          Заявка отправлена
        </Button>
      ) : rel?.status === 'incoming' ? (
        <Button size="sm" icon="check" loading={accept.isPending} onClick={() => accept.mutate(user.id)}>
          Принять заявку
        </Button>
      ) : (
        <Button size="sm" icon="userPlus" loading={add.isPending} onClick={() => add.mutate(user.nickname)}>
          В друзья
        </Button>
      )}
      <FollowChannelButton userId={user.id} />
    </>
  )
  // Страница профиля — у всех: своя (оформить) и чужая (посмотреть витрину)
  const actions = (
    <>
      {own}
      <Link to="/u/$userId" params={{ userId: user.id }} className="btn btn--ghost btn--sm" onClick={close}>
        <span className="btn__label">
          <span className="btn__text">Профиль</span>
        </span>
      </Link>
    </>
  )

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={`Игрок ${user.nickname}`}
      className="pcard-pop"
      style={{
        ...placement(card.anchor),
        ...(top === undefined ? {} : { '--pop-top': `${top}px`, '--pop-bottom': 'auto' }),
      }}
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: dur.fast } }}
    >
      <PlayerCardView user={user} role={role} actions={actions} />
    </motion.div>
  )
}

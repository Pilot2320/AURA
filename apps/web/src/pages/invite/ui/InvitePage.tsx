import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { m as motion } from 'motion/react'
import type { CSSProperties } from 'react'
import { swatchFor } from '@/entities/guild'
import { inviteQueries } from '@/entities/invite'
import { useSession } from '@/entities/session'
import { Avatar } from '@/entities/user'
import { useAcceptInvite } from '@/features/accept-invite'
import { ApiError } from '@/shared/api'
import { fadeUp, spring } from '@/shared/lib/motion'
import { Button, GlassPanel, LogoLoader, toast, Wordmark } from '@/shared/ui'
import { BackgroundScene, sceneFor } from '@/widgets/background-scene'
import './InvitePage.css'

/** Сколько аватаров онлайн показать, остальных — числом */
const MAX_FACES = 5

/**
 * Приглашение в клан. Доступно и гостям: они видят клан и идут во вход, после которого
 * возвращаются сюда. Фон — сразу в сцене этого клана.
 */
export function InvitePage() {
  const { code } = useParams({ from: '/invite/$code' })
  const navigate = useNavigate()
  const status = useSession((s) => s.status)
  const authed = status === 'authenticated'
  // Пока сессия восстанавливается, не спрашиваем: иначе вошедший на миг выглядел бы гостем
  const {
    data: invite,
    isPending,
    error,
  } = useQuery({
    ...inviteQueries.preview(code, authed),
    enabled: status !== 'unknown',
  })
  /** Гость, а сервис показывает приглашение только после входа (#23) — зовём войти, а не «недействительно» */
  const needsLogin = !authed && error instanceof ApiError && error.status === 401
  const isError = !!error && !needsLogin
  const accept = useAcceptInvite(code)

  const guild = invite?.guild
  const online = invite?.online ?? []
  const channels = invite?.channels ?? []
  const alreadyMember = invite?.alreadyMember ?? false
  const [c1, c2] = swatchFor(guild?.scene)?.colors ?? ['#8B5CFF', '#3A1FA8']
  const redirect = `/invite/${code}`

  const join = () =>
    accept.mutate(undefined, {
      onSuccess: (g) => {
        toast({ tone: 'success', title: `Вы в клане ${g.name}`, description: 'Добро пожаловать!' })
        navigate({ to: '/g/$guildId', params: { guildId: g.id } })
      },
      onError: () =>
        toast({ tone: 'error', title: 'Не удалось вступить', description: 'Попробуйте ещё раз.' }),
    })

  return (
    <>
      <BackgroundScene scene={sceneFor(guild?.scene)} />
      <main className="invite">
        <Link to="/home" className="invite__brand" aria-label="AURA">
          <Wordmark height={18} />
        </Link>

        <motion.div
          className="invite__wrap"
          initial={{ opacity: 0, y: 36, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={spring.soft}
        >
          <GlassPanel
            as="section"
            corners
            className="invite__card glass-volume"
            aria-label="Приглашение в клан"
            aria-busy={isPending || undefined}
            glass={{ frostVar: '--glass-frost-card', refraction: 110, bezel: 40 }}
          >
            {isPending && <LogoLoader label="Ищем клан" size={120} />}

            {needsLogin && (
              <div className="invite__dead invite__guest">
                <i aria-hidden="true" />
                <h1>Вас пригласили в клан</h1>
                <p>
                  Войдите или создайте аккаунт — сразу после этого откроется приглашение, и вы вступите в один
                  клик.
                </p>
                <Button
                  variant="primary"
                  size="lg"
                  className="invite__cta"
                  onClick={() => navigate({ to: '/login', search: { redirect } })}
                >
                  Войти
                </Button>
                <Link to="/register" search={{ redirect }} className="invite__link">
                  Нет аккаунта? Создать за минуту
                </Link>
              </div>
            )}

            {isError && (
              <div className="invite__dead">
                <i aria-hidden="true" />
                <h1>Приглашение недействительно</h1>
                <p>Ссылка устарела или в ней опечатка. Попросите у капитана новую.</p>
                <Link to="/new" className="invite__link">
                  Ввести другой код
                </Link>
              </div>
            )}

            {invite && guild && (
              <motion.div
                className="invite__body"
                initial="hidden"
                animate="visible"
                variants={{ visible: { transition: { staggerChildren: 0.07, delayChildren: 0.15 } } }}
              >
                {/* Баннер клана (бэкенд #22) — шапкой карточки */}
                {guild.bannerUrl && (
                  <motion.div
                    variants={fadeUp}
                    className="invite__banner"
                    style={{ backgroundImage: `url("${guild.bannerUrl}")` }}
                    aria-hidden="true"
                  />
                )}
                <motion.div variants={fadeUp} className="invite__from">
                  {invite.inviter && <Avatar user={invite.inviter} size={26} />}
                  <span>
                    <b>{invite.inviter?.nickname ?? 'Капитан'}</b> приглашает вас в{' '}
                    {guild.kind === 'clan' ? 'клан' : 'сообщество'}
                  </span>
                </motion.div>

                <motion.div
                  className="invite__badge"
                  style={{ '--c1': c1, '--c2': c2 } as CSSProperties}
                  initial={{ opacity: 0, scale: 0.4, rotate: -45 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  transition={{ ...spring.snappy, delay: 0.25 }}
                >
                  {guild.iconUrl ? <img src={guild.iconUrl} alt="" draggable={false} /> : guild.short}
                </motion.div>

                <motion.h1 variants={fadeUp} className="invite__name">
                  {guild.name}
                </motion.h1>
                <motion.p variants={fadeUp} className="invite__meta">
                  <b>{guild.membersOnline} в сети</b> · {guild.membersTotal} участников
                </motion.p>

                <motion.div variants={fadeUp} className="invite__online">
                  <span className="invite__faces">
                    {online.slice(0, MAX_FACES).map((u, i) => (
                      <motion.span
                        key={u.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ ...spring.snappy, delay: 0.45 + i * 0.06 }}
                      >
                        <Avatar user={u} size={34} presence="online" />
                      </motion.span>
                    ))}
                  </span>
                  <span>
                    {online
                      .slice(0, 2)
                      .map((u) => u.nickname)
                      .join(', ')}
                    {guild.membersOnline > 2 && ` и ещё ${guild.membersOnline - 2} сейчас здесь`}
                  </span>
                </motion.div>

                <motion.div variants={fadeUp} className="invite__channels">
                  {channels.map((ch) => (
                    <span key={ch} className="invite__channel">
                      #{ch}
                    </span>
                  ))}
                </motion.div>

                <motion.div variants={fadeUp} className="invite__actions">
                  {!authed ? (
                    <>
                      <Button
                        variant="primary"
                        size="lg"
                        className="invite__cta"
                        onClick={() => navigate({ to: '/login', search: { redirect } })}
                      >
                        Войти и вступить
                      </Button>
                      <Link to="/register" search={{ redirect }} className="invite__link">
                        Нет аккаунта? Создать за минуту
                      </Link>
                    </>
                  ) : alreadyMember ? (
                    <>
                      <Button
                        variant="primary"
                        size="lg"
                        className="invite__cta"
                        onClick={() => navigate({ to: '/g/$guildId', params: { guildId: guild.id } })}
                      >
                        Открыть клан
                      </Button>
                      <span className="invite__note">Вы уже состоите в этом клане</span>
                    </>
                  ) : (
                    <Button
                      variant="primary"
                      size="lg"
                      className="invite__cta"
                      loading={accept.isPending}
                      onClick={join}
                    >
                      Вступить в {guild.kind === 'clan' ? 'клан' : 'сообщество'}
                    </Button>
                  )}
                </motion.div>
              </motion.div>
            )}
          </GlassPanel>
        </motion.div>
      </main>
    </>
  )
}

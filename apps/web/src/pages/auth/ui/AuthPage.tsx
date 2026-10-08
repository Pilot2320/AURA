import type { CodeChallenge } from '@aura/contracts'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useRef, useState } from 'react'
import { CodeStep, LoginForm, OAuthButtons, RegisterForm } from '@/features/auth'
import { dur, ease, fadeUp, spring, usePointerTilt } from '@/shared/lib/motion'
import { Emblem, GlassPanel, Segmented, Wordmark } from '@/shared/ui'
import { authScene, BackgroundScene } from '@/widgets/background-scene'
import './AuthPage.css'

type Mode = 'login' | 'register'

const modes = [
  { value: 'login', label: 'Вход' },
  { value: 'register', label: 'Регистрация' },
] as const

const features = ['Голосовые лобби с живым HUD', 'Своя сцена у каждого клана', 'Вход с кодом из письма']

/** Смена формы: уезжает в сторону переключения, поля новой формы появляются каскадом */
const formSwap: Variants = {
  hidden: (dir: number) => ({ opacity: 0, x: 56 * dir, filter: 'blur(6px)' }),
  visible: {
    opacity: 1,
    x: 0,
    filter: 'blur(0px)',
    transition: { ...spring.soft, staggerChildren: 0.05, delayChildren: 0.04 },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: -56 * dir,
    filter: 'blur(6px)',
    transition: { duration: dur.fast, ease: ease.out },
  }),
}

/** Сколько длится уход после успешного входа (полёт эмблемы), мс — потом переход в приложение */
const LEAVE_MS = 800

/**
 * Вход и регистрация. Один каркас на оба маршрута (/login, /register): эмблема собирается один раз,
 * а при переключении меняется только форма.
 */
export function AuthPage() {
  const mode: Mode = useRouterState({
    select: (s) => (s.location.pathname.startsWith('/register') ? 'register' : 'login'),
  })
  const search = useSearch({ strict: false }) as { redirect?: string }
  const navigate = useNavigate()
  const tilt = usePointerTilt(7)
  /** Карточка лишь слегка поворачивается к курсору — чтобы стекло ощущалось предметом, а не картинкой */
  const cardTilt = usePointerTilt(2)
  const [leaving, setLeaving] = useState(false)
  /** Сервер попросил код из письма (2FA) — вместо формы показываем ввод кода */
  const [challenge, setChallenge] = useState<CodeChallenge | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)

  const dir = mode === 'register' ? 1 : -1
  const switchMode = (next: Mode) =>
    navigate({ to: next === 'login' ? '/login' : '/register', search, replace: true })

  const beforeRedirect = () => {
    setLeaving(true)
    return new Promise<void>((resolve) => setTimeout(resolve, LEAVE_MS))
  }

  return (
    <>
      <BackgroundScene scene={authScene} />
      <main className="auth">
        <motion.section
          className="auth__hero"
          aria-label="AURA"
          animate={
            leaving ? { opacity: 0, transition: { delay: 0.32, duration: 0.4, ease: ease.out } } : undefined
          }
        >
          <div className="auth__stage">
            {/* После входа эмблема вспыхивает на месте: короткий толчок и свечение за ней */}
            {leaving && (
              <motion.div
                className="auth__flash"
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.55 }}
                animate={{ opacity: [0, 0.9, 0], scale: [0.55, 1.05, 1.35] }}
                transition={{ duration: 0.62, times: [0, 0.35, 1], ease: 'easeOut' }}
              />
            )}
            <motion.div
              className="auth__emblem-pulse"
              animate={leaving ? { scale: [1, 1.07, 0.97] } : undefined}
              transition={{ duration: 0.5, times: [0, 0.35, 1], ease: 'easeOut' }}
            >
              <motion.div
                className="auth__emblem-tilt"
                style={tilt}
                animate={{ y: [0, -8, 0] }}
                transition={{
                  duration: 6,
                  ease: 'easeInOut',
                  repeat: Number.POSITIVE_INFINITY,
                  delay: 1.6,
                }}
              >
                <Emblem intro alive className="auth__emblem" size={440} />
              </motion.div>
            </motion.div>
          </div>
          <Wordmark intro height={30} />
          <motion.p
            className="auth__tagline"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.slow, ease: ease.out, delay: 1.25 }}
          >
            Больше, чем мессенджер.
          </motion.p>
          <motion.p
            className="auth__lead"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: dur.slow, ease: ease.out, delay: 1.32 }}
          >
            Голос, чат, турниры и стримы клана — в одном окне.
          </motion.p>
          <motion.ul
            className="auth__features"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.08, delayChildren: 1.4 } } }}
          >
            {features.map((f) => (
              <motion.li key={f} variants={fadeUp}>
                <i aria-hidden="true" />
                {f}
              </motion.li>
            ))}
          </motion.ul>
        </motion.section>

        <motion.div
          ref={cardRef}
          className="auth__card-wrap"
          initial={{ opacity: 0, y: 40, scale: 0.94, filter: 'blur(14px)' }}
          animate={
            leaving
              ? { opacity: 0, scale: 0.94, transition: { duration: 0.4 } }
              : {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: 'blur(0px)',
                  // Любой filter у предка выключает backdrop-filter стекла — после появления снимаем его
                  transitionEnd: { filter: 'none' },
                }
          }
          transition={{ ...spring.soft, delay: 0.55 }}
        >
          <motion.div className="auth__card-tilt" style={cardTilt}>
            <GlassPanel
              as="section"
              corners
              className="auth__card glass-volume"
              aria-label="Вход в AURA"
              glass={{ frostVar: '--glass-frost-card', refraction: 110, bezel: 40 }}
            >
              {/* Пока ждём код из письма, шапка и переключатель сворачиваются */}
              <AnimatePresence initial={false}>
                {!challenge && (
                  <motion.div
                    key="head"
                    className="auth__head"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={spring.soft}
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.h1
                        key={mode}
                        className="auth__title"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -8 }}
                        transition={{ duration: dur.fast }}
                      >
                        {mode === 'login' ? 'С возвращением' : 'Новый игрок'}
                      </motion.h1>
                    </AnimatePresence>
                    <p className="auth__subtitle">
                      {mode === 'login'
                        ? 'Клан ждёт. Войдите, чтобы продолжить.'
                        : 'Аккаунт за минуту — и сразу в лобби.'}
                    </p>
                    <Segmented
                      label="Вход или регистрация"
                      options={modes}
                      value={mode}
                      onChange={switchMode}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <motion.div layout transition={spring.soft} className="auth__forms">
                <AnimatePresence mode="popLayout" initial={false} custom={challenge ? 1 : dir}>
                  <motion.div
                    key={challenge ? `code-${challenge.challengeId}` : mode}
                    custom={challenge ? 1 : dir}
                    variants={formSwap}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    {challenge ? (
                      <CodeStep
                        challenge={challenge}
                        beforeRedirect={beforeRedirect}
                        onBack={() => setChallenge(null)}
                      />
                    ) : (
                      <>
                        {mode === 'login' ? (
                          <LoginForm beforeRedirect={beforeRedirect} onChallenge={setChallenge} />
                        ) : (
                          <RegisterForm beforeRedirect={beforeRedirect} onChallenge={setChallenge} />
                        )}
                        <OAuthButtons />
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </GlassPanel>
          </motion.div>
        </motion.div>
      </main>

      {/* Переход в приложение: эмблема вспыхнула, экран входа растаял — затемнение до цвета фона приложения,
          из него интерфейс собирается каскадом. Только opacity и transform: их ведёт видеокарта */}
      {leaving && (
        <motion.div
          className="auth__outro-veil"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.42, duration: 0.38, ease: ease.out }}
        />
      )}
    </>
  )
}

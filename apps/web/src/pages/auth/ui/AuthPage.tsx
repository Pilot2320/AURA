import type { CodeChallenge } from '@aura/contracts'
import { useNavigate, useRouterState, useSearch } from '@tanstack/react-router'
import { AnimatePresence, m as motion, type Variants } from 'motion/react'
import { useRef, useState } from 'react'
import { CodeStep, LoginForm, OAuthButtons, PasswordRecoveryFlow, RegisterForm } from '@/features/auth'
import { LegalLinks } from '@/features/privacy/ui/LegalLinks'
import { dur, ease, fadeUp, spring, usePointerTilt } from '@/shared/lib/motion'
import { Emblem, GlassPanel, Segmented, Wordmark } from '@/shared/ui'
import { authScene, BackgroundScene } from '@/widgets/background-scene'
import './AuthPage.css'

type Mode = 'login' | 'register'

const modes = [
  { value: 'login', label: 'Вход' },
  { value: 'register', label: 'Регистрация' },
] as const

const features = ['Голосовые каналы и звонки', 'Своя сцена у каждого клана', 'Вход с кодом из письма']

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
const LEAVE_MS = 950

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
  const [loginEmail, setLoginEmail] = useState('')
  const [recovering, setRecovering] = useState(false)
  const showRecovery = mode === 'login' && recovering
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
          animate={leaving ? { opacity: 0, x: -60 } : undefined}
          transition={{ duration: 0.5, ease: ease.out }}
        >
          <div className="auth__stage">
            {/* После входа эмблема улетает отсюда в центр экрана — тот же layoutId у заставки ухода ниже */}
            {!leaving && (
              <motion.div layoutId="brand-emblem">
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
            )}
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
              className="auth__card glass-volume"
              aria-label={mode === 'login' ? 'Вход в AURA' : 'Регистрация в AURA'}
              glass={{ frostVar: '--glass-frost-card', refraction: 110, bezel: 40 }}
            >
              {/* Пока ждём код из письма, шапка и переключатель сворачиваются */}
              <AnimatePresence initial={false}>
                {!challenge && !showRecovery && (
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
                        {mode === 'login' ? 'Вход в AURA' : 'Регистрация'}
                      </motion.h1>
                    </AnimatePresence>
                    <p className="auth__subtitle">
                      {mode === 'login'
                        ? 'Почта и пароль аккаунта AURA.'
                        : 'Один аккаунт для чатов, звонков и кланов.'}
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
                    key={showRecovery ? 'recovery' : challenge ? `code-${challenge.challengeId}` : mode}
                    custom={challenge ? 1 : dir}
                    variants={formSwap}
                    initial="hidden"
                    animate="visible"
                    exit="exit"
                  >
                    {showRecovery ? (
                      <PasswordRecoveryFlow
                        initialEmail={loginEmail}
                        onBack={(email) => {
                          setLoginEmail(email)
                          setRecovering(false)
                        }}
                      />
                    ) : challenge ? (
                      <CodeStep
                        challenge={challenge}
                        beforeRedirect={beforeRedirect}
                        onBack={() => setChallenge(null)}
                      />
                    ) : (
                      <>
                        {mode === 'login' ? (
                          <LoginForm
                            beforeRedirect={beforeRedirect}
                            onChallenge={setChallenge}
                            initialEmail={loginEmail}
                            onRecover={(email) => {
                              setLoginEmail(email)
                              setRecovering(true)
                            }}
                          />
                        ) : (
                          <RegisterForm beforeRedirect={beforeRedirect} onChallenge={setChallenge} />
                        )}
                        <OAuthButtons />
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </motion.div>
              <LegalLinks />
            </GlassPanel>
          </motion.div>
        </motion.div>
      </main>

      {/* Переход в приложение: эмблема перелетает в центр, вспыхивает — и камера пролетает сквозь неё.
          Анимируются только transform и opacity (их ведёт видеокарта): filter на эмблеме, увеличенной
          в разы, заставлял браузер перерисовывать огромную картинку каждый кадр — заставка лагала. */}
      {leaving && (
        <div className="auth__outro" aria-hidden="true">
          <motion.div
            className="auth__outro-veil"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          />
          <motion.div
            className="auth__outro-flash"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: [0, 0.85, 0.35, 1, 0], scale: [0.6, 1, 0.9, 3, 4] }}
            transition={{ duration: LEAVE_MS / 1000, times: [0, 0.48, 0.62, 0.9, 1], ease: 'easeOut' }}
          />
          <motion.div layoutId="brand-emblem" transition={{ type: 'spring', stiffness: 190, damping: 24 }}>
            <motion.div
              className="auth__outro-zoom"
              animate={{ scale: [1, 1.08, 1, 4], opacity: [1, 1, 1, 0] }}
              transition={{
                duration: LEAVE_MS / 1000,
                times: [0, 0.48, 0.62, 1],
                ease: ['easeOut', 'easeIn', 'easeIn'],
              }}
            >
              <Emblem className="auth__emblem auth__emblem--flat auth__emblem--outro" size={440} />
            </motion.div>
          </motion.div>
        </div>
      )}
    </>
  )
}

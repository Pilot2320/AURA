import { Link, useRouter, useSearch } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { signInFromCookie } from '@/entities/session'
import { safeRedirect } from '@/features/auth'
import { spring } from '@/shared/lib/motion'
import { GlassPanel, toast } from '@/shared/ui'
import { authScene, BackgroundScene } from '@/widgets/background-scene'
import './AuthCallbackPage.css'

const names: Record<string, string> = { steam: 'Steam', google: 'Google' }

/**
 * Возврат после входа через Steam или Google. auth уже поставил refresh-cookie —
 * берём сессию и уходим туда, откуда начинали. Ошибку показываем здесь же.
 */
export function AuthCallbackPage() {
  const router = useRouter()
  const search = useSearch({ from: '/auth/callback' })
  const provider = names[search.provider ?? ''] ?? 'внешний сервис'
  const [failed, setFailed] = useState(search.status !== 'ok')
  const started = useRef(false)

  useEffect(() => {
    if (search.status !== 'ok' || started.current) return
    started.current = true
    signInFromCookie()
      .then(() => {
        toast({
          tone: 'success',
          title: search.new ? 'Аккаунт создан' : `Вы вошли через ${provider}`,
          description: search.new ? `Привязан к ${provider}. Добро пожаловать в AURA!` : undefined,
        })
        router.history.replace(safeRedirect(search.redirect))
      })
      .catch(() => setFailed(true))
  }, [search, provider, router])

  return (
    <>
      <BackgroundScene scene={authScene} />
      <main className="oauth-cb">
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={spring.soft}
        >
          <GlassPanel as="section" corners className="oauth-cb__card glass-volume" aria-live="polite">
            {failed ? (
              <>
                <i className="oauth-cb__mark oauth-cb__mark--error" aria-hidden="true" />
                <h1>Не получилось войти через {provider}</h1>
                <p>
                  {search.code === 'oauth_denied'
                    ? 'Вы отменили вход на стороне сервиса.'
                    : 'Сервис не ответил или что-то пошло не так. Попробуйте ещё раз.'}
                </p>
                <Link to="/login" search={{}} className="oauth-cb__link">
                  Вернуться ко входу
                </Link>
              </>
            ) : (
              <>
                <i className="oauth-cb__mark" aria-hidden="true" />
                <h1>Входим через {provider}…</h1>
                <p>Секунду, проверяем аккаунт</p>
              </>
            )}
          </GlassPanel>
        </motion.div>
      </main>
    </>
  )
}

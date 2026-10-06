import { useEffect, useState } from 'react'
import { authApi } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { env } from '@/shared/config'
import { toast } from '@/shared/ui'

/** Пункт меню профиля. По умолчанию выключен, пока человек сам не включит. */
export function LoginTwoFactorItem() {
  const [enabled, setEnabled] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    if (env.mocks('auth')) return
    let alive = true
    authApi.settings().then(
      (settings) => {
        if (alive) setEnabled(settings.loginTwoFactor)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])

  if (env.mocks('auth')) return null

  const toggle = async () => {
    if (pending) return
    const next = !enabled
    setPending(true)
    try {
      const settings = await authApi.setLoginTwoFactor(next)
      setEnabled(settings.loginTwoFactor)
      toast({
        tone: 'info',
        title: settings.loginTwoFactor ? 'Код при входе включён' : 'Код при входе выключен',
        description: settings.loginTwoFactor ? 'При следующем входе пришлём код на почту.' : undefined,
      })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Не удалось сохранить',
        description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз',
      })
    } finally {
      setPending(false)
    }
  }

  return (
    <button type="button" role="menuitemcheckbox" aria-checked={enabled} disabled={pending} onClick={toggle}>
      {enabled ? 'Код при входе включён' : 'Код при входе выключен'}
    </button>
  )
}

import { useEffect, useState } from 'react'
import { authApi } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { toast } from '@/shared/ui'

/** Код на почту при входе (auth: GET/PATCH /auth/settings). По умолчанию выключен, пока человек сам не включит. */
export function useLoginTwoFactor() {
  const [enabled, setEnabled] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let alive = true
    authApi.settings().then(
      (settings) => {
        if (!alive) return
        setEnabled(settings.loginTwoFactor)
        setLoaded(true)
      },
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [])

  const set = async (next: boolean) => {
    if (pending) return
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

  return { enabled, loaded, pending, set }
}

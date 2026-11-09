import { create } from 'zustand'
import { legalVersion } from '@/shared/lib/legal/config'

export const cookieNoticeKey = 'aura-cookie-notice-version'

export function isCookieNoticeAcknowledged(): boolean {
  try {
    return localStorage.getItem(cookieNoticeKey) === legalVersion
  } catch {
    return false
  }
}

/** Только отметка о просмотре информации в этом браузере. Журнал согласий ведёт сервер. */
export const useCookieNotice = create<{
  open: boolean
  show: () => void
  acknowledge: () => void
}>(() => ({
  open: !isCookieNoticeAcknowledged(),
  show: () => useCookieNotice.setState({ open: true }),
  acknowledge: () => {
    try {
      localStorage.setItem(cookieNoticeKey, legalVersion)
    } catch {
      // При запрете хранилища уведомление закрывается до перезагрузки страницы.
    }
    useCookieNotice.setState({ open: false })
  },
}))

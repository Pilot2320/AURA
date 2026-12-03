import { useEffect, useId, useLayoutEffect, useRef } from 'react'
import { Button } from '@/shared/ui'
import { cookieNoticeKey, isCookieNoticeAcknowledged, useCookieNotice } from '../model/cookieNotice'
import './privacy.css'

export function CookieNotice() {
  const open = useCookieNotice((state) => state.open)
  const acknowledge = useCookieNotice((state) => state.acknowledge)
  const titleId = useId()
  const notice = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const element = notice.current
    if (!open || !element) return
    const update = () => {
      const height = element.getBoundingClientRect().height
      const bottom = Number.parseFloat(getComputedStyle(element).bottom) || 0
      document.documentElement.style.setProperty(
        '--cookie-notice-space',
        `${height ? Math.ceil(height + bottom + 16) : 0}px`,
      )
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    update()
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--cookie-notice-space')
    }
  }, [open])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === cookieNoticeKey || event.key === null) {
        useCookieNotice.setState({ open: !isCookieNoticeAcknowledged() })
      }
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  if (!open) return null
  return (
    <aside className="cookie-notice" ref={notice} aria-labelledby={titleId}>
      <div className="cookie-notice__text">
        <h2 id={titleId}>Cookies и настройки браузера</h2>
        <p>
          Cookies поддерживают вход, а локальное хранилище сохраняет настройки и черновики. Управление
          доступно в настройках браузера.
        </p>
        <a href="/legal/cookies" target="_blank" rel="noopener noreferrer">
          Подробнее о хранении данных
        </a>
      </div>
      <Button size="sm" gem={false} onClick={acknowledge}>
        Понятно
      </Button>
    </aside>
  )
}

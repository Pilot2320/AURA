import { Suspense, useState } from 'react'
import { Drawer, Icon, LogoLoader } from '@/shared/ui'
import { type MiniApp, miniApps } from '../model/registry'
import './MiniApps.css'

/**
 * Кнопка «Приложения» в шапке чата и панель справа (на телефоне — во весь экран). Одно приложение —
 * открывается сразу; несколько — сначала список. Внутри приложение работает в контексте этого чата
 */
export function MiniAppsButton({ chatId }: { chatId: string }) {
  const [open, setOpen] = useState(false)
  const [app, setApp] = useState<MiniApp | null>(null)
  const single = miniApps.length === 1 ? miniApps[0] : null
  const current = app ?? single
  const close = () => {
    setOpen(false)
    setApp(null)
  }

  return (
    <>
      <button
        type="button"
        className="icon-btn"
        aria-label="Приложения чата"
        title="Приложения"
        onClick={() => setOpen(true)}
      >
        <Icon name="grid" size={18} />
      </button>
      <Drawer side="right" open={open} onClose={close} label="Приложения чата" className="miniapp-drawer">
        <section className="miniapp glass glass--dense">
          {current ? (
            <Suspense fallback={<LogoLoader label="Открываем приложение" size={90} />}>
              <current.App chatId={chatId} onClose={close} />
            </Suspense>
          ) : (
            <>
              <header className="miniapp__head">
                <h2>Приложения</h2>
                <button type="button" className="icon-btn" aria-label="Закрыть" onClick={close}>
                  <Icon name="close" size={18} />
                </button>
              </header>
              <ul className="miniapp__list">
                {miniApps.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="miniapp__item" onClick={() => setApp(a)}>
                      <span className="miniapp__icon">
                        <Icon name={a.icon} size={20} />
                      </span>
                      <span>
                        <b>{a.title}</b>
                        <small>{a.description}</small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </Drawer>
    </>
  )
}

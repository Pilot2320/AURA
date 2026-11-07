import { type MouseEvent, type ReactNode, useEffect, useRef, useState } from 'react'

/**
 * Меню у аватара. lead — пункты сверху (профиль, настройки), extra — снизу (выход); их дают другие фичи.
 * Пункт с data-menu-close закрывает меню после нажатия.
 */
export function AppearanceMenu({
  trigger,
  lead,
  extra,
}: {
  trigger: ReactNode
  lead?: ReactNode
  extra?: ReactNode
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const close = (e: globalThis.MouseEvent) =>
      ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  const onMenuClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-menu-close]')) setOpen(false)
  }

  return (
    <div className="menu-anchor" ref={ref} data-no-card>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Профиль и настройки"
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      {open && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: клик только закрывает меню после выбора пункта, клавиатура жмёт сами кнопки
        <div className="menu" role="menu" onClick={onMenuClick}>
          {lead}
          {lead && extra && <hr className="menu__sep" />}
          {extra}
        </div>
      )}
    </div>
  )
}

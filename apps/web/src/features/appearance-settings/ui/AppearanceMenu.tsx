import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useAppearance } from '../model/appearanceStore'

/** Меню у аватара: настройки внешнего вида. extra — дополнительные пункты от других фич (например, выход). */
export function AppearanceMenu({ trigger, extra }: { trigger: ReactNode; extra?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const { theme, reduceTransparency, toggleTheme, toggleTransparency } = useAppearance()

  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  return (
    <div className="menu-anchor" ref={ref}>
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
        <div className="menu" role="menu">
          <button type="button" role="menuitem" onClick={toggleTheme}>
            {theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          </button>
          <button type="button" role="menuitem" onClick={toggleTransparency}>
            {reduceTransparency ? 'Вернуть стекло' : 'Уменьшить прозрачность'}
          </button>
          {extra && (
            <>
              <hr className="menu__sep" />
              {extra}
            </>
          )}
        </div>
      )}
    </div>
  )
}

import { useDrawers } from '@/shared/lib/drawer'
import { Icon, Logo } from '@/shared/ui'

/**
 * Кнопки шторок мобильной раскладки. Левая (эмблема) — серверы и каналы, видна на телефоне;
 * правая (люди) — плитки клана, видна, когда колонки плиток нет (≤1240px).
 */
export function DrawerToggle({ side }: { side: 'left' | 'right' }) {
  const show = useDrawers((s) => s.show)
  if (side === 'left') {
    return (
      <button
        type="button"
        className="topbar__drawer topbar__drawer--left"
        aria-label="Серверы и каналы"
        onClick={() => show('left')}
      >
        <Logo size={26} />
      </button>
    )
  }
  return (
    <button
      type="button"
      className="icon-btn topbar__drawer topbar__drawer--right"
      aria-label="Клан: стрим, турнир, кто в сети"
      onClick={() => show('right')}
    >
      <Icon name="users" size={18} />
    </button>
  )
}

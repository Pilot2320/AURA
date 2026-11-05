import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Avatar, userQueries } from '@/entities/user'
import { AppearanceMenu } from '@/features/appearance-settings'
import { LogoutButton } from '@/features/auth'
import { NotificationBell } from '@/features/notification-inbox'
import { usePalette } from '@/shared/lib/palette'
import { useSettingsNav } from '@/shared/lib/settings'
import { Icon } from '@/shared/ui'

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** Правая часть любой верхней панели: поиск, уведомления, меню у аватара (профиль, настройки, тема, выход) */
export function TopBarActions() {
  const { data: me } = useQuery(userQueries.me())
  const settings = useSettingsNav()
  const navigate = useNavigate()
  return (
    <>
      <button
        type="button"
        className="topbar__search surface-soft"
        aria-label="Найти раздел, настройку или сообщение"
        onClick={() => usePalette.getState().show()}
      >
        <Icon name="search" size={14} />
        <span>Поиск</span>
        <kbd>{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <NotificationBell />
      {me && (
        <AppearanceMenu
          trigger={<Avatar user={me} size={32} ring="accent" />}
          lead={
            <>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => void navigate({ to: '/shop' })}
              >
                Магазин
              </button>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => settings.openUser('wallet')}
              >
                Кошелёк и Ауроны
              </button>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => settings.openUser('profile')}
              >
                Редактировать профиль
              </button>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => void navigate({ to: '/shop', search: { tab: 'inventory' } })}
              >
                Мои предметы и питомец
              </button>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => void navigate({ to: '/u/$userId', params: { userId: me.id } })}
              >
                Мой профиль
              </button>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => settings.openUser('appearance')}
              >
                Настройки
              </button>
            </>
          }
          extra={<LogoutButton />}
        />
      )}
    </>
  )
}

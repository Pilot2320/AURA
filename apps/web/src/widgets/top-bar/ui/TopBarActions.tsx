import { useQuery } from '@tanstack/react-query'
import { Avatar, userQueries } from '@/entities/user'
import { AppearanceMenu } from '@/features/appearance-settings'
import { LogoutButton } from '@/features/auth'
import { useSettingsNav } from '@/shared/lib/settings'
import { Icon } from '@/shared/ui'

/** Правая часть любой верхней панели: поиск, уведомления, меню у аватара (профиль, настройки, тема, выход) */
export function TopBarActions() {
  const { data: me } = useQuery(userQueries.me())
  const settings = useSettingsNav()
  return (
    <>
      <div className="topbar__search surface-soft">
        <Icon name="search" size={14} />
        <span>Поиск</span>
        <kbd>Ctrl K</kbd>
      </div>
      <button
        type="button"
        className="icon-btn"
        aria-label="Уведомления"
        title="Уведомления"
        onClick={() => settings.openUser('notifications')}
      >
        <Icon name="bell" size={18} />
      </button>
      {me && (
        <AppearanceMenu
          trigger={<Avatar user={me} size={32} ring="accent" />}
          lead={
            <>
              <button
                type="button"
                role="menuitem"
                data-menu-close
                onClick={() => settings.openUser('profile')}
              >
                Профиль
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

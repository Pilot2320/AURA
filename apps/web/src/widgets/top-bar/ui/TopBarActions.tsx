import { useQuery } from '@tanstack/react-query'
import { Avatar, userQueries } from '@/entities/user'
import { AppearanceMenu } from '@/features/appearance-settings'
import { LoginTwoFactorItem, LogoutButton } from '@/features/auth'
import { Icon } from '@/shared/ui'

/** Правая часть любой верхней панели: поиск, уведомления, меню у аватара (тема, прозрачность, выход) */
export function TopBarActions() {
  const { data: me } = useQuery(userQueries.me())
  return (
    <>
      <div className="topbar__search surface-soft">
        <Icon name="search" size={14} />
        <span>Поиск</span>
        <kbd>Ctrl K</kbd>
      </div>
      <button type="button" className="icon-btn" aria-label="Уведомления">
        <Icon name="bell" size={18} />
      </button>
      {me && (
        <AppearanceMenu
          trigger={<Avatar user={me} size={32} ring="accent" />}
          extra={
            <>
              <LoginTwoFactorItem />
              <LogoutButton />
            </>
          }
        />
      )}
    </>
  )
}

import { useLogout } from '../model/useAuth'

/** Пункт меню «Выйти из аккаунта» — вставляется в меню у аватара */
export function LogoutButton() {
  const logout = useLogout()
  return (
    <button type="button" role="menuitem" className="menu__danger" onClick={logout}>
      Выйти из аккаунта
    </button>
  )
}

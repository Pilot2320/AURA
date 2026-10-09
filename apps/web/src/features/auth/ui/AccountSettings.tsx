import { Button, Field, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import { useLogout } from '../model/useAuth'
import { useLoginTwoFactor } from '../model/useLoginTwoFactor'

/**
 * Раздел «Аккаунт»: вход и безопасность. Работают код при входе и выход; смена почты и пароля,
 * выход на всех устройствах и удаление ждут API (docs/team/backend.md, 6.2).
 */
export function AccountSettings() {
  const twoFactor = useLoginTwoFactor()
  const logout = useLogout()

  return (
    <>
      <SettingsGroup title="Вход" description="Почта и пароль — то, с чем вы входите в AURA.">
        <SettingsRow
          label="Почта"
          description="Пришлём код на новый адрес, старый перестанет работать."
          soon="POST /auth/email/change"
        >
          <Button size="sm" disabled>
            Сменить
          </Button>
        </SettingsRow>
        <SettingsRow label="Пароль" description="Не короче 8 символов." soon="POST /auth/password" stack>
          <form className="account-set__password" onSubmit={(e) => e.preventDefault()}>
            <Field label="Текущий пароль" type="password" autoComplete="current-password" disabled />
            <Field label="Новый пароль" type="password" autoComplete="new-password" disabled />
            <Button type="submit" variant="primary" disabled>
              Сменить пароль
            </Button>
          </form>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Безопасность">
        <SettingsRow
          label="Код при входе"
          description="С нового устройства попросим код из письма — даже если пароль утёк, аккаунт не угонят."
        >
          {(labelId) => (
            <Switch
              labelledBy={labelId}
              checked={twoFactor.enabled}
              disabled={!twoFactor.loaded || twoFactor.pending}
              onChange={(v) => void twoFactor.set(v)}
            />
          )}
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Сеансы">
        <SettingsRow label="Выйти из аккаунта" description="Только на этом устройстве.">
          <Button size="sm" icon="leave" onClick={() => void logout()}>
            Выйти
          </Button>
        </SettingsRow>
        <SettingsRow
          label="Выйти на всех устройствах"
          description="Если заходили с чужого компьютера или потеряли телефон."
          soon="POST /auth/logout/all"
        >
          <Button size="sm" disabled>
            Выйти везде
          </Button>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup title="Опасная зона" tone="danger">
        <SettingsRow
          label="Удалить аккаунт"
          description="Профиль и сообщения удалятся навсегда. Кланы, где вы капитан, сначала передайте другому."
          soon="DELETE /users/me"
        >
          <Button size="sm" variant="danger" disabled>
            Удалить
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

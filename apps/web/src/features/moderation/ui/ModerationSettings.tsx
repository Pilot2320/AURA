import { Button, Field, SettingsGroup, SettingsRow } from '@/shared/ui'

/**
 * Модерация для разработчиков AURA: бан игрока и удаление аккаунта по нику. На сервере этого пока нет
 * (роль администратора и /admin/* — задача бэку), поэтому всё с пометкой «скоро» и без запросов.
 * Раздел видят только разработчики (shared/config/team), но права проверяет сервер, не интерфейс
 */
export function ModerationSettings() {
  return (
    <>
      <SettingsGroup
        title="Игрок"
        description="Бан закрывает вход в AURA: сессии обрываются, войти заново нельзя до конца срока."
      >
        <SettingsRow label="Ник игрока" stack soon="GET /admin/users?nickname=">
          <Field label="Ник игрока" className="field--bare" placeholder="Точный ник" disabled />
        </SettingsRow>
        <SettingsRow
          label="Забанить"
          description="На сутки, неделю или навсегда, с причиной"
          soon="POST /admin/users/:id/ban"
        >
          <Button size="sm" variant="danger" disabled>
            Забанить
          </Button>
        </SettingsRow>
        <SettingsRow label="Снять бан" soon="DELETE /admin/users/:id/ban">
          <Button size="sm" variant="ghost" disabled>
            Снять бан
          </Button>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup
        title="Опасная зона"
        description="Аккаунт и все его данные удаляются без возможности вернуть."
      >
        <SettingsRow label="Удалить аккаунт игрока" soon="DELETE /admin/users/:id">
          <Button size="sm" variant="danger" disabled>
            Удалить
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

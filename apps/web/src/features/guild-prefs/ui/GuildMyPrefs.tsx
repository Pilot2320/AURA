import { useQuery } from '@tanstack/react-query'
import { channelQueries } from '@/entities/channel'
import { type GuildNotifyLevel, useGuildPrefs, useHiddenChannels, useMyRole } from '@/entities/guild'
import { Button, Field, Icon, Segmented, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'

const levels: ReadonlyArray<{ value: GuildNotifyLevel; label: string }> = [
  { value: 'all', label: 'Все сообщения' },
  { value: 'mentions', label: 'Только @ник' },
  { value: 'none', label: 'Ничего' },
]

/**
 * «Мои настройки» в клане: уведомления, видимые каналы, свой ник. Уведомления и каналы — в браузере
 * (entities/guild, guildPrefs), ник в клане и выход ждут API.
 */
export function GuildMyPrefs({ guildId }: { guildId: string }) {
  const { data: channels = [] } = useQuery(channelQueries.byGuild(guildId))
  const level = useGuildPrefs((s) => s.notify[guildId] ?? 'all')
  const setNotify = useGuildPrefs((s) => s.setNotify)
  const toggleHidden = useGuildPrefs((s) => s.toggleHidden)
  const hidden = useHiddenChannels(guildId)
  const captain = useMyRole(guildId) === 'captain'
  const text = channels.filter((c) => c.kind === 'text')

  return (
    <>
      <SettingsGroup
        title="Уведомления"
        description="Только для этого клана. Куда присылать — звук или рабочий стол — в настройках профиля, «Уведомления»."
      >
        <SettingsRow label="Уведомлять о" stack>
          <Segmented
            label="Уведомления клана"
            options={levels}
            value={level}
            onChange={(v) => setNotify(guildId, v)}
          />
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Каналы во вкладках"
        description="Скрытые каналы пропадают из вкладок и шторки, но упоминания @ника из них всё равно придут."
      >
        {text.map((c) => (
          <SettingsRow
            key={c.id}
            label={
              <span className="icon-label">
                <Icon name="hash" size={15} />
                {c.name}
              </span>
            }
          >
            {(labelId) => (
              <Switch
                labelledBy={labelId}
                checked={!hidden.includes(c.id)}
                onChange={() => toggleHidden(guildId, c.id)}
              />
            )}
          </SettingsRow>
        ))}
      </SettingsGroup>

      <SettingsGroup title="Я в клане">
        <SettingsRow
          label="Ник в клане"
          description="Виден только участникам этого клана. Пусто — обычный ник."
          soon="PATCH /guilds/:id/members/me { guildNickname }"
          stack
        >
          <Field
            label="Ник в клане"
            className="field--bare"
            placeholder="Как вас зовут в этом клане"
            maxLength={24}
            disabled
          />
        </SettingsRow>
        <SettingsRow
          label="Покинуть клан"
          description={
            captain
              ? 'Капитан не может уйти, пока не передаст капитанство другому (раздел «Обзор»).'
              : 'Вернуться можно будет только по новому приглашению.'
          }
          soon="DELETE /guilds/:id/members/me"
        >
          <Button size="sm" variant="danger" icon="leave" disabled>
            Покинуть
          </Button>
        </SettingsRow>
      </SettingsGroup>
    </>
  )
}

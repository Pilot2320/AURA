import { useMyRole } from '@/entities/guild'
import { Button, Icon, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { useCreateInvite } from '../model/useGuildAdmin'
import './GuildSettings.css'

const copy = (text: string, title: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast({ tone: 'success', title, description: text }),
    () => toast({ tone: 'error', title: 'Не удалось скопировать', description: text }),
  )

/** Раздел «Приглашения»: новый код и ссылка. Список действующих кодов и отзыв ждут API. */
export function GuildInvites({ guildId }: { guildId: string }) {
  const captain = useMyRole(guildId) === 'captain'
  const invite = useCreateInvite(guildId)
  const created = invite.data
  const link = created ? new URL(`/invite/${created.code}`, window.location.origin).href : undefined

  return (
    <>
      <SettingsGroup
        title="Пригласить в клан"
        description="Код вводят на экране «Вступить по приглашению», ссылка открывает клан сразу — даже тем, у кого ещё нет аккаунта."
      >
        <SettingsRow
          label="Новое приглашение"
          description={captain ? 'Код сразу окажется в буфере обмена.' : 'Приглашения создаёт капитан.'}
        >
          <Button
            variant="primary"
            icon="userPlus"
            loading={invite.isPending}
            disabled={!captain}
            onClick={() => invite.mutate()}
          >
            Создать
          </Button>
        </SettingsRow>
        {created && link && (
          <SettingsRow label="Готово" stack>
            <div className="gset__invite">
              <button
                type="button"
                className="gset__code"
                onClick={() => void copy(created.code, 'Код скопирован')}
              >
                <span className="caps">Код</span>
                <b>{created.code}</b>
                <Icon name="copy" size={15} />
              </button>
              <button
                type="button"
                className="gset__code"
                onClick={() => void copy(link, 'Ссылка скопирована')}
              >
                <span className="caps">Ссылка</span>
                <b>{link.replace(/^https?:\/\//, '')}</b>
                <Icon name="link" size={15} />
              </button>
            </div>
          </SettingsRow>
        )}
      </SettingsGroup>

      <SettingsGroup title="Действующие приглашения">
        <SettingsRow
          label="Кто и когда приглашал, сколько раз код сработал"
          description="Здесь же можно будет отозвать код, если он утёк."
          soon="GET /guilds/:id/invites, DELETE /invites/:code"
        />
      </SettingsGroup>
    </>
  )
}

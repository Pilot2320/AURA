import { useQuery } from '@tanstack/react-query'
import { useMyRole } from '@/entities/guild'
import { useUserMap } from '@/entities/user'
import { formatWhen } from '@/shared/lib'
import { Button, Icon, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { useCreateInvite } from '../model/useGuildAdmin'
import { inviteListQuery, useGuildManage } from '../model/useGuildManage'
import './GuildSettings.css'

const copy = (text: string, title: string) =>
  navigator.clipboard.writeText(text).then(
    () => toast({ tone: 'success', title, description: text }),
    () => toast({ tone: 'error', title: 'Не удалось скопировать', description: text }),
  )

/** Раздел «Приглашения»: новый код и ссылка, список действующих кодов и отзыв (капитан и офицеры) */
export function GuildInvites({ guildId }: { guildId: string }) {
  const role = useMyRole(guildId)
  const canManage = role === 'captain' || role === 'officer'
  const invite = useCreateInvite(guildId)
  const invitesQuery = useQuery({ ...inviteListQuery(guildId), enabled: canManage })
  const { data: invites = [], isPending } = invitesQuery
  const manage = useGuildManage(guildId)
  const users = useUserMap()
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
          description={
            canManage ? 'Код сразу окажется в буфере обмена.' : 'Приглашения создают капитан и офицеры.'
          }
        >
          <Button
            variant="primary"
            icon="userPlus"
            loading={invite.isPending}
            disabled={!canManage}
            onClick={() => invite.mutate(undefined, { onSuccess: () => void manage.refreshInvites() })}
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

      {canManage && (
        <SettingsGroup
          title={`Действующие приглашения · ${invites.length}`}
          description="Отзыв приглашения отключит код и ссылку."
        >
          {isPending && <SettingsRow label="Загружаем…" />}
          {invitesQuery.isError && (
            <SettingsRow label="Не удалось загрузить приглашения">
              <Button size="sm" loading={invitesQuery.isFetching} onClick={() => void invitesQuery.refetch()}>
                Повторить загрузку
              </Button>
            </SettingsRow>
          )}
          {invitesQuery.isSuccess && invites.length === 0 && (
            <SettingsRow label="Действующих приглашений нет" />
          )}
          {invites.map((i) => (
            <SettingsRow
              key={i.code}
              label={<span className="gset__invite-code">{i.code}</span>}
              description={`${users.get(i.inviterId)?.nickname ?? 'Участник'} · ${formatWhen(i.createdAt)} · вступили: ${i.uses}`}
            >
              <Button
                size="sm"
                variant="ghost"
                icon="copy"
                aria-label={`Скопировать ссылку ${i.code}`}
                onClick={() =>
                  void copy(new URL(`/invite/${i.code}`, window.location.origin).href, 'Ссылка скопирована')
                }
              />
              <Button
                size="sm"
                variant="ghost"
                icon="trash"
                aria-label={`Отозвать ${i.code}`}
                loading={manage.revokeInvite.isPending && manage.revokeInvite.variables === i.code}
                onClick={() => manage.revokeInvite.mutate(i.code)}
              />
            </SettingsRow>
          ))}
        </SettingsGroup>
      )}
    </>
  )
}

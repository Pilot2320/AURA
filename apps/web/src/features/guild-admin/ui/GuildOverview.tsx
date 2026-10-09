import type { Guild, GuildScene } from '@aura/contracts'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { guildQueries, ScenePicker, useLocalScenes, useMyRole } from '@/entities/guild'
import { Button, Field, Segmented, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import './GuildSettings.css'

const kinds: ReadonlyArray<{ value: Guild['kind']; label: string }> = [
  { value: 'clan', label: 'Клан' },
  { value: 'community', label: 'Сообщество' },
]

/**
 * Раздел «Обзор»: название, тег, тип и сцена фона. Название, тег и тип core пока не меняет —
 * поля видны, сохранение с пометкой «скоро». Сцена работает: помним её в браузере (entities/guild, localScenes).
 * onScenePreview — фон приложения перетекает в выбранную сцену, пока раздел открыт.
 */
export function GuildOverview({
  guild,
  onScenePreview,
}: {
  guild: Guild
  onScenePreview?: (scene: GuildScene | null) => void
}) {
  const qc = useQueryClient()
  const role = useMyRole(guild.id)
  const captain = role === 'captain'
  const saved = guild.scene ?? 'violet'
  const [scene, setScene] = useState<GuildScene>(saved)

  useEffect(() => {
    onScenePreview?.(scene === saved ? null : scene)
  }, [scene, saved, onScenePreview])
  useEffect(() => () => onScenePreview?.(null), [onScenePreview])

  const saveScene = () => {
    useLocalScenes.getState().remember(guild.id, scene)
    qc.setQueryData<Guild[]>(guildQueries.list().queryKey, (old) =>
      old?.map((g) => (g.id === guild.id ? { ...g, scene } : g)),
    )
    toast({ tone: 'success', title: 'Сцена сохранена' })
  }

  return (
    <>
      {role && !captain && (
        <p className="gset__note">Менять настройки клана может только капитан. Вам они видны для справки.</p>
      )}
      <SettingsGroup
        title="Клан"
        description="Название и тег видят все: в колонке серверов, в приглашениях, в карточках игроков."
      >
        <SettingsRow label="Название и тег" soon="PATCH /guilds/:id { name, short }" stack>
          <div className="gset__name">
            <Field label="Название" defaultValue={guild.name} maxLength={40} disabled />
            <Field label="Тег" defaultValue={guild.short} maxLength={4} disabled />
          </div>
        </SettingsRow>
        <SettingsRow label="Тип" soon="PATCH /guilds/:id { kind }" stack>
          <fieldset className="gset__fieldset" disabled>
            <Segmented label="Тип" options={kinds} value={guild.kind} onChange={() => undefined} />
          </fieldset>
        </SettingsRow>
      </SettingsGroup>

      <SettingsGroup
        title="Сцена фона"
        description="Фигуры и цвета за интерфейсом клана. Пока сервис сцену не хранит, она запоминается в этом браузере."
      >
        <SettingsRow label="Сцена" stack>
          <fieldset className="gset__fieldset" disabled={!captain}>
            <ScenePicker value={scene} onChange={setScene} />
          </fieldset>
        </SettingsRow>
        {captain && (
          <SettingsRow label={scene === saved ? 'Сохранено' : 'Фон уже показывает новую сцену'}>
            <Button size="sm" variant="ghost" disabled={scene === saved} onClick={() => setScene(saved)}>
              Вернуть
            </Button>
            <Button size="sm" variant="primary" disabled={scene === saved} onClick={saveScene}>
              Сохранить
            </Button>
          </SettingsRow>
        )}
      </SettingsGroup>

      {captain && (
        <SettingsGroup title="Опасная зона" tone="danger">
          <SettingsRow
            label="Передать капитанство"
            description="Вы станете офицером, новый капитан получит все права."
            soon="PATCH /guilds/:id/members/:userId { role: captain }"
          >
            <Button size="sm" disabled>
              Передать
            </Button>
          </SettingsRow>
          <SettingsRow
            label="Удалить клан"
            description="Каналы и сообщения удалятся для всех участников. Отменить нельзя."
            soon="DELETE /guilds/:id"
          >
            <Button size="sm" variant="danger" disabled>
              Удалить
            </Button>
          </SettingsRow>
        </SettingsGroup>
      )}
    </>
  )
}

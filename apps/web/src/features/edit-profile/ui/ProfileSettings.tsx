import type { User } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import {
  Avatar,
  avatarPalette,
  initialsOf,
  PlayerCardView,
  userQueries,
  validateNickname,
} from '@/entities/user'
import { ApiError } from '@/shared/api'
import { Button, Field, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { useUpdateProfile } from '../model/useUpdateProfile'
import './ProfileSettings.css'

/** Раздел «Профиль»: как вас видят другие. Сервис пока сохраняет только ник, остальное — с пометкой «скоро». */
export function ProfileSettings({ me }: { me: User }) {
  const update = useUpdateProfile()
  const [nickname, setNickname] = useState(me.nickname)
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)

  const trimmed = nickname.trim()
  const changed = trimmed !== me.nickname

  const save = (e: FormEvent) => {
    e.preventDefault()
    const problem = validateNickname(trimmed)
    setError(problem)
    setAttempt((n) => n + 1)
    if (problem || !changed) return
    update.mutate(
      { nickname: trimmed },
      {
        onSuccess: (user) => toast({ tone: 'success', title: 'Ник сохранён', description: user.nickname }),
        onError: (err) => {
          setError(err instanceof ApiError ? (err.fields.nickname?.[0] ?? err.message) : 'Попробуйте ещё раз')
          setAttempt((n) => n + 1)
        },
      },
    )
  }

  // Присутствие — живое, из списка игроков (его обновляет сокет); инициалы — как их посчитает сервис
  const { data: users = [] } = useQuery(userQueries.all())
  const live = users.find((u) => u.id === me.id)
  const preview = {
    ...me,
    presence: live?.presence ?? me.presence,
    activity: live?.activity ?? me.activity,
    nickname: trimmed || me.nickname,
    initials: changed ? initialsOf(trimmed) : me.initials,
  }

  return (
    <div className="profile-set">
      <div className="profile-set__form">
        <SettingsGroup title="Ник" description="Под ним вас видят в чате, в лобби и в списке друзей.">
          <SettingsRow label="Ник игрока" stack>
            <form className="profile-set__nick" onSubmit={save} noValidate>
              <Field
                label="Ник"
                className="profile-set__field field--bare"
                value={nickname}
                maxLength={24}
                autoComplete="nickname"
                error={error}
                attempt={attempt}
                onChange={(e) => {
                  setNickname(e.target.value)
                  if (error) setError(undefined)
                }}
              />
              <Button type="submit" variant="primary" loading={update.isPending} disabled={!changed}>
                Сохранить
              </Button>
            </form>
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup
          title="Внешность"
          description="Аватар и цвет видны в карточке игрока и рядом с каждым сообщением."
        >
          <SettingsRow
            label="Аватар"
            description="PNG, JPG или GIF до 8 МБ. Пока нет аватара — кружок с инициалами."
            soon="PATCH /users/me { avatarFileId }"
          >
            <Avatar user={preview} size={44} />
            <Button size="sm" icon="plus" disabled>
              Загрузить
            </Button>
          </SettingsRow>
          <SettingsRow
            label="Цвет"
            description="Фон кружка с инициалами."
            soon="PATCH /users/me { color }"
            stack
          >
            <fieldset className="profile-set__colors" disabled>
              <legend className="sr-only">Цвет аватара</legend>
              {avatarPalette.map((c) => (
                <label key={c} className="profile-set__color" style={{ background: c }}>
                  <input
                    type="radio"
                    name="avatar-color"
                    value={c}
                    className="sr-only"
                    aria-label={c}
                    defaultChecked={c.toLowerCase() === me.color.toLowerCase()}
                  />
                </label>
              ))}
            </fieldset>
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup title="О себе">
          <SettingsRow
            label="Пара строк в карточке"
            description="Мейн, роль в команде, в какое время играете."
            soon="PATCH /users/me { bio }"
            stack
          >
            <textarea
              className="profile-set__bio"
              rows={3}
              maxLength={190}
              placeholder="Например: саппорт, играю по вечерам, ищу пати на ранкед"
              disabled
            />
          </SettingsRow>
        </SettingsGroup>
      </div>

      <aside className="profile-set__preview" aria-label="Так вас видят другие">
        <p className="profile-set__caption caps">Так вас видят</p>
        <PlayerCardView user={preview} />
      </aside>
    </div>
  )
}

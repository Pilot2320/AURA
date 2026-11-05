import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { economyKeys } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { linkSteam, steamHours, steamQueries, unlinkSteam } from '@/entities/steam'
import { ApiError } from '@/shared/api'
import { useSettingsDraft, useSettingsNav } from '@/shared/lib/settings'
import { Button, Field, Icon, Select, SettingsGroup } from '@/shared/ui'
import { type SteamDraft, steamDraft } from '../model/draft'
import './Steam.css'

export function SteamCard({
  userId,
  self = false,
  settings = false,
}: {
  userId: string
  self?: boolean
  settings?: boolean
}) {
  const uid = useSession((s) => s.user?.id ?? '')
  const q = useInfiniteQuery(steamQueries.profile(uid, userId))
  const nav = useSettingsNav()
  const profile = q.data?.pages[0]
  const games = [
    ...new Map(q.data?.pages.flatMap((p) => p?.games ?? []).map((g) => [String(g.appId), g])).values(),
  ]
  return (
    <section className="steam-card" aria-label="Steam">
      <header className="steam-card__head">
        <div>
          <span className="caps">Игровая библиотека</span>
          <h2>Steam</h2>
        </div>
        {self && !settings && (
          <Button size="sm" variant="ghost" onClick={() => nav.openUser('steam')}>
            Настроить
          </Button>
        )}
      </header>
      {q.isPending ? (
        <div className="steam-card__empty" role="status">
          <Icon name="gamepad" size={28} />
          <p>Загружаем профиль Steam…</p>
        </div>
      ) : q.isError ? (
        <div className="steam-card__empty" role="status">
          <Icon name="gamepad" size={28} />
          <p>
            {q.error instanceof ApiError && q.error.code === 'steam_not_configured'
              ? 'Данные Steam пока недоступны. Попробуйте позже.'
              : 'Не удалось обновить данные Steam.'}
          </p>
          <Button loading={q.isFetching} onClick={() => void q.refetch()}>
            Повторить
          </Button>
        </div>
      ) : !profile ? (
        <div className="steam-card__empty">
          <Icon name="gamepad" size={28} />
          <p>
            {self
              ? 'Добавьте ссылку на Steam, чтобы показать игры и время в них.'
              : 'Игрок не поделился профилем Steam.'}
          </p>
        </div>
      ) : (
        <>
          <div className="steam-card__head">
            <div>
              <h3>{profile.personaName}</h3>
              <p>Открытые данные · владение не подтверждено</p>
            </div>
            <a
              className="steam-card__link btn btn--secondary btn--sm"
              href={`https://steamcommunity.com/profiles/${profile.steamId}/`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span className="btn__label">
                <Icon name="link" size={16} />
                <span className="btn__text">Открыть Steam</span>
              </span>
            </a>
          </div>
          {self && !profile.shared && <p>Виден только вам</p>}
          <div className="steam-card__stats">
            <div>
              <b>{profile.gameCount ?? '—'}</b>
              <span>игр в библиотеке</span>
            </div>
            <div>
              <b>{profile.totalPlaytimeMinutes === null ? '—' : steamHours(profile.totalPlaytimeMinutes)}</b>
              <span>всего в играх</span>
            </div>
          </div>
          {profile.stale ? (
            <p role="status">Сохранённые данные: обновление Steam временно недоступно.</p>
          ) : (
            profile.currentGame && (
              <p className="steam-card__now">
                Сейчас играет: {profile.currentGame.name || `Игра ${profile.currentGame.appId}`}
              </p>
            )
          )}
          {!profile.gameDetailsAvailable ? (
            <p>Статистика игр скрыта настройками приватности Steam.</p>
          ) : games.length === 0 ? (
            <p>В доступной библиотеке пока нет игр.</p>
          ) : (
            <ul className="steam-card__games">
              {games.map((g) => (
                <li key={String(g.appId)}>
                  <div>
                    <b>{g.name || `Игра ${g.appId}`}</b>
                    {g.recentMinutes > 0 && <small>{steamHours(g.recentMinutes)} за две недели</small>}
                  </div>
                  <span>{steamHours(g.playtimeMinutes)}</span>
                </li>
              ))}
            </ul>
          )}
          {q.isFetchNextPageError && <p role="alert">Не удалось загрузить следующую страницу.</p>}
          {q.hasNextPage && (
            <Button loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
              Ещё игры
            </Button>
          )}
          <footer className="steam-card__head">
            <small>Снимок от {new Date(profile.fetchedAt).toLocaleString('ru')}</small>
            <Button size="sm" variant="ghost" loading={q.isRefetching} onClick={() => void q.refetch()}>
              Обновить
            </Button>
          </footer>
        </>
      )}
    </section>
  )
}

export function SteamSettings() {
  const uid = useSession((s) => s.user?.id ?? '')
  const qc = useQueryClient()
  const profileQuery = useQuery(steamQueries.link(uid))
  const profile = profileQuery.data
  const [draft, setDraft] = useState<Partial<SteamDraft> | null>(null)
  const [saved, setSaved] = useState<{ steamId: string; shared: boolean } | null | undefined>(undefined)
  const [savedAt, setSavedAt] = useState(0)
  // A background refresh may update the pristine form, but never overwrite an edited draft.
  const current =
    saved !== undefined && (profileQuery.isError || profileQuery.dataUpdatedAt <= savedAt)
      ? saved
      : profileQuery.isError
        ? undefined
        : profile
  const base = steamDraft(current)
  const mayHaveLink = current ? true : current === undefined && profileQuery.isError
  const input = draft?.input ?? base.input
  const shared = draft?.shared !== undefined ? draft.shared : base.shared
  const dirty = input.trim() !== base.input || shared !== base.shared
  const valid = !!input.trim() && shared !== null
  const [confirmRemove, setConfirmRemove] = useState(false)
  const operation = useMutation({
    retry: false,
    mutationFn: async (remove: boolean) => {
      const account = uid
      if (remove) await unlinkSteam()
      if (!remove && shared === null) throw new Error('Выберите, кому виден профиль Steam.')
      const result = remove ? null : await linkSteam(input.trim(), shared === true)
      if (useSession.getState().user?.id !== account) throw new Error('Аккаунт изменился.')
      return result
    },
    onSuccess: (result) => {
      setSaved(result)
      setSavedAt(profileQuery.dataUpdatedAt)
      setDraft(null)
      setConfirmRemove(false)
      void qc.invalidateQueries({ queryKey: ['steam', uid] })
      void qc.invalidateQueries({ queryKey: economyKeys.all(uid) })
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (valid && dirty && !operation.isPending) operation.mutate(false)
  }
  useSettingsDraft('Ссылка и видимость Steam', dirty, operation.isPending)
  return (
    <div className="steam-settings">
      <SettingsGroup
        title="Профиль Steam"
        description="Ссылка на открытые данные. Это не вход через Steam и не подтверждение владения аккаунтом."
      >
        <form className="steam-settings__form" onSubmit={submit}>
          <div className="steam-settings__identity">
            <span className="steam-settings__mark" aria-hidden="true">
              <Icon name="gamepad" size={25} />
            </span>
            <div>
              <b>
                {base.input
                  ? 'Ссылка сохранена'
                  : profileQuery.isPending
                    ? 'Проверяем профиль'
                    : profileQuery.isError && saved === undefined
                      ? 'Не удалось прочитать текущую ссылку'
                      : 'Добавьте свой Steam'}
              </b>
              <p>{base.input ? `SteamID ${base.input}` : 'Игры и время в них появятся в профиле AURA.'}</p>
            </div>
          </div>
          <Field
            label="SteamID64 или ссылка на профиль"
            value={input}
            maxLength={200}
            placeholder="https://steamcommunity.com/id/…"
            disabled={operation.isPending}
            onChange={(e) => {
              setDraft((previous) => ({ ...previous, input: e.target.value }))
              operation.reset()
            }}
          />
          <div className="steam-settings__privacy">
            <span className="caps" id="steam-privacy">
              Кому виден Steam
            </span>
            <Select
              aria-labelledby="steam-privacy"
              value={shared === null ? '' : shared ? 'shared' : 'private'}
              options={[
                { value: '', label: 'Выберите видимость' },
                { value: 'private', label: 'Только мне' },
                { value: 'shared', label: 'Всем игрокам' },
              ]}
              disabled={operation.isPending}
              onChange={(value) => {
                setDraft((previous) => ({ ...previous, shared: value === '' ? null : value === 'shared' }))
                operation.reset()
              }}
            />
            <p>
              {shared === null
                ? 'Текущая видимость неизвестна. Выберите её перед сохранением.'
                : shared
                  ? 'Другие игроки увидят открытую статистику в вашем профиле.'
                  : 'Ссылка и статистика доступны только вам в AURA.'}
            </p>
          </div>
          <div className="steam-settings__actions">
            <Button type="submit" variant="primary" loading={operation.isPending} disabled={!valid || !dirty}>
              Сохранить Steam
            </Button>
            {draft && (
              <Button
                variant="ghost"
                disabled={operation.isPending}
                onClick={() => {
                  setDraft(null)
                  operation.reset()
                }}
              >
                Отменить изменения
              </Button>
            )}
          </div>
        </form>
        {profileQuery.isError && (
          <Button onClick={() => void profileQuery.refetch()}>Повторить загрузку ссылки</Button>
        )}
        {operation.isSuccess && saved && (
          <p role="status">
            Сохранён Steam {saved.steamId}. {saved.shared ? 'Открыт другим игрокам.' : 'Виден только вам.'}
          </p>
        )}
        {operation.isSuccess && saved === null && <p role="status">Ссылка Steam удалена.</p>}
        {operation.error && <p role="alert">{operation.error.message}</p>}
      </SettingsGroup>
      <SteamCard userId={uid} self settings />
      {mayHaveLink && (
        <SettingsGroup
          title="Отвязать Steam"
          description="Игры и аккаунт Steam сохранятся. Из AURA будет удалена только ссылка."
          tone="danger"
        >
          {confirmRemove ? (
            <div className="steam-card__head">
              <p>Удалить ссылку Steam из профиля AURA?</p>
              <Button disabled={operation.isPending} onClick={() => setConfirmRemove(false)}>
                Оставить
              </Button>
              <Button variant="danger" loading={operation.isPending} onClick={() => operation.mutate(true)}>
                Да, отвязать
              </Button>
            </div>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmRemove(true)}>
              Отвязать Steam
            </Button>
          )}
        </SettingsGroup>
      )}
    </div>
  )
}

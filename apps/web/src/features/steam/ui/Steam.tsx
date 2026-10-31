import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { economyKeys } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { linkSteam, steamHours, steamQueries, unlinkSteam } from '@/entities/steam'
import { ApiError } from '@/shared/api'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, Field, SettingsGroup, SettingsRow, Switch } from '@/shared/ui'
import './Steam.css'

export function SteamCard({ userId, self = false }: { userId: string; self?: boolean }) {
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
        {self && (
          <Button size="sm" variant="ghost" onClick={() => nav.openUser('steam')}>
            Настроить
          </Button>
        )}
      </header>
      {q.isPending ? (
        <p role="status">Загружаем профиль Steam…</p>
      ) : q.isError ? (
        <div role="status">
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
        <p>
          {self
            ? 'Добавьте ссылку на Steam, чтобы показать игры и время в них.'
            : 'Игрок не поделился профилем Steam.'}
        </p>
      ) : (
        <>
          <div className="steam-card__head">
            <div>
              <h3>{profile.personaName}</h3>
              <p>Открытые данные · владение не подтверждено</p>
            </div>
            <a
              className="steam-card__link"
              href={`https://steamcommunity.com/profiles/${profile.steamId}/`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Открыть Steam ↗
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
  const [input, setInput] = useState('')
  const [shared, setShared] = useState(false)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [saved, setSaved] = useState<{ steamId: string; shared: boolean } | null>(null)
  const operation = useMutation({
    retry: false,
    mutationFn: async (remove: boolean) => {
      const account = uid
      if (remove) await unlinkSteam()
      const result = remove ? null : await linkSteam(input.trim(), shared)
      if (useSession.getState().user?.id !== account) throw new Error('Аккаунт изменился.')
      return result
    },
    onSuccess: (result) => {
      setSaved(result)
      setConfirmRemove(false)
      void qc.invalidateQueries({ queryKey: ['steam', uid] })
      void qc.invalidateQueries({ queryKey: economyKeys.all(uid) })
    },
  })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (input.trim()) operation.mutate(false)
  }
  return (
    <div className="steam-settings">
      <SettingsGroup
        title="Профиль Steam"
        description="Ссылка на открытые данные. Это не вход через Steam и не подтверждение владения аккаунтом."
      >
        <form className="steam-settings__form" onSubmit={submit}>
          <Field
            label="SteamID64 или ссылка на профиль"
            value={input}
            maxLength={200}
            placeholder="https://steamcommunity.com/id/…"
            disabled={operation.isPending}
            onChange={(e) => {
              setInput(e.target.value)
              operation.reset()
            }}
          />
          <SettingsRow
            label="Показывать другим игрокам"
            description="При сохранении выбранная видимость заменяет прежнюю."
          >
            {(id) => (
              <Switch checked={shared} onChange={setShared} labelledBy={id} disabled={operation.isPending} />
            )}
          </SettingsRow>
          <Button type="submit" variant="primary" loading={operation.isPending} disabled={!input.trim()}>
            Сохранить Steam
          </Button>
        </form>
        {saved && (
          <p role="status">
            Сохранён Steam {saved.steamId}. {saved.shared ? 'Открыт другим игрокам.' : 'Виден только вам.'}
          </p>
        )}
        {operation.isSuccess && saved === null && <p role="status">Ссылка Steam удалена.</p>}
        {operation.error && <p role="alert">{operation.error.message}</p>}
      </SettingsGroup>
      <SteamCard userId={uid} />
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
            <Button loading={operation.isPending} onClick={() => operation.mutate(true)}>
              Да, отвязать
            </Button>
          </div>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmRemove(true)}>
            Отвязать Steam
          </Button>
        )}
      </SettingsGroup>
    </div>
  )
}

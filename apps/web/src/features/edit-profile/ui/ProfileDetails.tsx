import type { ProfileLook, User } from '@aura/contracts'
import { useState } from 'react'
import { useSession } from '@/entities/session'
import { cleanLook, linkKind } from '@/entities/user'
import { ApiError, uploadMedia } from '@/shared/api'
import { useSettingsDraft } from '@/shared/lib/settings'
import { Button, Icon, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { lookInputError, sameLook } from '../model/lookForm'
import { useUpdateProfile } from '../model/useUpdateProfile'
import './ProfileDetails.css'

type Page = NonNullable<ProfileLook['page']>

/** Содержимое профиля. Декоративные предметы выбираются в магазине и инвентаре. */
export function ProfileDetails({ me }: { me: User }) {
  const [baseline, setBaseline] = useState<ProfileLook>(() => cleanLook(me.look) ?? {})
  const [look, setLook] = useState<ProfileLook>(baseline)
  const [gamesInput, setGamesInput] = useState(baseline.page?.games?.join(', ') ?? '')
  const [linksInput, setLinksInput] = useState(baseline.page?.links?.join('\n') ?? '')
  const [uploading, setUploading] = useState(false)
  const update = useUpdateProfile()
  const page: Page = look.page ?? {}
  const links = cleanLook({ page: { links: page.links } })?.page?.links ?? []
  const formError = lookInputError(gamesInput, linksInput)
  const dirty = !!formError || !sameLook(look, baseline)
  useSettingsDraft('Страница профиля', dirty, uploading || update.isPending)
  const resetForm = (value: ProfileLook) => {
    setLook(value)
    setGamesInput(value.page?.games?.join(', ') ?? '')
    setLinksInput(value.page?.links?.join('\n') ?? '')
  }
  const setPage = (patch: Partial<Page>) =>
    setLook((current) => ({ ...current, page: { ...current.page, ...patch } }))

  const addShots = async (files: File[]) => {
    setUploading(true)
    try {
      const shots = [...(page.gallery ?? [])]
      for (const f of files.filter((x) => x.type.startsWith('image/')).slice(0, 4 - shots.length)) {
        if (useSession.getState().user?.id !== me.id)
          throw new ApiError(401, 'Аккаунт изменился. Нужно заново открыть настройки.', 'account_changed')
        const a = await uploadMedia(f)
        shots.push({ fileId: a.fileId, url: a.url })
      }
      setPage({ gallery: shots })
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Картинка не загрузилась',
        description: err instanceof ApiError ? err.message : undefined,
      })
    } finally {
      setUploading(false)
    }
  }

  const save = () => {
    if (!dirty || uploading || update.isPending || formError) return
    const clean = cleanLook(look)
    update.mutate(
      { look: clean ?? null },
      {
        onSuccess: (saved) => {
          const confirmed = cleanLook(saved.look)
          setBaseline(confirmed ?? {})
          if (!sameLook(confirmed, clean)) {
            toast({
              tone: 'error',
              title: 'Сервер вернул другие данные профиля',
              description: 'Изменения не подтверждены. Доступно повторное сохранение.',
            })
            return
          }
          resetForm(confirmed ?? {})
          toast({ tone: 'success', title: 'Данные профиля сохранены' })
        },
        onError: (error) =>
          toast({
            tone: 'error',
            title: 'Данные профиля не сохранены',
            description: error instanceof Error ? error.message : 'Можно повторить попытку.',
          }),
      },
    )
  }

  return (
    <fieldset className="look-fields" disabled={uploading || update.isPending}>
      <SettingsGroup title="Статус" description="Под ником в карточке и на странице профиля.">
        <div className="look-status">
          <input
            className="input look-status__emoji"
            value={look.status?.emoji ?? ''}
            maxLength={4}
            placeholder="🎮"
            aria-label="Эмодзи статуса"
            onChange={(e) =>
              setLook((l) => ({ ...l, status: { text: l.status?.text ?? '', emoji: e.target.value } }))
            }
          />
          <input
            className="input"
            value={look.status?.text ?? ''}
            maxLength={60}
            placeholder="Например: открыт для новых знакомств"
            aria-label="Текст статуса"
            onChange={(e) =>
              setLook((l) => ({ ...l, status: { emoji: l.status?.emoji, text: e.target.value } }))
            }
          />
        </div>
      </SettingsGroup>

      <SettingsGroup title="Страница профиля" description="Открывается кнопкой «Профиль» в карточке игрока.">
        <SettingsRow label="Любимые игры" description="До шести, через запятую." stack>
          <input
            className="input"
            value={gamesInput}
            placeholder="Например: CS2, Dota 2, Valorant"
            aria-label="Любимые игры"
            onChange={(e) => {
              setGamesInput(e.target.value)
              setPage({
                games: e.target.value
                  .split(',')
                  .map((g) => g.trim())
                  .filter(Boolean)
                  .slice(0, 6),
              })
            }}
          />
        </SettingsRow>
        <SettingsRow
          label="Ссылки"
          description="Steam, Twitch, YouTube, Telegram, Discord — по одной в строке, до пяти, только https."
          stack
        >
          <div className="look-links">
            <textarea
              className="input"
              rows={3}
              value={linksInput}
              placeholder="https://steamcommunity.com/id/…"
              aria-label="Ссылки"
              onChange={(e) => {
                setLinksInput(e.target.value)
                setPage({
                  links: e.target.value
                    .split(/\s+/)
                    .map((u) => u.trim())
                    .filter(Boolean)
                    .slice(0, 5),
                })
              }}
            />
            <div>
              {links.map((u) => (
                <span key={u} className="look-link">
                  <Icon name={linkKind(u).icon} size={14} /> {linkKind(u).label}
                </span>
              ))}
            </div>
          </div>
        </SettingsRow>
        <SettingsRow label="Галерея" description="До четырёх скриншотов — загружаются на сервер." stack>
          <div className="look-gallery">
            {(page.gallery ?? []).map((g) => (
              <span key={g.fileId} className="look-shot">
                <img src={g.url} alt="" />
                <button
                  type="button"
                  aria-label="Убрать картинку"
                  onClick={() => setPage({ gallery: page.gallery?.filter((x) => x.fileId !== g.fileId) })}
                >
                  <Icon name="close" size={12} />
                </button>
              </span>
            ))}
            {(page.gallery?.length ?? 0) < 4 && (
              <label className="look-shot look-shot--add" aria-busy={uploading || undefined}>
                <Icon name={uploading ? 'download' : 'plus'} size={18} />
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  hidden
                  disabled={uploading}
                  onChange={(e) => {
                    void addShots([...(e.target.files ?? [])])
                    e.target.value = ''
                  }}
                />
              </label>
            )}
          </div>
        </SettingsRow>
      </SettingsGroup>

      <div className="look-actions">
        {dirty && (
          <Button variant="ghost" size="sm" onClick={() => resetForm(baseline)}>
            Отменить изменения
          </Button>
        )}
        <Button
          variant="primary"
          size="sm"
          loading={update.isPending}
          disabled={!dirty || uploading || !!formError}
          onClick={save}
        >
          Сохранить данные профиля
        </Button>
      </div>
      {formError && (
        <p className="look-note" role="alert">
          {formError}
        </p>
      )}
    </fieldset>
  )
}

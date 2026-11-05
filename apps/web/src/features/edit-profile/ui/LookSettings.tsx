import type {
  AvatarFrame,
  CardPattern,
  GuildScene,
  NickEmblem,
  NickFont,
  NickStyle,
  ProfileLook,
  User,
} from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type ReactNode, useState } from 'react'
import { ScenePicker } from '@/entities/guild'
import { useSession } from '@/entities/session'
import { shopQueries } from '@/entities/shop'
import {
  Avatar,
  avatarFrames,
  cardBackground,
  cardPalettes,
  cardPatterns,
  cleanLook,
  LOOK_SERVER_READY,
  linkKind,
  Nick,
  nickEmblems,
  nickFonts,
  nickPalettes,
  nickStyles,
  PlayerCardView,
  useBaseLook,
  useLookDraft,
} from '@/entities/user'
import { ApiError, uploadMedia } from '@/shared/api'
import { formatTime } from '@/shared/lib'
import { useSettingsDraft } from '@/shared/lib/settings'
import { Button, ColorPicker, Icon, Segmented, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { lookInputError, sameLook } from '../model/lookForm'
import { useUpdateProfile } from '../model/useUpdateProfile'
import './LookSettings.css'

const NONE = 'none'
type Page = NonNullable<ProfileLook['page']>
type Pair = [string, string]

/** Ряд кнопок-вариантов: выбранный подсвечен (aria-pressed) */
function Options<T extends string>({
  items,
  value,
  onChange,
  render,
}: {
  items: ReadonlyArray<{ value: T; label: string }>
  value: T
  onChange: (v: T) => void
  render?: (v: T) => ReactNode
}) {
  return (
    <div className="look-options">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          aria-pressed={value === it.value}
          className="look-option"
          onClick={() => onChange(it.value)}
        >
          {render?.(it.value)}
          <span>{it.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Палитра пар цветов и «свои цвета» двумя пипетками */
function Swatches({
  palettes,
  value,
  onChange,
}: {
  palettes: ReadonlyArray<Pair>
  value: Pair
  onChange: (v: Pair) => void
}) {
  return (
    <div className="look-swatches">
      {palettes.map((p) => (
        <button
          key={p.join()}
          type="button"
          aria-pressed={p[0] === value[0] && p[1] === value[1]}
          aria-label={`Цвета ${p.join(' и ')}`}
          className="look-swatch"
          style={{ background: `linear-gradient(135deg, ${p[0]} 50%, ${p[1]} 50%)` }}
          onClick={() => onChange([p[0], p[1]])}
        />
      ))}
      <span className="look-custom" title="Свои цвета">
        <ColorPicker label="Свой первый цвет" value={value[0]} onChange={(c) => onChange([c, value[1]])} />
        <ColorPicker label="Свой второй цвет" value={value[1]} onChange={(c) => onChange([value[0], c])} />
      </span>
    </div>
  )
}

/**
 * Оформление профиля: ник (цвет, начертание, значок), шапка карточки, рамка аватара,
 * статус и страница профиля (фон, акцент, игры, ссылки, галерея). Всё видно сразу в предпросмотре.
 * Пока сервер не хранит оформление (#46) — сохраняется на этом устройстве
 */
export function LookSettings({ me }: { me: User }) {
  const current = useBaseLook(me)
  const appearance = useQuery(shopQueries.appearance(me.id, me.id))
  const equipped =
    appearance.data?.equipped.filter(
      (item) => item.category === 'avatar_frame' || item.category === 'nickname_style',
    ) ?? []
  const [baseline, setBaseline] = useState<ProfileLook>(() => cleanLook(current) ?? {})
  const [look, setLook] = useState<ProfileLook>(baseline)
  const [gamesInput, setGamesInput] = useState(baseline.page?.games?.join(', ') ?? '')
  const [linksInput, setLinksInput] = useState(baseline.page?.links?.join('\n') ?? '')
  const [uploading, setUploading] = useState(false)
  const saveDraft = useLookDraft((s) => s.save)
  const update = useUpdateProfile()
  const nick = look.nick ?? { style: 'plain' as NickStyle, colors: nickPalettes[0] as Pair }
  const card = look.card ?? { pattern: 'facets' as CardPattern, colors: cardPalettes[0] as Pair }
  const page: Page = look.page ?? {}
  // В предпросмотре вы в сети — вы же сейчас здесь
  const preview = { ...me, presence: 'online' as const, look: cleanLook(look) }
  const links = cleanLook({ page: { links: page.links } })?.page?.links ?? []
  const formError = lookInputError(gamesInput, linksInput)
  const dirty = !!formError || !sameLook(look, baseline)
  useSettingsDraft('Оформление профиля', dirty, uploading || update.isPending)
  const resetForm = (value: ProfileLook) => {
    setLook(value)
    setGamesInput(value.page?.games?.join(', ') ?? '')
    setLinksInput(value.page?.links?.join('\n') ?? '')
  }

  const setNick = (patch: Partial<NonNullable<ProfileLook['nick']>>) =>
    setLook((l) => ({ ...l, nick: { ...nick, ...patch } }))
  const setPage = (patch: Partial<Page>) => setLook((l) => ({ ...l, page: { ...l.page, ...patch } }))

  const addShots = async (files: File[]) => {
    setUploading(true)
    try {
      const shots = [...(page.gallery ?? [])]
      for (const f of files.filter((x) => x.type.startsWith('image/')).slice(0, 4 - shots.length)) {
        if (useSession.getState().user?.id !== me.id)
          throw new ApiError(401, 'Аккаунт изменился. Открой настройки нужного аккаунта.', 'account_changed')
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
    if (LOOK_SERVER_READY) {
      update.mutate(
        { look: clean ?? null },
        {
          onSuccess: (saved) => {
            const confirmed = cleanLook(saved.look)
            setBaseline(confirmed ?? {})
            if (!sameLook(confirmed, clean)) {
              toast({
                tone: 'error',
                title: 'Сервер вернул другое оформление',
                description: 'Проверь правки и повтори сохранение.',
              })
              return
            }
            resetForm(confirmed ?? {})
            toast({ tone: 'success', title: 'Оформление сохранено' })
          },
          onError: (error) =>
            toast({
              tone: 'error',
              title: 'Оформление не сохранено',
              description: error instanceof Error ? error.message : 'Попробуй ещё раз.',
            }),
        },
      )
      return
    }
    saveDraft(me.id, clean)
    setBaseline(clean ?? {})
    resetForm(clean ?? {})
    toast({
      tone: 'success',
      title: 'Оформление сохранено',
      description: 'Пока его видите только вы на этом устройстве — остальные увидят, когда обновится сервер.',
    })
  }

  return (
    <fieldset className="look-fields" disabled={uploading || update.isPending}>
      <SettingsGroup
        title="Купленные предметы"
        description="Надетые аватары и рамки применяются поверх базового оформления. Питомец и темы приложения тоже находятся в инвентаре."
      >
        <Link to="/shop" search={{ tab: 'inventory' }} className="btn btn--secondary btn--md">
          Мои предметы и питомец
        </Link>
      </SettingsGroup>
      {equipped.length > 0 && (
        <p className="look-note">
          Сейчас надеты: {equipped.map((item) => item.name).join(', ')}. Они применяются поверх базового
          оформления. Снять их можно в{' '}
          <Link to="/shop" search={{ tab: 'inventory' }}>
            инвентаре
          </Link>
          .
        </p>
      )}
      <div className="look-preview">
        <PlayerCardView user={preview} className="look-preview__card" />
        <div className="look-preview__chat" aria-hidden="true">
          <Avatar user={preview} size={40} card={false} />
          <span>
            <Nick user={preview} className="look-preview__nick" />
            <small>{formatTime(new Date().toISOString())}</small>
            <p>Так ваш ник и аватар выглядят в чате.</p>
          </span>
        </div>
      </div>

      {!LOOK_SERVER_READY && (
        <p className="look-note">
          <Icon name="eye" size={14} /> Сервер пока не хранит оформление — после сохранения его видите только
          вы. Остальные увидят, как только обновится сервер.
        </p>
      )}

      <SettingsGroup title="Ник">
        <SettingsRow label="Стиль" stack>
          <Segmented
            label="Стиль ника"
            options={[{ value: NONE, label: 'Обычный' }, ...nickStyles]}
            value={look.nick ? look.nick.style : NONE}
            onChange={(v) =>
              setLook((l) => ({ ...l, nick: v === NONE ? undefined : { ...nick, style: v as NickStyle } }))
            }
          />
        </SettingsRow>
        {look.nick && (
          <>
            <SettingsRow label="Цвета" stack>
              <Swatches
                palettes={nickPalettes}
                value={nick.colors}
                onChange={(colors) => setNick({ colors })}
              />
            </SettingsRow>
            <SettingsRow label="Начертание" stack>
              <Options
                items={nickFonts}
                value={nick.font ?? 'regular'}
                onChange={(font: NickFont) => setNick({ font })}
                render={(f) => (
                  <Nick
                    user={{ ...preview, look: { ...preview.look, nick: { ...nick, font: f } } }}
                    className="look-option__nick"
                  />
                )}
              />
            </SettingsRow>
            <SettingsRow label="Значок рядом с ником" stack>
              <Options
                items={[{ value: NONE, label: 'Без значка' }, ...nickEmblems]}
                value={nick.emblem ?? NONE}
                onChange={(v) => setNick({ emblem: v === NONE ? undefined : (v as NickEmblem) })}
                render={(v) => (
                  <Icon name={nickEmblems.find((e) => e.value === v)?.icon ?? 'close'} size={18} />
                )}
              />
            </SettingsRow>
          </>
        )}
      </SettingsGroup>

      <SettingsGroup
        title="Шапка карточки"
        description="Узор в карточке игрока и на странице профиля, если нет своего баннера."
      >
        <SettingsRow label="Узор" stack>
          <Options
            items={[{ value: NONE, label: 'Как было' }, ...cardPatterns]}
            value={look.card ? look.card.pattern : NONE}
            onChange={(v) =>
              setLook((l) => ({
                ...l,
                card: v === NONE ? undefined : { ...card, pattern: v as CardPattern },
              }))
            }
            render={(v) => (
              <i
                className="look-pattern"
                style={{
                  background: v === NONE ? me.color : cardBackground({ ...card, pattern: v as CardPattern }),
                }}
              />
            )}
          />
        </SettingsRow>
        {look.card && (
          <SettingsRow label="Цвета" stack>
            <Swatches
              palettes={cardPalettes}
              value={card.colors}
              onChange={(colors) => setLook((l) => ({ ...l, card: { ...card, colors } }))}
            />
          </SettingsRow>
        )}
      </SettingsGroup>

      <SettingsGroup
        title="Рамка аватара"
        description="Видна везде, где есть ваш аватар: в чате, звонках, списках."
      >
        <Options
          items={[{ value: NONE, label: 'Без рамки' }, ...avatarFrames]}
          value={look.frame ?? NONE}
          onChange={(v) => setLook((l) => ({ ...l, frame: v === NONE ? undefined : (v as AvatarFrame) }))}
          render={(v) => (
            <Avatar
              user={{
                ...preview,
                look: { ...preview.look, frame: v === NONE ? undefined : (v as AvatarFrame) },
              }}
              size={44}
              card={false}
            />
          )}
        />
      </SettingsGroup>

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

      <SettingsGroup title="Страница профиля" description="Её открывают кнопкой «Профиль» в вашей карточке.">
        <SettingsRow label="Фон приложения на странице" stack>
          <ScenePicker value={page.scene ?? 'violet'} onChange={(scene: GuildScene) => setPage({ scene })} />
        </SettingsRow>
        <SettingsRow label="Акцент страницы" description="Цвет кнопок и подсветок на вашей странице.">
          {(labelId) => (
            <span className="look-accent" id={`${labelId}-value`}>
              <ColorPicker
                label="Акцент страницы"
                value={page.accent ?? '#8b5cff'}
                onChange={(accent) => setPage({ accent })}
              />
              {page.accent && (
                <Button size="sm" variant="ghost" onClick={() => setPage({ accent: undefined })}>
                  Как у всех
                </Button>
              )}
            </span>
          )}
        </SettingsRow>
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
        <Button variant="ghost" size="sm" onClick={() => resetForm({})}>
          Стандартное оформление
        </Button>
        <Button
          variant="primary"
          size="sm"
          loading={update.isPending}
          disabled={!dirty || uploading || !!formError}
          onClick={save}
        >
          Сохранить оформление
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

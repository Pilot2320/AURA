import type { AvatarFrame, GuildScene, NickEmblem, NickStyle, ProfileLook, User } from '@aura/contracts'
import { useState } from 'react'
import { ScenePicker } from '@/entities/guild'
import {
  Avatar,
  avatarFrames,
  cleanLook,
  LOOK_SERVER_READY,
  Nick,
  nickEmblems,
  nickPalettes,
  nickStyles,
  PlayerCardView,
  useLook,
  useLookDraft,
} from '@/entities/user'
import { Button, Icon, Segmented, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { useUpdateProfile } from '../model/useUpdateProfile'
import './LookSettings.css'

const NONE = 'none'

/**
 * «Оформление» — как витрина профиля в Steam: ник, значок, рамка, статус и страница профиля.
 * Всё видно сразу в предпросмотре. Пока сервер не хранит оформление (#46) — сохраняется на этом устройстве
 */
export function LookSettings({ me }: { me: User }) {
  const current = useLook(me)
  const [look, setLook] = useState<ProfileLook>(current ?? {})
  const saveDraft = useLookDraft((s) => s.save)
  const update = useUpdateProfile()
  const nick = look.nick ?? { style: 'plain' as NickStyle, colors: nickPalettes[0] as [string, string] }
  const preview = { ...me, look: cleanLook(look) }

  const setNick = (patch: Partial<NonNullable<ProfileLook['nick']>>) =>
    setLook((l) => ({ ...l, nick: { ...nick, ...patch } }))

  const save = () => {
    const clean = cleanLook(look)
    if (LOOK_SERVER_READY) {
      update.mutate(
        { look: clean ?? null },
        { onSuccess: () => toast({ tone: 'success', title: 'Оформление сохранено' }) },
      )
      return
    }
    saveDraft(me.id, clean)
    toast({
      tone: 'success',
      title: 'Оформление сохранено',
      description: 'Пока его видите только вы на этом устройстве — остальные увидят, когда обновится сервер.',
    })
  }

  return (
    <>
      <div className="look-preview">
        <PlayerCardView user={preview} className="look-preview__card" />
        <div className="look-preview__chat" aria-hidden="true">
          <Avatar user={preview} size={40} card={false} />
          <span>
            <Nick user={preview} className="look-preview__nick" />
            <small>сегодня в 21:04</small>
            <p>Кто на катку? Собираю пати в ранкед</p>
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
              <div className="look-swatches">
                {nickPalettes.map((p) => (
                  <button
                    key={p.join()}
                    type="button"
                    aria-pressed={p[0] === nick.colors[0] && p[1] === nick.colors[1]}
                    aria-label={`Цвета ${p.join(' и ')}`}
                    className="look-swatch"
                    style={{ background: `linear-gradient(135deg, ${p[0]} 50%, ${p[1]} 50%)` }}
                    onClick={() => setNick({ colors: [p[0], p[1]] })}
                  />
                ))}
                <label className="look-swatch look-swatch--custom" title="Свой цвет">
                  <input
                    type="color"
                    value={nick.colors[0]}
                    aria-label="Свой основной цвет"
                    onChange={(e) => setNick({ colors: [e.target.value, nick.colors[1]] })}
                  />
                  <input
                    type="color"
                    value={nick.colors[1]}
                    aria-label="Свой второй цвет"
                    onChange={(e) => setNick({ colors: [nick.colors[0], e.target.value] })}
                  />
                </label>
              </div>
            </SettingsRow>
            <SettingsRow label="Значок рядом с ником" stack>
              <div className="look-options">
                {[{ value: NONE, label: 'Без значка', icon: 'close' as const }, ...nickEmblems].map((e) => (
                  <button
                    key={e.value}
                    type="button"
                    aria-pressed={(nick.emblem ?? NONE) === e.value}
                    className="look-option"
                    onClick={() =>
                      setNick({ emblem: e.value === NONE ? undefined : (e.value as NickEmblem) })
                    }
                  >
                    <Icon name={e.icon} size={18} />
                    <span>{e.label}</span>
                  </button>
                ))}
              </div>
            </SettingsRow>
          </>
        )}
      </SettingsGroup>

      <SettingsGroup
        title="Рамка аватара"
        description="Видна везде, где есть ваш аватар: в чате, звонках, списках."
      >
        <div className="look-options look-options--frames">
          {[{ value: NONE, label: 'Без рамки' }, ...avatarFrames].map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={(look.frame ?? NONE) === f.value}
              className="look-option"
              onClick={() =>
                setLook((l) => ({ ...l, frame: f.value === NONE ? undefined : (f.value as AvatarFrame) }))
              }
            >
              <Avatar
                user={{
                  ...preview,
                  look: { ...preview.look, frame: f.value === NONE ? undefined : (f.value as AvatarFrame) },
                }}
                size={44}
                card={false}
              />
              <span>{f.label}</span>
            </button>
          ))}
        </div>
      </SettingsGroup>

      <SettingsGroup title="Статус" description="Под ником в карточке и на странице профиля.">
        <div className="look-status">
          <input
            className="field__input look-status__emoji"
            value={look.status?.emoji ?? ''}
            maxLength={4}
            placeholder="🎯"
            aria-label="Эмодзи статуса"
            onChange={(e) =>
              setLook((l) => ({ ...l, status: { text: l.status?.text ?? '', emoji: e.target.value } }))
            }
          />
          <input
            className="field__input"
            value={look.status?.text ?? ''}
            maxLength={60}
            placeholder="Ищу пати в ранкед"
            aria-label="Текст статуса"
            onChange={(e) =>
              setLook((l) => ({ ...l, status: { emoji: l.status?.emoji, text: e.target.value } }))
            }
          />
        </div>
      </SettingsGroup>

      <SettingsGroup
        title="Страница профиля"
        description="Фон и витрина на вашей странице — её открывают из карточки игрока."
      >
        <SettingsRow label="Фон страницы" stack>
          <ScenePicker
            value={look.page?.scene ?? 'violet'}
            onChange={(scene: GuildScene) => setLook((l) => ({ ...l, page: { ...l.page, scene } }))}
          />
        </SettingsRow>
        <SettingsRow label="Любимые игры" description="До шести, через запятую." stack>
          <input
            className="field__input"
            defaultValue={look.page?.games?.join(', ') ?? ''}
            placeholder="CS2, Dota 2, Valorant"
            aria-label="Любимые игры"
            onChange={(e) =>
              setLook((l) => ({
                ...l,
                page: {
                  ...l.page,
                  games: e.target.value
                    .split(',')
                    .map((g) => g.trim())
                    .filter(Boolean)
                    .slice(0, 6),
                },
              }))
            }
          />
        </SettingsRow>
      </SettingsGroup>

      <div className="look-actions">
        <Button variant="ghost" size="sm" onClick={() => setLook({})}>
          Сбросить
        </Button>
        <Button variant="primary" size="sm" loading={update.isPending} onClick={save}>
          Сохранить
        </Button>
      </div>
    </>
  )
}

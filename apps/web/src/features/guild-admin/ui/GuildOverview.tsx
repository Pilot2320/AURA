import type { Guild, GuildScene } from '@aura/contracts'
import { type CSSProperties, useEffect, useState } from 'react'
import { ScenePicker, swatchFor, useMyRole, validateGuildName, validateTag } from '@/entities/guild'
import { ApiError } from '@/shared/api'
import { draftUrl, type ImageDraft, imageProblem, releaseImage } from '@/shared/lib/image/draft'
import {
  Button,
  CropDialog,
  Field,
  ImagePick,
  Segmented,
  SettingsGroup,
  SettingsRow,
  toast,
} from '@/shared/ui'
import { useUpdateGuild } from '../model/useUpdateGuild'
import './GuildSettings.css'

const kinds: ReadonlyArray<{ value: Guild['kind']; label: string }> = [
  { value: 'clan', label: 'Клан' },
  { value: 'community', label: 'Сообщество' },
]

type GuildImage = 'icon' | 'banner'

/** Значок клана: картинка или тег на ромбе в цветах сцены — так же, как в колонке серверов */
function GuildBadge({ short, iconUrl, scene }: { short: string; iconUrl?: string; scene: GuildScene }) {
  const [c1, c2] = swatchFor(scene)?.colors ?? ['#8B5CFF', '#3A1FA8']
  return (
    <span className="gset__badge" style={{ '--c1': c1, '--c2': c2 } as CSSProperties}>
      {iconUrl ? <img src={iconUrl} alt="" draggable={false} /> : short || '··'}
    </span>
  )
}

/**
 * Раздел «Обзор»: название, тег, тип, значок, баннер и сцена — черновиком с предпросмотром, «Сохранить» отправляет
 * всё одним PATCH /guilds/:id. Пока сервис клан не меняет (бэкенд #22), фронт видит это по ответу и говорит
 * об этом; сцена всё равно применяется — помним её в браузере. Когда #22 будет готов, сохранение заработает само.
 * onScenePreview — фон приложения перетекает в выбранную сцену, пока раздел открыт.
 */
export function GuildOverview({
  guild,
  onScenePreview,
}: {
  guild: Guild
  onScenePreview?: (scene: GuildScene | null) => void
}) {
  const role = useMyRole(guild.id)
  const captain = role === 'captain'
  const update = useUpdateGuild(guild.id)
  const savedScene = guild.scene ?? 'violet'

  const [name, setName] = useState(guild.name)
  const [short, setShort] = useState(guild.short)
  const [kind, setKind] = useState(guild.kind)
  const [scene, setScene] = useState<GuildScene>(savedScene)
  const [icon, setIcon] = useState<ImageDraft>()
  const [banner, setBanner] = useState<ImageDraft>()
  const [crop, setCrop] = useState<{ kind: GuildImage; url: string }>()
  const [errors, setErrors] = useState<{ name?: string; short?: string }>({})
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    onScenePreview?.(scene === savedScene ? null : scene)
  }, [scene, savedScene, onScenePreview])
  useEffect(() => () => onScenePreview?.(null), [onScenePreview])

  const preview = {
    name: name.trim() || guild.name,
    short: short || guild.short,
    iconUrl: draftUrl(icon, guild.iconUrl),
    bannerUrl: draftUrl(banner, guild.bannerUrl),
  }
  const dirty =
    name.trim() !== guild.name ||
    short !== guild.short ||
    kind !== guild.kind ||
    scene !== savedScene ||
    icon !== undefined ||
    banner !== undefined

  const setImage = (which: GuildImage, file: File) => {
    const next = { file, url: URL.createObjectURL(file) }
    if (which === 'icon') {
      releaseImage(icon)
      setIcon(next)
    } else {
      releaseImage(banner)
      setBanner(next)
    }
  }
  const pick = (which: GuildImage, file: File) => {
    const problem = imageProblem(file)
    if (problem) return toast({ tone: 'error', ...problem })
    // GIF не режем — иначе пропадёт анимация
    if (file.type === 'image/gif') setImage(which, file)
    else setCrop({ kind: which, url: URL.createObjectURL(file) })
  }
  const closeCrop = () => {
    if (crop) URL.revokeObjectURL(crop.url)
    setCrop(undefined)
  }
  const reset = () => {
    releaseImage(icon)
    releaseImage(banner)
    setIcon(undefined)
    setBanner(undefined)
    setName(guild.name)
    setShort(guild.short)
    setKind(guild.kind)
    setScene(savedScene)
    setErrors({})
  }

  const save = () => {
    const next = { name: validateGuildName(name), short: validateTag(short) }
    setErrors(next)
    setAttempt((n) => n + 1)
    if (next.name || next.short) return
    update.mutate(
      {
        name: name.trim() !== guild.name ? name.trim() : undefined,
        short: short !== guild.short ? short : undefined,
        kind: kind !== guild.kind ? kind : undefined,
        scene: scene !== savedScene ? scene : undefined,
        icon,
        banner,
      },
      {
        onSuccess: (result) => {
          if (result.ok) {
            toast({
              tone: 'success',
              title: 'Клан сохранён',
              description: 'Участники видят изменения сразу.',
            })
            reset()
          } else if ('notReady' in result) {
            toast({
              tone: 'error',
              title: 'Сервер пока не умеет менять клан',
              description:
                scene !== savedScene
                  ? 'Бэкенд ещё не готов (задача #22). Сцена запомнена в этом браузере, остальное сохранится, когда сервис будет готов.'
                  : 'Бэкенд ещё не готов (задача #22) — сохранится, когда сервис будет готов.',
            })
          } else {
            toast({
              tone: 'error',
              title: `Сервер пока не сохраняет: ${result.missing.join(', ')}`,
              description: 'Бэкенд ещё не готов (задача #22).',
            })
          }
        },
        onError: (err) =>
          toast({
            tone: 'error',
            title: 'Не удалось сохранить',
            description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз.',
          }),
      },
    )
  }

  return (
    <>
      {role && !captain && (
        <p className="gset__note">Менять настройки клана может только капитан. Вам они видны для справки.</p>
      )}

      {/* Предпросмотр: так клан выглядит в приглашении и в колонке серверов */}
      <div
        className="gset__preview"
        data-banner={preview.bannerUrl ? true : undefined}
        style={preview.bannerUrl ? { backgroundImage: `url("${preview.bannerUrl}")` } : undefined}
      >
        <GuildBadge short={preview.short} iconUrl={preview.iconUrl} scene={scene} />
        <div className="gset__preview-text">
          <b>{preview.name}</b>
          <span>{kind === 'clan' ? 'клан' : 'сообщество'}</span>
        </div>
      </div>

      <fieldset className="gset__fieldset" disabled={!captain}>
        <SettingsGroup
          title="Клан"
          description="Название, тег и значок видят все: в колонке серверов, в приглашениях, в карточках игроков."
        >
          <SettingsRow label="Название и тег" stack>
            <div className="gset__name">
              <Field
                label="Название"
                value={name}
                maxLength={32}
                error={errors.name}
                attempt={attempt}
                onChange={(e) => setName(e.target.value)}
              />
              <Field
                label="Тег"
                value={short}
                maxLength={4}
                error={errors.short}
                attempt={attempt}
                onChange={(e) => setShort(e.target.value.toUpperCase())}
              />
            </div>
          </SettingsRow>
          <SettingsRow label="Тип" stack>
            <Segmented label="Тип" options={kinds} value={kind} onChange={setKind} />
          </SettingsRow>
          <SettingsRow
            label="Значок"
            description="Квадратная картинка вместо тега в колонке серверов. До 8 МБ."
          >
            <GuildBadge short={preview.short} iconUrl={preview.iconUrl} scene={scene} />
            <ImagePick
              label="значок"
              has={!!preview.iconUrl}
              onPick={(file) => pick('icon', file)}
              onRemove={() => setIcon({ remove: true })}
            />
          </SettingsRow>
          <SettingsRow label="Баннер" description="Шапка приглашения в клан. Широкая картинка 3:1.">
            <span
              className="gset__banner-thumb"
              style={preview.bannerUrl ? { backgroundImage: `url("${preview.bannerUrl}")` } : undefined}
              aria-hidden="true"
            />
            <ImagePick
              label="баннер"
              has={!!preview.bannerUrl}
              onPick={(file) => pick('banner', file)}
              onRemove={() => setBanner({ remove: true })}
            />
          </SettingsRow>
        </SettingsGroup>

        <SettingsGroup
          title="Сцена фона"
          description="Фигуры и цвета за интерфейсом клана — фон уже показывает выбор."
        >
          <SettingsRow label="Сцена" stack>
            <ScenePicker value={scene} onChange={setScene} />
          </SettingsRow>
        </SettingsGroup>
      </fieldset>

      {captain && (
        <div className="gset__save">
          {dirty && (
            <Button variant="ghost" size="sm" onClick={reset} disabled={update.isPending}>
              Отменить
            </Button>
          )}
          <Button
            variant="primary"
            loading={update.isPending}
            disabled={!dirty || update.isPending}
            onClick={save}
          >
            Сохранить
          </Button>
        </div>
      )}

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

      <CropDialog
        kind={crop?.kind ?? null}
        src={crop?.url ?? null}
        onClose={closeCrop}
        onDone={(file) => {
          if (crop) setImage(crop.kind, file)
          closeCrop()
        }}
      />
    </>
  )
}

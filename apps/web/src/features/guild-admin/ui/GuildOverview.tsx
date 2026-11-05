import type { Guild, GuildScene } from '@aura/contracts'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { type CSSProperties, useEffect, useRef, useState } from 'react'
import {
  guildQueries,
  ScenePicker,
  swatchFor,
  useMyRole,
  validateGuildName,
  validateTag,
} from '@/entities/guild'
import { useSession } from '@/entities/session'
import { ApiError } from '@/shared/api'
import { draftUrl, type ImageDraft, imageProblem, releaseImage } from '@/shared/lib/image/draft'
import { useSettingsDraft } from '@/shared/lib/settings'
import {
  Button,
  CropDialog,
  Field,
  ImagePick,
  Segmented,
  Select,
  SettingsGroup,
  SettingsRow,
  toast,
} from '@/shared/ui'
import { useGuildManage } from '../model/useGuildManage'
import { useUpdateGuild } from '../model/useUpdateGuild'
import './GuildSettings.css'

const kinds: ReadonlyArray<{ value: Guild['kind']; label: string }> = [
  { value: 'clan', label: 'Клан' },
  { value: 'community', label: 'Сообщество' },
]

type GuildImage = 'icon' | 'banner'

/**
 * Опасная зона капитана: передать капитанство (вы станете офицером) и удалить клан — подтверждение названием
 */
function DangerZone({ guild }: { guild: Guild }) {
  const navigate = useNavigate()
  const meId = useSession((s) => s.user?.id)
  const { data: members = [] } = useQuery(guildQueries.members(guild.id))
  const manage = useGuildManage(guild.id)
  const [heir, setHeir] = useState('')
  const [confirmName, setConfirmName] = useState('')
  const candidates = members.filter((m) => m.id !== meId)

  return (
    <SettingsGroup title="Опасная зона" tone="danger">
      <SettingsRow
        label="Передать капитанство"
        description="Новый капитан получит все права, вы станете офицером."
        stack
      >
        <span className="gset__danger-row">
          <Select
            aria-label="Новый капитан"
            value={heir}
            onChange={setHeir}
            options={[
              { value: '', label: candidates.length ? 'Выберите участника' : 'В клане больше никого' },
              ...candidates.map((m) => ({ value: m.id, label: m.nickname })),
            ]}
          />
          <Button
            size="sm"
            disabled={!heir}
            loading={manage.setRole.isPending}
            onClick={() =>
              manage.setRole.mutate(
                { userId: heir, role: 'captain' },
                { onSuccess: () => toast({ tone: 'success', title: 'Капитанство передано' }) },
              )
            }
          >
            Передать
          </Button>
        </span>
      </SettingsRow>
      <SettingsRow
        label="Удалить клан"
        description={`Каналы и сообщения удалятся для всех участников. Отменить нельзя. Введите «${guild.name}», чтобы подтвердить.`}
        stack
      >
        <span className="gset__danger-row">
          <Field
            label="Название клана"
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
          />
          <Button
            size="sm"
            variant="danger"
            disabled={confirmName.trim() !== guild.name}
            loading={manage.deleteGuild.isPending}
            onClick={() =>
              manage.deleteGuild.mutate(undefined, {
                onSuccess: () => {
                  toast({ tone: 'success', title: `Клан ${guild.name} удалён` })
                  void navigate({ to: '/home' })
                },
              })
            }
          >
            Удалить
          </Button>
        </span>
      </SettingsRow>
    </SettingsGroup>
  )
}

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
  useSettingsDraft('Настройки клана', captain && (dirty || !!crop), update.isPending)
  const resources = useRef({ icon, banner, crop })
  resources.current = { icon, banner, crop }
  useEffect(
    () => () => {
      releaseImage(resources.current.icon)
      releaseImage(resources.current.banner)
      if (resources.current.crop) URL.revokeObjectURL(resources.current.crop.url)
    },
    [],
  )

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
  const reset = (saved: Pick<Guild, 'name' | 'short' | 'kind' | 'scene'> = guild) => {
    releaseImage(icon)
    releaseImage(banner)
    setIcon(undefined)
    setBanner(undefined)
    setName(saved.name)
    setShort(saved.short)
    setKind(saved.kind)
    setScene(saved.scene ?? 'violet')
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
            reset({ name: name.trim(), short, kind, scene })
          } else if ('notReady' in result) {
            toast({
              tone: 'error',
              title: 'Сервер пока не умеет менять клан',
              description:
                scene !== savedScene
                  ? 'Сцена запомнена в этом браузере, остальное сохранится с обновлением сервера.'
                  : 'Сохранится с обновлением сервера.',
            })
          } else {
            toast({
              tone: 'error',
              title: `Сервер пока не сохраняет: ${result.missing.join(', ')}`,
              description: 'Сохранится с обновлением сервера.',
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

      <fieldset className="gset__fieldset" disabled={!captain || update.isPending}>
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
              onRemove={() => {
                releaseImage(icon)
                setIcon({ remove: true })
              }}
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
              onRemove={() => {
                releaseImage(banner)
                setBanner({ remove: true })
              }}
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
            <Button variant="ghost" size="sm" onClick={() => reset()} disabled={update.isPending}>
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

      {captain && <DangerZone guild={guild} />}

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

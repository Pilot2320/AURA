import type { UpdateProfileRequest, User } from '@aura/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useRef, useState } from 'react'
import {
  Avatar,
  avatarPalette,
  initialsOf,
  PlayerCardView,
  userQueries,
  validateNickname,
} from '@/entities/user'
import { ApiError, uploadMedia } from '@/shared/api'
import { Button, Field, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { type ImageDraft, type LookDraft, savedFields, withDraft } from '../model/profileLook'
import { useUpdateProfile } from '../model/useUpdateProfile'
import { CropDialog, type CropKind } from './CropDialog'
import './ProfileSettings.css'

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 8 * 1024 * 1024

/** Временная ссылка на картинку черновика больше не нужна */
const release = (img: ImageDraft) => {
  if (img && 'url' in img) URL.revokeObjectURL(img.url)
}

/** «Загрузить» / «Заменить» и «Убрать» для аватара или баннера */
function ImagePick({
  label,
  has,
  onPick,
  onRemove,
}: {
  label: string
  has: boolean
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <span className="profile-set__pick">
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPick(file)
          e.target.value = ''
        }}
      />
      <Button size="sm" icon="plus" onClick={() => input.current?.click()} aria-label={`Загрузить ${label}`}>
        {has ? 'Заменить' : 'Загрузить'}
      </Button>
      {has && (
        <Button size="sm" variant="ghost" onClick={onRemove} aria-label={`Убрать ${label}`}>
          Убрать
        </Button>
      )}
    </span>
  )
}

/**
 * Раздел «Профиль»: как вас видят другие. Ник сохраняется сразу; внешность (аватар, баннер, цвет, «о себе») —
 * черновиком с предпросмотром карточки. Если сервис ещё не хранит эти поля (бэкенд #21), фронт видит это по
 * ответу и честно говорит — без новой версии фронта сохранение заработает, когда сервис будет готов.
 */
export function ProfileSettings({ me }: { me: User }) {
  const update = useUpdateProfile()
  const [nickname, setNickname] = useState(me.nickname)
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [draft, setDraft] = useState<LookDraft>({ avatar: undefined, banner: undefined })
  const [crop, setCrop] = useState<{ kind: CropKind; url: string }>()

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
  const preview = withDraft(
    {
      ...me,
      presence: live?.presence ?? me.presence,
      activity: live?.activity ?? me.activity,
      nickname: trimmed || me.nickname,
      initials: changed ? initialsOf(trimmed) : me.initials,
    },
    draft,
  )

  // Внешность — черновиком: картинки уже обрезаны, на сервер уходят по «Сохранить внешность»
  const lookDirty = !!(draft.avatar || draft.banner || draft.color || draft.bio !== undefined)
  const pick = (kind: CropKind, file: File) => {
    if (!IMAGE_TYPES.includes(file.type)) {
      toast({ tone: 'error', title: 'Нужна картинка', description: 'PNG, JPG, WebP или GIF.' })
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast({ tone: 'error', title: 'Файл больше 8 МБ', description: 'Выберите картинку поменьше.' })
      return
    }
    // GIF не режем — иначе пропадёт анимация
    if (file.type === 'image/gif') setImage(kind, file)
    else setCrop({ kind, url: URL.createObjectURL(file) })
  }
  const closeCrop = () => {
    if (crop) URL.revokeObjectURL(crop.url)
    setCrop(undefined)
  }
  const setImage = (kind: CropKind, file: File) =>
    setDraft((d) => {
      release(d[kind])
      return { ...d, [kind]: { file, url: URL.createObjectURL(file) } }
    })
  const resetDraft = () => {
    release(draft.avatar)
    release(draft.banner)
    setDraft({ avatar: undefined, banner: undefined })
  }

  const saveLook = useMutation({
    mutationFn: async () => {
      const body: UpdateProfileRequest = {}
      const upload = async (img: ImageDraft) =>
        img === undefined ? undefined : 'remove' in img ? null : (await uploadMedia(img.file)).fileId
      const avatarFileId = await upload(draft.avatar)
      const bannerFileId = await upload(draft.banner)
      if (avatarFileId !== undefined) body.avatarFileId = avatarFileId
      if (bannerFileId !== undefined) body.bannerFileId = bannerFileId
      if (draft.color) body.color = draft.color
      if (draft.bio !== undefined) body.bio = draft.bio.trim()
      return savedFields(body, await update.mutateAsync(body))
    },
    onSuccess: (missing) => {
      if (missing.length === 0) {
        toast({ tone: 'success', title: 'Внешность сохранена', description: 'Так вас теперь видят все.' })
        resetDraft()
        return
      }
      // Сервис принял запрос, но этих полей пока не хранит — черновик не теряем
      toast({
        tone: 'error',
        title: `Сервер пока не сохраняет: ${missing.join(', ')}`,
        description: 'Бэкенд ещё не готов (задача #21). Как только будет — сохранение заработает само.',
      })
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Не удалось сохранить',
        description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз.',
      }),
  })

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
          description="Аватар, баннер и цвет видны в карточке игрока и рядом с каждым сообщением."
        >
          <SettingsRow
            label="Аватар"
            description="PNG, JPG, WebP или GIF до 8 МБ. Нет аватара — кружок с инициалами."
          >
            <Avatar user={preview} size={44} />
            <ImagePick
              label="аватар"
              has={!!preview.avatarUrl}
              onPick={(file) => pick('avatar', file)}
              onRemove={() => setDraft((d) => ({ ...d, avatar: { remove: true } }))}
            />
          </SettingsRow>
          <SettingsRow label="Баннер" description="Шапка вашей карточки. Нет баннера — грани в ваш цвет.">
            <span
              className="profile-set__banner-thumb"
              style={
                preview.bannerUrl
                  ? { backgroundImage: `url("${preview.bannerUrl}")` }
                  : { background: preview.color }
              }
              aria-hidden="true"
            />
            <ImagePick
              label="баннер"
              has={!!preview.bannerUrl}
              onPick={(file) => pick('banner', file)}
              onRemove={() => setDraft((d) => ({ ...d, banner: { remove: true } }))}
            />
          </SettingsRow>
          <SettingsRow label="Цвет" description="Фон кружка с инициалами и граней карточки." stack>
            <fieldset className="profile-set__colors">
              <legend className="sr-only">Цвет аватара</legend>
              {avatarPalette.map((c) => (
                <label key={c} className="profile-set__color" style={{ background: c }}>
                  <input
                    type="radio"
                    name="avatar-color"
                    value={c}
                    className="sr-only"
                    aria-label={c}
                    checked={c.toLowerCase() === preview.color.toLowerCase()}
                    onChange={() => setDraft((d) => ({ ...d, color: c }))}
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
            stack
          >
            <textarea
              className="profile-set__bio"
              rows={3}
              maxLength={190}
              placeholder="Например: саппорт, играю по вечерам, ищу пати на ранкед"
              value={preview.bio ?? ''}
              onChange={(e) => setDraft((d) => ({ ...d, bio: e.target.value }))}
            />
          </SettingsRow>
        </SettingsGroup>

        <div className="profile-set__save">
          {lookDirty && (
            <Button variant="ghost" size="sm" onClick={resetDraft} disabled={saveLook.isPending}>
              Отменить
            </Button>
          )}
          <Button
            variant="primary"
            loading={saveLook.isPending}
            disabled={!lookDirty || saveLook.isPending}
            onClick={() => saveLook.mutate()}
          >
            Сохранить внешность
          </Button>
        </div>
      </div>

      <aside className="profile-set__preview" aria-label="Так вас видят другие">
        <p className="profile-set__caption caps">Так вас видят</p>
        <PlayerCardView user={preview} />
      </aside>
      <CropDialog
        kind={crop?.kind ?? null}
        src={crop?.url ?? null}
        onClose={closeCrop}
        onDone={(file) => {
          if (crop) setImage(crop.kind, file)
          closeCrop()
        }}
      />
    </div>
  )
}

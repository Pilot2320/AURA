import type { UpdateProfileRequest, User } from '@aura/contracts'
import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { economyQueries, useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import {
  Avatar,
  avatarPalette,
  initialsOf,
  PlayerCardView,
  userQueries,
  validateNickname,
} from '@/entities/user'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { ApiError, uploadMedia } from '@/shared/api'
import { type ImageDraft, imageProblem, releaseImage } from '@/shared/lib/image/draft'
import { useSettingsDraft } from '@/shared/lib/settings'
import { Button, CropDialog, Field, ImagePick, SettingsGroup, SettingsRow, toast } from '@/shared/ui'
import { type LookDraft, profileDraftDirty, savedFields, withDraft } from '../model/profileLook'
import { useUpdateProfile } from '../model/useUpdateProfile'

/** Картинки профиля: аватар и баннер карточки */
type ProfileImage = 'avatar' | 'banner'

import './ProfileSettings.css'

/**
 * Раздел «Профиль»: платная смена ника с подтверждением; внешность (аватар, баннер, цвет, «о себе») —
 * черновиком с предпросмотром карточки. Если сервис ещё не хранит эти поля (бэкенд #21), фронт видит это по
 * ответу и честно говорит — без новой версии фронта сохранение заработает, когда сервис будет готов.
 */
export function ProfileSettings({ me }: { me: User }) {
  const update = useUpdateProfile()
  const [nickname, setNickname] = useState(me.nickname)
  const [error, setError] = useState<string>()
  const [attempt, setAttempt] = useState(0)
  const [confirmNickname, setConfirmNickname] = useState(false)
  const wallet = useQuery(economyQueries.wallet(me.id))
  const operation = useEconomyOperation()
  const pending = usePendingIntent(me.id)
  const storageError = useIntentStorageError()
  const [draft, setDraft] = useState<LookDraft>({ avatar: undefined, banner: undefined })
  const [crop, setCrop] = useState<{ kind: ProfileImage; url: string }>()

  const trimmed = nickname.trim()
  const changed = trimmed !== me.nickname

  const save = (e: FormEvent) => {
    e.preventDefault()
    const problem = validateNickname(trimmed)
    setError(problem)
    setAttempt((n) => n + 1)
    if (
      problem ||
      !changed ||
      !wallet.data?.verified ||
      wallet.isError ||
      pending ||
      storageError ||
      operation.isPending ||
      wallet.data.balance < wallet.data.nicknamePrice
    )
      return
    if (!confirmNickname) return setConfirmNickname(true)
    operation.start(
      me.id,
      { kind: 'nickname', nickname: trimmed },
      `Смена ника на ${trimmed}: ${wallet.data.nicknamePrice} Ауронов`,
    )
    setConfirmNickname(false)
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
  const lookDirty = profileDraftDirty(me, draft)
  const resources = useRef({ draft, crop })
  resources.current = { draft, crop }
  useEffect(
    () => () => {
      releaseImage(resources.current.draft.avatar)
      releaseImage(resources.current.draft.banner)
      if (resources.current.crop) URL.revokeObjectURL(resources.current.crop.url)
    },
    [],
  )
  const removeImage = (kind: ProfileImage) =>
    setDraft((previous) => {
      releaseImage(previous[kind])
      return { ...previous, [kind]: { remove: true } }
    })
  const pick = (kind: ProfileImage, file: File) => {
    const problem = imageProblem(file)
    if (problem) {
      toast({ tone: 'error', ...problem })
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
  const setImage = (kind: ProfileImage, file: File) =>
    setDraft((d) => {
      releaseImage(d[kind])
      return { ...d, [kind]: { file, url: URL.createObjectURL(file) } }
    })
  const resetDraft = () => {
    releaseImage(draft.avatar)
    releaseImage(draft.banner)
    setDraft({ avatar: undefined, banner: undefined })
  }

  const saveLook = useMutation({
    mutationFn: async () => {
      const body: UpdateProfileRequest = {}
      const upload = async (img: ImageDraft) => {
        if (useSession.getState().user?.id !== me.id)
          throw new ApiError(401, 'Аккаунт изменился. Нужно заново открыть настройки.', 'account_changed')
        return img === undefined ? undefined : 'remove' in img ? null : (await uploadMedia(img.file)).fileId
      }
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
        toast({ tone: 'success', title: 'Внешность сохранена', description: 'Изменения доступны в профиле.' })
        resetDraft()
        return
      }
      // Сервис принял запрос, но этих полей пока не хранит — черновик не теряем
      toast({
        tone: 'error',
        title: `Не сохранено — ${missing.join(', ')}`,
        description: 'Изменения остаются в форме. Доступно повторное сохранение.',
      })
    },
    onError: (err) =>
      toast({
        tone: 'error',
        title: 'Не удалось сохранить',
        description: err instanceof ApiError ? err.message : 'Можно повторить попытку.',
      }),
  })
  useSettingsDraft('Ник игрока', changed, operation.isPending || pending?.action.kind === 'nickname')
  useSettingsDraft('Внешность профиля', lookDirty || !!crop, saveLook.isPending)

  return (
    <div className="profile-set">
      <fieldset className="profile-set__form" disabled={saveLook.isPending}>
        <SettingsGroup title="Ник" description="Имя в чате, голосовых каналах и списке друзей.">
          <SettingsRow label="Ник игрока" stack>
            <p>
              Смена ника — {wallet.data?.nicknamePrice ?? '…'} Ауронов. Баланс: {wallet.data?.balance ?? '…'}.
            </p>
            {wallet.isError && (
              <>
                <p role="alert">Не удалось загрузить цену смены ника.</p>
                <Button onClick={() => void wallet.refetch()}>Обновить цену</Button>
              </>
            )}
            {storageError && <p role="alert">{storageError}</p>}
            <OperationStatus uid={me.id} operation={operation} />
            <form className="profile-set__nick" onSubmit={save} noValidate>
              <Field
                label="Ник"
                className="profile-set__field field--bare"
                value={nickname}
                disabled={!!pending || confirmNickname || operation.isPending}
                maxLength={24}
                autoComplete="nickname"
                error={
                  error ??
                  (operation.error instanceof ApiError ? operation.error.fields.nickname?.[0] : undefined)
                }
                attempt={attempt}
                onChange={(e) => {
                  setNickname(e.target.value)
                  if (error) setError(undefined)
                }}
              />
              <Button
                type="submit"
                variant="primary"
                loading={operation.isPending}
                disabled={
                  !changed ||
                  !!pending ||
                  !!storageError ||
                  !wallet.data?.verified ||
                  wallet.isError ||
                  wallet.data.balance < wallet.data.nicknamePrice
                }
              >
                {confirmNickname ? 'Подтвердить смену ника' : 'Изменить ник'}
              </Button>
              {confirmNickname && (
                <>
                  <p>
                    Изменить ник на {trimmed} за {wallet.data?.nicknamePrice} Ауронов?
                  </p>
                  <Button onClick={() => setConfirmNickname(false)}>Назад</Button>
                </>
              )}
            </form>
            {wallet.data && wallet.data.balance < wallet.data.nicknamePrice && (
              <p>Для смены ника недостаточно Ауронов.</p>
            )}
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
              onRemove={() => removeImage('avatar')}
            />
          </SettingsRow>
          <SettingsRow
            label="Баннер"
            description="Шапка карточки игрока. Без баннера используется цвет профиля."
          >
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
              onRemove={() => removeImage('banner')}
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
            description="Основная игра, роль в команде и удобное время."
            stack
          >
            <textarea
              className="profile-set__bio"
              rows={3}
              maxLength={190}
              placeholder="Коротко о себе: игры, роль в команде, удобное время"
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
      </fieldset>

      <aside className="profile-set__preview" aria-label="Предпросмотр профиля">
        <p className="profile-set__caption caps">Предпросмотр профиля</p>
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

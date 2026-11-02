import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { shopQueries, validShopId } from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { ShopDialog } from '@/features/shop'
import { ApiError, http } from '@/shared/api'
import { canonicalProject, type PetProject } from '@/shared/lib/petProject'
import { Button, Field } from '@/shared/ui'
import { createDefaultAnimations, createEmptyGrid } from '../model/helpers'

type Saved = { id: string; revision: number; project: PetProject }
const storageKey = (uid: string) => `aura-pet-server-project:${uid}`
function initialId(uid: string) {
  try {
    const id = localStorage.getItem(storageKey(uid))
    if (validShopId(id)) return id
  } catch {}
  return `pet-${crypto.randomUUID()}`
}
export function ServerPetProject({
  uid,
  project,
  onLoad,
}: {
  uid: string
  project: PetProject
  onLoad: (project: PetProject) => void
}) {
  const [id, setId] = useState(() => initialId(uid))
  const [saved, setSaved] = useState<Saved | null>(null)
  const [checked, setChecked] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [published, setPublished] = useState('')
  const operation = useEconomyOperation()
  const pending = usePendingIntent(uid),
    storageError = useIntentStorageError()
  const admin = useQuery(shopQueries.admin(uid))
  const item = admin.data?.items.find((i) => i.id === id)
  const locked = busy || operation.isPending || !!pending || !!storageError
  let current: PetProject | null = null
  try {
    current = canonicalProject(project)
  } catch {}
  const matches = !!saved && !!current && JSON.stringify(saved.project) === JSON.stringify(current)
  const persistId = (value: string) => {
    try {
      localStorage.setItem(storageKey(uid), value)
    } catch {
      setError('Не удалось запомнить ID. Скопируйте его перед выходом.')
    }
  }
  useEffect(() => {
    const result = operation.data?.petProject
    if (result?.id === id) {
      setSaved({ ...result, project: canonicalProject(result.project) })
      setChecked(true)
    }
    if (operation.data?.petPublication) {
      setPublished(operation.data.petPublication.item.name)
      setConfirm(false)
    }
  }, [operation.data, id])
  const read = async (load: boolean) => {
    if (!validShopId(id) || locked) return
    setBusy(true)
    setError('')
    setPublished('')
    try {
      const value = await http<Saved>(`/shop/admin/pet-projects/${encodeURIComponent(id)}`)
      if (useSession.getState().user?.id !== uid) return
      if (value.id !== id || !Number.isSafeInteger(value.revision) || value.revision < 1)
        throw new Error('Не удалось прочитать версию проекта.')
      const draft = { ...value, project: canonicalProject(value.project) }
      setSaved(draft)
      setChecked(true)
      persistId(id)
      if (load) onLoad(draft.project)
    } catch (e) {
      if (useSession.getState().user?.id !== uid) return
      if (e instanceof ApiError && e.status === 404) {
        setSaved(null)
        setChecked(true)
        persistId(id)
        if (load) setError('На сервере нет проекта с таким ID. Можно сохранить новый.')
      } else setError(e instanceof Error ? e.message : 'Не удалось прочитать проект.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="surface-soft pet-server-project">
      <h2>Серверный проект</h2>
      <p>
        Черновик виден администраторам. Публикация отдельно обновляет товар магазина, сохраняя покупки
        игроков. Можно создать персонажа только для своего инвентаря, без продажи.
      </p>
      <Field
        label="ID проекта и товара"
        value={id}
        maxLength={80}
        disabled={locked}
        onChange={(e) => {
          setId(e.target.value)
          setSaved(null)
          setChecked(false)
          setPublished('')
          operation.reset()
        }}
      />
      <p>
        {saved
          ? `Сохранённая версия: ${saved.revision}${matches ? ' · все изменения сохранены' : ' · есть несохранённые изменения'}`
          : 'Перед записью проверьте, существует ли проект с этим ID.'}
      </p>
      <div className="shop-actions">
        <Button
          disabled={locked}
          onClick={() => {
            const next = `pet-${crypto.randomUUID()}`
            setId(next)
            persistId(next)
            setSaved(null)
            setChecked(true)
            setPublished('')
            setError('')
            operation.reset()
            onLoad({
              format: 'aura-pet-pixel-v1',
              fps: 4,
              animations: createDefaultAnimations(createEmptyGrid()),
              metadata: { name: 'Новый персонаж', description: '', price: 200, rarity: 'blue' },
            })
          }}
        >
          Создать персонажа
        </Button>
        <Button
          disabled={
            locked ||
            !matches ||
            !saved ||
            !admin.data ||
            admin.isFetching ||
            admin.isError ||
            (item && item.category !== 'pet')
          }
          onClick={() => {
            if (!saved) return
            operation.start(
              uid,
              {
                kind: 'pet-publish',
                id,
                itemId: id,
                expectedProjectRevision: saved.revision,
                expectedRevision: item?.revision ?? 0,
                enabled: item?.enabled ?? false,
                addToInventory: true,
              },
              'Добавить своего персонажа в инвентарь',
            )
          }}
        >
          Добавить в мой инвентарь
        </Button>
        <Button disabled={locked || !validShopId(id)} loading={busy} onClick={() => void read(false)}>
          Проверить версию
        </Button>
        <Button disabled={locked || !validShopId(id)} onClick={() => void read(true)}>
          Открыть с сервера
        </Button>
        <Button
          disabled={locked || !checked || !current || matches}
          onClick={() => {
            if (!current) return
            persistId(id)
            setPublished('')
            operation.start(
              uid,
              { kind: 'pet-project', id, expectedRevision: saved?.revision ?? 0, project: current },
              `Сохранить проект «${current.metadata.name}»`,
            )
          }}
        >
          Сохранить на сервере
        </Button>
        <Button
          variant="primary"
          disabled={
            locked ||
            !matches ||
            !admin.data ||
            admin.isFetching ||
            admin.isError ||
            (item && item.category !== 'pet')
          }
          onClick={() => setConfirm(true)}
        >
          Опубликовать в магазин
        </Button>
      </div>
      {!current && <p>Укажите имя питомца через «Сохранить проект» перед серверным сохранением.</p>}
      {error && <p role="alert">{error}</p>}
      {storageError && <p role="alert">{storageError}</p>}
      {admin.isError && <Button onClick={() => void admin.refetch()}>Обновить каталог управления</Button>}
      {published && (
        <p role="status">
          «{published}» сохранён. Инвентарь и каталог обновлены согласно выбранному действию.
        </p>
      )}
      <OperationStatus uid={uid} operation={operation} />
      {confirm && saved && (
        <ShopDialog title="Опубликовать питомца?" onClose={() => setConfirm(false)}>
          <p>
            «{saved.project.metadata.name}» · {saved.project.metadata.price.toLocaleString('ru-RU')} Ауронов.
          </p>
          <p>
            {item
              ? `Обновится существующий товар «${item.name}», версия ${item.revision}. Купленные экземпляры сохранятся.`
              : 'Будет создан новый товар.'}{' '}
            Все четыре состояния и скорость анимации сохранятся.
          </p>
          <Button
            variant="primary"
            disabled={locked || !matches || !admin.data || admin.isFetching || admin.isError}
            onClick={() => {
              operation.start(
                uid,
                {
                  kind: 'pet-publish',
                  id,
                  itemId: id,
                  expectedProjectRevision: saved.revision,
                  expectedRevision: item?.revision ?? 0,
                  enabled: true,
                },
                `Опубликовать «${saved.project.metadata.name}»`,
              )
              setConfirm(false)
            }}
          >
            Подтвердить публикацию
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Отмена
          </Button>
        </ShopDialog>
      )}
    </section>
  )
}

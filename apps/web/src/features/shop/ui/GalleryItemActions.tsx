import type { EquippedItem, ShopItem } from '@aura/contracts'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { economyQueries, useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { categoryNames, shopQueries } from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { useSettingsNav } from '@/shared/lib/settings'
import { useThemePreview } from '@/shared/themes/preview'
import { Button } from '@/shared/ui'
import { type GalleryItem, galleryItems, sameOffer } from '../model/gallery'
import './GalleryItemActions.css'

type Confirmation = { kind: 'purchase'; item: ShopItem } | { kind: 'equip'; item: EquippedItem }

/** Uses confirmed inventory pages, including old purchases and delisted items. */
export function GalleryItemActions({
  uid,
  matches,
  onClose,
}: {
  uid: string
  matches: (item: GalleryItem) => boolean
  onClose: () => void
}) {
  const catalog = useQuery(shopQueries.catalog())
  const inventory = useInfiniteQuery(shopQueries.inventory(uid))
  const wallet = useQuery(economyQueries.wallet(uid))
  const operation = useEconomyOperation()
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const settings = useSettingsNav()
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const root = useRef<HTMLElement>(null)
  const confirmationBox = useRef<HTMLElement>(null)
  const wasConfirming = useRef(false)
  const { equipped, owned, sale } = galleryItems(
    catalog.data?.items ?? [],
    inventory.data?.pages ?? [],
    matches,
  )
  const worn = !!owned && equipped.some((item) => item.inventoryId === owned.inventoryId)
  const petHidden =
    worn && owned?.category === 'pet' && inventory.data?.pages[0]?.preferences.petsEnabled === false
  const checking =
    inventory.isPending || inventory.isFetching || (!owned && !!inventory.hasNextPage && !inventory.isError)
  const locked = !!pending || operation.isPending || !!storageError || checking || inventory.isError
  const confirm =
    (confirmation?.kind === 'purchase' && owned) || (confirmation?.kind === 'equip' && worn)
      ? null
      : confirmation
  const changed = confirm?.kind === 'purchase' && !sameOffer(sale, confirm.item)
  const insufficient =
    confirm?.kind === 'purchase' && wallet.data !== undefined && wallet.data.balance < confirm.item.price
  const unverified = wallet.data && !wallet.data.verified
  const replaced =
    confirm?.kind === 'equip' ? equipped.find((item) => item.category === confirm.item.category) : undefined

  const { fetchNextPage, hasNextPage, isFetching, isError } = inventory
  useEffect(() => {
    if (!owned && hasNextPage && !isFetching && !isError) void fetchNextPage()
  }, [owned, hasNextPage, isFetching, isError, fetchNextPage])
  useEffect(() => {
    if (confirm) {
      confirmationBox.current?.scrollIntoView({ block: 'nearest' })
      confirmationBox.current?.focus({ preventScroll: true })
    } else if (wasConfirming.current) {
      const target = root.current?.querySelector<HTMLElement>('[data-gallery-primary]') ?? root.current
      target?.focus({ preventScroll: true })
    }
    wasConfirming.current = !!confirm
  }, [confirm])

  const openSettings = (section: 'wallet' | 'account') => {
    onClose()
    settings.openUser(section)
  }
  const submit = () => {
    if (!confirm || locked) return
    if (confirm.kind === 'purchase') {
      if (
        changed ||
        insufficient ||
        !wallet.data ||
        wallet.isError ||
        wallet.isFetching ||
        unverified ||
        catalog.isFetching ||
        catalog.isError
      )
        return
      operation.start(
        uid,
        { kind: 'purchase', itemId: confirm.item.id, revision: confirm.item.revision },
        `Покупка «${confirm.item.name}» · ${confirm.item.price} Ауронов`,
      )
    } else {
      if (confirm.item.category === 'theme') useThemePreview.getState().set(uid, null)
      operation.start(
        uid,
        { kind: 'equip', category: confirm.item.category, inventoryId: confirm.item.inventoryId },
        `Надеть «${confirm.item.name}»`,
      )
    }
    setConfirmation(null)
  }

  return (
    <section
      ref={root}
      tabIndex={-1}
      className="gallery-item-actions"
      aria-label="Покупка и надевание предмета"
    >
      <OperationStatus uid={uid} operation={operation} />
      {storageError && <p role="alert">{storageError}</p>}
      {checking && <p role="status">Проверка инвентаря…</p>}
      {inventory.isError && (
        <div role="alert">
          <p>Не удалось проверить купленные предметы.</p>
          <Button onClick={() => void inventory.refetch()}>Повторить проверку</Button>
        </div>
      )}
      {owned ? (
        <>
          <p className="gallery-item-actions__status">{worn ? 'Уже надето' : 'Уже в инвентаре'}</p>
          {petHidden && (
            <>
              <p>Питомец надет. Показ в интерфейсе выключен.</p>
              <Button
                disabled={locked}
                onClick={() =>
                  operation.start(uid, { kind: 'preferences', petsEnabled: true }, 'Показывать питомцев')
                }
              >
                Показывать питомца
              </Button>
            </>
          )}
          {!worn && !confirm && (
            <Button
              data-gallery-primary
              variant="primary"
              disabled={locked}
              onClick={() => setConfirmation({ kind: 'equip', item: owned })}
            >
              Надеть
            </Button>
          )}
        </>
      ) : !checking && !inventory.isError ? (
        catalog.isPending ? (
          <p role="status">Проверяем наличие в магазине…</p>
        ) : catalog.isError ? (
          <div role="alert">
            <p>Не удалось загрузить цену и наличие.</p>
            <Button onClick={() => void catalog.refetch()}>Повторить загрузку</Button>
          </div>
        ) : sale ? (
          <>
            <p>Стоимость — {sale.price.toLocaleString('ru-RU')} Ауронов. После покупки можно сразу надеть.</p>
            {!confirm && (
              <Button
                data-gallery-primary
                variant="primary"
                disabled={locked || catalog.isFetching}
                onClick={() => setConfirmation({ kind: 'purchase', item: sale })}
              >
                Купить за {sale.price.toLocaleString('ru-RU')} Ауронов
              </Button>
            )}
          </>
        ) : (
          <p>Этот образ сейчас недоступен для покупки. Его можно рассмотреть в галерее.</p>
        )
      ) : null}
      {confirm && (
        <section
          ref={confirmationBox}
          tabIndex={-1}
          aria-label="Подтверждение действия"
          className="gallery-item-actions__confirm surface-soft"
        >
          <h3>{confirm.kind === 'purchase' ? 'Подтвердить покупку?' : 'Надеть этот предмет?'}</h3>
          {confirm.kind === 'purchase' ? (
            <>
              <p>
                «{confirm.item.name}» · {confirm.item.price.toLocaleString('ru-RU')} Ауронов.
              </p>
              <p>
                {wallet.isError
                  ? 'Не удалось загрузить баланс.'
                  : wallet.isFetching
                    ? 'Обновление баланса…'
                    : wallet.data
                      ? `Баланс — ${wallet.data.balance.toLocaleString('ru-RU')} Ауронов.`
                      : 'Загрузка баланса…'}
              </p>
              {wallet.isError && <Button onClick={() => void wallet.refetch()}>Обновить баланс</Button>}
              {wallet.data && !wallet.isError && (
                <p>
                  {insufficient ? 'Не хватает' : 'После списания'} —{' '}
                  {Math.abs(wallet.data.balance - confirm.item.price).toLocaleString('ru-RU')} Ауронов.
                </p>
              )}
              {changed && (
                <p role="alert">
                  Товар обновился. Для покупки нужно заново выбрать предмет с актуальной ценой.
                </p>
              )}
              {insufficient && (
                <div role="alert">
                  <p>Недостаточно Ауронов.</p>
                  <Button onClick={() => openSettings('wallet')}>Кошелёк и задания</Button>
                </div>
              )}
              {unverified && (
                <div role="alert">
                  <p>Для покупки требуется подтверждение почты.</p>
                  <Button onClick={() => openSettings('account')}>Открыть настройки аккаунта</Button>
                </div>
              )}
            </>
          ) : (
            <p>
              {replaced
                ? `Заменит «${replaced.name}». Прежний предмет останется в инвентаре.`
                : `Займёт свободное место в категории «${categoryNames[confirm.item.category]}».`}
            </p>
          )}
          <div className="shop-actions">
            <Button
              variant="primary"
              disabled={
                locked ||
                !!changed ||
                !!insufficient ||
                (confirm.kind === 'purchase' &&
                  (!wallet.data ||
                    wallet.isError ||
                    wallet.isFetching ||
                    !!unverified ||
                    catalog.isFetching ||
                    catalog.isError))
              }
              onClick={submit}
            >
              {confirm.kind === 'purchase' ? 'Подтвердить покупку' : 'Подтвердить надевание'}
            </Button>
            <Button variant="ghost" disabled={operation.isPending} onClick={() => setConfirmation(null)}>
              Отмена
            </Button>
          </div>
        </section>
      )}
    </section>
  )
}

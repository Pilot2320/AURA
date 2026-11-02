import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useCallback, useEffect, useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { ItemArt, rarityNames, shopQueries, useShopReveal } from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { Button } from '@/shared/ui'
import { CaseReel } from './CaseReel'
import { ShopDialog } from './ShopDialog'

/** This is only the presentation of an item already granted by the server. */
export function ShopRevealHost() {
  const uid = useSession((s) => s.user?.id)
  const receipt = useShopReveal((s) => s.receipt)
  const dismiss = useShopReveal((s) => s.dismiss)
  const dismissPurchase = useShopReveal((s) => s.dismissPurchase)
  useEffect(() => {
    if (!uid) {
      dismiss()
      dismissPurchase()
    }
    return () => {
      dismiss()
      dismissPurchase()
    }
  }, [uid, dismiss, dismissPurchase])
  if (!receipt || receipt.accountId !== uid) return null
  return <ReceiptView key={receipt.key} receipt={receipt} uid={uid} dismiss={dismiss} />
}
function ReceiptView({
  receipt,
  uid,
  dismiss,
}: {
  receipt: NonNullable<ReturnType<typeof useShopReveal.getState>['receipt']>
  uid: string
  dismiss: () => void
}) {
  const catalog = useQuery({ ...shopQueries.catalog(), staleTime: 0 })
  const box = catalog.data?.cases.find((c) => c.id === receipt.caseId && c.enabled)
  const pool = catalog.data?.items.filter((item) => box?.pool.some((p) => p.item_id === item.id)) ?? []
  const [finished, setFinished] = useState(false),
    [repeat, setRepeat] = useState(false)
  const onDone = useCallback(() => setFinished(true), [])
  const operation = useEconomyOperation(),
    pending = usePendingIntent(uid),
    storageError = useIntentStorageError()
  const locked = operation.isPending || !!pending || !!storageError || catalog.isFetching || catalog.isError
  return (
    <ShopDialog
      key={receipt.key}
      title={finished ? 'Предмет уже в коллекции' : 'Открываем кейс'}
      onClose={dismiss}
    >
      <CaseReel award={receipt.item} pool={pool} onDone={onDone} />
      {finished && (
        <div className="shop-reveal" data-award-id={receipt.item.id}>
          <ItemArt item={receipt.item} />
          <span className="shop-rarity" data-rarity={receipt.item.rarity}>
            {rarityNames[receipt.item.rarity]}
          </span>
          <h3>{receipt.item.name}</h3>
          <p>
            {receipt.duplicate
              ? `Этот предмет уже есть в коллекции. Возвращено ${(receipt.refund ?? 0).toLocaleString('ru-RU')} Ауронов; новая копия не добавлена.`
              : 'Награда сохранена в инвентаре. Закрыть это окно можно в любой момент.'}
          </p>
        </div>
      )}
      <OperationStatus uid={uid} operation={operation} />
      {storageError && <p role="alert">{storageError}</p>}
      {finished &&
        receipt.caseId &&
        (repeat ? (
          <div className="surface-soft shop-repeat-confirm">
            <h3>Открыть ещё один «{box?.name ?? receipt.caseId}»?</h3>
            <p>
              {box
                ? `Новое открытие спишет ${box.price.toLocaleString('ru-RU')} Ауронов. Это отдельная покупка.`
                : 'Этот кейс сейчас недоступен.'}
            </p>
            <div className="shop-actions">
              <Button
                variant="primary"
                disabled={locked || !box}
                loading={operation.isPending}
                onClick={() => {
                  if (!box || locked) return
                  operation.start(
                    uid,
                    { kind: 'case', caseId: box.id, revision: box.revision },
                    `Кейс «${box.name}» · ${box.price} Ауронов`,
                  )
                }}
              >
                Подтвердить новое открытие
              </Button>
              <Button variant="ghost" disabled={operation.isPending} onClick={() => setRepeat(false)}>
                Назад к награде
              </Button>
            </div>
          </div>
        ) : (
          <Button
            disabled={locked || !box}
            onClick={() => {
              setRepeat(true)
              void catalog.refetch()
            }}
          >
            Открыть ещё раз
          </Button>
        ))}
      <div className="shop-actions">
        <Button onClick={dismiss}>{finished ? 'Продолжить' : 'Закрыть'}</Button>
        {finished && (
          <Link
            to="/shop"
            search={{ tab: 'inventory' }}
            onClick={dismiss}
            className="btn btn--primary btn--md"
          >
            <span className="btn__label">В инвентарь</span>
          </Link>
        )}
      </div>
    </ShopDialog>
  )
}

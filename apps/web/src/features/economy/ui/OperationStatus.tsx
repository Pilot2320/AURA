import { useEffect, useState } from 'react'
import { usePendingIntent } from '@/entities/economy'
import { ApiError } from '@/shared/api'
import { Button } from '@/shared/ui'
import type { useEconomyOperation } from '../model/useEconomyOperation'

export function OperationStatus({
  uid,
  operation,
}: {
  uid: string
  operation: ReturnType<typeof useEconomyOperation>
}) {
  const pending = usePendingIntent(uid)
  const [waitUntil, setWaitUntil] = useState(0)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const error = operation.error
    if (error instanceof ApiError && error.status === 429)
      setWaitUntil(Date.now() + Math.max(1000, error.retryAfterMs))
  }, [operation.error])
  useEffect(() => {
    if (!pending) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [pending])
  if (!pending && !operation.error) return null
  return (
    <div className="economy-status" role="status">
      {pending && (
        <>
          <b>{operation.isPending ? 'Выполняем операцию…' : 'Операция ожидает проверки'}</b>
          <p>{pending.label}</p>
        </>
      )}
      {operation.error && (
        <p>
          {operation.error instanceof ApiError && operation.error.code === 'catalog_changed'
            ? 'Каталог обновился. Для продолжения нужны актуальные данные и повторное подтверждение.'
            : operation.error instanceof ApiError && operation.error.code === 'item_in_active_case'
              ? 'Предмет используется в активном кейсе. Отключение доступно после удаления из состава кейсов или отключения этих кейсов.'
              : operation.error.message}
        </p>
      )}
      {pending && !operation.isPending && (
        <>
          <p>Ответ мог потеряться после выполнения. Проверка восстановит исходный результат.</p>
          <Button disabled={now < waitUntil} onClick={() => operation.mutate(pending)}>
            {now < waitUntil
              ? `Повтор через ${Math.ceil((waitUntil - now) / 1000)} с`
              : 'Проверить результат'}
          </Button>
        </>
      )}
    </div>
  )
}

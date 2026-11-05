import { type ShouldBlockFn, useBlocker, useRouterState } from '@tanstack/react-router'
import { type ReactNode, useCallback, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useSession } from '@/entities/session'
import { SettingsDraftProvider, useSettingsDrafts, useSettingsExit } from '@/shared/lib/settings'
import { leavingSettings, settingsScope } from '@/shared/lib/settings/draftState'
import { Button } from '@/shared/ui'

export function SettingsDraftScope({ children }: { children: ReactNode }) {
  return (
    <SettingsDraftProvider>
      <DraftGuard />
      {children}
    </SettingsDraftProvider>
  )
}

function DraftGuard() {
  const drafts = useSettingsDrafts()
  const exit = useSettingsExit()
  const currentScope = useRouterState({ select: (state) => settingsScope(state.location) })
  const scope = useRef(currentScope).current
  const currentAccount = useSession((state) => state.user?.id)
  const account = useRef(currentAccount).current
  const active = currentScope === scope && !!scope && currentAccount === account
  const busy = drafts.some((draft) => draft.busy)
  const hasDrafts = useRef(drafts.length > 0)
  hasDrafts.current = drafts.length > 0
  const shouldBlock = useCallback<ShouldBlockFn>(
    ({ current, next }) =>
      useSession.getState().user?.id === account &&
      hasDrafts.current &&
      leavingSettings(scope, current, next),
    [scope, account],
  )
  const blocker = useBlocker({
    shouldBlockFn: shouldBlock,
    disabled: !active || drafts.length === 0,
    enableBeforeUnload: active && drafts.length > 0,
    withResolver: true,
  })
  const latest = useRef(blocker)
  latest.current = blocker
  useEffect(() => () => latest.current.proceed?.(), [])
  useEffect(() => {
    if (blocker.status === 'blocked' && drafts.length === 0) blocker.proceed()
  }, [blocker, drafts.length])
  useEffect(() => {
    if (exit.pending && drafts.length === 0) exit.resolve(true)
  }, [exit.pending, exit.resolve, drafts.length])
  return (
    <>
      {drafts.length > 0 && (
        <div className="sheet__draft-status" role="status">
          <b>{busy ? 'Выполняется запрос…' : 'Есть несохранённые изменения'}</b>
          <span>{drafts.map((draft) => draft.label).join(' · ')}</span>
        </div>
      )}
      {(blocker.status === 'blocked' || exit.pending) && (
        <LeaveDialog
          busy={busy}
          labels={drafts.map((draft) => draft.label).join(', ')}
          onStay={() => {
            exit.resolve(false)
            blocker.reset?.()
          }}
          onLeave={() => {
            if (exit.pending) {
              blocker.reset?.()
              exit.resolve(true)
            } else blocker.proceed?.()
          }}
        />
      )}
    </>
  )
}

function LeaveDialog({
  busy,
  labels,
  onStay,
  onLeave,
}: {
  busy: boolean
  labels: string
  onStay: () => void
  onLeave: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    return () => node?.close()
  }, [])
  return createPortal(
    <dialog
      ref={dialog}
      className="sheet-confirm"
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault()
        onStay()
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation()
      }}
    >
      <h2 id={title}>{busy ? 'Уйти до завершения запроса?' : 'Уйти без сохранения?'}</h2>
      <p>{labels}</p>
      <p>
        {busy
          ? 'Запрос может завершиться после закрытия окна. Результат будет доступен при следующем открытии настроек.'
          : 'Несохранённые правки будут потеряны. Можно остаться и сохранить их кнопками в разделе.'}
      </p>
      <div>
        <Button variant="primary" onClick={onStay}>
          Остаться
        </Button>
        <Button variant="ghost" onClick={onLeave}>
          {busy ? 'Уйти и проверить позже' : 'Уйти без сохранения'}
        </Button>
      </div>
    </dialog>,
    document.body,
  )
}

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react'
import { type SettingsDraftState, updateSettingsDraft } from './draftState'

const empty: SettingsDraftState[] = []
const DraftContext = createContext<{
  drafts: SettingsDraftState[]
  update: (id: string, draft?: SettingsDraftState) => void
  pendingAction: (() => void) | null
  requestLeave: (action: () => void) => void
  resolveAction: (leave: boolean) => void
} | null>(null)

export function SettingsDraftProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ReadonlyMap<string, SettingsDraftState>>(() => new Map())
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null)
  const update = useCallback(
    (id: string, draft?: SettingsDraftState) =>
      setEntries((previous) => updateSettingsDraft(previous, id, draft)),
    [],
  )
  const requestLeave = useCallback(
    (action: () => void) => {
      if (entries.size) setPendingAction(() => action)
      else action()
    },
    [entries.size],
  )
  const resolveAction = useCallback(
    (leave: boolean) => {
      setPendingAction(null)
      if (leave) pendingAction?.()
    },
    [pendingAction],
  )
  const value = useMemo(
    () => ({ drafts: [...entries.values()], update, pendingAction, requestLeave, resolveAction }),
    [entries, update, pendingAction, requestLeave, resolveAction],
  )
  return <DraftContext value={value}>{children}</DraftContext>
}

/** Only labels and flags are registered. Form values stay in their owning component. */
export function useSettingsDraft(label: string, dirty: boolean, busy = false) {
  const update = useContext(DraftContext)?.update
  const id = useId()
  useLayoutEffect(() => {
    update?.(id, { label, dirty, busy })
  }, [update, id, label, dirty, busy])
  useLayoutEffect(() => () => update?.(id), [update, id])
}

export function useSettingsDrafts() {
  return useContext(DraftContext)?.drafts ?? empty
}
const runImmediately = (action: () => void) => action()
const ignore = () => undefined
export function useSettingsExit() {
  const context = useContext(DraftContext)
  return {
    pending: !!context?.pendingAction,
    request: context?.requestLeave ?? runImmediately,
    resolve: context?.resolveAction ?? ignore,
  }
}

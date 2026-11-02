import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { type ReactNode, useEffect } from 'react'
import { useSession } from '@/entities/session'

/**
 * Вернулись во вкладку — данные старше 30 с перезапрашиваются. Основное обновление идёт сокетом (RealtimeSync);
 * это страховка для того, о чём сервер пока не сообщает (задача #43) и для пропущенного, пока вкладка спала
 */
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true } },
})

export function QueryProvider({ children }: { children: ReactNode }) {
  useEffect(
    () =>
      useSession.subscribe((state, previous) => {
        if (state.user?.id === previous.user?.id) return
        // Existing profile keys are not account-scoped. Remove them at the account boundary too.
        queryClient.removeQueries()
      }),
    [],
  )
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

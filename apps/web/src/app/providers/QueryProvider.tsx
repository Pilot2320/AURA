import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

/**
 * Вернулись во вкладку — данные старше 30 с перезапрашиваются. Основное обновление идёт сокетом (RealtimeSync);
 * это страховка для того, о чём сервер пока не сообщает (задача #43) и для пропущенного, пока вкладка спала
 */
const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, refetchOnWindowFocus: true } },
})

export function QueryProvider({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}

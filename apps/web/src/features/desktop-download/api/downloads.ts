import { queryOptions } from '@tanstack/react-query'

interface DesktopFile {
  version: string
  filename: string
  url: string
}

interface DesktopDownloads {
  version: string
  notes: string
  mac: DesktopFile | null
  windows: DesktopFile | null
  android?: DesktopFile | null
}

async function loadDownloads({ signal }: { signal: AbortSignal }): Promise<DesktopDownloads> {
  const res = await fetch('/desktop/downloads', { signal })
  if (!res.ok) throw new Error('Сервис приложения не ответил')
  return res.json() as Promise<DesktopDownloads>
}

export const desktopDownloadsQuery = queryOptions({
  queryKey: ['desktop-downloads'],
  queryFn: loadDownloads,
  staleTime: 5 * 60_000,
})

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })

export const formatCompact = (n: number) =>
  new Intl.NumberFormat('ru-RU', { notation: 'compact', maximumFractionDigits: 1 }).format(n)

/** 8073 → «02:14:33» */
export const formatDuration = (totalSeconds: number) => {
  const s = Math.max(0, Math.floor(totalSeconds))
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

/** Время для списков: сегодня — «14:05», вчера — «вчера», раньше — «03.10» */
export const formatWhen = (iso: string, now = new Date()) => {
  const date = new Date(iso)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days <= 0) return formatTime(iso)
  if (days === 1) return 'вчера'
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' })
}

/** Разделитель дней в чате: «Сегодня», «Вчера», «8 октября», в прошлом году — «8 октября 2025 г.» */
export const formatDay = (iso: string, now = new Date()) => {
  const date = new Date(iso)
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000)
  if (days <= 0) return 'Сегодня'
  if (days === 1) return 'Вчера'
  return date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** Один и тот же календарный день (по местному времени) */
export const sameDay = (a: string, b: string) => new Date(a).toDateString() === new Date(b).toDateString()

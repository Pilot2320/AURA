import { useEffect, useState } from 'react'

const secondsUntil = (targetIso: string | undefined) =>
  targetIso ? Math.max(0, Math.round((Date.parse(targetIso) - Date.now()) / 1000)) : 0

/** Секунды до даты, обновляются раз в секунду. */
export function useCountdown(targetIso: string | undefined) {
  const [left, setLeft] = useState(() => secondsUntil(targetIso))
  useEffect(() => {
    setLeft(secondsUntil(targetIso))
    const timer = setInterval(() => setLeft(secondsUntil(targetIso)), 1000)
    return () => clearInterval(timer)
  }, [targetIso])
  return left
}

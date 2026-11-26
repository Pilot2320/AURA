/** Маркер User-Agent нативного клиента. Используется только для настроек интерфейса. */
export function isAuraAndroid(userAgent: string) {
  return /\bAURAAndroid\/\d+\b/.test(userAgent)
}

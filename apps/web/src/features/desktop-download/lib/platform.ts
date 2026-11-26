export const appPlatforms = [
  { id: 'windows', name: 'Windows', requirements: '64 бит', format: '.exe', download: 'Скачать для Windows' },
  { id: 'mac', name: 'macOS', requirements: 'Apple Silicon', format: '.dmg', download: 'Скачать для Mac' },
  { id: 'android', name: 'Android', requirements: '', format: '.apk', download: 'Скачать для Android' },
] as const

/** iPad может представляться как Mac, а Windows Phone — как Android. */
export function appPlatform(
  userAgent: string,
  maxTouchPoints: number,
): (typeof appPlatforms)[number]['id'] | null {
  if (/Windows Phone|iPhone|iPad|iPod/i.test(userAgent)) return null
  if (/Android/i.test(userAgent)) return 'android'
  if (/Mobile/i.test(userAgent)) return null
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return null
  if (/Windows NT/i.test(userAgent)) return 'windows'
  if (/Macintosh/i.test(userAgent)) return 'mac'
  return null
}

/** iPad может представляться как Mac, но установщик macOS на нём не работает. */
export function desktopPlatform(userAgent: string, maxTouchPoints: number): 'windows' | 'mac' | null {
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(userAgent)) return null
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return null
  if (/Windows NT/i.test(userAgent)) return 'windows'
  if (/Macintosh/i.test(userAgent)) return 'mac'
  return null
}

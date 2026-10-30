/** livekit-client загружается при первом звонке или эфире — в основной бандл он не попадает (≈145 кБ gzip) */
export type LiveKit = typeof import('livekit-client')
export const livekitUserId = (identity: string) => identity.split(':', 1)[0] ?? identity

let lk: LiveKit | undefined
export async function loadLiveKit() {
  lk ??= await import('livekit-client')
  return lk
}

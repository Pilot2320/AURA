/** Браузеры могут опускать facingMode для встроенных и USB-камер. */
export function mirrorLocalCamera(track: MediaStreamTrack) {
  const { facingMode } = track.getSettings()
  return !facingMode || facingMode === 'user'
}

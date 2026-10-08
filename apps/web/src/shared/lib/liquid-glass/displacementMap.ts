/**
 * Карта смещений для эффекта Liquid Glass.
 * У кромки скруглённого прямоугольника пиксели фона «затягиваются» внутрь, как в линзе.
 * R — смещение по X, G — по Y, 128 — нейтрально.
 */
export function createDisplacementMap(width: number, height: number, radius: number, bezel: number): string {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''
  const img = ctx.createImageData(width, height)
  const d = img.data
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - width / 2
      const py = y + 0.5 - height / 2
      const qx = Math.abs(px) - (width / 2 - radius)
      const qy = Math.abs(py) - (height / 2 - radius)
      const ox = Math.max(qx, 0)
      const oy = Math.max(qy, 0)
      const outside = Math.hypot(ox, oy)
      const dist = -(outside + Math.min(Math.max(qx, qy), 0) - radius)
      let dx = 0
      let dy = 0
      if (dist >= 0 && dist < bezel) {
        let nx: number
        let ny: number
        if (qx > 0 && qy > 0) {
          nx = ox / outside
          ny = oy / outside
        } else if (qx > qy) {
          nx = 1
          ny = 0
        } else {
          nx = 0
          ny = 1
        }
        nx *= Math.sign(px) || 1
        ny *= Math.sign(py) || 1
        const t = 1 - dist / bezel
        dx = -nx * t * t
        dy = -ny * t * t
      }
      const i = (y * width + x) * 4
      d[i] = 128 + dx * 127
      d[i + 1] = 128 + dy * 127
      d[i + 2] = 128
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

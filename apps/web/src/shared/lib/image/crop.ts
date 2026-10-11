/**
 * Кадрирование картинки: рамка W×H на экране, картинка натурального размера w×h под ней.
 * Масштаб «по умолчанию» — чтобы картинка закрывала рамку (cover), zoom ≥ 1 приближает.
 * Сдвиг (x, y) — от центра рамки до центра картинки в экранных пикселях.
 */
export interface CropFrame {
  /** Рамка на экране, px */
  width: number
  height: number
}
export interface CropState {
  zoom: number
  x: number
  y: number
}
export interface Size {
  width: number
  height: number
}

/** Во сколько раз картинка на экране больше натуральной при этом приближении */
export const scaleFor = (img: Size, frame: CropFrame, zoom: number) =>
  Math.max(frame.width / img.width, frame.height / img.height) * zoom

/** Сдвиг не даёт открыть пустоту за краем картинки */
export function clampOffset(img: Size, frame: CropFrame, state: CropState): CropState {
  const s = scaleFor(img, frame, state.zoom)
  const maxX = Math.max(0, (img.width * s - frame.width) / 2)
  const maxY = Math.max(0, (img.height * s - frame.height) / 2)
  const clamp = (v: number, m: number) => Math.min(m, Math.max(-m, v))
  return { ...state, x: clamp(state.x, maxX), y: clamp(state.y, maxY) }
}

/** Какой прямоугольник исходной картинки виден в рамке — его и рисуем на canvas */
export function cropRect(img: Size, frame: CropFrame, state: CropState) {
  const s = scaleFor(img, frame, state.zoom)
  const sw = frame.width / s
  const sh = frame.height / s
  return {
    sx: img.width / 2 - (frame.width / 2 + state.x) / s,
    sy: img.height / 2 - (frame.height / 2 + state.y) / s,
    sw,
    sh,
  }
}

/** Вырезать кадр в файл заданного размера (аватар 256×256, баннер 960×320). WebP, где браузер умеет, иначе JPEG */
export async function exportCrop(
  image: HTMLImageElement,
  frame: CropFrame,
  state: CropState,
  out: Size,
  name: string,
): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = out.width
  canvas.height = out.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas недоступен')
  const { sx, sy, sw, sh } = cropRect(
    { width: image.naturalWidth, height: image.naturalHeight },
    frame,
    state,
  )
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, out.width, out.height)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.9))
  const final =
    blob ?? (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9)))
  if (!final) throw new Error('не удалось сохранить кадр')
  const ext = final.type === 'image/webp' ? 'webp' : 'jpg'
  return new File([final], `${name}.${ext}`, { type: final.type })
}

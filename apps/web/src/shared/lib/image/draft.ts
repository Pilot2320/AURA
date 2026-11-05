/** Картинка в черновике формы: новый файл (уже обрезанный), «убрать» или без изменений */
export type ImageDraft = { file: File; url: string } | { remove: true } | undefined

export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024

/** Временная ссылка на картинку черновика больше не нужна */
export const releaseImage = (img: ImageDraft) => {
  if (img && 'url' in img) URL.revokeObjectURL(img.url)
}

/** Ссылка для предпросмотра: новая картинка, убранная (нет) или текущая */
export const draftUrl = (img: ImageDraft, current?: string) =>
  img === undefined ? current : 'remove' in img ? undefined : img.url

/** Почему файл не подходит; undefined — подходит */
export function imageProblem(file: File) {
  if (!IMAGE_TYPES.includes(file.type))
    return { title: 'Нужна картинка', description: 'PNG, JPG, WebP или GIF.' }
  if (file.size > MAX_IMAGE_BYTES)
    return { title: 'Файл больше 8 МБ', description: 'Максимальный размер изображения — 8 МБ.' }
  return undefined
}

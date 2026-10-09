import { useEffect, useState } from 'react'
import { Icon } from '@/shared/ui'

/** Прикреплённый, но ещё не отправленный файл: у картинки — миниатюра, у видео — значок и имя */
export function AttachmentChip({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [preview, setPreview] = useState<string>()

  useEffect(() => {
    if (!file.type.startsWith('image/')) return
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <span className="composer__file" data-image={preview ? true : undefined}>
      {preview ? (
        <img src={preview} alt={file.name} className="composer__thumb" />
      ) : (
        <>
          <Icon name="play" size={12} />
          <span className="composer__file-name">{file.name}</span>
        </>
      )}
      <button
        type="button"
        className="composer__remove"
        aria-label={`Убрать ${file.name}`}
        onClick={onRemove}
      >
        <Icon name="close" size={12} />
      </button>
    </span>
  )
}

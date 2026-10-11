import { useRef } from 'react'
import { IMAGE_TYPES } from '../lib/image/draft'
import { Button } from './Button'

/** «Загрузить» / «Заменить» и «Убрать» для картинки: аватар, баннер, значок клана */
export function ImagePick({
  label,
  has,
  onPick,
  onRemove,
}: {
  label: string
  has: boolean
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <span className="profile-set__pick">
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPick(file)
          e.target.value = ''
        }}
      />
      <Button size="sm" icon="plus" onClick={() => input.current?.click()} aria-label={`Загрузить ${label}`}>
        {has ? 'Заменить' : 'Загрузить'}
      </Button>
      {has && (
        <Button size="sm" variant="ghost" onClick={onRemove} aria-label={`Убрать ${label}`}>
          Убрать
        </Button>
      )}
    </span>
  )
}

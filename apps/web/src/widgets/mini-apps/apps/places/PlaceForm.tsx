import type { Place, PlaceInput } from '@aura/contracts'
import { useState } from 'react'
import { placeCategories, placeStatuses, safeLink } from '@/entities/place'
import { ApiError, uploadMedia } from '@/shared/api'
import { Button, Icon, Segmented, toast } from '@/shared/ui'

const MAX_PHOTOS = 4

/** datetime-local хочет «2026-10-26T19:00» в местном времени */
const toLocalInput = (iso?: string) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}

export function Stars({ value, onChange }: { value?: number; onChange?: (v: number | undefined) => void }) {
  return (
    <span className="stars">
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button
            key={n}
            type="button"
            aria-label={`${n} из 5`}
            aria-pressed={(value ?? 0) >= n}
            onClick={() => onChange(value === n ? undefined : n)}
          >
            <Icon name="star" size={20} />
          </button>
        ) : (
          <Icon key={n} name="star" size={14} data-on={(value ?? 0) >= n || undefined} />
        ),
      )}
    </span>
  )
}

/** Добавить или изменить место: название, категория, адрес, ссылка, заметка, фото, статус, оценка, дата */
export function PlaceForm({
  place,
  busy,
  onSubmit,
  onCancel,
}: {
  place?: Place
  busy: boolean
  onSubmit: (input: PlaceInput) => void
  onCancel: () => void
}) {
  const [v, setV] = useState<PlaceInput>(place ?? { title: '', category: 'food', status: 'want', photos: [] })
  const [uploading, setUploading] = useState(false)
  const set = (patch: Partial<PlaceInput>) => setV((s) => ({ ...s, ...patch }))

  const addPhotos = async (files: File[]) => {
    setUploading(true)
    try {
      const room = MAX_PHOTOS - v.photos.length
      const uploaded: PlaceInput['photos'] = []
      for (const f of files.filter((f) => f.type.startsWith('image/')).slice(0, room)) {
        const a = await uploadMedia(f)
        if (a.kind === 'image') uploaded.push(a)
      }
      setV((s) => ({ ...s, photos: [...s.photos, ...uploaded] }))
    } catch (err) {
      toast({
        tone: 'error',
        title: 'Фото не загрузилось',
        description: err instanceof ApiError ? err.message : 'Попробуйте ещё раз',
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <form
      className="pform"
      onSubmit={(e) => {
        e.preventDefault()
        if (!v.title.trim()) return
        if (v.link && !safeLink(v.link)) {
          toast({ tone: 'error', title: 'Ссылка должна начинаться с https://' })
          return
        }
        onSubmit({ ...v, title: v.title.trim(), link: safeLink(v.link) })
      }}
    >
      <label className="pform__field">
        <span>Название</span>
        <input
          className="input"
          value={v.title}
          maxLength={80}
          required
          placeholder="Пхали-Хинкали"
          onChange={(e) => set({ title: e.target.value })}
        />
      </label>
      <div className="pform__field">
        <span>Что это</span>
        <div className="pform__chips">
          {placeCategories.map((c) => (
            <button
              key={c.value}
              type="button"
              className="pchip"
              aria-pressed={v.category === c.value}
              onClick={() => set({ category: c.value })}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </div>
      <label className="pform__field">
        <span>Адрес</span>
        <input
          className="input"
          value={v.address ?? ''}
          maxLength={120}
          placeholder="Покровка, 2"
          onChange={(e) => set({ address: e.target.value || undefined })}
        />
      </label>
      <label className="pform__field">
        <span>Ссылка</span>
        <input
          className="input"
          type="url"
          value={v.link ?? ''}
          placeholder="https://"
          onChange={(e) => set({ link: e.target.value || undefined })}
        />
      </label>
      <label className="pform__field">
        <span>Заметка</span>
        <textarea
          className="input"
          rows={2}
          value={v.note ?? ''}
          maxLength={300}
          placeholder="Взять столик у окна"
          onChange={(e) => set({ note: e.target.value || undefined })}
        />
      </label>
      <div className="pform__field">
        <span>Фото · до {MAX_PHOTOS}</span>
        <div className="pform__photos">
          {v.photos.map((p) => (
            <span key={p.fileId} className="pform__photo">
              <img src={p.url} alt="" />
              <button
                type="button"
                aria-label="Убрать фото"
                onClick={() => set({ photos: v.photos.filter((x) => x.fileId !== p.fileId) })}
              >
                <Icon name="close" size={12} />
              </button>
            </span>
          ))}
          {v.photos.length < MAX_PHOTOS && (
            <label className="pform__add" aria-busy={uploading || undefined}>
              <Icon name={uploading ? 'download' : 'plus'} size={18} />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                hidden
                disabled={uploading}
                onChange={(e) => {
                  void addPhotos([...(e.target.files ?? [])])
                  e.target.value = ''
                }}
              />
            </label>
          )}
        </div>
      </div>
      <div className="pform__field">
        <span>Статус</span>
        <Segmented
          label="Статус места"
          options={placeStatuses}
          value={v.status}
          onChange={(status) => set({ status })}
        />
      </div>
      {v.status === 'visited' && (
        <div className="pform__field">
          <span>Оценка</span>
          <Stars value={v.rating} onChange={(rating) => set({ rating })} />
        </div>
      )}
      {v.status === 'planned' && (
        <label className="pform__field">
          <span>Когда идём</span>
          <input
            className="input"
            type="datetime-local"
            min={toLocalInput(new Date().toISOString())}
            value={toLocalInput(v.plannedAt)}
            onChange={(e) =>
              set({ plannedAt: e.target.value ? new Date(e.target.value).toISOString() : undefined })
            }
          />
        </label>
      )}
      <div className="pform__actions">
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Отмена
        </Button>
        <Button
          type="submit"
          variant="primary"
          size="sm"
          loading={busy}
          disabled={uploading || !v.title.trim()}
        >
          {place ? 'Сохранить' : 'Добавить'}
        </Button>
      </div>
    </form>
  )
}

import { type ShopRarity, shopRarities } from '@aura/contracts'
import { useState } from 'react'
import { rarityNames } from '@/entities/shop'
import { Button, Field, GlassPanel, Select } from '@/shared/ui'
import { gridToLayers } from '../model/helpers'
import type { Grid, PetMetadata } from '../model/types'

interface SavePetDialogProps {
  previewGrid: Grid
  initialMetadata?: Partial<PetMetadata>
  busy?: boolean
  onClose: () => void
  onSave: (metadata: PetMetadata) => void
}

export function SavePetDialog({
  previewGrid,
  initialMetadata,
  busy = false,
  onClose,
  onSave,
}: SavePetDialogProps) {
  const [name, setName] = useState(initialMetadata?.name ?? '')
  const [description, setDescription] = useState(initialMetadata?.description ?? '')
  const [rarity, setRarity] = useState<ShopRarity>(initialMetadata?.rarity ?? 'blue')
  const [price, setPrice] = useState(String(initialMetadata?.price ?? 200))

  const isNameValid = name.trim().length > 0
  const isDescValid = description.trim().length > 0
  const numericPrice = Number(price)
  const isPriceValid = Number.isSafeInteger(numericPrice) && numericPrice > 0

  // The button only lights up and becomes clickable when all required fields are filled!
  const isFormComplete = isNameValid && isDescValid && isPriceValid

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isFormComplete || busy) return

    onSave({
      name: name.trim(),
      description: description.trim(),
      rarity,
      price: numericPrice,
    })
  }

  return (
    <div className="pet-modal-overlay">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрыть"
        className="pet-modal-backdrop"
        onClick={onClose}
      />
      <GlassPanel variant="dense" className="pet-modal-card" role="dialog" aria-modal="true">
        <div className="pet-modal-header">
          <h2>Добавление питомца в магазин</h2>
          <button type="button" className="pet-modal-close" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="pet-save-form">
          <div className="pet-save-preview-row">
            <div className="pet-save-thumb-box">
              <svg
                viewBox="0 0 32 36"
                className="pet-save-svg"
                aria-hidden="true"
                shapeRendering="crispEdges"
                style={{ width: '100%', height: '100%' }}
              >
                {gridToLayers(previewGrid).map((layer) => (
                  <path key={layer.fill} d={layer.d} fill={layer.fill} />
                ))}
              </svg>
            </div>
            <div className="pet-save-preview-meta">
              <h3>{name.trim() || 'Безымянный питомец'}</h3>
              <p>{description.trim() || 'Описание питомца появится здесь...'}</p>
              <div className="pet-save-preview-tags">
                <span className="pet-save-tag">{rarityNames[rarity]}</span>
                <span className="pet-save-tag pet-save-tag--price">{price || 0} Ауронов</span>
              </div>
            </div>
          </div>

          <Field
            label="Имя питомца *"
            placeholder="Например: Лунный лисёнок"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
            autoFocus
          />

          <label className="pet-textarea-label">
            <span>Описание питомца *</span>
            <textarea
              className="pet-textarea"
              placeholder="Расскажите об особенностях и характере питомца..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={500}
              rows={3}
              required
            />
          </label>

          <div className="pet-save-row">
            <div className="pet-field-half">
              <span className="pet-label-text">Редкость</span>
              <Select
                aria-label="Редкость"
                value={rarity}
                onChange={setRarity}
                options={shopRarities.map((r) => ({ value: r, label: rarityNames[r] }))}
              />
            </div>

            <div className="pet-field-half">
              <Field
                label="Цена (в Ауронах) *"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
              />
            </div>
          </div>

          {!isFormComplete && (
            <p className="pet-hint-warning">
              Заполните имя, описание и цену, чтобы активировать загрузку питомца в магазин.
            </p>
          )}

          <div className="pet-modal-footer">
            <Button disabled={busy} onClick={onClose}>
              Отмена
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={busy}
              disabled={!isFormComplete || busy}
              className={`pet-save-submit-btn ${isFormComplete ? 'pet-save-submit-btn--ready' : ''}`}
            >
              {isFormComplete ? '✨ Сохранить и загрузить в магазин' : 'Заполните поля для сохранения'}
            </Button>
          </div>
        </form>
      </GlassPanel>
    </div>
  )
}

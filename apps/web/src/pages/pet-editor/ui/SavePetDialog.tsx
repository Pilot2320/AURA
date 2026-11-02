import { type ShopRarity, shopRarities } from '@aura/contracts'
import { useState } from 'react'
import { rarityNames } from '@/entities/shop'
import { ShopDialog } from '@/features/shop'
import { Button, Field, Select } from '@/shared/ui'
import type { Grid, PetMetadata } from '../model/types'
import { GridPreview } from './GridPreview'
export function SavePetDialog({
  previewGrid,
  initialMetadata,
  onSave,
  onClose,
}: {
  previewGrid: Grid
  initialMetadata: PetMetadata
  onSave: (meta: PetMetadata, download?: boolean) => void
  onClose: () => void
}) {
  const [name, setName] = useState(initialMetadata.name),
    [description, setDescription] = useState(initialMetadata.description),
    [rarity, setRarity] = useState<ShopRarity>(initialMetadata.rarity),
    [price, setPrice] = useState(String(initialMetadata.price))
  return (
    <ShopDialog title="Сохранить проект питомца" onClose={onClose}>
      <div className="pet-project-preview">
        <GridPreview grid={previewGrid} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim() || !/^\d+$/.test(price) || Number(price) < 1 || Number(price) > 1_000_000) return
          onSave({ name: name.trim(), description: description.trim(), rarity, price: Number(price) })
        }}
      >
        <Field
          label="Имя питомца"
          value={name}
          maxLength={100}
          required
          onChange={(e) => setName(e.target.value)}
        />
        <label className="pet-textarea-label">
          Описание
          <textarea
            value={description}
            maxLength={500}
            rows={3}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
        <Select
          aria-label="Редкость проекта"
          value={rarity}
          onChange={setRarity}
          options={shopRarities.map((value) => ({ value, label: rarityNames[value] }))}
        />
        <Field
          label="Планируемая цена в Ауронах"
          value={price}
          inputMode="numeric"
          required
          onChange={(e) => setPrice(e.target.value)}
        />
        <p className="shop-note">
          Файл сохранит все кадры, скорость, цвета и описание. Его можно открыть в мастерской на другом
          устройстве.
        </p>
        <p className="shop-note">
          Для публикации вернитесь в мастерскую: сохраните серверный проект и отдельно подтвердите добавление
          в магазин.
        </p>
        <div className="shop-actions">
          <Button
            type="submit"
            variant="primary"
            disabled={!name.trim() || !/^\d+$/.test(price) || Number(price) < 1 || Number(price) > 1_000_000}
          >
            Скачать проект
          </Button>
          <Button variant="ghost" onClick={onClose}>
            Отмена
          </Button>
          <Button
            disabled={!name.trim() || !/^\d+$/.test(price) || Number(price) < 1 || Number(price) > 1_000_000}
            onClick={() =>
              onSave(
                { name: name.trim(), description: description.trim(), rarity, price: Number(price) },
                false,
              )
            }
          >
            Сохранить параметры
          </Button>
        </div>
      </form>
    </ShopDialog>
  )
}

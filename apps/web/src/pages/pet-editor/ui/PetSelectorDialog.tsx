import type { ShopItem } from '@aura/contracts'
import { getSpeciesGrid, type PetSpecies, petSpecies } from '@/entities/shop'
import { Button, GlassPanel } from '@/shared/ui'
import { gridToLayers } from '../model/helpers'
import type { Grid } from '../model/types'

interface PetSelectorDialogProps {
  onClose: () => void
  onSelectGrid: (grid: Grid, name: string) => void
  catalogItems?: ShopItem[]
}

const speciesNames: Record<PetSpecies, string> = {
  kitten: 'Котёнок',
  puppy: 'Щенок',
  hamster: 'Хомяк',
  fox: 'Лисёнок',
  piglet: 'Поросёнок',
  bunny: 'Кролик',
  hippo: 'Бегемотик',
  dragon: 'Дракончик',
}

export function PetSelectorDialog({ onClose, onSelectGrid, catalogItems = [] }: PetSelectorDialogProps) {
  const customPets = catalogItems.filter((i) => i.category === 'pet')

  return (
    <div className="pet-modal-overlay">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Закрыть"
        className="pet-modal-backdrop"
        onClick={onClose}
      />
      <GlassPanel
        variant="dense"
        className="pet-modal-card pet-modal-card--wide"
        role="dialog"
        aria-modal="true"
      >
        <div className="pet-modal-header">
          <h2>Выберите питомца для редактирования</h2>
          <button type="button" className="pet-modal-close" onClick={onClose}>
            ×
          </button>
        </div>

        <p className="pet-modal-desc">
          При выборе питомца его спрайт загрузится на холст как первый кадр, и вы сможете изменить его пиксели
          или нарисовать новые анимации.
        </p>

        {/* 1. Default Species */}
        <section className="pet-selector-section">
          <h3>Базовые питомцы AURA</h3>
          <div className="pet-selector-grid">
            {petSpecies.map((species) => {
              const grid = getSpeciesGrid(species)
              return (
                <button
                  key={species}
                  type="button"
                  className="pet-selector-item"
                  onClick={() => {
                    onSelectGrid(grid, speciesNames[species])
                    onClose()
                  }}
                >
                  <div className="pet-selector-thumb-box">
                    <svg
                      viewBox="0 0 32 36"
                      className="pet-selector-svg"
                      aria-hidden="true"
                      shapeRendering="crispEdges"
                    >
                      {gridToLayers(grid).map((layer) => (
                        <path key={layer.fill} d={layer.d} fill={layer.fill} />
                      ))}
                    </svg>
                  </div>
                  <span className="pet-selector-name">{speciesNames[species]}</span>
                </button>
              )
            })}
          </div>
        </section>

        {/* 2. Custom Catalog Pets (if any) */}
        {customPets.length > 0 && (
          <section className="pet-selector-section">
            <h3>Питомцы из каталога магазина</h3>
            <div className="pet-selector-grid">
              {customPets.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="pet-selector-item"
                  onClick={() => {
                    // If pet has species in definition, load that grid as base
                    const sp = (item.definition.species ?? 'puppy') as PetSpecies
                    const grid = getSpeciesGrid(petSpecies.includes(sp) ? sp : 'puppy')
                    onSelectGrid(grid, item.name)
                    onClose()
                  }}
                >
                  <span className="pet-selector-badge">{item.price} А</span>
                  <span className="pet-selector-name">{item.name}</span>
                  <small className="pet-selector-sub">{item.id}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        <div className="pet-modal-footer">
          <Button onClick={onClose}>Отмена</Button>
        </div>
      </GlassPanel>
    </div>
  )
}

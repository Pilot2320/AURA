import { getSpeciesGrid, petSpecies } from '@/entities/shop'
import { ShopDialog } from '@/features/shop'
import type { PetProject } from '@/shared/lib/petProject'
import { PRESET_PETS } from '../model/presets'
import type { Grid } from '../model/types'
import { GridPreview } from './GridPreview'

const names = {
  kitten: 'Котёнок',
  puppy: 'Щенок',
  hamster: 'Хомяк',
  fox: 'Лисёнок',
  piglet: 'Поросёнок',
  bunny: 'Зайчонок',
  hippo: 'Бегемотик',
  dragon: 'Дракончик',
}

export function PetSelectorDialog({
  onClose,
  onSelectGrid,
  onSelectProject,
}: {
  onClose: () => void
  onSelectGrid: (grid: Grid, name: string) => void
  onSelectProject?: (project: PetProject) => void
}) {
  return (
    <ShopDialog title="Взять за основу" onClose={onClose}>
      <p className="shop-note">
        Будет создана новая копия персонажа. Текущие кадры заменятся; сначала скачай проект, если хочешь их
        сохранить.
      </p>

      {PRESET_PETS.length > 0 && onSelectProject && (
        <section className="pet-presets-section">
          <h3 className="pet-selector-section-title">Готовые персонажи с анимацией</h3>
          <div className="pet-preset-grid">
            {PRESET_PETS.map((preset) => (
              <button
                type="button"
                key={preset.id}
                className="pet-preset-card surface-soft"
                onClick={() => {
                  onSelectProject(preset.project)
                  onClose()
                }}
              >
                <div className="pet-preset-preview">
                  <GridPreview grid={preset.project.animations.idle[0]?.grid ?? []} />
                </div>
                <div className="pet-preset-info">
                  <div className="pet-preset-title-row">
                    <span className="pet-preset-name">{preset.name}</span>
                    <span className="pet-preset-badge">4 анимации</span>
                  </div>
                  <p className="pet-preset-desc">{preset.description}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="pet-species-section">
        <h3 className="pet-selector-section-title">Базовые заготовки (1 кадр)</h3>
        <div className="pet-base-grid">
          {petSpecies.map((s) => (
            <button
              type="button"
              key={s}
              className="pet-base-choice surface-soft"
              onClick={() => {
                onSelectGrid(getSpeciesGrid(s), names[s])
                onClose()
              }}
            >
              <GridPreview grid={getSpeciesGrid(s)} />
              <span>{names[s]}</span>
            </button>
          ))}
        </div>
      </section>
    </ShopDialog>
  )
}

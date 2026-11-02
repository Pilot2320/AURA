import { getSpeciesGrid, petSpecies } from '@/entities/shop'
import { ShopDialog } from '@/features/shop'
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
}: {
  onClose: () => void
  onSelectGrid: (grid: Grid, name: string) => void
}) {
  return (
    <ShopDialog title="Взять за основу" onClose={onClose}>
      <p className="shop-note">
        Будет создана новая копия базового рисунка. Текущие кадры заменятся; сначала скачай проект, если
        хочешь их сохранить.
      </p>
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
    </ShopDialog>
  )
}

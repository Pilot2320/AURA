import type { ShopCategory } from '@aura/contracts'
import { activeShopCategories, categoryNames } from '@/entities/shop'
import { Icon, type IconName } from '@/shared/ui'
import './ShopCategories.css'

const icons: Partial<Record<ShopCategory, IconName>> = {
  pet: 'heart',
  theme: 'palette',
  avatar: 'user',
  avatar_frame: 'crown',
}

export function ShopCategories({
  value,
  onChange,
}: {
  value: ShopCategory | 'all'
  onChange: (category: ShopCategory | 'all') => void
}) {
  return (
    <fieldset className="shop-categories">
      <legend className="sr-only">Категории предметов</legend>
      <button type="button" aria-pressed={value === 'all'} onClick={() => onChange('all')}>
        <Icon name="grid" size={17} />
        Все предметы
      </button>
      {activeShopCategories.map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={value === category}
          onClick={() => onChange(category)}
        >
          <Icon name={icons[category] ?? 'gem'} size={17} />
          {categoryNames[category]}
        </button>
      ))}
    </fieldset>
  )
}

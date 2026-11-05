import { Link } from '@tanstack/react-router'
import { Icon } from '@/shared/ui'
import './ShopNavigation.css'

type Section = 'catalog' | 'cases' | 'inventory' | 'appearance' | 'pets'

export function ShopNavigation({ active, manageShop = false }: { active: Section; manageShop?: boolean }) {
  const gallery = active === 'appearance' || active === 'pets'
  return (
    <div className="shop-navigation">
      <nav className="shop-navigation__main" aria-label="Магазин и инвентарь">
        <Link to="/shop" search={{ tab: 'catalog' }} aria-current={active === 'catalog' ? 'page' : undefined}>
          Каталог
        </Link>
        <Link to="/shop" search={{ tab: 'cases' }} aria-current={active === 'cases' ? 'page' : undefined}>
          Кейсы
        </Link>
        <Link
          to="/shop"
          search={{ tab: 'inventory' }}
          aria-current={active === 'inventory' ? 'page' : undefined}
        >
          Мои предметы
        </Link>
      </nav>
      <details className="shop-navigation__galleries" open={gallery || undefined}>
        <summary>
          <Icon name="grid" size={16} />
          <span>Галереи и примерка</span>
          <Icon name="chevronDown" size={16} />
        </summary>
        <p>
          Рассмотри рисунки и движения. Купить доступный образ или надеть свой можно прямо в окне просмотра.
        </p>
        <nav aria-label="Галереи предпросмотра">
          <Link to="/shop/appearance" aria-current={active === 'appearance' ? 'page' : undefined}>
            Темы, рамки и аватары
          </Link>
          <Link to="/shop/collection" aria-current={active === 'pets' ? 'page' : undefined}>
            Питомцы и коллекции
          </Link>
          {manageShop && <Link to="/shop/pets/editor">Мастерская питомцев</Link>}
        </nav>
      </details>
    </div>
  )
}

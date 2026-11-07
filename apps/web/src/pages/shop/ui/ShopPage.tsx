import {
  type EquippedItem,
  type InventoryItem,
  type ShopCase,
  type ShopCategory,
  type ShopItem,
  type ShopRarity,
  shopCategories,
  shopRarities,
} from '@aura/contracts'
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useRef, useState } from 'react'
import { economyQueries, useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import {
  CaseArt,
  categoryNames,
  collectionByItem,
  collectionOptions,
  ItemArt,
  itemCollection,
  knownRenderer,
  rarityNames,
  rarityOdds,
  shopQueries,
  useShopReveal,
} from '@/entities/shop'
import { userQueries } from '@/entities/user'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { PetPlayground } from '@/features/pet'
import {
  equipmentSelectionCurrent,
  MyLook,
  PackPreview,
  ShopCategories,
  ShopDialog,
  ShopNavigation,
  sameOffer,
} from '@/features/shop'
import { useSettingsNav } from '@/shared/lib/settings'
import { Button, GlassPanel, Icon, Segmented, Select, Switch } from '@/shared/ui'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import './ShopPage.css'

type Confirmation =
  | { kind: 'purchase'; item: ShopItem }
  | { kind: 'case'; item: ShopCase }
  | { kind: 'equip'; item: EquippedItem; remove: boolean }
function ItemNote({ item }: { item: Pick<ShopItem, 'category' | 'definition'> }) {
  if (item.category === 'pet' && knownRenderer(item)?.species)
    return (
      <p className="shop-note">
        После надевания питомец появится поверх интерфейса. Его можно перетащить, а показ отключить
        переключателем в «Моих предметах».
      </p>
    )
  if (!knownRenderer(item))
    return (
      <p className="shop-note">
        Предпросмотр этого предмета пока недоступен. Название и владение сохранятся в коллекции.
      </p>
    )
  if (item.category === 'sound_pack')
    return (
      <p className="shop-note">
        Меняет сигналы сообщений и упоминаний после надевания. Звук отключается в настройках уведомлений.
      </p>
    )
  if (item.category === 'animation_pack')
    return (
      <p className="shop-note">
        Меняет отклик кнопок и появление награды кейса. Режим уменьшения движения отключает эффекты.
      </p>
    )
  if (item.category === 'theme')
    return (
      <p className="shop-note">Меняет цвет акцентов интерфейса. После снятия вернётся базовая тема AURA.</p>
    )
  return null
}
function Rarity({ rarity }: { rarity: ShopRarity }) {
  return (
    <span className="shop-rarity" data-rarity={rarity}>
      {rarityNames[rarity]}
    </span>
  )
}
function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="shop-empty" role="alert">
      <Icon name="gem" size={30} />
      <p>{message}</p>
      <Button onClick={retry}>Повторить загрузку</Button>
    </div>
  )
}

export function ShopPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  // The page is keyed by account: a confirmation can never carry over to another user.
  return <ShopContent key={uid} uid={uid} />
}
function ShopContent({ uid }: { uid: string }) {
  const filters = useSearch({ from: '/_app/shop' })
  const {
    tab,
    q: search,
    category,
    rarity,
    collection: collectionFilter,
    sort,
    filter: inventoryFilter,
  } = filters
  const navigate = useNavigate()
  const settings = useSettingsNav()
  const queryClient = useQueryClient()
  const catalog = useQuery(shopQueries.catalog())
  const wallet = useQuery(economyQueries.wallet(uid))
  const inventory = useInfiniteQuery(shopQueries.inventory(uid))
  const cap = useQuery(shopQueries.capabilities(uid))
  const operation = useEconomyOperation()
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const inventoryHeading = useRef<HTMLHeadingElement>(null)
  const changeFilters = (patch: Partial<typeof filters>) => {
    void navigate({ to: '/shop', search: { ...filters, ...patch }, replace: true })
  }
  const chooseSlot = (category: ShopCategory | 'all') => {
    changeFilters({ category, q: '', rarity: 'all', collection: 'all', filter: 'all' })
    requestAnimationFrame(() => {
      inventoryHeading.current?.scrollIntoView({ block: 'start' })
      inventoryHeading.current?.focus({ preventScroll: true })
    })
  }
  const filtered =
    !!search ||
    category !== 'all' ||
    rarity !== 'all' ||
    collectionFilter !== 'all' ||
    (tab === 'inventory' && inventoryFilter !== 'all')
  const resetFilters = () =>
    changeFilters({
      q: '',
      category: 'all',
      rarity: 'all',
      collection: 'all',
      filter: 'all',
      sort: 'default',
    })
  const purchase = useShopReveal((s) => s.purchase)
  const dismissPurchase = useShopReveal((s) => s.dismissPurchase)
  const locked = !!pending || operation.isPending || !!storageError
  const owned = inventory.data?.pages[0]
  const items = catalog.data?.items ?? []
  const allInventory = [
    ...new Map(
      inventory.data?.pages.flatMap((page) => page.items).map((item) => [item.inventoryId, item]),
    ).values(),
  ]
  const collection = collectionByItem(allInventory, owned?.equipped ?? [])
  const partialInventory = !!inventory.hasNextPage
  const quantity = (count: number) => `${count}${partialInventory ? '+' : ''} шт.`
  const bought = purchase?.accountId === uid ? purchase : null
  const boughtIsWorn = owned?.equipped.some((item) => item.inventoryId === bought?.inventoryId)
  const replaced =
    confirm?.kind === 'equip'
      ? owned?.equipped.find((item) => item.category === confirm.item.category)
      : undefined
  const matches = (item: Pick<ShopItem, 'name' | 'category' | 'rarity' | 'definition'>) =>
    (category === 'all' || item.category === category) &&
    (rarity === 'all' || item.rarity === rarity) &&
    (collectionFilter === 'all' || itemCollection(item).value === collectionFilter) &&
    item.name.toLocaleLowerCase('ru-RU').includes(search.trim().toLocaleLowerCase('ru-RU'))
  const visibleItems = items
    .filter((item) => item.enabled && matches(item))
    .sort((a, b) =>
      sort === 'price-up'
        ? a.price - b.price
        : sort === 'price-down'
          ? b.price - a.price
          : shopCategories.indexOf(a.category) - shopCategories.indexOf(b.category) ||
            shopRarities.indexOf(a.rarity) - shopRarities.indexOf(b.rarity),
    )
  const visibleInventory = allInventory.filter(
    (item) =>
      matches(item) &&
      (inventoryFilter === 'all' ||
        (inventoryFilter === 'worn'
          ? owned?.equipped.some((e) => e.inventoryId === item.inventoryId)
          : (collection.get(item.itemId)?.count ?? 0) > 1)),
  )
  const changeTab = (value: 'catalog' | 'cases' | 'inventory') => {
    void navigate({ to: '/shop', search: { tab: value } })
  }
  const payment = confirm && confirm.kind !== 'equip' ? confirm.item : null
  const currentOffer =
    confirm?.kind === 'case'
      ? catalog.data?.cases.find((item) => item.id === confirm.item.id)
      : items.find((item) => item.id === payment?.id)
  const offerChanged = !!payment && !sameOffer(currentOffer, payment)
  const insufficient = !!payment && wallet.data !== undefined && wallet.data.balance < payment.price
  const unverified = !!payment && wallet.data !== undefined && !wallet.data.verified
  const paymentBlocked =
    !!payment &&
    (!wallet.data ||
      wallet.isError ||
      wallet.isFetching ||
      catalog.isError ||
      catalog.isFetching ||
      offerChanged ||
      insufficient ||
      unverified)
  const equipmentChanged =
    confirm?.kind === 'equip' && !equipmentSelectionCurrent(confirm.item, replaced, confirm.remove)
  const equipmentBlocked =
    confirm?.kind === 'equip' &&
    (inventory.isPending || inventory.isError || inventory.isFetching || equipmentChanged)
  const confirmAction = () => {
    if (!confirm || locked || paymentBlocked || equipmentBlocked) return
    if (confirm.kind === 'purchase')
      operation.start(
        uid,
        { kind: 'purchase', itemId: confirm.item.id, revision: confirm.item.revision },
        `Покупка «${confirm.item.name}» · ${confirm.item.price} Ауронов`,
      )
    else if (confirm.kind === 'case')
      operation.start(
        uid,
        { kind: 'case', caseId: confirm.item.id, revision: confirm.item.revision },
        `Кейс «${confirm.item.name}» · ${confirm.item.price} Ауронов`,
      )
    else
      operation.start(
        uid,
        {
          kind: 'equip',
          category: confirm.item.category,
          inventoryId: confirm.remove ? null : confirm.item.inventoryId,
        },
        `${confirm.remove ? 'Снять' : 'Надеть'} «${confirm.item.name}»`,
      )
    setConfirm(null)
  }
  const filterControls = (
    <div className="shop-filter-tools">
      <ShopCategories value={category} onChange={(category) => changeFilters({ category })} />
      {tab !== 'cases' && (
        <div className="shop-filters">
          <label className="shop-search">
            <Icon name="search" size={16} />
            <input
              type="search"
              aria-label="Найти предмет"
              placeholder={tab === 'inventory' ? 'Найти среди моих предметов…' : 'Найти в магазине…'}
              value={search}
              onChange={(e) => changeFilters({ q: e.target.value })}
            />
          </label>
          <Select
            aria-label="Редкость"
            value={rarity}
            onChange={(rarity) => changeFilters({ rarity })}
            options={[
              { value: 'all', label: 'Любая редкость' },
              ...shopRarities.map((value) => ({ value, label: rarityNames[value] })),
            ]}
          />
          <Select
            aria-label="Коллекция"
            value={collectionFilter}
            onChange={(collection) => changeFilters({ collection })}
            options={[
              { value: 'all', label: 'Все коллекции' },
              ...collectionOptions(tab === 'inventory' ? allInventory : items),
            ]}
          />
          {tab === 'catalog' && (
            <Select
              aria-label="Сортировка"
              value={sort}
              onChange={(sort) => changeFilters({ sort })}
              options={[
                { value: 'default', label: 'По категориям' },
                { value: 'price-up', label: 'Сначала дешевле' },
                { value: 'price-down', label: 'Сначала дороже' },
              ]}
            />
          )}
        </div>
      )}
      {tab !== 'cases' && filtered && (
        <Button size="sm" variant="ghost" icon="close" onClick={resetFilters}>
          Сбросить фильтры
        </Button>
      )}
    </div>
  )

  return (
    <div className="shop-shell">
      <ServerRail activeGuildId="shop" />
      <GlassPanel as="header" className="topbar shop__bar">
        <Link to="/home" className="shop__back" aria-label="На главную">
          <Icon name="back" size={18} />
        </Link>
        <div className="shop__bar-title">Магазин и инвентарь</div>
        <TopBarActions />
      </GlassPanel>
      <GlassPanel variant="dense" className="shop-panel">
        <main className="shop-main">
          <div className="shop-hero">
            <div>
              <span className="shop-eyebrow">AURA</span>
              <h1>{tab === 'catalog' ? 'Магазин' : tab === 'cases' ? 'Кейсы' : 'Мои предметы'}</h1>
              <p>
                {tab === 'catalog'
                  ? 'Питомцы, темы, рамки и аватары за Ауроны.'
                  : tab === 'cases'
                    ? 'Состав, шансы и открытие кейсов.'
                    : 'Купленные предметы, выбор оформления и показ питомца.'}
              </p>
            </div>
            <button
              type="button"
              className="shop-wallet surface-soft"
              onClick={() => settings.openUser('wallet')}
            >
              <Icon name="gem" size={22} />
              <span>
                <b>
                  {wallet.data
                    ? wallet.data.balance.toLocaleString('ru-RU')
                    : wallet.isError
                      ? 'Недоступно'
                      : '…'}
                </b>
                <small>Ауроны · кошелёк</small>
              </span>
              <Icon name="chevronDown" size={16} />
            </button>
          </div>
          {wallet.isError && (
            <p className="shop-note" role="alert">
              Не удалось загрузить баланс.{' '}
              <button type="button" className="shop-text-button" onClick={() => void wallet.refetch()}>
                Обновить кошелёк
              </button>
            </p>
          )}
          <ShopNavigation active={tab} manageShop={cap.data?.manageShop} />
          {storageError && (
            <p role="alert" className="shop-note">
              {storageError}
            </p>
          )}
          <OperationStatus uid={uid} operation={operation} />
          {bought && (
            <section className="shop-purchase surface-soft" aria-label="Последняя покупка">
              <ItemArt item={bought.item} compact />
              <div className="shop-purchase__copy" role="status">
                <span className="shop-eyebrow">УЖЕ В КОЛЛЕКЦИИ</span>
                <h2>{bought.item.name}</h2>
                <p>{boughtIsWorn ? 'Предмет надет.' : 'Предмет добавлен в инвентарь. Можно надеть.'}</p>
              </div>
              <div className="shop-purchase__actions">
                <Button
                  variant="primary"
                  aria-label={boughtIsWorn ? 'Надето' : 'Надеть покупку'}
                  disabled={locked || boughtIsWorn || inventory.isFetching}
                  onClick={() =>
                    setConfirm({
                      kind: 'equip',
                      remove: false,
                      item: { ...bought.item, itemId: bought.item.id, inventoryId: bought.inventoryId },
                    })
                  }
                >
                  {boughtIsWorn ? 'Надето' : 'Надеть'}
                </Button>
                <Button variant="ghost" icon="close" onClick={dismissPurchase} aria-label="Скрыть покупку" />
              </div>
            </section>
          )}
          {tab === 'catalog' && filterControls}
          {tab === 'catalog' && (
            <>
              <div className="shop-section-head">
                <h2>Предметы в продаже</h2>
                <span>{visibleItems.length} предметов</span>
              </div>
              {inventory.isPending ? (
                <p className="shop-note" role="status">
                  Загрузка коллекции…
                </p>
              ) : inventory.isError ? (
                <p className="shop-note" role="alert">
                  Не удалось обновить владение предметами.{' '}
                  <button className="shop-text-button" type="button" onClick={() => void inventory.refetch()}>
                    Проверить коллекцию
                  </button>
                </p>
              ) : partialInventory ? (
                <p className="shop-note">
                  Отметки — по загруженной части коллекции. «+» означает, что экземпляров может быть больше.
                </p>
              ) : null}
              {catalog.isPending ? (
                <p role="status" className="shop-empty">
                  Загружаем коллекцию…
                </p>
              ) : catalog.isError ? (
                <LoadError message={catalog.error.message} retry={() => void catalog.refetch()} />
              ) : (
                <>
                  <div className="shop-grid">
                    {visibleItems.map((item) => {
                      const ownership = collection.get(item.id)
                      return (
                        <article className="shop-card" key={item.id} data-item-id={item.id}>
                          <ItemArt item={item} />
                          <div className="shop-card__body">
                            {ownership && (
                              <span className="shop-ownership" data-worn={ownership.worn}>
                                {ownership.worn ? 'Надето' : 'В коллекции'} · {quantity(ownership.count)}
                              </span>
                            )}
                            <Rarity rarity={item.rarity} />
                            <h3>{item.name}</h3>
                            <small>{categoryNames[item.category]}</small>
                            <div className="shop-card__foot">
                              <span className="shop-price">
                                <Icon name="gem" size={14} />
                                {item.price.toLocaleString('ru-RU')}
                              </span>
                              <Button
                                size="sm"
                                onClick={() => setConfirm({ kind: 'purchase', item })}
                                disabled={
                                  locked ||
                                  catalog.isFetching ||
                                  !!ownership ||
                                  inventory.isPending ||
                                  inventory.isError
                                }
                              >
                                {ownership ? 'В коллекции' : 'Купить'}
                              </Button>
                            </div>
                            {ownership && !ownership.worn && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="shop-card__equip"
                                disabled={locked || inventory.isFetching || inventory.isError}
                                onClick={() =>
                                  setConfirm({ kind: 'equip', item: ownership.available, remove: false })
                                }
                              >
                                Надеть из коллекции
                              </Button>
                            )}
                          </div>
                        </article>
                      )
                    })}
                  </div>
                  {!visibleItems.length && (
                    <div className="shop-empty">
                      <p>По этим фильтрам ничего не нашлось.</p>
                      {filtered && <Button onClick={resetFilters}>Показать все предметы</Button>}
                    </div>
                  )}
                </>
              )}
            </>
          )}
          {tab === 'cases' && (
            <>
              <div className="shop-section-head">
                <h2>Доступные кейсы</h2>
              </div>
              <p className="shop-note">
                Каждое открытие — один случайный предмет. Если он уже есть в инвентаре, вернётся половина
                стоимости кейса. Второй экземпляр не добавляется.
              </p>
              {catalog.isPending ? (
                <p role="status" className="shop-empty">
                  Загружаем кейсы…
                </p>
              ) : catalog.isError ? (
                <LoadError message={catalog.error.message} retry={() => void catalog.refetch()} />
              ) : (
                <div className="shop-grid shop-grid--cases">
                  {catalog.data.cases
                    .filter((c) => c.enabled)
                    .map((c) => {
                      const odds = rarityOdds(c.odds, items)
                      return (
                        <article className="shop-card shop-case" key={c.id}>
                          <CaseArt id={c.id} name={c.name} />
                          <div className="shop-card__body">
                            <span className="shop-eyebrow">AURA DROP</span>
                            <h3>{c.name}</h3>
                            {odds ? (
                              <div className="shop-odds-summary">
                                {odds
                                  .filter((o) => o.weight > 0)
                                  .map((o) => (
                                    <div key={o.rarity}>
                                      <Rarity rarity={o.rarity} />
                                    </div>
                                  ))}
                              </div>
                            ) : (
                              <p className="shop-note">Состав пока недоступен.</p>
                            )}
                            <div className="shop-card__foot">
                              <span className="shop-price">
                                <Icon name="gem" size={14} />
                                {c.price.toLocaleString('ru-RU')}
                              </span>
                              <Button
                                size="sm"
                                disabled={locked || !odds || catalog.isFetching}
                                onClick={() => setConfirm({ kind: 'case', item: c })}
                              >
                                Открыть кейс
                              </Button>
                            </div>
                          </div>
                        </article>
                      )
                    })}
                </div>
              )}
            </>
          )}
          {tab === 'inventory' && (
            <>
              <div className="shop-section-head">
                <h2>Мой образ</h2>
                <Button
                  size="sm"
                  variant="ghost"
                  gem={false}
                  onClick={() => {
                    void inventory.refetch()
                    void queryClient.invalidateQueries({ queryKey: userQueries.me().queryKey })
                    void queryClient.invalidateQueries({
                      queryKey: shopQueries.appearance(uid, uid).queryKey,
                    })
                  }}
                  disabled={inventory.isFetching}
                >
                  Обновить
                </Button>
              </div>
              {inventory.isPending ? (
                <p role="status" className="shop-empty">
                  Загружаем инвентарь…
                </p>
              ) : inventory.isError ? (
                <LoadError message={inventory.error.message} retry={() => void inventory.refetch()} />
              ) : (
                <>
                  <MyLook
                    uid={uid}
                    equipped={owned?.equipped ?? []}
                    disabled={locked || inventory.isFetching}
                    petsEnabled={owned?.preferences.petsEnabled ?? true}
                    onRemove={(item) => setConfirm({ kind: 'equip', item, remove: true })}
                    onChoose={chooseSlot}
                    onEditProfile={() => settings.openUser('profile')}
                    onBrowse={() => chooseSlot('all')}
                  />
                  <div className="shop-preference surface-soft">
                    <div>
                      <b>Показывать питомцев</b>
                      <p>
                        Показ в интерфейсе сохраняется в аккаунте. Питомец остаётся надетым в профиле. Во
                        время ввода и поверх диалогов спутник скрывается.
                      </p>
                    </div>
                    <Switch
                      label="Показывать питомцев"
                      checked={owned?.preferences.petsEnabled ?? true}
                      disabled={locked}
                      onChange={(petsEnabled) =>
                        operation.start(
                          uid,
                          { kind: 'preferences', petsEnabled },
                          petsEnabled ? 'Показывать питомцев' : 'Скрыть питомцев',
                        )
                      }
                    />
                  </div>
                  <div className="shop-section-head">
                    <h2 ref={inventoryHeading} tabIndex={-1}>
                      Мой инвентарь
                    </h2>
                    <span>Загружено {allInventory.length}</span>
                  </div>
                  {filterControls}
                  <div className="shop-inventory-filters">
                    <Segmented
                      label="Показать предметы"
                      value={inventoryFilter}
                      onChange={(filter) => changeFilters({ filter })}
                      options={[
                        { value: 'all', label: 'Все' },
                        { value: 'worn', label: 'Надето' },
                        { value: 'duplicates', label: 'Повторы' },
                      ]}
                    />
                    <p className="shop-note">
                      {partialInventory
                        ? 'Загружена часть коллекции. Остальные предметы доступны по кнопке «Загрузить ещё». «+» означает неполное количество.'
                        : 'Повторы хранятся отдельно. Надеть можно один экземпляр из каждой категории.'}
                    </p>
                  </div>
                  <div className="shop-grid">
                    {visibleInventory.map((item: InventoryItem) => {
                      const equipped = owned?.equipped.some((e) => e.inventoryId === item.inventoryId)
                      return (
                        <article
                          className="shop-card"
                          data-worn={equipped}
                          key={item.inventoryId}
                          data-inventory-id={item.inventoryId}
                        >
                          <ItemArt item={item} />
                          <div className="shop-card__body">
                            <Rarity rarity={item.rarity} />
                            <h3>{item.name}</h3>
                            <span className="shop-copy-count">
                              Всего {quantity(collection.get(item.itemId)?.count ?? 1)}
                            </span>
                            <small>
                              {new Date(item.acquiredAt).toLocaleDateString('ru-RU')} ·{' '}
                              {categoryNames[item.category]}
                            </small>
                            <div className="shop-card__foot">
                              <span className="shop-owned">{equipped ? 'Надето' : 'В коллекции'}</span>
                              <Button
                                size="sm"
                                variant={equipped ? 'ghost' : 'secondary'}
                                disabled={locked}
                                onClick={() => setConfirm({ kind: 'equip', item, remove: !!equipped })}
                              >
                                {equipped ? 'Снять' : 'Надеть'}
                              </Button>
                            </div>
                          </div>
                        </article>
                      )
                    })}
                  </div>
                  {!visibleInventory.length && (
                    <div className="shop-empty">
                      <Icon name="gem" size={30} />
                      <p>
                        {partialInventory
                          ? 'Среди загруженных предметов совпадений нет. Доступна следующая часть инвентаря.'
                          : allInventory.length
                            ? 'По этим фильтрам ничего не нашлось.'
                            : 'Инвентарь пуст. Предметы доступны в каталоге и кейсах.'}
                      </p>
                      {filtered ? (
                        <Button onClick={resetFilters}>Сбросить фильтры</Button>
                      ) : (
                        <Button onClick={() => changeTab('catalog')}>Открыть магазин</Button>
                      )}
                      {category !== 'all' && !partialInventory && (
                        <Link
                          to="/shop"
                          search={{ tab: 'catalog', category }}
                          className="btn btn--secondary btn--md"
                        >
                          Посмотреть эту категорию в магазине
                        </Link>
                      )}
                    </div>
                  )}
                  {inventory.hasNextPage && (
                    <div className="shop-actions">
                      <Button
                        loading={inventory.isFetchingNextPage}
                        onClick={() => void inventory.fetchNextPage()}
                      >
                        Загрузить ещё
                      </Button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
          <footer className="shop-footer">
            <Icon name="gem" size={14} />
            <span>Ауроны можно заработать за активность. Все покупки и предметы привязаны к аккаунту.</span>
          </footer>
        </main>
      </GlassPanel>
      {confirm && (
        <ShopDialog
          title={
            confirm.kind === 'purchase'
              ? 'Купить предмет?'
              : confirm.kind === 'case'
                ? confirm.item.name
                : confirm.remove
                  ? 'Снять предмет?'
                  : 'Надеть предмет?'
          }
          onClose={() => setConfirm(null)}
        >
          {confirm.kind === 'case' ? (
            <>
              <CaseArt id={confirm.item.id} name={confirm.item.name} />
              <p>
                Один случайный предмет сразу попадёт в инвентарь. За повторку возвращается половина стоимости
                кейса. Закрытие окна не отменяет открытие.
              </p>
              <h3>Редкости наград</h3>
              <div className="shop-odds-summary">
                {rarityOdds(confirm.item.odds, items)
                  ?.filter((o) => o.weight > 0)
                  .map((o) => (
                    <Rarity key={o.rarity} rarity={o.rarity} />
                  ))}
              </div>
            </>
          ) : (
            <>
              {confirm.item.category === 'pet' && knownRenderer(confirm.item)?.species ? (
                <PetPlayground item={confirm.item} />
              ) : confirm.item.category === 'sound_pack' || confirm.item.category === 'animation_pack' ? (
                <PackPreview item={confirm.item} />
              ) : (
                <ItemArt item={confirm.item} />
              )}
              <h3>{confirm.item.name}</h3>
              <Rarity rarity={confirm.item.rarity} />
              <ItemNote item={confirm.item} />
              {confirm.kind === 'purchase' && (
                <p>Предмет добавится в инвентарь. Повторная покупка уже имеющегося предмета недоступна.</p>
              )}
              {confirm.kind === 'equip' && (
                <p>
                  {confirm.remove
                    ? 'Предмет останется в инвентаре.'
                    : replaced
                      ? `Заменит «${replaced.name}». Прежний предмет останется в коллекции.`
                      : `Займёт свободное место в категории «${categoryNames[confirm.item.category]}».`}
                </p>
              )}
            </>
          )}
          {confirm.kind !== 'equip' && (
            <>
              <dl className="shop-confirm-price">
                <div>
                  <dt>Стоимость</dt>
                  <dd>{confirm.item.price.toLocaleString('ru-RU')} Ауронов</dd>
                </div>
                <div>
                  <dt>Баланс</dt>
                  <dd>
                    {wallet.data && !wallet.isError
                      ? `${wallet.data.balance.toLocaleString('ru-RU')} Ауронов`
                      : '—'}
                  </dd>
                </div>
                {wallet.data && !wallet.isError && (
                  <div data-shortfall={insufficient || undefined}>
                    <dt>{insufficient ? 'Не хватает' : 'После списания'}</dt>
                    <dd>
                      {Math.abs(wallet.data.balance - confirm.item.price).toLocaleString('ru-RU')} Ауронов
                    </dd>
                  </div>
                )}
              </dl>
              {wallet.isFetching && (
                <p className="shop-note" role="status">
                  Обновление баланса…
                </p>
              )}
              {catalog.isFetching && !wallet.isFetching && (
                <p className="shop-note" role="status">
                  Проверка цены и наличия…
                </p>
              )}
              {wallet.isError && (
                <div role="alert">
                  <p className="shop-note">Не удалось загрузить баланс.</p>
                  <Button size="sm" onClick={() => void wallet.refetch()}>
                    Обновить баланс
                  </Button>
                </div>
              )}
              {catalog.isError ? (
                <div role="alert">
                  <p className="shop-note">Не удалось проверить цену и наличие.</p>
                  <Button size="sm" loading={catalog.isFetching} onClick={() => void catalog.refetch()}>
                    Обновить каталог
                  </Button>
                </div>
              ) : offerChanged ? (
                <p role="alert" className="shop-note">
                  Предложение изменилось. Для продолжения нужно закрыть окно и заново выбрать предмет или
                  кейс.
                </p>
              ) : null}
              {unverified && (
                <div role="alert">
                  <p className="shop-note">Для покупки требуется подтверждение почты.</p>
                  <Button
                    size="sm"
                    onClick={() => {
                      setConfirm(null)
                      settings.openUser('account')
                    }}
                  >
                    Открыть настройки аккаунта
                  </Button>
                </div>
              )}
            </>
          )}
          {confirm.kind === 'case' && (
            <p className="shop-note">
              Если выпадет уже имеющийся предмет, сервер вернёт половину цены кейса. Новая копия не
              добавляется.
            </p>
          )}
          {insufficient && (
            <div role="alert">
              <p className="shop-note">Недостаточно Ауронов.</p>
              <Button
                size="sm"
                onClick={() => {
                  setConfirm(null)
                  settings.openUser('wallet')
                }}
              >
                Кошелёк и задания
              </Button>
            </div>
          )}
          {confirm.kind === 'equip' && inventory.isError ? (
            <div role="alert">
              <p className="shop-note">Не удалось проверить надетые предметы.</p>
              <Button size="sm" loading={inventory.isFetching} onClick={() => void inventory.refetch()}>
                Обновить инвентарь
              </Button>
            </div>
          ) : (
            equipmentChanged && (
              <p className="shop-note" role="alert">
                Образ изменился. Нужно заново выбрать действие.
              </p>
            )
          )}
          <div className="shop-actions">
            <Button
              variant="primary"
              disabled={locked || paymentBlocked || equipmentBlocked}
              onClick={confirmAction}
            >
              {confirm.kind === 'purchase'
                ? 'Подтвердить покупку'
                : confirm.kind === 'case'
                  ? 'Открыть кейс'
                  : confirm.remove
                    ? 'Подтвердить снятие'
                    : 'Подтвердить выбор'}
            </Button>
            <Button variant="ghost" onClick={() => setConfirm(null)}>
              Отмена
            </Button>
          </div>
        </ShopDialog>
      )}
    </div>
  )
}

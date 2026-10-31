import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import {
  type CollectionSkin,
  collectionDefinition,
  collectionFromDefinition,
  collectionItemId,
  collectionPacks,
  collectionSkin,
  collectionSkins,
  collectionUrl,
  rarityNames,
  shopQueries,
} from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { PetPlayground } from '@/features/pet'
import { ShopDialog } from '@/features/shop'
import { Button, Field, GlassPanel, Icon, Select } from '@/shared/ui'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import '@/pages/shop/ui/ShopPage.css'
import './PetCollectionPage.css'

const authorName = (id: string) => (id === 'lease' ? 'Design by Lease' : 'Agugis')
export function PetCollectionPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  return <CollectionContent key={uid} uid={uid} />
}
function CollectionContent({ uid }: { uid: string }) {
  const catalog = useQuery(shopQueries.catalog()),
    cap = useQuery(shopQueries.capabilities(uid))
  const admin = useQuery({ ...shopQueries.admin(uid), enabled: !!cap.data?.manageShop })
  const [pack, setPack] = useState('packs'),
    [search, setSearch] = useState(''),
    [rarity, setRarity] = useState('all'),
    [page, setPage] = useState(0)
  const [selected, setSelected] = useState<CollectionSkin | null>(null)
  const [publish, setPublish] = useState(false),
    [name, setName] = useState(''),
    [price, setPrice] = useState('')
  const operation = useEconomyOperation(),
    pending = usePendingIntent(uid),
    storageError = useIntentStorageError()
  const locked = operation.isPending || !!pending || !!storageError
  const matches = collectionSkins.filter(
    (s) =>
      (pack === 'all' || pack === 'packs' || s.packId === pack) &&
      (rarity === 'all' || s.rarity === rarity) &&
      s.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')),
  )
  const visible = matches.slice(page * 32, (page + 1) * 32)
  const published =
    selected &&
    (cap.data?.manageShop ? admin.data?.items : catalog.data?.items)?.find(
      (i) => collectionFromDefinition(i.definition)?.id === selected.id,
    )
  const changePack = (value: string) => {
    setPack(value)
    setPage(0)
    setSearch('')
    setRarity('all')
  }
  const save = () => {
    if (
      !selected ||
      !cap.data?.manageShop ||
      locked ||
      !Number.isSafeInteger(Number(price)) ||
      Number(price) < 1 ||
      Number(price) > 1_000_000 ||
      !name.trim() ||
      name.trim().length > 100
    )
      return
    operation.start(
      uid,
      {
        kind: 'admin-item',
        id: collectionItemId(selected),
        input: {
          expectedRevision: 0,
          name: name.trim(),
          price: Number(price),
          rarity: selected.rarity,
          category: 'pet',
          enabled: true,
          definition: collectionDefinition(selected),
        },
      },
      `Опубликовать «${name.trim()}» · ${Number(price)} Ауронов`,
    )
    setPublish(false)
  }
  return (
    <div className="shop-shell">
      <ServerRail activeGuildId="shop" />
      <GlassPanel as="header" className="topbar shop__bar">
        <Link to="/shop" className="shop__back" aria-label="В магазин">
          <Icon name="back" size={18} />
        </Link>
        <div className="shop__bar-title">Персонажи AURA</div>
        <TopBarActions />
      </GlassPanel>
      <GlassPanel className="shop-panel">
        <main className="shop-main">
          <div className="shop-hero">
            <div>
              <span className="shop-eyebrow">LEASE × AGUGIS</span>
              <h1>
                Твой новый спутник<span>.</span>
              </h1>
              <p>20 коллекций · 640 образов. Рассмотри рисунки, движения и характер каждого.</p>
            </div>
            {cap.data?.manageShop && (
              <Link className="btn btn--secondary btn--md" to="/shop/pets/editor">
                Мастерская
              </Link>
            )}
          </div>
          <OperationStatus uid={uid} operation={operation} />
          {storageError && (
            <p role="alert" className="shop-note">
              {storageError}
            </p>
          )}
          <p className="shop-note">
            Предпросмотр доступен всем игрокам. Купить и надеть можно предметы, опубликованные в магазине.
            Выбор здесь не меняет твою экипировку.
          </p>
          <div className="collection-filters">
            <Select
              aria-label="Пак персонажей"
              value={pack}
              onChange={changePack}
              options={[
                { value: 'packs', label: 'Обзор паков' },
                { value: 'all', label: 'Все персонажи' },
                ...collectionPacks.map((p) => ({ value: p.id, label: p.name })),
              ]}
            />
            {pack !== 'packs' && (
              <>
                <label className="shop-search">
                  <Icon name="search" size={16} />
                  <input
                    type="search"
                    placeholder="Найти персонажа…"
                    aria-label="Найти персонажа"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(0)
                    }}
                  />
                </label>
                <Select
                  aria-label="Редкость персонажа"
                  value={rarity}
                  onChange={(value) => {
                    setRarity(value)
                    setPage(0)
                  }}
                  options={[
                    { value: 'all', label: 'Любая редкость' },
                    ...Object.entries(rarityNames).map(([value, label]) => ({ value, label })),
                  ]}
                />
              </>
            )}
          </div>
          {pack === 'packs' ? (
            <div className="collection-packs">
              {collectionPacks.map((p) => (
                <button
                  type="button"
                  className="collection-pack surface-soft"
                  key={p.id}
                  onClick={() => changePack(p.id)}
                >
                  <div className="collection-pack__art">
                    {['kitten', 'fox', 'puppy'].map((species) => {
                      const skin = collectionSkin(`${p.id}/legendary/${species}`)
                      if (!skin) return null
                      return (
                        <img
                          key={species}
                          src={collectionUrl(skin, 'portrait.png')}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          width="256"
                          height="256"
                        />
                      )
                    })}
                  </div>
                  <strong>{p.name}</strong>
                  <span>32 персонажа · {authorName(p.authorId)}</span>
                  <span className="collection-pack__link">Рассмотреть коллекцию →</span>
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="shop-section-head">
                <h2>{collectionPacks.find((p) => p.id === pack)?.name ?? 'Все персонажи'}</h2>
                <span>{matches.length} образов</span>
              </div>
              <div className="collection-grid">
                {visible.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    data-collection-id={s.id}
                    className="collection-character surface-soft"
                    onClick={() => {
                      setSelected(s)
                      setPublish(false)
                    }}
                  >
                    <img
                      src={collectionUrl(s, 'portrait.png')}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      width="256"
                      height="256"
                    />
                    <span className="shop-rarity" data-rarity={s.rarity}>
                      {rarityNames[s.rarity]}
                    </span>
                    <strong>{s.name}</strong>
                    <small>{authorName(s.authorId)}</small>
                    <span className="collection-pack__link">Познакомиться →</span>
                  </button>
                ))}
              </div>
              {!matches.length && <p className="shop-empty">По этим фильтрам никого не нашлось.</p>}
              {matches.length > 32 && (
                <nav className="shop-actions" aria-label="Страницы персонажей">
                  <Button disabled={page === 0} onClick={() => setPage((v) => v - 1)}>
                    Назад
                  </Button>
                  <span className="collection-page-count">
                    {page + 1} / {Math.ceil(matches.length / 32)}
                  </span>
                  <Button disabled={(page + 1) * 32 >= matches.length} onClick={() => setPage((v) => v + 1)}>
                    Дальше
                  </Button>
                </nav>
              )}
            </>
          )}
          {catalog.isError && (
            <p className="shop-note" role="alert">
              Статус продажи сейчас недоступен.{' '}
              <button type="button" className="shop-text-button" onClick={() => void catalog.refetch()}>
                Повторить загрузку магазина
              </button>
            </p>
          )}
        </main>
      </GlassPanel>
      {selected && (
        <ShopDialog
          title={publish ? 'Опубликовать персонажа?' : selected.name}
          onClose={() => {
            setSelected(null)
            setPublish(false)
          }}
        >
          <PetPlayground
            item={{
              name: selected.name,
              category: 'pet',
              rarity: selected.rarity,
              definition: collectionDefinition(selected),
            }}
          />
          <p className="shop-note">
            {collectionPacks.find((p) => p.id === selected.packId)?.name} · {authorName(selected.authorId)} ·{' '}
            {rarityNames[selected.rarity]}
          </p>
          {publish ? (
            <>
              <Field
                label="Название в магазине"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
              />
              <Field
                label="Цена в Ауронах"
                value={price}
                inputMode="numeric"
                onChange={(e) => setPrice(e.target.value)}
              />
              <p className="shop-note">
                Персонаж станет доступен игрокам для покупки. Публикация сохраняет рисунок и его автора.
              </p>
              <div className="shop-actions">
                <Button
                  variant="primary"
                  disabled={
                    locked ||
                    !name.trim() ||
                    !/^\d+$/.test(price) ||
                    Number(price) < 1 ||
                    Number(price) > 1_000_000
                  }
                  onClick={save}
                >
                  Подтвердить публикацию
                </Button>
                <Button variant="ghost" onClick={() => setPublish(false)}>
                  Назад
                </Button>
              </div>
            </>
          ) : (
            <div className="shop-actions">
              {cap.data?.manageShop && admin.isError && (
                <p className="shop-note" role="alert">
                  Не удалось загрузить каталог для управления.{' '}
                  <button type="button" className="shop-text-button" onClick={() => void admin.refetch()}>
                    Повторить
                  </button>
                </p>
              )}
              {published?.enabled ? (
                <Link
                  to="/shop"
                  search={{ tab: 'catalog', q: published.name }}
                  className="btn btn--primary btn--md"
                  onClick={() => setSelected(null)}
                >
                  Открыть магазин
                </Link>
              ) : (
                <p className="shop-note">
                  {catalog.isPending
                    ? 'Проверяем магазин…'
                    : catalog.isError
                      ? 'Не удалось проверить наличие в магазине.'
                      : published
                        ? 'Продажа этого образа приостановлена.'
                        : 'Этот образ пока не опубликован в магазине.'}
                </p>
              )}
              {cap.data?.manageShop && !published && (
                <Button
                  disabled={locked || !admin.data || admin.isFetching}
                  onClick={() => {
                    setPublish(true)
                    setName(selected.name)
                    setPrice('')
                  }}
                >
                  Добавить в магазин
                </Button>
              )}
              {cap.data?.manageShop && published && (
                <Link to="/shop/manage" className="btn btn--secondary btn--md">
                  Управление товаром
                </Link>
              )}
            </div>
          )}
        </ShopDialog>
      )}
    </div>
  )
}

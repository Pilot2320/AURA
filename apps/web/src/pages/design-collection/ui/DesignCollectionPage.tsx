import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import { rarityNames, shopQueries } from '@/entities/shop'
import { type DesignItem, designItems } from '@/entities/shop/lib/designs'
import { useAppearance } from '@/features/appearance-settings/model'
import { setWinterSounds } from '@/features/appearance-settings/model/winterSound'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { GalleryItemActions, ShopDialog, ShopNavigation } from '@/features/shop'
import { useThemePreview } from '@/shared/themes/preview'
import { Button, Field, GlassPanel, Icon, Segmented, Select } from '@/shared/ui'
import { ProfileArt } from '@/shared/ui/aura-profile/ProfileArt'
import { ServerRail } from '@/widgets/server-rail'
import { TopBarActions } from '@/widgets/top-bar'
import '@/pages/shop/ui/ShopPage.css'
import './DesignCollectionPage.css'

const themeCount = designItems.filter((item) => item.kind === 'theme').length

function Artwork({ item, animated = false }: { item: DesignItem; animated?: boolean }) {
  const me = useSession((s) => s.user)
  const descriptor = { rendererKey: item.rendererKey, rarity: item.rarity }
  return item.kind === 'theme' ? (
    <img src={item.preview} alt="" loading="lazy" decoding="async" />
  ) : (
    <ProfileArt
      avatar={item.kind === 'avatar' ? descriptor : undefined}
      frame={item.kind === 'frame' ? descriptor : undefined}
      fallbackUrl={item.kind === 'frame' ? me?.avatarUrl : undefined}
      initials={me?.initials ?? 'A'}
      label={item.name}
      size={animated ? 256 : 200}
      animated={animated}
    />
  )
}
export function DesignCollectionPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  return <DesignContent key={uid} uid={uid} />
}
function DesignContent({ uid }: { uid: string }) {
  const cap = useQuery(shopQueries.capabilities(uid)),
    catalog = useQuery(shopQueries.catalog())
  const admin = useQuery({ ...shopQueries.admin(uid), enabled: !!cap.data?.manageShop })
  const operation = useEconomyOperation(),
    pending = usePendingIntent(uid),
    storageError = useIntentStorageError()
  const [kind, setKind] = useState<'theme' | 'frame' | 'avatar'>('theme'),
    [rarity, setRarity] = useState('all'),
    [series, setSeries] = useState('all'),
    [search, setSearch] = useState(''),
    [page, setPage] = useState(0)
  const [selected, setSelected] = useState<DesignItem | null>(null),
    [publishing, setPublishing] = useState(false),
    [name, setName] = useState(''),
    [price, setPrice] = useState('')
  const preview = useThemePreview((s) => (s.owner === uid ? s.id : null))
  const winterSounds = useAppearance((s) => s.winterSounds)
  useEffect(() => () => useThemePreview.getState().set(uid, null), [uid])
  const locked = operation.isPending || !!pending || !!storageError
  const listed = designItems.filter(
    (i) =>
      i.kind === kind &&
      (rarity === 'all' || i.rarity === rarity) &&
      (series === 'all' || i.series === series) &&
      `${i.name} ${i.seriesLabel}`.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru').trim()),
  )
  const published =
    selected &&
    (cap.data?.manageShop ? admin.data?.items : catalog.data?.items)?.find(
      (i) => i.category === selected.category && i.definition.renderer_key === selected.rendererKey,
    )
  const close = () => {
    setSelected(null)
    setPublishing(false)
  }
  return (
    <div className="shop-shell">
      <ServerRail activeGuildId="shop" />
      <GlassPanel as="header" className="topbar shop__bar">
        <Link to="/shop" className="shop__back" aria-label="В магазин">
          <Icon name="back" size={18} />
        </Link>
        <div className="shop__bar-title">Галерея оформления</div>
        <TopBarActions />
      </GlassPanel>
      <GlassPanel className="shop-panel">
        <main className="shop-main">
          <div className="shop-hero">
            <div>
              <span className="shop-eyebrow">КОЛЛЕКЦИЯ КОМАНДЫ</span>
              <h1>Галерея оформления</h1>
              <p>
                {themeCount} тем интерфейса · 72 рамки · 72 аватара. Рисунки, которые можно рассмотреть и
                примерить.
              </p>
            </div>
          </div>
          <ShopNavigation active="appearance" manageShop={cap.data?.manageShop} />
          <OperationStatus uid={uid} operation={operation} />
          {storageError && <p role="alert">{storageError}</p>}
          {preview && (
            <div className="design-fitting surface-soft" role="status">
              <span>Временная примерка темы.</span>
              {preview === 'winter-express' && (
                <Button aria-pressed={winterSounds} onClick={() => setWinterSounds(!winterSounds)}>
                  Колокольчики
                </Button>
              )}
              <Button onClick={() => useThemePreview.getState().set(uid, null)}>Завершить примерку</Button>
            </div>
          )}
          <Segmented
            className="design-tabs"
            label="Вид оформления"
            value={kind}
            options={[
              { value: 'theme', label: 'Темы' },
              { value: 'frame', label: 'Рамки' },
              { value: 'avatar', label: 'Аватары' },
            ]}
            onChange={(v) => {
              setKind(v)
              setSeries('all')
              setPage(0)
            }}
          />
          <div className="design-filters">
            <Field
              label="Поиск оформления"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
            />
            <Select
              aria-label="Редкость оформления"
              value={rarity}
              options={[
                { value: 'all', label: 'Любая редкость' },
                ...Object.entries(rarityNames).map(([value, label]) => ({ value, label })),
              ]}
              onChange={(v) => {
                setRarity(v)
                setPage(0)
              }}
            />
            {kind !== 'theme' && (
              <Select
                aria-label="Серия оформления"
                value={series}
                onChange={(v) => {
                  setSeries(v)
                  setPage(0)
                }}
                options={[
                  { value: 'all', label: 'Все серии' },
                  ...Array.from(
                    new Map(designItems.filter((p) => p.kind === kind).map((p) => [p.series, p.seriesLabel])),
                  ).map(([value, label]) => ({ value, label })),
                ]}
              />
            )}
          </div>
          <p className="shop-note">
            В просмотре доступны примерка, покупка и надевание. Примерка темы завершится при выходе из
            галереи.
          </p>
          <div className="design-grid">
            {listed.slice(page * 24, page * 24 + 24).map((item) => (
              <button
                type="button"
                className="design-card surface-soft"
                data-design-id={item.id}
                key={item.id}
                onClick={() => {
                  setSelected(item)
                  setPublishing(false)
                }}
              >
                <div className="design-card__art">
                  <Artwork item={item} />
                </div>
                <span className="shop-rarity" data-rarity={item.rarity}>
                  {rarityNames[item.rarity]}
                </span>
                <strong>{item.name}</strong>
                <small>{item.seriesLabel}</small>
                <span>Рассмотреть →</span>
              </button>
            ))}
          </div>
          {!listed.length && <p className="shop-empty">По этим фильтрам ничего не нашлось.</p>}
          {listed.length > 24 && (
            <nav className="shop-actions" aria-label="Страницы оформления">
              <Button disabled={page === 0} onClick={() => setPage((v) => v - 1)}>
                Назад
              </Button>
              <span>
                {page + 1} / {Math.ceil(listed.length / 24)}
              </span>
              <Button disabled={(page + 1) * 24 >= listed.length} onClick={() => setPage((v) => v + 1)}>
                Дальше
              </Button>
            </nav>
          )}
          {catalog.isError && (
            <Button onClick={() => void catalog.refetch()}>Повторить загрузку магазина</Button>
          )}
        </main>
      </GlassPanel>
      {selected && (
        <ShopDialog title={publishing ? 'Добавить оформление в магазин?' : selected.name} onClose={close}>
          <div className="design-detail">
            <Artwork item={selected} animated />
            <p>
              {selected.seriesLabel} · {rarityNames[published?.rarity ?? selected.rarity]}
            </p>
          </div>
          {publishing ? (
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
              <p>Предмет станет доступен игрокам для покупки за указанную цену.</p>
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
                  onClick={() => {
                    if (
                      !selected.category ||
                      locked ||
                      !name.trim() ||
                      !Number.isSafeInteger(Number(price)) ||
                      Number(price) < 1 ||
                      Number(price) > 1_000_000
                    )
                      return
                    operation.start(
                      uid,
                      {
                        kind: 'admin-item',
                        id: selected.id,
                        input: {
                          expectedRevision: 0,
                          name: name.trim(),
                          category: selected.category,
                          rarity: selected.rarity,
                          price: Number(price),
                          enabled: true,
                          definition: selected.definition,
                        },
                      },
                      `Опубликовать «${name.trim()}» · ${price} Ауронов`,
                    )
                    setPublishing(false)
                  }}
                >
                  Подтвердить публикацию
                </Button>
                <Button variant="ghost" onClick={() => setPublishing(false)}>
                  Назад
                </Button>
              </div>
            </>
          ) : (
            <>
              {cap.data?.manageShop && selected.category && (
                <p className="shop-note">
                  {published
                    ? published.enabled
                      ? 'Предмет опубликован в магазине.'
                      : 'Продажа предмета приостановлена.'
                    : catalog.isPending
                      ? 'Проверяем магазин…'
                      : catalog.isError || admin.isError
                        ? 'Не удалось проверить наличие в магазине.'
                        : 'Этот образ пока не опубликован в магазине.'}
                </p>
              )}
              <GalleryItemActions
                uid={uid}
                onClose={close}
                matches={(item) =>
                  item.category === selected.category && item.definition.renderer_key === selected.rendererKey
                }
              />
              {cap.data?.manageShop && admin.isError && (
                <Button onClick={() => void admin.refetch()}>Повторить загрузку управления</Button>
              )}
              <div className="shop-actions">
                {selected.themeId && (
                  <Button
                    onClick={() => {
                      if (selected.themeId) useThemePreview.getState().set(uid, selected.themeId)
                      close()
                    }}
                  >
                    Примерить тему
                  </Button>
                )}
                {published && cap.data?.manageShop && (
                  <Link to="/shop/manage" className="btn btn--secondary btn--md">
                    Управление товаром
                  </Link>
                )}
                {cap.data?.manageShop && selected.category && !published && (
                  <Button
                    disabled={
                      locked ||
                      !admin.data ||
                      admin.isFetching ||
                      admin.data.items.some((i) => i.id === selected.id)
                    }
                    onClick={() => {
                      setName(selected.name)
                      setPrice('')
                      setPublishing(true)
                    }}
                  >
                    Добавить в магазин
                  </Button>
                )}
              </div>
            </>
          )}
        </ShopDialog>
      )}
    </div>
  )
}

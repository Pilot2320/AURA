import {
  type AdminCaseInput,
  type AdminItemInput,
  type ShopCase,
  type ShopCategory,
  type ShopItem,
  type ShopRarity,
  shopCategories,
  shopRarities,
} from '@aura/contracts'
import { useInfiniteQuery, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { type FormEvent, useState } from 'react'
import { useIntentStorageError, usePendingIntent } from '@/entities/economy'
import { useSession } from '@/entities/session'
import {
  CaseArt,
  categoryNames,
  ItemArt,
  rarityNames,
  shopQueries,
  validAdminCase,
  validAdminItem,
  validShopId,
} from '@/entities/shop'
import { OperationStatus, useEconomyOperation } from '@/features/economy'
import { ShopDialog } from '@/features/shop'
import { Button, Field, GlassPanel, Segmented, Select, SettingsRow, Switch } from '@/shared/ui'
import { ServerRail } from '@/widgets/server-rail'
import { percentagePool, poolPercentages } from '../lib/percentPool'
import '../../shop/ui/ShopPage.css'
import './ShopAdminPage.css'

type Editor = { kind: 'item'; item?: ShopItem } | { kind: 'case'; item?: ShopCase }
type Save = (id: string, input: AdminItemInput | AdminCaseInput) => void

function ItemEditor({ item, save, busy }: { item?: ShopItem; save: Save; busy: boolean }) {
  const [id, setId] = useState(item?.id ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [category, setCategory] = useState<ShopCategory>(item?.category ?? 'pet')
  const [rarity, setRarity] = useState<ShopRarity>(item?.rarity ?? 'blue')
  const [price, setPrice] = useState(String(item?.price ?? 200))
  const [enabled, setEnabled] = useState(item?.enabled ?? false)
  const [renderer, setRenderer] = useState(item?.definition.renderer_key ?? 'pet-puppy-blue')
  const [species, setSpecies] = useState(item?.definition.species ?? (item ? '' : 'puppy'))
  const [sound, setSound] = useState(item?.definition.sound_key ?? '')
  const [animated, setAnimated] = useState(item?.definition.animated ?? false)
  const [assets, setAssets] = useState(JSON.stringify(item?.definition.assets ?? {}, null, 2))
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const input = (): AdminItemInput => {
    const resources: unknown = JSON.parse(assets)
    if (
      !resources ||
      typeof resources !== 'object' ||
      Array.isArray(resources) ||
      Object.keys(resources).length > 30 ||
      Object.entries(resources).some(([key, url]) => !validShopId(key) || typeof url !== 'string')
    )
      throw new Error('Ресурсы: объект до 30 ссылок с уникальными именами.')
    return {
      expectedRevision: item?.revision ?? 0,
      name: name.trim(),
      category,
      rarity,
      price: Number(price),
      enabled,
      definition: {
        renderer_key: renderer.trim(),
        animated,
        species: species.trim() || null,
        sound_key: sound.trim() || null,
        assets: resources as Record<string, string>,
      },
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    try {
      const value = input()
      if (
        !validShopId(id) ||
        !/^\d+$/.test(price) ||
        !validAdminItem(value) ||
        (species && !validShopId(species)) ||
        (sound && !validShopId(sound))
      )
        throw new Error('Проверьте идентификаторы, название, цену 1–1 000 000 и описание предмета.')
      setError('')
      if (!confirm) return setConfirm(true)
      save(id, value)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Проверьте форму.')
    }
  }
  return (
    <form className="manage-form" onSubmit={submit}>
      <fieldset disabled={busy || confirm}>
        <div className="manage-form__pair">
          <Field
            label="Идентификатор предмета"
            value={id}
            onChange={(e) => setId(e.target.value)}
            disabled={!!item}
            maxLength={80}
            hint="Латинские буквы, цифры, дефис и подчёркивание. После создания не меняется."
          />
          <Field label="Название" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </div>
        <div className="manage-form__pair">
          <div className="manage-select">
            Категория
            <Select
              aria-label="Категория"
              value={category}
              onChange={setCategory}
              disabled={!!item}
              options={shopCategories.map((v) => ({ value: v, label: categoryNames[v] }))}
            />
          </div>
          <div className="manage-select">
            Редкость
            <Select
              aria-label="Редкость"
              value={rarity}
              onChange={setRarity}
              disabled={!!item}
              options={shopRarities.map((v) => ({ value: v, label: rarityNames[v] }))}
            />
          </div>
        </div>
        <Field
          label="Цена в Ауронах"
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
        />
        <SettingsRow
          label="Доступен для покупки"
          description="Выключение не отбирает уже купленные экземпляры."
        >
          {(label) => (
            <Switch checked={enabled} onChange={setEnabled} labelledBy={label} disabled={busy || confirm} />
          )}
        </SettingsRow>
        <details className="manage-advanced" open={!item}>
          <summary>Оформление и ресурсы</summary>
          <Field
            label="Идентификатор оформления"
            value={renderer}
            onChange={(e) => setRenderer(e.target.value)}
            maxLength={80}
            hint="Новое имя само по себе не добавляет поведение: незнакомое оформление покажет обычную заглушку."
          />
          <div className="manage-form__pair">
            <Field
              label="Вид питомца (необязательно)"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              maxLength={80}
            />
            <Field
              label="Идентификатор голоса (необязательно)"
              value={sound}
              onChange={(e) => setSound(e.target.value)}
              maxLength={80}
            />
          </div>
          <SettingsRow label="Анимация оформления">
            {(label) => (
              <Switch
                checked={animated}
                onChange={setAnimated}
                labelledBy={label}
                disabled={busy || confirm}
              />
            )}
          </SettingsRow>
          <label className="manage-select">
            Ресурсы (JSON)
            <textarea
              value={assets}
              onChange={(e) => setAssets(e.target.value)}
              maxLength={16000}
              rows={5}
              spellCheck={false}
            />
          </label>
          <p>
            Только ссылки /assets/… или HTTPS на разрешённые сервером хосты. Скрипты и стили не исполняются.
          </p>
        </details>
      </fieldset>
      {confirm && (
        <div className="manage-confirm">
          <b>Сохранить «{name.trim()}»?</b>
          <p>
            {price} Ауронов · {enabled ? 'Доступен в магазине' : 'Скрыт из продажи'}.{' '}
            {item ? `Изменение версии ${item.revision}.` : 'Новый предмет.'}
          </p>
          <Button disabled={busy} onClick={() => setConfirm(false)}>
            Вернуться к форме
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" variant="primary" loading={busy}>
        {confirm ? 'Подтвердить сохранение предмета' : 'Проверить изменения'}
      </Button>
    </form>
  )
}

export function CaseEditor({
  item,
  items,
  save,
  busy,
}: {
  item?: ShopCase
  items: ShopItem[]
  save: Save
  busy: boolean
}) {
  const [id, setId] = useState(item?.id ?? '')
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(String(item?.price ?? 50))
  const [enabled, setEnabled] = useState(item?.enabled ?? false)
  const [rows, setRows] = useState(() => {
    const pool = item?.pool ?? []
    const percentages = poolPercentages(pool)
    return pool.map((e, i) => ({
      key: crypto.randomUUID(),
      id: e.item_id,
      percent: percentages[i] ?? '',
    }))
  })
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const total = rows.reduce((n, r) => n + Number(r.percent.replace(',', '.')), 0)
  const available = items.filter((i) => i.enabled)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    let pool: AdminCaseInput['pool']
    try {
      pool = percentagePool(rows, item?.pool)
    } catch (e) {
      return setError(e instanceof Error ? e.message : 'Проверьте шансы.')
    }
    const input: AdminCaseInput = {
      expectedRevision: item?.revision ?? 0,
      name: name.trim(),
      price: Number(price),
      enabled,
      pool,
    }
    if (
      !validShopId(id) ||
      !/^\d+$/.test(price) ||
      !validAdminCase(input) ||
      input.pool.some((r) => !available.some((i) => i.id === r.item_id))
    )
      return setError(
        'Нужны название, цена 1–1 000 000 и от 1 до 500 разных активных предметов. Сумма шансов — 100%.',
      )
    setError('')
    if (!confirm) return setConfirm(true)
    save(id, input)
  }
  return (
    <form className="manage-form" onSubmit={submit}>
      <fieldset disabled={busy || confirm}>
        <div className="manage-form__pair">
          <Field
            label="Идентификатор кейса"
            value={id}
            onChange={(e) => setId(e.target.value)}
            disabled={!!item}
            maxLength={80}
          />
          <Field
            label="Название кейса"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
          />
        </div>
        <Field
          label="Цена открытия в Ауронах"
          value={price}
          inputMode="numeric"
          onChange={(e) => setPrice(e.target.value)}
        />
        <SettingsRow label="Кейс доступен в магазине">
          {(label) => (
            <Switch checked={enabled} onChange={setEnabled} labelledBy={label} disabled={busy || confirm} />
          )}
        </SettingsRow>
        <h3>Состав и шансы</h3>
        <p>Укажи шанс каждого приза в процентах. Сумма должна быть 100%. Чтобы убрать приз, удали строку.</p>
        <p role="status">
          Сумма: {Number.isFinite(total) ? total.toLocaleString('ru-RU', { maximumFractionDigits: 6 }) : '—'}%
        </p>
        {rows.map((r, index) => (
          <div className="manage-pool" key={r.key}>
            <Select
              aria-label={`Предмет ${index + 1}`}
              value={r.id}
              options={[
                { value: '', label: 'Выберите предмет' },
                ...items
                  .filter((i) => i.enabled || i.id === r.id)
                  .map((i) => ({ value: i.id, label: `${i.name}${i.enabled ? '' : ' · выключен'}` })),
              ]}
              onChange={(id) => setRows((rs) => rs.map((row) => (row.key === r.key ? { ...row, id } : row)))}
              disabled={busy || confirm}
            />
            <Field
              label={`Шанс ${index + 1}, %`}
              inputMode="decimal"
              value={r.percent}
              onChange={(e) =>
                setRows((rs) =>
                  rs.map((row) => (row.key === r.key ? { ...row, percent: e.target.value } : row)),
                )
              }
            />
            <Button
              aria-label={`Убрать приз ${index + 1}`}
              icon="close"
              variant="ghost"
              onClick={() => setRows((rs) => rs.filter((row) => row.key !== r.key))}
            />
          </div>
        ))}
        <Button
          disabled={rows.length >= 500 || !available.length || busy || confirm}
          onClick={() =>
            setRows((rs) => [...rs, { key: crypto.randomUUID(), id: '', percent: rs.length ? '' : '100' }])
          }
        >
          Добавить приз
        </Button>
        <Button
          variant="ghost"
          disabled={!rows.length || busy || confirm}
          onClick={() => {
            const values = poolPercentages(rows.map((r) => ({ item_id: r.id, weight: 1 })))
            setRows((v) => v.map((r, i) => ({ ...r, percent: values[i] ?? '' })))
          }}
        >
          Распределить поровну
        </Button>
        {!available.length && <p>Сначала создайте и включите хотя бы один предмет.</p>}
      </fieldset>
      {confirm && (
        <div className="manage-confirm">
          <b>Сохранить «{name.trim()}»?</b>
          <p>
            {rows.length} призов · открытие за {price} Ауронов · {enabled ? 'Доступен' : 'Выключен'}. Состав
            кейса будет заменён целиком.
          </p>
          <Button disabled={busy} onClick={() => setConfirm(false)}>
            Вернуться к форме
          </Button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <Button type="submit" variant="primary" loading={busy}>
        {confirm ? 'Подтвердить сохранение кейса' : 'Проверить изменения'}
      </Button>
    </form>
  )
}

function Audit({ uid }: { uid: string }) {
  const q = useInfiniteQuery(shopQueries.audit(uid))
  return (
    <section className="manage-audit">
      <div className="manage-head">
        <h2>Журнал изменений</h2>
        <Button loading={q.isFetching} onClick={() => void q.refetch()}>
          Обновить журнал
        </Button>
      </div>
      {q.isPending && <p role="status">Загружаем изменения…</p>}
      {q.isError && <p role="alert">{q.error.message}</p>}
      {q.data?.pages.flat().length === 0 && <p>Изменений ещё нет.</p>}
      {q.data?.pages.flat().map((r) => (
        <details key={r.id}>
          <summary>
            <b>{r.target}</b> · {r.action} · {new Date(r.created_at).toLocaleString('ru')}
          </summary>
          <p>Автор: {r.actor_id}</p>
          <div className="manage-form__pair">
            <div>
              <h3>До</h3>
              <pre>{JSON.stringify(r.before, null, 2)}</pre>
            </div>
            <div>
              <h3>После</h3>
              <pre>{JSON.stringify(r.after, null, 2)}</pre>
            </div>
          </div>
        </details>
      ))}
      {q.hasNextPage && (
        <Button loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>
          Ещё изменения
        </Button>
      )}
    </section>
  )
}

function CatalogManager({ uid }: { uid: string }) {
  const catalog = useQuery(shopQueries.admin(uid))
  const [tab, setTab] = useState<'items' | 'cases' | 'audit'>('items')
  const [search, setSearch] = useState('')
  const [editor, setEditor] = useState<Editor | null>(null)
  const pending = usePendingIntent(uid)
  const storageError = useIntentStorageError()
  const operation = useEconomyOperation()
  const busy = !!pending || operation.isPending || !!storageError
  const save: Save = (id, input) => {
    if (busy || !editor) return
    if (editor.kind === 'item')
      operation.start(
        uid,
        { kind: 'admin-item', id, input: input as AdminItemInput },
        `Сохранить предмет «${input.name}»`,
      )
    else
      operation.start(
        uid,
        { kind: 'admin-case', id, input: input as AdminCaseInput },
        `Сохранить кейс «${input.name}»`,
      )
    setEditor(null)
  }
  return (
    <>
      <header className="shop-hero">
        <div>
          <span className="shop-eyebrow">УПРАВЛЕНИЕ AURA</span>
          <h1>
            Магазин <span>под контролем</span>
          </h1>
          <p>Предметы, кейсы и история изменений. Права на каждое действие проверяет сервер.</p>
        </div>
      </header>
      <OperationStatus uid={uid} operation={operation} />
      {storageError && <p role="alert">{storageError}</p>}
      <div className="manage-head">
        <Segmented<'items' | 'cases' | 'audit'>
          label="Управление магазином"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'items', label: 'Предметы' },
            { value: 'cases', label: 'Кейсы' },
            { value: 'audit', label: 'Журнал' },
          ]}
        />
        {tab !== 'audit' && (
          <Button
            variant="primary"
            disabled={busy || !catalog.data}
            onClick={() => {
              operation.reset()
              setEditor({ kind: tab === 'items' ? 'item' : 'case' })
            }}
          >
            {tab === 'items' ? 'Новый предмет' : 'Новый кейс'}
          </Button>
        )}
      </div>
      {tab === 'audit' ? (
        <Audit uid={uid} />
      ) : (
        <>
          <Field
            label="Поиск в каталоге"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Название или идентификатор"
          />
          {catalog.isPending && <p role="status">Загружаем полный каталог…</p>}
          {catalog.isError && (
            <div role="alert">
              <p>{catalog.error.message}</p>
              <Button onClick={() => void catalog.refetch()}>Повторить</Button>
            </div>
          )}
          <div className="manage-list">
            {(tab === 'items' ? catalog.data?.items : catalog.data?.cases)
              ?.filter((i) =>
                `${i.id} ${i.name}`.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru')),
              )
              .map((item) => (
                <article key={item.id} className="manage-entry">
                  {'category' in item ? (
                    <ItemArt item={item} compact />
                  ) : (
                    <CaseArt id={item.id} name={item.name} compact />
                  )}
                  <div className="manage-entry__name">
                    <h2>{item.name}</h2>
                    <small>{item.id}</small>
                    <p>
                      {'category' in item
                        ? `${categoryNames[item.category]} · ${rarityNames[item.rarity]} · `
                        : `${item.pool.length} призов · `}
                      Версия {item.revision}
                    </p>
                  </div>
                  <div>
                    <b>{item.price.toLocaleString('ru')} А</b>
                    <p className={item.enabled ? 'manage-enabled' : ''}>
                      {item.enabled ? 'В продаже' : 'Выключен'}
                    </p>
                  </div>
                  <Button
                    disabled={busy}
                    onClick={() => {
                      operation.reset()
                      setEditor('category' in item ? { kind: 'item', item } : { kind: 'case', item })
                    }}
                  >
                    Изменить
                  </Button>
                </article>
              ))}
          </div>
          {catalog.data &&
            !(tab === 'items' ? catalog.data.items : catalog.data.cases).some((i) =>
              `${i.id} ${i.name}`.toLocaleLowerCase('ru').includes(search.toLocaleLowerCase('ru')),
            ) && <p>По этому запросу ничего не найдено.</p>}
          <Button variant="ghost" loading={catalog.isFetching} onClick={() => void catalog.refetch()}>
            Обновить каталог
          </Button>
        </>
      )}
      {editor && (
        <ShopDialog
          title={editor.kind === 'item' ? 'Редактор предмета' : 'Редактор кейса'}
          onClose={() => setEditor(null)}
        >
          {editor.kind === 'item' ? (
            <ItemEditor item={editor.item} save={save} busy={busy} />
          ) : (
            <CaseEditor item={editor.item} items={catalog.data?.items ?? []} save={save} busy={busy} />
          )}
        </ShopDialog>
      )}
    </>
  )
}

export function ShopAdminPage() {
  const uid = useSession((s) => s.user?.id ?? '')
  const cap = useQuery(shopQueries.capabilities(uid))
  return (
    <div className="shop-shell">
      <ServerRail activeGuildId="" />
      <GlassPanel className="shop__bar manage-head">
        <Link to="/shop" className="manage-back">
          ← В магазин
        </Link>
        <b>Управление каталогом</b>
        <Link to="/shop/pets/editor" className="btn btn--secondary btn--sm">
          Мастерская
        </Link>
      </GlassPanel>
      <GlassPanel variant="dense" className="shop-panel">
        <main className="shop-main manage-main">
          {cap.isPending ? (
            <p role="status">Проверяем доступ…</p>
          ) : !cap.data?.manageShop || cap.isError ? (
            <section>
              <h1>Управление недоступно</h1>
              <p>
                {cap.isError
                  ? 'Не удалось проверить права. Попробуйте позже.'
                  : 'У вашего аккаунта нет прав управления магазином.'}
              </p>
              <Button loading={cap.isFetching} onClick={() => void cap.refetch()}>
                Проверить доступ
              </Button>
            </section>
          ) : (
            <CatalogManager key={uid} uid={uid} />
          )}
        </main>
      </GlassPanel>
    </div>
  )
}

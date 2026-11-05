import { expect, type Page, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'
import { fundQaWallet } from './economyFixtures'

const frameId = 'aura-frame-default-rare'
async function fundedShop(page: Page) {
  const account = await apiBot(page.request)
  const initial = await page.request
    .get('/api/economy/wallet', { headers: account.headers })
    .then((r) => r.json())
  fundQaWallet(account.user)
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  await expect(page.locator(`[data-item-id="${frameId}"]`)).toBeVisible()
  return { ...account, balance: initial.balance + 1000 }
}
async function buyFrame(page: Page) {
  await page
    .locator(`[data-item-id="${frameId}"]`)
    .getByRole('button', { name: 'Купить', exact: true })
    .click()
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click()
}

test('lost purchase replay creates one instance; repeat purchase is blocked and equipment keeps its ID', async ({
  page,
  request,
}, info) => {
  const a = await fundedShop(page)
  let originalKey: string | undefined
  await page.route(
    `**/api/shop/items/${frameId}/buy`,
    async (route) => {
      originalKey = route.request().headers()['idempotency-key']
      const reply = await route.fetch()
      expect(reply.ok()).toBeTruthy()
      await route.abort('connectionreset')
    },
    { times: 1 },
  )
  await buyFrame(page)
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  const replayed = page.waitForResponse(
    (r) => r.url().endsWith(`/shop/items/${frameId}/buy`) && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Проверить результат', exact: true }).click()
  const response = await replayed
  expect(response.ok(), await response.text()).toBeTruthy()
  expect(response.request().headers()['idempotency-key']).toBe(originalKey)
  const bought = await response.json()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toHaveCount(0)
  const inventory = () =>
    page.request.get('/api/shop/inventory', { headers: a.headers }).then((r) => r.json())
  expect((await inventory()).items.map((i: { inventoryId: string }) => i.inventoryId)).toEqual([
    bought.inventoryId,
  ])
  const wallet = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(wallet.balance).toBe(a.balance - bought.item.price)
  const card = page.locator(`[data-item-id="${frameId}"]`)
  await expect(card.locator('.shop-ownership')).toHaveText('В коллекции · 1 шт.')
  await expect(page.getByRole('region', { name: 'Последняя покупка' })).toBeVisible()
  expect((await inventory()).equipped).toHaveLength(0)

  await expect(card.getByRole('button', { name: 'В коллекции', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Купить ещё', exact: true })).toHaveCount(0)
  const duplicate = await page.request.post(`/api/shop/items/${frameId}/buy`, {
    headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
    data: { revision: bought.item.revision },
  })
  expect(duplicate.status()).toBe(409)
  expect((await duplicate.json()).error.code).toBe('already_owned')
  expect((await inventory()).items).toHaveLength(1)
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.locator('.shop-purchase').scrollIntoViewIfNeeded()
    await assertFits(page, '.shop-purchase')
    await assertFits(page, '.shop-purchase__actions .btn--primary')
    await page.screenshot({ path: `tests/system/.state/purchase-${info.project.name}-${width}.png` })
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Надеть покупку', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить выбор', exact: true }).click()
  await expect(card.locator('.shop-ownership')).toHaveText('Надето · 1 шт.')
  expect((await inventory()).equipped[0].inventoryId).toBe(bought.inventoryId)
  await expect(
    page.locator('.shop-purchase').getByRole('button', { name: 'Надето', exact: true }),
  ).toBeDisabled()
  await page.getByRole('button', { name: 'Скрыть покупку', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Мои предметы', exact: true })
    .click()
  await page.locator('.shop-inventory-filters').getByRole('tab', { name: 'Повторы', exact: true }).click()
  await expect(page.locator('[data-inventory-id]')).toHaveCount(0)
  await page.locator('.shop-inventory-filters').getByRole('tab', { name: 'Надето', exact: true }).click()
  await expect(page.locator('[data-inventory-id]')).toHaveCount(1)
  await expect(page.locator(`[data-inventory-id="${bought.inventoryId}"]`)).toBeVisible()
  const instance = page.locator(`[data-inventory-id="${bought.inventoryId}"]`)
  const b = await apiBot(request)
  const publicAppearance = await request
    .get(`/api/users/${a.user.id}/appearance`, { headers: b.headers })
    .then((r) => r.json())
  expect(publicAppearance.equipped[0].inventoryId).toBe(bought.inventoryId)
  await instance.getByRole('button', { name: 'Снять', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить снятие', exact: true }).click()
  await expect(page.locator('.topbar .avatar__shop-frame')).toHaveCount(0)
  expect((await inventory()).items).toHaveLength(1)
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Каталог', exact: true })
    .click()
  await card.getByRole('button', { name: 'Надеть из коллекции', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить выбор', exact: true }).click()
  await expect(card.locator('.shop-ownership')).toHaveText('Надето · 1 шт.')
  for (const width of [320, 390, 768, 1600]) {
    await page.setViewportSize({ width, height: 900 })
    await assertFits(page, '.shop-main')
  }
})

test('case recovery shows the saved server award; closing the reveal never opens again', async ({ page }) => {
  const a = await fundedShop(page)
  await page.getByRole('tab', { name: 'Кейсы', exact: true }).click()
  const box = page.locator('.shop-case').first()
  await box.getByRole('button', { name: 'Открыть кейс', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Редкости наград', exact: true })).toBeVisible()
  let key: string | undefined
  let award: { inventoryId: string; item: { name: string }; balance: number } | undefined
  let requests = 0
  page.on('request', (r) => {
    if (/\/shop\/cases\/[^/]+\/open$/.test(r.url()) && r.method() === 'POST') requests++
  })
  await page.route(
    '**/api/shop/cases/*/open',
    async (route) => {
      key = route.request().headers()['idempotency-key']
      const response = await route.fetch()
      expect(response.ok()).toBeTruthy()
      award = await response.json()
      await route.abort('connectionreset')
    },
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Открыть кейс', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  const replay = page.waitForResponse((r) => /\/shop\/cases\/[^/]+\/open$/.test(r.url()))
  await page.getByRole('button', { name: 'Проверить результат', exact: true }).click()
  const response = await replay
  expect(response.request().headers()['idempotency-key']).toBe(key)
  expect(await response.json()).toEqual(award)
  await expect(page.getByRole('heading', { name: 'Предмет уже в коллекции', exact: true })).toBeVisible()
  await expect(page.locator('.shop-reveal h3')).toHaveText(award?.item.name ?? '')
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(requests).toBe(2)
  const inv = await page.request.get('/api/shop/inventory', { headers: a.headers }).then((r) => r.json())
  expect(inv.items).toHaveLength(1)
  expect(inv.items[0].inventoryId).toBe(award?.inventoryId)
  const wallet = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(wallet.balance).toBe(a.balance - 50)
})

test('owned themes apply; pet visibility is separate from public equipment', async ({ page }) => {
  const a = await fundedShop(page)
  const catalog = await page.request.get('/api/shop', { headers: a.headers }).then((r) => r.json())
  const instances = new Map<string, string>()
  for (const itemId of ['theme-aura-graphite-still', 'pet-default-rare-kitten']) {
    const item = catalog.items.find((i: { id: string }) => i.id === itemId)
    const purchase = await page.request.post(`/api/shop/items/${itemId}/buy`, {
      headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
      data: { revision: item.revision },
    })
    expect(purchase.ok(), await purchase.text()).toBeTruthy()
    instances.set(itemId, (await purchase.json()).inventoryId)
  }
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Мои предметы', exact: true })
    .click()
  // API setup happened outside the app's query cache.
  await page.getByRole('button', { name: 'Обновить', exact: true }).click()
  for (const inventoryId of instances.values()) {
    const instance = page.locator(`[data-inventory-id="${inventoryId}"]`)
    await instance.getByRole('button', { name: 'Надеть', exact: true }).click()
    await page.getByRole('button', { name: 'Подтвердить выбор', exact: true }).click()
    await expect(instance.getByText('Надето', { exact: true })).toBeVisible()
  }
  await expect(page.locator('html')).toHaveAttribute('data-aura-theme', 'graphite-still')
  const pets = page.getByRole('switch', { name: 'Показывать питомцев', exact: true })
  await pets.click()
  await expect(pets).toHaveAttribute('aria-checked', 'false')
  const appearance = await page.request
    .get(`/api/users/${a.user.id}/appearance`, { headers: a.headers })
    .then((r) => r.json())
  expect(appearance.equipped.find((item: { category: string }) => item.category === 'pet')?.inventoryId).toBe(
    instances.get('pet-default-rare-kitten'),
  )
  await page.goto(`/u/${a.user.id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Коллекция на мне', exact: true })).toBeVisible()
  await page.goto('/shop?tab=inventory', { waitUntil: 'domcontentloaded' })
  const theme = page.locator(`[data-inventory-id="${instances.get('theme-aura-graphite-still')}"]`)
  await theme.getByRole('button', { name: 'Снять', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить снятие', exact: true }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-aura-theme')
  expect(
    await page.locator('html').evaluate((el) => getComputedStyle(el).getPropertyValue('--accent').trim()),
  ).toBe('#8b5cff')
})

test('shop layout fits narrow screens; stale revision requires a fresh explicit confirmation', async ({
  page,
}, info) => {
  const a = await fundedShop(page)
  const real = await page.request.get('/api/shop', { headers: a.headers }).then((r) => r.json())
  const currentFrame = real.items.find((i: { id: string }) => i.id === frameId)
  await page.route(
    '**/api/shop',
    async (route) => {
      await route.fulfill({
        json: {
          ...real,
          items: real.items.map((i: { id: string; revision: number }) =>
            i.id === frameId ? { ...i, revision: i.revision + 1 } : i,
          ),
        },
      })
    },
    { times: 1 },
  )
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.locator(`[data-item-id="${frameId}"]`)).toBeVisible()
  for (const width of [320, 390, 768, 1600]) {
    await page.setViewportSize({ width, height: width >= 1000 ? 1000 : 844 })
    await assertFits(page, '.shop-main')
    await assertFits(page, '.shop__bar')
    await assertFits(page, '.shop-tabs')
    const card = page.locator(`[data-item-id="${frameId}"]`)
    await card.getByRole('button', { name: 'Купить', exact: true }).click()
    await assertFits(page, '.shop-dialog')
    await assertFits(page, '.shop-dialog .btn--primary')
    await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.locator('.shop-main').evaluate((el) => {
    el.scrollTop = 0
  })
  await page.screenshot({ path: `tests/system/.state/shop-${info.project.name}-desktop.png` })
  const rejected = page.waitForResponse((r) => r.url().endsWith(`/shop/items/${frameId}/buy`))
  await buyFrame(page)
  expect((await rejected).status()).toBe(409)
  await expect(page.locator('.economy-status')).toContainText('Каталог')
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('aura-economy-intents-v1') ?? '[]')),
  ).toEqual([])
  await expect(page.locator(`[data-item-id="${frameId}"] .btn`)).toBeEnabled()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: `tests/system/.state/shop-${info.project.name}-mobile.png` })
  await page
    .locator(`[data-item-id="${frameId}"]`)
    .getByRole('button', { name: 'Купить', exact: true })
    .click()
  const success = page.waitForResponse((r) => r.url().endsWith(`/shop/items/${frameId}/buy`))
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click()
  const successful = await success
  expect(successful.ok(), await successful.text()).toBeTruthy()
  expect(successful.request().postDataJSON()).toEqual({ revision: currentFrame.revision })
})

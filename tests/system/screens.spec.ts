import { expect, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'
import { fundQaWallet } from './economyFixtures'

test('Steam settings persist explicit privacy, survive unavailable statistics, and unlink', async ({
  page,
  request,
}, info) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  // A late real profile response must not remount SteamSettings and erase the typed link.
  await page.route('**/api/users/me', async (route) => {
    if (route.request().method() !== 'GET') return route.continue()
    const response = await route.fetch()
    await new Promise((resolve) => setTimeout(resolve, 1200))
    await route.fulfill({ response })
  })
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/home?settings=steam', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Профиль Steam', exact: true })).toBeVisible()
  await page.getByLabel('SteamID64 или ссылка на профиль').fill('76561198000000000')
  await expect(page.locator('.sheet__head')).toContainText(a.nickname)
  await expect(page.getByLabel('SteamID64 или ссылка на профиль')).toHaveValue('76561198000000000')
  await page.getByRole('combobox', { name: 'Кому виден Steam' }).click()
  await page.getByRole('option', { name: 'Только мне', exact: true }).click()
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/users/me/steam') && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Сохранить Steam', exact: true }).click()
  expect((await saved).ok()).toBeTruthy()
  await expect(page.getByText('Сохранён Steam 76561198000000000. Виден только вам.')).toBeVisible()
  await expect(page.getByLabel('SteamID64 или ссылка на профиль')).toHaveValue('76561198000000000')
  await expect(page.getByRole('button', { name: 'Сохранить Steam', exact: true })).toBeDisabled()
  await page.getByLabel('SteamID64 или ссылка на профиль').fill('76561198000000001')
  await page.getByRole('button', { name: 'Отменить изменения', exact: true }).click()
  await expect(page.getByLabel('SteamID64 или ссылка на профиль')).toHaveValue('76561198000000000')
  expect((await request.get(`/api/users/${a.user.id}/steam`, { headers: b.headers })).status()).toBe(404)
  await assertFits(page, '.steam-settings')
  await assertFits(page, '.steam-card')
  await page.screenshot({ path: `tests/system/.state/steam-settings-${info.project.name}.png` })
  await page.getByRole('combobox', { name: 'Кому виден Steam' }).click()
  await page.getByRole('option', { name: 'Всем игрокам', exact: true }).click()
  const share = page.waitForResponse(
    (r) => r.url().endsWith('/api/users/me/steam') && r.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Сохранить Steam', exact: true }).click()
  expect(await (await share).json()).toMatchObject({ shared: true, ownershipVerified: false })
  await expect(page.getByText('Сохранён Steam 76561198000000000. Открыт другим игрокам.')).toBeVisible()
  const statistics = await page.request.get('/api/users/me/steam', { headers: a.headers })
  if (statistics.status() === 503) {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.locator('.steam-settings__identity')).toContainText(
      'Не удалось прочитать текущую ссылку',
    )
    await page.getByLabel('SteamID64 или ссылка на профиль').fill('76561198000000000')
    await expect(page.getByRole('button', { name: 'Сохранить Steam', exact: true })).toBeDisabled()
    await expect(page.getByRole('combobox', { name: 'Кому виден Steam' })).toHaveText('Выберите видимость')
  }
  await page.getByRole('button', { name: 'Отвязать Steam', exact: true }).click()
  await page.getByRole('button', { name: 'Да, отвязать' }).click()
  await expect(page.getByText('Ссылка Steam удалена.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Отвязать Steam', exact: true })).toHaveCount(0)
  expect((await page.request.get('/api/users/me/steam', { headers: a.headers })).status()).toBe(404)
  await page.goto(`/u/${a.user.id}`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Добавьте ссылку на Steam, чтобы показать игры и время в них.')).toBeVisible()
  await assertFits(page, '.steam-card')
})

test('tournament reserve creation survives a lost response and reload with one original intent', async ({
  page,
}, info) => {
  const a = await apiBot(page.request)
  const before = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  fundQaWallet(a.user)
  const guild = await page.request
    .post('/api/guilds', { headers: a.headers, data: { name: 'QA экран приза', short: 'QA', kind: 'clan' } })
    .then((r) => r.json())
  let original: { key: string | undefined; body: string | null } | undefined
  let created: { id: string } | undefined
  const attempts: (typeof original)[] = []
  let drop = true
  await page.route(`**/api/guilds/${guild.id}/tournaments`, async (route) => {
    if (route.request().method() !== 'POST') return route.continue()
    const attempt = { key: route.request().headers()['idempotency-key'], body: route.request().postData() }
    attempts.push(attempt)
    if (!drop) return route.continue()
    drop = false
    original = attempt
    const response = await route.fetch()
    expect(response.status(), await response.text()).toBe(201)
    created = await response.json()
    await route.abort('failed')
  })
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto(`/g/${guild.id}/t/new`, { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Новый турнир', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('INPUT')
  await page.getByLabel('Название', { exact: true }).fill('QA призовой экран')
  await page.getByLabel('Приз', { exact: true }).fill('Капитану команды')
  await page.getByLabel('Ауроны победителю').fill('100')
  await expect(page.locator('.tour-prize b')).toHaveText('1 025 А')
  await expect(page.locator('.tour-prize strong')).toHaveText('925 А')
  for (const width of [320, 768, 1600]) {
    await page.setViewportSize({ width, height: width === 1600 ? 1000 : 740 })
    await assertFits(page, '.tour-form')
    for (const section of await page.locator('.tour-form__section').all()) {
      const box = await section.boundingBox()
      expect(box?.x).toBeGreaterThanOrEqual(0)
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width)
    }
  }
  await page.setViewportSize({ width: 320, height: 740 })
  await expect(page.getByRole('switch', { name: 'Спонсорский приз AURA' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Создать турнир', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Подтвердить призовой турнир' })).toBeVisible()
  await assertFits(page, '.shop-dialog')
  await page.screenshot({ path: `tests/system/.state/tournament-confirm-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Подтвердить создание и приз' }).click()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  expect(original?.key).toBeTruthy()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  const replay = page.waitForResponse(
    (r) => r.url().endsWith(`/api/guilds/${guild.id}/tournaments`) && r.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Проверить результат', exact: true }).click()
  expect((await replay).ok()).toBeTruthy()
  expect(attempts).toEqual([original, original])
  const after = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(after.balance).toBe(before.balance + 900)
  const history = await page.request.get('/api/economy/history', { headers: a.headers }).then((r) => r.json())
  expect(history.entries.filter((r: { reason: string }) => r.reason === 'tournament_reserve')).toHaveLength(1)
  expect(
    (await page.request.delete(`/api/tournaments/${created?.id}`, { headers: a.headers })).ok(),
  ).toBeTruthy()
  const refunded = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(refunded.balance).toBe(before.balance + 1000)
})

test('management entry and direct route require real server capabilities', async ({ page }, info) => {
  const a = await apiBot(page.request)
  expect(
    await page.request.get('/api/shop/capabilities', { headers: a.headers }).then((r) => r.json()),
  ).toEqual({ manageShop: false })
  let catalogReads = 0
  page.on('request', (r) => {
    if (/\/api\/shop\/admin(?:\?|$)/.test(r.url())) catalogReads++
  })
  await page.goto('/home?settings=shop-admin', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Управление магазином недоступно этому аккаунту.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Управление магазином', exact: true })).toHaveCount(0)
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/shop/manage', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Управление недоступно' })).toBeVisible()
  expect(catalogReads).toBe(0)
  expect((await page.request.get('/api/shop/admin', { headers: a.headers })).status()).toBe(403)
  await assertFits(page, '.manage-main')
  await page.screenshot({ path: `tests/system/.state/shop-manage-denied-${info.project.name}.png` })
})

import { expect, test } from '@playwright/test'
import { apiBot, assertFits, identity, mailCode } from './bots'
import { fundQaWallet } from './economyFixtures'

test('a pending gift is private across logout and a different account signing in', async ({
  page,
  request,
}) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  const beforeB = await request.get('/api/economy/wallet', { headers: b.headers }).then((r) => r.json())
  await page.route(
    '**/api/economy/gifts',
    async (route) => {
      expect((await route.fetch()).ok()).toBeTruthy()
      await route.abort('connectionreset')
    },
    { times: 1 },
  )
  await page.goto('/home?settings=wallet', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Ник получателя', { exact: true }).fill(b.nickname)
  await page.getByRole('button', { name: 'Найти игрока', exact: true }).click()
  await expect(page.locator('.economy').getByText(b.nickname, { exact: true })).toBeVisible()
  await page.getByLabel('Сумма Ауронов', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить подарок', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  await page.locator('.sheet__close').click()
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Выйти из аккаунта', exact: true }).click()
  await page.getByRole('textbox', { name: 'Почта', exact: true }).fill(b.email)
  await page.getByLabel('Пароль', { exact: true }).fill(b.password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await page.goto('/home?settings=wallet', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.economy-balance > strong')).toHaveText(
    (beforeB.balance + 5).toLocaleString('ru-RU'),
  )
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toHaveCount(0)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('aura-economy-intents-v1') ?? '[]'))
  expect(saved).toHaveLength(1)
  expect(saved[0].accountId).toBe(a.user.id)
})

test('server activity unlocks a daily task and its reward can only be claimed once', async ({
  page,
  request,
}) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  const guildResponse = await page.request.post('/api/guilds', {
    headers: a.headers,
    data: { name: 'QA задания', short: 'QA', kind: 'clan' },
  })
  expect(guildResponse.ok()).toBeTruthy()
  const guild = await guildResponse.json()
  const channels = await page.request
    .get(`/api/guilds/${guild.id}/channels`, { headers: a.headers })
    .then((r) => r.json())
  for (let i = 0; i < 10; i++) {
    const message = await page.request.post(`/api/channels/${channels[0].id}/messages`, {
      headers: a.headers,
      data: { text: `QA сообщение ${i}` },
    })
    expect(message.ok()).toBeTruthy()
  }
  await page.request.patch('/api/users/me', {
    headers: a.headers,
    data: { bio: 'Проверка серверного прогресса задания' },
  })
  await request.post('/api/users/me/relationships', { headers: b.headers, data: { nickname: a.nickname } })
  await page.request.put(`/api/users/me/relationships/${b.user.id}`, { headers: a.headers })
  const tournament = await page.request
    .post(`/api/guilds/${guild.id}/tournaments`, {
      headers: a.headers,
      data: {
        title: 'QA задание',
        startsAt: new Date(Date.now() + 600_000).toISOString(),
        teamsMax: 4,
        prize: 'QA',
      },
    })
    .then((r) => r.json())
  await page.request.post(`/api/tournaments/${tournament.id}/join`, { headers: a.headers })
  await page.goto('/home?settings=wallet', { waitUntil: 'domcontentloaded' })
  const claim = page
    .locator('.economy-task button:enabled')
    .filter({ hasText: /^Получить/ })
    .first()
  await expect(claim).toBeVisible()
  const claimResponse = page.waitForResponse(
    (r) => /\/economy\/tasks\/[^/]+\/claim$/.test(r.url()) && r.request().method() === 'POST',
  )
  await claim.click()
  const response = await claimResponse
  expect(response.ok(), await response.text()).toBeTruthy()
  const result = await response.json()
  await expect(
    page.locator('.economy-task').getByRole('button', { name: 'Получено', exact: true }),
  ).toHaveCount(1)
  const repeat = await page.request.post(`/api/economy/tasks/${result.taskId}/claim`, {
    headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
    data: { day: result.day },
  })
  expect(repeat.status()).toBe(200)
  const after = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(after.balance).toBe(result.balance)
  const ledger = await page.request.get('/api/economy/history', { headers: a.headers }).then((r) => r.json())
  expect(ledger.entries.filter((entry: { reason: string }) => entry.reason === 'daily_task')).toHaveLength(1)
})

test('monetary tournament resolves the selected winner to a user ID and pays once', async ({
  page,
  request,
}) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  const walletA = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  const walletB = await request.get('/api/economy/wallet', { headers: b.headers }).then((r) => r.json())
  fundQaWallet(a.user)
  const guild = await page.request
    .post('/api/guilds', {
      headers: a.headers,
      data: { name: 'QA денежный турнир', short: 'QA', kind: 'clan' },
    })
    .then((r) => r.json())
  const invite = await page.request
    .post(`/api/guilds/${guild.id}/invites`, { headers: a.headers })
    .then((r) => r.json())
  expect((await request.post(`/api/invites/${invite.code}/accept`, { headers: b.headers })).ok()).toBeTruthy()
  const created = await page.request.post(`/api/guilds/${guild.id}/tournaments`, {
    headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
    data: {
      title: 'QA денежный приз',
      startsAt: new Date(Date.now() + 8000).toISOString(),
      teamsMax: 4,
      prize: 'Победителю',
      auronPrize: 100,
    },
  })
  expect(created.status()).toBe(201)
  const tournament = await created.json()
  const reserved = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(reserved.balance).toBe(walletA.balance + 900)
  expect(
    (await request.post(`/api/tournaments/${tournament.id}/join`, { headers: b.headers })).ok(),
  ).toBeTruthy()
  await page.goto(`/g/${guild.id}`, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Клан: стрим, турнир, кто в сети', exact: true }).click()
  await expect(page.locator('.tiles-drawer .tour')).toContainText('Идёт', { timeout: 15_000 })
  await page.getByRole('button', { name: 'Управление турниром', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Завершить турнир', exact: true }).click()
  await page.getByRole('textbox', { name: 'Победитель', exact: true }).fill(b.nickname)
  await page.getByRole('button', { name: 'Найти получателя', exact: true }).click()
  await expect(page.getByText(`${b.nickname} получит 100 Ауронов.`, { exact: false })).toBeVisible()
  const finished = page.waitForRequest((r) => r.url().endsWith(`/api/tournaments/${tournament.id}/finish`))
  await page.getByRole('button', { name: 'Завершить', exact: true }).click()
  expect((await finished).postDataJSON().winnerUserId).toBe(b.user.id)
  await expect(async () => {
    const paid = await request.get('/api/economy/wallet', { headers: b.headers }).then((r) => r.json())
    expect(paid.balance).toBe(walletB.balance + 100)
  }).toPass({ timeout: 10_000 })
  const duplicate = await page.request.post(`/api/tournaments/${tournament.id}/finish`, {
    headers: a.headers,
    data: { winnerUserId: b.user.id },
  })
  expect(duplicate.status()).toBe(409)
})

test('lost gift response survives reload and replays without a second transfer', async ({
  page,
  request,
}) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  const initialA = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  const initialB = await request.get('/api/economy/wallet', { headers: b.headers }).then((r) => r.json())
  expect(initialA.balance).toBeGreaterThanOrEqual(10)
  const attempts: { key: string | undefined; body: string | null }[] = []
  page.on('request', (r) => {
    if (r.url().endsWith('/api/economy/gifts') && r.method() === 'POST')
      attempts.push({ key: r.headers()['idempotency-key'], body: r.postData() })
  })
  await page.route(
    '**/api/economy/gifts',
    async (route) => {
      const result = await route.fetch()
      expect(result.ok(), await result.text()).toBeTruthy()
      await route.abort('connectionreset')
    },
    { times: 1 },
  )
  await page.goto('/home?settings=wallet', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Ник получателя', { exact: true }).fill(b.nickname)
  await page.getByRole('button', { name: 'Найти игрока', exact: true }).click()
  await expect(page.locator('.economy').getByText(b.nickname, { exact: true })).toBeVisible()
  await page.getByLabel('Сумма Ауронов', { exact: true }).fill('10')
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить подарок', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeVisible()
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Проверить результат', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Проверить результат', exact: true })).toBeHidden()
  await expect(page.locator('.economy-balance > strong')).toHaveText(
    (initialA.balance - 10).toLocaleString('ru-RU'),
  )
  expect(attempts).toHaveLength(2)
  expect(attempts[0]?.key).toMatch(/^[a-zA-Z0-9_-]{16,100}$/)
  expect(attempts[1]).toEqual(attempts[0])
  const received = await request.get('/api/economy/wallet', { headers: b.headers }).then((r) => r.json())
  expect(received.balance).toBe(initialB.balance + 10)
  const history = await page.request.get('/api/economy/history', { headers: a.headers }).then((r) => r.json())
  expect(history.entries.filter((entry: { reason: string }) => entry.reason === 'gift_sent')).toHaveLength(1)
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await assertFits(page, '.economy')
    const body = await page
      .locator('.sheet__body')
      .evaluate((node) => ({ width: node.clientWidth, scroll: node.scrollWidth }))
    expect(body.scroll).toBeLessThanOrEqual(body.width + 1)
  }
})

test('wallet errors do not become zero and nickname requires the server price', async ({ page }) => {
  const a = await apiBot(page.request)
  await page.goto('/home?settings=profile', { waitUntil: 'domcontentloaded' })
  await expect(page.getByText('Для смены ника недостаточно Ауронов.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Ник', exact: true }).fill('new_nickname')
  await expect(page.getByRole('button', { name: 'Изменить ник', exact: true })).toBeDisabled()
  const nickname = await page.request.patch('/api/users/me', {
    headers: a.headers,
    data: { nickname: 'free_bypass' },
  })
  expect(nickname.status()).toBe(409)
  await page.route('**/api/economy/wallet', (route) =>
    route.fulfill({
      status: 503,
      json: { error: { code: 'service_unavailable', message: 'Временная недоступность' } },
    }),
  )
  await page.goto('/home?settings=wallet', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.economy-balance > strong')).toHaveText('Недоступно')
  await expect(page.getByLabel('Сумма Ауронов')).toHaveCount(0)
})

test('referral code reaches registration and survives email verification', async ({ page, request }) => {
  const inviter = await apiBot(request)
  const referral = await request
    .get('/api/economy/referrals', { headers: inviter.headers })
    .then((r) => r.json())
  const account = identity()
  const registered = page.waitForRequest(
    (r) => r.url().endsWith('/api/auth/register') && r.method() === 'POST',
  )
  await page.goto(`/register?ref=${encodeURIComponent(referral.code)}`, { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Ник', { exact: true }).fill(account.nickname)
  await page.getByLabel('Почта', { exact: true }).fill(account.email)
  await page.getByLabel('Пароль', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click()
  expect((await registered).postDataJSON().referralCode).toBe(referral.code)
  await page.getByLabel('Код из письма', { exact: true }).fill(await mailCode(page.request, account.email))
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await expect(async () => {
    const updated = await request
      .get('/api/economy/referrals', { headers: inviter.headers })
      .then((r) => r.json())
    expect(updated.counts.find((item: { status: string }) => item.status === 'pending')?.count).toBe(1)
  }).toPass({ timeout: 10_000 })
})

test('paid nickname uses one confirmed charge and updates the profile after reload', async ({ page }) => {
  const a = await apiBot(page.request)
  const wallet = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  fundQaWallet(a.user)
  const newNickname = identity().nickname
  await page.goto('/home?settings=profile', { waitUntil: 'domcontentloaded' })
  await page.getByRole('textbox', { name: 'Ник', exact: true }).fill(newNickname)
  await page.getByRole('button', { name: 'Изменить ник', exact: true }).click()
  await expect(
    page.getByText(`Изменить ник на ${newNickname} за ${wallet.nicknamePrice} Ауронов?`, { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Подтвердить смену ника', exact: true }).click()
  await expect(page.locator('.sheet__subtitle')).toHaveText(newNickname)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('textbox', { name: 'Ник', exact: true })).toHaveValue(newNickname)
  const updated = await page.request.get('/api/economy/wallet', { headers: a.headers }).then((r) => r.json())
  expect(updated.balance).toBe(wallet.balance + 1000 - wallet.nicknamePrice)
  const history = await page.request.get('/api/economy/history', { headers: a.headers }).then((r) => r.json())
  expect(history.entries.filter((e: { reason: string }) => e.reason === 'nickname')).toHaveLength(1)
})

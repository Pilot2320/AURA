import { expect, test } from '@playwright/test'
import { apiBot, assertFits, registerInBrowser } from './bots'

test('gateway and all four real services are healthy', async ({ request }) => {
  for (const service of ['auth', 'core', 'messaging', 'media']) {
    const response = await request.get(`/api/health/${service}`)
    expect(response.status(), service).toBe(200)
    expect(await response.json()).toMatchObject({ status: 'ok' })
  }
  expect((await request.get('/')).status()).toBe(200)
})

test('mobile registration, email verification and refresh survive a reload', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await registerInBrowser(page)
  await assertFits(page, '.home')
  const refresh = page.waitForResponse((response) => response.url().endsWith('/api/auth/refresh'))
  await page.reload({ waitUntil: 'domcontentloaded' })
  expect((await refresh).status()).toBe(200)
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\/home(?:\?|$)/)
})

test('two mobile bots exchange text and an uploaded photo over the real chat', async ({
  page,
  browser,
  request,
  browserName,
}) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  const guildResponse = await page.request.post('/api/guilds', {
    headers: a.headers,
    data: { name: 'QA мобильный клан', short: 'QA', kind: 'clan', scene: 'violet' },
  })
  expect(guildResponse.status(), await guildResponse.text()).toBe(201)
  const guild = await guildResponse.json()
  const invitation = await page.request.post(`/api/guilds/${guild.id}/invites`, { headers: a.headers })
  expect(invitation.ok(), await invitation.text()).toBeTruthy()
  const { code } = await invitation.json()
  const joined = await request.post(`/api/invites/${code}/accept`, { headers: b.headers })
  expect(joined.ok(), await joined.text()).toBeTruthy()
  const other = await browser.newContext({
    storageState: await request.storageState(),
    viewport: { width: 375, height: 667 },
    ignoreHTTPSErrors: true,
  })
  try {
    const receiver = await other.newPage()
    await page.goto(`/home/dm/${b.user.id}`, { waitUntil: 'domcontentloaded' })
    await receiver.goto(`https://localhost:18443/home/dm/${a.user.id}`, { waitUntil: 'domcontentloaded' })
    const input = page.getByRole('textbox', { name: 'Сообщение', exact: true })
    await expect(input).toBeVisible()
    await expect(receiver.getByRole('textbox', { name: 'Сообщение', exact: true })).toBeVisible()
    await input.fill('Проверка доставки от первого мобильного бота')
    await page.getByRole('button', { name: 'Отправить', exact: true }).click()
    await expect(
      receiver
        .locator('.chat__feed')
        .getByText('Проверка доставки от первого мобильного бота', { exact: true }),
    ).toBeVisible()
    await receiver
      .getByRole('textbox', { name: 'Сообщение', exact: true })
      .fill('Ответ второго бота без перезагрузки')
    await receiver.getByRole('button', { name: 'Отправить', exact: true }).click()
    await expect(
      page.locator('.chat__feed').getByText('Ответ второго бота без перезагрузки', { exact: true }),
    ).toBeVisible()
    await page.locator('input[type=file]').setInputFiles({
      name: 'qa-photo.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=',
        'base64',
      ),
    })
    await page.getByRole('button', { name: 'Отправить', exact: true }).click()
    const photo = receiver.locator('.msg__image').last()
    await expect(photo).toBeVisible()
    await expect.poll(() => photo.evaluate((node: HTMLImageElement) => node.naturalWidth)).toBeGreaterThan(0)
    if (browserName === 'chromium') {
      await test.step('circle travels through recording, real upload, messaging and recipient playback', async () => {
        await page.getByRole('button', { name: 'Записать кружок', exact: true }).click()
        const preview = page.locator('.composer video')
        await expect
          .poll(() => preview.evaluate((video: HTMLVideoElement) => video.currentTime))
          .toBeGreaterThan(1.5)
        const tracks = await preview.evaluateHandle((video: HTMLVideoElement) =>
          (video.srcObject as MediaStream).getTracks(),
        )
        await page.getByRole('button', { name: 'Отправить запись', exact: true }).click()
        const circle = receiver.getByRole('button', { name: 'Смотреть кружок', exact: true })
        await expect(circle).toBeVisible()
        await circle.click()
        const video = receiver.locator('.cnote video')
        await expect
          .poll(() => video.evaluate((node: HTMLVideoElement) => node.videoWidth))
          .toBeGreaterThan(0)
        await expect
          .poll(() => video.evaluate((node: HTMLVideoElement) => node.currentTime))
          .toBeGreaterThan(0.2)
        const brightness = await video.evaluate((node: HTMLVideoElement) => {
          const canvas = document.createElement('canvas')
          canvas.width = 64
          canvas.height = 64
          const ctx = canvas.getContext('2d')
          if (!ctx) throw new Error('Canvas context unavailable')
          ctx.drawImage(node, 0, 0, 64, 64)
          const pixels = ctx.getImageData(0, 0, 64, 64).data
          let sum = 0
          for (let i = 0; i < pixels.length; i += 4)
            sum += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)
          return sum / (64 * 64 * 3)
        })
        expect(brightness, 'Received circle must contain a decoded, non-black camera frame').toBeGreaterThan(
          5,
        )
        expect(
          await tracks.evaluate((items) => items.every((track) => track.readyState === 'ended')),
        ).toBeTruthy()
        await tracks.dispose()
        await expect(receiver.locator('.cnote')).toHaveCount(1)
      })
    }
    for (const width of [320, 390, 768, 932]) {
      await page.setViewportSize({ width, height: width === 932 ? 430 : 844 })
      await assertFits(page, '.chat')
      await assertFits(page, '.composer')
    }
  } finally {
    await other.close()
  }
})

test('profile and appearance settings fit phones and the narrow tablet content column', async ({ page }) => {
  await apiBot(page.request)
  for (const width of [900, 768, 320, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const section of ['profile', 'look']) {
      await page.goto(`/home?settings=${section}`, { waitUntil: 'domcontentloaded' })
      const form = page.locator(section === 'profile' ? '.profile-set' : '.look-preview')
      await expect(form).toBeVisible()
      const body = page.locator('.sheet__body')
      await expect(async () => {
        const dimensions = await body.evaluate((node) => ({
          width: node.clientWidth,
          content: node.scrollWidth,
        }))
        expect(dimensions.content, `${section} at ${width}px`).toBeLessThanOrEqual(dimensions.width + 1)
      }).toPass({ timeout: 3000 })
      await assertFits(page, section === 'profile' ? '.profile-set' : '.look-preview')
    }
  }
})

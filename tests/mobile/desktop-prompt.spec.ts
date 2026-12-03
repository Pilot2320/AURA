import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?desktop-prompt'
const windows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'
const mac =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15'
const android =
  'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'
const available = {
  version: '2.0.0',
  notes: '',
  windows: { version: '2.0.0', filename: 'AURA-setup.exe', url: '/desktop/AURA-setup.exe' },
  mac: { version: '1.0.0', filename: 'AURA.dmg', url: '/desktop/AURA.dmg' },
}

test.use({ userAgent: windows, isMobile: false, hasTouch: false, viewport: { width: 1024, height: 800 } })

test('предложение ждёт загрузку, открывает скачивание и запоминает закрытие', async ({ page }) => {
  let requests = 0
  await page.route('**/desktop/downloads', async (route) => {
    requests++
    await route.fulfill({ json: available })
  })
  await page.clock.install()
  await page.goto(fixture)
  await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
  const prompt = page.getByRole('complementary', { name: 'Доступно приложение AURA' })
  await expect(prompt).toHaveCount(0)
  expect(requests).toBe(0)
  await page.clock.runFor(8100)
  await expect(prompt).toBeVisible()
  await expect(prompt).toContainText('Windows, 64 бит')
  await page.screenshot({
    path: `tests/system/.state/desktop-prompt-${test.info().project.name}.png`,
    animations: 'disabled',
  })
  await prompt.getByRole('button', { name: 'Посмотреть приложение', exact: true }).click()
  await expect(prompt).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Скачать для Windows', exact: true })).toHaveAttribute(
    'href',
    '/desktop/AURA-setup.exe',
  )
  expect(requests).toBe(1)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
  await page.clock.runFor(8100)
  await expect(prompt).toHaveCount(0)
  expect(requests).toBe(1)
})

test('крестик работает при запрете хранилища, а плашка помещается в обеих темах', async ({ page }) => {
  await page.addInitScript(() => {
    const setItem = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'aura-desktop-prompt-dismissed') throw new Error('Storage disabled')
      setItem.call(this, key, value)
    }
  })
  await page.route('**/desktop/downloads', (route) => route.fulfill({ json: available }))
  await page.clock.install()
  await page.goto(fixture)
  await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
  await page.clock.runFor(8100)
  const prompt = page.getByRole('complementary', { name: 'Доступно приложение AURA' })
  await expect(prompt).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(prompt).toHaveCSS('animation-name', 'none')
  for (const theme of ['light', 'dark']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    for (const width of [768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 })
      const bounds = await prompt.boundingBox()
      expect(bounds?.x).toBeGreaterThanOrEqual(0)
      expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(width)
      expect(await prompt.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(prompt).toHaveCount(0)
  await page.setViewportSize({ width: 1024, height: 800 })
  await expect(prompt).toBeVisible()
  await prompt.getByRole('button', { name: 'Закрыть предложение приложения', exact: true }).click()
  await expect(prompt).toHaveCount(0)
})

test('плашка скрыта внутри приложения', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'auraDesktop', { value: { __installed: true } }),
  )
  let requests = 0
  await page.route('**/desktop/downloads', (route) => {
    requests++
    return route.fulfill({ json: available })
  })
  await page.clock.install()
  await page.goto(fixture)
  await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
  await page.clock.runFor(9000)
  await expect(page.locator('.desktop-prompt')).toHaveCount(0)
  expect(requests).toBe(0)
})

test('отсутствующая сборка или ошибка сервиса не вызывают предложение', async ({ page }) => {
  let failed = false
  await page.route('**/desktop/downloads', (route) =>
    failed ? route.fulfill({ status: 503 }) : route.fulfill({ json: { ...available, windows: null } }),
  )
  await page.clock.install()
  for (const error of [false, true]) {
    failed = error
    const response = page.waitForResponse('**/desktop/downloads')
    await page.goto(fixture)
    await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
    await page.clock.runFor(8100)
    await response
    await expect(page.locator('.desktop-prompt')).toHaveCount(0)
  }
})

test.describe('macOS', () => {
  test.use({ userAgent: mac })
  test('плашка указывает Apple Silicon и переходит к сборке Mac', async ({ page }) => {
    await page.route('**/desktop/downloads', (route) => route.fulfill({ json: available }))
    await page.clock.install()
    await page.goto(fixture)
    await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
    await page.clock.runFor(8100)
    await expect(page.locator('.desktop-prompt')).toContainText('macOS, Apple Silicon')
    await page.getByRole('button', { name: 'Посмотреть приложение', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Скачать для Mac', exact: true })).toBeVisible()
  })
})

test.describe('Android', () => {
  test.use({ userAgent: android, hasTouch: true, viewport: { width: 390, height: 844 } })

  test('показывает APK из каталога и открывает его в разделе скачивания', async ({ page }) => {
    const apk = { version: '0.1.0', filename: 'AURA.apk', url: '/desktop/AURA.apk' }
    await page.route('**/desktop/downloads', (route) =>
      route.fulfill({ json: { ...available, android: apk } }),
    )
    await page.clock.install()
    await page.goto(fixture)
    await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
    await page.clock.runFor(8100)
    const prompt = page.getByRole('complementary', { name: 'Доступно приложение AURA' })
    await expect(prompt).toContainText('Windows, 64 бит · macOS, Apple Silicon · Android')
    expect(await prompt.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    await prompt.getByRole('button', { name: 'Посмотреть приложение', exact: true }).click()
    await expect(page.getByRole('link', { name: 'Скачать для Android', exact: true })).toHaveAttribute(
      'href',
      apk.url,
    )
  })
})

test.describe('клиент Android', () => {
  test.use({ userAgent: `${android} AURAAndroid/1`, viewport: { width: 390, height: 844 } })

  test('не предлагает установить уже открытый клиент', async ({ page }) => {
    await page.clock.install()
    await page.goto(fixture)
    await expect(page.getByRole('heading', { name: 'Приложение AURA', exact: true })).toBeVisible()
    await page.clock.runFor(8100)
    await expect(page.locator('.desktop-prompt')).toHaveCount(0)
  })
})

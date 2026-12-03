import { expect, test } from '@playwright/test'

const preview = '/tests/privacy/preview.html'
const cookieKey = 'aura-cookie-notice-version'

test('public legal documents open without a session and fit narrow screens', async ({ page }) => {
  const apiRequests: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url())
  })
  await page.goto('/legal/privacy')
  await page.getByRole('button', { name: 'Понятно', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Политика обработки данных', exact: true })).toBeVisible()
  await expect(page.getByLabel('Статус документа')).toContainText('Проект для согласования')
  await expect(page.getByRole('article')).toContainText('Челышев Кирилл Игоревич')
  await expect(page.getByRole('article')).toContainText('Голосовые сообщения и видеокружки')
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    for (const theme of ['dark', 'light']) {
      await page.locator('html').evaluate((element, value) => {
        element.dataset.theme = value
      }, theme)
      const bounds = await page.locator('.legal-page').evaluate((element) => ({
        client: element.clientWidth,
        scroll: element.scrollWidth,
      }))
      expect(bounds.scroll).toBeLessThanOrEqual(bounds.client + 1)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('html').evaluate((element) => {
    element.dataset.theme = 'dark'
  })
  await page.screenshot({ path: `tests/system/.state/legal-${test.info().project.name}.png` })
  const popupPromise = page.waitForEvent('popup')
  await page
    .getByRole('navigation', { name: 'Документы AURA' })
    .getByRole('link', { name: 'Cookies', exact: true })
    .click()
  const popup = await popupPromise
  await expect(popup.getByRole('heading', { name: 'Cookies и локальные данные', exact: true })).toBeVisible()
  await popup.close()
  await page.goto('/legal/missing')
  await expect(page.getByRole('heading', { name: 'Документ не найден' })).toBeVisible()
  expect(apiRequests).toEqual([])
})

test('separate agreements start unchecked and document links preserve their state', async ({ page }) => {
  const writes: string[] = []
  page.on('request', (request) => {
    if (request.method() === 'POST') writes.push(request.url())
  })
  await page.goto(preview)
  await page.getByRole('button', { name: 'Понятно', exact: true }).click()
  const terms = page.getByRole('checkbox', { name: 'Принятие условий использования' })
  const data = page.getByRole('checkbox', { name: 'Согласие на обработку данных' })
  await expect(terms).not.toBeChecked()
  await expect(data).not.toBeChecked()
  await page.getByRole('button', { name: 'Проверить подтверждения' }).click()
  await expect(page.getByText('Для продолжения нужны оба подтверждения.')).toBeVisible()
  await terms.focus()
  await page.keyboard.press('Space')
  await expect(terms).toBeChecked()
  await expect(data).not.toBeChecked()
  const popupPromise = page.waitForEvent('popup')
  await page.getByRole('link', { name: 'Открыть отдельное согласие', exact: true }).click()
  const popup = await popupPromise
  await expect(
    popup.getByRole('heading', { name: 'Согласие на обработку данных', exact: true }),
  ).toBeVisible()
  await popup.close()
  await expect(data).not.toBeChecked()
  await page.getByText('Согласие на обработку данных', { exact: true }).click()
  await page.getByRole('button', { name: 'Проверить подтверждения' }).click()
  await expect(page.getByRole('status')).toContainText('Это предпросмотр')
  await expect(terms).toBeChecked()
  expect(writes).toEqual([])
  await page.screenshot({ path: `tests/system/.state/legal-agreements-${test.info().project.name}.png` })
})

test('cookie information remembers its version, syncs tabs and survives blocked storage', async ({
  page,
  context,
}) => {
  await page.goto(preview)
  const second = await context.newPage()
  await second.goto(preview)
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    const notice = page.getByRole('complementary', { name: 'Cookies и настройки браузера' })
    const bounds = await notice.boundingBox()
    if (!bounds) throw new Error('Уведомление о cookies отсутствует')
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.y).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height)
    expect(await notice.evaluate((element) => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(
      1,
    )
  }
  await page.screenshot({ path: `tests/system/.state/cookie-notice-${test.info().project.name}.png` })
  await page.getByRole('button', { name: 'Понятно', exact: true }).click()
  await expect(second.getByRole('complementary', { name: 'Cookies и настройки браузера' })).toHaveCount(0)
  await second.close()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Понятно', exact: true })).toHaveCount(0)
  await page.evaluate((key) => localStorage.setItem(key, 'old-version'), cookieKey)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Понятно', exact: true })).toBeVisible()
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('Blocked storage')
      },
    })
  })
  await page.reload()
  await page.getByRole('button', { name: 'Понятно', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Понятно', exact: true })).toHaveCount(0)
})

test('privacy settings expose contacts, device information and reopening the notice', async ({ page }) => {
  await page.goto('/tests/mobile/fixture.html?privacy&settings=privacy')
  const dialog = page.getByRole('dialog', { name: 'Настройки' })
  await expect(dialog.getByRole('heading', { name: 'Конфиденциальность', exact: true })).toBeVisible()
  await expect(dialog.getByText('Челышев Кирилл Игоревич', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('link', { name: 'Написать оператору' })).toHaveAttribute(
    'href',
    'mailto:safonoff.business.team@gmail.com',
  )
  await expect(dialog.getByRole('button', { name: 'К удалению аккаунта', exact: true })).toBeAttached()
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    const overflow = await page
      .locator('.sheet__scroll')
      .evaluate((element) => element.scrollWidth - element.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  }
  await dialog.getByRole('button', { name: 'Показать уведомление' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(page.getByRole('complementary', { name: 'Cookies и настройки браузера' })).toBeVisible()
  const bounds = await page.locator('.cookie-notice').boundingBox()
  if (!bounds) throw new Error('Уведомление о cookies отсутствует')
  expect(bounds.x).toBeGreaterThanOrEqual(0)
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(768)
})

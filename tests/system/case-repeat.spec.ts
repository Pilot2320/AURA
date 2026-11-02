import { expect, test } from '@playwright/test'
import { apiBot } from './bots'
import { fundQaWallet } from './economyFixtures'

test('case animation uses the saved award; another opening requires a new explicit purchase', async ({
  page,
}) => {
  const a = await apiBot(page.request)
  fundQaWallet(a.user)
  const openings: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' && /\/shop\/cases\/[^/]+\/open$/.test(r.url()))
      openings.push(r.headers()['idempotency-key'] ?? '')
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/shop?tab=cases', { waitUntil: 'domcontentloaded' })
  const box = page.locator('.shop-case').first()
  await expect(box).toBeVisible()
  await expect(box).not.toContainText('%')
  await box.getByRole('button', { name: 'Состав и открытие', exact: true }).click()
  await expect(page.getByRole('dialog')).not.toContainText('%')
  const response = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/cases\/[^/]+\/open$/.test(r.url()),
  )
  await page.getByRole('button', { name: 'Открыть кейс', exact: true }).click()
  const award = await (await response).json()
  await expect(page.locator('.shop-reveal')).toHaveAttribute('data-award-id', award.item.id)
  await expect(page.locator('.case-reel')).toBeVisible()
  const skip = page.getByRole('button', { name: 'Показать награду', exact: true })
  if (await skip.isVisible()) await skip.click()
  await expect(page.locator('.case-reel')).toHaveAttribute('data-finished', 'true')
  const center = await page.locator('.case-reel__card').nth(20).boundingBox(),
    window = await page.locator('.case-reel__window').boundingBox()
  if (!center || !window) throw new Error('Reel geometry missing')
  expect(Math.abs(center.x + center.width / 2 - window.x - window.width / 2)).toBeLessThan(2)
  expect(openings).toHaveLength(1)
  await page.getByRole('button', { name: 'Открыть ещё раз', exact: true }).click()
  expect(openings).toHaveLength(1)
  await expect(page.locator('.shop-repeat-confirm')).toContainText('отдельная покупка')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const next = page.waitForResponse(
    (r) => r.request().method() === 'POST' && /\/cases\/[^/]+\/open$/.test(r.url()),
  )
  await page.getByRole('button', { name: 'Подтвердить новое открытие', exact: true }).click()
  expect((await next).ok()).toBe(true)
  await expect(page.locator('.case-reel')).toHaveAttribute('data-finished', 'true')
  expect(openings).toHaveLength(2)
  expect(openings[0]).not.toBe(openings[1])
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  const inv = await page.request.get('/api/shop/inventory', { headers: a.headers }).then((r) => r.json())
  expect(inv.items).toHaveLength(2)
})

import { expect, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'

test('collection previews authored packs without buying or equipping; normal users cannot publish', async ({
  page,
}, info) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await apiBot(page.request)
  const audio: string[] = [],
    writes: string[] = []
  page.on('request', (r) => {
    if (/\/assets\/aura\/.*\.wav/.test(r.url())) audio.push(r.url())
    if (['POST', 'PUT'].includes(r.method()) && /\/api\/shop\//.test(r.url())) writes.push(r.url())
  })
  await page.goto('/shop/collection', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.collection-pack')).toHaveCount(20)
  await page.getByRole('button', { name: /Неоновый город/ }).click()
  await expect(page.locator('.collection-character')).toHaveCount(32)
  expect(audio).toEqual([])
  await page.locator('[data-collection-id="cyberpunk/legendary/piglet"]').click()
  await expect(page.locator('svg[data-collection-skin="cyberpunk/legendary/piglet"]')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Добавить в магазин', exact: true })).toHaveCount(0)
  await expect(page.getByRole('dialog')).toContainText('пока не опубликован')
  await page.getByRole('button', { name: 'Прыгнуть', exact: true }).click()
  await expect(page.locator('svg[data-action="jump"]')).toBeVisible()
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  expect(writes).toEqual([])
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await assertFits(page, '.shop-main')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: `tests/system/.state/collection-new-${info.project.name}.png` })
  await page.goto('/shop/pets/editor', { waitUntil: 'domcontentloaded' })
  await expect(page.getByRole('heading', { name: 'Доступ ограничен', exact: true })).toBeVisible()
})
test('base collection links to real server products and keeps ownership in the shop', async ({ page }) => {
  await apiBot(page.request)
  await page.goto('/shop/collection', { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: /Профессии и костюмы/ }).click()
  await page.locator('[data-collection-id="default/rare/kitten"]').click()
  await page.getByRole('link', { name: 'Открыть магазин', exact: true }).click()
  await expect(page.locator('[data-item-id]')).toHaveCount(1)
  await expect(page.locator('[data-item-id="pet-kitten-blue"] .shop-ownership')).toHaveCount(0)
  await expect(page.locator('[data-item-id="pet-kitten-blue"] img')).toHaveAttribute(
    'src',
    /\/assets\/aura\/v1\/packs\/default\/rare\/kitten\/portrait.png/,
  )
})

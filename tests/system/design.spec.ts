import { expect, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'

test('appearance collection fits themes without changing real equipment and disposes the global scene', async ({
  page,
}, info) => {
  await apiBot(page.request)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const writes: string[] = [],
    missing: string[] = []
  page.on('request', (r) => {
    if (r.method() !== 'GET' && /\/api\/shop\//.test(r.url())) writes.push(r.url())
  })
  page.on('response', (r) => {
    if (r.status() >= 400 && /\/assets\//.test(r.url())) missing.push(r.url())
  })
  await page.goto('/shop/appearance', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.design-card')).toHaveCount(24)
  for (const [id, animated] of [
    ['graphite-still', false],
    ['polar-porcelain', false],
    ['polar-aurora', true],
    ['ink-dragon', true],
  ] as const) {
    await page.locator(`[data-design-id="theme-aura-${id}"]`).click()
    await page.getByRole('button', { name: 'Примерить тему', exact: true }).click()
    await expect(page.locator('html')).toHaveAttribute('data-aura-theme', id)
    await expect(page.locator('.aura-theme-scene')).toHaveCount(1)
    await expect(page.locator('.aura-theme-scene canvas')).toHaveCount(animated ? 1 : 0)
  }
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await assertFits(page, '.shop-main')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: `tests/system/.state/design-fitting-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Завершить примерку', exact: true }).click()
  await expect(page.locator('.aura-theme-scene')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-aura-theme')
  expect(writes).toEqual([])
  expect(missing).toEqual([])
})
test('all frame and avatar series use originals/posters; normal users never get fictional purchase controls', async ({
  page,
}) => {
  await apiBot(page.request)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/shop/appearance', { waitUntil: 'domcontentloaded' })
  await page.getByRole('tab', { name: 'Рамки', exact: true }).click()
  await expect(page.locator('.design-card')).toHaveCount(24)
  await page.locator('[data-design-id="aura-frame-default-mythic"]').click()
  await expect(page.getByRole('dialog')).toContainText('Мифический')
  await expect(page.locator('dialog .aura-profile-art__frame')).toHaveAttribute(
    'src',
    /posters\/aura-frame-default-mythic.png$/,
  )
  await expect(page.getByRole('button', { name: 'Добавить в магазин', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await page.getByRole('tab', { name: 'Аватары', exact: true }).click()
  await page.locator('[data-design-id="aura-avatar-default-rare"]').click()
  await expect(page.locator('dialog .aura-profile-art__avatar')).toHaveAttribute(
    'src',
    /posters\/aura-avatar-default-rare.png$/,
  )
  await expect(page.getByRole('dialog')).toContainText('пока не поддерживает')
  await expect(page.getByRole('link', { name: 'Открыть магазин', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await page.getByRole('tab', { name: 'Темы', exact: true }).click()
  await page.getByRole('button', { name: 'Дальше', exact: true }).click()
  await expect(page.locator('.design-card')).toHaveCount(1)
})

import { expect, test } from '@playwright/test'

test('all themes keep one global scene under StrictMode and restore the base palette', async ({ page }) => {
  test.slow()
  await page.goto('/tests/mobile/design.html')
  await expect(page.locator('select option')).toHaveCount(27)
  const ids = await page
    .locator('select option')
    .evaluateAll((nodes) => nodes.slice(1).map((n) => (n as HTMLOptionElement).value))
  expect(ids).toHaveLength(26)
  for (const id of ids) {
    await page.getByLabel('Тема проверки').selectOption(id)
    await expect(page.locator('html')).toHaveAttribute('data-aura-theme', id)
    await expect(page.locator('.aura-theme-scene')).toHaveCount(1)
  }
  await page.getByRole('button', { name: 'Снять тему', exact: true }).click()
  await expect(page.locator('.aura-theme-scene')).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveAttribute('data-aura-theme')
})

test('winter scene uses the small background and drops its canvas when motion is reduced', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/tests/mobile/design.html')
  await page.getByLabel('Тема проверки').selectOption('winter-express')
  const art = page.locator('.aura-theme-scene__art')
  await expect(art).toHaveCSS('background-image', /winter-express-small\.jpg/)
  const canvas = page.locator('canvas[data-winter-motion]')
  const track = page.locator('.aura-winter-track')
  await expect(track).toBeVisible()
  expect((await track.boundingBox())?.y).toBeGreaterThan(844 * 0.85)
  await expect(canvas).toHaveCount(1)
  expect(await canvas.evaluate((node: HTMLCanvasElement) => node.width * node.height)).toBeLessThanOrEqual(
    390 * 844,
  )

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(canvas).toHaveCount(0)
  await expect(art).toHaveCount(1)
  await expect(track).toBeVisible()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect(canvas).toHaveCount(1)
  await page.getByRole('button', { name: 'Снять тему', exact: true }).click()
  await expect(canvas).toHaveCount(0)
})
test('original profile frames preserve photo geometry at 24–128 px and use static posters for reduced motion', async ({
  page,
}, info) => {
  await page.goto('/tests/mobile/design.html')
  for (const size of [24, 32, 48, 64, 128]) {
    const avatar = page.locator(`[data-face-size="${size}"]`)
    const photo = await avatar.locator('.aura-profile-art__photo').boundingBox(),
      face = await avatar.boundingBox(),
      frame = await avatar.locator('.aura-profile-art__frame').boundingBox()
    if (!photo || !face || !frame) throw new Error('Missing artwork')
    expect(Math.abs(photo.width - size)).toBeLessThan(1)
    expect(Math.abs(photo.x - face.x)).toBeLessThan(1)
    expect(frame.width).toBeGreaterThan(size * 1.5)
    expect(await avatar.evaluate((el) => getComputedStyle(el).overflow)).toBe('visible')
    expect(await avatar.evaluate((el) => getComputedStyle(el, '::after').zIndex)).toBe('4')
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const narrow = await page.locator('[data-narrow-frame] .aura-profile-art').boundingBox()
  if (!narrow) throw new Error('Missing narrow artwork')
  expect(narrow.width).toBe(112)
  expect(Math.abs(narrow.height - narrow.width)).toBeLessThan(1)
  await expect(page.locator('.aura-profile-art__frame').first()).toHaveAttribute('src', /posters\/.*\.png$/)
  await page.screenshot({ path: `test-results/mobile/profile-art-${info.project.name}.png` })
})
test('case editor accepts percentages, preserves untouched server weights and rejects an incomplete total', async ({
  page,
}) => {
  await page.goto('/tests/mobile/design.html?case-editor')
  await expect(page.getByRole('textbox', { name: 'Шанс 1, %', exact: true })).toHaveValue('25')
  await page.getByRole('button', { name: 'Проверить изменения', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить сохранение кейса', exact: true }).click()
  await expect(page.locator('[data-saved]')).toContainText('"weight":1')
  await page.getByRole('button', { name: 'Вернуться к форме', exact: true }).click()
  await page.getByRole('textbox', { name: 'Шанс 1, %', exact: true }).fill('40')
  await page.getByRole('button', { name: 'Проверить изменения', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('100%')
  await page.getByRole('textbox', { name: 'Шанс 2, %', exact: true }).fill('60')
  await page.getByRole('button', { name: 'Проверить изменения', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить сохранение кейса', exact: true }).click()
  await expect(page.locator('[data-saved]')).toContainText('"weight":40000000')
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.locator('main').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  }
})

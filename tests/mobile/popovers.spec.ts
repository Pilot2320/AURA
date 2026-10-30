import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?settings&controls'

test('палитра не обрезается прокруткой настроек и Escape закрывает только её', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(fixture)
  await page.getByRole('button', { name: 'Цвет ника:' }).click()
  const palette = page.getByRole('dialog', { name: 'Цвет ника', exact: true })
  await expect(palette).toBeVisible()
  const box = await palette.boundingBox()
  expect(box?.x).toBeGreaterThanOrEqual(8)
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(312)
  await palette.getByRole('button', { name: '#ffd36e', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Цвет ника: #ffd36e', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Цвет ника:' }).click()
  await page.keyboard.press('Escape')
  await expect(palette).toBeHidden()
  await expect(page.locator('.sheet')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('.sheet')).toBeHidden()
})

test('список остаётся над клавиатурой и не закрывает настройки по Escape', async ({ page }) => {
  await page.addInitScript(() => {
    const viewport = new EventTarget()
    Object.assign(viewport, { height: 800, width: 390, offsetTop: 0, offsetLeft: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(fixture)
  await page.getByRole('combobox', { name: 'Тестовый список' }).click()
  await page.evaluate(() => {
    Object.assign(window.visualViewport as object, { height: 420, offsetTop: 24 })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  })
  const list = page.getByRole('listbox', { name: 'Тестовый список' })
  await expect(list).toBeVisible()
  await expect(async () => {
    const box = await list.boundingBox()
    expect(box?.y).toBeGreaterThanOrEqual(31)
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(437)
  }).toPass()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('combobox')).toHaveText('Вариант 20')
  await page.getByRole('combobox').click()
  await page.keyboard.press('Escape')
  await expect(list).toBeHidden()
  await expect(page.locator('.sheet')).toBeVisible()
})

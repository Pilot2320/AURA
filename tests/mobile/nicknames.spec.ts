import { expect, test } from '@playwright/test'

test('длинные ники с оформлением помещаются рядом со значками, временем и действиями', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/tests/mobile/fixture.html?nicknames')
  const title = page.locator('.chat__title')
  const name = title.locator('.nick__text')
  const fullName = 'ОченьДлинныйНикДляПроверкиПереноса'
  await name.waitFor({ state: 'attached', timeout: 20_000 })
  await expect(name).toHaveAttribute('title', fullName)
  expect(await name.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true)
  await expect(title.getByRole('img', { name: 'Корона' })).toBeVisible()
  const call = page.getByRole('button', { name: 'Позвонить', exact: true })
  const callFits = await call.evaluate((element) => {
    const button = element.getBoundingClientRect()
    const header = element.closest('.chat__head')?.getBoundingClientRect()
    return !!header && button.width >= 44 && button.left >= header.left && button.right <= header.right
  })
  expect(callFits).toBe(true)
  await expect(page.locator('.msg__meta time')).toBeVisible()
  await expect(page.locator('.msg__quote-text')).toBeVisible()
  await expect(page.locator('.person__nick .nick__text')).toHaveText('ДругойДлинныйНикВнутриКлана2026')
  await expect(page.locator('.vtile__me')).toBeVisible()

  const profileName = page.locator('.pcard__nick .nick__text')
  await expect(profileName).toHaveText(fullName)
  const profileLayout = await profileName.evaluate((element) => {
    const range = document.createRange()
    range.selectNodeContents(element)
    return { lines: range.getClientRects().length, overflow: element.scrollWidth - element.clientWidth }
  })
  expect(profileLayout.lines).toBeGreaterThan(1)
  expect(profileLayout.overflow).toBeLessThanOrEqual(1)
  await expect(page.locator('.pcard__nick').getByRole('img', { name: 'Корона' })).toBeVisible()

  const labels = ['.chat__head', '.msg__meta', '.msg__quote', '.friend__text', '.person__nick', '.vtile']
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [412, 915],
    [844, 390],
  ] as const) {
    await page.setViewportSize({ width, height })
    for (const selector of labels) {
      const container = page.locator(selector)
      expect(
        await container.evaluate((element) => element.scrollWidth - element.clientWidth),
        `${selector} at ${width}px`,
      ).toBeLessThanOrEqual(1)
    }
  }
})

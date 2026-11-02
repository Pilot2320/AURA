import { expect, test } from '@playwright/test'

test('кнопки сохраняют размер, шрифт и границы, окно прокручивается одним слоем', async ({ page }, info) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/tests/mobile/fixture.html?quality')
  const controls = page.locator('#quality-controls')
  const sizes = await controls.locator('[data-size]').evaluateAll((rows) =>
    rows.map((row) => {
      const buttons = [...row.querySelectorAll('button')]
      return buttons.map((button) => ({
        family: getComputedStyle(button).fontFamily,
        font: getComputedStyle(button).fontSize,
        height: button.getBoundingClientRect().height,
        right: button.getBoundingClientRect().right,
        fits: button.scrollWidth <= button.clientWidth + 1,
      }))
    }),
  )
  for (const row of sizes) {
    expect(new Set(row.map((b) => b.family)).size).toBe(1)
    expect(new Set(row.map((b) => b.font)).size).toBe(1)
    for (const button of row) {
      expect(button.height).toBeGreaterThanOrEqual(44)
      expect(button.right).toBeLessThanOrEqual(321)
      expect(button.fits).toBe(true)
    }
  }
  await page.getByRole('button', { name: 'Состав и подтверждение', exact: true }).click()
  const body = page.locator('.shop-dialog__body')
  await expect(body).toBeVisible()
  const scrolls = await page.getByRole('dialog').evaluate((dialog) =>
    [...dialog.querySelectorAll('*')]
      .filter((el) => {
        const style = getComputedStyle(el)
        return /auto|scroll/.test(style.overflowY) && el.scrollHeight > el.clientHeight + 1
      })
      .map((el) => el.className),
  )
  expect(scrolls).toEqual(['shop-dialog__body'])
  expect(await body.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe('thin')
  await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect(page.getByRole('button', { name: 'Подтвердить выбор', exact: true })).toBeInViewport()
  await expect(page.getByRole('button', { name: 'Закрыть', exact: true })).toBeInViewport()
  await page.screenshot({ path: `test-results/mobile/quality-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Подтвердить выбор', exact: true }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(
    await controls
      .getByRole('button', { name: 'Основная', exact: true })
      .first()
      .evaluate((el) => getComputedStyle(el).transitionDuration),
  ).toBe('0s')
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(await controls.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
})

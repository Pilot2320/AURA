import { expect, type Page, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?dm-grid'

async function checkGrid(page: Page) {
  const metrics = await page.locator('.dm').evaluateAll((rows) =>
    rows.map((row) => {
      const bounds = (selector: string) => {
        const element = row.querySelector(selector)
        if (!element) throw new Error(`Missing ${selector}`)
        const rect = element.getBoundingClientRect()
        return {
          x: rect.x,
          y: rect.y,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        }
      }
      return {
        height: row.getBoundingClientRect().height,
        width: row.clientWidth,
        content: row.scrollWidth,
        avatar: bounds('.dm__avatar > .avatar'),
        cell: bounds('.dm__avatar'),
        text: bounds('.dm__text'),
        status: bounds('.avatar__presence'),
        meta: bounds('.dm__meta'),
      }
    }),
  )
  expect(metrics.length).toBeGreaterThan(0)
  const first = metrics[0]
  if (!first) throw new Error('Missing first row')
  for (const row of metrics) {
    expect(row.height).toBeCloseTo(76, 0)
    expect(row.text.x).toBeCloseTo(first.text.x, 1)
    expect(row.avatar.x).toBeCloseTo(first.avatar.x, 1)
    expect(row.avatar.width).toBeCloseTo(36, 1)
    expect(row.avatar.height).toBeCloseTo(36, 1)
    expect(row.status.x).toBeCloseTo(first.status.x, 1)
    expect(row.status.y - row.avatar.y).toBeCloseTo(first.status.y - first.avatar.y, 1)
    expect(row.cell.width).toBe(60)
    expect(row.cell.height).toBe(60)
    expect(row.content).toBeLessThanOrEqual(row.width + 1)
    expect(row.text.right).toBeLessThanOrEqual(row.meta.x)
  }
  const art = await page.locator('.dm__avatar .aura-profile-art').evaluateAll((items) =>
    items.map((item) => {
      const cell = item.closest('.dm__avatar')?.getBoundingClientRect()
      const rect = item.getBoundingClientRect()
      return (
        !!cell &&
        rect.left >= cell.left - 1 &&
        rect.right <= cell.right + 1 &&
        rect.top >= cell.top - 1 &&
        rect.bottom <= cell.bottom + 1
      )
    }),
  )
  expect(art.length).toBeGreaterThan(0)
  expect(art.every(Boolean)).toBe(true)
}

test('личные сообщения сохраняют сетку с фото, рамками и всеми индикаторами', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(fixture)
  await expect(page.locator('.dm')).toHaveCount(6)
  await expect(page.locator('.dm .avatar .aura-profile-art')).toHaveCount(4)
  await expect(page.locator('.dm__unread', { hasText: '99+' })).toBeVisible()
  const styledRow = page.locator('.dm').filter({ hasText: 'ОченьДлинныйНикДляПроверкиКолонки' })
  await expect(styledRow.getByRole('img', { name: 'Корона' })).toBeVisible()
  await expect(styledRow.getByText('DEV', { exact: true })).toBeVisible()
  for (const theme of ['dark', 'light']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    for (const width of [240, 280, 320, 390]) {
      await page.locator('[data-dm-grid]').evaluate((element, value) => {
        ;(element as HTMLElement).style.width = `${value}px`
      }, width)
      await checkGrid(page)
      expect(
        await styledRow.locator('.nick__text').evaluate((name) => name.scrollWidth > name.clientWidth),
      ).toBe(true)
    }
  }
  await page.locator('[data-dm-grid]').evaluate((element) => {
    ;(element as HTMLElement).style.width = '280px'
  })
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.getByRole('complementary', { name: 'Личные сообщения', exact: true }).screenshot({
    path: `tests/system/.state/dm-grid-${test.info().project.name}.png`,
    animations: 'disabled',
  })
})

test('подсветка выбранной переписки и поиск сохраняют выравнивание', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto(fixture)
  await expect(page.locator('.dm')).toHaveCount(6)
  await page.locator('.dm').nth(3).click()
  await expect(page.locator('.dm .dms__plate')).toHaveCount(1)
  await checkGrid(page)
  await page.getByRole('textbox', { name: 'Найти переписку', exact: true }).fill('ФотоСрамкой')
  await expect(page.locator('.dm')).toHaveCount(1)
  const first = await page.locator('.dm__text').boundingBox()
  await page.getByRole('textbox', { name: 'Найти переписку', exact: true }).clear()
  await expect(page.locator('.dm')).toHaveCount(6)
  const match = await page.locator('.dm__text').filter({ hasText: 'ФотоСрамкой' }).boundingBox()
  expect(match?.x).toBeCloseTo(first?.x ?? -1, 1)
})

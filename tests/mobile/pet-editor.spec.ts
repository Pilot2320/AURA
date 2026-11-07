import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?pet-editor'
test('мастерская: рисование, история текущего кадра, экспорт и импорт проекта', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(fixture)
  const canvas = page.locator('.pet-pixel-canvas')
  await canvas.focus()
  await page.keyboard.press(' ')
  const pixel = () =>
    canvas.evaluate((el) =>
      Array.from((el as HTMLCanvasElement).getContext('2d')?.getImageData(5, 5, 1, 1).data ?? []),
    )
  await expect.poll(pixel).toEqual([184, 180, 189, 255])
  await page.getByTitle('Отменить действие', { exact: true }).click()
  await expect.poll(pixel).toEqual([0, 0, 0, 0])
  await page.getByRole('button', { name: 'Новый кадр', exact: true }).click()
  await expect(page.getByTitle('Отменить действие', { exact: true })).toBeDisabled()
  await canvas.focus()
  await page.keyboard.press(' ')
  await expect.poll(pixel).toEqual([184, 180, 189, 255])
  await page.getByRole('button', { name: 'Кадр 1', exact: true }).click()
  await expect.poll(pixel).toEqual([0, 0, 0, 0])
  await expect(page.getByTitle('Отменить действие', { exact: true })).toBeDisabled()
  await page.getByRole('button', { name: 'Скачать проект', exact: true }).click()
  await page.getByRole('textbox', { name: 'Имя питомца', exact: true }).fill('Проверочный кот')
  const downloading = page.waitForEvent('download')
  await page.getByRole('dialog').getByRole('button', { name: 'Скачать проект', exact: true }).click()
  const download = await downloading
  const path = await download.path()
  if (!path) throw new Error('Download missing')
  const project = JSON.parse(readFileSync(path, 'utf8'))
  expect(project.animations.idle).toHaveLength(2)
  expect(project.animations.idle[1].grid[0][0]).toBe('#b8b4bd')
  expect(Object.keys(project.animations)).toEqual(['idle', 'walk', 'voice', 'sleep'])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Кадр 2', exact: true })).toBeVisible()
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{bad') })
  await expect(page.getByRole('status')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Кадр 2', exact: true })).toBeVisible()
  await page.locator('input[type=file]').setInputFiles(path)
  await page
    .locator('.pet-workspace')
    .screenshot({ path: `test-results/mobile/editor-${info.project.name}.png` })
})
test('холст принимает касание и мастерская помещается на 320–768 px', async ({ page }) => {
  await page.goto(fixture)
  const canvas = page.locator('.pet-pixel-canvas')
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await canvas.scrollIntoViewIfNeeded()
    const size = await page
      .locator('.pet-workspace')
      .evaluate((el) => ({ width: el.clientWidth, content: el.scrollWidth }))
    expect(size.content).toBeLessThanOrEqual(size.width + 1)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await canvas.scrollIntoViewIfNeeded()
  const box = await canvas.boundingBox()
  if (!box) throw new Error('Canvas missing')
  await page.touchscreen.tap(box.x + box.width / 64, box.y + box.height / 72)
  await expect
    .poll(() =>
      canvas.evaluate((el) =>
        Array.from((el as HTMLCanvasElement).getContext('2d')?.getImageData(5, 5, 1, 1).data ?? []),
      ),
    )
    .toEqual([184, 180, 189, 255])
})

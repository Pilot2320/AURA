import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?my-look'

test('мой образ различает свой аватар, магазинный предмет и снятие', async ({ page }) => {
  await page.goto(fixture)
  const look = page.getByRole('region', { name: 'Мой образ', exact: true })
  const avatar = look.getByRole('article', { name: 'Аватар', exact: true })
  await expect(avatar).toContainText('Загруженное фото')
  await expect(look.getByText('Загруженный баннер профиля', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Надеть тестовый аватар', exact: true }).click()
  await expect(look.getByText('Аватар из инвентаря', { exact: true })).toBeVisible()
  await expect(avatar).toContainText('После снятия появится загруженное фото.')
  await expect(look.locator('.my-look__identity .aura-profile-art__avatar')).toBeVisible()
  await avatar.getByRole('button', { name: 'Снять', exact: true }).click()
  await expect(avatar).toContainText('Загруженное фото')
  await expect(look.locator('.my-look__identity .avatar__img')).toHaveAttribute('src', '/favicon.svg')
  await avatar.getByRole('button', { name: 'Выбрать', exact: true }).click()
  await expect(page.locator('[data-look-choice]')).toHaveText('avatar')
  await look.getByRole('button', { name: 'Все мои предметы', exact: true }).click()
  await expect(page.locator('[data-look-choice]')).toHaveText('all')
})

test('старые надетые категории видны, снятие блокируется, аватар и баннер доступны', async ({ page }) => {
  await page.goto(fixture)
  await page.getByRole('button', { name: 'Надеть тестовый звук', exact: true }).click()
  const sound = page.getByRole('article', { name: 'Звуки', exact: true })
  await expect(sound).toContainText('Набор звуков прежнего каталога')
  await page.getByRole('button', { name: 'Переключить блокировку', exact: true }).click()
  await expect(sound.getByRole('button', { name: 'Снять', exact: true })).toBeDisabled()
  await sound.getByRole('button', { name: 'Коллекция', exact: true }).click()
  await expect(page.locator('[data-look-choice]')).toHaveText('all')
  await page.getByRole('button', { name: 'Переключить блокировку', exact: true }).click()
  await sound.getByRole('button', { name: 'Снять', exact: true }).click()
  await expect(sound).toHaveCount(0)
  await page.getByRole('button', { name: 'Аватар и баннер', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Загрузить аватар', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Загрузить баннер', exact: true })).toBeVisible()
})

test('мой образ помещается на телефоне и компьютере в обеих темах', async ({ page }) => {
  await page.goto(fixture)
  await page.getByRole('button', { name: 'Надеть тестовый аватар', exact: true }).click()
  await page.getByRole('button', { name: 'Надеть тестовую рамку', exact: true }).click()
  const look = page.getByRole('region', { name: 'Мой образ', exact: true })
  for (const theme of ['dark', 'light']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(await look.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
      for (const slot of await look.getByRole('article').all()) {
        expect(await slot.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true)
      }
    }
  }
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await page.screenshot({
    path: `tests/system/.state/my-look-${test.info().project.name}.png`,
    animations: 'disabled',
  })
})

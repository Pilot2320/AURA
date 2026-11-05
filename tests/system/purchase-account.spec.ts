import { expect, test } from '@playwright/test'
import { apiBot } from './bots'
import { fundQaWallet } from './economyFixtures'

test('purchase receipt and ownership do not leak across an SPA account change', async ({ page, request }) => {
  const a = await apiBot(page.request)
  const b = await apiBot(request)
  fundQaWallet(a.user)
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  const card = page.locator('[data-item-id="avatar_frame-classic-blue"]')
  await card.getByRole('button', { name: 'Купить', exact: true }).click()
  await page.getByRole('button', { name: 'Подтвердить покупку', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Последняя покупка' })).toBeVisible()
  await expect(card.locator('.shop-ownership')).toHaveText('В коллекции · 1 шт.')
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Выйти из аккаунта', exact: true }).click()
  await page.getByRole('textbox', { name: 'Почта', exact: true }).fill(b.email)
  await page.getByLabel('Пароль', { exact: true }).fill(b.password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Магазин и коллекция', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Мои предметы', exact: true })
    .click()
  await expect(
    page.getByText('Здесь будет твоя коллекция. Начни с предмета, который нравится.', { exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('region', { name: 'Последняя покупка' })).toHaveCount(0)
  await expect(page.locator('[data-inventory-id]')).toHaveCount(0)
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Каталог', exact: true })
    .click()
  await expect(card.getByRole('button', { name: 'Купить', exact: true })).toBeVisible()
  await expect(card.locator('.shop-ownership')).toHaveCount(0)
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Выйти из аккаунта', exact: true }).click()
  await page.getByRole('textbox', { name: 'Почта', exact: true }).fill(a.email)
  await page.getByLabel('Пароль', { exact: true }).fill(a.password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Магазин и коллекция', exact: true }).click()
  await expect(card.locator('.shop-ownership')).toHaveText('В коллекции · 1 шт.')
  await expect(page.getByRole('region', { name: 'Последняя покупка' })).toHaveCount(0)
})

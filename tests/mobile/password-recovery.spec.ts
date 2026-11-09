import { expect, type Page, test } from '@playwright/test'

const preview = '/tests/password-recovery/preview.html'
async function show(page: Page, name: string) {
  await page.getByRole('combobox', { name: 'Состояние предпросмотра' }).click()
  await page.getByRole('option', { name, exact: true }).click()
}

test('recovery preview validates email and password without sending recovery requests', async ({ page }) => {
  const requests: string[] = []
  page.on('request', (request) => {
    if (['fetch', 'xhr'].includes(request.resourceType())) requests.push(request.url())
  })
  await page.goto(preview)
  await page.getByRole('button', { name: 'Получить код', exact: true }).click()
  await expect(page.getByText('Нужна почта', { exact: true })).toBeVisible()
  await page.getByRole('textbox', { name: 'Почта аккаунта' }).fill('player@example.com')
  await page.getByRole('button', { name: 'Получить код', exact: true }).click()
  await expect(page.getByText(/Почта заполнена корректно/)).toBeVisible()
  await show(page, 'Код и новый пароль')
  await page.getByLabel('Код восстановления', { exact: true }).fill('123456')
  await page.getByLabel('Новый пароль', { exact: true }).fill('short')
  await page.getByLabel('Подтверждение нового пароля', { exact: true }).fill('different')
  await page.getByRole('button', { name: 'Сохранить новый пароль', exact: true }).click()
  await expect(page.getByText('Минимум 8 символов', { exact: true })).toBeVisible()
  await expect(page.getByText('Пароли не совпадают', { exact: true })).toBeVisible()
  await page.getByLabel('Новый пароль', { exact: true }).fill('LongPassword42')
  await page.getByLabel('Подтверждение нового пароля', { exact: true }).fill('LongPassword42')
  await page.getByRole('button', { name: 'Сохранить новый пароль', exact: true }).click()
  await expect(page.getByText(/Поля заполнены корректно/)).toBeVisible()
  expect(requests).toEqual([])
})

test('recovery countdown, expiry, pending and leaving a step protect form state', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-06T12:00:00Z') })
  await page.goto(preview)
  await show(page, 'Код и новый пароль')
  await expect(page.getByRole('button', { name: /Повторить через/ })).toBeDisabled()
  await page.clock.runFor(31_000)
  await page.getByRole('button', { name: 'Отправить код повторно', exact: true }).click()
  await expect(page.getByText(/Здесь будет запрос нового письма/)).toBeVisible()
  await page.getByLabel('Новый пароль', { exact: true }).fill('LongPassword42')
  await show(page, 'Успех')
  await expect(page.getByRole('heading', { name: 'Пароль обновлён', exact: true })).toBeFocused()
  await show(page, 'Код и новый пароль')
  await expect(page.getByLabel('Новый пароль', { exact: true })).toHaveValue('')
  await expect(page.getByLabel('Код восстановления', { exact: true })).toHaveValue('')
  await show(page, 'Код истёк')
  await expect(page.getByRole('alert')).toContainText('Срок действия кода истёк')
  await expect(page.getByRole('button', { name: 'Сохранить новый пароль', exact: true })).toBeDisabled()
  await show(page, 'Сохранение пароля')
  await expect(page.getByLabel('Новый пароль', { exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Изменить почту', exact: true })).toBeDisabled()
})

test('recovery states fit narrow screens in both themes', async ({ page }) => {
  test.slow()
  await page.goto(preview)
  for (const theme of ['dark', 'light']) {
    await page.evaluate((value) => document.documentElement.setAttribute('data-theme', value), theme)
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 })
      for (const scenario of ['Ввод почты', 'Код и новый пароль', 'Неверный код', 'Код истёк', 'Успех']) {
        await show(page, scenario)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
        const form = page.locator('.recovery')
        const bounds = await form.boundingBox()
        expect(bounds?.width).toBeGreaterThan(0)
        expect(bounds?.x).toBeGreaterThanOrEqual(0)
        expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(width)
      }
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'))
  await show(page, 'Код и новый пароль')
  await page.screenshot({
    path: `tests/system/.state/password-recovery-${test.info().project.name}.png`,
    fullPage: true,
  })
})

test('login recovery sends the email and code to the API and preserves the login destination', async ({
  page,
}) => {
  const email = 'player@example.com'
  const challengeId = 'dd2887ac-9ef5-4693-8cb6-923297c3530a'
  let confirmations = 0
  await page.route('**/api/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }))
  await page.route('**/api/auth/password/reset/request', (route) => {
    expect(route.request().postDataJSON()).toEqual({ email })
    return route.fulfill({
      status: 202,
      json: { challengeId, resendAfter: 60, expiresAt: new Date(Date.now() + 600_000).toISOString() },
    })
  })
  await page.route('**/api/auth/password/reset/confirm', (route) => {
    expect(route.request().postDataJSON()).toEqual({
      challengeId,
      code: '123456',
      newPassword: 'LongPassword42',
    })
    if (++confirmations === 1) {
      return route.fulfill({
        status: 422,
        json: {
          error: { code: 'invalid_code', message: 'Проверьте код', fields: { code: ['Неверный код'] } },
        },
      })
    }
    return route.fulfill({ status: 204 })
  })

  await page.goto('/login?redirect=%2Fshop')
  await page.getByRole('textbox', { name: 'Почта', exact: true }).fill(email)
  await page.getByRole('button', { name: 'Восстановить пароль', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Почта аккаунта' })).toHaveValue(email)
  await page.getByRole('button', { name: 'Получить код', exact: true }).click()
  await expect(page.getByRole('button', { name: /Повторить через/ })).toBeDisabled()
  await page.getByLabel('Код восстановления', { exact: true }).fill('123456')
  await page.getByLabel('Новый пароль', { exact: true }).fill('LongPassword42')
  await page.getByLabel('Подтверждение нового пароля', { exact: true }).fill('LongPassword42')
  const confirm = page.getByRole('button', { name: 'Сохранить новый пароль', exact: true })
  await confirm.click()
  await expect(page.getByText('Неверный код', { exact: true })).toBeVisible()
  await confirm.click()
  await expect(page.getByRole('heading', { name: 'Пароль обновлён', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Перейти ко входу', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Почта', exact: true })).toHaveValue(email)
  await expect(page).toHaveURL(/\/login\?redirect=%2Fshop$/)
})

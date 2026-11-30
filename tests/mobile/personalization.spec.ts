import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html?personalization'

test('старые настройки браузера очищаются, параметры читаемости сохраняются', async ({ page }) => {
  await page.goto(fixture)
  await expect(page.getByRole('button', { name: 'Открыть параметры интерфейса', exact: true })).toBeVisible()
  await page.evaluate(() => {
    localStorage.setItem(
      'aura-appearance',
      JSON.stringify({
        state: {
          theme: 'light',
          accent: 'teal',
          homeScene: 'pink',
          collectibleGlass: 'on',
          reduceTransparency: true,
          motion: 'reduced',
          density: 'compact',
          chatText: 'lg',
          sceneMotion: false,
        },
        version: 0,
      }),
    )
    localStorage.setItem('aura-accent', JSON.stringify({ '--accent': '#00ff00' }))
    localStorage.setItem(
      'aura-look-draft',
      JSON.stringify({ state: { ownerId: 'tester', look: { frame: 'ice' } } }),
    )
  })
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('data-chat-text', 'lg')
  await expect(page.locator('html')).toHaveAttribute('data-density', 'compact')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()),
  ).toBe('#8b5cff')
  const saved = await page.evaluate(() => ({
    prefs: JSON.parse(localStorage.getItem('aura-appearance') ?? '{}'),
    accent: localStorage.getItem('aura-accent'),
    draft: localStorage.getItem('aura-look-draft'),
  }))
  expect(saved.prefs.version).toBe(1)
  expect(saved.prefs.state).toEqual({
    reduceTransparency: true,
    motion: 'reduced',
    sceneMotion: false,
    winterSounds: false,
    density: 'compact',
    chatText: 'lg',
  })
  expect(saved.accent).toBeNull()
  expect(saved.draft).toBeNull()
  await page.getByRole('button', { name: 'Открыть параметры интерфейса', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Читаемость', exact: true })).toBeVisible()
  await expect(page.getByRole('radiogroup', { name: 'Тема', exact: true })).toHaveCount(0)
  await expect(page.getByText('Фон главной', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Акцент', { exact: true })).toHaveCount(0)
})

test('после снятия магазинной темы и рамки возвращается дефолт', async ({ page }) => {
  await page.goto(fixture)
  await expect(page.getByRole('button', { name: 'Надеть тёмную тему', exact: true })).toBeVisible()
  await expect(page.locator('.avatar__frame, .nick--glow, .nick--gradient')).toHaveCount(0)
  await expect(page.locator('.avatar__img')).toHaveAttribute('src', '/favicon.svg')
  await expect(page.locator('.pcard__banner')).toHaveAttribute('data-image', 'true')
  await page.getByRole('button', { name: 'Надеть тёмную тему', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-aura-theme', 'graphite-still')
  await page.getByRole('button', { name: 'Надеть светлую тему', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-aura-theme', 'polar-porcelain')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'Снять предметы', exact: true }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-aura-theme')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.aura-theme-scene')).toHaveCount(0)
  await page.getByRole('button', { name: 'Надеть рамку', exact: true }).click()
  await expect(page.locator('.avatar__shop-frame')).toHaveAttribute('data-rarity', 'blue')
  await page.getByRole('button', { name: 'Снять предметы', exact: true }).click()
  await expect(page.locator('.avatar__frame, .avatar__shop-frame')).toHaveCount(0)
})

test('старый адрес ведёт к данным профиля с загрузкой аватара и баннера', async ({ page }) => {
  await page.goto(`${fixture}&settings=look`)
  await expect(page.getByRole('button', { name: 'Загрузить аватар', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Загрузить баннер', exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Текст статуса', exact: true })).toHaveValue(
    'Проверка профиля',
  )
  await expect(page.getByRole('textbox', { name: 'Любимые игры', exact: true })).toHaveValue('CS2')
  await expect(page.getByText('Стиль ника', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Акцент страницы', { exact: true })).toHaveCount(0)
  await expect(page.getByText('Оформление профиля', { exact: true })).toHaveCount(0)
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(
      await page
        .locator('.sheet__body')
        .evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
    ).toBe(true)
  }
  await page.screenshot({
    path: `tests/system/.state/store-only-profile-${test.info().project.name}.png`,
    animations: 'disabled',
  })
})

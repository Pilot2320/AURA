import { expect, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'

test('all starter products and cases have their own art and styled controls', async ({ page }, info) => {
  await apiBot(page.request)
  const audioRequests: string[] = []
  page.on('request', (r) => {
    if (/\.mp3(?:\?|$)/.test(r.url())) audioRequests.push(r.url())
  })
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('.shop-card')).not.toHaveCount(0)
  await expect(page.locator('[data-art-renderer="unavailable"]')).toHaveCount(0)
  for (const category of ['pet', 'avatar_frame', 'theme', 'nickname_style', 'sound_pack', 'animation_pack'])
    expect(await page.locator(`[data-art-renderer="${category}"]`).count()).toBeGreaterThan(0)
  expect(await page.locator('.item-art .pet-art[data-pixel-art="true"]').count()).toBe(32)
  const buy = page.locator('.shop-card').first().getByRole('button', { name: 'Купить', exact: true })
  const styles = await buy.evaluate((button) => {
    const s = getComputedStyle(button)
    return {
      background: s.backgroundImage,
      padding: parseFloat(s.paddingTop),
      height: button.getBoundingClientRect().height,
    }
  })
  expect(styles.background).toContain('gradient')
  expect(styles.padding).toBeGreaterThan(0)
  expect(styles.height).toBeGreaterThanOrEqual(44)
  await buy.focus()
  expect(await buy.evaluate((button) => getComputedStyle(button).outlineStyle)).not.toBe('none')
  expect(audioRequests).toEqual([])
  await page.getByRole('tab', { name: 'Кейсы', exact: true }).click()
  for (const id of ['basic', 'premium', 'pets'])
    await expect(page.locator(`[data-case-art="${id}"]`)).toBeVisible()
  const drawings = await page
    .locator('.case-art svg')
    .evaluateAll((els) =>
      els.map((el) => [...el.querySelectorAll('path')].map((path) => path.getAttribute('d')).join('|')),
    )
  expect(new Set(drawings).size).toBe(3)
  await page.setViewportSize({ width: 320, height: 740 })
  await assertFits(page, '.shop-case:first-child .case-art')
  await page.screenshot({ path: `tests/system/.state/cases-pixel-${info.project.name}.png` })
  await page
    .locator('.shop-case')
    .first()
    .getByRole('button', { name: 'Состав и открытие', exact: true })
    .click()
  await expect(page.locator('.shop-dialog .case-art')).toBeVisible()
  const close = page.getByRole('dialog').getByRole('button', { name: 'Закрыть', exact: true })
  await close.focus()
  // Pointer focus intentionally does not activate :focus-visible in Chromium.
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(close).toBeFocused()
  expect(await close.evaluate((button) => getComputedStyle(button).outlineStyle)).not.toBe('none')
  await expect(page.locator('.shop-odds-list [data-art-renderer="unavailable"]')).toHaveCount(0)
  await assertFits(page, '.shop-dialog')
  const scrollers = await page
    .getByRole('dialog')
    .evaluate((dialog) =>
      [...dialog.querySelectorAll('*')]
        .filter(
          (el) => /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1,
        )
        .map((el) => el.className),
    )
  expect(scrollers).toEqual(['shop-dialog__body'])
  const rarityWraps = await page
    .locator('.shop-odds-list .shop-rarity')
    .evaluateAll((badges) =>
      badges.some(
        (badge) => badge.scrollWidth > badge.clientWidth + 1 || badge.getBoundingClientRect().height > 20,
      ),
    )
  expect(rarityWraps).toBe(false)
  await page.locator('.shop-dialog__body').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect(page.getByRole('button', { name: 'Открыть кейс', exact: true })).toBeInViewport()
  await expect(close).toBeInViewport()
  await page.screenshot({ path: `tests/system/.state/case-dialog-polish-${info.project.name}.png` })
})

test('each animal preview plays its actual bounded local recording only after a gesture', async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __clips: { duration: number; rms: number }[] }
    w.__clips = []
    const Base = window.AudioContext
    if (!Base) return
    window.AudioContext = class extends Base {
      createBufferSource() {
        const source = super.createBufferSource(),
          start = source.start.bind(source)
        source.start = (...args) => {
          const data = source.buffer?.getChannelData(0) ?? new Float32Array()
          const rms = Math.sqrt(data.reduce((n, v) => n + v * v, 0) / data.length)
          w.__clips.push({ duration: source.buffer?.duration ?? 0, rms })
          return start(...args)
        }
        return source
      }
    }
  })
  await apiBot(page.request)
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  const supported = await page.evaluate(() => typeof AudioContext !== 'undefined')
  let writes = 0
  page.on('request', (r) => {
    if (['POST', 'PUT', 'PATCH'].includes(r.method()) && /\/api\/(shop|economy)\//.test(r.url())) writes++
  })
  for (const species of ['kitten', 'puppy', 'hamster', 'fox', 'piglet', 'bunny', 'hippo', 'dragon']) {
    await page
      .locator(`[data-item-id="pet-${species}-blue"]`)
      .getByRole('button', { name: 'Купить', exact: true })
      .click()
    await expect(
      page.locator(`.shop-dialog .pet-art[data-species="${species}"][data-pixel-art="true"]`),
    ).toBeVisible()
    const voice = page.getByRole('button', { name: 'Голос', exact: true })
    if (supported) {
      const before = await page.evaluate(() => (window as unknown as { __clips: unknown[] }).__clips.length)
      await voice.click()
      await expect
        .poll(() => page.evaluate(() => (window as unknown as { __clips: unknown[] }).__clips.length))
        .toBe(before + 1)
      await expect(page.locator('.pet-playground__animal')).toHaveAttribute('data-mood', 'idle')
    } else await expect(voice).toBeDisabled()
    if (species === 'fox')
      await page.screenshot({ path: `tests/system/.state/pixel-fox-${info.project.name}.png` })
    await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  }
  expect(writes).toBe(0)
  if (supported) {
    const clips = await page.evaluate(
      () => (window as unknown as { __clips: { duration: number; rms: number }[] }).__clips,
    )
    expect(clips).toHaveLength(8)
    for (const clip of clips) {
      expect(clip.duration).toBeGreaterThan(0.07)
      expect(clip.duration).toBeLessThan(2)
      expect(clip.rms).toBeGreaterThan(0.001)
    }
    expect(new Set(clips.map((clip) => clip.duration)).size).toBe(8)
  }
})

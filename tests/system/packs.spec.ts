import { expect, type Page, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'
import { fundQaWallet } from './economyFixtures'

type Probe = Window & { __packNotes: number[]; __packAnimations: string[] }
async function equippedPacks(page: Page) {
  await page.addInitScript(() => {
    const probe = window as unknown as Probe
    probe.__packNotes = []
    probe.__packAnimations = []
    document.addEventListener(
      'animationstart',
      (event) => {
        if (
          event.target instanceof Element &&
          event.target.matches('.pack-reward-preview,.shop-reveal .item-art')
        )
          probe.__packAnimations.push(event.animationName)
      },
      true,
    )
    const Base = window.AudioContext
    if (typeof Base === 'undefined') return
    window.AudioContext = class extends Base {
      createOscillator() {
        const oscillator = super.createOscillator(),
          start = oscillator.start.bind(oscillator)
        oscillator.start = (...args) => {
          probe.__packNotes.push(oscillator.frequency.value)
          return start(...args)
        }
        return oscillator
      }
    }
  })
  const a = await apiBot(page.request)
  await page.request.get('/api/economy/wallet', { headers: a.headers })
  fundQaWallet(a.user)
  const catalog = await page.request.get('/api/shop', { headers: a.headers }).then((r) => r.json())
  const instances: Record<string, string> = {}
  for (const category of ['sound_pack', 'animation_pack']) {
    const item = catalog.items.find((i: { id: string }) => i.id === `${category}-classic-blue`)
    const purchase = await page.request.post(`/api/shop/items/${item.id}/buy`, {
      headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
      data: { revision: item.revision },
    })
    expect(purchase.ok(), await purchase.text()).toBeTruthy()
    const { inventoryId } = await purchase.json()
    instances[category] = inventoryId
    const equip = await page.request.put(`/api/shop/equipment/${category}`, {
      headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
      data: { inventoryId },
    })
    expect(equip.ok()).toBeTruthy()
  }
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-sound-pack', 'blue')
  await expect(page.locator('html')).toHaveAttribute('data-animation-pack', 'blue')
  expect(await page.evaluate(() => (window as unknown as Probe).__packNotes)).toEqual([])
  return { ...a, instances }
}
const notes = (page: Page) => page.evaluate(() => (window as unknown as Probe).__packNotes)
const clearNotes = (page: Page) =>
  page.evaluate(() => {
    ;(window as unknown as Probe).__packNotes = []
  })
async function buyDialog(page: Page, id: string) {
  await page.locator(`[data-item-id="${id}"]`).getByRole('button', { name: 'Купить', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

test('pack previews stay local, obey reduced motion and fit mobile dialogs', async ({ page }, info) => {
  await equippedPacks(page)
  const writes: string[] = []
  page.on('request', (r) => {
    if (['POST', 'PUT', 'PATCH'].includes(r.method()) && /\/api\/(shop|economy)\//.test(r.url()))
      writes.push(r.url())
  })
  await page.setViewportSize({ width: 320, height: 740 })
  await buyDialog(page, 'sound_pack-classic-red')
  await assertFits(page, '.shop-dialog')
  await assertFits(page, '.pack-preview .segmented')
  const supported = await page.evaluate(() => typeof AudioContext !== 'undefined')
  const listen = page.getByRole('button', { name: 'Послушать', exact: true })
  if (supported) {
    await listen.click()
    await expect.poll(async () => (await notes(page)).length).toBeGreaterThan(0)
  } else {
    await expect(listen).toBeDisabled()
    await expect(page.locator('.pack-preview')).toContainText('звуковой предпросмотр недоступен')
  }
  await expect(page.locator('html')).toHaveAttribute('data-sound-pack', 'blue')
  await page.screenshot({ path: `tests/system/.state/sound-pack-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  await buyDialog(page, 'animation_pack-classic-gold')
  const effect = page.getByRole('button', { name: 'Проверить эффект', exact: true })
  const box = await effect.boundingBox()
  if (!box) throw new Error('Missing preview button')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await expect(page.locator('.pack-preview .burst')).toHaveAttribute('data-effect', 'gold')
  await page.mouse.up()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Probe).__packAnimations))
    .toContain('pack-reveal-gold')
  await expect(page.locator('html')).toHaveAttribute('data-animation-pack', 'blue')
  await expect(page.locator('.pack-preview .burst')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(effect).toBeDisabled()
  await expect(page.locator('.pack-reward-preview')).not.toHaveAttribute('data-playing')
  await page.screenshot({ path: `tests/system/.state/animation-pack-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Отмена', exact: true }).click()
  expect(writes).toEqual([])
})

test('equipped packs drive normal signals and case reveal, mute and unequip restore defaults', async ({
  page,
  request,
}) => {
  const a = await equippedPacks(page)
  await page.goto('/shop?settings=notifications', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-sound-pack', 'blue')
  const supported = await page.evaluate(() => typeof AudioContext !== 'undefined')
  const check = page.getByRole('button', { name: 'Проверить', exact: true })
  let equippedSignal: number[] = []
  if (supported) {
    await check.click()
    await expect.poll(async () => (await notes(page)).length).toBeGreaterThan(0)
    equippedSignal = await notes(page)
  }
  const mute = page.getByRole('switch', { name: 'Звук', exact: true })
  await mute.click()
  await clearNotes(page)
  await check.click()
  expect(await notes(page)).toEqual([])
  await mute.click()
  await page.locator('.sheet__close').click()
  await page.getByRole('tab', { name: 'Кейсы', exact: true }).click()
  await page
    .locator('.shop-case')
    .first()
    .getByRole('button', { name: 'Состав и открытие', exact: true })
    .click()
  await page.getByRole('button', { name: 'Открыть кейс', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Предмет уже в коллекции', exact: true })).toBeVisible()
  await expect
    .poll(() => page.evaluate(() => (window as unknown as Probe).__packAnimations))
    .toContain('pack-reveal-blue')
  await page.getByRole('button', { name: 'Продолжить', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Магазин и инвентарь', exact: true })
    .getByRole('link', { name: 'Мои предметы', exact: true })
    .click()
  for (const category of ['sound_pack', 'animation_pack']) {
    const card = page.locator(`[data-inventory-id="${a.instances[category]}"]`)
    await card.getByRole('button', { name: 'Снять', exact: true }).click()
    await page.getByRole('button', { name: 'Подтвердить снятие', exact: true }).click()
    await expect(page.locator('html')).not.toHaveAttribute(
      category === 'sound_pack' ? 'data-sound-pack' : 'data-animation-pack',
    )
  }
  await page.goto('/shop?settings=notifications', { waitUntil: 'domcontentloaded' })
  // WebKit must finish bootstrap before another hard navigation can rotate the cookie again.
  await expect(page.getByRole('button', { name: 'Проверить', exact: true })).toBeVisible()
  if (supported) {
    await page.getByRole('button', { name: 'Проверить', exact: true }).click()
    await expect.poll(async () => (await notes(page)).length).toBeGreaterThan(0)
    expect(await notes(page)).not.toEqual(equippedSignal)
  }
  // Restore A's packs, then verify that B cannot inherit them on an SPA account change.
  for (const category of ['sound_pack', 'animation_pack']) {
    await page.request.put(`/api/shop/equipment/${category}`, {
      headers: { ...a.headers, 'Idempotency-Key': crypto.randomUUID() },
      data: { inventoryId: a.instances[category] },
    })
  }
  await page.goto('/shop', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('html')).toHaveAttribute('data-sound-pack', 'blue')
  const b = await apiBot(request)
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Выйти из аккаунта', exact: true }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-sound-pack')
  await expect(page.locator('html')).not.toHaveAttribute('data-animation-pack')
  await page.getByRole('textbox', { name: 'Почта', exact: true }).fill(b.email)
  await page.getByLabel('Пароль', { exact: true }).fill(b.password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Профиль и настройки', exact: true })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-sound-pack')
  await expect(page.locator('html')).not.toHaveAttribute('data-animation-pack')
})
